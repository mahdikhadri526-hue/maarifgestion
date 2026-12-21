import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  pdvRows: [] as any[],
  referenceRows: [] as any[],
  rpcCalls: [] as { fn: string; args: any }[],
}));

function makeBuilder(rows: () => any[]) {
  const builder: any = {
    select: () => builder,
    eq: () => builder,
    order: () => builder,
    range: async () => ({ data: rows(), error: null }),
  };
  return builder;
}

vi.mock("@/lib/db", () => ({
  supabase: {
    from: () => makeBuilder(() => mocks.pdvRows),
    rpc: (fn: string, args: any) => {
      mocks.rpcCalls.push({ fn, args });
      return makeBuilder(() => mocks.referenceRows);
    },
  },
}));

import { DECORATION_TARTE_ARTICLE } from "@/components/AutocontrolManager";
import { fetchFifoLotChoices } from "@/lib/glaceLotFifo";

describe("Lots de référence Décoration (Cassate sicilienne → N.F, Maarif référence)", () => {
  beforeEach(() => {
    mocks.pdvRows = [];
    mocks.referenceRows = [];
    mocks.rpcCalls = [];
  });

  it("relie Cassate sicilienne à l'article N.F du suivi hebdomadaire", () => {
    expect(DECORATION_TARTE_ARTICLE["Cassate sicilienne"]).toBe("N.F");
  });

  it("reprend les lots de référence de Maarif quand le PDV n'a aucune saisie dans son suivi", async () => {
    mocks.referenceRows = [
      { id: "1", week_start: "2026-10-05", day_of_week: "Lundi", row_index: 0, stock_initial: 0, entrees: 10, sorties: 0, lot_number: "200926" },
      { id: "2", week_start: "2026-10-05", day_of_week: "Mardi", row_index: 0, stock_initial: null, entrees: 5, sorties: 0, lot_number: "250926" },
    ];

    const lots = await fetchFifoLotChoices("N.F", 3, { fallbackToReferencePdv: true });

    expect(lots).toEqual(["200926", "250926"]);
    expect(mocks.rpcCalls).toEqual([{ fn: "get_reference_weekly_lots", args: { _article: "N.F" } }]);
  });

  it("conserve les lots propres au PDV lorsqu'il en possède déjà", async () => {
    mocks.pdvRows = [
      { id: "1", week_start: "2026-10-05", day_of_week: "Lundi", row_index: 0, stock_initial: 0, entrees: 4, sorties: 0, lot_number: "LOT-LOCAL" },
    ];
    mocks.referenceRows = [
      { id: "2", week_start: "2026-10-05", day_of_week: "Lundi", row_index: 0, stock_initial: 0, entrees: 10, sorties: 0, lot_number: "LOT-MAARIF" },
    ];

    const lots = await fetchFifoLotChoices("N.F", 3, { fallbackToReferencePdv: true });

    expect(lots).toEqual(["LOT-LOCAL"]);
    expect(mocks.rpcCalls).toEqual([]);
  });

  it("n'appelle pas la référence Maarif lorsque l'option n'est pas demandée", async () => {
    mocks.referenceRows = [
      { id: "1", week_start: "2026-10-05", day_of_week: "Lundi", row_index: 0, stock_initial: 0, entrees: 10, sorties: 0, lot_number: "LOT-MAARIF" },
    ];

    const lots = await fetchFifoLotChoices("N.F", 3);

    expect(lots).toEqual([]);
    expect(mocks.rpcCalls).toEqual([]);
  });
});