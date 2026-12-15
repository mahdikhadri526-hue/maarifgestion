import { useEffect, useMemo, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { useToast } from "@/hooks/use-toast";
import { Thermometer, Save } from "lucide-react";
import type { FridgeEquipment } from "@/lib/fridgeData";
import { parseLimitInput, type FridgeLimit } from "@/lib/fridgeLimits";

type Draft = { temp_min: string; temp_max: string; product_temp_min: string; product_temp_max: string };
const FIELDS: (keyof Draft)[] = ["temp_min", "temp_max", "product_temp_min", "product_temp_max"];
const str = (n: number | null | undefined) => (n === null || n === undefined ? "" : String(n));

/** Réglage réservé à l'administrateur : plages conformes de chaque matériel du PDV sélectionné. */
export function FridgeLimitsAdmin({
  pdvId,
  equipments,
  limits,
  onChanged,
}: {
  pdvId: string | null | undefined;
  equipments: FridgeEquipment[];
  limits: Record<string, FridgeLimit>;
  onChanged: () => void | Promise<void>;
}) {
  const { toast } = useToast();
  const [open, setOpen] = useState(false);
  const [drafts, setDrafts] = useState<Record<string, Draft>>({});
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!open) return;
    const next: Record<string, Draft> = {};
    equipments.forEach((eq) => {
      const l = limits[eq.code];
      next[eq.code] = {
        temp_min: str(l?.temp_min),
        temp_max: str(l?.temp_max),
        product_temp_min: str(l?.product_temp_min),
        product_temp_max: str(l?.product_temp_max),
      };
    });
    setDrafts(next);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  const zones = useMemo(() => Array.from(new Set(equipments.map((e) => e.zone))), [equipments]);

  if (!pdvId) return null;

  function setField(code: string, field: keyof Draft, value: string) {
    setDrafts((p) => ({ ...p, [code]: { ...(p[code] ?? { temp_min: "", temp_max: "", product_temp_min: "", product_temp_max: "" }), [field]: value } }));
  }

  async function saveAll() {
    const upserts: any[] = [];
    const removals: string[] = [];
    for (const eq of equipments) {
      const d = drafts[eq.code];
      if (!d) continue;
      const parsed = FIELDS.map((f) => parseLimitInput(d[f]));
      if (parsed.some((v) => v === undefined)) {
        toast({ title: "Valeur invalide", description: `${eq.name} (${eq.zone}) : saisissez des nombres, par exemple -18 ou 4.`, variant: "destructive" });
        return;
      }
      const [tMin, tMax, pMin, pMax] = parsed as (number | null)[];
      if ((tMin !== null && tMax !== null && tMin > tMax) || (pMin !== null && pMax !== null && pMin > pMax)) {
        toast({ title: "Plage invalide", description: `${eq.name} (${eq.zone}) : le minimum doit être inférieur ou égal au maximum.`, variant: "destructive" });
        return;
      }
      if (parsed.every((v) => v === null)) {
        if (limits[eq.code]) removals.push(eq.code);
        continue;
      }
      upserts.push({ pdv_id: pdvId, equipment_code: eq.code, temp_min: tMin, temp_max: tMax, product_temp_min: pMin, product_temp_max: pMax, updated_at: new Date().toISOString() });
    }
    setBusy(true);
    let errorMessage = "";
    if (upserts.length) {
      const { error } = await supabase.from("fridge_temperature_limits").upsert(upserts, { onConflict: "pdv_id,equipment_code" });
      if (error) errorMessage = error.message;
    }
    if (!errorMessage && removals.length) {
      const { error } = await supabase.from("fridge_temperature_limits").delete().eq("pdv_id", pdvId).in("equipment_code", removals);
      if (error) errorMessage = error.message;
    }
    setBusy(false);
    if (errorMessage) {
      toast({ title: "Erreur d'enregistrement", description: errorMessage, variant: "destructive" });
      return;
    }
    toast({ title: "Températures conformes enregistrées" });
    await onChanged();
    setOpen(false);
  }

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button variant="outline" size="sm">
          <Thermometer className="h-4 w-4 mr-1" /> Températures conformes
        </Button>
      </DialogTrigger>
      <DialogContent className="max-w-3xl max-h-[85vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Températures conformes — point de vente sélectionné</DialogTitle>
          <DialogDescription>
            Indiquez pour chaque matériel la plage conforme (°C), par exemple de -22 à -18. Hors de cette plage, le relevé passe
            automatiquement en « Non conforme ». Une case vide = pas de limite. Sans aucune valeur, la conformité reste choisie à la main.
          </DialogDescription>
        </DialogHeader>
        {zones.map((zone) => (
          <div key={zone} className="space-y-2">
            <div className="text-sm font-semibold">Zone : {zone}</div>
            <div className="hidden sm:grid grid-cols-[1fr_repeat(4,5.5rem)] gap-2 text-[11px] text-muted-foreground">
              <span>Matériel</span><span>Matériel min</span><span>Matériel max</span><span>Produits min</span><span>Produits max</span>
            </div>
            {equipments.filter((e) => e.zone === zone).map((eq) => {
              const d = drafts[eq.code] ?? { temp_min: "", temp_max: "", product_temp_min: "", product_temp_max: "" };
              return (
                <div key={eq.code} className="grid grid-cols-2 sm:grid-cols-[1fr_repeat(4,5.5rem)] gap-2 items-center rounded-md border border-border p-2">
                  <div className="col-span-2 sm:col-span-1 min-w-0">
                    <div className="text-sm font-medium truncate">{eq.name}</div>
                    <div className="text-[11px] text-muted-foreground font-mono">{eq.code} · {eq.type}</div>
                  </div>
                  {FIELDS.map((f, i) => (
                    <Input
                      key={f}
                      inputMode="text"
                      value={d[f]}
                      onChange={(e) => setField(eq.code, f, e.target.value)}
                      aria-label={`${eq.name} ${eq.zone} — ${["matériel minimum", "matériel maximum", "produits minimum", "produits maximum"][i]}`}
                      placeholder={["Mat. min", "Mat. max", "Prod. min", "Prod. max"][i]}
                      className="h-9"
                    />
                  ))}
                </div>
              );
            })}
          </div>
        ))}
        <div className="flex justify-end">
          <Button onClick={saveAll} disabled={busy}>
            <Save className="h-4 w-4 mr-1" /> {busy ? "Enregistrement…" : "Enregistrer pour le PDV"}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
