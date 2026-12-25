import { useState, type ReactNode } from "react";
import { BellRing, CheckCircle2, ChevronDown, ChevronUp } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";

export function DashboardAlertDetails({ title, active = true, children }: { title: string; active?: boolean; children: ReactNode }) {
  const [open, setOpen] = useState(false);
  return (
    <Collapsible open={open} onOpenChange={setOpen} className="contents" role={active ? "alert" : undefined}>
      <CollapsibleTrigger asChild>
        <Button aria-label={title} variant="outline" className="relative h-full min-h-32 w-full flex-col justify-start gap-0 overflow-hidden whitespace-normal rounded-md p-0 text-center shadow-sm data-[state=open]:border-primary data-[state=open]:ring-2 data-[state=open]:ring-primary">
          <span className="flex h-16 w-full shrink-0 items-center justify-center bg-muted">
            {active ? <BellRing aria-label="Alerte" className="h-8 w-8 text-destructive" /> : <CheckCircle2 className="h-8 w-8 text-success" aria-label="Aucune alerte" />}
          </span>
          <span className="flex w-full flex-1 items-center justify-center px-2 py-3 text-sm font-semibold leading-snug">{title.split(" — ")[0]}</span>
          {open ? <ChevronUp aria-hidden="true" className="absolute right-1 top-1 h-4 w-4" /> : <ChevronDown aria-hidden="true" className="absolute right-1 top-1 h-4 w-4" />}
        </Button>
      </CollapsibleTrigger>
      <CollapsibleContent className="order-last col-span-full rounded-xl border bg-card p-3 sm:p-4 [&>div]:mt-0">
        {children}
      </CollapsibleContent>
    </Collapsible>
  );
}