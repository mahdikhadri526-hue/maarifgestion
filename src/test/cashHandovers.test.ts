import { describe, expect, it, vi } from "vitest";
vi.mock("@/integrations/supabase/client", () => ({ supabase: {} }));
import { cashHandoverTotals, emptyCashCounts, validateCashHandover, type CashHandoverInput } from "@/lib/cashHandovers";
const input = (): CashHandoverInput => ({ incoming_manager: "Manager B", occurred_at: "2026-12-24T22:00", denominations: emptyCashCounts(), large_notes_amount: 0, credits: [] });
describe("Passation du coffre", () => {
  it("compte les pièces de 1, 2, 5, 10 et les billets de 20 et 50", () => {
    const row = input(); row.denominations = { 1: 3, 2: 4, 5: 2, 10: 5, 20: 2, 50: 3 }; row.large_notes_amount = 200;
    expect(cashHandoverTotals(row).cash).toBe(461);
  });
  it("garde les crédits séparés des espèces avec précision au centime", () => {
    const row = input(); row.credits = [{ designation: "Client A", amount: 0.1 }, { designation: "Client B", amount: 0.2 }];
    expect(cashHandoverTotals(row)).toEqual({ cash: 0, credits: 0.3 });
  });
  it("exige la désignation de chaque crédit", () => {
    const row = input(); row.credits = [{ designation: "Valide", amount: 20 }, { designation: "  ", amount: 10 }];
    expect(validateCashHandover(row)).toBe("Chaque crédit doit avoir une désignation.");
  });
  it("refuse un crédit sans montant positif", () => {
    const row = input(); row.credits = [{ designation: "Client", amount: 0 }]; expect(validateCashHandover(row)).toContain("montant positif");
  });
  it("exige uniquement le manager qui prend le coffre", () => {
    const row = input(); row.incoming_manager = ""; expect(validateCashHandover(row)).toBe("Renseignez le manager qui prend le coffre.");
  });
  it("refuse les quantités négatives et fractionnaires", () => {
    for (const value of [-1, 0.5, NaN]) { const row = input(); row.denominations[1] = value; expect(validateCashHandover(row)).toContain("nombres entiers"); }
  });
  it("refuse les grands billets négatifs ou imprécis", () => {
    for (const value of [-1, 0.001, NaN]) { const row = input(); row.large_notes_amount = value; expect(validateCashHandover(row)).toContain("grands billets invalide"); }
  });
  it("accepte une passation avec chaque crédit désigné", () => {
    const row = input(); row.credits = [{ designation: "Fournisseur", amount: 45.5 }]; expect(validateCashHandover(row)).toBeNull();
  });
});