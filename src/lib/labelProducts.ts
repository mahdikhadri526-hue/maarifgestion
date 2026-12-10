import { supabase } from "@/integrations/supabase/client";
import { fetchAllRows } from "@/lib/supabasePaginate";
import { validateLabel, type LabelFields } from "@/lib/labelPrinting";

export type LabelProduct = {
  id: string;
  pdv_id: string;
  name: string;
  production_date: string;
  dlc: string;
  lot: string;
  ingredients: string;
  allergens: string;
  custom_lines: string;
  category?: string;
  shelf_life_days?: number | null;
};

export function isMiseEnPlaceCategory(name?: string) {
  return (name ?? "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").trim().toLowerCase().replace(/\s+/g, " ") === "mise en place";
}

export function dlcFromShelfLife(production: string, days: number | null | undefined): string {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(production) || days == null || !Number.isInteger(days) || days < 0) return "";
  const date = new Date(`${production}T12:00:00Z`);
  date.setUTCDate(date.getUTCDate() + days);
  return date.toISOString().slice(0, 10);
}

export function labelProductFields(row: LabelProduct): LabelFields {
  return { nom: row.name, production: row.production_date, dlc: row.dlc, lot: row.lot, ingredients: row.ingredients, allergenes: row.allergens, lignes: row.custom_lines };
}

export async function loadLabelProducts(pdvId: string): Promise<LabelProduct[]> {
  if (!pdvId) throw new Error("Sélectionnez un point de vente.");
  return fetchAllRows<LabelProduct>(() => supabase.from("label_products").select("id,pdv_id,name,production_date,dlc,lot,ingredients,allergens,custom_lines,category,shelf_life_days").eq("pdv_id", pdvId));
}

export async function deleteLabelProduct(pdvId: string, id: string): Promise<void> {
  if (!pdvId) throw new Error("Sélectionnez un point de vente.");
  if (!id) throw new Error("Sélectionnez un produit d’étiquette enregistré.");
  const { error } = await supabase.from("label_products").delete().eq("id", id).eq("pdv_id", pdvId);
  if (error) throw error;
}

export async function saveLabelProduct(pdvId: string, fields: LabelFields, id?: string, category = "Tartes", shelfLifeDays: number | null = null): Promise<LabelProduct> {
  if (!pdvId) throw new Error("Sélectionnez un point de vente.");
  const invalid = validateLabel(fields, 1);
  if (invalid) throw new Error(invalid);
  if (!category.trim()) throw new Error("Choisissez une catégorie.");
  const payload = { category: category.trim(), name: fields.nom.trim(), production_date: fields.production, dlc: fields.dlc, lot: fields.lot.trim(), ingredients: fields.ingredients.trim(), allergens: fields.allergenes.trim(), custom_lines: fields.lignes.trim(), shelf_life_days: isMiseEnPlaceCategory(category) ? shelfLifeDays : null };
  const query = id
    ? supabase.from("label_products").update(payload).eq("id", id).eq("pdv_id", pdvId)
    : supabase.from("label_products").insert({ ...payload, pdv_id: pdvId });
  const { data, error } = await query.select("id,pdv_id,name,production_date,dlc,lot,ingredients,allergens,custom_lines,category,shelf_life_days").single();
  if (error) throw error;
  return data;
}
export type LabelCategory = { id: string; pdv_id: string; name: string };

export async function loadLabelCategories(pdvId: string): Promise<LabelCategory[]> {
  if (!pdvId) throw new Error("Sélectionnez un point de vente.");
  return fetchAllRows<LabelCategory>(() => supabase.from("label_categories").select("id,pdv_id,name").eq("pdv_id", pdvId));
}

export async function addLabelCategory(pdvId: string, name: string): Promise<LabelCategory> {
  if (!pdvId) throw new Error("Sélectionnez un point de vente.");
  const trimmed = name.trim();
  if (!trimmed || trimmed.length > 80) throw new Error("Saisissez une catégorie de 1 à 80 caractères.");
  const { data, error } = await supabase.from("label_categories").insert({ pdv_id: pdvId, name: trimmed }).select("id,pdv_id,name").single();
  if (error) throw error;
  return data;
}
