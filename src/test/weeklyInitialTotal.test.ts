import { describe, expect, it } from "vitest";
import { combineStockSources, type GroupSource } from "@/lib/customStockGroups";

describe("Regroupements : sources du Suivi hebdo", () => {
  it("prennent Stock initial comme Stock initial total, sans le report", () => {
    const glace: GroupSource = { id: "ali-glace", name: "GLACE", category: "alimentaire", unit: "KILO",
      stockInitial: 30, entrees: 10, sorties: 12, stockRestant: 28, weekly: true };
    const result = combineStockSources([glace.id], [glace], {}, { "ali-glace": 500 });
    expect(result.initialTotal).toBe(30);
    expect(result.sortiesTotal).toBe(12);
  });
  it("gardent le report pour un produit ordinaire", () => {
    const cafe: GroupSource = { id: "ali-7", name: "Café", category: "alimentaire", unit: "KILO",
      stockInitial: 30, entrees: 10, sorties: 12, stockRestant: 28 };
    expect(combineStockSources([cafe.id], [cafe], {}, { "ali-7": 50 }).sortiesTotal).toBe(32);
  });
});
