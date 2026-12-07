import { supabase } from "@/lib/db";
import { fetchAllRows } from "@/lib/supabasePaginate";
import { getStockLevels, getMovements, getInitialStocks, getProductUnits, getProductUnitConfigs, movementPiecesToDisplay, movementFlow, getGlaceAggregateForRange, getToppingsBreakdown } from "@/lib/stockData";
import { buildWeeklyAggregateTotals, type WeeklyTrackingOrderRecord } from "@/lib/stockWeeklyAggregates";
import { stockRecipeIngredients, getStockRecipeAggregates } from "@/lib/stockRecipeIngredients";
import { WEEKLY_ALL_ARTICLES } from "@/lib/weeklyArticles";
import { sortiesTotalFromBalance, stockTotalFromRemaining } from "@/lib/stockInitialTotal";
import { stockReferenceQuantity, sumStockReferenceSources } from "@/lib/stockReference";
import type { MaterialActual } from "@/lib/materialVariance";
import type { MaterialActualDetail, MaterialActualLine } from "@/lib/materialStockActuals";

export type CustomStockGroup = { id: string; pdv_id: string; name: string; source_ids: string[]; exported: boolean };
export type GroupSource = { id: string; name: string; category: string; unit: string; stockInitial: number; entrees: number; sorties: number; stockRestant: number; weekly?: boolean };
export const groupIngredientId = (group: CustomStockGroup) => group.source_ids.length === 1 ? group.source_ids[0] : group.id;
export const normalizedGroupUnit = (value: string) => {
  const unit = value.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toUpperCase().trim();
  if (["KILO", "KG"].includes(unit)) return "kg";
  if (["LITRE", "L"].includes(unit)) return "L";
  if (["PIECE", "PIECES"].includes(unit)) return "pièce";
  return unit;
};

/** Sum source calculations, never replace their identities or combine different units. */
export function combineStockSources(ids: string[], sources: GroupSource[], mep: Record<string, number> = {}, previous: Record<string, number> = {}, references?: Record<string, { conversion: string; unitRef: string }>, groupReference?: { conversion: string; unitRef: string }) {
  const unique = [...new Set(ids)];
  const parts = unique.map(id => sources.find(row => row.id === id));
  if (!unique.length || parts.some(row => !row)) throw new Error("Un produit du regroupement est indisponible.");
  const rows = parts.filter((row): row is GroupSource => !!row);
  const nativeUnit = normalizedGroupUnit(rows[0].unit);
  const mixedNativeUnits = !nativeUnit || rows.some(row => normalizedGroupUnit(row.unit) !== nativeUnit);
  const referenceUnit = references ? sumGroupReferenceColumn(unique, Object.fromEntries(rows.map(row => [row.id, 0])), references, groupReference) : null;
  if (mixedNativeUnits && !referenceUnit) throw new Error("Choisissez des produits avec la même unité de stock ou des conversions vers la même unité Réf.");
  const configuredRefs = rows.map(row => references?.[row.id] ?? groupReference).filter(ref => ref?.unitRef.trim() && ref.conversion.trim());
  if (configuredRefs.length === rows.length && !referenceUnit) throw new Error("Choisissez des produits avec la même unité Réf.");
  const unit = mixedNativeUnits ? referenceUnit?.unit ?? nativeUnit : nativeUnit;
  const sum = (read: (row: GroupSource) => number) => {
    if (mixedNativeUnits && references) {
      const converted = sumGroupReferenceColumn(unique, Object.fromEntries(rows.map(row => [row.id, read(row)])), references, groupReference);
      if (!converted) throw new Error("Conversions Réf. manquantes ou incompatibles.");
      return converted.quantity;
    }
    return Number(rows.reduce((total, row) => total + read(row), 0).toFixed(4));
  };
  // Sources du Suivi hebdo (et GLACE) : SI total = Stock initial, comme dans Stock restant.
  const initialTotalOf = (row: GroupSource) => row.weekly ? row.stockInitial : previous[row.id];
  const completePrevious = rows.every(row => initialTotalOf(row) !== undefined);
  return { unit, rows, stockInitial: sum(row => row.stockInitial), entrees: sum(row => row.entrees), sorties: sum(row => row.sorties), stockRestant: sum(row => row.stockRestant),
    miseEnPlace: sum(row => mep[row.id] ?? 0), sortiesTotal: sum(row => sortiesTotalFromBalance(initialTotalOf(row), row.entrees, stockTotalFromRemaining(row.stockRestant, mep[row.id] ?? 0), row.sorties, mep[row.id] ?? 0)),
    initialTotal: completePrevious ? sum(row => initialTotalOf(row)) : undefined,
    stockTotal: sum(row => stockTotalFromRemaining(row.stockRestant, mep[row.id] ?? 0)) };
}

/** Reference columns add each source's converted column, not a conversion of the group sum. */
export function sumGroupReferenceColumn(
  ids: string[], quantities: Record<string, number | undefined>,
  references: Record<string, { conversion: string; unitRef: string }>,
  groupReference?: { conversion: string; unitRef: string },
) {
  return sumStockReferenceSources(ids, quantities, references, groupReference);
}

/** Material actuals read the exact source sum used by Sorties total Réf. */
export function customGroupMaterialActual(
  group: CustomStockGroup, sources: GroupSource[], mep: Record<string, number>,
  references: Record<string, { conversion: string; unitRef: string }>,
  previous: Record<string, number> = {},
): MaterialActual {
  const rows = [...new Set(group.source_ids)].map(id => sources.find(row => row.id === id)).filter((row): row is GroupSource => !!row);
  const quantities = Object.fromEntries(rows.map(row => [
    row.id, combineStockSources([row.id], sources, mep, previous).sortiesTotal,
  ]));
  const reference = sumGroupReferenceColumn(group.source_ids, quantities, references, references[groupIngredientId(group)]);
  return {
    name: group.name, category: rows[0]?.category ?? "alimentaire",
    quantity: reference?.quantity ?? null, unit: reference?.unit ?? "",
    conversionMissing: reference === null,
  };
}

/** Read-only breakdown of the group actual: each source keeps its own conversion. */
export function customGroupMaterialActualDetail(
  group: CustomStockGroup, sources: GroupSource[], mep: Record<string, number>,
  references: Record<string, { conversion: string; unitRef: string }>,
  previous: Record<string, number> = {},
): MaterialActualDetail {
  const sameNativeUnit = group.source_ids.every(id => normalizedGroupUnit(sources.find(row => row.id === id)?.unit ?? "") === normalizedGroupUnit(sources.find(row => row.id === group.source_ids[0])?.unit ?? ""));
  const total = combineStockSources(group.source_ids, sources, mep, previous, sameNativeUnit ? undefined : references, references[groupIngredientId(group)]);
  const groupReference = references[groupIngredientId(group)];
  const lines: MaterialActualLine[] = total.rows.map(row => {
    const sortiesTotal = combineStockSources([row.id], sources, mep, previous).sortiesTotal;
    const own = references[row.id];
    const ref = own?.unitRef.trim() && own.conversion.trim() ? own : groupReference?.unitRef.trim() && groupReference.conversion.trim() ? groupReference : own;
    const converted = ref?.unitRef.trim() ? stockReferenceQuantity(sortiesTotal, ref.conversion) : null;
    return { name: row.name, sorties: row.sorties, miseEnPlace: mep[row.id] ?? 0, sortiesTotal,
      nativeUnit: row.unit, conversion: ref?.conversion ?? "", converted, unitRef: ref?.unitRef ?? row.unit };
  });
  const actual = customGroupMaterialActual(group, sources, mep, references, previous);
  return { lines, totalSorties: total.sortiesTotal, nativeUnit: total.unit, conversion: "",
    total: actual.quantity, unit: actual.unit, conversionMissing: actual.conversionMissing ?? false };
}

export async function loadCustomStockGroups() {
  return fetchAllRows<CustomStockGroup>(() => supabase.from("stock_product_groups").select("*").order("created_at"));
}
export async function saveCustomStockGroup(group: CustomStockGroup) {
  const { error } = await supabase.from("stock_product_groups").upsert(group);
  if (error) throw error;
}

/** Same read-only stock formulas and article identities as Stock restant. */
export async function loadGroupSources(start?: string, end?: string): Promise<GroupSource[]> {
  const [levels, movements, initial, units, configs, weekly] = await Promise.all([
    getStockLevels(), getMovements(), getInitialStocks(), getProductUnits(), getProductUnitConfigs(),
    fetchAllRows<WeeklyTrackingOrderRecord>(() => supabase.from("weekly_tracking").select("article,stock_initial,entrees,sorties,day_of_week,week_start,row_index").eq("fiche_type", "Mouvement glaces & tartes")),
  ]);
  const match = (date: string) => (!start || date >= start) && (!end || date <= end);
  const sources: GroupSource[] = levels.map(level => {
    let stockInitial = level.stockInitial, entrees = level.totalEntrees, sorties = level.totalSorties, stockRestant = level.stockRestant;
    if (start || end) {
      const daily = new Map<string, { e: number; s: number }>();
      for (const move of movements.filter(move => move.productId === level.productId)) {
        const date = move.date.slice(0, 10);
        const day = daily.get(date) ?? { e: 0, s: 0 };
        const qty = movementPiecesToDisplay(move.quantity, units[level.productId] ?? "PIECE", configs[level.productId], level.productId);
        { const f = movementFlow(move, qty); day.e += f.e; day.s += f.s; }
        daily.set(date, day);
      }
      let current = initial[level.productId] ?? 0;
      stockInitial = current; entrees = 0; sorties = 0;
      let began = false;
      for (const [date, day] of [...daily].sort(([a], [b]) => a.localeCompare(b))) {
        if (end && date > end) break;
        if (match(date)) {
          if (!began) { stockInitial = current; began = true; }
          entrees += day.e; sorties += day.s;
        }
        current += day.e - day.s;
        if (start && date < start) stockInitial = current;
      }
      stockRestant = current;
    }
    return { id: level.productId, name: level.productName, category: level.category, unit: units[level.productId] ?? level.unit, stockInitial, entrees, sorties, stockRestant };
  });
  await Promise.all(sources.map(async row => {
    if (row.name === "GLACE") Object.assign(row, await getGlaceAggregateForRange(start, end), { weekly: true });
    if (row.name === "TOPPINGS") {
      const parts = await getToppingsBreakdown(start || end ? match : null, date => !!start && date < start, {});
      for (const key of ["stockInitial", "entrees", "sorties", "stockRestant"] as const) row[key] = parts.reduce((sum, part) => sum + part[key], 0);
    }
  }));
  const articles = [...new Set([...WEEKLY_ALL_ARTICLES, ...stockRecipeIngredients.map(row => row.name)])];
  for (const name of articles) {
    const known = stockRecipeIngredients.find(row => row.name === name);
    const id = known?.id ?? name;
    if (sources.some(row => row.id === id)) continue;
    sources.push({ id, name, category: "alimentaire", unit: units[id] ?? (known?.group === "Crème fraîche" ? "KILO" : "STOCK"), ...buildWeeklyAggregateTotals(weekly, [name], match, !start && !end, false, start), weekly: true });
  }
  for (const aggregate of getStockRecipeAggregates(levels.map(row => ({ id: row.productId, name: row.productName })))) {
    try {
      const sum = combineStockSources(aggregate.sourceIds.filter(id => sources.some(row => row.id === id)), sources);
      sources.push({ id: aggregate.id, name: aggregate.name, category: aggregate.category, ...sum });
    } catch { /* Incompatible aggregates cannot be used as a custom source. */ }
  }
  return sources;
}