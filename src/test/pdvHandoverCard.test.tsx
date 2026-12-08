import { describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import { PdvHandoverCard } from "@/components/PdvHandoverCard";
import type { PdvHandover } from "@/lib/pdvHandovers";

const at = (dayOffset: number, hour = 8) => {
  const now = new Date();
  return new Date(now.getFullYear(), now.getMonth(), now.getDate() + dayOffset, hour, 0).toISOString();
};

const row = (id: string, occurredAt: string, message: string): PdvHandover => ({
  id,
  pdv_id: "pdv-1",
  kind: "written",
  manager_name: `Manager ${id}`,
  occurred_at: occurredAt,
  message,
  audio_path: null,
  audio_mime_type: null,
  audio_duration_seconds: null,
  expires_at: null,
  created_by: "user-1",
  created_at: occurredAt,
});

vi.mock("@/contexts/AuthContext", () => ({
  useAuth: () => ({
    pdvId: "pdv-1",
    pdv: { name: "Maarif" },
    user: { id: "user-1" },
    role: "manager",
    hasAdminRole: false,
    isRegionalAdmin: false,
  }),
}));

vi.mock("@/lib/roster", () => ({ useManagers: () => ["Manager A", "Manager B"] }));

const loadPdvHandovers = vi.fn();
vi.mock("@/lib/pdvHandovers", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/lib/pdvHandovers")>();
  return { ...actual, loadPdvHandovers: (pdvId: string) => loadPdvHandovers(pdvId), loadReadHandoverIds: async () => new Set<string>() };
});

describe("Carte Passation du PDV", () => {
  it("affiche le jour et la veille, l’ancien derrière « Afficher plus »", async () => {
    loadPdvHandovers.mockResolvedValue([
      row("a", at(0), "Consigne du jour"),
      row("b", at(-1, 18), "Consigne de la veille"),
      row("c", at(-2), "Consigne ancienne"),
    ]);
    render(<PdvHandoverCard />);

    expect(await screen.findByText("Consigne du jour")).toBeInTheDocument();
    expect(screen.getByText("Consigne de la veille")).toBeInTheDocument();
    expect(screen.queryByText("Consigne ancienne")).not.toBeInTheDocument();

    const more = screen.getByRole("button", { name: /Afficher plus/i });
    expect(more).toHaveTextContent("Afficher plus (1)");
    fireEvent.click(more);

    expect(await screen.findByText("Consigne ancienne")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /Afficher moins/i })).toBeInTheDocument();
  });

  it("n’affiche aucun bouton quand tout est du jour ou de la veille", async () => {
    loadPdvHandovers.mockResolvedValue([row("a", at(0), "Consigne du jour"), row("b", at(-1), "Consigne de la veille")]);
    render(<PdvHandoverCard />);

    expect(await screen.findByText("Consigne du jour")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /Afficher (plus|moins)/i })).not.toBeInTheDocument();
  });

  it("prévient quand aucune passation n’est du jour ou de la veille", async () => {
    loadPdvHandovers.mockResolvedValue([row("c", at(-3), "Consigne ancienne"), row("d", at(-4), "Encore plus ancienne")]);
    render(<PdvHandoverCard />);

    expect(await screen.findByText("Aucune passation aujourd’hui ni hier.")).toBeInTheDocument();
    expect(screen.queryByText("Consigne ancienne")).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: /Afficher plus/i })).toHaveTextContent("Afficher plus (2)");
  });
});
