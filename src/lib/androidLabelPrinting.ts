import { applyLabelLayout, normalizeLabelLayout, type LabelLayout } from "@/lib/labelLayout";
import { renderLabelTemplate, validateLabel, type LabelFields } from "@/lib/labelPrinting";
import { isTartesCategory } from "@/lib/labelProducts";
import { supabase } from "@/lib/db";
import idprtLogo from "@/assets/oliveri-idprt-logo-bw.png.asset.json";

// Second printer (iDPRT, network) reached through the tablet's own Android print window.
// Nothing here goes through QZ Tray: the Datamax path and its settings stay untouched.
export type AndroidLabelJob = { fields: LabelFields; quantity: number; layout: LabelLayout; category?: string };
export type IdprtRotation = 0 | 90 | 180 | 270;
export type IdprtPrintSettings = { rotation: IdprtRotation; scale: number; tartesScale: number };
export const IDPRT_ROTATIONS: readonly IdprtRotation[] = [0, 90, 180, 270];
export const defaultIdprtPrintSettings: IdprtPrintSettings = { rotation: 0, scale: 100, tartesScale: 67 };
export const IDPRT_LABEL_WIDTH_MM = 58;
export const IDPRT_LABEL_HEIGHT_MM = 40;
const IDPRT_FIT = "contenu";

const ROOT_ID = "android-label-print-root";
const STYLE_ID = "android-label-print-style";

export function normalizeIdprtPrintSettings(input: unknown): IdprtPrintSettings {
  const source = (input && typeof input === "object" ? input : {}) as Record<string, unknown>;
  const rawRotation = Number(source.rotation);
  const rotation: IdprtRotation = rawRotation === 90 || rawRotation === 180 || rawRotation === 270 ? rawRotation : 0;
  const rawScale = Number(source.scale);
  const scale = Number.isFinite(rawScale) ? Math.round(Math.min(200, Math.max(20, rawScale))) : 100;
  const rawTartesScale = Number(source.tartesScale);
  const tartesScale = Number.isFinite(rawTartesScale) ? Math.round(Math.min(200, Math.max(20, rawTartesScale))) : defaultIdprtPrintSettings.tartesScale;
  return { rotation, scale, tartesScale };
}

/** Reads only the iDPRT adjustment for this PDV without touching Datamax settings. */
export async function loadIdprtPrintSettings(pdvId: string): Promise<IdprtPrintSettings> {
  const { data, error } = await supabase.from("label_pdv_print_settings").select("settings").eq("pdv_id", pdvId).maybeSingle();
  if (error) throw error;
  const stored = data?.settings && typeof data.settings === "object" && !Array.isArray(data.settings)
    ? (data.settings as Record<string, unknown>) : {};
  const saved = normalizeIdprtPrintSettings(stored.idprt);
  // Sizes saved before the automatic fit compensated a different rendering: restart from 100 %.
  const fitted = (stored.idprt as Record<string, unknown> | undefined)?.fit === IDPRT_FIT;
  return fitted ? saved : { ...saved, scale: 100 };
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
    settings: { ...existing, idprt: { ...normalized, fit: IDPRT_FIT } } as never,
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

/** Printed area of a label inside its own layout, in mm (text and logo only). */
export type LabelContentBox = { x: number; y: number; w: number; h: number; nameShift?: number; lineShifts?: Record<string, number> };
const CONTENT_MARGIN_MM = 2;
// Print-only monochrome branding: compact logo in safe top-left inset + bottom margin so lower lines never clip.
// Real prints land about 6.5mm lower and lose the first 6.5mm on the left: the logo sits inside
// that printable area and the bottom margin covers the downward shift.
const LOGO_BAND_MM = 3.8;
const BOTTOM_MARGIN_MM = 8.5;
const LOGO_LEFT_MM = 10;

function renderJob(job: AndroidLabelJob, template: string, tag: string) {
  const layout = normalizeLabelLayout(job.layout);
  const document = applyLabelLayout(renderLabelTemplate(template, job.fields, "html", true), layout);
  const style = document.match(/<style>([\s\S]*?)<\/style>/i)?.[1] ?? "";
  const body = document.match(/<body[^>]*>([\s\S]*)<\/body>/i)?.[1] ?? "";
  const scope = (value: string) => value.replace(/lbl-(frame|content)/g, `lbl-$1-${tag}`);
  // The label size belongs to each page, never to the whole application document.
  // Android inflates the text of longer labels (Tartes) at print time unless told not to, which
  // made them print far larger than measured. The traceability code stays on the right.
  const nameStyle = `.lbl-frame-${tag},.lbl-frame-${tag} *{-webkit-text-size-adjust:100%!important;text-size-adjust:100%!important;max-height:999999px}`
    // Strengthen thin glyphs for Android's thermal rasterization, in both measurement and print.
    // This print-only override never changes the saved typography or the Datamax renderer.
    + `.lbl-content-${tag} [data-label-line]:not([data-label-line="logo"]),.lbl-content-${tag} [data-label-line]:not([data-label-line="logo"]) *{color:#000!important;-webkit-text-fill-color:#000!important;font-weight:700!important;opacity:1!important;text-shadow:none!important;-webkit-print-color-adjust:exact!important;print-color-adjust:exact!important}`
    + `.lbl-content-${tag} [data-label-line]:not([data-label-line="logo"]){left:0!important;text-align:center!important;overflow-wrap:anywhere;white-space:normal}`
    + `.lbl-content-${tag} [data-label-line="tracabilite"]{text-align:right!important}`;
  return { layout, style: scope(style).replace(/html,body\{[^}]*\}/, "") + nameStyle, body: scope(body) };
}

/**
 * Builds the print-only markup for the iDPRT 58x40mm roll. When the printed area of a label
 * is known (contentBoxes), its text and logo are centred and fitted to the roll whatever the
 * Datamax offsets are, so nothing is cut; otherwise the whole saved layout is fitted.
 */
export function buildAndroidLabelPrint(
  jobs: AndroidLabelJob[],
  template: string,
  options?: Partial<IdprtPrintSettings>,
  contentBoxes?: (LabelContentBox | null)[],
): { css: string; html: string; pages: number } {
  if (!jobs.length) throw new Error("Renseignez au moins une quantité à imprimer.");
  const idprt = normalizeIdprtPrintSettings(options);
  const swapped = idprt.rotation === 90 || idprt.rotation === 270;
  const pageW = swapped ? IDPRT_LABEL_HEIGHT_MM : IDPRT_LABEL_WIDTH_MM;
  const pageH = swapped ? IDPRT_LABEL_WIDTH_MM : IDPRT_LABEL_HEIGHT_MM;
  const rot = idprt.rotation === 90 ? `transform:translate(${IDPRT_LABEL_HEIGHT_MM}mm,0mm) rotate(90deg);`
    : idprt.rotation === 180 ? `transform:translate(${IDPRT_LABEL_WIDTH_MM}mm,${IDPRT_LABEL_HEIGHT_MM}mm) rotate(180deg);`
    : idprt.rotation === 270 ? `transform:translate(0mm,${IDPRT_LABEL_WIDTH_MM}mm) rotate(270deg);`
    : "";
  let css = `@page{size:${pageW}mm ${pageH}mm;margin:0}@media screen{#${ROOT_ID}{display:none}}@media print{html,body{margin:0!important;padding:0!important;background:#fff!important}body>*:not(#${ROOT_ID}){display:none!important}}`;
  let html = "";
  let pages = 0;
  jobs.forEach((job, index) => {
    const error = validateLabel(job.fields, job.quantity);
    if (error) throw new Error(`${job.fields.nom || "Étiquette"} : ${error}`);
    const { layout, style, body } = renderJob(job, template, String(index));
    const measured = contentBoxes?.[index] ?? null;
    const box = measured ?? { x: 0, y: 0, w: layout.width, h: layout.height };
    const margin = measured ? CONTENT_MARGIN_MM : 0;
    // The bottom margin also applies when the text could not be measured, so the last line is never cut.
    const usableHeight = IDPRT_LABEL_HEIGHT_MM - LOGO_BAND_MM - BOTTOM_MARGIN_MM;
    const fit = Math.min((IDPRT_LABEL_WIDTH_MM - 2 * margin) / box.w, usableHeight / box.h);
    // Tartes print smaller on the iDPRT roll only; every other category keeps the shared iDPRT size,
    // and the Datamax path never reads these values.
    const isTarte = isTartesCategory(job.category);
    const scale = isTarte ? idprt.tartesScale : idprt.scale;
    // Keep measured labels at their native text size (100% = same size across Mise en place and Tartes),
    // shrinking only when a label would otherwise overflow the 58x40mm roll.
    const factor = roundFactor(measured ? Math.min(fit, scale / 100) : Math.min(fit, fit * (scale / 100)));
    const tx = roundMm((IDPRT_LABEL_WIDTH_MM - box.w * factor) / 2 - box.x * factor);
    // Start text right below the logo band so lower lines (collaborator, traceability, address)
    // keep a clear bottom safety margin on the 58x40mm roll.
    const topInset = LOGO_BAND_MM;
    const ty = roundMm(topInset - box.y * factor);
    css += style.replace(/@page\{[^}]*\}/, `@page lbl${index}{size:${pageW}mm ${pageH}mm;margin:0}`)
      + `.lbl-page-${index}{position:relative;width:${pageW}mm;height:${pageH}mm;overflow:hidden;page:lbl${index};break-after:page;page-break-after:always;background:#fff;color:#000}`
      + `.lbl-rot-${index}{position:absolute;top:0;left:0;width:${IDPRT_LABEL_WIDTH_MM}mm;height:${IDPRT_LABEL_HEIGHT_MM}mm;transform-origin:top left;${rot}}`
      + `.lbl-page-${index} .idprt-brand-logo{position:absolute;left:${LOGO_LEFT_MM}mm;top:0.4mm;width:11mm;height:3mm;object-fit:contain;object-position:left top;margin:0;z-index:1}`
      + `.lbl-page-${index} .lbl-frame-${index}{position:absolute;top:0;left:0;overflow:visible;transform:translate(${tx}mm,${ty}mm) scale(${factor});transform-origin:top left;color:#000}`
      + Object.entries(measured?.lineShifts ?? { nom: measured?.nameShift ?? 0 })
        .map(([id, shift]) => `.lbl-page-${index} [data-label-line="${id}"]{transform:translateX(${roundMm(shift)}mm)}`).join("");
    html += `<div class="lbl-page-${index}"><div class="lbl-rot-${index}"><img class="idprt-brand-logo" src="${idprtLogo.url}" alt="Logo OLIVERI" loading="eager">${body}</div></div>`.repeat(job.quantity);
    pages += job.quantity;
  });
  return { css, html, pages };
}

/** Measures where the text and logo of each label really sit, so the print can centre and fit them. */
function measureContentBoxes(jobs: AndroidLabelJob[], template: string): (LabelContentBox | null)[] {
  const host = document.createElement("div");
  host.setAttribute("aria-hidden", "true");
  host.style.cssText = "position:fixed;left:-10000px;top:0;visibility:hidden;pointer-events:none";
  document.body.appendChild(host);
  try {
    return jobs.map((job, index) => {
      try {
        const tag = `m${index}`;
        const { layout, style, body } = renderJob(job, template, tag);
        host.innerHTML = `<style>${style.replace(/@page\{[^}]*\}/, "")}</style>${body}`;
        const frame = host.querySelector(`.lbl-frame-${tag}`);
        const content = host.querySelector(`.lbl-content-${tag}`);
        if (!frame || !content) return null;
        const frameRect = frame.getBoundingClientRect();
        const pxPerMm = frameRect.width / layout.width;
        if (!(pxPerMm > 0)) return null;
        let left = Infinity, top = Infinity, right = -Infinity, bottom = -Infinity;
        const add = (rect: DOMRect) => {
          if (!rect || rect.width <= 0 || rect.height <= 0) return;
          left = Math.min(left, rect.left); top = Math.min(top, rect.top);
          right = Math.max(right, rect.right); bottom = Math.max(bottom, rect.bottom);
        };
        const walker = document.createTreeWalker(content, NodeFilter.SHOW_TEXT);
        for (let node = walker.nextNode(); node; node = walker.nextNode()) {
          if (!node.textContent?.trim()) continue;
          if (node.parentElement?.closest('[data-label-line="tracabilite"]')) continue;
          const range = document.createRange();
          range.selectNodeContents(node);
          add(range.getBoundingClientRect());
        }
        content.querySelectorAll("img").forEach(img => add(img.getBoundingClientRect()));
        // The traceability code keeps its row and is pulled to the right edge of the other lines.
        const trace = content.querySelector('[data-label-line="tracabilite"]');
        let traceRect: DOMRect | null = null;
        if (trace && trace.textContent?.trim() && right > left) {
          const range = document.createRange();
          range.selectNodeContents(trace);
          traceRect = range.getBoundingClientRect();
          if (traceRect.width > 0) { top = Math.min(top, traceRect.top); bottom = Math.max(bottom, traceRect.bottom); } else traceRect = null;
        }
        if (traceRect) {
          // A centred line sharing the code's row must leave room for it: widen the area evenly.
          const centre = (left + right) / 2;
          let half = (right - left) / 2;
          content.querySelectorAll('[data-label-line]:not([data-label-line="logo"]):not([data-label-line="tracabilite"])').forEach(line => {
            const range = document.createRange();
            range.selectNodeContents(line);
            const rect = range.getBoundingClientRect();
            if (rect.width > 0 && rect.bottom > traceRect!.top && rect.top < traceRect!.bottom) half = Math.max(half, rect.width / 2 + 3 * pxPerMm + traceRect!.width);
          });
          left = centre - half; right = centre + half;
        }
        const w = (right - left) / pxPerMm;
        const h = (bottom - top) / pxPerMm;
        if (!(w >= 1) || !(h >= 1)) return null;
        const lineShifts: Record<string, number> = {};
        // Centre every text line on the printed area, preserving its vertical placement.
        // The product name alone must not leave preparation/DLC/collaborator off the roll.
        content.querySelectorAll('[data-label-line]:not([data-label-line="logo"])').forEach(line => {
          const id = line.getAttribute("data-label-line");
          if (!id || !/^[a-z]+(?:-\d+)?$/.test(id)) return;
          if (id === "tracabilite") { if (traceRect) lineShifts[id] = (right - traceRect.right) / pxPerMm / (layout.scale / 100); return; }
          const range = document.createRange();
          range.selectNodeContents(line);
          const rect = range.getBoundingClientRect();
          if (rect.width > 0) lineShifts[id] = ((left + right) / 2 - (rect.left + rect.right) / 2) / pxPerMm / (layout.scale / 100);
        });
        return { x: (left - frameRect.left) / pxPerMm, y: (top - frameRect.top) / pxPerMm, w, h, lineShifts };
      } catch {
        return null;
      }
    });
  } finally {
    host.remove();
  }
}

export function clearAndroidLabelPrint(): void {
  document.getElementById(ROOT_ID)?.remove();
  document.getElementById(STYLE_ID)?.remove();
}

/** Opens the tablet's print window with the labels only; the user picks the iDPRT printer there. */
export async function printLabelsWithAndroid(
  jobs: AndroidLabelJob[],
  template: string,
  options?: Partial<IdprtPrintSettings>,
): Promise<number> {
  // Validates first, so an incomplete label never reaches the measuring step.
  buildAndroidLabelPrint(jobs, template, options);
  if (typeof window.print !== "function") throw new Error("Cet appareil ne propose pas de fenêtre d’impression.");
  const { css, html, pages } = buildAndroidLabelPrint(jobs, template, options, measureContentBoxes(jobs, template));
  clearAndroidLabelPrint();
  const style = document.createElement("style");
  style.id = STYLE_ID;
  style.textContent = css;
  const root = document.createElement("div");
  root.id = ROOT_ID;
  root.innerHTML = html;
  document.head.appendChild(style);
  document.body.appendChild(root);
  try {
    // Decode every copy before opening Android print, never send a blank logo silently.
    await Promise.all(Array.from(root.querySelectorAll<HTMLImageElement>("img.idprt-brand-logo"), img => img.decode()));
  } catch {
    clearAndroidLabelPrint();
    throw new Error("Impossible de charger le logo OLIVERI. Réessayez avant d’imprimer.");
  }
  window.print();
  return pages;
}
