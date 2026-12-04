import { supabase } from "@/lib/db";

export type LabelLayout = {
  width: number; height: number; // mm
  offsetX: number; offsetY: number; // mm
  fontSize: number; // pt
  marginTop: number; marginRight: number; marginBottom: number; marginLeft: number; // mm
  lineSpacing: number; // mm between lines
  scale: number; // %
};

export const defaultLabelLayout: LabelLayout = {
  width: 100, height: 60, offsetX: 0, offsetY: 0, fontSize: 10,
  marginTop: 2, marginRight: 2, marginBottom: 2, marginLeft: 2, lineSpacing: 1, scale: 100,
};

const limits: Record<keyof LabelLayout, [number, number]> = {
  width: [10, 300], height: [10, 300], offsetX: [-100, 100], offsetY: [-100, 100], fontSize: [4, 72],
  marginTop: [0, 50], marginRight: [0, 50], marginBottom: [0, 50], marginLeft: [0, 50], lineSpacing: [0, 20], scale: [10, 400],
};

export function normalizeLabelLayout(input: unknown): LabelLayout {
  const source = (input && typeof input === "object" ? input : {}) as Record<string, unknown>;
  const out = { ...defaultLabelLayout };
  for (const key of Object.keys(limits) as (keyof LabelLayout)[]) {
    const value = Number(source[key]);
    if (Number.isFinite(value)) out[key] = Math.min(limits[key][1], Math.max(limits[key][0], value));
  }
  return out;
}

/** Wraps a rendered HTML label with the user's layout. Content is left unchanged. */
export function applyLabelLayout(html: string, layout: LabelLayout): string {
  const l = normalizeLabelLayout(layout);
  const css = `<style>@page{size:${l.width}mm ${l.height}mm;margin:0}html,body{margin:0;padding:0;width:${l.width}mm;height:${l.height}mm;overflow:hidden}
.lbl-frame{position:relative;box-sizing:border-box;width:${l.width}mm;height:${l.height}mm;padding:${l.marginTop}mm ${l.marginRight}mm ${l.marginBottom}mm ${l.marginLeft}mm;overflow:hidden}
.lbl-content{position:relative;left:${l.offsetX}mm;top:${l.offsetY}mm;transform:scale(${l.scale / 100});transform-origin:top left;font-size:${l.fontSize}pt;font-family:Arial,sans-serif;line-height:1.15}
.lbl-content *{font-size:inherit;margin:0 0 ${l.lineSpacing}mm 0}.lbl-content h1{font-size:1.3em}</style>`;
  const body = html.match(/<body[^>]*>([\s\S]*)<\/body>/i)?.[1] ?? html;
  return `<html><head><meta charset="utf-8">${css}</head><body><div class="lbl-frame"><div class="lbl-content">${body}</div></div></body></html>`;
}

export async function loadLabelLayout(userId: string): Promise<LabelLayout> {
  const { data, error } = await supabase.from("label_print_settings").select("settings").eq("user_id", userId).maybeSingle();
  if (error) throw error;
  return normalizeLabelLayout(data?.settings);
}

export async function saveLabelLayout(userId: string, layout: LabelLayout): Promise<void> {
  const { error } = await supabase.from("label_print_settings").upsert({ user_id: userId, settings: normalizeLabelLayout(layout), updated_at: new Date().toISOString() });
  if (error) throw error;
}
