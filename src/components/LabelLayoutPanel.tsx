import { useMemo, useState } from "react";
import { format } from "date-fns";
import { ArrowDown, ArrowLeft, ArrowRight, ArrowUp, RotateCcw, Save, TestTube2 } from "lucide-react";
import { applyLabelLayout, defaultLabelLayout, getLabelLines, labelFonts, saveLabelLayout, uploadLabelLogo, type LabelLayout, type LabelNumericSetting } from "@/lib/labelLayout";
import { renderLabelTemplate, type LabelFields, type LabelMode } from "@/lib/labelPrinting";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { toast } from "sonner";

type Props = { layout: LabelLayout; onChange: (l: LabelLayout) => void; userId?: string; category?: string; productKey?: string; saveBlocked?: string; fields: LabelFields; template: string; mode: LabelMode; busy: boolean; canTest: boolean; onTest: () => void; onSaveProduct?: () => Promise<boolean> };

const groups: { title: string; items: [LabelNumericSetting, string, number][] }[] = [
  { title: "Dimensions (mm)", items: [["width", "Largeur", 1], ["height", "Hauteur", 1]] },
  { title: "Position (mm)", items: [["offsetX", "Horizontale X", 0.5], ["offsetY", "Verticale Y", 0.5]] },
  { title: "Texte", items: [["fontSize", "Taille caractères (pt)", 0.5], ["lineSpacing", "Espacement lignes (mm)", 0.5], ["scale", "Échelle (%)", 5]] },
  { title: "Marges (mm)", items: [["marginTop", "Haut", 0.5], ["marginBottom", "Bas", 0.5], ["marginLeft", "Gauche", 0.5], ["marginRight", "Droite", 0.5]] },
];

export function LabelLayoutPanel({ layout, onChange, userId, category, productKey, saveBlocked, fields, template, mode, busy, canTest, onTest, onSaveProduct }: Props) {
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);
  async function addLogo(file?: File) {
    if (!file || !userId) return;
    setUploading(true);
    try { onChange({ ...layout, ...await uploadLabelLogo(userId, file) }); }
    catch (e) { toast.error("Logo non ajouté", { description: e instanceof Error ? e.message : String(e) }); }
    finally { setUploading(false); }
  }
  const preview = useMemo(() => {
    const today = format(new Date(), "yyyy-MM-dd");
    const sample: LabelFields = { ...fields, nom: fields.nom || "Nom du produit", production: fields.production || today, dlc: fields.dlc || today, lot: fields.lot || "LOT", tracabilite: fields.tracabilite || `${today.slice(8,10)}${today.slice(5,7)}/XX`, ...(fields.preparation ? { collaborateur: fields.collaborateur || "Nom du collaborateur", heure: fields.heure || "00:00" } : {}) };
    try { return applyLabelLayout(renderLabelTemplate(template, sample, "html", true), layout); }
    catch (e) { return `<p style="font-family:sans-serif;color:#b91c1c">${e instanceof Error ? e.message : "Aperçu indisponible"}</p>`; }
  }, [fields, template, layout]);
  // Fit preview into ~300px wide box (1mm ≈ 3.78px)
  const px = 3.78;
  const fit = Math.min(1, 300 / (layout.width * px));
  const lines = getLabelLines(preview);
  function moveLine(id: string, x: number, y: number) {
    onChange({ ...layout, linePositions: { ...layout.linePositions, [id]: { x: Math.max(-300, Math.min(300, x)), y: Math.max(-300, Math.min(300, y)) } } });
  }
  function styleLine(id: string, patch: { fontFamily?: string; fontSize?: number }) {
    onChange({ ...layout, lineStyles: { ...layout.lineStyles, [id]: { ...layout.lineStyles?.[id], ...patch } } });
  }

  async function save() {
    if (!userId) return;
    setSaving(true);
    try {
      if (onSaveProduct && !await onSaveProduct()) return;
      await saveLabelLayout(userId, layout, category, productKey);
      toast.success(productKey ? "Réglages enregistrés pour ce produit uniquement" : category ? `Réglages enregistrés pour la catégorie ${category}` : "Réglages enregistrés pour les prochaines impressions");
    }
    catch (e) { toast.error("Réglages non enregistrés", { description: e instanceof Error ? e.message : String(e) }); }
    finally { setSaving(false); }
  }

  return <details className="border-t pt-3" open>
    <summary className="cursor-pointer text-sm font-medium">Réglage de l’étiquette</summary>
    <div className="grid gap-4 pt-3 md:grid-cols-2">
      <div className="space-y-3">
        {mode === "html" && <div className="space-y-3 rounded-md border p-3">
          <p className="text-sm font-semibold">Informations visibles</p>
          <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={layout.showProduction !== false} disabled={busy || saving || uploading} onChange={e => onChange({ ...layout, showProduction: e.target.checked })} />Afficher la date de production</label>
          <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={layout.showDlc !== false} disabled={busy || saving || uploading} onChange={e => onChange({ ...layout, showDlc: e.target.checked })} />Afficher la DLC</label>
          <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={layout.showLot !== false} disabled={busy || saving || uploading} onChange={e => onChange({ ...layout, showLot: e.target.checked })} />Afficher le lot</label>
          <p className="text-xs text-muted-foreground">Masquer ne supprime pas les données du produit. Enregistrez vos réglages pour conserver ce choix.</p>
          <div className="space-y-1"><Label htmlFor="label-logo">Ajouter un logo</Label><Input id="label-logo" type="file" accept="image/png,image/jpeg,image/webp" disabled={busy || saving || uploading || !userId} onChange={e => { void addLogo(e.target.files?.[0]); e.target.value = ""; }} /><p className="text-xs text-muted-foreground">PNG, JPEG ou WebP, 1 Mo maximum. Le logo est partagé avec les appareils du PDV.</p></div>
          {uploading && <p role="status" className="text-sm">Ajout du logo…</p>}
          {layout.logoPath && <div className="space-y-2"><Label htmlFor="label-logo-width">Largeur du logo (mm)</Label><Input id="label-logo-width" type="number" min={1} max={100} value={layout.logoWidth ?? 20} disabled={busy || saving || uploading} onChange={e => { const value = Number(e.target.value); if (Number.isFinite(value)) onChange({ ...layout, logoWidth: Math.max(1, Math.min(100, value)) }); }} /><Button type="button" size="sm" variant="outline" disabled={busy || saving || uploading} onClick={() => onChange({ ...layout, logoPath: undefined, logoDataUrl: undefined })}>Retirer le logo</Button></div>}
        </div>}
        {mode === "html" && <div className="space-y-2">
          <p className="text-sm font-semibold">Déplacer chaque ligne</p>
          <p className="text-xs text-muted-foreground">Les flèches déplacent uniquement la ligne choisie de 1 mm. X : gauche/droite ; Y : haut/bas. Enregistrez vos réglages pour les conserver.</p>
          {lines.map(({ id, text }, index) => {
            const p = layout.linePositions?.[id] ?? { x: 0, y: 0 };
            const name = `Ligne ${index + 1}`;
            return <div key={id} className="rounded-md border p-2 space-y-2" role="group" aria-label={`${name} : ${text}`}>
              <p className="text-xs font-medium break-words">{text}</p>
              {id !== "logo" && <div className="grid grid-cols-2 gap-2">
                <div><Label htmlFor={`line-${id}-font`} className="text-xs">{name} — Police</Label><select id={`line-${id}-font`} className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm" value={layout.lineStyles?.[id]?.fontFamily ?? ""} disabled={busy || saving} onChange={e => styleLine(id, { fontFamily: e.target.value || undefined })}><option value="">Par défaut (Arial)</option>{labelFonts.map(font => <option key={font} value={font}>{font}</option>)}</select></div>
                <div><Label htmlFor={`line-${id}-size`} className="text-xs">{name} — Taille (pt)</Label><Input id={`line-${id}-size`} type="number" min={4} max={72} step={0.5} placeholder="Par défaut" value={layout.lineStyles?.[id]?.fontSize ?? ""} disabled={busy || saving} onChange={e => { const value = Number(e.target.value); if (e.target.value === "") styleLine(id, { fontSize: undefined }); else if (Number.isFinite(value)) styleLine(id, { fontSize: Math.max(4, Math.min(72, value)) }); }} /></div>
              </div>}
              <div className="flex flex-wrap items-center gap-1">
                {([['Gauche', ArrowLeft, -1, 0], ['Droite', ArrowRight, 1, 0], ['Haut', ArrowUp, 0, -1], ['Bas', ArrowDown, 0, 1]] as const).map(([direction, Icon, dx, dy]) => <Button key={direction} type="button" variant="outline" size="icon" aria-label={`${name} — ${direction}`} disabled={busy || saving} onClick={() => moveLine(id, p.x + dx, p.y + dy)}><Icon className="h-4 w-4" /></Button>)}
                <Button type="button" variant="ghost" size="icon" aria-label={`${name} — Réinitialiser`} disabled={busy || saving} onClick={() => moveLine(id, 0, 0)}><RotateCcw className="h-4 w-4" /></Button>
              </div>
              <div className="grid grid-cols-2 gap-2">{(['x', 'y'] as const).map(axis => <div key={axis}><Label htmlFor={`line-${id}-${axis}`} className="text-xs">{name} — {axis.toUpperCase()} (mm)</Label><Input id={`line-${id}-${axis}`} type="number" min={-300} max={300} step={1} value={p[axis]} disabled={busy || saving} onChange={e => { const value = Number(e.target.value); if (Number.isFinite(value)) moveLine(id, axis === 'x' ? value : p.x, axis === 'y' ? value : p.y); }} /></div>)}</div>
            </div>;
          })}
        </div>}
        {groups.map(g => <div key={g.title}><p className="text-xs font-semibold text-muted-foreground mb-1">{g.title}</p>
          <div className="grid grid-cols-2 gap-2">{g.items.map(([key, label, step]) => <div key={key} className="space-y-1">
            <Label htmlFor={`layout-${key}`} className="text-xs">{label}</Label>
            <Input id={`layout-${key}`} type="number" step={step} value={layout[key]} disabled={busy} onChange={e => { const v = Number(e.target.value); if (Number.isFinite(v)) onChange({ ...layout, [key]: v }); }} />
          </div>)}</div></div>)}
        <div className="flex flex-wrap gap-2">
          <Button size="sm" onClick={save} disabled={busy || saving || uploading || !userId || !!saveBlocked}><Save className="h-4 w-4 mr-1" />Enregistrer pour le PDV</Button>
          <Button size="sm" variant="ghost" onClick={() => onChange(defaultLabelLayout)} disabled={busy || uploading}><RotateCcw className="h-4 w-4 mr-1" />Valeurs par défaut</Button>
        </div>
        {saveBlocked ? <p role="status" className="text-xs text-muted-foreground">{saveBlocked}</p> : productKey && <p className="text-xs text-muted-foreground">Ces réglages sont propres à ce produit : les autres produits ne sont pas modifiés.</p>}
      </div>
      <div className="space-y-2 order-first md:order-none sticky top-0 z-10 self-start bg-background pb-2 shadow-sm md:shadow-none">
        <p className="text-xs font-semibold text-muted-foreground">Aperçu en temps réel</p>
        <div className="rounded border bg-muted/40 p-2 flex justify-center overflow-hidden">
          <div style={{ width: layout.width * px * fit, height: layout.height * px * fit }} className="bg-white shadow">
            <iframe title="Aperçu de l’étiquette" srcDoc={preview} sandbox="" style={{ width: layout.width * px, height: layout.height * px, transform: `scale(${fit})`, transformOrigin: "top left", border: 0 }} />
          </div>
        </div>
        {mode === "dpl" && <p className="text-xs text-muted-foreground">En mode DPL, ces réglages ne s’appliquent pas : vos commandes Datamax sont envoyées telles quelles.</p>}
        <Button size="sm" variant="outline" onClick={onTest} disabled={busy || uploading || !canTest}><TestTube2 className="h-4 w-4 mr-1" />Tester l’impression</Button>
        {!canTest && <p className="text-xs text-muted-foreground">Connectez QZ Tray et choisissez une imprimante pour tester.</p>}
      </div>
    </div>
  </details>;
}

export function LabelPreview({ layout, fields, template }: { layout: Props["layout"]; fields: LabelFields; template: string }) {
  const preview = useMemo(() => {
    try { return applyLabelLayout(renderLabelTemplate(template, fields, "html", true), layout); }
    catch (e) { return `<p style="font-family:sans-serif;color:#b91c1c">${e instanceof Error ? e.message : "Aperçu indisponible"}</p>`; }
  }, [fields, template, layout]);
  const px = 3.78;
  const fit = Math.min(1, 300 / (layout.width * px));
  return <div className="space-y-2">
    <p className="text-xs font-semibold text-muted-foreground">Aperçu de l’étiquette</p>
    <div className="rounded border bg-muted/40 p-2 flex justify-center overflow-hidden">
      <div style={{ width: layout.width * px * fit, height: layout.height * px * fit }} className="bg-white shadow">
        <iframe title="Étiquette à imprimer" srcDoc={preview} sandbox="" style={{ width: layout.width * px, height: layout.height * px, transform: `scale(${fit})`, transformOrigin: "top left", border: 0 }} />
      </div>
    </div>
  </div>;
}
