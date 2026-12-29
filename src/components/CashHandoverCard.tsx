import { CashCountSettings } from "@/components/CashCountSettings";
import { useCashCountOptions, numberedCountLabel, validateNumberedCashHandover } from "@/lib/cashCountOptions";
import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ArrowDownToLine, ArrowUpFromLine, Check, ChevronDown, ChevronUp, Plus, Trash2, Vault, Wallet, Sunrise, Sun, Moon } from "lucide-react";
import { toast } from "sonner";
import { useAuth } from "@/contexts/AuthContext";
import { useManagers } from "@/lib/roster";
import { localHandoverDateTime } from "@/lib/pdvHandovers";
import { CASH_DENOMINATIONS, cashAmount, cashCountLabel, cashHandoverTotals, emptyCashCounts, loadCashHandovers, saveCashHandover, validateCashHandover, cashRegisterLabel, type CashCountType, type CashHandoverInput } from "@/lib/cashHandovers";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { TillCashierSettings } from "@/components/TillCashierSettings";
import { useTillCashiers, loadTillHandovers, saveTillHandover, validateTillHandover, tillHandoverTotals, TILL_PERIODS, tillPeriodLabel, tillLegacyCountType, type TillPeriod, type TillHandoverInput, type TillHandover } from "@/lib/tillHandovers";
import { Select, SelectTrigger, SelectValue, SelectContent, SelectItem } from "@/components/ui/select";
import { HandoverManagerInput } from "@/components/HandoverManagerInput";
const money = (n: number) => `${Number.isFinite(n) ? n.toLocaleString("fr-MA", { minimumFractionDigits: 2, maximumFractionDigits: 2 }) : "—"} DH`;
const dateFormat = new Intl.DateTimeFormat("fr-FR", { dateStyle: "short", timeStyle: "short" });
export function CashHandoverCard({ mode = "cash", accessToken }: { mode?: "cash" | "till"; accessToken?: string } = {}) {
  const isTill = mode === "till";
  const scope = isTill ? "till-handovers" : "cash-handovers";
  const subject = isTill ? "de la caisse" : "du coffre";
  const object = isTill ? "la caisse" : "le coffre";
  const fundLabel = isTill ? "Fond de caisse" : "Total fond de roulement";
  const choiceLabel = isTill ? "Matin, Intermédiaire ou Soir" : "un comptage";
  const [period, setPeriod] = useState<TillPeriod | null>(null);
  const Icon = isTill ? Wallet : Vault;
  const { pdvId, user, role } = useAuth();
  const managers = useManagers();
  const countOptions = useCashCountOptions(true, mode);
  const [countNumber, setCountNumber] = useState<number | null>(null);
  const cashiers = useTillCashiers(isTill);
  const [cashierId, setCashierId] = useState("");
  const client = useQueryClient();
  const [page, setPage] = useState(0);
  const [showHistory, setShowHistory] = useState(false);
  const [historyDay, setHistoryDay] = useState("");
  const [open, setOpen] = useState(false);
  const [countType, setCountType] = useState<CashCountType | null>(null);
  const [incoming, setIncoming] = useState("");
  const [at, setAt] = useState(localHandoverDateTime);
  const [counts, setCounts] = useState<Record<string, string>>({});
  const [large, setLarge] = useState("");
  const [petitPot, setPetitPot] = useState("");
  const [credits, setCredits] = useState<{ designation: string; amount: string; recipient: string }[]>([]);
  const [error, setError] = useState<string | null>(null);
  const canSave = Boolean(user) && ["admin", "regional_admin", "manager", "operator"].includes(role ?? "");
  const query = useQuery({ queryKey: [scope, pdvId, "history", historyDay, page], queryFn: () => isTill ? loadTillHandovers(pdvId!, page, historyDay || undefined) : accessToken ? loadCashHandovers(pdvId!, page, historyDay || undefined, accessToken) : loadCashHandovers(pdvId!, page, historyDay || undefined), enabled: !!pdvId });
  const input: CashHandoverInput = { count_number: countNumber, count_type: countType, cash_register: null, incoming_manager: incoming, occurred_at: at,
    denominations_in_dirhams: true, denominations: { ...emptyCashCounts(), ...Object.fromEntries(Object.entries(counts).map(([k,v]) => [k, cashAmount(v)])) },
    large_notes_amount: cashAmount(large), credits: credits.map((c) => ({ designation: c.designation, recipient: c.recipient, amount: cashAmount(c.amount) })) };
  const tillInput: TillHandoverInput = { ...input, period, petit_pot_amount: cashAmount(petitPot) };
  const selectedLabel = countOptions.rows.find(row => row.number === countNumber)?.label || numberedCountLabel(countNumber, countType);
  const totals = isTill ? tillHandoverTotals(tillInput) : cashHandoverTotals(input);
  const reset = () => { setOpen(false); setCountType(null); setCountNumber(null); setPeriod(null); setIncoming(""); setCashierId(""); setAt(localHandoverDateTime()); setCounts({}); setLarge(""); setPetitPot(""); setCredits([]); setError(null); };
  const save = useMutation({ mutationFn: () => isTill ? (() => { if (!countOptions.rows.some(row => row.active && row.number === countNumber)) throw new Error("Choisissez un choix disponible."); return saveTillHandover(pdvId!, user!.id, tillInput, cashierId, cashiers.rows); })() : (() => { const invalid = validateNumberedCashHandover(input, countOptions.rows); if(invalid) throw new Error(invalid); return accessToken ? saveCashHandover(pdvId!, user!.id, input, accessToken) : saveCashHandover(pdvId!, user!.id, input); })(), onSuccess: async () => {
    reset(); setPage(0); await client.invalidateQueries({ queryKey: [scope, pdvId] }); toast.success(`Passation ${subject} enregistrée.`);
  }, onError: (cause) => setError(cause instanceof Error ? cause.message : `La passation ${subject} n’a pas pu être enregistrée. Réessayez.`) });
  const submit = () => { const invalid = isTill ? validateTillHandover(tillInput, cashierId, cashiers.rows.filter(row => row.pdv_id === pdvId)) : validateNumberedCashHandover(input, countOptions.rows); setError(invalid); if (!invalid && !save.isPending && canSave && pdvId && user) save.mutate(); };
  return <Card className="overflow-hidden border-primary/20">
    <CardHeader className="space-y-3 bg-primary/5 p-4 sm:p-5">
      <div className="flex flex-wrap items-center justify-between gap-3"><CardTitle className="flex items-center gap-2 text-lg"><Icon className="h-5 w-5" />{isTill ? "Passation caisse" : "Passation fond de roulement"}</CardTitle>
        {canSave && <div className="w-full space-y-3 sm:w-auto">
        {<div className="grid w-full grid-cols-2 gap-3" role="group" aria-label={`Choix du comptage ${subject}`}>{countOptions.rows.filter(row => row.active).map(row => <Button key={row.number} variant="outline" aria-pressed={countNumber === row.number} className={`h-auto min-h-14 min-w-0 whitespace-normal border-2 px-2 py-3 text-base font-semibold transition-none ${countNumber === row.number ? "border-primary bg-primary text-primary-foreground ring-2 ring-primary/25 ring-offset-2 hover:bg-primary/90 hover:text-primary-foreground" : "border-primary/50 bg-background text-primary hover:bg-primary/10"}`} disabled={!pdvId || save.isPending} onClick={() => { setCountNumber(row.number); setPeriod(row.number === 2 ? "intermediate" : row.number === 3 ? "evening" : "morning"); setCountType(isTill ? row.number === 3 ? "departure" : "arrival" : row.number === 2 ? "departure" : "arrival"); setError(null); setOpen(true); }}>{row.label || numberedCountLabel(row.number)}{countNumber === row.number && <Check aria-hidden="true" />}</Button>)}</div>}</div>}</div>
    </CardHeader>
    <CardContent className="space-y-4 p-4 sm:p-5">
      {isTill && <TillCashierSettings />}
      {<><CashCountSettings mode={mode} />{countOptions.isError && <p role="alert">Impossible de charger les comptages. <Button onClick={() => void countOptions.refetch()}>Réessayer les comptages</Button></p>}</>}
      {open && <div className="space-y-4 rounded-lg border bg-background p-4">
        <fieldset disabled={save.isPending} className="space-y-4">
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="space-y-1"><Label htmlFor="cash-incoming">{isTill ? "Caissier *" : "Manager qui prend le coffre *"}</Label>{isTill ? <>
              <Select value={cashierId} onValueChange={id => { setCashierId(id); setIncoming(cashiers.rows.find(row => row.id === id)?.name ?? ""); }}><SelectTrigger id="cash-incoming" disabled={cashiers.isPending || cashiers.isError}><SelectValue placeholder="Choisir le caissier" /></SelectTrigger><SelectContent searchable>{cashiers.rows.filter(row => row.active).map(row => <SelectItem key={row.id} value={row.id}>{row.name}</SelectItem>)}</SelectContent></Select>
              {cashiers.isError ? <p role="alert">Impossible de charger les caissiers. <Button variant="outline" onClick={() => void cashiers.refetch()}>Réessayer les caissiers</Button></p> : !cashiers.isPending && !cashiers.rows.some(row => row.active) && <p className="text-sm text-muted-foreground">Aucun caissier actif : l’administrateur doit ajouter les noms pour ce PDV.</p>}
            </> : <HandoverManagerInput id="cash-incoming" value={incoming} onChange={setIncoming} managers={managers} />}</div>
            <div className="space-y-1"><Label htmlFor="cash-at">Date et heure {subject} *</Label><Input id="cash-at" type="datetime-local" value={at} onChange={(e) => setAt(e.target.value)} /></div>
          </div>
          <p role="status" className={`rounded-lg border-l-4 p-3 font-semibold ${countType === "arrival" ? "border-primary bg-primary/10 text-primary" : "border-success bg-success/10 text-foreground"}`}>{countType ? `Comptage : ${selectedLabel}` : `Choisissez ${choiceLabel}.`}</p>
          <h3 className="font-semibold">Pièces et billets</h3><p className="text-sm text-muted-foreground">Indiquez le montant en dirhams pour chaque coupure.</p>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">{isTill && <div className="space-y-2 rounded-lg border border-primary/20 bg-accent/50 p-3"><Label htmlFor="till-petit-pot">Petit pot — montant (DH)</Label><p className="text-sm text-muted-foreground">Pièces uniquement</p><Input id="till-petit-pot" inputMode="decimal" placeholder="0,00" value={petitPot} onChange={e => setPetitPot(e.target.value)} /><p className="text-sm font-semibold text-primary">{money(cashAmount(petitPot))}</p></div>}{CASH_DENOMINATIONS.map((n) => <div key={n} className="space-y-2 rounded-lg border border-primary/20 bg-accent/50 p-3"><Label htmlFor={`cash-${n}`}>Montant (DH) — {n <= 10 ? "pièces" : "billets"} de {n} DH</Label><Input id={`cash-${n}`} inputMode="decimal" placeholder="0,00" value={counts[n] ?? ""} onChange={(e) => setCounts({ ...counts, [n]: e.target.value })} /><p className="text-sm font-semibold text-primary">{money(cashAmount(counts[n] ?? ""))}</p></div>)}</div>
          <div className="space-y-1"><Label htmlFor="cash-large">Grands billets — montant total (DH)</Label><Input id="cash-large" inputMode="decimal" placeholder="0" value={large} onChange={(e) => setLarge(e.target.value)} /></div>
          <div className="flex flex-wrap items-center justify-between gap-2"><h3 className="font-semibold">Crédits</h3><Button variant="outline" onClick={() => setCredits([...credits, { designation: "", amount: "", recipient: "" }])}><Plus />Ajouter un crédit</Button></div>
          {credits.length === 0 && <p className="text-sm text-muted-foreground">Aucun crédit.</p>}
          {credits.map((credit, i) => <div key={i} className="grid gap-2 rounded-lg border p-3 sm:grid-cols-2">
            <div className="space-y-1"><Label htmlFor={`credit-name-${i}`}>Désignation du crédit {i + 1} *</Label><Input id={`credit-name-${i}`} value={credit.designation} onChange={(e) => setCredits(credits.map((c, index) => index === i ? { ...c, designation: e.target.value } : c))} /></div>
            <div className="space-y-1"><Label htmlFor={`credit-recipient-${i}`}>Personne qui a pris le crédit {i + 1} *</Label><Input id={`credit-recipient-${i}`} value={credit.recipient} onChange={(e) => setCredits(credits.map((c, index) => index === i ? { ...c, recipient: e.target.value } : c))} /></div>
            <div className="space-y-1"><Label htmlFor={`credit-amount-${i}`}>Montant du crédit {i + 1} (DH) *</Label><Input id={`credit-amount-${i}`} inputMode="decimal" value={credit.amount} onChange={(e) => setCredits(credits.map((c, index) => index === i ? { ...c, amount: e.target.value } : c))} /></div>
            <Button variant="outline" className="self-end" aria-label={`Retirer le crédit ${i + 1}`} onClick={() => setCredits(credits.filter((_, index) => index !== i))}><Trash2 /></Button>
          </div>)}
          <div className="grid gap-3 sm:grid-cols-2 font-semibold"><p className="rounded-lg bg-primary p-4 text-primary-foreground">Total espèces : {money(totals.cash)}</p><p className="rounded-lg border border-warning/40 bg-warning/15 p-4 text-foreground">Total crédits : {money(totals.credits)}</p></div>
          <p className="rounded-lg border border-success/40 bg-success/10 p-4 text-lg font-bold">{fundLabel} : {money(totals.fund)}</p>
          {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
          <div className="flex flex-wrap justify-end gap-2"><Button disabled={save.isPending || !pdvId || !countType || !incoming.trim() || (!countOptions.rows.some(row => row.active && row.number === countNumber)) || (isTill && !cashiers.rows.some(row => row.id === cashierId && row.active))} onClick={submit}>{save.isPending ? "Enregistrement…" : `Enregistrer ${object}`}</Button></div>
        </fieldset>
      </div>}
      <Button type="button" variant="outline" className="w-full justify-between" aria-expanded={showHistory} aria-controls={`${mode}-handover-history`} onClick={() => setShowHistory((current) => !current)}>{showHistory ? "Masquer l’historique" : "Afficher l’historique"}{showHistory ? <ChevronUp /> : <ChevronDown />}</Button>
      {showHistory && <div id={`${mode}-handover-history`} className="space-y-4">
      <h3 className="font-semibold">Historique {subject}</h3>
      <div className="flex flex-wrap items-end gap-2"><div className="space-y-1"><Label htmlFor="cash-history-day">Filtrer par jour</Label><Input id="cash-history-day" type="date" value={historyDay} onChange={(e) => { setHistoryDay(e.target.value); setPage(0); }} /></div>{historyDay && <Button variant="outline" onClick={() => { setHistoryDay(""); setPage(0); }}>Effacer le filtre</Button>}</div>
      {query.isPending ? <p>Chargement {subject}…</p> : query.isError ? <div role="alert"><p>Impossible de charger les passations {subject}.</p><Button variant="outline" onClick={() => void query.refetch()}>Réessayer {object}</Button></div> : query.data.length === 0 ? <p className="text-sm text-muted-foreground">Aucune passation {subject} sur cette page.</p> : query.data.map((row) => {
        const total = isTill ? tillHandoverTotals(row as TillHandover) : cashHandoverTotals(row);
        const inDirhams = row.denominations_in_dirhams;
        return <article key={row.id} className={`space-y-2 rounded-lg border border-l-4 p-3 ${row.count_type === "arrival" ? "border-l-primary bg-primary/5" : row.count_type === "departure" ? "border-l-success bg-success/5" : "bg-muted/30"}`}><p className={`inline-block rounded-md px-3 py-1 text-sm font-semibold ${row.count_type === "arrival" ? "bg-primary text-primary-foreground" : row.count_type === "departure" ? "bg-success text-success-foreground" : "bg-muted text-muted-foreground"}`}>{row.count_label || (isTill && (row as TillHandover).period ? tillPeriodLabel((row as TillHandover).period) : isTill ? cashCountLabel(row.count_type) : numberedCountLabel(row.count_number, row.count_type))}</p>{row.cash_register && <p className="ml-2 inline-block rounded-md border border-foreground/30 bg-background px-3 py-1 text-sm font-semibold">Caisse : {cashRegisterLabel(row.cash_register)}</p>}<div className="flex flex-wrap justify-between gap-2"><strong>{row.outgoing_manager?.trim() ? `${row.outgoing_manager} → ${row.incoming_manager}` : `${isTill ? "Caissier" : "Manager"} : ${row.incoming_manager}`}</strong><time className="text-sm text-muted-foreground">{dateFormat.format(new Date(row.occurred_at))}</time></div>
          <details><summary className="cursor-pointer text-sm">Voir le comptage et les crédits</summary><div className="mt-2 space-y-1 text-sm">{isTill && <p>Petit pot (pièces uniquement) : {money((row as TillHandover).petit_pot_amount ?? 0)}</p>}{CASH_DENOMINATIONS.map((n) => <p key={n}>{n <= 10 ? "Pièces" : "Billets"} de {n} DH : {inDirhams ? money(row.denominations[n]) : `${row.denominations[n]} — ${money(n * row.denominations[n])}`}</p>)}<p>Grands billets : {money(row.large_notes_amount)}</p>{row.credits.map((c,i) => <p key={i}>Crédit — {c.designation} : {money(c.amount)} · Personne : {c.recipient?.trim() || "Non renseignée (ancien crédit)"}</p>)}{row.credits.length === 0 && <p>Aucun crédit.</p>}</div></details>
          <div className="flex flex-wrap gap-4 text-sm font-semibold"><p>Total espèces : {money(total.cash)}</p><p>Total crédits : {money(total.credits)}</p></div><p className="border-t pt-2 font-bold">{fundLabel} : {money(total.fund)}</p></article>;
      })}
      {(page > 0 || query.data?.length === 20) && <div className="flex justify-end gap-2"><Button variant="outline" disabled={page === 0 || query.isFetching} onClick={() => setPage(page - 1)}>{isTill ? "Caisse précédente" : "Coffre précédent"}</Button><Button variant="outline" disabled={query.data?.length !== 20 || query.isFetching} onClick={() => setPage(page + 1)}>{isTill ? "Caisse suivante" : "Coffre suivant"}</Button></div>}
      </div>}
    </CardContent>
  </Card>;
}
