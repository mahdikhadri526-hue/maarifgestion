import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { PlanningGrid, addWeek } from "@/components/hr/PlanningGrid";
import { isoDate, weekStart, weekDays, type HrAgent, type HrSchedule } from "@/lib/hrData";

const mocks = vi.hoisted(() => ({ load: vi.fn(), copy: vi.fn(), info: vi.fn(), error: vi.fn(), pdvs: [{ id: "pdv", name: "Tachfine" }] }));
vi.mock("@/contexts/AuthContext", () => ({ useAuth: () => ({ pdvs: mocks.pdvs }) }));
vi.mock("sonner", () => ({ toast: { info: mocks.info, error: mocks.error, success: vi.fn() } }));
vi.mock("@/lib/hrData", async (original) => ({
  ...await original<typeof import("@/lib/hrData")>(), getSchedules: mocks.load, copyScheduleWeek: mocks.copy,
}));
const start = weekStart(isoDate(new Date()));
const agent = (id: string, poste: string, staff_level: HrAgent["staff_level"] = "agent"): HrAgent =>
  ({ id, full_name: id, poste, staff_level, pdv_id: "pdv", active: true, hire_date: null });
const agents = [agent("manager", "Service", "manager"), agent("cashier", "Caissier"), agent("service", "Service"), agent("cleaner", "Ménage"), agent("security", "Agent de sécurité")];
const row = (id: string, date = addWeek(start, -1)): HrSchedule => ({ id: `row-${id}`, agent_id: id, pdv_id: "pdv", work_date: date, day_type: "travail", start_time: "08:30", end_time: "17:15", work_shift: null, notes: "Note conservée" });
beforeEach(() => {
  mocks.copy.mockResolvedValue(undefined);
  mocks.load.mockImplementation(async (_ids, from) => from === start ? [] : agents.map((a) => row(a.id)));
});
afterEach(() => { cleanup(); vi.resetAllMocks(); });
async function apply() {
  fireEvent.click(screen.getByRole("button", { name: "Actions" }));
  const button = screen.getByRole("button", { name: "Appliquer la semaine précédente" });
  await waitFor(() => expect(button).toBeEnabled());
  fireEvent.click(button);
  fireEvent.click(screen.getByRole("button", { name: "Appliquer le planning" }));
}
describe("Reprise de semaine pour tous les plannings", () => {
  it("propose le PDV dans Actions après activation de la lecture seule", async () => {
    render(<PlanningGrid agents={agents} holidays={[]} isRh onChanged={() => {}} groupedCategories="rh" />);
    fireEvent.click(screen.getByRole("button", { name: "Actions" }));
    expect(screen.queryByRole("combobox", { name: "PDV des plannings en lecture seule" })).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Afficher les plannings en lecture seule" }));
    const pdv = screen.getByRole("combobox", { name: "PDV des plannings en lecture seule" });
    expect(pdv).toBeVisible();
    fireEvent.change(pdv, { target: { value: "pdv" } });
    expect(pdv).toHaveValue("pdv");
    fireEvent.click(screen.getByRole("button", { name: "Masquer les plannings en lecture seule" }));
    expect(screen.queryByRole("combobox", { name: "PDV des plannings en lecture seule" })).not.toBeInTheDocument();
  });
  it.each([
    [{ groupedCategories: "rh" as const, agentsReadOnly: true }, ["manager", "cashier"]],
    [{ groupedCategories: true as const, plannedSharedOnly: true }, ["service"]],
    [{ techMode: "only" as const }, ["cleaner", "security"]],
  ])("reprend seulement les collaborateurs modifiables de la vue %j", async (props, ids) => {
    render(<PlanningGrid agents={agents} holidays={[]} isRh onChanged={() => {}} showLevelToggle={false} {...props} />);
    await apply();
    await waitFor(() => expect(mocks.copy).toHaveBeenCalledTimes(1));
    expect(mocks.copy.mock.calls[0][0].map((r: HrSchedule) => r.agent_id)).toEqual(ids);
    expect(mocks.copy.mock.calls[0][0][0]).toMatchObject({ work_date: start, start_time: "08:30", end_time: "17:15", pdv_id: "pdv", notes: "Note conservée" });
    expect(mocks.copy.mock.calls[0][0][0]).not.toHaveProperty("id");
  });
  it("conserve les jours déjà saisis et la semaine source", async () => {
    const previous = [row("cashier"), { ...row("manager"), day_type: "repos" as const, start_time: null, end_time: null, work_shift: "matin" as const }];
    mocks.load.mockImplementation(async (_ids, from) => from === start ? [row("cashier", start)] : previous);
    render(<PlanningGrid agents={agents} holidays={[]} isRh onChanged={() => {}} groupedCategories="rh" agentsReadOnly />);
    await apply();
    await waitFor(() => expect(mocks.copy).toHaveBeenCalledTimes(1));
    expect(mocks.copy.mock.calls[0][0]).toEqual([{ ...previous[1], id: undefined, work_date: start }].map(({ id, ...r }) => r));
    expect(previous[1].work_date).toBe(addWeek(start, -1));
  });
  it("ne sauvegarde rien pour une semaine précédente vide", async () => {
    mocks.load.mockResolvedValue([]);
    render(<PlanningGrid agents={agents} holidays={[]} isRh onChanged={() => {}} groupedCategories="rh" />);
    await apply();
    await waitFor(() => expect(mocks.info).toHaveBeenCalled());
    expect(mocks.copy).not.toHaveBeenCalled();
  });
  it("cache la reprise en lecture seule", async () => {
    render(<PlanningGrid agents={agents} holidays={[]} isRh onChanged={() => {}} readOnly />);
    await waitFor(() => expect(mocks.load).toHaveBeenCalled());
    expect(screen.queryByRole("button", { name: "Appliquer la semaine précédente" })).not.toBeInTheDocument();
  });
  it("limite les lectures au PDV choisi et signale une erreur sans succès", async () => {
    mocks.copy.mockRejectedValue(new Error("Sauvegarde refusée"));
    render(<PlanningGrid agents={agents} holidays={[]} isRh onChanged={() => {}} groupedCategories="rh" planningPdvId="pdv" />);
    await apply();
    await waitFor(() => expect(mocks.error).toHaveBeenCalledWith("Sauvegarde refusée"));
    expect(mocks.load).toHaveBeenCalledWith(["pdv"], addWeek(start, -1), weekDays(addWeek(start, -1))[6]);
  });
});