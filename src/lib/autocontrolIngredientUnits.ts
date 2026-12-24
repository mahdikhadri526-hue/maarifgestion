import { supabase } from "@/integrations/supabase/client";
import type { IngredientLine } from "@/lib/autocontrolData";

export const INGREDIENT_UNITS = ["g", "kg", "ml", "L", "pièce"] as const;
export const INGREDIENT_CONTROLS: Record<string, string[]> = {
  "Pâte à crêpe": ["Œuf", "Sucre granulé", "Beurre", "Lait", "Farine"],
  "Pâte à gaufre": ["Œuf", "Sucre granulé", "Beurre", "Lait", "Farine", "Levure déshydratée", "Sel"],
  "Cornet/Tulipe/Gaufrette": ["Farine", "Huile", "Sucre semoule", "Poudre vanille", "Sel", "Beurre"],
};
export type IngredientUnitSettings = Record<string, string>;
export const ingredientUnitKey = (fiche: string, name: string) => `${fiche}:${name}`;
export const ingredientUnit = (settings: IngredientUnitSettings, fiche: string, name: string) => settings[ingredientUnitKey(fiche, name)] ?? "g";
export function withIngredientUnits(ingredients: IngredientLine[], fiche: string, settings: IngredientUnitSettings): IngredientLine[] {
  return ingredients.map(i => ({ ...i, unit: ingredientUnit(settings, fiche, i.name) }));
}
export const ingredientQuantity = (i: IngredientLine) => `${i.quantity || "—"}${i.unit ? ` ${i.unit}` : ""}`;
export async function loadAutocontrolIngredientUnits(): Promise<IngredientUnitSettings> {
  const { data, error } = await supabase.from("autocontrol_ingredient_units").select("fiche_type,ingredient_name,unit");
  if (error) throw error;
  return Object.fromEntries((data ?? []).map(i => [ingredientUnitKey(i.fiche_type, i.ingredient_name), i.unit]));
}
export async function saveAutocontrolIngredientUnit(fiche: string, name: string, unit: string) {
  if (!INGREDIENT_CONTROLS[fiche]?.includes(name) || !INGREDIENT_UNITS.includes(unit as any)) throw new Error("Ingrédient ou unité invalide");
  const { error } = await supabase.from("autocontrol_ingredient_units").upsert({ fiche_type: fiche, ingredient_name: name, unit }, { onConflict: "fiche_type,ingredient_name" });
  if (error) throw error;
}