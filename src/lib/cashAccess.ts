import { supabase } from "@/integrations/supabase/client";

export async function cashAccessRequest(body: Record<string, unknown>) {
  const { data, error } = await supabase.functions.invoke("cash-handover-access", { body });
  if (error) {
    let message = "Impossible de vérifier le code. Réessayez.";
    try { message = (await error.context?.json())?.error || message; } catch { /* No private response details. */ }
    throw new Error(message);
  }
  if (data?.error) throw new Error(data.error);
  return data as { ok?: boolean; configured?: boolean; token?: string; expiresAt?: string };
}