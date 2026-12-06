import { supabase } from "@/lib/db";
import { requireCurrentPdvId } from "@/lib/pdvStore";
import { inventoryDayOfWeek, mepRowDate } from "@/lib/miseEnPlaceData";
import { formatISODate, buildWeeklyDailyStocks, buildWeeklyAggregateTotals, type WeeklyTrackingOrderRecord } from "@/lib/stockWeeklyAggregates";
import { getMovements, getInitialStocks, getProductUnits, getProductUnitConfigs, movementPiecesToDisplay, getGlaceAggregateForRange, getToppingsBreakdown, getProducts, roundStockQuantity, movementFlow } from "@/lib/stockData";
import { fetchAllRows } from "@/lib/supabasePaginate";
import { loadStockTotalOpenings, type StockTotalOpening } from "@/lib/stockTotalOpening";

export type StockCount = { product_id: string; quantity: number; week_start: string; entry_date?: string | null };
export type StockCarryPeriod = "day" | "month";

/**
 * Jour, Mois et Période partent tous du Stock total de la veille du premier
 * jour affiché : un mois commence donc au stock total du dernier jour du mois
 * précédent (jamais une somme de mises en place du mois).
 */
export function stockCarryPeriodForFilter(_mode: "all" | "day" | "month" | "period"): StockCarryPeriod {
  return "day";
}

/** Total columns only; no writes or changes to ordinary remaining stock. */
export function calculateStockTotals(initialTotal: number | undefined, purchases: number, outputs: number, miseEnPlace: number) {
  const stockTotal = initialTotal === undefined
    ? undefined
    : roundStockQuantity(initialTotal + purchases - outputs + miseEnPlace);
  const sortiesTotal = initialTotal === undefined || stockTotal === undefined
    ? roundStockQuantity(outputs - miseEnPlace)
    : roundStockQuantity(initialTotal + purchases - stockTotal);
  return { sortiesTotal, stockTotal };
}

/** Formules partagées des colonnes Stock total et Sorties total. */
export { stockTotalFromRemaining, sortiesTotalFromBalance } from "@/lib/stockTotalFormulas";

/**
 * Somme de tous les comptages de mise en place strictement avant la période
 * affichée, par produit. Le stock initial total est le dernier stock total :
 * il enchaîne tous les comptages depuis le début, pas seulement le plus récent.
 */
export function sumPreviousCounts(rows: StockCount[], periodStart: string) {
  const result: Record<string, number> = {};
  for (const row of rows) {
    if (row.week_start === "2000-01-03") continue;
    const date = mepRowDate(row);
    if (date >= periodStart) continue;
    result[row.product_id] = (result[row.product_id] ?? 0) + (Number(row.quantity) || 0);
  }
  return result;
}

/**
 * Reporte le stock restant sans y incorporer la mise en place, puis calcule
 * Stock total = Stock restant + Mise en place pour chaque jour ou mois.
 * Une ouverture est déjà un stock total : sa MEP du jour d'ouverture est
 * retirée une seule fois pour retrouver le stock restant de départ.
 */
export function chainDailyStockTotals(
  start: number,
  moves: { date: string; type: string; qty: number; source?: string | null }[],
  meps: { date: string; qty: number }[],
  period: StockCarryPeriod = "day",
  openingDate?: string,
  periodStart?: string,
) {
  const days = new Map<string, { e: number; s: number; m: number }>();
  const get = (date: string) => { const d = period === "month" ? date.slice(0, 7) : date; let v = days.get(d); if (!v) { v = { e: 0, s: 0, m: 0 }; days.set(d, v); } return v; };
  for (const mv of moves) { const v = get(mv.date); const f = movementFlow(mv, mv.qty); v.e += f.e; v.s += f.s; }
  for (const mp of meps) get(mp.date).m += mp.qty;
  const openingMep = openingDate
    ? meps.filter(row => row.date === openingDate).reduce((sum, row) => sum + row.qty, 0)
    : 0;
  let remaining = roundStockQuantity(start - openingMep);
  let total = start;
  for (const d of [...days.keys()].sort()) {
    const v = days.get(d);
    if (!v) continue;
    remaining = roundStockQuantity(remaining + v.e - v.s);
    total = roundStockQuantity(remaining + v.m);
  }
  // Stock initial total = Stock total de la veille (ou du mois précédent) :
  // Stock restant reporté + MEP de cette seule veille, jamais une MEP plus ancienne.
  if (periodStart) {
    const prev = new Date(`${periodStart}T00:00:00`);
    prev.setDate(prev.getDate() - 1);
    const key = period === "month" ? formatISODate(prev).slice(0, 7) : formatISODate(prev);
    if (!openingDate || openingDate < periodStart) total = roundStockQuantity(remaining + (days.get(key)?.m ?? 0));
  }
  return roundStockQuantity(total);
}

/** Read-only daily carry-forward, using the same weekly outputs as Stock restant. */
export function chainWeeklyStockTotals(
  records: WeeklyTrackingOrderRecord[], articles: readonly string[], periodStart: string,
  counts: StockCount[], productId: string,
  extraInitial = 0, extraMoves: { date: string; type: string; qty: number }[] = [],
  period: StockCarryPeriod = "day",
  opening?: Pick<StockTotalOpening, "opening_date" | "quantity">,
) {
  // Normalize before filtering: the next day's count closes the previous day's outputs.
  const candidateOpening = opening && opening.opening_date <= periodStart ? opening : undefined;
  const activeOpening = candidateOpening && period === "day" && counts.some(row => {
    if (row.product_id !== productId || row.week_start === "2000-01-03") return false;
    const date = mepRowDate(row);
    return date > candidateOpening.opening_date && date < periodStart;
  }) ? undefined : candidateOpening;
  if (!activeOpening) {
    // Sans ouverture : Stock total affiché la veille = Stock restant de la fiche
    // ce jour-là (même calcul que la ligne affichée) + MEP de cette seule veille.
    const prev = formatISODate(new Date(new Date(`${periodStart}T00:00:00`).getTime() - 86400000));
    const before = buildWeeklyDailyStocks(records, articles).filter(row => row.date < periodStart);
    const prevMeps = counts.filter(row => row.product_id === productId && row.week_start !== "2000-01-03" && mepRowDate(row) === prev);
    const earlierMoves = extraMoves.filter(row => row.date < periodStart);
    if (!before.length && !prevMeps.length && !earlierMoves.length && extraInitial === 0) return undefined;
    const weeklyRemaining = before.length
      ? buildWeeklyAggregateTotals(records, articles, date => date === prev, false, false, prev).stockRestant : 0;
    let extra = extraInitial;
    for (const mv of earlierMoves) { const f = movementFlow(mv, mv.qty); extra += f.e - f.s; }
    const mep = prevMeps.reduce((sum, row) => sum + (Number(row.quantity) || 0), 0);
    return roundStockQuantity(weeklyRemaining + extra + mep);
  }
  const included = (date: string) => date < periodStart && (!activeOpening || date >= activeOpening.opening_date);
  const daily = buildWeeklyDailyStocks(records, articles).filter(row => included(row.date));
  const meps = counts.filter(row => row.product_id === productId && row.week_start !== "2000-01-03")
    .map(row => ({ date: mepRowDate(row), qty: Number(row.quantity) || 0 }))
    .filter(row => included(row.date));
  const moves = extraMoves.filter(row => included(row.date));
  if (!activeOpening && !daily.length && !meps.length && !moves.length && extraInitial === 0) return undefined;
  const firstByArticle = new Map<string, number>();
  for (const row of daily) {
    if (!firstByArticle.has(row.article)) firstByArticle.set(row.article, row.stockInitial);
    moves.push({ date: row.date, type: "entree", qty: row.entrees }, { date: row.date, type: "sortie", qty: row.sorties });
  }
  const initial = activeOpening ? Number(activeOpening.quantity)
    : extraInitial + [...firstByArticle.values()].reduce((sum, value) => sum + value, 0);
  return chainDailyStockTotals(initial, moves, meps, period, activeOpening?.opening_date, periodStart);
}

/**
 * Dernier stock total avant la période, par produit (lecture seule : ne
 * réécrit jamais le stock initial ni les mouvements). Le stock restant est
 * reporté sans MEP ; le stock total ajoute ensuite la MEP de la période.
 */
export async function loadPreviousStockTotals(periodStart: string, weeklyGroups: Record<string, readonly string[]>, period: StockCarryPeriod = "day", knownOpenings?: StockTotalOpening[]) {
  const pdvId = requireCurrentPdvId();
  const [counts, openings] = await Promise.all([
    fetchAllRows<StockCount>(() => supabase.from("mise_en_place_stocks")
      .select("product_id,quantity,week_start,entry_date").eq("pdv_id", pdvId)),
    knownOpenings ? Promise.resolve(knownOpenings) : loadStockTotalOpenings(),
  ]);
  const openingById = new Map(openings.filter(row => row.opening_date <= periodStart).map(row => [row.product_id, row]));
  const countSums = sumPreviousCounts(counts, periodStart);
  const [movements, initial, units, configs, weekly] = await Promise.all([
    getMovements(), getInitialStocks(), getProductUnits(), getProductUnitConfigs(),
    fetchAllRows<WeeklyTrackingOrderRecord>(() => supabase.from("weekly_tracking")
      .select("article,sorties,entrees,stock_initial,day_of_week,week_start,row_index")
      .eq("fiche_type", "Mouvement glaces & tartes")),
  ]);
  const products = getProducts();
  const prevDay = formatISODate(new Date(new Date(`${periodStart}T00:00:00`).getTime() - 86400000));
  const ids = new Set<string>([...Object.keys(initial), ...Object.keys(countSums), ...Object.keys(weeklyGroups)]);
  for (const id of openingById.keys()) ids.add(id);
  for (const movement of movements) ids.add(movement.productId);
  // Chaque ligne affichée reçoit un Stock initial total (0 sans historique),
  // y compris les totaux Nespresso / Nutella-Nestlé / Thé aromatisé.
  for (const product of products) ids.add(product.id);
  for (const aggId of ["__nespresso_agg__", "__nutella_nestle_agg__", "__the_aromatise_agg__"]) ids.add(aggId);
  const result: Record<string, number> = {};
  await Promise.all([...ids].map(async (id) => {
    const sourceIds = id === "__nespresso_agg__" ? ["ali-29", "ali-30", "ali-31", "ali-32"]
      : id === "__nutella_nestle_agg__" ? ["ali-21", "ali-15"]
      : id === "__the_aromatise_agg__" ? products.filter(product => /tchaba/i.test(product.name)).map(product => product.id)
      : id === "__sirop_agg__" ? ["ali-9"] : [id];
    const articles = weeklyGroups[id];
    const savedOpening = openingById.get(id);
    // Une ouverture fixe le Stock initial total de SON jour uniquement. Les jours
    // suivants reprennent toujours le Stock total affiché la veille
    // (Stock restant + MEP), pour que Stock total = Stock initial total du lendemain.
    if (savedOpening && savedOpening.opening_date === periodStart) {
      result[id] = roundStockQuantity(Number(savedOpening.quantity));
      return;
    }
    const opening = undefined as StockTotalOpening | undefined;
    if (articles) {
      const combined = id === "__sirop_agg__";
      const previousTotal = chainWeeklyStockTotals(weekly, articles, periodStart, counts, id,
        combined ? sourceIds.reduce((sum, sourceId) => sum + (initial[sourceId] ?? 0), 0) : 0,
        combined ? movements.filter(row => sourceIds.includes(row.productId)).map(row => ({
          date: row.date.slice(0, 10), type: row.type,
          qty: movementPiecesToDisplay(row.quantity, units[row.productId] || "PIECE", configs[row.productId], row.productId),
        })) : [], period, opening);
      result[id] = previousTotal ?? 0;
      return;
    }
    if (opening) {
      const name = products.find(product => product.id === id)?.name;
      const within = (date: string) => date >= opening.opening_date && date < periodStart;
      const meps = counts.filter(row => row.product_id === id && row.week_start !== "2000-01-03")
        .map(row => ({ date: mepRowDate(row), qty: Number(row.quantity) || 0 }))
        .filter(row => within(row.date));
      if (name !== "GLACE" && name !== "TOPPINGS") {
        result[id] = chainDailyStockTotals(Number(opening.quantity), movements
          .filter(row => sourceIds.includes(row.productId) && within(row.date.slice(0, 10)))
          .map(row => ({ date: row.date.slice(0, 10), type: row.type, source: row.source,
            qty: movementPiecesToDisplay(row.quantity, units[row.productId] || "PIECE", configs[row.productId], row.productId) })), meps, period, opening.opening_date, periodStart);
        return;
      }
      // Aggregate only intervals after the new opening; old counts remain untouched.
      const openingMep = meps.filter(row => row.date === opening.opening_date).reduce((sum, row) => sum + row.qty, 0);
      let remaining = roundStockQuantity(Number(opening.quantity) - openingMep);
      let total = Number(opening.quantity);
      const cursor = new Date(`${opening.opening_date}T00:00:00`);
      while (formatISODate(cursor) < periodStart) {
        const from = formatISODate(cursor);
        const next = new Date(cursor);
        if (period === "month") { next.setDate(1); next.setMonth(next.getMonth() + 1); }
        else next.setDate(next.getDate() + 1);
        const to = formatISODate(new Date(Math.min(next.getTime(), new Date(`${periodStart}T00:00:00`).getTime()) - 86400000));
        let purchases = 0;
        let outputs = 0;
        if (name === "GLACE") {
          const agg = await getGlaceAggregateForRange(from, to);
          purchases = agg.entrees; outputs = agg.sorties;
        } else {
          const parts = await getToppingsBreakdown(date => date >= from && date <= to, date => date < from, {});
          purchases = parts.reduce((sum, row) => sum + row.entrees, 0);
          outputs = parts.reduce((sum, row) => sum + row.sorties, 0);
        }
        const mep = meps.filter(row => row.date >= from && row.date <= to).reduce((sum, row) => sum + row.qty, 0);
        remaining = roundStockQuantity(remaining + purchases - outputs);
        total = roundStockQuantity(remaining + mep);
        cursor.setTime(next.getTime());
      }
      result[id] = roundStockQuantity(total);
      return;
    }
    let stockInitial = sourceIds.reduce((sum, sourceId) => sum + (initial[sourceId] ?? 0), 0);
    let entrees = 0;
    let sorties = 0;
    for (const movement of movements) {
      if (!sourceIds.includes(movement.productId) || movement.date.slice(0, 10) >= periodStart) continue;
      const sourceId = movement.productId;
      const qty = movementPiecesToDisplay(movement.quantity, units[sourceId] || "PIECE", configs[sourceId], sourceId);
      const f = movementFlow(movement, qty); entrees += f.e; sorties += f.s;
    }
    const name = products.find(product => product.id === id)?.name;
    if (name === "GLACE") {
      const agg = await getGlaceAggregateForRange(undefined, prevDay);
      stockInitial = agg.stockInitial;
      entrees = agg.entrees;
      sorties = agg.sorties;
    }
    if (name === "TOPPINGS") {
      // Même lecture que la ligne affichée pour la veille : son Stock restant.
      const parts = await getToppingsBreakdown(date => date === prevDay, date => date < prevDay, {});
      stockInitial = parts.reduce((sum, row) => sum + row.stockRestant, 0);
      entrees = 0;
      sorties = 0;
    }
    const mep = countSums[id] ?? 0;
    if (!stockInitial && !entrees && !sorties && !mep) { result[id] = 0; return; }
    if (name !== "GLACE" && name !== "TOPPINGS" && !articles) {
      result[id] = chainDailyStockTotals(stockInitial, movements
        .filter(movement => sourceIds.includes(movement.productId) && movement.date.slice(0, 10) < periodStart)
        .map(movement => ({
          date: movement.date.slice(0, 10),
          type: movement.type,
          source: movement.source,
          qty: movementPiecesToDisplay(movement.quantity, units[movement.productId] || "PIECE", configs[movement.productId], movement.productId),
        })), counts.filter(row => row.product_id === id && row.week_start !== "2000-01-03")
        .map(row => ({ date: mepRowDate(row), qty: Number(row.quantity) || 0 }))
        .filter(row => row.date < periodStart), period, undefined, periodStart);
      return;
    }
    if (period === "month") {
      // Rebuild completed months with the same aggregate outputs displayed by
      // StockTable, without carrying MEP into the following month's remaining stock.
      const dates = [
        ...movements.map(row => row.date.slice(0, 10)),
        ...weekly.map(row => row.week_start),
        ...counts.filter(row => row.week_start !== "2000-01-03").map(row => mepRowDate(row)),
      ].filter(date => date < periodStart).sort();
      let remaining = stockInitial;
      let total = stockInitial;
      const firstDate = dates[0];
      if (firstDate) {
        const cursor = new Date(`${firstDate.slice(0, 7)}-01T00:00:00`);
        while (formatISODate(cursor) < periodStart) {
          const from = formatISODate(cursor);
          const next = new Date(cursor);
          next.setMonth(next.getMonth() + 1);
          const to = formatISODate(new Date(Math.min(next.getTime(), new Date(`${periodStart}T00:00:00`).getTime()) - 86400000));
          const within = (date: string) => date >= from && date <= to;
          let purchases = 0;
          let outputs = 0;
          if (name === "GLACE") {
            const agg = await getGlaceAggregateForRange(from, to);
            purchases = agg.entrees;
            outputs = agg.sorties;
          } else {
            const parts = await getToppingsBreakdown(within, date => date < from, {});
            purchases = parts.reduce((sum, row) => sum + row.entrees, 0);
            outputs = parts.reduce((sum, row) => sum + row.sorties, 0);
          }
          const periodMep = counts.filter(row => row.product_id === id && row.week_start !== "2000-01-03" && within(mepRowDate(row)))
            .reduce((sum, row) => sum + (Number(row.quantity) || 0), 0);
          remaining = roundStockQuantity(remaining + purchases - outputs);
          total = roundStockQuantity(remaining + periodMep);
          cursor.setMonth(cursor.getMonth() + 1);
        }
      }
      result[id] = total;
      return;
    }
    const previousDayMep = counts.filter(row => row.product_id === id && row.week_start !== "2000-01-03" && mepRowDate(row) === prevDay)
      .reduce((sum, row) => sum + (Number(row.quantity) || 0), 0);
    result[id] = roundStockQuantity(stockInitial + entrees - sorties + previousDayMep);
  }));
  return result;
}
