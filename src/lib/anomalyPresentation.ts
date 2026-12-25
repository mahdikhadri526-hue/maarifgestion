import type { Anomaly } from "@/lib/anomalies";

// Presentation only: do not alter detection, anomaly identities or scoring.
export const ANOMALY_TABLES = [
  { id: "temperatures", label: "Températures frigos" },
  { id: "stuffs", label: "Contrôle STUFFS de glace" },
  { id: "weekly", label: "Suivi hebdomadaire" },
  { id: "stock", label: "Stock restant" },
  { id: "cleaning", label: "Nettoyage" },
  { id: "autocontrol", label: "Autocontrôle" },
  { id: "pep", label: "Agenda PEP" },
  { id: "other", label: "Autres" },
] as const;

export type AnomalyTableId = (typeof ANOMALY_TABLES)[number]["id"];

export function anomalyTableId(row: Anomaly): AnomalyTableId {
  if (row.label === "Visa du manager non effectué") {
    if (row.product === "Températures frigos") return "temperatures";
    if (row.product === "Contrôle STUFFS de glace") return "stuffs";
    if (row.product === "Nettoyage") return "cleaning";
    if (row.product?.startsWith("Autocontrôle —")) return "autocontrol";
    return "other";
  }
  switch (row.label) {
    case "Température non saisie":
    case "Retard de saisie de la température": return "temperatures";
    case "Contrôle cassure/fissure des bacs de glace non effectué":
    case "Retard de saisie du contrôle des STUFFS de glace": return "stuffs";
    case "Sortie négative":
    case "Suivi de la crème chantilly non rempli":
    case "Stock initial du lendemain non renseigné": return "weekly";
    case "Produits en rupture": return "stock";
    case "Tâche PEP non réalisée": return "pep";
    default: return "other";
  }
}

export function anomalyTableLabel(row: Anomaly): string {
  return ANOMALY_TABLES.find((table) => table.id === anomalyTableId(row))!.label;
}