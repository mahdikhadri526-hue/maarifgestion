import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Plus, Trash2, Vault } from "lucide-react";
import { toast } from "sonner";
import { useAuth } from "@/contexts/AuthContext";
import { useManagers } from "@/lib/roster";
import { localHandoverDateTime } from "@/lib/pdvHandovers";
import { CASH_DENOMINATIONS, cashAmount, cashCountLabel, cashHandoverTotals, emptyCashCounts, loadCashHandovers, loadDailyCashHandovers, saveCashHandover, validateCashHandover, type CashHandoverInput, type CashCountType } from "@/lib/cashHandovers";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
const money = (n: number) => `${Number.isFinite(n) ? n.toLocaleString("fr-MA", { minimumFractionDigits: 2, maximumFractionDigits: 2 }) : "—"} DH`;
const dateFormat = new Intl.DateTimeFormat("fr-FR", { dateStyle: "short", timeStyle: "short" });
export function CashHandoverCard() {
  const { pdvId, user, role } = useAuth();
  const managers = useManagers();
  const client = useQueryClient();
  const [page, setPage] = useState(0);
  const [open, setOpen] = useState(false);
  const [incoming, setIncoming] = useState("");
  const [at, setAt] = useState(localHandoverDateTime);
  const [countType, setCountType] = useState<CashCountType>("arrival");
  const [counts, setCounts] = useState<Record<string, string>>({});
  const [large, setLarge] = useState("");
  const [credits, setCredits] = useState<{ designation: string; amount: string }[]>([]);
  const [error, setError] = useState<string | null>(null);
  const canSave = Boolean(user) && ["admin", "regional_admin", "manager"].includes(role ?? "");
  const query = useQuery({ queryKey: ["cash-handovers", pdvId, page], queryFn: () => loadCashHandovers(pdvId!, page), enabled: !!pdvId });
  const day = at.slice(0, 10);
  const daily = useQuery({ queryKey: ["cash-handovers", pdvId, "daily", day], queryFn: () => loadDailyCashHandovers(pdvId!, day), enabled: !!pdvId });
  const alreadySaved = daily.data?.includes(countType) ?? false;
  const input: CashHandoverInput = { count_type: countType, incoming_manager: incoming, occurred_at: at,
    denominations_in_dirhams: true, denominations: { ...emptyCashCounts(), ...Object.fromEntries(Object.entries(counts).map(([k,v]) => [k, cashAmount(v)])) },
    large_notes_amount: cashAmount(large), credits: credits.map((c) => ({ designation: c.designation, amount: cashAmount(c.amount) })) };
  const totals = cashHandoverTotals(input);
  const reset = () => { setOpen(false); setIncoming(""); setAt(localHandoverDateTime()); setCounts({}); setLarge(""); setCredits([]); setError(null); };
  const save = useMutation({ mutationFn: () => saveCashHandover(pdvId!, user!.id, input), onSuccess: async () => {
    reset(); setPage(0); await client.invalidateQueries({ queryKey: ["cash-handovers", pdvId] }); toast.success("Passation du coffre enregistrée.");
  }, onError: (cause) => setError(cause instanceof Error ? cause.message : "La passation du coffre n’a pas pu être enregistrée. Réessayez.") });
  const submit = () => { const invalid = alreadySaved ? "Ce comptage est déjà enregistré pour ce jour." : validateCashHandover(input); setError(invalid); if (!invalid && canSave && pdvId && user) save.mutate(); };
  return <Card className="overflow-hidden border-primary/20">
    <CardHeader className="space-y-3 bg-primary/5 p-4 sm:p-5">
      <div className="flex flex-wrap items-center justify-between gap-3"><CardTitle className="flex items-center gap-2 text-lg"><Vault className="h-5 w-5 text-primary" />Passation fond de roulement</CardTitle>
        {canSave && !open && <Button onClick={() => setOpen(true)}><Plus />Nouvelle passation du coffre</Button>}</div>
      <CardDescription>Deux comptages chaque jour : arrivée et sortie. Les espèces et les crédits restent séparés.</CardDescription>
    </CardHeader>
    <CardContent className="space-y-4 p-4 sm:p-5">
      {open && <div className="space-y-4 rounded-lg border bg-background p-4">
        <fieldset disabled={save.isPending} className="space-y-4">
          <fieldset className="space-y-2"><legend className="font-semibold">Comptage du coffre *</legend>
            <div className="flex flex-wrap gap-4">{(["arrival", "departure"] as const).map((type) => <label key={type} className="flex items-center gap-2"><input type="radio" name="cash-count-type" value={type} checked={countType === type} onChange={() => { setCountType(type); setError(null); }} />{cashCountLabel(type)}</label>)}</div>
          </fieldset>
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="space-y-1"><Label htmlFor="cash-incoming">Manager qui prend le coffre *</Label><Input id="cash-incoming" list="cash-managers" value={incoming} onChange={(e) => setIncoming(e.target.value)} /></div>
            <div className="space-y-1"><Label htmlFor="cash-at">Date et heure du coffre *</Label><Input id="cash-at" type="datetime-local" value={at} onChange={(e) => setAt(e.target.value)} /></div>
          </div>
          {daily.isPending ? <p>Vérification des comptages du jour…</p> : daily.isError ? <div role="alert"><p>Impossible de vérifier les comptages du jour.</p><Button variant="outline" onClick={() => void daily.refetch()}>Réessayer les comptages</Button></div> : <div className="flex flex-wrap gap-3 text-sm">{(["arrival", "departure"] as const).map((type) => <p key={type}>{cashCountLabel(type)} : {daily.data.includes(type) ? "Enregistré" : "À saisir"}</p>)}</div>}
          <datalist id="cash-managers">{managers.map((n) => <option key={n} value={n} />)}</datalist>
          <h3 className="font-semibold">Pièces et billets</h3><p className="text-sm text-muted-foreground">Indiquez le montant en dirhams pour chaque coupure.</p>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">{CASH_DENOMINATIONS.map((n) => <div key={n} className="space-y-1"><Label htmlFor={`cash-${n}`}>Montant (DH) — {n <= 10 ? "pièces" : "billets"} de {n} DH</Label><Input id={`cash-${n}`} inputMode="decimal" placeholder="0,00" value={counts[n] ?? ""} onChange={(e) => setCounts({ ...counts, [n]: e.target.value })} /><p className="text-xs text-muted-foreground">{money(cashAmount(counts[n] ?? ""))}</p></div>)}</div>
          <div className="space-y-1"><Label htmlFor="cash-large">Grands billets — montant total (DH)</Label><Input id="cash-large" inputMode="decimal" placeholder="0" value={large} onChange={(e) => setLarge(e.target.value)} /></div>
          <div className="flex flex-wrap items-center justify-between gap-2"><h3 className="font-semibold">Crédits</h3><Button variant="outline" onClick={() => setCredits([...credits, { designation: "", amount: "" }])}><Plus />Ajouter un crédit</Button></div>
          {credits.length === 0 && <p className="text-sm text-muted-foreground">Aucun crédit.</p>}
          {credits.map((credit, i) => <div key={i} className="grid gap-2 rounded-lg border p-3 sm:grid-cols-[1fr_10rem_auto]">
            <div className="space-y-1"><Label htmlFor={`credit-name-${i}`}>Désignation du crédit {i + 1} *</Label><Input id={`credit-name-${i}`} value={credit.designation} onChange={(e) => setCredits(credits.map((c, index) => index === i ? { ...c, designation: e.target.value } : c))} /></div>
            <div className="space-y-1"><Label htmlFor={`credit-amount-${i}`}>Montant du crédit {i + 1} (DH) *</Label><Input id={`credit-amount-${i}`} inputMode="decimal" value={credit.amount} onChange={(e) => setCredits(credits.map((c, index) => index === i ? { ...c, amount: e.target.value } : c))} /></div>
            <Button variant="outline" className="self-end" aria-label={`Retirer le crédit ${i + 1}`} onClick={() => setCredits(credits.filter((_, index) => index !== i))}><Trash2 /></Button>
          </div>)}
          <div className="flex flex-wrap gap-4 rounded-md bg-primary/5 p-3 font-semibold"><p>Total espèces : {money(totals.cash)}</p><p>Total crédits : {money(totals.credits)}</p></div>
          {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
          <div className="flex flex-wrap justify-end gap-2"><Button variant="outline" onClick={reset}>Annuler le coffre</Button><Button disabled={daily.isPending || daily.isError || alreadySaved} onClick={submit}>{save.isPending ? "Enregistrement…" : "Enregistrer le coffre"}</Button></div>
        </fieldset>
      </div>}
      <h3 className="font-semibold">Historique du coffre</h3>
      {query.isPending ? <p>Chargement du coffre…</p> : query.isError ? <div role="alert"><p>Impossible de charger les passations du coffre.</p><Button variant="outline" onClick={() => void query.refetch()}>Réessayer le coffre</Button></div> : query.data.length === 0 ? <p className="text-sm text-muted-foreground">Aucune passation du coffre sur cette page.</p> : query.data.map((row) => {
        const total = cashHandoverTotals(row);
        const inDirhams = row.denominations_in_dirhams;
        return <article key={row.id} className="space-y-2 rounded-lg border p-3"><p className="font-semibold text-primary">{cashCountLabel(row.count_type)}</p><div className="flex flex-wrap justify-between gap-2"><strong>{row.outgoing_manager?.trim() ? `${row.outgoing_manager} → ${row.incoming_manager}` : `Manager : ${row.incoming_manager}`}</strong><time className="text-sm text-muted-foreground">{dateFormat.format(new Date(row.occurred_at))}</time></div>
          <details><summary className="cursor-pointer text-sm">Voir le comptage et les crédits</summary><div className="mt-2 space-y-1 text-sm">{CASH_DENOMINATIONS.map((n) => <p key={n}>{n <= 10 ? "Pièces" : "Billets"} de {n} DH : {inDirhams ? money(row.denominations[n]) : `${row.denominations[n]} — ${money(n * row.denominations[n])}`}</p>)}<p>Grands billets : {money(row.large_notes_amount)}</p>{row.credits.map((c,i) => <p key={i}>Crédit — {c.designation} : {money(c.amount)}</p>)}{row.credits.length === 0 && <p>Aucun crédit.</p>}</div></details>
          <div className="flex flex-wrap gap-4 text-sm font-semibold"><p>Total espèces : {money(total.cash)}</p><p>Total crédits : {money(total.credits)}</p></div></article>;
      })}
      {(page > 0 || query.data?.length === 20) && <div className="flex justify-end gap-2"><Button variant="outline" disabled={page === 0 || query.isFetching} onClick={() => setPage(page - 1)}>Coffre précédent</Button><Button variant="outline" disabled={query.data?.length !== 20 || query.isFetching} onClick={() => setPage(page + 1)}>Coffre suivant</Button></div>}
    </CardContent>
  </Card>;
}
