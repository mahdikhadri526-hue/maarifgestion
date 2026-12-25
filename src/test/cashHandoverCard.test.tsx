import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { afterEach, expect, it, vi } from "vitest";
import { CashHandoverCard } from "@/components/CashHandoverCard";
const state = vi.hoisted(() => ({ role: "manager", isAdmin: false, two: false, setTwo: vi.fn(async (..._a: unknown[]) => undefined), dailyArgs: vi.fn(), pdvId: "pdv-a", daily: [] as string[], save: vi.fn(), history: vi.fn(async (..._args: unknown[]) => []) }));
vi.mock("@/contexts/AuthContext", () => ({ useAuth: () => ({ pdvId: state.pdvId, user: { id: "user-a" }, role: state.role, isAdmin: state.isAdmin }) }));
vi.mock("@/lib/roster", () => ({ useManagers: () => ["Manager A", "Manager B"] }));
vi.mock("@/lib/cashHandovers", async (original) => ({ ...await original<typeof import("@/lib/cashHandovers")>(), loadCashHandovers: (...args: unknown[]) => state.history(...args), loadDailyCashHandovers: async (...args: unknown[]) => { state.dailyArgs(...args); return state.daily; }, loadCashTwoRegisters: async () => state.two, setCashTwoRegisters: (...args: unknown[]) => state.setTwo(...args), saveCashHandover: (...args: unknown[]) => state.save(...args) }));
const mount = () => render(<QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}><CashHandoverCard /></QueryClientProvider>);
afterEach(() => { state.role = "manager"; state.isAdmin = false; state.two = false; state.daily = []; vi.clearAllMocks(); });
it("renseigne le nom depuis les managers déjà enregistrés", async () => {
  mount();
  await waitFor(() => expect(screen.getByRole("button", { name: "Entrée" })).toBeEnabled());
  fireEvent.click(screen.getByRole("button", { name: "Entrée" }));
  expect(screen.queryByRole("button", { name: "Managers enregistrés du PDV" })).not.toBeInTheDocument();
  fireEvent.click(screen.getByLabelText("Manager qui prend le coffre *"));
  fireEvent.click(screen.getByRole("option", { name: "Manager B" }));
  expect(screen.getByLabelText("Manager qui prend le coffre *")).toHaveValue("Manager B");
});
it("bloque un crédit sans désignation puis enregistre le manager et le comptage du PDV", async () => {
  state.save.mockResolvedValue({}); mount();
  await waitFor(() => expect(screen.getByRole("button", { name: "Entrée" })).toBeEnabled());
  expect(screen.getByRole("button", { name: "Sortie" })).toBeEnabled();
  fireEvent.click(screen.getByRole("button", { name: "Entrée" }));
  expect(screen.getByRole("button", { name: "Enregistrer le coffre" })).toBeDisabled();
  expect(screen.queryByLabelText("Manager sortant *")).not.toBeInTheDocument();
  fireEvent.change(screen.getByLabelText("Manager qui prend le coffre *"), { target: { value: "Manager B" } });
  fireEvent.change(screen.getByLabelText("Montant (DH) — pièces de 2 DH"), { target: { value: "100" } });
  fireEvent.click(screen.getByRole("button", { name: "Ajouter un crédit" }));
  fireEvent.change(screen.getByLabelText("Montant du crédit 1 (DH) *"), { target: { value: "25,50" } });
  fireEvent.click(screen.getByRole("button", { name: "Enregistrer le coffre" }));
  expect(screen.getByRole("alert")).toHaveTextContent("Chaque crédit doit avoir une désignation."); expect(state.save).not.toHaveBeenCalled();
  fireEvent.change(screen.getByLabelText("Désignation du crédit 1 *"), { target: { value: "Client A" } });
  fireEvent.click(screen.getByRole("button", { name: "Enregistrer le coffre" }));
  expect(screen.getByRole("alert")).toHaveTextContent("Chaque crédit doit indiquer la personne qui l’a pris.");
  expect(state.save).not.toHaveBeenCalled();
  fireEvent.change(screen.getByLabelText("Personne qui a pris le crédit 1 *"), { target: { value: "Adil" } });
  fireEvent.click(screen.getByRole("button", { name: "Enregistrer le coffre" }));
  await waitFor(() => expect(state.save).toHaveBeenCalledWith("pdv-a", "user-a", expect.objectContaining({ count_type: "arrival", incoming_manager: "Manager B", denominations_in_dirhams: true, denominations: expect.objectContaining({ 2: 100 }), credits: [{ designation: "Client A", amount: 25.5, recipient: "Adil" }] }), false));
  await waitFor(() => expect(screen.queryByRole("button", { name: "Enregistrer le coffre" })).not.toBeInTheDocument());
});
it("permet de choisir la sortie avant l’entrée", async () => {
  state.daily = []; state.save.mockResolvedValue({}); mount();
  await waitFor(() => expect(screen.getByRole("button", { name: "Sortie" })).toBeEnabled());
  expect(screen.getByRole("button", { name: "Entrée" })).toBeEnabled();
  fireEvent.click(screen.getByRole("button", { name: "Sortie" }));
  await screen.findByText("Comptage : Sortie");
  expect(screen.queryByRole("radio")).not.toBeInTheDocument();
  expect(screen.getByRole("button", { name: "Enregistrer le coffre" })).toBeDisabled();
  fireEvent.change(screen.getByLabelText("Manager qui prend le coffre *"), { target: { value: "Manager B" } });
  fireEvent.click(screen.getByRole("button", { name: "Enregistrer le coffre" }));
  await waitFor(() => expect(state.save).toHaveBeenCalledWith("pdv-a", "user-a", expect.objectContaining({ count_type: "departure" }), false));
});
it("bloque le troisième comptage et recommence par l’entrée pour un autre jour", async () => {
  mount();
  await waitFor(() => expect(screen.getByRole("button", { name: "Entrée" })).toBeEnabled());
  fireEvent.click(screen.getByRole("button", { name: "Entrée" }));
  state.daily = ["arrival", "departure"];
  fireEvent.change(screen.getByLabelText("Date et heure du coffre *"), { target: { value: "2026-12-02T10:00" } });
  await screen.findByText("Ce comptage du coffre est déjà enregistré pour ce jour.");
  expect(screen.getByRole("button", { name: "Enregistrer le coffre" })).toBeDisabled();
  expect(screen.getByRole("button", { name: "Entrée" })).toBeDisabled();
  expect(screen.getByRole("button", { name: "Sortie" })).toBeDisabled();
  state.daily = [];
  fireEvent.change(screen.getByLabelText("Date et heure du coffre *"), { target: { value: "2026-12-01T10:00" } });
  await screen.findByText("Comptage : Entrée");
  fireEvent.change(screen.getByLabelText("Manager qui prend le coffre *"), { target: { value: "Manager B" } });
  expect(screen.getByRole("button", { name: "Enregistrer le coffre" })).toBeEnabled();
});
it("ne propose pas la saisie aux lecteurs", async () => {
  state.role = "viewer"; mount(); fireEvent.click(screen.getByRole("button", { name: "Afficher l’historique" })); await screen.findByText("Aucune passation du coffre sur cette page.");
  expect(screen.queryByRole("button", { name: "Entrée" })).not.toBeInTheDocument();
  expect(screen.queryByRole("button", { name: "Sortie" })).not.toBeInTheDocument();
});
it("affiche l’historique du coffre uniquement à la demande", async () => {
  mount();
  expect(screen.queryByText("Historique du coffre")).not.toBeInTheDocument();
  fireEvent.click(screen.getByRole("button", { name: "Afficher l’historique" }));
  expect(await screen.findByText("Aucune passation du coffre sur cette page.")).toBeVisible();
  fireEvent.click(screen.getByRole("button", { name: "Masquer l’historique" }));
  expect(screen.queryByText("Historique du coffre")).not.toBeInTheDocument();
});

it("charge le jour choisi du coffre et efface le filtre", async () => {
  mount();
  fireEvent.click(screen.getByRole("button", { name: "Afficher l’historique" }));
  await screen.findByText("Aucune passation du coffre sur cette page.");
  fireEvent.change(screen.getByLabelText("Filtrer par jour"), { target: { value: "2026-01-01" } });
  await waitFor(() => expect(state.history).toHaveBeenCalledWith("pdv-a", 0, "2026-01-01"));
  fireEvent.click(screen.getByRole("button", { name: "Effacer le filtre" }));
  expect(screen.getByLabelText("Filtrer par jour")).toHaveValue("");
});

it("exige la caisse Emporter ou Salle quand le PDV a deux caisses", async () => {
  state.two = true; state.save.mockResolvedValue({}); mount();
  const salle = await screen.findByRole("button", { name: "Salle" });
  expect(screen.getByRole("button", { name: "Emporter" })).toBeEnabled();
  expect(screen.getByRole("button", { name: "Entrée" })).toBeDisabled();
  fireEvent.click(salle);
  await waitFor(() => expect(screen.getByRole("button", { name: "Entrée" })).toBeEnabled());
  expect(state.dailyArgs).toHaveBeenLastCalledWith("pdv-a", expect.any(String), "salle");
  fireEvent.click(screen.getByRole("button", { name: "Entrée" }));
  await screen.findByText("Comptage : Salle — Entrée");
  fireEvent.change(screen.getByLabelText("Manager qui prend le coffre *"), { target: { value: "Manager B" } });
  fireEvent.click(screen.getByRole("button", { name: "Enregistrer le coffre" }));
  await waitFor(() => expect(state.save).toHaveBeenCalledWith("pdv-a", "user-a", expect.objectContaining({ count_type: "arrival", cash_register: "salle" }), true));
});
it("garde une seule caisse par défaut et réserve l’option à l’admin", async () => {
  mount();
  await waitFor(() => expect(screen.getByRole("button", { name: "Entrée" })).toBeEnabled());
  expect(screen.queryByRole("button", { name: "Emporter" })).not.toBeInTheDocument();
  expect(screen.queryByRole("switch")).not.toBeInTheDocument();
});
it("laisse l’admin activer les deux caisses du PDV", async () => {
  state.isAdmin = true; state.role = "admin"; mount();
  const option = await screen.findByRole("switch", { name: "Deux caisses pour ce PDV (Emporter et Salle)" });
  await waitFor(() => expect(option).toBeEnabled());
  fireEvent.click(option);
  await waitFor(() => expect(state.setTwo).toHaveBeenCalledWith("pdv-a", true));
  expect(await screen.findByRole("button", { name: "Emporter" })).toBeVisible();
});
it("propose la saisie du coffre aux comptes opérateur du PDV", async () => {
  state.role = "operator"; mount();
  await waitFor(() => expect(screen.getByRole("button", { name: "Entrée" })).toBeEnabled());
  expect(screen.getByRole("button", { name: "Sortie" })).toBeEnabled();
});
