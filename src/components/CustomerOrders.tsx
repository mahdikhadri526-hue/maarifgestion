import { DashboardAlertDetails } from "@/components/DashboardAlertDetails";
import { useEffect, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useSearchParams } from "react-router-dom";
import { CalendarDays, Plus, BellRing, Pencil, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { useAuth } from "@/contexts/AuthContext";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { customerOrderDay, customerOrderCountdown, canManageCustomerOrders, countDueCustomerOrders, loadCustomerOrders, searchCustomerOrderContacts, saveCustomerOrder, markCustomerOrderHandedOver, validateCustomerOrder, type CustomerOrderInput, type CustomerOrder } from "@/lib/customerOrders";
import { formatDateFR } from "@/lib/utils";

export function CustomerOrdersAlert({ onOpen }: { onOpen: () => void }) {
  const { pdvId, user } = useAuth();
  const query = useQuery({ queryKey: ["customer-orders-due", user?.id, pdvId], enabled: !!pdvId && !!user, queryFn: () => countDueCustomerOrders(pdvId!), refetchInterval: 60000 });
  if (query.isError) return <DashboardAlertDetails title="Impossible de vérifier les commandes à remettre"><p className="mt-4 text-sm text-destructive">Impossible de vérifier les commandes à remettre. <Button variant="link" onClick={() => void query.refetch()}>Réessayer</Button></p></DashboardAlertDetails>;
  if (!query.data) return null;
  return <DashboardAlertDetails title={`Commandes à remettre — rappel 24 h avant (${query.data})`}><div className="mt-4 flex flex-wrap items-center gap-3 rounded-xl border border-primary/30 bg-primary/10 p-4">
    <BellRing className="h-5 w-5 shrink-0 text-primary" /><div className="flex-1"><p className="font-semibold">Commandes à remettre — rappel 24 h avant</p><p className="text-sm">{query.data} commande{query.data > 1 ? "s" : ""} à remettre dans les prochaines 24 heures ou déjà en attente de remise</p></div>
    <Button size="sm" onClick={() => onOpen()}>Voir les commandes</Button>
  </div></DashboardAlertDetails>;
}
const emptyOrder = (): CustomerOrderInput => ({ fulfillment_method: "", order_kind: "client", pickup_date: customerOrderDay(), pickup_time: "", customer_name: "", phone: "", taken_by: "", delivered: false, paid: false, items: [{ product_name: "", quantity: 1 }] });
export function CustomerOrders() {
  const { pdvId, user, role } = useAuth();
  const canEdit = canManageCustomerOrders(role);
  const [today, setToday] = useState(() => customerOrderDay());
  useEffect(() => {
    const refreshDay = () => setToday(customerOrderDay());
    const timer = window.setInterval(refreshDay, 60000);
    window.addEventListener("focus", refreshDay);
    return () => { window.clearInterval(timer); window.removeEventListener("focus", refreshDay); };
  }, []);
  const client = useQueryClient();
  const [params, setParams] = useSearchParams();
  const page = Math.max(0, Number(params.get("customer_order_page")) || 0);
  const status = params.get("customer_order_status") === "history" ? "history" : "current";
  const showOrders = params.get("customer_orders_visible") === status;
  const changeParams = (values: Record<string, string>) => setParams((previous) => { const next = new URLSearchParams(previous); Object.entries(values).forEach(([key, value]) => value ? next.set(key, value) : next.delete(key)); return next; });
  const [form, setForm] = useState<CustomerOrderInput | null>(null);
  const [editingId, setEditingId] = useState<string>();
  const [contactsOpen, setContactsOpen] = useState(false);
  const [contactSearch, setContactSearch] = useState("");
  useEffect(() => { const timer = setTimeout(() => setContactSearch(form?.customer_name ?? ""), 200); return () => clearTimeout(timer); }, [form?.customer_name]);
  useEffect(() => { setContactsOpen(false); }, [pdvId, form?.order_kind, !!form]);
  const contacts = useQuery({ queryKey: ["customer-order-contacts", user?.id, pdvId, form?.order_kind, contactSearch], enabled: !!pdvId && !!user && !!form && contactsOpen, queryFn: () => searchCustomerOrderContacts(pdvId!, form!.order_kind, contactSearch) });
  const query = useQuery({ queryKey: ["customer-orders", user?.id, pdvId, page, status], enabled: !!pdvId && !!user && showOrders, queryFn: () => loadCustomerOrders(pdvId!, page, "", status) });
  const mutation = useMutation({ mutationFn: () => saveCustomerOrder(pdvId!, form!, editingId), onSuccess: async () => { setForm(null); setEditingId(undefined); await Promise.all([client.invalidateQueries({ queryKey: ["customer-orders"] }), client.invalidateQueries({ queryKey: ["customer-orders-due"] }), client.invalidateQueries({ queryKey: ["customer-order-contacts"] })]); toast.success("Commande enregistrée"); }, onError: (error: Error) => toast.error(error.message) });
  const handover = useMutation({ mutationFn: (order: CustomerOrder) => markCustomerOrderHandedOver(pdvId!, order.id), onSuccess: async (_, order) => { if (editingId === order.id) { setForm(null); setEditingId(undefined); } await Promise.all([client.invalidateQueries({ queryKey: ["customer-orders"] }), client.invalidateQueries({ queryKey: ["customer-orders-due"] })]); toast.success(order.fulfillment_method === "delivery" ? "Commande livrée" : "Commande récupérée"); }, onError: (error: Error) => toast.error(error.message) });
  const edit = (order: CustomerOrder) => { setEditingId(order.id); setForm({ ...order, items: order.items.map((item) => ({ ...item })) }); };
  const patch = (values: Partial<CustomerOrderInput>) => setForm((current) => current && ({ ...current, ...values }));
  if (!pdvId) return <p>Sélectionnez un PDV pour consulter les commandes.</p>;
  return <div className="space-y-4">
    {canEdit && !form && <div><Button onClick={() => { setEditingId(undefined); setForm(emptyOrder()); }}><Plus className="h-4 w-4" />Nouvelle commande</Button></div>}
    <Tabs value={status} onValueChange={(value) => { changeParams({ customer_order_status: value, customer_order_page: "", customer_orders_visible: "" }); setForm(null); setEditingId(undefined); }}>
      <TabsList className="h-auto flex flex-wrap justify-start"><TabsTrigger value="current">Commandes en cours</TabsTrigger><TabsTrigger value="history">Historique des commandes</TabsTrigger></TabsList>
    </Tabs>
    <Button variant="outline" aria-expanded={showOrders} aria-controls="customer-orders-list" onClick={() => changeParams({ customer_orders_visible: showOrders ? "" : status })}>{showOrders ? "Masquer" : "Afficher"}</Button>
    {form && canEdit && <form aria-label="Saisie de commande" className="rounded-xl border bg-card p-4 space-y-4" onSubmit={(e) => { e.preventDefault(); const invalid = validateCustomerOrder(form); if (invalid) toast.error(invalid); else mutation.mutate(); }}>
      <h2 className="font-semibold">{editingId ? "Modifier la commande" : "Nouvelle commande"}</h2>
      <fieldset disabled={mutation.isPending} className="space-y-4">
        <div className="grid gap-3 sm:grid-cols-2">
          <div className="space-y-1"><Label>Type de commande</Label><Select value={form.order_kind} onValueChange={(value: "client" | "traiteur") => patch({ order_kind: value })}><SelectTrigger aria-label="Type de commande"><SelectValue /></SelectTrigger><SelectContent><SelectItem value="client">Client</SelectItem><SelectItem value="traiteur">Traiteur</SelectItem></SelectContent></Select></div>
          <div className="space-y-1" onBlur={(e) => { if (!e.currentTarget.contains(e.relatedTarget as Node)) setContactsOpen(false); }}>
            <Label htmlFor="customer-name">Nom du client</Label><Input id="customer-name" required maxLength={120} autoComplete="off" aria-expanded={contactsOpen} aria-controls={contactsOpen ? "order-contacts" : undefined} value={form.customer_name} onFocus={() => setContactsOpen(true)} onClick={() => setContactsOpen(true)} onKeyDown={(e) => { if (e.key === "Escape") setContactsOpen(false); }} onChange={(e) => { patch({ customer_name: e.target.value }); setContactsOpen(true); }} />
            {contactsOpen && <div id="order-contacts" className="max-h-48 overflow-y-auto rounded-md border bg-popover p-1">
              {contacts.isPending ? <p className="p-2 text-sm text-muted-foreground">Chargement des noms…</p> : contacts.isError ? <p className="p-2 text-sm text-destructive">Impossible de charger les noms. <Button type="button" variant="link" onClick={() => void contacts.refetch()}>Réessayer</Button></p> : contacts.data?.length ? <ul aria-label="Clients et traiteurs enregistrés">{contacts.data.map((contact) => <li key={JSON.stringify([contact.customer_name, contact.phone])}><Button type="button" variant="ghost" className="h-auto w-full justify-start whitespace-normal text-left" onClick={() => { patch({ customer_name: contact.customer_name, phone: contact.phone }); setContactsOpen(false); }}><span>{contact.customer_name} · {contact.phone}</span></Button></li>)}</ul> : <p className="p-2 text-sm text-muted-foreground">Aucun nom enregistré correspondant. Vous pouvez saisir un nouveau client.</p>}
            </div>}
          </div>
          <div className="space-y-1"><Label>Livraison ou récupération sur place</Label><Select value={form.fulfillment_method ?? ""} onValueChange={(value: "delivery" | "pickup") => patch({ fulfillment_method: value })}><SelectTrigger aria-label="Livraison ou récupération sur place"><SelectValue placeholder="Choisir le mode" /></SelectTrigger><SelectContent><SelectItem value="delivery">Livraison</SelectItem><SelectItem value="pickup">Récupération sur place</SelectItem></SelectContent></Select></div>
          <div className="space-y-1"><Label htmlFor="pickup-date">Date de récupération</Label><Input id="pickup-date" type="date" required value={form.pickup_date} onChange={(e) => patch({ pickup_date: e.target.value })} /></div>
          <div className="space-y-1"><Label htmlFor="pickup-time">Heure de récupération</Label><Input id="pickup-time" type="time" required value={form.pickup_time?.slice(0, 5) ?? ""} onChange={(e) => patch({ pickup_time: e.target.value })} /></div>
          <div className="space-y-1"><Label htmlFor="taken-by">Personne qui a pris la commande</Label><Input id="taken-by" required maxLength={120} value={form.taken_by} onChange={(e) => patch({ taken_by: e.target.value })} /></div>
          <div className="space-y-1"><Label htmlFor="customer-phone">Numéro de téléphone</Label><Input id="customer-phone" type="tel" required maxLength={40} value={form.phone} onChange={(e) => patch({ phone: e.target.value })} /></div>
        </div>
        <div className="space-y-2"><h3 className="text-sm font-semibold">Produits et nombres</h3>{form.items.map((item, index) => <div key={index} className="flex items-end gap-2">
          <div className="min-w-0 flex-1 space-y-1"><Label htmlFor={`order-product-${index}`}>Produit {index + 1}</Label><Input id={`order-product-${index}`} required maxLength={160} value={item.product_name} onChange={(e) => patch({ items: form.items.map((row, i) => i === index ? { ...row, product_name: e.target.value } : row) })} /></div>
          <div className="w-24 space-y-1"><Label htmlFor={`order-quantity-${index}`}>Nombre {index + 1}</Label><Input id={`order-quantity-${index}`} type="number" min="0.001" max="1000000" step="any" required value={item.quantity || ""} onChange={(e) => patch({ items: form.items.map((row, i) => i === index ? { ...row, quantity: Number(e.target.value) } : row) })} /></div>
          <Button type="button" variant="outline" size="icon" aria-label={`Retirer le produit ${index + 1}`} disabled={form.items.length === 1} onClick={() => patch({ items: form.items.filter((_, i) => i !== index) })}><Trash2 className="h-4 w-4" /></Button>
        </div>)}<Button type="button" variant="outline" disabled={form.items.length >= 100} onClick={() => patch({ items: [...form.items, { product_name: "", quantity: 1 }] })}><Plus className="h-4 w-4" />Ajouter un produit</Button></div>
        <div className="grid gap-3 sm:grid-cols-2"><div className="space-y-1"><Label>Payé</Label><Select value={String(form.paid)} onValueChange={(value) => patch({ paid: value === "true" })}><SelectTrigger aria-label="Payé"><SelectValue /></SelectTrigger><SelectContent><SelectItem value="false">Non, pas encore payé</SelectItem><SelectItem value="true">Oui, payé</SelectItem></SelectContent></Select></div></div>
        {validateCustomerOrder(form) && <p className="text-sm text-muted-foreground">Toutes les cases doivent être remplies. {validateCustomerOrder(form)}</p>}
        <div className="flex gap-2"><Button type="submit" disabled={mutation.isPending || !!validateCustomerOrder(form)}>{mutation.isPending ? "Enregistrement…" : "Enregistrer la commande"}</Button><Button type="button" variant="outline" onClick={() => setForm(null)}>Annuler</Button></div>
      </fieldset>
    </form>}
    {showOrders && <div id="customer-orders-list">{query.isPending ? <p className="text-muted-foreground">Chargement des commandes…</p> : query.isError ? <div role="alert" className="text-destructive">Impossible de charger les commandes. <Button variant="outline" onClick={() => void query.refetch()}>Réessayer</Button></div> : <>
      <p className="text-sm text-muted-foreground">{query.data.total} commande{query.data.total > 1 ? "s" : ""}</p>
      {!query.data.rows.length && <p className="rounded-xl border bg-card p-6 text-center text-muted-foreground">{status === "history" ? "Aucune commande dans l’historique." : "Aucune commande en cours."}</p>}
      <div className="grid gap-3 lg:grid-cols-2">{query.data.rows.map((order) => <article aria-label={`Commande de ${order.customer_name}`} key={order.id} className="rounded-xl border bg-card p-4 space-y-3">
        <div className="flex items-start justify-between gap-2"><div><h2 className="font-semibold">{order.customer_name}</h2><p className="text-sm text-muted-foreground">{order.order_kind === "traiteur" ? "Traiteur" : "Client"} · {order.phone}</p></div>{canEdit && <Button variant="outline" size="sm" onClick={() => edit(order)} aria-label={`Modifier la commande de ${order.customer_name}`}><Pencil className="h-4 w-4" />Modifier</Button>}</div>
        <p className="flex items-center gap-2 text-sm"><CalendarDays className="h-4 w-4 text-primary" />{order.fulfillment_method === "delivery" ? "Livraison" : "Récupération"} : {formatDateFR(order.pickup_date)}{order.pickup_time ? ` à ${order.pickup_time.slice(0, 5)}` : " · Heure non renseignée"}</p>
        {customerOrderCountdown(order, today) && <p className="text-sm font-bold text-destructive">{customerOrderCountdown(order, today)}</p>}
        <p className="text-sm font-medium text-primary">{order.fulfillment_method === "delivery" ? "Livraison" : order.fulfillment_method === "pickup" ? "Récupération sur place" : "Mode de remise non renseigné"}</p>
        <ul className="divide-y rounded-lg border px-3">{order.items.map((item, i) => <li key={i} className="flex justify-between gap-2 py-2 text-sm"><span>{item.product_name}</span><strong>× {item.quantity}</strong></li>)}</ul>
        <div className="flex flex-wrap gap-2 text-xs"><span className={`rounded-full px-2 py-1 ${order.delivered ? "bg-success/10 text-success" : "bg-muted text-foreground"}`}>{order.fulfillment_method === "pickup" ? (order.delivered ? "Récupéré" : "Non récupéré") : (order.delivered ? "Livré" : "Non livré")}</span><span className={`rounded-full px-2 py-1 ${order.paid ? "bg-success/10 text-success" : "bg-destructive/10 text-destructive"}`}>{order.paid ? "Payé" : "Pas encore payé"}</span></div>
        <p className="text-sm text-muted-foreground">Commande prise par : <span className="font-medium text-foreground">{order.taken_by}</span></p>
        {canEdit && status === "current" && !order.delivered && <Button disabled={handover.isPending || mutation.isPending} onClick={() => handover.mutate(order)}>{handover.isPending && handover.variables?.id === order.id ? "Enregistrement…" : order.fulfillment_method === "delivery" ? "Marquer comme livrée" : "Marquer comme récupérée"}</Button>}
      </article>)}</div>
      <div className="flex items-center justify-between gap-2"><Button variant="outline" disabled={page === 0} onClick={() => changeParams({ customer_order_page: String(page - 1) })}>Précédent</Button><span className="text-sm">Page {page + 1}</span><Button variant="outline" disabled={(page + 1) * 20 >= query.data.total} onClick={() => changeParams({ customer_order_page: String(page + 1) })}>Suivant</Button></div>
    </>}</div>}
  </div>;
}
