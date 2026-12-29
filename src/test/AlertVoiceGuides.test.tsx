import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { DashboardAlertDetails } from "@/components/DashboardAlertDetails";
import { VoiceGuideManager } from "@/components/VoiceGuideManager";

const state = vi.hoisted(() => ({ admin: false, listen: true, play: vi.fn().mockResolvedValue(undefined), url: vi.fn().mockResolvedValue("/private-test-audio") }));
vi.mock("@/contexts/AuthContext", () => ({ useAuth: () => ({ isAdmin: state.admin, user: { id: "test" }, can: () => state.listen }) }));
vi.mock("@/lib/voiceGuides", () => ({
  loadVoiceGuides: async () => [
    { section_key: "dashboard:rupture-de-stock-n-merci-de-passer-votre-commande:1", audio_path: "shortage.webm" },
    { section_key: "dashboard:stock-minimum-atteint-n-anticiper-la-commande:1", audio_path: "minimum.webm" },
    { section_key: "dashboard:autocontroles-en-attente-de-visa-manager-n:1", audio_path: "controls.webm" },
  ],
  getVoiceGuideUrl: state.url, voiceGuideFallbackUrl: () => "/fallback", saveVoiceGuide: vi.fn(), deleteVoiceGuide: vi.fn(),
}));
vi.mock("@/integrations/supabase/client", () => ({ supabase: { from: () => ({ select: () => ({ eq: async () => ({ data: [] }) }), upsert: async () => ({ error: null }) }) } }));

afterEach(() => { vi.restoreAllMocks(); vi.unstubAllGlobals(); state.admin = false; state.listen = true; state.play.mockClear(); state.url.mockClear(); });
function setup() {
  vi.spyOn(HTMLElement.prototype, "offsetParent", "get").mockImplementation(function () { return this.parentElement; });
  vi.stubGlobal("Audio", class { play = state.play; pause = vi.fn(); });
  return render(<main data-voice-guide-scope><VoiceGuideManager moduleKey="dashboard" />
    <DashboardAlertDetails title="Rupture de Stock (12) — Merci de passer votre commande">Stock détail</DashboardAlertDetails>
    <DashboardAlertDetails title="Stock minimum atteint (4) — Anticiper la commande">Minimum détail</DashboardAlertDetails>
    <DashboardAlertDetails title="Autocontrôles en attente de visa manager (3)">Visa détail</DashboardAlertDetails>
  </main>);
}
describe("Explications sur les photos des alertes", () => {
  it("retrouve les trois anciens enregistrements malgré les nouveaux compteurs et écoute sans ouvrir les détails", async () => {
    setup();
    await waitFor(() => expect(screen.getAllByRole("button", { name: "Écouter l'explication" })).toHaveLength(3));
    const buttons = screen.getAllByRole("button", { name: "Écouter l'explication" });
    fireEvent.click(buttons[0]);
    await waitFor(() => expect(state.url).toHaveBeenCalledWith("shortage.webm"));
    await waitFor(() => expect(state.play).toHaveBeenCalled());
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    expect(await screen.findByRole("button", { name: "Mettre l'explication en pause" })).toBeVisible();
  });
  it("ne propose pas l'écoute sans permission", async () => {
    state.listen = false; setup();
    await waitFor(() => expect(document.querySelectorAll("[data-voice-guide-control]")).toHaveLength(3));
    expect(screen.queryByRole("button", { name: "Écouter l'explication" })).not.toBeInTheDocument();
  });
});
