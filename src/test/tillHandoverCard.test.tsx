import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { afterEach, expect, it, vi } from "vitest";
HTMLElement.prototype.scrollIntoView = vi.fn();
const state = vi.hoisted(() => ({ role: "operator", save: vi.fn(async () => ({})), add: vi.fn(async () => undefined) }));
vi.mock("@/contexts/AuthContext", () => ({ useAuth: () => ({ pdvId: "p1", user: { id: "u1" }, role: state.role }) }));
vi.mock("@/lib/roster", () => ({ useManagers: () => [] }));
vi.mock("@/lib/tillHandovers", async original => ({ ...await original<typeof import("@/lib/tillHandovers")>(),
 useTillCashiers: () => ({ rows: [{ id: "c1", pdv_id: "p1", name: "Caissier A", active: true }], refresh: vi.fn(), isPending: false, isError: false }),
 loadTillHandovers: async () => [], saveTillHandover: state.save, addTillCashier: state.add,
}));
vi.mock("@/lib/cashCountOptions", async original => ({ ...await original<typeof import("@/lib/cashCountOptions")>(), useCashCountOptions: () => ({rows:[{number:1,label:"Matin",active:true},{number:2,label:"Intermédiaire",active:true},{number:3,label:"Soir",active:true}],refresh:vi.fn(),isError:false}) }));
import { CashHandoverCard } from "@/components/CashHandoverCard";
const mount = () => render(<QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}><CashHandoverCard mode="till" /></QueryClientProvider>);
afterEach(() => { state.role = "operator"; vi.clearAllMocks(); });
it("propose uniquement les caissiers enregistrés et bloque sans sélection", async () => {
 mount(); fireEvent.click(screen.getByRole("button", { name: /^Matin$/ }));
 expect(screen.queryByLabelText("Manager qui prend le coffre *")).not.toBeInTheDocument();
 expect(screen.getByRole("button", { name: "Enregistrer la caisse" })).toBeDisabled();
 fireEvent.click(screen.getByRole("combobox", { name: "Caissier *" }));
 fireEvent.click(await screen.findByRole("option", { name: "Caissier A" }));
 fireEvent.click(screen.getByRole("button", { name: "Enregistrer la caisse" }));
 await waitFor(() => expect(state.save).toHaveBeenCalledWith("p1", "u1", expect.objectContaining({ period: "morning", count_type: "arrival", incoming_manager: "Caissier A" }), "c1", expect.any(Array)));
});
it("réserve la gestion des caissiers à l’admin", () => {
 mount(); expect(screen.queryByText("Gérer les caissiers de ce PDV")).not.toBeInTheDocument();
});
it("permet à l’admin d’ajouter un caissier", async () => {
 state.role="admin"; mount(); fireEvent.click(screen.getByText("Gérer les caissiers de ce PDV"));
 fireEvent.change(screen.getByLabelText("Nom du caissier"), { target: { value: "Caissier B" } });
 fireEvent.click(screen.getByRole("button", { name: "Ajouter le caissier" }));
 await waitFor(() => expect(state.add).toHaveBeenCalledWith("p1", "Caissier B"));
});

it.each(["Matin", "Intermédiaire", "Soir"])("permet le choix %s sans proposer Entrée/Sortie", label => {
 mount(); expect(screen.queryByRole("button", { name: "Entrée" })).not.toBeInTheDocument();
 expect(screen.queryByRole("button", { name: "Sortie" })).not.toBeInTheDocument();
 fireEvent.click(screen.getByRole("button", { name: label }));
 expect(screen.getByRole("button", { name: label })).toHaveAttribute("aria-pressed", "true");
 expect(screen.getByText(/^Fond de caisse :/)).toBeInTheDocument();
});

it("ajoute le petit pot au fond de caisse et au montant enregistré", async () => {
 mount(); fireEvent.click(screen.getByRole("button", { name: /^Matin$/ }));
 fireEvent.change(screen.getByLabelText("Petit pot — montant (DH)"), { target: { value: "42,50" } });
 expect(screen.getByText(/^Fond de caisse :/)).toHaveTextContent("42,50 DH");
 fireEvent.click(screen.getByRole("combobox", { name: "Caissier *" }));
 fireEvent.click(await screen.findByRole("option", { name: "Caissier A" }));
 fireEvent.click(screen.getByRole("button", { name: "Enregistrer la caisse" }));
 await waitFor(() => expect(state.save).toHaveBeenCalledWith("p1", "u1", expect.objectContaining({ petit_pot_amount: 42.50 }), "c1", expect.any(Array)));
});
