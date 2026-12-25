import { useState } from "react";
import { useMutation } from "@tanstack/react-query";
import { useAuth } from "@/contexts/AuthContext";
import { addTillCashier, setTillCashierActive, useTillCashiers } from "@/lib/tillHandovers";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
export function TillCashierSettings() {
  const { role, pdvId } = useAuth();
  const list = useTillCashiers(role === "admin");
  const [name, setName] = useState("");
  const [error, setError] = useState("");
  const mutation = useMutation({ mutationFn: async (action: { id?: string; active?: boolean }) => {
    if (!pdvId || role !== "admin") throw new Error("Gestion réservée à l’administrateur.");
    if (action.id) await setTillCashierActive(pdvId, action.id, action.active!);
    else await addTillCashier(pdvId, name);
  }, onSuccess: async () => { setName(""); setError(""); await list.refresh(); }, onError: () => setError("Enregistrement impossible. Vérifiez le nom, les doublons et vos droits.") });
  if (role !== "admin") return null;
  return <details className="rounded-lg border bg-background p-3">
    <summary className="cursor-pointer font-semibold">Gérer les caissiers de ce PDV</summary>
    <div className="mt-3 space-y-3">
      <Label htmlFor="till-new-cashier">Nom du caissier</Label>
      <div className="flex flex-wrap gap-2"><Input id="till-new-cashier" value={name} onChange={e => setName(e.target.value)} className="min-w-0 flex-1" /><Button disabled={mutation.isPending || !name.trim()} onClick={() => mutation.mutate({})}>Ajouter le caissier</Button></div>
      {list.isError && <p role="alert">Impossible de charger les caissiers.</p>}
      {list.rows.map(row => <div key={row.id} className="flex items-center justify-between gap-2 rounded border p-2"><span>{row.name}{!row.active && " — Inactif"}</span><Button variant="outline" disabled={mutation.isPending} onClick={() => mutation.mutate({ id: row.id, active: !row.active })}>{row.active ? "Désactiver" : "Réactiver"}</Button></div>)}
      {error && <p role="alert" className="text-destructive">{error}</p>}
    </div>
  </details>;
}
