import { useMemo, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { AlertTriangle, ArrowLeft, Loader2, Search, Settings2, Eye } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { useAuth } from "@/contexts/AuthContext";
import {
  analyzePdv,
  computeScore,
  loadScoreRules,
  saveScoreRules,
  DEFAULT_SCORE_RULES,
  rowsForRule,
  toISO,
  type Anomaly,
  type PdvScore,
  type ScoreRule,
} from "@/lib/anomalies";
import { formatDateFR } from "@/lib/utils";
import { toast } from "sonner";
import { ANOMALY_TABLES, anomalyTableId, anomalyTableLabel, type AnomalyTableId } from "@/lib/anomalyPresentation";

type Mode = "jour" | "mois" | "periode";

export function AnomalyCenter({ onBack }: { onBack: () => void }) {
  const { pdvs, isAdmin, isRegionalAdmin } = useAuth();
  const [params, setParams] = useSearchParams();
  const tableParam = params.get("anomaly_table");
  const tableFilter = ANOMALY_TABLES.some((table) => table.id === tableParam) ? tableParam as AnomalyTableId : "all";
  const selectTable = (id: AnomalyTableId | "all") => {
    setParams((previous) => {
      const next = new URLSearchParams(previous);
      if (id === "all") next.delete("anomaly_table");
      else next.set("anomaly_table", id);
      return next;
    }, { replace: true });
    setRuleFilter(null);
  };
  const [pdvId, setPdvId] = useState<string>("");
  const [mode, setMode] = useState<Mode>("jour");
  const [day, setDay] = useState(toISO(new Date()));
  const [month, setMonth] = useState(toISO(new Date()).slice(0, 7));
  const [from, setFrom] = useState(toISO(new Date()));
  const [to, setTo] = useState(toISO(new Date()));
  const [rows, setRows] = useState<Anomaly[] | null>(null);
  const [score, setScore] = useState<PdvScore | null>(null);
  const [loading, setLoading] = useState(false);
  const [search, setSearch] = useState("");
  const [sevFilter, setSevFilter] = useState<"all" | "urgent" | "attention">("all");
  const [rules, setRules] = useState<ScoreRule[]>(() => loadScoreRules());
  const [draftRules, setDraftRules] = useState<ScoreRule[]>(rules);
  const [rulesOpen, setRulesOpen] = useState(false);
  const [ruleFilter, setRuleFilter] = useState<string | null>(null);
  const [postponed, setPostponed] = useState(0);


  if (!isAdmin && !isRegionalAdmin) {
    return (
      <div className="bg-card border rounded-xl p-8 text-center">
        <h2 className="text-lg font-semibold mb-2">Accès refusé</h2>
        <p className="text-sm text-muted-foreground">
          Le Centre des anomalies est réservé à l'Admin principal et aux Admin régionaux.
        </p>
      </div>
    );
  }

  const pdvName = pdvs.find((p) => p.id === pdvId)?.name ?? "";
  const reset = () => { setRows(null); setScore(null); selectTable("all"); };

  const applyRules = () => {
    const cleaned = draftRules.map((r) => ({
      ...r,
      per: Math.max(1, Math.round(Number(r.per) || 1)),
      points: Math.max(0, Number(r.points) || 0),
    }));
    setRules(cleaned);
    saveScoreRules(cleaned);
    if (rows) setScore(computeScore(rows, postponed, cleaned));
    setRulesOpen(false);
    toast.success("Barème enregistré");
  };

  const resetRules = () => setDraftRules(DEFAULT_SCORE_RULES.map((r) => ({ ...r })));


  const run = async () => {
    if (!pdvId) {
      toast.error("Choisissez d'abord un point de vente");
      return;
    }
    let start: string, end: string;
    if (mode === "jour") {
      start = end = day;
    } else if (mode === "mois") {
      const [y, m] = month.split("-").map(Number);
      start = toISO(new Date(y, m - 1, 1));
      // On s'arrête à J-1 (la journée en cours n'est pas encore terminée).
      const yesterday = new Date();
      yesterday.setDate(yesterday.getDate() - 1);
      const monthEnd = toISO(new Date(y, m, 0));
      end = monthEnd > toISO(yesterday) ? toISO(yesterday) : monthEnd;
      if (end < start) {
        toast.error("Aucune journée terminée pour ce mois");
        return;
      }
    } else {
      if (from > to) {
        toast.error("La date de début doit précéder la date de fin");
        return;
      }
      start = from;
      end = to;
    }
    setLoading(true);
    try {
      const result = await analyzePdv(pdvId, start, end);
      setRows(result.rows);
      setPostponed(result.postponedCount);
      selectTable("all");
      setScore(computeScore(result.rows, result.postponedCount, rules));

    } catch (e: any) {
      toast.error(e?.message ?? "Erreur lors de l'analyse");
    } finally {
      setLoading(false);
    }
  };

  const tableCounts = useMemo(() => {
    const totals = Object.fromEntries(ANOMALY_TABLES.map((table) => [table.id, 0])) as Record<AnomalyTableId, number>;
    rows?.forEach((row) => { totals[anomalyTableId(row)] += 1; });
    return totals;
  }, [rows]);

  const tableRows = useMemo(() => {
    return (rows ?? []).filter((row) => tableFilter === "all" || anomalyTableId(row) === tableFilter);
  }, [rows, tableFilter]);
  const selectedTableLabel = ANOMALY_TABLES.find((table) => table.id === tableFilter)?.label ?? "Toutes les tables";

  const counts = useMemo(() => {
    const urgent = tableRows.filter((r) => r.severity === "urgent").length;
    const attention = tableRows.filter((r) => r.severity === "attention").length;
    return { urgent, attention, total: urgent + attention };
  }, [tableRows]);

  const activeRule = ruleFilter ? rules.find((r) => r.id === ruleFilter) ?? null : null;

  const filtered = useMemo(() => {
    if (!rows) return [];
    const base = activeRule ? rowsForRule(tableRows, activeRule) : tableRows;
    const q = search.trim().toLowerCase();
    return base.filter((r) => {
      if (sevFilter !== "all" && r.severity !== sevFilter) return false;
      if (!q) return true;
      return (
        r.label.toLowerCase().includes(q) ||
        (r.product ?? "").toLowerCase().includes(q) ||
        (r.details ?? "").toLowerCase().includes(q)
      );
    });
  }, [rows, tableRows, search, sevFilter, activeRule]);


  return (
    <div className="space-y-4">
      <div className="flex items-center gap-3">
        <Button variant="ghost" size="sm" onClick={onBack}>
          <ArrowLeft className="h-4 w-4 mr-1" /> Retour
        </Button>
        <h2 className="text-lg font-semibold flex items-center gap-2">
          <AlertTriangle className="h-5 w-5 text-primary" /> Centre des anomalies
        </h2>
      </div>

      <div className="bg-card border rounded-xl p-4 space-y-4">
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          <div className="space-y-1.5">
            <Label>Point de vente</Label>
            <Select value={pdvId} onValueChange={(v) => { setPdvId(v); reset(); }}>
              <SelectTrigger><SelectValue placeholder="Choisir un PDV" /></SelectTrigger>
              <SelectContent>
                {pdvs.map((p) => (
                  <SelectItem key={p.id} value={p.id}>{p.name}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className="space-y-1.5">
            <Label>Type de période</Label>
            <Tabs value={mode} onValueChange={(v) => { setMode(v as Mode); reset(); }}>
              <TabsList className="w-full">
                <TabsTrigger value="jour" className="flex-1">Jour</TabsTrigger>
                <TabsTrigger value="mois" className="flex-1">Mois</TabsTrigger>
                <TabsTrigger value="periode" className="flex-1">Période</TabsTrigger>
              </TabsList>
            </Tabs>
          </div>

          {mode === "jour" && (
            <div className="space-y-1.5">
              <Label>Jour</Label>
              <Input type="date" value={day} onChange={(e) => { setDay(e.target.value); reset(); }} />
            </div>
          )}
          {mode === "mois" && (
            <div className="space-y-1.5">
              <Label>Mois</Label>
              <Input type="month" value={month} onChange={(e) => { setMonth(e.target.value); reset(); }} />
            </div>
          )}
          {mode === "periode" && (
            <>
              <div className="space-y-1.5">
                <Label>Date début</Label>
                <Input type="date" value={from} onChange={(e) => { setFrom(e.target.value); reset(); }} />
              </div>
              <div className="space-y-1.5">
                <Label>Date fin</Label>
                <Input type="date" value={to} onChange={(e) => { setTo(e.target.value); reset(); }} />
              </div>
            </>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button onClick={run} disabled={loading || !pdvId}>
            {loading ? <Loader2 className="h-4 w-4 mr-2 animate-spin" /> : <Search className="h-4 w-4 mr-2" />}
            Analyser
          </Button>
          <Button
            variant="outline"
            onClick={() => { setDraftRules(rules.map((r) => ({ ...r }))); setRulesOpen(true); }}
          >
            <Settings2 className="h-4 w-4 mr-2" /> Barème de notation
          </Button>
          {rows && (
            <Input
              placeholder="Rechercher…"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="h-9 w-full sm:w-56 sm:ml-auto"
            />
          )}
        </div>
      </div>

      {rows && score && (
        <div className="bg-card border rounded-xl p-4 space-y-3">
          <div className="flex flex-wrap items-center gap-4">
            <div className="flex items-baseline gap-2">
              <span className="text-sm text-muted-foreground">Note du PDV</span>
              <span
                className={`text-3xl font-bold ${
                  score.score >= 8 ? "text-green-600" : score.score >= 5 ? "text-amber-500" : "text-destructive"
                }`}
              >
                {score.score.toFixed(1).replace(".", ",")}
              </span>
              <span className="text-lg text-muted-foreground">/10</span>
            </div>
            <div className="flex-1 min-w-[180px] h-2.5 rounded-full bg-muted overflow-hidden">
              <div
                className={`h-full rounded-full transition-all ${
                  score.score >= 8 ? "bg-green-500" : score.score >= 5 ? "bg-amber-500" : "bg-destructive"
                }`}
                style={{ width: `${(score.score / 10) * 100}%` }}
              />
            </div>
          </div>
          {ruleFilter && (
            <div className="flex items-center gap-2 text-xs">
              <span className="text-muted-foreground">
                Filtre actif : {rules.find((r) => r.id === ruleFilter)?.label}
              </span>
              <Button size="sm" variant="ghost" className="h-6 px-2" onClick={() => setRuleFilter(null)}>
                Tout afficher
              </Button>
            </div>
          )}
          <div className="grid gap-1 sm:grid-cols-2 lg:grid-cols-3">
            {score.lines.map((l) => (
              <div
                key={l.id}
                className={`flex items-center justify-between gap-2 text-xs rounded-lg border px-2.5 py-1.5 ${
                  ruleFilter === l.id ? "ring-2 ring-primary" : ""
                }`}
              >
                <span className="text-muted-foreground truncate">
                  {l.label} <span className="font-medium text-foreground">({l.count})</span>
                  <span className="block text-[10px] opacity-70">
                    −{l.points.toFixed(1).replace(".", ",")} / {l.per} anomalie{l.per > 1 ? "s" : ""}
                  </span>
                </span>
                <div className="flex items-center gap-1 shrink-0">
                  <span className={`font-semibold ${l.penalty > 0 ? "text-destructive" : "text-muted-foreground"}`}>
                    {l.penalty > 0 ? `−${l.penalty.toFixed(1).replace(".", ",")}` : "0"}
                  </span>
                  <Button
                    size="sm"
                    variant="ghost"
                    className="h-6 w-6 p-0"
                    title="Voir les anomalies"
                    disabled={l.id === "pep_postponed" || l.count === 0}
                    onClick={() => {
                      selectTable("all");
                      setRuleFilter(ruleFilter === l.id ? null : l.id);
                    }}
                  >
                    <Eye className="h-3.5 w-3.5" />
                  </Button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      <Dialog open={rulesOpen} onOpenChange={setRulesOpen}>
        <DialogContent className="max-w-2xl max-h-[85vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Barème de notation</DialogTitle>
          </DialogHeader>
          <p className="text-xs text-muted-foreground">
            Pour chaque type d'anomalie : nombre de points retirés par tranche d'anomalies.
          </p>
          <div className="space-y-2">
            {draftRules.map((r, i) => (
              <div key={r.id} className="grid grid-cols-[1fr_auto_auto] items-center gap-2 border rounded-lg px-2.5 py-1.5">
                <span className="text-sm">{r.label}</span>
                <div className="flex items-center gap-1">
                  <span className="text-xs text-muted-foreground">−</span>
                  <Input
                    type="number"
                    step="0.1"
                    min="0"
                    className="h-8 w-20"
                    value={r.points}
                    onChange={(e) => {
                      const v = e.target.value;
                      setDraftRules((prev) => prev.map((x, j) => (j === i ? { ...x, points: Number(v) } : x)));
                    }}
                  />
                  <span className="text-xs text-muted-foreground">pt</span>
                </div>
                <div className="flex items-center gap-1">
                  <span className="text-xs text-muted-foreground">par</span>
                  <Input
                    type="number"
                    step="1"
                    min="1"
                    className="h-8 w-20"
                    value={r.per}
                    onChange={(e) => {
                      const v = e.target.value;
                      setDraftRules((prev) => prev.map((x, j) => (j === i ? { ...x, per: Number(v) } : x)));
                    }}
                  />
                  <span className="text-xs text-muted-foreground">anomalie(s)</span>
                </div>
              </div>
            ))}
          </div>
          <DialogFooter className="gap-2">
            <Button variant="outline" onClick={resetRules}>Valeurs par défaut</Button>
            <Button onClick={applyRules}>Enregistrer</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>


      {rows && (
        <section aria-label="Anomalies par table" className="bg-card border rounded-xl p-4 space-y-3">
          <h3 className="font-semibold">Anomalies par table</h3>
          <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
            {[{ id: "all", label: "Toutes les tables", count: rows.length }, ...ANOMALY_TABLES
              .filter((table) => table.id !== "other" || tableCounts.other > 0)
              .map((table) => ({ ...table, count: tableCounts[table.id] }))].map((table) => (
              <Button key={table.id} type="button" aria-label={table.label}
                aria-pressed={tableFilter === table.id}
                variant={tableFilter === table.id ? "default" : "outline"}
                className="h-auto min-h-12 justify-between gap-3 whitespace-normal text-left"
                onClick={() => selectTable(table.id as AnomalyTableId | "all")}>
                <span>{table.label}</span>
                <span className="shrink-0 rounded-full bg-background/20 px-2 py-0.5 tabular-nums">{table.count}</span>
              </Button>
            ))}
          </div>
        </section>
      )}

      {rows && (
        <div className="grid grid-cols-3 gap-3" aria-label={`Gravité — ${selectedTableLabel}`}>
          <button
            onClick={() => setSevFilter(sevFilter === "urgent" ? "all" : "urgent")}
            className={`rounded-xl border p-3 text-left transition ${sevFilter === "urgent" ? "ring-2 ring-primary" : ""}`}
          >
            <div className="text-xs text-muted-foreground">🔴 Urgentes</div>
            <div className="text-2xl font-bold text-destructive">{counts.urgent}</div>
          </button>
          <button
            onClick={() => setSevFilter(sevFilter === "attention" ? "all" : "attention")}
            className={`rounded-xl border p-3 text-left transition ${sevFilter === "attention" ? "ring-2 ring-primary" : ""}`}
          >
            <div className="text-xs text-muted-foreground">🟠 Attention</div>
            <div className="text-2xl font-bold text-amber-500">{counts.attention}</div>
          </button>
          <button
            onClick={() => setSevFilter("all")}
            className={`rounded-xl border p-3 text-left transition ${sevFilter === "all" ? "ring-2 ring-primary" : ""}`}
          >
            <div className="text-xs text-muted-foreground">Total</div>
            <div className="text-2xl font-bold">{counts.total}</div>
          </button>
        </div>
      )}

      {rows && (
        <div className="bg-card border rounded-xl overflow-hidden">
          <div className="px-3 py-3 border-b bg-muted/40" aria-live="polite">
            <h3 className="font-semibold">{selectedTableLabel}</h3>
            <p className="text-xs text-muted-foreground mt-1">{pdvName} — {filtered.length} anomalie{filtered.length > 1 ? "s" : ""} affichée{filtered.length > 1 ? "s" : ""}</p>
          </div>
          <div className="overflow-x-auto">
            <table aria-label={`Anomalies — ${selectedTableLabel}`} className="w-full text-sm min-w-[820px]">
              <thead className="bg-muted/60">
                <tr>
                  <th className="text-left px-3 py-2 font-semibold whitespace-nowrap">Gravité</th>
                  <th className="text-left px-3 py-2 font-semibold whitespace-nowrap">Date</th>
                  <th className="text-left px-3 py-2 font-semibold whitespace-nowrap">Heure</th>
                  {tableFilter === "all" && <th className="text-left px-3 py-2 font-semibold">Table</th>}
                  <th className="text-left px-3 py-2 font-semibold">Anomalie</th>
                  <th className="text-left px-3 py-2 font-semibold">Produit / Élément</th>
                  <th className="text-left px-3 py-2 font-semibold">Détails</th>
                </tr>
              </thead>
              <tbody>
                {filtered.length === 0 && (
                  <tr>
                    <td colSpan={tableFilter === "all" ? 7 : 6} className="px-3 py-8 text-center text-muted-foreground">
                      Aucune anomalie pour cette sélection.
                    </td>
                  </tr>
                )}
                {filtered.map((a) => (
                  <tr key={a.id} className="border-t align-top">
                    <td className="px-3 py-2 whitespace-nowrap">
                      <span
                        className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-xs font-medium ${
                          a.severity === "urgent"
                            ? "bg-destructive/10 text-destructive"
                            : "bg-amber-500/10 text-amber-600"
                        }`}
                      >
                        {a.severity === "urgent" ? "🔴 Urgente" : "🟠 Attention"}
                      </span>
                    </td>
                    <td className="px-3 py-2 whitespace-nowrap">{formatDateFR(a.date)}</td>
                    <td className="px-3 py-2 whitespace-nowrap">{a.time}</td>
                    {tableFilter === "all" && <td className="px-3 py-2 font-medium">{anomalyTableLabel(a)}</td>}
                    <td className="px-3 py-2">{a.label}</td>
                    <td className="px-3 py-2 font-medium">{a.product ?? "—"}</td>
                    <td className="px-3 py-2 text-muted-foreground">{a.details ?? "—"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
