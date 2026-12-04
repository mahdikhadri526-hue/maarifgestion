import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { useState } from "react";
import { StuffZonesAdmin } from "@/components/StuffZonesAdmin";
import { loadStuffZones, saveStuffZone, type StuffZone } from "@/lib/stuffControlZones";

const mocks = vi.hoisted(() => ({ from: vi.fn() }));
vi.mock("@/integrations/supabase/client", () => ({ supabase: { from: mocks.from } }));
afterEach(() => { cleanup(); vi.clearAllMocks(); });

describe("Zones STUFF", () => {
  it("désactive et réactive une zone existante", async () => {
    const save = vi.fn().mockResolvedValue(undefined);
    function Harness() {
      const [zones, setZones] = useState<StuffZone[]>(["Salle", "Emporter"]);
      return <StuffZonesAdmin activeZones={zones} disabled={false} onSave={async (zone, active) => {
        await save(zone, active);
        setZones(prev => active ? [...prev, zone] : prev.filter(z => z !== zone));
      }} />;
    }
    render(<Harness />);
    fireEvent.click(screen.getByRole("button", { name: "Gérer les zones" }));
    fireEvent.click(screen.getByRole("switch", { name: "Salle" }));
    await waitFor(() => expect(save).toHaveBeenCalledWith("Salle", false));
    await waitFor(() => expect(screen.getByRole("switch", { name: "Salle" }).getAttribute("aria-checked")).toBe("false"));
    fireEvent.click(screen.getByRole("switch", { name: "Salle" }));
    await waitFor(() => expect(save).toHaveBeenCalledWith("Salle", true));
  });
  it("charge uniquement les zones actives du PDV choisi", async () => {
    const like = vi.fn().mockResolvedValue({ data: [{ permission_key: "stuff_zone_off:Salle", allowed: true }], error: null });
    const eq = vi.fn().mockReturnValue({ like });
    mocks.from.mockReturnValue({ select: () => ({ eq }) });
    expect(await loadStuffZones("pdv-hassan2")).toEqual(["Emporter"]);
    expect(eq).toHaveBeenCalledWith("pdv_id", "pdv-hassan2");
  });
  it("conserve toutes les zones actives en absence de réglages", async () => {
    mocks.from.mockReturnValue({ select: () => ({ eq: () => ({ like: async () => ({ data: [], error: null }) }) }) });
    expect(await loadStuffZones("pdv-2")).toEqual(["Salle", "Emporter"]);
  });
  it("enregistre seulement le réglage sans modifier les contrôles", async () => {
    const upsert = vi.fn().mockResolvedValue({ error: null });
    mocks.from.mockReturnValue({ upsert });
    await saveStuffZone("pdv-1", "Salle", false);
    expect(mocks.from).toHaveBeenCalledExactlyOnceWith("pdv_permissions");
    expect(upsert).toHaveBeenCalledWith({ pdv_id: "pdv-1", permission_key: "stuff_zone_off:Salle", allowed: true }, { onConflict: "pdv_id,permission_key" });
  });
});