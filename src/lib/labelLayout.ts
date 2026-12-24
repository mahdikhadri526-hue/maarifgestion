import { supabase } from "@/lib/db";

export type LabelLayout = {
  width: number; height: number; // mm
  offsetX: number; offsetY: number; // mm
  fontSize: number; // pt
  marginTop: number; marginRight: number; marginBottom: number; marginLeft: number; // mm
  lineSpacing: number; // mm between lines
  scale: number; // %
  linePositions?: Record<string, { x: number; y: number }>;
  lineStyles?: Record<string, { fontFamily?: string; fontSize?: number }>;
  showProduction?: boolean;
  showDlc?: boolean;
  showLot?: boolean;
  logoPath?: string;
  logoDataUrl?: string; // Transient image bytes, never persisted in settings.
  logoWidth?: number;
};

export const defaultLabelLayout: LabelLayout = {
  width: 100, height: 60, offsetX: 0, offsetY: 0, fontSize: 10,
  marginTop: 2, marginRight: 2, marginBottom: 2, marginLeft: 2, lineSpacing: 1, scale: 100,
};

export const labelFonts = ["Arial", "Verdana", "Tahoma", "Georgia", "Times New Roman", "Courier New"] as const;
const lineIdPattern = /^(nom|production|dlc|lot|tracabilite|collaborateur|heure|ingredients|allergenes|libre-\d+|texte-\d+)$/;
export type LabelNumericSetting = Exclude<keyof LabelLayout, "linePositions" | "lineStyles" | "showProduction" | "showDlc" | "showLot" | "logoPath" | "logoDataUrl" | "logoWidth">;
const limits: Record<LabelNumericSetting, [number, number]> = {
  width: [10, 300], height: [10, 300], offsetX: [-100, 100], offsetY: [-100, 100], fontSize: [4, 72],
  marginTop: [0, 50], marginRight: [0, 50], marginBottom: [0, 50], marginLeft: [0, 50], lineSpacing: [0, 20], scale: [10, 400],
};

export function normalizeLabelLayout(input: unknown): LabelLayout {
  const source = (input && typeof input === "object" ? input : {}) as Record<string, unknown>;
  const out = { ...defaultLabelLayout };
  for (const key of Object.keys(limits) as LabelNumericSetting[]) {
    const value = Number(source[key]);
    if (Number.isFinite(value)) out[key] = Math.min(limits[key][1], Math.max(limits[key][0], value));
  }
  if (source.linePositions && typeof source.linePositions === "object") {
    out.linePositions = {};
    for (const [id, position] of Object.entries(source.linePositions)) {
      if (!/^(logo|nom|production|dlc|lot|tracabilite|collaborateur|heure|ingredients|allergenes|libre-\d+|texte-\d+)$/.test(id) || !position || typeof position !== "object") continue;
      const { x, y } = position as { x: unknown; y: unknown };
      if (typeof x === "number" && Number.isFinite(x) && typeof y === "number" && Number.isFinite(y)) out.linePositions[id] = { x: Math.max(-300, Math.min(300, x)), y: Math.max(-300, Math.min(300, y)) };
    }
  }
  if (source.lineStyles && typeof source.lineStyles === "object") {
    out.lineStyles = {};
    for (const [id, style] of Object.entries(source.lineStyles)) {
      if (!lineIdPattern.test(id) || !style || typeof style !== "object") continue;
      const { fontFamily, fontSize } = style as { fontFamily?: unknown; fontSize?: unknown };
      const valid: { fontFamily?: string; fontSize?: number } = {};
      if (typeof fontFamily === "string" && labelFonts.some(font => font === fontFamily)) valid.fontFamily = fontFamily;
      if (typeof fontSize === "number" && Number.isFinite(fontSize)) valid.fontSize = Math.max(4, Math.min(72, fontSize));
      if (Object.keys(valid).length) out.lineStyles[id] = valid;
    }
  }
  if (typeof source.showProduction === "boolean") out.showProduction = source.showProduction;
  if (typeof source.showDlc === "boolean") out.showDlc = source.showDlc;
  if (typeof source.showLot === "boolean") out.showLot = source.showLot;
  if (typeof source.logoPath === "string" && /^[a-f0-9-]+\/[a-f0-9-]+\.(png|jpg|webp)$/.test(source.logoPath)) out.logoPath = source.logoPath;
  if (typeof source.logoWidth === "number" && Number.isFinite(source.logoWidth)) out.logoWidth = Math.max(1, Math.min(100, source.logoWidth));
  return out;
}

export function getLabelLines(html: string): { id: string; text: string }[] {
  return [...html.matchAll(/<(?:h[1-6]|p|div)[^>]*data-label-line="([^"]+)"[^>]*>([\s\S]*?)<\/(?:h[1-6]|p|div)>/gi)].map(match => ({ id: match[1], text: match[1] === "logo" ? "Logo" : match[2].replace(/<[^>]*>/g, "").replace(/&amp;/g, "&").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&#39;/g, "'") }));
}

/** Wraps a rendered HTML label with the user's layout. Content is left unchanged. */
export function applyLabelLayout(html: string, layout: LabelLayout): string {
  const l = normalizeLabelLayout(layout);
  const positions = Object.entries(l.linePositions ?? {}).map(([id, p]) => `.lbl-content [data-label-line="${id}"]{position:relative;left:${p.x}mm;top:${p.y}mm}`).join("");
  const textStyles = Object.entries(l.lineStyles ?? {}).map(([id, style]) => {
    const declarations = `${style.fontFamily ? `font-family:"${style.fontFamily}";` : ""}${style.fontSize !== undefined ? `font-size:${style.fontSize}pt;` : ""}`;
    return `.lbl-content [data-label-line="${id}"],.lbl-content [data-label-line="${id}"] *{${declarations}}`;
  }).join("");
  const css = `<style>@page{size:${l.width}mm ${l.height}mm;margin:0}html,body{margin:0;padding:0;width:${l.width}mm;height:${l.height}mm;overflow:hidden}
.lbl-frame{position:relative;box-sizing:border-box;width:${l.width}mm;height:${l.height}mm;padding:${l.marginTop}mm ${l.marginRight}mm ${l.marginBottom}mm ${l.marginLeft}mm;overflow:hidden}
.lbl-content{position:relative;left:${l.offsetX}mm;top:${l.offsetY}mm;transform:scale(${l.scale / 100});transform-origin:top left;font-size:${l.fontSize}pt;font-family:Arial,sans-serif;line-height:1.15}
.lbl-content *{font-size:inherit;margin:0 0 ${l.lineSpacing}mm 0}.lbl-content h1{font-size:1.3em}${positions}${textStyles}</style>`;
  let body = html.match(/<body[^>]*>([\s\S]*)<\/body>/i)?.[1] ?? html;
  for (const [id, shown] of [["production", l.showProduction], ["dlc", l.showDlc], ["lot", l.showLot]] as const) {
    if (shown === false) body = body.replace(new RegExp(`<([a-z][a-z0-9]*)\\b[^>]*data-label-line="${id}"[^>]*>[\\s\\S]*?<\\/\\1>`, "gi"), "");
  }
  const logo = /^data:image\/(png|jpeg|webp);base64,[A-Za-z0-9+/=]+$/.test(layout.logoDataUrl ?? "")
    ? `<div data-label-line="logo"><img alt="Logo de l’étiquette" src="${layout.logoDataUrl}" style="display:block;width:${l.logoWidth ?? 20}mm;height:auto;max-width:100%"></div>` : "";
  return `<html><head><meta charset="utf-8">${css}</head><body><div class="lbl-frame"><div class="lbl-content">${logo}${body}</div></div></body></html>`;
}

function imageDataUrl(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(new Error("Impossible de lire le logo."));
    reader.readAsDataURL(blob);
  });
}

export async function uploadLabelLogo(pdvId: string, file: File): Promise<Pick<LabelLayout, "logoPath" | "logoDataUrl">> {
  const extensions = { "image/png": "png", "image/jpeg": "jpg", "image/webp": "webp" };
  const ext = extensions[file.type as keyof typeof extensions];
  if (!ext || !file.size || file.size > 1024 * 1024) throw new Error("Choisissez un logo PNG, JPEG ou WebP de 1 Mo maximum.");
  const logoDataUrl = await imageDataUrl(file);
  const logoPath = `${pdvId}/${crypto.randomUUID()}.${ext}`;
  const { error } = await supabase.storage.from("label-logos").upload(logoPath, file, { contentType: file.type, upsert: false });
  if (error) throw error;
  return { logoPath, logoDataUrl };
}

type StoredLabelSettings = Record<string, unknown> & { byCategory?: Record<string, unknown>; byProduct?: Record<string, unknown> };

function asStored(value: unknown): StoredLabelSettings {
  return value && typeof value === "object" && !Array.isArray(value) ? { ...(value as StoredLabelSettings) } : {};
}

/**
 * A product with its own saved layout uses it; otherwise its category layout applies,
 * and a category never saved falls back to the shared (legacy) layout.
 */
export function pickCategoryLayout(settings: unknown, category?: string, productKey?: string): LabelLayout {
  const stored = asStored(settings);
  const own = (productKey ? stored.byProduct?.[productKey] : undefined) ?? (category ? stored.byCategory?.[category] : undefined);
  const { byCategory: _ignored, byProduct: _ignoredProducts, ...shared } = stored;
  return normalizeLabelLayout(own ?? shared);
}

/** Writes only the given product's layout when a product key is given, otherwise only the given category's layout. */
export function mergeCategoryLayout(settings: unknown, layout: LabelLayout, category?: string, productKey?: string): StoredLabelSettings {
  const stored = asStored(settings);
  const normalized = normalizeLabelLayout(layout) as unknown as Record<string, unknown>;
  if (productKey) return { ...stored, byProduct: { ...(stored.byProduct ?? {}), [productKey]: normalized } };
  if (!category) return { ...normalized, ...(stored.byCategory ? { byCategory: stored.byCategory } : {}), ...(stored.byProduct ? { byProduct: stored.byProduct } : {}), ...(stored.idprt ? { idprt: stored.idprt } : {}) };
  return { ...stored, byCategory: { ...(stored.byCategory ?? {}), [category]: normalized } };
}

/** Label settings are shared by every account and device of the same PDV. */
export async function loadLabelLayout(pdvId: string, category?: string, productKey?: string): Promise<LabelLayout> {
  const { data, error } = await supabase.from("label_pdv_print_settings").select("settings").eq("pdv_id", pdvId).maybeSingle();
  if (error) throw error;
  const layout = pickCategoryLayout(data?.settings, category, productKey);
  if (layout.logoPath) {
    const { data: logo, error: logoError } = await supabase.storage.from("label-logos").download(layout.logoPath);
    if (logoError) throw new Error("Impossible de charger votre logo. Réessayez avant d’imprimer.");
    layout.logoDataUrl = await imageDataUrl(logo);
  }
  return layout;
}

export async function saveLabelLayout(pdvId: string, layout: LabelLayout, category?: string, productKey?: string): Promise<void> {
  const { data, error: readError } = await supabase.from("label_pdv_print_settings").select("settings").eq("pdv_id", pdvId).maybeSingle();
  if (readError) throw readError;
  const settings = mergeCategoryLayout(data?.settings, layout, category, productKey);
  const { error } = await supabase.from("label_pdv_print_settings").upsert({ pdv_id: pdvId, settings: settings as never, updated_at: new Date().toISOString() });
  if (error) throw error;
}
