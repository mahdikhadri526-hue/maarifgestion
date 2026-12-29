import { describe, expect, it, vi } from "vitest";
const state = vi.hoisted(() => ({ insert: vi.fn(), table: vi.fn(), filters: vi.fn() }));
vi.mock("@/integrations/supabase/client", () => ({ supabase: { from: (table: string) => {
 state.table(table); const query: any = { select: () => query, eq: (...args: unknown[]) => { state.filters(...args); return query; }, order: () => query,
 insert: (row: unknown) => { state.insert(row); return query; }, single: async () => ({ data: { id: "saved" }, error: null }), range: async () => ({ data: [], error: null }) }; return query;
} } }));
vi.mock("@/contexts/AuthContext", () => ({ useAuth: () => ({}) }));
import { tillHandoverTotals, validateTillHandover, saveTillHandover, loadTillHandovers, type TillHandoverInput, type TillCashier } from "@/lib/tillHandovers";
import { emptyCashCounts, cashHandoverTotals, type CashHandoverInput } from "@/lib/cashHandovers";
const cashier: TillCashier = { id: "c1", pdv_id: "p1", name: "Caissier A", active: true };
const input = (): TillHandoverInput => ({ period: "morning", count_type: "arrival", incoming_manager: "Caissier A", occurred_at: "2026-12-25T10:00", denominations: { ...emptyCashCounts(), 2: 100 }, denominations_in_dirhams: true, large_notes_amount: 20, credits: [{ designation: "Client", amount: 30, recipient: "Adil" }] });
describe("Passation caisse", () => {
 it.each(["morning", "intermediate", "evening"] as const)("enregistre le choix %s indépendamment du coffre", async period => {
  state.insert.mockClear();
  await saveTillHandover("p1", "u1", { ...input(), period }, "c1", [cashier]);
  expect(state.insert).toHaveBeenCalledWith(expect.objectContaining({ period, count_type: period === "evening" ? "departure" : "arrival" }));
 });

 it("exige un caissier de la liste active administrateur, sans nom libre", () => {
  expect(validateTillHandover(input(), "", [cashier])).toContain("Choisissez un caissier actif");
  expect(validateTillHandover(input(), "c1", [{ ...cashier, active: false }])).toContain("Choisissez un caissier actif");
  expect(validateTillHandover(input(), "c1", [cashier])).toBeNull();
 });
 it("exige Matin, Intermédiaire ou Soir et la personne de chaque crédit comme le coffre", () => {
  expect(validateTillHandover({ ...input(), period: null }, "c1", [cashier])).toBe("Choisissez Matin, Intermédiaire ou Soir.");
  expect(validateTillHandover({ ...input(), credits: [{ designation: "Client", amount: 30 }] }, "c1", [cashier])).toContain("personne");
 });
 it("additionne les montants en DH, sans multiplier par la coupure", () => {
  expect(cashHandoverTotals(input())).toEqual({ cash: 120, credits: 30, fund: 150 });
 });
 it("refuse un caissier d’un autre PDV avant l’enregistrement", async () => {
  await expect(saveTillHandover("p2", "u1", input(), "c1", [cashier])).rejects.toThrow("caissier actif");
 });
 it("enregistre plusieurs passations du même jour dans la caisse, jamais le coffre", async () => {
  state.table.mockClear(); state.insert.mockClear();
  for (let i=0;i<3;i++) await saveTillHandover("p1", "u1", input(), "c1", [cashier]);
  expect(state.insert).toHaveBeenCalledTimes(3); expect(state.table.mock.calls).toEqual([["till_handovers"],["till_handovers"],["till_handovers"]]);
  expect(state.insert).toHaveBeenLastCalledWith(expect.objectContaining({ pdv_id: "p1", cashier_id: "c1", incoming_manager: "Caissier A", count_type: "arrival", period: "morning" }));
 });
 it("filtre l’historique caisse par PDV et jour", async () => {
  await loadTillHandovers("p1", 0, "2026-12-25");
  expect(state.filters).toHaveBeenCalledWith("pdv_id", "p1"); expect(state.filters).toHaveBeenCalledWith("count_day", "2026-12-25");
 });
});

it("inclut le petit pot une seule fois dans les espèces et le fond de caisse", () => {
 expect(tillHandoverTotals({ ...input(), petit_pot_amount: 42.50 })).toEqual({ cash: 162.50, credits: 30, fund: 192.50 });
 expect(tillHandoverTotals(input())).toEqual({ cash: 120, credits: 30, fund: 150 });
 expect(cashHandoverTotals({ ...input(), petit_pot_amount: 42.50 } as TillHandoverInput)).toEqual({ cash: 120, credits: 30, fund: 150 });
});
it.each([-1, NaN, 1.234])("refuse un petit pot invalide %s", value => {
 expect(validateTillHandover({ ...input(), petit_pot_amount: value }, "c1", [cashier])).toContain("Petit pot invalide");
});
it("enregistre le montant du petit pot séparément des coupures", async () => {
 await saveTillHandover("p1", "u1", { ...input(), petit_pot_amount: 42.50 }, "c1", [cashier]);
 expect(state.insert).toHaveBeenLastCalledWith(expect.objectContaining({ petit_pot_amount: 42.50, denominations: input().denominations }));
});
