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
  photo?: string | null;
  source_id?: string | null;
};

function normalizedCategory(name?: string) {
  return (name ?? "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").trim().toLowerCase().replace(/\s+/g, " ");
}

export function isMiseEnPlaceCategory(name?: string) {
  return normalizedCategory(name) === "mise en place";
}

export function isTartesCategory(name?: string) {
  return normalizedCategory(name) === "tartes";
}

/**
 * Tartes and Mise en place keep one label layout per product. A mirrored product shares the key of its source,
 * so the copied settings match on the mirror PDV. Other categories keep one layout per category.
 */
export function labelLayoutProductKey(product?: Pick<LabelProduct, "id" | "category" | "source_id"> | null, category = product?.category): string | undefined {
  if (!product?.id || !(isTartesCategory(category || "Tartes") || isMiseEnPlaceCategory(category))) return undefined;
  return product.source_id || product.id;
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

/** Mise en place with a shelf life is prepared on the printing day; stored dates remain unchanged. */
export function labelProductFieldsForPreparation(row: LabelProduct, productionDate: string): LabelFields {
  const fields = labelProductFields(row);
  if (!isMiseEnPlaceCategory(row.category) || row.shelf_life_days == null) return fields;
  return { ...fields, production: productionDate, dlc: dlcFromShelfLife(productionDate, row.shelf_life_days) || fields.dlc };
}

export async function loadLabelProducts(pdvId: string): Promise<LabelProduct[]> {
  if (!pdvId) throw new Error("Sélectionnez un point de vente.");
  return fetchAllRows<LabelProduct>(() => supabase.from("label_products").select("id,pdv_id,name,production_date,dlc,lot,ingredients,allergens,custom_lines,category,shelf_life_days,photo,source_id").eq("pdv_id", pdvId));
}

export async function deleteLabelProduct(pdvId: string, id: string): Promise<void> {
  if (!pdvId) throw new Error("Sélectionnez un point de vente.");
  if (!id) throw new Error("Sélectionnez un produit d’étiquette enregistré.");
  const { error } = await supabase.from("label_products").delete().eq("id", id).eq("pdv_id", pdvId);
  if (error) throw error;
}

export async function saveLabelProduct(pdvId: string, fields: LabelFields, id?: string, category = "Tartes", shelfLifeDays: number | null = null, photo?: string | null): Promise<LabelProduct> {
  if (!pdvId) throw new Error("Sélectionnez un point de vente.");
  const invalid = validateLabel(fields, 1);
  if (invalid) throw new Error(invalid);
  if (!category.trim()) throw new Error("Choisissez une catégorie.");
  const payload = { category: category.trim(), name: fields.nom.trim(), production_date: fields.production, dlc: fields.dlc, lot: fields.lot.trim(), ingredients: fields.ingredients.trim(), allergens: fields.allergenes.trim(), custom_lines: fields.lignes.trim(), shelf_life_days: isMiseEnPlaceCategory(category) ? shelfLifeDays : null, ...(photo !== undefined ? { photo } : {}) };
  const query = id
    ? supabase.from("label_products").update(payload).eq("id", id).eq("pdv_id", pdvId)
    : supabase.from("label_products").insert({ ...payload, pdv_id: pdvId });
  const { data, error } = await query.select("id,pdv_id,name,production_date,dlc,lot,ingredients,allergens,custom_lines,category,shelf_life_days,photo,source_id").single();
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

/** Shrinks a chosen photo to a small JPEG thumbnail stored with the label product. */
export async function labelProductPhoto(file: File, size = 320): Promise<string> {
  if (!file.type.startsWith("image/")) throw new Error("Choisissez une image.");
  const bitmap = await createImageBitmap(file);
  const scale = Math.min(1, size / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(bitmap.width * scale); canvas.height = Math.round(bitmap.height * scale);
  canvas.getContext("2d")!.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  return canvas.toDataURL("image/jpeg", 0.8);
}
