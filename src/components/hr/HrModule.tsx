import { NameSelect } from "@/components/ui/name-select";
import { Fragment, useCallback, useEffect, useMemo, useState } from "react";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { toast } from "sonner";
import { DropdownMenu, DropdownMenuContent, DropdownMenuLabel, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { Checkbox } from "@/components/ui/checkbox";
import { ListFilter } from "lucide-react";
import { BarChart3, CalendarDays, CalendarIcon, ChevronLeft, ChevronRight, Clock, Download, Plus, RefreshCw, Sun, Trash2, Users } from "lucide-react";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Calendar } from "@/components/ui/calendar";
import { useAuth } from "@/contexts/AuthContext";
import type { AttendancePunch } from "@/lib/attendanceData";
import {
  addBalanceEntry,
  addHoliday,
  DAY_TYPES,
  DAY_TYPE_LABELS,
  DOW_LABELS,
  deleteBalanceEntry,
  deleteHoliday,
  fixedMoroccanHolidays,
  formatFr,
  getBalanceEntries,
  getHolidays,
  createHrAgent,
  deleteHrAgent,
  getHrAgents,
  getPunchesRange,
  getSchedules,
  getShiftTimes,
  saveShiftTime,
  shiftStartMap,
  SHIFT_LABELS,
  SHIFT_ROLE_LABELS,
  WEEKDAYS,
  type PdvShiftTime,
  type ShiftRole,
  type WorkShift,
  isoDate,
  POSTES,
  saveSchedule,
  updateAgentHr,
  weekDays,
  weekStart,
  type DayType,
  type HrAgent,
  type HrBalanceEntry,
  type HrHoliday,
  type HrSchedule,
} from "@/lib/hrData";
import { ANNUAL_OVERTIME_CAP_HOURS, computeBalance, computeDay, computeOvertimeCounters, downloadCsv, formatHours, formatMinutes, isPlannedWorkDay, missingWeeklyRest, reportDayCounts, toCsv } from "@/lib/hrCompute";
import { PlanningGrid, addWeek } from "./PlanningGrid";

type View = "planning" | "agents" | "horaires" | "soldes" | "feries" | "suivi";
type SuiviSection = "soldes" | "rapports";

export function HrModule() {
  const { pdvId, pdvs, can, isAdmin } = useAuth();
  const isRh = isAdmin || can("manage_hr");
  const scopePdvIds = useMemo(
    () => (isRh ? pdvs.map((p) => p.id) : pdvId ? [pdvId] : []),
    [isRh, pdvs, pdvId],
  );

  const [view, setView] = useState<View>("planning");
  const [suiviSection, setSuiviSection] = useState<SuiviSection>("soldes");
  const [agents, setAgents] = useState<HrAgent[]>([]);
  const [holidays, setHolidays] = useState<HrHoliday[]>([]);
  const [balances, setBalances] = useState<HrBalanceEntry[]>([]);
  const [allSchedules, setAllSchedules] = useState<HrSchedule[]>([]);
  const [loading, setLoading] = useState(true);

  const reload = useCallback(async () => {
    if (scopePdvIds.length === 0) return;
    setLoading(true);
    try {
      const year = new Date().getFullYear();
      const [a, h, b, s] = await Promise.all([
        getHrAgents(scopePdvIds),
        getHolidays(`${year - 1}-01-01`, `${year + 1}-12-31`),
        getBalanceEntries(scopePdvIds),
        getSchedules(scopePdvIds, `${year}-01-01`, `${year}-12-31`),
      ]);
      setAgents(a);
      setHolidays(h);
      setBalances(b);
      setAllSchedules(s);
    } catch (e: any) {
      toast.error(e?.message ?? "Chargement impossible");
    } finally {
      setLoading(false);
    }
  }, [scopePdvIds]);

  useEffect(() => {
    void reload();
  }, [reload]);

  const tabs: { id: View; label: string; icon: any }[] = [
    { id: "agents", label: "Employés", icon: Users },
    { id: "horaires", label: "Horaires shifts", icon: Clock },
    { id: "planning", label: "Planning", icon: CalendarDays },
    { id: "feries", label: "Jours fériés", icon: CalendarDays },
    { id: "suivi", label: "Congés & Rapports", icon: BarChart3 },
  ];

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-2">
        {tabs.map((t) => (
          <Button key={t.id} size="sm" variant={view === t.id ? "default" : "outline"} onClick={() => setView(t.id)}>
            <t.icon className="w-4 h-4 mr-1" /> {t.label}
          </Button>
        ))}
        <Button variant="ghost" size="sm" onClick={() => void reload()} disabled={loading}>
          <RefreshCw className={`w-4 h-4 ${loading ? "animate-spin" : ""}`} />
        </Button>
        {isRh && <Badge variant="secondary">Vue RH — tous les PDV</Badge>}
      </div>

      {view === "planning" && (
        <PlanningGrid
          agents={agents}
          holidays={holidays}
          isRh={isRh}
          onChanged={reload}
          showLevelToggle={false}
          agentsReadOnly
          groupedCategories="rh"
        />
      )}
      {view === "agents" && <AgentsHrView agents={agents} onChanged={reload} />}
      {view === "horaires" && <ShiftTimesView canEdit={isRh} />}
      {view === "feries" && <HolidaysView holidays={holidays} canEdit={isRh} onChanged={reload} />}
      {view === "suivi" && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center gap-2 border-b pb-3">
            <Button
              size="sm"
              variant={suiviSection === "soldes" ? "default" : "outline"}
              onClick={() => setSuiviSection("soldes")}
            >
              <Sun className="w-4 h-4 mr-1" /> Congés & Récup
            </Button>
            <Button
              size="sm"
              variant={suiviSection === "rapports" ? "default" : "outline"}
              onClick={() => setSuiviSection("rapports")}
            >
              <BarChart3 className="w-4 h-4 mr-1" /> Rapports
            </Button>
          </div>
          {suiviSection === "soldes" ? (
            <BalancesView agents={agents} schedules={allSchedules} entries={balances} holidays={holidays} onChanged={reload} />
          ) : (
            <ReportsView agents={agents} holidays={holidays} scopePdvIds={scopePdvIds} isRh={isRh} />
          )}
        </div>
      )}
    </div>
  );
}

/* ------------------------------------------------------------------ Horaires de shift par PDV */

function ShiftTimesView({ canEdit }: { canEdit: boolean }) {
  const { pdvs } = useAuth();
  const [rows, setRows] = useState<PdvShiftTime[]>([]);
  const [draft, setDraft] = useState<Record<string, { start: string; end: string }>>({});
  const [busy, setBusy] = useState<string | null>(null);
  const [pdvSel, setPdvSel] = useState<string>("");
  const [role, setRole] = useState<ShiftRole>("manager");

  const load = useCallback(async () => {
    try {
      const data = await getShiftTimes();
      setRows(data);
      const d: Record<string, { start: string; end: string }> = {};
      data.forEach((r) => {
        d[`${r.pdv_id}|${r.role ?? "manager"}|${r.shift}|${r.day_of_week}`] = {
          start: r.start_time ?? "",
          end: r.end_time ?? "",
        };
      });
      setDraft(d);
    } catch (e: any) {
      toast.error(e?.message ?? "Chargement impossible");
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const normPdv = (s: string | null | undefined) =>
    (s ?? "").trim().toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
  /** PDV masqués dans « Horaires shifts » (identiques à la liste de Planning). */
  const hiddenShiftPdvs = useMemo(
    () => new Set(["admin mohammedia", "mohammedia", "mansouria", "miramar"]),
    [],
  );
  const visiblePdvs = useMemo(() => pdvs.filter((p) => !hiddenShiftPdvs.has(normPdv(p.name))), [pdvs, hiddenShiftPdvs]);

  useEffect(() => {
    if ((!pdvSel || hiddenShiftPdvs.has(normPdv(pdvs.find((p) => p.id === pdvSel)?.name))) && visiblePdvs.length) {
      setPdvSel(visiblePdvs[0].id);
    }
  }, [pdvs, pdvSel, visiblePdvs, hiddenShiftPdvs]);

  const shifts: WorkShift[] = ["matin", "apres_midi"];

  const save = async (pdv_id: string, shift: WorkShift, day_of_week: number) => {
    const key = `${pdv_id}|${role}|${shift}|${day_of_week}`;
    const v = draft[key];
    if (!v?.start) {
      toast.error("Indiquez l'heure de début");
      return;
    }
    setBusy(key);
    try {
      await saveShiftTime({ pdv_id, shift, day_of_week, start_time: v.start, end_time: v.end || null, role });
      toast.success("Horaire enregistré");
      await load();
    } catch (e: any) {
      toast.error(e?.message ?? "Enregistrement impossible");
    } finally {
      setBusy(null);
    }
  };

  const saveAll = async () => {
    if (!pdvSel) return;
    setBusy("all");
    try {
      for (const sh of shifts) {
        for (const d of WEEKDAYS) {
          const v = draft[`${pdvSel}|${role}|${sh}|${d.value}`];
          if (!v?.start) continue;
          await saveShiftTime({
            pdv_id: pdvSel,
            shift: sh,
            day_of_week: d.value,
            start_time: v.start,
            end_time: v.end || null,
            role,
          });
        }
      }
      toast.success("Horaires de la semaine enregistrés");
      await load();
    } catch (e: any) {
      toast.error(e?.message ?? "Enregistrement impossible");
    } finally {
      setBusy(null);
    }
  };

  const setField = (key: string, field: "start" | "end", value: string) =>
    setDraft((d) => ({ ...d, [key]: { start: d[key]?.start ?? "", end: d[key]?.end ?? "", [field]: value } }));

  return (
    <Card className="p-4 space-y-3">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h3 className="font-semibold">Horaires des shifts par jour et par point de vente</h3>
          <p className="text-xs text-muted-foreground">
            Heure de début (et fin facultative) du matin et de l'après-midi pour chaque jour de la semaine — utilisée
            pour calculer le retard des managers, caissiers, ménage et sécurité.
          </p>
          <div className="mt-2 inline-flex rounded-md border bg-muted/40 p-0.5">
            {(Object.keys(SHIFT_ROLE_LABELS) as ShiftRole[]).map((r) => (
              <button
                key={r}
                type="button"
                onClick={() => setRole(r)}
                className={`rounded px-3 py-1 text-xs font-medium transition-colors ${
                  role === r ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:text-foreground"
                }`}
              >
                {SHIFT_ROLE_LABELS[r]}
              </button>
            ))}
          </div>
        </div>
        <div className="flex items-end gap-2">
          <div>
            <label className="text-xs text-muted-foreground">Point de vente</label>
            <select
              className="h-9 w-48 rounded-md border bg-background px-2 text-sm"
              value={pdvSel}
              onChange={(e) => setPdvSel(e.target.value)}
            >
              {visiblePdvs.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                </option>
              ))}
            </select>
          </div>
          {canEdit && (
            <Button size="sm" disabled={busy === "all"} onClick={() => void saveAll()}>
              Tout enregistrer
            </Button>
          )}
        </div>
      </div>

      <div className="overflow-x-auto">
        <table className="w-full text-sm">
          <thead className="bg-muted/50">
            <tr className="text-left">
              <th className="p-2">Jour</th>
              {shifts.map((sh) => (
                <th key={sh} className="p-2" colSpan={2}>
                  {SHIFT_LABELS[sh]}
                </th>
              ))}
              <th className="p-2"></th>
            </tr>
            <tr className="text-left text-xs text-muted-foreground">
              <th className="p-2"></th>
              {shifts.map((sh) => (
                <Fragment key={sh}>
                  <th className="p-2 font-normal">Début</th>
                  <th className="p-2 font-normal">Fin</th>
                </Fragment>
              ))}
              <th className="p-2"></th>
            </tr>
          </thead>
          <tbody>
            {WEEKDAYS.map((d) => (
              <tr key={d.value} className="border-t">
                <td className="p-2 whitespace-nowrap font-medium">{d.label}</td>
                {shifts.map((sh) => {
                  const key = `${pdvSel}|${role}|${sh}|${d.value}`;
                  const v = draft[key] ?? { start: "", end: "" };
                  return (
                    <Fragment key={sh}>
                      <td className="p-2">
                        <Input
                          type="time"
                          className="h-9 w-28"
                          value={v.start}
                          disabled={!canEdit || !pdvSel}
                          onChange={(e) => setField(key, "start", e.target.value)}
                        />
                      </td>
                      <td className="p-2">
                        <Input
                          type="time"
                          className="h-9 w-28"
                          value={v.end}
                          disabled={!canEdit || !pdvSel}
                          onChange={(e) => setField(key, "end", e.target.value)}
                        />
                      </td>
                    </Fragment>
                  );
                })}
                <td className="p-2">
                  {canEdit &&
                    shifts.map((sh) => {
                      const key = `${pdvSel}|${role}|${sh}|${d.value}`;
                      return busy === key ? (
                        <span key={sh} className="text-xs text-muted-foreground">
                          …
                        </span>
                      ) : null;
                    })}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {rows.length === 0 && (
        <p className="text-xs text-muted-foreground">Aucun horaire enregistré pour le moment.</p>
      )}
    </Card>
  );
}

/* ------------------------------------------------------------------ Agents RH */

function AgentsHrView({ agents, onChanged }: { agents: HrAgent[]; onChanged: () => Promise<void> | void }) {
  const { pdvs, pdvId } = useAuth();
  const [name, setName] = useState("");
  const [poste, setPoste] = useState("");
  const [level, setLevel] = useState<"agent" | "manager" | "direction">("agent");
  const [hire, setHire] = useState("");
  const [newPdvId, setNewPdvId] = useState<string>(pdvId ?? "");
  const [busy, setBusy] = useState(false);
  const [showList, setShowList] = useState(false);
  const [search, setSearch] = useState("");
  const [filterPdv, setFilterPdv] = useState("");
  const [filterPoste, setFilterPoste] = useState("");
  /** PDV masqués dans les filtres (identiques à la liste de Planning). */
  const hiddenFilterPdvs = useMemo(
    () => new Set(["admin mohammedia", "mohammedia", "mansouria", "miramar"]),
    [],
  );
  const normPdvName = (s: string | null | undefined) =>
    (s ?? "").trim().toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
  const filterablePdvs = useMemo(
    () => pdvs.filter((p) => !hiddenFilterPdvs.has(normPdvName(p.name))),
    [pdvs, hiddenFilterPdvs],
  );
  const filteredAgents = agents.filter((a) => {
    if (search.trim() && !a.full_name.toLowerCase().includes(search.trim().toLowerCase())) return false;
    if (filterPdv === "__all__") {
      if (!a.multi_pdv) return false;
    } else if (filterPdv && a.pdv_id !== filterPdv) return false;
    if (filterPoste && (a.poste ?? "") !== filterPoste) return false;
    return true;
  });

  const save = async (id: string, patch: any) => {
    try {
      await updateAgentHr(id, patch);
      await onChanged();
    } catch (e: any) {
      toast.error(e?.message ?? "Enregistrement impossible");
    }
  };

  const add = async () => {
    const isAllPdvs = newPdvId === "__all__";
    if (!newPdvId) {
      toast.error("Choisissez le point de vente");
      return;
    }
    if (!name.trim()) return;
    // PDV « d'attache » obligatoire en base : on prend le PDV courant (ou le 1er) quand « Tous les PDV ».
    const effectivePdvId = isAllPdvs ? (pdvId ?? pdvs[0]?.id ?? "") : newPdvId;
    if (!effectivePdvId) {
      toast.error("Aucun point de vente disponible");
      return;
    }
    setBusy(true);
    try {
      await createHrAgent({
        pdv_id: effectivePdvId,
        full_name: name,
        poste: poste || null,
        hire_date: hire || null,
        staff_level: level,
        multi_pdv: isAllPdvs,
      });
      setName("");
      setPoste("");
      setHire("");
      toast.success("Employé ajouté");
      await onChanged();
    } catch (e: any) {
      toast.error(e?.message ?? "Ajout impossible");
    } finally {
      setBusy(false);
    }
  };

  const remove = async (a: HrAgent) => {
    if (!confirm(`Supprimer ${a.full_name} ? Son planning sera également supprimé.`)) return;
    try {
      await deleteHrAgent(a.id);
      toast.success("Employé supprimé");
      await onChanged();
    } catch (e: any) {
      toast.error(e?.message ?? "Suppression impossible");
    }
  };

  return (
    <div className="space-y-2">
      <Card className="p-3 grid gap-2 sm:grid-cols-6 items-end">
        <div className="sm:col-span-2">
          <label className="text-[11px] text-muted-foreground">Nom et prénom</label>
          <Input
            className="h-9"
            value={name}
            placeholder="Nouvel employé"
            onChange={(e) => setName(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && void add()}
          />
        </div>
        <div>
          <label className="text-[11px] text-muted-foreground">Point de vente</label>
          <select
            className="h-9 w-full rounded border bg-background px-2 text-sm"
            value={newPdvId}
            onChange={(e) => setNewPdvId(e.target.value)}
          >
            <option value="">PDV…</option>
            <option value="__all__">Tous les PDV</option>
            {pdvs.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name}
              </option>
            ))}
          </select>
        </div>
        <select
          className="h-9 rounded border bg-background px-2 text-sm"
          value={level}
          onChange={(e) => {
            const v = e.target.value as any;
            setLevel(v);
            if (v !== "agent") setPoste("");
          }}
        >
          <option value="agent">Collaborateur</option>
          <option value="manager">Manager</option>
          <option value="direction">Direction</option>
        </select>
        <select
          className="h-9 rounded border bg-background px-2 text-sm disabled:opacity-50 disabled:cursor-not-allowed"
          value={poste}
          onChange={(e) => setPoste(e.target.value)}
          disabled={level !== "agent"}
        >
          <option value="">{level !== "agent" ? "Poste non requis" : "Poste…"}</option>
          {POSTES.map((p) => (
            <option key={p} value={p}>
              {p}
            </option>
          ))}
        </select>
        <div className="flex gap-2 items-end min-w-0">
          <Popover>
            <PopoverTrigger asChild>
              <Button
                variant="outline"
                className="h-9 min-w-0 flex-1 justify-start gap-2 font-normal px-3 [&>span]:truncate"
              >
                <CalendarIcon className="h-4 w-4 text-primary" />
                {hire ? hire.split("-").reverse().join("/") : "Date d'embauche"}
              </Button>
            </PopoverTrigger>
            <PopoverContent className="w-auto p-0" align="start">
              <Calendar
                mode="single"
                selected={hire ? new Date(hire) : undefined}
                onSelect={(d) => {
                  if (!d) return;
                  const y = d.getFullYear();
                  const m = String(d.getMonth() + 1).padStart(2, "0");
                  const day = String(d.getDate()).padStart(2, "0");
                  setHire(`${y}-${m}-${day}`);
                }}
                initialFocus
                className="p-3 pointer-events-auto"
              />
            </PopoverContent>
          </Popover>
          <Button
            className="h-9 w-9 shrink-0 p-0"
            onClick={() => void add()}
            disabled={busy || !name.trim()}
            title="Ajouter l'employé"
          >
            <Plus className="w-4 h-4" />
          </Button>
        </div>
      </Card>

      <div className="flex flex-wrap items-center gap-2">
        <Button variant="outline" size="sm" onClick={() => setShowList((v) => !v)}>
          {showList ? "Masquer" : "Afficher"} la liste des employés ({agents.length})
        </Button>
        {showList && (
          <>
            <Input
              className="h-9 max-w-[200px]"
              placeholder="Filtrer par nom…"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
            <select
              className="h-9 rounded border bg-background px-2 text-sm"
              value={filterPdv}
              onChange={(e) => setFilterPdv(e.target.value)}
            >
              <option value="">Tous les PDV</option>
              <option value="__all__">Multi-PDV</option>
              {filterablePdvs.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                </option>
              ))}
            </select>
            <select
              className="h-9 rounded border bg-background px-2 text-sm"
              value={filterPoste}
              onChange={(e) => setFilterPoste(e.target.value)}
            >
              <option value="">Tous les postes</option>
              {POSTES.map((p) => (
                <option key={p} value={p}>
                  {p}
                </option>
              ))}
            </select>
            {(search.trim() || filterPdv || filterPoste) && (
              <Button
                variant="ghost"
                size="sm"
                onClick={() => {
                  setSearch("");
                  setFilterPdv("");
                  setFilterPoste("");
                }}
              >
                Réinitialiser
              </Button>
            )}
          </>
        )}
      </div>

      {showList && filteredAgents.map((a) => {
        const isManager = (a.staff_level ?? "agent") !== "agent";
        return (
        <Card key={a.id} className="p-3 grid gap-2 sm:grid-cols-5 items-center">
          <div>
            <p className="font-medium">{a.full_name}</p>
            <p className="text-xs text-muted-foreground">
              {a.multi_pdv ? "Tous les PDV" : pdvs.find((p) => p.id === a.pdv_id)?.name ?? ""}
            </p>
          </div>
          <select
            className="h-9 rounded border bg-background px-2 text-sm disabled:opacity-50 disabled:cursor-not-allowed"
            value={a.poste ?? ""}
            onChange={(e) => void save(a.id, { poste: e.target.value || null })}
            disabled={isManager}
            title={isManager ? "Poste non requis pour un manager" : undefined}
          >
            <option value="">{isManager ? "Poste non requis" : "Poste…"}</option>
            {POSTES.map((p) => (
              <option key={p} value={p}>
                {p}
              </option>
            ))}
          </select>
          <select
            className="h-9 rounded border bg-background px-2 text-sm"
            value={a.staff_level ?? "agent"}
            onChange={(e) => {
              const v = e.target.value as any;
              void save(a.id, v !== "agent" ? { staff_level: v, poste: null } : { staff_level: v });
            }}
          >
            <option value="agent">Collaborateur</option>
            <option value="manager">Manager</option>
            <option value="direction">Direction</option>
          </select>
          <div>
            <label className="text-[11px] text-muted-foreground">Date d'embauche</label>
            <Input
              type="date"
              className="h-9"
              value={a.hire_date ?? ""}
              onChange={(e) => void save(a.id, { hire_date: e.target.value || null })}
            />
          </div>
          <div className="flex justify-end">
            <Button variant="ghost" size="icon" onClick={() => void remove(a)}>
              <Trash2 className="w-4 h-4 text-destructive" />
            </Button>
          </div>
        </Card>
        );
      })}
      {showList && filteredAgents.length === 0 && (
        <Card className="p-6 text-center text-sm text-muted-foreground">
          {search.trim() ? "Aucun employé ne correspond à cette recherche." : "Aucun employé. Ajoutez-les ci-dessus ou enrôlez-les dans le module Pointage."}
        </Card>
      )}
    </div>
  );
}

/* ------------------------------------------------------------------ Soldes */

function BalancesView({
  agents,
  schedules,
  entries,
  holidays,
  onChanged,
}: {
  agents: HrAgent[];
  schedules: HrSchedule[];
  entries: HrBalanceEntry[];
  holidays: HrHoliday[];
  onChanged: () => Promise<void> | void;
}) {
  const { pdvs } = useAuth();
  const today = isoDate(new Date());
  // Pointages de l'année : la récupération d'un férié n'est créditée que sur pointage réel.
  const [punchedByAgent, setPunchedByAgent] = useState<Record<string, string[]>>({});
  useEffect(() => {
    const pdvIds = Array.from(new Set(agents.map((a) => a.pdv_id)));
    if (pdvIds.length === 0) return;
    const year = new Date().getFullYear();
    void getPunchesRange(pdvIds, `${year}-01-01`, today)
      .then((rows) => {
        const map: Record<string, Set<string>> = {};
        (rows as any[]).forEach((p) => {
          if (!p.agent_id) return;
          (map[p.agent_id] ??= new Set()).add(p.punch_date);
        });
        setPunchedByAgent(Object.fromEntries(Object.entries(map).map(([k, v]) => [k, Array.from(v)])));
      })
      .catch(() => {});
  }, [agents, today]);
  const holidayDates = useMemo(() => holidays.map((h) => h.holiday_date), [holidays]);
  // Solde de départ (report à la date de démarrage de l'application)
  const [showOpening, setShowOpening] = useState(false);
  const [oAgentId, setOAgentId] = useState("");
  const [oLeave, setOLeave] = useState("0");
  const [oRecup, setORecup] = useState("0");
  const [oDate, setODate] = useState(today);

  // Filtres
  const [fPdv, setFPdv] = useState("all");
  const [fSearch, setFSearch] = useState("");

  const visibleAgents = useMemo(
    () =>
      agents.filter((a) => {
        if (fPdv !== "all" && !a.multi_pdv && a.pdv_id !== fPdv) return false;
        if (fSearch.trim() && !a.full_name.toLowerCase().includes(fSearch.trim().toLowerCase())) return false;
        return true;
      }),
    [agents, fPdv, fSearch],
  );

  const visibleAgentIds = useMemo(() => new Set(visibleAgents.map((a) => a.id)), [visibleAgents]);

  const visibleEntries = useMemo(
    () =>
      entries.filter((e) => {
        if (!visibleAgentIds.has(e.agent_id)) return false;
        return true;
      }),
    [entries, visibleAgentIds],
  );

  const addOpening = async () => {
    const agent = agents.find((a) => a.id === oAgentId);
    if (!agent) {
      toast.error("Choisissez un employé");
      return;
    }
    if (oDate > today) {
      toast.error("La date ne peut pas dépasser aujourd'hui");
      return;
    }
    const leaveDays = Number(oLeave) || 0;
    const recupDays = Number(oRecup) || 0;
    try {
      // Un nouveau solde de départ remplace l'ancien pour cet employé.
      for (const old of entries.filter(
        (e) => e.agent_id === agent.id && (e.kind === "conge_ouverture" || e.kind === "recup_ouverture"),
      )) {
        await deleteBalanceEntry(old.id);
      }
      await addBalanceEntry({
        pdv_id: agent.pdv_id,
        agent_id: agent.id,
        kind: "conge_ouverture" as any,
        days: leaveDays,
        entry_date: oDate,
        reason: "Solde de départ — congés restants",
      });
      await addBalanceEntry({
        pdv_id: agent.pdv_id,
        agent_id: agent.id,
        kind: "recup_ouverture" as any,
        days: recupDays,
        entry_date: oDate,
        reason: "Solde de départ — récupérations restantes",
      });
      toast.success("Solde de départ enregistré");
      await onChanged();
    } catch (e: any) {
      toast.error(e?.message ?? "Enregistrement impossible");
    }
  };

  return (
    <div className="space-y-3">

      <Card className="p-3 space-y-2">
        <div className="flex items-center justify-between gap-2">
          <div>
            <p className="text-sm font-semibold">Solde de départ (ce qui reste)</p>
            <p className="text-[11px] text-muted-foreground">
              Saisissez, pour chaque employé, les jours de congé et de récupération qui lui restent au jour du démarrage
              de l'application. Le calcul automatique repart ensuite à partir de cette date.
            </p>
          </div>
          <Button size="sm" variant={showOpening ? "secondary" : "outline"} onClick={() => setShowOpening((v) => !v)}>
            {showOpening ? "Fermer" : "Saisir un solde de départ"}
          </Button>
        </div>
        {showOpening && (
          <>
            <div className="grid gap-2 sm:grid-cols-4">
              <NameSelect
                className="h-9 rounded border bg-background px-2 text-sm"
                value={oAgentId}
                onChange={(e) => setOAgentId(e.target.value)}
              >
                <option value="">Employé…</option>
                {visibleAgents.map((a) => (
                  <option key={a.id} value={a.id}>
                    {a.full_name}
                  </option>
                ))}
              </NameSelect>
              <div>
                <label className="text-[11px] text-muted-foreground">Congés restants (j)</label>
                <Input type="number" step="0.5" value={oLeave} onChange={(e) => setOLeave(e.target.value)} className="h-9" />
              </div>
              <div>
                <label className="text-[11px] text-muted-foreground">Récup. restantes (j)</label>
                <Input type="number" step="0.5" value={oRecup} onChange={(e) => setORecup(e.target.value)} className="h-9" />
              </div>
              <div>
                <label className="text-[11px] text-muted-foreground">À la date du</label>
                <Input type="date" max={today} value={oDate} onChange={(e) => setODate(e.target.value)} className="h-9" />
              </div>
            </div>
            <Button size="sm" onClick={() => void addOpening()}>
              <Plus className="w-4 h-4 mr-1" /> Enregistrer le solde de départ
            </Button>
          </>
        )}
      </Card>

      <Card className="p-3 grid gap-2 sm:grid-cols-3 items-end">
        <div>
          <label className="text-[11px] text-muted-foreground">Point de vente</label>
          <select className="h-9 w-full rounded border bg-background px-2 text-sm" value={fPdv} onChange={(e) => setFPdv(e.target.value)}>
            <option value="all">Tous les PDV</option>
            {pdvs.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label className="text-[11px] text-muted-foreground">Recherche employé</label>
          <Input className="h-9" placeholder="Nom…" value={fSearch} onChange={(e) => setFSearch(e.target.value)} />
        </div>
        <div className="flex gap-2 items-end">
          <Button
            size="sm"
            variant="outline"
            onClick={() => {
              setFPdv("all");
              setFSearch("");
            }}
          >
            Réinit.
          </Button>
        </div>
      </Card>


      <div className="hr-header-scroll max-h-[65vh] overflow-auto rounded-md border border-border">
        <table className="w-full min-w-[850px] overflow-visible border-separate border-spacing-0 text-sm tabular-nums">
          <thead className="sticky top-0 z-40">
            <tr className="bg-primary text-primary-foreground">
              <th rowSpan={2} className="sticky left-0 z-10 bg-primary px-3 py-3 text-left min-w-[180px]">Employé</th>
              <th colSpan={3} className="px-3 py-2 text-center border-l border-primary-foreground/25">Congés (j)</th>
              <th colSpan={3} className="px-3 py-2 text-center border-l border-primary-foreground/25">Récupération (j)</th>
              <th rowSpan={2} className="px-3 py-3 text-right border-l border-primary-foreground/25">Total restant (j)</th>
            </tr>
            <tr className="bg-accent text-accent-foreground">
              {["Acquis", "Pris", "Restants", "Acquise", "Prise", "Restante"].map((label) => (
                <th key={label} className="px-3 py-2 text-right">{label}</th>
              ))}
            </tr>
          </thead>
          <tbody>
        {visibleAgents.map((a) => {
          const b = computeBalance({
            hireDate: a.hire_date,
            schedules: schedules.filter((s) => s.agent_id === a.id),
            entries: entries.filter((e) => e.agent_id === a.id),
            holidays: holidayDates,
            punchedDates: punchedByAgent[a.id] ?? [],
          });
          return (
            <tr key={a.id} className="border-b border-border odd:bg-card even:bg-muted/30">
              <td className="sticky left-0 z-10 bg-card px-3 py-3 border-b border-border">
                <p className="font-medium">{a.full_name}</p>
                <p className="text-xs text-muted-foreground">
                  Embauche : {a.hire_date ? formatFr(a.hire_date) : "non renseignée"}
                </p>
              </td>
              <td className="px-3 py-3 text-right border-b border-border">{b.accrued}</td>
              <td className="px-3 py-3 text-right border-b border-border">{b.leaveTaken}</td>
              <td className="px-3 py-3 text-right font-semibold text-primary border-b border-border">{b.leaveRemaining}</td>
              <td className="px-3 py-3 text-right border-l border-b border-border">{b.recupCredit}</td>
              <td className="px-3 py-3 text-right border-b border-border">{b.recupTaken}</td>
              <td className="px-3 py-3 text-right font-semibold text-primary border-b border-border">{b.recupRemaining}</td>
              <td className="px-3 py-3 text-right font-semibold border-l border-b border-border">{Number((b.leaveRemaining + b.recupRemaining).toFixed(2))}</td>
            </tr>
          );
        })}
          </tbody>
        </table>
        {visibleAgents.length === 0 && <p className="p-4 text-center text-sm text-muted-foreground">Aucun employé pour ces filtres.</p>}
      </div>

      {visibleEntries.length > 0 && (
        <details className="border-t border-border py-3 space-y-1">
          <summary className="cursor-pointer text-sm font-semibold mb-1">Historique des mouvements ({visibleEntries.length})</summary>
          {visibleEntries.slice(0, 40).map((e) => (
            <div key={e.id} className="flex items-center justify-between gap-2 text-xs border-b py-1">
              <span>
                {formatFr(e.entry_date)} — {agents.find((a) => a.id === e.agent_id)?.full_name ?? "?"} — {e.kind} — {e.days} j
                {e.reason ? ` — ${e.reason}` : ""}
              </span>
              <Button
                variant="ghost"
                size="icon"
                className="text-destructive shrink-0"
                aria-label="Supprimer le mouvement"
                onClick={async () => {
                  await deleteBalanceEntry(e.id);
                  await onChanged();
                }}
              >
                <Trash2 className="w-3.5 h-3.5" />
              </Button>
            </div>
          ))}
        </details>
      )}
    </div>
  );
}

/* ------------------------------------------------------------------ Jours fériés */

function HolidaysView({
  holidays,
  canEdit,
  onChanged,
}: {
  holidays: HrHoliday[];
  canEdit: boolean;
  onChanged: () => Promise<void> | void;
}) {
  const [date, setDate] = useState(isoDate(new Date()));
  const [label, setLabel] = useState("");

  const importFixed = async () => {
    const year = new Date().getFullYear();
    try {
      for (const h of fixedMoroccanHolidays(year)) await addHoliday(h.holiday_date, h.label);
      toast.success("Jours fériés nationaux importés");
      await onChanged();
    } catch (e: any) {
      toast.error(e?.message ?? "Import impossible");
    }
  };

  return (
    <div className="space-y-3">
      {canEdit && (
        <Card className="p-3 space-y-2">
          <div className="grid gap-2 sm:grid-cols-3">
            <Input type="date" value={date} onChange={(e) => setDate(e.target.value)} className="h-9" />
            <Input placeholder="Libellé (ex : Aïd Al Fitr)" value={label} onChange={(e) => setLabel(e.target.value)} className="h-9" />
            <div className="flex gap-2">
              <Button
                size="sm"
                onClick={async () => {
                  if (!label.trim()) return toast.error("Indiquez un libellé");
                  await addHoliday(date, label.trim());
                  setLabel("");
                  await onChanged();
                }}
              >
                <Plus className="w-4 h-4 mr-1" /> Ajouter
              </Button>
              <Button size="sm" variant="outline" onClick={() => void importFixed()}>
                Importer fériés {new Date().getFullYear()}
              </Button>
            </div>
          </div>
          <p className="text-xs text-muted-foreground">
            Les fêtes religieuses (Aïd, Nouvel An hégirien, Aïd Al Mawlid) changent chaque année : ajoutez-les à la main.
          </p>
        </Card>
      )}
      <Card className="p-3 space-y-1">
        {holidays.map((h) => (
          <div key={h.id} className="flex items-center justify-between gap-2 border-b py-1 text-sm">
            <span>
              {formatFr(h.holiday_date)} — {h.label}
            </span>
            {canEdit && (
              <button
                className="text-destructive"
                onClick={async () => {
                  await deleteHoliday(h.id);
                  await onChanged();
                }}
              >
                <Trash2 className="w-4 h-4" />
              </button>
            )}
          </div>
        ))}
        {holidays.length === 0 && <p className="text-sm text-muted-foreground text-center py-4">Aucun jour férié enregistré.</p>}
      </Card>
    </div>
  );
}

/* ------------------------------------------------------------------ Rapports */

function ReportsView({
  agents,
  holidays,
  scopePdvIds,
  isRh,
}: {
  agents: HrAgent[];
  holidays: HrHoliday[];
  scopePdvIds: string[];
  isRh: boolean;
}) {
  const { pdvs } = useAuth();
  const today = isoDate(new Date());
  const [from, setFrom] = useState(weekStart(today));
  const [to, setTo] = useState(today);
  const [agentId, setAgentId] = useState("");
  const [pdvFilter, setPdvFilter] = useState("");
  const [search, setSearch] = useState("");
  const [rows, setRows] = useState<ReturnType<typeof computeDay>[]>([]);
  const [reportSchedules, setReportSchedules] = useState<HrSchedule[]>([]);
  const [loading, setLoading] = useState(false);

  const matchesName = (name: string) =>
    !search.trim() || name.toLowerCase().includes(search.trim().toLowerCase());
  const visibleAgents = agents.filter((a) => matchesName(a.full_name));

  const run = async () => {
    const ids = pdvFilter ? [pdvFilter] : scopePdvIds;
    if (ids.length === 0) return;
    setLoading(true);
    try {
      const [punches, schedules, shiftRows] = await Promise.all([
        getPunchesRange(ids, from, to),
        getSchedules(ids, from, to),
        getShiftTimes(),
      ]);
      const shiftStarts = shiftStartMap(shiftRows);
      const holidayMap = new Map(holidays.map((h) => [h.holiday_date, h.label]));
      const targetAgents = agents.filter(
        (a) =>
          (ids.includes(a.pdv_id) ||
            schedules.some((s) => s.agent_id === a.id) ||
            (punches as AttendancePunch[]).some((p) => p.agent_id === a.id)) &&
          (agentId ? a.id === agentId : matchesName(a.full_name)),
      );
      const out: ReturnType<typeof computeDay>[] = [];
      const dates: string[] = [];
      for (let d = from; d <= to; ) {
        dates.push(d);
        const nd = new Date(`${d}T12:00:00`);
        nd.setDate(nd.getDate() + 1);
        d = isoDate(nd);
      }
      targetAgents.forEach((a) => {
        dates.forEach((date) => {
          const dayPunches = (punches as AttendancePunch[]).filter(
            (p) => p.agent_id === a.id && p.punch_date === date,
          );
          const sch = schedules.find((s) => s.agent_id === a.id && s.work_date === date) ?? null;
          if (!sch && dayPunches.length === 0) return;
          out.push(
            computeDay({
              date,
              agentId: a.id,
              agentName: a.full_name,
              staffLevel: a.staff_level,
              // PDV du jour : planning du jour, sinon PDV du pointage, sinon PDV actuel.
              pdvId: sch?.pdv_id ?? dayPunches[0]?.pdv_id ?? a.pdv_id,
              punches: dayPunches,
              schedule: sch,
              shiftStarts,
              shiftRole: (a.poste ?? "").toLowerCase().includes("caissier") ? "caissier" : "manager",
              holidayLabel: holidayMap.get(date) ?? null,
            }),
          );
        });
      });
      out.sort((x, y) => x.date.localeCompare(y.date) || x.agentName.localeCompare(y.agentName));
      setRows(out);
      setReportSchedules(schedules);
    } catch (e: any) {
      toast.error(e?.message ?? "Rapport impossible");
    } finally {
      setLoading(false);
    }
  };

  const [showManual, setShowManual] = useState(false);
  const [showStatut, setShowStatut] = useState(false);
  const [showHeures, setShowHeures] = useState(false);
  const [showWorkedDays, setShowWorkedDays] = useState(false);
  const [showAbsenceDays, setShowAbsenceDays] = useState(false);
  const [requestedHSup, setShowHSup] = useState(false);
  const [showRetard, setShowRetard] = useState(false);
  const [requestedRetardPause, setShowRetardPause] = useState(false);
  const isAgentRow = (id: string) => !["manager", "direction"].includes(agents.find((a) => a.id === id)?.staff_level ?? "agent");
  const hasAgentRows = rows.some((r) => isAgentRow(r.agentId));
  const showHSup = hasAgentRows && requestedHSup;
  const showRetardPause = hasAgentRows && requestedRetardPause;
  const suiviCols = [showStatut ? "Statut" : null, showManual ? "Pointage manuel" : null].filter(Boolean) as string[];
  const ecartCols = [showWorkedDays ? "Jours travaillés" : null, showAbsenceDays ? "Jours d’absence" : null, showHeures ? "Heures travaillées" : null, showHSup ? "H. sup." : null, showRetard ? "Retard" : null, showRetardPause ? "Retard pause" : null].filter(Boolean) as string[];
  const groupStarts = new Set(["Prévu", suiviCols[0], ecartCols[0]].filter(Boolean) as string[]);

  const totals = useMemo(() => {
    return rows.reduce(
      (acc, r) => ({
        worked: acc.worked + r.workedHours,
        workedDays: acc.workedDays + reportDayCounts(r).workedDays,
        overtime: acc.overtime + r.overtimeHours,
        late: acc.late + r.lateMinutes,
        pauseLate: acc.pauseLate + r.pauseLateMinutes,
        absences: acc.absences + reportDayCounts(r).absenceDays,
        conges: acc.conges + (r.dayType === "conge" ? 1 : 0),
        recups: acc.recups + (r.dayType === "recuperation" ? 1 : 0),
      }),
      { worked: 0, workedDays: 0, overtime: 0, late: 0, pauseLate: 0, absences: 0, conges: 0, recups: 0 },
    );
  }, [rows]);

  // Compteur d'heures supplémentaires par salarié (managers exclus) + alerte plafond légal 80 h/an.
  const overtimeCounters = useMemo(
    () => computeOvertimeCounters({ days: rows, agents, year: new Date(from).getFullYear() }),
    [rows, agents, from],
  );

  // Alerte repos hebdomadaire : semaines sans journée de repos complète.
  const restAlerts = useMemo(
    () => missingWeeklyRest({ schedules: reportSchedules, agents, from, to }),
    [reportSchedules, agents, from, to],
  );

  /** Récapitulatif mensuel signé : heures, absences, récupérations, corrections (auteur/motif) par salarié. */
  const exportMonthlySigned = () => {
    const byAgent = new Map<string, { name: string; worked: number; ot: number; abs: number; recup: number; manual: number }>();
    rows.forEach((r) => {
      const cur = byAgent.get(r.agentId) ?? { name: r.agentName, worked: 0, ot: 0, abs: 0, recup: 0, manual: 0 };
      cur.worked += r.workedHours;
      cur.ot += r.overtimeHours;
      if (r.absence) cur.abs += 1;
      if (r.dayType === "recuperation") cur.recup += 1;
      cur.manual += r.manualTypes.length;
      byAgent.set(r.agentId, cur);
    });
    const data = Array.from(byAgent.entries()).map(([id, v]) => ({
      Employé: v.name,
      "Heures travaillées": formatHours(v.worked),
      ...(hasAgentRows ? { "Heures sup.": isAgentRow(id) ? formatHours(v.ot) : "" } : {}),
      Absences: v.abs,
      "Jours récupération": v.recup,
      "Corrections manuelles": v.manual,
      "Signature employé": "",
      "Signature responsable": "",
    }));
    downloadCsv(`recapitulatif-mensuel-signe-${from}_${to}.csv`, toCsv(data));
  };

  const exportCsv = () => {
    const data = rows.map((r) => ({
      Date: formatFr(r.date),
      PDV: pdvs.find((p) => p.id === r.pdvId)?.name ?? "",
      Employé: r.agentName,
      Planifié: isPlannedWorkDay(r.dayType) ? "Oui" : "Non",
      Férié: r.holidayLabel ?? "",
      "Entrée prévue": r.plannedStart ?? "",
      Entrée: r.entree ?? "",
      ...(hasAgentRows ? { "Début pause": r.pauseStart ?? "", "Fin pause": r.pauseEnd ?? "" } : {}),
      Sortie: r.sortie ?? "",
      "Heures travaillées": formatHours(r.workedHours),
      ...(hasAgentRows ? { "Heures sup.": isAgentRow(r.agentId) ? formatHours(r.overtimeHours) : "" } : {}),
      "Retard": r.lateMinutes > 0 ? formatMinutes(r.lateMinutes) : "",
      ...(hasAgentRows ? { "Retard pause": r.pauseLateMinutes > 0 ? formatMinutes(r.pauseLateMinutes) : "" } : {}),
      Présence: r.present ? "Présent" : r.absence ? "Absence à justifier" : "—",
      "Pointage manuel": r.manualTypes.length ? `Oui (${r.manualTypes.join(", ")})` : "",
      "Correction (auteur / motif)": r.manualNotes.join(" | "),
    }));
    downloadCsv(`rapport-rh-${from}_${to}.csv`, toCsv(data));
  };

  return (
    <div className="space-y-3">
      <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5">
        <Input type="date" value={from} onChange={(e) => setFrom(e.target.value)} className="h-9" />
        <Input type="date" value={to} onChange={(e) => setTo(e.target.value)} className="h-9" />
        <Input
          placeholder="Rechercher un employé…"
          value={search}
          onChange={(e) => {
            setSearch(e.target.value);
            setAgentId("");
          }}
          className="h-9"
        />
        <NameSelect className="h-9 rounded border bg-background px-2 text-sm" value={agentId} onChange={(e) => setAgentId(e.target.value)}>
          <option value="">Tous les employés</option>
          {visibleAgents.map((a) => (
            <option key={a.id} value={a.id}>
              {a.full_name}
            </option>
          ))}
        </NameSelect>
        {isRh ? (
          <select className="h-9 rounded border bg-background px-2 text-sm" value={pdvFilter} onChange={(e) => setPdvFilter(e.target.value)}>
            <option value="">Tous les PDV</option>
            {pdvs.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name}
              </option>
            ))}
          </select>
        ) : (
          <div />
        )}
        <div className="col-span-full flex flex-wrap gap-2 border-t border-border pt-3">
          <Button size="sm" onClick={() => void run()} disabled={loading}>
            {loading ? "…" : "Afficher"}
          </Button>
          <Button size="sm" variant="outline" onClick={exportCsv} disabled={rows.length === 0}>
            <Download className="w-4 h-4 mr-1" /> Export
          </Button>
          <Button size="sm" variant="outline" onClick={exportMonthlySigned} disabled={rows.length === 0}>
            <Download className="w-4 h-4 mr-1" /> Récap. mensuel signé
          </Button>
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button size="sm" variant={showStatut || showManual || showWorkedDays || showAbsenceDays || showHeures || showHSup || showRetard || showRetardPause ? "secondary" : "outline"}>
                <ListFilter className="w-4 h-4 mr-1" />
                Détails
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="start" className="w-56">
              <DropdownMenuLabel>Suivi</DropdownMenuLabel>
              <label className="flex cursor-pointer items-center gap-2 px-2 py-1.5 text-sm">
                <Checkbox checked={showStatut} onCheckedChange={(v) => setShowStatut(v === true)} />
                Statut
              </label>
              <label className="flex cursor-pointer items-center gap-2 px-2 py-1.5 text-sm">
                <Checkbox checked={showManual} onCheckedChange={(v) => setShowManual(v === true)} />
                Pointage manuel
              </label>
              <DropdownMenuLabel className="mt-1 border-t pt-2">Temps &amp; écarts</DropdownMenuLabel>
              <label className="flex cursor-pointer items-center gap-2 px-2 py-1.5 text-sm">
                <Checkbox checked={showWorkedDays} onCheckedChange={(v) => setShowWorkedDays(v === true)} />
                Jours travaillés
              </label>
              <label className="flex cursor-pointer items-center gap-2 px-2 py-1.5 text-sm">
                <Checkbox checked={showAbsenceDays} onCheckedChange={(v) => setShowAbsenceDays(v === true)} />
                Jours d’absence
              </label>
              <label className="flex cursor-pointer items-center gap-2 px-2 py-1.5 text-sm">
                <Checkbox checked={showHeures} onCheckedChange={(v) => setShowHeures(v === true)} />
                Heures travaillées
              </label>
              <label className="flex cursor-pointer items-center gap-2 px-2 py-1.5 text-sm">
                <Checkbox disabled={!hasAgentRows} checked={showHSup} onCheckedChange={(v) => setShowHSup(v === true)} />
                H. sup.
              </label>
              <label className="flex cursor-pointer items-center gap-2 px-2 py-1.5 text-sm">
                <Checkbox checked={showRetard} onCheckedChange={(v) => setShowRetard(v === true)} />
                Retard
              </label>
              <label className="flex cursor-pointer items-center gap-2 px-2 py-1.5 text-sm">
                <Checkbox disabled={!hasAgentRows} checked={showRetardPause} onCheckedChange={(v) => setShowRetardPause(v === true)} />
                Retard pause
              </label>
            </DropdownMenuContent>
          </DropdownMenu>
          <Button
            size="sm"
            variant="ghost"
            onClick={() => {
              setSearch("");
              setAgentId("");
              setPdvFilter("");
            }}
          >
            Réinit.
          </Button>
        </div>
        {(search.trim() || agentId) && (
          <p className="col-span-full text-[11px] text-muted-foreground">
            {visibleAgents.length === 0
              ? `Aucun employé ne correspond à « ${search.trim()} ».`
              : `${visibleAgents.length} employé${visibleAgents.length > 1 ? "s" : ""} dans la liste.`}
          </p>
        )}
      </div>

      {rows.length > 0 && (
        <div className="flex flex-wrap gap-2 text-xs">
          {!showHeures && <Badge variant="secondary">Heures {formatHours(totals.worked)}</Badge>}
          {hasAgentRows && !showHSup && <Badge variant="secondary">Heures sup. {formatHours(totals.overtime)}</Badge>}
          {!showRetard && <Badge variant="secondary">Retard {formatMinutes(totals.late)}</Badge>}
          {hasAgentRows && !showRetardPause && <Badge variant="secondary">Retard pause {formatMinutes(totals.pauseLate)}</Badge>}
          {!showAbsenceDays && <Badge variant="destructive">Absences {totals.absences}</Badge>}
          <Badge variant="outline">Congés {totals.conges}</Badge>
          <Badge variant="outline">Récup {totals.recups}</Badge>
        </div>
      )}

      {rows.length > 0 &&
        overtimeCounters
          .filter((c) => c.overCap)
          .map((c) => (
            <div key={c.agentId} className="text-xs">
              <Badge variant="destructive">
                {c.agentName} : plafond légal {ANNUAL_OVERTIME_CAP_HOURS} h/an dépassé
              </Badge>
            </div>
          ))}

      {restAlerts.length > 0 && (
        <Card className="p-3 space-y-1 border-destructive/40">
          <p className="text-sm font-semibold text-destructive">Repos hebdomadaire manquant</p>
          <p className="text-[11px] text-muted-foreground">
            Semaines sans journée de repos complète (repos hebdomadaire obligatoire) :
          </p>
          {restAlerts.map((a) => (
            <div key={`${a.agentId}-${a.week}`} className="text-xs border-b py-1">
              {a.agentName} — semaine du {formatFr(a.week)}
            </div>
          ))}
        </Card>
      )}

      <div className="hr-header-scroll max-h-[65vh] overflow-auto rounded-md border border-border bg-card shadow-sm">
        <table
          className="hr-sticky-table text-xs text-center [&_th]:text-center"
          style={{ borderCollapse: "separate", borderSpacing: 0, width: "max-content", minWidth: "100%" }}
        >
          <thead className="sticky top-0 z-40">
            <tr className="bg-primary text-primary-foreground">
              <th rowSpan={2} className="hr-sticky-col hr-sticky-head px-3 py-3 whitespace-nowrap align-middle w-[112px] min-w-[112px] max-w-[112px]" style={{ position: "sticky", left: 0, zIndex: 45 }}>Date</th>
              <th rowSpan={2} className="hr-sticky-col hr-sticky-head px-3 py-3 whitespace-nowrap align-middle w-[176px] min-w-[176px] max-w-[176px]" style={{ position: "sticky", left: 112, zIndex: 45 }}>Employé</th>
              <th rowSpan={2} className="hr-sticky-col hr-sticky-head px-3 py-3 whitespace-nowrap align-middle w-[160px] min-w-[160px] max-w-[160px]" style={{ position: "sticky", left: 288, zIndex: 45 }}>PDV</th>
              <th rowSpan={2} className="px-3 py-3 whitespace-nowrap align-middle">Planifié</th>
              {((showStatut ? 1 : 0) + (showManual ? 1 : 0)) > 0 && (
                <th colSpan={(showStatut ? 1 : 0) + (showManual ? 1 : 0)} className="px-3 py-2.5 whitespace-nowrap border-l border-primary-foreground/25">Suivi</th>
              )}
              <th colSpan={hasAgentRows ? 5 : 3} className="px-3 py-2.5 whitespace-nowrap border-l border-primary-foreground/25">Pointages</th>
              {ecartCols.length > 0 && (
                <th colSpan={ecartCols.length} className="px-3 py-2.5 whitespace-nowrap border-l border-primary-foreground/25">Temps &amp; écarts</th>
              )}
            </tr>
            <tr className="bg-accent text-accent-foreground">
              {[
                ...suiviCols,
                "Prévu", "Entrée", ...(hasAgentRows ? ["Pause début", "Pause fin"] : []), "Sortie",
                ...ecartCols,
              ].map((h) => (
                <th
                  key={h}
                  className={`px-3 py-2.5 whitespace-nowrap ${groupStarts.has(h) ? "border-l-2 border-primary/25" : ""}`}
                >
                  {h}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr key={`${r.agentId}-${r.date}`}>
                <td className="hr-sticky-col px-3 py-2.5 w-[112px] min-w-[112px] max-w-[112px] truncate font-mono font-medium" style={{ position: "sticky", left: 0, zIndex: 25 }}>{formatFr(r.date)}</td>
                <td className="hr-sticky-col px-3 py-2.5 w-[176px] min-w-[176px] max-w-[176px] truncate font-semibold" style={{ position: "sticky", left: 112, zIndex: 25 }} title={r.agentName}>{r.agentName}</td>
                <td className="hr-sticky-col px-3 py-2.5 w-[160px] min-w-[160px] max-w-[160px] truncate font-medium" style={{ position: "sticky", left: 288, zIndex: 25 }} title={pdvs.find((p) => p.id === r.pdvId)?.name ?? "—"}>{pdvs.find((p) => p.id === r.pdvId)?.name ?? "—"}</td>
                <td className="px-3 py-2.5 whitespace-nowrap">
                  {isPlannedWorkDay(r.dayType) ? "Oui" : "Non"}
                  {r.isHoliday && <Badge className="ml-1 text-[9px]">Férié</Badge>}
                </td>
                {showStatut && (
                  <td className="hr-report-group-start px-3 py-2.5 whitespace-nowrap">
                    {r.absence ? (
                      <Badge variant="destructive">Absence à justifier</Badge>
                    ) : r.present ? (
                      <Badge variant="outline" className="border-success/30 bg-success/10 text-success">Présent</Badge>
                    ) : (
                      <Badge variant="secondary">{DAY_TYPE_LABELS[(r.dayType ?? "repos") as DayType]}</Badge>
                    )}
                  </td>
                )}
                {showManual && (
                <td className={`px-3 py-2.5 whitespace-nowrap ${!showStatut ? "hr-report-group-start" : ""}`}>
                    {r.manualTypes.length > 0 ? (
                      <Badge variant="outline" className="border-warning/40 bg-warning/10 text-warning-foreground" title={r.manualTypes.join(", ")}>
                        Manuel ({r.manualTypes.length})
                      </Badge>
                    ) : (
                      "—"
                    )}
                  </td>
                )}
                <td className="hr-report-group-start px-3 py-2.5 whitespace-nowrap font-mono">{r.plannedStart ?? "—"}</td>
                <td className="px-3 py-2.5 whitespace-nowrap font-mono">{r.entree ?? "—"}</td>
                {hasAgentRows && <td className="px-3 py-2.5 whitespace-nowrap font-mono">{r.pauseStart ?? "—"}</td>}
                {hasAgentRows && <td className="px-3 py-2.5 whitespace-nowrap font-mono">{r.pauseEnd ?? "—"}</td>}
                <td className="px-3 py-2.5 whitespace-nowrap font-mono">{r.sortie ?? "—"}</td>
                {showWorkedDays && <td className="hr-report-group-start px-3 py-2.5 whitespace-nowrap font-mono">{reportDayCounts(r).workedDays}</td>}
                {showAbsenceDays && <td className={`${ecartCols[0] === "Jours d’absence" ? "hr-report-group-start " : ""}px-3 py-2.5 whitespace-nowrap font-mono`}>{reportDayCounts(r).absenceDays}</td>}
                {showHeures && (
                  <td className={`${ecartCols[0] === "Heures travaillées" ? "hr-report-group-start " : ""}px-3 py-2.5 whitespace-nowrap font-mono font-semibold`}>{formatHours(r.workedHours)}</td>
                )}
                {showHSup && (
                  <td className={`${ecartCols[0] === "H. sup." ? "hr-report-group-start " : ""}px-3 py-2.5 whitespace-nowrap font-mono`}>{r.overtimeHours !== 0 ? formatHours(r.overtimeHours) : "—"}</td>
                )}
                {showRetard && (
                  <td className={`${ecartCols[0] === "Retard" ? "hr-report-group-start " : ""}px-3 py-2.5 whitespace-nowrap font-mono ${r.lateMinutes > 0 ? "text-destructive font-semibold" : ""}`}>
                    {r.lateMinutes > 0 ? formatMinutes(r.lateMinutes) : "—"}
                  </td>
                )}
                {showRetardPause && (
                  <td className={`${ecartCols[0] === "Retard pause" ? "hr-report-group-start " : ""}px-3 py-2.5 whitespace-nowrap font-mono ${r.pauseLateMinutes > 0 ? "text-destructive font-semibold" : ""}`}>
                    {r.pauseLateMinutes > 0 ? formatMinutes(r.pauseLateMinutes) : "—"}
                  </td>
                )}
              </tr>
            ))}
          </tbody>
          <tfoot className="border-t-2 border-primary/30 bg-accent font-semibold text-accent-foreground">
            <tr>
              <td colSpan={3} className="hr-sticky-col px-3 py-3 whitespace-nowrap uppercase" style={{ position: "sticky", left: 0, zIndex: 25 }}>Totaux</td>
              <td colSpan={(hasAgentRows ? 6 : 4) + (showStatut ? 1 : 0) + (showManual ? 1 : 0)} className="px-3 py-3"></td>
              {showWorkedDays && <td className="hr-report-group-start px-3 py-3 text-center font-mono">{totals.workedDays}</td>}
              {showAbsenceDays && <td className={`${ecartCols[0] === "Jours d’absence" ? "hr-report-group-start " : ""}px-3 py-3 text-center font-mono`}>{totals.absences}</td>}
              {showHeures && <td className={`${ecartCols[0] === "Heures travaillées" ? "hr-report-group-start " : ""}px-3 py-3 text-center font-mono`}>{formatHours(totals.worked)}</td>}
              {showHSup && <td className={`${ecartCols[0] === "H. sup." ? "hr-report-group-start " : ""}px-3 py-3 text-center font-mono`}>{formatHours(totals.overtime)}</td>}
              {showRetard && <td className={`${ecartCols[0] === "Retard" ? "hr-report-group-start " : ""}px-3 py-3 text-center font-mono`}>{formatMinutes(totals.late)}</td>}
              {showRetardPause && <td className={`${ecartCols[0] === "Retard pause" ? "hr-report-group-start " : ""}px-3 py-3 text-center font-mono`}>{formatMinutes(totals.pauseLate)}</td>}
            </tr>
          </tfoot>
        </table>
        {rows.length === 0 && (
          <p className="text-sm text-muted-foreground text-center py-6">
            Choisissez une période puis cliquez sur « Afficher ».
          </p>
        )}
      </div>
    </div>
  );
}
