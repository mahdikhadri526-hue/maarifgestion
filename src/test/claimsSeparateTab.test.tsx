import { afterEach, describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import Index from "@/pages/Index";

const auth = vi.hoisted(() => ({ permissions: ["view_claims"] as string[] }));
vi.mock("@/contexts/AuthContext", () => ({ useAuth: () => ({
  can: (key: string) => auth.permissions.includes(key), user: { id: "operator", email: "operator@example.test" },
  pdvId: "pdv-californie", isAdmin: false, hasAdminRole: false, isRegionalAdmin: false,
}) }));
vi.mock("@/lib/productCatalog", () => ({ loadProductCatalog: async () => [] }));
vi.mock("@/hooks/useSharedCatalogRevision", () => ({ useSharedCatalogRevision: () => 0 }));
vi.mock("@/components/PdvHandoverCard", () => ({ PdvHandoverCard: () => null }));
vi.mock("@/components/ClaimsReturns", () => ({ ClaimsReturns: () => <div>Table réclamations et retours</div> }));
vi.mock("@/components/AutocontrolManager", () => ({ AutocontrolManager: () => <div>Autocontrôles</div> }));
vi.mock("@/components/LotManagement", () => ({ ExpiryAlerts: () => null, StockOutAlerts: () => null, LowStockAlerts: () => null, PendingAutocontrolAlerts: () => null }));
vi.mock("@/components/pep/PepTodayCard", () => ({ PepTodayCard: () => null }));
vi.mock("@/components/tech/TechAlertsCard", () => ({ TechAlertsCard: () => null }));
vi.mock("@/components/tech/ManagerVerifyAlert", () => ({ ManagerVerifyAlert: () => null }));
vi.mock("@/components/auth/UserMenu", () => ({ UserMenu: () => null }));
vi.mock("@/components/KioskToggle", () => ({ KioskToggle: () => null }));
vi.mock("@/components/VoiceGuideManager", () => ({ VoiceGuideManager: () => null }));
vi.mock("@/components/PageTitle", () => ({ PageTitle: () => null }));

afterEach(() => { auth.permissions = ["view_claims"]; });

describe("Table séparée Réclamations & Retours", () => {
  it("ouvre la table avec le droit Réclamations seul", async () => {
    render(<Index />);
    expect(await screen.findByText("Table réclamations et retours")).toBeVisible();
  });
  it("reste accessible aux comptes qui la voyaient via Autocontrôle", async () => {
    auth.permissions = ["view_autocontrol"];
    render(<Index />);
    expect(await screen.findByText("Autocontrôles")).toBeVisible();
    expect(screen.getAllByText("Réclamations & Retours").length).toBeGreaterThan(0);
  });
  it("n’apparaît pas sans droit", () => {
    auth.permissions = ["view_movements"];
    render(<Index />);
    expect(screen.queryByText("Réclamations & Retours")).toBeNull();
  });
});
