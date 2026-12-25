import { useState } from "react";
import { useMutation } from "@tanstack/react-query";
import { useAuth } from "@/contexts/AuthContext";
import { useCashCountOptions, saveCashCountOption } from "@/lib/cashCountOptions";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
export function CashCountSettings({ mode = "cash" }: { mode?: "cash" | "till" }) {
 const { role, pdvId } = useAuth(); const list = useCashCountOptions(role === "admin", mode);
 const [name,setName] = useState("");
 const [drafts,setDrafts] = useState<Record<number,string>>({});
 const [number, setNumber] = useState(""); const [error,setError] = useState("");
 const save = useMutation({ mutationFn: async ({ n, active, label }: { n:number; active:boolean; label?:string }) => {
  if(role !== "admin" || !pdvId) throw new Error("Gestion réservée à l’administrateur.");
  await saveCashCountOption(pdvId,n,active,label,mode);
 }, onSuccess: async () => { setNumber(""); setName(""); setError(""); await list.refresh(); }, onError: () => setError("Impossible d’enregistrer les comptages.") });
 if(role !== "admin") return null;
 return <details className="rounded-lg border bg-background p-3"><summary className="cursor-pointer font-semibold">Gérer les comptages de ce PDV</summary><div className="mt-3 space-y-3">
 <Label htmlFor="count-new-name">Nom du choix</Label><Input id="count-new-name" maxLength={80} value={name} onChange={e=>setName(e.target.value)} />
 <Label htmlFor="count-new-number">Numéro du comptage</Label><div className="flex flex-wrap gap-2"><Input id="count-new-number" inputMode="numeric" value={number} onChange={e=>setNumber(e.target.value)} className="min-w-0 flex-1"/><Button disabled={save.isPending || !number.trim() || !name.trim()} onClick={()=>save.mutate({n:Number(number),active:true,label:name})}>Ajouter le comptage</Button></div>
 {list.isError && <p role="alert">Impossible de charger les comptages.</p>}
 {list.rows.map(row=><div key={row.number} className="flex items-center justify-between gap-2 rounded border p-2"><div className="min-w-0 flex-1"><Label htmlFor={`count-name-${row.number}`}>Nom du choix {row.number}</Label><Input id={`count-name-${row.number}`} maxLength={80} value={drafts[row.number] ?? row.label ?? `Comptage ${row.number}`} onChange={e=>setDrafts({...drafts,[row.number]:e.target.value})}/>{!row.active && <span>Retiré</span>}<Button variant="outline" disabled={save.isPending || !(drafts[row.number] ?? row.label ?? `Comptage ${row.number}`).trim()} onClick={()=>save.mutate({n:row.number,active:row.active,label:drafts[row.number] ?? row.label ?? `Comptage ${row.number}`})}>Enregistrer le nom</Button></div><Button variant="outline" disabled={save.isPending} onClick={()=>save.mutate({n:row.number,active:!row.active,label:row.label ?? `Comptage ${row.number}`})}>{row.active ? "Supprimer" : "Restaurer"}</Button></div>)}
 {error && <p role="alert" className="text-destructive">{error}</p>}
 </div></details>;
}
