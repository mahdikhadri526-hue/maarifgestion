import { fireEvent, render, screen, waitFor, cleanup } from "@testing-library/react";
import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";
const mocks = vi.hoisted(() => ({ print: vi.fn().mockResolvedValue(undefined), connect: vi.fn().mockResolvedValue(["Datamax-O'Neil I-4208"]), get: vi.fn(), rows: vi.fn(), loadProducts: vi.fn().mockResolvedValue([]), saveProduct: vi.fn(), android: false }));
vi.mock("@/contexts/AuthContext", () => ({ useAuth: () => ({ pdvId: "pdv-test", user: { id: "user-test", email: "khadri1982@gmail.com" }, hasAdminRole: true, can: () => true }) }));
vi.mock("@/lib/labelProducts", async () => ({ ...(await vi.importActual<typeof import("@/lib/labelProducts")>("@/lib/labelProducts")), loadLabelProducts: mocks.loadProducts, saveLabelProduct: mocks.saveProduct }));
vi.mock("@/lib/qzPrinting", () => ({ connectQz: mocks.connect, disconnectQz: vi.fn(), isQzConnected: () => true, printQzLabel: mocks.print, isAndroidDevice: () => mocks.android, qzConnectionError: (error: unknown) => String(error), QZ_PC_HOST: "192.168.110.23", QZ_SECURE_PORT: 8181 }));
vi.mock("@/lib/autocontrolData", () => ({ getAutocontrols: mocks.get }));
vi.mock("@/lib/supabasePaginate", () => ({ fetchAllRows: mocks.rows }));
vi.mock("@/lib/db", () => ({ supabase: {} }));
vi.mock("@/lib/labelLayout", async () => ({ ...(await vi.importActual<typeof import("@/lib/labelLayout")>("@/lib/labelLayout")), loadLabelLayout: vi.fn().mockResolvedValue((await vi.importActual<typeof import("@/lib/labelLayout")>("@/lib/labelLayout")).defaultLabelLayout), saveLabelLayout: vi.fn() }));
import { LabelPrintDialog } from "@/components/LabelPrintDialog";
beforeAll(() => {
  HTMLElement.prototype.scrollIntoView = vi.fn();
  HTMLElement.prototype.hasPointerCapture = () => false;
  HTMLElement.prototype.setPointerCapture = vi.fn();
  HTMLElement.prototype.releasePointerCapture = vi.fn();
});
afterEach(() => { cleanup(); vi.clearAllMocks(); mocks.android = false; });
function choose(label: string, option: string) {
  fireEvent.keyDown(screen.getByLabelText(label), { key: "ArrowDown" });
  fireEvent.click(screen.getByRole("option", { name: option }));
}
describe("Formulaire étiquettes", () => {
  it("crée un produit avec les informations saisies par l’utilisateur puis les recharge automatiquement", async () => {
    const row = { id: "saved1", pdv_id: "pdv-test", name: "Gâteau", production_date: "2026-12-01", dlc: "2026-12-03", lot: "G01", ingredients: "Farine, œufs", allergens: "Gluten, œufs", custom_lines: "À conserver au froid" };
    mocks.saveProduct.mockResolvedValue(row);
    render(<LabelPrintDialog open onOpenChange={vi.fn()} products={[]} recipes={[]} stockMap={new Map()} />);
    await waitFor(() => expect(mocks.loadProducts).toHaveBeenCalledWith("pdv-test"));
    fireEvent.click(screen.getByRole("button", { name: "Nouveau produit d’étiquette" }));
    for (const [label, value] of [["Nom", "Gâteau"], ["Date de production", "2026-12-01"], ["DLC", "2026-12-03"], ["Lot", "G01"], ["Ingrédients (facultatif)", "Farine, œufs"], ["Allergènes validés (facultatif)", "Gluten, œufs"], ["Écritures libres (facultatif)", "À conserver au froid"]]) fireEvent.change(screen.getByLabelText(label), { target: { value } });
    fireEvent.click(screen.getByRole("button", { name: "Enregistrer ce produit d’étiquette" }));
    await waitFor(() => expect(mocks.saveProduct).toHaveBeenCalledWith("pdv-test", { nom: "Gâteau", production: "2026-12-01", dlc: "2026-12-03", lot: "G01", ingredients: "Farine, œufs", allergenes: "Gluten, œufs", lignes: "À conserver au froid" }, undefined));
    await waitFor(() => expect(screen.getByLabelText("Produit")).toHaveTextContent("Gâteau — Étiquette enregistrée"));
    fireEvent.click(screen.getByRole("button", { name: "Nouveau produit d’étiquette" }));
    choose("Produit", "Gâteau — Étiquette enregistrée");
    expect(screen.getByLabelText("Allergènes validés (facultatif)")).toHaveValue("Gluten, œufs");
    expect(screen.getByLabelText("Lot")).toHaveValue("G01");
    expect(screen.getByLabelText("DLC")).toHaveValue("2026-12-03");
    fireEvent.click(screen.getByRole("button", { name: /^Ligne 1 — Droite$/ }));
    fireEvent.click(screen.getByRole("button", { name: /^Ligne 1 — Haut$/ }));
    expect(screen.getByLabelText("Ligne 1 — X (mm)")).toHaveValue(1);
    expect(screen.getByLabelText("Ligne 1 — Y (mm)")).toHaveValue(-1);
    expect(screen.getByLabelText("Ligne 2 — X (mm)")).toHaveValue(0);
    expect(screen.getByTitle("Aperçu de l’étiquette").getAttribute("srcdoc")).toContain('[data-label-line="nom"]{position:relative;left:1mm;top:-1mm}');
    fireEvent.click(screen.getByRole("button", { name: "Supprimer les ingrédients" }));
    fireEvent.click(screen.getByRole("button", { name: "Supprimer les allergènes" }));
    fireEvent.click(screen.getByRole("button", { name: "Supprimer les écritures libres" }));
    expect(screen.getByLabelText("Ingrédients (facultatif)")).toHaveValue("");
    expect(screen.getByLabelText("Allergènes validés (facultatif)")).toHaveValue("");
    expect(screen.getByLabelText("Écritures libres (facultatif)")).toHaveValue("");
    const preview = screen.getByTitle("Aperçu de l’étiquette").getAttribute("srcdoc");
    expect(preview).not.toContain("Ingrédients");
    expect(preview).not.toContain("Allergènes");
    expect(preview).not.toContain("À conserver au froid");
    expect(preview).toContain("G01");
    mocks.saveProduct.mockResolvedValue({ ...row, ingredients: "", allergens: "", custom_lines: "" });
    fireEvent.click(screen.getByRole("button", { name: "Enregistrer ce produit d’étiquette" }));
    await waitFor(() => expect(mocks.saveProduct).toHaveBeenLastCalledWith("pdv-test", expect.objectContaining({ ingredients: "", allergenes: "", lignes: "", lot: "G01" }), "saved1"));
    fireEvent.click(screen.getByRole("button", { name: "Actualiser les imprimantes" }));
    await waitFor(() => expect(screen.getByLabelText("Imprimante Windows")).toHaveTextContent("I-4208"));
    fireEvent.click(screen.getByRole("button", { name: "Tester l’impression" }));
    await waitFor(() => expect(mocks.print).toHaveBeenLastCalledWith("Datamax-O'Neil I-4208", expect.objectContaining({ ingredients: "", allergenes: "", lignes: "" }), 1, expect.any(String), "html", expect.any(Object)));
  });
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
    await waitFor(() => expect(screen.getByLabelText("Ingrédients (facultatif)")).toHaveValue("Farine"));
    expect(screen.getByLabelText("Allergènes validés (facultatif)")).toHaveValue("Gluten");
    expect(screen.getByLabelText("Lot")).toHaveValue("");
    choose("Fiche de production", "2026-11-30 — Lot LOT30 — DLC 2026-12-01");
    expect(screen.getByLabelText("Date de production")).toHaveValue("2026-11-30");
    expect(screen.getByLabelText("DLC")).toHaveValue("2026-12-01");
    expect(screen.getByLabelText("Lot")).toHaveValue("LOT30");
    fireEvent.change(screen.getByLabelText("Nombre d’étiquettes"), { target: { value: "2" } });
    fireEvent.click(screen.getByRole("button", { name: "Imprimer les étiquettes" }));
    await waitFor(() => expect(mocks.print).toHaveBeenCalledWith("Datamax-O'Neil I-4208", { nom: "Crêpe", production: "2026-11-30", dlc: "2026-12-01", lot: "LOT30", ingredients: "Farine", allergenes: "Gluten", lignes: "" }, 2, expect.any(String), "html", expect.objectContaining({ width: expect.any(Number) })));
  });
});