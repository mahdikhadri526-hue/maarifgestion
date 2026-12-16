import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  products: [
    { id: "lait", name: "Lait entier", category: "alimentaire" },
    { id: "creme", name: "Crème fraîche", category: "alimentaire" },
    { id: "cafe", name: "Café Brésil", category: "alimentaire" },
  ],
  saveMovement: vi.fn(),
}));

vi.mock("@/lib/stockData", async () => ({
  ...(await vi.importActual<typeof import("@/lib/stockData")>("@/lib/stockData")),
  getProducts: () => mocks.products,
  isProductActive: () => true,
  saveMovement: mocks.saveMovement,
}));
vi.mock("@/lib/lotData", () => ({ addLotEntry: vi.fn() }));
vi.mock("@/lib/operators", () => ({ getOperators: () => [], rememberOperator: vi.fn() }));
vi.mock("@/lib/roster", () => ({ useOperators: () => ["Amina"] }));
vi.mock("@/contexts/AuthContext", () => ({ useAuth: () => ({ isAdmin: false }) }));
vi.mock("@/hooks/useStockData", () => ({ useProductUnitConfigs: () => ({ data: {} }) }));
vi.mock("@/hooks/useTransferLocations", () => ({
  useTransferLocations: () => ({ locations: [], add: { mutateAsync: vi.fn() }, isLoading: false, error: null }),
}));
vi.mock("@/hooks/useStockCategories", () => ({
  useStockCategories: () => ({
    categories: [{ category_key: "alimentaire", name: "Alimentaire", base_category: "alimentaire", active: true }],
    activeCategories: [{ category_key: "alimentaire", name: "Alimentaire", base_category: "alimentaire", active: true }],
    matches: () => true,
  }),
}));

import { MovementForm } from "@/components/MovementForm";

beforeAll(() => {
  HTMLElement.prototype.scrollIntoView = vi.fn();
  vi.stubGlobal("ResizeObserver", class {
    observe() {}
    unobserve() {}
    disconnect() {}
  });
});

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

describe("Recherche produit dans Nouveau mouvement", () => {
  it("filtre la liste puis sélectionne directement le produit trouvé", async () => {
    render(<MovementForm onMovementAdded={vi.fn()} />);

    fireEvent.click(screen.getByRole("combobox", { name: "Produit" }));
    fireEvent.change(screen.getByPlaceholderText("Rechercher un produit…"), { target: { value: "café" } });

    expect(await screen.findByRole("option", { name: "Café Brésil" })).toBeInTheDocument();
    expect(screen.queryByRole("option", { name: "Lait entier" })).toBeNull();
    expect(screen.queryByRole("option", { name: "Crème fraîche" })).toBeNull();

    fireEvent.click(screen.getByRole("option", { name: "Café Brésil" }));
    expect(screen.getByRole("combobox", { name: "Produit" })).toHaveTextContent("Café Brésil");
  });

  it("indique clairement quand aucun produit ne correspond", async () => {
    render(<MovementForm onMovementAdded={vi.fn()} />);

    fireEvent.click(screen.getByRole("combobox", { name: "Produit" }));
    fireEvent.change(screen.getByPlaceholderText("Rechercher un produit…"), { target: { value: "produit inexistant" } });

    expect(await screen.findByText("Aucun produit trouvé.")).toBeInTheDocument();
    expect(screen.queryByRole("option")).toBeNull();
  });
});
