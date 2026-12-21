import { supabase } from "@/lib/db";
import { sortFifoByLot } from "@/lib/lotAge";
import { fetchAllRows } from "@/lib/supabasePaginate";

const DAYS = ["Lundi", "Mardi", "Mercredi", "Jeudi", "Vendredi", "Samedi", "Dimanche"];
const FICHE = "Mouvement glaces & tartes";

/** Parfums disponibles = articles du suivi hebdo « Mouvement glaces » (hors crème fraîche). */
export const GLACE_PARFUMS = [
  "Nougat", "Praliné", "Vanille", "Chocolat", "Pistache", "Caramel", "Moka",
  "Parfait", "Fraise", "Framboise", "Orange", "Mangue", "Citron", "Pêche",
  "Banane", "Citron menthe", "Orange cannelle", "Réglisse",
];

const num = (v: unknown) => {
  const n = Number(v);
  return Number.isFinite(n) ? n : 0;
};

/**
 * Calcule, par parfum, le lot le plus ancien encore disponible (FIFO)
 * d'après le suivi hebdomadaire « Mouvement glaces ».
 */
export async function fetchGlaceFifoLots(): Promise<Record<string, string>> {
  let data: any[];
  try {
    data = await fetchAllRows<any>(() =>
      supabase
        .from("weekly_tracking")
        .select("article, week_start, day_of_week, row_index, stock_initial, entrees, sorties, lot_number")
        .eq("fiche_type", FICHE)
        .in("article", GLACE_PARFUMS)
        .order("week_start", { ascending: true })
        .order("row_index", { ascending: true }),
    );
  } catch {
    return {};
  }

  const byArticle = new Map<string, any[]>();
  for (const r of data) {
    if (!r.article) continue;
    const list = byArticle.get(r.article) ?? [];
    list.push(r);
    byArticle.set(r.article, list);
  }

  const result: Record<string, string> = {};

  for (const [article, rows] of byArticle) {
    const keys = Array.from(
      new Set(rows.map((r) => `${r.week_start}|${r.day_of_week}`)),
    ).sort((a, b) => {
      const [wa, da] = a.split("|");
      const [wb, db] = b.split("|");
      return wa.localeCompare(wb) || DAYS.indexOf(da) - DAYS.indexOf(db);
    });

    let batches: { lot: string; remaining: number }[] = [];

    for (const key of keys) {
      const dayRows = rows
        .filter((r) => `${r.week_start}|${r.day_of_week}` === key)
        .sort((a, b) => (a.row_index ?? 0) - (b.row_index ?? 0));

      const siRow = dayRows.find((r) => r.stock_initial != null && r.stock_initial !== "");
      if (siRow) {
        const target = num(siRow.stock_initial);
        const total = batches.reduce((s, b) => s + b.remaining, 0);
        if (total > target) {
          let excess = total - target;
          for (const b of [...batches.filter((b) => !b.lot), ...batches.filter((b) => !!b.lot)]) {
            if (excess <= 0) break;
            const take = Math.min(b.remaining, excess);
            b.remaining -= take;
            excess -= take;
          }
        } else if (total < target) {
          batches.push({ lot: "", remaining: target - total });
        }
      }

      for (const r of dayRows) {
        const q = num(r.entrees);
        if (q > 0) batches.push({ lot: (r.lot_number ?? "").toString().trim(), remaining: q });
      }

      sortFifoByLot(batches, dayRows[0]?.week_start, true);
      let need = dayRows.reduce((s, r) => s + num(r.sorties), 0);
      for (const b of [...batches.filter((b) => !!b.lot), ...batches.filter((b) => !b.lot)]) {
        if (need <= 0) break;
        if (b.remaining <= 0) continue;
        const take = Math.min(b.remaining, need);
        b.remaining -= take;
        need -= take;
      }

      batches = batches.filter((b) => b.remaining > 0);
    }

    const oldest = batches.find((b) => b.lot);
    if (oldest) result[article] = oldest.lot;
    else {
      // Repli : dernier n° de lot connu pour ce parfum (aucun lot tracé restant)
      const sorted = [...rows].sort((a, b) => {
        const ka = `${a.week_start}`;
        const kb = `${b.week_start}`;
        return (
          ka.localeCompare(kb) ||
          DAYS.indexOf(a.day_of_week) - DAYS.indexOf(b.day_of_week) ||
          (a.row_index ?? 0) - (b.row_index ?? 0)
        );
      });
      for (let i = sorted.length - 1; i >= 0; i--) {
        const lot = (sorted[i].lot_number ?? "").toString().trim();
        if (lot) {
          result[article] = lot;
          break;
        }
      }
    }
  }

  return result;
}

/** Trois derniers n° de lot distincts saisis par parfum (plus récent en premier). */
export async function fetchGlaceRecentLots(limit = 3): Promise<Record<string, string[]>> {
  let data: any[];
  try {
    data = await fetchAllRows<any>(() =>
      supabase
        .from("weekly_tracking")
        .select("article, week_start, day_of_week, row_index, lot_number")
        .eq("fiche_type", FICHE)
        .in("article", GLACE_PARFUMS)
        .not("lot_number", "is", null),
    );
  } catch {
    return {};
  }
  const sorted = [...data].sort(
    (a, b) =>
      `${b.week_start}`.localeCompare(`${a.week_start}`) ||
      DAYS.indexOf(b.day_of_week) - DAYS.indexOf(a.day_of_week) ||
      (b.row_index ?? 0) - (a.row_index ?? 0),
  );
  const out: Record<string, string[]> = {};
  for (const r of sorted) {
    const lot = (r.lot_number ?? "").toString().trim();
    if (!lot || !r.article) continue;
    const list = (out[r.article] ??= []);
    if (list.length < limit && !list.includes(lot)) list.push(lot);
  }
  return out;
}

/**
 * Lots par article, classés FIFO (plus ancien encore en stock en premier),
 * complétés par les derniers lots saisis si besoin. Toute fiche « Mouvement glaces & tartes ».
 */
export async function fetchFifoLotChoices(
  article: string,
  limit = 3,
  options?: { fallbackToReferencePdv?: boolean },
): Promise<string[]> {
  let rows: any[] = [];
  try {
    rows = await fetchAllRows<any>(() =>
      supabase
        .from("weekly_tracking")
        .select("week_start, day_of_week, row_index, stock_initial, entrees, sorties, lot_number")
        .eq("fiche_type", FICHE)
        .eq("article", article),
    );
  } catch {
    rows = [];
  }
  const splitLots = (v: unknown) =>
    (v ?? "").toString().split(/[\n;]+/).map((s) => s.trim()).filter((s) => s && s.toLowerCase() !== "null");
  const hasAnyLot = (list: any[]) => list.some((r) => splitLots(r.lot_number).length > 0);
  if (!hasAnyLot(rows) && options?.fallbackToReferencePdv) {
    try {
      rows = await fetchAllRows<any>(() =>
        (supabase as any).rpc("get_reference_weekly_lots", { _article: article }),
      );
    } catch {
      return [];
    }
  }
  if (rows.length === 0) return [];
  const cmp = (a: any, b: any) =>
    `${a.week_start}`.localeCompare(`${b.week_start}`) ||
    DAYS.indexOf(a.day_of_week) - DAYS.indexOf(b.day_of_week) ||
    (a.row_index ?? 0) - (b.row_index ?? 0);
  rows.sort(cmp);

  let batches: { lot: string; remaining: number }[] = [];
  const keys = Array.from(new Set(rows.map((r) => `${r.week_start}|${r.day_of_week}`)));
  for (const key of keys) {
    const dayRows = rows.filter((r) => `${r.week_start}|${r.day_of_week}` === key);
    const siRow = dayRows.find((r) => r.stock_initial != null && r.stock_initial !== "");
    if (siRow) {
      const target = num(siRow.stock_initial);
      const total = batches.reduce((s, b) => s + b.remaining, 0);
      if (total > target) {
        let excess = total - target;
        for (const b of batches) {
          if (excess <= 0) break;
          const take = Math.min(b.remaining, excess);
          b.remaining -= take;
          excess -= take;
        }
      } else if (total < target) batches.unshift({ lot: "", remaining: target - total });
    }
    for (const r of dayRows) {
      const q = num(r.entrees);
      if (q <= 0) continue;
      const lots = splitLots(r.lot_number);
      if (lots.length === 0) batches.push({ lot: "", remaining: q });
      else lots.forEach((l) => batches.push({ lot: l, remaining: q / lots.length }));
    }
    sortFifoByLot(batches, dayRows[0]?.week_start, GLACE_PARFUMS.includes(article));
    let need = dayRows.reduce((s, r) => s + num(r.sorties), 0);
    for (const b of batches) {
      if (need <= 0) break;
      const take = Math.min(b.remaining, need);
      b.remaining -= take;
      need -= take;
    }
    batches = batches.filter((b) => b.remaining > 1e-9);
  }
  const out: string[] = [];
  for (const b of batches) if (b.lot && !out.includes(b.lot)) out.push(b.lot);
  if (out.length < limit) {
    for (let i = rows.length - 1; i >= 0 && out.length < limit; i--) {
      for (const l of splitLots(rows[i].lot_number)) if (out.length < limit && !out.includes(l)) out.push(l);
    }
  }
  return out.slice(0, limit);
}
