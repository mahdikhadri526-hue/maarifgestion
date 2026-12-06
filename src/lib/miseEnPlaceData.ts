import { supabase } from "@/lib/db";
import { requireCurrentPdvId } from "@/lib/pdvStore";

/** Lundi (YYYY-MM-DD) de la semaine contenant la date donnée. */
export function weekStartOf(d: Date = new Date()): string {
  const x = new Date(d.getFullYear(), d.getMonth(), d.getDate());
  const day = (x.getDay() + 6) % 7;
  x.setDate(x.getDate() - day);
  const m = String(x.getMonth() + 1).padStart(2, "0");
  const dd = String(x.getDate()).padStart(2, "0");
  return `${x.getFullYear()}-${m}-${dd}`;
}

// Semaine fixe utilisée pour la valeur unique du stock restant (comportement d'origine).
const SINGLE_WEEK = "2000-01-03"; // un lundi

/**
 * Mise en place : une seule valeur par produit (comportement d'origine).
 * La table garde une colonne week_start ; on lit la dernière valeur connue
 * et on écrit toujours sur la semaine fixe.
 */
export async function getMiseEnPlaceStocks(legacyOnly = false): Promise<Record<string, number>> {
  const pdvId = requireCurrentPdvId();
  let q = (supabase as any)
    .from("mise_en_place_stocks")
    .select("product_id, quantity, week_start")
    .eq("pdv_id", pdvId);
  if (legacyOnly) q = q.eq("week_start", SINGLE_WEEK);
  const { data, error } = await q.order("week_start", { ascending: false });
  if (error) throw error;
  const map: Record<string, number> = {};
  for (const row of (data || []) as any[]) {
    if (row.product_id in map) continue;
    map[row.product_id] = Number(row.quantity) || 0;
  }
  return map;
}

export async function setMiseEnPlaceStock(productId: string, quantity: number) {
  const pdvId = requireCurrentPdvId();
  const { error } = await (supabase as any)
    .from("mise_en_place_stocks")
    .upsert(
      {
        pdv_id: pdvId,
        product_id: productId,
        quantity,
        week_start: SINGLE_WEEK,
        entry_date: mepRowDate({ week_start: SINGLE_WEEK }),
      },
      { onConflict: "pdv_id,product_id,entry_date" }
    );
  if (error) throw error;
}

/**
 * Valeurs applicables à une semaine : pour chaque produit, la dernière saisie
 * faite à cette semaine ou avant (reprise jusqu'au prochain comptage).
 */
export async function getMiseEnPlaceStocksUpToWeek(weekStart: string): Promise<Record<string, number>> {
  const pdvId = requireCurrentPdvId();
  const { data, error } = await (supabase as any)
    .from("mise_en_place_stocks")
    .select("product_id, quantity, week_start")
    .eq("pdv_id", pdvId)
    .lte("week_start", weekStart)
    .neq("week_start", SINGLE_WEEK)
    .order("week_start", { ascending: false });
  if (error) throw error;
  const map: Record<string, number> = {};
  for (const row of (data || []) as any[]) {
    if (row.product_id in map) continue;
    map[row.product_id] = Number(row.quantity) || 0;
  }
  return map;
}

/** Valeurs enregistrées pour une semaine précise (lundi ISO). */
export async function getMiseEnPlaceStocksForWeek(weekStart: string, entryDate?: string): Promise<Record<string, number>> {
  const pdvId = requireCurrentPdvId();
  let q = (supabase as any)
    .from("mise_en_place_stocks")
    .select("product_id, quantity")
    .eq("pdv_id", pdvId)
    .eq("week_start", weekStart);
  // Saisie du jour : seules les lignes datées de ce jour. Une ancienne ligne
  // hebdomadaire dont la clé est ce lundi appartient à son jour de comptage.
  if (entryDate) q = q.eq("entry_date", entryDate);
  const { data, error } = await q;
  if (error) throw error;
  const map: Record<string, number> = {};
  for (const row of (data || []) as any[]) {
    map[row.product_id] = Number(row.quantity) || 0;
  }
  return map;
}

export type PackagingMepInputs = { mepGrams: string; mepDirectPieces: string };

export async function getPackagingMepInputsForWeek(weekStart: string, entryDate?: string): Promise<Record<string, PackagingMepInputs>> {
  let q = supabase.from("mise_en_place_stocks")
    .select("product_id, mep_grams, mep_direct_pieces")
    .eq("pdv_id", requireCurrentPdvId()).eq("week_start", weekStart);
  if (entryDate) q = q.eq("entry_date", entryDate);
  const { data, error } = await q;
  if (error) throw error;
  return Object.fromEntries((data ?? []).map(row => [row.product_id, {
    mepGrams: row.mep_grams ?? "", mepDirectPieces: row.mep_direct_pieces ?? "",
  }]));
}

export async function setMiseEnPlaceStockForWeek(productId: string, quantity: number, weekStart: string, inputs?: PackagingMepInputs, entryDate?: string) {
  const pdvId = requireCurrentPdvId();
  const { error } = await (supabase as any)
    .from("mise_en_place_stocks")
    .upsert(
      { pdv_id: pdvId, product_id: productId, quantity, week_start: weekStart,
        // Chaque jour possède sa propre ligne. Seule une correction du même
        // produit au même jour peut la mettre à jour, jamais un autre jour.
        entry_date: entryDate ?? mepRowDate({ week_start: weekStart }),
        ...(inputs ? { mep_grams: inputs.mepGrams, mep_direct_pieces: inputs.mepDirectPieces } : {}),
      },
      { onConflict: "pdv_id,product_id,entry_date" }
    );
  if (error) throw error;
}

/**
 * Totaux des saisies mise en place sur une période : somme par produit des
 * quantités dont le jour de comptage tombe dans [start, end] (bornes ISO
 * incluses, null = sans borne). La semaine chevauchant la fin du mois est
 * rattachée au mois qui se termine via inventoryDayOfWeek. La valeur unique héritée
 * (semaine fixe) est exclue. Lecture seule : aucune donnée n'est modifiée.
 */
/**
 * Mise en place de clôture d'une période : la MEP est un comptage ponctuel,
 * donc le Stock total d'une période est celui de son dernier jour (borné à
 * aujourd'hui), comme en filtre Jour. Les saisies ne sont jamais additionnées.
 */
export function mepClosingDate(end: string, today = new Date(), latestEntryDate?: string | null): string {
  const t = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, "0")}-${String(today.getDate()).padStart(2, "0")}`;
  if (end <= t) return end;
  // Une saisie déjà faite après aujourd'hui (jusqu'à la fin de période) reste
  // la clôture, comme en filtre Jour sur ce même jour.
  return latestEntryDate && latestEntryDate > t ? (latestEntryDate > end ? end : latestEntryDate) : t;
}

export async function getMiseEnPlaceClosingForPeriod(end: string): Promise<Record<string, number>> {
  const pdvId = requireCurrentPdvId();
  const { data, error } = await (supabase as any)
    .from("mise_en_place_stocks")
    .select("product_id, quantity, week_start, entry_date")
    .eq("pdv_id", pdvId)
    .neq("week_start", SINGLE_WEEK);
  if (error) throw error;
  const rows = (data || []) as { product_id: string; quantity: number; week_start: string; entry_date?: string | null }[];
  const latest = rows.map(mepRowDate).filter(date => date <= end).sort().pop() ?? null;
  const day = mepClosingDate(end, new Date(), latest);
  return mepTotalsFromRows(rows, day, day);
}

export async function getMiseEnPlaceTotalsForPeriod(start: string | null, end: string | null): Promise<Record<string, number>> {
  const pdvId = requireCurrentPdvId();
  const { data, error } = await (supabase as any)
    .from("mise_en_place_stocks")
    .select("product_id, quantity, week_start, entry_date")
    .eq("pdv_id", pdvId)
    .neq("week_start", SINGLE_WEEK);
  if (error) throw error;
  return mepTotalsFromRows((data || []) as any[], start, end);
}

/**
 * Règle de calcul des totaux : on additionne par produit les quantités dont
 * le jour de comptage de la semaine tombe dans [start, end] (bornes ISO
 * incluses, null = sans borne).
 */
export function mepRowDate(row: { week_start: string; entry_date?: string | null }): string {
  if (row.entry_date) return row.entry_date;
  const inv = inventoryDayOfWeek(row.week_start);
  return `${inv.getFullYear()}-${String(inv.getMonth() + 1).padStart(2, "0")}-${String(inv.getDate()).padStart(2, "0")}`;
}

export function mepTotalsFromRows(
  rows: { product_id: string; quantity: number; week_start: string; entry_date?: string | null }[],
  start: string | null,
  end: string | null,
): Record<string, number> {
  const totals: Record<string, number> = {};
  for (const row of rows) {
    const iso = mepRowDate(row);
    if (start && iso < start) continue;
    if (end && iso > end) continue;
    totals[row.product_id] = (totals[row.product_id] ?? 0) + (Number(row.quantity) || 0);
  }
  return totals;
}

/**
 * Jour de comptage : le dimanche, sauf pour la semaine contenant la fin
 * du mois — alors le dernier jour du mois. Les clés restent des lundis ISO.
 */
export function inventoryDayOfWeek(weekStart: string): Date {
  const monday = new Date(weekStart + "T00:00:00");
  const sunday = new Date(monday);
  sunday.setDate(sunday.getDate() + 6);
  const monthEnd = new Date(monday.getFullYear(), monday.getMonth() + 1, 0);
  if (monthEnd >= monday && monthEnd <= sunday) {
    return monthEnd;
  }
  return sunday;
}

/** Saisie ouverte chaque jour en filtre « Jour » ; les cumuls restent en lecture seule. */
export function canEditMiseEnPlace(mode: string, _day: string, _weekStart: string): boolean {
  return mode === "day";
}

export const canEditPackagingMep = canEditMiseEnPlace;
