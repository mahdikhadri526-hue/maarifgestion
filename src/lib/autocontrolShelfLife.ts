import type { FicheType } from "@/lib/autocontrolData";
import { supabase } from "@/integrations/supabase/client";

export const SHELF_LIFE_CONTROLS = [
  { key: "Oranges/Bigarreaux confits:Orange confit", label: "Orange confit", days: 20 },
  { key: "Oranges/Bigarreaux confits:Bigarreaux confits", label: "Bigarreaux confits", days: 51 },
  { key: "Décoration", label: "Décoration", days: null },
  { key: "Panaché", label: "Panaché", days: 90 },
  { key: "Cornet/Tulipe/Gaufrette", label: "Cornet / Tulipe / Gaufrette", days: 20 },
  { key: "Pâte à gaufre", label: "Pâte à gaufre", days: null },
  { key: "Pâte à crêpe", label: "Pâte à crêpe", days: null },
  { key: "Autre", label: "Autre", days: null },
] as const;
export type ShelfLifeSettings = Record<string, number>;
export function shelfLifeKey(fiche: FicheType, article: string): string {
  return fiche === "Oranges/Bigarreaux confits" ? `${fiche}:${article}` : fiche;
}
export function autocontrolShelfLife(fiche: FicheType, article: string, settings: ShelfLifeSettings = {}): number | null {
  const key = shelfLifeKey(fiche, article);
  const control = SHELF_LIFE_CONTROLS.find(item => item.key === key);
  return control ? settings[key] ?? control.days : null;
}
export function autocontrolDlc(date: string, days: number | null): string {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || days == null || !Number.isInteger(days) || days < 0 || days > 3650) return "";
  const value = new Date(`${date}T12:00:00Z`);
  if (!Number.isFinite(value.getTime()) || value.toISOString().slice(0, 10) !== date) return "";
  value.setUTCDate(value.getUTCDate() + days);
  return value.toISOString().slice(0, 10);
}
export async function loadAutocontrolShelfLife(pdvId: string): Promise<ShelfLifeSettings> {
  const { data, error } = await supabase.from("autocontrol_shelf_life_settings").select("control_key,shelf_life_days").eq("pdv_id", pdvId);
  if (error) throw error;
  return Object.fromEntries((data ?? []).map(row => [row.control_key, row.shelf_life_days]));
}
export async function saveAutocontrolShelfLife(pdvId: string, key: string, days: number | null) {
  if (!SHELF_LIFE_CONTROLS.some(item => item.key === key)) throw new Error("Type de fiche invalide");
  if (days != null && (!Number.isInteger(days) || days < 0 || days > 3650)) throw new Error("Saisissez un nombre entier entre 0 et 3650 jours");
  const result = days == null
    ? await supabase.from("autocontrol_shelf_life_settings").delete().eq("pdv_id", pdvId).eq("control_key", key)
    : await supabase.from("autocontrol_shelf_life_settings").upsert({ pdv_id: pdvId, control_key: key, shelf_life_days: days }, { onConflict: "pdv_id,control_key" });
  if (result.error) throw result.error;
}