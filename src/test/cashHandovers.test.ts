import { describe, expect, it, vi } from "vitest";
vi.mock("@/integrations/supabase/client", () => ({ supabase: {} }));
import { cashCountLabel, nextCashCountType, cashHandoverTotals, emptyCashCounts, validateCashHandover, type CashHandoverInput } from "@/lib/cashHandovers";
const input = (): CashHandoverInput => ({ count_type: "arrival", incoming_manager: "Manager B", occurred_at: "2026-12-24T22:00", denominations: emptyCashCounts(), denominations_in_dirhams: true, large_notes_amount: 0, credits: [] });
describe("Passation du coffre", () => {
  it("distingue arrivée et sortie et conserve les anciennes passations", () => {
    expect(cashCountLabel("arrival")).toBe("Entrée");
    expect(cashCountLabel("departure")).toBe("Sortie");
    expect(cashCountLabel(null)).toBe("Ancienne passation");
    for (const type of ["arrival", "departure"] as const) {
      const row = input(); row.count_type = type; expect(validateCashHandover(row)).toBeNull();
    }
    const row = input(); row.count_type = "other" as never;
    expect(validateCashHandover(row)).toBe("Choisissez Entrée ou Sortie.");
  });
  it("refuse un comptage sans choix explicite", () => { const row = input(); row.count_type = null; expect(validateCashHandover(row)).toBe("Choisissez Entrée ou Sortie."); });
  it("attribue le premier comptage à l’entrée", () => { expect(nextCashCountType([])).toBe("arrival"); });
  it("attribue le deuxième comptage à la sortie", () => { expect(nextCashCountType(["arrival"])).toBe("departure"); });
  it("ne propose pas un troisième comptage du jour", () => { expect(nextCashCountType(["departure", "arrival"])).toBeNull(); });
  it("considère 100 dans les pièces de 2 comme 100 DH", () => {
    const row = input(); row.denominations[2] = 100;
    expect(cashHandoverTotals(row).cash).toBe(100);
  });
  it("conserve le calcul des anciennes passations enregistrées en quantités", () => {
    const row = input(); row.denominations_in_dirhams = false;
    row.denominations = { 1: 3, 2: 4, 5: 2, 10: 5, 20: 2, 50: 3 }; row.large_notes_amount = 200;
    expect(cashHandoverTotals(row).cash).toBe(461);
  });
  it("garde les crédits séparés des espèces avec précision au centime", () => {
    const row = input(); row.credits = [{ designation: "Client A", amount: 0.1 }, { designation: "Client B", amount: 0.2 }];
    expect(cashHandoverTotals(row)).toEqual({ cash: 0, credits: 0.3, fund: 0.3 });
  });
  it("additionne les espèces et les crédits pour le fond de roulement au centime", () => {
    const row = input(); row.denominations[2] = 100.1; row.large_notes_amount = 200;
    row.credits = [{ designation: "Client", amount: 25.2 }];
    expect(cashHandoverTotals(row)).toEqual({ cash: 300.1, credits: 25.2, fund: 325.3 });
  });
  it("exige la désignation de chaque crédit", () => {
    const row = input(); row.credits = [{ designation: "Valide", amount: 20 }, { designation: "  ", amount: 10 }];
    expect(validateCashHandover(row)).toBe("Chaque crédit doit avoir une désignation.");
  });
  it("refuse un crédit sans montant positif", () => {
    const row = input(); row.credits = [{ designation: "Client", recipient: "Adil", amount: 0 }]; expect(validateCashHandover(row)).toContain("montant positif");
  });
  it("exige uniquement le manager qui prend le coffre", () => {
    const row = input(); row.incoming_manager = ""; expect(validateCashHandover(row)).toBe("Renseignez le manager qui prend le coffre.");
  });
  it("refuse les montants négatifs ou avec plus de deux décimales", () => {
    for (const value of [-1, 0.001, NaN]) { const row = input(); row.denominations[1] = value; expect(validateCashHandover(row)).toContain("montants des pièces et billets"); }
  });
  it("refuse les grands billets négatifs ou imprécis", () => {
    for (const value of [-1, 0.001, NaN]) { const row = input(); row.large_notes_amount = value; expect(validateCashHandover(row)).toContain("grands billets invalide"); }
  });
  it("accepte une passation avec chaque crédit désigné", () => {
    const row = input(); row.credits = [{ designation: "Fournisseur", recipient: "Adil", amount: 45.5 }]; expect(validateCashHandover(row)).toBeNull();
  });
  it("exige la personne qui a pris chaque nouveau crédit", () => {
    for (const recipient of [undefined, "", "   "]) {
      const row = input(); row.credits = [{ designation: "Achat", recipient, amount: 20 }];
      expect(validateCashHandover(row)).toBe("Chaque crédit doit indiquer la personne qui l’a pris.");
    }
  });
});
it("exige Emporter ou Salle uniquement pour un PDV à deux caisses", () => {
  const base = { count_type: "arrival" as const, incoming_manager: "Manager B", occurred_at: "2026-12-01T10:00", denominations: emptyCashCounts(), denominations_in_dirhams: true, large_notes_amount: 0, credits: [] };
  expect(validateCashHandover(base)).toBeNull();
  expect(validateCashHandover(base, true)).toBe("Choisissez Emporter ou Salle.");
  expect(validateCashHandover({ ...base, cash_register: "emporter" }, true)).toBeNull();
  expect(validateCashHandover({ ...base, cash_register: "salle" }, true)).toBeNull();
});
