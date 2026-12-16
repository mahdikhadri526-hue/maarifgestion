import { renderHook, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { OPERATORS } from "@/lib/operators";

const mocks = vi.hoisted(() => ({
  email: "gestion-etiquettes@oliveri.com",
  order: vi.fn(),
}));

vi.mock("@/contexts/AuthContext", () => ({
  useAuth: () => ({
    user: { email: mocks.email },
    isAdmin: false,
    pdvId: "pdv-etiquettes",
  }),
}));

vi.mock("@/integrations/supabase/client", () => ({
  supabase: {
    from: () => ({
      select: () => ({
        eq: () => ({ order: mocks.order }),
      }),
    }),
  },
}));

import { useOperators } from "@/lib/roster";

describe("liste des collaborateurs", () => {
  beforeEach(() => {
    mocks.email = "gestion-etiquettes@oliveri.com";
    mocks.order.mockResolvedValue({
      data: [
        { id: "1", kind: "operator", name: "ABDELHAK RIAHI" },
        { id: "2", kind: "operator", name: "Khawla charaf" },
      ],
    });
  });

  it("affiche pour Gestion-étiquettes les noms standards de Maarif et ses noms personnalisés, sans doublon", async () => {
    const { result } = renderHook(() => useOperators());

    await waitFor(() => expect(result.current).toContain("Khawla charaf"));
    expect(result.current).toContain("ABDELHAK RIAHI");
    expect(result.current).toHaveLength(OPERATORS.length + 1);
    expect(result.current.filter((name) => name === "ABDELHAK RIAHI")).toHaveLength(1);
  });

  it("ne donne pas les noms standards de Maarif aux autres comptes", async () => {
    mocks.email = "gestion-californie@oliveri.com";
    const { result } = renderHook(() => useOperators());

    await waitFor(() => expect(result.current).toContain("Khawla charaf"));
    expect(result.current).not.toContain("ZAKARIA ORBANE");
    expect(result.current).toContain("ABDELHAK RIAHI");
  });
});
