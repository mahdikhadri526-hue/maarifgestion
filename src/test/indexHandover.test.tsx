import { afterEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import Index from "@/pages/Index";

const auth = vi.hoisted(() => ({ permissions: ["view_movements"] as string[], pdvId: "pdv-californie" }));
vi.mock("@/contexts/AuthContext", () => ({ useAuth: () => ({
  can: (key: string) => auth.permissions.includes(key), user: { id: "operator", email: "operator@example.test" },
  pdvId: auth.pdvId, isAdmin: false, hasAdminRole: false, isRegionalAdmin: false,
}) }));
vi.mock("@/lib/productCatalog", () => ({ loadProductCatalog: async () => [] }));
vi.mock("@/hooks/useSharedCatalogRevision", () => ({ useSharedCatalogRevision: () => 0 }));
vi.mock("@/components/PdvHandoverCard", () => ({ PdvHandoverCard: () => <button>Nouvelle passation</button> }));
vi.mock("@/components/CashHandoverCard", () => ({ CashHandoverCard: ({ mode }: { mode?: string }) => <div>{mode === "till" ? "Passation caisse ouverte" : "Passation fond de roulement"}</div> }));
vi.mock("@/components/MovementHistory", () => ({ MovementHistory: () => <div>Historique autorisé</div> }));
vi.mock("@/components/LotManagement", () => ({ ExpiryAlerts: () => null, StockOutAlerts: () => null, LowStockAlerts: () => null, PendingAutocontrolAlerts: () => null }));
vi.mock("@/components/pep/PepTodayCard", () => ({ PepTodayCard: () => null }));
vi.mock("@/components/tech/TechAlertsCard", () => ({ TechAlertsCard: () => null }));
vi.mock("@/components/tech/ManagerVerifyAlert", () => ({ ManagerVerifyAlert: () => null }));
vi.mock("@/components/auth/UserMenu", () => ({ UserMenu: () => null }));
vi.mock("@/components/KioskToggle", () => ({ KioskToggle: () => null }));
vi.mock("@/components/VoiceGuideManager", () => ({ VoiceGuideManager: () => null }));
vi.mock("@/components/PageTitle", () => ({ PageTitle: () => null }));

afterEach(() => { auth.permissions = ["view_movements"]; auth.pdvId = "pdv-californie"; });

describe("Accès à la passation sans tableau de bord", () => {
  it("ouvre la table Passation sans droit tableau de bord et conserve l’accès à l’historique", async () => {
    const { rerender } = render(<Index />);
    fireEvent.click(await screen.findByRole("button", { name: "Passation du PDV" }));
    expect(screen.getByRole("button", { name: "Nouvelle passation" })).toBeVisible();
    auth.pdvId = "pdv-db";
    rerender(<Index />);
    fireEvent.click(screen.getByRole("button", { name: "Passation du PDV" }));
    expect(screen.getAllByRole("button", { name: "Nouvelle passation" })).toHaveLength(1);
    fireEvent.click(screen.getByRole("button", { name: "Historique Mouvements" }));
    await screen.findByText("Historique autorisé");
    expect(screen.queryByRole("button", { name: "Nouvelle passation" })).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: /^Passation$/ }));
    fireEvent.click(screen.getByRole("button", { name: "Passation du PDV" }));
    expect(screen.getByRole("button", { name: "Nouvelle passation" })).toBeVisible();
  });
  it("garde la passation même sans accès à une autre rubrique", async () => {
    auth.permissions = [];
    render(<Index />);
    await screen.findByRole("button", { name: "Passation du PDV" });
    expect(screen.queryByText("Aucune permission")).not.toBeInTheDocument();
  });
  it("déplace le volet du tableau de bord dans Passation sans doublon", async () => {
    auth.permissions = ["view_dashboard"];
    render(<Index />);
    expect(screen.queryByRole("button", { name: "Nouvelle passation" })).not.toBeInTheDocument();
    fireEvent.click(within(screen.getByRole("navigation")).getByRole("button", { name: /^Passation$/ }));
    fireEvent.click(screen.getByRole("button", { name: "Passation du PDV" }));
    await waitFor(() => expect(screen.getAllByRole("button", { name: "Nouvelle passation" })).toHaveLength(1));
    fireEvent.click(screen.getByRole("button", { name: "Tableau de bord" }));
    expect(screen.queryByRole("button", { name: "Nouvelle passation" })).not.toBeInTheDocument();
  });
  it("propose trois choix et ouvre uniquement la passation sélectionnée", async () => {
    auth.permissions = [];
    render(<Index />);
    await screen.findByRole("button", { name: "Passation du PDV" });
    expect(screen.queryByRole("button", { name: "Nouvelle passation" })).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: /^Passation caisse$/ }));
    expect(screen.getByText("Passation caisse ouverte")).toBeVisible();
    fireEvent.click(screen.getByRole("button", { name: "Retour aux choix" }));
    fireEvent.click(screen.getByRole("button", { name: "Passation fond de roulement" }));
    expect(screen.getByText("Passation fond de roulement")).toBeVisible();
    expect(screen.queryByRole("button", { name: "Nouvelle passation" })).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Retour aux choix" }));
    expect(screen.queryByText("Passation fond de roulement", { selector: "div" })).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Passation du PDV" }));
    expect(screen.getByRole("button", { name: "Nouvelle passation" })).toBeVisible();
    expect(screen.queryByText("Passation fond de roulement")).not.toBeInTheDocument();
  });
});