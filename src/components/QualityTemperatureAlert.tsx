import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { QUALITY_ACCOUNT_EMAIL } from "@/lib/cleaningData";
import { formatEntryTemperatureRange } from "@/lib/weeklyArticleSettings";
import { DashboardAlertDetails } from "@/components/DashboardAlertDetails";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";

type TemperatureAlert = {
  id: string; pdv_name: string; equipment_name: string;
  temperature_haut: number | null; temperature_bas: number | null;
  product_temperature: number | null; performed_by: string;
  control_date: string; slot: string;
  source?: "fridge" | "weekly_entry";
  article?: string | null;
  temperature_min?: number | null; temperature_max?: number | null;
  lot_number?: string | null; row_index?: number | null;
  quality_corrective_action?: string | null; quality_completed_at?: string | null;
};
type AlertPdv = { id: string; name: string };
type AlertPage = { total: number; rows: TemperatureAlert[]; pdvs?: AlertPdv[] };
const temperature = (value: number | null) => value == null ? "—" : `${value > 0 ? "+" : ""}${value} °C`;

export function QualityTemperatureAlert() {
  const { user } = useAuth();
  const [offset, setOffset] = useState(0);
  const [history, setHistory] = useState(false);
  const [drafts, setDrafts] = useState<Record<string, string>>({});
  // Le filtre ne concerne que la liste ouverte : le compteur du bouton compte toujours tous les PDV.
  const [selectedPdv, setSelectedPdv] = useState("");
  const client = useQueryClient();
  const isQuality = user?.email?.toLowerCase() === QUALITY_ACCOUNT_EMAIL;
  const query = useQuery({
    queryKey: ["quality-temperature-alerts", user?.id, offset, history, selectedPdv],
    enabled: isQuality,
    queryFn: async (): Promise<AlertPage> => {
      const { data, error } = history
        ? selectedPdv
          ? await supabase.rpc("quality_temperature_cases", { _offset: offset, _history: true, _pdv_id: selectedPdv })
          : await supabase.rpc("quality_temperature_cases", { _offset: offset, _history: true })
        : selectedPdv
          ? await supabase.rpc("quality_temperature_alerts", { _offset: offset, _pdv_id: selectedPdv })
          : await supabase.rpc("quality_temperature_alerts", { _offset: offset });
      if (error) throw error;
      return data as unknown as AlertPage;
    },
    refetchInterval: 15000,
    refetchOnMount: "always",
  });
  const mutation = useMutation({
    mutationFn: async ({ row, complete }: { row: TemperatureAlert; complete: boolean }) => {
      const action = (drafts[row.id] ?? row.quality_corrective_action ?? "").trim();
      if (!action) throw new Error("Renseignez l’action corrective avant d’enregistrer.");
      const { error } = await supabase.rpc("save_quality_temperature_action", { _id: row.id, _action: action, _complete: complete });
      if (error) throw error;
    },
    onSuccess: async (_, { row, complete }) => {
      setDrafts(previous => { const next = { ...previous }; delete next[row.id]; return next; });
      if (complete) setOffset(0);
      await client.invalidateQueries({ queryKey: ["quality-temperature-alerts"] });
      await client.invalidateQueries({ queryKey: ["quality-temperature-alert-count"] });
    },
  });
  const pending = useQuery({
    queryKey: ["quality-temperature-alert-count", user?.id], enabled: isQuality && (history || !!selectedPdv),
    queryFn: async () => {
      const { data, error } = await supabase.rpc("quality_temperature_alerts", { _offset: 0 });
      if (error) throw error;
      return (data as unknown as AlertPage).total;
    }, refetchInterval: 15000,
  });
  if (!isQuality) return null;
  if (query.isError) return <DashboardAlertDetails title="Impossible de vérifier les températures produits"><p className="text-destructive">Impossible de vérifier les températures produits.</p><Button onClick={() => void query.refetch()}>Réessayer</Button></DashboardAlertDetails>;
  const total = query.data?.total ?? 0;
  const activeTotal = history || selectedPdv ? pending.data ?? 0 : total;
  const pdvs = query.data?.pdvs ?? [];
  const choosePdv = (value: string) => {
    setOffset(0);
    mutation.reset();
    setSelectedPdv(value === "all" ? "" : value);
  };
  return <DashboardAlertDetails title={`Températures produits non conformes (${activeTotal})`} active={activeTotal > 0}>
    <div className="mb-3 flex flex-wrap gap-2">
      <Button variant={!history ? "default" : "outline"} onClick={() => { setHistory(false); setOffset(0); mutation.reset(); }}>Anomalies en cours</Button>
      <Button variant={history ? "default" : "outline"} onClick={() => { setHistory(true); setOffset(0); mutation.reset(); }}>Historique</Button>
    </div>
    <div className="mb-3 flex flex-wrap items-center gap-2">
      <span className="text-sm font-medium">Filtrer par PDV</span>
      <Select value={selectedPdv || "all"} onValueChange={choosePdv}>
        <SelectTrigger aria-label="Filtrer par PDV" className="w-full sm:w-64"><SelectValue placeholder="Tous les PDV" /></SelectTrigger>
        <SelectContent>
          <SelectItem value="all">Tous les PDV</SelectItem>
          {pdvs.map(pdv => <SelectItem key={pdv.id} value={pdv.id}>{pdv.name}</SelectItem>)}
        </SelectContent>
      </Select>
    </div>
    {query.isFetching && <p role="status">Chargement…</p>}
    {!query.isFetching && !total && <p>{history ? "Aucune anomalie traitée dans l’historique." : "Aucune anomalie en cours."}</p>}
    {mutation.isError && <p role="alert" className="mb-3 text-destructive">{mutation.error instanceof Error ? mutation.error.message : "Impossible d’enregistrer l’action corrective. Réessayez."}</p>}
    {mutation.isSuccess && <p role="status" className="mb-3">{mutation.variables.complete ? "Action faite : anomalie classée dans l’historique." : "Action corrective enregistrée."}</p>}
    <div className="space-y-3">
      {query.data?.rows.map(row => {
        const weekly = row.source === "weekly_entry";
        const name = weekly ? row.article || "Entrée hebdomadaire" : row.equipment_name;
        return <article key={row.id} aria-label={`${row.pdv_name} — ${name}`} className="rounded-xl border border-destructive/30 bg-destructive/5 p-3">
          <h3 className="font-semibold text-destructive">{row.pdv_name} — {name}</h3>
          <p className="mb-2 text-sm text-muted-foreground">{weekly
            ? `Semaine du ${row.control_date.split("-").reverse().join("/")} · ${row.slot} · Entrée ${(row.row_index ?? 0) + 1}`
            : `${row.control_date.split("-").reverse().join("/")} · ${row.slot}`}</p>
          <dl className="grid grid-cols-2 gap-2 text-sm">
            <dt>PDV</dt><dd className="font-medium">{row.pdv_name}</dd>
            {weekly ? <>
              <dt>Article</dt><dd className="font-medium">{row.article}</dd>
              <dt>Température de l’entrée</dt><dd className="font-bold text-destructive">{temperature(row.product_temperature)}</dd>
              <dt>Températures conformes</dt><dd className="font-medium">{formatEntryTemperatureRange(row.temperature_min, row.temperature_max) || "—"}</dd>
              <dt>Lot</dt><dd className="font-medium">{row.lot_number || "—"}</dd>
              <dt>Collaborateur</dt><dd className="font-medium">{row.performed_by || "—"}</dd>
            </> : <>
              <dt>Matériel</dt><dd className="font-medium">{row.equipment_name}</dd>
              <dt>Température du matériel</dt><dd className="font-medium">{temperature(row.temperature_haut ?? row.temperature_bas)}</dd>
              <dt>Température du produit</dt><dd className="font-bold text-destructive">{temperature(row.product_temperature)}</dd>
              <dt>Collaborateur</dt><dd className="font-medium">{row.performed_by || "—"}</dd>
            </>}
          </dl>
          {history ? <div className="mt-3 border-t pt-3">
            <p className="font-semibold">Action corrective réalisée</p>
            <p className="whitespace-pre-wrap text-sm">{row.quality_corrective_action}</p>
            <p className="mt-1 text-sm text-muted-foreground">Faite le {row.quality_completed_at ? new Date(row.quality_completed_at).toLocaleString("fr-FR", { timeZone: "Africa/Casablanca" }) : "—"}</p>
          </div> : <div className="mt-3 space-y-2 border-t pt-3">
            <label htmlFor={`quality-action-${row.id}`} className="text-sm font-semibold">Action corrective</label>
            <Textarea id={`quality-action-${row.id}`} maxLength={2000} value={drafts[row.id] ?? row.quality_corrective_action ?? ""} onChange={event => setDrafts(previous => ({ ...previous, [row.id]: event.target.value }))} placeholder="Décrivez l’action corrective…" disabled={mutation.isPending} />
            <div className="flex flex-wrap gap-2">
              <Button variant="outline" disabled={mutation.isPending} onClick={() => mutation.mutate({ row, complete: false })}>Enregistrer l’action</Button>
              <Button disabled={mutation.isPending} onClick={() => mutation.mutate({ row, complete: true })}>Action faite — Mettre dans l’historique</Button>
            </div>
          </div>}
        </article>;
      })}
    </div>
    <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
      <Button variant="outline" disabled={offset === 0 || query.isFetching} onClick={() => setOffset(Math.max(0, offset - 25))}>Précédent</Button>
      <span className="text-sm">Page {Math.floor(offset / 25) + 1} / {Math.max(1, Math.ceil(total / 25))}</span>
      <Button variant="outline" disabled={offset + 25 >= total || query.isFetching} onClick={() => setOffset(offset + 25)}>Suivant</Button>
    </div>
  </DashboardAlertDetails>;
}