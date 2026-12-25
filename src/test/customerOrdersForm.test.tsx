import { describe, expect, it, vi } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { MemoryRouter } from "react-router-dom";

vi.mock("@/contexts/AuthContext", () => ({
  useAuth: () => ({ pdvId: "pdv-test", user: { id: "user-1" }, role: "manager" }),
}));
vi.mock("@/lib/customerOrders", async () => {
  const actual = await vi.importActual<typeof import("@/lib/customerOrders")>("@/lib/customerOrders");
  return {
    ...actual,
    loadCustomerOrders: vi.fn().mockResolvedValue({ rows: [], total: 0 }),
    searchCustomerOrderContacts: vi.fn().mockResolvedValue([]),
    saveCustomerOrder: vi.fn().mockResolvedValue("order-1"),
  };
});

import { CustomerOrders } from "@/components/CustomerOrders";
import { loadCustomerOrders } from "@/lib/customerOrders";

describe("Formulaire commande client / traiteur", () => {
  it("masque les listes jusqu’au clic sur Afficher et les masque au changement d’onglet", async () => {
    vi.mocked(loadCustomerOrders).mockClear();
    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    render(<QueryClientProvider client={client}><MemoryRouter><CustomerOrders /></MemoryRouter></QueryClientProvider>);
    expect(screen.queryByText("Aucune commande en cours.")).toBeNull();
    expect(loadCustomerOrders).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole("button", { name: "Afficher" }));
    expect(await screen.findByText("Aucune commande en cours.")).toBeVisible();
    fireEvent.mouseDown(screen.getByRole("tab", { name: "Historique des commandes" }), { button: 0, ctrlKey: false });
    expect(screen.queryByText("Aucune commande en cours.")).toBeNull();
    expect(screen.queryByText("Aucune commande dans l’historique.")).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Afficher" }));
    expect(await screen.findByText("Aucune commande dans l’historique.")).toBeVisible();
    fireEvent.click(screen.getByRole("button", { name: "Masquer" }));
    expect(screen.queryByText("Aucune commande dans l’historique.")).toBeNull();
  });
  it("n’affiche pas la case Commande remise mais conserve Payé", () => {
    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    render(
      <QueryClientProvider client={client}>
        <MemoryRouter>
          <CustomerOrders />
        </MemoryRouter>
      </QueryClientProvider>,
    );
    fireEvent.click(screen.getByRole("button", { name: /Nouvelle commande/i }));
    expect(screen.queryByLabelText("Commande remise")).toBeNull();
    expect(screen.getByLabelText("Payé")).toBeTruthy();
    const time = screen.getByLabelText("Heure de récupération") as HTMLInputElement;
    expect(time.type).toBe("time");
    expect(time.required).toBe(true);
    fireEvent.change(time, { target: { value: "15:30" } });
    expect(time.value).toBe("15:30");
  });
});