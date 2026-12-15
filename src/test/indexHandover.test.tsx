import { afterEach, describe, expect, it, vi } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import Index from "@/pages/Index";

const auth = vi.hoisted(() => ({ permissions: ["view_movements"] as string[], pdvId: "pdv-californie" }));
vi.mock("@/contexts/AuthContext", () => ({ useAuth: () => ({
  can: (key: string) => auth.permissions.includes(key), user: { id: "operator", email: "operator@example.test" },
  pdvId: auth.pdvId, isAdmin: false, hasAdminRole: false, isRegionalAdmin: false,
}) }));
vi.mock("@/lib/productCatalog", () => ({ loadProductCatalog: async () => [] }));
vi.mock("@/hooks/useSharedCatalogRevision", () => ({ useSharedCatalogRevision: () => 0 }));
vi.mock("@/components/PdvHandoverCard", () => ({ PdvHandoverCard: () => <button>Nouvelle passation</button> }));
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
  it("garde la passation quand le compte est redirigé vers sa rubrique autorisée", async () => {
    const { rerender } = render(<Index />);
    await screen.findByText("Historique autorisé");
    expect(screen.getByRole("button", { name: "Nouvelle passation" })).toBeVisible();
    auth.pdvId = "pdv-db";
    rerender(<Index />);
    expect(screen.getAllByRole("button", { name: "Nouvelle passation" })).toHaveLength(1);
  });
  it("garde la passation même sans accès à une autre rubrique", async () => {
    auth.permissions = [];
    render(<Index />);
    expect(screen.getByRole("button", { name: "Nouvelle passation" })).toBeVisible();
    expect(screen.getByText("Aucune permission")).toBeVisible();
  });
  it("ne duplique pas la passation quand le tableau de bord est autorisé", async () => {
    auth.permissions = ["view_dashboard"];
    render(<Index />);
    await waitFor(() => expect(screen.getAllByRole("button", { name: "Nouvelle passation" })).toHaveLength(1));
  });
});