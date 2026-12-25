import { describe, expect, it, vi } from "vitest";
vi.mock("@/integrations/supabase/client", () => ({ supabase: { from: vi.fn() } }));
import { supabase } from "@/integrations/supabase/client";
import { canManageCustomerOrders, customerOrderDay, isCustomerOrderDue, loadCustomerOrders, markCustomerOrderHandedOver, validateCustomerOrder, type CustomerOrderInput } from "@/lib/customerOrders";
const valid = (): CustomerOrderInput => ({ fulfillment_method: "pickup", order_kind: "traiteur", pickup_date: "2026-12-25", customer_name: "Client essai", phone: "0600000000", taken_by: "Samir", paid: false, delivered: false, items: [{ product_name: "Cake", quantity: 3 }, { product_name: "Tarte", quantity: 2 }] });
describe("Commandes clients et traiteurs", () => {
  it("marque uniquement la remise de la commande ciblée sans changer le paiement ni les produits", async () => {
    const query = { update: vi.fn(), eq: vi.fn(), select: vi.fn(), single: vi.fn().mockResolvedValue({ data: { id: "order-test" }, error: null }) };
    query.update.mockReturnValue(query); query.eq.mockReturnValue(query); query.select.mockReturnValue(query);
    vi.mocked(supabase.from).mockReturnValue(query as never);
    await markCustomerOrderHandedOver("pdv-test", "order-test");
    expect(query.update).toHaveBeenCalledWith({ delivered: true });
    expect(query.eq.mock.calls).toEqual([["pdv_id", "pdv-test"], ["id", "order-test"]]);
    expect(query.single).toHaveBeenCalledOnce();
  });
  it("signale un refus de remise au lieu d’annoncer un succès", async () => {
    const error = new Error("Accès refusé");
    const query = { update: vi.fn(), eq: vi.fn(), select: vi.fn(), single: vi.fn().mockResolvedValue({ data: null, error }) };
    query.update.mockReturnValue(query); query.eq.mockReturnValue(query); query.select.mockReturnValue(query);
    vi.mocked(supabase.from).mockReturnValue(query as never);
    await expect(markCustomerOrderHandedOver("pdv-test", "order-test")).rejects.toThrow("Accès refusé");
  });
  it.each([["current", false], ["history", true]] as const)("sélectionne les commandes %s selon leur remise, sans filtrer le paiement", async (status, delivered) => {
    const query = { select: vi.fn(), eq: vi.fn(), order: vi.fn(), range: vi.fn().mockResolvedValue({ data: [], count: 0, error: null }) };
    query.select.mockReturnValue(query); query.eq.mockReturnValue(query); query.order.mockReturnValue(query);
    vi.mocked(supabase.from).mockReturnValue(query as never);
    await loadCustomerOrders("pdv-test", 0, "", status);
    expect(query.eq.mock.calls).toEqual([["pdv_id", "pdv-test"], ["delivered", delivered]]);
  });
  it.each(["delivery", "pickup"] as const)("enregistre le mode %s sans modifier les statuts", (fulfillment_method) => { const order = { ...valid(), fulfillment_method }; expect(validateCustomerOrder(order)).toBeNull(); expect(order.delivered).toBe(false); expect(order.paid).toBe(false); expect(isCustomerOrderDue(order, "2026-12-25")).toBe(true); });
  it("exige le choix du mode", () => expect(validateCustomerOrder({ ...valid(), fulfillment_method: "" })).not.toBeNull());
  it("accepte une commande complète avec plusieurs produits", () => expect(validateCustomerOrder(valid())).toBeNull());
  it.each(["customer_name", "phone", "taken_by"] as const)("exige %s", (key) => expect(validateCustomerOrder({ ...valid(), [key]: " " })).not.toBeNull());
  it("exige la date de récupération", () => expect(validateCustomerOrder({ ...valid(), pickup_date: "" })).not.toBeNull());
  it("refuse une date inexistante", () => expect(validateCustomerOrder({ ...valid(), pickup_date: "2026-02-30" })).not.toBeNull());
  it("exige un produit", () => expect(validateCustomerOrder({ ...valid(), items: [] })).not.toBeNull());
  it("exige le nom de chaque produit", () => expect(validateCustomerOrder({ ...valid(), items: [{ product_name: " ", quantity: 1 }] })).not.toBeNull());
  it.each([0, -1, Infinity, NaN])("refuse une quantité %s", (quantity) => expect(validateCustomerOrder({ ...valid(), items: [{ product_name: "Cake", quantity }] })).not.toBeNull());
  it("alerte le jour de récupération", () => expect(isCustomerOrderDue(valid(), "2026-12-25")).toBe(true));
  it("n’alerte pas avant ou après", () => { expect(isCustomerOrderDue(valid(), "2026-12-24")).toBe(false); expect(isCustomerOrderDue(valid(), "2026-12-26")).toBe(false); });
  it("n’alerte plus après livraison", () => expect(isCustomerOrderDue({ ...valid(), delivered: true }, "2026-12-25")).toBe(false));
  it("le paiement ne supprime pas l’alerte de récupération", () => expect(isCustomerOrderDue(Object.assign(valid(), { paid: true }), "2026-12-25")).toBe(true));
  it("suit le jour du PDV au passage de minuit", () => expect(customerOrderDay(new Date("2026-12-24T23:30:00Z"))).toBe("2026-12-25"));
  it("la consultation seule ne permet pas de saisir", () => { expect(canManageCustomerOrders("viewer")).toBe(false); expect(canManageCustomerOrders(null)).toBe(false); });
  it.each(["admin", "regional_admin", "manager", "operator"] as const)("permet la saisie au rôle %s dans son PDV", (role) => expect(canManageCustomerOrders(role)).toBe(true));
});
