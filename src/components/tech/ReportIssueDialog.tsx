import { NameSelect } from "@/components/ui/name-select";
import { useEffect, useState } from "react";
import { Camera, Video, Wrench } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { toast } from "@/hooks/use-toast";
import { useAuth } from "@/contexts/AuthContext";
import { supabase } from "@/integrations/supabase/client";
import { fileToCompressedDataUrl } from "@/lib/pepData";
import { TechVideo, isTechVideo, uploadTechVideo } from "./TechMedia";
import { TECH_PRIORITIES, reportTechIssue, type TechPriority } from "@/lib/techData";
import { TECH_PROCESSING_MODES, type TechProcessingMode } from "@/lib/techHandling";

interface Props {
  open: boolean;
  onClose: () => void;
  onReported?: () => void;
  /** Pré-remplissage depuis une tâche PEP. */
  defaults?: {
    equipment?: string | null;
    location?: string | null;
    source_task_id?: string | null;
    source_occurrence_id?: string | null;
  };
}

export function ReportIssueDialog({ open, onClose, onReported, defaults }: Props) {
  const { user, pdvs, permissions, isAdmin } = useAuth();
  // Tous les managers créés par le RH (tous PDV confondus).
  const [managers, setManagers] = useState<string[]>([]);
  // Responsable technique (compte centralisé) : il choisit le PDV concerné.
  const isTechCentral = !isAdmin && permissions.has("manage_tech");
  const [pdvId, setPdvId] = useState("");
  const [equipment, setEquipment] = useState("");
  const [location, setLocation] = useState("");
  const [problem, setProblem] = useState("");
  const [manager, setManager] = useState("");
  const [priority, setPriority] = useState<TechPriority>("normale");
  const [processingMode, setProcessingMode] = useState<TechProcessingMode>("technique");
  const [photos, setPhotos] = useState<string[]>([]);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!open) return;
    setPdvId("");
    setEquipment(defaults?.equipment ?? "");
    setLocation(defaults?.location ?? "");
    setProblem("");
    setManager("");
    setPriority("normale");
    setProcessingMode("technique");
    setPhotos([]);
  }, [open, defaults?.equipment, defaults?.location]);

  useEffect(() => {
    if (!open) return;
    void (async () => {
      const { data } = await supabase
        .from("attendance_agents" as any)
        .select("full_name")
        .eq("staff_level", "manager")
        .eq("active", true);
      const names = Array.from(new Set(((data ?? []) as any[]).map((r) => r.full_name as string)));
      names.sort((a, b) => a.localeCompare(b, "fr"));
      setManagers(names);
    })();
  }, [open]);

  const addPhotos = async (files: FileList | null) => {
    if (!files) return;
    try {
      const urls = await Promise.all(Array.from(files).map((f) => fileToCompressedDataUrl(f)));
      setPhotos((p) => [...p, ...urls]);
    } catch (e: any) {
      toast({ title: "Photo", description: e?.message ?? String(e), variant: "destructive" });
    }
  };

  const [uploadingVideo, setUploadingVideo] = useState(false);
  const addVideos = async (files: FileList | null) => {
    if (!files) return;
    setUploadingVideo(true);
    try {
      for (const f of Array.from(files)) {
        if (f.size > 50 * 1024 * 1024) {
          toast({ title: "Vidéo trop lourde", description: "Maximum 50 Mo.", variant: "destructive" });
          continue;
        }
        const ref = await uploadTechVideo(f);
        setPhotos((p) => [...p, ref]);
      }
    } catch (e: any) {
      toast({ title: "Vidéo", description: e?.message ?? String(e), variant: "destructive" });
    } finally {
      setUploadingVideo(false);
    }
  };

  const submit = async () => {
    if (!equipment.trim()) return toast({ title: "Matériel obligatoire", variant: "destructive" });
    if (!problem.trim()) return toast({ title: "Problème constaté obligatoire", variant: "destructive" });
    if (!isTechCentral && !manager.trim()) return toast({ title: "Manager signalant obligatoire", variant: "destructive" });
    if (isTechCentral && !pdvId) return toast({ title: "Point de vente obligatoire", variant: "destructive" });
    if (processingMode === "manager" && !manager.trim()) return toast({ title: "Manager traitant obligatoire", variant: "destructive" });
    setSaving(true);
    try {
      await reportTechIssue({
        equipment,
        location,
        problem,
        photoUrls: photos,
        reported_by: isTechCentral ? "Responsable Technique" : manager,
        reported_by_user: user?.id ?? null,
        priority,
        source_task_id: defaults?.source_task_id ?? null,
        source_occurrence_id: defaults?.source_occurrence_id ?? null,
        pdv_id: isTechCentral ? pdvId : null,
        processing_mode: processingMode,
        handler_name: processingMode === "manager" ? manager : null,
      });
      toast({ title: "Signalement transféré au Suivi Technique" });
      onReported?.();
      onClose();
    } catch (e: any) {
      toast({ title: "Erreur", description: e?.message ?? String(e), variant: "destructive" });
    } finally {
      setSaving(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-w-lg max-h-[90dvh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2"><Wrench className="h-4 w-4" />Signaler un problème matériel</DialogTitle>
        </DialogHeader>
        <div className="space-y-3">
          {isTechCentral && (
            <div>
              <Label className="text-xs">Point de vente *</Label>
              <select className="w-full h-9 rounded-md border bg-background px-2 text-sm" value={pdvId} onChange={(e) => setPdvId(e.target.value)}>
                <option value="">— Choisir le PDV —</option>
                {pdvs.filter((p) => !["admin mohammedia", "mohammedia", "mansouria", "miramar"].includes(p.name.trim().toLowerCase())).map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
              </select>
            </div>
          )}
          <div><Label className="text-xs">Matériel *</Label><Input value={equipment} onChange={(e) => setEquipment(e.target.value)} placeholder="Ex : Congélateur vitrine n°2" /></div>
          <div><Label className="text-xs">Emplacement</Label><Input value={location} onChange={(e) => setLocation(e.target.value)} placeholder="Ex : Salle, Chambre froide, Emporter…" /></div>
          <div><Label className="text-xs">Problème constaté *</Label><Textarea rows={3} value={problem} onChange={(e) => setProblem(e.target.value)} /></div>
          <div>
            <Label className="text-xs">Traitement du problème *</Label>
            <div className="flex gap-2 flex-wrap mt-1">
              {TECH_PROCESSING_MODES.map((m) => (
                <button
                  key={m.key}
                  type="button"
                  onClick={() => setProcessingMode(m.key)}
                  className={`px-3 py-1 rounded-full text-xs font-medium border transition ${processingMode === m.key ? "bg-primary text-primary-foreground border-transparent" : "bg-background"}`}
                >
                  {m.label}
                </button>
              ))}
            </div>
            <p className="text-[11px] text-muted-foreground mt-1">
              Le responsable choisi désigne l'intervenant, fixe le délai, suit la réparation et valide l'intervention. Le manager confirme ensuite le bon fonctionnement.
            </p>
          </div>
          {isTechCentral && processingMode !== "manager" ? (
            <div>
              <Label className="text-xs">Signalé par</Label>
              <Input value="Responsable Technique" disabled />
            </div>
          ) : (
            <div>
              <Label className="text-xs">{isTechCentral ? "Manager traitant *" : "Manager signalant *"}</Label>
              <NameSelect className="w-full h-9 rounded-md border bg-background px-2 text-sm" value={manager} onChange={(e) => setManager(e.target.value)}>
                <option value="">— Choisir —</option>
                {managers.map((m) => <option key={m} value={m}>{m}</option>)}
              </NameSelect>
            </div>
          )}
          <div>
            <Label className="text-xs">Priorité *</Label>
            <div className="flex gap-2 flex-wrap mt-1">
              {TECH_PRIORITIES.map((p) => (
                <button
                  key={p.key}
                  type="button"
                  onClick={() => setPriority(p.key)}
                  className={`px-3 py-1 rounded-full text-xs font-medium border transition ${priority === p.key ? p.className + " border-transparent" : "bg-background"}`}
                >
                  {p.label}
                </button>
              ))}
            </div>
          </div>
          <div>
            <Label className="text-xs flex items-center gap-1"><Camera className="h-3.5 w-3.5" />Photo(s)</Label>
            <Input type="file" accept="image/*" capture="environment" multiple onChange={(e) => void addPhotos(e.target.files)} />
            <Label className="text-xs flex items-center gap-1 mt-2"><Video className="h-3.5 w-3.5" />Courte vidéo (max 30 s)</Label>
            <Input type="file" accept="video/*" capture="environment" onChange={(e) => { void addVideos(e.target.files); e.target.value = ""; }} disabled={uploadingVideo} />
            {uploadingVideo && <p className="text-[11px] text-muted-foreground">Chargement de la vidéo…</p>}
            {photos.length > 0 && (
              <div className="flex flex-wrap gap-2 mt-2">
                {photos.map((url, i) => (
                  <div key={i} className="relative">
                    {isTechVideo(url) ? <TechVideo src={url} className="h-16 w-16 rounded border object-cover" /> : <img src={url} alt={`Photo ${i + 1}`} className="h-16 w-16 rounded border object-cover" />}
                    <button type="button" className="absolute -top-1 -right-1 bg-destructive text-destructive-foreground rounded-full h-5 w-5 text-xs" onClick={() => setPhotos((p) => p.filter((_, j) => j !== i))}>×</button>
                  </div>
                ))}
              </div>
            )}
          </div>
          <p className="text-[11px] text-muted-foreground">Date et heure du signalement enregistrées automatiquement.</p>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={onClose} disabled={saving}>Annuler</Button>
          <Button onClick={() => void submit()} disabled={saving || uploadingVideo}>{saving ? "Envoi…" : "Signaler"}</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
