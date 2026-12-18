import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, within, waitFor } from "@testing-library/react";
import { AttendanceModule } from "@/components/attendance/AttendanceModule";

const mocks = vi.hoisted(() => ({ save: vi.fn().mockResolvedValue(undefined), error: vi.fn(), getPunches: vi.fn().mockResolvedValue([]) }));
vi.mock("@/contexts/AuthContext", () => ({ useAuth: () => ({ pdvId: "pdv-test", user: { email: "manager@example.test" }, can: () => true }) }));
vi.mock("@/lib/faceRecognition", () => ({ computeDescriptor: vi.fn(), findBestMatch: vi.fn(), loadFaceApi: vi.fn(), MATCH_THRESHOLD: 0.5 }));
vi.mock("@/lib/kioskPin", () => ({ checkKioskPin: async () => true }));
vi.mock("@/lib/roster", () => ({ useManagers: () => ["Mr Hamza Fadlou", "Employé test", "Mr Mahdi Khadri"] }));
vi.mock("sonner", () => ({ toast: { success: vi.fn(), error: mocks.error, info: vi.fn() } }));
vi.mock("@/lib/attendanceData", async (importOriginal) => ({
  ...await importOriginal<typeof import("@/lib/attendanceData")>(),
  getAgents: async () => [{ id: "agent-test", full_name: "Employé test", active: true, descriptors: [], staff_level: "manager" }],
  getPunches: mocks.getPunches, saveManualPunch: mocks.save,
}));

afterEach(() => { cleanup(); vi.clearAllMocks(); });

async function openManual(date = "2026-12-16") {
  render(<AttendanceModule />);
  fireEvent.click(screen.getByRole("button", { name: "" }));
  fireEvent.change(screen.getByPlaceholderText("Code"), { target: { value: "4321" } });
  fireEvent.click(screen.getByRole("button", { name: "Valider" }));
  await screen.findByRole("button", { name: "Plein écran" });
  fireEvent.click(screen.getByRole("button", { name: "" }));
  fireEvent.change(screen.getByPlaceholderText("Code"), { target: { value: "4321" } });
  fireEvent.click(screen.getByRole("button", { name: "Déverrouiller" }));
  fireEvent.click(await screen.findByRole("button", { name: "Journal du jour" }));
  fireEvent.change(screen.getByLabelText("Jour du pointage"), { target: { value: date } });
  await waitFor(() => expect(screen.getByRole("combobox")).not.toBeDisabled());
  fireEvent.change(screen.getByRole("combobox"), { target: { value: "agent-test" } });
  fireEvent.click(screen.getAllByRole("button", { name: "ajouter" })[0]);
  const dialog = screen.getByRole("dialog");
  fireEvent.change(within(dialog).getByLabelText("Heure du pointage"), { target: { value: "08:30" } });
  fireEvent.change(within(dialog).getByRole("combobox"), { target: { value: "Employé test" } });
  fireEvent.change(within(dialog).getByPlaceholderText("Motif de la rectification (obligatoire)"), { target: { value: "Oubli de pointage" } });
  return within(dialog);
}

describe("Date du pointage manuel", () => {
  it("propose les managers de la liste habituelle et du RH sans doublon", async () => {
    const dialog = await openManual();
    expect(dialog.getByRole("option", { name: "Mr Hamza Fadlou" })).toBeInTheDocument();
    expect(dialog.getByRole("option", { name: "Mr Mahdi Khadri" })).toBeInTheDocument();
    expect(dialog.getAllByRole("option", { name: "Employé test" })).toHaveLength(1);
    fireEvent.change(dialog.getByRole("combobox"), { target: { value: "Mr Hamza Fadlou" } });
    fireEvent.click(dialog.getByRole("button", { name: "Enregistrer" }));
    await waitFor(() => expect(mocks.save).toHaveBeenCalledWith(expect.objectContaining({ managerName: "Mr Hamza Fadlou" })));
  });
  it("enregistre le pointage au jour choisi plutôt qu’aujourd’hui", async () => {
    const dialog = await openManual();
    expect(dialog.queryByLabelText("Jour du pointage")).not.toBeInTheDocument();
    expect(mocks.getPunches).toHaveBeenCalledWith("pdv-test", "2026-12-16", "2026-12-16");
    fireEvent.click(dialog.getByRole("button", { name: "Enregistrer" }));
    await waitFor(() => expect(mocks.save).toHaveBeenCalledWith(expect.objectContaining({ date: "2026-12-16", time: "08:30", agentId: "agent-test", managerName: "Employé test", motif: "Oubli de pointage" })));
  });
  it("bloque la saisie lorsque le jour est vide", async () => {
    await openManual();
    fireEvent.change(screen.getByLabelText("Jour du pointage"), { target: { value: "" } });
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    expect(screen.getByRole("combobox")).toBeDisabled();
    expect(mocks.save).not.toHaveBeenCalled();
  });
  it("garde le jour choisi pour les quatre étapes sans le redemander", async () => {
    let dialog = await openManual();
    for (let index = 0; index < 4; index++) {
      if (index > 0) {
        await waitFor(() => expect(screen.getAllByRole("button", { name: "ajouter" })).toHaveLength(4));
        fireEvent.click(screen.getAllByRole("button", { name: "ajouter" })[index]);
        dialog = within(screen.getByRole("dialog"));
        fireEvent.change(dialog.getByLabelText("Heure du pointage"), { target: { value: "17:30" } });
        fireEvent.change(dialog.getByRole("combobox"), { target: { value: "Employé test" } });
        fireEvent.change(dialog.getByPlaceholderText("Motif de la rectification (obligatoire)"), { target: { value: "Oubli de pointage" } });
      }
      expect(dialog.queryByLabelText("Jour du pointage")).not.toBeInTheDocument();
      fireEvent.click(dialog.getByRole("button", { name: "Enregistrer" }));
      await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
      expect(mocks.save).toHaveBeenNthCalledWith(index + 1, expect.objectContaining({ date: "2026-12-16" }));
      expect(screen.getByLabelText("Jour du pointage")).toHaveValue("2026-12-16");
    }
    expect(mocks.save.mock.calls.map(([args]) => args.punchType)).toEqual(["entree", "pause", "retour", "sortie"]);
  });
});
