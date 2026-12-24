import { beforeEach, describe, expect, it, vi } from "vitest";

const db = vi.hoisted(() => ({ rows: [] as { pdv_id: string; ingredient_id: string }[] }));
vi.mock("@/integrations/supabase/client", () => ({
  supabase: {
    from: () => ({
      upsert: async (input: { pdv_id: string; ingredient_id: string } | { pdv_id: string; ingredient_id: string }[]) => {
        for (const row of [input].flat()) if (!db.rows.some(r => r.pdv_id === row.pdv_id && r.ingredient_id === row.ingredient_id)) db.rows.push(row);
        return { error: null };
      },
      delete: () => ({ eq: (_: string, pdv: string) => ({ eq: async (_c: string, id: string) => { db.rows = db.rows.filter(r => !(r.pdv_id === pdv && r.ingredient_id === id)); return { error: null }; } }) }),
      select: () => ({ eq: (_: string, pdv: string) => ({ order: () => ({ limit: async () => ({ data: db.rows.filter(r => r.pdv_id === pdv).map(r => ({ ingredient_id: r.ingredient_id })), error: null }) }) }) }),
    }),
  },
}));

import { loadMaterialHiddenIngredients, setMaterialIngredientHidden } from "@/lib/materialHiddenIngredients";

describe("ingrédients masqués partagés entre appareils", () => {
  beforeEach(() => { db.rows = []; localStorage.clear(); });

  it("un ingrédient masqué sur un appareil est masqué sur un autre appareil du même PDV", async () => {
    await setMaterialIngredientHidden("pdv-a", "sucre:kg", true);
    localStorage.clear(); // autre appareil : aucun réglage local
    expect(await loadMaterialHiddenIngredients("pdv-a")).toEqual(["sucre:kg"]);
    expect(await loadMaterialHiddenIngredients("pdv-b")).toEqual([]);
  });

  it("réafficher un ingrédient le réaffiche partout", async () => {
    await setMaterialIngredientHidden("pdv-a", "sucre:kg", true);
    await setMaterialIngredientHidden("pdv-a", "sucre:kg", false);
    expect(await loadMaterialHiddenIngredients("pdv-a")).toEqual([]);
  });

  it("reprend une seule fois les ingrédients déjà masqués sur l’appareil", async () => {
    localStorage.setItem("material-hidden-ingredients", JSON.stringify(["lait:l", "lait:l", 4]));
    expect(await loadMaterialHiddenIngredients("pdv-a")).toEqual(["lait:l"]);
    expect(localStorage.getItem("material-hidden-ingredients")).toBeNull();
    await setMaterialIngredientHidden("pdv-a", "lait:l", false);
    expect(await loadMaterialHiddenIngredients("pdv-a")).toEqual([]);
  });
});
