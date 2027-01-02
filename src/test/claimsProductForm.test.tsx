import { beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { ClaimsReturns } from "@/components/ClaimsReturns";

const mocks = vi.hoisted(() => ({ add: vi.fn(), names: [] as string[], error: vi.fn() }));
vi.mock("@/lib/pdvStore", () => ({ requireCurrentPdvId: () => "pdv-test" }));
vi.mock("@/lib/roster", () => ({ useManagers: () => ["Manager A"] }));
vi.mock("sonner", () => ({ toast: { success: vi.fn(), error: mocks.error } }));
vi.mock("@/lib/claimsData", async (importOriginal) => ({
  ...await importOriginal<typeof import("@/lib/claimsData")>(),
  getClaims: async () => [], getClaimProducts: async () => [...mocks.names],
  addClaimProduct: (...args: unknown[]) => mocks.add(...args),
}));
function mount() {
  return render(<QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } })}><ClaimsReturns /></QueryClientProvider>);
}
beforeEach(() => { vi.clearAllMocks(); Element.prototype.scrollIntoView = vi.fn(); mocks.names = []; mocks.add.mockImplementation(async (name: string) => { mocks.names.push(name.trim()); return name.trim(); }); });

describe("Ajout depuis Réclamations & Retours", () => {
  it("ajoute, sélectionne et retrouve le nouveau produit après réouverture", async () => {
    const view = mount();
    fireEvent.click(screen.getByRole("button", { name: "Ajouter un produit" }));
    fireEvent.change(screen.getByRole("textbox", { name: "Nom du nouveau produit" }), { target: { value: "Dessert spécial" } });
    fireEvent.click(screen.getByRole("button", { name: /^Ajouter$/ }));
    await waitFor(() => expect(screen.getByRole("combobox", { name: "Produit" })).toHaveTextContent("Dessert spécial"));
    expect(mocks.add).toHaveBeenCalledWith("Dessert spécial", "pdv-test");
    view.unmount(); mount();
    fireEvent.keyDown(screen.getByRole("combobox", { name: "Produit" }), { key: "ArrowDown" });
    expect(await screen.findByRole("option", { name: "Dessert spécial" })).toBeInTheDocument();
  });
  it("conserve le nom saisi si la sauvegarde est refusée", async () => {
    mocks.add.mockRejectedValue(new Error("Accès refusé"));
    mount();
    fireEvent.click(screen.getByRole("button", { name: "Ajouter un produit" }));
    fireEvent.change(screen.getByRole("textbox", { name: "Nom du nouveau produit" }), { target: { value: "Dessert spécial" } });
    fireEvent.click(screen.getByRole("button", { name: /^Ajouter$/ }));
    await waitFor(() => expect(mocks.error).toHaveBeenCalledWith("Ajout impossible", { description: "Accès refusé" }));
    expect(screen.getByRole("textbox", { name: "Nom du nouveau produit" })).toHaveValue("Dessert spécial");
    expect(screen.getByRole("combobox", { name: "Produit" })).not.toHaveTextContent("Dessert spécial");
  });
});