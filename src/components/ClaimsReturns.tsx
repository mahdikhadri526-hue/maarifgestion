import { useCallback, useEffect, useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { requireCurrentPdvId } from "@/lib/pdvStore";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { MessageSquareWarning, Plus, Printer } from "lucide-react";
import { toast } from "sonner";
import { useManagers } from "@/lib/roster";
import { formatDateFR } from "@/lib/utils";
import { printStructuredPdf } from "@/lib/printExport";
import {
  addClaim,
  CLAIM_ORIGINES,
  addClaimProduct,
  getClaimProducts,
  mergeClaimProducts,
  CLAIM_TYPES,
  ClaimEntry,
  ClaimKind,
  getClaims,
} from "@/lib/claimsData";

const todayISO = () => new Date().toISOString().slice(0, 10);
const nowHM = () =>
  `${String(new Date().getHours()).padStart(2, "0")}:${String(new Date().getMinutes()).padStart(2, "0")}`;

const emptyForm = () => ({
  entryDate: todayISO(),
  entryTime: nowHM(),
  manager: "",
  origine: "",
  claimType: "",
  produit: "",
  description: "",
  actionCorrective: "",
});

export function ClaimsReturns() {
  const [kind, setKind] = useState<ClaimKind>("reclamation");
  const [rows, setRows] = useState<ClaimEntry[]>([]);
  const [form, setForm] = useState(emptyForm());
  const [saving, setSaving] = useState(false);
  const managerOptions = useManagers();
  const isClaim = kind === "reclamation";
  const pdvId = requireCurrentPdvId();
  const queryClient = useQueryClient();
  const [addingProduct, setAddingProduct] = useState(false);
  const [newProduct, setNewProduct] = useState("");
  const productsQuery = useQuery({
    queryKey: ["claim-products", pdvId],
    queryFn: () => getClaimProducts(pdvId),
  });
  const products = useMemo(() => mergeClaimProducts(productsQuery.data ?? []), [productsQuery.data]);
  const productMutation = useMutation({
    mutationFn: (name: string) => addClaimProduct(name, pdvId),
    onSuccess: async (name) => {
      await queryClient.cancelQueries({ queryKey: ["claim-products", pdvId] });
      queryClient.setQueryData<string[]>(["claim-products", pdvId], (previous) => [...(previous ?? []), name]);
      void queryClient.invalidateQueries({ queryKey: ["claim-products", pdvId] });
      setForm((f) => ({ ...f, produit: name }));
      setNewProduct("");
      setAddingProduct(false);
      toast.success("Produit ajouté");
    },
    onError: (error: Error) => toast.error("Ajout impossible", { description: error.message }),
  });

  // Filtre par date : un jour, un mois, ou tout l'historique.
  const [dateMode, setDateMode] = useState<"all" | "day" | "month">("all");
  const [day, setDay] = useState(todayISO());
  const [month, setMonth] = useState(todayISO().slice(0, 7));

  const visibleRows = useMemo(() => {
    if (dateMode === "day") return rows.filter((r) => (r.entryDate ?? "").slice(0, 10) === day);
    if (dateMode === "month") return rows.filter((r) => (r.entryDate ?? "").slice(0, 7) === month);
    return rows;
  }, [rows, dateMode, day, month]);

  const load = useCallback(async () => {
    try {
      setRows(await getClaims(kind));
    } catch (e: any) {
      toast.error("Erreur de chargement", { description: e.message });
    }
  }, [kind]);

  useEffect(() => {
    load();
  }, [load]);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.manager) {
      toast.error("Manager obligatoire");
      return;
    }
    if (isClaim && (!form.origine || !form.claimType)) {
      toast.error("Origine et type de réclamation obligatoires");
      return;
    }
    if (!isClaim && !form.produit) {
      toast.error("Produit obligatoire");
      return;
    }
    setSaving(true);
    try {
      await addClaim({
        kind,
        entryDate: form.entryDate,
        entryTime: form.entryTime || null,
        manager: form.manager,
        origine: isClaim ? form.origine : null,
        claimType: isClaim ? form.claimType : null,
        produit: form.produit || null,
        description: form.description || null,
        actionCorrective: form.actionCorrective || null,
      });
      toast.success(isClaim ? "Réclamation enregistrée" : "Retour enregistré");
      setForm(emptyForm());
      await load();
    } catch (e: any) {
      toast.error("Erreur", { description: e.message });
    } finally {
      setSaving(false);
    }
  };

  const handlePrint = async () => {
    await printStructuredPdf({
      filename: `${isClaim ? "reclamations" : "retours"}-${todayISO()}`,
      title: isClaim ? "Registre des réclamations" : "Registre des retours",
      subtitle: formatDateFR(todayISO()),
      meta: [`Nombre de fiches : ${visibleRows.length}`],
      sections: [
        {
          title: isClaim ? "Réclamations" : "Retours",
          columns: isClaim
            ? [
                { header: "Date", dataKey: "date", width: 24 },
                { header: "Heure", dataKey: "time", width: 18 },
                { header: "Manager", dataKey: "manager" },
                { header: "Origine", dataKey: "origine" },
                { header: "Type", dataKey: "type" },
                { header: "Description", dataKey: "description" },
                { header: "Action corrective", dataKey: "action" },
              ]
            : [
                { header: "Date", dataKey: "date", width: 24 },
                { header: "Heure", dataKey: "time", width: 18 },
                { header: "Manager", dataKey: "manager" },
                { header: "Produit", dataKey: "produit" },
                { header: "Description", dataKey: "description" },
                { header: "Action corrective", dataKey: "action" },
              ],
          rows: visibleRows.map((r) => ({
            date: formatDateFR(r.entryDate),
            time: r.entryTime ?? "",
            manager: r.manager ?? "",
            origine: r.origine ?? "",
            type: r.claimType ?? "",
            produit: r.produit ?? "",
            description: r.description ?? "",
            action: r.actionCorrective ?? "",
          })),
        },
      ],
    });
  };

  return (
    <div className="bg-card rounded-xl border shadow-sm">
      <div className="flex flex-wrap items-center gap-2 p-4 border-b">
        <MessageSquareWarning className="h-5 w-5 text-primary" />
        <h2 className="text-lg font-semibold mr-auto">Réclamations & Retours</h2>
        <Select value={kind} onValueChange={(v) => setKind(v as ClaimKind)}>
          <SelectTrigger className="h-9 w-[160px]">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="reclamation">Réclamations</SelectItem>
            <SelectItem value="retour">Retours</SelectItem>
          </SelectContent>
        </Select>
        <Button variant="outline" size="sm" onClick={handlePrint}>
          <Printer className="h-4 w-4 mr-1" /> Imprimer
        </Button>
      </div>

      <div className="flex flex-wrap items-center gap-2 px-4 py-2 border-b bg-muted/20">
        <span className="text-xs font-medium text-muted-foreground">Filtrer par date</span>
        <Button size="sm" variant={dateMode === "day" ? "default" : "outline"} onClick={() => setDateMode("day")}>
          Jour
        </Button>
        <Button size="sm" variant={dateMode === "month" ? "default" : "outline"} onClick={() => setDateMode("month")}>
          Mois
        </Button>
        <Button size="sm" variant={dateMode === "all" ? "default" : "outline"} onClick={() => setDateMode("all")}>
          Tous
        </Button>
        {dateMode === "day" && (
          <Input
            type="date"
            value={day}
            onChange={(e) => setDay(e.target.value)}
            className="h-8 w-full sm:w-44"
            aria-label="Jour à afficher"
          />
        )}
        {dateMode === "month" && (
          <Input
            type="month"
            value={month}
            onChange={(e) => setMonth(e.target.value)}
            className="h-8 w-full sm:w-44"
            aria-label="Mois à afficher"
          />
        )}
        <span className="ml-auto text-xs text-muted-foreground">
          {visibleRows.length} fiche{visibleRows.length > 1 ? "s" : ""}
        </span>
      </div>

      <form onSubmit={submit} className="grid grid-cols-1 sm:grid-cols-2 gap-3 p-4 border-b">
        <div>
          <label className="text-xs font-medium text-muted-foreground">Date *</label>
          <Input
            type="date"
            value={form.entryDate}
            onChange={(e) => setForm((f) => ({ ...f, entryDate: e.target.value }))}
          />
        </div>
        <div>
          <label className="text-xs font-medium text-muted-foreground">Heure</label>
          <Input
            type="time"
            value={form.entryTime}
            onChange={(e) => setForm((f) => ({ ...f, entryTime: e.target.value }))}
          />
        </div>
        <div>
          <label className="text-xs font-medium text-muted-foreground">Manager *</label>
          <Select value={form.manager} onValueChange={(v) => setForm((f) => ({ ...f, manager: v }))}>
            <SelectTrigger><SelectValue placeholder="Choisir..." /></SelectTrigger>
            <SelectContent searchable>
              {managerOptions.map((m) => (
                <SelectItem key={m} value={m}>{m}</SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        {isClaim ? (
          <>
            <div>
              <label className="text-xs font-medium text-muted-foreground">Origine de la réclamation *</label>
              <Select value={form.origine} onValueChange={(v) => setForm((f) => ({ ...f, origine: v }))}>
                <SelectTrigger><SelectValue placeholder="Choisir..." /></SelectTrigger>
                <SelectContent>
                  {CLAIM_ORIGINES.map((o) => (
                    <SelectItem key={o} value={o}>{o}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div>
              <label className="text-xs font-medium text-muted-foreground">Type de la réclamation *</label>
              <Select value={form.claimType} onValueChange={(v) => setForm((f) => ({ ...f, claimType: v }))}>
                <SelectTrigger><SelectValue placeholder="Choisir..." /></SelectTrigger>
                <SelectContent>
                  {CLAIM_TYPES.map((t) => (
                    <SelectItem key={t} value={t}>{t}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </>
        ) : null}
        <div>
          <label className="text-xs font-medium text-muted-foreground">
            Produit {isClaim ? "" : "*"}
          </label>
          <Select value={form.produit} onValueChange={(v) => { if (v) setForm((f) => ({ ...f, produit: v })); }}>
            <SelectTrigger aria-label="Produit"><SelectValue placeholder="Choisir...">{form.produit || undefined}</SelectValue></SelectTrigger>
            <SelectContent searchable className="max-h-72">
              {products.map((p) => (
                <SelectItem key={p} value={p}>{p}</SelectItem>
              ))}
            </SelectContent>
          </Select>
          {productsQuery.isError && <p className="text-xs text-destructive mt-1">Impossible de charger les produits ajoutés. <button type="button" className="underline" onClick={() => productsQuery.refetch()}>Réessayer</button></p>}
          {!addingProduct ? (
            <Button type="button" variant="outline" size="sm" className="mt-2" onClick={() => setAddingProduct(true)}>
              <Plus className="h-4 w-4 mr-1" /> Ajouter un produit
            </Button>
          ) : (
            <div className="mt-2 space-y-2">
              <Input aria-label="Nom du nouveau produit" placeholder="Nom du nouveau produit" maxLength={120} value={newProduct}
                disabled={productMutation.isPending} onChange={(e) => setNewProduct(e.target.value)}
                onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); if (!productMutation.isPending) productMutation.mutate(newProduct); } }} />
              <div className="flex gap-2">
                <Button type="button" size="sm" disabled={productMutation.isPending} onClick={() => productMutation.mutate(newProduct)}>
                  {productMutation.isPending ? "Ajout..." : "Ajouter"}
                </Button>
                <Button type="button" variant="outline" size="sm" disabled={productMutation.isPending} onClick={() => { setAddingProduct(false); setNewProduct(""); }}>Annuler</Button>
              </div>
            </div>
          )}
        </div>
        <div className="sm:col-span-2">
          <label className="text-xs font-medium text-muted-foreground">Description</label>
          <Textarea
            rows={2}
            value={form.description}
            onChange={(e) => setForm((f) => ({ ...f, description: e.target.value }))}
          />
        </div>
        <div className="sm:col-span-2">
          <label className="text-xs font-medium text-muted-foreground">Action corrective</label>
          <Textarea
            rows={2}
            value={form.actionCorrective}
            onChange={(e) => setForm((f) => ({ ...f, actionCorrective: e.target.value }))}
          />
        </div>
        <div className="sm:col-span-2">
          <Button type="submit" disabled={saving}>
            {saving ? "Enregistrement..." : "Enregistrer"}
          </Button>
        </div>
      </form>

      <div className="overflow-x-auto">
        <table className="w-full text-xs border-collapse min-w-[800px]">
          <thead className="bg-muted/60">
            <tr>
              <th className="border p-2 w-[90px]">Date</th>
              <th className="border p-2 w-[60px]">Heure</th>
              <th className="border p-2">Manager</th>
              {isClaim && <th className="border p-2">Origine</th>}
              {isClaim && <th className="border p-2">Type</th>}
              <th className="border p-2">Produit</th>
              <th className="border p-2">Description</th>
              <th className="border p-2">Action corrective</th>
            </tr>
          </thead>
          <tbody>
            {visibleRows.length === 0 && (
              <tr>
                <td colSpan={isClaim ? 8 : 6} className="border p-4 text-center text-muted-foreground">
                  {dateMode === "all" ? "Aucune fiche enregistrée" : "Aucune fiche pour ce filtre"}
                </td>
              </tr>
            )}
            {visibleRows.map((r) => (
              <tr key={r.id}>
                <td className="border p-2 whitespace-nowrap">{formatDateFR(r.entryDate)}</td>
                <td className="border p-2 text-center">{r.entryTime ?? "—"}</td>
                <td className="border p-2">{r.manager ?? "—"}</td>
                {isClaim && <td className="border p-2">{r.origine ?? "—"}</td>}
                {isClaim && <td className="border p-2">{r.claimType ?? "—"}</td>}
                <td className="border p-2">{r.produit ?? "—"}</td>
                <td className="border p-2">{r.description ?? "—"}</td>
                <td className="border p-2">{r.actionCorrective ?? "—"}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

export default ClaimsReturns;
