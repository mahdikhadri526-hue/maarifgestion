import { useState, type ReactNode } from "react";
import { BellRing, CheckCircle2, ChevronDown, ChevronUp } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";

export function DashboardAlertDetails({ title, active = true, children }: { title: string; active?: boolean; children: ReactNode }) {
  const [open, setOpen] = useState(false);
  return (
    <Collapsible open={open} onOpenChange={setOpen} className="contents" role={active ? "alert" : undefined}>
      <CollapsibleTrigger asChild>
        <Button aria-label={title} variant="outline" className="relative h-full min-h-32 w-full flex-col justify-center gap-3 overflow-hidden whitespace-normal rounded-xl border-primary/20 border-t-4 border-t-primary bg-primary/5 px-3 py-4 text-center text-primary shadow-sm hover:border-primary/50 hover:bg-primary/10 data-[state=open]:border-primary data-[state=open]:bg-primary/10 data-[state=open]:ring-2 data-[state=open]:ring-primary/30">
            <span className={active ? "rounded-full bg-destructive/10 p-2" : "rounded-full bg-success/10 p-2"}>
              {active ? <BellRing aria-label="Alerte" className="h-6 w-6 text-destructive" /> : <CheckCircle2 className="h-6 w-6 text-success" aria-label="Aucune alerte" />}
            </span>
          <span className="flex w-full items-center justify-center text-sm font-semibold leading-snug">{title.split(" — ")[0]}</span>
          {open ? <ChevronUp aria-hidden="true" className="absolute right-2 top-2 h-4 w-4" /> : <ChevronDown aria-hidden="true" className="absolute right-2 top-2 h-4 w-4" />}
        </Button>
      </CollapsibleTrigger>
      <CollapsibleContent className="order-last col-span-full rounded-xl border bg-card p-3 sm:p-4 [&>div]:mt-0">
        {children}
      </CollapsibleContent>
    </Collapsible>
  );
}