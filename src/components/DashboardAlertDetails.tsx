import { useState, type ReactNode } from "react";
import { BellRing, CheckCircle2, ArrowUpRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger, DialogClose } from "@/components/ui/dialog";

export function DashboardAlertDetails({ title, active = true, children }: { title: string; active?: boolean; children: ReactNode }) {
  const [open, setOpen] = useState(false);
  const kind = /passation/i.test(title) ? "handover" : /commandes/i.test(title) ? "orders" : /autocontrôle/i.test(title) ? "controls" : /rupture/i.test(title) ? "shortage" : /minimum/i.test(title) ? "minimum" : /DLC/i.test(title) ? "expiry" : /PEP/i.test(title) ? "agenda" : "technical";
  const count = title.match(/\((\d+)\)/)?.[1] ?? title.match(/^(\d+)\s/)?.[1];
  const label = title.split(" — ")[0].replace(/\s*\(\d+\)/g, "").replace(/^\d+\s/, "");
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <div className="contents" role={active ? "alert" : undefined}>
      <DialogTrigger asChild>
        <Button aria-label={title} variant="outline" data-alert-kind={kind} className="dashboard-alert-button relative h-full min-h-36 w-full flex-col items-start justify-between gap-4 overflow-hidden whitespace-normal rounded-xl border-0 bg-[hsl(var(--alert-tone))] px-4 py-4 text-left text-primary-foreground shadow-sm transition-all hover:bg-[hsl(var(--alert-tone)/0.92)] hover:text-primary-foreground hover:shadow-md data-[state=open]:ring-2 data-[state=open]:ring-ring data-[state=open]:ring-offset-2">
          <span className="flex w-full items-center justify-between gap-2">
            <span className="rounded-lg bg-primary-foreground/15 p-2">
              {active ? <BellRing aria-label="Alerte" className="h-5 w-5" /> : <CheckCircle2 className="h-5 w-5" aria-label="Aucune alerte" />}
            </span>
            <span className="dashboard-alert-count flex min-h-9 min-w-9 items-center justify-center rounded-lg px-2 text-lg font-bold tabular-nums">{count ?? (active ? "!" : "0")}</span>
          </span>
          <span className="flex w-full items-end justify-between gap-2"><span className="text-sm font-semibold leading-snug">{label}</span><ArrowUpRight aria-hidden="true" className="h-4 w-4 shrink-0 opacity-80" /></span>
        </Button>
      </DialogTrigger>
      </div>
      <DialogContent aria-describedby={undefined} className="max-h-[85vh] w-[calc(100%_-_2rem)] max-w-2xl overflow-y-auto rounded-xl">
        <DialogHeader><DialogTitle className="pr-6 leading-snug text-primary">{title}</DialogTitle></DialogHeader>
        <div className="[&>div]:mt-0">{children}</div>
        <DialogClose asChild><Button variant="outline" className="justify-self-end">Fermer</Button></DialogClose>
      </DialogContent>
    </Dialog>
  );
}