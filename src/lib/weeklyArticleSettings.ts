import { WEEKLY_GLACE_ARTICLES, WEEKLY_FRUIT_ARTICLES, WEEKLY_NETTOYANT_ARTICLES, WEEKLY_TARTE_DISPLAY_ARTICLES } from "./weeklyArticles";
import { evaluateConformity, type Conformity } from "./fridgeLimits";

export const WEEKLY_CATEGORIES = ["glace", "fruits", "nettoyant", "tarte"] as const;
export type WeeklyCategory = typeof WEEKLY_CATEGORIES[number];
export const WEEKLY_CATEGORY_LABELS: Record<WeeklyCategory, string> = { glace: "Glaces", fruits: "Fruits", nettoyant: "Nettoyants", tarte: "Tartes" };
export const WEEKLY_DEFAULTS: Record<WeeklyCategory, string[]> = {
  glace: WEEKLY_GLACE_ARTICLES, fruits: WEEKLY_FRUIT_ARTICLES,
  nettoyant: WEEKLY_NETTOYANT_ARTICLES, tarte: WEEKLY_TARTE_DISPLAY_ARTICLES,
};
export type WeeklyArticleSetting = {
  pdv_id: string;
  category: WeeklyCategory;
  article: string;
  active: boolean;
  decoration_enabled?: boolean;
  temperature_enabled?: boolean;
  temperature_min?: number | null;
  temperature_max?: number | null;
};

export function getEntryTemperatureSetting(settings: readonly WeeklyArticleSetting[], pdvId: string | null, article: string): WeeklyArticleSetting | undefined {
  return settings.find(row => row.pdv_id === pdvId && (row.category === "glace" || row.category === "tarte") && row.article === article && row.temperature_enabled === true);
}

export function isEntryTemperatureEnabled(settings: readonly WeeklyArticleSetting[], pdvId: string | null, article: string): boolean {
  return !!getEntryTemperatureSetting(settings, pdvId, article);
}

export type WeeklyTemperatureEntryRow = {
  article?: string | null;
  entrees?: unknown;
  lot_number?: unknown;
  entree_temperature?: unknown;
};

const hasEntryValue = (value: unknown) => value !== null && value !== undefined && String(value).trim() !== "";

/** Only validate entry content being saved, never historical stock-only rows. */
export function missingEntryLotArticle(
  rows: readonly WeeklyTemperatureEntryRow[],
  settings: readonly WeeklyArticleSetting[],
  pdvId: string | null,
): string | null {
  const articles = new Set([
    ...resolveWeeklyArticles(pdvId, "glace", settings, true),
    ...resolveWeeklyArticles(pdvId, "tarte", settings, true),
  ]);
  return rows.find(row => articles.has(row.article ?? "")
    && (hasEntryValue(row.entrees) || hasEntryValue(row.entree_temperature))
    && !hasEntryValue(row.lot_number))?.article ?? null;
}

/** Retourne le premier article dont une entrée en cours d’enregistrement n’a pas de température. */
export function missingEntryTemperatureArticle(
  rows: readonly WeeklyTemperatureEntryRow[],
  settings: readonly WeeklyArticleSetting[],
  pdvId: string | null,
): string | null {
  const missing = rows.find(row => {
    const article = row.article ?? "";
    const hasEntry = hasEntryValue(row.entrees) || hasEntryValue(row.lot_number);
    return hasEntry && !hasEntryValue(row.entree_temperature) && isEntryTemperatureEnabled(settings, pdvId, article);
  });
  return missing?.article ?? null;
}

/** Même règle que les relevés matériel : avec une borne haute, plus froid reste conforme. */
export function entryTemperatureConformity(
  settings: readonly WeeklyArticleSetting[],
  pdvId: string | null,
  article: string,
  value: unknown,
): Conformity {
  const setting = getEntryTemperatureSetting(settings, pdvId, article);
  if (!setting || value === null || value === undefined || String(value).trim() === "") return "";
  const temperature = Number(value);
  if (!Number.isFinite(temperature)) return "";
  return evaluateConformity(temperature, setting.temperature_min ?? null, setting.temperature_max ?? null);
}

const formatTemperature = (value: number) => `${value > 0 ? "+" : ""}${value}`;

export function formatEntryTemperatureRange(min: number | null | undefined, max: number | null | undefined): string {
  const hasMin = min !== null && min !== undefined;
  const hasMax = max !== null && max !== undefined;
  if (hasMin && hasMax) return `${formatTemperature(Math.min(min, max))} à ${formatTemperature(Math.max(min, max))} °C (plus froid accepté)`;
  if (hasMax) return `${formatTemperature(max)} °C maximum`;
  if (hasMin) return `${formatTemperature(min)} °C minimum`;
  return "";
}

/** Display-only matching for stock IDs, legacy recipe links and article labels. */
export function isWeeklyArticleVisible(pdvId: string | null, settings: readonly WeeklyArticleSetting[], id: string, name = id): boolean {
  const normalize = (value: string) => value.trim().toLocaleLowerCase("fr");
  const identities = new Set([normalize(id.replace(/^weekly:/, "")), normalize(name)]);
  return !settings.some(row => row.pdv_id === pdvId && !row.active && identities.has(normalize(row.article)));
}

// Presentation only: never filter the historical rows used for stock calculations.
export function resolveWeeklyArticles(pdvId: string | null, category: WeeklyCategory, settings: readonly WeeklyArticleSetting[], includeRemoved = false): string[] {
  const scoped = settings.filter(row => row.pdv_id === pdvId && row.category === category);
  const articles = [...new Set([...WEEKLY_DEFAULTS[category], ...scoped.map(row => row.article)])];
  return includeRemoved ? articles : articles.filter(article => scoped.find(row => row.article === article)?.active !== false);
}

export function validateWeeklyArticle(article: string, category: WeeklyCategory, pdvId: string, settings: readonly WeeklyArticleSetting[]): string | null {
  const name = article.trim();
  if (!name || name.length > 120) return "Le nom doit contenir entre 1 et 120 caractères.";
  const key = name.toLocaleLowerCase("fr");
  for (const c of WEEKLY_CATEGORIES) {
    if (resolveWeeklyArticles(pdvId, c, settings, true).some(a => a.toLocaleLowerCase("fr") === key)) {
      return c === category ? "Cet article existe déjà. Vous pouvez le restaurer s’il a été supprimé." : "Cet article existe déjà dans un autre suivi.";
    }
  }
  return null;
}
// Applies the PDV's added/removed weekly articles to another table's base list (Commande, Stock restant),
// keeping that table's own historical identities for the default articles.
export function applyWeeklyArticleSettings(base: readonly string[], pdvId: string | null, category: WeeklyCategory, settings: readonly WeeklyArticleSetting[]): string[] {
  const scoped = settings.filter(row => row.pdv_id === pdvId && row.category === category);
  const removed = new Set(scoped.filter(r => !r.active).map(r => r.article));
  const added = scoped.filter(r => r.active).map(r => r.article);
  return [...new Set([...base.filter(a => !removed.has(a)), ...added])];
}
