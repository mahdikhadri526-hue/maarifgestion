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
  lignes: string;
  /** Code transitoire JJMM/INITIALES ; il n'appartient pas au produit enregistré. */
  tracabilite?: string;
  /** Mise en place uniquement : nom du collaborateur et heure de préparation (non enregistrés). */
  collaborateur?: string;
  heure?: string;
  /** Mise en place : « Production » devient « Préparation » à l'impression. */
  preparation?: boolean;
};
export type LabelMode = "html" | "dpl";
export const defaultLabelTemplate = `<html><head><meta charset="utf-8"></head><body>
<h1>{{nom}}</h1>
<p>Production : {{production}}</p>
<p>DLC : {{dlc}}</p>
<p>Lot : {{lot}}</p>
<p>{{tracabilite}}</p>
<p>Ingrédients : {{ingredients}}</p>
<p>Allergènes : {{allergenes}}</p>
<p>{{lignes}}</p>
</body></html>`;

export function labelTraceCode(collaborator: string, date = new Date()): string {
  const initials = collaborator.normalize("NFD").replace(/[\u0300-\u036f]/g, "").trim().split(/[\s'’.-]+/).filter(Boolean).map(part => part.charAt(0).toUpperCase()).join("");
  if (!initials) return "";
  const day = String(date.getDate()).padStart(2, "0");
  const month = String(date.getMonth() + 1).padStart(2, "0");
  return `${day}${month}/${initials}`;
}

/** « 15:30 » devient « 15h30 » ; une heure incomplète ou fausse reste vide. */
export function labelTimeLabel(value?: string): string {
  const match = /^(\d{1,2}):(\d{2})$/.exec(value?.trim() ?? "");
  if (!match) return "";
  const hour = Number(match[1]);
  const minute = Number(match[2]);
  if (hour > 23 || minute > 59) return "";
  return `${String(hour).padStart(2, "0")}h${match[2]}`;
}

const LIGNES_TOKEN = "{{lignes}}";
// Placeholder holding the place of the free writings while the other fields are substituted.
const LIGNES_SENTINEL = "\u0000lignes\u0000";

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
  const required: ("nom" | "production" | "dlc" | "lot")[] = ["nom", "production", "dlc", "lot"];
  if (required.some(key => !fields[key].trim())) return "Complétez le nom, les dates et le lot de l’étiquette.";
  if (!validDate(fields.production) || !validDate(fields.dlc)) return "Vérifiez les dates de production et de DLC.";
  if (fields.dlc < fields.production) return "La DLC ne peut pas précéder la production.";
  return null;
}

function escapeHtml(value: string): string {
  return value.replace(/[&<>"']/g, char => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[char] ?? char));
}

export function renderLabelTemplate(template: string, fields: LabelFields, mode: LabelMode, positionLines = false): string {
  if (!template.trim()) throw new Error("Renseignez votre modèle d’impression.");
  const missing = (["nom", "production", "dlc", "lot"] as const).filter(key => !template.includes(`{{${key}}}`));
  if (missing.length) throw new Error(`Informations absentes du modèle : ${missing.join(", ")}.`);
  if (mode === "html") {
    // Hide the standalone preparation-time line, including older saved templates; DLC keeps its time.
    if (fields.preparation) template = template.replace(/<(h[1-6]|p)\b[^>]*>(?:(?!<\/(?:h[1-6]|p)>)[\s\S])*?\{\{heure\}\}(?:(?!<\/(?:h[1-6]|p)>)[\s\S])*?<\/\1>/gi, "");
    // Mise en place lines are inserted after the production line, even in older saved templates.
    const extra = fields.preparation ? [["collaborateur", "Préparé par"]] as const : [["collaborateur", "Préparé par"], ["heure", "Heure de préparation"]] as const;
    for (const [key, title] of extra) {
      if (fields[key]?.trim() && !template.includes(`{{${key}}}`)) template = template.replace(/(<(h[1-6]|p)[^>]*>[^\n]*\{\{production\}\}[^\n]*?<\/\2>)/i, `$1\n<p>${title} : {{${key}}}</p>`);
    }
    if (fields.preparation) template = template.replace(/Production(\s*:)/g, "Préparation$1").replace(/production(\s*:)/g, "préparation$1");
  }
  // Mise en place : la DLC porte la même heure que la préparation, « 12.12.2026 à 15h30 ».
  const dlcTime = fields.preparation ? labelTimeLabel(fields.heure) : "";
  const values: Record<string, string> = { ...fields, collaborateur: fields.collaborateur ?? "", heure: labelTimeLabel(fields.heure) || fields.heure || "", preparation: "", tracabilite: fields.tracabilite ?? "", production: formatDateFR(fields.production), dlc: `${formatDateFR(fields.dlc)}${dlcTime ? ` à ${dlcTime}` : ""}` };
  let source = (mode === "dpl" ? template.replace(/\\x02/g, "\x02").replace(/\\x03/g, "\x03") : template).replace(/\u0000/g, "");
  if (mode === "html" && positionLines) {
    let index = 0;
    source = source.replace(/<p[^>]*>\s*\{\{lignes\}\}\s*<\/p>/gi, LIGNES_TOKEN);
    source = source.replace(/<(h[1-6]|p)([^>]*)>([\s\S]*?)<\/\1>/gi, (block, tag, attrs, content) => {
      const key = content.match(/\{\{(nom|production|dlc|lot|tracabilite|collaborateur|heure|ingredients|allergenes)\}\}/)?.[1] ?? `texte-${index}`;
      index += 1;
      return `<${tag}${attrs} data-label-line="${key}">${content}</${tag}>`;
    });
  }
  // Optional fields left empty drop their whole template line, so the label shows no empty heading.
  for (const key of ["ingredients", "allergenes", "tracabilite", "collaborateur", "heure"] as const) {
    if (!fields[key]?.trim()) source = source.split("\n").filter(line => !line.includes(`{{${key}}}`)).join("\n");
  }
  // The writings are inserted after the other fields, so their text is never read as a template field.
  const hasLignesPlace = source.includes(LIGNES_TOKEN);
  source = source.split(LIGNES_TOKEN).join(LIGNES_SENTINEL);
  const rendered = source.replace(/\{\{([^{}]+)\}\}/g, (_, key: string) => {
    if (!(key in values)) throw new Error(`Champ inconnu dans le modèle : ${key}.`);
    const value = values[key];
    // Never let substituted fields introduce printer control commands.
    return mode === "html" ? escapeHtml(value) : value.replace(/[\x00-\x1f\x7f]/g, " ");
  });
  const lines = fields.lignes.split("\n").map(line => line.trim()).filter(Boolean);
  // Empty writings drop their whole template line, so the label shows no empty paragraph.
  if (!lines.length) return rendered.split("\n").filter(line => !line.includes(LIGNES_SENTINEL)).join("\n").split(LIGNES_SENTINEL).join("");
  const block = mode === "html"
    ? lines.map((line, index) => `<p${positionLines ? ` data-label-line="libre-${index}"` : ""}>${escapeHtml(line)}</p>`).join("")
    : lines.map(line => line.replace(/[\x00-\x1f\x7f]/g, " ")).join("\n");
  if (hasLignesPlace) return rendered.split(LIGNES_SENTINEL).join(block);
  // A model without a place for the writings still prints them, at the end of the label.
  if (mode === "html") return /<\/body>/i.test(rendered) ? rendered.replace(/<\/body>/i, `${block}</body>`) : `${rendered}${block}`;
  return `${rendered}\n${block}`;
}

export function declaredAllergens(notes: string | null): string {
  return notes?.match(/^allerg[eè]nes\s*:\s*(.+)$/im)?.[1]?.trim() ?? "";
}