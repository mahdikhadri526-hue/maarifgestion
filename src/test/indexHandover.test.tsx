import { afterEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render as baseRender, screen, waitFor, within } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import Index from "@/pages/Index";
const render = (ui: React.ReactNode) => { const client = new QueryClient(); return baseRender(ui, { wrapper: ({ children }) => <QueryClientProvider client={client}>{children}</QueryClientProvider> }); };
vi.mock("@/components/CashAccessGate", () => ({ CashCodeSettings: () => null, CashAccessGate: () => <div>Code du fond de roulement</div> }));

const auth = vi.hoisted(() => ({ permissions: ["view_movements", "view_handover"] as string[], pdvId: "pdv-californie" }));
vi.mock("@/contexts/AuthContext", () => ({ useAuth: () => ({
  can: (key: string) => auth.permissions.includes(key), user: { id: "operator", email: "operator@example.test" },
  pdvId: auth.pdvId, isAdmin: false, hasAdminRole: false, isRegionalAdmin: false,
}) }));
vi.mock("@/lib/productCatalog", () => ({ loadProductCatalog: async () => [] }));
vi.mock("@/hooks/useSharedCatalogRevision", () => ({ useSharedCatalogRevision: () => 0 }));
vi.mock("@/components/PdvHandoverCard", () => ({ PdvHandoverCard: () => <button>Nouvelle passation</button> }));
vi.mock("@/components/CustomerOrders", () => ({ CustomerOrders: () => <div>Liste des commandes autorisées</div>, CustomerOrdersAlert: () => <div>Alerte commandes autorisées</div> }));
vi.mock("@/components/PdvHandoverAlert", () => ({ PdvHandoverAlert: ({ onOpen }: { onOpen: () => void }) => <button onClick={onOpen}>Alerte nouvelle passation</button> }));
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

afterEach(() => { auth.permissions = ["view_movements", "view_handover"]; auth.pdvId = "pdv-californie"; });

describe("Accès à la passation sans tableau de bord", () => {
  it("ouvre la table Passation sans droit tableau de bord et conserve l’accès à l’historique", async () => {
    const { rerender } = render(<Index />);
    fireEvent.click(await screen.findByRole("button", { name: "Passation du PDV" }));
    expect(await screen.findByRole("button", { name: "Nouvelle passation" })).toBeVisible();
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
    auth.permissions = ["view_handover"];
    render(<Index />);
    await screen.findByRole("button", { name: "Passation du PDV" });
    expect(screen.queryByText("Aucune permission")).not.toBeInTheDocument();
  });
  it("déplace le volet du tableau de bord dans Passation sans doublon", async () => {
    auth.permissions = ["view_dashboard", "view_handover"];
    render(<Index />);
    expect(screen.queryByRole("button", { name: "Nouvelle passation" })).not.toBeInTheDocument();
    fireEvent.click(within(screen.getByRole("navigation")).getByRole("button", { name: /^Passation$/ }));
    fireEvent.click(screen.getByRole("button", { name: "Passation du PDV" }));
    await waitFor(() => expect(screen.getAllByRole("button", { name: "Nouvelle passation" })).toHaveLength(1));
    fireEvent.click(screen.getByRole("button", { name: "Tableau de bord" }));
    expect(screen.queryByRole("button", { name: "Nouvelle passation" })).not.toBeInTheDocument();
  });
  it("propose trois choix et ouvre uniquement la passation sélectionnée", async () => {
    auth.permissions = ["view_handover"];
    render(<Index />);
    await screen.findByRole("button", { name: "Passation du PDV" });
    expect(screen.queryByRole("button", { name: "Nouvelle passation" })).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: /^Passation caisse$/ }));
    expect(screen.getByText("Passation caisse ouverte")).toBeVisible();
    fireEvent.click(screen.getByRole("button", { name: "Retour aux choix" }));
    fireEvent.click(screen.getByRole("button", { name: "Passation fond de roulement" }));
    expect(screen.getByText("Code du fond de roulement")).toBeVisible();
    expect(screen.queryByRole("button", { name: "Nouvelle passation" })).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Retour aux choix" }));
    expect(screen.queryByText("Passation fond de roulement", { selector: "div" })).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Passation du PDV" }));
    expect(screen.getByRole("button", { name: "Nouvelle passation" })).toBeVisible();
    expect(screen.queryByText("Passation fond de roulement")).not.toBeInTheDocument();
  });
});
describe("Permissions propres aux tables Passation et Commande", () => {
  it("passe à la table autorisée suivante par glissement et revient sans boucler", async () => {
    auth.permissions = ["view_dashboard", "view_movements"];
    render(<Index />);
    const main = screen.getByRole("main");
    const swipe = (from: number, to: number) => {
      fireEvent.touchStart(main, { touches: [{ identifier: 1, clientX: from, clientY: 200 }] });
      fireEvent.touchEnd(main, { touches: [], changedTouches: [{ identifier: 1, clientX: to, clientY: 200 }] });
    };
    swipe(300, 100);
    await waitFor(() => expect(screen.getByText("Historique autorisé")).toBeVisible());
    expect(screen.queryByRole("button", { name: /^Passation$/ })).not.toBeInTheDocument();
    swipe(300, 100);
    expect(screen.getByText("Historique autorisé")).toBeVisible();
    swipe(100, 300);
    expect(await screen.findByText("Bienvenue sur votre espace de gestion")).toBeVisible();
    swipe(100, 300);
    expect(screen.getByText("Bienvenue sur votre espace de gestion")).toBeVisible();
  });
  it("affiche l’alerte passation seulement avec son droit et ouvre Passation", async () => {
    auth.permissions = ["view_dashboard"];
    const { rerender } = render(<Index />);
    expect(screen.queryByText("Alerte nouvelle passation")).not.toBeInTheDocument();
    auth.permissions = ["view_dashboard", "view_handover"];
    rerender(<Index />);
    fireEvent.click(screen.getByRole("button", { name: "Alerte nouvelle passation" }));
    expect(await screen.findByRole("button", { name: "Passation du PDV" })).toBeVisible();
  });
  it("masque les deux tables sans leurs droits et conserve l’historique des mouvements", async () => {
    auth.permissions = ["view_movements"];
    render(<Index />);
    expect(await screen.findByText("Historique autorisé")).toBeVisible();
    expect(screen.queryByRole("button", { name: /^Passation$/ })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /^Commande clients & traiteurs$/ })).not.toBeInTheDocument();
    expect(screen.queryByText("Liste des commandes autorisées")).not.toBeInTheDocument();
  });
  it("ouvre Commande avec son seul droit sans donner accès à Passation", async () => {
    auth.permissions = ["view_customer_orders"];
    render(<Index />);
    expect(await screen.findByText("Liste des commandes autorisées")).toBeVisible();
    expect(screen.queryByRole("button", { name: /^Passation$/ })).not.toBeInTheDocument();
  });
  it("affiche l’alerte du tableau de bord seulement avec le droit Commande", () => {
    auth.permissions = ["view_dashboard"];
    const { rerender } = render(<Index />);
    expect(screen.queryByText("Alerte commandes autorisées")).not.toBeInTheDocument();
    auth.permissions = ["view_dashboard", "view_customer_orders"];
    rerender(<Index />);
    expect(screen.getByText("Alerte commandes autorisées")).toBeVisible();
  });
});