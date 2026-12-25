import { useState } from "react";
import { ArrowLeft, ArrowLeftRight, ArrowRight, Vault, Wallet } from "lucide-react";
import { Button } from "@/components/ui/button";
import { PdvHandoverCard } from "@/components/PdvHandoverCard";
import { CashHandoverCard } from "@/components/CashHandoverCard";

export function HandoverAccess() {
  const [choice, setChoice] = useState<"pdv" | "cash" | "till" | null>(null);

  if (choice) {
    return <div className="space-y-4">
      <Button variant="outline" onClick={() => setChoice(null)}><ArrowLeft className="h-4 w-4" />Retour aux choix</Button>
      {choice === "pdv" ? <PdvHandoverCard /> : <CashHandoverCard key={choice} mode={choice} />}
    </div>;
  }

  return <div className="grid gap-4 sm:grid-cols-3">
    {([
      { id: "pdv", title: "Passation du PDV", description: "Consignes écrites et vocales", icon: ArrowLeftRight },
      { id: "till", title: "Passation caisse", description: "Comptage avec les caissiers du PDV", icon: Wallet },
      { id: "cash", title: "Passation fond de roulement", description: "Comptage du coffre : entrée et sortie", icon: Vault },
    ] as const).map(({ id, title, description, icon: Icon }) => (
      <button key={id} type="button" aria-label={title} onClick={() => setChoice(id)}
        className="flex min-h-32 items-center gap-4 rounded-xl border bg-card p-5 text-left shadow-sm transition-colors hover:border-primary hover:bg-primary/5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
        <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary"><Icon className="h-6 w-6" /></span>
        <span className="flex-1"><span className="block text-base font-semibold text-foreground">{title}</span><span className="mt-1 block text-sm text-muted-foreground">{description}</span></span>
        <ArrowRight className="h-5 w-5 shrink-0 text-primary" />
      </button>
    ))}
  </div>;
}