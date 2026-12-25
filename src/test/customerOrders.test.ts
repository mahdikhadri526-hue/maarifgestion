import { describe, expect, it, vi } from "vitest";
vi.mock("@/integrations/supabase/client", () => ({ supabase: { from: vi.fn(), rpc: vi.fn() } }));
import { supabase } from "@/integrations/supabase/client";
import { canManageCustomerOrders, countDueCustomerOrders, customerOrderDay, customerOrderCountdown, isCustomerOrderDue, loadCustomerOrders, markCustomerOrderHandedOver, saveCustomerOrder, searchCustomerOrderContacts, validateCustomerOrder, type CustomerOrderInput } from "@/lib/customerOrders";
const valid = (): CustomerOrderInput => ({ fulfillment_method: "pickup", order_kind: "traiteur", pickup_date: "2026-12-25", pickup_time: "15:30", customer_name: "Client essai", phone: "0600000000", taken_by: "Samir", paid: false, delivered: false, items: [{ product_name: "Cake", quantity: 3 }, { product_name: "Tarte", quantity: 2 }] });
describe("Commandes clients et traiteurs", () => {
  it.each([
    ["2026-12-27", "Dans 2 jours"],
    ["2026-12-26", "Dans 1 jour"],
    ["2026-12-25", "Aujourd’hui"],
    ["2026-12-28", null],
    ["2026-12-24", null],
  ])("affiche le délai pour le %s", (pickup_date, expected) => {
    expect(customerOrderCountdown({ pickup_date, delivered: false }, "2026-12-25")).toBe(expected);
  });
  it("calcule les jours calendaires au changement d’année", () => {
    expect(customerOrderCountdown({ pickup_date: "2027-01-01", delivered: false }, "2026-12-30")).toBe("Dans 2 jours");
  });
  it("utilise le jour du Maroc même avant minuit UTC", () => {
    expect(customerOrderCountdown(valid(), customerOrderDay(new Date("2026-12-24T23:30:00Z")))).toBe("Aujourd’hui");
  });
  it("ne montre plus de délai après remise", () => {
    expect(customerOrderCountdown({ ...valid(), delivered: true }, "2026-12-25")).toBeNull();
  });
  it.each(["", undefined, null, "24:00", "12:60", "9:00"])("refuse une heure absente ou invalide : %s", (pickup_time) => {
    expect(validateCustomerOrder({ ...valid(), pickup_time })).toBe("Renseignez l’heure de récupération.");
  });
  it.each(["00:00", "23:59", "15:30:00"])("accepte l’heure %s", (pickup_time) => {
    expect(validateCustomerOrder({ ...valid(), pickup_time })).toBeNull();
  });
  it("enregistre l’heure choisie sans changer la date", async () => {
    vi.mocked(supabase.rpc).mockResolvedValue({ data: "order-test", error: null } as never);
    await saveCustomerOrder("pdv-test", valid());
    expect(supabase.rpc).toHaveBeenLastCalledWith("save_customer_order", expect.objectContaining({ p_input: expect.objectContaining({ pickup_date: "2026-12-25", pickup_time: "15:30" }) }));
  });
  it("charge le rappel calculé à 24 h pour le PDV sélectionné", async () => {
    vi.mocked(supabase.rpc).mockResolvedValue({ data: 3, error: null } as never);
    expect(await countDueCustomerOrders("pdv-test")).toBe(3);
    expect(supabase.rpc).toHaveBeenLastCalledWith("count_due_customer_orders", { p_pdv_id: "pdv-test" });
  });
  it("signale un échec du rappel", async () => {
    vi.mocked(supabase.rpc).mockResolvedValue({ data: null, error: new Error("Lecture refusée") } as never);
    await expect(countDueCustomerOrders("pdv-test")).rejects.toThrow("Lecture refusée");
  });
  it.each(["fulfillment_method", "order_kind", "pickup_date", "pickup_time", "customer_name", "phone", "taken_by"] as const)("ne lance aucune sauvegarde si %s est vide", async (key) => {
    vi.mocked(supabase.rpc).mockClear();
    await expect(saveCustomerOrder("pdv-test", { ...valid(), [key]: "" } as CustomerOrderInput)).rejects.toThrow();
    expect(supabase.rpc).not.toHaveBeenCalled();
  });
  it.each(["delivered", "paid"] as const)("refuse le statut %s manquant", (key) => expect(validateCustomerOrder({ ...valid(), [key]: undefined })).not.toBeNull());
  it("ne sauvegarde pas une ligne produit incomplète", async () => {
    vi.mocked(supabase.rpc).mockClear();
    await expect(saveCustomerOrder("pdv-test", { ...valid(), items: [{ product_name: "", quantity: 1 }] })).rejects.toThrow();
    expect(supabase.rpc).not.toHaveBeenCalled();
  });
  it.each(["client", "traiteur"] as const)("retrouve les noms et téléphones %s uniquement dans le PDV demandé", async (kind) => {
    const contact = { customer_name: "Client essai", phone: "0600000000" };
    vi.mocked(supabase.rpc).mockResolvedValue({ data: [contact], error: null } as never);
    expect(await searchCustomerOrderContacts("pdv-test", kind, " Client ")).toEqual([contact]);
    expect(supabase.rpc).toHaveBeenLastCalledWith("search_customer_order_contacts", { p_pdv_id: "pdv-test", p_order_kind: kind, p_search: "Client" });
  });
  it("signale un échec de lecture des clients", async () => {
    vi.mocked(supabase.rpc).mockResolvedValue({ data: null, error: new Error("Accès refusé") } as never);
    await expect(searchCustomerOrderContacts("pdv-test", "client", "")).rejects.toThrow("Accès refusé");
  });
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
