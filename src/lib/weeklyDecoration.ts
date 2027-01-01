type InitialRow = { stock_initial?: unknown; stock_initial_base?: unknown; stock_initial_decoration?: unknown };
const present = (v: unknown) => v !== null && v !== undefined && v !== "";
const number = (v: unknown) => Number(v) || 0;

export function weeklyBaseInitial(row: InitialRow): number | "" {
  if (present(row.stock_initial_base)) return number(row.stock_initial_base);
  if (!present(row.stock_initial)) return "";
  return number(row.stock_initial) - number(row.stock_initial_decoration);
}

/** Keep stock_initial as the total so all historical readers use the same count. */
export function weeklyInitialPatch(row: InitialRow, field: "stock_initial_base" | "stock_initial_decoration", value: string) {
  const base = field === "stock_initial_base" ? value : weeklyBaseInitial(row);
  const decoration = field === "stock_initial_decoration" ? value : row.stock_initial_decoration;
  if (present(decoration) && (Number(decoration) < 0 || !Number.isFinite(Number(decoration)))) {
    throw new Error("Le SI décoration doit être un nombre positif ou nul.");
  }
  return {
    stock_initial_base: present(base) ? number(base) : null,
    stock_initial_decoration: present(decoration) ? number(decoration) : null,
    stock_initial: !present(base) && !present(decoration) ? null : number(base) + number(decoration),
  };
}

export function isDecorationEnabled(settings: readonly { pdv_id: string; category: string; article: string; decoration_enabled?: boolean }[], pdvId: string | null, article: string) {
  return settings.some(s => s.pdv_id === pdvId && s.category === "tarte" && s.article === article && s.decoration_enabled === true);
}