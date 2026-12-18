import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, within, waitFor } from "@testing-library/react";
import { AttendanceModule } from "@/components/attendance/AttendanceModule";

const mocks = vi.hoisted(() => ({ save: vi.fn().mockResolvedValue(undefined), error: vi.fn(), getPunches: vi.fn().mockResolvedValue([]), staffLevel: "agent" }));
vi.mock("@/contexts/AuthContext", () => ({ useAuth: () => ({ pdvId: "pdv-test", user: { email: "manager@example.test" }, can: () => true }) }));
vi.mock("@/lib/faceRecognition", () => ({ computeDescriptor: vi.fn(), findBestMatch: vi.fn(), loadFaceApi: vi.fn(), MATCH_THRESHOLD: 0.5 }));
vi.mock("@/lib/kioskPin", () => ({ checkKioskPin: async () => true }));
vi.mock("@/lib/roster", () => ({ useManagers: () => ["Mr Hamza Fadlou", "Employé test", "Mr Mahdi Khadri"] }));
vi.mock("sonner", () => ({ toast: { success: vi.fn(), error: mocks.error, info: vi.fn() } }));
vi.mock("@/lib/attendanceData", async (importOriginal) => ({
  ...await importOriginal<typeof import("@/lib/attendanceData")>(),
  getAgents: async () => [{ id: "agent-test", full_name: "Employé test", active: true, descriptors: [], staff_level: mocks.staffLevel }],
  getPunches: mocks.getPunches, saveManualPunch: mocks.save,
}));

afterEach(() => { cleanup(); vi.clearAllMocks(); mocks.staffLevel = "agent"; });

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
  fireEvent.change(screen.getByLabelText("Manager du pointage"), { target: { value: "Employé test" } });
  fireEvent.change(screen.getByLabelText("Motif du pointage"), { target: { value: "Oubli de pointage" } });
  const employee = screen.getByRole("combobox", { name: "" });
  await waitFor(() => expect(employee).not.toBeDisabled());
  fireEvent.change(employee, { target: { value: "agent-test" } });
  fireEvent.click(screen.getAllByRole("button", { name: "ajouter" })[0]);
  const dialog = screen.getByRole("dialog");
  fireEvent.change(within(dialog).getByLabelText("Heure du pointage"), { target: { value: "08:30" } });
  return within(dialog);
}

describe("Date du pointage manuel", () => {
  it("propose les managers de la liste habituelle et du RH sans doublon", async () => {
    await openManual();
    fireEvent.click(within(screen.getByRole("dialog")).getByRole("button", { name: "Close" }));
    const manager = within(screen.getByLabelText("Manager du pointage"));
    expect(manager.getByRole("option", { name: "Mr Hamza Fadlou" })).toBeInTheDocument();
    expect(manager.getByRole("option", { name: "Mr Mahdi Khadri" })).toBeInTheDocument();
    expect(manager.getAllByRole("option", { name: "Employé test" })).toHaveLength(1);
    fireEvent.change(screen.getByLabelText("Manager du pointage"), { target: { value: "Mr Hamza Fadlou" } });
    fireEvent.click(screen.getAllByRole("button", { name: "ajouter" })[0]);
    const dialog = within(screen.getByRole("dialog"));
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
    expect(screen.getByRole("combobox", { name: "" })).toBeDisabled();
    expect(mocks.save).not.toHaveBeenCalled();
  });
  it("garde le jour, le manager et le motif pour les quatre étapes sans les redemander", async () => {
    let dialog = await openManual();
    for (let index = 0; index < 4; index++) {
      if (index > 0) {
        await waitFor(() => expect(screen.getAllByRole("button", { name: "ajouter" })).toHaveLength(4));
        fireEvent.click(screen.getAllByRole("button", { name: "ajouter" })[index]);
        dialog = within(screen.getByRole("dialog"));
        fireEvent.change(dialog.getByLabelText("Heure du pointage"), { target: { value: "17:30" } });
      }
      expect(dialog.queryByLabelText("Jour du pointage")).not.toBeInTheDocument();
      expect(dialog.queryByRole("combobox")).not.toBeInTheDocument();
      expect(dialog.queryByLabelText("Motif du pointage")).not.toBeInTheDocument();
      fireEvent.click(dialog.getByRole("button", { name: "Enregistrer" }));
      await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
      expect(mocks.save).toHaveBeenNthCalledWith(index + 1, expect.objectContaining({ date: "2026-12-16", managerName: "Employé test", motif: "Oubli de pointage" }));
      expect(screen.getByLabelText("Jour du pointage")).toHaveValue("2026-12-16");
    }
    expect(mocks.save.mock.calls.map(([args]) => args.punchType)).toEqual(["entree", "pause", "retour", "sortie"]);
  });
  it.each(["Manager du pointage", "Motif du pointage"])("refuse d’enregistrer sans %s", async (field) => {
    const dialog = await openManual();
    fireEvent.change(screen.getByLabelText(field), { target: { value: "" } });
    fireEvent.click(dialog.getByRole("button", { name: "Enregistrer" }));
    await waitFor(() => expect(mocks.error).toHaveBeenCalledWith("Nom du manager et motif obligatoires"));
    expect(mocks.save).not.toHaveBeenCalled();
  });
});

 it.each(["manager", "direction"])("propose uniquement entrée et sortie pour %s", async (level) => {
   mocks.staffLevel = level;
   await openManual();
   fireEvent.click(within(screen.getByRole("dialog")).getByRole("button", { name: "Close" }));
   expect(screen.queryByText("Départ pause")).not.toBeInTheDocument();
   expect(screen.queryByText("Retour pause")).not.toBeInTheDocument();
   expect(screen.getAllByRole("button", { name: "ajouter" })).toHaveLength(2);
 });
