import { beforeEach, describe, expect, it, vi } from "vitest";
const mock = vi.hoisted(() => ({ from: vi.fn(), update: vi.fn(), insert: vi.fn(), delete: vi.fn(), eq: vi.fn(), select: vi.fn(), single: vi.fn(), fetch: vi.fn(), rpc: vi.fn() }));
vi.mock("@/integrations/supabase/client", () => ({ supabase: { from: mock.from, rpc: mock.rpc } }));
vi.mock("@/lib/supabasePaginate", () => ({ fetchAllRows: mock.fetch }));
import { addLabelCategory, loadLabelCategories, deleteLabelProduct, dlcFromShelfLife, labelProductFields, labelProductFieldsForPreparation, loadLabelProducts, saveLabelProduct, saveTarteLabelProduct } from "@/lib/labelProducts";
const row = { id: "label1", pdv_id: "pdv1", category: "Tartes", name: "Gâteau", production_date: "2026-12-01", dlc: "2026-12-03", lot: "G01", ingredients: "Farine, œufs", allergens: "Gluten, œufs", custom_lines: "À conserver au froid" };
const fields = { nom: "Gâteau", production: "2026-12-01", dlc: "2026-12-03", lot: "G01", ingredients: "Farine, œufs", allergenes: "Gluten, œufs", lignes: "À conserver au froid" };
beforeEach(() => {
  vi.clearAllMocks();
  const chain = { update: mock.update, insert: mock.insert, delete: mock.delete, eq: mock.eq, select: mock.select, single: mock.single };
  for (const fn of [mock.from, mock.update, mock.insert, mock.delete, mock.eq, mock.select]) fn.mockReturnValue(chain);
  mock.single.mockResolvedValue({ data: row, error: null });
  mock.rpc.mockResolvedValue({ data: row, error: null });
  mock.fetch.mockImplementation(async factory => { factory(); return [row]; });
});
describe("Produits d’étiquette par PDV", () => {
  it.each(["PAIN DE SAVOIE", "CHOCOLAT BLANC"])("conserve sept jours de conservation pour %s", async name => {
    const dlc = dlcFromShelfLife("2026-12-13", 7);
    expect(dlc).toBe("2026-12-20");
    await saveLabelProduct("pdv1", { ...fields, nom: name, production: "2026-12-13", dlc }, undefined, "MISE EN PLACE", 7);
    expect(mock.insert).toHaveBeenCalledWith(expect.objectContaining({ name, dlc: "2026-12-20", shelf_life_days: 7, category: "MISE EN PLACE" }));
  });
  it.each(["JUS DE CITRON", "JUS D’ORANGE", "FRUITS MACÉDOINE"])("conserve un jour de conservation pour %s", async name => {
    const production = "2026-12-13";
    const dlc = dlcFromShelfLife(production, 1);
    expect(dlc).toBe("2026-12-14");
    await saveLabelProduct("pdv1", { ...fields, nom: name, production, dlc }, undefined, "MISE EN PLACE", 1);
    expect(mock.insert).toHaveBeenCalledWith(expect.objectContaining({ name, production_date: production, dlc: "2026-12-14", shelf_life_days: 1, category: "MISE EN PLACE" }));
  });
  it("enregistre les informations saisies sans écrire de recette ni de stock", async () => {
    expect(await saveLabelProduct("pdv1", fields)).toEqual(row);
    expect(mock.from).toHaveBeenCalledWith("label_products");
    expect(mock.from).toHaveBeenCalledTimes(1);
    expect(mock.insert).toHaveBeenCalledWith({ pdv_id: "pdv1", category: "Tartes", name: "Gâteau", production_date: "2026-12-01", dlc: "2026-12-03", lot: "G01", ingredients: "Farine, œufs", allergens: "Gluten, œufs", custom_lines: "À conserver au froid", shelf_life_days: null });
  });
  it("restreint une modification au produit et au PDV sélectionnés", async () => {
    await saveLabelProduct("pdv1", fields, "label1");
    expect(mock.eq).toHaveBeenCalledWith("id", "label1");
    expect(mock.eq).toHaveBeenCalledWith("pdv_id", "pdv1");
    expect(mock.insert).not.toHaveBeenCalled();
  });
  it("utilise l’enregistrement groupé pour les seules écritures libres des Tartes du PDV", async () => {
    expect(await saveTarteLabelProduct("pdv1", fields, "label1", "Tartes", null, null)).toEqual(row);
    expect(mock.rpc).toHaveBeenCalledWith("save_tarte_label_product", expect.objectContaining({ p_id: "label1", p_pdv_id: "pdv1", p_custom_lines: "À conserver au froid", p_ingredients: "Farine, œufs", p_allergens: "Gluten, œufs" }));
    expect(mock.update).not.toHaveBeenCalled();
    expect(mock.insert).not.toHaveBeenCalled();
  });
  it("refuse la recopie groupée hors Tartes ou sans produit enregistré", async () => {
    await expect(saveTarteLabelProduct("pdv1", fields, "label1", "Glaces", null, null)).rejects.toThrow("réservée");
    await expect(saveTarteLabelProduct("pdv1", fields, "", "Tartes", null, null)).rejects.toThrow("enregistré");
    expect(mock.rpc).not.toHaveBeenCalled();
  });
  it("relit le catalogue du PDV et remplit automatiquement les informations saisies", async () => {
    const rows = await loadLabelProducts("pdv1");
    expect(mock.eq).toHaveBeenCalledWith("pdv_id", "pdv1");
    expect(labelProductFields(rows[0])).toEqual(fields);
  });
  it("prépare une étiquette Mise en place à la date du jour et recalcule sa DLC sans modifier le produit enregistré", () => {
    const saved = { ...row, category: "MISE EN PLACE", production_date: "2026-12-13", dlc: "2026-12-18", shelf_life_days: 5 };
    expect(labelProductFieldsForPreparation(saved, "2026-12-14")).toEqual({ ...fields, production: "2026-12-14", dlc: "2026-12-19" });
    expect(saved.production_date).toBe("2026-12-13");
    expect(saved.dlc).toBe("2026-12-18");
  });
  it("conserve les dates enregistrées hors Mise en place ou sans durée de conservation", () => {
    expect(labelProductFieldsForPreparation(row, "2026-12-14")).toEqual(fields);
    expect(labelProductFieldsForPreparation({ ...row, category: "MISE EN PLACE", shelf_life_days: null }, "2026-12-14")).toEqual(fields);
  });
  it("ne sauvegarde pas un produit incomplet ni sans PDV", async () => {
    await expect(saveLabelProduct("pdv1", { ...fields, lot: "" })).rejects.toThrow("Complétez");
    await expect(saveLabelProduct("", fields)).rejects.toThrow("point de vente");
    expect(mock.insert).not.toHaveBeenCalled();
  });
  it("supprime uniquement le produit d’étiquette du PDV sélectionné", async () => {
    await deleteLabelProduct("pdv1", "label1");
    expect(mock.from).toHaveBeenCalledWith("label_products");
    expect(mock.delete).toHaveBeenCalledTimes(1);
    expect(mock.eq).toHaveBeenCalledWith("id", "label1");
    expect(mock.eq).toHaveBeenCalledWith("pdv_id", "pdv1");
    expect(mock.update).not.toHaveBeenCalled();
    expect(mock.insert).not.toHaveBeenCalled();
  });
  it("signale un refus de la base au lieu d’annoncer une sauvegarde", async () => {
    mock.single.mockResolvedValue({ data: null, error: new Error("permission denied") });
    await expect(saveLabelProduct("pdv1", fields)).rejects.toThrow("permission denied");
  });
});
import { renderLabelTemplate, defaultLabelTemplate, validateLabel } from "@/lib/labelPrinting";
describe("Étiquettes sans ingrédients ni allergènes", () => {
  const base = { nom: "Gaufre", production: "2026-12-08", dlc: "2026-12-10", lot: "L1", ingredients: "", allergenes: "", lignes: "" };
  it("accepte une étiquette sans ingrédients ni allergènes", () => expect(validateLabel(base, 1)).toBeNull());
  it("retire les lignes vides du modèle", () => {
    const html = renderLabelTemplate(defaultLabelTemplate, base, "html");
    expect(html).not.toContain("Ingrédients");
    expect(html).not.toContain("Allergènes");
    expect(html).toContain("Gaufre");
  });
});

describe("Catégories d’étiquette", () => {
  it("sauvegarde la catégorie sans l’inclure dans les champs imprimés", async () => {
    await saveLabelProduct("pdv1", fields, "label1", "Glaces");
    expect(mock.update).toHaveBeenCalledWith(expect.objectContaining({ category: "Glaces" }));
    expect(labelProductFields({ ...row, category: "Glaces" })).toEqual(fields);
  });
  it("ajoute une catégorie au seul PDV choisi et la relit", async () => {
    await addLabelCategory("pdv1", "  Glaces  ");
    expect(mock.insert).toHaveBeenCalledWith({ pdv_id: "pdv1", name: "Glaces" });
    await loadLabelCategories("pdv1");
    expect(mock.from).toHaveBeenCalledWith("label_categories");
    expect(mock.eq).toHaveBeenCalledWith("pdv_id", "pdv1");
  });
  it("refuse une catégorie vide ou trop longue avant tout enregistrement", async () => {
    await expect(addLabelCategory("pdv1", " ")).rejects.toThrow("1 à 80");
    await expect(addLabelCategory("pdv1", "a".repeat(81))).rejects.toThrow("1 à 80");
    expect(mock.insert).not.toHaveBeenCalled();
  });
});
