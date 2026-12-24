import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { afterEach, expect, it, vi } from "vitest";
import { CashHandoverCard } from "@/components/CashHandoverCard";
const state = vi.hoisted(() => ({ role: "manager", pdvId: "pdv-a", save: vi.fn() }));
vi.mock("@/contexts/AuthContext", () => ({ useAuth: () => ({ pdvId: state.pdvId, user: { id: "user-a" }, role: state.role }) }));
vi.mock("@/lib/roster", () => ({ useManagers: () => ["Manager A", "Manager B"] }));
vi.mock("@/lib/cashHandovers", async (original) => ({ ...await original<typeof import("@/lib/cashHandovers")>(), loadCashHandovers: async () => [], saveCashHandover: (...args: unknown[]) => state.save(...args) }));
const mount = () => render(<QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}><CashHandoverCard /></QueryClientProvider>);
afterEach(() => { state.role = "manager"; vi.clearAllMocks(); });
it("bloque un crédit sans désignation puis enregistre le manager et le comptage du PDV", async () => {
  state.save.mockResolvedValue({}); mount();
  fireEvent.click(screen.getByRole("button", { name: "Nouvelle passation du coffre" }));
  expect(screen.queryByLabelText("Manager sortant *")).not.toBeInTheDocument();
  fireEvent.change(screen.getByLabelText("Manager qui prend le coffre *"), { target: { value: "Manager B" } });
  fireEvent.change(screen.getByLabelText("Montant (DH) — pièces de 2 DH"), { target: { value: "100" } });
  fireEvent.click(screen.getByRole("button", { name: "Ajouter un crédit" }));
  fireEvent.change(screen.getByLabelText("Montant du crédit 1 (DH) *"), { target: { value: "25,50" } });
  fireEvent.click(screen.getByRole("button", { name: "Enregistrer le coffre" }));
  expect(screen.getByRole("alert")).toHaveTextContent("Chaque crédit doit avoir une désignation."); expect(state.save).not.toHaveBeenCalled();
  fireEvent.change(screen.getByLabelText("Désignation du crédit 1 *"), { target: { value: "Client A" } });
  fireEvent.click(screen.getByRole("button", { name: "Enregistrer le coffre" }));
  await waitFor(() => expect(state.save).toHaveBeenCalledWith("pdv-a", "user-a", expect.objectContaining({ incoming_manager: "Manager B", denominations_in_dirhams: true, denominations: expect.objectContaining({ 2: 100 }), credits: [{ designation: "Client A", amount: 25.5 }] })));
  await screen.findByRole("button", { name: "Nouvelle passation du coffre" });
});
it("ne propose pas la saisie aux lecteurs", async () => {
  state.role = "viewer"; mount(); await screen.findByText("Aucune passation du coffre sur cette page.");
  expect(screen.queryByRole("button", { name: "Nouvelle passation du coffre" })).not.toBeInTheDocument();
});