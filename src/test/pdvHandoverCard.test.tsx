import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { afterEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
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

const auth = vi.hoisted(() => ({ role: "manager" as string | null }));
const roster = vi.hoisted(() => ({ managers: ["Manager A", "Manager B"] as string[] }));

vi.mock("@/contexts/AuthContext", () => ({
  useAuth: () => ({
    pdvId: "pdv-1",
    pdv: { name: "Maarif" },
    user: { id: "user-1" },
    role: auth.role,
    hasAdminRole: false,
    isRegionalAdmin: false,
  }),
}));

vi.mock("@/lib/roster", () => ({ useManagers: () => roster.managers }));

const loadPdvHandovers = vi.fn();
const saveWrittenPdvHandover = vi.fn();
const markPdvHandoverRead = vi.fn().mockResolvedValue(undefined);
const getPdvHandoverAudioUrl = vi.fn().mockResolvedValue("https://example.invalid/vocal.webm");
vi.mock("@/lib/pdvHandovers", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/lib/pdvHandovers")>();
  return {
    ...actual,
    loadPdvHandovers: (...args: unknown[]) => loadPdvHandovers(...args),
    markPdvHandoverRead: (...args: unknown[]) => markPdvHandoverRead(...args),
    getPdvHandoverAudioUrl: (...args: unknown[]) => getPdvHandoverAudioUrl(...args),
    loadReadHandoverIds: async () => new Set<string>(),
    saveWrittenPdvHandover: (input: unknown) => saveWrittenPdvHandover(input),
  };
});

const mount = () => render(<QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}><PdvHandoverCard /></QueryClientProvider>);

afterEach(() => {
  auth.role = "manager";
  roster.managers = ["Manager A", "Manager B"];
  vi.clearAllMocks();
});

describe("Carte Passation du PDV", () => {
  it("marque l’écrit uniquement à l’ouverture du contenu", async () => {
    loadPdvHandovers.mockResolvedValue([row("a", at(0), "Message à ouvrir")]);
    mount();
    fireEvent.click(screen.getByRole("button", { name: "Afficher l’historique" }));
    const open = await screen.findByRole("button", { name: "Ouvrir la passation de Manager a" });
    expect(screen.queryByText("Message à ouvrir")).not.toBeInTheDocument();
    expect(markPdvHandoverRead).not.toHaveBeenCalled();
    fireEvent.click(open);
    expect(screen.getByRole("dialog", { name: "Passation de Manager a" })).toBeVisible();
    expect(screen.getByText("Message à ouvrir")).toBeVisible();
    await waitFor(() => expect(markPdvHandoverRead).toHaveBeenCalledWith("a", "user-1"));
    await waitFor(() => expect(screen.getByText("Lue", { exact: true })).toBeVisible());
    fireEvent.click(screen.getByRole("button", { name: /^Fermer$/ }));
    fireEvent.click(open);
    expect(markPdvHandoverRead).toHaveBeenCalledTimes(1);
  });
  it("marque le vocal au clic Écouter, jamais à l’ouverture de l’historique", async () => {
    loadPdvHandovers.mockResolvedValue([{ ...row("v", at(0), ""), kind: "voice", audio_path: "pdv-1/v.webm", expires_at: at(10) }]);
    mount();
    fireEvent.click(screen.getByRole("button", { name: "Afficher l’historique" }));
    const listen = await screen.findByRole("button", { name: "Écouter le vocal" });
    expect(markPdvHandoverRead).not.toHaveBeenCalled();
    fireEvent.click(listen);
    await waitFor(() => expect(markPdvHandoverRead).toHaveBeenCalledWith("v", "user-1"));
    await waitFor(() => expect(screen.getByText("Lue", { exact: true })).toBeVisible());
    expect(getPdvHandoverAudioUrl).toHaveBeenCalledWith("pdv-1/v.webm");
  });
  it("conserve Non lue si l’enregistrement de lecture échoue et permet de réessayer", async () => {
    markPdvHandoverRead.mockRejectedValueOnce(new Error("Échec"));
    loadPdvHandovers.mockResolvedValue([row("a", at(0), "Message")]);
    mount();
    fireEvent.click(screen.getByRole("button", { name: "Afficher l’historique" }));
    const open = await screen.findByRole("button", { name: "Ouvrir la passation de Manager a" });
    fireEvent.click(open);
    await waitFor(() => expect(markPdvHandoverRead).toHaveBeenCalledTimes(1));
    expect(screen.getByText("Non lue", { exact: true })).toBeVisible();
    fireEvent.click(screen.getByRole("button", { name: /^Fermer$/ }));
    fireEvent.click(open);
    await waitFor(() => expect(screen.getByText("Lue", { exact: true })).toBeVisible());
    expect(markPdvHandoverRead).toHaveBeenCalledTimes(2);
  });
  it("joint les photos à la passation écrite et permet de les retirer", async () => {
    vi.stubGlobal("URL", class extends URL { static createObjectURL() { return "blob:test-photo"; } static revokeObjectURL() {} });
    roster.managers = [];
    loadPdvHandovers.mockResolvedValue([]);
    saveWrittenPdvHandover.mockResolvedValue(row("n", at(0), "Photo jointe"));
    mount();
    fireEvent.click(screen.getByRole("button", { name: "Écrire" }));
    const photo = new File(["photo"], "photo.jpg", { type: "image/jpeg" });
    fireEvent.change(screen.getByLabelText("Joindre des photos"), { target: { files: [photo] } });
    expect(screen.getByAltText("Photo jointe 1")).toBeVisible();
    fireEvent.click(screen.getByRole("button", { name: "Retirer la photo 1" }));
    expect(screen.queryByAltText("Photo jointe 1")).not.toBeInTheDocument();
    fireEvent.change(screen.getByLabelText("Joindre des photos"), { target: { files: [photo] } });
    fireEvent.change(screen.getByLabelText("Manager *"), { target: { value: "Salah" } });
    fireEvent.change(screen.getByLabelText("Consignes et informations à transmettre *"), { target: { value: "Photo jointe" } });
    fireEvent.click(screen.getByRole("button", { name: /Enregistrer la passation/i }));
    await waitFor(() => expect(saveWrittenPdvHandover).toHaveBeenCalledWith(expect.objectContaining({ photos: [photo] })));
    vi.unstubAllGlobals();
  });
  it("charge le jour choisi même ancien et restaure la vue sans filtre", async () => {
    loadPdvHandovers.mockImplementation((_pdv, day) => Promise.resolve(day ? [row("old", "2026-01-01T10:00:00Z", "Consigne du jour choisi")] : [row("a", at(0), "Consigne du jour")]));
    mount();
    fireEvent.click(screen.getByRole("button", { name: "Afficher l’historique" }));
    await screen.findByText("Manager a");
    fireEvent.change(screen.getByLabelText("Filtrer par jour"), { target: { value: "2026-01-01" } });
    expect(await screen.findByText("Manager old")).toBeVisible();
    expect(loadPdvHandovers).toHaveBeenCalledWith("pdv-1", "2026-01-01", 0);
    expect(screen.queryByText("Manager a")).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Effacer le filtre" }));
    expect(await screen.findByText("Manager a")).toBeVisible();
  });
  it("masque l’historique jusqu’au clic et permet de le refermer", async () => {
    loadPdvHandovers.mockResolvedValue([row("a", at(0), "Consigne du jour")]);
    mount();
    expect(screen.queryByText("Manager a")).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Afficher l’historique" }));
    expect(await screen.findByText("Manager a")).toBeVisible();
    fireEvent.click(screen.getByRole("button", { name: "Masquer l’historique" }));
    expect(screen.queryByText("Manager a")).not.toBeInTheDocument();
  });
  it("affiche le jour et la veille, l’ancien derrière « Afficher plus »", async () => {
    loadPdvHandovers.mockResolvedValue([
      row("a", at(0), "Consigne du jour"),
      row("b", at(-1, 18), "Consigne de la veille"),
      row("c", at(-2), "Consigne ancienne"),
    ]);
    mount();
    fireEvent.click(screen.getByRole("button", { name: "Afficher l’historique" }));

    expect(await screen.findByText("Manager a")).toBeInTheDocument();
    expect(screen.getByText("Manager b")).toBeInTheDocument();
    expect(screen.queryByText("Manager c")).not.toBeInTheDocument();

    const more = screen.getByRole("button", { name: /Afficher plus/i });
    expect(more).toHaveTextContent("Afficher plus (1)");
    fireEvent.click(more);

    expect(await screen.findByText("Manager c")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /Afficher moins/i })).toBeInTheDocument();
  });

  it("n’affiche aucun bouton quand tout est du jour ou de la veille", async () => {
    loadPdvHandovers.mockResolvedValue([row("a", at(0), "Consigne du jour"), row("b", at(-1), "Consigne de la veille")]);
    mount();
    fireEvent.click(screen.getByRole("button", { name: "Afficher l’historique" }));

    expect(await screen.findByText("Manager a")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /Afficher (plus|moins)/i })).not.toBeInTheDocument();
  });

  it("prévient quand aucune passation n’est du jour ou de la veille", async () => {
    loadPdvHandovers.mockResolvedValue([row("c", at(-3), "Consigne ancienne"), row("d", at(-4), "Encore plus ancienne")]);
    mount();
    fireEvent.click(screen.getByRole("button", { name: "Afficher l’historique" }));

    expect(await screen.findByText("Aucune passation aujourd’hui ni hier.")).toBeInTheDocument();
    expect(screen.queryByText("Manager c")).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: /Afficher plus/i })).toHaveTextContent("Afficher plus (2)");
  });

  it("affiche les deux boutons pour un compte non manager", async () => {
    auth.role = "operator";
    loadPdvHandovers.mockResolvedValue([row("a", at(0), "Consigne du jour")]);
    mount();

    expect(await screen.findByRole("button", { name: "Écrire" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Vocal" })).toBeInTheDocument();
  });

  it("enregistre une passation écrite avec un nom écrit à la main quand la liste du PDV est vide", async () => {
    auth.role = "operator";
    roster.managers = [];
    loadPdvHandovers.mockResolvedValue([]);
    saveWrittenPdvHandover.mockResolvedValue(row("n", at(0), "Consigne saisie"));
    mount();

    fireEvent.click(await screen.findByRole("button", { name: "Écrire" }));
    fireEvent.change(screen.getByLabelText("Manager *"), { target: { value: "Salah" } });
    fireEvent.change(screen.getByLabelText("Consignes et informations à transmettre *"), { target: { value: "Consigne saisie" } });
    fireEvent.click(screen.getByRole("button", { name: /Enregistrer la passation/i }));

    await waitFor(() => expect(saveWrittenPdvHandover).toHaveBeenCalledWith(
      expect.objectContaining({ pdvId: "pdv-1", managerName: "Salah", message: "Consigne saisie" }),
    ));
  });
  it("ouvre directement le vocal puis permet de choisir écrire", async () => {
    loadPdvHandovers.mockResolvedValue([]);
    mount();
    fireEvent.click(screen.getByRole("button", { name: "Vocal" }));
    expect(screen.getByRole("button", { name: "Vocal" })).toHaveAttribute("aria-pressed", "true");
    expect(screen.getByRole("button", { name: "Commencer l’enregistrement" })).toBeVisible();
    fireEvent.click(screen.getByRole("button", { name: "Écrire" }));
    expect(screen.getByRole("button", { name: "Écrire" })).toHaveAttribute("aria-pressed", "true");
    expect(screen.getByLabelText("Consignes et informations à transmettre *")).toBeVisible();
  });
  it("ouvre les managers directement depuis le champ du nom", async () => {
    loadPdvHandovers.mockResolvedValue([]);
    mount();
    fireEvent.click(screen.getByRole("button", { name: "Écrire" }));
    fireEvent.click(screen.getByLabelText("Manager *"));
    fireEvent.click(screen.getByRole("option", { name: "Manager A" }));
    expect(screen.getByLabelText("Manager *")).toHaveValue("Manager A");
  });
});
