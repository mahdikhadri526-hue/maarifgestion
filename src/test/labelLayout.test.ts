import { describe, expect, it } from "vitest";
import { applyLabelLayout, normalizeLabelLayout, defaultLabelLayout } from "@/lib/labelLayout";

describe("labelLayout", () => {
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
