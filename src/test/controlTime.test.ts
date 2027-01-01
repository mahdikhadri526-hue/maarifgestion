import { describe, expect, it } from "vitest";
import { controlDate, controlSlotOverdue, formatControlTime, shiftControlDate } from "@/lib/controlTime";
import { DEFAULT_FRIDGE_SLOTS, pickCurrentSlot } from "@/lib/fridgeSlots";

describe("heure du Maroc pour Température et STUFFS", () => {
  it("affiche la même heure sur les appareils, sans réécrire l’instant enregistré", () => {
    const timestamp = "2026-12-31T20:13:24Z";
    expect(formatControlTime(timestamp)).toBe("20:13");
    expect(formatControlTime(timestamp, true)).toBe("20:13:24");
    expect(timestamp).toBe("2026-12-31T20:13:24Z");
  });
  it("conserve le décalage historique avant septembre 2026", () => {
    expect(formatControlTime("2026-01-31T20:13:00Z")).toBe("21:13");
  });
  it("suit le fuseau du Maroc pendant Ramadan plutôt qu’un ajout fixe d’une heure", () => {
    expect(formatControlTime("2026-03-01T20:13:00Z")).toBe("20:13");
  });
  it("utilise la date civile du Maroc pour STUFFS près de minuit", () => {
    expect(controlDate(new Date("2026-01-31T23:30:00Z"))).toBe("2026-02-01");
  });
  it("conserve la veille pour le service température avant 5h au Maroc", () => {
    expect(controlDate(new Date("2026-01-31T23:30:00Z"), 5)).toBe("2026-01-31");
    expect(controlDate(new Date("2026-02-01T04:00:00Z"), 5)).toBe("2026-02-01");
  });
  it("conserve la limite de modification de 3h au Maroc", () => {
    expect(controlDate(new Date("2026-02-01T01:59:00Z"), 3)).toBe("2026-01-31");
    expect(controlDate(new Date("2026-02-01T02:00:00Z"), 3)).toBe("2026-02-01");
    expect(shiftControlDate("2026-01-31", 1)).toBe("2026-02-01");
  });
  it("choisit le créneau selon l’heure du Maroc", () => {
    expect(pickCurrentSlot(DEFAULT_FRIDGE_SLOTS, new Date("2026-01-31T14:30:00Z"))).toBe("16h");
  });
  it("alerte 30 minutes après le créneau, dont minuit en fin de service", () => {
    expect(controlSlotOverdue("2026-01-31", 16, 0, new Date("2026-01-31T15:29:00Z"))).toBe(false);
    expect(controlSlotOverdue("2026-01-31", 16, 0, new Date("2026-01-31T15:30:00Z"))).toBe(true);
    expect(controlSlotOverdue("2026-01-31", 0, 0, new Date("2026-01-31T23:29:00Z"))).toBe(false);
    expect(controlSlotOverdue("2026-01-31", 0, 0, new Date("2026-01-31T23:30:00Z"))).toBe(true);
  });
  it("laisse vides les heures absentes ou invalides", () => {
    expect(formatControlTime(null)).toBe("");
    expect(formatControlTime("invalide")).toBe("");
  });
});