import { formatDateFR } from "@/lib/utils";
import { getCtgProductionLot } from "@/lib/ctgProductionLot";
import type { AutocontrolEntry } from "@/lib/autocontrolData";

export type LabelFields = {
  nom: string;
  production: string;
  dlc: string;
  lot: string;
  ingredients: string;
  allergenes: string;
};
export type LabelMode = "html" | "dpl";
export const defaultLabelTemplate = `<html><head><meta charset="utf-8"></head><body>
<h1>{{nom}}</h1>
<p>Production : {{production}}</p>
<p>DLC : {{dlc}}</p>
<p>Lot : {{lot}}</p>
<p>Ingrédients : {{ingredients}}</p>
<p>Allergènes : {{allergenes}}</p>
</body></html>`;

export function labelProduction(entry: AutocontrolEntry): Pick<LabelFields, "production" | "dlc" | "lot"> {
  return {
    production: entry.controlDate.slice(0, 10),
    dlc: entry.dlc?.slice(0, 10) ?? "",
    lot: entry.ficheType === "Cornet/Tulipe/Gaufrette"
      ? getCtgProductionLot(entry.controlDate)
      : (entry.lotNumber === "_" ? "" : entry.lotNumber ?? ""),
  };
}

function validDate(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const date = new Date(`${value}T12:00:00Z`);
  return Number.isFinite(date.getTime()) && date.toISOString().slice(0, 10) === value;
}

export function validateLabel(fields: LabelFields, quantity: number): string | null {
  if (!Number.isSafeInteger(quantity) || quantity < 1) return "La quantité doit être un entier supérieur à zéro.";
  const required: (keyof LabelFields)[] = ["nom", "production", "dlc", "lot"];
  if (required.some(key => !fields[key].trim())) return "Complétez le nom, les dates et le lot de l’étiquette.";
  if (!validDate(fields.production) || !validDate(fields.dlc)) return "Vérifiez les dates de production et de DLC.";
  if (fields.dlc < fields.production) return "La DLC ne peut pas précéder la production.";
  return null;
}

function escapeHtml(value: string): string {
  return value.replace(/[&<>"']/g, char => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[char] ?? char));
}

export function renderLabelTemplate(template: string, fields: LabelFields, mode: LabelMode): string {
  if (!template.trim()) throw new Error("Renseignez votre modèle d’impression.");
  const missing = (["nom", "production", "dlc", "lot"] as const).filter(key => !template.includes(`{{${key}}}`));
  if (missing.length) throw new Error(`Informations absentes du modèle : ${missing.join(", ")}.`);
  const values = { ...fields, production: formatDateFR(fields.production), dlc: formatDateFR(fields.dlc) };
  let source = mode === "dpl" ? template.replace(/\\x02/g, "\x02").replace(/\\x03/g, "\x03") : template;
  // Optional fields left empty drop their whole template line, so the label shows no empty heading.
  for (const key of ["ingredients", "allergenes"] as const) {
    if (!fields[key].trim()) source = source.split("\n").filter(line => !line.includes(`{{${key}}}`)).join("\n");
  }
  return source.replace(/\{\{([^{}]+)\}\}/g, (_, key: string) => {
    if (!(key in values)) throw new Error(`Champ inconnu dans le modèle : ${key}.`);
    const value = values[key as keyof LabelFields];
    // Never let substituted fields introduce printer control commands.
    return mode === "html" ? escapeHtml(value) : value.replace(/[\x00-\x1f\x7f]/g, " ");
  });
}

export function declaredAllergens(notes: string | null): string {
  return notes?.match(/^allerg[eè]nes\s*:\s*(.+)$/im)?.[1]?.trim() ?? "";
}