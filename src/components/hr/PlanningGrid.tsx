import { Fragment, useCallback, useEffect, useMemo, useState } from "react";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { AlertDialog, AlertDialogContent, AlertDialogHeader, AlertDialogTitle, AlertDialogDescription, AlertDialogFooter, AlertDialogCancel, AlertDialogAction } from "@/components/ui/alert-dialog";
import { toast } from "sonner";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { ChevronLeft, ChevronRight, MoreHorizontal } from "lucide-react";
import { useAuth } from "@/contexts/AuthContext";
import { groupPlanningByPoste, keepPlannedShared } from "@/lib/planningPostes";
import {
  DAY_TYPES,
  EXTRA_DAY_TYPES,
  DAY_TYPE_LABELS,
  DOW_LABELS,
  formatFr,
  getSchedules,
  copyScheduleWeek,
  isoDate,
  saveSchedule,
  weekDays,
  weekStart,
  type DayType,
  type HrAgent,
  type HrHoliday,
  type HrSchedule,
  type WorkShift,
} from "@/lib/hrData";

export function addWeek(iso: string, n: number): string {
  const d = new Date(`${iso}T12:00:00`);
  d.setDate(d.getDate() + n * 7);
  return isoDate(d);
}

/** Grille hebdomadaire d'élaboration du planning (partagée RH / Planning). */
export function PlanningGrid({
  agents,
  holidays,
  isRh,
  onChanged,
  showLevelToggle = true,
  readOnly = false,
  agentsReadOnly = false,
  caissierMode = "bottom",
  techMode = "exclude",
  techCategorySeparators = false,
  groupedCategories = false,
  groupByPoste = false,
  plannedSharedOnly = false,
  planningPdvId = null,
  title = "Planning hebdomadaire",
}: {
  agents: HrAgent[];
  holidays: HrHoliday[];
  isRh: boolean;
  onChanged: () => Promise<void> | void;
  /** false = masquer le sélecteur Managers/Agents (grille agents uniquement). */
  showLevelToggle?: boolean;
  /** true = consultation uniquement (aucune modification possible). */
  readOnly?: boolean;
  /** true = lignes des agents en lecture seule (managers et caissiers modifiables). */
  agentsReadOnly?: boolean;
  /** Gestion des caissiers : en bas (défaut), exclus de la grille, ou grille dédiée. */
  caissierMode?: "bottom" | "exclude" | "only";
  /** Postes Ménage / Sécurité : exclus (défaut) ou grille dédiée (responsable technique). */
  techMode?: "exclude" | "only";
  /** Sépare Ménage et Sécurité dans la grille technique sans répéter le calendrier. */
  techCategorySeparators?: boolean;
  /** Affiche les catégories dans une grille unique ; le mode RH inclut aussi les managers. */
  groupedCategories?: boolean | "rh";
  /** Separate the scoped roster by the posts selected in RH. */
  groupByPoste?: boolean;
  /** Table Planning : caissiers / ménage / sécurité affichés seulement s'ils sont planifiés dans la semaine. */
  plannedSharedOnly?: boolean;
  /** PDV dont le planning est affiché ; limite les catégories partagées à leurs lignes planifiées. */
  planningPdvId?: string | null;
  title?: string;
}) {
  const { pdvs } = useAuth();
  const [start, setStart] = useState(() => weekStart(isoDate(new Date())));
  const [level, setLevel] = useState<"agent" | "manager">(showLevelToggle && isRh ? "manager" : "agent");
  const [rows, setRows] = useState<HrSchedule[]>([]);
  const [loading, setLoading] = useState(false);
  const [copyOpen, setCopyOpen] = useState(false);
  const [copying, setCopying] = useState(false);
  /** Mode RH : les lignes en lecture seule (agents, ménage, sécurité) sont masquées par défaut. */
  const [showReadOnly, setShowReadOnly] = useState(false);
  /** PDV choisi pour afficher les plannings en lecture seule (mode RH). */
  const [readOnlyPdvId, setReadOnlyPdvId] = useState<string>("");

  const days = useMemo(() => weekDays(start), [start]);
  const norm = (s: string | null | undefined) =>
    (s ?? "").trim().toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
  /** PDV exclus de la liste des plannings en lecture seule (mode RH). */
  const readOnlyHiddenPdvs = useMemo(
    () => new Set(["admin mohammedia", "mohammedia", "mansouria", "miramar"]),
    [],
  );
  /** PDV internes exclus des listes de choix (Technique, Qualité). */
  const isHiddenPdv = (p: { name: string }) =>
    readOnlyHiddenPdvs.has(norm(p.name)) || /technique|qualite/.test(norm(p.name));
  const isCaissier = (a: HrAgent) => norm(a.poste) === "caissier";
  /** Postes planifiés par le responsable technique. */
  const isTechPoste = (a: HrAgent) => {
    const p = norm(a.poste);
    return p === "menage" || p.includes("securite");
  };
  /** Managers : affectation « PDV — Matin / Après-midi ». */
  const needsAssignment = (a: HrAgent) => (a.staff_level ?? "agent") !== "agent";
  /** Caissiers, ménage et sécurité : choix du PDV + horaires d'entrée / sortie. */
  const needsPdvAndHours = (a: HrAgent) =>
    (a.staff_level ?? "agent") !== "manager" && (isCaissier(a) || isTechPoste(a));
  const shiftLabel = (shift: WorkShift | null | undefined) =>
    shift === "matin" ? "Matin" : shift === "apres_midi" ? "Après-midi" : "";
  /** Les caissiers sont planifiés par la RH : affichés en bas, verrouillés pour les managers. */
  const eligibleAgents = useMemo(() => {
    const actives = agents.filter((a) => a.active);
    if (groupedCategories) {
      const agentRows = actives.filter((a) => (a.staff_level ?? "agent") === "agent");
      const regular = agentRows.filter((a) => !isCaissier(a) && !isTechPoste(a));
      // Ménage / Sécurité / Caissiers : dans la table Planning, seulement les planifiés de la semaine.
      const caissiers = agentRows.filter((a) => isCaissier(a));
      const technical = agentRows.filter((a) => isTechPoste(a));
      const sharedVisible = (shared: HrAgent[]) =>
        plannedSharedOnly ? keepPlannedShared(shared, rows, planningPdvId) : shared;
      const managers = actives.filter((a) => (a.staff_level ?? "agent") !== "agent");
      if (groupedCategories === "rh") {
        const editable = [...managers, ...caissiers];
        if (!showReadOnly) return editable;
        // Les lignes en lecture seule sont limitées au PDV choisi.
        const roPdv = readOnlyPdvId || planningPdvId || "";
        const inPdv = (a: HrAgent) =>
          !roPdv || rows.some((r) => r.agent_id === a.id && r.pdv_id === roPdv) || (!a.multi_pdv && a.pdv_id === roPdv);
        return [...editable, ...regular.filter(inPdv), ...technical.filter(inPdv)];
      }
      return [...regular, ...sharedVisible(caissiers), ...sharedVisible(technical)];
    }
    if (techMode === "only") {
      const technical = actives.filter((a) => isTechPoste(a));
      if (!techCategorySeparators) return technical;
      const menage = technical.filter((a) => norm(a.poste) === "menage");
      const securite = technical.filter((a) => norm(a.poste).includes("securite"));
      return [...menage, ...securite];
    }
    const pool = actives.filter((a) => !isTechPoste(a));
    const base = pool.filter((a) =>
      level === "manager" ? (a.staff_level ?? "agent") !== "agent" : (a.staff_level ?? "agent") === "agent",
    );
    if (caissierMode === "exclude") return base.filter((a) => !isCaissier(a));
    if (caissierMode === "only") return base.filter(isCaissier);
    // Mode « bottom » : les caissiers sont regroupés dans la vue Managers (en bas),
    // la vue Agents ne montre que les agents hors caissiers.
    const caissiers = pool.filter((a) => (a.staff_level ?? "agent") === "agent" && isCaissier(a));
    if (level === "manager") return [...base, ...caissiers];
    return base.filter((a) => !isCaissier(a));
  }, [agents, level, caissierMode, techMode, techCategorySeparators, groupedCategories, planningPdvId, plannedSharedOnly, rows, showReadOnly, readOnlyPdvId]);
  const posteGroups = useMemo(
    () => groupByPoste ? groupPlanningByPoste(eligibleAgents) : [],
    [eligibleAgents, groupByPoste],
  );
  const list = useMemo(
    () => groupByPoste ? posteGroups.flatMap((g) => g.agents) : eligibleAgents,
    [eligibleAgents, groupByPoste, posteGroups],
  );
  const posteHeaders = useMemo(
    () => new Map(posteGroups.flatMap((g) => g.agents[0] ? [[g.agents[0].id, g.poste] as const] : [])),
    [posteGroups],
  );
  const firstCaissierId = useMemo(
    () => ((groupedCategories || (caissierMode === "bottom" && techMode !== "only")) ? list.find(isCaissier)?.id ?? null : null),
    [list, caissierMode, techMode, groupedCategories],
  );
  const firstTechId = useMemo(
    () => (groupedCategories ? list.find(isTechPoste)?.id ?? null : null),
    [list, groupedCategories],
  );
  const firstManagerId = useMemo(
    () => (groupedCategories === "rh" ? list.find((a) => (a.staff_level ?? "agent") !== "agent")?.id ?? null : null),
    [list, groupedCategories],
  );
  const firstRegularAgentId = useMemo(
    () => (groupedCategories === "rh" ? list.find((a) => (a.staff_level ?? "agent") === "agent" && !isCaissier(a) && !isTechPoste(a))?.id ?? null : null),
    [list, groupedCategories],
  );
  const firstMenageId = useMemo(
    () => (techCategorySeparators ? list.find((a) => norm(a.poste) === "menage")?.id ?? null : null),
    [list, techCategorySeparators],
  );
  const firstSecuriteId = useMemo(
    () => (techCategorySeparators ? list.find((a) => norm(a.poste).includes("securite"))?.id ?? null : null),
    [list, techCategorySeparators],
  );
  const rowReadOnly = (a: HrAgent) =>
    readOnly ||
    (isTechPoste(a)
      ? groupedCategories || techMode !== "only"
      : isCaissier(a)
        ? (groupedCategories === true) || !isRh
        : agentsReadOnly && (a.staff_level ?? "agent") === "agent");
  // Use the entire editable roster, not only this week's visible shared rows or level tab.
  const copyAgents = agents.filter((a) => a.active && !rowReadOnly(a) && (
    techMode === "only" ? isTechPoste(a) :
    groupedCategories === "rh" ? needsAssignment(a) || isCaissier(a) :
    groupedCategories ? !needsAssignment(a) :
    !isTechPoste(a) && (caissierMode === "only" ? isCaissier(a) : caissierMode !== "exclude" || !isCaissier(a))
  ));
  const holidayMap = useMemo(
    () => new Map(holidays.map((h) => [h.holiday_date, h.label])),
    [holidays],
  );

  const load = useCallback(async () => {
    const ids = planningPdvId
      ? [planningPdvId]
      : pdvs.map((p) => p.id);
    if (ids.length === 0) return;
    setLoading(true);
    setRows([]);
    try {
      setRows(await getSchedules(ids, days[0], days[6]));
    } catch (e: any) {
      toast.error(e?.message ?? "Chargement impossible");
    } finally {
      setLoading(false);
    }
  }, [days, pdvs, planningPdvId]);

  useEffect(() => {
    void load();
  }, [load]);

  const applyPreviousWeek = async () => {
    setCopying(true);
    try {
      const ids = planningPdvId ? [planningPdvId] : pdvs.map((p) => p.id);
      const [previous, current] = await Promise.all([
        getSchedules(ids, addWeek(days[0], -1), addWeek(days[6], -1)),
        getSchedules(ids, days[0], days[6]),
      ]);
      const allowed = new Set(copyAgents.map((a) => a.id));
      const occupied = new Set(current.map((r) => `${r.agent_id}|${r.work_date}`));
      const copies = previous.filter((r) => allowed.has(r.agent_id) && r.day_type)
        .map(({ id: _id, ...r }) => ({ ...r, work_date: addWeek(r.work_date, 1) }))
        .filter((r) => !occupied.has(`${r.agent_id}|${r.work_date}`));
      if (!copies.length) {
        toast.info("Aucun jour à reprendre : semaine précédente vide ou jours déjà renseignés.");
        return;
      }
      await copyScheduleWeek(copies);
      await load();
      await onChanged();
      toast.success("Planning de la semaine précédente appliqué. Les jours déjà saisis sont conservés.");
    } catch (e: any) {
      toast.error(e?.message ?? "Reprise du planning impossible");
    } finally {
      setCopying(false);
    }
  };

  const cell = (agentId: string, date: string) =>
    rows.find((r) => r.agent_id === agentId && r.work_date === date) ?? null;

  /** Ligne de dates répétée au-dessus de chaque planning, même fond sombre que le cadre. */
  const dateHeaderRow = (key: string) => (
    <tr key={key} className="border-b border-sidebar-border">
      <th className="sticky left-0 z-30 !bg-sidebar !px-4 !py-2 text-left text-[11px] font-bold uppercase text-sidebar-foreground border-r border-sidebar-border">
        Collaborateur
      </th>
      {days.map((d, i) => {
        const hol = holidayMap.get(d);
        return (
          <th key={d} className={`!px-2 !py-2 text-center border-b-2 ${i > 4 ? "!bg-sidebar border-muted-foreground/30" : "!bg-sidebar border-primary/60"}`}>
            <span className={`block text-[11px] font-bold normal-case ${i > 4 ? "text-sidebar-foreground/70" : "text-sidebar-foreground"}`}>{DOW_LABELS[i]}</span>
            <span className={`block text-[10px] font-semibold ${i > 4 ? "text-sidebar-foreground/60" : "text-sidebar-foreground/80"}`}>{formatFr(d).slice(0, 5)}</span>
            {hol && <span className="mt-1 block truncate text-[9px] font-medium normal-case text-warning-foreground">Férié</span>}
          </th>
        );
      })}
    </tr>
  );

  const initials = (name: string) =>
    name
      .trim()
      .split(/\s+/)
      .slice(0, 2)
      .map((part) => part[0]?.toUpperCase() ?? "")
      .join("");

  const [actionsOpen, setActionsOpen] = useState(false);
  const [moreCells, setMoreCells] = useState<Set<string>>(new Set());
  /** Cellule dont le menu de type de jour est ouvert (`agentId|date`). */
  const [openCell, setOpenCell] = useState<string | null>(null);
  const cellTone = (type: DayType | undefined) => {
    if (type && EXTRA_DAY_TYPES.includes(type)) return "border-destructive/40 bg-destructive/10 text-destructive shadow-sm";
    if (type === "travail") return "border-success/45 bg-success/15 text-success shadow-sm";
    if (type === "repos") return "border-border bg-secondary text-secondary-foreground shadow-sm";
    if (type === "conge") return "border-warning/55 bg-warning/20 text-warning-foreground shadow-sm";
    if (type === "recuperation") return "border-primary/40 bg-primary/10 text-primary shadow-sm";
    return "border-dashed border-border bg-background text-muted-foreground";
  };

  const update = async (
    agent: HrAgent,
    date: string,
    patch: { day_type?: DayType; start_time?: string; end_time?: string; pdv_id?: string; work_shift?: WorkShift | null },
  ) => {
    const cur = cell(agent.id, date);
    const next = {
      pdv_id: patch.pdv_id ?? cur?.pdv_id ?? planningPdvId ?? agent.pdv_id,
      agent_id: agent.id,
      work_date: date,
      day_type: patch.day_type ?? (cur?.day_type as DayType) ?? "travail",
      start_time: patch.start_time ?? cur?.start_time ?? "",
      end_time: patch.end_time ?? cur?.end_time ?? "",
      work_shift: patch.work_shift === undefined ? cur?.work_shift ?? null : patch.work_shift,
    };
    setRows((prev) => {
      const others = prev.filter((r) => !(r.agent_id === agent.id && r.work_date === date));
      return [...others, { id: cur?.id ?? `tmp-${agent.id}-${date}`, notes: null, ...next } as HrSchedule];
    });
    try {
      await saveSchedule(next);
      await onChanged();
    } catch (e: any) {
      toast.error(e?.message ?? "Enregistrement impossible");
      void load();
    }
  };

  return (
    <Card className="planning-grid overflow-hidden border-border shadow-sm">
      <div className="flex flex-col gap-3 border-b border-border bg-card px-5 py-4 text-foreground sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="flex flex-wrap items-center gap-2 text-lg font-semibold">
            {title}
            {readOnly && (
              <span className="rounded-full border border-sidebar-border bg-sidebar-accent px-2 py-0.5 text-[10px] font-medium uppercase tracking-wide text-sidebar-foreground">
                Lecture seule
              </span>
            )}
          </h2>
          <p className="text-sm font-medium text-muted-foreground">
            Semaine du {formatFr(days[0])} au {formatFr(days[6])}
            {readOnly && " — consultation uniquement"}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {showLevelToggle && (
            <select aria-label="Collaborateurs du planning" className="h-9 rounded-md border border-border bg-card px-2 text-sm" value={level} onChange={(e) => setLevel(e.target.value as "manager" | "agent")}>
              {isRh && <option value="manager">Managers</option>}
              <option value="agent">Employés</option>
            </select>
          )}
          {groupedCategories === "rh" && showReadOnly && (
            <select aria-label="PDV des plannings en lecture seule" className="h-9 rounded-md border border-border bg-card px-2 text-xs" value={readOnlyPdvId} onChange={(e) => setReadOnlyPdvId(e.target.value)}>
              <option value="">Choisir le PDV…</option>
              {pdvs.filter((p) => !isHiddenPdv(p)).map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
            </select>
          )}
          <Popover open={actionsOpen} onOpenChange={setActionsOpen}>
            <PopoverTrigger asChild>
              <Button size="sm" variant="outline" className="h-9"><MoreHorizontal className="mr-1.5 h-4 w-4" />Actions</Button>
            </PopoverTrigger>
            <PopoverContent align="end" className="planning-grid w-80 max-w-[calc(100vw-2rem)] space-y-1 p-2">
              {copyAgents.length > 0 && (
                <Button size="sm" variant="ghost" className="h-auto min-h-10 w-full justify-start whitespace-normal text-left" disabled={loading || copying} onClick={() => { setActionsOpen(false); setCopyOpen(true); }}>
                  {copying ? "Reprise en cours…" : "Appliquer la semaine précédente"}
                </Button>
              )}
              {groupedCategories === "rh" && (
                <Button size="sm" variant="ghost" className="h-auto min-h-10 w-full justify-start whitespace-normal text-left" onClick={() => { setShowReadOnly((v) => !v); setActionsOpen(false); }}>
                  {showReadOnly ? "Masquer les plannings en lecture seule" : "Afficher les plannings en lecture seule"}
                </Button>
              )}
              <Button size="sm" variant="ghost" className="min-h-10 w-full justify-start" disabled={copying} onClick={() => { setStart(weekStart(isoDate(new Date()))); setActionsOpen(false); }}>Aujourd'hui</Button>
            </PopoverContent>
          </Popover>
          <Button
            size="icon"
            variant="ghost"
            className="h-9 w-9"
            aria-label="Semaine précédente"
            title="Semaine précédente"
            disabled={copying}
            onClick={() => setStart(addWeek(start, -1))}
          >
            <ChevronLeft className="h-4 w-4" />
          </Button>
          <Button
            size="icon"
            variant="ghost"
            className="h-9 w-9"
            aria-label="Semaine suivante"
            title="Semaine suivante"
            disabled={copying}
            onClick={() => setStart(addWeek(start, 1))}
          >
            <ChevronRight className="h-4 w-4" />
          </Button>
        </div>
      </div>

      <AlertDialog open={copyOpen} onOpenChange={setCopyOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Appliquer le planning de la semaine précédente ?</AlertDialogTitle>
            <AlertDialogDescription>
              Reprendre la semaine du {formatFr(addWeek(days[0], -1))} au {formatFr(addWeek(days[6], -1))}
              {" pour la semaine du "}{formatFr(days[0])} au {formatFr(days[6])}.
              {" Les types de jours, horaires, affectations et notes seront repris pour tous les collaborateurs modifiables de ce planning et du périmètre choisi. Les jours déjà renseignés et les plannings en lecture seule restent inchangés."}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Annuler</AlertDialogCancel>
            <AlertDialogAction onClick={() => void applyPreviousWeek()}>Appliquer le planning</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {loading && <div className="border-b border-border px-4 py-2 text-xs text-muted-foreground">Chargement…</div>}

      {list.length === 0 ? (
        <div className="p-8 text-center text-sm text-muted-foreground">
          {techMode === "only"
            ? "Aucun agent Ménage / Sécurité enregistré pour ce périmètre."
            : `Aucun ${level === "manager" ? "manager" : "agent"} enregistré pour ce périmètre.`}
        </div>
      ) : (
        <div className="overflow-x-auto">
          <table className="min-w-[1080px] table-fixed !rounded-none !overflow-visible text-xs">
            <colgroup>
              <col className="w-[220px]" />
              {days.map((d) => <col key={d} className="w-[123px]" />)}
            </colgroup>
            {!groupByPoste && groupedCategories !== "rh" && !techCategorySeparators && <thead className="bg-card">
              <tr>
                <th className="sticky left-0 z-30 !bg-sidebar !px-4 !py-3 text-left text-[11px] font-bold uppercase text-sidebar-foreground border-r border-sidebar-border">
                  Collaborateur
                </th>
                {days.map((d, i) => {
                  const hol = holidayMap.get(d);
                  return (
                    <th key={d} className={`!px-2 !py-2.5 text-center border-b-2 ${i > 4 ? "!bg-sidebar border-muted-foreground/30" : "!bg-sidebar border-primary/60"}`}>
                      <span className={`block text-[11px] font-bold normal-case ${i > 4 ? "text-sidebar-foreground/70" : "text-sidebar-foreground"}`}>{DOW_LABELS[i]}</span>
                      <span className={`block text-[10px] font-semibold ${i > 4 ? "text-sidebar-foreground/60" : "text-sidebar-foreground/80"}`}>{formatFr(d).slice(0, 5)}</span>
                      {hol && <span className="mt-1 block truncate text-[9px] font-medium normal-case text-warning-foreground">Férié</span>}
                    </th>
                  );
                })}
              </tr>
            </thead>}
            <tbody>
              {list.map((a) => (
                <Fragment key={a.id}>
                {groupByPoste && posteHeaders.has(a.id) && (
                  <>
                    <tr>
                      <td colSpan={days.length + 1} className="border-y border-sidebar-border !bg-sidebar !px-4 !py-2 text-sidebar-foreground">
                        <span className="sticky left-4 inline-block max-w-[190px] whitespace-normal break-words text-[11px] font-bold">
                          {posteHeaders.get(a.id)}{rowReadOnly(a) && " — lecture seule"}
                        </span>
                      </td>
                    </tr>
                    {dateHeaderRow(`dates-poste-${a.id}`)}
                  </>
                )}
                {!groupByPoste && a.id === firstMenageId && (
                  <Fragment key={`sep-menage-${a.id}`}>
                    <tr>
                      <td
                        colSpan={days.length + 1}
                        className="sticky left-0 border-y border-sidebar-border !bg-sidebar !px-4 !py-2 text-[10px] font-bold uppercase tracking-wide text-sidebar-foreground"
                      >
                        Ménage
                      </td>
                    </tr>
                    {(techCategorySeparators || a.id !== list[0]?.id) && dateHeaderRow(`dates-menage-${a.id}`)}
                  </Fragment>
                )}
                {!groupByPoste && a.id === firstSecuriteId && (
                  <Fragment key={`sep-securite-${a.id}`}>
                    <tr>
                      <td
                        colSpan={days.length + 1}
                        className="sticky left-0 border-y border-sidebar-border !bg-sidebar !px-4 !py-2 text-[10px] font-bold uppercase tracking-wide text-sidebar-foreground"
                      >
                        Sécurité
                      </td>
                    </tr>
                    {(techCategorySeparators || a.id !== list[0]?.id) && dateHeaderRow(`dates-securite-${a.id}`)}
                  </Fragment>
                )}
                {!groupByPoste && a.id === firstManagerId && (
                  <Fragment key={`sep-manager-${a.id}`}>
                    <tr>
                      <td
                        colSpan={days.length + 1}
                        className="sticky left-0 border-y border-sidebar-border !bg-sidebar !px-4 !py-2 text-[10px] font-bold uppercase tracking-wide text-sidebar-foreground"
                      >
                        Managers — planning établi par la RH
                      </td>
                    </tr>
                    {(groupedCategories === "rh" || a.id !== list[0]?.id) && dateHeaderRow(`dates-manager-${a.id}`)}
                  </Fragment>
                )}
                {!groupByPoste && a.id === firstCaissierId && (
                  <Fragment key={`sep-caissier-${a.id}`}>
                    <tr>
                      <td
                        colSpan={days.length + 1}
                        className="sticky left-0 border-y border-sidebar-border !bg-sidebar !px-4 !py-2 text-[10px] font-bold uppercase tracking-wide text-sidebar-foreground"
                      >
                        Caissiers — planning établi par la RH{groupedCategories === true && " (lecture seule)"}
                      </td>
                    </tr>
                    {(groupedCategories === "rh" || a.id !== list[0]?.id) && dateHeaderRow(`dates-caissier-${a.id}`)}
                  </Fragment>
                )}
                {!groupByPoste && a.id === firstRegularAgentId && (
                  <Fragment key={`sep-agent-${a.id}`}>
                    <tr>
                      <td
                        colSpan={days.length + 1}
                        className="sticky left-0 border-y border-sidebar-border !bg-sidebar !px-4 !py-2 text-[10px] font-bold uppercase tracking-wide text-sidebar-foreground"
                      >
                        Agents — lecture seule
                      </td>
                    </tr>
                    {a.id !== list[0]?.id && dateHeaderRow(`dates-agent-${a.id}`)}
                  </Fragment>
                )}
                {!groupByPoste && a.id === firstTechId && (
                  <Fragment key={`sep-tech-${a.id}`}>
                    <tr>
                      <td
                        colSpan={days.length + 1}
                        className="sticky left-0 border-y border-sidebar-border !bg-sidebar !px-4 !py-2 text-[10px] font-bold uppercase tracking-wide text-sidebar-foreground"
                      >
                        Ménage & Sécurité — planning établi par le responsable technique (lecture seule)
                      </td>
                    </tr>
                    {a.id !== list[0]?.id && dateHeaderRow(`dates-tech-${a.id}`)}
                  </Fragment>
                )}
                <tr key={a.id} className="group">
                  <td className="sticky left-0 z-20 !bg-card !px-3 !py-2 border-r-2 border-border group-hover:!bg-accent">
                    <div className="flex min-w-0 items-center gap-2.5">
                      <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-primary/15 text-[10px] font-bold text-primary ring-1 ring-primary/20">
                        {initials(a.full_name)}
                      </span>
                      <span className="min-w-0">
                        <span className="block truncate text-xs font-bold text-foreground">{a.full_name}</span>
                        <span className="block truncate text-[10px] text-muted-foreground">
                          {[a.poste, isRh ? (a.multi_pdv ? "Tous les PDV" : pdvs.find((p) => p.id === a.pdv_id)?.name) : (a.multi_pdv ? "Tous les PDV" : null)].filter(Boolean).join(" · ") || (level === "manager" ? "Manager" : "Employé")}
                        </span>
                      </span>
                    </div>
                  </td>
                  {days.map((d, i) => {
                    const c = cell(a.id, d);
                    const type = c?.day_type as DayType | undefined;
                    return (
                       <td key={d} className={`!p-1.5 border-r border-border/70 ${i > 4 ? "bg-muted/60" : "bg-card"}`}>
                        {rowReadOnly(a) ? (
                          <div className={`min-h-[58px] rounded-md border px-1.5 py-1.5 text-center ${cellTone(type)}`}>
                            <span className="block text-[10px] font-semibold">
                              {type ? DAY_TYPE_LABELS[type] : "—"}
                            </span>
                            {type === "travail" && needsAssignment(a) && c?.pdv_id && (
                              <span className="mt-1 block border-t border-current/15 pt-1 text-[9px] font-medium">
                                {pdvs.find((p) => p.id === c.pdv_id)?.name ?? "PDV"}
                                {c.work_shift ? ` — ${shiftLabel(c.work_shift)}` : ""}
                              </span>
                            )}
                            {type === "travail" && !needsAssignment(a) && (
                              <span className="mt-1 block border-t border-current/15 pt-1 text-[9px] opacity-80">
                                {needsPdvAndHours(a) && (
                                  <span className="block font-medium">
                                    {pdvs.find((p) => p.id === c?.pdv_id)?.name ?? "PDV"}
                                    {c?.work_shift ? ` — ${shiftLabel(c.work_shift)}` : ""}
                                  </span>
                                )}
                                {!c?.work_shift && <span>{c?.start_time || "--:--"} – {c?.end_time || "--:--"}</span>}
                              </span>
                            )}
                          </div>
                        ) : (
                          <div className={`min-h-[58px] rounded-md border px-1.5 py-1 ${cellTone(type)}`}>
                            {(() => {
                              const cellKey = `${a.id}|${d}`;
                              const isOpen = openCell === cellKey;
                              const showExtra = moreCells.has(cellKey) || (type && EXTRA_DAY_TYPES.includes(type));
                              const pick = (t: DayType) => {
                                setOpenCell(null);
                                void update(a, d, { day_type: t });
                              };
                              return (
                                <div className="relative">
                                  <button
                                    type="button"
                                    aria-label={`${a.full_name}, ${DOW_LABELS[i]} ${formatFr(d)}`}
                                    className="h-6 w-full cursor-pointer bg-transparent text-center text-[10px] font-semibold outline-none"
                                    onClick={() => setOpenCell(isOpen ? null : cellKey)}
                                  >
                                    {type ? DAY_TYPE_LABELS[type] : "+ Planifier"}
                                  </button>
                                  {isOpen && (
                                    <>
                                      <div className="fixed inset-0 z-40" onClick={() => setOpenCell(null)} />
                                      <div className="absolute left-1/2 top-full z-50 mt-0.5 w-32 -translate-x-1/2 rounded-md border border-border bg-popover py-1 text-left shadow-lg">
                                        <button
                                          type="button"
                                          className="block w-full px-2 py-1 text-[10px] font-semibold text-muted-foreground hover:bg-accent"
                                          onClick={() => { setOpenCell(null); void update(a, d, { day_type: "" as DayType }); }}
                                        >
                                          + Planifier
                                        </button>
                                        {DAY_TYPES.map((t) => (
                                          <button
                                            key={t}
                                            type="button"
                                            className="block w-full px-2 py-1 text-[10px] font-semibold hover:bg-accent"
                                            onClick={() => pick(t)}
                                          >
                                            {DAY_TYPE_LABELS[t]}
                                          </button>
                                        ))}
                                        {showExtra ? (
                                          EXTRA_DAY_TYPES.map((t) => (
                                            <button
                                              key={t}
                                              type="button"
                                              className="block w-full px-2 py-1 text-[10px] font-semibold hover:bg-accent"
                                              onClick={() => pick(t)}
                                            >
                                              {DAY_TYPE_LABELS[t]}
                                            </button>
                                          ))
                                        ) : (
                                          <button
                                            type="button"
                                            className="block w-full px-2 py-1 text-[10px] font-semibold text-primary hover:bg-accent"
                                            onClick={() => setMoreCells((prev) => new Set(prev).add(cellKey))}
                                          >
                                            Plus…
                                          </button>
                                        )}
                                      </div>
                                    </>
                                  )}
                                </div>
                              );
                            })()}
                            {type === "travail" && (
                              <>
                              {needsAssignment(a) && (
                                <select
                                  aria-label={`Affectation de ${a.full_name} le ${formatFr(d)}`}
                                  className="mt-0.5 h-6 w-full cursor-pointer border-t border-current/15 bg-transparent text-center text-[9px] font-medium outline-none"
                                  value={c?.pdv_id ? `${c.pdv_id}|${c.work_shift ?? "jour"}` : ""}
                                  onChange={(e) => {
                                    const [selectedPdvId, selectedShift] = e.target.value.split("|");
                                    if (!selectedPdvId || (selectedShift !== "jour" && selectedShift !== "matin" && selectedShift !== "apres_midi")) return;
                                    void update(a, d, { pdv_id: selectedPdvId, work_shift: selectedShift === "jour" ? null : selectedShift });
                                  }}
                                >
                                  <option value="">PDV — période</option>
                                  {pdvs
                                    .filter((p) => !isHiddenPdv(p))
                                    .flatMap((p) => ([
                                      <option key={`${p.id}-jour`} value={`${p.id}|jour`}>{p.name}</option>,
                                      <option key={`${p.id}-matin`} value={`${p.id}|matin`}>{p.name} — Matin</option>,
                                      <option key={`${p.id}-apres_midi`} value={`${p.id}|apres_midi`}>{p.name} — Après-midi</option>,
                                    ]))}
                                </select>
                              )}
                              {needsPdvAndHours(a) && (
                                <select
                                  aria-label={`Point de vente de ${a.full_name} le ${formatFr(d)}`}
                                  className="mt-0.5 h-6 w-full cursor-pointer border-t border-current/15 bg-transparent text-center text-[9px] font-medium outline-none"
                                  value={c?.pdv_id ? `${c.pdv_id}|${c.work_shift ?? "jour"}` : ""}
                                  onChange={(e) => {
                                    const [selectedPdvId, selectedShift] = e.target.value.split("|");
                                    if (!selectedPdvId || (selectedShift !== "jour" && selectedShift !== "matin" && selectedShift !== "apres_midi")) return;
                                    void update(a, d, {
                                      pdv_id: selectedPdvId,
                                      work_shift: selectedShift === "jour" ? null : selectedShift,
                                      start_time: null,
                                      end_time: null,
                                    });
                                  }}
                                >
                                  <option value="">PDV — période</option>
                                  {pdvs
                                    .filter((p) => !isHiddenPdv(p))
                                    .flatMap((p) => ([
                                      <option key={`${p.id}-jour`} value={`${p.id}|jour`}>{p.name}</option>,
                                      <option key={`${p.id}-matin`} value={`${p.id}|matin`}>{p.name} — Matin</option>,
                                      <option key={`${p.id}-apres_midi`} value={`${p.id}|apres_midi`}>{p.name} — Après-midi</option>,
                                    ]))}
                                </select>
                              )}
                              {!needsAssignment(a) && !c?.work_shift && (
                                <Popover>
                                  <PopoverTrigger asChild>
                                    <button
                                      type="button"
                                      aria-label={`Modifier les horaires de ${a.full_name} le ${formatFr(d)}`}
                                      className="mt-0.5 h-7 w-full whitespace-nowrap border-t border-current/15 text-center font-mono text-[10px] font-semibold outline-none focus-visible:ring-1 focus-visible:ring-ring"
                                    >
                                      {c?.start_time?.slice(0, 5) || "--:--"} – {c?.end_time?.slice(0, 5) || "--:--"}
                                    </button>
                                  </PopoverTrigger>
                                  <PopoverContent className="planning-grid w-64 space-y-2 p-3" align="center">
                                    <p className="text-xs font-semibold">{a.full_name} · {formatFr(d)}</p>
                                  <span className="block text-center text-[10px] font-medium">Heure d’entrée</span>
                                  <StartTimeInput
                                    label={`Entrée prévue de ${a.full_name} le ${formatFr(d)}`}
                                    optional={needsPdvAndHours(a)}
                                    value={c?.start_time ?? ""}
                                    onCommit={(v) =>
                                      void update(a, d, { start_time: v, end_time: addEightHours(v) })
                                    }
                                  />
                                  <span className="block text-center text-[10px] font-medium">Heure de sortie</span>
                                  <StartTimeInput
                                    label={`Sortie prévue de ${a.full_name} le ${formatFr(d)}`}
                                    value={c?.end_time ?? ""}
                                    onCommit={(v) => void update(a, d, { end_time: v })}
                                  />
                                    <p className="text-[10px] text-muted-foreground">Sortie automatique à +8 h, modifiable.</p>
                                  </PopoverContent>
                                </Popover>
                              )}

                              </>
                            )}
                          </div>
                        )}
                      </td>
                    );
                  })}
                </tr>
                </Fragment>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <div className="flex flex-wrap items-center gap-x-6 gap-y-2 border-t border-border bg-secondary px-5 py-3 text-[11px] font-semibold text-secondary-foreground">
        <span className="flex items-center gap-2"><span className="h-3 w-3 rounded-full bg-success ring-2 ring-success/20" />Travail</span>
        <span className="flex items-center gap-2"><span className="h-3 w-3 rounded-full bg-muted-foreground ring-2 ring-muted-foreground/15" />Repos</span>
        <span className="flex items-center gap-2"><span className="h-3 w-3 rounded-full bg-warning ring-2 ring-warning/20" />Congé</span>
        <span className="flex items-center gap-2"><span className="h-3 w-3 rounded-full bg-primary ring-2 ring-primary/20" />Récupération</span>
      </div>
    </Card>
  );
}

/** "0800" / "8:00" / "800" → "08:00". Renvoie "" si illisible. */
function normalizeTime(raw: string): string {
  const digits = raw.replace(/\D/g, "").slice(0, 4);
  if (digits.length < 3) {
    if (digits.length === 0) return "";
    const h = Number(digits);
    return h >= 0 && h <= 23 ? `${String(h).padStart(2, "0")}:00` : "";
  }
  const h = Number(digits.slice(0, digits.length - 2));
  const m = Number(digits.slice(-2));
  if (h > 23 || m > 59) return "";
  return `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}`;
}

/** Sortie = entrée + 8 h. */
function addEightHours(start: string): string {
  if (!start) return "";
  const [h, m] = start.split(":").map(Number);
  if (Number.isNaN(h) || Number.isNaN(m)) return "";
  const total = (h * 60 + m + 8 * 60) % (24 * 60);
  return `${String(Math.floor(total / 60)).padStart(2, "0")}:${String(total % 60).padStart(2, "0")}`;
}

function StartTimeInput({
  label,
  value,
  onCommit,
  optional = false,
}: {
  label: string;
  value: string;
  onCommit: (v: string) => void;
  optional?: boolean;
}) {
  const [draft, setDraft] = useState<string | null>(null);
  const shown = draft ?? (value ? value.slice(0, 5) : "");
  const commit = () => {
    if (draft === null) return;
    const v = normalizeTime(draft);
    setDraft(null);
    if (v !== (value ? value.slice(0, 5) : "")) onCommit(v);
  };
  return (
    <Input
      type="time"
      step={60}
      aria-label={label}
      className="h-11 min-w-0 w-full border border-current/30 bg-background px-1 text-center font-mono !text-sm font-medium shadow-none focus-visible:ring-1"
      value={shown}
      onChange={(e) => setDraft(e.target.value)}
      onBlur={commit}
      onKeyDown={(e) => {
        if (e.key === "Enter") (e.target as HTMLInputElement).blur();
      }}
    />
  );
}
