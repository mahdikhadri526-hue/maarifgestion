import { describe, expect, it, vi } from "vitest";
import { DAY_TYPES, EXTRA_DAY_TYPES, DAY_TYPE_LABELS } from "@/lib/hrData";

vi.mock("@/integrations/supabase/client", () => ({ supabase: {} }));

describe("Motifs proposés dans les plannings", () => {
  it.each(["conge_parental", "conge_paternite"] as const)("ne propose plus %s sans perdre son libellé historique", (type) => {
    expect([...DAY_TYPES, ...EXTRA_DAY_TYPES]).not.toContain(type);
    expect(DAY_TYPE_LABELS[type]).toBeTruthy();
  });
  it("conserve le congé maternité et les autres motifs", () => {
    expect(EXTRA_DAY_TYPES).toEqual(["maladie", "accident_travail", "conge_maternite", "mariage", "circoncision", "naissance", "deces"]);
  });
});