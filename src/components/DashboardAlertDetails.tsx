import { useState, type ReactNode } from "react";
import { BellRing, CheckCircle2, ArrowUpRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger, DialogClose } from "@/components/ui/dialog";

export function DashboardAlertDetails({ title, active = true, children }: { title: string; active?: boolean; children: ReactNode }) {
  const [open, setOpen] = useState(false);
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <div className="contents" role={active ? "alert" : undefined}>
      <DialogTrigger asChild>
        <Button aria-label={title} variant="outline" className="relative h-full min-h-32 w-full flex-col justify-center gap-3 overflow-hidden whitespace-normal rounded-xl border-primary/20 border-t-4 border-t-primary bg-primary/5 px-3 py-4 text-center text-primary shadow-sm hover:border-primary/50 hover:bg-primary/10 data-[state=open]:border-primary data-[state=open]:bg-primary/10 data-[state=open]:ring-2 data-[state=open]:ring-primary/30">
            <span className={active ? "rounded-full bg-destructive/10 p-2" : "rounded-full bg-success/10 p-2"}>
              {active ? <BellRing aria-label="Alerte" className="h-6 w-6 text-destructive" /> : <CheckCircle2 className="h-6 w-6 text-success" aria-label="Aucune alerte" />}
            </span>
          <span className="flex w-full items-center justify-center text-sm font-semibold leading-snug">{title.split(" — ")[0]}</span>
          <ArrowUpRight aria-hidden="true" className="absolute right-2 top-2 h-4 w-4" />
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