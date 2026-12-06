import { describe, expect, it, vi } from "vitest";
vi.mock("@/lib/db", () => ({ supabase: {} }));
import { calculateStockTotals, sortiesTotalFromBalance, sumPreviousCounts, chainWeeklyStockTotals } from "@/lib/stockInitialTotal";
import { stockReferenceQuantity } from "@/lib/stockReference";

describe("Previous stock counting presentation", () => {
  it("sums all previous counts, excluding the current and future counts", () => {
    expect(sumPreviousCounts([
      { product_id: "a", week_start: "2026-11-02", quantity: 12 },
      { product_id: "a", week_start: "2026-11-09", quantity: 99 },
      { product_id: "a", week_start: "2026-10-19", quantity: 4 },
    ], "2026-11-09")).toEqual({ a: 16 });
  });
  it("uses the month boundary counting date rather than Monday", () => {
    expect(sumPreviousCounts([{ product_id: "a", week_start: "2026-10-26", quantity: 7 }], "2026-10-31")).toEqual({});
    expect(sumPreviousCounts([{ product_id: "a", week_start: "2026-10-26", quantity: 7 }], "2026-11-01")).toEqual({ a: 7 });
  });
  it("keeps zero counts and never treats legacy values as dated counts", () => {
    expect(sumPreviousCounts([{ product_id: "a", week_start: "2026-11-02", quantity: 0 }, { product_id: "b", week_start: "2000-01-03", quantity: 10 }], "2026-11-09")).toEqual({ a: 0 });
  });
  it("converts initial total with the existing reference factor", () => {
    expect(stockReferenceQuantity(20 + 12, "0.116")).toBe(3.71);
  });
});

describe("Stock remaining total columns", () => {
  it("calculates sorties total as sorties minus stock mise en place", () => {
    expect(calculateStockTotals(100, 20, 40, 10).sortiesTotal).toBe(30);
  });
  it("calculates stock total from the previous initial total plus purchases minus total outputs", () => {
    expect(calculateStockTotals(100, 20, 40, 10).stockTotal).toBe(90);
  });
  it("applies the signed balance instead of taking the magnitude of negative total outputs", () => {
    expect(calculateStockTotals(100, 0, 5, 10)).toEqual({ sortiesTotal: -5, stockTotal: 105 });
  });
  it("adds mise en place to Café Brésil stock total without changing the signed total outputs", () => {
    expect(calculateStockTotals(7, 0, 0, 8)).toEqual({ sortiesTotal: -8, stockTotal: 15 });
  });
  it("does not invent initial total when no previous count exists", () => {
    expect(calculateStockTotals(undefined, 20, 40, 10)).toEqual({ sortiesTotal: 30, stockTotal: undefined });
  });
  it("uses zero as a valid previous total and converts the calculated totals", () => {
    const totals = calculateStockTotals(0, 50, 40, 10);
    expect(totals.stockTotal).toBe(20);
    expect(stockReferenceQuantity(totals.sortiesTotal, "0.116")).toBe(3.48);
    expect(stockReferenceQuantity(totals.stockTotal ?? 0, "0.116")).toBe(2.32);
  });
});

describe("Sorties total equals stock initial total plus entries minus stock total", () => {
  it("subtracts the displayed stock total from stock initial total plus entries", () => {
    expect(sortiesTotalFromBalance(100, 20, 95)).toBe(25);
    expect(sortiesTotalFromBalance(10, 5, 10)).toBe(5);
    const totals = calculateStockTotals(100, 0, 5, 10);
    expect(totals.sortiesTotal).toBe(100 + 0 - (totals.stockTotal ?? 0));
  });
  it("follows the stock total built from stock remaining plus mise en place", () => {
    const stockTotal = stockTotalFromRemaining(9, 2);
    expect(sortiesTotalFromBalance(12, 4, stockTotal)).toBe(5);
  });
  it("keeps the old arithmetic instead of inventing a value when the initial total is unknown", () => {
    expect(sortiesTotalFromBalance(undefined, 20, undefined, 40, 10)).toBe(30);
    expect(sortiesTotalFromBalance(100, 20, undefined, 40, 10)).toBe(30);
  });
});
import { chainDailyStockTotals } from "@/lib/stockInitialTotal";
describe("chainDailyStockTotals", () => {
  it("reports August's monthly final total as September's initial total for CVC 75", () => {
    const moves = [
      { date: "2026-08-03", type: "sortie", qty: 50 },
      { date: "2026-08-17", type: "entree", qty: 100 },
      { date: "2026-08-17", type: "sortie", qty: 80 },
    ];
    const meps = [{ date: "2026-08-03", qty: 70 }];
    const augustFinal = calculateStockTotals(1850, 100, 130, 70).stockTotal;
    expect(augustFinal).toBe(1890);
    expect(chainDailyStockTotals(1850, moves, meps, "month")).toBe(1890);
    expect(chainDailyStockTotals(1850, moves, meps)).toBe(1820);
  });
  it("chains completed months and the partial month before a custom period without including future data", () => {
    expect(chainDailyStockTotals(100, [
      { date: "2026-07-01", type: "sortie", qty: 10 },
      { date: "2026-08-02", type: "sortie", qty: 5 },
      { date: "2026-08-03", type: "sortie", qty: 25 },
    ], [{ date: "2026-08-02", qty: 20 }], "month")).toBe(80);
  });
  it("enchaîne le stock restant sans reporter la MEP dans le stock du lendemain", () => {
    // J1 : restant 5, total 15 ; J2 : restant 5 + 15 - 4 = 16, total 16.
    expect(chainDailyStockTotals(7, [
      { date: "2026-11-14", type: "sortie", qty: 2 },
      { date: "2026-11-15", type: "entree", qty: 15 },
      { date: "2026-11-15", type: "sortie", qty: 4 },
    ], [{ date: "2026-11-14", qty: 10 }])).toBe(16);
  });
  it("retire une seule fois la MEP déjà incluse dans une ouverture de stock total", () => {
    expect(chainDailyStockTotals(100, [
      { date: "2026-11-22", type: "sortie", qty: 4 },
      { date: "2026-11-23", type: "sortie", qty: 3 },
    ], [{ date: "2026-11-22", qty: 10 }], "day", "2026-11-22")).toBe(83);
  });
});

describe("weekly category total carry-forward", () => {
  it("carries the monthly final total for weekly categories using summed monthly outputs and counts", () => {
    expect(chainWeeklyStockTotals([
      { article: "Tarte 6", week_start: "2026-08-03", day_of_week: "Lundi", stock_initial: 100, entrees: 0, sorties: 5 },
      { article: "Tarte 6", week_start: "2026-08-03", day_of_week: "Mardi", stock_initial: null, entrees: 0, sorties: 25 },
    ], ["Tarte 6"], "2026-09-01", [{ product_id: "Tarte 6", week_start: "2026-08-03", quantity: 20 }], "Tarte 6", 0, [], "month")).toBe(90);
  });
  it.each(["Tarte 6", "Orange fruits", "Vanille", "Crème fraîche (mousse fouettée)", "Détergent"])("uses the same daily totals for %s without changing inputs", article => {
    const rows = [
      { article, week_start: "2026-11-09", day_of_week: "Samedi", stock_initial: 7, entrees: 0, sorties: 2 },
      { article, week_start: "2026-11-09", day_of_week: "Dimanche", stock_initial: null, entrees: 15, sorties: 4 },
    ];
    const snapshot = structuredClone(rows);
    const previous = chainWeeklyStockTotals(rows, [article], "2026-11-16", [{ product_id: article, week_start: "2026-11-09", quantity: 10 }], article);
    // Saturday: remaining 5, total 5; Sunday: remaining 16, MEP 10, total 26.
    expect(previous).toBe(26);
    expect(calculateStockTotals(previous, 5, 3, 1)).toEqual({ sortiesTotal: 2, stockTotal: 29 });
    expect(rows).toEqual(snapshot);
  });
  it("keeps tomorrow's count as output context but excludes tomorrow's purchases", () => {
    expect(chainWeeklyStockTotals([
      { article: "Tarte 6", week_start: "2026-11-09", day_of_week: "Samedi", stock_initial: 7, entrees: 3, sorties: null },
      { article: "Tarte 6", week_start: "2026-11-09", day_of_week: "Dimanche", stock_initial: 4, entrees: 99, sorties: null },
    ], ["Tarte 6"], "2026-11-15", [], "Tarte 6")).toBe(4);
  });
  it("reprend le total compté la veille après une ancienne ouverture", () => {
    const rows = [{ article: "Tarte 6", week_start: "2026-11-30", day_of_week: "Samedi", stock_initial: 100, entrees: 0, sorties: 0 }];
    const counts = [
      { product_id: "Tarte 6", week_start: "2026-12-01", entry_date: "2026-12-01", quantity: 5 },
      { product_id: "Tarte 6", week_start: "2026-12-05", entry_date: "2026-12-05", quantity: 100 },
    ];
    const opening = { opening_date: "2026-12-01", quantity: 120 };
    expect(chainWeeklyStockTotals(rows, ["Tarte 6"], "2026-12-06", counts, "Tarte 6", 0, [], "day", opening)).toBe(200);
  });
  it("preserves a real zero total but does not invent missing previous stock", () => {
    expect(chainWeeklyStockTotals([{ article: "Tarte 6", week_start: "2026-11-09", day_of_week: "Lundi", stock_initial: 0, entrees: 0, sorties: 0 }], ["Tarte 6"], "2026-11-16", [], "Tarte 6")).toBe(0);
    expect(chainWeeklyStockTotals([], ["Tarte 6"], "2026-11-16", [], "Tarte 6")).toBeUndefined();
  });
});

import { stockTotalFromRemaining } from "@/lib/stockInitialTotal";
import { it as itTotal, expect as expectTotal } from "vitest";
itTotal("stock total = stock restant + stock mise en place", () => {
  expectTotal(stockTotalFromRemaining(9, 2)).toBe(11);
});

describe("stock initial total = stock total de la veille", () => {
  it("n'ajoute que la mise en place de la veille", async () => {
    const { chainDailyStockTotals } = await import("@/lib/stockInitialTotal");
    const moves = [{ date: "2026-11-10", type: "entree", qty: 10 }, { date: "2026-11-11", type: "sortie", qty: 4 }];
    // Veille (11/11) : restant 6 + MEP 2 = 8
    expect(chainDailyStockTotals(0, moves, [{ date: "2026-11-11", qty: 2 }], "day", undefined, "2026-11-12")).toBe(8);
    // MEP du 10/11 seulement : le stock total du 11/11 = 6
    expect(chainDailyStockTotals(0, moves, [{ date: "2026-11-10", qty: 2 }], "day", undefined, "2026-11-12")).toBe(6);
  });
});
