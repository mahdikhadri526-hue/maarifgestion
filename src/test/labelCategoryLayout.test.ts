import { describe, expect, it } from "vitest";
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
});
