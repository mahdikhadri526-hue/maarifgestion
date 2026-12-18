import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, within, waitFor } from "@testing-library/react";
import { AttendanceModule } from "@/components/attendance/AttendanceModule";

const mocks = vi.hoisted(() => ({ save: vi.fn().mockResolvedValue(undefined), error: vi.fn() }));
vi.mock("@/contexts/AuthContext", () => ({ useAuth: () => ({ pdvId: "pdv-test", user: { email: "manager@example.test" }, can: () => true }) }));
vi.mock("@/lib/faceRecognition", () => ({ computeDescriptor: vi.fn(), findBestMatch: vi.fn(), loadFaceApi: vi.fn(), MATCH_THRESHOLD: 0.5 }));
vi.mock("@/lib/kioskPin", () => ({ checkKioskPin: async () => true }));
vi.mock("sonner", () => ({ toast: { success: vi.fn(), error: mocks.error, info: vi.fn() } }));
vi.mock("@/lib/attendanceData", async (importOriginal) => ({
  ...await importOriginal<typeof import("@/lib/attendanceData")>(),
  getAgents: async () => [{ id: "agent-test", full_name: "Employé test", active: true, descriptors: [], staff_level: "manager" }],
  getPunches: async () => [], saveManualPunch: mocks.save,
}));

afterEach(() => { cleanup(); vi.clearAllMocks(); });

async function openManual() {
  render(<AttendanceModule />);
  fireEvent.click(screen.getByRole("button", { name: "" }));
  fireEvent.change(screen.getByPlaceholderText("Code"), { target: { value: "4321" } });
  fireEvent.click(screen.getByRole("button", { name: "Valider" }));
  await screen.findByRole("button", { name: "Plein écran" });
  fireEvent.click(screen.getByRole("button", { name: "" }));
  fireEvent.change(screen.getByPlaceholderText("Code"), { target: { value: "4321" } });
  fireEvent.click(screen.getByRole("button", { name: "Déverrouiller" }));
  fireEvent.click(await screen.findByRole("button", { name: "Journal du jour" }));
  fireEvent.change(screen.getByRole("combobox"), { target: { value: "agent-test" } });
  fireEvent.click(screen.getAllByRole("button", { name: "ajouter" })[0]);
  const dialog = screen.getByRole("dialog");
  fireEvent.change(within(dialog).getByLabelText("Heure du pointage"), { target: { value: "08:30" } });
  fireEvent.change(within(dialog).getByRole("combobox"), { target: { value: "Employé test" } });
  fireEvent.change(within(dialog).getByPlaceholderText("Motif de la rectification (obligatoire)"), { target: { value: "Oubli de pointage" } });
  return within(dialog);
}

describe("Date du pointage manuel", () => {
  it("enregistre le pointage au jour choisi plutôt qu’aujourd’hui", async () => {
    const dialog = await openManual();
    fireEvent.change(dialog.getByLabelText("Jour du pointage"), { target: { value: "2026-12-16" } });
    fireEvent.click(dialog.getByRole("button", { name: "Enregistrer" }));
    await waitFor(() => expect(mocks.save).toHaveBeenCalledWith(expect.objectContaining({ date: "2026-12-16", time: "08:30", agentId: "agent-test", managerName: "Employé test", motif: "Oubli de pointage" })));
  });
  it("refuse l’enregistrement sans jour", async () => {
    const dialog = await openManual();
    fireEvent.change(dialog.getByLabelText("Jour du pointage"), { target: { value: "" } });
    fireEvent.click(dialog.getByRole("button", { name: "Enregistrer" }));
    expect(mocks.save).not.toHaveBeenCalled();
    expect(mocks.error).toHaveBeenCalledWith("Choisissez le jour du pointage");
  });
});