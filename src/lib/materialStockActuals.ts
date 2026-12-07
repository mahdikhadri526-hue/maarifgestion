import { stockReferenceQuantity, sumStockReferenceSources } from "@/lib/stockReference";
import { roundStockQuantity, movementFlow, type StockLevel, type StockMovement } from "@/lib/stockData";
import { sortiesTotalFromBalance, stockTotalFromRemaining } from "@/lib/stockTotalFormulas";
import { buildWeeklyAggregateTotals, MACARON_AGG_ID, MACARON_ARTICLES, AMANDES_AGG_ID, AMANDES_WEEKLY_ARTICLE, SIROP_AGG_ID, SIROP_CARAMEL_WEEKLY_ARTICLE, SIROP_CHOCOLAT_ALI_ID, type WeeklyTrackingOrderRecord } from "@/lib/stockWeeklyAggregates";
import { getStockRecipeAggregates, stockRecipePeriodTotals } from "@/lib/stockRecipeIngredients";
import type { MaterialActual } from "@/lib/materialVariance";

export interface MaterialStockTotals { stockInitial: number; entrees: number; sorties: number; stockRestant: number }
export interface MaterialStockReference { product_id: string; conversion: string; unit_ref: string }

/** Read-only explanation of one source line inside the actual usage calculation. */
export interface MaterialActualLine {
  name: string;
  sorties: number;
  miseEnPlace: number;
  sortiesTotal: number;
  nativeUnit: string;
  conversion: string;
  converted: number | null;
  unitRef: string;
}

/** Read-only breakdown of the existing actual usage; never a replacement calculation. */
export interface MaterialActualDetail {
  lines: MaterialActualLine[];
  totalSorties: number;
  nativeUnit: string;
  conversion: string;
  total: number | null;
  unit: string;
  conversionMissing: boolean;
}

const EMPTY_TOTALS: MaterialStockTotals = { stockInitial: 0, entrees: 0, sorties: 0, stockRestant: 0 };

function computeMaterialStockActuals(
  levels: StockLevel[], movements: StockMovement[], start: string, end: string,
  references: MaterialStockReference[], mep: Record<string, number>, weeklyRows: WeeklyTrackingOrderRecord[],
  overrides: Record<string, MaterialStockTotals>,
  stockUnits: Record<string, string> = {},
  initialTotals: Record<string, number> = {},
  initialStocks: Record<string, number> = {},
): { actuals: Record<string, MaterialActual>; details: Record<string, MaterialActualDetail> } {
  const refs = new Map(references.map(row => [row.product_id, row]));
  const totals: Record<string, MaterialStockTotals> = {};
  const priorNet: Record<string, number> = {};
  for (const level of levels) totals[level.productId] = { stockInitial: 0, entrees: 0, sorties: 0, stockRestant: 0 };
  for (const movement of movements) {
    const date = movement.date.slice(0, 10);
    const row = totals[movement.productId];
    if (!row || date > end) continue;
    const quantity = roundStockQuantity(movement.quantity);
    if (date < start) {
      const flow = movementFlow(movement, quantity);
      priorNet[movement.productId] = (priorNet[movement.productId] ?? 0) + flow.e - flow.s;
      continue;
    }
    { const f = movementFlow(movement, quantity); row.entrees += f.e; row.sorties += f.s; }
  }
  Object.assign(totals, overrides);
  // Ordinary products keep their own stock initial, so the period stock restant
  // matches the one displayed by Stock restant and the sorties total balance.
  const overridden = new Set(Object.keys(overrides));
  for (const level of levels) {
    const row = totals[level.productId];
    if (!row || overridden.has(level.productId)) continue;
    row.stockInitial = roundStockQuantity((Number(initialStocks[level.productId]) || 0) + (priorNet[level.productId] ?? 0));
    row.stockRestant = roundStockQuantity(row.stockInitial + row.entrees - row.sorties);
  }
  /** Sorties total = stock initial total + entrées − stock total, same rule as Stock restant. */
  const weeklyIds = new Set<string>([MACARON_AGG_ID, AMANDES_AGG_ID]);
  // GLACE vient entièrement du Suivi hebdo : même règle (SI total = Stock initial).
  for (const level of levels) if (level.productName === "GLACE" && overridden.has(level.productId)) weeklyIds.add(level.productId);
  const balance = (id: string, outputs: number, miseEnPlace: number) => {
    const row = totals[id];
    if (!row) return roundStockQuantity((Number(outputs) || 0) - (Number(miseEnPlace) || 0));
    // Suivi hebdo : SI total = Stock initial, comme dans Stock restant.
    return sortiesTotalFromBalance(weeklyIds.has(id) ? row.stockInitial : initialTotals[id], row.entrees,
      stockTotalFromRemaining(row.stockRestant, miseEnPlace), outputs, miseEnPlace);
  };
  const actuals: Record<string, MaterialActual> = {};
  const details: Record<string, MaterialActualDetail> = {};
  const add = (id: string, name: string, category: string, outputs: number, nativeUnit: string,
    sources?: { name: string; sorties: number; id?: string }[]) => {
    const miseEnPlace = mep[id] ?? 0;
    const quantity = balance(id, outputs, miseEnPlace);
    const ref = refs.get(id);
    const converted = stockReferenceQuantity(quantity, ref?.conversion ?? "");
    actuals[id] = { name, category, quantity: converted ?? quantity,
      unit: converted === null ? nativeUnit : ref?.unit_ref ?? nativeUnit,
      conversionMissing: converted === null };
    const lines: MaterialActualLine[] = (sources ?? [{ name, sorties: outputs }]).map((source, index) => ({
      name: source.name,
      sorties: roundStockQuantity(source.sorties),
      miseEnPlace: index === 0 ? miseEnPlace : 0,
      sortiesTotal: source.id
        ? balance(source.id, source.sorties, mep[source.id] ?? 0)
        : sources ? roundStockQuantity(source.sorties - (index === 0 ? miseEnPlace : 0)) : quantity,
      nativeUnit,
      conversion: "",
      converted: null,
      unitRef: nativeUnit,
    }));
    details[id] = { lines, totalSorties: quantity, nativeUnit,
      conversion: ref?.conversion ?? "", total: actuals[id].quantity, unit: actuals[id].unit,
      conversionMissing: converted === null };
  };
  for (const level of levels) add(level.productId, level.productName, level.category, totals[level.productId].sorties, level.unit);
  for (const row of stockRecipePeriodTotals(weeklyRows, start, end)) {
    totals[row.id] = row;
    weeklyIds.add(row.id);
    // These are already the native quantities displayed by the Stock restant article rows.
    const ref = refs.get(row.id);
    const nativeUnit = stockUnits[row.id] ?? (row.group === "Crème fraîche" ? "kg" : "STOCK");
    if (ref) add(row.id, row.name, row.category, row.sorties, nativeUnit);
    else {
      const miseEnPlace = mep[row.id] ?? 0;
      const sortiesTotal = balance(row.id, row.sorties, miseEnPlace);
      actuals[row.id] = { name: row.name, category: row.category, quantity: sortiesTotal,
        unit: nativeUnit };
      details[row.id] = { lines: [{ name: row.name, sorties: row.sorties, miseEnPlace, sortiesTotal, nativeUnit, conversion: "", converted: null, unitRef: nativeUnit }],
        totalSorties: sortiesTotal, nativeUnit, conversion: "", total: sortiesTotal, unit: nativeUnit, conversionMissing: false };
    }
  }
  for (const aggregate of getStockRecipeAggregates(levels.map(row => ({ id: row.productId, name: row.productName })))) {
    const nativeUnit = levels.find(row => aggregate.sourceIds.includes(row.productId))?.unit ?? "STOCK";
    const sources = aggregate.sourceIds.map(id => {
      const level = levels.find(row => row.productId === id);
      return { id, name: level?.productName ?? id, sorties: totals[id]?.sorties ?? 0 };
    });
    add(aggregate.id, aggregate.name, aggregate.category, sources.reduce((sum, source) => sum + source.sorties, 0), nativeUnit, sources);
    const ids = aggregate.sourceIds.filter(id => levels.some(row => row.productId === id));
    if (ids.length) {
      const referenceMap = Object.fromEntries(references.map(row => [row.product_id, { conversion: row.conversion, unitRef: row.unit_ref }]));
      const quantities = Object.fromEntries(ids.map(id => [id, balance(id, totals[id]?.sorties ?? 0, mep[id] ?? 0)]));
      const value = sumStockReferenceSources(ids, quantities, referenceMap, referenceMap[aggregate.id]);
      actuals[aggregate.id] = { name: aggregate.name, category: aggregate.category, quantity: value?.quantity ?? null,
        unit: value?.unit ?? "", conversionMissing: value === null };
      const lines = ids.map(id => {
        const own = referenceMap[id];
        const fallback = referenceMap[aggregate.id];
        const ref = own?.unitRef.trim() && own.conversion.trim() ? own : fallback;
        return { name: levels.find(row => row.productId === id)?.productName ?? id, sorties: totals[id]?.sorties ?? 0,
          miseEnPlace: mep[id] ?? 0, sortiesTotal: quantities[id], nativeUnit: stockUnits[id] ?? levels.find(row => row.productId === id)?.unit ?? nativeUnit,
          conversion: ref?.conversion ?? "", converted: ref?.unitRef ? stockReferenceQuantity(quantities[id], ref.conversion) : null, unitRef: ref?.unitRef ?? "" };
      });
      details[aggregate.id] = { lines, totalSorties: roundStockQuantity(Object.values(quantities).reduce((sum, n) => sum + n, 0)),
        nativeUnit, conversion: "", total: value?.quantity ?? null, unit: value?.unit ?? "", conversionMissing: value === null };
    }
  }
  const weekly = (articles: readonly string[]) => buildWeeklyAggregateTotals(weeklyRows, articles, date => date >= start && date <= end, false, false, start);
  const macaronTotals = weekly(MACARON_ARTICLES);
  totals[MACARON_AGG_ID] = macaronTotals;
  add(MACARON_AGG_ID, "MACARON (tous parfums)", "alimentaire", macaronTotals.sorties, "PIECE");
  const amandesTotals = weekly([AMANDES_WEEKLY_ARTICLE]);
  totals[AMANDES_AGG_ID] = amandesTotals;
  add(AMANDES_AGG_ID, "Amandes caramélisées", "alimentaire", amandesTotals.sorties, "kg");
  const siropCaramel = weekly([SIROP_CARAMEL_WEEKLY_ARTICLE]);
  const siropChocolat = totals[SIROP_CHOCOLAT_ALI_ID] ?? EMPTY_TOTALS;
  totals[SIROP_AGG_ID] = {
    stockInitial: roundStockQuantity(siropCaramel.stockInitial + siropChocolat.stockInitial),
    entrees: roundStockQuantity(siropCaramel.entrees + siropChocolat.entrees),
    sorties: roundStockQuantity(siropCaramel.sorties + siropChocolat.sorties),
    stockRestant: roundStockQuantity(siropCaramel.stockRestant + siropChocolat.stockRestant),
  };
  add(SIROP_AGG_ID, "Sirop caramel/chocolat", "alimentaire", siropCaramel.sorties + siropChocolat.sorties, "kg",
    [{ name: SIROP_CARAMEL_WEEKLY_ARTICLE, sorties: siropCaramel.sorties }, { name: "Sirop chocolat", sorties: siropChocolat.sorties }]);
  return { actuals, details };
}

/** Read-only period outputs, including PDV-specific and historical stock identities. */
export function buildMaterialStockActuals(
  levels: StockLevel[], movements: StockMovement[], start: string, end: string,
  references: MaterialStockReference[], mep: Record<string, number>, weeklyRows: WeeklyTrackingOrderRecord[],
  overrides: Record<string, MaterialStockTotals>,
  stockUnits: Record<string, string> = {},
  initialTotals: Record<string, number> = {},
  initialStocks: Record<string, number> = {},
): Record<string, MaterialActual> {
  return computeMaterialStockActuals(levels, movements, start, end, references, mep, weeklyRows, overrides,
    stockUnits, initialTotals, initialStocks).actuals;
}

/** Same calculation as buildMaterialStockActuals, plus the per-ingredient breakdown. */
export function buildMaterialActualDetails(
  levels: StockLevel[], movements: StockMovement[], start: string, end: string,
  references: MaterialStockReference[], mep: Record<string, number>, weeklyRows: WeeklyTrackingOrderRecord[],
  overrides: Record<string, MaterialStockTotals>,
  stockUnits: Record<string, string> = {},
  initialTotals: Record<string, number> = {},
  initialStocks: Record<string, number> = {},
): { actuals: Record<string, MaterialActual>; details: Record<string, MaterialActualDetail> } {
  return computeMaterialStockActuals(levels, movements, start, end, references, mep, weeklyRows, overrides,
    stockUnits, initialTotals, initialStocks);
}
