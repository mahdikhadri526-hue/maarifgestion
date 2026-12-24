import { beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
const mocks = vi.hoisted(() => ({ from: vi.fn(), select: vi.fn(), upsert: vi.fn(), error: null as any }));
vi.mock("@/integrations/supabase/client", () => ({ supabase: { from: mocks.from } }));
vi.mock("@/lib/stockData", () => ({ getProducts: () => [] }));
vi.mock("@/lib/roster", () => ({ useManagers: () => [] }));
vi.mock("@/lib/lotSuggestions", () => ({ fetchLotChoicesForProduct: vi.fn() }));
vi.mock("@/lib/autocontrolData", () => ({ addAutocontrol: vi.fn() }));
vi.mock("sonner", () => ({ toast: { success: vi.fn(), error: vi.fn() } }));
import { ingredientQuantity, loadAutocontrolIngredientUnits, saveAutocontrolIngredientUnit, withIngredientUnits } from "@/lib/autocontrolIngredientUnits";
import { AutocontrolIngredientUnitSettings } from "@/components/AutocontrolIngredientUnitSettings";
import { PateAutocontrolForm } from "@/components/PateAutocontrolForm";

beforeEach(() => {
  cleanup(); vi.clearAllMocks(); mocks.error = null;
  Element.prototype.scrollIntoView = vi.fn();
  mocks.select.mockResolvedValue({ data: [{ fiche_type: "Pâte à crêpe", ingredient_name: "Lait", unit: "L" }], error: null });
  mocks.upsert.mockImplementation(async () => ({ error: mocks.error }));
  mocks.from.mockReturnValue({ select: mocks.select, upsert: mocks.upsert });
});
function show(canEdit: boolean) {
  return render(<QueryClientProvider client={new QueryClient()}><AutocontrolIngredientUnitSettings fiche="Pâte à crêpe" settings={{ "Pâte à crêpe:Lait": "L" }} canEdit={canEdit} /></QueryClientProvider>);
}
describe("unités communes des ingrédients", () => {
  it("ne propose aucun réglage aux non-administrateurs", () => {
    show(false);
    expect(screen.queryByText("Unités des ingrédients")).not.toBeInTheDocument();
    expect(screen.queryByRole("combobox")).not.toBeInTheDocument();
  });
  it("enregistre seulement l’ingrédient choisi pour tous les PDV", async () => {
    show(true);
    fireEvent.click(screen.getByText("Unités des ingrédients"));
    fireEvent.keyDown(screen.getByRole("combobox", { name: "Unité de Lait" }), { key: "ArrowDown" });
    fireEvent.click(await screen.findByRole("option", { name: /^ml$/ }));
    fireEvent.click(screen.getByRole("button", { name: "Enregistrer l’unité de Lait" }));
    await waitFor(() => expect(mocks.upsert).toHaveBeenCalledWith({ fiche_type: "Pâte à crêpe", ingredient_name: "Lait", unit: "ml" }, { onConflict: "fiche_type,ingredient_name" }));
  });
  it.each(["Pâte à crêpe", "Pâte à gaufre", "Cornet/Tulipe/Gaufrette"])("partage le réglage de %s sans clé PDV", async fiche => {
    await saveAutocontrolIngredientUnit(fiche, "Farine", "kg");
    expect(mocks.upsert).toHaveBeenCalledWith({ fiche_type: fiche, ingredient_name: "Farine", unit: "kg" }, { onConflict: "fiche_type,ingredient_name" });
  });
  it("relit la même liste commune sur chaque appareil", async () => {
    expect(await loadAutocontrolIngredientUnits()).toEqual({ "Pâte à crêpe:Lait": "L" });
    expect(await loadAutocontrolIngredientUnits()).toEqual({ "Pâte à crêpe:Lait": "L" });
    expect(mocks.select).toHaveBeenCalledTimes(2);
    expect(mocks.from).toHaveBeenCalledWith("autocontrol_ingredient_units");
  });
  it("conserve les quantités et lots et capture l’unité de la nouvelle fiche", () => {
    const original = [{ name: "Lait", quantity: "2", lot: "LOT" }];
    const saved = withIngredientUnits(original, "Pâte à crêpe", { "Pâte à crêpe:Lait": "L" });
    expect(saved).toEqual([{ name: "Lait", quantity: "2", lot: "LOT", unit: "L" }]);
    expect(original).toEqual([{ name: "Lait", quantity: "2", lot: "LOT" }]);
    expect(ingredientQuantity(saved[0])).toBe("2 L");
    expect(ingredientQuantity(original[0])).toBe("2");
    expect(withIngredientUnits(original, "Pâte à gaufre", {})[0].unit).toBe("g");
  });
  it("signale le refus d’écriture administrateur", async () => {
    mocks.error = new Error("Accès refusé");
    await expect(saveAutocontrolIngredientUnit("Pâte à crêpe", "Lait", "L")).rejects.toThrow("Accès refusé");
  });
  it("refuse une unité ou un ingrédient hors des fiches concernées", async () => {
    await expect(saveAutocontrolIngredientUnit("Panaché", "Lait", "L")).rejects.toThrow();
    await expect(saveAutocontrolIngredientUnit("Pâte à crêpe", "Lait", "invalide")).rejects.toThrow();
    expect(mocks.upsert).not.toHaveBeenCalled();
  });
  it("affiche l’unité partagée dans la fiche pâte et attend son chargement", async () => {
    const { rerender } = render(<PateAutocontrolForm ficheType="Pâte à crêpe" operatorOptions={[]} onSaved={() => {}} ingredientUnits={{ "Pâte à crêpe:Lait": "L" }} unitsReady={false} />);
    expect(screen.getByLabelText("Quantité de Lait (L)")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Enregistrer la fiche" })).toBeDisabled();
    rerender(<PateAutocontrolForm ficheType="Pâte à crêpe" operatorOptions={[]} onSaved={() => {}} ingredientUnits={{ "Pâte à crêpe:Lait": "L" }} unitsReady />);
    await waitFor(() => expect(screen.getByRole("button", { name: "Enregistrer la fiche" })).toBeEnabled());
  });
});