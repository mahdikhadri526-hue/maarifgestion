import { describe, expect, it, vi } from "vitest";
import { fireEvent, render as rtlRender, screen, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { ClaimsReturns } from "@/components/ClaimsReturns";
import type { ClaimEntry } from "@/lib/claimsData";

const todayISO = new Date().toISOString().slice(0, 10);
const yesterdayISO = new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString().slice(0, 10);
const otherMonthISO = `${todayISO.slice(0, 5)}${todayISO.slice(5, 7) === "01" ? "02" : "01"}-15`;

const claim = (id: string, entryDate: string, description: string): ClaimEntry => ({
  id,
  kind: "reclamation",
  entryDate,
  entryTime: "10:00",
  manager: "Manager A",
  origine: "Client",
  claimType: "Qualité du produit",
  produit: "Coupe Maison",
  description,
  actionCorrective: "",
  createdAt: `${entryDate}T10:00:00.000Z`,
});

const rows = [
  claim("1", todayISO, "Réclamation du jour"),
  claim("2", yesterdayISO, "Réclamation d'hier"),
  claim("3", otherMonthISO, "Réclamation d'un autre mois"),
];

const getClaims = vi.fn(async () => rows);

vi.mock("@/lib/claimsData", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/lib/claimsData")>();
  return { ...actual, getClaims: () => getClaims(), getClaimProducts: async () => [] };
});

vi.mock("@/lib/pdvStore", () => ({ requireCurrentPdvId: () => "pdv-test" }));
const render = (ui: React.ReactElement) => rtlRender(<QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>{ui}</QueryClientProvider>);

vi.mock("@/lib/roster", () => ({ useManagers: () => ["Manager A"] }));

describe("Filtre par date des réclamations", () => {
  it("affiche toutes les fiches avec le filtre Tous par défaut", async () => {
    render(<ClaimsReturns />);
    await waitFor(() => expect(screen.getByText("Réclamation d'un autre mois")).toBeInTheDocument());
    expect(screen.getByText("Réclamation du jour")).toBeInTheDocument();
    expect(screen.getByText("Réclamation d'hier")).toBeInTheDocument();
    expect(screen.getByText("3 fiches")).toBeInTheDocument();
  });

  it("reste sur le jour choisi quand on passe au filtre Jour", async () => {
    render(<ClaimsReturns />);
    await waitFor(() => expect(screen.getByText("Réclamation d'un autre mois")).toBeInTheDocument());

    fireEvent.click(screen.getByRole("button", { name: "Jour" }));

    expect(screen.getByText("Réclamation du jour")).toBeInTheDocument();
    expect(screen.queryByText("Réclamation d'hier")).not.toBeInTheDocument();
    expect(screen.queryByText("Réclamation d'un autre mois")).not.toBeInTheDocument();
    expect(screen.getByText("1 fiche")).toBeInTheDocument();
  });

  it("garde les fiches du mois choisi quand on passe au filtre Mois", async () => {
    render(<ClaimsReturns />);
    await waitFor(() => expect(screen.getByText("Réclamation d'un autre mois")).toBeInTheDocument());

    fireEvent.click(screen.getByRole("button", { name: "Mois" }));

    expect(screen.getByText("Réclamation du jour")).toBeInTheDocument();
    expect(screen.getByText("Réclamation d'hier")).toBeInTheDocument();
    expect(screen.queryByText("Réclamation d'un autre mois")).not.toBeInTheDocument();
    expect(screen.getByText("2 fiches")).toBeInTheDocument();
  });

  it("revient à toutes les fiches quand on choisit de nouveau Tous", async () => {
    render(<ClaimsReturns />);
    await waitFor(() => expect(screen.getByText("Réclamation d'un autre mois")).toBeInTheDocument());

    fireEvent.click(screen.getByRole("button", { name: "Jour" }));
    fireEvent.click(screen.getByRole("button", { name: "Tous" }));

    expect(screen.getByText("Réclamation d'un autre mois")).toBeInTheDocument();
    expect(screen.getByText("Réclamation d'hier")).toBeInTheDocument();
    expect(screen.getByText("3 fiches")).toBeInTheDocument();
  });
});
