import { useEffect, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { useAuth } from "@/contexts/AuthContext";
import { CashAccessGate, CashCodeSettings } from "@/components/CashAccessGate";
import { cashAccessRequest } from "@/lib/cashAccess";
import { ArrowLeft, ArrowLeftRight, ArrowRight, Vault, Wallet } from "lucide-react";
import { Button } from "@/components/ui/button";
import { PdvHandoverCard } from "@/components/PdvHandoverCard";
import { CashHandoverCard } from "@/components/CashHandoverCard";

export function HandoverAccess() {
  const [choice, setChoice] = useState<"pdv" | "cash" | "till" | null>(null);
  const { pdvId, user } = useAuth();
  const client = useQueryClient();
  const [access, setAccess] = useState<{ token: string; expiresAt: string } | null>(null);
  useEffect(() => { setChoice(null); setAccess(null); }, [pdvId, user?.id]);
  useEffect(() => {
    if (!access) return;
    const timer = window.setTimeout(() => setAccess(null), Math.max(0, Date.parse(access.expiresAt) - Date.now()));
    return () => {
      window.clearTimeout(timer);
      client.removeQueries({ queryKey: ["cash-handovers"] });
      void cashAccessRequest({ action: "revoke", token: access.token }).catch(() => {});
    };
  }, [access, client]);

  if (choice) {
    return <div className="space-y-4">
      <Button variant="outline" onClick={() => { setChoice(null); setAccess(null); }}><ArrowLeft className="h-4 w-4" />Retour aux choix</Button>
      {choice === "pdv" ? <PdvHandoverCard /> : choice === "cash" && !access ? <CashAccessGate onUnlock={(token, expiresAt) => setAccess({ token, expiresAt })} /> : <CashHandoverCard key={choice} mode={choice} accessToken={access?.token} />}
    </div>;
  }

  return <div className="space-y-4"><CashCodeSettings /><div className="grid gap-4 sm:grid-cols-3">
    {([
      { id: "pdv", title: "Passation du PDV", icon: ArrowLeftRight },
      { id: "till", title: "Passation caisse", icon: Wallet },
      { id: "cash", title: "Passation fond de roulement", icon: Vault },
    ] as const).map(({ id, title, icon: Icon }) => (
      <button key={id} type="button" aria-label={title} onClick={() => setChoice(id)}
        className="flex min-h-32 items-center gap-4 rounded-xl border bg-card p-5 text-left shadow-sm transition-colors hover:border-primary hover:bg-primary/5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
        <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary"><Icon className="h-6 w-6" /></span>
        <span className="flex-1"><span className="block text-base font-semibold text-foreground">{title}</span></span>
        <ArrowRight className="h-5 w-5 shrink-0 text-primary" />
      </button>
    ))}
  </div></div>;
}