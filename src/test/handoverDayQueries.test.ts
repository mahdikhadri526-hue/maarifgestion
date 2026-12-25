import { beforeEach, expect, it, vi } from "vitest";
const state = vi.hoisted(() => ({ from: vi.fn(), query: {} as Record<string, ReturnType<typeof vi.fn>> }));
vi.mock("@/integrations/supabase/client", () => ({ supabase: { from: state.from } }));
import { loadCashHandovers } from "@/lib/cashHandovers";
import { loadPdvHandovers } from "@/lib/pdvHandovers";
beforeEach(() => {
  state.query = {};
  for (const method of ["select", "eq", "gte", "lt", "order"]) state.query[method] = vi.fn(() => state.query);
  state.query.range = vi.fn(async () => ({ data: [], error: null }));
  state.from.mockReset().mockReturnValue(state.query);
});
it("filtre le coffre par jour avant la pagination et conserve le PDV", async () => {
  await loadCashHandovers("pdv-a", 2, "2026-01-01");
  expect(state.query.eq).toHaveBeenCalledWith("pdv_id", "pdv-a");
  expect(state.query.eq).toHaveBeenCalledWith("count_day", "2026-01-01");
  expect(state.query.range).toHaveBeenCalledWith(40, 59);
});
it("filtre les passations entre minuit inclus et le lendemain exclu avant la pagination", async () => {
  await loadPdvHandovers("pdv-a", "2026-01-01", 1);
  expect(state.query.eq).toHaveBeenCalledWith("pdv_id", "pdv-a");
  expect(state.query.gte).toHaveBeenCalledWith("occurred_at", new Date("2026-01-01T00:00:00").toISOString());
  expect(state.query.lt).toHaveBeenCalledWith("occurred_at", new Date("2026-01-02T00:00:00").toISOString());
  expect(state.query.range).toHaveBeenCalledWith(100, 199);
});
