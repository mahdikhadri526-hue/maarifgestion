import { afterEach, describe, expect, it, vi } from "vitest";
import { buildAndroidLabelPrint, clearAndroidLabelPrint, printLabelsWithAndroid } from "@/lib/androidLabelPrinting";
import { defaultLabelLayout } from "@/lib/labelLayout";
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
});
