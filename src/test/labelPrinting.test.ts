import { describe, expect, it } from "vitest";
import { declaredAllergens, defaultLabelTemplate, labelProduction, labelTimeLabel, labelTraceCode, renderLabelTemplate, validateLabel, type LabelFields } from "@/lib/labelPrinting";
import type { AutocontrolEntry } from "@/lib/autocontrolData";

const fields: LabelFields = { nom: "Crêpe", production: "2026-11-30", dlc: "2026-12-01", lot: "LOT30", ingredients: "Farine, lait", allergenes: "Gluten, lait", lignes: "" };
describe("Étiquettes de production", () => {
  it("affiche la date du jour puis les initiales du prénom et du nom", () => {
    const date = new Date(2026, 11, 9, 12);
    expect(labelTraceCode("ElMahdi Khadri", date)).toBe("0912/EK");
    expect(labelTraceCode("  éloïse  ben-salah ", date)).toBe("0912/EBS");
    expect(labelTraceCode("", date)).toBe("");
    const html = renderLabelTemplate(defaultLabelTemplate, { ...fields, tracabilite: "0912/EK" }, "html", true);
    expect(html).toContain('<p data-label-line="tracabilite">0912/EK</p>');
    expect(renderLabelTemplate(defaultLabelTemplate, fields, "html")).not.toContain("tracabilite");
  });
  it("porte l’heure de préparation sur la DLC en catégorie mise en place", () => {
    expect(labelTimeLabel("15:30")).toBe("15h30");
    expect(labelTimeLabel("9:05")).toBe("09h05");
    expect(labelTimeLabel("24:00")).toBe("");
    expect(labelTimeLabel("")).toBe("");
    const mise = { ...fields, preparation: true, collaborateur: "ElMahdi Khadri", heure: "15:30" };
    const html = renderLabelTemplate(defaultLabelTemplate, mise, "html", true);
    expect(html).toContain('<p data-label-line="dlc">DLC : 01.12.2026 à 15h30</p>');
    expect(html).not.toContain("Heure de préparation");
    expect(html).not.toContain('data-label-line="heure"');
    const other = renderLabelTemplate(defaultLabelTemplate, { ...fields, heure: "15:30" }, "html");
    expect(other).toContain("DLC : 01.12.2026</p>");
    expect(other).not.toContain("à 15h30");
  });
  it("retire la ligne heure des anciens modèles Mise en place sans retirer la DLC", () => {
    const template = defaultLabelTemplate.replace("<p>DLC", '<p style="font-size:12px">Heure de préparation : {{heure}}</p><p>DLC');
    const html = renderLabelTemplate(template, { ...fields, preparation: true, heure: "15:30" }, "html", true);
    expect(html).not.toContain("Heure de préparation");
    expect(html).toContain("DLC : 01.12.2026 à 15h30");
    expect(html).toContain("Lot : LOT30");
  });
  it("supprime les rubriques ingrédients et allergènes vides sans toucher aux autres textes", () => {
    const cleared = { ...fields, ingredients: "", allergenes: "", lignes: "Conserver au froid" };
    const html = renderLabelTemplate(defaultLabelTemplate, cleared, "html");
    expect(html).not.toContain("Ingrédients :");
    expect(html).not.toContain("Allergènes :");
    expect(html).toContain("Conserver au froid");
    expect(html).toContain("LOT30");
    const dpl = renderLabelTemplate("{{nom}}\n{{production}}\n{{dlc}}\n{{lot}}\nIngrédients : {{ingredients}}\nAllergènes : {{allergenes}}\n{{lignes}}\nE", cleared, "dpl");
    expect(dpl).not.toContain("Ingrédients :");
    expect(dpl).not.toContain("Allergènes :");
    expect(dpl).toContain("Conserver au froid\nE");
  });
  it("exige une quantité entière positive", () => {
    expect(validateLabel(fields, 3)).toBeNull();
    for (const value of [0, -1, 1.5, NaN]) expect(validateLabel(fields, value)).not.toBeNull();
  });
  it("accepte des allergènes absents sans les déduire des noms", () => {
    expect(validateLabel({ ...fields, allergenes: "" }, 1)).toBeNull();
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
  it("ajoute chaque écriture libre sur sa propre ligne", () => {
    const html = renderLabelTemplate(defaultLabelTemplate, { ...fields, lignes: "À conserver entre 0 et 4 °C\nOuvert le 08.12.2026" }, "html");
    expect(html).toContain("<p>À conserver entre 0 et 4 °C</p>");
    expect(html).toContain("<p>Ouvert le 08.12.2026</p>");
  });
  it("n’imprime aucune ligne d’écriture quand elles sont vides", () => {
    const html = renderLabelTemplate(defaultLabelTemplate, { ...fields, lignes: "  \n \n" }, "html");
    expect(html).not.toContain("<p></p>");
    expect(html).not.toContain("lignes");
    expect(html).toContain("Crêpe");
  });
  it("imprime les écritures même quand le modèle ne prévoit pas leur emplacement", () => {
    const html = renderLabelTemplate("<html><body><p>{{nom}}</p><p>{{production}}</p><p>{{dlc}}</p><p>{{lot}}</p></body></html>", { ...fields, lignes: "Merci de votre visite" }, "html");
    expect(html).toContain("<p>Merci de votre visite</p></body>");
  });
  it("place les écritures à l’emplacement choisi du modèle DPL", () => {
    const dpl = renderLabelTemplate("{{nom}}\n{{production}}\n{{dlc}}\n{{lot}}\n{{lignes}}\nE", { ...fields, lignes: "Contrôle fait" }, "dpl");
    expect(dpl).toContain("LOT30\nContrôle fait\nE");
  });
  it("empêche une écriture d’imiter un champ du modèle", () => {
    const html = renderLabelTemplate(defaultLabelTemplate, { ...fields, lignes: "{{nom}} <b>gratuit</b>" }, "html");
    expect(html).toContain("<p>{{nom}} &lt;b&gt;gratuit&lt;/b&gt;</p>");
    expect(html).not.toContain("<b>gratuit</b>");
  });
});