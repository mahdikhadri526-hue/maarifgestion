import { useState } from "react";
import { MapPin } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { STUFF_ZONES, type StuffZone } from "@/lib/stuffControlZones";

export function StuffZonesAdmin({ activeZones, disabled, onSave }: {
  activeZones: StuffZone[]; disabled: boolean; onSave: (zone: StuffZone, active: boolean) => Promise<void>;
}) {
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  async function save(zone: StuffZone, active: boolean) {
    setBusy(true);
    try { await onSave(zone, active); toast.success(`Zone ${zone} ${active ? "activée" : "désactivée"}`); }
    catch (error) { toast.error("Enregistrement impossible", { description: error instanceof Error ? error.message : "Veuillez réessayer." }); }
    finally { setBusy(false); }
  }
  return <>
    <Button variant="outline" size="sm" disabled={disabled} onClick={() => setOpen(true)}><MapPin className="h-4 w-4 mr-1" /> Gérer les zones</Button>
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogContent className="max-w-sm" aria-describedby={undefined}>
        <DialogHeader><DialogTitle>Zones du contrôle STUFF</DialogTitle></DialogHeader>
        {STUFF_ZONES.map(zone => <div key={zone} className="flex items-center justify-between border-b py-2">
          <label htmlFor={`stuff-zone-${zone}`}>{zone}</label>
          <Switch id={`stuff-zone-${zone}`} checked={activeZones.includes(zone)} disabled={disabled || busy}
            onCheckedChange={active => void save(zone, active)} />
        </div>)}
      </DialogContent>
    </Dialog>
  </>;
}