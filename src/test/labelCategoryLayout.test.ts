import { describe, expect, it } from "vitest";
import { labelLayoutProductKey } from "@/lib/labelProducts";
import { defaultLabelLayout, mergeCategoryLayout, pickCategoryLayout } from "@/lib/labelLayout";

describe("réglages d'étiquette par catégorie", () => {
  it("enregistrer Tartes ne modifie pas Mise en place", () => {
    let s: unknown = mergeCategoryLayout({}, { ...defaultLabelLayout, width: 70 }, "Mise en place");
    s = mergeCategoryLayout(s, { ...defaultLabelLayout, width: 40 }, "Tartes");
    expect(pickCategoryLayout(s, "Mise en place").width).toBe(70);
    expect(pickCategoryLayout(s, "Tartes").width).toBe(40);
  });
  it("une catégorie jamais enregistrée reprend les anciens réglages", () => {
    expect(pickCategoryLayout({ ...defaultLabelLayout, width: 55 }, "Glace").width).toBe(55);
  });
  it("chaque Tarte garde ses propres réglages sans modifier les autres ni la catégorie", () => {
    let s: unknown = mergeCategoryLayout({}, { ...defaultLabelLayout, width: 40 }, "Tartes");
    s = mergeCategoryLayout(s, { ...defaultLabelLayout, width: 80, linePositions: { nom: { x: 5, y: 2 } } }, "Tartes", "tarte-a");
    expect(pickCategoryLayout(s, "Tartes", "tarte-a").width).toBe(80);
    expect(pickCategoryLayout(s, "Tartes", "tarte-a").linePositions).toEqual({ nom: { x: 5, y: 2 } });
    expect(pickCategoryLayout(s, "Tartes", "tarte-b").width).toBe(40);
    expect(pickCategoryLayout(s, "Tartes", "tarte-b").linePositions).toBeUndefined();
    expect(pickCategoryLayout(s, "Tartes").width).toBe(40);
    s = mergeCategoryLayout(s, { ...defaultLabelLayout, width: 60 }, "Tartes", "tarte-b");
    expect(pickCategoryLayout(s, "Tartes", "tarte-a").width).toBe(80);
    expect(pickCategoryLayout(s, "Tartes", "tarte-b").width).toBe(60);
  });
  it("réserve les réglages par produit aux Tartes et réutilise la clé du produit d’origine sur le PDV miroir", () => {
    expect(labelLayoutProductKey({ id: "a", category: "Tartes" })).toBe("a");
    expect(labelLayoutProductKey({ id: "copie", category: "Tartes", source_id: "a" })).toBe("a");
    expect(labelLayoutProductKey({ id: "m", category: "MISE EN PLACE" })).toBeUndefined();
    expect(labelLayoutProductKey(undefined, "Tartes")).toBeUndefined();
  });
});
