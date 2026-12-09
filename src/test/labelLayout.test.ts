import { describe, expect, it } from "vitest";
import { applyLabelLayout, normalizeLabelLayout, defaultLabelLayout, getLabelLines } from "@/lib/labelLayout";
import { renderLabelTemplate, defaultLabelTemplate } from "@/lib/labelPrinting";

describe("labelLayout", () => {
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
