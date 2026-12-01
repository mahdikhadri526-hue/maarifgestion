import { describe, expect, it } from "vitest";
import { declaredAllergens, defaultLabelTemplate, labelProduction, renderLabelTemplate, validateLabel, type LabelFields } from "@/lib/labelPrinting";
import type { AutocontrolEntry } from "@/lib/autocontrolData";

const fields: LabelFields = { nom: "Crêpe", production: "2026-11-30", dlc: "2026-12-01", lot: "LOT30", ingredients: "Farine, lait", allergenes: "Gluten, lait" };
describe("Étiquettes de production", () => {
  it("exige une quantité entière positive", () => {
    expect(validateLabel(fields, 3)).toBeNull();
    for (const value of [0, -1, 1.5, NaN]) expect(validateLabel(fields, value)).not.toBeNull();
  });
  it("refuse les allergènes absents sans les déduire des noms", () => {
    expect(validateLabel({ ...fields, allergenes: "" }, 1)).not.toBeNull();
    expect(declaredAllergens("Contient du lait")).toBe("");
    expect(declaredAllergens("Allergènes : gluten, lait")).toBe("gluten, lait");
  });
  it("reprend la production, la DLC et le lot de la fiche sans inventer de durée", () => {
    const entry = { controlDate: "2026-11-30", dlc: "2026-12-01", lotNumber: "LOT30", ficheType: "Pâte à crêpe" } as AutocontrolEntry;
    expect(labelProduction(entry)).toEqual({ production: "2026-11-30", dlc: "2026-12-01", lot: "LOT30" });
    expect(labelProduction({ ...entry, dlc: null, lotNumber: "_" })).toEqual({ production: "2026-11-30", dlc: "", lot: "" });
  });
  it("conserve le lot de production CTG partagé", () => {
    expect(labelProduction({ controlDate: "2026-11-30", dlc: null, lotNumber: "_", ficheType: "Cornet/Tulipe/Gaufrette" } as AutocontrolEntry).lot).toBe("30.11.2026");
  });
  it("refuse une DLC antérieure à la production et les dates impossibles", () => {
    expect(validateLabel({ ...fields, dlc: "2026-11-29" }, 1)).not.toBeNull();
    expect(validateLabel({ ...fields, dlc: "2026-02-30" }, 1)).not.toBeNull();
  });
  it("substitue les données HTML sans injecter de balises", () => {
    const result = renderLabelTemplate(defaultLabelTemplate, { ...fields, nom: "Crêpe <sucrée>" }, "html");
    expect(result).toContain("Crêpe &lt;sucrée&gt;");
    expect(result).toContain("30.11.2026");
    expect(result).toContain("LOT30");
  });
  it("refuse un modèle oubliant une information demandée", () => {
    expect(() => renderLabelTemplate("{{nom}}", fields, "html")).toThrow("Informations absentes");
  });
  it("préserve les commandes DPL du modèle mais neutralise les commandes dans les données", () => {
    const template = "\\x02L\n{{nom}}\n{{production}}\n{{dlc}}\n{{lot}}\n{{ingredients}}\n{{allergenes}}\nE";
    const result = renderLabelTemplate(template, { ...fields, nom: "Crêpe\x02\nE" }, "dpl");
    expect(result.startsWith("\x02L\n")).toBe(true);
    expect(result).toContain("Crêpe  E");
    expect(result.match(/\x02/g)).toHaveLength(1);
  });
});