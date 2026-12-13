import { describe, expect, it } from "vitest";
import { dlcFromShelfLife, isMiseEnPlaceCategory } from "./labelProducts";
describe("durée de conservation mise en place", () => {
  it("conserve le jus de citron sec cinq jours", () => expect(dlcFromShelfLife("2026-12-13", 5)).toBe("2026-12-18"));
  it("DLC = production + jours", () => { expect(dlcFromShelfLife("2026-12-10", 3)).toBe("2026-12-13"); expect(dlcFromShelfLife("2026-12-30", 5)).toBe("2027-01-04"); });
  it("pas de DLC sans durée", () => expect(dlcFromShelfLife("2026-12-10", null)).toBe(""));
  it("reconnaît la catégorie", () => { expect(isMiseEnPlaceCategory("MISE EN PLACE")).toBe(true); expect(isMiseEnPlaceCategory("Tartes")).toBe(false); });
});

import { renderLabelTemplate, defaultLabelTemplate } from "@/lib/labelPrinting";
describe("étiquette mise en place", () => {
  const base = { nom: "Sauce", production: "2026-12-10", dlc: "2026-12-12", lot: "L1", ingredients: "", allergenes: "", lignes: "" };
  it("affiche préparation et collaborateur, avec l’heure seulement après la DLC", () => {
    const out = renderLabelTemplate(defaultLabelTemplate, { ...base, preparation: true, collaborateur: "Ali Ben", heure: "08:30" }, "html");
    expect(out).toContain("Préparation : 10.12.2026"); expect(out).toContain("Préparé par : Ali Ben"); expect(out).not.toContain("Heure de préparation"); expect(out).toContain("DLC : 12.12.2026 à 08h30");
  });
  it("laisse les autres catégories inchangées", () => {
    const out = renderLabelTemplate(defaultLabelTemplate, base, "html");
    expect(out).toContain("Production :"); expect(out).not.toContain("Préparé par");
  });
});
