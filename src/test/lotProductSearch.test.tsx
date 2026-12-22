import { render, screen, fireEvent } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { describe, it, expect, vi } from "vitest";
import { LotManager } from "@/components/LotManagement";

vi.mock("@/lib/stockData", () => ({
  getProducts: () => [{ id: "creme", name: "Crème chantilly", category: "alimentaire" }, { id: "cacao", name: "Poudre de cacao", category: "alimentaire" }],
  isProductActive: () => true,
  visibleProductRows: (rows: unknown[]) => rows,
  formatQuantityForProduct: (_id: string, quantity: number) => quantity,
}));
vi.mock("@/hooks/useStockCategories", () => ({ useStockCategories: () => ({ matches: () => true }) }));
vi.mock("@/contexts/AuthContext", () => ({ useAuth: () => ({ can: () => false }) }));
vi.mock("@/hooks/useStockData", () => ({
  useProductLots: () => ({ data: [
    { id: "l1", productId: "creme", lotNumber: "LOT-CREME", expiryDate: "2027-12-01", entryDate: "2026-12-01", quantity: 5, remainingQuantity: 5 },
    { id: "l2", productId: "cacao", lotNumber: "LOT-CACAO", expiryDate: "2027-12-01", entryDate: "2026-12-01", quantity: 5, remainingQuantity: 5 },
  ], loading: false }),
  useProductUnitConfigs: () => ({ data: {} }),
}));

describe("Recherche produit dans Lots et DLC", () => {
  it("filtre les produits et leurs lots sans tenir compte des accents, puis restaure la liste", () => {
    render(<MemoryRouter><LotManager /></MemoryRouter>);
    fireEvent.change(screen.getByLabelText("Sélectionner un produit"), { target: { value: "__all__" } });
    const search = screen.getByRole("searchbox", { name: "Rechercher un produit dans Lots et DLC" });
    fireEvent.change(search, { target: { value: " CREME " } });
    expect(screen.getByRole("option", { name: "Crème chantilly" })).toBeInTheDocument();
    expect(screen.queryByRole("option", { name: "Poudre de cacao" })).not.toBeInTheDocument();
    expect(screen.getByText("LOT-CREME")).toBeInTheDocument();
    expect(screen.queryByText("LOT-CACAO")).not.toBeInTheDocument();
    fireEvent.change(search, { target: { value: "introuvable" } });
    expect(screen.getByText("Aucun produit trouvé")).toBeInTheDocument();
    fireEvent.change(search, { target: { value: "" } });
    expect(screen.getByText("LOT-CACAO")).toBeInTheDocument();
  });
});