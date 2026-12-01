import { fireEvent, render, screen, waitFor, cleanup } from "@testing-library/react";
import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";
const mocks = vi.hoisted(() => ({ print: vi.fn().mockResolvedValue(undefined), connect: vi.fn().mockResolvedValue(["Datamax-O'Neil I-4208"]), get: vi.fn(), rows: vi.fn() }));
vi.mock("@/contexts/AuthContext", () => ({ useAuth: () => ({ pdvId: "pdv-test", user: { id: "user-test" }, can: () => true }) }));
vi.mock("@/lib/qzPrinting", () => ({ connectQz: mocks.connect, disconnectQz: vi.fn(), isQzConnected: () => true, printQzLabel: mocks.print }));
vi.mock("@/lib/autocontrolData", () => ({ getAutocontrols: mocks.get }));
vi.mock("@/lib/supabasePaginate", () => ({ fetchAllRows: mocks.rows }));
vi.mock("@/lib/db", () => ({ supabase: {} }));
import { LabelPrintDialog } from "@/components/LabelPrintDialog";
beforeAll(() => {
  HTMLElement.prototype.scrollIntoView = vi.fn();
  HTMLElement.prototype.hasPointerCapture = () => false;
  HTMLElement.prototype.setPointerCapture = vi.fn();
  HTMLElement.prototype.releasePointerCapture = vi.fn();
});
afterEach(() => { cleanup(); vi.clearAllMocks(); });
function choose(label: string, option: string) {
  fireEvent.keyDown(screen.getByLabelText(label), { key: "ArrowDown" });
  fireEvent.click(screen.getByRole("option", { name: option }));
}
describe("Formulaire étiquettes", () => {
  it("reprend la fiche choisie et envoie le produit avec deux copies, sans emballage dans les ingrédients", async () => {
    mocks.rows.mockResolvedValue([
      { product_id: "farine", category: "alimentaire", notes: null },
      { product_id: "boite", category: "emballage", notes: null },
    ]);
    mocks.get.mockResolvedValue([{ id: "entry30", article: "Crêpe", controlDate: "2026-11-30", dlc: "2026-12-01", lotNumber: "LOT30", ficheType: "Pâte à crêpe" }]);
    render(<LabelPrintDialog open onOpenChange={vi.fn()} products={[{ id: "crepe", name: "Crêpe", notes: "Allergènes : Gluten" }]} recipes={[{ id: "recipe", finished_product_id: "crepe" }]} stockMap={new Map([["farine", { name: "Farine", category: "alimentaire" }], ["boite", { name: "Boîte", category: "emballage" }]])} />);
    fireEvent.click(screen.getByRole("button", { name: "Actualiser les imprimantes" }));
    await waitFor(() => expect(screen.getByLabelText("Imprimante Windows")).toHaveTextContent("I-4208"));
    choose("Produit", "Crêpe");
    await waitFor(() => expect(screen.getByLabelText("Ingrédients")).toHaveValue("Farine"));
    expect(screen.getByLabelText("Allergènes validés")).toHaveValue("Gluten");
    expect(screen.getByLabelText("Lot")).toHaveValue("");
    choose("Fiche de production", "2026-11-30 — Lot LOT30 — DLC 2026-12-01");
    expect(screen.getByLabelText("Date de production")).toHaveValue("2026-11-30");
    expect(screen.getByLabelText("DLC")).toHaveValue("2026-12-01");
    expect(screen.getByLabelText("Lot")).toHaveValue("LOT30");
    fireEvent.change(screen.getByLabelText("Nombre d’étiquettes"), { target: { value: "2" } });
    fireEvent.click(screen.getByRole("button", { name: "Imprimer les étiquettes" }));
    await waitFor(() => expect(mocks.print).toHaveBeenCalledWith("Datamax-O'Neil I-4208", { nom: "Crêpe", production: "2026-11-30", dlc: "2026-12-01", lot: "LOT30", ingredients: "Farine", allergenes: "Gluten" }, 2, expect.any(String), "html"));
  });
});