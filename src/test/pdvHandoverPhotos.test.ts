import { beforeEach, expect, it, vi } from "vitest";
const mocks = vi.hoisted(() => ({ upload: vi.fn(), remove: vi.fn(), insert: vi.fn(), single: vi.fn() }));
vi.mock("@/integrations/supabase/client", () => ({ supabase: {
  storage: { from: () => ({ upload: mocks.upload, remove: mocks.remove }) },
  from: () => ({ insert: mocks.insert }),
} }));
import { saveWrittenPdvHandover, saveVoicePdvHandover } from "@/lib/pdvHandovers";
const photo = new File(["photo"], "photo.jpg", { type: "image/jpeg" });
const input = { pdvId: "pdv-a", userId: "user-a", managerName: "Manager", occurredAt: "2026-12-25T10:00", photos: [photo] };
beforeEach(() => {
  vi.clearAllMocks();
  mocks.upload.mockResolvedValue({ error: null });
  mocks.remove.mockResolvedValue({ error: null });
  mocks.insert.mockReturnValue({ select: () => ({ single: mocks.single }) });
  mocks.single.mockResolvedValue({ data: { id: "saved" }, error: null });
});
it("enregistre les chemins privés avec le texte et le PDV", async () => {
  await saveWrittenPdvHandover({ ...input, message: "Consigne" });
  expect(mocks.upload).toHaveBeenCalledWith(expect.stringMatching(/^pdv-a\/user-a\/.*\.jpg$/), photo, expect.objectContaining({ upsert: false }));
  expect(mocks.insert).toHaveBeenCalledWith(expect.objectContaining({ pdv_id: "pdv-a", photo_paths: [mocks.upload.mock.calls[0][0]], message: "Consigne" }));
});
it("conserve les photos avec une passation vocale", async () => {
  await saveVoicePdvHandover({ ...input, blob: new Blob(["audio"], { type: "audio/webm" }), durationSeconds: 10 });
  expect(mocks.insert).toHaveBeenCalledWith(expect.objectContaining({ kind: "voice", photo_paths: [mocks.upload.mock.calls[1][0]] }));
});
it("refuse la passation si une photo échoue et retire les envois partiels", async () => {
  mocks.upload.mockResolvedValueOnce({ error: null }).mockResolvedValueOnce({ error: new Error("Échec") });
  await expect(saveWrittenPdvHandover({ ...input, photos: [photo, photo], message: "Consigne" })).rejects.toThrow("Échec");
  expect(mocks.insert).not.toHaveBeenCalled();
  expect(mocks.remove).toHaveBeenCalledWith([mocks.upload.mock.calls[0][0]]);
});
it("retire les photos si l’enregistrement de la passation échoue", async () => {
  mocks.single.mockResolvedValue({ error: new Error("Échec"), data: null });
  await expect(saveWrittenPdvHandover({ ...input, message: "Consigne" })).rejects.toThrow("Échec");
  expect(mocks.remove).toHaveBeenCalledWith([mocks.upload.mock.calls[0][0]]);
});