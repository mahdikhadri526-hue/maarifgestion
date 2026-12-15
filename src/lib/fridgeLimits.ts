import { useCallback, useEffect, useMemo, useState } from "react";
import { supabase } from "@/integrations/supabase/client";

/** Températures conformes fixées par l'administrateur pour un matériel d'un PDV. */
export interface FridgeLimit {
  equipment_code: string;
  temp_min: number | null;
  temp_max: number | null;
  product_temp_min: number | null;
  product_temp_max: number | null;
}

export type Conformity = "" | "conforme" | "non_conforme";

export type FridgeLimitDraft = { temp_min: string; temp_max: string; product_temp_min: string; product_temp_max: string };
export type FridgeLimitGroup = "positifs" | "négatifs";

/** Les congélateurs et chambres négatives partagent le groupe négatif, jamais le positif. */
export function fridgeLimitGroup(type: string): FridgeLimitGroup | null {
  if (type.startsWith("Frigo positif") || type === "Chambre positive") return "positifs";
  if (type.startsWith("Frigo négatif") || type.startsWith("Congélateur") || type === "Chambre négative") return "négatifs";
  return null;
}

/** Recopie une seule paire de bornes, sans changer les signes ni l'autre paire de chaque matériel. */
export function copyFridgeLimitRange(
  drafts: Record<string, FridgeLimitDraft>,
  equipments: { code: string; type: string }[],
  sourceCode: string,
  target: "equipment" | "products",
): Record<string, FridgeLimitDraft> {
  const source = drafts[sourceCode];
  const group = fridgeLimitGroup(equipments.find((eq) => eq.code === sourceCode)?.type ?? "");
  if (!source || !group) return drafts;
  const fields = target === "equipment" ? ["temp_min", "temp_max"] as const : ["product_temp_min", "product_temp_max"] as const;
  if (fields.some((field) => typeof parseLimitInput(source[field]) !== "number")) return drafts;
  const next = { ...drafts };
  for (const eq of equipments) {
    if (eq.code === sourceCode || fridgeLimitGroup(eq.type) !== group) continue;
    next[eq.code] = {
      ...(drafts[eq.code] ?? { temp_min: "", temp_max: "", product_temp_min: "", product_temp_max: "" }),
      [fields[0]]: source[fields[0]],
      [fields[1]]: source[fields[1]],
    };
  }
  return next;
}

/** Un relevé NC exige une température produit numérique ; les autres relevés n'en exigent pas. */
export function productTemperatureRequirementMet(
  conformity: Conformity | null,
  productTemperature: number | null | undefined,
): boolean {
  return conformity !== "non_conforme" || (
    productTemperature !== null && productTemperature !== undefined && Number.isFinite(productTemperature)
  );
}

export function hasRange(min: number | null | undefined, max: number | null | undefined): boolean {
  return (min !== null && min !== undefined) || (max !== null && max !== undefined);
}

/** Avec un maximum, plus froid reste conforme ; sans plage ou valeur, aucune décision automatique. */
export function evaluateConformity(
  temp: number | null | undefined,
  min: number | null | undefined,
  max: number | null | undefined,
): Conformity {
  if (temp === null || temp === undefined || Number.isNaN(temp)) return "";
  if (!hasRange(min, max)) return "";
  if (max !== null && max !== undefined) {
    const ceiling = min !== null && min !== undefined ? Math.max(min, max) : max;
    return temp <= ceiling ? "conforme" : "non_conforme";
  }
  if (min !== null && min !== undefined && temp < min) return "non_conforme";
  return "conforme";
}

const fmt = (n: number) => `${n > 0 ? "+" : ""}${n}`;

export function formatRange(min: number | null | undefined, max: number | null | undefined): string {
  const hasMin = min !== null && min !== undefined;
  const hasMax = max !== null && max !== undefined;
  if (hasMin && hasMax) return `${fmt(Math.max(min, max))} °C maximum (plus froid accepté)`;
  if (hasMax) return `${fmt(max)} °C maximum`;
  if (hasMin) return `${fmt(min)} °C minimum`;
  return "";
}

/** Convertit une saisie admin (« -18 », « 4,5 », vide) ; undefined = saisie invalide. */
export function parseLimitInput(value: string): number | null | undefined {
  const cleaned = value.trim().replace(",", ".").replace(/^\+/, "");
  if (cleaned === "") return null;
  const num = Number(cleaned);
  return Number.isFinite(num) ? num : undefined;
}

/** Replace les deux bornes dans l'ordre numérique, notamment pour les températures négatives. */
export function normalizeLimitRange(
  min: number | null,
  max: number | null,
): [number | null, number | null] {
  if (min !== null && max !== null && min > max) return [max, min];
  return [min, max];
}

const toNum = (v: unknown): number | null => (v === null || v === undefined ? null : Number(v));

export async function fetchFridgeLimits(pdvId: string): Promise<FridgeLimit[]> {
  const { data, error } = await supabase
    .from("fridge_temperature_limits")
    .select("equipment_code,temp_min,temp_max,product_temp_min,product_temp_max")
    .eq("pdv_id", pdvId);
  if (error) throw error;
  return (data ?? []).map((r) => ({
    equipment_code: r.equipment_code,
    temp_min: toNum(r.temp_min),
    temp_max: toNum(r.temp_max),
    product_temp_min: toNum(r.product_temp_min),
    product_temp_max: toNum(r.product_temp_max),
  }));
}

export function useFridgeLimits(pdvId?: string | null) {
  const [limits, setLimits] = useState<FridgeLimit[]>([]);
  const reload = useCallback(async () => {
    if (!pdvId) { setLimits([]); return; }
    try { setLimits(await fetchFridgeLimits(pdvId)); } catch { setLimits([]); }
  }, [pdvId]);
  useEffect(() => { void reload(); }, [reload]);
  const byCode = useMemo(() => {
    const map: Record<string, FridgeLimit> = {};
    limits.forEach((l) => { map[l.equipment_code] = l; });
    return map;
  }, [limits]);
  return { limits, byCode, reload };
}
