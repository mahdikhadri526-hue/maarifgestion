import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act, cleanup, renderHook, waitFor } from "@testing-library/react";
import type { ReactNode } from "react";
import { AuthProvider, useAuth } from "@/contexts/AuthContext";

const mock = vi.hoisted(() => ({
  session: null as any,
  onAuth: null as any,
  rights: vi.fn(),
}));
vi.mock("@/lib/featureFlags", () => ({ ENABLE_MULTI_PDV: false, MULTI_PDV_ADMIN_ONLY: false, DEFAULT_PDV_ID: "pdv-1" }));
vi.mock("@/lib/pdvStore", () => ({ getCurrentPdvId: () => "pdv-1", getStoredPdvId: () => "pdv-1", setCurrentPdvId: vi.fn() }));
vi.mock("@/integrations/supabase/client", () => ({ supabase: {
  auth: {
    getSession: async () => ({ data: { session: mock.session } }),
    onAuthStateChange: (callback: any) => { mock.onAuth = callback; return { data: { sub: null, subscription: { unsubscribe: vi.fn() } } }; },
    signOut: vi.fn(async () => ({})),
  },
  from: (table: string) => ({ select: () => ({
    eq: () => table === "pdv_permissions" ? mock.rights() : Promise.resolve({ data:
      table === "user_roles" ? [{ role: "operator" }] : table === "user_pdvs" ? [{ pdv_id: "pdv-1" }] : [], error: null }),
    order: async () => ({ data: [{ id: "pdv-1", name: "PDV", code: "P", active: true }] }),
  }) }),
  channel: () => { const channel = { on: () => channel, subscribe: () => channel }; return channel; },
  removeChannel: vi.fn(),
} }));

const wrapper = ({ children }: { children: ReactNode }) => <AuthProvider>{children}</AuthProvider>;
const session = { user: { id: "user-1", email: "test@example.test" } };
beforeEach(() => {
  localStorage.clear();
  mock.session = null;
  mock.rights.mockReset().mockResolvedValue({ data: [{ permission_key: "view_weekly", allowed: true }], error: null });
});
afterEach(cleanup);

describe("chargement des permissions PDV", () => {
  it("attend la connexion puis charge les droits même si le PDV ne change pas", async () => {
    const { result } = renderHook(useAuth, { wrapper });
    await waitFor(() => expect(result.current.loading).toBe(false));
    expect(mock.rights).not.toHaveBeenCalled();
    await act(async () => mock.onAuth("SIGNED_IN", session));
    await waitFor(() => expect(result.current.can("view_weekly")).toBe(true));
    expect(mock.rights).toHaveBeenCalled();
  });
  it("ne verrouille pas un accès pendant une actualisation et applique le refus reçu", async () => {
    mock.session = session;
    const { result } = renderHook(useAuth, { wrapper });
    await waitFor(() => expect(result.current.can("view_weekly")).toBe(true));
    let resolve: (value: any) => void = () => {};
    mock.rights.mockImplementation(() => new Promise(done => { resolve = done; }));
    await act(async () => result.current.refresh());
    expect(result.current.can("view_weekly")).toBe(true);
    await act(async () => resolve({ data: [{ permission_key: "view_weekly", allowed: false }], error: null }));
    expect(result.current.can("view_weekly")).toBe(false);
  });
  it("refuse l'accès sur erreur et récupère les permissions au prochain chargement", async () => {
    mock.session = session;
    mock.rights.mockResolvedValue({ data: null, error: { message: "Session pas encore prête" } });
    const { result } = renderHook(useAuth, { wrapper });
    await waitFor(() => expect(result.current.loading).toBe(false));
    expect(result.current.can("view_weekly")).toBe(false);
    mock.rights.mockResolvedValue({ data: [{ permission_key: "view_weekly", allowed: true }], error: null });
    await act(async () => result.current.refresh());
    await waitFor(() => expect(result.current.can("view_weekly")).toBe(true));
  });
});