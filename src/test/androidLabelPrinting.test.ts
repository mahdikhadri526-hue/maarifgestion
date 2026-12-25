import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { buildAndroidLabelPrint, clearAndroidLabelPrint, normalizeIdprtPrintSettings, printLabelsWithAndroid } from "@/lib/androidLabelPrinting";
import { defaultLabelLayout, mergeCategoryLayout, pickCategoryLayout } from "@/lib/labelLayout";
import { defaultLabelTemplate } from "@/lib/labelPrinting";

const fields = (nom: string) => ({ nom, production: "2026-12-23", dlc: "2026-12-30", lot: "L1", ingredients: "", allergenes: "", lignes: "" });
afterEach(() => { clearAndroidLabelPrint(); vi.restoreAllMocks(); });
beforeEach(() => { Object.defineProperty(HTMLImageElement.prototype, "decode", { configurable: true, writable: true, value: vi.fn().mockResolvedValue(undefined) }); });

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
    expect(css).toContain("@page{size:58mm 40mm;margin:0}");
    expect(css).toContain("@page lbl0{size:58mm 40mm;margin:0}");
    expect(css).toContain("@page lbl1{size:58mm 40mm;margin:0}");
    // The 5.5mm logo band leaves 34.5mm: 100x60mm fits at 34.5/60, 50x30mm at 34.5/30.
    expect(css).toContain("transform:translate(0.25mm,5.5mm) scale(0.575)");
    expect(css).toContain("transform:translate(0.25mm,5.5mm) scale(1.15)");
    expect(css).toContain(".lbl-page-1{position:relative;width:58mm;height:40mm;overflow:hidden;page:lbl1;break-after:page");
    // Label dimensions must never resize the application itself.
    expect(css).not.toMatch(/html,body\{[^}]*width/);
  });

  it("refuse une étiquette incomplète sans ouvrir la fenêtre d’impression", async () => {
    const print = vi.spyOn(window, "print").mockImplementation(() => undefined);
    await expect(printLabelsWithAndroid([{ fields: { ...fields("Miel"), lot: "" }, quantity: 1, layout: defaultLabelLayout }], defaultLabelTemplate)).rejects.toThrow(/Miel/);
    expect(print).not.toHaveBeenCalled();
    expect(document.getElementById("android-label-print-root")).toBeNull();
  });

  it("ouvre la fenêtre de la tablette avec les seules étiquettes, puis se retire", async () => {
    const print = vi.spyOn(window, "print").mockImplementation(() => undefined);
    expect(await printLabelsWithAndroid([{ fields: fields("Miel"), quantity: 2, layout: defaultLabelLayout }], defaultLabelTemplate)).toBe(2);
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
    // Fixed 40x58mm rotated page; 100x60mm fits below the logo at 34.5/60 then x50%.
    expect(css).toContain("@page lbl0{size:40mm 58mm;margin:0}");
    expect(css).toContain("transform:translate(40mm,0mm) rotate(90deg);");
    expect(css).toContain("scale(0.2875)");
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
    // Starts right below logo band (5.5mm) at scale(1): (58-30)/2 - 25 = -11 ; 5.5 - 15 = -9.5
    expect(css).toContain("transform:translate(-11mm,-9.5mm) scale(1)");
    // Oversized label shrinks to 54/72 = 0.75
    expect(css).toContain("transform:translate(2mm,5.5mm) scale(0.75)");
    expect(css).toContain(".lbl-page-0 .lbl-frame-0{position:absolute;top:0;left:0;overflow:visible");
  });

  it("empêche un agrandissement iDPRT de couper les lignes au bord du rouleau", () => {
    const { css } = buildAndroidLabelPrint(
      [{ fields: fields("Amande caramélisée"), quantity: 1, layout: defaultLabelLayout }],
      defaultLabelTemplate, { scale: 200 }, [{ x: 0, y: 0, w: 54, h: 36 }],
    );
    expect(css).toContain("transform:translate(7.25mm,5.5mm) scale(0.8056)");
  });

  it("réduit seulement les Tartes sur l’iDPRT, les autres étiquettes gardent leur taille", () => {
    const { css } = buildAndroidLabelPrint(
      [
        { fields: fields("Tarte citron"), quantity: 1, layout: defaultLabelLayout, category: "Tartes" },
        { fields: fields("Miel"), quantity: 1, layout: defaultLabelLayout, category: "Mise en place" },
      ],
      defaultLabelTemplate, undefined, [{ x: 0, y: 0, w: 40, h: 20 }, { x: 0, y: 0, w: 40, h: 20 }],
    );
    // Tartes at 67 %, horizontally centred and starting at 5.5mm below the logo band.
    expect(css).toContain("transform:translate(15.6mm,5.5mm) scale(0.67)");
    // Mise en place keeps 100 % right below the logo band, keeping bottom lines above the 5.5mm safety margin.
    expect(css).toContain("transform:translate(9mm,5.5mm) scale(1)");
  });

  it("laisse la taille iDPRT des Tartes se régler sans toucher aux autres", () => {
    const { css } = buildAndroidLabelPrint(
      [{ fields: fields("Tarte citron"), quantity: 1, layout: defaultLabelLayout, category: "Tartes" }],
      defaultLabelTemplate, { tartesScale: 40 }, [{ x: 0, y: 0, w: 40, h: 20 }],
    );
    expect(css).toContain("transform:translate(21mm,5.5mm) scale(0.4)");
  });

  it("remonte toutes les écritures d’une Tarte même avec un décalage enregistré et garde le bas dans le rouleau", () => {
    const { css, html } = buildAndroidLabelPrint(
      [{ fields: { ...fields("Bûche spéciale"), lignes: "DLC : Voir sous tarte\nÀ conserver à -20 °C\nAutres écritures" }, quantity: 1, layout: defaultLabelLayout, category: "Tartes" }],
      defaultLabelTemplate, undefined, [{ x: 10, y: 25, w: 40, h: 60 }],
    );
    // All 60mm of text fit in the 29mm usable height below the logo (leaving 5.5mm bottom margin).
    expect(css).toContain("transform:translate(14.5mm,-6.58mm) scale(0.4833)");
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

  it("ajoute le logo en haut à gauche sur toutes les copies sans modifier les paramètres des produits", () => {
    const jobs = [
      { fields: fields("Tarte citron"), quantity: 2, layout: { ...defaultLabelLayout }, category: "Tartes" },
      { fields: fields("Miel"), quantity: 3, layout: { ...defaultLabelLayout }, category: "MISE EN PLACE" },
    ];
    const before = JSON.stringify(jobs);
    const { html, css } = buildAndroidLabelPrint(jobs, defaultLabelTemplate);
    expect(html.match(/alt="Logo OLIVERI"/g)).toHaveLength(5);
    expect(css).toContain("left:4mm;top:1.5mm;width:11mm;height:3mm");
    expect(JSON.stringify(jobs)).toBe(before);
  });

  it("attend le logo avant l’impression et refuse d’imprimer s’il ne peut pas être chargé", async () => {
    const print = vi.spyOn(window, "print").mockImplementation(() => undefined);
    let ready!: () => void;
    vi.spyOn(HTMLImageElement.prototype, "decode").mockImplementation(() => new Promise<void>(resolve => { ready = resolve; }));
    const pending = printLabelsWithAndroid([{ fields: fields("Miel"), quantity: 1, layout: defaultLabelLayout }], defaultLabelTemplate);
    expect(print).not.toHaveBeenCalled();
    ready();
    await expect(pending).resolves.toBe(1);
    expect(print).toHaveBeenCalledTimes(1);
    print.mockClear();
    vi.mocked(HTMLImageElement.prototype.decode).mockRejectedValue(new Error("image indisponible"));
    await expect(printLabelsWithAndroid([{ fields: fields("Miel"), quantity: 1, layout: defaultLabelLayout }], defaultLabelTemplate)).rejects.toThrow("Impossible de charger le logo OLIVERI");
    expect(print).not.toHaveBeenCalled();
    expect(document.getElementById("android-label-print-root")).toBeNull();
  });
});
