import { describe, expect, it, vi } from "vitest";
vi.mock("@/lib/db", () => ({ supabase: {} }));
import { combineStockSources, sumGroupReferenceColumn, customGroupMaterialActual, groupIngredientId, type GroupSource } from "@/lib/customStockGroups";

const sources: GroupSource[] = [
  { id: "a", name: "A", category: "alimentaire", unit: "KILO", stockInitial: 7, entrees: 0, sorties: 8, stockRestant: -1 },
  { id: "b", name: "B", category: "alimentaire", unit: "kg", stockInitial: 5, entrees: 3, sorties: 2, stockRestant: 6 },
];
describe("Custom stock groups preserve source calculations", () => {
  it("adds each numeric column of the selected products independently", () => {
    expect(combineStockSources(["a", "b"], sources, { a: 1, b: 2 }, { a: 7, b: 5 })).toMatchObject({ stockInitial: 12, entrees: 3, sorties: 10, stockRestant: 5, initialTotal: 12, miseEnPlace: 3, sortiesTotal: 7, stockTotal: 8 });
  });
  it("adds reference values with each product's own conversion", () => {
    expect(sumGroupReferenceColumn(["a", "b"], { a: 8, b: 2 }, { a: { conversion: "2", unitRef: "kg" }, b: { conversion: "3", unitRef: "kg" } })).toEqual({ quantity: 22, unit: "kg" });
  });
  it("does not mix incompatible reference units or omit missing values", () => {
    expect(sumGroupReferenceColumn(["a", "b"], { a: 8, b: 2 }, { a: { conversion: "2", unitRef: "kg" }, b: { conversion: "3", unitRef: "L" } })).toBeNull();
    expect(sumGroupReferenceColumn(["a", "b"], { a: 8 }, { a: { conversion: "2", unitRef: "kg" } })).toBeNull();
  });
  it("merges selected source stock calculations without mutating originals", () => {
    const before = structuredClone(sources);
    expect(combineStockSources(["a", "b"], sources)).toMatchObject({ stockInitial: 12, entrees: 3, sorties: 10, stockRestant: 5 });
    expect(sources).toEqual(before);
  });
  it("sums signed source outputs and source totals independently", () => {
    expect(combineStockSources(["a", "b"], sources, { a: 10 }, { a: 7, b: 5 })).toMatchObject({ miseEnPlace: 10, sortiesTotal: 0, initialTotal: 12, stockTotal: 15 });
  });
  it("takes sorties total from stock initial total plus entries minus stock total", () => {
    expect(combineStockSources(["a"], sources, { a: 1 }, { a: 20 })).toMatchObject({ stockTotal: 0, sortiesTotal: 20 });
    expect(combineStockSources(["a"], sources, { a: 1 })).toMatchObject({ stockTotal: 0, sortiesTotal: 7 });
  });
  it("keeps stock total available without inventing a previous initial total", () => {
    const totals = combineStockSources(["a", "b"], sources, {}, { a: 7 });
    expect(totals.initialTotal).toBeUndefined();
    expect(totals.stockTotal).toBe(5);
  });
  it("rejects quantities in incompatible units", () => {
    expect(() => combineStockSources(["a", "b"], [sources[0], { ...sources[1], unit: "LITRE" }])).toThrow("même unité");
  });
  it("counts the same source once", () => {
    expect(combineStockSources(["a", "a"], sources).sorties).toBe(8);
  });
  it("groups different stock units through their shared reference unit without changing sources", () => {
    const mixed = [sources[0], { ...sources[1], unit: "paquet" }];
    const before = structuredClone(mixed);
    const refs = { a: { conversion: "1", unitRef: "kg" }, b: { conversion: "0.5", unitRef: "KILO" } };
    expect(combineStockSources(["a", "b"], mixed, { a: 1, b: 2 }, { a: 7, b: 5 }, refs)).toMatchObject({ unit: "kg", stockInitial: 9.5, entrees: 1.5, sorties: 9, stockRestant: 2, miseEnPlace: 2, sortiesTotal: 7, initialTotal: 9.5, stockTotal: 4 });
    expect(mixed).toEqual(before);
  });
  it("rejects incompatible reference units even for identical native units", () => {
    expect(() => combineStockSources(["a", "b"], sources, {}, {}, { a: { conversion: "1", unitRef: "kg" }, b: { conversion: "1", unitRef: "L" } })).toThrow("même unité Réf.");
  });
  it("does not group mixed native units with a missing reference conversion", () => {
    expect(() => combineStockSources(["a", "b"], [sources[0], { ...sources[1], unit: "paquet" }], {}, {}, { a: { conversion: "1", unitRef: "kg" } })).toThrow("même unité");
  });
  it("keeps the existing stock identity when exporting an individual product", () => {
    expect(groupIngredientId({ id: "export", pdv_id: "pdv", name: "A", source_ids: ["a"], exported: true })).toBe("a");
  });
  it("exports the stable group identity when multiple products are merged", () => {
    expect(groupIngredientId({ id: "stock-group:1", pdv_id: "pdv", name: "A+B", source_ids: ["a", "b"], exported: true })).toBe("stock-group:1");
  });
});
describe("group reference fallback", () => {
  it("uses the group conversion for products without their own", async () => {
    const { sumGroupReferenceColumn } = await import("@/lib/customStockGroups");
    expect(sumGroupReferenceColumn(["a", "b"], { a: 2, b: 3 }, { a: { conversion: "0.5", unitRef: "kg" } }, { conversion: "2", unitRef: "kg" }))
      .toEqual({ quantity: 7, unit: "kg" });
  });
});

describe("material group actuals use Sorties total Réf., not native Sorties total", () => {
  const group = { id: "stock-group:1", pdv_id: "pdv", name: "A+B", source_ids: ["a", "b"], exported: true };
  it("adds individually converted total outputs, preserving sources and conversions", () => {
    const refs = { a: { conversion: "2", unitRef: "kg" }, b: { conversion: "3", unitRef: "kg" }, [group.id]: { conversion: "10", unitRef: "kg" } };
    const before = structuredClone({ sources, refs });
    // Native outputs are 7 + 1 = 8; reference outputs are 14 + 3 = 17, not 8 or 80.
    expect(customGroupMaterialActual(group, sources, { a: 1, b: 1 }, refs)).toMatchObject({ quantity: 17, unit: "kg", conversionMissing: false });
    expect({ sources, refs }).toEqual(before);
  });
  it("uses the same group fallback as the Stock restant reference column", () => {
    expect(customGroupMaterialActual(group, sources, { a: 1, b: 1 }, { a: { conversion: "2", unitRef: "kg" }, [group.id]: { conversion: "0.5", unitRef: "kg" } }))
      .toMatchObject({ quantity: 14.5, unit: "kg", conversionMissing: false });
  });
  it("never substitutes native outputs for missing or incompatible reference values", () => {
    for (const refs of [{ a: { conversion: "2", unitRef: "kg" } }, { a: { conversion: "2", unitRef: "kg" }, b: { conversion: "3", unitRef: "L" } }]) {
      expect(customGroupMaterialActual(group, sources, {}, refs)).toMatchObject({ quantity: null, conversionMissing: true });
    }
  });
  it("preserves zero and signed reference outputs", () => {
    const refs = { a: { conversion: "2", unitRef: "kg" }, b: { conversion: "2", unitRef: "kg" } };
    expect(customGroupMaterialActual(group, sources, { a: 10 }, refs).quantity).toBe(0);
    expect(customGroupMaterialActual(group, sources, { a: 11 }, refs).quantity).toBe(-2);
  });
  it("takes the group real from stock initial total plus entries minus stock total", () => {
    const refs = { a: { conversion: "2", unitRef: "kg" }, b: { conversion: "3", unitRef: "kg" } };
    expect(customGroupMaterialActual(group, sources, { a: 1, b: 1 }, refs, { a: 20, b: 20 })).toMatchObject({ quantity: 88, unit: "kg" });
  });
});
