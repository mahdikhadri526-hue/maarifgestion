import { useState } from "react";
import { Clock, Plus, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";

export function StuffSlotsAdmin({ slots, disabled, onSave }: {
  slots: string[]; disabled: boolean; onSave: (slots: string[]) => Promise<void>;
}) {
  const [open, setOpen] = useState(false);
  const [time, setTime] = useState("");
  const [busy, setBusy] = useState(false);
  const save = async (next: string[]) => {
    setBusy(true);
    try { await onSave(next); setTime(""); toast.success("Horaires enregistrés"); }
    catch (error) { toast.error("Enregistrement impossible", { description: error instanceof Error ? error.message : "Veuillez réessayer." }); }
    finally { setBusy(false); }
  };
  const slot = time.replace(":", "h");
  return <>
    <Button variant="outline" size="sm" disabled={disabled} onClick={() => setOpen(true)}><Clock className="h-4 w-4 mr-1" /> Gérer les horaires</Button>
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogContent className="max-w-sm" aria-describedby={undefined}>
        <DialogHeader><DialogTitle>Horaires du contrôle STUFF</DialogTitle></DialogHeader>
        <div className="max-h-[50vh] overflow-y-auto space-y-1">
          {slots.map((s) => <div key={s} className="flex items-center justify-between border-b py-1">
            <span className="font-medium">{s}</span>
            <Button variant="ghost" size="icon" title={`Supprimer ${s}`} aria-label={`Supprimer ${s}`} disabled={disabled || busy} onClick={() => {
              if (window.confirm(`Supprimer l’horaire ${s} ? Les contrôles enregistrés seront conservés.`)) void save(slots.filter((v) => v !== s));
            }}><Trash2 className="h-4 w-4 text-destructive" /></Button>
          </div>)}
          {slots.length === 0 && <p className="text-sm text-muted-foreground">Aucun horaire</p>}
        </div>
        <div className="flex items-center gap-2">
          <Input type="time" aria-label="Nouvel horaire STUFF" value={time} onChange={(e) => setTime(e.target.value)} className="min-w-0 flex-1" />
          <Button disabled={disabled || busy || !time || slots.includes(slot)} onClick={() => void save([...slots, slot])}><Plus className="h-4 w-4 mr-1" /> Ajouter</Button>
        </div>
      </DialogContent>
    </Dialog>
  </>;
}