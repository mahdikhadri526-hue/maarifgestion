import { supabase } from "@/integrations/supabase/client";

export const STUFF_ZONES = ["Salle", "Emporter"] as const;
export type StuffZone = (typeof STUFF_ZONES)[number];
export const STUFF_ZONE_OFF_PREFIX = "stuff_zone_off:";

export async function loadStuffZones(pdvId: string): Promise<StuffZone[]> {
  const { data, error } = await supabase.from("pdv_permissions").select("permission_key,allowed")
    .eq("pdv_id", pdvId).like("permission_key", `${STUFF_ZONE_OFF_PREFIX}%`);
  if (error) throw error;
  const off = new Set((data ?? []).filter(row => row.allowed).map(row => row.permission_key));
  return STUFF_ZONES.filter(zone => !off.has(`${STUFF_ZONE_OFF_PREFIX}${zone}`));
}

export async function saveStuffZone(pdvId: string, zone: StuffZone, active: boolean): Promise<void> {
  const { error } = await supabase.from("pdv_permissions").upsert({
    pdv_id: pdvId, permission_key: `${STUFF_ZONE_OFF_PREFIX}${zone}`, allowed: !active,
  }, { onConflict: "pdv_id,permission_key" });
  if (error) throw error;
}