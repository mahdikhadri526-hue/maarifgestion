import { supabase } from "@/integrations/supabase/client";

export const CASH_DENOMINATIONS = [1, 2, 5, 10, 20, 50] as const;
export type CashCounts = Record<string, number>;
export type CashCredit = { designation: string; amount: number; recipient?: string };
export type CashCountType = "arrival" | "departure";
export type CashRegister = "emporter" | "salle";
export const CASH_REGISTERS: readonly CashRegister[] = ["emporter", "salle"];
export const CASH_TWO_REGISTERS_KEY = "cash_two_registers";
export const cashRegisterLabel = (register?: CashRegister | null) => register === "emporter" ? "Emporter" : register === "salle" ? "Salle" : "";
export const cashCountLabel = (type?: CashCountType | null) => type === "arrival" ? "Entrée" : type === "departure" ? "Sortie" : "Ancienne passation";
export const nextCashCountType = (saved: readonly CashCountType[]): CashCountType | null =>
  !saved.includes("arrival") ? "arrival" : !saved.includes("departure") ? "departure" : null;
export type CashHandoverInput = {
  count_type: CashCountType | null;
  cash_register?: CashRegister | null;
  incoming_manager: string; occurred_at: string;
  denominations: CashCounts; denominations_in_dirhams: boolean; large_notes_amount: number; credits: CashCredit[];
};
export type CashHandover = Omit<CashHandoverInput, "count_type"> & { count_type: CashCountType | null; count_day: string; id: string; pdv_id: string; created_by: string; created_at: string; outgoing_manager?: string | null };
export const emptyCashCounts = (): CashCounts => Object.fromEntries(CASH_DENOMINATIONS.map((n) => [String(n), 0]));
export const cashAmount = (value: string): number => value.trim() === "" ? 0 : Number(value.replace(",", "."));
const validAmount = (n: number) => Number.isFinite(n) && n >= 0 && n <= 9999999999.99 && Math.abs(n * 100 - Math.round(n * 100)) < 0.0001;
export function validateCashHandover(input: CashHandoverInput, twoRegisters = false): string | null {
  if (twoRegisters && !CASH_REGISTERS.includes(input.cash_register as CashRegister)) return "Choisissez Emporter ou Salle.";
  if (!input.count_type || !["arrival", "departure"].includes(input.count_type)) return "Choisissez Entrée ou Sortie.";
  if (!input.incoming_manager.trim()) return "Renseignez le manager qui prend le coffre.";
  if (!input.occurred_at || Number.isNaN(new Date(input.occurred_at).getTime())) return "Renseignez la date et l’heure.";
  if (CASH_DENOMINATIONS.some((n) => input.denominations_in_dirhams
    ? !validAmount(input.denominations[n])
    : !Number.isInteger(input.denominations[n]) || input.denominations[n] < 0 || input.denominations[n] > 1000000)) {
    return input.denominations_in_dirhams
      ? "Les montants des pièces et billets doivent être des nombres positifs ou zéro (deux décimales maximum)."
      : "Les quantités doivent être des nombres entiers positifs ou zéro.";
  }
  if (!validAmount(input.large_notes_amount)) return "Montant des grands billets invalide (deux décimales maximum).";
  if (input.credits.some((c) => !c.designation.trim())) return "Chaque crédit doit avoir une désignation.";
  if (input.credits.some((c) => !c.recipient?.trim())) return "Chaque crédit doit indiquer la personne qui l’a pris.";
  if (input.credits.some((c) => !validAmount(c.amount) || c.amount <= 0)) return "Chaque crédit doit avoir un montant positif (deux décimales maximum).";
  return null;
}
export function cashHandoverTotals(input: Pick<CashHandoverInput, "denominations" | "denominations_in_dirhams" | "large_notes_amount" | "credits">) {
  const cash = (CASH_DENOMINATIONS.reduce((sum, n) => {
    const value = input.denominations[n] || 0;
    return sum + (input.denominations_in_dirhams ? Math.round(value * 100) : n * value * 100);
  }, 0) + Math.round(input.large_notes_amount * 100)) / 100;
  const credits = input.credits.reduce((sum, c) => sum + Math.round(c.amount * 100), 0) / 100;
  return { cash, credits, fund: (Math.round(cash * 100) + Math.round(credits * 100)) / 100 };
}
export async function loadCashHandovers(pdvId: string, page: number, day?: string) {
  let query = supabase.from("cash_handovers").select("*").eq("pdv_id", pdvId);
  if (day) query = query.eq("count_day", day);
  const { data, error } = await query
    .order("created_at", { ascending: false }).order("id", { ascending: false }).range(page * 20, page * 20 + 19);
  if (error) throw error;
  return (data ?? []) as unknown as CashHandover[];
}
/** Daily counts already saved; with two registers, only those of the given register. */
export async function loadDailyCashHandovers(pdvId: string, day: string, register?: CashRegister | null) {
  let query = supabase.from("cash_handovers").select("count_type")
    .eq("pdv_id", pdvId).eq("count_day", day).not("count_type", "is", null);
  query = register ? query.eq("cash_register", register) : query.is("cash_register", null);
  const { data, error } = await query.order("id");
  if (error) throw error;
  return (data ?? []).map((row) => row.count_type as CashCountType);
}
export async function saveCashHandover(pdvId: string, userId: string, input: CashHandoverInput, twoRegisters = false) {
  const invalid = validateCashHandover(input, twoRegisters);
  if (invalid) throw new Error(invalid);
  const { data, error } = await supabase.from("cash_handovers").insert({
    pdv_id: pdvId, created_by: userId, ...input, cash_register: twoRegisters ? input.cash_register ?? null : null,
    outgoing_manager: "", incoming_manager: input.incoming_manager.trim(), denominations_in_dirhams: true,
    occurred_at: new Date(input.occurred_at).toISOString(),
    credits: input.credits.map((c) => ({ ...c, designation: c.designation.trim(), recipient: c.recipient!.trim() })),
  }).select("*").single();
  if (error?.code === "23505") throw new Error("Ce comptage du coffre est déjà enregistré pour ce jour.");
  if (error) throw error;
  return data as unknown as CashHandover;
}
/** PDV option (flag in pdv_permissions; absence = one register): the safe is counted separately for Emporter and Salle. */
export async function loadCashTwoRegisters(pdvId: string) {
  const { data, error } = await supabase.from("pdv_permissions").select("allowed")
    .eq("pdv_id", pdvId).eq("permission_key", CASH_TWO_REGISTERS_KEY).maybeSingle();
  if (error) throw error;
  return Boolean(data?.allowed);
}
export async function setCashTwoRegisters(pdvId: string, enabled: boolean) {
  const { error } = await supabase.from("pdv_permissions")
    .upsert({ pdv_id: pdvId, permission_key: CASH_TWO_REGISTERS_KEY, allowed: enabled }, { onConflict: "pdv_id,permission_key" });
  if (error) throw error;
}
