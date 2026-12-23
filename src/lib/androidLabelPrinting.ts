import { applyLabelLayout, type LabelLayout } from "@/lib/labelLayout";
import { renderLabelTemplate, validateLabel, type LabelFields } from "@/lib/labelPrinting";

// Second printer (iDPRT, Wi-Fi) reached through the tablet's own Android print window.
// Nothing here goes through QZ Tray: the Datamax path and its settings stay untouched.
export type AndroidLabelJob = { fields: LabelFields; quantity: number; layout: LabelLayout };

const ROOT_ID = "android-label-print-root";
const STYLE_ID = "android-label-print-style";

/**
 * Builds the print-only markup: every label keeps its own saved layout (the classes are
 * suffixed per product) and each copy sits on its own page at the label's size.
 */
export function buildAndroidLabelPrint(jobs: AndroidLabelJob[], template: string): { css: string; html: string; pages: number } {
  if (!jobs.length) throw new Error("Renseignez au moins une quantité à imprimer.");
  let css = `@media screen{#${ROOT_ID}{display:none}}@media print{html,body{margin:0!important;padding:0!important;background:#fff!important}body>*:not(#${ROOT_ID}){display:none!important}}`;
  let html = "";
  let pages = 0;
  jobs.forEach((job, index) => {
    const error = validateLabel(job.fields, job.quantity);
    if (error) throw new Error(`${job.fields.nom || "Étiquette"} : ${error}`);
    const document = applyLabelLayout(renderLabelTemplate(template, job.fields, "html", true), job.layout);
    const style = document.match(/<style>([\s\S]*?)<\/style>/i)?.[1] ?? "";
    const body = document.match(/<body[^>]*>([\s\S]*)<\/body>/i)?.[1] ?? "";
    const scope = (value: string) => value.replace(/lbl-(frame|content)/g, `lbl-$1-${index}`);
    css += scope(style)
      .replace(/@page\{/, `@page lbl${index}{`)
      // The label size belongs to each page, never to the whole application document.
      .replace(/html,body\{[^}]*\}/, "")
      + `.lbl-frame-${index}{page:lbl${index};break-after:page;page-break-after:always;background:#fff;color:#000}`;
    html += scope(body).repeat(job.quantity);
    pages += job.quantity;
  });
  return { css, html, pages };
}

export function clearAndroidLabelPrint(): void {
  document.getElementById(ROOT_ID)?.remove();
  document.getElementById(STYLE_ID)?.remove();
}

/** Opens the tablet's print window with the labels only; the user picks the Wi-Fi printer there. */
export function printLabelsWithAndroid(jobs: AndroidLabelJob[], template: string): number {
  const { css, html, pages } = buildAndroidLabelPrint(jobs, template);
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
