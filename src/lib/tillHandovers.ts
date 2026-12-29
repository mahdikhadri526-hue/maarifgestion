import { useCallback, useEffect } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { cashHandoverTotals, validateCashHandover, type CashHandover, type CashHandoverInput } from "@/lib/cashHandovers";

export const TILL_PERIODS = ["morning", "intermediate", "evening"] as const;
export type TillPeriod = typeof TILL_PERIODS[number];
export type TillHandoverInput = CashHandoverInput & { period: TillPeriod | null; petit_pot_amount?: number };
export type TillHandover = CashHandover & { period: TillPeriod | null; petit_pot_amount?: number };
export function tillHandoverTotals(input: Parameters<typeof cashHandoverTotals>[0] & { petit_pot_amount?: number }) {
  const totals = cashHandoverTotals(input);
  const extra = Math.round((input.petit_pot_amount ?? 0) * 100);
  return { ...totals, cash: (Math.round(totals.cash * 100) + extra) / 100, fund: (Math.round(totals.fund * 100) + extra) / 100 };
}
export const tillPeriodLabel = (period?: TillPeriod | null) => period === "morning" ? "Matin" : period === "intermediate" ? "Intermédiaire" : period === "evening" ? "Soir" : "";
export const tillLegacyCountType = (period: TillPeriod) => period === "evening" ? "departure" as const : "arrival" as const;
export type TillCashier = { id: string; pdv_id: string; name: string; active: boolean };
export function useTillCashiers(enabled = true) {
  const { pdvId, user } = useAuth();
  const client = useQueryClient();
  const query = useQuery({ queryKey: ["till-cashiers", user?.id, pdvId], enabled: enabled && !!pdvId && !!user,
    queryFn: async () => {
      const { data, error } = await supabase.from("till_cashiers").select("id,pdv_id,name,active").eq("pdv_id", pdvId!).order("name").order("id");
      if (error) throw error;
      return data as TillCashier[];
    },
  });
  const refresh = useCallback(async () => { await client.invalidateQueries({ queryKey: ["till-cashiers", user?.id, pdvId] }); }, [client, user?.id, pdvId]);
  useEffect(() => {
    if (!enabled || !pdvId || !user) return;
    let timer: ReturnType<typeof setTimeout> | undefined;
    let subscribed = false;
    const invalidate = () => { if (timer) clearTimeout(timer); timer = setTimeout(() => void refresh(), 200); };
    const channel = supabase.channel(`till-cashiers-${crypto.randomUUID()}`);
    for (const event of ["INSERT", "UPDATE"] as const) channel.on("postgres_changes", { event, schema: "public", table: "till_cashiers", filter: `pdv_id=eq.${pdvId}` }, invalidate);
    channel.subscribe(status => { if (status === "SUBSCRIBED") { if (subscribed) invalidate(); subscribed = true; } });
    return () => { if (timer) clearTimeout(timer); void supabase.removeChannel(channel); };
  }, [enabled, pdvId, user?.id, refresh]);
  return { ...query, rows: query.data ?? [], refresh };
}
export async function addTillCashier(pdvId: string, name: string) {
  if (!name.trim()) throw new Error("Renseignez le nom du caissier.");
  const { error } = await supabase.from("till_cashiers").insert({ pdv_id: pdvId, name: name.trim() });
  if (error) throw error;
}
export async function setTillCashierActive(pdvId: string, id: string, active: boolean) {
  const { error } = await supabase.from("till_cashiers").update({ active }).eq("pdv_id", pdvId).eq("id", id);
  if (error) throw error;
}
export function validateTillHandover(input: TillHandoverInput, cashierId: string, cashiers: TillCashier[]) {
  const pot = input.petit_pot_amount ?? 0;
  if (!Number.isFinite(pot) || pot < 0 || pot > 9999999999.99 || Math.abs(pot * 100 - Math.round(pot * 100)) >= 0.0001) return "Montant du Petit pot invalide (deux décimales maximum).";
  if (!input.count_number && (!input.period || !TILL_PERIODS.includes(input.period))) return "Choisissez Matin, Intermédiaire ou Soir.";
  const cashier = cashiers.find(row => row.id === cashierId && row.active);
  if (!cashier) return "Choisissez un caissier actif ajouté par l’administrateur pour ce PDV.";
  return validateCashHandover({ ...input, count_type: tillLegacyCountType(input.period), incoming_manager: cashier.name });
}
export async function loadTillHandovers(pdvId: string, page: number, day?: string) {
  let query = supabase.from("till_handovers").select("*").eq("pdv_id", pdvId);
  if (day) query = query.eq("count_day", day);
  const { data, error } = await query.order("created_at", { ascending: false }).order("id", { ascending: false }).range(page * 20, page * 20 + 19);
  if (error) throw error;
  return (data ?? []) as unknown as TillHandover[];
}
export async function saveTillHandover(pdvId: string, userId: string, input: TillHandoverInput, cashierId: string, cashiers: TillCashier[]) {
  const scopedCashiers = cashiers.filter(row => row.pdv_id === pdvId);
  const invalid = validateTillHandover(input, cashierId, scopedCashiers);
  if (invalid) throw new Error(invalid);
  const { data, error } = await supabase.from("till_handovers").insert({
    pdv_id: pdvId, created_by: userId, cashier_id: cashierId, incoming_manager: scopedCashiers.find(row => row.id === cashierId)!.name,
    count_number: input.count_number, period: input.period!, count_type: tillLegacyCountType(input.period!), occurred_at: new Date(input.occurred_at).toISOString(), denominations: input.denominations,
    denominations_in_dirhams: true, large_notes_amount: input.large_notes_amount, petit_pot_amount: input.petit_pot_amount ?? 0,
    credits: input.credits.map(c => ({ ...c, designation: c.designation.trim(), recipient: c.recipient!.trim() })),
  }).select("*").single();
  if (error) throw error;
  return data as unknown as TillHandover;
}
