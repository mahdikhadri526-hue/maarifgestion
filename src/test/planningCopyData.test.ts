import { beforeEach, describe, expect, it, vi } from "vitest";
import { copyScheduleWeek, getSchedules, type HrSchedule } from "@/lib/hrData";

const mocks = vi.hoisted(() => ({ from: vi.fn(), upsert: vi.fn(), range: vi.fn(), order: vi.fn(), query: {} as any }));
vi.mock("@/integrations/supabase/client", () => ({ supabase: { from: mocks.from } }));
beforeEach(() => {
  vi.resetAllMocks();
  mocks.query = { select: vi.fn().mockReturnThis(), in: vi.fn().mockReturnThis(), gte: vi.fn().mockReturnThis(), lte: vi.fn().mockReturnThis(), order: mocks.order, range: mocks.range, upsert: mocks.upsert };
  mocks.from.mockReturnValue(mocks.query);
  mocks.order.mockReturnValue(mocks.query);
});
describe("Données de reprise hebdomadaire", () => {
  it("ignore les cellules existantes, y compris une saisie arrivée pendant la reprise", async () => {
    mocks.upsert.mockResolvedValue({ error: null });
    const rows = [{ agent_id: "a", pdv_id: "p", work_date: "2026-12-21", day_type: "repos", start_time: null, end_time: null, work_shift: null, notes: "Note" }] as Omit<HrSchedule, "id">[];
    await copyScheduleWeek(rows);
    expect(mocks.upsert).toHaveBeenCalledWith(rows, { onConflict: "agent_id,work_date", ignoreDuplicates: true });
  });
  it("remonte les erreurs de sauvegarde", async () => {
    const error = new Error("Refus");
    mocks.upsert.mockResolvedValue({ error });
    await expect(copyScheduleWeek([{} as Omit<HrSchedule, "id">])).rejects.toBe(error);
  });
  it("charge toutes les pages même si le service renvoie moins de lignes que demandé", async () => {
    mocks.range.mockResolvedValueOnce({ data: [{ id: "1" }, { id: "2" }], error: null })
      .mockResolvedValueOnce({ data: [{ id: "3" }], error: null })
      .mockResolvedValueOnce({ data: [], error: null });
    expect(await getSchedules(["p"], "2026-12-14", "2026-12-20")).toHaveLength(3);
    expect(mocks.range.mock.calls).toEqual([[0, 499], [2, 501], [3, 502]]);
    expect(mocks.order).toHaveBeenCalledWith("id");
  });
});