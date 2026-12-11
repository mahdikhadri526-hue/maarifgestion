import { beforeEach, describe, expect, it, vi } from "vitest";

const state = vi.hoisted(() => ({
  inStock: [] as any[],
  recent: [] as any[],
  queries: [] as any[],
}));

vi.mock("@/lib/db", () => {
  const make = () => {
    const q: any = { gt: null, orders: [], limit: null, productId: null };
    const builder: any = {
      select: () => builder,
      eq: (_k: string, v: any) => {
        q.productId = v;
        return builder;
      },
      gt: (k: string, v: any) => {
        q.gt = [k, v];
        return builder;
      },
      order: (k: string, o: any) => {
        q.orders.push([k, o?.ascending]);
        return builder;
      },
      limit: (n: number) => {
        q.limit = n;
        return builder;
      },
      then: (onFulfilled: any, onRejected?: any) => {
        state.queries.push(q);
        const data = q.gt ? state.inStock : state.recent;
        return Promise.resolve({ data, error: null }).then(onFulfilled, onRejected);
      },
    };
    return builder;
  };
  return { supabase: { from: () => make() } };
});

import { fetchLotChoicesForProduct } from "@/lib/lotSuggestions";

beforeEach(() => {
  state.inStock = [];
  state.recent = [];
  state.queries = [];
});

describe("Lots proposés dans les autocontrôles", () => {
  it("propose d'abord les lots encore en stock, complétés par les derniers reçus", async () => {
    state.inStock = [{ lot_number: "01.07.2026" }, { lot_number: "01.08.2026" }];
    state.recent = [
      { lot_number: "545454" },
      { lot_number: "01.08.2026" },
      { lot_number: "28.07.2026" },
    ];
    expect(await fetchLotChoicesForProduct("ali-19", 3)).toEqual([
      "01.07.2026",
      "01.08.2026",
      "545454",
    ]);
  });

  it("propose les 3 derniers lots reçus quand aucun n'est en stock", async () => {
    state.inStock = [];
    state.recent = [
      { lot_number: "545454" },
      { lot_number: "01.08.2026" },
      { lot_number: "28.07.2026" },
      { lot_number: "01.07.2026" },
    ];
    expect(await fetchLotChoicesForProduct("ali-19", 3)).toEqual([
      "545454",
      "01.08.2026",
      "28.07.2026",
    ]);
  });

  it("ne propose que le lot le plus ancien en stock quand un seul est demandé", async () => {
    state.inStock = [{ lot_number: "01.07.2026" }, { lot_number: "01.08.2026" }];
    state.recent = [{ lot_number: "545454" }];
    expect(await fetchLotChoicesForProduct("ali-19", 1)).toEqual(["01.07.2026"]);
  });

  it("ne renvoie rien pour un ingrédient sans aucun lot enregistré", async () => {
    state.inStock = [];
    state.recent = [{ lot_number: "   " }, { lot_number: null }];
    expect(await fetchLotChoicesForProduct("ali-99", 3)).toEqual([]);
  });

  it("recherche les lots en stock par quantité restante positive et DLC la plus proche", async () => {
    state.inStock = [{ lot_number: "01.07.2026" }];
    state.recent = [];
    await fetchLotChoicesForProduct("ali-19", 3);
    const stockQuery = state.queries.find((q) => q.gt);
    expect(stockQuery.gt).toEqual(["remaining_quantity", 0]);
    expect(stockQuery.orders[0]).toEqual(["expiry_date", true]);
    expect(stockQuery.productId).toBe("ali-19");
  });
});
