import { describe, expect, it } from "vitest";
import { anomalyTableId } from "@/lib/anomalyPresentation";
import type { Anomaly } from "@/lib/anomalies";

describe("Classement visuel des anomalies par table", () => {
  it.each([
    ["Température non saisie", "Frigos / Congélateurs", "temperatures"],
    ["Retard de saisie de la température", "Vitrine", "temperatures"],
    ["Contrôle cassure/fissure des bacs de glace non effectué", "Bacs de glace", "stuffs"],
    ["Retard de saisie du contrôle des STUFFS de glace", "Vanille", "stuffs"],
    ["Sortie négative", "Vanille", "weekly"],
    ["Stock initial du lendemain non renseigné", "Produits nettoyants", "weekly"],
    ["Suivi de la crème chantilly non rempli", "Crème chantilly", "weekly"],
    ["Produits en rupture", "2 produit(s)", "stock"],
    ["Tâche PEP non réalisée", "Machine", "pep"],
    ["Visa du manager non effectué", "Températures frigos", "temperatures"],
    ["Visa du manager non effectué", "Contrôle STUFFS de glace", "stuffs"],
    ["Visa du manager non effectué", "Nettoyage", "cleaning"],
    ["Visa du manager non effectué", "Autocontrôle — Pâtes", "autocontrol"],
    ["Nouvelle anomalie", "Produit", "other"],
  ])("classe %s (%s) dans %s sans modifier la ligne", (label, product, expected) => {
    const row: Anomaly = { id: "original", label, product, date: "2026-12-24", time: "—", severity: "attention" };
    const original = { ...row };
    expect(anomalyTableId(row)).toBe(expected);
    expect(row).toEqual(original);
  });
});