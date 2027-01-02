import { describe, expect, it } from "vitest";
import { applyWeeklyArticleSettings, entryTemperatureConformity, formatEntryTemperatureRange, isEntryTemperatureEnabled, isWeeklyArticleVisible, missingEntryLotArticle, missingEntryTemperatureArticle, resolveWeeklyArticles, validateWeeklyArticle, WEEKLY_CATEGORIES, WEEKLY_DEFAULTS, type WeeklyArticleSetting } from "@/lib/weeklyArticleSettings";
import { canDisplayAdminTable } from "@/lib/adminTableVisibility";

describe("weekly article settings", () => {
  it.each(["Vanille", "Tarte 6"])("refuse toute entrée %s sans numéro de lot, même avec température", article => {
    for (const lot_number of [null, undefined, "", "   "]) {
      expect(missingEntryLotArticle([{ article, entrees: 2, lot_number, entree_temperature: -18 }], [], "A")).toBe(article);
    }
    expect(missingEntryLotArticle([{ article, entrees: 0, lot_number: "" }], [], "A")).toBe(article);
    expect(missingEntryLotArticle([{ article, entrees: 2, lot_number: "L1" }], [], "A")).toBeNull();
    expect(missingEntryLotArticle([{ article, entrees: "", lot_number: "", entree_temperature: "" }], [], "A")).toBeNull();
  });
  it("applique le lot obligatoire aux articles ajoutés du PDV sans affecter Fruits et Nettoyants", () => {
    const settings: WeeklyArticleSetting[] = [{ pdv_id: "A", category: "tarte", article: "Tarte test", active: true }];
    expect(missingEntryLotArticle([{ article: "Tarte test", entrees: 1 }], settings, "A")).toBe("Tarte test");
    expect(missingEntryLotArticle([{ article: "Tarte test", entrees: 1 }], settings, "B")).toBeNull();
    expect(missingEntryLotArticle([{ article: "Orange fruits", entrees: 1 }, { article: "Rc 20", entrees: 1 }], [], "A")).toBeNull();
  });
  it("hides a removed article in stock, orders and material displays while preserving source values", () => {
    const settings: WeeklyArticleSetting[] = [{ pdv_id: "A", category: "glace", article: "Sans sucre", active: false }];
    const source = { id: "weekly:Sans sucre", name: "Sans sucre", sorties: 4, stock: 10 };
    expect(applyWeeklyArticleSettings([source.name, "Vanille"], "A", "glace", settings)).toEqual(["Vanille"]);
    expect(isWeeklyArticleVisible("A", settings, source.id, source.name)).toBe(false);
    expect(isWeeklyArticleVisible("A", settings, "Sans sucre")).toBe(false);
    expect(isWeeklyArticleVisible("B", settings, source.id, source.name)).toBe(true);
    expect(isWeeklyArticleVisible("A", [{ ...settings[0], active: true }], source.id, source.name)).toBe(true);
    expect(source).toEqual({ id: "weekly:Sans sucre", name: "Sans sucre", sorties: 4, stock: 10 });
  });
  it("matches legacy links without hiding unrelated totals or ingredients", () => {
    const settings: WeeklyArticleSetting[] = [{ pdv_id: "A", category: "tarte", article: "Tarte 6", active: false }];
    expect(isWeeklyArticleVisible("A", settings, "weekly:Tarte 6")).toBe(false);
    expect(isWeeklyArticleVisible("A", settings, "Tarte 8")).toBe(true);
    expect(isWeeklyArticleVisible("A", settings, "ali-57", "GLACE")).toBe(true);
  });
  it("hides sans sucre in GLACE detail without removing its historical contribution", () => {
    const settings: WeeklyArticleSetting[] = [{ pdv_id: "A", category: "glace", article: "sans sucre", active: false }];
    const rows = [{ name: "Sans sucre", sorties: 4 }, { name: "Vanille", sorties: 8 }];
    const visible = rows.filter(row => isWeeklyArticleVisible("A", settings, row.name));
    expect(visible).toEqual([{ name: "Vanille", sorties: 8 }]);
    expect(rows.reduce((sum, row) => sum + row.sorties, 0)).toBe(12);
    expect(rows.filter(row => isWeeklyArticleVisible("A", [{ ...settings[0], active: true }], row.name))).toEqual(rows);
  });
  it.each(WEEKLY_CATEGORIES)("adds an article only to the selected PDV and %s follow-up", category => {
    const settings: WeeklyArticleSetting[] = [{ pdv_id: "A", category, article: "Nouvel article", active: true }];
    expect(resolveWeeklyArticles("A", category, settings)).toContain("Nouvel article");
    expect(resolveWeeklyArticles("B", category, settings)).not.toContain("Nouvel article");
    for (const other of WEEKLY_CATEGORIES.filter(c => c !== category)) expect(resolveWeeklyArticles("A", other, settings)).not.toContain("Nouvel article");
  });
  it.each(WEEKLY_CATEGORIES)("removes and restores a default article without changing historical identities in %s", category => {
    const article = WEEKLY_DEFAULTS[category][0];
    const defaults = [...WEEKLY_DEFAULTS[category]];
    const settings: WeeklyArticleSetting[] = [{ pdv_id: "A", category, article, active: false }];
    expect(resolveWeeklyArticles("A", category, settings)).not.toContain(article);
    expect(resolveWeeklyArticles("B", category, settings)).toContain(article);
    expect(resolveWeeklyArticles("A", category, settings, true)).toContain(article);
    expect(resolveWeeklyArticles("A", category, [{ ...settings[0], active: true }])).toEqual(defaults);
    expect(WEEKLY_DEFAULTS[category]).toEqual(defaults);
  });
  it("keeps custom identities available for restoration", () => {
    const settings: WeeklyArticleSetting[] = [{ pdv_id: "A", category: "glace", article: "Glace test", active: false }];
    expect(resolveWeeklyArticles("A", "glace", settings)).not.toContain("Glace test");
    expect(resolveWeeklyArticles("A", "glace", settings, true)).toContain("Glace test");
    expect(resolveWeeklyArticles("A", "glace", [{ ...settings[0], active: true }])).toContain("Glace test");
  });
  it("avoids sharing a historical article identity between two follow-ups", () => {
    expect(validateWeeklyArticle(" Orange fruits ", "glace", "A", [])).not.toBeNull();
    expect(validateWeeklyArticle(" vanille ", "glace", "A", [])).not.toBeNull();
    expect(validateWeeklyArticle("Fruit test", "fruits", "A", [])).toBeNull();
  });
  it("active la température uniquement pour les articles Glaces/Tartes choisis dans le PDV", () => {
    const settings: WeeklyArticleSetting[] = [
      { pdv_id: "A", category: "glace", article: "Vanille", active: true, temperature_enabled: true },
      { pdv_id: "A", category: "tarte", article: "Tarte 6", active: true, temperature_enabled: true },
      { pdv_id: "A", category: "fruits", article: "Orange fruits", active: true, temperature_enabled: true },
    ];
    expect(isEntryTemperatureEnabled(settings, "A", "Vanille")).toBe(true);
    expect(isEntryTemperatureEnabled(settings, "A", "Tarte 6")).toBe(true);
    expect(isEntryTemperatureEnabled(settings, "A", "Orange fruits")).toBe(false);
    expect(isEntryTemperatureEnabled(settings, "B", "Vanille")).toBe(false);
    expect(isEntryTemperatureEnabled(settings, "A", "Chocolat")).toBe(false);
  });
  it("évalue chaque entrée selon les bornes de son article et de son PDV", () => {
    const settings: WeeklyArticleSetting[] = [{ pdv_id: "A", category: "glace", article: "Vanille", active: true, temperature_enabled: true, temperature_min: -22, temperature_max: -18 }];
    expect(entryTemperatureConformity(settings, "A", "Vanille", -18)).toBe("conforme");
    expect(entryTemperatureConformity(settings, "A", "Vanille", -25)).toBe("conforme");
    expect(entryTemperatureConformity(settings, "A", "Vanille", -17)).toBe("non_conforme");
    expect(entryTemperatureConformity(settings, "A", "Vanille", "")).toBe("");
    expect(entryTemperatureConformity(settings, "B", "Vanille", -17)).toBe("");
    expect(formatEntryTemperatureRange(-22, -18)).toBe("-22 à -18 °C (plus froid accepté)");
  });
  it("exige une température pour chaque entrée d’un article sélectionné", () => {
    const settings: WeeklyArticleSetting[] = [{ pdv_id: "A", category: "glace", article: "Vanille", active: true, temperature_enabled: true }];
    expect(missingEntryTemperatureArticle([{ article: "Vanille", entrees: 2, lot_number: "L1", entree_temperature: "" }], settings, "A")).toBe("Vanille");
    expect(missingEntryTemperatureArticle([{ article: "Vanille", entrees: 0, entree_temperature: null }], settings, "A")).toBe("Vanille");
    expect(missingEntryTemperatureArticle([{ article: "Vanille", entrees: 2, entree_temperature: -18 }], settings, "A")).toBeNull();
    expect(missingEntryTemperatureArticle([{ article: "Vanille", entrees: "", lot_number: "", entree_temperature: "" }], settings, "A")).toBeNull();
    expect(missingEntryTemperatureArticle([{ article: "Chocolat", entrees: 2, entree_temperature: "" }], settings, "A")).toBeNull();
    expect(missingEntryTemperatureArticle([{ article: "Vanille", entrees: 2, entree_temperature: "" }], settings, "B")).toBeNull();
  });
  it("reserves article management to the designated administrator", () => {
    expect(canDisplayAdminTable("khadri1982@gmail.com", true)).toBe(true);
    expect(canDisplayAdminTable("khadri1982@gmail.com", false)).toBe(false);
    expect(canDisplayAdminTable("autre@example.com", true)).toBe(false);
  });
});