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
  it("réserve les réglages par produit aux Tartes et Mise en place et réutilise la clé du produit d’origine sur le PDV miroir", () => {
    expect(labelLayoutProductKey({ id: "a", category: "Tartes" })).toBe("a");
    expect(labelLayoutProductKey({ id: "copie", category: "Tartes", source_id: "a" })).toBe("a");
    expect(labelLayoutProductKey({ id: "m", category: "MISE EN PLACE" })).toBe("m");
    expect(labelLayoutProductKey({ id: "copie-m", category: "Mise en place", source_id: "m" })).toBe("m");
    expect(labelLayoutProductKey({ id: "g", category: "Glaces" })).toBeUndefined();
    expect(labelLayoutProductKey(undefined, "Tartes")).toBeUndefined();
  });
  it("conserve les paramètres Mise en place existants et sépare chaque produit après enregistrement", () => {
    const shared = { ...defaultLabelLayout, width: 70, showLot: false, linePositions: { nom: { x: 3, y: 2 } } };
    let settings: unknown = mergeCategoryLayout({}, shared, "MISE EN PLACE");
    expect(pickCategoryLayout(settings, "MISE EN PLACE", "miel")).toEqual(shared);
    settings = mergeCategoryLayout(settings, { ...shared, width: 85, showLot: true }, "MISE EN PLACE", "miel");
    expect(pickCategoryLayout(settings, "MISE EN PLACE", "miel").width).toBe(85);
    expect(pickCategoryLayout(settings, "MISE EN PLACE", "miel").showLot).toBe(true);
    expect(pickCategoryLayout(settings, "MISE EN PLACE", "confiture")).toEqual(shared);
    settings = mergeCategoryLayout(settings, { ...shared, fontSize: 14 }, "MISE EN PLACE", "confiture");
    expect(pickCategoryLayout(settings, "MISE EN PLACE", "miel").width).toBe(85);
    expect(pickCategoryLayout(settings, "MISE EN PLACE", "confiture").fontSize).toBe(14);
    expect(pickCategoryLayout(settings, "MISE EN PLACE")).toEqual(shared);
  });
});
