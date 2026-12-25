import { NameSelect } from "@/components/ui/name-select";
import { TechVideo, isTechVideo } from "./TechMedia";
import { useCallback, useEffect, useMemo, useState } from "react";
import { AlertTriangle, Bell, CalendarClock, Camera, CheckCircle2, ClipboardList, Plus, Repeat, Wrench } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { toast } from "@/hooks/use-toast";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { useManagers } from "@/lib/roster";
import { fileToCompressedDataUrl, fmtFR, todayISO } from "@/lib/pepData";
import {
  TECH_ALERT_DAYS_BEFORE,
  TECH_EVENT_LABELS,
  TECH_PRIORITIES,
  TECH_RECURRENT_THRESHOLD,
  TECH_RECURRENT_WINDOW_DAYS,
  TECH_STATUSES,
  TECH_DISPLAY_STATUSES,
  TECH_DISPLAY_STATUS_ORDER,
  displayStatus,
  displayStatusMeta,
  isManagerRefused,
  awaitingManager,
  daysToDeadline,
  describeEvent,
  fmtDateTimeFR,
  getManagerRefusals,
  getTechEvents,
  getTechIssues,
  deleteTechIssue,
  isDeadlineSoon,
  isOverdue,
  isRecurring,
  isTechLate,
  managerValidate,
  recurringEquipments,
  techPhotos,
  techRepairPhotos,
  updateTechIssue,
  validateRepair,
  canCloseIssue,
  requiresManagerVerification,
  type TechEvent,
  type TechIssue,
  type TechStatus,
  type TechDisplayStatus,
} from "@/lib/techData";
import { ReportIssueDialog } from "./ReportIssueDialog";
import { PlanningGrid } from "@/components/hr/PlanningGrid";
import { getHolidays, getHrAgents, type HrAgent, type HrHoliday } from "@/lib/hrData";
import { canCorrectTechDeadline, isChangedDeadline } from "@/lib/techDeadline";
import { canHandlePepRepair, canHandleTechIssue, visibleInPdvTech } from "@/lib/techHandling";

const PRIO_RANK: Record<string, number> = { critique: 0, urgente: 1, normale: 2 };

type View = "dossiers" | "controle" | "historique" | "planning";

export function TechModule() {
  const { can, pdv, isAdmin, user, role } = useAuth();
  const canManage = can("manage_tech");
  const canHandleAsManager = canHandlePepRepair(role, user?.email, can("manage_pep") || can("view_pep"));
  const canCorrect = canCorrectTechDeadline(user?.email, canManage);
  const canDelete = (user?.email ?? "").toLowerCase() === "khadri1982@gmail.com";
  // Responsable technique (permission manage_tech) : vue centralisée de tous
  // les PDV. L'admin principal garde la vue du PDV sélectionné.
  const central = canManage && !isAdmin;
  // La vérification finale du manager se fait uniquement depuis l'Agenda PEP
  // (tableau « Avancement des réparations »), jamais depuis cette table.
  const [issues, setIssues] = useState<TechIssue[]>([]);
  const [refusals, setRefusals] = useState<Map<string, TechEvent[]>>(new Map());
  const [loading, setLoading] = useState(true);
  const [view, setView] = useState<View>("dossiers");
  const [filter, setFilter] = useState<TechDisplayStatus | "open" | "all">("open");
  const [pdvFilter, setPdvFilter] = useState<string>("all");
  const [reportOpen, setReportOpen] = useState(false);
  const [editing, setEditing] = useState<TechIssue | null>(null);
  const [repairing, setRepairing] = useState<TechIssue | null>(null);
  const [extending, setExtending] = useState<TechIssue | null>(null);
  const [preview, setPreview] = useState<string | null>(null);
  const today = todayISO();
  // Planning Ménage & Sécurité : établi par le responsable technique.
  const [hrAgents, setHrAgents] = useState<HrAgent[]>([]);
  const [hrHolidays, setHrHolidays] = useState<HrHoliday[]>([]);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const [list, refs] = await Promise.all([getTechIssues(central), getManagerRefusals(central)]);
      setIssues(list);
      setRefusals(refs);
    } catch (e: any) {
      toast({ title: "Erreur Suivi Technique", description: e?.message ?? String(e), variant: "destructive" });
    } finally {
      setLoading(false);
    }
  }, [central]);

  useEffect(() => { void load(); }, [load]);

  const loadPlanning = useCallback(async () => {
    try {
      const year = new Date().getFullYear();
      const [a, h] = await Promise.all([
        getHrAgents(null),
        getHolidays(`${year - 1}-01-01`, `${year + 1}-12-31`),
      ]);
      setHrAgents(a);
      setHrHolidays(h);
    } catch (e: any) {
      toast({ title: "Erreur planning", description: e?.message ?? String(e), variant: "destructive" });
    }
  }, []);

  useEffect(() => {
    if (view === "planning") void loadPlanning();
  }, [view, loadPlanning]);

  const pdvOptions = useMemo(() => {
    const m = new Map<string, string>();
    for (const i of issues) m.set(i.pdv_id, i.pdv_name ?? i.pdv_code ?? "PDV");
    return [...m.entries()].sort((a, b) => a[1].localeCompare(b[1]));
  }, [issues]);

  const scoped = useMemo(() => {
    // Les dossiers confiés au manager (processing_mode = "manager") se traitent
    // dans l'Agenda PEP, pas ici. Une fois validés et clôturés, ils réapparaissent
    // dans le Suivi Technique du PDV, partie « Dossiers clôturés ». Le responsable
    // technique (vue centralisée) conserve l'accès à tous les dossiers.
    const base = central ? issues : issues.filter(visibleInPdvTech);
    return central && pdvFilter !== "all" ? base.filter((i) => i.pdv_id === pdvFilter) : base;
  }, [issues, central, pdvFilter]);

  const recurring = useMemo(() => recurringEquipments(scoped), [scoped]);

  const visible = useMemo(() => {
    const list = scoped.filter((i) =>
      filter === "all" ? true : filter === "open" ? i.status === "a_traiter" || i.status === "en_cours" : displayStatus(i) === filter,
    );
    return [...list].sort((a, b) => {
      const sa = TECH_DISPLAY_STATUS_ORDER.indexOf(displayStatus(a)), sb = TECH_DISPLAY_STATUS_ORDER.indexOf(displayStatus(b));
      if (sa !== sb) return sa - sb;
      const pa = PRIO_RANK[a.priority] ?? 9, pb = PRIO_RANK[b.priority] ?? 9;
      if (pa !== pb) return pa - pb;
      return b.reported_at.localeCompare(a.reported_at);
    });
  }, [scoped, filter]);

  const counts = useMemo(() => {
    const c: Record<string, number> = { a_traiter: 0, en_cours: 0, repare: 0, attente_manager: 0, cloture: 0, overdue: 0, soon: 0, awaiting: 0, refused: 0 };
    for (const i of scoped) {
      c[displayStatus(i)]++;
      if (isManagerRefused(i)) c.refused++;
      if (isOverdue(i, today)) c.overdue++;
      if (isDeadlineSoon(i, today)) c.soon++;
      if (awaitingManager(i)) c.awaiting++;
    }
    return c;
  }, [scoped, today]);

  const alerts = useMemo(() => {
    const overdue = scoped.filter((i) => isOverdue(i, today));
    const soon = scoped.filter((i) => isDeadlineSoon(i, today));
    const awaiting = scoped.filter(awaitingManager);
    return { overdue, soon, awaiting };
  }, [scoped, today]);

  return (
    <div className="space-y-4">
      <div className="flex items-center gap-3 flex-wrap">
        <div className="flex items-center gap-2">
          <Wrench className="h-5 w-5 text-primary" />
          <h2 className="text-lg font-semibold">Suivi Technique</h2>
        </div>
        {central ? (
          <>
            <span className="text-xs px-2 py-0.5 rounded-full bg-primary/10 text-primary font-medium">Tous les PDV</span>
            <select value={pdvFilter} onChange={(e) => setPdvFilter(e.target.value)} className="h-8 rounded-md border bg-background px-2 text-xs">
              <option value="all">Tous les points de vente</option>
              {pdvOptions.map(([id, name]) => <option key={id} value={id}>{name}</option>)}
            </select>
          </>
        ) : (
          pdv && <span className="text-xs text-muted-foreground">PDV : {pdv.name}</span>
        )}
        <div className="ml-auto flex gap-2">
          <Button size="sm" variant="outline" onClick={() => void load()} disabled={loading}>{loading ? "Chargement…" : "Actualiser"}</Button>
          <Button size="sm" onClick={() => setReportOpen(true)}><Plus className="h-4 w-4 mr-1" />Signaler</Button>
        </div>
      </div>

      {/* Alertes automatiques */}
      {(alerts.overdue.length > 0 || alerts.soon.length > 0 || alerts.awaiting.length > 0) && (
        <div className="space-y-2">
          {alerts.overdue.length > 0 && (
            <div className="rounded-lg border border-destructive bg-destructive/10 p-3 text-sm animate-pulse-border">
              <div className="flex items-center gap-2 font-semibold text-destructive"><AlertTriangle className="h-4 w-4" />Retard : {alerts.overdue.length} intervention(s) au-delà de la deadline</div>
              <ul className="mt-1 text-xs space-y-0.5">
                {alerts.overdue.map((i) => (
                  <li key={i.id}>• {central && i.pdv_name && <span className="font-medium">[{i.pdv_name}] </span>}<b>{i.equipment}</b> — deadline {fmtFR(i.deadline!)} ({Math.abs(daysToDeadline(i, today)!)} j de retard) · Intervenant : {i.assigned_to || "non désigné"}</li>
                ))}
              </ul>
            </div>
          )}
          {alerts.soon.length > 0 && (
            <div className="rounded-lg border border-amber-500 bg-amber-500/10 p-3 text-sm">
              <div className="flex items-center gap-2 font-semibold"><Bell className="h-4 w-4 text-amber-600" />Deadline proche (≤ {TECH_ALERT_DAYS_BEFORE} j) : {alerts.soon.length} intervention(s)</div>
              <ul className="mt-1 text-xs space-y-0.5">
                {alerts.soon.map((i) => {
                  const d = daysToDeadline(i, today)!;
                  return <li key={i.id}>• {central && i.pdv_name && <span className="font-medium">[{i.pdv_name}] </span>}<b>{i.equipment}</b> — {d === 0 ? "aujourd'hui" : `dans ${d} j`} ({fmtFR(i.deadline!)}) · {i.assigned_to || "non désigné"}</li>;
                })}
              </ul>
            </div>
          )}
          {alerts.awaiting.length > 0 && (
            <div className="rounded-lg border border-primary bg-primary/10 p-3 text-sm">
              <div className="flex items-center gap-2 font-semibold"><CheckCircle2 className="h-4 w-4 text-primary" />{alerts.awaiting.length} réparation(s) en attente de la vérification du manager</div>
              <ul className="mt-1 text-xs space-y-0.5">
                {alerts.awaiting.map((i) => <li key={i.id}>• {central && i.pdv_name && <span className="font-medium">[{i.pdv_name}] </span>}<b>{i.equipment}</b> — réparé le {fmtDateTimeFR(i.tech_validated_at)} par {i.tech_validated_by}</li>)}
              </ul>
            </div>
          )}
        </div>
      )}

      <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-2">
        {TECH_DISPLAY_STATUSES.map((s) => (
          <button key={s.key} onClick={() => { setView("dossiers"); setFilter(s.key); }} className={`rounded-lg border p-3 text-left bg-card hover:bg-accent transition ${view === "dossiers" && filter === s.key ? "ring-2 ring-primary" : ""}`}>
            <div className="flex items-center gap-2 text-xs text-muted-foreground"><span className={`h-2 w-2 rounded-full ${s.dot}`} />{s.label}</div>
            <div className="text-2xl font-bold">{counts[s.key]}</div>
          </button>
        ))}
        <div className={`rounded-lg border p-3 ${counts.overdue > 0 ? "border-destructive bg-destructive/10" : "bg-card"}`}>
          <div className="flex items-center gap-2 text-xs text-muted-foreground"><AlertTriangle className="h-3 w-3" />Deadline dépassée</div>
          <div className="text-2xl font-bold">{counts.overdue}</div>
        </div>
        <div className={`rounded-lg border p-3 ${recurring.size > 0 ? "border-amber-500 bg-amber-500/10" : "bg-card"}`}>
          <div className="flex items-center gap-2 text-xs text-muted-foreground"><Repeat className="h-3 w-3" />Problèmes récurrents</div>
          <div className="text-2xl font-bold">{recurring.size}</div>
        </div>
      </div>


      {view === "planning" && (
        <PlanningGrid
          agents={hrAgents}
          holidays={hrHolidays}
          isRh
          onChanged={loadPlanning}
          showLevelToggle={false}
          techMode="only"
          techCategorySeparators
          readOnly={!canManage && !isAdmin}
          title="Planning Ménage & Sécurité"
        />
      )}

      {recurring.size > 0 && view === "dossiers" && (
        <div className="rounded-lg border border-amber-500/60 bg-card p-3 text-sm">
          <div className="flex items-center gap-2 font-semibold"><Repeat className="h-4 w-4 text-amber-600" />Problèmes récurrents détectés (≥ {TECH_RECURRENT_THRESHOLD} signalements sur {TECH_RECURRENT_WINDOW_DAYS} jours)</div>
          <ul className="mt-1 text-xs space-y-0.5">
            {[...recurring.entries()].map(([k, list]) => (
              <li key={k}>• <b>{list[0].equipment}</b> — {list.length} signalements (dernier : {fmtDateTimeFR(list.sort((a, b) => b.reported_at.localeCompare(a.reported_at))[0].reported_at)})</li>
            ))}
          </ul>
        </div>
      )}

      {view === "controle" && <ControlView issues={scoped} today={today} />}
      {view === "historique" && <GlobalHistory issues={scoped} allPdvs={central} />}

      {view === "dossiers" && (visible.length === 0 ? (
        <p className="text-sm text-muted-foreground text-center py-8">Aucun signalement.</p>
      ) : (
        <div className="space-y-2">
          {visible.map((i) => {
            const prio = TECH_PRIORITIES.find((p) => p.key === i.priority)!;
            const st = displayStatusMeta(i);
            const overdue = isOverdue(i, today);
            const soon = isDeadlineSoon(i, today);
            const dd = daysToDeadline(i, today);
            const rec = isRecurring(i, recurring);
            const canHandle = canHandleTechIssue(i, canManage, canHandleAsManager);
            return (
              <div key={i.id} className={`rounded-lg border bg-card p-3 ${overdue ? "border-destructive" : soon ? "border-amber-500" : ""} ${i.priority === "critique" && i.status !== "cloture" ? "animate-pulse-border" : ""}`}>
                <div className="flex items-start gap-2 flex-wrap">
                  <span className={`mt-1.5 h-2.5 w-2.5 rounded-full flex-shrink-0 ${st.dot}`} />
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      {central && i.pdv_name && <span className="px-2 py-0.5 rounded-full text-[11px] font-semibold bg-primary text-primary-foreground">{i.pdv_name}</span>}
                      <p className="text-sm font-semibold">{i.equipment}</p>
                      <span className={`px-2 py-0.5 rounded-full text-[11px] font-medium ${prio.className}`}>{prio.label}</span>
                      <span className="px-2 py-0.5 rounded-full text-[11px] border">{st.label}</span>
                      <span className="px-2 py-0.5 rounded-full text-[11px] border bg-muted/40">
                        Traitement : {i.processing_mode === "manager" ? `Manager${i.handler_name ? ` (${i.handler_name})` : ""}` : "Responsable technique"}
                      </span>
                      {overdue && <span className="px-2 py-0.5 rounded-full text-[11px] bg-destructive text-destructive-foreground">Deadline dépassée ({Math.abs(dd!)} j)</span>}
                      {soon && !overdue && <span className="px-2 py-0.5 rounded-full text-[11px] bg-amber-500 text-white">Deadline {dd === 0 ? "aujourd'hui" : `J-${dd}`}</span>}
                      {rec && <span className="px-2 py-0.5 rounded-full text-[11px] border border-amber-500 text-amber-700 flex items-center gap-1"><Repeat className="h-3 w-3" />Récurrent</span>}
                      {isManagerRefused(i) && <span className="px-2 py-0.5 rounded-full text-[11px] bg-destructive text-destructive-foreground animate-pulse">⛔ Refusé par le manager</span>}
                      {isTechLate(i) && <span className="px-2 py-0.5 rounded-full text-[11px] border border-destructive text-destructive">Réparé en retard</span>}
                    </div>
                    <p className="text-xs text-muted-foreground">
                      {i.location ? `${i.location} · ` : ""}Signalé le {fmtDateTimeFR(i.reported_at)} par {i.reported_by}
                    </p>
                    <p className="text-sm mt-1">{i.problem}</p>
                    <div className="text-xs text-muted-foreground mt-1 flex gap-3 flex-wrap">
                      <span>Intervenant : <b>{i.assigned_to || "—"}</b></span>
                      <span>Deadline : <b className={overdue ? "text-destructive" : ""}>{i.deadline ? fmtFR(i.deadline) : "—"}</b></span>
                      {i.taken_at && <span>Pris en charge : {fmtDateTimeFR(i.taken_at)}</span>}
                      {i.repaired_at && <span>Réparé : {fmtDateTimeFR(i.repaired_at)}</span>}
                      {i.closed_at && <span>Clôturé : {fmtDateTimeFR(i.closed_at)}</span>}
                    </div>
                    {isManagerRefused(i) && (
                      <div className="mt-2 rounded-md border border-destructive bg-destructive/10 p-2 text-xs text-destructive">
                        <div className="font-semibold">⛔ Validation refusée par le manager — le matériel ne fonctionne pas correctement.</div>
                        <div>Motif : {i.manager_comment}</div>
                        <div className="text-muted-foreground">Le dossier est renvoyé « En cours » : une nouvelle réparation doit être validée.</div>
                      </div>
                    )}
                    {(refusals.get(i.id)?.length ?? 0) > 0 && (
                      <div className="mt-2 rounded-md border border-destructive/50 bg-destructive/5 p-2 text-xs">
                        <div className="font-semibold text-destructive">⛔ {refusals.get(i.id)!.length} refus du manager</div>
                        {refusals.get(i.id)!.map((r) => (
                          <div key={r.id} className="text-muted-foreground mt-0.5">
                            {fmtDateTimeFR(r.created_at)}{r.actor_name ? ` · ${r.actor_name}` : ""}{r.details?.comment ? ` — Motif : ${r.details.comment}` : ""}
                          </div>
                        ))}
                      </div>
                    )}
                    {i.tech_notes && <p className="text-xs mt-1">🔧 {i.tech_notes}</p>}
                    {techPhotos(i).length > 0 && (
                      <div className="flex flex-wrap gap-2 mt-2">
                        {techPhotos(i).map((u, k) => (
                          <button key={k} type="button" onClick={() => setPreview(u)} className="relative">
                            {isTechVideo(u) ? <TechVideo src={u} className="h-14 w-14 rounded border object-cover" /> : <img src={u} alt={`Photo ${k + 1}`} className="h-14 w-14 rounded border object-cover" />}
                            <span className="absolute bottom-0 left-0 rounded-tr rounded-bl bg-background/85 px-1 text-[9px] font-medium text-foreground">{isTechVideo(u) ? "Vidéo" : "Photo"}</span>
                          </button>
                        ))}
                      </div>
                    )}

                    {/* Bloc contrôle après réparation */}
                    {(i.tech_validated_at || i.manager_validated_at) && (
                      <div className="mt-2 rounded-md border bg-muted/40 p-2 text-xs space-y-1">
                        {i.tech_validated_at && (
                          <div>
                            <div className="flex items-center gap-1 font-semibold"><CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" />Réparation validée par {i.tech_validated_by} le {fmtDateTimeFR(i.tech_validated_at)}{isTechLate(i) && <span className="text-destructive"> — après la deadline</span>}</div>
                            {i.action_done && <div>Action réalisée : {i.action_done}</div>}
                            {i.parts_changed && <div>Pièces changées : {i.parts_changed}</div>}
                            {(i.parts_price != null || i.service_price != null) && (
                              <div>Coûts : pièces {i.parts_price != null ? `${i.parts_price} DH` : "—"} · prestation {i.service_price != null ? `${i.service_price} DH` : "—"} · total {formatIssueTotal(i)}{i.parts_price != null || i.service_price != null ? " DH" : ""}</div>
                            )}
                            {i.tech_comment && <div>Commentaire : {i.tech_comment}</div>}
                            {techRepairPhotos(i).length > 0 && (
                              <div className="flex flex-wrap gap-2 mt-1">
                                {techRepairPhotos(i).map((u, k) => (
                                  <button key={k} type="button" onClick={() => setPreview(u)} className="relative">
                                    {isTechVideo(u) ? <TechVideo src={u} className="h-14 w-14 rounded border object-cover" /> : <img src={u} alt={`Photo réparation ${k + 1}`} className="h-14 w-14 rounded border object-cover" />}
                                    <span className="absolute bottom-0 left-0 rounded-tr rounded-bl bg-background/85 px-1 text-[9px] font-medium text-foreground">{isTechVideo(u) ? "Vidéo" : "Photo"}</span>
                                  </button>
                                ))}
                              </div>
                            )}
                          </div>
                        )}
                        {i.manager_validated_at ? (
                          <div className="flex items-center gap-1 font-semibold"><CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" />Fonctionnement vérifié par {i.manager_validated_by} le {fmtDateTimeFR(i.manager_validated_at)}{i.manager_comment ? ` — ${i.manager_comment}` : ""}</div>
                        ) : i.tech_validated_at ? (
                          <div className="text-muted-foreground">En attente de la vérification du manager.</div>
                        ) : null}
                      </div>
                    )}
                  </div>
                  <div className="flex flex-col gap-1">
                    {canHandle && i.status === "a_traiter" && <Button size="sm" onClick={() => setEditing({ ...i, status: "en_cours" })}>Prendre en charge</Button>}
                    {canHandle && i.status === "en_cours" && <Button size="sm" onClick={() => setRepairing(i)}>Valider la réparation</Button>}
                    {canCorrect && i.deadline && (
                      <Button size="sm" variant="outline" onClick={() => setExtending(i)}>
                        <CalendarClock className="h-4 w-4 mr-1" />Rectifier le deadline
                      </Button>
                    )}

                    {/* Le bouton « Suivi » est masqué : la saisie se fait via
                        « Prendre en charge », « Valider la réparation » et les
                        validations du manager. */}
                    {/* Suppression réservée au seul compte khadri1982@gmail.com (tous statuts). */}
                    {canDelete && (
                      <Button size="sm" variant="destructive" onClick={async () => {
                        if (!window.confirm(`Supprimer l'intervention « ${i.equipment} » ?`)) return;
                        try { await deleteTechIssue(i.id); toast({ title: "Intervention supprimée" }); void load(); }
                        catch (e: any) { toast({ title: "Suppression impossible", description: e?.message ?? String(e), variant: "destructive" }); }
                      }}>Supprimer</Button>
                    )}

                  </div>
                </div>
              </div>
            );
          })}
        </div>
      ))}

      <div className="flex gap-2 flex-wrap text-xs">
        <Button size="sm" variant={view === "planning" ? "default" : "outline"} onClick={() => setView(view === "planning" ? "dossiers" : "planning")}>
          <ClipboardList className="h-4 w-4 mr-1" />Planning Ménage & Sécurité
        </Button>
      </div>

      <ReportIssueDialog open={reportOpen} onClose={() => setReportOpen(false)} onReported={load} />


      {editing && <FollowUpDialog issue={editing} onClose={() => setEditing(null)} onSaved={load} />}
      {repairing && <RepairDialog issue={repairing} onClose={() => setRepairing(null)} onSaved={load} />}
      {extending && canCorrect && <CorrectDeadlineDialog issue={extending} onClose={() => setExtending(null)} onSaved={load} />}
      
      <Dialog open={!!preview} onOpenChange={(o) => !o && setPreview(null)}>
        <DialogContent className="max-w-2xl">
          <DialogHeader><DialogTitle>Photo</DialogTitle></DialogHeader>
          {preview && (isTechVideo(preview) ? <TechVideo src={preview} controls className="w-full rounded" /> : <img src={preview} alt="Photo signalement" className="w-full rounded" />)}
        </DialogContent>
      </Dialog>
    </div>
  );
}

// Coût total réparation d'une fiche : prix des pièces + prix de la prestation.
export function formatIssueTotal(i: { parts_price: number | null; service_price: number | null }): string {
  const p = i.parts_price != null ? Number(i.parts_price) : null;
  const s = i.service_price != null ? Number(i.service_price) : null;
  if (p == null && s == null) return "—";
  return `${((p ?? 0) + (s ?? 0)).toFixed(2)}`;
}

function CorrectDeadlineDialog({ issue, onClose, onSaved }: { issue: TechIssue; onClose: () => void; onSaved: () => void }) {
  const [deadline, setDeadline] = useState(issue.deadline ?? "");
  const [saving, setSaving] = useState(false);
  const save = async () => {
    if (!isChangedDeadline(issue.deadline, deadline)) {
      toast({ title: "Choisissez une nouvelle échéance valide", variant: "destructive" });
      return;
    }
    setSaving(true);
    try {
      const { error } = await supabase.rpc("correct_tech_deadline", { _issue_id: issue.id, _deadline: deadline });
      if (error) throw error;
      toast({ title: "Deadline rectifié" });
      onSaved();
      onClose();
    } catch (e: any) {
      toast({ title: "Rectification impossible", description: e?.message ?? String(e), variant: "destructive" });
    } finally {
      setSaving(false);
    }
  };
  return (
    <Dialog open onOpenChange={(open) => !open && !saving && onClose()}>
      <DialogContent className="max-w-md">
        <DialogHeader><DialogTitle>Rectifier le deadline — {issue.equipment}</DialogTitle></DialogHeader>
        <p className="text-sm text-muted-foreground">Deadline actuel : {issue.deadline ? fmtFR(issue.deadline) : "—"}</p>
        <div className="space-y-1">
          <Label htmlFor="extended-deadline">Nouvelle échéance</Label>
          <Input id="extended-deadline" type="date" value={deadline} onChange={(e) => setDeadline(e.target.value)} disabled={saving} />
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={onClose} disabled={saving}>Annuler</Button>
          <Button onClick={() => void save()} disabled={saving || !isChangedDeadline(issue.deadline, deadline)}>{saving ? "Enregistrement…" : "Enregistrer"}</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

export function FollowUpDialog({ issue, onClose, onSaved }: { issue: TechIssue; onClose: () => void; onSaved: () => void }) {
  const [status, setStatus] = useState<TechStatus>(issue.status);
  const parseKind = (v: string | null): { kind: "" | "Interne" | "Externe"; name: string } => {
    if (!v) return { kind: "", name: "" };
    const m = v.match(/^(Interne|Externe)\s*[—-]\s*(.*)$/);
    return m ? { kind: m[1] as "Interne" | "Externe", name: m[2] } : { kind: "", name: v };
  };
  const parsed = parseKind(issue.assigned_to);
  const [assignedKind, setAssignedKind] = useState<"" | "Interne" | "Externe">(parsed.kind);
  const [assigned, setAssigned] = useState(parsed.name);
  const [deadline, setDeadline] = useState(issue.deadline ?? "");
  const [notes, setNotes] = useState(issue.tech_notes ?? "");
  const [priority, setPriority] = useState(issue.priority);
  const [saving, setSaving] = useState(false);
  // Mode « manager » : la vérification du matériel est supprimée, la validation
  // de la réparation suffit pour clôturer.
  const bothValidated = canCloseIssue(issue);

  const save = async () => {
    if ((status === "en_cours" || status === "repare") && !assignedKind) {
      return toast({ title: "Type d'intervenant obligatoire", description: "Indiquez si l'intervenant est interne ou externe.", variant: "destructive" });
    }
    if ((status === "en_cours" || status === "repare") && !assigned.trim()) {
      return toast({ title: "Nom de l'intervenant obligatoire", description: "Indiquez qui prend en charge l'intervention.", variant: "destructive" });
    }
    if ((status === "en_cours" || status === "repare") && !deadline) {
      return toast({ title: "Deadline obligatoire pour l'intervention", variant: "destructive" });
    }
    if (status === "cloture" && !bothValidated) {
      return toast({ title: "Clôture impossible", description: requiresManagerVerification(issue) ? "La validation du responsable technique et la vérification du manager sont obligatoires." : "La validation de la réparation est obligatoire.", variant: "destructive" });
    }
    setSaving(true);
    try {
      const assignedValue = assigned.trim() ? (assignedKind ? `${assignedKind} — ${assigned.trim()}` : assigned.trim()) : null;
      await updateTechIssue(issue.id, { status, assigned_to: assignedValue, deadline: deadline || null, tech_notes: notes.trim() || null, priority });
      toast({ title: "Suivi enregistré" });
      onSaved();
      onClose();
    } catch (e: any) {
      toast({ title: "Erreur", description: e?.message ?? String(e), variant: "destructive" });
    } finally {
      setSaving(false);
    }
  };

  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-w-md">
        <DialogHeader><DialogTitle>Suivi de l'intervention — {issue.equipment}</DialogTitle></DialogHeader>
        <div className="space-y-3">
          <div>
            <Label className="text-xs">Statut</Label>
            <div className="flex gap-1 flex-wrap mt-1">
              {TECH_STATUSES.map((s) => {
                const disabled = s.key === "cloture" && !bothValidated;
                return (
                  <button key={s.key} type="button" disabled={disabled} title={disabled ? "Nécessite les deux validations" : undefined} onClick={() => setStatus(s.key)} className={`px-3 py-1 rounded-full text-xs border flex items-center gap-1 disabled:opacity-40 ${status === s.key ? "bg-primary text-primary-foreground border-transparent" : "bg-background"}`}>
                    <span className={`h-2 w-2 rounded-full ${s.dot}`} />{s.label}
                  </button>
                );
              })}
            </div>
            {!bothValidated && <p className="text-[11px] text-muted-foreground mt-1">{requiresManagerVerification(issue) ? "« Clôturé » n'est possible qu'après validation du responsable technique et vérification du manager." : "« Clôturé » n'est possible qu'après validation de la réparation."}</p>}
          </div>
          <div>
            <Label className="text-xs">Priorité</Label>
            <select className="w-full h-9 rounded-md border bg-background px-2 text-sm" value={priority} onChange={(e) => setPriority(e.target.value as any)}>
              {TECH_PRIORITIES.map((p) => <option key={p.key} value={p.key}>{p.label}</option>)}
            </select>
          </div>
          <div>
            <Label className="text-xs">Type d'intervenant {(status === "en_cours" || status === "repare") && <span className="text-destructive">*</span>}</Label>
            <div className="flex gap-2 mt-1">
              {(["Interne", "Externe"] as const).map((k) => (
                <button key={k} type="button" onClick={() => setAssignedKind(k)} className={`flex-1 px-3 py-1.5 rounded-md text-sm border ${assignedKind === k ? "bg-primary text-primary-foreground border-transparent" : "bg-background"}`}>{k}</button>
              ))}
            </div>
          </div>
          {assignedKind && (
            <div>
              <Label className="text-xs">Intervenant {assignedKind} (nom) {(status === "en_cours" || status === "repare") && <span className="text-destructive">*</span>}</Label>
              <Input value={assigned} onChange={(e) => setAssigned(e.target.value)} placeholder="Nom du technicien / prestataire" />
              <p className="text-[11px] text-muted-foreground mt-1">Obligatoire dès la prise en charge de l'intervention.</p>
            </div>
          )}
          <div><Label className="text-xs">Deadline de l'intervention</Label><Input type="date" value={deadline} onChange={(e) => setDeadline(e.target.value)} /></div>
          <div><Label className="text-xs">Notes de suivi</Label><Textarea rows={3} value={notes} onChange={(e) => setNotes(e.target.value)} /></div>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={onClose} disabled={saving}>Annuler</Button>
          <Button onClick={() => void save()} disabled={saving}>{saving ? "Enregistrement…" : "Enregistrer"}</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

export function RepairDialog({ issue, onClose, onSaved }: { issue: TechIssue; onClose: () => void; onSaved: () => void }) {
  const [name, setName] = useState(issue.tech_validated_by ?? "");
  const [action, setAction] = useState(issue.action_done ?? "");
  const [parts, setParts] = useState(issue.parts_changed ?? "");
  const [partsPrice, setPartsPrice] = useState(issue.parts_price != null ? String(issue.parts_price) : "");
  const [servicePrice, setServicePrice] = useState(issue.service_price != null ? String(issue.service_price) : "");
  // Coût total réparation calculé automatiquement : prix des pièces + prix de la prestation.
  const totalCost = useMemo(() => {
    const p = partsPrice.trim() ? Number(partsPrice.replace(",", ".")) : null;
    const s = servicePrice.trim() ? Number(servicePrice.replace(",", ".")) : null;
    const pValid = p != null && !Number.isNaN(p);
    const sValid = s != null && !Number.isNaN(s);
    if (pValid && sValid) return p! + s!;
    if (pValid) return p!;
    if (sValid) return s!;
    return null;
  }, [partsPrice, servicePrice]);
  const [comment, setComment] = useState(issue.tech_comment ?? "");
  const [date, setDate] = useState(() => new Date().toISOString().slice(0, 16));
  const [photos, setPhotos] = useState<string[]>(techRepairPhotos(issue));
  const [saving, setSaving] = useState(false);
  const today = todayISO();
  const late = !!issue.deadline && date.slice(0, 10) > issue.deadline;

  // Nom du responsable technique rempli automatiquement avec l'utilisateur connecté.
  useEffect(() => {
    if (name.trim()) return;
    void (async () => {
      const uid = (await supabase.auth.getUser()).data.user?.id;
      if (!uid) return;
      const { data } = await supabase
        .from("profiles")
        .select("display_name, email")
        .eq("user_id", uid)
        .maybeSingle();
      const fallback = (await supabase.auth.getUser()).data.user?.email ?? "";
      setName(((data as any)?.display_name || (data as any)?.email || fallback || "").trim());
    })();
  }, [name]);

  const addPhotos = async (files: FileList | null) => {
    if (!files) return;
    try {
      const urls = await Promise.all(Array.from(files).map((f) => fileToCompressedDataUrl(f)));
      setPhotos((p) => [...p, ...urls]);
    } catch (e: any) {
      toast({ title: "Photo", description: e?.message ?? String(e), variant: "destructive" });
    }
  };

  const save = async () => {
    if (!name.trim()) return toast({ title: "Nom du responsable technique obligatoire", variant: "destructive" });
    if (!action.trim()) return toast({ title: "Action réalisée obligatoire", variant: "destructive" });
    if (date.slice(0, 10) > today) return toast({ title: "La date de réparation ne peut pas être future", variant: "destructive" });
    setSaving(true);
    try {
      await validateRepair(issue.id, {
        validated_by: name,
        action_done: action,
        tech_comment: comment,
        parts_changed: parts,
        parts_price: partsPrice.trim() ? Number(partsPrice.replace(",", ".")) : null,
        service_price: servicePrice.trim() ? Number(servicePrice.replace(",", ".")) : null,
        repairPhotoUrls: photos,
        repaired_at: new Date(date).toISOString(),
        processing_mode: issue.processing_mode,
      });
      toast(requiresManagerVerification(issue)
        ? { title: "Réparation validée", description: "En attente de la vérification du manager." }
        : { title: "Réparation validée", description: "Dossier clôturé (sans vérification du matériel)." });
      onSaved();
      onClose();
    } catch (e: any) {
      toast({ title: "Erreur", description: e?.message ?? String(e), variant: "destructive" });
    } finally {
      setSaving(false);
    }
  };

  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-w-lg max-h-[90vh] overflow-y-auto">
        <DialogHeader><DialogTitle>Valider la réparation — {issue.equipment}</DialogTitle></DialogHeader>
        <div className="space-y-3">
          {/* Nom du responsable technique enregistré automatiquement (champ masqué). */}
          <div><Label className="text-xs">Date de réparation *</Label><Input type="datetime-local" value={date} max={`${today}T23:59`} onChange={(e) => setDate(e.target.value)} />
            {late && <p className="text-[11px] text-destructive mt-1">Réparation après la deadline ({fmtFR(issue.deadline!)}) — sera comptée comme retard.</p>}
          </div>
          <div><Label className="text-xs">Action réalisée *</Label><Textarea rows={3} value={action} onChange={(e) => setAction(e.target.value)} placeholder="Ex : remplacement du thermostat, recharge gaz…" /></div>
          <div><Label className="text-xs">Pièces changées</Label><Input value={parts} onChange={(e) => setParts(e.target.value)} placeholder="Ex : thermostat, joint de porte…" /></div>
          <div className="grid grid-cols-2 gap-2">
            <div><Label className="text-xs">Prix des pièces (DH)</Label><Input type="number" min="0" step="0.01" inputMode="decimal" value={partsPrice} onChange={(e) => setPartsPrice(e.target.value)} placeholder="0.00" /></div>
            <div><Label className="text-xs">Prix de la prestation (DH)</Label><Input type="number" min="0" step="0.01" inputMode="decimal" value={servicePrice} onChange={(e) => setServicePrice(e.target.value)} placeholder="0.00" /></div>
          </div>
          <div>
            <Label className="text-xs">Coût total réparation (DH)</Label>
            <Input readOnly value={totalCost != null ? `${totalCost.toFixed(2)} DH` : "—"} className="font-semibold bg-muted" />
            <p className="text-[10px] text-muted-foreground mt-1">Calculé automatiquement : prix des pièces + prix de la prestation.</p>
          </div>
          <div><Label className="text-xs">Commentaire du responsable technique</Label><Textarea rows={2} value={comment} onChange={(e) => setComment(e.target.value)} /></div>
          <div>
            <Label className="text-xs flex items-center gap-1"><Camera className="h-3.5 w-3.5" />Photo(s) après réparation <span className="font-normal text-muted-foreground">(facultatif)</span></Label>
            <Input type="file" accept="image/*" capture="environment" multiple onChange={(e) => void addPhotos(e.target.files)} />
            {photos.length > 0 && (
              <div className="flex flex-wrap gap-2 mt-2">
                {photos.map((url, i) => (
                  <div key={i} className="relative">
                    <img src={url} alt={`Photo ${i + 1}`} className="h-16 w-16 rounded border object-cover" />
                    <button type="button" className="absolute -top-1 -right-1 bg-destructive text-destructive-foreground rounded-full h-5 w-5 text-xs" onClick={() => setPhotos((p) => p.filter((_, j) => j !== i))}>×</button>
                  </div>
                ))}
              </div>
            )}
          </div>
          <p className="text-[11px] text-muted-foreground">Le nom, la date et l'heure de validation sont enregistrés automatiquement. {requiresManagerVerification(issue) ? "Le dossier passera en « Réparé » puis devra être vérifié par un manager." : "Le dossier sera clôturé directement, sans vérification du matériel."}</p>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={onClose} disabled={saving}>Annuler</Button>
          <Button onClick={() => void save()} disabled={saving}>{saving ? "Enregistrement…" : "Valider la réparation"}</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

export function ManagerValidateDialog({ issue, onClose, onSaved }: { issue: TechIssue; onClose: () => void; onSaved: () => void }) {
  // Managers créés par le RH (tous PDV confondus), comme dans « Signaler ».
  const [managers, setManagers] = useState<string[]>([]);
  const [manager, setManager] = useState("");
  const [comment, setComment] = useState("");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    void (async () => {
      const { data } = await supabase
        .from("attendance_agents" as any)
        .select("full_name")
        .eq("staff_level", "manager")
        .eq("active", true);
      const names = Array.from(new Set(((data ?? []) as any[]).map((r) => r.full_name as string)));
      names.sort((a, b) => a.localeCompare(b, "fr"));
      setManagers(names);
    })();
  }, []);

  const submit = async (ok: boolean) => {
    if (!manager.trim()) return toast({ title: "Manager obligatoire", variant: "destructive" });
    if (!ok && !comment.trim()) return toast({ title: "Commentaire obligatoire en cas de refus", variant: "destructive" });
    setSaving(true);
    try {
      await managerValidate(issue.id, manager, ok, comment);
      toast({ title: ok ? "Dossier clôturé" : "Dossier renvoyé au responsable technique" });
      onSaved();
      onClose();
    } catch (e: any) {
      toast({ title: "Erreur", description: e?.message ?? String(e), variant: "destructive" });
    } finally {
      setSaving(false);
    }
  };

  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-w-md w-[calc(100vw-2rem)] max-h-[90vh] overflow-y-auto overflow-x-hidden">
        <DialogHeader><DialogTitle className="break-words">Vérification manager — {issue.equipment}</DialogTitle></DialogHeader>
        <div className="space-y-3 text-sm min-w-0">
          <div className="rounded-md border bg-muted/40 p-2 text-xs break-words">
            <div>Réparé par <b>{issue.tech_validated_by}</b> le {fmtDateTimeFR(issue.tech_validated_at)}</div>
            {issue.action_done && <div>Action : {issue.action_done}</div>}
            {issue.parts_changed && <div>Pièces changées : {issue.parts_changed}</div>}
            {(issue.parts_price != null || issue.service_price != null) && (
              <div>Coûts : pièces {issue.parts_price != null ? `${issue.parts_price} DH` : "—"} · prestation {issue.service_price != null ? `${issue.service_price} DH` : "—"} · total {formatIssueTotal(issue)}{issue.parts_price != null || issue.service_price != null ? " DH" : ""}</div>
            )}
          </div>
          <div>
            <Label className="text-xs">Manager vérificateur *</Label>
            <NameSelect className="w-full max-w-full h-9 rounded-md border bg-background px-2 text-sm" value={manager} onChange={(e) => setManager(e.target.value)}>
              <option value="">— Choisir —</option>
              {managers.map((m) => <option key={m} value={m}>{m}</option>)}
            </NameSelect>
          </div>
          <div><Label className="text-xs">Commentaire</Label><Textarea className="max-w-full" rows={2} value={comment} onChange={(e) => setComment(e.target.value)} placeholder="Obligatoire en cas de refus" /></div>
          <p className="text-[11px] text-muted-foreground">Nom, date et heure enregistrés automatiquement. La validation clôture le dossier ; le refus le renvoie « En cours ».</p>
        </div>
        <DialogFooter className="flex-col gap-2 sm:flex-col">
          <Button className="w-full" onClick={() => void submit(true)} disabled={saving}>{saving ? "…" : "Fonctionne correctement — Clôturer"}</Button>
          <Button className="w-full" variant="destructive" onClick={() => void submit(false)} disabled={saving}>Ne fonctionne pas</Button>
          <Button className="w-full" variant="outline" onClick={onClose} disabled={saving}>Annuler</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function EventList({ events, showIssue, issues }: { events: TechEvent[]; showIssue?: boolean; issues?: TechIssue[] }) {
  if (events.length === 0) return <p className="text-sm text-muted-foreground text-center py-4">Aucun événement.</p>;
  const eqOf = (id: string) => issues?.find((i) => i.id === id)?.equipment ?? "—";
  return (
    <ol className="relative border-l ml-2 space-y-3">
      {events.map((e) => (
        <li key={e.id} className="ml-4 text-xs">
          <span className="absolute -left-1.5 mt-1 h-3 w-3 rounded-full bg-primary" />
          <div className="text-muted-foreground">{fmtDateTimeFR(e.created_at)}{e.actor_name ? ` · ${e.actor_name}` : ""}</div>
          <div className="font-semibold">{showIssue ? `${eqOf(e.issue_id)} — ` : ""}{TECH_EVENT_LABELS[e.event_type] ?? e.event_type}</div>
          <div>{describeEvent(e)}</div>
        </li>
      ))}
    </ol>
  );
}

function HistoryDialog({ issue, onClose }: { issue: TechIssue; onClose: () => void }) {
  const [events, setEvents] = useState<TechEvent[]>([]);
  const [loading, setLoading] = useState(true);
  useEffect(() => {
    getTechEvents(issue.id, true).then(setEvents).catch((e: any) => toast({ title: "Erreur", description: e?.message, variant: "destructive" })).finally(() => setLoading(false));
  }, [issue.id]);
  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-w-lg max-h-[90vh] overflow-y-auto">
        <DialogHeader><DialogTitle>Historique — {issue.equipment}</DialogTitle></DialogHeader>
        {loading ? <p className="text-sm text-muted-foreground">Chargement…</p> : <EventList events={events} />}
      </DialogContent>
    </Dialog>
  );
}

function GlobalHistory({ issues, allPdvs = false }: { issues: TechIssue[]; allPdvs?: boolean }) {
  const [events, setEvents] = useState<TechEvent[]>([]);
  const [loading, setLoading] = useState(true);
  useEffect(() => {
    const ids = new Set(issues.map((i) => i.id));
    getTechEvents(undefined, allPdvs).then((ev) => setEvents(allPdvs ? ev.filter((e) => ids.has(e.issue_id)) : ev)).catch((e: any) => toast({ title: "Erreur", description: e?.message, variant: "destructive" })).finally(() => setLoading(false));
  }, [issues, allPdvs]);
  if (loading) return <p className="text-sm text-muted-foreground">Chargement…</p>;
  return (
    <div className="rounded-lg border bg-card p-3">
      <EventList events={events} showIssue issues={issues} />
    </div>
  );
}

function ControlView({ issues, today }: { issues: TechIssue[]; today: string }) {
  const rows = useMemo(() => [...issues].filter((i) => i.deadline || i.tech_validated_at || i.status !== "a_traiter").sort((a, b) => b.reported_at.localeCompare(a.reported_at)), [issues]);
  const stats = useMemo(() => {
    let lateOpen = 0, lateRepaired = 0, onTime = 0, awaiting = 0, validated = 0, refused = 0;
    for (const i of issues) {
      if (isOverdue(i, today)) lateOpen++;
      if (i.tech_validated_at) (isTechLate(i) ? lateRepaired++ : onTime++);
      if (awaitingManager(i)) awaiting++;
      if (i.manager_validated_at) validated++;
      if (i.status === "en_cours" && i.manager_comment && !i.manager_validated_at) refused++;
    }
    return { lateOpen, lateRepaired, onTime, awaiting, validated, refused };
  }, [issues, today]);

  const Cell = ({ children, className = "" }: { children: React.ReactNode; className?: string }) => <td className={`px-2 py-1.5 border-b align-top ${className}`}>{children}</td>;

  return (
    <div className="space-y-3">
      <div className="grid grid-cols-2 sm:grid-cols-6 gap-2 text-xs">
        <div className={`rounded-lg border p-2 ${stats.lateOpen ? "border-destructive bg-destructive/10" : "bg-card"}`}><div className="text-muted-foreground">Retards en cours</div><div className="text-xl font-bold">{stats.lateOpen}</div></div>
        <div className={`rounded-lg border p-2 ${stats.lateRepaired ? "border-destructive bg-destructive/10" : "bg-card"}`}><div className="text-muted-foreground">Réparés en retard</div><div className="text-xl font-bold">{stats.lateRepaired}</div></div>
        <div className="rounded-lg border p-2 bg-card"><div className="text-muted-foreground">Réparés dans les délais</div><div className="text-xl font-bold">{stats.onTime}</div></div>
        <div className={`rounded-lg border p-2 ${stats.awaiting ? "border-primary bg-primary/10" : "bg-card"}`}><div className="text-muted-foreground">Attente manager</div><div className="text-xl font-bold">{stats.awaiting}</div></div>
        <div className="rounded-lg border p-2 bg-card"><div className="text-muted-foreground">Validés manager</div><div className="text-xl font-bold">{stats.validated}</div></div>
        <div className={`rounded-lg border p-2 ${stats.refused ? "border-destructive bg-destructive/10" : "bg-card"}`}><div className="text-muted-foreground">Refusés manager</div><div className="text-xl font-bold">{stats.refused}</div></div>
      </div>
      <div className="overflow-x-auto rounded-lg border bg-card">
        <table className="min-w-full text-xs">
          <thead className="bg-muted/60">
            <tr>
              {["Matériel", "Signalé", "Intervenant", "Deadline", "Réparation (validation tech)", "Retard", "Vérification manager", "Statut"].map((h) => <th key={h} className="px-2 py-2 text-left font-semibold whitespace-nowrap">{h}</th>)}
            </tr>
          </thead>
          <tbody>
            {rows.length === 0 && <tr><Cell className="text-center text-muted-foreground" >Aucune intervention.</Cell></tr>}
            {rows.map((i) => {
              const dd = daysToDeadline(i, today);
              const overdue = isOverdue(i, today);
              const late = isTechLate(i);
              const st = displayStatusMeta(i);
              let retard = "—";
              if (overdue) retard = `${Math.abs(dd!)} j (en cours)`;
              else if (late && i.deadline) retard = `${Math.round((new Date(i.tech_validated_at!.slice(0, 10) + "T00:00:00").getTime() - new Date(i.deadline + "T00:00:00").getTime()) / 86_400_000)} j`;
              else if (i.tech_validated_at && i.deadline) retard = "Dans les délais";
              return (
                <tr key={i.id} className={overdue || late ? "bg-destructive/5" : ""}>
                  <Cell><b>{i.equipment}</b>{i.location ? <div className="text-muted-foreground">{i.location}</div> : null}</Cell>
                  <Cell>{fmtDateTimeFR(i.reported_at)}<div className="text-muted-foreground">{i.reported_by}</div></Cell>
                  <Cell>{i.assigned_to || "—"}</Cell>
                  <Cell className={overdue ? "text-destructive font-semibold" : ""}>{i.deadline ? fmtFR(i.deadline) : "—"}</Cell>
                  <Cell>{i.tech_validated_at ? <>{fmtDateTimeFR(i.tech_validated_at)}<div className="text-muted-foreground">{i.tech_validated_by}</div></> : <span className="text-muted-foreground">Non validée</span>}</Cell>
                  <Cell className={overdue || late ? "text-destructive font-semibold" : ""}>{retard}</Cell>
                  <Cell>{i.manager_validated_at ? <>{fmtDateTimeFR(i.manager_validated_at)}<div className="text-muted-foreground">{i.manager_validated_by}</div></> : i.status === "en_cours" && i.manager_comment ? <span className="text-destructive">Refusée : {i.manager_comment}</span> : i.tech_validated_at ? <span className="text-primary">En attente</span> : "—"}</Cell>
                  <Cell><span className="inline-flex items-center gap-1"><span className={`h-2 w-2 rounded-full ${st.dot}`} />{st.label}</span></Cell>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}
