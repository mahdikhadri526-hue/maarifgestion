import { format } from "date-fns";
import { supabase } from "@/integrations/supabase/client";

export const PDV_HANDOVERS_BUCKET = "pdv-handovers";
export const PDV_HANDOVER_PHOTOS_BUCKET = "pdv-handover-photos";

export function validateHandoverPhotos(files: File[]): string | null {
  if (files.length > 6) return "Joignez au maximum 6 photos.";
  if (files.some((file) => !["image/jpeg", "image/png", "image/webp"].includes(file.type))) return "Choisissez des photos JPG, PNG ou WebP.";
  if (files.some((file) => file.size === 0 || file.size > 10 * 1024 * 1024)) return "Chaque photo doit faire entre 1 octet et 10 Mo.";
  return null;
}

async function uploadHandoverPhotos(pdvId: string, userId: string, files: File[]): Promise<string[]> {
  const validation = validateHandoverPhotos(files);
  if (validation) throw new Error(validation);
  const paths: string[] = [];
  try {
    for (const file of files) {
      const extension = file.type === "image/jpeg" ? "jpg" : file.type === "image/png" ? "png" : "webp";
      const path = `${pdvId}/${userId}/${crypto.randomUUID()}.${extension}`;
      const { error } = await supabase.storage.from(PDV_HANDOVER_PHOTOS_BUCKET).upload(path, file, { contentType: file.type, upsert: false });
      if (error) throw error;
      paths.push(path);
    }
    return paths;
  } catch (error) {
    if (paths.length) await supabase.storage.from(PDV_HANDOVER_PHOTOS_BUCKET).remove(paths);
    throw error;
  }
}

export async function getPdvHandoverPhotoUrl(path: string): Promise<string> {
  const { data, error } = await supabase.storage.from(PDV_HANDOVER_PHOTOS_BUCKET).createSignedUrl(path, 3600);
  if (error || !data?.signedUrl) throw error ?? new Error("Photo indisponible");
  return data.signedUrl;
}
export async function countUnreadPdvHandovers(pdvId: string): Promise<number> {
  const { data, error } = await supabase.rpc("count_unread_pdv_handovers", { p_pdv_id: pdvId });
  if (error) throw error;
  return Number(data ?? 0);
}
export const PDV_HANDOVER_AUDIO_RETENTION_DAYS = 15;
export const PDV_HANDOVER_AUDIO_MAX_BYTES = 20 * 1024 * 1024;

export type PdvHandoverKind = "written" | "voice";

export interface PdvHandover {
  id: string;
  pdv_id: string;
  kind: PdvHandoverKind;
  manager_name: string;
  occurred_at: string;
  message: string | null;
  audio_path: string | null;
  audio_mime_type: string | null;
  audio_duration_seconds: number | null;
  expires_at: string | null;
  created_by: string;
  created_at: string;
  photo_paths?: string[];
}

export function localHandoverDateTime(date = new Date()): string {
  return format(date, "yyyy-MM-dd'T'HH:mm");
}

export function handoverAudioExpiry(createdAt: Date): Date {
  return new Date(createdAt.getTime() + PDV_HANDOVER_AUDIO_RETENTION_DAYS * 24 * 60 * 60 * 1000);
}

export function isHandoverAudioAvailable(
  handover: Pick<PdvHandover, "audio_path" | "expires_at">,
  now = new Date(),
): boolean {
  return Boolean(
    handover.audio_path
    && handover.expires_at
    && new Date(handover.expires_at).getTime() > now.getTime(),
  );
}

export const PDV_HANDOVER_VISIBLE_DAYS = 2;

export function isHandoverWithinLastDays(
  occurredAt: string,
  now = new Date(),
  days = PDV_HANDOVER_VISIBLE_DAYS,
): boolean {
  const date = new Date(occurredAt);
  if (Number.isNaN(date.getTime())) return false;
  const start = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  start.setDate(start.getDate() - (Math.max(1, days) - 1));
  return date.getTime() >= start.getTime();
}

export function splitHandoversByRecency(
  handovers: PdvHandover[],
  now = new Date(),
): { recent: PdvHandover[]; older: PdvHandover[] } {
  const recent: PdvHandover[] = [];
  const older: PdvHandover[] = [];
  for (const handover of handovers) {
    (isHandoverWithinLastDays(handover.occurred_at, now) ? recent : older).push(handover);
  }
  return { recent, older };
}

export function validateHandoverInput(input: {
  managerName: string;
  occurredAt: string;
  kind: PdvHandoverKind;
  message?: string;
  audioBlob?: Blob | null;
}): string | null {
  if (!input.managerName.trim()) return "Sélectionnez le manager.";
  if (!input.occurredAt || Number.isNaN(new Date(input.occurredAt).getTime())) return "Indiquez une date et une heure valides.";
  if (input.kind === "written" && !input.message?.trim()) return "Rédigez la passation avant de l’enregistrer.";
  if (input.kind === "voice" && (!input.audioBlob || input.audioBlob.size === 0)) return "Enregistrez un vocal avant de l’enregistrer.";
  if (input.kind === "voice" && input.audioBlob && input.audioBlob.size > PDV_HANDOVER_AUDIO_MAX_BYTES) return "Le vocal ne doit pas dépasser 20 Mo.";
  return null;
}

export async function loadPdvHandovers(pdvId: string, day?: string, page = 0): Promise<PdvHandover[]> {
  let query = supabase.from("pdv_handovers").select("*").eq("pdv_id", pdvId);
  if (day) {
    const start = new Date(`${day}T00:00:00`);
    const end = new Date(start); end.setDate(end.getDate() + 1);
    query = query.gte("occurred_at", start.toISOString()).lt("occurred_at", end.toISOString());
  }
  const { data, error } = await query
    .order("occurred_at", { ascending: false })
    .order("id", { ascending: false })
    .range(page * 100, page * 100 + 99);
  if (error) throw error;
  return (data ?? []) as PdvHandover[];
}

export async function loadReadHandoverIds(userId: string, handoverIds: string[]): Promise<Set<string>> {
  if (handoverIds.length === 0) return new Set();
  const { data, error } = await supabase
    .from("pdv_handover_reads")
    .select("handover_id")
    .eq("user_id", userId)
    .in("handover_id", handoverIds);
  if (error) throw error;
  return new Set((data ?? []).map((row) => row.handover_id));
}

export async function markPdvHandoverRead(handoverId: string, userId: string): Promise<void> {
  const { error } = await supabase
    .from("pdv_handover_reads")
    .upsert({ handover_id: handoverId, user_id: userId }, { onConflict: "handover_id,user_id", ignoreDuplicates: true });
  if (error) throw error;
}

export function countUnreadHandovers(handovers: Pick<PdvHandover, "id" | "created_by">[], readIds: Set<string>, userId?: string): number {
  void userId;
  return handovers.filter((h) => !readIds.has(h.id)).length;
}

export async function saveWrittenPdvHandover(input: {
  pdvId: string;
  managerName: string;
  occurredAt: string;
  message: string;
  userId: string;
  photos?: File[];
}): Promise<PdvHandover> {
  const photoPaths = await uploadHandoverPhotos(input.pdvId, input.userId, input.photos ?? []);
  const { data, error } = await supabase
    .from("pdv_handovers")
    .insert({
      pdv_id: input.pdvId,
      kind: "written",
      photo_paths: photoPaths,
      manager_name: input.managerName.trim(),
      occurred_at: new Date(input.occurredAt).toISOString(),
      message: input.message.trim(),
      created_by: input.userId,
    })
    .select("*")
    .single();
  if (error) {
    if (photoPaths.length) await supabase.storage.from(PDV_HANDOVER_PHOTOS_BUCKET).remove(photoPaths);
    throw error;
  }
  return data as PdvHandover;
}

function audioExtension(mimeType: string): string {
  if (mimeType.includes("mp4") || mimeType.includes("m4a")) return "m4a";
  if (mimeType.includes("ogg")) return "ogg";
  if (mimeType.includes("mpeg")) return "mp3";
  if (mimeType.includes("wav")) return "wav";
  return "webm";
}

export async function saveVoicePdvHandover(input: {
  pdvId: string;
  managerName: string;
  occurredAt: string;
  blob: Blob;
  durationSeconds: number;
  userId: string;
  photos?: File[];
}): Promise<PdvHandover> {
  const mimeType = (input.blob.type || "audio/webm").split(";")[0];
  const audioPath = `${input.pdvId}/${input.userId}/${crypto.randomUUID()}.${audioExtension(mimeType)}`;
  const { error: uploadError } = await supabase.storage
    .from(PDV_HANDOVERS_BUCKET)
    .upload(audioPath, input.blob, { contentType: mimeType, upsert: false });
  if (uploadError) throw uploadError;

  let photoPaths: string[];
  try {
    photoPaths = await uploadHandoverPhotos(input.pdvId, input.userId, input.photos ?? []);
  } catch (error) {
    await supabase.storage.from(PDV_HANDOVERS_BUCKET).remove([audioPath]);
    throw error;
  }

  const { data, error } = await supabase
    .from("pdv_handovers")
    .insert({
      pdv_id: input.pdvId,
      kind: "voice",
      photo_paths: photoPaths,
      manager_name: input.managerName.trim(),
      occurred_at: new Date(input.occurredAt).toISOString(),
      audio_path: audioPath,
      audio_mime_type: mimeType,
      audio_duration_seconds: Math.max(1, Math.round(input.durationSeconds)),
      created_by: input.userId,
    })
    .select("*")
    .single();

  if (error) {
    if (photoPaths.length) await supabase.storage.from(PDV_HANDOVER_PHOTOS_BUCKET).remove(photoPaths);
    await supabase.storage.from(PDV_HANDOVERS_BUCKET).remove([audioPath]);
    throw error;
  }
  return data as PdvHandover;
}

export async function getPdvHandoverAudioUrl(path: string): Promise<string> {
  const { data, error } = await supabase.storage.from(PDV_HANDOVERS_BUCKET).createSignedUrl(path, 3600);
  if (error || !data?.signedUrl) throw error ?? new Error("Audio indisponible");
  return data.signedUrl;
}
