import { fireEvent, render, screen, within } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { beforeEach, expect, it, vi } from "vitest";
import { QualityTemperatureAlert } from "@/components/QualityTemperatureAlert";
import { PdvSelector } from "@/components/pdv/PdvSelector";

const state = vi.hoisted(() => ({ email: "gestion-qualite@oliveri.com", rpc: vi.fn() }));
vi.mock("@/contexts/AuthContext", () => ({ useAuth: () => ({ user: { id: "quality", email: state.email }, pdvs: [], pdvLoading: false, selectPdv: vi.fn(), signOut: vi.fn() }) }));
vi.mock("@/components/SupplierClaims", () => ({ SupplierClaims: () => null }));
vi.mock("@/integrations/supabase/client", () => ({ supabase: { rpc: state.rpc } }));
beforeEach(() => {
  state.email = "gestion-qualite@oliveri.com";
  state.rpc.mockReset().mockResolvedValue({ data: { total: 26, rows: [{ id: "1", pdv_name: "Maarif", equipment_name: "Vitrine glace", temperature_haut: -15, temperature_bas: null, product_temperature: -10, performed_by: "Amine", control_date: "2026-12-26", slot: "07h00" }] }, error: null });
});
function open() { render(<QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}><QualityTemperatureAlert /></QueryClientProvider>); }
it("permet au compte qualité de lire les alertes avant de choisir un PDV", async () => {
  render(<QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}><PdvSelector /></QueryClientProvider>);
  expect(screen.getByText("Choisir un point de vente")).toBeVisible();
  fireEvent.click(await screen.findByRole("button", { name: "Températures produits non conformes (26)" }));
  expect(within(screen.getByRole("dialog")).getByText("Amine")).toBeVisible();
});
it("ouvre les cinq informations demandées et consulte la page suivante", async () => {
  open();
  fireEvent.click(await screen.findByRole("button", { name: "Températures produits non conformes (26)" }));
  const dialog = screen.getByRole("dialog");
  for (const text of ["PDV", "Matériel", "Température du matériel", "Température du produit", "Collaborateur", "-15 °C", "-10 °C", "Amine"]) expect(within(dialog).getByText(text, { exact: true })).toBeVisible();
  expect(within(dialog).getByRole("article", { name: "Maarif — Vitrine glace" })).toBeVisible();
  fireEvent.click(within(dialog).getByRole("button", { name: "Suivant" }));
  await vi.waitFor(() => expect(state.rpc).toHaveBeenCalledWith("quality_temperature_alerts", { _offset: 25 }));
  expect(await screen.findByText("Page 2 / 2")).toBeVisible();
  expect(screen.getByRole("dialog")).toBeVisible();
});
it("ne consulte pas les alertes pour un autre compte", () => {
  state.email = "manager@oliveri.com"; open();
  expect(state.rpc).not.toHaveBeenCalled();
  expect(screen.queryByRole("button")).not.toBeInTheDocument();
});
it("n’affiche pas d’alerte sans produits non conformes", async () => {
  state.rpc.mockResolvedValue({ data: { total: 0, rows: [] }, error: null }); open();
  await vi.waitFor(() => expect(state.rpc).toHaveBeenCalled());
  expect(screen.queryByRole("button")).not.toBeInTheDocument();
});
it("signale un échec de lecture au lieu de masquer les alertes", async () => {
  state.rpc.mockResolvedValue({ data: null, error: new Error("refus") }); open();
  expect(await screen.findByRole("button", { name: "Impossible de vérifier les températures produits" })).toBeVisible();
});