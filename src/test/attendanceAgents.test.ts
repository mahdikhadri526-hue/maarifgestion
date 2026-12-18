import { describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({ select: vi.fn(), scope: vi.fn(), order: vi.fn() }));
vi.mock("@/integrations/supabase/client", () => ({ supabase: { from: () => ({ select: mocks.select }) } }));
import { getAgents } from "@/lib/attendanceData";

describe("Employés disponibles pour le pointage", () => {
  it("charge le statut Manager et conserve le périmètre du PDV", async () => {
    mocks.select.mockReturnValue({ or: mocks.scope });
    mocks.scope.mockReturnValue({ order: mocks.order });
    mocks.order.mockResolvedValue({ data: [{ id: "manager-rh", full_name: "Manager RH", active: true, staff_level: "manager", descriptors: null }], error: null });
    const agents = await getAgents("pdv-test");
    expect(mocks.select).toHaveBeenCalledWith(expect.stringContaining("staff_level"));
    expect(mocks.scope).toHaveBeenCalledWith("pdv_id.eq.pdv-test,multi_pdv.eq.true");
    expect(agents[0]).toMatchObject({ full_name: "Manager RH", staff_level: "manager", descriptors: [] });
  });
});