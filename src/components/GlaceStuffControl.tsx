import { useCallback, useEffect, useMemo, useState } from "react";
import { supabase } from "@/lib/db";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Snowflake, Printer } from "lucide-react";
import { toast } from "sonner";
import { useManagers } from "@/lib/roster";
import { cn, formatDateFR } from "@/lib/utils";
import { printStructuredPdf } from "@/lib/printExport";
import { GLACE_PARFUMS, fetchGlaceFifoLots, fetchGlaceRecentLots } from "@/lib/glaceLotFifo";
import { useAuth } from "@/contexts/AuthContext";
import { StuffSlotsAdmin } from "@/components/StuffSlotsAdmin";
import { loadStuffSlots, saveStuffSlots, visibleStuffSlots } from "@/lib/stuffControlSlots";
import { Checkbox } from "@/components/ui/checkbox";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { STUFF_ZONES, loadStuffZones, saveStuffZone, type StuffZone } from "@/lib/stuffControlZones";
import { StuffZonesAdmin } from "@/components/StuffZonesAdmin";

const MAX_LINES = 12;
type Zone = StuffZone;
const ANOMALIES = ["Fissure", "Cassure"] as const;

type Row = {
  slot: string;
  line_index: number;
  non_conformite: boolean | null;
  parfum: string;
  lot_number: string;
  anomalie: string;
  plastique: boolean | null;
  action_corrective: string;
  visa_manager: string;
  created_at?: string | null;
};

const emptyRow = (slot: string, line_index: number): Row => ({
  slot,
  line_index,
  non_conformite: null,
  parfum: "",
  lot_number: "",
  anomalie: "",
  plastique: null,
  action_corrective: "",
  visa_manager: "",
  created_at: null,
});

const keyOf = (slot: string, line: number) => `${slot}#${line}`;

const hhmm = (ts?: string | null) => {
  if (!ts) return "";
  const d = new Date(ts);
  if (isNaN(d.getTime())) return "";
  return `${String(d.getHours()).padStart(2, "0")}h${String(d.getMinutes()).padStart(2, "0")}`;
};

export function GlaceStuffControl() {
  const { pdvId, isAdmin } = useAuth();
  const queryClient = useQueryClient();
  const [showDisabledZones, setShowDisabledZones] = useState(false);
  const zonesQueryKey = ["stuff-zones", pdvId];
  const zonesQuery = useQuery({ queryKey: zonesQueryKey, enabled: !!pdvId,
    refetchOnWindowFocus: "always",
    queryFn: () => pdvId ? loadStuffZones(pdvId) : Promise.resolve([]),
  });
  const activeZones = zonesQuery.data ?? [];
  const visibleZones = showDisabledZones ? [...STUFF_ZONES] : activeZones;
  const [settings, setSettings] = useState<{ pdvId: string; slots: string[] } | null>(null);
  const [settingsError, setSettingsError] = useState(false);
  const [showRemoved, setShowRemoved] = useState(false);
  const activeSlots = useMemo(() => settings?.pdvId === pdvId ? settings.slots : [], [settings, pdvId]);
  const slotsReady = !!pdvId && settings?.pdvId === pdvId;
  const today = new Date().toISOString().slice(0, 10);
  const [date, setDate] = useState(today);
  const [selectedZone, setZone] = useState<Zone>("Salle");
  const zone = visibleZones.includes(selectedZone) ? selectedZone : visibleZones[0];
  const zoneInactive = !zone || !activeZones.includes(zone) || zonesQuery.isError;
  const [rows, setRows] = useState<Record<string, Row>>({});
  const [loading, setLoading] = useState(false);
  const managerOptions = useManagers();
  const [fifoLots, setFifoLots] = useState<Record<string, string>>({});
  const [recentLots, setRecentLots] = useState<Record<string, string[]>>({});
  const [lineCounts, setLineCounts] = useState<Record<string, number>>({});

  useEffect(() => {
    let cancelled = false;
    setSettingsError(false);
    setShowRemoved(false);
    setShowDisabledZones(false);
    const reload = async () => {
      if (!pdvId) return;
      try {
        const slots = await loadStuffSlots(pdvId);
        if (!cancelled) { setSettings({ pdvId, slots }); setSettingsError(false); }
      } catch {
        if (!cancelled) setSettingsError(true);
      }
    };
    void reload();
    window.addEventListener("focus", reload);
    return () => { cancelled = true; window.removeEventListener("focus", reload); };
  }, [pdvId]);

  const slots = useMemo(() => visibleStuffSlots(activeSlots, Object.values(rows).map((r) => r.slot), showRemoved), [activeSlots, rows, showRemoved]);

  const linesOf = useCallback(
    (slot: string) => Array.from({ length: lineCounts[slot] ?? 1 }, (_, i) => i),
    [lineCounts],
  );

  useEffect(() => {
    let active = true;
    fetchGlaceFifoLots().then((m) => {
      if (active) setFifoLots(m);
    });
    fetchGlaceRecentLots(3).then((m) => {
      if (active) setRecentLots(m);
    });
    return () => {
      active = false;
    };
  }, [date]);

  const load = useCallback(async () => {
    if (!pdvId || !zone) { setRows({}); setLineCounts({}); return; }
    setLoading(true);
    const { data, error } = await supabase
      .from("glace_stuff_controls" as any)
      .select("*")
      .eq("control_date", date)
      .eq("zone", zone);
    setLoading(false);
    if (error) {
      toast.error("Erreur de chargement", { description: error.message });
      return;
    }
    const next: Record<string, Row> = {};
    const counts: Record<string, number> = {};
    for (const r of (data ?? []) as any[]) {
      const k = keyOf(r.slot, r.line_index);
      counts[r.slot] = Math.max(counts[r.slot] ?? 1, (r.line_index ?? 0) + 1);
      next[k] = {
        slot: r.slot,
        line_index: r.line_index,
        non_conformite: r.non_conformite,
        parfum: r.parfum ?? "",
        lot_number: r.lot_number ?? "",
        anomalie: r.anomalie ?? "",
        plastique: r.plastique,
        action_corrective: r.action_corrective ?? "",
        visa_manager: r.visa_manager ?? "",
        created_at: r.created_at ?? null,
      };
    }
    setRows(next);
    setLineCounts(counts);
  }, [date, zone, pdvId]);

  useEffect(() => {
    load();
  }, [load]);

  const save = useCallback(
    async (row: Row) => {
      if (!slotsReady || zoneInactive || !activeSlots.includes(row.slot)) return;
      const { error } = await supabase.from("glace_stuff_controls" as any).upsert(
        {
          control_date: date,
          zone,
          slot: row.slot,
          line_index: row.line_index,
          non_conformite: row.non_conformite,
          parfum: row.parfum || null,
          lot_number: row.lot_number || null,
          anomalie: row.anomalie || null,
          plastique: row.plastique,
          action_corrective: row.action_corrective || null,
          visa_manager: row.visa_manager || null,
          created_at: row.created_at ?? new Date().toISOString(),
        },
        { onConflict: "control_date,zone,slot,line_index" },
      );
      if (error) toast.error("Enregistrement impossible", { description: error.message });
    },
    [date, zone, slotsReady, activeSlots, zoneInactive],
  );

  const update = (slot: string, line: number, patch: Partial<Row>, persist = true) => {
    const k = keyOf(slot, line);
    setRows((prev) => {
      const current = prev[k] ?? emptyRow(slot, line);
      const next = { ...current, ...patch };
      if (!next.created_at) next.created_at = new Date().toISOString();
      if (persist) void save(next);
      return { ...prev, [k]: next };
    });
  };

  const get = (slot: string, line: number) => rows[keyOf(slot, line)] ?? emptyRow(slot, line);

  const filledCount = useMemo(
    () =>
      Object.values(rows).filter(
        (r) => slots.includes(r.slot) && (r.parfum || r.lot_number || r.anomalie || r.non_conformite !== null || r.plastique !== null),
      ).length,
    [rows, slots],
  );

  const handlePrint = async () => {
    await printStructuredPdf({
      filename: `controle-stuffs-glace-${date}-${zone}`,
      title: "Contrôle des STUFFS de glace",
      subtitle: `${formatDateFR(date)} — ${zone}`,
      meta: [`Lignes renseignées : ${filledCount}`],
      sections: [
        {
          title: "Prévenir tout risque de contamination par des corps étrangers",
          columns: [
            { header: "Heure", dataKey: "slot", width: 18, halign: "center" },
            { header: "Heure de saisie", dataKey: "filled", width: 24, halign: "center" },
            { header: "Non-conformité", dataKey: "nc", width: 26, halign: "center" },
            { header: "Parfum", dataKey: "parfum" },
            { header: "N° de Lot", dataKey: "lot" },
            { header: "Anomalie", dataKey: "anomalie" },
            { header: "Morceau de plastique", dataKey: "plastique", width: 30, halign: "center" },
            { header: "Action corrective", dataKey: "action", width: 30, halign: "center" },
            { header: "Signature manager", dataKey: "visa", width: 32 },
          ],
          rows: slots.flatMap((slot) =>
            linesOf(slot).map((l) => {
              const r = get(slot, l);
              return {
                slot: l === 0 ? slot : "",
                filled: hhmm(r.created_at),
                nc: r.non_conformite === null ? "" : r.non_conformite ? "Oui" : "Non",
                parfum: r.parfum,
                lot: r.lot_number,
                anomalie: r.anomalie,
                plastique: r.plastique === null ? "" : r.plastique ? "Oui" : "Non",
                action: r.action_corrective,
                visa: r.visa_manager,
              };
            }),
          ),
        },
      ],
    });
  };

  const YesNo = ({
    value,
    onChange,
    disabled,
  }: {
    value: boolean | null;
    onChange: (v: boolean | null) => void;
    disabled?: boolean;
  }) => (
    <div className="flex gap-1 justify-center">
      {[true, false].map((v) => (
        <button
          key={String(v)}
          type="button"
          disabled={disabled}
          onClick={() => onChange(value === v ? null : v)}
          className={cn(
            "px-2 py-0.5 rounded border text-[11px] leading-4",
            disabled && "opacity-40 cursor-not-allowed",
            value === v
              ? v
                ? "bg-destructive text-destructive-foreground border-destructive"
                : "bg-primary text-primary-foreground border-primary"
              : "bg-background text-muted-foreground",
          )}
        >
          {v ? "Oui" : "Non"}
        </button>
      ))}
    </div>
  );

  return (
    <div className="bg-card rounded-xl border shadow-sm">
      <div className="flex flex-wrap items-center gap-2 p-4 border-b">
        <Snowflake className="h-5 w-5 text-primary" />
        <h2 className="text-lg font-semibold mr-auto">Contrôle des STUFFS de glace</h2>
        <Input
          type="date"
          value={date}
          onChange={(e) => setDate(e.target.value)}
          className="h-9 w-[150px]"
        />
        <Select value={zone ?? ""} onValueChange={(v) => setZone(v as Zone)} disabled={!visibleZones.length}>
          <SelectTrigger className="h-9 w-[130px]">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {visibleZones.map((z) => (
              <SelectItem key={z} value={z}>
                {z}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        {isAdmin && <StuffZonesAdmin activeZones={activeZones} disabled={!pdvId || zonesQuery.isPending || zonesQuery.isError} onSave={async (z, active) => {
          if (!pdvId) throw new Error("Choisissez un point de vente.");
          await saveStuffZone(pdvId, z, active);
          await queryClient.invalidateQueries({ queryKey: zonesQueryKey });
        }} />}
        {isAdmin && <StuffSlotsAdmin key={pdvId} slots={activeSlots} disabled={!slotsReady || settingsError} onSave={async (next) => {
          if (!pdvId) throw new Error("Choisissez un point de vente.");
          const saved = await saveStuffSlots(pdvId, next);
          setSettings({ pdvId, slots: saved });
        }} />}
        <Button variant="outline" size="sm" onClick={handlePrint} disabled={!slotsReady || loading || !zone}>
          <Printer className="h-4 w-4 mr-1" /> Imprimer
        </Button>
      </div>

      <p className="px-4 py-2 text-xs text-muted-foreground border-b">
        Objectif : prévenir tout risque de contamination par des corps étrangers.
      </p>
      <div hidden className="px-4 py-2 border-b">
        <label className="flex items-center gap-2 text-xs mb-2">
          <Checkbox checked={showDisabledZones} onCheckedChange={(v) => setShowDisabledZones(v === true)} />
          Afficher les zones désactivées (lecture seule)
        </label>
        <label className="flex items-center gap-2 text-xs">
          <Checkbox checked={showRemoved} onCheckedChange={(v) => setShowRemoved(v === true)} />
          Afficher les contrôles des horaires retirés
        </label>
      </div>
      {settingsError && <p className="p-3 text-sm text-destructive">Impossible de charger les horaires. Revenez sur cette page pour réessayer.</p>}
      {zonesQuery.isError && <p className="p-3 text-sm text-destructive">Impossible de charger les zones.</p>}
      {!zonesQuery.isPending && !zonesQuery.isError && !zone && <p className="p-3 text-sm text-muted-foreground">Aucune zone active.</p>}
      {slotsReady && slots.length === 0 && <p className="p-3 text-sm text-muted-foreground">Aucun horaire de contrôle.</p>}

      <div className="overflow-x-auto">
        <table className="w-full text-xs border-collapse min-w-[900px]">
          <thead className="bg-muted/60">
            <tr>
              <th className="sticky left-0 z-10 bg-muted/60 border p-2 w-[70px]">Heure</th>
              <th className="border p-2 w-[80px]">Heure de saisie</th>
              <th className="border p-2 w-[110px]">Non-conformité</th>
              <th className="border p-2">Parfum</th>
              <th className="border p-2 w-[130px]">N° de Lot</th>
              <th className="border p-2">Anomalie</th>
              <th className="border p-2 w-[110px]">Morceau de plastique</th>
              <th className="border p-2 w-[140px]">Action corrective</th>
              <th className="border p-2 w-[150px]">Signature manager</th>
            </tr>
          </thead>
          <tbody>
            {(zone ? slots : []).map((slot) => {
              const slotLines = linesOf(slot);
              const retired = zoneInactive || !activeSlots.includes(slot);
              return slotLines.map((l) => {
                const r = get(slot, l);
                const blocked = retired || get(slot, 0).non_conformite === false;
                return (
                  <tr key={keyOf(slot, l)} className={l === 0 ? "border-t-2 border-t-primary/30" : ""}>
                    {l === 0 && (
                      <td
                        rowSpan={slotLines.length}
                        className="sticky left-0 z-10 bg-card border p-2 text-center font-semibold"
                      >
                        <div className="flex flex-col items-center gap-1">
                          <span>{slot}</span>
                          {retired && <span className="text-[10px] text-muted-foreground">Retiré</span>}
                          {!retired && slotLines.length < MAX_LINES && (
                            <button
                              type="button"
                              onClick={() =>
                                setLineCounts((prev) => ({
                                  ...prev,
                                  [slot]: Math.min(MAX_LINES, (prev[slot] ?? 1) + 1),
                                }))
                              }
                              className="px-1.5 py-0.5 rounded border text-[10px] leading-4 text-primary border-primary/40 hover:bg-primary/10"
                            >
                              + Ajouter
                            </button>
                          )}
                        </div>
                      </td>
                    )}
                    <td className="border p-2 text-center text-[11px] text-muted-foreground whitespace-nowrap">
                      {hhmm(r.created_at) || "—"}
                    </td>
                    {l === 0 && (
                      <td rowSpan={slotLines.length} className="border p-2">
                        <YesNo
                          value={get(slot, 0).non_conformite}
                          disabled={retired}
                          onChange={(v) => {
                            update(slot, 0, { non_conformite: v });
                            if (v === false) {
                              for (const li of slotLines) {
                                update(slot, li, {
                                  parfum: "",
                                  lot_number: "",
                                  anomalie: "",
                                  plastique: null,
                                  action_corrective: "",
                                });
                              }
                            }
                          }}
                        />
                      </td>
                    )}
                    <td className="border p-1">
                      <Select
                        value={r.parfum}
                        disabled={blocked}
                        onValueChange={(v) =>
                          update(slot, l, { parfum: v, lot_number: fifoLots[v] ?? "" })
                        }
                      >
                        <SelectTrigger className={cn("h-8 text-xs", blocked && "bg-muted/50")}>
                          <SelectValue placeholder="Parfum" />
                        </SelectTrigger>
                        <SelectContent>
                          {GLACE_PARFUMS.map((p) => (
                            <SelectItem key={p} value={p}>
                              {p}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </td>
                    <td className="border p-1">
                      {(() => {
                        const opts = Array.from(
                          new Set([...(recentLots[r.parfum] ?? []), ...(r.lot_number ? [r.lot_number] : [])]),
                        );
                        return (
                          <Select
                            value={r.lot_number}
                            disabled={blocked || !r.parfum || opts.length === 0}
                            onValueChange={(v) => update(slot, l, { lot_number: v })}
                          >
                            <SelectTrigger className="h-8 text-xs">
                              <SelectValue
                                placeholder={r.parfum ? "Aucun lot dispo" : "Choisir un parfum"}
                              />
                            </SelectTrigger>
                            <SelectContent>
                              {opts.map((lot) => (
                                <SelectItem key={lot} value={lot}>
                                  {lot}
                                </SelectItem>
                              ))}
                            </SelectContent>
                          </Select>
                        );
                      })()}
                    </td>
                    <td className="border p-1">
                      <div className="flex gap-1 justify-center">
                        {ANOMALIES.map((a) => (
                          <button
                            key={a}
                            type="button"
                            disabled={blocked}
                            onClick={() => update(slot, l, { anomalie: r.anomalie === a ? "" : a })}
                            className={cn(
                              "px-2 py-0.5 rounded border text-[11px] leading-4",
                              blocked && "opacity-40 cursor-not-allowed",
                              r.anomalie === a
                                ? "bg-destructive text-destructive-foreground border-destructive"
                                : "bg-background text-muted-foreground",
                            )}
                          >
                            {a}
                          </button>
                        ))}
                      </div>
                    </td>
                    <td className="border p-1">
                      <YesNo
                        value={r.plastique}
                        disabled={blocked}
                        onChange={(v) => update(slot, l, { plastique: v })}
                      />
                    </td>
                    <td className="border p-1">
                      <div className="flex gap-1 justify-center">
                        {["Changer", "Isoler"].map((a) => (
                          <button
                            key={a}
                            type="button"
                            disabled={blocked}
                            onClick={() =>
                              update(slot, l, { action_corrective: r.action_corrective === a ? "" : a })
                            }
                            className={cn(
                              "px-2 py-0.5 rounded border text-[11px] leading-4",
                              blocked && "opacity-40 cursor-not-allowed",
                              r.action_corrective === a
                                ? "bg-primary text-primary-foreground border-primary"
                                : "bg-background text-muted-foreground",
                            )}
                          >
                            {a}
                          </button>
                        ))}
                      </div>
                    </td>
                    {l === 0 && (
                      <td rowSpan={slotLines.length} className="border p-1">
                        {managerOptions.length > 0 ? (
                          <Select
                            value={get(slot, 0).visa_manager}
                            disabled={retired}
                            onValueChange={(v) => update(slot, 0, { visa_manager: v })}
                          >
                            <SelectTrigger className="h-8 text-xs">
                              <SelectValue placeholder="Visa">
                                {get(slot, 0).visa_manager || "Visa"}
                              </SelectValue>
                            </SelectTrigger>
                            <SelectContent searchable>
                              {managerOptions.map((m) => (
                                <SelectItem key={m} value={m}>
                                  {m}
                                </SelectItem>
                              ))}
                            </SelectContent>
                          </Select>
                        ) : (
                          <Input
                            className="h-8 text-xs"
                            disabled={retired}
                            value={get(slot, 0).visa_manager}
                            onChange={(e) => update(slot, 0, { visa_manager: e.target.value }, false)}
                            onBlur={() => save(get(slot, 0))}
                          />
                        )}
                      </td>
                    )}
                  </tr>
                );
              });
            })}
          </tbody>
        </table>
      </div>
      {loading && <p className="p-3 text-xs text-muted-foreground">Chargement…</p>}
    </div>
  );
}

export default GlaceStuffControl;