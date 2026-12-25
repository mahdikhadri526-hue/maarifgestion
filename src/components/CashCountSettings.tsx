import { useState } from "react";
import { useMutation } from "@tanstack/react-query";
import { useAuth } from "@/contexts/AuthContext";
import { useCashCountOptions, saveCashCountOption } from "@/lib/cashCountOptions";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
export function CashCountSettings() {
 const { role, pdvId } = useAuth(); const list = useCashCountOptions(role === "admin");
 const [number, setNumber] = useState(""); const [error,setError] = useState("");
 const save = useMutation({ mutationFn: async ({ n, active }: { n:number; active:boolean }) => {
  if(role !== "admin" || !pdvId) throw new Error("Gestion réservée à l’administrateur.");
  await saveCashCountOption(pdvId,n,active);
 }, onSuccess: async () => { setNumber(""); setError(""); await list.refresh(); }, onError: () => setError("Impossible d’enregistrer les comptages.") });
 if(role !== "admin") return null;
 return <details className="rounded-lg border bg-background p-3"><summary className="cursor-pointer font-semibold">Gérer les comptages de ce PDV</summary><div className="mt-3 space-y-3">
 <Label htmlFor="count-new-number">Numéro du comptage</Label><div className="flex flex-wrap gap-2"><Input id="count-new-number" inputMode="numeric" value={number} onChange={e=>setNumber(e.target.value)} className="min-w-0 flex-1"/><Button disabled={save.isPending || !number.trim()} onClick={()=>save.mutate({n:Number(number),active:true})}>Ajouter le comptage</Button></div>
 {list.isError && <p role="alert">Impossible de charger les comptages.</p>}
 {list.rows.map(row=><div key={row.number} className="flex items-center justify-between gap-2 rounded border p-2"><span>Comptage {row.number}{!row.active && " — Retiré"}</span><Button variant="outline" disabled={save.isPending} onClick={()=>save.mutate({n:row.number,active:!row.active})}>{row.active ? "Supprimer" : "Restaurer"}</Button></div>)}
 {error && <p role="alert" className="text-destructive">{error}</p>}
 </div></details>;
}
