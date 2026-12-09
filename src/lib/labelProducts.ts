import { supabase } from "@/integrations/supabase/client";
import { fetchAllRows } from "@/lib/supabasePaginate";
import { type LabelFields } from "@/lib/labelPrinting";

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
};

export function labelProductFields(row: LabelProduct): LabelFields {
  return { nom: row.name, production: row.production_date, dlc: row.dlc, lot: row.lot, ingredients: row.ingredients, allergenes: row.allergens, lignes: row.custom_lines };
}

export async function loadLabelProducts(pdvId: string): Promise<LabelProduct[]> {
  if (!pdvId) throw new Error("Sélectionnez un point de vente.");
  return fetchAllRows<LabelProduct>(() => supabase.from("label_products").select("id,pdv_id,name,production_date,dlc,lot,ingredients,allergens,custom_lines").eq("pdv_id", pdvId));
}

export async function saveLabelProduct(pdvId: string, fields: LabelFields, id?: string): Promise<LabelProduct> {
  if (!pdvId) throw new Error("Sélectionnez un point de vente.");
  if (!fields.nom.trim()) throw new Error("Renseignez le nom du produit.");
  const valid = (v: string) => /^\d{4}-\d{2}-\d{2}$/.test(v);
  // Dates stay optional when saving a product: missing ones default to today's date.
  const production = valid(fields.production) ? fields.production : new Date().toISOString().slice(0, 10);
  const dlc = valid(fields.dlc) && fields.dlc >= production ? fields.dlc : production;
  const payload = { name: fields.nom.trim(), production_date: production, dlc, lot: fields.lot.trim(), ingredients: fields.ingredients.trim(), allergens: fields.allergenes.trim(), custom_lines: fields.lignes.trim() };
  const query = id
    ? supabase.from("label_products").update(payload).eq("id", id).eq("pdv_id", pdvId)
    : supabase.from("label_products").insert({ ...payload, pdv_id: pdvId });
  const { data, error } = await query.select("id,pdv_id,name,production_date,dlc,lot,ingredients,allergens,custom_lines").single();
  if (error) throw error;
  return data;
}

export async function deleteLabelProduct(pdvId: string, id: string): Promise<void> {
  const { error } = await supabase.from("label_products").delete().eq("id", id).eq("pdv_id", pdvId);
  if (error) throw error;
}
