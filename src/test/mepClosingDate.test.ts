import { describe, expect, it, vi } from "vitest";
vi.mock("@/lib/db", () => ({ supabase: {} }));
import { mepClosingDate } from "@/lib/miseEnPlaceData";

const today = new Date("2026-12-06T10:00:00");

describe("mepClosingDate", () => {
  it("période 06–07/12 saisie le 07 : clôture le 07 (comme le filtre Jour)", () => {
    expect(mepClosingDate("2026-12-07", today, "2026-12-07")).toBe("2026-12-07");
  });
  it("mois futur sans saisie après aujourd'hui : clôture à aujourd'hui", () => {
    expect(mepClosingDate("2026-12-31", today, "2026-12-06")).toBe("2026-12-06");
  });
  it("période passée : clôture au dernier jour", () => {
    expect(mepClosingDate("2026-12-03", today, "2026-12-07")).toBe("2026-12-03");
  });
});
