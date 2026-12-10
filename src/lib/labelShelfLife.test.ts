import { describe, expect, it } from "vitest";
import { dlcFromShelfLife, isMiseEnPlaceCategory } from "./labelProducts";
describe("durée de conservation mise en place", () => {
  it("DLC = production + jours", () => { expect(dlcFromShelfLife("2026-12-10", 3)).toBe("2026-12-13"); expect(dlcFromShelfLife("2026-12-30", 5)).toBe("2027-01-04"); });
  it("pas de DLC sans durée", () => expect(dlcFromShelfLife("2026-12-10", null)).toBe(""));
  it("reconnaît la catégorie", () => { expect(isMiseEnPlaceCategory("MISE EN PLACE")).toBe(true); expect(isMiseEnPlaceCategory("Tartes")).toBe(false); });
});
