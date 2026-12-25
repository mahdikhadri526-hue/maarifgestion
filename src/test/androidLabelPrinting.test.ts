import { afterEach, describe, expect, it, vi } from "vitest";
import { buildAndroidLabelPrint, clearAndroidLabelPrint, normalizeIdprtPrintSettings, printLabelsWithAndroid } from "@/lib/androidLabelPrinting";
import { defaultLabelLayout, mergeCategoryLayout, pickCategoryLayout } from "@/lib/labelLayout";
import { defaultLabelTemplate } from "@/lib/labelPrinting";

const fields = (nom: string) => ({ nom, production: "2026-12-23", dlc: "2026-12-30", lot: "L1", ingredients: "", allergenes: "", lignes: "" });
afterEach(() => { clearAndroidLabelPrint(); vi.restoreAllMocks(); });

describe("Impression iDPRT par la tablette", () => {
  it("adapte automatiquement chaque produit au rouleau iDPRT 58×40 mm, une étiquette par page", () => {
    const { css, html, pages } = buildAndroidLabelPrint([
      { fields: fields("Tarte citron"), quantity: 2, layout: defaultLabelLayout },
      { fields: fields("Miel"), quantity: 3, layout: { ...defaultLabelLayout, width: 50, height: 30 } },
    ], defaultLabelTemplate);
    expect(pages).toBe(5);
    expect(html.match(/class="lbl-page-0"/g)).toHaveLength(2);
    expect(html.match(/class="lbl-page-1"/g)).toHaveLength(3);
    expect(html).toContain("Tarte citron");
    // Fixed 58x40mm iDPRT roll for every product regardless of its Datamax dimensions
    expect(css).toContain("@page lbl0{size:58mm 40mm;margin:0}");
    expect(css).toContain("@page lbl1{size:58mm 40mm;margin:0}");
    // 100x60mm fits at 58/100 = 0.58; 50x30mm fits at 58/50 = 1.16
    expect(css).toContain("transform:translate(0mm,2.6mm) scale(0.58)");
    expect(css).toContain("transform:translate(0mm,2.6mm) scale(1.16)");
    expect(css).toContain(".lbl-page-1{position:relative;width:58mm;height:40mm;overflow:hidden;page:lbl1;break-after:page");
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
    // Fixed 40x58mm rotated iDPRT page; 100x60mm auto-fits at 0.58 then x50% = 0.29
    expect(css).toContain("@page lbl0{size:40mm 58mm;margin:0}");
    expect(css).toContain("transform:translate(40mm,0mm) rotate(90deg);");
    expect(css).toContain("scale(0.29)");
    expect(html.match(/class="lbl-page-0"/g)).toHaveLength(2);
  });

  it("centre le texte réel à la même grandeur que Mise en place et réduit seulement s’il dépasse", () => {
    // Narrower label (30x20mm at 25mm/15mm) keeps scale(1) instead of zooming larger than Mise en place;
    // oversized label (72x36mm) shrinks to fit 54mm (54/72 = 0.75) so nothing is cut.
    const { css } = buildAndroidLabelPrint(
      [
        { fields: fields("Bigarreaux"), quantity: 1, layout: { ...defaultLabelLayout, width: 62, height: 38 } },
        { fields: fields("Tarte très large"), quantity: 1, layout: { ...defaultLabelLayout, width: 62, height: 38 } },
      ],
      defaultLabelTemplate, undefined, [{ x: 25, y: 15, w: 30, h: 20 }, { x: 0, y: 0, w: 72, h: 36 }],
    );
    // Centred at scale(1): (58-30)/2 - 25 = -11 ; (40-20)/2 - 15 = -5
    expect(css).toContain("transform:translate(-11mm,-5mm) scale(1)");
    // Oversized label shrinks to 54/72 = 0.75
    expect(css).toContain("transform:translate(2mm,6.5mm) scale(0.75)");
    expect(css).toContain(".lbl-page-0 .lbl-frame-0{position:absolute;top:0;left:0;overflow:visible");
  });

  it("empêche un agrandissement iDPRT de couper les lignes au bord du rouleau", () => {
    const { css } = buildAndroidLabelPrint(
      [{ fields: fields("Amande caramélisée"), quantity: 1, layout: defaultLabelLayout }],
      defaultLabelTemplate, { scale: 200 }, [{ x: 0, y: 0, w: 54, h: 36 }],
    );
    expect(css).toContain("transform:translate(2mm,2mm) scale(1)");
  });

  it("réduit seulement les Tartes sur l’iDPRT, les autres étiquettes gardent leur taille", () => {
    const { css } = buildAndroidLabelPrint(
      [
        { fields: fields("Tarte citron"), quantity: 1, layout: defaultLabelLayout, category: "Tartes" },
        { fields: fields("Miel"), quantity: 1, layout: defaultLabelLayout, category: "Mise en place" },
      ],
      defaultLabelTemplate, undefined, [{ x: 0, y: 0, w: 40, h: 20 }, { x: 0, y: 0, w: 40, h: 20 }],
    );
    // Tartes at 67 %, horizontally centred and starting at the 2mm top inset.
    expect(css).toContain("transform:translate(15.6mm,2mm) scale(0.67)");
    // Mise en place keeps 100 %: (58-40)/2 = 9 ; (40-20)/2 = 10
    expect(css).toContain("transform:translate(9mm,10mm) scale(1)");
  });

  it("laisse la taille iDPRT des Tartes se régler sans toucher aux autres", () => {
    const { css } = buildAndroidLabelPrint(
      [{ fields: fields("Tarte citron"), quantity: 1, layout: defaultLabelLayout, category: "Tartes" }],
      defaultLabelTemplate, { tartesScale: 40 }, [{ x: 0, y: 0, w: 40, h: 20 }],
    );
    expect(css).toContain("transform:translate(21mm,2mm) scale(0.4)");
  });

  it("remonte toutes les écritures d’une Tarte même avec un décalage enregistré et garde le bas dans le rouleau", () => {
    const { css, html } = buildAndroidLabelPrint(
      [{ fields: { ...fields("Bûche spéciale"), lignes: "DLC : Voir sous tarte\nÀ conserver à -20 °C\nAutres écritures" }, quantity: 1, layout: defaultLabelLayout, category: "Tartes" }],
      defaultLabelTemplate, undefined, [{ x: 10, y: 25, w: 40, h: 60 }],
    );
    // All 60mm of text fit in the 36mm usable height: 2 - 25*0.6 = -13.
    expect(css).toContain("transform:translate(11mm,-13mm) scale(0.6)");
    expect(html).toContain("Autres écritures");
    expect(html).toContain("À conserver à -20 °C");
  });

  it("normalise les valeurs iDPRT et préserve les réglages Datamax et iDPRT séparément", () => {
    expect(normalizeIdprtPrintSettings({ rotation: 45, scale: 10 })).toEqual({ rotation: 0, scale: 20, tartesScale: 67 });
    expect(normalizeIdprtPrintSettings({ rotation: 270, scale: 250 })).toEqual({ rotation: 270, scale: 200, tartesScale: 67 });
    const stored = { width: 100, height: 60, idprt: { rotation: 270, scale: 55 } };
    expect(pickCategoryLayout(stored)).toEqual(defaultLabelLayout);
    const afterLegacySave = mergeCategoryLayout(stored, { ...defaultLabelLayout, width: 80 });
    expect(afterLegacySave.idprt).toEqual({ rotation: 270, scale: 55 });
    expect(afterLegacySave.width).toBe(80);
  });
});
