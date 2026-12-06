import { beforeEach, describe, expect, it, vi } from "vitest";

const fixtures = vi.hoisted(() => ({ counts: [] as unknown[], weekly: [] as unknown[], movements: [] as unknown[], products: [{ id: "ali-1", name: "Café" }], initial: { "ali-1": 7 },
  glace: vi.fn(), toppings: vi.fn() }));
vi.mock("@/lib/db", () => ({ supabase: { from: (table: string) => {
  const query = { table, select: () => query, eq: () => query, lt: () => query };
  return query;
} } }));
vi.mock("@/lib/pdvStore", () => ({ requireCurrentPdvId: () => "pdv-a" }));
vi.mock("@/lib/supabasePaginate", () => ({ fetchAllRows: async (query: () => { table: string }) => query().table === "weekly_tracking" ? fixtures.weekly : fixtures.counts }));
vi.mock("@/lib/stockData", () => ({
  getMovements: async () => fixtures.movements, getInitialStocks: async () => fixtures.initial,
  getProductUnits: async () => ({}), getProductUnitConfigs: async () => ({}),
  movementPiecesToDisplay: (qty: number) => qty, getProducts: () => fixtures.products,
  roundStockQuantity: (qty: number) => Math.round(qty * 1000) / 1000,
  movementFlow: (row: { type: string }, qty: number) => ({ e: row.type === "entree" ? qty : 0, s: row.type === "sortie" ? qty : 0 }),
  getGlaceAggregateForRange: fixtures.glace, getToppingsBreakdown: fixtures.toppings,
}));
import { loadPreviousStockTotals, calculateStockTotals, chainWeeklyStockTotals, stockCarryPeriodForFilter, sortiesTotalFromBalance, stockTotalFromRemaining } from "@/lib/stockInitialTotal";
const opening = { product_id: "ali-1", category: "alimentaire" as const, opening_date: "2026-11-22", quantity: 100, performed_by: "Ali" };

describe("Dated total-stock opening carry-forward", () => {
  beforeEach(() => {
    fixtures.products = [{ id: "ali-1", name: "Café" }];
    fixtures.initial = { "ali-1": 7 };
    fixtures.counts = [];
    fixtures.weekly = [];
    fixtures.movements = [
      { productId: "ali-1", type: "sortie", quantity: 20, date: "2026-11-21" },
      { productId: "ali-1", type: "entree", quantity: 15, date: "2026-11-22" },
      { productId: "ali-1", type: "sortie", quantity: 4, date: "2026-11-22" },
      { productId: "ali-1", type: "sortie", quantity: 3, date: "2026-11-23" },
    ];
    vi.clearAllMocks();
  });
  it("replaces the negative carried initial total at the first operation without changing historical movements", async () => {
    const snapshot = structuredClone(fixtures.movements);
    expect((await loadPreviousStockTotals("2026-11-22", {}, "day", []) )["ali-1"]).toBe(-13);
    const totals = await loadPreviousStockTotals("2026-11-22", {}, "day", [opening]);
    expect(totals["ali-1"]).toBe(100);
    expect(calculateStockTotals(totals["ali-1"], 15, 4, 0)).toEqual({ sortiesTotal: 4, stockTotal: 111 });
    expect(fixtures.movements).toEqual(snapshot);
  });
  it("le lendemain d'une ouverture reprend le Stock total affiché la veille (Stock restant + MEP)", async () => {
    // Stock restant affiché le 22/11 : 7 − 20 + 15 − 4 = −2, sans MEP.
    expect((await loadPreviousStockTotals("2026-11-23", {}, "day", [opening]))["ali-1"]).toBe(-2);
  });
  it("reprend le stock total réellement compté la veille après une ouverture", async () => {
    fixtures.initial = { "ali-1": 100 };
    fixtures.movements = [];
    fixtures.counts = [
      { product_id: "ali-1", week_start: "2026-12-01", entry_date: "2026-12-01", quantity: 5 },
      { product_id: "ali-1", week_start: "2026-12-02", entry_date: "2026-12-02", quantity: 10 },
      { product_id: "ali-1", week_start: "2026-12-05", entry_date: "2026-12-05", quantity: 100 },
    ];
    const decemberOpening = { ...opening, opening_date: "2026-12-01", quantity: 120 };
    // Le 05/12 : Stock restant 100 + MEP 100 = Stock total 200.
    // Le 06/12 doit reprendre 200, sans les 15 kg d'écart de l'ancienne ouverture.
    expect((await loadPreviousStockTotals("2026-12-06", {}, "day", [decemberOpening]))["ali-1"]).toBe(200);
  });
  it("keeps periods preceding the operation unchanged", async () => {
    expect((await loadPreviousStockTotals("2026-11-21", {}, "day", [opening]))["ali-1"]).toBe(7);
  });
  it("returns the same 90 outputs for Jour 06/12 and Période 06/12–06/12", async () => {
    fixtures.initial = { "ali-1": 100 };
    fixtures.movements = [];
    fixtures.counts = [
      { product_id: "ali-1", week_start: "2026-12-01", entry_date: "2026-12-01", quantity: 5 },
      { product_id: "ali-1", week_start: "2026-12-02", entry_date: "2026-12-02", quantity: 10 },
      { product_id: "ali-1", week_start: "2026-12-05", entry_date: "2026-12-05", quantity: 100 },
      { product_id: "ali-1", week_start: "2026-12-06", entry_date: "2026-12-06", quantity: 10 },
    ];
    const decemberOpening = { ...opening, opening_date: "2026-12-01", quantity: 120 };
    for (const mode of ["day", "period"] as const) {
      const totals = await loadPreviousStockTotals("2026-12-06", {}, stockCarryPeriodForFilter(mode), [decemberOpening]);
      expect(totals["ali-1"]).toBe(200);
      const finalTotal = stockTotalFromRemaining(100, 10);
      expect(sortiesTotalFromBalance(totals["ali-1"], 0, finalTotal, 0, 10)).toBe(90);
    }
    expect(stockCarryPeriodForFilter("month")).toBe("day");
  });
  it("Mois et Jour partent du même Stock total de la veille du 1er", async () => {
    fixtures.counts = [
      { product_id: "ali-1", week_start: "2026-11-16", entry_date: "2026-11-22", quantity: 50 },
      { product_id: "ali-1", week_start: "2026-11-23", entry_date: "2026-11-30", quantity: 6 },
    ];
    const day = (await loadPreviousStockTotals("2026-12-01", {}, stockCarryPeriodForFilter("day"), [opening]))["ali-1"];
    const month = (await loadPreviousStockTotals("2026-12-01", {}, stockCarryPeriodForFilter("month"), [opening]))["ali-1"];
    // Stock restant fin novembre −5 + MEP du 30/11 (6) ; la MEP du 22/11 n'est pas cumulée.
    expect(day).toBe(1);
    expect(month).toBe(day);
  });
  it("does not apply another article's opening", async () => {
    expect((await loadPreviousStockTotals("2026-11-22", {}, "day", [{ ...opening, product_id: "emb-1", category: "emballage" }]))["ali-1"]).toBe(-13);
  });
  it("retains a deliberately entered zero even when there is no preceding history", async () => {
    expect((await loadPreviousStockTotals("2026-11-22", {}, "day", [{ ...opening, product_id: "emb-1", category: "emballage", quantity: 0 }]))["emb-1"]).toBe(0);
  });
  it("uses weekly receipts/outputs from the opening date without modifying their counts", () => {
    const rows = [
      { article: "Orange", week_start: "2026-11-16", day_of_week: "Samedi", stock_initial: 7, sorties: 20, entrees: 0 },
      { article: "Orange", week_start: "2026-11-16", day_of_week: "Dimanche", stock_initial: null, sorties: 4, entrees: 15 },
    ];
    const snapshot = structuredClone(rows);
    expect(chainWeeklyStockTotals(rows, ["Orange"], "2026-11-23", [], "ali-1", 0, [], "day", opening)).toBe(111);
    expect(rows).toEqual(snapshot);
  });
  it("GLACE : l'ouverture vaut pour son jour, puis le report suit les sorties partagées", async () => {
    fixtures.products = [{ id: "ali-1", name: "GLACE" }];
    fixtures.glace.mockResolvedValue({ stockInitial: 7, entrees: 15, sorties: 24 });
    expect((await loadPreviousStockTotals("2026-11-22", {}, "day", [opening]))["ali-1"]).toBe(100);
    expect((await loadPreviousStockTotals("2026-11-23", {}, "day", [opening]))["ali-1"]).toBe(-2);
    expect(fixtures.glace).toHaveBeenCalledWith(undefined, "2026-11-22");
  });
});