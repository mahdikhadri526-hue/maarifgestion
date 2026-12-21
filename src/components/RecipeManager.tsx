import { useEffect, useMemo, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { fetchAllRows } from "@/lib/supabasePaginate";
import { latestRecipeVersions } from "@/lib/recipeVersions";
import { changedRecipeIngredientUnits } from "@/lib/recipeIngredientUnits";
import { relinkRecipeIngredients, type RecipeIngredientLink } from "@/lib/recipeIngredientLinks";
import { getProducts, isProductActive, type Category, type UnitType } from "@/lib/stockData";
import { useAuth } from "@/contexts/AuthContext";
import { canonicalStockIngredientId, getStockRecipeAggregates, stockRecipeGroups, stockRecipeIngredients, stockRecipeIngredientId } from "@/lib/stockRecipeIngredients";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Label } from "@/components/ui/label";
import {
  Select, SelectContent, SelectGroup, SelectItem, SelectLabel, SelectTrigger, SelectValue,
} from "@/components/ui/select";
import { Card } from "@/components/ui/card";
import {
  Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle,
} from "@/components/ui/dialog";
import { ArrowLeft, ChefHat, Plus, Save, Search, Trash2, Link2 } from "lucide-react";
import { toast } from "sonner";
import { loadCustomStockGroups, groupIngredientId, type CustomStockGroup } from "@/lib/customStockGroups";
import { canDisplayAdminTable } from "@/lib/adminTableVisibility";
import { useSharedCatalogRevision } from "@/hooks/useSharedCatalogRevision";
import { loadProductCatalog } from "@/lib/productCatalog";
import { archiveFinishedProduct } from "@/lib/finishedProductLifecycle";
import { LabelPrintDialog } from "@/components/LabelPrintDialog";

type FinishedProduct = {
  id: string;
  code: string;
  name: string;
  unit: string;
  category: string | null;
  active: boolean;
  notes: string | null;
};
type Recipe = {
  id: string;
  finished_product_id: string;
  version: number;
  yield_quantity: number;
  yield_unit: string;
  active: boolean;
};
type Ingredient = {
  id?: string;
  recipe_id: string;
  product_id: string;
  category: string;
  quantity: number;
  unit: string;
  notes: string | null;
};

const UNITS: string[] = ["PIECE", "KILO", "LITRE", "PAQUET", "COLIS", "ROULEAU", "UA", "STOCK"];
const CAT_LABELS: Record<string, string> = {
  emporter: "Emporter",
  surplace: "Sur place",
  tartes: "Tartes",
  autres: "Autres",
};

function isCustom(productId: string) {
  return productId.startsWith("custom:");
}

export function RecipeManager({ labelsOnly = false }: { labelsOnly?: boolean } = {}) {
  const { user, hasAdminRole, pdvId, can } = useAuth();
  const canEdit = canDisplayAdminTable(user?.email, hasAdminRole) && can("edit_recipes");
  const sharedRevision = useSharedCatalogRevision(["recipes", "recipe_ingredients", "finished_products", "stock_product_groups", "product_catalog"], pdvId);
  const [exportedStock, setExportedStock] = useState<CustomStockGroup[]>([]);
  useEffect(() => {
    loadProductCatalog().then(() => loadCustomStockGroups()).then(rows => setExportedStock(rows.filter(row => row.exported)))
      .catch(() => toast.error("Impossible de charger les produits exportés du stock"));
  }, [sharedRevision, pdvId]);

  const stockProducts = useMemo(() => getProducts(), [exportedStock]);
  const stockAggregates = useMemo(() => getStockRecipeAggregates(stockProducts), [stockProducts]);
  const stockMap = useMemo(() => {
    const m = new Map<string, { name: string; category: Category }>();
    stockProducts.forEach((p) => m.set(p.id, { name: p.name, category: p.category }));
    stockRecipeIngredients.forEach((o) => m.set(o.id, { name: o.name, category: o.category }));
    stockAggregates.forEach((o) => m.set(o.id, { name: o.name, category: o.category }));
    exportedStock.forEach(row => {
      const id = groupIngredientId(row);
      m.set(id, { name: row.name, category: m.get(id)?.category ?? "alimentaire" });
    });
    return m;
  }, [stockProducts, stockAggregates, exportedStock]);

  const [products, setProducts] = useState<FinishedProduct[]>([]);
  const [recipes, setRecipes] = useState<Recipe[]>([]);
  const [counts, setCounts] = useState<Record<string, number>>({});
  const [loading, setLoading] = useState(true);
  // Les rechargements en arrière-plan (retour sur la fenêtre après la demande QZ Tray) ne doivent pas
  // retirer la table Étiquettes de l'écran, sinon la sélection et les quantités en cours sont perdues.
  const [loadedOnce, setLoadedOnce] = useState(false);

  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [search, setSearch] = useState("");
  const [filterCat, setFilterCat] = useState<string>("all");

  // edit state
  const [editingProduct, setEditingProduct] = useState<FinishedProduct | null>(null);
  const [editingRecipe, setEditingRecipe] = useState<Recipe | null>(null);
  const [editingIngs, setEditingIngs] = useState<Ingredient[]>([]);
  const [originalIngs, setOriginalIngs] = useState<Ingredient[]>([]);
  const [linkChanges, setLinkChanges] = useState<RecipeIngredientLink[]>([]);
  const [saving, setSaving] = useState(false);
  const [dirty, setDirty] = useState(false);

  // new finished product
  const [newProductOpen, setNewProductOpen] = useState(false);
  const [newName, setNewName] = useState("");
  const [newCategory, setNewCategory] = useState<string>("surplace");
  const [creating, setCreating] = useState(false);
  const [deletingProduct, setDeletingProduct] = useState<FinishedProduct | null>(null);
  const [deleting, setDeleting] = useState(false);

  const loadAll = async () => {
    setLoading(true);
    try {
      const [fp, rc, ri] = await Promise.all([
        fetchAllRows<FinishedProduct>(() =>
          supabase.from("finished_products").select("*").order("name")
        ),
        fetchAllRows<Recipe>(() => supabase.from("recipes").select("*")),
        fetchAllRows<{ recipe_id: string }>(() =>
          supabase.from("recipe_ingredients").select("recipe_id")
        ),
      ]);
      setProducts(fp.filter(product => product.active));
      const currentRecipes = latestRecipeVersions(rc);
      setRecipes(currentRecipes);
      const recipeToProduct = new Map(currentRecipes.map((r) => [r.id, r.finished_product_id]));
      const c: Record<string, number> = {};
      ri.forEach((row) => {
        const pid = recipeToProduct.get(row.recipe_id);
        if (pid) c[pid] = (c[pid] ?? 0) + 1;
      });
      setCounts(c);
    } catch (e: any) {
      toast.error("Erreur de chargement", { description: e.message });
    } finally {
      setLoading(false);
      setLoadedOnce(true);
    }
  };

  useEffect(() => {
    loadAll();
  }, [sharedRevision]);

  const openProduct = async (p: FinishedProduct) => {
    setLinkChanges([]);
    setSelectedId(p.id);
    setEditingProduct({ ...p });
    const recipe = recipes.find((r) => r.finished_product_id === p.id) ?? null;
    if (!recipe) {
      if (!canEdit) {
        setSelectedId(null);
        setEditingProduct(null);
        toast.info("Aucune recette enregistrée pour ce produit.");
        return;
      }
      // create one on the fly
      const { data, error } = await supabase
        .from("recipes")
        .insert({ finished_product_id: p.id, version: 1, yield_quantity: 1, yield_unit: "PIECE", active: true })
        .select()
        .single();
      if (error) {
        toast.error("Recette introuvable", { description: error.message });
        return;
      }
      setRecipes((prev) => [...prev, data as Recipe]);
      setEditingRecipe(data as Recipe);
      setEditingIngs([]);
      setOriginalIngs([]);
    } else {
      setEditingRecipe({ ...recipe });
      const { data, error } = await supabase
        .from("recipe_ingredients")
        .select("*")
        .eq("recipe_id", recipe.id);
      if (error) toast.error("Erreur", { description: error.message });
      setEditingIngs(((data ?? []) as Ingredient[]).map(ing => ({ ...ing, product_id: canonicalStockIngredientId(ing.product_id) })));
      setOriginalIngs(((data ?? []) as Ingredient[]).map(ing => ({ ...ing, product_id: canonicalStockIngredientId(ing.product_id) })));
    }
    setDirty(false);
  };

  const createProduct = async () => {
    if (!canEdit) return;
    const name = newName.trim();
    if (!name) {
      toast.error("Le nom du produit est obligatoire");
      return;
    }
    setCreating(true);
    try {
      const code = `FP-${Date.now().toString(36).toUpperCase()}`;
      const { data, error } = await supabase
        .from("finished_products")
        .insert({ code, name, unit: "PIECE", category: newCategory, active: true })
        .select()
        .single();
      if (error) throw error;
      const created = data as FinishedProduct;
      setProducts((arr) => [...arr, created].sort((a, b) => a.name.localeCompare(b.name, "fr")));
      setNewProductOpen(false);
      setNewName("");
      setNewCategory("surplace");
      toast.success("Produit fini créé", { description: "Ajoutez maintenant ses ingrédients." });
      await openProduct(created);
    } catch (e: any) {
      toast.error("Erreur de création", { description: e.message });
    } finally {
      setCreating(false);
    }
  };

  const closeDetail = () => {
    if (dirty && !confirm("Modifications non enregistrées. Quitter ?")) return;
    setSelectedId(null);
    setEditingProduct(null);
    setEditingRecipe(null);
    setEditingIngs([]);
    setOriginalIngs([]);
    setLinkChanges([]);
    setDirty(false);
  };

  const deleteProduct = async () => {
    if (!canEdit || !deletingProduct || deleting) return;
    setDeleting(true);
    try {
      await archiveFinishedProduct(deletingProduct.id, canEdit);
      setProducts(rows => rows.filter(row => row.id !== deletingProduct.id));
      setDeletingProduct(null);
      toast.success("Produit fini supprimé", { description: "Recettes, ingrédients et historiques conservés." });
    } catch (error) {
      toast.error("Suppression impossible", { description: error instanceof Error ? error.message : "Veuillez réessayer." });
    } finally {
      setDeleting(false);
    }
  };

  useEffect(() => {
    // Never replace an admin's unsaved draft with another client's refresh.
    if (!selectedId || dirty || saving || creating) return;
    const product = products.find(row => row.id === selectedId);
    const recipe = recipes.find(row => row.finished_product_id === selectedId);
    if (!product || !recipe) return;
    let cancelled = false;
    void supabase.from("recipe_ingredients").select("*").eq("recipe_id", recipe.id).then(({ data, error }) => {
      if (cancelled || error) return;
      setEditingProduct({ ...product });
      setEditingRecipe({ ...recipe });
      const ingredients = ((data ?? []) as Ingredient[]).map(ing => ({ ...ing, product_id: canonicalStockIngredientId(ing.product_id) }));
      setEditingIngs(ingredients);
      setOriginalIngs(ingredients);
    });
    return () => { cancelled = true; };
  }, [products, recipes, selectedId, dirty, saving, creating]);

  const updateIng = (idx: number, patch: Partial<Ingredient>) => {
    setEditingIngs((arr) => arr.map((it, i) => (i === idx ? { ...it, ...patch } : it)));
    setDirty(true);
  };

  const removeIng = (idx: number) => {
    setEditingIngs((arr) => arr.filter((_, i) => i !== idx));
    setDirty(true);
  };

  const addIng = () => {
    if (!editingRecipe) return;
    setEditingIngs((arr) => [
      ...arr,
      {
        recipe_id: editingRecipe.id,
        product_id: stockProducts[0]?.id ?? "custom:nouveau",
        category: stockProducts[0]?.category ?? "alimentaire",
        quantity: 1,
        unit: "PIECE",
        notes: null,
      },
    ]);
    setDirty(true);
  };

  const remapToStock = (idx: number, stockId: string) => {
    const info = stockMap.get(stockId);
    const source = editingIngs[idx];
    if (!info || !source || source.product_id === stockId) return;
    const change: RecipeIngredientLink = {
      source_product_id: source.product_id, source_category: source.category,
      product_id: stockId, category: info.category,
    };
    setLinkChanges(changes => [...changes, change]);
    setEditingIngs(ingredients => relinkRecipeIngredients(ingredients, change));
    setDirty(true);
  };

  const save = async () => {
    if (!canEdit || !editingProduct || !editingRecipe) return;
    // validate
    for (const ing of editingIngs) {
      if (!ing.quantity || ing.quantity <= 0) {
        toast.error("Quantité invalide", { description: "Chaque ingrédient doit avoir une quantité > 0" });
        return;
      }
    }
    if (!editingProduct.name.trim()) {
      toast.error("Le nom du produit est obligatoire");
      return;
    }
    setSaving(true);
    try {
      // update finished_product
      const { error: e1 } = await supabase
        .from("finished_products")
        .update({
          name: editingProduct.name.trim(),
          category: editingProduct.category,
          unit: editingProduct.unit,
          active: editingProduct.active,
          notes: editingProduct.notes,
        })
        .eq("id", editingProduct.id);
      if (e1) throw e1;
      // update recipe
      const { error: e2 } = await supabase
        .from("recipes")
        .update({
          yield_quantity: editingRecipe.yield_quantity,
          yield_unit: editingRecipe.yield_unit,
          active: editingRecipe.active,
        })
        .eq("id", editingRecipe.id);
      if (e2) throw e2;
      const unitChanges = changedRecipeIngredientUnits(originalIngs, editingIngs);
      if (unitChanges.length > 0) {
        const { error: unitError } = await supabase.rpc("sync_recipe_ingredient_units", { _changes: unitChanges });
        if (unitError) throw unitError;
      }
      // replace ingredients
      const { error: eDel } = await supabase
        .from("recipe_ingredients")
        .delete()
        .eq("recipe_id", editingRecipe.id);
      if (eDel) throw eDel;
      if (editingIngs.length > 0) {
        const rows = editingIngs.map((i) => ({
          recipe_id: editingRecipe.id,
          product_id: i.product_id,
          category: i.category,
          quantity: Number(i.quantity),
          unit: i.unit,
          notes: i.notes,
        }));
        const { error: eIns } = await supabase.from("recipe_ingredients").insert(rows);
        if (eIns) throw eIns;
      }
      if (linkChanges.length > 0) {
        const { error: linkError } = await supabase.rpc("sync_recipe_ingredient_links", { _changes: linkChanges });
        if (linkError) throw linkError;
      }
      toast.success(linkChanges.length > 0 ? "Recette enregistrée et liaisons appliquées aux autres recettes" : "Recette enregistrée");
      setLinkChanges([]);
      setDirty(false);
      setOriginalIngs(editingIngs.map(ingredient => ({ ...ingredient })));
      // refresh local data
      setProducts((arr) =>
        arr.map((p) => (p.id === editingProduct.id ? { ...p, ...editingProduct } : p))
      );
      setCounts((c) => ({ ...c, [editingProduct.id]: editingIngs.length }));
    } catch (e: any) {
      toast.error("Erreur d'enregistrement", { description: e.message });
    } finally {
      setSaving(false);
    }
  };

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return products.filter((p) => {
      if (filterCat !== "all" && (p.category ?? "") !== filterCat) return false;
      if (q && !p.name.toLowerCase().includes(q)) return false;
      return true;
    });
  }, [products, search, filterCat]);

  // ===== DETAIL VIEW =====
  if (selectedId && editingProduct && editingRecipe) {
    return (
      <div className="space-y-4">
        <div className="flex items-center gap-2">
          <Button variant="ghost" size="sm" onClick={closeDetail}>
            <ArrowLeft className="h-4 w-4 mr-1" /> Retour
          </Button>
          {dirty && <Badge variant="secondary">Modifications non enregistrées</Badge>}
        </div>

        <Card className="p-4 space-y-4">
          <div className="flex items-center gap-2">
            <ChefHat className="h-5 w-5 text-primary" />
            <h2 className="text-lg font-semibold">Fiche recette</h2>
          </div>

          <div className="grid sm:grid-cols-2 gap-3">
            <div className="space-y-1">
              <Label>Nom du produit fini</Label>
              <Input
                value={editingProduct.name}
                disabled={!canEdit}
                maxLength={120}
                onChange={(e) => {
                  setEditingProduct({ ...editingProduct, name: e.target.value });
                  setDirty(true);
                }}
              />
            </div>
            <div className="space-y-1">
              <Label>Catégorie</Label>
              <Select
                value={editingProduct.category ?? "autres"}
                disabled={!canEdit}
                onValueChange={(v) => {
                  setEditingProduct({ ...editingProduct, category: v });
                  setDirty(true);
                }}
              >
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  {Object.entries(CAT_LABELS).map(([k, l]) => (
                    <SelectItem key={k} value={k}>{l}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1">
              <Label>Rendement (par unité de production)</Label>
              <Input
                type="number"
                min={0.01}
                step="any"
                disabled={!canEdit}
                value={editingRecipe.yield_quantity}
                onChange={(e) => {
                  setEditingRecipe({ ...editingRecipe, yield_quantity: Number(e.target.value) || 0 });
                  setDirty(true);
                }}
              />
            </div>
            <div className="space-y-1">
              <Label>Unité de production</Label>
              <Select
                value={editingRecipe.yield_unit}
                disabled={!canEdit}
                onValueChange={(v) => {
                  setEditingRecipe({ ...editingRecipe, yield_unit: v });
                  setDirty(true);
                }}
              >
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  {UNITS.map((u) => <SelectItem key={u} value={u}>{u}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
          </div>
        </Card>

        <Card className="p-4 space-y-3">
          <div className="flex items-center justify-between flex-wrap gap-2">
            <h3 className="font-semibold">Ingrédients ({editingIngs.length})</h3>
            {canEdit && (
              <Button size="sm" variant="outline" onClick={addIng}>
                <Plus className="h-4 w-4 mr-1" /> Ajouter
              </Button>
            )}
          </div>

          {editingIngs.length === 0 && (
            <p className="text-sm text-muted-foreground text-center py-4">
              Aucun ingrédient. Cliquez sur « Ajouter » pour commencer.
            </p>
          )}

          <div className="space-y-2">
            {editingIngs.map((ing, idx) => {
              const custom = isCustom(ing.product_id);
              const stockInfo = stockMap.get(ing.product_id);
              const displayName = custom
                ? (ing.notes || ing.product_id.replace(/^custom:/, "").replace(/-/g, " "))
                : (ing.notes || stockInfo?.name || ing.product_id);
              return (
                <div
                  key={idx}
                  className={`rounded-lg border p-3 space-y-2 ${custom ? "bg-amber-50 border-amber-200" : "bg-card"}`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex-1 min-w-0">
                      {custom ? (
                        <>
                          <div className="text-sm font-medium break-words">{displayName}</div>
                          <div className="text-[11px] text-amber-700 mt-0.5">
                            Non lié au stock — sélectionnez un produit ci-dessous pour le déduire automatiquement
                          </div>
                        </>
                      ) : (
                        <>
                          <div className="text-sm font-medium break-words">{displayName}</div>
                          <div className="text-[11px] text-muted-foreground mt-0.5">
                            {stockInfo?.category === "alimentaire" ? "Alimentaire" : "Emballage"}
                          </div>
                        </>
                      )}
                    </div>
                    {canEdit && (
                      <Button
                        size="icon"
                        variant="ghost"
                        className="h-7 w-7 text-destructive hover:text-destructive"
                        onClick={() => removeIng(idx)}
                      >
                        <Trash2 className="h-4 w-4" />
                      </Button>
                    )}
                  </div>

                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <Label className="text-[11px] text-muted-foreground">Quantité</Label>
                      <Input
                        type="number"
                        min={0}
                        step="any"
                        inputMode="decimal"
                        disabled={!canEdit}
                        value={ing.quantity}
                        onChange={(e) => updateIng(idx, { quantity: Number(e.target.value) || 0 })}
                        className="h-9"
                      />
                    </div>
                    <div>
                      <Label className="text-[11px] text-muted-foreground">Unité</Label>
                      <Select
                        value={ing.unit}
                        disabled={!canEdit}
                        onValueChange={(v) => updateIng(idx, { unit: v })}
                      >
                        <SelectTrigger className="h-9"><SelectValue /></SelectTrigger>
                        <SelectContent>
                          {UNITS.map((u) => <SelectItem key={u} value={u}>{u === "UA" ? "Unité d’achat" : u === "STOCK" ? "Unité stock" : u}</SelectItem>)}
                        </SelectContent>
                      </Select>
                    </div>
                  </div>

                  {canEdit && (
                    <div>
                      <Label className="text-[11px] text-muted-foreground flex items-center gap-1">
                        <Link2 className="h-3 w-3" />
                        {custom ? "Mapper vers un produit du stock" : "Changer le produit"}
                      </Label>
                      <Select
                        value={custom ? "" : ing.product_id}
                        onValueChange={(v) => remapToStock(idx, v)}
                      >
                        <SelectTrigger className="h-9">
                          <SelectValue placeholder="— Choisir un produit du stock —" />
                        </SelectTrigger>
                        <SelectContent className="max-h-64">
                          {stockProducts.filter(p => isProductActive(p.id)).map((p) => (
                            <SelectItem key={p.id} value={p.id}>
                              {p.name} {p.conditionnement && <span className="text-muted-foreground text-xs">({p.conditionnement})</span>}
                            </SelectItem>
                          ))}
                          {stockRecipeGroups.map((g) => (
                            <SelectGroup key={g.label}>
                              <SelectLabel>{g.label} (Stock restant)</SelectLabel>
                              {g.items.map((name) => (
                                <SelectItem key={stockRecipeIngredientId(name)} value={stockRecipeIngredientId(name)}>{name}</SelectItem>
                              ))}
                            </SelectGroup>
                          ))}
                          <SelectGroup>
                            <SelectLabel>Totaux (Stock restant)</SelectLabel>
                            {stockAggregates.filter(row => row.sourceIds.some(isProductActive)).map(row => (
                              <SelectItem key={row.id} value={row.id}>{row.name}</SelectItem>
                            ))}
                          </SelectGroup>
                          <SelectGroup>
                            <SelectLabel>Exportés du Stock restant</SelectLabel>
                            {exportedStock.filter(row => row.source_ids.every(isProductActive) && !stockProducts.some(product => product.id === groupIngredientId(row)) && !stockRecipeIngredients.some(product => product.id === groupIngredientId(row)) && !stockAggregates.some(product => product.id === groupIngredientId(row))).map(row => (
                              <SelectItem key={row.id} value={groupIngredientId(row)}>{row.name}</SelectItem>
                            ))}
                          </SelectGroup>
                        </SelectContent>
                      </Select>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </Card>

        {canEdit && (
          <div className="sticky bottom-2 z-10">
            <Button onClick={save} disabled={saving || !dirty} className="w-full shadow-lg" size="lg">
              <Save className="h-4 w-4 mr-2" />
              {saving ? "Enregistrement…" : "Enregistrer la recette"}
            </Button>
          </div>
        )}
      </div>
    );
  }

  if (labelsOnly) {
    return loading && !loadedOnce ? <p className="p-4 text-sm text-muted-foreground">Chargement des étiquettes…</p> : (
      <LabelPrintDialog embedded open onOpenChange={() => undefined} products={products} recipes={recipes} stockMap={stockMap} />
    );
  }

  // ===== LIST VIEW =====
  return (
    <div className="space-y-4">
      <Card className="p-4 space-y-3">
        <div className="flex items-center justify-between gap-2 flex-wrap">
          <div className="flex items-center gap-2">
            <ChefHat className="h-5 w-5 text-primary" />
            <h2 className="text-lg font-semibold">Recettes des produits finis</h2>
          </div>
          {canEdit && (
            <Button size="sm" onClick={() => setNewProductOpen(true)}>
              <Plus className="h-4 w-4 mr-1" /> Nouveau produit fini
            </Button>
          )}
        </div>

        <div className="grid sm:grid-cols-2 gap-2">
          <div className="relative">
            <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
            <Input
              placeholder="Rechercher un produit fini…"
              className="pl-8"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>
          <Select value={filterCat} onValueChange={setFilterCat}>
            <SelectTrigger><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value="all">Toutes catégories</SelectItem>
              {Object.entries(CAT_LABELS).map(([k, l]) => (
                <SelectItem key={k} value={k}>{l}</SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      </Card>

      {loading ? (
        <p className="text-center text-sm text-muted-foreground py-8">Chargement…</p>
      ) : filtered.length === 0 ? (
        <p className="text-center text-sm text-muted-foreground py-8">Aucun produit trouvé.</p>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
          {filtered.map((p) => (
            <div
              key={p.id}
              className="bg-card rounded-lg border flex items-center gap-1 pr-2"
            >
              <Button variant="ghost" onClick={() => openProduct(p)} className="h-auto min-w-0 flex-1 justify-between gap-3 p-3 text-left whitespace-normal">
              <div className="min-w-0 flex-1">
                <div className="font-medium text-sm truncate">{p.name}</div>
                <div className="text-[11px] text-muted-foreground mt-0.5">
                  {CAT_LABELS[p.category ?? "autres"] ?? "Autres"}
                </div>
              </div>
              <Badge variant="secondary" className="shrink-0">
                {counts[p.id] ?? 0} ing.
              </Badge>
              </Button>
              {canEdit && (
                <Button variant="ghost" size="icon" className="shrink-0 text-destructive hover:text-destructive"
                  aria-label={`Supprimer ${p.name}`} title={`Supprimer ${p.name}`}
                  onClick={() => setDeletingProduct(p)}>
                  <Trash2 className="h-4 w-4" />
                </Button>
              )}
            </div>
          ))}
        </div>
      )}

      <p className="text-center text-xs text-muted-foreground pt-2">
        {filtered.length} / {products.length} produit{products.length > 1 ? "s" : ""}
      </p>

      <Dialog open={!!deletingProduct} onOpenChange={open => { if (!open && !deleting) setDeletingProduct(null); }}>
        <DialogContent className="max-w-sm" onEscapeKeyDown={event => { if (deleting) event.preventDefault(); }} onPointerDownOutside={event => { if (deleting) event.preventDefault(); }}>
          <DialogHeader><DialogTitle>Supprimer le produit fini ?</DialogTitle></DialogHeader>
          <p className="text-sm"><strong>{deletingProduct?.name}</strong> sera retiré de la liste. Ses recettes, ingrédients et historiques seront conservés.</p>
          <DialogFooter>
            <Button variant="outline" disabled={deleting} onClick={() => setDeletingProduct(null)}>Annuler</Button>
            <Button variant="destructive" disabled={deleting} onClick={deleteProduct}>
              <Trash2 className="h-4 w-4 mr-2" />{deleting ? "Suppression…" : "Supprimer"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={newProductOpen} onOpenChange={setNewProductOpen}>
        <DialogContent className="max-w-sm">
          <DialogHeader>
            <DialogTitle>Nouveau produit fini</DialogTitle>
          </DialogHeader>
          <div className="space-y-3">
            <div className="space-y-1">
              <Label>Nom du produit</Label>
              <Input
                value={newName}
                maxLength={120}
                placeholder="Ex. : Milkshake vanille"
                onChange={(e) => setNewName(e.target.value)}
                autoFocus
              />
            </div>
            <div className="space-y-1">
              <Label>Catégorie</Label>
              <Select value={newCategory} onValueChange={setNewCategory}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  {Object.entries(CAT_LABELS).map(([k, l]) => (
                    <SelectItem key={k} value={k}>{l}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setNewProductOpen(false)} disabled={creating}>
              Annuler
            </Button>
            <Button onClick={createProduct} disabled={creating || !newName.trim()}>
              {creating ? "Création…" : "Créer"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}