export const QUALITY_TEMPERATURE_NOTICE = "Information envoyée au département qualité";

/** Ajoute la mention qualité sans effacer la remarque saisie par l'opérateur. */
export function qualityTemperatureObservation(comment: string | null | undefined, productNonConforme: boolean): string {
  const text = comment?.trim() ?? "";
  const remark = text
    .split("\n")
    .filter((line) => line.trim() !== QUALITY_TEMPERATURE_NOTICE)
    .join("\n")
    .trim();
  if (!productNonConforme) return remark;
  return [QUALITY_TEMPERATURE_NOTICE, remark === "RAS" ? "" : remark].filter(Boolean).join("\n");
}
