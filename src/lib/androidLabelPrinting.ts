import { applyLabelLayout, normalizeLabelLayout, type LabelLayout } from "@/lib/labelLayout";
import { renderLabelTemplate, validateLabel, type LabelFields } from "@/lib/labelPrinting";
import { supabase } from "@/lib/db";

// Second printer (iDPRT, network) reached through the tablet's own Android print window.
// Nothing here goes through QZ Tray: the Datamax path and its settings stay untouched.
export type AndroidLabelJob = { fields: LabelFields; quantity: number; layout: LabelLayout };
export type IdprtRotation = 0 | 90 | 180 | 270;
export type IdprtPrintSettings = { rotation: IdprtRotation; scale: number };
export const IDPRT_ROTATIONS: readonly IdprtRotation[] = [0, 90, 180, 270];
export const defaultIdprtPrintSettings: IdprtPrintSettings = { rotation: 0, scale: 100 };
export const IDPRT_LABEL_WIDTH_MM = 58;
export const IDPRT_LABEL_HEIGHT_MM = 40;

const ROOT_ID = "android-label-print-root";
const STYLE_ID = "android-label-print-style";

export function normalizeIdprtPrintSettings(input: unknown): IdprtPrintSettings {
  const source = (input && typeof input === "object" ? input : {}) as Record<string, unknown>;
  const rawRotation = Number(source.rotation);
  const rotation: IdprtRotation = rawRotation === 90 || rawRotation === 180 || rawRotation === 270 ? rawRotation : 0;
  const rawScale = Number(source.scale);
  const scale = Number.isFinite(rawScale) ? Math.round(Math.min(200, Math.max(20, rawScale))) : 100;
  return { rotation, scale };
}

/** Reads only the iDPRT adjustment for this PDV without touching Datamax settings. */
export async function loadIdprtPrintSettings(pdvId: string): Promise<IdprtPrintSettings> {
  const { data, error } = await supabase.from("label_pdv_print_settings").select("settings").eq("pdv_id", pdvId).maybeSingle();
  if (error) throw error;
  const stored = data?.settings && typeof data.settings === "object" && !Array.isArray(data.settings)
    ? (data.settings as Record<string, unknown>) : {};
  return normalizeIdprtPrintSettings(stored.idprt);
}

/** Saves only the iDPRT adjustment for this PDV, preserving all Datamax settings as-is. */
export async function saveIdprtPrintSettings(pdvId: string, next: IdprtPrintSettings): Promise<IdprtPrintSettings> {
  const normalized = normalizeIdprtPrintSettings(next);
  const { data, error: readError } = await supabase.from("label_pdv_print_settings").select("settings").eq("pdv_id", pdvId).maybeSingle();
  if (readError) throw readError;
  const existing = data?.settings && typeof data.settings === "object" && !Array.isArray(data.settings)
    ? (data.settings as Record<string, unknown>) : {};
  const { error } = await supabase.from("label_pdv_print_settings").upsert({
    pdv_id: pdvId,
    settings: { ...existing, idprt: normalized } as never,
    updated_at: new Date().toISOString(),
  });
  if (error) throw error;
  return normalized;
}

function roundMm(value: number): number {
  return Math.round(value * 100) / 100;
}

function roundFactor(value: number): number {
  return Math.round(value * 10000) / 10000;
}

/**
 * Builds the print-only markup for the iDPRT 58x40mm roll: every product's saved layout
 * is automatically fitted proportionally onto the fixed 58x40mm page (so different Datamax
 * product sizes print at the same consistent size), then adjusted by the PDV's iDPRT-only
 * rotation and scale without changing the page size.
 */
export function buildAndroidLabelPrint(
  jobs: AndroidLabelJob[],
  template: string,
  options?: Partial<IdprtPrintSettings>,
): { css: string; html: string; pages: number } {
  if (!jobs.length) throw new Error("Renseignez au moins une quantité à imprimer.");
  const idprt = normalizeIdprtPrintSettings(options);
  const swapped = idprt.rotation === 90 || idprt.rotation === 270;
  const pageW = swapped ? IDPRT_LABEL_HEIGHT_MM : IDPRT_LABEL_WIDTH_MM;
  const pageH = swapped ? IDPRT_LABEL_WIDTH_MM : IDPRT_LABEL_HEIGHT_MM;
  let css = `@media screen{#${ROOT_ID}{display:none}}@media print{html,body{margin:0!important;padding:0!important;background:#fff!important}body>*:not(#${ROOT_ID}){display:none!important}}`;
  let html = "";
  let pages = 0;
  jobs.forEach((job, index) => {
    const error = validateLabel(job.fields, job.quantity);
    if (error) throw new Error(`${job.fields.nom || "Étiquette"} : ${error}`);
    const normalizedLayout = normalizeLabelLayout(job.layout);
    const document = applyLabelLayout(renderLabelTemplate(template, job.fields, "html", true), normalizedLayout);
    const style = document.match(/<style>([\s\S]*?)<\/style>/i)?.[1] ?? "";
    const body = document.match(/<body[^>]*>([\s\S]*)<\/body>/i)?.[1] ?? "";
    const scope = (value: string) => value.replace(/lbl-(frame|content)/g, `lbl-$1-${index}`);
    const scopedStyle = scope(style)
      // The label size belongs to each page, never to the whole application document.
      .replace(/html,body\{[^}]*\}/, "");
    const fit = Math.min(IDPRT_LABEL_WIDTH_MM / normalizedLayout.width, IDPRT_LABEL_HEIGHT_MM / normalizedLayout.height);
    const factor = roundFactor(fit * (idprt.scale / 100));
    const scaledW = normalizedLayout.width * factor;
    const scaledH = normalizedLayout.height * factor;
    const visW = swapped ? scaledH : scaledW;
    const visH = swapped ? scaledW : scaledH;
    const offX = roundMm((pageW - visW) / 2);
    const offY = roundMm((pageH - visH) / 2);
    const pos = idprt.rotation === 90 ? `top:${offY}mm;left:${roundMm(offX + visW)}mm;`
      : idprt.rotation === 180 ? `top:${roundMm(offY + visH)}mm;left:${roundMm(offX + visW)}mm;`
      : idprt.rotation === 270 ? `top:${roundMm(offY + visH)}mm;left:${offX}mm;`
      : `top:${offY}mm;left:${offX}mm;`;
    const transform = idprt.rotation ? `rotate(${idprt.rotation}deg) scale(${factor})` : `scale(${factor})`;
    css += scopedStyle.replace(/@page\{[^}]*\}/, `@page lbl${index}{size:${pageW}mm ${pageH}mm;margin:0}`)
      + `.lbl-page-${index}{position:relative;width:${pageW}mm;height:${pageH}mm;overflow:hidden;page:lbl${index};break-after:page;page-break-after:always;background:#fff;color:#000}`
      + `.lbl-page-${index} .lbl-frame-${index}{position:absolute;${pos}transform:${transform};transform-origin:top left;background:#fff;color:#000}`;
    html += `<div class="lbl-page-${index}">${scope(body)}</div>`.repeat(job.quantity);
    pages += job.quantity;
  });
  return { css, html, pages };
}

export function clearAndroidLabelPrint(): void {
  document.getElementById(ROOT_ID)?.remove();
  document.getElementById(STYLE_ID)?.remove();
}

/** Opens the tablet's print window with the labels only; the user picks the iDPRT printer there. */
export function printLabelsWithAndroid(
  jobs: AndroidLabelJob[],
  template: string,
  options?: Partial<IdprtPrintSettings>,
): number {
  const { css, html, pages } = buildAndroidLabelPrint(jobs, template, options);
  if (typeof window.print !== "function") throw new Error("Cet appareil ne propose pas de fenêtre d’impression.");
  clearAndroidLabelPrint();
  const style = document.createElement("style");
  style.id = STYLE_ID;
  style.textContent = css;
  const root = document.createElement("div");
  root.id = ROOT_ID;
  root.innerHTML = html;
  document.head.appendChild(style);
  document.body.appendChild(root);
  window.print();
  return pages;
}
