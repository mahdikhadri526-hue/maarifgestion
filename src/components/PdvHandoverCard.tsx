import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { ArrowLeftRight, Check, ChevronDown, ChevronUp, Clock3, FileText, Loader2, Mic, RotateCcw, Square, Volume2 } from "lucide-react";
import { toast } from "sonner";
import { useAuth } from "@/contexts/AuthContext";
import { useManagers } from "@/lib/roster";
import {
  getPdvHandoverAudioUrl,
  getPdvHandoverPhotoUrl,
  validateHandoverPhotos,
  isHandoverAudioAvailable,
  loadPdvHandovers,
  loadReadHandoverIds,
  markPdvHandoverRead,
  countUnreadHandovers,
  localHandoverDateTime,
  saveVoicePdvHandover,
  saveWrittenPdvHandover,
  splitHandoversByRecency,
  validateHandoverInput,
  type PdvHandover,
  type PdvHandoverKind,
} from "@/lib/pdvHandovers";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { HandoverManagerInput } from "@/components/HandoverManagerInput";
import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog";

function HandoverPhotos({ paths }: { paths: string[] }) {
  const [selected, setSelected] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const open = async (path: string) => {
    setLoading(true);
    try { setSelected(await getPdvHandoverPhotoUrl(path)); }
    catch { toast.error("La photo n’a pas pu être ouverte. Réessayez."); }
    finally { setLoading(false); }
  };
  if (!paths.length) return null;
  return <div className="mt-3 flex flex-wrap gap-2">
    {paths.map((path, index) => <Button key={path} variant="outline" size="sm" disabled={loading} onClick={() => void open(path)}>Voir la photo {index + 1}</Button>)}
    <Dialog open={!!selected} onOpenChange={(value) => { if (!value) setSelected(null); }}><DialogContent aria-describedby={undefined} className="max-h-[90vh] w-[calc(100%_-_2rem)] max-w-3xl overflow-auto rounded-xl"><DialogTitle>Photo de la passation</DialogTitle>{selected && <img src={selected} alt="Photo jointe à la passation du PDV" className="max-h-[70vh] w-full object-contain" onError={() => toast.error("La photo n’a pas pu être affichée. Fermez puis réessayez.")} />}</DialogContent></Dialog>
  </div>;
}

const dateTimeFormat = new Intl.DateTimeFormat("fr-FR", { dateStyle: "medium", timeStyle: "short" });
const durationFormat = (seconds: number) => `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}`;

function HandoverAudio({ handover, onListen }: { handover: PdvHandover; onListen: () => void }) {
  const [url, setUrl] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const available = isHandoverAudioAvailable(handover);

  const listen = async () => {
    if (!handover.audio_path) return;
    onListen();
    setLoading(true);
    try {
      setUrl(await getPdvHandoverAudioUrl(handover.audio_path));
    } catch {
      toast.error("Le vocal n’a pas pu être ouvert.");
    } finally {
      setLoading(false);
    }
  };

  if (!handover.audio_path) {
    return <p className="mt-3 text-xs text-muted-foreground">Enregistrement audio supprimé après 15 jours ; les informations de la passation sont conservées.</p>;
  }
  if (!available) {
    return <p className="mt-3 text-xs text-muted-foreground">Cet enregistrement audio a atteint sa limite de conservation de 15 jours.</p>;
  }
  if (url) return <audio className="mt-3 h-9 w-full max-w-md" src={url} controls autoPlay preload="metadata" />;
  return (
    <div className="mt-3 flex flex-wrap items-center gap-2">
      <Button type="button" variant="outline" size="sm" onClick={() => void listen()} disabled={loading}>
        {loading ? <Loader2 className="animate-spin" /> : <Volume2 />}Écouter le vocal
      </Button>
      {handover.expires_at && <span className="text-xs text-muted-foreground">Audio conservé jusqu’au {dateTimeFormat.format(new Date(handover.expires_at))}</span>}
    </div>
  );
}

export function PdvHandoverCard() {
  const { pdvId, pdv, user } = useAuth();
  const queryClient = useQueryClient();
  const [openedWritten, setOpenedWritten] = useState<PdvHandover | null>(null);
  const managers = useManagers();
  // Tout compte rattaché au PDV peut consigner une passation ; la base vérifie l'accès au PDV.
  const canCreate = Boolean(user);
  const [handovers, setHandovers] = useState<PdvHandover[]>([]);
  const [loading, setLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);
  const [kind, setKind] = useState<PdvHandoverKind>("written");
  const [managerName, setManagerName] = useState("");
  const [occurredAt, setOccurredAt] = useState(() => localHandoverDateTime());
  const [message, setMessage] = useState("");
  const [saving, setSaving] = useState(false);
  const [photos, setPhotos] = useState<File[]>([]);
  const [photoPreviews, setPhotoPreviews] = useState<string[]>([]);
  useEffect(() => {
    const urls = photos.map((file) => URL.createObjectURL(file));
    setPhotoPreviews(urls);
    return () => urls.forEach((url) => URL.revokeObjectURL(url));
  }, [photos]);
  useEffect(() => { setPhotos([]); }, [pdvId]);
  const [showOlder, setShowOlder] = useState(false);
  const [showHistory, setShowHistory] = useState(false);
  const [historyDay, setHistoryDay] = useState("");
  const [historyPage, setHistoryPage] = useState(0);
  const dayQuery = useQuery({ queryKey: ["pdv-handovers", pdvId, historyDay, historyPage], queryFn: () => loadPdvHandovers(pdvId!, historyDay, historyPage), enabled: !!pdvId && !!historyDay && showHistory });
  const [readIds, setReadIds] = useState<Set<string>>(() => new Set());
  const [recording, setRecording] = useState(false);
  const [recordedBlob, setRecordedBlob] = useState<Blob | null>(null);
  const [recordedUrl, setRecordedUrl] = useState<string | null>(null);
  const [seconds, setSeconds] = useState(0);
  const recorder = useRef<MediaRecorder | null>(null);
  const stream = useRef<MediaStream | null>(null);
  const chunks = useRef<Blob[]>([]);
  const startedAt = useRef(0);
  const discardRecording = useRef(false);

  const load = useCallback(async () => {
    if (!pdvId) {
      setHandovers([]);
      setLoading(false);
      return;
    }
    setLoading(true);
    try {
      const rows = await loadPdvHandovers(pdvId);
      setHandovers(rows);
      const userId = user?.id;
      if (userId) {
        try { setReadIds(await loadReadHandoverIds(userId, rows.map((row) => row.id))); } catch { /* lecture facultative */ }
      }
    } catch {
      toast.error("Les passations du PDV n’ont pas pu être chargées.");
    } finally {
      setLoading(false);
    }
  }, [pdvId, user?.id]);

  useEffect(() => { void load(); }, [load]);

  useEffect(() => {
    if (!user || !dayQuery.data) return;
    let cancelled = false;
    void loadReadHandoverIds(user.id, dayQuery.data.map((row) => row.id)).then((ids) => {
      if (!cancelled) setReadIds((current) => new Set([...current, ...ids]));
    }).catch(() => { /* A failed read-status fetch must not mark messages read. */ });
    return () => { cancelled = true; };
  }, [dayQuery.data, user?.id]);

  const readsInFlight = useRef(new Set<string>());

  const unreadCount = useMemo(() => countUnreadHandovers(handovers, readIds, user?.id), [handovers, readIds, user?.id]);
  const markRead = async (handoverId: string) => {
    if (!user || readIds.has(handoverId) || readsInFlight.current.has(handoverId)) return;
    readsInFlight.current.add(handoverId);
    try {
      await markPdvHandoverRead(handoverId, user.id);
      setReadIds((current) => new Set(current).add(handoverId));
      void queryClient.invalidateQueries({ queryKey: ["pdv-handovers-unread", user.id, pdvId] });
    } catch {
      toast.error("Impossible de marquer la passation comme lue.");
    } finally {
      readsInFlight.current.delete(handoverId);
    }
  };

  const { recent, older } = useMemo(() => splitHandoversByRecency(handovers), [handovers]);
  const visibleHandovers = historyDay ? dayQuery.data ?? [] : showOlder ? handovers : recent;

  const resetRecording = useCallback(() => {
    if (recordedUrl) URL.revokeObjectURL(recordedUrl);
    setRecordedBlob(null);
    setRecordedUrl(null);
    setSeconds(0);
  }, [recordedUrl]);

  const stopRecording = useCallback(() => {
    if (recorder.current?.state === "recording") recorder.current.stop();
    setRecording(false);
  }, []);

  useEffect(() => {
    if (!recording) return;
    const timer = window.setInterval(() => {
      const elapsed = Math.max(1, Math.round((Date.now() - startedAt.current) / 1000));
      setSeconds(elapsed);
      if (elapsed >= 600) stopRecording();
    }, 500);
    return () => window.clearInterval(timer);
  }, [recording, stopRecording]);

  useEffect(() => () => {
    stream.current?.getTracks().forEach((track) => track.stop());
    if (recordedUrl) URL.revokeObjectURL(recordedUrl);
  }, [recordedUrl]);

  const startRecording = async () => {
    if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === "undefined") {
      toast.error("L’enregistrement vocal n’est pas disponible sur cet appareil.");
      return;
    }
    try {
      discardRecording.current = false;
      resetRecording();
      const mediaStream = await navigator.mediaDevices.getUserMedia({ audio: true });
      stream.current = mediaStream;
      const preferred = ["audio/webm;codecs=opus", "audio/mp4", "audio/webm", "audio/ogg"]
        .find((type) => MediaRecorder.isTypeSupported(type));
      const mediaRecorder = preferred ? new MediaRecorder(mediaStream, { mimeType: preferred }) : new MediaRecorder(mediaStream);
      recorder.current = mediaRecorder;
      chunks.current = [];
      mediaRecorder.ondataavailable = (event) => { if (event.data.size) chunks.current.push(event.data); };
      mediaRecorder.onstop = () => {
        if (!discardRecording.current) {
          const blob = new Blob(chunks.current, { type: mediaRecorder.mimeType || "audio/webm" });
          setRecordedBlob(blob);
          setRecordedUrl(URL.createObjectURL(blob));
          setSeconds(Math.max(1, Math.round((Date.now() - startedAt.current) / 1000)));
        }
        chunks.current = [];
        stream.current?.getTracks().forEach((track) => track.stop());
        stream.current = null;
      };
      startedAt.current = Date.now();
      setSeconds(0);
      mediaRecorder.start(1000);
      setRecording(true);
    } catch {
      toast.error("Autorisez le microphone pour enregistrer la passation.");
    }
  };

  const closeForm = () => {
    discardRecording.current = true;
    if (recording) stopRecording();
    resetRecording();
    setShowForm(false);
    setMessage("");
    setPhotos([]);
    setManagerName("");
    setKind("written");
    setOccurredAt(localHandoverDateTime());
  };

  const save = async () => {
    if (!pdvId || !user) return;
    const validation = validateHandoverInput({ managerName, occurredAt, kind, message, audioBlob: recordedBlob });
    if (validation) {
      toast.error(validation);
      return;
    }
    setSaving(true);
    try {
      const saved = kind === "written"
        ? await saveWrittenPdvHandover({ pdvId, managerName, occurredAt, message, userId: user.id, photos })
        : await saveVoicePdvHandover({ pdvId, managerName, occurredAt, blob: recordedBlob!, durationSeconds: seconds, userId: user.id, photos });
      setHandovers((current) => [saved, ...current]);
      if (historyDay) void dayQuery.refetch();
      toast.success(kind === "written" ? "Passation écrite enregistrée." : "Passation vocale enregistrée ; son audio sera supprimé après 15 jours.");
      closeForm();
    } catch {
      toast.error("La passation n’a pas pu être enregistrée. Réessayez.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <Card className="overflow-hidden border-primary/20">
      <CardHeader className="flex flex-col gap-3 space-y-0 bg-primary/5 p-4 sm:p-5">
        <div>
          <CardTitle className="flex items-center gap-2 text-lg"><ArrowLeftRight className="h-5 w-5 text-primary" />Passation du PDV{unreadCount > 0 && <Badge variant="destructive" aria-label={`${unreadCount} passation(s) non lue(s)`}>{unreadCount} non lue{unreadCount > 1 ? "s" : ""}</Badge>}</CardTitle>
        </div>
        {canCreate && <div className="grid w-full grid-cols-2 gap-3" role="group" aria-label="Type de passation">
          <Button type="button" variant="outline" aria-pressed={showForm && kind === "written"} disabled={!pdvId || saving} className={`h-14 min-w-0 border-2 text-base font-semibold transition-none ${showForm && kind === "written" ? "border-primary bg-primary text-primary-foreground shadow-md ring-2 ring-primary/25 ring-offset-2 hover:bg-primary/90 hover:text-primary-foreground" : "border-primary/50 bg-background text-primary shadow-sm hover:bg-primary/10 hover:text-primary"}`} onClick={() => { if (recording) stopRecording(); setKind("written"); setShowForm(true); }}><FileText aria-hidden="true" />Écrire{showForm && kind === "written" && <Check aria-hidden="true" />}</Button>
          <Button type="button" variant="outline" aria-pressed={showForm && kind === "voice"} disabled={!pdvId || saving} className={`h-14 min-w-0 border-2 text-base font-semibold transition-none ${showForm && kind === "voice" ? "border-success bg-success text-success-foreground shadow-md ring-2 ring-success/25 ring-offset-2 hover:bg-success/90 hover:text-success-foreground" : "border-success/50 bg-background text-foreground shadow-sm hover:bg-success/10 hover:text-foreground"}`} onClick={() => { setKind("voice"); setShowForm(true); }}><Mic aria-hidden="true" />Vocal{showForm && kind === "voice" && <Check aria-hidden="true" />}</Button>
        </div>}
      </CardHeader>
      <CardContent className="p-4 sm:p-5">
        {!pdvId ? (
          <p className="text-sm text-muted-foreground">Sélectionnez un PDV pour consulter ses passations.</p>
        ) : showForm && canCreate ? (
          <div className="space-y-4 rounded-lg border bg-background p-4">
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-2">
                <Label htmlFor="handover-manager">Manager *</Label>
                <HandoverManagerInput id="handover-manager" value={managerName} onChange={setManagerName} managers={managers} />
                {managers.length === 0 && <p className="text-xs text-muted-foreground">Aucun nom dans la liste de ce PDV : écrivez le nom du manager.</p>}
              </div>
              <div className="space-y-2">
                <Label htmlFor="handover-time">Date et heure *</Label>
                <Input id="handover-time" type="datetime-local" value={occurredAt} max={localHandoverDateTime()} onChange={(event) => setOccurredAt(event.target.value)} />
              </div>
            </div>
            {kind === "written" ? (
              <div className="space-y-2">
                <Label htmlFor="handover-message">Consignes et informations à transmettre *</Label>
                <Textarea id="handover-message" value={message} onChange={(event) => setMessage(event.target.value)} maxLength={5000} rows={5} placeholder="Écrivez les consignes, événements et actions à suivre…" />
                <p className="text-right text-xs text-muted-foreground">{message.length}/5000</p>
              </div>
            ) : (
              <div className="rounded-lg border border-dashed p-4 text-center">
                <p className="mb-3 text-sm text-muted-foreground">Enregistrez votre vocal (10 minutes maximum). Seul l’audio sera supprimé après 15 jours.</p>
                {recordedUrl && !recording ? (
                  <div className="space-y-3">
                    <audio className="mx-auto w-full max-w-md" src={recordedUrl} controls preload="metadata" />
                    <p className="text-xs text-muted-foreground">Durée : {durationFormat(seconds)}</p>
                    <Button type="button" variant="outline" onClick={() => void startRecording()} disabled={saving}><RotateCcw />Recommencer</Button>
                  </div>
                ) : (
                  <Button type="button" variant={recording ? "destructive" : "outline"} onClick={recording ? stopRecording : () => void startRecording()} disabled={saving}>
                    {recording ? <Square /> : <Mic />}{recording ? `Arrêter · ${durationFormat(seconds)}` : "Commencer l’enregistrement"}
                  </Button>
                )}
              </div>
            )}
            <div className="space-y-2">
              <Label htmlFor="handover-photos">Joindre des photos</Label>
              <Input id="handover-photos" type="file" accept="image/jpeg,image/png,image/webp" multiple disabled={saving} onChange={(event) => {
                const next = [...photos, ...Array.from(event.target.files ?? [])];
                const error = validateHandoverPhotos(next);
                if (error) toast.error(error); else setPhotos(next);
                event.target.value = "";
              }} />
              <p className="text-xs text-muted-foreground">6 photos maximum · JPG, PNG ou WebP · 10 Mo par photo</p>
              <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">{photos.map((file, index) => <div key={`${file.name}-${index}`} className="rounded-lg border p-2">{photoPreviews[index] && <img src={photoPreviews[index]} alt={`Photo jointe ${index + 1}`} className="h-24 w-full rounded object-cover" />}<Button type="button" variant="ghost" size="sm" disabled={saving} onClick={() => setPhotos((current) => current.filter((_, i) => i !== index))}>Retirer la photo {index + 1}</Button></div>)}</div>
            </div>
            <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
              <Button type="button" variant="outline" onClick={closeForm} disabled={saving}>Annuler</Button>
              <Button type="button" onClick={() => void save()} disabled={saving || recording}>
                {saving ? <Loader2 className="animate-spin" /> : kind === "written" ? <FileText /> : <Mic />}Enregistrer la passation
              </Button>
            </div>
          </div>
        ) : null}

        <div className={showForm ? "mt-5" : ""}>
          <Button type="button" variant="outline" className="w-full justify-between" aria-expanded={showHistory} aria-controls="pdv-handover-history" onClick={() => setShowHistory((current) => !current)}>{showHistory ? "Masquer l’historique" : "Afficher l’historique"}{showHistory ? <ChevronUp /> : <ChevronDown />}</Button>
          {showHistory && <div id="pdv-handover-history" className="mt-3">
          <div className="mb-3 flex flex-wrap items-end gap-2"><div className="space-y-1"><Label htmlFor="pdv-history-day">Filtrer par jour</Label><Input id="pdv-history-day" type="date" value={historyDay} onChange={(e) => { setHistoryDay(e.target.value); setHistoryPage(0); }} /></div>{historyDay && <Button variant="outline" onClick={() => { setHistoryDay(""); setHistoryPage(0); }}>Effacer le filtre</Button>}</div>
          <h4 className="mb-3 flex items-center gap-2 text-sm font-semibold"><Clock3 className="h-4 w-4 text-primary" />{historyDay ? "Passations du jour choisi" : "Passations du jour et de la veille"}</h4>
          {(historyDay ? dayQuery.isPending : loading) ? (
            <div className="flex items-center gap-2 py-4 text-sm text-muted-foreground"><Loader2 className="h-4 w-4 animate-spin" />Chargement…</div>
          ) : historyDay && dayQuery.isError ? (
            <div role="alert"><p>Impossible de charger les passations du jour.</p><Button variant="outline" onClick={() => void dayQuery.refetch()}>Réessayer</Button></div>
          ) : !historyDay && handovers.length === 0 ? (
            <p className="rounded-lg border border-dashed py-5 text-center text-sm text-muted-foreground">Aucune passation enregistrée pour ce PDV.</p>
          ) : (
            <div className="space-y-3">
              {visibleHandovers.length === 0 ? (
                <p className="rounded-lg border border-dashed py-4 text-center text-sm text-muted-foreground">{historyDay ? "Aucune passation pour ce jour." : "Aucune passation aujourd’hui ni hier."}</p>
              ) : (
                <div className="max-h-[32rem] space-y-3 overflow-y-auto pr-1">
                  {visibleHandovers.map((handover) => (
                    <article key={handover.id} className="rounded-lg border bg-background p-3 sm:p-4">
                      <div className="flex flex-wrap items-center gap-2">
                        <Badge variant={handover.kind === "voice" ? "default" : "secondary"}>{handover.kind === "voice" ? <Mic className="mr-1 h-3 w-3" /> : <FileText className="mr-1 h-3 w-3" />}{handover.kind === "voice" ? "Vocale" : "Écrite"}</Badge>
                        <span className="text-sm font-semibold">{handover.manager_name}</span>
                        <time className="ml-auto text-xs text-muted-foreground" dateTime={handover.occurred_at}>{dateTimeFormat.format(new Date(handover.occurred_at))}</time>
                      </div>
                      {handover.kind === "written" ? (
                        <Button type="button" variant="outline" size="sm" className="mt-3" aria-label={`Ouvrir la passation de ${handover.manager_name}`} onClick={() => { setOpenedWritten(handover); void markRead(handover.id); }}><FileText />Ouvrir la passation</Button>
                      ) : <><HandoverAudio handover={handover} onListen={() => void markRead(handover.id)} /><HandoverPhotos paths={handover.photo_paths ?? []} /></>}
                      <div className={`mt-3 rounded-md px-3 py-2 text-xs font-semibold ${readIds.has(handover.id) ? "bg-success/10 text-success" : "bg-destructive/10 text-destructive"}`}>
                        {readIds.has(handover.id) ? "Lue" : "Non lue"}
                      </div>
                    </article>
                  ))}
                </div>
              )}
              {!historyDay && older.length > 0 && (
                <div className="flex justify-center">
                  <Button type="button" variant="outline" size="sm" onClick={() => setShowOlder((current) => !current)} aria-expanded={showOlder}>
                    {showOlder ? <ChevronUp /> : <ChevronDown />}{showOlder ? "Afficher moins" : `Afficher plus (${older.length})`}
                  </Button>
                </div>
              )}
            </div>
          )}
          {historyDay && (historyPage > 0 || dayQuery.data?.length === 100) && <div className="mt-3 flex justify-end gap-2"><Button variant="outline" disabled={historyPage === 0 || dayQuery.isFetching} onClick={() => setHistoryPage((p) => p - 1)}>Page précédente</Button><Button variant="outline" disabled={dayQuery.data?.length !== 100 || dayQuery.isFetching} onClick={() => setHistoryPage((p) => p + 1)}>Page suivante</Button></div>}
          </div>}
        </div>
      </CardContent>
      <Dialog open={!!openedWritten} onOpenChange={(open) => { if (!open) setOpenedWritten(null); }}>
        <DialogContent aria-describedby={undefined} className="max-h-[85vh] overflow-y-auto">
          <DialogTitle>Passation de {openedWritten?.manager_name}</DialogTitle>
          {openedWritten && <><p className="whitespace-pre-wrap break-words text-sm">{openedWritten.message}</p><HandoverPhotos paths={openedWritten.photo_paths ?? []} /><Button variant="outline" onClick={() => setOpenedWritten(null)}>Fermer</Button></>}
        </DialogContent>
      </Dialog>
    </Card>
  );
}
