import { DashboardAlertDetails } from "@/components/DashboardAlertDetails";
import { useQuery } from "@tanstack/react-query";
import { BellRing } from "lucide-react";
import { useAuth } from "@/contexts/AuthContext";
import { Button } from "@/components/ui/button";
import { countUnreadPdvHandovers } from "@/lib/pdvHandovers";

export function PdvHandoverAlert({ onOpen }: { onOpen: () => void }) {
  const { pdvId, user } = useAuth();
  const query = useQuery({
    queryKey: ["pdv-handovers-unread", user?.id, pdvId],
    enabled: !!pdvId && !!user,
    queryFn: () => countUnreadPdvHandovers(pdvId!),
    refetchInterval: 60000,
    refetchOnMount: "always",
  });
  if (query.isError) return <DashboardAlertDetails title="Impossible de vérifier les nouvelles passations"><p className="mt-4 text-sm text-destructive">Impossible de vérifier les nouvelles passations. <Button variant="link" onClick={() => void query.refetch()}>Réessayer</Button></p></DashboardAlertDetails>;
  if (!query.data) return null;
  return <DashboardAlertDetails title={`Nouvelle passation du PDV (${query.data})`}><div className="mt-4 flex flex-wrap items-center gap-3 rounded-xl border border-primary/30 bg-primary/10 p-4">
    <BellRing className="h-5 w-5 shrink-0 text-primary" />
    <div className="flex-1"><p className="font-semibold">Nouvelle passation du PDV</p><p className="text-sm">{query.data} passation{query.data > 1 ? "s" : ""} non lue{query.data > 1 ? "s" : ""}</p></div>
    <Button size="sm" onClick={onOpen}>Voir les passations</Button>
  </div></DashboardAlertDetails>;
}