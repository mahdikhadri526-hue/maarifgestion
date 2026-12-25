import { describe, expect, it } from "vitest";
import {
  handoverAudioExpiry,
  isHandoverAudioAvailable,
  isHandoverWithinLastDays,
  localHandoverDateTime,
  splitHandoversByRecency,
  validateHandoverInput,
  validateHandoverPhotos,
  type PdvHandover,
} from "@/lib/pdvHandovers";

const now = new Date(2026, 11, 8, 9, 10);
const handoverAt = (occurredAt: string, id: string) => ({
  id,
  occurred_at: occurredAt,
} as PdvHandover);

const validWritten = { managerName: "Manager Maarif", occurredAt: "2026-12-08T07:45", kind: "written" as const, message: "Contrôle terminé" };

describe("Passation du PDV", () => {
  it("accepte les photos et refuse les fichiers qui ne sont pas des photos", () => {
    expect(validateHandoverPhotos([new File(["photo"], "photo.jpg", { type: "image/jpeg" })])).toBeNull();
    expect(validateHandoverPhotos([new File(["texte"], "texte.txt", { type: "text/plain" })])).not.toBeNull();
  });
  it("limite chaque passation à six photos de dix Mo maximum", () => {
    const photo = new File(["photo"], "photo.png", { type: "image/png" });
    expect(validateHandoverPhotos(Array(6).fill(photo))).toBeNull();
    expect(validateHandoverPhotos(Array(7).fill(photo))).not.toBeNull();
    expect(validateHandoverPhotos([new File([new Uint8Array(10 * 1024 * 1024 + 1)], "photo.png", { type: "image/png" })])).not.toBeNull();
  });
  it("conserve l’audio exactement 15 jours après sa création", () => {
    expect(handoverAudioExpiry(new Date("2026-12-08T07:45:00Z")).toISOString()).toBe("2026-12-23T07:45:00.000Z");
  });

  it("ne rend plus l’audio disponible à son échéance mais conserve la ligne", () => {
    const handover = { audio_path: "pdv/user/vocal.webm", expires_at: "2026-12-23T07:45:00Z" };
    expect(isHandoverAudioAvailable(handover, new Date("2026-12-23T07:44:59Z"))).toBe(true);
    expect(isHandoverAudioAvailable(handover, new Date("2026-12-23T07:45:00Z"))).toBe(false);
    expect(isHandoverAudioAvailable({ audio_path: null, expires_at: handover.expires_at }, new Date("2026-12-08T07:45:00Z"))).toBe(false);
  });

  it("exige le manager et la date/heure", () => {
    expect(validateHandoverInput({ ...validWritten, managerName: " " })).toBe("Sélectionnez le manager.");
    expect(validateHandoverInput({ ...validWritten, occurredAt: "" })).toBe("Indiquez une date et une heure valides.");
  });

  it("exige un texte pour une passation écrite", () => {
    expect(validateHandoverInput({ ...validWritten, message: "  " })).toBe("Rédigez la passation avant de l’enregistrer.");
    expect(validateHandoverInput(validWritten)).toBeNull();
  });

  it("exige un enregistrement pour une passation vocale", () => {
    expect(validateHandoverInput({ managerName: "Manager Maarif", occurredAt: "2026-12-08T07:45", kind: "voice" })).toBe("Enregistrez un vocal avant de l’enregistrer.");
  });

  it("ne bloque pas une passation écrite à cause d’un ancien vocal volumineux", () => {
    const oversized = new Blob([new Uint8Array(20 * 1024 * 1024 + 1)], { type: "audio/webm" });
    expect(validateHandoverInput({ ...validWritten, audioBlob: oversized })).toBeNull();
    expect(validateHandoverInput({ managerName: "Manager Maarif", occurredAt: "2026-12-08T07:45", kind: "voice", audioBlob: oversized })).toBe("Le vocal ne doit pas dépasser 20 Mo.");
  });

  it("produit une date et heure locale compatible avec le champ de saisie", () => {
    expect(localHandoverDateTime(new Date(2026, 11, 8, 7, 45))).toBe("2026-12-08T07:45");
  });

  it("affiche les passations du jour et de la veille, jamais celles d’avant", () => {
    expect(isHandoverWithinLastDays("2026-12-08T00:01", now)).toBe(true);
    expect(isHandoverWithinLastDays("2026-12-07T23:59", now)).toBe(true);
    expect(isHandoverWithinLastDays("2026-12-06T23:59", now)).toBe(false);
    expect(isHandoverWithinLastDays("2026-12-09T08:00", now)).toBe(true);
  });

  it("place les passations plus anciennes derrière « Afficher plus »", () => {
    const { recent, older } = splitHandoversByRecency([
      handoverAt("2026-12-08T08:00", "a"),
      handoverAt("2026-12-07T18:30", "b"),
      handoverAt("2026-12-05T12:00", "c"),
    ], now);
    expect(recent.map((handover) => handover.id)).toEqual(["a", "b"]);
    expect(older.map((handover) => handover.id)).toEqual(["c"]);
  });

  it("n’affiche aucun bouton quand toutes les passations sont du jour ou de la veille", () => {
    const { older } = splitHandoversByRecency([handoverAt("2026-12-07T18:30", "b")], now);
    expect(older).toHaveLength(0);
  });
});
