import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ArrowDownToLine, ArrowUpFromLine, Check, ChevronDown, ChevronUp, Plus, ShoppingBag, Armchair, Trash2, Vault } from "lucide-react";
import { toast } from "sonner";
import { useAuth } from "@/contexts/AuthContext";
import { useManagers } from "@/lib/roster";
import { localHandoverDateTime } from "@/lib/pdvHandovers";
import { CASH_DENOMINATIONS, cashAmount, cashCountLabel, cashHandoverTotals, emptyCashCounts, loadCashHandovers, loadDailyCashHandovers, saveCashHandover, validateCashHandover, CASH_REGISTERS, cashRegisterLabel, loadCashTwoRegisters, setCashTwoRegisters, type CashRegister, type CashCountType, type CashHandoverInput } from "@/lib/cashHandovers";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { HandoverManagerInput } from "@/components/HandoverManagerInput";
const money = (n: number) => `${Number.isFinite(n) ? n.toLocaleString("fr-MA", { minimumFractionDigits: 2, maximumFractionDigits: 2 }) : "—"} DH`;
const dateFormat = new Intl.DateTimeFormat("fr-FR", { dateStyle: "short", timeStyle: "short" });
export function CashHandoverCard() {
  const { pdvId, user, role, isAdmin } = useAuth();
  const managers = useManagers();
  const client = useQueryClient();
  const [page, setPage] = useState(0);
  const [showHistory, setShowHistory] = useState(false);
  const [historyDay, setHistoryDay] = useState("");
  const [open, setOpen] = useState(false);
  const [countType, setCountType] = useState<CashCountType | null>(null);
  const [register, setRegister] = useState<CashRegister | null>(null);
  const [incoming, setIncoming] = useState("");
  const [at, setAt] = useState(localHandoverDateTime);
  const [counts, setCounts] = useState<Record<string, string>>({});
  const [large, setLarge] = useState("");
  const [credits, setCredits] = useState<{ designation: string; amount: string; recipient: string }[]>([]);
  const [error, setError] = useState<string | null>(null);
  const canSave = Boolean(user) && ["admin", "regional_admin", "manager", "operator"].includes(role ?? "");
  const query = useQuery({ queryKey: ["cash-handovers", pdvId, "history", historyDay, page], queryFn: () => loadCashHandovers(pdvId!, page, historyDay || undefined), enabled: !!pdvId });
  const day = at.slice(0, 10);
  const option = useQuery({ queryKey: ["cash-two-registers", pdvId], queryFn: () => loadCashTwoRegisters(pdvId!), enabled: !!pdvId });
  const twoRegisters = option.data === true;
  const activeRegister = twoRegisters ? register : null;
  const needsRegister = twoRegisters && !register;
  const daily = useQuery({ queryKey: ["cash-handovers", pdvId, "daily", day, activeRegister], queryFn: () => loadDailyCashHandovers(pdvId!, day, activeRegister), enabled: !!pdvId && option.isSuccess && !needsRegister });
  const toggle = useMutation({ mutationFn: (enabled: boolean) => setCashTwoRegisters(pdvId!, enabled), onSuccess: async (_data, enabled) => {
    reset(); client.setQueryData(["cash-two-registers", pdvId], enabled); await client.invalidateQueries({ queryKey: ["cash-handovers", pdvId] });
    toast.success(enabled ? "Deux caisses activées pour ce PDV." : "Caisse unique pour ce PDV.");
  }, onError: () => toast.error("L’option n’a pas pu être enregistrée. Réessayez.") });
  const countDisabled = !pdvId || !option.isSuccess || needsRegister || daily.isFetching || daily.isPending || daily.isError;
  const alreadySaved = countType !== null && (daily.data ?? []).includes(countType);
  const input: CashHandoverInput = { count_type: countType, cash_register: activeRegister, incoming_manager: incoming, occurred_at: at,
    denominations_in_dirhams: true, denominations: { ...emptyCashCounts(), ...Object.fromEntries(Object.entries(counts).map(([k,v]) => [k, cashAmount(v)])) },
    large_notes_amount: cashAmount(large), credits: credits.map((c) => ({ designation: c.designation, recipient: c.recipient, amount: cashAmount(c.amount) })) };
  const totals = cashHandoverTotals(input);
  const reset = () => { setOpen(false); setCountType(null); setRegister(null); setIncoming(""); setAt(localHandoverDateTime()); setCounts({}); setLarge(""); setCredits([]); setError(null); };
  const save = useMutation({ mutationFn: () => saveCashHandover(pdvId!, user!.id, input, twoRegisters), onSuccess: async () => {
    reset(); setPage(0); await client.invalidateQueries({ queryKey: ["cash-handovers", pdvId] }); toast.success("Passation du coffre enregistrée.");
  }, onError: (cause) => setError(cause instanceof Error ? cause.message : "La passation du coffre n’a pas pu être enregistrée. Réessayez.") });
  const submit = () => { const invalid = alreadySaved ? "Ce comptage du coffre est déjà enregistré pour ce jour." : validateCashHandover(input, twoRegisters); setError(invalid); if (!invalid && !daily.isFetching && !daily.isError && canSave && pdvId && user) save.mutate(); };
  return <Card className="overflow-hidden border-primary/20">
    <CardHeader className="space-y-3 bg-primary/5 p-4 sm:p-5">
      <div className="flex flex-wrap items-center justify-between gap-3"><CardTitle className="flex items-center gap-2 text-lg"><Vault className="h-5 w-5" />Passation fond de roulement</CardTitle>
        {canSave && <div className="w-full space-y-3 sm:w-auto">
        {twoRegisters && <div className="grid w-full grid-cols-2 gap-3" role="group" aria-label="Choix de la caisse">
          {CASH_REGISTERS.map((key) => { const Icon = key === "emporter" ? ShoppingBag : Armchair; const active = register === key; return <Button key={key} variant="outline" aria-pressed={active} disabled={save.isPending} className={`h-14 min-w-0 border-2 px-4 text-base font-semibold transition-none ${active ? "border-foreground bg-foreground text-background shadow-md hover:bg-foreground/90 hover:text-background" : "border-foreground/40 bg-background text-foreground shadow-sm hover:bg-muted hover:text-foreground"}`} onClick={() => { setRegister(key); setCountType(null); setOpen(false); setError(null); }}><Icon aria-hidden="true" />{cashRegisterLabel(key)}{active && <Check aria-hidden="true" />}</Button>; })}
        </div>}
        <div className="grid w-full grid-cols-2 gap-3" role="group" aria-label="Choix du comptage du coffre">
          <Button variant="outline" aria-pressed={countType === "arrival"} className={`h-14 min-w-0 border-2 px-4 text-base font-semibold transition-none disabled:opacity-60 ${countType === "arrival" ? "border-primary bg-primary text-primary-foreground shadow-md ring-2 ring-primary/25 ring-offset-2 hover:bg-primary/90 hover:text-primary-foreground" : "border-primary/50 bg-background text-primary shadow-sm hover:bg-primary/10 hover:text-primary"}`} disabled={countDisabled || save.isPending || daily.data?.includes("arrival")} onClick={() => { setCountType("arrival"); setError(null); setOpen(true); }}><ArrowDownToLine aria-hidden="true" />Entrée{countType === "arrival" && <Check aria-hidden="true" />}</Button>
          <Button variant="outline" aria-pressed={countType === "departure"} className={`h-14 min-w-0 border-2 px-4 text-base font-semibold transition-none disabled:opacity-60 ${countType === "departure" ? "border-success bg-success text-success-foreground shadow-md ring-2 ring-success/25 ring-offset-2 hover:bg-success/90 hover:text-success-foreground" : "border-success/50 bg-background text-foreground shadow-sm hover:bg-success/10 hover:text-foreground"}`} disabled={countDisabled || save.isPending || daily.data?.includes("departure")} onClick={() => { setCountType("departure"); setError(null); setOpen(true); }}><ArrowUpFromLine aria-hidden="true" />Sortie{countType === "departure" && <Check aria-hidden="true" />}</Button>
        </div></div>}</div>
      <CardDescription>{twoRegisters ? "Choisissez la caisse (Emporter ou Salle), puis Entrée ou Sortie, et renseignez le nom du manager." : "Choisissez Entrée ou Sortie et renseignez le nom du manager pour enregistrer le coffre."}</CardDescription>
      {isAdmin && pdvId && <div className="flex items-center justify-between gap-3 rounded-lg border bg-background p-3"><Label htmlFor="cash-two-registers" className="text-sm">Deux caisses pour ce PDV (Emporter et Salle)</Label><Switch id="cash-two-registers" checked={twoRegisters} disabled={!option.isSuccess || toggle.isPending || save.isPending} onCheckedChange={(checked) => toggle.mutate(checked)} /></div>}
    </CardHeader>
    <CardContent className="space-y-4 p-4 sm:p-5">
      {open && <div className="space-y-4 rounded-lg border bg-background p-4">
        <fieldset disabled={save.isPending} className="space-y-4">
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="space-y-1"><Label htmlFor="cash-incoming">Manager qui prend le coffre *</Label><HandoverManagerInput id="cash-incoming" value={incoming} onChange={setIncoming} managers={managers} /></div>
            <div className="space-y-1"><Label htmlFor="cash-at">Date et heure du coffre *</Label><Input id="cash-at" type="datetime-local" value={at} onChange={(e) => setAt(e.target.value)} /></div>
          </div>
          {daily.isPending ? <p>Vérification des comptages du jour…</p> : daily.isError ? <div role="alert"><p>Impossible de vérifier les comptages du jour.</p><Button variant="outline" onClick={() => void daily.refetch()}>Réessayer les comptages</Button></div> : <div className="space-y-3">
            <p role="status" className={`rounded-lg border-l-4 p-3 font-semibold ${countType === "arrival" ? "border-primary bg-primary/10 text-primary" : "border-success bg-success/10 text-foreground"}`}>{alreadySaved ? "Ce comptage du coffre est déjà enregistré pour ce jour." : countType ? `Comptage : ${activeRegister ? `${cashRegisterLabel(activeRegister)} — ` : ""}${cashCountLabel(countType)}` : "Choisissez Entrée ou Sortie."}</p>
          </div>}
          <h3 className="font-semibold">Pièces et billets</h3><p className="text-sm text-muted-foreground">Indiquez le montant en dirhams pour chaque coupure.</p>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">{CASH_DENOMINATIONS.map((n) => <div key={n} className="space-y-2 rounded-lg border border-primary/20 bg-accent/50 p-3"><Label htmlFor={`cash-${n}`}>Montant (DH) — {n <= 10 ? "pièces" : "billets"} de {n} DH</Label><Input id={`cash-${n}`} inputMode="decimal" placeholder="0,00" value={counts[n] ?? ""} onChange={(e) => setCounts({ ...counts, [n]: e.target.value })} /><p className="text-sm font-semibold text-primary">{money(cashAmount(counts[n] ?? ""))}</p></div>)}</div>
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
          <p className="rounded-lg border border-success/40 bg-success/10 p-4 text-lg font-bold">Total fond de roulement : {money(totals.fund)}</p>
          {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
          <div className="flex flex-wrap justify-end gap-2"><Button disabled={daily.isFetching || daily.isPending || daily.isError || alreadySaved || !countType || !incoming.trim()} onClick={submit}>{save.isPending ? "Enregistrement…" : "Enregistrer le coffre"}</Button></div>
        </fieldset>
      </div>}
      <Button type="button" variant="outline" className="w-full justify-between" aria-expanded={showHistory} aria-controls="cash-handover-history" onClick={() => setShowHistory((current) => !current)}>{showHistory ? "Masquer l’historique" : "Afficher l’historique"}{showHistory ? <ChevronUp /> : <ChevronDown />}</Button>
      {showHistory && <div id="cash-handover-history" className="space-y-4">
      <h3 className="font-semibold">Historique du coffre</h3>
      <div className="flex flex-wrap items-end gap-2"><div className="space-y-1"><Label htmlFor="cash-history-day">Filtrer par jour</Label><Input id="cash-history-day" type="date" value={historyDay} onChange={(e) => { setHistoryDay(e.target.value); setPage(0); }} /></div>{historyDay && <Button variant="outline" onClick={() => { setHistoryDay(""); setPage(0); }}>Effacer le filtre</Button>}</div>
      {query.isPending ? <p>Chargement du coffre…</p> : query.isError ? <div role="alert"><p>Impossible de charger les passations du coffre.</p><Button variant="outline" onClick={() => void query.refetch()}>Réessayer le coffre</Button></div> : query.data.length === 0 ? <p className="text-sm text-muted-foreground">Aucune passation du coffre sur cette page.</p> : query.data.map((row) => {
        const total = cashHandoverTotals(row);
        const inDirhams = row.denominations_in_dirhams;
        return <article key={row.id} className={`space-y-2 rounded-lg border border-l-4 p-3 ${row.count_type === "arrival" ? "border-l-primary bg-primary/5" : row.count_type === "departure" ? "border-l-success bg-success/5" : "bg-muted/30"}`}><p className={`inline-block rounded-md px-3 py-1 text-sm font-semibold ${row.count_type === "arrival" ? "bg-primary text-primary-foreground" : row.count_type === "departure" ? "bg-success text-success-foreground" : "bg-muted text-muted-foreground"}`}>{cashCountLabel(row.count_type)}</p>{row.cash_register && <p className="ml-2 inline-block rounded-md border border-foreground/30 bg-background px-3 py-1 text-sm font-semibold">Caisse : {cashRegisterLabel(row.cash_register)}</p>}<div className="flex flex-wrap justify-between gap-2"><strong>{row.outgoing_manager?.trim() ? `${row.outgoing_manager} → ${row.incoming_manager}` : `Manager : ${row.incoming_manager}`}</strong><time className="text-sm text-muted-foreground">{dateFormat.format(new Date(row.occurred_at))}</time></div>
          <details><summary className="cursor-pointer text-sm">Voir le comptage et les crédits</summary><div className="mt-2 space-y-1 text-sm">{CASH_DENOMINATIONS.map((n) => <p key={n}>{n <= 10 ? "Pièces" : "Billets"} de {n} DH : {inDirhams ? money(row.denominations[n]) : `${row.denominations[n]} — ${money(n * row.denominations[n])}`}</p>)}<p>Grands billets : {money(row.large_notes_amount)}</p>{row.credits.map((c,i) => <p key={i}>Crédit — {c.designation} : {money(c.amount)} · Personne : {c.recipient?.trim() || "Non renseignée (ancien crédit)"}</p>)}{row.credits.length === 0 && <p>Aucun crédit.</p>}</div></details>
          <div className="flex flex-wrap gap-4 text-sm font-semibold"><p>Total espèces : {money(total.cash)}</p><p>Total crédits : {money(total.credits)}</p></div><p className="border-t pt-2 font-bold">Total fond de roulement : {money(total.fund)}</p></article>;
      })}
      {(page > 0 || query.data?.length === 20) && <div className="flex justify-end gap-2"><Button variant="outline" disabled={page === 0 || query.isFetching} onClick={() => setPage(page - 1)}>Coffre précédent</Button><Button variant="outline" disabled={query.data?.length !== 20 || query.isFetching} onClick={() => setPage(page + 1)}>Coffre suivant</Button></div>}
      </div>}
    </CardContent>
  </Card>;
}
