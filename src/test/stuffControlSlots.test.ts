import { describe, expect, it, vi } from "vitest";
const mocks = vi.hoisted(() => ({ read: vi.fn(), write: vi.fn(), upsert: vi.fn() }));
vi.mock("@/integrations/supabase/client", () => ({ supabase: { from: () => ({
  select: () => ({ eq: () => ({ maybeSingle: mocks.read }) }),
  upsert: (...args: unknown[]) => { mocks.upsert(...args); return { select: () => ({ single: mocks.write }) }; },
}) } }));
import { DEFAULT_STUFF_SLOTS, loadStuffSlots, normalizeStuffSlots, saveStuffSlots, visibleStuffSlots } from "@/lib/stuffControlSlots";

describe("Horaires STUFF", () => {
  it("conserve les neuf horaires existants sans configuration", async () => {
    mocks.read.mockResolvedValue({ data: null, error: null });
    expect(await loadStuffSlots("pdv1")).toEqual(["08h00", "10h00", "12h00", "14h00", "16h00", "18h00", "20h00", "22h00", "00h00"]);
  });
  it("ajoute 09h30 et supprime même un horaire existant de 08h00", async () => {
    const slots = normalizeStuffSlots([...DEFAULT_STUFF_SLOTS.filter((s) => s !== "08h00"), "09h30"]);
    mocks.write.mockResolvedValue({ data: { slots }, error: null });
    expect(await saveStuffSlots("pdv1", slots)).toEqual(slots);
    expect(mocks.upsert).toHaveBeenCalledWith({ pdv_id: "pdv1", slots }, { onConflict: "pdv_id" });
    expect(slots).not.toContain("08h00");
    expect(slots[0]).toBe("09h30");
  });
  it("permet de supprimer tous les horaires sans rétablir les anciens", async () => {
    mocks.read.mockResolvedValue({ data: { slots: [] }, error: null });
    expect(await loadStuffSlots("pdv1")).toEqual([]);
  });
  it("garde accessible un horaire retiré ayant des contrôles enregistrés", () => {
    expect(visibleStuffSlots(["10h00"], ["08h00"], false)).toEqual(["10h00"]);
    expect(visibleStuffSlots(["10h00"], ["08h00"], true)).toEqual(["08h00", "10h00"]);
  });
  it("refuse un horaire invalide et retire les doublons", () => {
    expect(() => normalizeStuffSlots(["25h00"])).toThrow();
    expect(normalizeStuffSlots(["00h00", "08h00", "08h00"])).toEqual(["08h00", "00h00"]);
  });
  it("ne masque pas un échec de chargement par les horaires par défaut", async () => {
    mocks.read.mockResolvedValue({ data: null, error: new Error("Accès refusé") });
    await expect(loadStuffSlots("pdv1")).rejects.toThrow("Accès refusé");
  });
});