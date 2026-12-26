import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { QUALITY_ACCOUNT_EMAIL } from "@/lib/cleaningData";
import { DashboardAlertDetails } from "@/components/DashboardAlertDetails";
import { Button } from "@/components/ui/button";

type TemperatureAlert = {
  id: string; pdv_name: string; equipment_name: string;
  temperature_haut: number | null; temperature_bas: number | null;
  product_temperature: number | null; performed_by: string;
  control_date: string; slot: string;
};
type AlertPage = { total: number; rows: TemperatureAlert[] };
const temperature = (value: number | null) => value == null ? "—" : `${value > 0 ? "+" : ""}${value} °C`;

export function QualityTemperatureAlert() {
  const { user } = useAuth();
  const [offset, setOffset] = useState(0);
  const isQuality = user?.email?.toLowerCase() === QUALITY_ACCOUNT_EMAIL;
  const query = useQuery({
    queryKey: ["quality-temperature-alerts", user?.id, offset],
    enabled: isQuality,
    queryFn: async (): Promise<AlertPage> => {
      const { data, error } = await supabase.rpc("quality_temperature_alerts", { _offset: offset });
      if (error) throw error;
      return data as unknown as AlertPage;
    },
    refetchInterval: 15000,
    refetchOnMount: "always",
    placeholderData: previous => previous,
  });
  if (!isQuality) return null;
  if (query.isError) return <DashboardAlertDetails title="Impossible de vérifier les températures produits"><p className="text-destructive">Impossible de vérifier les températures produits.</p><Button onClick={() => void query.refetch()}>Réessayer</Button></DashboardAlertDetails>;
  if (!query.data?.total) return null;
  return <DashboardAlertDetails title={`Températures produits non conformes (${query.data.total})`}>
    <p className="mb-3 text-sm text-muted-foreground">Tous les PDV · Relevés enregistrés non conformes</p>
    <div className="space-y-3">
      {query.data.rows.map(row => <article key={row.id} aria-label={`${row.pdv_name} — ${row.equipment_name}`} className="rounded-xl border border-destructive/30 bg-destructive/5 p-3">
        <h3 className="font-semibold text-destructive">{row.pdv_name} — {row.equipment_name}</h3>
        <p className="mb-2 text-sm text-muted-foreground">{row.control_date.split("-").reverse().join("/")} · {row.slot}</p>
        <dl className="grid grid-cols-2 gap-2 text-sm">
          <dt>PDV</dt><dd className="font-medium">{row.pdv_name}</dd>
          <dt>Matériel</dt><dd className="font-medium">{row.equipment_name}</dd>
          <dt>Température du matériel</dt><dd className="font-medium">{temperature(row.temperature_haut ?? row.temperature_bas)}</dd>
          <dt>Température du produit</dt><dd className="font-bold text-destructive">{temperature(row.product_temperature)}</dd>
          <dt>Collaborateur</dt><dd className="font-medium">{row.performed_by || "—"}</dd>
        </dl>
      </article>)}
    </div>
    <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
      <Button variant="outline" disabled={offset === 0 || query.isFetching} onClick={() => setOffset(Math.max(0, offset - 25))}>Précédent</Button>
      <span className="text-sm">Page {Math.floor(offset / 25) + 1} / {Math.ceil(query.data.total / 25)}</span>
      <Button variant="outline" disabled={offset + 25 >= query.data.total || query.isFetching} onClick={() => setOffset(offset + 25)}>Suivant</Button>
    </div>
  </DashboardAlertDetails>;
}