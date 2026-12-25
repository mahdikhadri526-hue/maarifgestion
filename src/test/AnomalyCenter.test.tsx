import { fireEvent, render, screen, within } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { beforeEach, expect, it, vi } from "vitest";
import { AnomalyCenter } from "@/components/anomalies/AnomalyCenter";

const state = vi.hoisted(() => ({ analyze: vi.fn(), score: vi.fn() }));
vi.mock("@/contexts/AuthContext", () => ({ useAuth: () => ({ isAdmin: true, pdvs: [{ id: "pdv", name: "PDV essai" }] }) }));
vi.mock("@/lib/anomalies", () => ({
  analyzePdv: state.analyze, computeScore: state.score, loadScoreRules: () => [],
  saveScoreRules: vi.fn(), DEFAULT_SCORE_RULES: [], rowsForRule: (rows: unknown[]) => rows,
  toISO: () => "2026-12-24",
}));
beforeEach(() => {
  vi.clearAllMocks();
  HTMLElement.prototype.scrollIntoView = vi.fn();
  state.analyze.mockResolvedValue({ postponedCount: 0, rows: [
    { id: "temp", date: "2026-12-24", time: "07h00", severity: "urgent", label: "Température non saisie", product: "Vitrine" },
    { id: "clean", date: "2026-12-24", time: "—", severity: "attention", label: "Visa du manager non effectué", product: "Nettoyage", details: "Zone laboratoire" },
    { id: "autoc", date: "2026-12-24", time: "—", severity: "attention", label: "Visa du manager non effectué", product: "Autocontrôle — Pâtes" },
  ] });
  state.score.mockReturnValue({ score: 8.5, lines: [] });
});
async function open() {
  render(<MemoryRouter><AnomalyCenter onBack={vi.fn()} /></MemoryRouter>);
  fireEvent.click(screen.getByRole("combobox"));
  fireEvent.click(await screen.findByRole("option", { name: "PDV essai" }));
  fireEvent.click(screen.getByRole("button", { name: "Analyser" }));
  await screen.findByRole("region", { name: "Anomalies par table" });
}
it("affiche uniquement les anomalies de la table choisie sans recalculer la note", async () => {
  await open();
  fireEvent.click(screen.getByRole("button", { name: "Nettoyage" }));
  const table = screen.getByRole("table", { name: "Anomalies — Nettoyage" });
  expect(within(table).getByText("Zone laboratoire")).toBeVisible();
  expect(within(table).queryByText("Température non saisie")).not.toBeInTheDocument();
  expect(within(table).queryByText("Autocontrôle — Pâtes")).not.toBeInTheDocument();
  expect(state.score).toHaveBeenCalledTimes(1);
  fireEvent.click(screen.getByRole("button", { name: "Toutes les tables" }));
  expect(within(screen.getByRole("table")).getByText("Température non saisie")).toBeVisible();
  expect(within(screen.getByRole("table")).getByText("Autocontrôle — Pâtes")).toBeVisible();
  expect(state.analyze).toHaveBeenCalledTimes(1);
});
it("conserve recherche et gravité dans la table sélectionnée et permet une table sans anomalie", async () => {
  await open();
  fireEvent.click(screen.getByRole("button", { name: "Nettoyage" }));
  fireEvent.change(screen.getByPlaceholderText("Rechercher…"), { target: { value: "Vitrine" } });
  expect(within(screen.getByRole("table")).getByText("Aucune anomalie pour cette sélection.")).toBeVisible();
  fireEvent.change(screen.getByPlaceholderText("Rechercher…"), { target: { value: "" } });
  fireEvent.click(screen.getByRole("button", { name: /Urgentes/ }));
  expect(within(screen.getByRole("table")).getByText("Aucune anomalie pour cette sélection.")).toBeVisible();
  fireEvent.click(screen.getByRole("button", { name: /Total/ }));
  expect(within(screen.getByRole("table")).getByText("Zone laboratoire")).toBeVisible();
  fireEvent.click(screen.getByRole("button", { name: "Agenda PEP" }));
  expect(within(screen.getByRole("table", { name: "Anomalies — Agenda PEP" })).getByText("Aucune anomalie pour cette sélection.")).toBeVisible();
});