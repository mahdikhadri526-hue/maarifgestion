import { describe, expect, it, vi, beforeEach } from "vitest";
import { loadMaterialAnalysis } from "@/lib/materialVarianceData";
import { getMiseEnPlaceClosingForPeriod, getMiseEnPlaceStocksForWeek } from "@/lib/miseEnPlaceData";
import { buildMaterialActualDetails } from "@/lib/materialStockActuals";

vi.mock("@/lib/pdvStore", () => ({ requireCurrentPdvId: () => "pdv-test" }));
vi.mock("@/lib/supabasePaginate", () => ({ fetchAllRows: async () => [] }));
vi.mock("@/lib/customStockGroups", () => ({ loadCustomStockGroups: async () => [] }));
vi.mock("@/lib/stockData", () => ({
  roundStockQuantity: (n: number) => Number(n.toFixed(2)),
  getProductUnits: async () => ({}),
  getStockLevels: async () => [{ productId: "bande-pp", productName: "Bande PP", category: "emballage", unit: "PIECE" }],
  getMovements: async () => [{ productId: "bande-pp", type: "sortie", quantity: 100, date: "2026-08-10" }],
  getInitialStocks: async () => ({}),
  movementFlow: (row: { type: string }, qty: number) => ({ e: row.type === "entree" ? qty : 0, s: row.type === "sortie" ? qty : 0 }),
}));
vi.mock("@/lib/stockInitialTotal", () => ({ loadPreviousStockTotals: async () => ({}) }));
vi.mock("@/lib/stockTotalOpening", () => ({ loadStockTotalOpenings: async () => [] }));
vi.mock("@/lib/miseEnPlaceData", async importOriginal => {
  const original = await importOriginal<typeof import("@/lib/miseEnPlaceData")>();
  return {
    ...original,
    getMiseEnPlaceClosingForPeriod: vi.fn(async (end: string) => original.mepTotalsFromRows([
      { product_id: "bande-pp", week_start: "2026-07-27", quantity: 8 },
      { product_id: "bande-pp", week_start: "2026-08-10", quantity: 12 },
      { product_id: "bande-pp", week_start: "2026-08-24", quantity: 30 },
      { product_id: "bande-pp", week_start: "2026-08-31", quantity: 50 },
    ], end, end)),
    getMiseEnPlaceStocksForWeek: vi.fn(async () => ({ "bande-pp": 12 })),
    getMiseEnPlaceStocks: vi.fn(async () => ({})),
  };
});

describe("Material analysis mise en place", () => {
  beforeEach(() => vi.clearAllMocks());

  it("uses only the month-end mise en place count, never the sum of the month's counts", async () => {
    const result = await loadMaterialAnalysis("2026-08-01", "2026-08-31");
    expect(getMiseEnPlaceClosingForPeriod).toHaveBeenCalledWith("2026-08-31");
    expect(getMiseEnPlaceStocksForWeek).not.toHaveBeenCalled();
    expect(result.actualDetails["bande-pp"].lines[0]).toMatchObject({ sorties: 100, miseEnPlace: 50, sortiesTotal: 50 });
    expect(result.actuals["bande-pp"].quantity).toBe(50);
  });

  it("keeps single-day mise en place on its counting day only", async () => {
    const counted = await loadMaterialAnalysis("2026-08-16", "2026-08-16");
    expect(counted.actualDetails["bande-pp"].lines[0].miseEnPlace).toBe(12);
    const other = await loadMaterialAnalysis("2026-08-11", "2026-08-11");
    expect(other.actualDetails["bande-pp"].lines[0].miseEnPlace).toBe(0);
    expect(getMiseEnPlaceClosingForPeriod).toHaveBeenCalledWith("2026-08-16");
  });

  it("also deducts mise en place for weekly stock articles without a reference conversion", () => {
    const { actuals, details } = buildMaterialActualDetails([], [], "2026-08-10", "2026-08-10", [], { "Tarte 6": 2 }, [
      { article: "Tarte 6", week_start: "2026-08-10", day_of_week: "Lundi", row_index: 0, stock_initial: 20, entrees: 5, sorties: null },
      { article: "Tarte 6", week_start: "2026-08-10", day_of_week: "Mardi", row_index: 0, stock_initial: 18, entrees: 0, sorties: null },
    ], {});
    expect(details["Tarte 6"].lines[0]).toMatchObject({ sorties: 7, miseEnPlace: 2, sortiesTotal: 5 });
    expect(actuals["Tarte 6"].quantity).toBe(5);
  });
});