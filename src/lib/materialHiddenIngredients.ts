import { supabase } from "@/integrations/supabase/client";

const LEGACY_KEY = "material-hidden-ingredients";

// Ingredients hidden on this device before the list was shared; uploaded once, then cleared.
export function readLegacyHiddenIngredients(): string[] {
  try {
    const value: unknown = JSON.parse(localStorage.getItem(LEGACY_KEY) ?? "[]");
    return Array.isArray(value) ? [...new Set(value.filter((id): id is string => typeof id === "string" && !!id))] : [];
  } catch { return []; }
}

export async function setMaterialIngredientHidden(pdvId: string, ingredientId: string, hidden: boolean): Promise<void> {
  const table = supabase.from("material_hidden_ingredients");
  const { error } = hidden
    ? await table.upsert({ pdv_id: pdvId, ingredient_id: ingredientId }, { onConflict: "pdv_id,ingredient_id", ignoreDuplicates: true })
    : await table.delete().eq("pdv_id", pdvId).eq("ingredient_id", ingredientId);
  if (error) throw error;
}

/** Hidden ingredients of the PDV, shared by all its devices. */
export async function loadMaterialHiddenIngredients(pdvId: string): Promise<string[]> {
  const legacy = readLegacyHiddenIngredients();
  if (legacy.length) {
    const { error } = await supabase.from("material_hidden_ingredients")
      .upsert(legacy.map(ingredient_id => ({ pdv_id: pdvId, ingredient_id })), { onConflict: "pdv_id,ingredient_id", ignoreDuplicates: true });
    if (error) throw error;
    localStorage.removeItem(LEGACY_KEY);
  }
  const { data, error } = await supabase.from("material_hidden_ingredients").select("ingredient_id").eq("pdv_id", pdvId).order("ingredient_id").limit(5000);
  if (error) throw error;
  return (data ?? []).map(row => row.ingredient_id);
}
