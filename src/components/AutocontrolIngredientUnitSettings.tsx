import { useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { INGREDIENT_CONTROLS, INGREDIENT_UNITS, ingredientUnit, saveAutocontrolIngredientUnit, type IngredientUnitSettings } from "@/lib/autocontrolIngredientUnits";
import { toast } from "sonner";

export function AutocontrolIngredientUnitSettings({ fiche, settings, canEdit }: { fiche: string; settings: IngredientUnitSettings; canEdit: boolean }) {
  const [drafts, setDrafts] = useState<Record<string, string>>({});
  const [saving, setSaving] = useState<string | null>(null);
  const client = useQueryClient();
  if (!canEdit || !INGREDIENT_CONTROLS[fiche]) return null;
  async function save(name: string) {
    if (!canEdit) return;
    setSaving(name);
    try {
      await saveAutocontrolIngredientUnit(fiche, name, drafts[name]);
      await client.invalidateQueries({ queryKey: ["autocontrol-ingredient-units"] });
      setDrafts(previous => { const next = { ...previous }; delete next[name]; return next; });
      toast.success("Unité enregistrée pour tous les PDV");
    } catch (error: any) { toast.error("Unité non enregistrée", { description: error.message }); }
    finally { setSaving(null); }
  }
  return <details className="mb-4 rounded-lg border p-3">
    <summary className="cursor-pointer text-sm font-medium">Unités des ingrédients</summary>
    <p className="my-3 text-xs text-muted-foreground">Réglages administrateur communs à tous les PDV pour les nouvelles fiches. Les anciennes quantités et unités restent inchangées.</p>
    <div className="grid gap-3 sm:grid-cols-2">
      {INGREDIENT_CONTROLS[fiche].map(name => <div key={name} className="space-y-1">
        <span className="text-xs font-medium">{name}</span>
        <div className="flex gap-2">
          <Select value={drafts[name] ?? ingredientUnit(settings, fiche, name)} onValueChange={unit => setDrafts(previous => ({ ...previous, [name]: unit }))} disabled={saving !== null}>
            <SelectTrigger aria-label={`Unité de ${name}`}><SelectValue /></SelectTrigger>
            <SelectContent>{INGREDIENT_UNITS.map(unit => <SelectItem key={unit} value={unit}>{unit}</SelectItem>)}</SelectContent>
          </Select>
          <Button type="button" variant="outline" disabled={saving !== null || drafts[name] === undefined} aria-label={`Enregistrer l’unité de ${name}`} onClick={() => save(name)}>{saving === name ? "…" : "Enregistrer"}</Button>
        </div>
      </div>)}
    </div>
  </details>;
}