import { useMemo, useState } from "react";
import { format } from "date-fns";
import { RotateCcw, Save, TestTube2 } from "lucide-react";
import { applyLabelLayout, defaultLabelLayout, saveLabelLayout, type LabelLayout } from "@/lib/labelLayout";
import { renderLabelTemplate, type LabelFields, type LabelMode } from "@/lib/labelPrinting";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { toast } from "sonner";

type Props = { layout: LabelLayout; onChange: (l: LabelLayout) => void; userId?: string; fields: LabelFields; template: string; mode: LabelMode; busy: boolean; canTest: boolean; onTest: () => void };

const groups: { title: string; items: [keyof LabelLayout, string, number][] }[] = [
  { title: "Dimensions (mm)", items: [["width", "Largeur", 1], ["height", "Hauteur", 1]] },
  { title: "Position (mm)", items: [["offsetX", "Horizontale X", 0.5], ["offsetY", "Verticale Y", 0.5]] },
  { title: "Texte", items: [["fontSize", "Taille caractères (pt)", 0.5], ["lineSpacing", "Espacement lignes (mm)", 0.5], ["scale", "Échelle (%)", 5]] },
  { title: "Marges (mm)", items: [["marginTop", "Haut", 0.5], ["marginBottom", "Bas", 0.5], ["marginLeft", "Gauche", 0.5], ["marginRight", "Droite", 0.5]] },
];

export function LabelLayoutPanel({ layout, onChange, userId, fields, template, mode, busy, canTest, onTest }: Props) {
  const [saving, setSaving] = useState(false);
  const preview = useMemo(() => {
    const today = format(new Date(), "yyyy-MM-dd");
    const sample: LabelFields = { nom: fields.nom || "Nom du produit", production: fields.production || today, dlc: fields.dlc || today, lot: fields.lot || "LOT", ingredients: fields.ingredients || "Ingrédients", allergenes: fields.allergenes || "Allergènes", lignes: fields.lignes };
    try { return applyLabelLayout(renderLabelTemplate(template, sample, "html"), layout); }
    catch (e) { return `<p style="font-family:sans-serif;color:#b91c1c">${e instanceof Error ? e.message : "Aperçu indisponible"}</p>`; }
  }, [fields, template, layout]);
  // Fit preview into ~300px wide box (1mm ≈ 3.78px)
  const px = 3.78;
  const fit = Math.min(1, 300 / (layout.width * px));

  async function save() {
    if (!userId) return;
    setSaving(true);
    try { await saveLabelLayout(userId, layout); toast.success("Réglages enregistrés pour les prochaines impressions"); }
    catch (e) { toast.error("Réglages non enregistrés", { description: e instanceof Error ? e.message : String(e) }); }
    finally { setSaving(false); }
  }

  return <details className="border-t pt-3" open>
    <summary className="cursor-pointer text-sm font-medium">Réglage de l’étiquette</summary>
    <div className="grid gap-4 pt-3 md:grid-cols-2">
      <div className="space-y-3">
        {groups.map(g => <div key={g.title}><p className="text-xs font-semibold text-muted-foreground mb-1">{g.title}</p>
          <div className="grid grid-cols-2 gap-2">{g.items.map(([key, label, step]) => <div key={key} className="space-y-1">
            <Label htmlFor={`layout-${key}`} className="text-xs">{label}</Label>
            <Input id={`layout-${key}`} type="number" step={step} value={layout[key]} disabled={busy} onChange={e => { const v = Number(e.target.value); if (Number.isFinite(v)) onChange({ ...layout, [key]: v }); }} />
          </div>)}</div></div>)}
        <div className="flex flex-wrap gap-2">
          <Button size="sm" onClick={save} disabled={busy || saving || !userId}><Save className="h-4 w-4 mr-1" />Enregistrer mes réglages</Button>
          <Button size="sm" variant="ghost" onClick={() => onChange(defaultLabelLayout)} disabled={busy}><RotateCcw className="h-4 w-4 mr-1" />Valeurs par défaut</Button>
        </div>
      </div>
      <div className="space-y-2">
        <p className="text-xs font-semibold text-muted-foreground">Aperçu en temps réel</p>
        <div className="rounded border bg-muted/40 p-2 flex justify-center overflow-hidden">
          <div style={{ width: layout.width * px * fit, height: layout.height * px * fit }} className="bg-white shadow">
            <iframe title="Aperçu de l’étiquette" srcDoc={preview} sandbox="" style={{ width: layout.width * px, height: layout.height * px, transform: `scale(${fit})`, transformOrigin: "top left", border: 0 }} />
          </div>
        </div>
        {mode === "dpl" && <p className="text-xs text-muted-foreground">En mode DPL, ces réglages ne s’appliquent pas : vos commandes Datamax sont envoyées telles quelles.</p>}
        <Button size="sm" variant="outline" onClick={onTest} disabled={busy || !canTest}><TestTube2 className="h-4 w-4 mr-1" />Tester l’impression</Button>
        {!canTest && <p className="text-xs text-muted-foreground">Connectez QZ Tray et choisissez une imprimante pour tester.</p>}
      </div>
    </div>
  </details>;
}
