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

import { DECORATION_TARTE_ARTICLE, isDecorationLotAllowed } from "@/components/AutocontrolManager";
import { fetchFifoLotChoices } from "@/lib/glaceLotFifo";

describe("Lots propres au PDV en Décoration (Cassate sicilienne → N.F)", () => {
  beforeEach(() => {
    mocks.pdvRows = [];
    mocks.referenceRows = [];
    mocks.rpcCalls = [];
  });

  it("relie Cassate sicilienne à l'article N.F du suivi hebdomadaire", () => {
    expect(DECORATION_TARTE_ARTICLE["Cassate sicilienne"]).toBe("N.F");
  });

  it("ne reprend aucun lot de Maarif quand le PDV n'a aucune saisie", async () => {
    mocks.referenceRows = [
      { id: "1", week_start: "2026-10-05", day_of_week: "Lundi", row_index: 0, stock_initial: 0, entrees: 10, sorties: 0, lot_number: "200926" },
      { id: "2", week_start: "2026-10-05", day_of_week: "Mardi", row_index: 0, stock_initial: null, entrees: 5, sorties: 0, lot_number: "250926" },
    ];

    const lots = await fetchFifoLotChoices("N.F", 3);

    expect(lots).toEqual([]);
    expect(mocks.rpcCalls).toEqual([]);
  });

  it("conserve les lots propres au PDV lorsqu'il en possède déjà", async () => {
    mocks.pdvRows = [
      { id: "1", week_start: "2026-10-05", day_of_week: "Lundi", row_index: 0, stock_initial: 0, entrees: 4, sorties: 0, lot_number: "LOT-LOCAL" },
    ];
    mocks.referenceRows = [
      { id: "2", week_start: "2026-10-05", day_of_week: "Lundi", row_index: 0, stock_initial: 0, entrees: 10, sorties: 0, lot_number: "LOT-MAARIF" },
    ];

    const lots = await fetchFifoLotChoices("N.F", 3);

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

  it("bloque la validation sans lot propre au PDV", () => {
    expect(isDecorationLotAllowed("", [])).toBe(false);
    expect(isDecorationLotAllowed("LOT-MAARIF", [])).toBe(false);
    expect(isDecorationLotAllowed("LOT-MAARIF", ["LOT-LOCAL"])).toBe(false);
  });

  it("autorise un lot présent dans les choix du PDV", () => {
    expect(isDecorationLotAllowed("LOT-LOCAL", ["LOT-LOCAL"])).toBe(true);
  });
});