import { act, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

const state = vi.hoisted(() => ({ bump: (() => undefined) as () => void, mounts: 0, pending: [] as Array<() => void> }));

vi.mock("@/integrations/supabase/client", () => ({ supabase: { from: () => ({ select: () => ({ order: () => ({}) }) }) } }));
vi.mock("@/lib/supabasePaginate", () => ({ fetchAllRows: () => new Promise(resolve => state.pending.push(() => resolve([]))) }));
vi.mock("@/contexts/AuthContext", () => ({ useAuth: () => ({ user: { id: "u1", email: "gestion-etiquettes@oliveri.com" }, hasAdminRole: false, pdvId: "pdv-1", can: () => true }) }));
vi.mock("@/lib/productCatalog", () => ({ loadProductCatalog: () => Promise.resolve() }));
vi.mock("@/lib/customStockGroups", () => ({ loadCustomStockGroups: () => Promise.resolve([]), groupIngredientId: (row: { id: string }) => row.id }));
vi.mock("@/hooks/useSharedCatalogRevision", async () => {
  const { useState } = await import("react");
  return { useSharedCatalogRevision: () => { const [revision, setRevision] = useState(0); state.bump = () => setRevision(value => value + 1); return revision; } };
});
vi.mock("@/components/LabelPrintDialog", async () => {
  const { useEffect } = await import("react");
  return { LabelPrintDialog: () => { useEffect(() => { state.mounts += 1; }, []); return <section aria-label="Table des étiquettes" />; } };
});

import { RecipeManager } from "@/components/RecipeManager";

const finishLoads = async () => { await act(async () => { state.pending.splice(0).forEach(resolve => resolve()); }); };

describe("table Étiquettes pendant une actualisation", () => {
  beforeEach(() => { state.mounts = 0; state.pending = []; });

  it("reste affichée quand la fenêtre QZ Tray rend la main à la page", async () => {
    render(<RecipeManager labelsOnly />);
    expect(screen.getByText("Chargement des étiquettes…")).toBeInTheDocument();
    await finishLoads();
    await waitFor(() => expect(screen.getByLabelText("Table des étiquettes")).toBeInTheDocument());
    expect(state.mounts).toBe(1);

    // Retour sur la page après la demande d'accès de QZ Tray : les données se rechargent en arrière-plan.
    act(() => state.bump());
    expect(screen.getByLabelText("Table des étiquettes")).toBeInTheDocument();
    expect(screen.queryByText("Chargement des étiquettes…")).not.toBeInTheDocument();
    await finishLoads();
    expect(state.mounts).toBe(1);
  });
});
