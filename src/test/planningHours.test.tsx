import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { PlanningGrid } from "@/components/hr/PlanningGrid";
import { formatFr, isoDate, weekStart } from "@/lib/hrData";

const mocks = vi.hoisted(() => ({ save: vi.fn().mockResolvedValue(undefined), load: vi.fn(), pdvs: [{ id: "tachfine", name: "Tachfine" }] }));
vi.mock("@/contexts/AuthContext", () => ({ useAuth: () => ({ pdvs: mocks.pdvs }) }));
vi.mock("@/lib/hrData", async (original) => ({
  ...await original<typeof import("@/lib/hrData")>(),
  getSchedules: mocks.load, saveSchedule: mocks.save,
}));
afterEach(() => { cleanup(); vi.clearAllMocks(); });

async function open() {
  const date = weekStart(isoDate(new Date()));
  mocks.load.mockResolvedValue([{ id: "schedule", agent_id: "agent", pdv_id: "tachfine", work_date: date, day_type: "travail", start_time: null, end_time: null, work_shift: null }]);
  render(<PlanningGrid agents={[{ id: "agent", full_name: "Hassania", poste: "Caissier", staff_level: "agent", pdv_id: "tachfine", active: true, hire_date: null }]} holidays={[]} isRh onChanged={() => {}} groupedCategories="rh" showLevelToggle={false} />);
  const group = screen.getByRole("button", { name: "Afficher le planning Caissiers — planning établi par la RH" });
  expect(group).toHaveAttribute("aria-expanded", "false");
  expect(screen.queryByRole("button", { name: `Modifier les horaires de Hassania le ${formatFr(date)}` })).not.toBeInTheDocument();
  fireEvent.click(group);
  expect(group).toHaveAttribute("aria-expanded", "true");
  fireEvent.click(await screen.findByRole("button", { name: `Modifier les horaires de Hassania le ${formatFr(date)}` }));
  const start = await screen.findByLabelText(`Entrée prévue de Hassania le ${formatFr(date)}`);
  const end = screen.getByLabelText(`Sortie prévue de Hassania le ${formatFr(date)}`);
  return { start, end };
}
describe("Horaires de planning", () => {
  it("calcule la sortie huit heures après l’entrée", async () => {
    const { start, end } = await open();
    fireEvent.change(start, { target: { value: "08:30" } });
    fireEvent.blur(start);
    await waitFor(() => expect(mocks.save).toHaveBeenCalledWith(expect.objectContaining({ start_time: "08:30", end_time: "16:30" })));
    expect(end).toHaveValue("16:30");
  });
  it("permet de corriger la sortie sans modifier l’entrée", async () => {
    const { start, end } = await open();
    fireEvent.change(start, { target: { value: "08:30" } });
    fireEvent.blur(start);
    await waitFor(() => expect(end).toHaveValue("16:30"));
    fireEvent.change(end, { target: { value: "17:15" } });
    fireEvent.blur(end);
    await waitFor(() => expect(mocks.save).toHaveBeenLastCalledWith(expect.objectContaining({ start_time: "08:30", end_time: "17:15" })));
    expect(start).toHaveValue("08:30");
    expect(end).toHaveValue("17:15");
  });
});