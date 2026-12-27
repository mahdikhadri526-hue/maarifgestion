import { describe, expect, it } from "vitest";
import { canEditStockDate, canEditPiecesPerKg, stockCurrentDay } from "@/lib/stockEditRules";

const now = new Date("2026-12-27T08:26:00Z");
describe("Stock restant : dates et pièces / 1000 g", () => {
  it("autorise uniquement le jour courant aux non-admins", () => {
    expect(canEditStockDate("day", "2026-12-27", false, now)).toBe(true);
    expect(canEditStockDate("day", "2026-12-26", false, now)).toBe(false);
    expect(canEditStockDate("day", "2026-12-28", false, now)).toBe(false);
  });
  it("garde les synthèses en lecture seule pour les non-admins", () => {
    for (const mode of ["month", "period", "all"]) expect(canEditStockDate(mode, "2026-12-27", false, now)).toBe(false);
  });
  it("laisse l'administrateur modifier les autres dates", () => {
    expect(canEditStockDate("day", "2026-12-26", true, now)).toBe(true);
    expect(canEditStockDate("day", "2026-12-28", true, now)).toBe(true);
    expect(canEditStockDate("month", "", true, now)).toBe(true);
  });
  it("réserve pièces / 1000 g à l'admin avec ses droits d'édition", () => {
    expect(canEditPiecesPerKg(false, true)).toBe(false);
    expect(canEditPiecesPerKg(true, true)).toBe(true);
    expect(canEditPiecesPerKg(true, false)).toBe(false);
  });
  it("suit le jour du Maroc au passage de minuit", () => {
    const midnight = new Date("2026-12-26T23:30:00Z");
    expect(stockCurrentDay(midnight)).toBe("2026-12-27");
    expect(canEditStockDate("day", "2026-12-26", false, midnight)).toBe(false);
  });
});