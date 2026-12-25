import { useState, type ReactNode } from "react";
import { BellRing, CheckCircle2, ChevronDown, ChevronUp } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";

export function DashboardAlertDetails({ title, active = true, children }: { title: string; active?: boolean; children: ReactNode }) {
  const [open, setOpen] = useState(false);
  return (
    <Collapsible open={open} onOpenChange={setOpen} className="mt-3 rounded-xl border bg-card shadow-sm" role={active ? "alert" : undefined}>
      <CollapsibleTrigger asChild>
        <Button aria-label={title} variant="ghost" className="h-auto min-h-14 w-full justify-between gap-3 whitespace-normal rounded-xl p-3 text-left sm:p-4 data-[state=open]:bg-primary/5">
          <span className="flex min-w-0 items-center gap-2 text-sm font-semibold">
            {active ? <BellRing aria-label="Alerte" className="h-5 w-5 shrink-0 text-destructive" /> : <CheckCircle2 className="h-5 w-5 shrink-0 text-success" aria-label="Aucune alerte" />}
            <span>{title}</span>
          </span>
          {open ? <ChevronUp aria-hidden="true" className="h-4 w-4 shrink-0" /> : <ChevronDown aria-hidden="true" className="h-4 w-4 shrink-0" />}
        </Button>
      </CollapsibleTrigger>
      <CollapsibleContent className="border-t p-3 sm:p-4 [&>div]:mt-0">
        {children}
      </CollapsibleContent>
    </Collapsible>
  );
}