import { supabase } from "@/integrations/supabase/client";

export const DEFAULT_STUFF_SLOTS = ["08h00", "10h00", "12h00", "14h00", "16h00", "18h00", "20h00", "22h00", "00h00"];

export function normalizeStuffSlots(slots: string[]): string[] {
  if (slots.some((slot) => !/^([01]\d|2[0-3])h[0-5]\d$/.test(slot))) throw new Error("Horaire invalide");
  return [...new Set(slots)].sort((a, b) => {
    const minutes = (slot: string) => {
      const [hour, minute] = slot.split("h").map(Number);
      return (hour < 5 ? hour + 24 : hour) * 60 + minute;
    };
    return minutes(a) - minutes(b);
  });
}

export function visibleStuffSlots(active: string[], recorded: string[], showRemoved: boolean): string[] {
  return normalizeStuffSlots(showRemoved ? [...active, ...recorded] : active);
}

export async function loadStuffSlots(pdvId: string): Promise<string[]> {
  const { data, error } = await supabase.from("stuff_control_slot_settings").select("slots").eq("pdv_id", pdvId).maybeSingle();
  if (error) throw error;
  return normalizeStuffSlots(data?.slots ?? DEFAULT_STUFF_SLOTS);
}

export async function saveStuffSlots(pdvId: string, slots: string[]): Promise<string[]> {
  const normalized = normalizeStuffSlots(slots);
  const { data, error } = await supabase.from("stuff_control_slot_settings").upsert({ pdv_id: pdvId, slots: normalized }, { onConflict: "pdv_id" }).select("slots").single();
  if (error) throw error;
  return normalizeStuffSlots(data.slots);
}