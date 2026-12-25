import { useState, type ReactNode } from "react";
import { BellRing, CheckCircle2, ChevronDown, ChevronUp } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import passationPhoto from "@/assets/dashboard-alerts/passation.webp.asset.json";
import commandesPhoto from "@/assets/dashboard-alerts/commandes.webp.asset.json";
import autocontrolesPhoto from "@/assets/dashboard-alerts/autocontroles.webp.asset.json";
import techniquePhoto from "@/assets/dashboard-alerts/technique.webp.asset.json";
import verificationPhoto from "@/assets/dashboard-alerts/verification.webp.asset.json";
import rupturePhoto from "@/assets/dashboard-alerts/rupture.webp.asset.json";
import minimumPhoto from "@/assets/dashboard-alerts/minimum.webp.asset.json";
import dlcPhoto from "@/assets/dashboard-alerts/dlc.webp.asset.json";

const alertPhotos = [
  { match: /passation/i, photo: passationPhoto },
  { match: /commandes à remettre|les commandes/i, photo: commandesPhoto },
  { match: /autocontrôle/i, photo: autocontrolesPhoto },
  { match: /technique/i, photo: techniquePhoto },
  { match: /réparé|vérifier/i, photo: verificationPhoto },
  { match: /rupture/i, photo: rupturePhoto },
  { match: /minimum/i, photo: minimumPhoto },
  { match: /DLC|expiration/i, photo: dlcPhoto },
];

export function DashboardAlertDetails({ title, active = true, children }: { title: string; active?: boolean; children: ReactNode }) {
  const [open, setOpen] = useState(false);
  const photo = alertPhotos.find(({ match }) => match.test(title))?.photo;
  return (
    <Collapsible open={open} onOpenChange={setOpen} className="contents" role={active ? "alert" : undefined}>
      <CollapsibleTrigger asChild>
        <Button aria-label={title} variant="outline" className="relative h-full min-h-32 w-full flex-col justify-start gap-0 overflow-hidden whitespace-normal rounded-md p-0 text-center shadow-sm data-[state=open]:border-primary data-[state=open]:ring-2 data-[state=open]:ring-primary">
          <span className="relative flex aspect-square w-full shrink-0 items-center justify-center bg-muted">
            {photo && <img src={photo.url} alt="" className="h-full w-full object-cover" />}
            <span className="absolute bottom-2 right-2 rounded-full bg-card p-1.5 shadow-sm">
              {active ? <BellRing aria-label="Alerte" className="h-6 w-6 text-destructive" /> : <CheckCircle2 className="h-6 w-6 text-success" aria-label="Aucune alerte" />}
            </span>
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