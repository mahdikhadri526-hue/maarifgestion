import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useAuth } from "@/contexts/AuthContext";
import { supabase } from "@/integrations/supabase/client";
import { type CashHandoverInput, validateCashHandover } from "@/lib/cashHandovers";
export type CashCountOption = { pdv_id: string; number: number; active: boolean };
export const numberedCountLabel = (number?: number | null, legacy?: string | null) => number ? `Comptage ${number}` : legacy === "arrival" ? "Comptage 1" : legacy === "departure" ? "Comptage 2" : "Ancienne passation";
export function validateNumberedCashHandover(input: CashHandoverInput, options: CashCountOption[]) {
 if (!options.some(row => row.number === input.count_number && row.active)) return "Choisissez un comptage disponible.";
 return validateCashHandover(input);
}
export function useCashCountOptions(enabled = true) {
 const { pdvId, user } = useAuth(); const client = useQueryClient();
 const key = ["cash-count-options", user?.id, pdvId];
 const query = useQuery({ queryKey: key, enabled: enabled && !!pdvId && !!user, queryFn: async () => {
  const { data, error } = await supabase.from("cash_count_options").select("pdv_id,number,active").eq("pdv_id", pdvId!).order("number");
  if(error) throw error; return data as CashCountOption[];
 }});
 return { ...query, rows: query.data ?? [], refresh: () => client.invalidateQueries({ queryKey: key }) };
}
export async function saveCashCountOption(pdvId: string, number: number, active: boolean) {
 if (!Number.isInteger(number) || number < 1 || number > 9999) throw new Error("Numéro de comptage invalide.");
 const { error } = await supabase.from("cash_count_options").upsert({ pdv_id: pdvId, number, active }, { onConflict: "pdv_id,number" });
 if(error) throw error;
}
