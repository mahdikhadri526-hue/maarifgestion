import { useState, type ReactNode } from "react";
import { BellRing, CheckCircle2, ChevronDown, ChevronUp } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";

export function DashboardAlertDetails({ title, active = true, children }: { title: string; active?: boolean; children: ReactNode }) {
  const [open, setOpen] = useState(false);
  return (
    <Collapsible open={open} onOpenChange={setOpen} className="mt-3 rounded-xl border bg-card shadow-sm" role={active ? "alert" : undefined}>
      <div className="flex items-center justify-between gap-3 p-3 sm:p-4">
        <h2 aria-label={title} className="flex min-w-0 items-center gap-2 text-sm font-semibold">
          {active ? <BellRing aria-label="Alerte" className="h-5 w-5 shrink-0 text-destructive" /> : <CheckCircle2 className="h-5 w-5 shrink-0 text-success" aria-label="Aucune alerte" />}
          {title}
        </h2>
        <CollapsibleTrigger asChild>
          <Button variant="outline" size="sm" className="shrink-0">
            {open ? "Masquer" : "Afficher"}
            {open ? <ChevronUp className="ml-1 h-4 w-4" /> : <ChevronDown className="ml-1 h-4 w-4" />}
          </Button>
        </CollapsibleTrigger>
      </div>
      <CollapsibleContent className="border-t p-3 sm:p-4 [&>div]:mt-0">
        {children}
      </CollapsibleContent>
    </Collapsible>
  );
}