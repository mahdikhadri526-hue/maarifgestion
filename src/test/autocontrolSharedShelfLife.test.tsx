import { beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, waitFor, cleanup } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
const mocks = vi.hoisted(() => ({ from: vi.fn(), upsert: vi.fn(), select: vi.fn(), eq: vi.fn(), error: null as any }));
vi.mock("@/integrations/supabase/client", () => ({ supabase: { from: mocks.from } }));
vi.mock("sonner", () => ({ toast: { success: vi.fn(), error: vi.fn() } }));
import { loadAutocontrolShelfLife, saveAutocontrolShelfLife } from "@/lib/autocontrolShelfLife";
import { AutocontrolShelfLifeSettings } from "@/components/AutocontrolShelfLifeSettings";
beforeEach(() => {
  cleanup(); vi.clearAllMocks(); mocks.error = null;
  mocks.select.mockResolvedValue({ data: [{ control_key: "Panaché", shelf_life_days: 7 }], error: null });
  mocks.upsert.mockImplementation(async () => ({ error: mocks.error }));
  mocks.eq.mockResolvedValue({ error: null });
  mocks.from.mockReturnValue({ select: mocks.select, upsert: mocks.upsert, delete: () => ({ eq: mocks.eq }) });
});
function show(canEdit: boolean) {
  render(<QueryClientProvider client={new QueryClient()}><AutocontrolShelfLifeSettings settings={{ Panaché: 7 }} canEdit={canEdit} /></QueryClientProvider>);
}
describe("durées communes administrateur", () => {
  it("ne propose aucun réglage à un non-administrateur", () => {
    show(false);
    expect(screen.queryByText("Durées de conservation")).not.toBeInTheDocument();
    expect(screen.queryByLabelText("Panaché — jours")).not.toBeInTheDocument();
  });
  it("permet à l’administrateur d’enregistrer une durée sans PDV", async () => {
    show(true);
    fireEvent.change(screen.getByLabelText("Panaché — jours"), { target: { value: "12" } });
    fireEvent.click(screen.getByRole("button", { name: /^Enregistrer la durée Panaché$/ }));
    await waitFor(() => expect(mocks.upsert).toHaveBeenCalledWith({ control_key: "Panaché", shelf_life_days: 12 }, { onConflict: "control_key" }));
    expect(mocks.from).toHaveBeenCalledWith("autocontrol_shared_shelf_life_settings");
  });
  it("lit la même durée commune à chaque consultation sans filtrer un PDV", async () => {
    expect(await loadAutocontrolShelfLife()).toEqual({ Panaché: 7 });
    expect(await loadAutocontrolShelfLife()).toEqual({ Panaché: 7 });
    expect(mocks.eq).not.toHaveBeenCalled();
    expect(mocks.from).toHaveBeenNthCalledWith(1, "autocontrol_shared_shelf_life_settings");
  });
  it("signale le refus d’écriture retourné par la protection administrateur", async () => {
    mocks.error = new Error("Accès refusé");
    await expect(saveAutocontrolShelfLife("Panaché", 12)).rejects.toThrow("Accès refusé");
  });
  it("retire uniquement le réglage commun de la fiche choisie", async () => {
    await saveAutocontrolShelfLife("Panaché", null);
    expect(mocks.eq).toHaveBeenCalledWith("control_key", "Panaché");
  });
});