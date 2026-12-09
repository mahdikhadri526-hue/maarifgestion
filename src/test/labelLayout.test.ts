import { describe, expect, it } from "vitest";
import { applyLabelLayout, normalizeLabelLayout, defaultLabelLayout, getLabelLines } from "@/lib/labelLayout";
import { renderLabelTemplate, defaultLabelTemplate } from "@/lib/labelPrinting";

describe("labelLayout", () => {
  const fields = { nom: "Gâteau", production: "2026-12-09", dlc: "2026-12-10", lot: "G01", ingredients: "Farine", allergenes: "Gluten", lignes: "Merci" };
  it("masque la DLC indépendamment sans effacer les autres données", () => {
    const html = applyLabelLayout(renderLabelTemplate(defaultLabelTemplate, fields, "html", true), { ...defaultLabelLayout, showDlc: false });
    expect(html).not.toContain("DLC :");
    expect(html).toContain("Lot : G01");
    expect(fields.dlc).toBe("2026-12-10");
    expect(normalizeLabelLayout({ showDlc: false }).showDlc).toBe(false);
  });
  it("masque la date de production indépendamment sans effacer les autres données", () => {
    const rendered = renderLabelTemplate(defaultLabelTemplate, fields, "html", true);
    const html = applyLabelLayout(rendered, { ...defaultLabelLayout, showProduction: false });
    expect(html).not.toContain("Production :");
    expect(html).toContain("DLC :");
    expect(html).toContain("Lot : G01");
    expect(fields.production).toBe("2026-12-09");
    expect(normalizeLabelLayout({ showProduction: false }).showProduction).toBe(false);
    expect(getLabelLines(html).map(l => l.id)).not.toContain("production");
    expect(applyLabelLayout(rendered, { ...defaultLabelLayout, showProduction: true })).toContain("Production :");
  });
  it("masque le lot indépendamment et permet de réafficher les deux rubriques", () => {
    const rendered = renderLabelTemplate(defaultLabelTemplate, fields, "html", true);
    expect(applyLabelLayout(rendered, { ...defaultLabelLayout, showLot: false })).not.toContain("Lot :");
    expect(applyLabelLayout(rendered, { ...defaultLabelLayout, showLot: false })).toContain("DLC :");
    expect(applyLabelLayout(rendered, defaultLabelLayout)).toContain("Lot : G01");
    expect(getLabelLines(applyLabelLayout(rendered, { ...defaultLabelLayout, showDlc: false, showLot: false })).map(l => l.id)).not.toContain("dlc");
  });
  it("ajoute un logo de taille réglable et déplaçable sans persister les octets dans les réglages", () => {
    const layout = { ...defaultLabelLayout, logoPath: "00000000-0000-0000-0000-000000000001/00000000-0000-0000-0000-000000000002.png", logoDataUrl: "data:image/png;base64,YWJj", logoWidth: 25, linePositions: { logo: { x: 3, y: 2 } } };
    const html = applyLabelLayout(renderLabelTemplate(defaultLabelTemplate, fields, "html", true), layout);
    expect(html).toContain('src="data:image/png;base64,YWJj"');
    expect(html).toContain("width:25mm");
    expect(html).toContain('[data-label-line="logo"]{position:relative;left:3mm;top:2mm}');
    expect(getLabelLines(html)[0]).toEqual({ id: "logo", text: "Logo" });
    expect(normalizeLabelLayout(layout).logoPath).toBe(layout.logoPath);
    expect(normalizeLabelLayout(layout).logoDataUrl).toBeUndefined();
    expect(applyLabelLayout("<p>Nom</p>", { ...layout, logoDataUrl: '" onerror="alert(1)' })).not.toContain("<img");
  });
  it("déplace séparément les rubriques et chaque écriture libre dans les quatre directions", () => {
    const fields = { nom: "Gâteau", production: "2026-12-09", dlc: "2026-12-10", lot: "G01", ingredients: "Farine", allergenes: "Gluten", lignes: "Première ligne\nDeuxième ligne" };
    const rendered = renderLabelTemplate(defaultLabelTemplate, fields, "html", true);
    expect(getLabelLines(rendered).map(line => line.id)).toEqual(["nom", "production", "dlc", "lot", "ingredients", "allergenes", "libre-0", "libre-1"]);
    const layout = normalizeLabelLayout({ ...defaultLabelLayout, linePositions: { nom: { x: -2, y: 3 }, 'libre-0': { x: 4, y: -5 } } });
    const html = applyLabelLayout(rendered, layout);
    expect(html).toContain('[data-label-line="nom"]{position:relative;left:-2mm;top:3mm}');
    expect(html).toContain('[data-label-line="libre-0"]{position:relative;left:4mm;top:-5mm}');
    expect(html).not.toContain('[data-label-line="libre-1"]{');
    expect(normalizeLabelLayout(JSON.parse(JSON.stringify(layout))).linePositions).toEqual(layout.linePositions);
    expect(getLabelLines(renderLabelTemplate(defaultLabelTemplate, { ...fields, ingredients: "" }, "html", true)).map(line => line.id)).toContain("libre-0");
  });
  it("rejette les positions invalides et limite les déplacements", () => {
    expect(normalizeLabelLayout({ linePositions: { nom: { x: 999, y: -999 }, lot: { x: "abc", y: 0 }, 'bad-selector': { x: 0, y: 0 } } }).linePositions).toEqual({ nom: { x: 300, y: -300 } });
  });
  it("conserve une police et une taille indépendantes pour chaque texte après relecture", () => {
    const layout = normalizeLabelLayout({ ...defaultLabelLayout, lineStyles: { nom: { fontFamily: "Georgia", fontSize: 18 }, 'libre-0': { fontFamily: "Courier New", fontSize: 9 } } });
    expect(normalizeLabelLayout(JSON.parse(JSON.stringify(layout))).lineStyles).toEqual(layout.lineStyles);
    const html = applyLabelLayout(renderLabelTemplate(defaultLabelTemplate, fields, "html", true), layout);
    expect(html).toContain('[data-label-line="nom"] *{font-family:"Georgia";font-size:18pt;}');
    expect(html).toContain('[data-label-line="libre-0"] *{font-family:"Courier New";font-size:9pt;}');
    expect(html).not.toContain('[data-label-line="lot"] *{');
  });
  it("borne les tailles et rejette les polices et identifiants non autorisés", () => {
    expect(normalizeLabelLayout({ lineStyles: { nom: { fontSize: 900, fontFamily: 'Arial";color:red' }, lot: { fontSize: 1 }, dlc: { fontSize: NaN }, logo: { fontSize: 20 }, 'bad-selector': { fontFamily: 'Arial' } } }).lineStyles).toEqual({ nom: { fontSize: 72 }, lot: { fontSize: 4 } });
  });
  it("clamps invalid values and keeps defaults", () => {
    const l = normalizeLabelLayout({ width: 5000, fontSize: "abc", scale: 50 });
    expect(l.width).toBe(300);
    expect(l.fontSize).toBe(defaultLabelLayout.fontSize);
    expect(l.scale).toBe(50);
  });
  it("applies size, position, font and scale to the HTML", () => {
    const html = applyLabelLayout("<html><body><p>X</p></body></html>", { ...defaultLabelLayout, width: 80, height: 40, offsetX: 3, offsetY: -2, fontSize: 12, scale: 90 });
    expect(html).toContain("size:80mm 40mm");
    expect(html).toContain("left:3mm;top:-2mm");
    expect(html).toContain("font-size:12pt");
    expect(html).toContain("scale(0.9)");
    expect(html).toContain("<p>X</p>");
  });
});
