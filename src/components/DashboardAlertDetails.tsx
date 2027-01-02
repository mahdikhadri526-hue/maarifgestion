import { useState, type ReactNode } from "react";
import { TriangleAlert, CheckCircle2, ArrowUpRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger, DialogClose } from "@/components/ui/dialog";
import alertPhoto from "@/assets/dashboard-alerts/triangle-alerte-seul.png.asset.json";

export function DashboardAlertDetails({ title, active = true, children }: { title: string; active?: boolean; children: ReactNode }) {
  const [open, setOpen] = useState(false);
  const kind = /passation/i.test(title) ? "handover" : /commandes/i.test(title) ? "orders" : /autocontrôle/i.test(title) ? "controls" : /rupture/i.test(title) ? "shortage" : /minimum/i.test(title) ? "minimum" : /DLC/i.test(title) ? "expiry" : /PEP/i.test(title) ? "agenda" : /à vérifier|températures produits/i.test(title) ? "verification" : "technical";
  const count = title.match(/\((\d+)\)/)?.[1] ?? title.match(/^(\d+)\s/)?.[1];
  const label = title.split(" — ")[0].replace(/\s*\(\d+\)/g, "").replace(/^\d+\s/, "");
  const photoLabel = { handover: "Passation", orders: "Commandes", controls: "Visa manager", shortage: "Rupture stock", minimum: "Stock minimum", expiry: "DLC", agenda: "Agenda PEP", verification: "Températures", technical: "Technique" }[kind];
  const voiceTitle = kind === "shortage" ? "Rupture de Stock (0) — Merci de passer votre commande"
    : kind === "minimum" ? "Stock minimum atteint (0) — Anticiper la commande"
    : kind === "expiry" ? "Alertes DLC — Expiration proche"
    : kind === "controls" ? "Autocontrôles en attente de visa manager (0)"
    : title;
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <div className="relative h-full" role={active ? "alert" : undefined}>
      <DialogTrigger asChild>
        <Button aria-label={title} variant="outline" data-alert-kind={kind} className="relative h-full w-full flex-col items-stretch justify-between gap-0 overflow-hidden whitespace-normal rounded-xl border-border bg-card p-0 text-left text-card-foreground shadow-sm transition-all hover:bg-card hover:text-card-foreground hover:border-primary/40 hover:shadow-md data-[state=open]:ring-2 data-[state=open]:ring-ring data-[state=open]:ring-offset-2">
          <span className="relative block w-full">
            <span className="relative mx-auto block h-40 w-40 sm:h-48 sm:w-48" aria-hidden="true">
              <img src={alertPhoto.url} alt="" className="h-full w-full object-contain" />
              <span data-alert-photo-label className="absolute inset-x-[25%] top-[48%] flex h-[22%] items-center justify-center text-center text-xs font-bold leading-tight sm:text-sm" style={{ color: "#171717" }}>{photoLabel}</span>
            </span>
            <span className={active ? "absolute left-2 top-2 rounded-lg bg-card/95 p-2 text-destructive shadow-sm" : "absolute left-2 top-2 rounded-lg bg-card/95 p-2 text-success shadow-sm"}>
              {active ? <TriangleAlert aria-label="Alerte" className="h-5 w-5" /> : <CheckCircle2 className="h-5 w-5" aria-label="Aucune alerte" />}
            </span>
            <span className="absolute right-2 top-2 flex min-h-9 min-w-9 items-center justify-center rounded-lg bg-card/95 px-2 text-lg font-bold text-primary shadow-sm tabular-nums">{count ?? (active ? "!" : "0")}</span>
          </span>
          <span className="flex min-h-20 w-full items-center justify-between gap-2 border-t border-border/50 px-3 py-3"><span className="text-sm font-semibold leading-snug">{label}</span><ArrowUpRight aria-hidden="true" className="h-4 w-4 shrink-0 text-primary" /></span>
        </Button>
      </DialogTrigger>
      <span data-voice-guide-title={voiceTitle} className="absolute bottom-24 right-2 z-10 inline-flex rounded-full bg-card/95 shadow-sm [&_button]:ml-0" />
      </div>
      <DialogContent aria-describedby={undefined} className="max-h-[85vh] w-[calc(100%_-_2rem)] max-w-2xl overflow-y-auto rounded-xl">
        <DialogHeader><DialogTitle className="pr-6 leading-snug text-primary">{title}</DialogTitle></DialogHeader>
        <div className="[&>div]:mt-0">{children}</div>
        <DialogClose asChild><Button variant="outline" className="justify-self-end">Fermer</Button></DialogClose>
      </DialogContent>
    </Dialog>
  );
}