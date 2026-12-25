import { supabase } from "@/integrations/supabase/client";
import type { AppRole } from "@/contexts/AuthContext";
import type { Json } from "@/integrations/supabase/types";

export type CustomerOrderItem = { product_name: string; quantity: number; position?: number };
export type CustomerOrderInput = {
  fulfillment_method?: "delivery" | "pickup" | "" | null;
  order_kind: "client" | "traiteur"; pickup_date: string; pickup_time?: string | null; customer_name: string;
  phone: string; taken_by: string; delivered: boolean; paid: boolean; items: CustomerOrderItem[];
};
export type CustomerOrder = CustomerOrderInput & { id: string; pdv_id: string; created_at: string };
export function customerOrderDay(date = new Date()): string {
  const parts = new Intl.DateTimeFormat("en", { timeZone: "Africa/Casablanca", year: "numeric", month: "2-digit", day: "2-digit" }).formatToParts(date);
  const part = (type: string) => parts.find((p) => p.type === type)!.value;
  return `${part("year")}-${part("month")}-${part("day")}`;
}
export function canManageCustomerOrders(role: AppRole | null): boolean {
  return !!role && ["admin", "regional_admin", "manager", "operator"].includes(role);
}
export function isCustomerOrderDue(order: Pick<CustomerOrderInput, "pickup_date" | "delivered">, day: string) {
  return order.pickup_date === day && !order.delivered;
}
export function customerOrderCountdown(order: Pick<CustomerOrderInput, "pickup_date" | "delivered">, day = customerOrderDay()): string | null {
  if (order.delivered) return null;
  const days = (Date.parse(`${order.pickup_date}T00:00:00Z`) - Date.parse(`${day}T00:00:00Z`)) / 86400000;
  if (days === 0) return "Aujourd’hui";
  if (days === 1) return "Dans 1 jour";
  if (days === 2) return "Dans 2 jours";
  return null;
}
export function validateCustomerOrder(input: CustomerOrderInput): string | null {
  if (!["delivery", "pickup"].includes(input.fulfillment_method ?? "")) return "Choisissez Livraison ou Récupération sur place.";
  if (!["client", "traiteur"].includes(input.order_kind)) return "Choisissez Client ou Traiteur.";
  if (!/^\d{4}-\d{2}-\d{2}$/.test(input.pickup_date) || Number.isNaN(Date.parse(input.pickup_date)) || new Date(input.pickup_date).toISOString().slice(0, 10) !== input.pickup_date) return "Renseignez la date de récupération.";
  if (!/^([01]\d|2[0-3]):[0-5]\d(:00)?$/.test(input.pickup_time ?? "")) return "Renseignez l’heure de récupération.";
  if (!input.customer_name.trim() || input.customer_name.trim().length > 120) return "Renseignez le nom du client (120 caractères maximum).";
  if (!input.phone.trim() || input.phone.trim().length > 40) return "Renseignez le numéro de téléphone (40 caractères maximum).";
  if (!input.taken_by.trim() || input.taken_by.trim().length > 120) return "Renseignez la personne qui a pris la commande (120 caractères maximum).";
  if (typeof input.delivered !== "boolean" || typeof input.paid !== "boolean") return "Renseignez les statuts de remise et de paiement.";
  if (!input.items.length || input.items.length > 100) return "Ajoutez au moins un produit (100 maximum).";
  if (input.items.some((item) => !item.product_name.trim() || item.product_name.trim().length > 160)) return "Renseignez chaque produit (160 caractères maximum).";
  if (input.items.some((item) => !Number.isFinite(item.quantity) || item.quantity <= 0 || item.quantity > 1000000)) return "Chaque quantité doit être positive (1 000 000 maximum).";
  return null;
}
export async function loadCustomerOrders(pdvId: string, page: number, day: string, status?: "current" | "history") {
  // Fill a screen even if the service caps a response below 20 rows.
  let rows: CustomerOrder[] = [];
  let total = 0;
  while (rows.length < 20) {
    let query = supabase.from("customer_orders").select("*, customer_order_items(product_name,quantity,position)", { count: "exact" }).eq("pdv_id", pdvId);
    if (day) query = query.eq("pickup_date", day);
    if (status) query = query.eq("delivered", status === "history");
    const offset = page * 20 + rows.length;
    const { data, error, count } = await query.order("pickup_date", { ascending: false }).order("id", { ascending: false }).range(offset, page * 20 + 19);
    if (error) throw error;
    total = count ?? 0;
    if (!data?.length) break;
    rows = rows.concat(data.map(({ customer_order_items, ...order }) => ({ ...order, items: customer_order_items.sort((a, b) => a.position - b.position) })) as CustomerOrder[]);
    if (page * 20 + rows.length >= total) break;
  }
  return { rows, total };
}
export async function countDueCustomerOrders(pdvId: string) {
  const { error, data } = await supabase.rpc("count_due_customer_orders", { p_pdv_id: pdvId });
  if (error) throw error;
  return Number(data ?? 0);
}
export async function searchCustomerOrderContacts(pdvId: string, kind: CustomerOrderInput["order_kind"], search: string) {
  const { data, error } = await supabase.rpc("search_customer_order_contacts", { p_pdv_id: pdvId, p_order_kind: kind, p_search: search.trim() });
  if (error) throw error;
  return data ?? [];
}
export async function saveCustomerOrder(pdvId: string, input: CustomerOrderInput, id?: string) {
  const invalid = validateCustomerOrder(input);
  if (invalid) throw new Error(invalid);
  const { data, error } = await supabase.rpc("save_customer_order", { p_pdv_id: pdvId, p_order_id: id ?? null, p_input: { ...input, customer_name: input.customer_name.trim(), phone: input.phone.trim(), taken_by: input.taken_by.trim(), items: input.items.map((item) => ({ product_name: item.product_name.trim(), quantity: item.quantity })) } as Json });
  if (error) throw error;
  return data;
}
export async function markCustomerOrderHandedOver(pdvId: string, id: string) {
  const { data, error } = await supabase.from("customer_orders").update({ delivered: true }).eq("pdv_id", pdvId).eq("id", id).select("id").single();
  if (error) throw error;
  return data;
}
