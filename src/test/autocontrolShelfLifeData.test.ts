import { beforeEach, describe, expect, it, vi } from "vitest";
const mocks = vi.hoisted(() => ({ rows: [] as any[], insert: vi.fn(), update: vi.fn(), error: null as any }));
vi.mock("@/lib/pdvStore", () => ({ requireCurrentPdvId: () => "pdv-test" }));
vi.mock("@/integrations/supabase/client", () => ({ supabase: { from: () => ({ select: () => ({ eq: async () => ({ data: mocks.rows, error: mocks.error }) }) }) } }));
vi.mock("@/lib/db", () => ({ supabase: { from: () => ({ insert: mocks.insert, update: (payload: any) => { mocks.update(payload); return { eq: async () => ({ error: null }) }; } }) } }));
import { addAutocontrol, updateAutocontrol, type AutocontrolEntry } from "@/lib/autocontrolData";
const base: Omit<AutocontrolEntry, "id" | "createdAt"> = { ficheType: "Panaché", article: "Panaché", controlDate: "2026-12-20", collaborateur: "Test", lotNumber: "L1", quantity: 1, dlc: "2027-03-20", visaManager: null, notes: null, extraData: { ingredients: [{ name: "Test", quantity: "1", lot: "L1" }] } };
beforeEach(() => { mocks.rows = []; mocks.error = null; mocks.insert.mockReset().mockResolvedValue({ error: null }); mocks.update.mockReset(); });
describe("DLC enregistrée avec la fiche", () => {
  it("enregistre la durée et sa DLC sans perdre les données de contrôle", async () => {
    mocks.rows = [{ control_key: "Panaché", shelf_life_days: 5 }];
    await addAutocontrol(base);
    expect(mocks.insert).toHaveBeenCalledWith(expect.objectContaining({ dlc: "2026-12-25", extra_data: { ...base.extraData, shelfLifeDays: 5 } }));
  });
  it("applique aussi la durée aux décorations dont la DLC était vide", async () => {
    mocks.rows = [{ control_key: "Décoration", shelf_life_days: 3 }];
    await addAutocontrol({ ...base, ficheType: "Décoration", article: "Décoration", dlc: null });
    expect(mocks.insert).toHaveBeenCalledWith(expect.objectContaining({ dlc: "2026-12-23" }));
  });
  it("conserve la saisie manuelle sans durée sur une pâte", async () => {
    await addAutocontrol({ ...base, ficheType: "Pâte à crêpe", article: "Pâte à crêpe", dlc: "2026-12-22" });
    expect(mocks.insert).toHaveBeenCalledWith(expect.objectContaining({ dlc: "2026-12-22" }));
  });
  it("ne recalcule pas une ancienne DLC pendant le visa", async () => {
    mocks.rows = [{ control_key: "Panaché", shelf_life_days: 5 }];
    await updateAutocontrol("old-control", { visaManager: "Manager" });
    expect(mocks.update).toHaveBeenCalledWith({ visa_manager: "Manager" });
  });
  it("refuse l’enregistrement si les durées ne peuvent pas être lues", async () => {
    mocks.error = new Error("Indisponible");
    await expect(addAutocontrol(base)).rejects.toThrow("Indisponible");
    expect(mocks.insert).not.toHaveBeenCalled();
  });
});