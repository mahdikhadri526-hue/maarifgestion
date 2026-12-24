import { afterEach, describe, expect, it, vi } from "vitest";
import { buildAndroidLabelPrint, clearAndroidLabelPrint, normalizeIdprtPrintSettings, printLabelsWithAndroid } from "@/lib/androidLabelPrinting";
import { defaultLabelLayout, mergeCategoryLayout, pickCategoryLayout } from "@/lib/labelLayout";
import { defaultLabelTemplate } from "@/lib/labelPrinting";

const fields = (nom: string) => ({ nom, production: "2026-12-23", dlc: "2026-12-30", lot: "L1", ingredients: "", allergenes: "", lignes: "" });
afterEach(() => { clearAndroidLabelPrint(); vi.restoreAllMocks(); });

describe("Impression iDPRT par la tablette", () => {
  it("met une étiquette par page, à la quantité et à la taille propres à chaque produit", () => {
    const { css, html, pages } = buildAndroidLabelPrint([
      { fields: fields("Tarte citron"), quantity: 2, layout: defaultLabelLayout },
      { fields: fields("Miel"), quantity: 3, layout: { ...defaultLabelLayout, width: 50, height: 30 } },
    ], defaultLabelTemplate);
    expect(pages).toBe(5);
    expect(html.match(/class="lbl-frame-0"/g)).toHaveLength(2);
    expect(html.match(/class="lbl-frame-1"/g)).toHaveLength(3);
    expect(html).toContain("Tarte citron");
    expect(css).toContain("@page lbl0{size:100mm 60mm;margin:0}");
    expect(css).toContain("@page lbl1{size:50mm 30mm;margin:0}");
    expect(css).toContain(".lbl-frame-1{page:lbl1;break-after:page");
    // Label dimensions must never resize the application itself.
    expect(css).not.toMatch(/html,body\{[^}]*width/);
  });

  it("refuse une étiquette incomplète sans ouvrir la fenêtre d’impression", () => {
    const print = vi.spyOn(window, "print").mockImplementation(() => undefined);
    expect(() => printLabelsWithAndroid([{ fields: { ...fields("Miel"), lot: "" }, quantity: 1, layout: defaultLabelLayout }], defaultLabelTemplate)).toThrow(/Miel/);
    expect(print).not.toHaveBeenCalled();
    expect(document.getElementById("android-label-print-root")).toBeNull();
  });

  it("ouvre la fenêtre de la tablette avec les seules étiquettes, puis se retire", () => {
    const print = vi.spyOn(window, "print").mockImplementation(() => undefined);
    expect(printLabelsWithAndroid([{ fields: fields("Miel"), quantity: 2, layout: defaultLabelLayout }], defaultLabelTemplate)).toBe(2);
    expect(print).toHaveBeenCalledTimes(1);
    expect(document.querySelectorAll("#android-label-print-root .lbl-frame-0")).toHaveLength(2);
    expect(document.getElementById("android-label-print-style")?.textContent).toContain("body>*:not(#android-label-print-root){display:none!important}");
    clearAndroidLabelPrint();
    expect(document.getElementById("android-label-print-root")).toBeNull();
  });

  it("applique la rotation et la taille iDPRT sans toucher aux réglages Datamax", () => {
    const { css, html, pages } = buildAndroidLabelPrint(
      [{ fields: fields("Miel"), quantity: 2, layout: defaultLabelLayout }],
      defaultLabelTemplate,
      { rotation: 90, scale: 50 },
    );
    expect(pages).toBe(2);
    // 100x60mm rotated 90° and scaled to 50% becomes a 30x50mm page
    expect(css).toContain("@page lbl0{size:30mm 50mm;margin:0}");
    expect(css).toContain("transform:rotate(90deg) scale(0.5)");
    expect(css).toContain("left:30mm");
    expect(html.match(/class="lbl-page-0"/g)).toHaveLength(2);
  });

  it("normalise les valeurs iDPRT et préserve les réglages Datamax et iDPRT séparément", () => {
    expect(normalizeIdprtPrintSettings({ rotation: 45, scale: 10 })).toEqual({ rotation: 0, scale: 20 });
    expect(normalizeIdprtPrintSettings({ rotation: 270, scale: 250 })).toEqual({ rotation: 270, scale: 200 });
    const stored = { width: 100, height: 60, idprt: { rotation: 270, scale: 55 } };
    expect(pickCategoryLayout(stored)).toEqual(defaultLabelLayout);
    const afterLegacySave = mergeCategoryLayout(stored, { ...defaultLabelLayout, width: 80 });
    expect(afterLegacySave.idprt).toEqual({ rotation: 270, scale: 55 });
    expect(afterLegacySave.width).toBe(80);
  });
});
