import { Fragment, useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Checkbox } from "@/components/ui/checkbox";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Combine, Send, Plus } from "lucide-react";
import { toast } from "sonner";
import { useAuth } from "@/contexts/AuthContext";
import { requireCurrentPdvId } from "@/lib/pdvStore";
import { isProductActive } from "@/lib/stockData";
import { combineStockSources, sumGroupReferenceColumn, loadCustomStockGroups, loadGroupSources, saveCustomStockGroup, type CustomStockGroup, type GroupSource } from "@/lib/customStockGroups";
import { StockColumnHeaders } from "@/components/StockColumnHeaders";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { canDisplayAdminTable } from "@/lib/adminTableVisibility";
import { useSharedCatalogRevision } from "@/hooks/useSharedCatalogRevision";

export function CustomStockGroups({ start, end, mep, previous, references, updateRef, showTotals, showRefs }: {
  start?: string; end?: string; mep: Record<string, number>; previous: Record<string, number>;
  references: Record<string, { conversion: string; unitRef: string }>; showTotals: boolean; showRefs: boolean;
  updateRef: (id: string, patch: { conversion?: string; unitRef?: string }) => void;
}) {
  const { user, hasAdminRole, pdvId } = useAuth();
  const editable = canDisplayAdminTable(user?.email, hasAdminRole);
  const sharedRevision = useSharedCatalogRevision(["stock_product_groups", "product_catalog"], pdvId);
  const [groups, setGroups] = useState<CustomStockGroup[]>([]);
  const [sources, setSources] = useState<GroupSource[]>([]);
  const [open, setOpen] = useState(false);
  const [selected, setSelected] = useState<string[]>([]);
  const [name, setName] = useState("");
  const [search, setSearch] = useState("");
  const [busy, setBusy] = useState(false);
  const [loading, setLoading] = useState(true);
  const [detail, setDetail] = useState<CustomStockGroup | null>(null);
  const [editing, setEditing] = useState<CustomStockGroup | null>(null);
  const openCreate = () => { setEditing(null); setSelected([]); setName(""); setOpen(true); };
  const openEdit = (group: CustomStockGroup) => { setEditing(group); setSelected([...group.source_ids]); setName(group.name); setOpen(true); };
  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    Promise.all([loadCustomStockGroups(), loadGroupSources(start, end)])
      .then(([nextGroups, nextSources]) => { if (!cancelled) { setGroups(nextGroups); setSources(nextSources); } })
      .catch(() => { if (!cancelled) toast.error("Impossible de charger les regroupements"); })
      .finally(() => { if (!cancelled) setLoading(false); });
    return () => { cancelled = true; };
  }, [start, end, pdvId, sharedRevision]);
  const save = async (exported: boolean) => {
    if (!editable) return;
    setBusy(true);
    try {
      if (!exported && selected.length < 2) throw new Error("Sélectionnez au moins deux produits.");
      // Individual exports need no shared unit; each retains its own identity.
      if (!exported) combineStockSources(selected, sources, {}, {}, references, editing ? references[editing.id] : undefined);
      if (!exported && !name.trim()) throw new Error("Donnez un nom au regroupement.");
      const next = exported
        ? selected.map(id => ({ id: `stock-export:${requireCurrentPdvId()}:${id}`, pdv_id: requireCurrentPdvId(), name: sources.find(row => row.id === id)?.name ?? id, source_ids: [id], exported: true }))
        : [editing
          // Same id keeps conversions, exports and recipe links attached to the group.
          ? { ...editing, name: name.trim(), source_ids: [...new Set(selected)] }
          : { id: `stock-group:${crypto.randomUUID()}`, pdv_id: requireCurrentPdvId(), name: name.trim(), source_ids: [...new Set(selected)], exported: false }];
      for (const group of next) await saveCustomStockGroup(group);
      setGroups(await loadCustomStockGroups());
      setOpen(false); setSelected([]); setName(""); setEditing(null);
      toast.success(exported ? "Produits disponibles dans Recettes et Écarts ingrédients" : editing ? "Regroupement modifié" : "Regroupement enregistré");
    } catch (error) { toast.error(error instanceof Error ? error.message : "Enregistrement impossible"); }
    finally { setBusy(false); }
  };
  const exportGroup = async (group: CustomStockGroup) => {
    if (!editable) return;
    setBusy(true);
    try { await saveCustomStockGroup({ ...group, exported: true }); setGroups(await loadCustomStockGroups()); toast.success("Regroupement disponible dans Recettes et Écarts ingrédients"); }
    catch { toast.error("Export non enregistré"); }
    finally { setBusy(false); }
  };
  const totals = groups.filter(group => group.source_ids.length > 1 && group.source_ids.every(isProductActive)).map(group => {
    try { return { group, values: combineStockSources(group.source_ids, sources, mep, previous, references, references[group.id]) }; }
    catch { return { group, values: null }; }
  });
  const fields: { label: string; key: "stockInitial" | "entrees" | "sorties" | "stockRestant" | "miseEnPlace" | "sortiesTotal" | "initialTotal" | "stockTotal" }[] = [
    { label: "Stock initial", key: "stockInitial" }, { label: "Stock initial total", key: "initialTotal" },
    { label: "Entrées", key: "entrees" }, { label: "Sorties", key: "sorties" }, { label: "Stock restant", key: "stockRestant" },
    { label: "Stock mise en place", key: "miseEnPlace" }, { label: "Sorties total", key: "sortiesTotal" }, { label: "Stock total", key: "stockTotal" },
  ];
  const referenceValue = (id: string, field: typeof fields[number]["key"], sourceIds?: string[]) => {
    const group = groups.find(row => row.id === id);
    if (!group) return "—";
    const ids = sourceIds ?? group.source_ids;
    const quantities = Object.fromEntries(ids.map(sourceId => {
      try { return [sourceId, combineStockSources([sourceId], sources, mep, previous)[field]]; }
      catch { return [sourceId, undefined]; }
    }));
    const value = sumGroupReferenceColumn(ids, quantities, references, references[group.id]);
    return value === null ? <span title="Conversion manquante ou unités Réf. différentes">—</span> : <>{value.quantity} <span className="text-xs text-muted-foreground">{value.unit}</span></>;
  };
  const cell = "p-3 text-right font-mono whitespace-nowrap";
  return <section className="border-t mt-4 py-4">
    <div className="flex flex-wrap items-center gap-2 px-4 mb-3">
      <h3 className="font-semibold mr-auto">Regroupements personnalisés</h3>
      {editable && <Button size="sm" variant="outline" onClick={openCreate}><Plus className="h-4 w-4 mr-1" /> Choisir des produits</Button>}
    </div>
    {loading ? <p className="px-4 text-sm text-muted-foreground">Chargement…</p> : <div className="overflow-auto max-h-[70vh]">
      <table className="weekly-sticky-table remaining-stock-header-table w-max min-w-full text-sm border-separate border-spacing-0"><thead className="bg-muted"><tr><th className="p-3 text-left weekly-sticky-column bg-muted border-r sticky left-0 z-20 min-w-[140px]">Produit</th><StockColumnHeaders showRefCols={showRefs} showMepCols={showTotals} /><th className="p-3">Recettes / Écarts</th></tr></thead>
        <tbody>{totals.map(({ group, values }) => <tr key={group.id} className="border-b hover:bg-muted/30"><td className="p-3 weekly-sticky-column bg-card border-r sticky left-0 z-10 min-w-[140px] max-w-[220px]"><Button variant="link" className="p-0 h-auto text-left whitespace-normal" onClick={() => setDetail(group)}>{group.name}</Button>{editable && <Button size="sm" variant="ghost" className="h-7 px-2 ml-1 text-xs" disabled={busy} aria-label={`Modifier ${group.name}`} onClick={() => openEdit(group)}>Modifier</Button>}</td><td className="p-3 text-xs">{values?.unit ?? "Unités différentes"}</td>
          {showRefs && <>
          <td className={cell}><Input aria-label={`Conversion ${group.name}`} disabled={!editable} type="number" step="any" className="w-20 h-8 text-right text-xs" value={references[group.id]?.conversion ?? ""} onChange={event => updateRef(group.id, { conversion: event.target.value })} /></td>
          <td className="p-3"><Select disabled={!editable} value={references[group.id]?.unitRef || "unset"} onValueChange={value => updateRef(group.id, { unitRef: value === "unset" ? "" : value })}><SelectTrigger aria-label={`Unité Réf. ${group.name}`} className="w-28 h-8 text-xs"><SelectValue /></SelectTrigger><SelectContent><SelectItem value="unset">—</SelectItem>{["kg", "g", "L", "ml", "pièce", "paquet", "carton", "bac", "boîte", "sachet", "bouteille", "rouleau"].map(unit => <SelectItem key={unit} value={unit}>{unit}</SelectItem>)}</SelectContent></Select></td>
          </>}
          <td className="p-3 text-xs text-primary">{values ? [...new Set(values.rows.map(row => row.category === "alimentaire" ? "Alimentaire" : row.category === "emballage" ? "Emballage" : row.category))].join(" / ") : "—"}</td>
          <td className={`${cell} text-primary font-semibold`}>{values?.stockInitial ?? "—"}</td>
          {showTotals && <td className={`${cell} text-primary`}>{values?.initialTotal ?? "—"}</td>}
          {showTotals && showRefs && <td className={cell}>{referenceValue(group.id, "initialTotal")}</td>}
          <td className={`${cell} text-success`}>{values?.entrees ?? "—"}</td>
          {showRefs && <td className={cell}>{referenceValue(group.id, "entrees")}</td>}
          <td className={`${cell} text-accent-foreground`}>{values?.sorties ?? "—"}</td>
          {showRefs && <td className={cell}>{referenceValue(group.id, "sorties")}</td>}
          <td className={`${cell} font-semibold`}>{values?.stockRestant ?? "—"}</td>
          {showRefs && <td className={cell}>{referenceValue(group.id, "stockRestant")}</td>}
          {showTotals && <>
            <td className={cell}>{values?.miseEnPlace ?? "—"}</td>
            {showRefs && <td className={cell}>{referenceValue(group.id, "miseEnPlace")}</td>}
            <td className={`${cell} font-bold`}>{values?.sortiesTotal ?? "—"}</td>
            {showRefs && <td className={cell}>{referenceValue(group.id, "sortiesTotal")}</td>}
            <td className={`${cell} text-primary font-bold`}>{values?.stockTotal ?? "—"}</td>
            {showRefs && <td className={cell}>{referenceValue(group.id, "stockTotal")}</td>}
          </>}
          <td className="p-3">{group.exported ? <span className="text-success">Disponible</span> : editable && <Button size="sm" variant="outline" disabled={busy || !values} onClick={() => exportGroup(group)}><Send className="h-4 w-4 mr-1" /> Exporter</Button>}</td>
        </tr>)}</tbody></table>
    </div>}
    <Dialog open={open} onOpenChange={setOpen}><DialogContent className="max-h-[85vh] overflow-y-auto"><DialogHeader><DialogTitle>{editing ? `Modifier — ${editing.name}` : "Choisir des produits"}</DialogTitle></DialogHeader>
      <Input aria-label="Rechercher un produit à regrouper" placeholder="Rechercher un produit…" value={search} onChange={event => setSearch(event.target.value)} />
      <div className="max-h-64 overflow-y-auto space-y-2">{sources.filter(row => isProductActive(row.id) && row.name.toLocaleLowerCase("fr").includes(search.toLocaleLowerCase("fr"))).map(row => <label key={row.id} className="flex items-center gap-2 text-sm py-1"><Checkbox checked={selected.includes(row.id)} onCheckedChange={checked => setSelected(ids => checked ? [...ids, row.id] : ids.filter(id => id !== row.id))} /><span className="min-w-0 break-words flex-1">{row.name}</span><span className="text-muted-foreground text-right">{row.unit}{references[row.id]?.unitRef && <span className="block text-xs">Réf. : {references[row.id].unitRef}</span>}</span></label>)}</div>
      <Input aria-label="Nom du regroupement" placeholder="Nom du regroupement" value={name} onChange={event => setName(event.target.value)} />
      <div className="flex flex-wrap gap-2"><Button disabled={busy || selected.length < 2} onClick={() => save(false)}><Combine className="h-4 w-4 mr-1" /> {editing ? "Enregistrer" : "Fusionner"} ({selected.length})</Button>{!editing && <Button variant="outline" disabled={busy || !selected.length} onClick={() => save(true)}><Send className="h-4 w-4 mr-1" /> Exporter vers Recettes / Écarts</Button>}</div>
    </DialogContent></Dialog>
    <Dialog open={!!detail} onOpenChange={value => { if (!value) setDetail(null); }}><DialogContent className="max-w-6xl max-h-[85vh] overflow-y-auto"><DialogHeader><DialogTitle className="break-words pr-6">Détail — {detail?.name}</DialogTitle></DialogHeader><div className="overflow-x-auto min-w-0"><table className="w-max min-w-full text-sm whitespace-nowrap"><thead className="bg-muted"><tr><th className="p-2 text-left sticky left-0 bg-muted z-10">Source</th><th className="p-2">Unité</th><th className="p-2">Conversion</th><th className="p-2">Unité Réf.</th>{fields.map(field => <Fragment key={field.key}><th className="p-2 text-right">{field.label}</th>{field.key !== "stockInitial" && <th className="p-2 text-right">{field.label} Réf.</th>}</Fragment>)}</tr></thead><tbody>{detail?.source_ids.map(id => {
      try {
        const value = combineStockSources([id], sources, mep, previous);
        const own = references[id];
        const ref = own?.unitRef.trim() && own.conversion.trim() ? own : references[detail.id] ?? own;
        return <tr key={id} className="border-t"><td className="p-2 sticky left-0 bg-card z-10 max-w-[200px] whitespace-normal break-words">{value.rows[0].name}</td><td className="p-2">{value.unit}</td><td className="p-2 text-right font-mono">{ref?.conversion || "—"}</td><td className="p-2">{ref?.unitRef || "—"}</td>{fields.map(field => <Fragment key={field.key}><td className="p-2 text-right font-mono">{value[field.key] ?? "—"}</td>{field.key !== "stockInitial" && <td className="p-2 text-right font-mono text-muted-foreground">{referenceValue(detail.id, field.key, [id])}</td>}</Fragment>)}</tr>;
      } catch { return <tr key={id}><td colSpan={19} className="p-2">{id} — indisponible</td></tr>; }
    })}</tbody>{detail && <tfoot className="bg-muted font-semibold"><tr><td className="p-2 sticky left-0 bg-muted z-10">TOTAL</td><td colSpan={3} />{fields.map(field => <Fragment key={field.key}><td className="p-2 text-right font-mono">{totals.find(row => row.group.id === detail.id)?.values?.[field.key] ?? "—"}</td>{field.key !== "stockInitial" && <td className="p-2 text-right font-mono">{referenceValue(detail.id, field.key)}</td>}</Fragment>)}</tr></tfoot>}</table></div></DialogContent></Dialog>
  </section>;
}