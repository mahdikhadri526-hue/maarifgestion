import { useEffect, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useAuth } from "@/contexts/AuthContext";
import { cashAccessRequest } from "@/lib/cashAccess";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

export function CashCodeSettings({ defaultOpen = false }: { defaultOpen?: boolean }) {
  const { role } = useAuth();
  const queryClient = useQueryClient();
  const [open, setOpen] = useState(defaultOpen);
  const [code, setCode] = useState("");
  const [confirmation, setConfirmation] = useState("");
  useEffect(() => { if (defaultOpen) setOpen(true); }, [defaultOpen]);
  const save = useMutation({
    mutationFn: () => cashAccessRequest({ action: "set", code }),
    onSuccess: () => { setCode(""); setConfirmation(""); void queryClient.invalidateQueries({ queryKey: ["cash-access-status"] }); },
  });
  if (role !== "admin") return null;
  return <div className="space-y-3">
    <Button variant="outline" onClick={() => { setOpen(!open); setCode(""); setConfirmation(""); save.reset(); }}>Changer le code du fond de roulement</Button>
    {open && <form className="space-y-3 rounded-lg border bg-card p-4" onSubmit={e => { e.preventDefault(); if (code === confirmation && code.length >= 12) save.mutate(); }}>
      <p className="text-sm text-muted-foreground">Code commun à tous les PDV. Au moins 12 caractères. Le changement ferme les accès déjà ouverts.</p>
      <div><Label htmlFor="cash-new-code">Nouveau code</Label><Input id="cash-new-code" type="password" autoComplete="new-password" value={code} onChange={e => setCode(e.target.value)} maxLength={128} /></div>
      <div><Label htmlFor="cash-confirm-code">Confirmer le nouveau code</Label><Input id="cash-confirm-code" type="password" autoComplete="new-password" value={confirmation} onChange={e => setConfirmation(e.target.value)} maxLength={128} /></div>
      {save.isError && <p role="alert" className="text-destructive">{save.error.message}</p>}
      {save.isSuccess && <p role="status">Code enregistré.</p>}
      <Button disabled={save.isPending || code.length < 12 || code !== confirmation}>Enregistrer le code</Button>
    </form>}
  </div>;
}

export function CashAccessGate({ onUnlock }: { onUnlock: (token: string, expiresAt: string) => void }) {
  const { pdvId } = useAuth();
  const [code, setCode] = useState("");
  const status = useQuery({ queryKey: ["cash-access-status", pdvId], queryFn: () => cashAccessRequest({ action: "status" }), staleTime: 0 });
  const unlock = useMutation({ mutationFn: () => cashAccessRequest({ action: "unlock", code, pdvId }), onSuccess: data => {
    setCode("");
    if (data.token && data.expiresAt) onUnlock(data.token, data.expiresAt);
  } });
  useEffect(() => { setCode(""); }, [pdvId]);
  return <Card><CardHeader><CardTitle>Code du fond de roulement</CardTitle></CardHeader><CardContent className="space-y-4">
    {status.isPending ? <p>Vérification de la configuration…</p> : status.isError ? <p role="alert">Impossible de vérifier la configuration. <Button variant="outline" onClick={() => void status.refetch()}>Réessayer</Button></p> : <>
      {status.data.configured === false && <p>L’administrateur doit d’abord définir le code dans les choix de Passation.</p>}
      <form className="space-y-3" onSubmit={e => { e.preventDefault(); if (code && pdvId) unlock.mutate(); }}>
        <div><Label htmlFor="cash-open-code">Code d’accès</Label><Input id="cash-open-code" type="password" autoComplete="off" value={code} onChange={e => { setCode(e.target.value); unlock.reset(); }} maxLength={128} /></div>
        {unlock.isError && <p role="alert" className="text-destructive">{unlock.error.message}</p>}
        <Button disabled={!code || !pdvId || unlock.isPending || status.data.configured === false}>{unlock.isPending ? "Vérification…" : "Ouvrir la passation"}</Button>
      </form>
      <CashCodeSettings defaultOpen={status.data.configured === false} />
    </>}
  </CardContent></Card>;
}