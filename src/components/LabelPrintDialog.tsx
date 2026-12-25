import { useEffect, useRef, useState } from "react";
import { format } from "date-fns";
import { LabelLayoutPanel, LabelPreview } from "@/components/LabelLayoutPanel";
import { defaultLabelLayout, loadLabelLayout, type LabelLayout } from "@/lib/labelLayout";
import { Cable, Image as ImageIcon, Wifi, Loader2, Lock, Plus, Printer, Save, Settings, Trash2, Unplug } from "lucide-react";
import { supabase } from "@/lib/db";
import { fetchAllRows } from "@/lib/supabasePaginate";
import { getAutocontrols, type AutocontrolEntry } from "@/lib/autocontrolData";
import { useAuth } from "@/contexts/AuthContext";
import { canDisplayAdminTable } from "@/lib/adminTableVisibility";
import { addLabelCategory, loadLabelCategories, type LabelCategory, deleteLabelProduct, loadLabelProducts, saveLabelProduct, labelProductFields, labelProductFieldsForPreparation, type LabelProduct, isMiseEnPlaceCategory, isTartesCategory, labelLayoutProductKey, dlcFromShelfLife, labelProductPhoto } from "@/lib/labelProducts";
import { connectQz, disconnectQz, isAndroidDevice, isQzConnected, printQzLabel, qzConnectionError, QZ_PC_HOST, QZ_SECURE_PORT } from "@/lib/qzPrinting";
import { clearAndroidLabelPrint, defaultIdprtPrintSettings, IDPRT_ROTATIONS, loadIdprtPrintSettings, normalizeIdprtPrintSettings, printLabelsWithAndroid, saveIdprtPrintSettings, type IdprtPrintSettings } from "@/lib/androidLabelPrinting";
import { declaredAllergens, defaultLabelTemplate, labelProduction, labelTraceCode, validateLabel, type LabelFields, type LabelMode } from "@/lib/labelPrinting";
import { labelButtonPhoto } from "@/lib/labelButtonPhotos";
import { checkKioskPin } from "@/lib/kioskPin";
import { useOperators } from "@/lib/roster";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { toast } from "sonner";

type Product = { id: string; name: string; notes: string | null };
type Recipe = { id: string; finished_product_id: string };
type Ingredient = { product_id: string; category: string; notes: string | null };
type Props = {
  embedded?: boolean;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  products: Product[];
  recipes: Recipe[];
  stockMap: Map<string, { name: string; category: string }>;
};
const emptyFields = (): LabelFields => ({ nom: "", production: format(new Date(), "yyyy-MM-dd"), dlc: "", lot: "", ingredients: "", allergenes: "", lignes: "" });
const canChooseProductionDate = (name: string) => ["cake marbre", "cake citron", "pain de savoie"].includes(name.normalize("NFD").replace(/[\u0300-\u036f]/g, "").trim().toLowerCase().replace(/\s+/g, " "));

export function LabelPrintDialog({ open, onOpenChange, products, recipes, stockMap, embedded = false }: Props) {
  const { pdvId, user, hasAdminRole, can } = useAuth();
  const canManage = canDisplayAdminTable(user?.email, hasAdminRole) && can("edit_recipes");
  const [savedProducts, setSavedProducts] = useState<LabelProduct[]>([]);
  const [categories, setCategories] = useState<LabelCategory[]>([]);
  const [categoryFilter, setCategoryFilter] = useState("");
  const [shelfLife, setShelfLife] = useState("");

  const [productCategory, setProductCategory] = useState("Tartes");
  const [photo, setPhoto] = useState<string | null>(null);
  const usesShelfLife = isMiseEnPlaceCategory(productCategory);
  const shelfLifeNumber = usesShelfLife && shelfLife.trim() !== "" && Number.isInteger(Number(shelfLife)) && Number(shelfLife) >= 0 ? Number(shelfLife) : null;
  const [newCategoryName, setNewCategoryName] = useState("");
  const [showSettings, setShowSettings] = useState(false);
  const [settingsUnlocked, setSettingsUnlocked] = useState(false);
  const [askSettingsCode, setAskSettingsCode] = useState(false);
  const [settingsCode, setSettingsCode] = useState("");
  const [checkingCode, setCheckingCode] = useState(false);
  const [settingsCodeError, setSettingsCodeError] = useState("");
  const [catalogLoading, setCatalogLoading] = useState(false);
  const [catalogError, setCatalogError] = useState("");
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [productId, setProductId] = useState("");
  const [productDirty, setProductDirty] = useState(false);
  const [fields, setFields] = useState<LabelFields>(emptyFields);
  const [entries, setEntries] = useState<AutocontrolEntry[]>([]);
  const [entryId, setEntryId] = useState("none");
  const [quantities, setQuantities] = useState<Record<string, string>>({});
  const [productionDates, setProductionDates] = useState<Record<string, string>>({});
  const [printers, setPrinters] = useState<string[]>([]);
  const [printer, setPrinter] = useState("");
  const [connected, setConnected] = useState(isQzConnected);
  const [android] = useState(isAndroidDevice);
  const [busy, setBusy] = useState(false);
  const [connecting, setConnecting] = useState(false);
  const [loading, setLoading] = useState(false);
  const [loadError, setLoadError] = useState("");
  const [mode, setMode] = useState<LabelMode>("html");
  const [htmlTemplate, setHtmlTemplate] = useState(defaultLabelTemplate);
  const [dplTemplate, setDplTemplate] = useState("");
  const [layout, setLayout] = useState<LabelLayout>(defaultLabelLayout);
  const [loadedLayoutKey, setLoadedLayoutKey] = useState("");
  const [layoutError, setLayoutError] = useState("");
  const generation = useRef(0);
  const autoConnectKey = useRef("");
  const canReadProduction = can("view_autocontrol");
  const operators = useOperators();
  const [collaborator, setCollaborator] = useState("");
  const hasCollaborator = !!collaborator.trim();
  const collaboratorRequiredMessage = "Sélectionnez un collaborateur du PDV pour pouvoir imprimer.";
  const [prepTime, setPrepTime] = useState(() => format(new Date(), "HH:mm"));
  const [idprtSettings, setIdprtSettings] = useState<IdprtPrintSettings>(defaultIdprtPrintSettings);
  const [idprtScaleInput, setIdprtScaleInput] = useState(String(defaultIdprtPrintSettings.scale));
  const [savingIdprt, setSavingIdprt] = useState(false);
  const baseFields: LabelFields = collaborator ? { ...fields, tracabilite: labelTraceCode(collaborator) } : fields;
  const activeSavedProduct = productId.startsWith("label:") ? savedProducts.find(row => `label:${row.id}` === productId) : undefined;
  // Tartes and Mise en place: each saved product has its own layout; other categories stay shared.
  const layoutProductKey = labelLayoutProductKey(activeSavedProduct, productCategory);
  const requestedLayoutKey = JSON.stringify([open, pdvId, user?.id, productCategory, layoutProductKey]);
  const layoutReady = !!pdvId && loadedLayoutKey === requestedLayoutKey;
  const layoutSaveBlocked = (isTartesCategory(productCategory) || usesShelfLife) && !layoutProductKey ? "Choisissez ou enregistrez d’abord un produit : ses réglages lui sont propres." : undefined;
  const printableFields: LabelFields = usesShelfLife ? { ...baseFields, preparation: true, collaborateur: collaborator, heure: prepTime } : baseFields;

  useEffect(() => {
    generation.current += 1;
    setProductionDates({});
    setShowSettings(false); setSettingsUnlocked(false); setAskSettingsCode(false); setSettingsCode(""); setSettingsCodeError("");
    setProductId(""); setProductDirty(false); setFields(emptyFields()); setEntries([]); setEntryId("none"); setQuantities({}); setLoadError(""); setLoading(false); setConfirmDelete(false); setCollaborator(""); setPrepTime(format(new Date(), "HH:mm")); setCategoryFilter(""); setProductCategory("Tartes"); setNewCategoryName(""); setShelfLife(""); setPhoto(null);
    if (!open) return;
    const timer = window.setInterval(() => setConnected(isQzConnected()), 1000);
    return () => { window.clearInterval(timer); clearAndroidLabelPrint(); };
  }, [open, pdvId, user?.id]);

  useEffect(() => {
    let active = true;
    setIdprtSettings(defaultIdprtPrintSettings);
    setIdprtScaleInput(String(defaultIdprtPrintSettings.scale));
    if (!open || !pdvId) return;
    loadIdprtPrintSettings(pdvId)
      .then(saved => { if (active) { setIdprtSettings(saved); setIdprtScaleInput(String(saved.scale)); } })
      .catch(() => { if (active) { setIdprtSettings(defaultIdprtPrintSettings); setIdprtScaleInput(String(defaultIdprtPrintSettings.scale)); } });
    return () => { active = false; };
  }, [open, pdvId]);

  useEffect(() => {
    const key = `${pdvId ?? ""}:${user?.id ?? ""}`;
    if (!open) { autoConnectKey.current = ""; return; }
    if (autoConnectKey.current === key) return;
    autoConnectKey.current = key;
    void connect(true);
  }, [open, pdvId, user?.id]);

  useEffect(() => {
    let active = true;
    setSavedProducts([]); setCategories([]); setCatalogError("");
    if (!open || !pdvId) return;
    setCatalogLoading(true);
    Promise.all([loadLabelProducts(pdvId), loadLabelCategories(pdvId)]).then(([rows, groups]) => {
      if (active) {
        const sortedCategories = groups.sort((a, b) => a.name.localeCompare(b.name, "fr"));
        setSavedProducts(rows.sort((a, b) => a.name.localeCompare(b.name, "fr")));
        setCategories(sortedCategories);
        setCategoryFilter(current => current && sortedCategories.some(row => row.name === current) ? current : (sortedCategories[0]?.name ?? ""));
      }
    }).catch(error => {
      if (active) setCatalogError(error instanceof Error ? error.message : "Impossible de charger vos produits d’étiquette.");
    }).finally(() => { if (active) setCatalogLoading(false); });
    return () => { active = false; };
  }, [open, pdvId, user?.id]);

  useEffect(() => {
    setLoadedLayoutKey("");
    setLayoutError("");
    if (!open || !pdvId) return;
    let active = true;
    loadLabelLayout(pdvId, productCategory || undefined, layoutProductKey).then(saved => {
      if (active) { setLayout(saved); setLoadedLayoutKey(requestedLayoutKey); }
    }).catch(error => {
      if (active) setLayoutError(error instanceof Error ? error.message : String(error));
    });
    return () => { active = false; };
  }, [open, pdvId, user?.id, productCategory, layoutProductKey, requestedLayoutKey]);

  async function testPrint() {
    if (!layoutReady) { toast.error("Attendez le chargement des réglages avant d’imprimer."); return; }
    if (!hasCollaborator) { toast.error("Impression refusée", { description: collaboratorRequiredMessage }); return; }
    setBusy(true);
    try {
      const sample = invalid ? { nom: fields.nom || "Test étiquette", production: format(new Date(), "yyyy-MM-dd"), dlc: format(new Date(), "yyyy-MM-dd"), lot: fields.lot || "TEST", ingredients: fields.ingredients, allergenes: fields.allergenes, lignes: fields.lignes, tracabilite: printableFields.tracabilite ?? "", ...(usesShelfLife ? { preparation: true, collaborateur: collaborator, heure: prepTime } : {}) } : printableFields;
      await printQzLabel(await ensurePrinter(), sample, 1, template, mode, layout);
      toast.success("Étiquette de test envoyée");
    } catch (error) {
      setConnected(isQzConnected());
      toast.error("Test non envoyé", { description: printError(error) });
    } finally { setBusy(false); }
  }

  async function selectProduct(id: string) {
    const current = ++generation.current;
    const saved = savedProducts.find(row => `label:${row.id}` === id);
    if (saved) {
      setProductId(id); setProductDirty(false); setProductCategory(saved.category || "Tartes"); setShelfLife(saved.shelf_life_days == null ? "" : String(saved.shelf_life_days)); setPhoto(saved.photo ?? null); setFields(labelProductFieldsForPreparation(saved, productionDates[saved.id] ?? format(new Date(), "yyyy-MM-dd"))); setEntryId("none"); setEntries([]); setLoadError(""); setLoading(false);
      return;
    }
    const product = products.find(row => row.id === id);
    const recipe = recipes.find(row => row.finished_product_id === id);
    if (!product) return;
    setProductId(id); setProductDirty(false); setEntryId("none"); setEntries([]); setLoadError(""); setLoading(true);
    setFields({ ...emptyFields(), nom: product.name, allergenes: declaredAllergens(product.notes) });
    try {
      const [ingredients, productions] = await Promise.all([
        recipe ? fetchAllRows<Ingredient>(() => supabase.from("recipe_ingredients").select("id, product_id, category, notes").eq("recipe_id", recipe.id)) : Promise.resolve([]),
        canReadProduction ? getAutocontrols() : Promise.resolve([]),
      ]);
      if (generation.current !== current) return;
      const names = ingredients.filter(row => (stockMap.get(row.product_id)?.category ?? row.category) !== "emballage").map(row => row.notes?.trim() || stockMap.get(row.product_id)?.name || (row.product_id.startsWith("custom:") ? row.product_id.slice(7).replace(/-/g, " ") : ""));
      if (names.some(name => !name)) throw new Error("Un ingrédient n’a pas de nom identifiable ; vérifiez la recette.");
      setFields(previous => ({ ...previous, ingredients: [...new Set(names)].join(", ") }));
      // Conservative exact matching: never associate another product's production lot.
      setEntries(productions.filter(row => row.article.trim().toLocaleLowerCase("fr") === product.name.trim().toLocaleLowerCase("fr")));
    } catch (error) {
      if (generation.current === current) setLoadError(error instanceof Error ? error.message : "Chargement impossible.");
    } finally {
      if (generation.current === current) setLoading(false);
    }
  }

  function newProduct() {
    generation.current += 1; setPhoto(null);
    setProductCategory(categoryFilter || categories.find(row => row.name === "Tartes")?.name || categories[0]?.name || "");
    setProductId("new"); setProductDirty(false); setFields(emptyFields()); setEntryId("none"); setEntries([]); setLoadError(""); setLoading(false);
  }

  function toggleSettings() {
    if (showSettings) { setShowSettings(false); return; }
    if (settingsUnlocked) { setShowSettings(true); return; }
    setSettingsCode(""); setSettingsCodeError(""); setAskSettingsCode(v => !v);
  }

  /** Settings stay hidden until the code is confirmed by the database; the code is asked again at each opening of the window. */
  async function unlockSettings() {
    if (!settingsCode.trim() || checkingCode) return;
    setCheckingCode(true);
    try {
      if (await checkKioskPin(settingsCode.trim())) { setSettingsUnlocked(true); setAskSettingsCode(false); setShowSettings(true); setSettingsCodeError(""); }
      else setSettingsCodeError("Code incorrect. Les paramètres restent masqués.");
    } finally { setSettingsCode(""); setCheckingCode(false); }
  }

  async function saveProduct(showSuccess = true): Promise<boolean> {
    if (!canManage || !pdvId) return false;
    setBusy(true);
    try {
      const id = productId.startsWith("label:") ? productId.slice(6) : undefined;
      const row = await saveLabelProduct(pdvId, fields, id, productCategory, shelfLifeNumber, photo);
      setSavedProducts(previous => [...previous.filter(product => product.id !== row.id), row]
        .sort((a, b) => a.name.localeCompare(b.name, "fr")));
      const savedCategory = row.category || productCategory;
      setCategoryFilter(savedCategory); setProductCategory(savedCategory);
      setProductId(`label:${row.id}`); setFields(labelProductFields(row)); setProductDirty(false);
      if (showSuccess) toast.success("Produit d’étiquette enregistré");
      return true;
    } catch (error) {
      toast.error("Produit non enregistré", { description: error instanceof Error ? error.message : String(error) });
      return false;
    } finally { setBusy(false); }
  }

  async function createCategory() {
    if (!canManage || !pdvId) return;
    if (categories.some(row => row.name.toLocaleLowerCase("fr") === newCategoryName.trim().toLocaleLowerCase("fr"))) {
      toast.error("Cette catégorie existe déjà."); return;
    }
    setBusy(true);
    try {
      const row = await addLabelCategory(pdvId, newCategoryName);
      setCategories(previous => [...previous, row].sort((a, b) => a.name.localeCompare(b.name, "fr")));
      setNewCategoryName("");
      toast.success("Catégorie ajoutée");
    } catch (error) {
      toast.error("Catégorie non ajoutée", { description: error instanceof Error ? error.message : String(error) });
    } finally { setBusy(false); }
  }

  async function removeProduct() {
    if (!canManage || !pdvId || !productId.startsWith("label:")) return;
    const id = productId.slice(6);
    setBusy(true);
    try {
      await deleteLabelProduct(pdvId, id);
      setSavedProducts(previous => previous.filter(product => product.id !== id));
      setQuantities(previous => { const next = { ...previous }; delete next[id]; return next; });
      generation.current += 1;
      setProductId(""); setFields(emptyFields()); setEntryId("none"); setEntries([]); setLoadError(""); setLoading(false);
      setConfirmDelete(false);
      toast.success("Produit d’étiquette supprimé");
    } catch (error) {
      toast.error("Produit non supprimé", { description: error instanceof Error ? error.message : String(error) });
    } finally { setBusy(false); }
  }

  function selectEntry(id: string) {
    setEntryId(id);
    const entry = entries.find(row => row.id === id);
    setFields(previous => ({ ...previous, ...(entry ? labelProduction(entry) : { production: format(new Date(), "yyyy-MM-dd"), dlc: "", lot: "" }) }));
  }

  const preparationDate = format(new Date(), "yyyy-MM-dd");
  const printItems = savedProducts.filter(product => Number(quantities[product.id] ?? "0") > 0).map(product => {
    const active = productId === `label:${product.id}`;
    const category = active ? productCategory : (product.category || "Tartes");
    const base = active ? printableFields : labelProductFieldsForPreparation(product, productionDates[product.id] ?? preparationDate);
    const traced = active || !collaborator ? base : { ...base, tracabilite: labelTraceCode(collaborator) };
    const itemFields = active || !isMiseEnPlaceCategory(category) ? traced : { ...traced, preparation: true, collaborateur: collaborator, heure: prepTime };
    return { product, category, active, fields: itemFields, quantity: Number(quantities[product.id] ?? "0") };
  });
  const selectedQuantityTotal = printItems.reduce((total, item) => total + (Number.isSafeInteger(item.quantity) && item.quantity > 0 ? item.quantity : 0), 0);
  const invalidPrintItem = printItems.find(item => validateLabel(item.fields, item.quantity));
  const selectionError = invalidPrintItem ? `${invalidPrintItem.product.name} : ${validateLabel(invalidPrintItem.fields, invalidPrintItem.quantity)}` : null;

  async function connect(automatic = false) {
    if (automatic) setConnecting(true); else setBusy(true);
    try {
      const found = await connectQz();
      setPrinters(found); setConnected(true);
      setPrinter(previous => found.includes(previous) ? previous : found.find(name => /I[- ]?4208/i.test(name)) ?? "");
      if (!found.length) toast.error("Aucune imprimante Windows détectée.");
    } catch (error) {
      setConnected(isQzConnected());
      toast.error(automatic ? "Connexion automatique impossible" : "Connexion QZ Tray impossible", { description: android ? qzConnectionError(error) : `Vérifiez que QZ Tray est ouvert sur le PC ${QZ_PC_HOST} et acceptez sa demande d’accès. ${error instanceof Error ? error.message : String(error)}` });
    } finally { if (automatic) setConnecting(false); else setBusy(false); }
  }

  // La liaison avec le PC peut tomber entre deux impressions (veille de la tablette, Wi-Fi) :
  // elle est rétablie ici, sans repasser par les paramètres, en gardant l'imprimante déjà choisie.
  async function ensurePrinter(): Promise<string> {
    if (isQzConnected() && printer) return printer;
    const found = await connectQz();
    const target = found.includes(printer) ? printer : found.find(name => /I[- ]?4208/i.test(name)) ?? "";
    setPrinters(found); setConnected(true); setPrinter(target);
    if (!target) throw new Error("Aucune imprimante choisie : ouvrez les paramètres pour sélectionner l’imprimante.");
    return target;
  }
  const printError = (error: unknown) => !isQzConnected() && android ? qzConnectionError(error) : error instanceof Error ? error.message : String(error);

  // Each selected product prints with its own saved layout, whichever printer receives it.
  async function prepareItems() {
    const loadedLayouts = new Map<string, LabelLayout>();
    const preparedItems: { item: typeof printItems[number]; itemLayout: LabelLayout }[] = [];
    for (const item of printItems) {
      let itemLayout = layout;
      if (!item.active && pdvId) {
        const itemKey = labelLayoutProductKey(item.product, item.category);
        const cacheKey = `${item.category}|${itemKey ?? ""}`;
        if (!loadedLayouts.has(cacheKey)) loadedLayouts.set(cacheKey, await loadLabelLayout(pdvId, item.category, itemKey));
        itemLayout = loadedLayouts.get(cacheKey)!;
      }
      preparedItems.push({ item, itemLayout });
    }
    return preparedItems;
  }

  // Second printer (iDPRT on network): same labels through the tablet's print window, without QZ Tray.
  async function printWithTablet() {
    if (!layoutReady || !pdvId) { toast.error("Attendez le chargement des réglages avant d’imprimer."); return; }
    if (!hasCollaborator) { toast.error("Impression refusée", { description: collaboratorRequiredMessage }); return; }
    setBusy(true);
    try {
      const preparedItems = await prepareItems();
      const effectiveIdprt = normalizeIdprtPrintSettings({ rotation: idprtSettings.rotation, scale: idprtScaleInput === "" ? idprtSettings.scale : idprtScaleInput, tartesScale: idprtSettings.tartesScale });
      setIdprtSettings(effectiveIdprt);
      setIdprtScaleInput(String(effectiveIdprt.scale));
      const pages = await printLabelsWithAndroid(preparedItems.map(({ item, itemLayout }) => ({ fields: item.fields, quantity: item.quantity, layout: itemLayout, category: item.category })), htmlTemplate, effectiveIdprt);
      setQuantities({});
      toast.success("Fenêtre d’impression ouverte", { description: `${pages} étiquette${pages > 1 ? "s" : ""} — choisissez l’imprimante iDPRT. Les quantités sont remises à zéro.` });
    } catch (error) {
      toast.error("Impression iDPRT non ouverte", { description: error instanceof Error ? error.message : String(error) });
    } finally { setBusy(false); }
  }

  async function saveIdprt() {
    if (!pdvId) return;
    setSavingIdprt(true);
    try {
      const next = normalizeIdprtPrintSettings({ rotation: idprtSettings.rotation, scale: idprtScaleInput === "" ? idprtSettings.scale : idprtScaleInput, tartesScale: idprtSettings.tartesScale });
      const saved = await saveIdprtPrintSettings(pdvId, next);
      setIdprtSettings(saved);
      setIdprtScaleInput(String(saved.scale));
      toast.success("Réglages iDPRT enregistrés pour ce PDV");
    } catch (error) {
      toast.error("Réglages iDPRT non enregistrés", { description: error instanceof Error ? error.message : String(error) });
    } finally { setSavingIdprt(false); }
  }

  function adjustIdprtScale(delta: number) {
    const current = normalizeIdprtPrintSettings({ rotation: idprtSettings.rotation, scale: idprtScaleInput === "" ? idprtSettings.scale : idprtScaleInput }).scale;
    const next = normalizeIdprtPrintSettings({ rotation: idprtSettings.rotation, scale: current + delta });
    setIdprtSettings(next);
    setIdprtScaleInput(String(next.scale));
  }

  async function print() {
    if (!layoutReady || !pdvId) { toast.error("Attendez le chargement des réglages avant d’imprimer."); return; }
    if (!hasCollaborator) { toast.error("Impression refusée", { description: collaboratorRequiredMessage }); return; }
    setBusy(true);
    try {
      const preparedItems = await prepareItems();
      const target = await ensurePrinter();
      for (const { item, itemLayout } of preparedItems) {
        await printQzLabel(target, item.fields, item.quantity, mode === "html" ? htmlTemplate : dplTemplate, mode, itemLayout);
      }
      setQuantities({});
      toast.success("Étiquettes envoyées à l’imprimante", { description: `${selectedQuantityTotal} étiquette${selectedQuantityTotal > 1 ? "s" : ""} — ${printItems.length} produit${printItems.length > 1 ? "s" : ""}` });
    } catch (error) {
      setConnected(isQzConnected());
      toast.error("Impression non envoyée", { description: printError(error) });
    } finally { setBusy(false); }
  }

  const update = (key: keyof LabelFields, value: string) => {
    if (key === "production" && activeSavedProduct && canChooseProductionDate(activeSavedProduct.name)) setProductionDates(previous => ({ ...previous, [activeSavedProduct.id]: value }));
    setProductDirty(true);
    setFields(previous => {
      const next = { ...previous, [key]: value };
      if (key === "production" && usesShelfLife && shelfLifeNumber != null) next.dlc = dlcFromShelfLife(value, shelfLifeNumber) || next.dlc;
      return next;
    });
  };
  const changeShelfLife = (value: string) => {
    setProductDirty(true);
    setShelfLife(value);
    const days = value.trim() === "" ? null : Number(value);
    if (days != null && Number.isInteger(days) && days >= 0) setFields(previous => ({ ...previous, dlc: dlcFromShelfLife(previous.production, days) || previous.dlc }));
  };
  const template = mode === "html" ? htmlTemplate : dplTemplate;
  const activeQuantity = productId.startsWith("label:") ? Math.max(1, Number(quantities[productId.slice(6)] ?? "0")) : 1;
  const invalid = validateLabel(fields, activeQuantity);
  const visibleProducts = savedProducts.filter(product => !categoryFilter || (product.category || "Tartes") === categoryFilter);
  const content = <>
      {embedded ? <h2 className="flex items-center gap-2 font-semibold"><Printer className="h-5 w-5" /> Étiquettes — Datamax-O’Neil I-4208</h2> : <DialogHeader><DialogTitle className="flex items-center gap-2"><Printer className="h-5 w-5" /> Étiquettes — Datamax-O’Neil I-4208</DialogTitle></DialogHeader>}
      <div className="rounded-md border p-3 space-y-3">
        <div className="space-y-1"><p className="text-sm font-medium">Catégorie</p><div className="flex flex-wrap gap-2" role="group" aria-label="Catégorie des produits">{categories.map(row => <Button key={row.id} type="button" size="sm" variant={categoryFilter === row.name ? "default" : "outline"} aria-pressed={categoryFilter === row.name} disabled={busy || catalogLoading} onClick={() => { const value = row.name; setCategoryFilter(value); if (productId.startsWith("label:") && savedProducts.find(p => `label:${p.id}` === productId)?.category !== value) { generation.current += 1; setProductId(""); setFields(emptyFields()); setEntries([]); setEntryId("none"); } }}>{row.name}</Button>)}</div></div>
        <div className="space-y-2">
          <div><p className="text-sm font-medium">Produits à imprimer</p><p className="text-xs text-muted-foreground">Renseignez les quantités des produits à imprimer ensemble. Laissez vide pour les autres.</p></div>
          <div className="grid grid-cols-1 sm:grid-cols-4 gap-2" role="group" aria-label="Produit">{visibleProducts.map(product => {
            const selected = Number(quantities[product.id] ?? "0") > 0;
            const buttonPhoto = labelButtonPhoto(product);
            return <div key={product.id} className={`flex flex-wrap items-center sm:block overflow-hidden rounded-md border transition-colors ${selected ? "border-primary ring-2 ring-primary" : ""}`}>
              <button type="button" aria-pressed={selected} disabled={busy || catalogLoading} onClick={() => void selectProduct(`label:${product.id}`)} className="block w-16 shrink-0 sm:w-full disabled:opacity-50">
                <div className={`aspect-square w-full flex items-center justify-center ${isMiseEnPlaceCategory(product.category) ? "bg-white" : "bg-muted"}`}>{buttonPhoto ? <img src={buttonPhoto} alt="" className="h-full w-full object-contain" /> : <ImageIcon className="h-8 w-8 text-muted-foreground" />}</div>
                <span className="sr-only">{product.name}</span>
              </button>
              <div className="flex min-w-0 flex-1 items-center gap-2 px-2 py-2 sm:gap-1 sm:px-1.5 sm:py-1">
                <span className="min-w-0 flex-1 break-words text-base font-semibold leading-snug sm:text-sm" title={product.name}>{product.name}</span>
                <div className="w-14 shrink-0"><Label htmlFor={`label-quantity-${product.id}`} className="sr-only">Nombre d’étiquettes — {product.name}</Label><Input id={`label-quantity-${product.id}`} type="number" min="0" step="1" value={quantities[product.id] ?? ""} onChange={event => setQuantities(previous => ({ ...previous, [product.id]: event.target.value }))} disabled={busy || catalogLoading} className="h-10 px-1 text-center text-base sm:h-7 sm:text-xs" /></div>
              </div>
              {canChooseProductionDate(product.name) && <div className="w-full space-y-1 border-t px-2 py-2">
                <Label htmlFor={`label-print-production-${product.id}`} className="text-xs">Date de production — {product.name}</Label>
                <Input id={`label-print-production-${product.id}`} type="date" value={productId === `label:${product.id}` ? fields.production : productionDates[product.id] ?? preparationDate} onChange={event => {
                  const value = event.target.value;
                  setProductionDates(previous => ({ ...previous, [product.id]: value }));
                  if (productId === `label:${product.id}`) update("production", value);
                }} disabled={busy || catalogLoading} className="h-10 text-base" />
              </div>}
            </div>;
          })}</div>
          {!!printItems.length && <p role="status" className="text-xs text-muted-foreground">{printItems.length} produit{printItems.length > 1 ? "s" : ""} sélectionné{printItems.length > 1 ? "s" : ""} — {selectedQuantityTotal} étiquette{selectedQuantityTotal > 1 ? "s" : ""}</p>}
          {!catalogLoading && !visibleProducts.length && <p className="text-sm text-muted-foreground">Aucun produit enregistré</p>}
          {productId === "new" && <p className="text-sm text-muted-foreground">Nouveau produit en cours (à compléter dans Paramètres).</p>}
        </div>
        <div className="space-y-2 rounded-md border-2 border-primary/40 bg-primary/10 p-3"><Label htmlFor="label-collaborator" className="text-base font-semibold text-primary">Collaborateur du PDV</Label><Select value={collaborator} onValueChange={setCollaborator} disabled={busy}><SelectTrigger id="label-collaborator" aria-required="true" className="border-primary/50 bg-background text-base"><SelectValue placeholder="Sélectionner un collaborateur" /></SelectTrigger><SelectContent searchable>{operators.map(name => <SelectItem key={name} value={name}>{name}</SelectItem>)}{!operators.length && <SelectItem value="no-operator" disabled>Aucun collaborateur enregistré</SelectItem>}</SelectContent></Select><p className="text-xs text-foreground">{collaborator ? `Code sur l’étiquette : ${printableFields.tracabilite}` : collaboratorRequiredMessage}</p></div>
      </div>
      {loading && <div className="flex gap-2 text-sm text-muted-foreground"><Loader2 className="h-4 w-4 animate-spin" />Chargement des informations…</div>}
      {loadError && <p role="alert" className="text-sm text-destructive">{loadError}</p>}
      {catalogError && <p role="alert" className="text-sm text-destructive">{catalogError}</p>}
      {!layoutReady && open && <p role="status" className="text-sm text-muted-foreground">{layoutError ? `Réglages non chargés : ${layoutError}. Fermez puis rouvrez les étiquettes pour réessayer.` : "Chargement des réglages d’impression…"}</p>}
      {!showSettings && productId && layoutReady && <LabelPreview layout={layout} fields={printableFields} template={htmlTemplate} />}
      <div className="flex flex-wrap items-center gap-2">
        <Button type="button" variant="outline" aria-expanded={showSettings} onClick={toggleSettings}>{settingsUnlocked ? <Settings className="h-4 w-4 mr-2" /> : <Lock className="h-4 w-4 mr-2" />}{showSettings ? "Masquer les paramètres" : "Paramètres"}</Button>
      </div>
      {askSettingsCode && !settingsUnlocked && <form className="flex flex-wrap items-end gap-2 rounded-md border p-3" onSubmit={event => { event.preventDefault(); void unlockSettings(); }}>
        <div className="space-y-1"><Label htmlFor="label-settings-code">Code des paramètres</Label><Input id="label-settings-code" type="password" inputMode="numeric" autoComplete="off" autoFocus className="w-40" value={settingsCode} onChange={event => { setSettingsCode(event.target.value); setSettingsCodeError(""); }} /></div>
        <Button type="submit" disabled={!settingsCode.trim() || checkingCode}>{checkingCode ? <Loader2 className="h-4 w-4 mr-2 animate-spin" /> : null}Valider</Button>
        {settingsCodeError && <p role="alert" className="w-full text-sm text-destructive">{settingsCodeError}</p>}
      </form>}
      {showSettings && settingsUnlocked && <div className="space-y-4 rounded-md border p-3">
      {canManage && <div className="flex flex-wrap items-center gap-2"><Button type="button" variant="outline" onClick={newProduct} disabled={busy}><Plus className="h-4 w-4 mr-1" /> Nouveau produit d’étiquette</Button><p className="text-xs text-muted-foreground">Créez un produit dans les paramètres, complétez ses textes puis enregistrez-le.</p></div>}
      <div className="flex flex-wrap items-center gap-2">
        <span role="status" className={connected ? "text-success text-sm" : "text-muted-foreground text-sm"}>{connected ? (android ? "PC Windows connecté" : "QZ Tray connecté") : connecting ? "Connexion automatique au PC…" : "QZ Tray déconnecté"}</span>
        <Button variant="outline" size="sm" onClick={() => void connect()} disabled={busy || connecting}><Cable className="h-4 w-4 mr-2" />{connected ? "Actualiser les imprimantes" : (android ? "Connecter au PC Windows" : "Connecter QZ Tray")}</Button>
        {connected && <Button variant="ghost" size="icon" title="Déconnecter QZ Tray" aria-label="Déconnecter QZ Tray" disabled={busy} onClick={async () => { try { await disconnectQz(); setConnected(false); } catch (error) { toast.error(error instanceof Error ? error.message : "Déconnexion impossible."); } }}><Unplug className="h-4 w-4" /></Button>}
      </div>
      <details className="rounded-md border p-3 text-sm" open={android}>
        <summary className="cursor-pointer font-medium">Impression depuis Android via le PC Windows</summary>
        <div className="space-y-2 pt-3 text-muted-foreground">
          <p>Connexion : d’abord localhost, puis <strong className="text-foreground">wss://{QZ_PC_HOST}:{QZ_SECURE_PORT}</strong>. QZ Tray reste uniquement sur le PC.</p>
          <ol className="list-decimal space-y-1 pl-5">
            <li>Sur Windows, <a className="text-primary underline" href="/qz-tray/configurer-android.ps1" download>télécharger le réglage automatique</a>, puis l’exécuter en tant qu’administrateur et redémarrer QZ Tray.</li>
            <li>Dans QZ Tray, ouvrir Advanced → Troubleshooting → Browse Shared Folder. Copier <strong className="text-foreground">root-ca.crt</strong> sur Android et l’installer comme autorité de certification dans les réglages de sécurité.</li>
            <li>Revenir ici, connecter le PC puis accepter l’autorisation du site dans QZ Tray sur Windows.</li>
          </ol>
          <p>La connexion essaie d’abord localhost, puis l’adresse du PC. Ne désactivez aucune sécurité du navigateur.</p>
          <a className="inline-block text-primary underline" href="https://qz.io/docs/print-server" target="_blank" rel="noreferrer">Documentation officielle QZ Tray — Print Server</a>
        </div>
      </details>
        {canManage && <div className="flex flex-wrap items-end gap-2"><div className="flex-1 space-y-1"><Label htmlFor="label-new-category">Nouvelle catégorie</Label><Input id="label-new-category" value={newCategoryName} maxLength={80} onChange={event => setNewCategoryName(event.target.value)} disabled={busy || catalogLoading} /></div><Button variant="outline" onClick={createCategory} disabled={busy || catalogLoading || !newCategoryName.trim()}><Plus className="h-4 w-4 mr-1" />Ajouter la catégorie</Button></div>}
        <p className="text-xs text-muted-foreground">Les catégories servent uniquement à organiser la liste et ne sont pas imprimées sur les étiquettes.</p>
        <div className="space-y-1"><Label htmlFor="label-printer">Imprimante Windows</Label><Select value={printer} onValueChange={setPrinter} disabled={!connected || busy}><SelectTrigger id="label-printer"><SelectValue placeholder="Sélectionner une imprimante" /></SelectTrigger><SelectContent>{printers.map(name => <SelectItem key={name} value={name}>{name}</SelectItem>)}</SelectContent></Select></div>
        <div className="space-y-1"><Label htmlFor="label-entry">Fiche de production</Label><Select value={entryId} onValueChange={selectEntry} disabled={!entries.length || loading || busy}><SelectTrigger id="label-entry"><SelectValue /></SelectTrigger><SelectContent><SelectItem value="none">Nouvelle étiquette</SelectItem>{entries.map(entry => <SelectItem key={entry.id} value={entry.id}>{entry.controlDate.slice(0, 10)} — Lot {labelProduction(entry).lot || "non renseigné"} — DLC {entry.dlc || "non renseignée"}</SelectItem>)}</SelectContent></Select></div>
      <fieldset disabled={loading || busy || !productId} className="grid gap-3 sm:grid-cols-2">
        <div className="space-y-1 sm:col-span-2"><Label htmlFor="label-product-category">Catégorie du produit (non imprimée)</Label><Select value={productCategory} onValueChange={value => { setProductCategory(value); setProductDirty(true); }} disabled={!canManage || catalogLoading}><SelectTrigger id="label-product-category"><SelectValue placeholder="Choisir une catégorie" /></SelectTrigger><SelectContent>{categories.map(row => <SelectItem key={row.id} value={row.name}>{row.name}</SelectItem>)}</SelectContent></Select></div>
        {canManage && <div className="space-y-1 sm:col-span-2"><Label htmlFor="label-photo">Photo du produit (non imprimée)</Label><div className="flex items-center gap-2">{labelButtonPhoto({ name: fields.nom, photo }) && <img src={labelButtonPhoto({ name: fields.nom, photo })!} alt="" className="h-12 w-12 rounded object-cover border" />}<Input id="label-photo" type="file" accept="image/*" onChange={async event => { const file = event.target.files?.[0]; event.target.value = ""; if (!file) return; try { setPhoto(await labelProductPhoto(file)); setProductDirty(true); } catch (error) { toast.error("Photo non ajoutée", { description: error instanceof Error ? error.message : String(error) }); } }} />{labelButtonPhoto({ name: fields.nom, photo }) && <Button type="button" variant="outline" size="sm" onClick={() => { setPhoto(""); setProductDirty(true); }}>Retirer</Button>}</div><p className="text-xs text-muted-foreground">Choisissez une photo pour remplacer l’image proposée, puis enregistrez le produit. La photo n’est jamais imprimée.</p></div>}
        <div className="space-y-1 sm:col-span-2"><Label htmlFor="label-nom">Nom</Label><Input id="label-nom" value={fields.nom} onChange={event => update("nom", event.target.value)} /></div>
        <div className="space-y-1"><Label htmlFor="label-production">{usesShelfLife ? "Date de préparation" : "Date de production"}</Label><Input id="label-production" type="date" value={fields.production} onChange={event => update("production", event.target.value)} /></div>
        {usesShelfLife && <div className="space-y-1"><Label htmlFor="label-prep-time">Heure de préparation</Label><Input id="label-prep-time" type="time" value={prepTime} onChange={event => setPrepTime(event.target.value)} /></div>}
        {usesShelfLife && <div className="space-y-1 sm:col-span-2"><Label htmlFor="label-shelf-life">Durée de conservation (jours)</Label><Input id="label-shelf-life" type="number" min={0} max={3650} step={1} value={shelfLife} onChange={event => changeShelfLife(event.target.value)} disabled={!canManage} /><p className="text-xs text-muted-foreground">La DLC = date de production + cette durée. Réglez sa police et sa position dans « Déplacer chaque ligne ».</p></div>}
        <div className="space-y-1"><Label htmlFor="label-dlc">DLC</Label><Input id="label-dlc" type="date" value={fields.dlc} onChange={event => update("dlc", event.target.value)} /></div>
        <div className="space-y-1 sm:col-span-2"><Label htmlFor="label-lot">Lot</Label><Input id="label-lot" value={fields.lot} onChange={event => update("lot", event.target.value)} /></div>
        {([['ingredients', 'Ingrédients (facultatif)', 'Supprimer les ingrédients'], ['allergenes', 'Allergènes validés (facultatif)', 'Supprimer les allergènes'], ['lignes', 'Écritures libres (facultatif)', 'Supprimer les écritures libres']] as const).map(([key, title, remove]) => <div key={key} className="space-y-1 sm:col-span-2">
          <div className="flex items-center justify-between gap-2"><Label htmlFor={`label-${key}`}>{title}</Label><Button type="button" variant="ghost" size="sm" aria-label={remove} disabled={!fields[key].trim()} onClick={() => update(key, "")}><Trash2 className="h-4 w-4 mr-1" />Supprimer</Button></div>
          <Textarea id={`label-${key}`} value={fields[key]} onChange={event => update(key, event.target.value)} />
          {key === 'lignes' && <p className="text-xs text-muted-foreground">Une écriture par ligne : vous pouvez aussi effacer une seule ligne dans ce champ. Elles s’ajoutent en bas du modèle ou à l’emplacement de <span className="font-mono">{"{{lignes}}"}</span>.{isTartesCategory(productCategory) && <> Chaque Tarte conserve ses propres écritures : elles ne sont pas copiées aux autres produits.</>}</p>}
        </div>)}
        <p className="text-xs text-muted-foreground sm:col-span-2">Les rubriques vides ne figurent plus sur l’étiquette. Enregistrez ce produit d’étiquette pour conserver les suppressions, sans modifier sa recette.</p>
      </fieldset>
      <div className="flex flex-wrap gap-2">
        {canManage && productId && <Button variant="outline" onClick={() => void saveProduct()} disabled={busy || loading || catalogLoading || !categories.some(row => row.name === productCategory) || !!loadError || !!validateLabel(fields, 1)}><Save className="h-4 w-4 mr-2" />Enregistrer ce produit d’étiquette</Button>}
        {canManage && productId.startsWith("label:") && <Button variant="destructive" onClick={() => setConfirmDelete(true)} disabled={busy || loading}><Trash2 className="h-4 w-4 mr-2" />Supprimer ce produit d’étiquette</Button>}
      </div>
      <AlertDialog open={confirmDelete} onOpenChange={setConfirmDelete}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Supprimer ce produit d’étiquette ?</AlertDialogTitle>
            <AlertDialogDescription>« {fields.nom} » sera retiré de la liste des produits enregistrés de ce PDV. Sa recette, son stock et ses autres données ne seront pas modifiés.</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={busy}>Annuler</AlertDialogCancel>
            <AlertDialogAction disabled={busy} onClick={event => { event.preventDefault(); void removeProduct(); }}>{busy ? "Suppression…" : "Supprimer définitivement"}</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
      <details className="border-t pt-3"><summary className="cursor-pointer text-sm font-medium">Modèle d’impression</summary><div className="space-y-3 pt-3">
        <Select value={mode} onValueChange={value => setMode(value as LabelMode)} disabled={busy}><SelectTrigger aria-label="Format d’impression"><SelectValue /></SelectTrigger><SelectContent><SelectItem value="html">Pilote Windows — HTML</SelectItem><SelectItem value="dpl">Datamax — DPL</SelectItem></SelectContent></Select>
        <Label htmlFor="label-template">Modèle {mode.toUpperCase()}</Label><Textarea id="label-template" className="font-mono text-xs min-h-48" value={template} onChange={event => mode === "html" ? setHtmlTemplate(event.target.value) : setDplTemplate(event.target.value)} disabled={busy} />
      </div></details>
      {layoutReady && <LabelLayoutPanel layout={layout} onChange={setLayout} userId={pdvId ?? undefined} category={productCategory || undefined} productKey={layoutProductKey} saveBlocked={layoutSaveBlocked} fields={printableFields} template={htmlTemplate} mode={mode} busy={busy} canTest={hasCollaborator && !connecting && !!template.trim()} onTest={testPrint} onSaveProduct={canManage && productId.startsWith("label:") && productDirty ? () => saveProduct(false) : undefined} />}
      </div>}
      {selectionError ? <p role="status" className="text-sm text-muted-foreground">{selectionError}</p> : productId && invalid && <p role="status" className="text-sm text-muted-foreground">{invalid}</p>}
      <Button onClick={print} disabled={!layoutReady || !hasCollaborator || busy || loading || !!loadError || connecting || !printItems.length || !!selectionError || !template.trim()}><Printer className="h-4 w-4 mr-2" />{busy ? "Veuillez patienter…" : printItems.length > 1 ? `Imprimer la sélection (${selectedQuantityTotal})` : "Imprimer les étiquettes"}</Button>
      <div className="space-y-2">
        <Button type="button" variant="outline" onClick={printWithTablet} disabled={!layoutReady || !hasCollaborator || busy || loading || !!loadError || !printItems.length || !!selectionError || !htmlTemplate.trim()}><Wifi className="h-4 w-4 mr-2" />Imprimer sur iDPRT (tablette)</Button>
        <p className="text-xs text-muted-foreground">Deuxième imprimante réseau : ouvre la fenêtre d’impression de la tablette, sans passer par le PC ni modifier la Datamax.</p>
        <details className="rounded-md border p-2 text-sm">
          <summary className="cursor-pointer font-medium">Réglages iDPRT ({idprtSettings.rotation}°, {idprtSettings.scale} %, Tartes {idprtSettings.tartesScale} %)</summary>
          <div className="mt-2 flex flex-wrap items-end gap-3">
            <div className="space-y-1">
              <Label>Rotation iDPRT</Label>
              <div className="flex gap-1" role="group" aria-label="Rotation iDPRT">
                {IDPRT_ROTATIONS.map(angle => (
                  <Button key={angle} type="button" size="sm" variant={idprtSettings.rotation === angle ? "default" : "outline"} onClick={() => setIdprtSettings(prev => ({ ...prev, rotation: angle }))} disabled={busy || savingIdprt}>{angle}°</Button>
                ))}
              </div>
            </div>
            <div className="space-y-1">
              <Label htmlFor="idprt-scale">Taille iDPRT (%)</Label>
              <div className="flex items-center gap-1">
                <Button type="button" size="sm" variant="outline" aria-label="Réduire taille iDPRT" onClick={() => adjustIdprtScale(-5)} disabled={busy || savingIdprt}>−</Button>
                <Input id="idprt-scale" className="w-20 text-center" type="text" inputMode="numeric" value={idprtScaleInput} onChange={event => setIdprtScaleInput(event.target.value.replace(/[^\d]/g, "").slice(0, 3))} onBlur={() => { const next = normalizeIdprtPrintSettings({ rotation: idprtSettings.rotation, scale: idprtScaleInput === "" ? idprtSettings.scale : idprtScaleInput }); setIdprtSettings(next); setIdprtScaleInput(String(next.scale)); }} disabled={busy || savingIdprt} />
                <Button type="button" size="sm" variant="outline" aria-label="Agrandir taille iDPRT" onClick={() => adjustIdprtScale(5)} disabled={busy || savingIdprt}>+</Button>
              </div>
            </div>
            <Button type="button" size="sm" variant="secondary" onClick={saveIdprt} disabled={!pdvId || busy || savingIdprt}><Save className="h-3.5 w-3.5 mr-1.5" />{savingIdprt ? "Enregistrement…" : "Enregistrer iDPRT"}</Button>
          </div>
          <p className="mt-2 text-xs text-muted-foreground">Propre à l’iDPRT pour ce PDV ; ne modifie aucun paramètre de la Datamax.</p>
        </details>
      </div>
    </>;
  return embedded ? <section aria-label="Table des étiquettes" className="mx-auto max-w-3xl rounded-lg border bg-card p-4 space-y-4">{content}</section> : <Dialog open={open} onOpenChange={busy ? undefined : onOpenChange}>
    <DialogContent aria-describedby={undefined} className="max-w-3xl max-h-[90dvh] overflow-y-auto">{content}</DialogContent>
  </Dialog>;
}