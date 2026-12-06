import { beforeEach, describe, expect, it, vi } from "vitest";
const { upsert, pdv } = vi.hoisted(() => ({
  upsert: vi.fn().mockResolvedValue({ error: null }), pdv: "pdv-test",
}));
vi.mock("@/lib/db", () => ({ supabase: { from: () => ({ upsert }) } }));
vi.mock("@/lib/pdvStore", () => ({ requireCurrentPdvId: () => pdv }));
import { setMiseEnPlaceStockForWeek } from "@/lib/miseEnPlaceData";

describe("saisies emballage propres à chaque jour", () => {
  beforeEach(() => upsert.mockClear());

  it("enregistre deux jours de la même semaine sans remplacer le premier", async () => {
    await setMiseEnPlaceStockForWeek("bac-2.5", 70, "2026-12-07", { mepGrams: "500", mepDirectPieces: "20" }, "2026-12-07");
    await setMiseEnPlaceStockForWeek("bac-2.5", 10, "2026-12-07", { mepGrams: "", mepDirectPieces: "10" }, "2026-12-08");

    expect(upsert.mock.calls[0][0]).toEqual({
      pdv_id: pdv, product_id: "bac-2.5", quantity: 70, week_start: "2026-12-07",
      entry_date: "2026-12-07", mep_grams: "500", mep_direct_pieces: "20",
    });
    expect(upsert.mock.calls[1][0]).toEqual({
      pdv_id: pdv, product_id: "bac-2.5", quantity: 10, week_start: "2026-12-07",
      entry_date: "2026-12-08", mep_grams: "", mep_direct_pieces: "10",
    });
    expect(upsert.mock.calls[0][1]).toEqual({ onConflict: "pdv_id,product_id,entry_date" });
    expect(upsert.mock.calls[1][1]).toEqual({ onConflict: "pdv_id,product_id,entry_date" });
  });

  it("corrige uniquement la valeur du même produit et du même jour", async () => {
    await setMiseEnPlaceStockForWeek("bac-2.5", 12, "2026-12-07", undefined, "2026-12-08");
    await setMiseEnPlaceStockForWeek("bac-2.5", 15, "2026-12-07", undefined, "2026-12-08");

    expect(upsert.mock.calls[0][0].entry_date).toBe("2026-12-08");
    expect(upsert.mock.calls[1][0].entry_date).toBe("2026-12-08");
    expect(upsert.mock.calls[0][1]).toEqual(upsert.mock.calls[1][1]);
  });

  it("conserve le jour de comptage pour un ancien appel sans date explicite", async () => {
    await setMiseEnPlaceStockForWeek("bac-2.5", 20, "2026-11-16");
    expect(upsert.mock.calls[0][0].entry_date).toBe("2026-11-22");
  });
});
