import { useEffect, useMemo, useState } from "react";
import { useAuth } from "@/contexts/AuthContext";
import { supabase } from "@/integrations/supabase/client";
import { useCustomZones } from "@/lib/pdvZones";
import { CLEANING_ZONES as ALL_CLEANING_ZONES, CLEANING_ZONE_OFF_PREFIX, CleaningLog, CleaningStatus, addCleaningLog, deleteCleaningLog, getCleaningLogs, updateCleaningLog, arOf } from "@/lib/cleaningData";
import { OPERATORS } from "@/lib/operators";
import { MANAGERS } from "@/lib/managers";
import { useRosterAllowed, usePdvRoster } from "@/lib/roster";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Trash2, Check, X, Save, Sparkles, Pencil } from "lucide-react";
import { toast } from "sonner";
import { CleaningValidations } from "@/components/CleaningValidations";
import { QUALITY_ACCOUNT_EMAIL, setCleaningQuality } from "@/lib/cleaningData";

function ColHeaders({ showQuality = true }: { showQuality?: boolean }) {
  return (
    <div className="flex items-center gap-2 px-2 text-[11px] font-semibold text-muted-foreground">
      <div className="flex-1" />
      <div className="w-[76px] text-center">Manager</div>
      {showQuality && <div className="w-[76px] text-center">Service qualité</div>}
    </div>
  );
}

function QualityButtons({ value, canEdit, onSet }: { value: "C" | "NC" | null; canEdit: boolean; onSet: (v: "C" | "NC" | null) => void }) {
  return (
    <div className="flex gap-1 w-[76px] justify-center">
      {(["C", "NC"] as const).map((k) => (
        <button
          key={k}
          type="button"
          disabled={!canEdit}
          onClick={() => onSet(value === k ? null : k)}
          className={`px-2 py-1 text-xs font-semibold rounded-md border disabled:cursor-not-allowed ${value === k ? (k === "C" ? "bg-green-600 text-white border-green-600" : "bg-red-600 text-white border-red-600") : "bg-background " + (canEdit ? "" : "opacity-40")}`}
        >{k}</button>
      ))}
    </div>
  );
}

const CLEANING_EXTRA_OPERATORS = [
  "ANNINY HASSANIA",
  "HACHEM",
  "OUSSAMA BELGHZAL",
  "OTHMAN GHALMI",
  "KHADIJA AMROUG",
  "AYA EL BASTI",
  "SOUAD MOUBTASSIM",
  "ANASS ZNIBI",
  "HAMZA LAMRAMI",
  "ISSAM GRIMEJ",
  "ITRI HASNA",
  "SAFAA SADIKI",
  "ITRI HASNA / SAFAA SADIKI",
  "BOUIRANE MOHAMED",
  "MADIH SAID",
  "BADOU HAMID",
  "ADIL EL HANI",
  "OUSSAMA MOUBTASSIM",
  "MEHDI BAYN",
];

const CLEANING_OPERATORS = Array.from(new Set([...OPERATORS, ...CLEANING_EXTRA_OPERATORS]));

// Liste dédiée uniquement pour la zone "Toilettes client (Salle)"
const TOILETTES_SALLE_OPERATORS = ["Amina", "Bahija", "Fatimzahra", "Chifaa"];

const CLEANING_MANAGERS = MANAGERS;

function todayISO() {
  const d = new Date();
  const tz = d.getTimezoneOffset() * 60000;
  return new Date(d.getTime() - tz).toISOString().slice(0, 10);
}

export function CleaningManager() {
  const { pdvId: zonesPdvId } = useAuth();
  const [disabledZones, setDisabledZones] = useState<Set<string>>(new Set());
  useEffect(() => {
    if (!zonesPdvId) { setDisabledZones(new Set()); return; }
    supabase.from("pdv_permissions" as any).select("permission_key, allowed")
      .eq("pdv_id", zonesPdvId).like("permission_key", `${CLEANING_ZONE_OFF_PREFIX}%`)
      .then(({ data }) => setDisabledZones(new Set(((data ?? []) as any[]).filter((r) => r.allowed).map((r) => String(r.permission_key).slice(CLEANING_ZONE_OFF_PREFIX.length)))));
  }, [zonesPdvId]);
  const { zones: customCleaningZones } = useCustomZones(zonesPdvId, "cleaning");
  const MERGED_CLEANING_ZONES = useMemo(
    () => [...ALL_CLEANING_ZONES, ...customCleaningZones.map((c) => ({ key: c.key, label: c.label, tasks: c.tasks }))],
    [customCleaningZones],
  );
  const CLEANING_ZONES = useMemo(() => MERGED_CLEANING_ZONES.filter((z) => !disabledZones.has(z.key)), [disabledZones, MERGED_CLEANING_ZONES]);
  const [zoneKey, setZoneKey] = useState("");
  const zone = useMemo(() => CLEANING_ZONES.find((z) => z.key === zoneKey), [zoneKey, CLEANING_ZONES]);

  const [date, setDate] = useState(todayISO());
  const [collaborateur, setCollaborateur] = useState("");
  const [visa, setVisa] = useState("");
  const [qualityValidator, setQualityValidator] = useState<string | null>(null);
  const [qualityConformity, setQualityConformity] = useState<"C" | "NC" | null>(null);
  const [notes, setNotes] = useState("");
  const [tasks, setTasks] = useState<Record<string, CleaningStatus>>({});
  const [productionOff, setProductionOff] = useState(false);
  const [historyDate, setHistoryDate] = useState<string>("");
  const [logs, setLogs] = useState<CleaningLog[]>([]);
  const [saving, setSaving] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editTasks, setEditTasks] = useState<Record<string, CleaningStatus>>({});
  const [editNotes, setEditNotes] = useState("");
  const [editVisa, setEditVisa] = useState("");
  const [editQualityValidator, setEditQualityValidator] = useState<string | null>(null);
  const [editQualityConformity, setEditQualityConformity] = useState<"C" | "NC" | null>(null);
  const [savingEdit, setSavingEdit] = useState(false);
  const { user, isAdmin } = useAuth();
  const rosterAllowed = useRosterAllowed();
  const { rows: rosterRows } = usePdvRoster();
  const customOperators = rosterRows.filter((r) => r.kind === "operator").map((r) => r.name);
  const customManagers = rosterRows.filter((r) => r.kind === "manager").map((r) => r.name);
  const managerOptions: string[] = Array.from(
    new Set(rosterAllowed ? [...CLEANING_MANAGERS, ...customManagers] : customManagers),
  );

  const refresh = async () => {
    try {
      setLogs(await getCleaningLogs());
    } catch (e: any) {
      toast.error(e.message ?? "Erreur de chargement");
    }
  };

  useEffect(() => {
    setTasks({});
    setProductionOff(false);
    refresh();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [zoneKey]);

  const setTask = (t: string, v: CleaningStatus) =>
    setTasks((prev) => ({ ...prev, [t]: prev[t] === v ? null : v }));

  const setAll = (v: CleaningStatus) => {
    if (!zone) return;
    const next: Record<string, CleaningStatus> = {};
    for (const t of zone.tasks) next[t] = v;
    setTasks(next);
  };

  const save = async () => {
    if (!zone) return toast.error("Sélectionnez une zone");
    if (!collaborateur) return toast.error("Sélectionnez un collaborateur");
    const filled = zone.tasks.filter((t) => tasks[t] === "F" || tasks[t] === "C" || tasks[t] === "NC").length;
    if (!productionOff && filled === 0) return toast.error("Cochez au moins une tâche");
    const exists = logs.some((l) => l.zone === zoneKey && l.logDate === date);
    if (exists) return toast.error("Une fiche est déjà enregistrée pour cette zone et cette date");
    setSaving(true);
    try {
      const finalTasks: Record<string, CleaningStatus> = productionOff
        ? Object.fromEntries(zone.tasks.map((t) => [t, "OFF" as CleaningStatus]))
        : tasks;
      await addCleaningLog({
        zone: zoneKey,
        logDate: date,
        collaborateur,
        tasks: finalTasks,
        visaManager: visa || null,
        qualityValidator: qualityValidator?.trim() || null,
        qualityConformity,
        notes: notes.trim() || null,
      });
      toast.success("Fiche enregistrée");
      setTasks({});
      setProductionOff(false);
      setNotes("");
      setVisa("");
      setQualityValidator(null);
      setQualityConformity(null);
      refresh();
    } catch (e: any) {
      toast.error(e.message ?? "Erreur");
    } finally {
      setSaving(false);
    }
  };

  const remove = async (id: string) => {
    if (!confirm("Supprimer cette fiche ?")) return;
    try {
      await deleteCleaningLog(id);
      toast.success("Supprimé");
      refresh();
    } catch (e: any) {
      toast.error(e.message ?? "Erreur");
    }
  };

  const startEdit = (l: CleaningLog) => {
    setEditingId(l.id);
    setEditTasks({ ...l.tasks });
    setEditNotes(l.notes ?? "");
    setEditVisa(l.visaManager ?? "");
    setEditQualityValidator(l.qualityValidator);
    setEditQualityConformity(l.qualityConformity);
  };

  const cancelEdit = () => {
    setEditingId(null);
    setEditTasks({});
    setEditNotes("");
    setEditVisa("");
    setEditQualityValidator(null);
    setEditQualityConformity(null);
  };

  const saveEdit = async () => {
    if (!editingId) return;
    setSavingEdit(true);
    try {
      await updateCleaningLog(editingId, {
        tasks: editTasks,
        notes: editNotes.trim() || null,
        visaManager: editVisa || null,
        qualityValidator: editQualityValidator?.trim() || null,
        qualityConformity: editQualityConformity,
      });
      toast.success("Fiche mise à jour");
      cancelEdit();
      refresh();
    } catch (e: any) {
      toast.error(e.message ?? "Erreur");
    } finally {
      setSavingEdit(false);
    }
  };

  const isQuality = (user?.email ?? "").toLowerCase() === QUALITY_ACCOUNT_EMAIL;
  const setQuality = async (logId: string, task: string, q: "C" | "NC" | null) => {
    setLogs((prev) => prev.map((l) => {
      if (l.id !== logId) return l;
      const next = { ...(l.qualityTasks ?? {}) };
      if (q) next[task] = q; else delete next[task];
      return { ...l, qualityTasks: next };
    }));
    try {
      await setCleaningQuality(logId, task, q);
    } catch (e: any) {
      toast.error(e.message ?? "Erreur");
      refresh();
    }
  };

  return (
    <div className="space-y-6">
      <div className="bg-card border rounded-xl p-4 sm:p-6 shadow-sm space-y-4">
        <div className="flex items-center gap-2">
          <Sparkles className="h-5 w-5 text-primary" />
          <h2 className="text-lg font-bold">Suivi de nettoyage quotidien</h2>
        </div>

        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-3">
          <div>
            <Label>Zone</Label>
            <Select value={zoneKey} onValueChange={setZoneKey}>
              <SelectTrigger><SelectValue placeholder="Choisir une zone..." /></SelectTrigger>
              <SelectContent>
                {CLEANING_ZONES.map((z) => (
                  <SelectItem key={z.key} value={z.key}>{z.label}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div>
            <Label>Date</Label>
            <Input
              type="date"
              value={date}
              onChange={(e) => setDate(e.target.value)}
              readOnly={!isAdmin}
              disabled={!isAdmin}
              min={isAdmin ? undefined : todayISO()}
              max={isAdmin ? undefined : todayISO()}
            />
            {!isAdmin && (
              <p className="text-xs text-muted-foreground mt-1">Saisie limitée au jour en cours.</p>
            )}
          </div>
          <div>
            <Label>Collaborateur</Label>
            <Select value={collaborateur} onValueChange={setCollaborateur}>
              <SelectTrigger><SelectValue placeholder="Choisir..." /></SelectTrigger>
              <SelectContent searchable>
                {Array.from(new Set([
                  ...(!rosterAllowed
                    ? []
                    : zoneKey === "toilettes_client_salle"
                      ? TOILETTES_SALLE_OPERATORS
                      : CLEANING_OPERATORS),
                  ...customOperators,
                ])).map((o) => <SelectItem key={o} value={o}>{o}</SelectItem>)}
              </SelectContent>
            </Select>
          </div>
        </div>

        {zone && zone.key === "production" && (
          <label className="flex items-center gap-2 p-3 rounded-lg border bg-amber-50 border-amber-300 cursor-pointer">
            <Checkbox
              checked={productionOff}
              onCheckedChange={(c) => setProductionOff(c === true)}
            />
            <span className="text-sm font-medium">Journée OFF — pas de production aujourd'hui</span>
          </label>
        )}

        {zone && !productionOff && (
          <>
            <div className="flex flex-wrap gap-2">
              <Button type="button" size="sm" variant="outline" onClick={() => setAll("C")}>
                <Check className="h-4 w-4 mr-1" /> Tout Conforme
              </Button>
              <Button type="button" size="sm" variant="outline" onClick={() => setAll(null)}>
                Réinitialiser
              </Button>
            </div>

            <div className="space-y-2">
              <ColHeaders showQuality={false} />
              {zone.tasks.map((t) => {
                const v = tasks[t];
                const isDone = v === "F" || v === "C" || v === "NC";
                return (
                  <div key={t} className="flex items-center gap-2 p-2 rounded-lg border bg-background">
                    <Checkbox
                      checked={isDone}
                      onCheckedChange={(checked) => {
                        setTasks((prev) => ({ ...prev, [t]: checked ? "F" : null }));
                      }}
                    />
                     <div className="flex-1 text-sm">
                       <div>{t}</div>
                       {arOf(t) && (
                         <div dir="rtl" className="text-xs text-muted-foreground font-arabic">{arOf(t)}</div>
                       )}
                     </div>
                    <div className="flex gap-1">
                      <button
                        type="button"
                        onClick={() =>
                          setTasks((prev) => ({ ...prev, [t]: prev[t] === "C" ? "F" : "C" }))
                        }
                        disabled={!isDone}
                        className={`px-3 py-1.5 text-xs font-semibold rounded-md border transition-colors disabled:opacity-40 disabled:cursor-not-allowed ${v === "C" ? "bg-green-600 text-white border-green-600" : "bg-background hover:bg-green-50"}`}
                      >
                        C
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          setTasks((prev) => ({ ...prev, [t]: prev[t] === "NC" ? "F" : "NC" }))
                        }
                        disabled={!isDone}
                        className={`px-3 py-1.5 text-xs font-semibold rounded-md border transition-colors disabled:opacity-40 disabled:cursor-not-allowed ${v === "NC" ? "bg-red-600 text-white border-red-600" : "bg-background hover:bg-red-50"}`}
                      >
                        NC
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>

            <div>
              <Label>Notes</Label>
              <Textarea value={notes} onChange={(e) => setNotes(e.target.value)} rows={2} />
            </div>

            <CleaningValidations
              managerOptions={managerOptions}
              value={{ visaManager: visa || null, qualityValidator, qualityConformity }}
              onChange={(v) => {
                setVisa(v.visaManager ?? "");
                setQualityValidator(v.qualityValidator);
                setQualityConformity(v.qualityConformity);
              }}
            />

            <Button onClick={save} disabled={saving} className="w-full sm:w-auto">
              <Save className="h-4 w-4 mr-2" /> Enregistrer la fiche
            </Button>
          </>
        )}
      </div>

      <div className="bg-card border rounded-xl p-4 sm:p-6 shadow-sm">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 mb-3">
          <h3 className="font-semibold">Historique — toutes les zones</h3>
          <div className="flex items-center gap-2">
            <Label className="whitespace-nowrap text-sm">Filtrer par jour</Label>
            <Input type="date" value={historyDate} onChange={(e) => setHistoryDate(e.target.value)} className="w-auto" />
            {historyDate && (
              <Button size="sm" variant="ghost" onClick={() => setHistoryDate("")}>
                <X className="h-4 w-4" />
              </Button>
            )}
          </div>
        </div>
        {(() => {
          if (!historyDate) {
            return (
              <p className="text-sm text-muted-foreground">
                Sélectionnez une date pour afficher l'historique du nettoyage.
              </p>
            );
          }

          const displayedLogs = logs.filter((l) => l.logDate === historyDate);

          if (displayedLogs.length === 0) {
            return <p className="text-sm text-muted-foreground">Aucune fiche pour cette date.</p>;
          }

          const zonesDone = new Set(displayedLogs.map((l) => l.zone));
          const missingZones = CLEANING_ZONES.filter((z) => !zonesDone.has(z.key));
          return (
            <div className="space-y-2">
              {displayedLogs.map((l) => {
                const z = MERGED_CLEANING_ZONES.find((x) => x.key === l.zone);
                const zoneTasks = z?.tasks ?? Object.keys(l.tasks);
                const total = zoneTasks.length;
                const conf = zoneTasks.filter((t) => l.tasks[t] === "C").length;
                const nc = zoneTasks.filter((t) => l.tasks[t] === "NC").length;
                const fait = zoneTasks.filter((t) => l.tasks[t] === "F").length;
                const done = conf + nc + fait;
                return (
                  <div key={l.id} className="p-3 rounded-lg border bg-background space-y-2">
                    <div className="flex items-start gap-3 flex-wrap">
                      <div className="flex-1 min-w-[180px]">
                        <div className="font-medium text-sm">{z?.label ?? l.zone} — {l.collaborateur}</div>

                      </div>
                      {user?.email !== "gestionmaarif1@gmail.com" && editingId !== l.id && (isAdmin || l.logDate === todayISO()) && (
                        <Button size="sm" variant="ghost" onClick={() => startEdit(l)}>
                          <Pencil className="h-4 w-4" />
                        </Button>
                      )}
                      {user?.email !== "gestionmaarif1@gmail.com" && editingId !== l.id && (isAdmin || l.logDate === todayISO()) && (
                        <Button size="sm" variant="ghost" onClick={() => remove(l.id)}>
                          <Trash2 className="h-4 w-4 text-destructive" />
                        </Button>
                      )}
                    </div>
                    {editingId === l.id ? (
                      <div className="space-y-2 border-t pt-2">
                        <ColHeaders />
                        {zoneTasks.map((t) => {
                          const v = editTasks[t];
                          const isDone = v === "F" || v === "C" || v === "NC" || v === "OFF";
                          return (
                            <div key={t} className="flex items-center gap-2 p-2 rounded-md border bg-background">
                              <Checkbox
                                checked={isDone}
                                onCheckedChange={(checked) =>
                                  setEditTasks((p) => ({ ...p, [t]: checked ? "F" : null }))
                                }
                              />
                              <div className="flex-1 text-xs">{t}</div>
                              <div className="flex gap-1">
                                <button
                                  type="button"
                                  onClick={() => setEditTasks((p) => ({ ...p, [t]: p[t] === "C" ? "F" : "C" }))}
                                  disabled={!isDone}
                                  className={`px-2 py-1 text-xs font-semibold rounded-md border disabled:opacity-40 ${v === "C" ? "bg-green-600 text-white border-green-600" : "bg-background"}`}
                                >C</button>
                                <button
                                  type="button"
                                  onClick={() => setEditTasks((p) => ({ ...p, [t]: p[t] === "NC" ? "F" : "NC" }))}
                                  disabled={!isDone}
                                  className={`px-2 py-1 text-xs font-semibold rounded-md border disabled:opacity-40 ${v === "NC" ? "bg-red-600 text-white border-red-600" : "bg-background"}`}
                                >NC</button>
                              </div>
                              <QualityButtons value={l.qualityTasks?.[t] ?? null} canEdit={false} onSet={() => {}} />
                            </div>
                          );
                        })}
                        <div>
                          <Label className="text-xs">Notes</Label>
                          <Textarea value={editNotes} onChange={(e) => setEditNotes(e.target.value)} rows={2} />
                        </div>
                        <CleaningValidations
                          managerOptions={managerOptions}
                          value={{ visaManager: editVisa || null, qualityValidator: editQualityValidator, qualityConformity: editQualityConformity }}
                          onChange={(v) => {
                            setEditVisa(v.visaManager ?? "");
                            setEditQualityValidator(v.qualityValidator);
                            setEditQualityConformity(v.qualityConformity);
                          }}
                        />
                        <div className="flex gap-2">
                          <Button size="sm" onClick={saveEdit} disabled={savingEdit}>
                            <Save className="h-4 w-4 mr-1" /> Enregistrer
                          </Button>
                          <Button size="sm" variant="ghost" onClick={cancelEdit}>Annuler</Button>
                        </div>
                      </div>
                    ) : (
                    <div className="space-y-1 border-t pt-2">
                      <ColHeaders />
                      {zoneTasks.map((t) => {
                        const v = l.tasks[t];
                        return (
                          <div key={t} className="flex items-center justify-between gap-2 text-xs">
                            <span className="flex-1">
                              <span className="block">{t}</span>
                              {arOf(t) && (
                                <span dir="rtl" className="block text-muted-foreground">{arOf(t)}</span>
                              )}
                            </span>
                            <span
                              className={`w-[76px] text-center px-2 py-0.5 rounded font-semibold border ${
                                v === "F"
                                  ? "bg-blue-600 text-white border-blue-600"
                                  : v === "C"
                                  ? "bg-green-600 text-white border-green-600"
                                  : v === "NC"
                                  ? "bg-red-600 text-white border-red-600"
                                  : v === "OFF"
                                  ? "bg-amber-500 text-white border-amber-500"
                                  : "bg-muted text-muted-foreground"
                              }`}
                            >
                              {v === "F" ? "Fait" : v === "OFF" ? "OFF" : v ?? "—"}
                            </span>
                            <QualityButtons
                              value={l.qualityTasks?.[t] ?? null}
                              canEdit={isQuality}
                              onSet={(q) => setQuality(l.id, t, q)}
                            />
                          </div>
                        );
                      })}
                    </div>
                    )}
                    {editingId !== l.id && l.notes && (
                      <div className="text-xs italic border-t pt-2"><span className="font-semibold not-italic">Notes :</span> {l.notes}</div>
                    )}
                    {editingId !== l.id && (
                      <CleaningValidations managerOptions={managerOptions} value={l} />
                    )}
                  </div>
                );
              })}
              {missingZones.map((z) => (
                <div key={z.key} className="p-3 rounded-lg border border-dashed bg-muted/30 space-y-2">
                  <div className="font-medium text-sm text-muted-foreground">{z.label}</div>
                  <div className="text-xs text-orange-600 font-semibold">Non remplie</div>
                  <div className="space-y-1 border-t pt-2">
                    {z.tasks.map((t) => (
                       <div key={t} className="flex items-center justify-between gap-2 text-xs text-muted-foreground">
                         <span className="flex-1">
                           <span className="block">{t}</span>
                           {arOf(t) && (
                             <span dir="rtl" className="block">{arOf(t)}</span>
                           )}
                         </span>
                        <span className="px-2 py-0.5 rounded font-semibold border bg-muted">—</span>
                      </div>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          );
        })()}
      </div>
    </div>
  );
}