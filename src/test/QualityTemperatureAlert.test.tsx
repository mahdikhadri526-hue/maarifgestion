import { fireEvent, render, screen, within } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { MemoryRouter } from "react-router-dom";
import { beforeEach, expect, it, vi } from "vitest";
import { QualityTemperatureAlert } from "@/components/QualityTemperatureAlert";
import { PdvSelector } from "@/components/pdv/PdvSelector";

HTMLElement.prototype.scrollIntoView = vi.fn();

const state = vi.hoisted(() => ({ email: "gestion-qualite@oliveri.com", rpc: vi.fn() }));
vi.mock("@/contexts/AuthContext", () => ({ useAuth: () => ({ user: { id: "quality", email: state.email }, pdvs: [], pdvLoading: false, selectPdv: vi.fn(), signOut: vi.fn() }) }));
vi.mock("@/components/SupplierClaims", () => ({ SupplierClaims: () => null }));
vi.mock("@/integrations/supabase/client", () => ({ supabase: { rpc: state.rpc } }));
beforeEach(() => {
  state.email = "gestion-qualite@oliveri.com";
  state.rpc.mockReset().mockResolvedValue({ data: { total: 26, rows: [{ id: "1", pdv_name: "Maarif", equipment_name: "Vitrine glace", temperature_haut: -15, temperature_bas: null, product_temperature: -10, performed_by: "Amine", control_date: "2026-12-26", slot: "07h00" }], pdvs: [{ id: "pdv-maarif", name: "Maarif" }, { id: "pdv-sidi", name: "Sidi Ali" }] }, error: null });
});
function open() { render(<MemoryRouter><QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}><QualityTemperatureAlert /></QueryClientProvider></MemoryRouter>); }
it("permet au compte qualité de lire les alertes avant de choisir un PDV", async () => {
  render(<MemoryRouter><QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}><PdvSelector /></QueryClientProvider></MemoryRouter>);
  expect(screen.getByText("Choisir un point de vente")).toBeVisible();
  fireEvent.click(await screen.findByRole("button", { name: "Températures produits non conformes (26)" }));
  expect(within(screen.getByRole("dialog")).getByText("Amine")).toBeVisible();
});
it("ouvre les cinq informations demandées et consulte la page suivante", async () => {
  open();
  fireEvent.click(await screen.findByRole("button", { name: "Températures produits non conformes (26)" }));
  const dialog = screen.getByRole("dialog");
  for (const text of ["PDV", "Matériel", "Température du matériel", "Température du produit", "Collaborateur", "-15 °C", "-10 °C", "Amine"]) expect(within(dialog).getByText(text, { exact: true })).toBeVisible();
  expect(within(dialog).getByRole("article", { name: "Maarif — Vitrine glace" })).toBeVisible();
  fireEvent.click(within(dialog).getByRole("button", { name: "Suivant" }));
  await vi.waitFor(() => expect(state.rpc).toHaveBeenCalledWith("quality_temperature_alerts", { _offset: 25 }));
  expect(await screen.findByText("Page 2 / 2")).toBeVisible();
  expect(screen.getByRole("dialog")).toBeVisible();
});
it("filtre les anomalies et l’historique par PDV", async () => {
  const base = { equipment_name: "Vitrine glace", temperature_haut: -15, temperature_bas: null, product_temperature: -10, performed_by: "Amine", control_date: "2026-12-26", slot: "07h00" };
  const pdvs = [{ id: "pdv-maarif", name: "Maarif" }, { id: "pdv-sidi", name: "Sidi Ali" }];
  state.rpc.mockImplementation(async (name, args) => {
    const isHistory = name === "quality_temperature_cases";
    const rows = isHistory
      ? [{ ...base, id: "h1", pdv_name: "Sidi Ali", quality_corrective_action: "Produit transféré", quality_completed_at: "2027-01-02T01:00:00Z" }]
      : [{ ...base, id: "a1", pdv_name: "Maarif" }, { ...base, id: "a2", pdv_name: "Sidi Ali" }];
    const pdvId = args._pdv_id;
    const filtered = rows.filter(row => !pdvId || (row.pdv_name === "Sidi Ali" ? pdvId === "pdv-sidi" : pdvId === "pdv-maarif"));
    return { data: { total: filtered.length, rows: filtered.slice(args._offset, args._offset + 25), pdvs }, error: null };
  });
  open();
  fireEvent.click(await screen.findByRole("button", { name: "Températures produits non conformes (2)" }));
  fireEvent.click(screen.getByRole("combobox", { name: "Filtrer par PDV" }));
  fireEvent.click(await screen.findByRole("option", { name: "Sidi Ali" }));
  await vi.waitFor(() => expect(state.rpc).toHaveBeenCalledWith("quality_temperature_alerts", { _offset: 0, _pdv_id: "pdv-sidi" }));
  expect(await screen.findByRole("article", { name: "Sidi Ali — Vitrine glace" })).toBeVisible();
  await vi.waitFor(() => expect(document.querySelector("[data-alert-kind]")).toHaveAttribute("aria-label", "Températures produits non conformes (2)"));
  expect(screen.queryByRole("article", { name: "Maarif — Vitrine glace" })).not.toBeInTheDocument();
  fireEvent.click(screen.getByRole("button", { name: "Historique" }));
  await vi.waitFor(() => expect(state.rpc).toHaveBeenCalledWith("quality_temperature_cases", { _offset: 0, _history: true, _pdv_id: "pdv-sidi" }));
  expect(await screen.findByText("Produit transféré", { exact: true })).toBeVisible();
  expect(screen.queryByRole("article", { name: "Maarif — Vitrine glace" })).not.toBeInTheDocument();
});
it("affiche une entrée hebdomadaire non conforme avec sa plage et son lot", async () => {
  state.rpc.mockResolvedValue({ data: { total: 1, rows: [{ id: "w1", source: "weekly_entry", pdv_name: "Maarif", equipment_name: "Vanille", article: "Vanille", product_temperature: -12, temperature_min: -22, temperature_max: -18, performed_by: "Amine", control_date: "2027-01-04", slot: "Lundi", row_index: 0, lot_number: "LOT-1" }], pdvs: [{ id: "pdv-maarif", name: "Maarif" }] }, error: null });
  open();
  fireEvent.click(await screen.findByRole("button", { name: "Températures produits non conformes (1)" }));
  const dialog = screen.getByRole("dialog");
  expect(within(dialog).getByRole("article", { name: "Maarif — Vanille" })).toBeVisible();
  for (const text of ["Article", "Température de l’entrée", "Températures conformes", "Lot", "-12 °C", "-22 à -18 °C (plus froid accepté)", "LOT-1"]) expect(within(dialog).getByText(text, { exact: true })).toBeVisible();
  expect(within(dialog).getByText("Semaine du 04/01/2027 · Lundi · Entrée 1")).toBeVisible();
});
it("ne consulte pas les alertes pour un autre compte", () => {
  state.email = "manager@oliveri.com"; open();
  expect(state.rpc).not.toHaveBeenCalled();
  expect(screen.queryByRole("button")).not.toBeInTheDocument();
});
it("garde l’accès à l’historique sans anomalies en cours", async () => {
  state.rpc.mockResolvedValue({ data: { total: 0, rows: [] }, error: null }); open();
  await vi.waitFor(() => expect(state.rpc).toHaveBeenCalled());
  fireEvent.click(await screen.findByRole("button", { name: "Températures produits non conformes (0)" }));
  expect(screen.getByRole("button", { name: "Historique" })).toBeVisible();
});
it("refuse une action vide sans enregistrer ni terminer", async () => {
  open(); fireEvent.click(await screen.findByRole("button", { name: "Températures produits non conformes (26)" }));
  fireEvent.click(screen.getByRole("button", { name: "Action faite — Mettre dans l’historique" }));
  expect(await screen.findByText("Renseignez l’action corrective avant d’enregistrer.")).toBeVisible();
  expect(state.rpc.mock.calls.some(call => call[0] === "save_quality_temperature_action")).toBe(false);
});
it("enregistre une action en cours puis la classe dans l’historique uniquement une fois faite", async () => {
  let action = ""; let done = false;
  const row = { id: "1", pdv_name: "Maarif", equipment_name: "Vitrine glace", temperature_haut: -15, product_temperature: -10, performed_by: "Amine", control_date: "2026-12-26", slot: "07h00" };
  state.rpc.mockImplementation(async (name, args) => {
    if (name === "save_quality_temperature_action") { action = args._action; done = args._complete; return { error: null }; }
    const history = name === "quality_temperature_cases";
    return { data: { total: history === done ? 1 : 0, rows: history === done ? [{ ...row, quality_corrective_action: action, quality_completed_at: done ? "2027-01-02T01:00:00Z" : null }] : [] }, error: null };
  });
  open(); fireEvent.click(await screen.findByRole("button", { name: "Températures produits non conformes (1)" }));
  fireEvent.change(screen.getByRole("textbox", { name: "Action corrective" }), { target: { value: "Transfert dans un congélateur conforme" } });
  fireEvent.click(screen.getByRole("button", { name: "Enregistrer l’action" }));
  expect(await screen.findByText("Action corrective enregistrée.")).toBeVisible();
  expect(done).toBe(false);
  fireEvent.click(screen.getByRole("button", { name: "Action faite — Mettre dans l’historique" }));
  expect(await screen.findByText("Aucune anomalie en cours.")).toBeVisible();
  expect(done).toBe(true);
  fireEvent.click(screen.getByRole("button", { name: "Historique" }));
  expect(await screen.findByText("Action corrective réalisée")).toBeVisible();
  expect(screen.getByText("Transfert dans un congélateur conforme", { exact: true })).toBeVisible();
  expect(screen.queryByRole("textbox")).not.toBeInTheDocument();
});
it("conserve la saisie et l’anomalie si l’enregistrement échoue", async () => {
  state.rpc.mockImplementation(async name => name === "save_quality_temperature_action" ? { error: new Error("Enregistrement refusé") } : { data: { total: 1, rows: [{ id: "1", pdv_name: "Maarif", equipment_name: "Vitrine", control_date: "2026-12-26", slot: "07h00" }] }, error: null });
  open(); fireEvent.click(await screen.findByRole("button", { name: "Températures produits non conformes (1)" }));
  fireEvent.change(screen.getByRole("textbox", { name: "Action corrective" }), { target: { value: "Produit isolé" } });
  fireEvent.click(screen.getByRole("button", { name: "Action faite — Mettre dans l’historique" }));
  expect(await screen.findByText("Enregistrement refusé")).toBeVisible();
  expect(screen.getByRole("textbox", { name: "Action corrective" })).toHaveValue("Produit isolé");
});
it("signale un échec de lecture au lieu de masquer les alertes", async () => {
  state.rpc.mockResolvedValue({ data: null, error: new Error("refus") }); open();
  expect(await screen.findByRole("button", { name: "Impossible de vérifier les températures produits" })).toBeVisible();
});