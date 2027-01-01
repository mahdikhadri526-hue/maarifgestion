import { describe, expect, it } from "vitest";
import { isDecorationEnabled, weeklyBaseInitial, weeklyInitialPatch } from "@/lib/weeklyDecoration";
import { buildWeeklyDailyStocks } from "@/lib/stockWeeklyAggregates";

describe("SI décoration Tartes", () => {
  it("adds SI and decoration into the initial count used by all readers", () => {
    expect(weeklyInitialPatch({ stock_initial: 10 }, "stock_initial_decoration", "3")).toEqual({ stock_initial_base: 10, stock_initial_decoration: 3, stock_initial: 13 });
  });
  it("editing SI retains decoration without adding it twice", () => {
    const row = weeklyInitialPatch({ stock_initial: 10 }, "stock_initial_decoration", "3");
    expect(weeklyBaseInitial(row)).toBe(10);
    expect(weeklyInitialPatch(row, "stock_initial_base", "8").stock_initial).toBe(11);
    expect(weeklyInitialPatch(row, "stock_initial_decoration", "4").stock_initial).toBe(14);
  });
  it("preserves historical SI and handles empty, zero and decoration-only counts", () => {
    expect(weeklyBaseInitial({ stock_initial: 7 })).toBe(7);
    expect(weeklyBaseInitial({})).toBe("");
    expect(weeklyInitialPatch({}, "stock_initial_decoration", "2").stock_initial).toBe(2);
    expect(weeklyInitialPatch({}, "stock_initial_base", "0").stock_initial).toBe(0);
    expect(weeklyInitialPatch({}, "stock_initial_base", "").stock_initial).toBeNull();
    expect(weeklyInitialPatch({ stock_initial: 13, stock_initial_base: 10, stock_initial_decoration: 3 }, "stock_initial_decoration", "").stock_initial).toBe(10);
  });
  it("rejects negative decoration", () => {
    expect(() => weeklyInitialPatch({}, "stock_initial_decoration", "-1")).toThrow();
  });
  it("only enables chosen Tartes articles in the chosen PDV", () => {
    const settings = [{ pdv_id: "A", category: "tarte", article: "Tarte", decoration_enabled: true }];
    expect(isDecorationEnabled(settings, "A", "Tarte")).toBe(true);
    expect(isDecorationEnabled(settings, "B", "Tarte")).toBe(false);
    expect(isDecorationEnabled(settings, "A", "Autre")).toBe(false);
    expect(isDecorationEnabled([{ ...settings[0], category: "glace" }], "A", "Tarte")).toBe(false);
  });
  it("calculates outputs using both counts including the next day and next week", () => {
    const records = [
      { article: "Tarte", week_start: "2026-12-28", day_of_week: "Dimanche", entrees: 2, sorties: null, ...weeklyInitialPatch({ stock_initial: 10 }, "stock_initial_decoration", "3") },
      { article: "Tarte", week_start: "2027-01-04", day_of_week: "Lundi", entrees: 0, sorties: null, ...weeklyInitialPatch({ stock_initial: 8 }, "stock_initial_decoration", "2") },
    ];
    expect(buildWeeklyDailyStocks(records, ["Tarte"])[0]).toMatchObject({ stockInitial: 13, entrees: 2, sorties: 5, stockRestant: 10 });
  });
});