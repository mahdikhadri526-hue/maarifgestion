import { createElement, type ReactNode } from "react";
import { act, renderHook, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { OPERATORS } from "@/lib/operators";

const mocks = vi.hoisted(() => ({
  email: "gestion-etiquettes@oliveri.com", pdvId: "pdv-etiquettes",
  rows: [] as { id: string; kind: string; name: string }[],
  filters: [] as string[], callbacks: [] as (() => void)[], insert: vi.fn(),
  removeChannel: vi.fn(),
}));
vi.mock("@/contexts/AuthContext", () => ({ useAuth: () => ({ user: { id: "user-a", email: mocks.email }, isAdmin: false, pdvId: mocks.pdvId }) }));
vi.mock("@/integrations/supabase/client", () => ({ supabase: {
  from: () => {
    const query: any = {
      select: () => query, eq: (_key: string, value: string) => { mocks.filters.push(value); return query; },
      order: () => query, then: (resolve: (value: unknown) => void) => resolve({ data: mocks.rows, error: null }),
      insert: async (row: any) => { mocks.insert(row); mocks.rows = [...mocks.rows, { id: "new", kind: row.kind, name: row.name }]; return { error: null }; },
    };
    return query;
  },
  channel: () => { const channel: any = { on: (_event: string, filter: any, callback: () => void) => { mocks.callbacks.push(callback); mocks.filters.push(filter.filter); return channel; }, subscribe: () => channel }; return channel; },
  removeChannel: mocks.removeChannel,
} }));
import { useOperators, useManagers, usePdvRoster } from "@/lib/roster";
const setup = () => {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return ({ children }: { children: ReactNode }) => createElement(QueryClientProvider, { client }, children);
};
describe("listes de noms par PDV", () => {
  beforeEach(() => {
    mocks.email = "gestion-etiquettes@oliveri.com"; mocks.pdvId = "pdv-etiquettes";
    mocks.rows = [{ id: "1", kind: "operator", name: "ABDELHAK RIAHI" }, { id: "2", kind: "operator", name: "Khawla charaf" }];
    mocks.callbacks = []; mocks.filters = []; vi.clearAllMocks();
  });
  it("affiche les noms standards autorisés sans doublon", async () => {
    const { result } = renderHook(() => useOperators(), { wrapper: setup() });
    await waitFor(() => expect(result.current).toContain("Khawla charaf"));
    expect(result.current).toHaveLength(OPERATORS.length + 1);
    expect(result.current.filter(name => name === "ABDELHAK RIAHI")).toHaveLength(1);
  });
  it("ne donne pas les noms standards de Maarif aux autres comptes", async () => {
    mocks.email = "gestion-californie@oliveri.com";
    const { result } = renderHook(() => useOperators(), { wrapper: setup() });
    await waitFor(() => expect(result.current).toContain("Khawla charaf"));
    expect(result.current).not.toContain("ZAKARIA ORBANE");
  });
  it("actualise les managers dans les deux lecteurs après un ajout depuis la gestion des noms", async () => {
    mocks.email = "pdv@example.com"; mocks.rows = [];
    const { result } = renderHook(() => ({ roster: usePdvRoster(), pdv: useManagers(), cash: useManagers() }), { wrapper: setup() });
    await act(async () => { expect(await result.current.roster.add("manager", " Manager local ")).toBe(true); });
    await waitFor(() => expect(result.current.pdv).toEqual(["Manager local"]));
    expect(result.current.cash).toEqual(["Manager local"]);
    expect(mocks.insert).toHaveBeenCalledWith({ pdv_id: "pdv-etiquettes", kind: "manager", name: "Manager local" });
  });
  it("actualise les managers lorsqu’un autre appareil ajoute un nom dans le PDV", async () => {
    mocks.email = "pdv@example.com"; mocks.rows = [];
    const { result } = renderHook(() => useManagers(), { wrapper: setup() });
    await waitFor(() => expect(mocks.callbacks.length).toBeGreaterThan(0));
    mocks.rows = [{ id: "remote", kind: "manager", name: "Manager distant" }];
    act(() => mocks.callbacks[0]());
    await waitFor(() => expect(result.current).toEqual(["Manager distant"]));
    expect(mocks.filters).toContain("pdv_id=eq.pdv-etiquettes");
  });
  it("ne conserve pas les managers du précédent PDV lors du changement", async () => {
    mocks.email = "pdv@example.com"; mocks.rows = [{ id: "a", kind: "manager", name: "Manager A" }];
    const { result, rerender } = renderHook(() => useManagers(), { wrapper: setup() });
    await waitFor(() => expect(result.current).toEqual(["Manager A"]));
    mocks.pdvId = "pdv-b"; mocks.rows = [{ id: "b", kind: "manager", name: "Manager B" }];
    rerender();
    expect(result.current).not.toContain("Manager A");
    await waitFor(() => expect(result.current).toEqual(["Manager B"]));
    expect(mocks.filters).toContain("pdv-b");
  });
});
