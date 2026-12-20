import { useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { SHELF_LIFE_CONTROLS, saveAutocontrolShelfLife, type ShelfLifeSettings } from "@/lib/autocontrolShelfLife";
import { toast } from "sonner";

export function AutocontrolShelfLifeSettings({ settings, canEdit }: { settings: ShelfLifeSettings; canEdit: boolean }) {
  const [drafts, setDrafts] = useState<Record<string, string>>({});
  const [saving, setSaving] = useState<string | null>(null);
  const client = useQueryClient();
  async function save(key: string) {
    setSaving(key);
    try {
      const text = drafts[key];
      if (!canEdit) throw new Error("Réglage réservé à l’administrateur");
      await saveAutocontrolShelfLife(key, text === "" ? null : Number(text));
      await client.invalidateQueries({ queryKey: ["autocontrol-shelf-life"] });
      setDrafts(previous => { const next = { ...previous }; delete next[key]; return next; });
      toast.success("Durée de conservation enregistrée pour tous les PDV");
    } catch (error: any) { toast.error("Durée non enregistrée", { description: error.message }); }
    finally { setSaving(null); }
  }
  if (!canEdit) return null;
  return <details className="mb-4 rounded-lg border p-3">
    <summary className="cursor-pointer text-sm font-medium">Durées de conservation</summary>
    <p className="my-3 text-xs text-muted-foreground">DLC = date du contrôle + durée en jours. Réglages réservés à l’administrateur et communs à tous les PDV pour les prochaines fiches, sans modifier l’historique. Une case vide conserve le fonctionnement d’origine ; les pertes et casses ne sont pas concernées.</p>
    <div className="grid gap-3 sm:grid-cols-2">
      {SHELF_LIFE_CONTROLS.map(control => <div key={control.key} className="space-y-1">
        <label htmlFor={`conservation-${control.key}`} className="text-xs font-medium">{control.label} — jours</label>
        <div className="flex gap-2">
          <Input id={`conservation-${control.key}`} type="number" min={0} max={3650} step={1} value={drafts[control.key] ?? settings[control.key] ?? ""} placeholder={control.days == null ? "DLC manuelle" : `Actuellement : ${control.days}`} disabled={!canEdit || saving !== null} onChange={event => setDrafts(previous => ({ ...previous, [control.key]: event.target.value }))} />
          {canEdit && <Button type="button" variant="outline" disabled={saving !== null || drafts[control.key] === undefined} aria-label={`Enregistrer la durée ${control.label}`} onClick={() => save(control.key)}>{saving === control.key ? "…" : "Enregistrer"}</Button>}
        </div>
      </div>)}
    </div>
  </details>;
}