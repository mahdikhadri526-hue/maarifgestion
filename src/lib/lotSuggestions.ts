import { supabase } from "@/lib/db";

/**
 * Lots proposés pour un ingrédient dans les autocontrôles.
 *
 * Règle : d'abord les lots encore en stock, du plus ancien au plus récent
 * (règle FIFO), puis complétés par les derniers lots reçus pour toujours en
 * proposer jusqu'à `limit`. Un lot épuisé n'écarte donc pas un lot disponible,
 * et un ingrédient sans aucun lot enregistré renvoie une liste vide.
 */
export async function fetchLotChoicesForProduct(
  productId: string,
  limit = 3,
): Promise<string[]> {
  const out: string[] = [];
  const push = (value: unknown) => {
    const lot = String(value ?? "").trim();
    if (lot && !out.includes(lot)) out.push(lot);
  };

  const { data: inStock } = await supabase
    .from("lot_entries")
    .select("lot_number, expiry_date, entry_date")
    .eq("product_id", productId)
    .gt("remaining_quantity", 0)
    .order("expiry_date", { ascending: true })
    .order("entry_date", { ascending: true });
  for (const row of inStock ?? []) {
    if (out.length >= limit) break;
    push(row.lot_number);
  }

  if (out.length < limit) {
    const { data: recent } = await supabase
      .from("lot_entries")
      .select("lot_number, entry_date, created_at")
      .eq("product_id", productId)
      .order("entry_date", { ascending: false })
      .order("created_at", { ascending: false })
      .limit(50);
    for (const row of recent ?? []) {
      if (out.length >= limit) break;
      push(row.lot_number);
    }
  }

  return out.slice(0, limit);
}
