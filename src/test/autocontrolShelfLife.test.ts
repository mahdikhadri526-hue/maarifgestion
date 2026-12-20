import { describe, expect, it, vi } from "vitest";
vi.mock("@/integrations/supabase/client", () => ({ supabase: {} }));
import { autocontrolDlc, autocontrolShelfLife } from "@/lib/autocontrolShelfLife";

describe("durées des prochains autocontrôles", () => {
  it("réutilise la durée enregistrée par fiche", () => {
    const days = autocontrolShelfLife("Panaché", "Panaché", { Panaché: 5 });
    expect(autocontrolDlc("2026-12-20", days)).toBe("2026-12-25");
    expect(autocontrolDlc("2026-12-21", days)).toBe("2026-12-26");
  });
  it("conserve les durées d’origine sans réglage", () => {
    expect(autocontrolShelfLife("Panaché", "Panaché")).toBe(90);
    expect(autocontrolShelfLife("Cornet/Tulipe/Gaufrette", "Cornet")).toBe(20);
    expect(autocontrolShelfLife("Oranges/Bigarreaux confits", "Orange confit")).toBe(20);
    expect(autocontrolShelfLife("Oranges/Bigarreaux confits", "Bigarreaux confits")).toBe(51);
  });
  it("ne change pas la durée d’un autre type de fiche", () => {
    expect(autocontrolShelfLife("Pâte à crêpe", "Pâte à crêpe", { "Pâte à gaufre": 3 })).toBeNull();
    expect(autocontrolShelfLife("Pâte à gaufre", "Pâte à gaufre", { "Pâte à gaufre": 3 })).toBe(3);
  });
  it("préserve les deux durées distinctes des confits", () => {
    const settings = { "Oranges/Bigarreaux confits:Orange confit": 7 };
    expect(autocontrolShelfLife("Oranges/Bigarreaux confits", "Orange confit", settings)).toBe(7);
    expect(autocontrolShelfLife("Oranges/Bigarreaux confits", "Bigarreaux confits", settings)).toBe(51);
  });
  it("accepte zéro jour et traverse mois et années", () => {
    expect(autocontrolDlc("2026-12-20", 0)).toBe("2026-12-20");
    expect(autocontrolDlc("2026-12-30", 5)).toBe("2027-01-04");
  });
  it("ne calcule pas de DLC sans durée ou pour les pertes et casses", () => {
    expect(autocontrolDlc("2026-12-20", null)).toBe("");
    expect(autocontrolShelfLife("Suivi perte produit et casse matériel", "Perte", { "Suivi perte produit et casse matériel": 5 })).toBeNull();
  });
  it("refuse les dates et durées invalides", () => {
    for (const days of [-1, 1.5, 3651, NaN]) expect(autocontrolDlc("2026-12-20", days)).toBe("");
    expect(autocontrolDlc("2026-02-30", 5)).toBe("");
    expect(autocontrolDlc("", 5)).toBe("");
  });
});