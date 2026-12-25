import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { HandoverAccess } from "@/components/HandoverAccess";
const state = vi.hoisted(() => ({ role: "manager", pdvId: "pdv-a", request: vi.fn(), token: "" }));
vi.mock("@/contexts/AuthContext", () => ({ useAuth: () => ({ role: state.role, pdvId: state.pdvId, user: { id: "user-a" } }) }));
vi.mock("@/lib/cashAccess", () => ({ cashAccessRequest: (body: Record<string, unknown>) => state.request(body) }));
vi.mock("@/components/PdvHandoverCard", () => ({ PdvHandoverCard: () => <div>Passation PDV ouverte</div> }));
vi.mock("@/components/CashHandoverCard", () => ({ CashHandoverCard: ({ mode }: { mode: string }) => <div>{mode === "cash" ? "Coffre ouvert" : "Caisse ouverte"}</div> }));
const mount = () => render(<QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}><HandoverAccess /></QueryClientProvider>);
beforeEach(() => {
  state.role = "manager"; state.pdvId = "pdv-a"; state.token = crypto.randomUUID();
  state.request.mockImplementation(async body => body.action === "status" ? { configured: true } : body.action === "unlock" ? { token: state.token, expiresAt: new Date(Date.now() + 60000).toISOString() } : { ok: true });
});
afterEach(() => { cleanup(); vi.clearAllMocks(); });
it("demande le code à chaque ouverture et révoque l’autorisation au retour", async () => {
  mount(); fireEvent.click(screen.getByRole("button", { name: "Passation fond de roulement" }));
  await screen.findByLabelText("Code d’accès");
  expect(screen.queryByText("Coffre ouvert")).not.toBeInTheDocument();
  fireEvent.change(screen.getByLabelText("Code d’accès"), { target: { value: crypto.randomUUID() } });
  fireEvent.click(screen.getByRole("button", { name: "Ouvrir la passation" }));
  await screen.findByText("Coffre ouvert");
  fireEvent.click(screen.getByRole("button", { name: "Retour aux choix" }));
  await waitFor(() => expect(state.request).toHaveBeenCalledWith(expect.objectContaining({ action: "revoke" })));
  fireEvent.click(screen.getByRole("button", { name: "Passation fond de roulement" }));
  expect(await screen.findByLabelText("Code d’accès")).toHaveValue("");
  expect(screen.queryByText("Coffre ouvert")).not.toBeInTheDocument();
});
it("refuse l’ouverture après un code rejeté par le service", async () => {
  state.request.mockImplementation(async body => { if (body.action === "unlock") throw new Error("Code incorrect."); return { configured: true }; });
  mount(); fireEvent.click(screen.getByRole("button", { name: "Passation fond de roulement" }));
  fireEvent.change(await screen.findByLabelText("Code d’accès"), { target: { value: crypto.randomUUID() } });
  fireEvent.click(screen.getByRole("button", { name: "Ouvrir la passation" }));
  expect(await screen.findByRole("alert")).toHaveTextContent("Code incorrect.");
  expect(screen.queryByText("Coffre ouvert")).not.toBeInTheDocument();
});
it("réserve le réglage à l’administrateur, pas au manager ni au régional", () => {
  for (const role of ["manager", "regional_admin", "operator"]) {
    state.role = role; mount();
    expect(screen.queryByRole("button", { name: "Changer le code du fond de roulement" })).not.toBeInTheDocument(); cleanup();
  }
  state.role = "admin"; mount();
  fireEvent.click(screen.getByRole("button", { name: "Changer le code du fond de roulement" }));
  expect(screen.getByLabelText("Nouveau code")).toBeVisible();
  expect(screen.getByRole("button", { name: "Enregistrer le code" })).toBeDisabled();
});
it("laisse PDV et caisse sans code", () => {
  mount(); fireEvent.click(screen.getByRole("button", { name: "Passation du PDV" }));
  expect(screen.getByText("Passation PDV ouverte")).toBeVisible();
  fireEvent.click(screen.getByRole("button", { name: "Retour aux choix" }));
  fireEvent.click(screen.getByRole("button", { name: "Passation caisse" }));
  expect(screen.getByText("Caisse ouverte")).toBeVisible();
  expect(state.request).not.toHaveBeenCalled();
});
it("permet à l’admin d’enregistrer après confirmation et efface les champs", async () => {
  state.role = "admin"; mount();
  fireEvent.click(screen.getByRole("button", { name: "Changer le code du fond de roulement" }));
  const value = crypto.randomUUID();
  fireEvent.change(screen.getByLabelText("Nouveau code"), { target: { value } });
  expect(screen.getByRole("button", { name: "Enregistrer le code" })).toBeDisabled();
  fireEvent.change(screen.getByLabelText("Confirmer le nouveau code"), { target: { value } });
  fireEvent.click(screen.getByRole("button", { name: "Enregistrer le code" }));
  expect(await screen.findByRole("status")).toHaveTextContent("Code enregistré.");
  expect(screen.getByLabelText("Nouveau code")).toHaveValue("");
  expect(screen.getByLabelText("Confirmer le nouveau code")).toHaveValue("");
});
it("n’ouvre pas avant la première configuration admin", async () => {
  state.request.mockResolvedValue({ configured: false }); mount();
  fireEvent.click(screen.getByRole("button", { name: "Passation fond de roulement" }));
  await screen.findByText("L’administrateur doit d’abord définir le code dans les choix de Passation.");
  expect(screen.getByRole("button", { name: "Ouvrir la passation" })).toBeDisabled();
});
it("affiche directement les champs admin dans Passation fond de roulement si aucun code n’est encore défini", async () => {
  state.role = "admin"; state.request.mockResolvedValue({ configured: false }); mount();
  fireEvent.click(screen.getByRole("button", { name: "Passation fond de roulement" }));
  expect(await screen.findByLabelText("Nouveau code")).toBeVisible();
  expect(screen.getByLabelText("Confirmer le nouveau code")).toBeVisible();
});