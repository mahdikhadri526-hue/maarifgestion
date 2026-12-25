import { useState, useEffect, useCallback, useRef, useMemo, lazy, Suspense } from "react";
import { z } from "zod";
import { supabase } from "@/lib/db";
import {
  AutocontrolEntry,
  CtgExtraData,
  FICHE_TYPES,
  FicheType,
  addAutocontrol,
  deleteAutocontrol,
  getAutocontrols,
  updateAutocontrol,
} from "@/lib/autocontrolData";
import { MANAGERS } from "@/lib/managers";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { fetchFifoLotChoices } from "@/lib/glaceLotFifo";
import { fetchLotChoicesForProduct } from "@/lib/lotSuggestions";
import { formatDateFR, formatMaybeDate, cn } from "@/lib/utils";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { ClipboardCheck, Trash2, Plus, FileCheck, Printer, FileDown, Eye } from "lucide-react";
import { OPERATORS } from "@/lib/operators";
import { useOperators, useManagers } from "@/lib/roster";
const ClaimsReturns = lazy(() =>
  import("@/components/ClaimsReturns").then((m) => ({ default: m.ClaimsReturns })),
);
import { getProducts, isProductActive } from "@/lib/stockData";
import {
  MATERIEL_ARTICLES,
  WEEKLY_TARTE_ARTICLES,
  WEEKLY_GLACE_ARTICLES,
  WEEKLY_NETTOYANT_ARTICLES,
} from "@/lib/weeklyArticles";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";
import { toast } from "sonner";
import { useAuth } from "@/contexts/AuthContext";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { printElement, printStructuredPdf, downloadStructuredPdf, type PdfTableSection } from "@/lib/printExport";

import { PateAutocontrolForm, isPateFiche } from "@/components/PateAutocontrolForm";
import { PATE_MANAGER_CONTROLS, validatePateManager } from "@/lib/pateValidation";
import { getCtgProductionLot } from "@/lib/ctgProductionLot";
import { useQuery } from "@tanstack/react-query";
import { autocontrolDlc, autocontrolShelfLife, loadAutocontrolShelfLife } from "@/lib/autocontrolShelfLife";
import { AutocontrolShelfLifeSettings } from "@/components/AutocontrolShelfLifeSettings";
import { AutocontrolIngredientUnitSettings } from "@/components/AutocontrolIngredientUnitSettings";
import { INGREDIENT_CONTROLS, ingredientUnit, ingredientQuantity, loadAutocontrolIngredientUnits, withIngredientUnits } from "@/lib/autocontrolIngredientUnits";

const CLAIMS_FICHE = "Réclamations & Retours";

const DEFAULT_ARTICLE_BY_FICHE: Record<FicheType, string> = {
  "Oranges/Bigarreaux confits": "Orange confit",
  "Décoration": "",
  "Panaché": "",
  "Cornet/Tulipe/Gaufrette": "Cornet",
  "Suivi perte produit et casse matériel": "",
  "Pâte à gaufre": "Pâte à gaufre",
  "Pâte à crêpe": "Pâte à crêpe",
  "Autre": "",
};

const ARTICLE_OPTIONS_BY_FICHE: Partial<Record<FicheType, string[]>> = {
  "Cornet/Tulipe/Gaufrette": ["Cornet", "Tulipe", "Gaufrette"],
  "Oranges/Bigarreaux confits": ["Orange confit", "Bigarreaux confits"],
  "Décoration": [
    "Tarte 10",
    "Tarte 6",
    "Tarte 12",
    "Tarte spéciale",
    "Tarte spéciale 8",
    "Tarte sorbet",
    "Tarte macarons",
    "Tranche napolitaine",
    "Tranche macarons",
    "Tranche sorbet",
    "Bûche normale",
    "Bûche spéciale",
    "Cassate sicilienne",
  ],
};

const DEFAULT_CTG_INGREDIENTS = INGREDIENT_CONTROLS["Cornet/Tulipe/Gaufrette"];

const PANACHE_MATIERES = [
  "Vanille",
  "Parfait café",
  "Nougat",
  "Chocolat",
  "Caramel",
  "Biscuit",
];

// Mapping ingrédient CTG → motif du nom produit dans Gestion des lots (FIFO)
const CTG_INGREDIENT_PRODUCT_PATTERN: Record<string, RegExp> = {
  "Farine": /FARINE/i,
  "Huile": /HUIL+E/i,
  "Eau": /^EAU\b/i,
  "Sucre semoule": /SUCRE\s*GRANULE/i,
  "Poudre vanille": /POUDRE\s*VANILLE/i,
  "Sel": /^SEL\b/i,
  "Beurre": /BEURRE/i,
};

// Mapping matière première Panaché → article du Mouvement glaces
const PANACHE_FLAVOR_ARTICLE: Record<string, string> = {
  "Vanille": "Vanille",
  "Parfait café": "Parfait",
  "Nougat": "Nougat",
  "Chocolat": "Chocolat",
  "Caramel": "Caramel",
  "Biscuit": "Biscuit",
};

// Mapping article Décoration → article du Mouvement tarte (weekly_tracking)
export const DECORATION_TARTE_ARTICLE: Record<string, string> = {
  "Tarte 10": "Tarte 10",
  "Tarte 6": "Tarte 6",
  "Tarte 12": "Tarte 8",
  "Tarte spéciale": "Tte Sp.",
  "Tarte spéciale 8": "Tte.Sp 8",
  "Tarte sorbet": "Tte Sor.",
  "Tarte macarons": "Tte Mac.",
  "Tranche napolitaine": "Tche Nap.",
  "Tranche macarons": "Tche Mac.",
  "Tranche sorbet": "Tche Sor.",
  "Bûche normale": "Bûche",
  "Bûche spéciale": "Bûche Sp.",
  "Cassate sicilienne": "N.F",
};

export async function fetchFifoLotForProduct(productId: string): Promise<string | null> {
  // Lot à préremplir : le plus ancien encore en stock (FIFO), sinon le dernier reçu.
  const [lot] = await fetchLotChoicesForProduct(productId, 1);
  return lot ?? null;
}

async function fetchLatestGlaceLot(article: string): Promise<string | null> {
  const fifo = await fetchFifoLotChoices(article, 1);
  return fifo[0] ?? null;
}
async function _unusedLatestGlaceLot(article: string): Promise<string | null> {
  const { data, error } = await supabase
    .from("weekly_tracking")
    .select("lot_number, week_start, day_of_week, created_at")
    .eq("fiche_type", "Mouvement glaces & tartes")
    .eq("article", article)
    .not("lot_number", "is", null)
    .order("week_start", { ascending: false })
    .order("created_at", { ascending: false })
    .limit(1);
  if (error) return null;
  const lot = data?.[0]?.lot_number;
  return lot && lot.trim().length > 0 ? lot : null;
}

function uniqueLots(rows: { lot_number: string | null }[] | null, limit = 3): string[] {
  const out: string[] = [];
  for (const r of rows ?? []) {
    const lot = (r.lot_number ?? "").trim();
    if (lot && !out.includes(lot)) out.push(lot);
    if (out.length >= limit) break;
  }
  return out;
}

async function fetchRecentGlaceLots(article: string): Promise<string[]> {
  return fetchFifoLotChoices(article, 3);
}

export function isDecorationLotAllowed(lot: string, choices: string[]): boolean {
  return !!lot.trim() && choices.includes(lot.trim());
}
async function _unusedRecentGlaceLots(article: string): Promise<string[]> {
  const { data } = await supabase
    .from("weekly_tracking")
    .select("lot_number, week_start, created_at")
    .eq("fiche_type", "Mouvement glaces & tartes")
    .eq("article", article)
    .not("lot_number", "is", null)
    .order("week_start", { ascending: false })
    .order("created_at", { ascending: false })
    .limit(40);
  return uniqueLots(data as any);
}

async function fetchRecentProductLots(productId: string): Promise<string[]> {
  return fetchLotChoicesForProduct(productId, 3);
}

async function fetchRecentAutocontrolLots(article: string): Promise<string[]> {
  const { data } = await supabase
    .from("autocontrols")
    .select("lot_number, control_date, created_at")
    .eq("article", article)
    .not("lot_number", "is", null)
    .order("control_date", { ascending: false })
    .order("created_at", { ascending: false })
    .limit(40);
  return uniqueLots(data as any);
}

function LotPicker({
  value,
  options,
  onChange,
  placeholder,
}: {
  value: string;
  options: string[];
  onChange: (v: string) => void;
  placeholder?: string;
}) {
  const opts = Array.from(new Set([...options, ...(value ? [value] : [])]));
  return (
    <Select value={value} onValueChange={onChange} disabled={opts.length === 0}>
      <SelectTrigger>
        <SelectValue placeholder={opts.length === 0 ? "Aucun lot dispo" : placeholder ?? "N° de lot"} />
      </SelectTrigger>
      <SelectContent>
        {opts.map((l) => (
          <SelectItem key={l} value={l}>
            {l}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}

const initialPanacheExtra = (): CtgExtraData => ({
  matieresPremieres: PANACHE_MATIERES.map((name) => ({ name, lot: "" })),
  managerControl: {
    etiquettes: null,
    poids: null,
    remplissage: null,
  },
}) as any;

const initialCtgExtra = (): CtgExtraData => ({
  ingredients: DEFAULT_CTG_INGREDIENTS.map((name) => ({ name, lot: "", quantity: "" })),
  perteKg: "",
  cleaning: {
    lavageMachine: false,
    lavageTorchons: false,
    desinfection: false,
    rangementUstensiles: false,
    notes: "",
  },
  managerControl: {
    etiquettes: null,
    cuisson: null,
    forme: null,
    nettoyage: null,
    notes: "",
  },
});

type CtgProductKey = "Cornet" | "Tulipe" | "Gaufrette";
const CTG_PRODUCTS: CtgProductKey[] = ["Cornet", "Tulipe", "Gaufrette"];
// Poids unitaire (kg) par produit CTG — utilisé pour calculer le % de perte
// (poids total des pertes / poids total de la production) × 100
const CONFIT_WEEKLY_ARTICLE: Record<string, string> = {
  "Orange confit": "Org.Confit",
  "Bigarreaux confits": "Bigarreaux",
};
const confitKey = (article: string) => `g:${CONFIT_WEEKLY_ARTICLE[article] ?? article}`;
const CTG_UNIT_WEIGHT_KG: Record<string, number> = {
  Cornet: 0.007,
  Tulipe: 0.015,
  Gaufrette: 0.003,
};
function ctgPertePercent(perteKgRaw: unknown, productionKg: number): number | null {
  const perte = Number(perteKgRaw);
  if (!Number.isFinite(perte) || perte <= 0) return null;
  if (!productionKg || productionKg <= 0) return null;
  return (perte / productionKg) * 100;
}
function formatPercent(pct: number | null): string {
  if (pct === null) return "—";
  return `${pct.toFixed(2)} %`;
}
type CtgProductRow = { selected: boolean; quantity: string; quantity2: string; lotNumber: string; dlc: string };
const initialCtgProducts = (): Record<CtgProductKey, CtgProductRow> => ({
  Cornet: { selected: true, quantity: "", quantity2: "", lotNumber: "", dlc: "" },
  Tulipe: { selected: false, quantity: "", quantity2: "", lotNumber: "", dlc: "" },
  Gaufrette: { selected: false, quantity: "", quantity2: "", lotNumber: "", dlc: "" },
});

type DecoProductRow = { selected: boolean; quantity: string; lotNumber: string; lotNumberDemi?: string };
const initialDecoProducts = (): Record<string, DecoProductRow> => {
  const arr = ARTICLE_OPTIONS_BY_FICHE["Décoration"] ?? [];
  return Object.fromEntries(arr.map((a) => [a, { selected: false, quantity: "", lotNumber: "", lotNumberDemi: "" }]));
};

const initialForm = {
  ficheType: "Oranges/Bigarreaux confits" as FicheType,
  controlDate: new Date().toISOString().slice(0, 10),
  collaborateur: "",
  article: DEFAULT_ARTICLE_BY_FICHE["Oranges/Bigarreaux confits"],
  lotNumber: "",
  quantity: "",
  dlc: "",
  visaManager: "",
  notes: "",
  extraData: null as CtgExtraData | null,
};

const requiredText = (label: string, max = 120) =>
  z.string().trim().min(1, `${label} obligatoire`).max(max, `${label} trop long`);

const conformity = (label: string) =>
  z.enum(["conforme", "non_conforme"], {
    errorMap: () => ({ message: `${label} : cocher Conforme ou Non conforme` }),
  });

const ctgIngredientsSchema = z.object({
  ingredients: z.array(z.object({
    name: requiredText("Ingrédient", 80),
    quantity: requiredText("Quantité ingrédient", 80),
    lot: requiredText("N° lot ingrédient", 120),
  })).min(1, "Tous les ingrédients doivent être remplis"),
});

const ctgManagerSchema = z.object({
  cleaning: z.object({
    lavageMachine: z.literal(true, { errorMap: () => ({ message: "Lavage machine : cocher Fait" }) }),
    lavageTorchons: z.literal(true, { errorMap: () => ({ message: "Lavage torchons : cocher Fait" }) }),
    desinfection: z.literal(true, { errorMap: () => ({ message: "Désinfection : cocher Fait" }) }),
    rangementUstensiles: z.literal(true, { errorMap: () => ({ message: "Rangement ustensiles : cocher Fait" }) }),
    notes: z.string().optional(),
  }),
  managerControl: z.object({
    etiquettes: conformity("Étiquettes"),
    cuisson: conformity("Cuisson"),
    forme: conformity("Forme"),
    nettoyage: conformity("Nettoyage"),
    notes: z.string().optional(),
  }),
});

const baseAutocontrolSchema = z.object({
  controlDate: requiredText("Date", 20),
  collaborateur: requiredText("Collaborateur", 100),
  article: requiredText("Désignation", 120),
  lotNumber: requiredText("N° de lot", 120),
  quantity: z.coerce.number({ invalid_type_error: "Quantité obligatoire" }).positive("Quantité obligatoire"),
  dlc: z.string().max(20, "DLC trop long").optional().or(z.literal("")),
  notes: z.string().max(1000).optional().or(z.literal("")),
  visaManager: z.string().max(100, "Visa manager trop long").optional().or(z.literal("")),
});

const decorationExtraSchema = z.object({
  managerControl: z.object({
    etiquettesInterneExterne: conformity("Étiquette interne et externe"),
    conformiteDecoration: conformity("Conformité de décoration"),
    etatEmballage: conformity("État de l'emballage"),
  }),
});

const panacheMatieresSchema = z.object({
  matieresPremieres: z.array(z.object({
    name: z.string(),
    lot: z.string(),
  }))
    .refine(
      (arr) => arr.length > 0 && arr.every((m) => m.lot.trim().length > 0),
      { message: "Saisir le N° de lot pour chaque matière première" },
    ),
});

const panacheManagerSchema = z.object({
  managerControl: z.object({
    etiquettes: conformity("Étiquettes"),
    poids: conformity("Poids"),
    remplissage: conformity("Remplissage"),
  }),
});

const initialDecorationExtra = (): CtgExtraData => ({
  ingredients: [],
  managerControl: {
    etiquettesInterneExterne: null,
    conformiteDecoration: null,
    etatEmballage: null,
  },
}) as any;

// Mapping article autocontrôle -> article Mouvement tarte
const TARTE_MOVEMENT_ARTICLE_MAP: Record<string, string> = {
  Cornet: "Cornet",
  Tulipe: "Tulipes",
  Gaufrette: "Gaufrette",
  "Panaché": "Panachés",
};

const DAY_NAMES_FR = ["Dimanche", "Lundi", "Mardi", "Mercredi", "Jeudi", "Vendredi", "Samedi"];

function parseISODateLocal(iso: string): Date {
  const [y, m, d] = iso.split("-").map(Number);
  return new Date(y, (m || 1) - 1, d || 1);
}

function fmtISO(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const dd = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${dd}`;
}

function getMondayISO(iso: string): string {
  const d = parseISODateLocal(iso);
  const day = d.getDay();
  const diff = (day === 0 ? -6 : 1) - day;
  d.setDate(d.getDate() + diff);
  d.setHours(0, 0, 0, 0);
  return fmtISO(d);
}

function getDayName(iso: string): string {
  return DAY_NAMES_FR[parseISODateLocal(iso).getDay()];
}

async function syncTarteMovementEntry(
  autocontrolArticle: string,
  quantity: number,
  lot: string,
  controlDate: string,
) {
  const tarteArticle = TARTE_MOVEMENT_ARTICLE_MAP[autocontrolArticle];
  if (!tarteArticle) return;
  if (!quantity || quantity <= 0) return;
  const week_start = getMondayISO(controlDate);
  const day_of_week = getDayName(controlDate);
  try {
    const { data: existing } = await supabase
      .from("weekly_tracking")
      .select("row_index")
      .eq("fiche_type", "Mouvement glaces & tartes")
      .eq("week_start", week_start)
      .eq("day_of_week", day_of_week)
      .eq("article", tarteArticle)
      .order("row_index", { ascending: false })
      .limit(1);
    const nextIdx =
      existing && existing.length > 0 ? Math.max(1, (existing[0].row_index ?? 0) + 1) : 1;
    await supabase.from("weekly_tracking").insert({
      fiche_type: "Mouvement glaces & tartes",
      week_start,
      day_of_week,
      article: tarteArticle,
      row_index: nextIdx,
      entrees: quantity,
      lot_number: lot ? lot : null,
    });
  } catch (err) {
    console.error("Sync mouvement tarte échoué", err);
  }
}

export function AutocontrolManager() {
  const [entries, setEntries] = useState<AutocontrolEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [filterType, setFilterType] = useState<string>("__all__");
  const [visibleCount, setVisibleCount] = useState(30);
  const [exportMonth, setExportMonth] = useState<string>(() => new Date().toISOString().slice(0, 7));
  const [exportingMonth, setExportingMonth] = useState(false);
  const [form, setForm] = useState(initialForm);
  const [submitting, setSubmitting] = useState(false);
  const [showClaims, setShowClaims] = useState<false | string>(false);
  const [deleteId, setDeleteId] = useState<string | null>(null);
  const { can, user, pdvId, hasAdminRole: isAdmin } = useAuth();
  const shelfLifeQuery = useQuery({ queryKey: ["autocontrol-shelf-life"], queryFn: loadAutocontrolShelfLife, enabled: !!pdvId, staleTime: 0 });
  const ingredientUnitsQuery = useQuery({ queryKey: ["autocontrol-ingredient-units"], queryFn: loadAutocontrolIngredientUnits, enabled: !!pdvId, staleTime: 0, refetchInterval: 30000 });
  const shelfLifeDays = autocontrolShelfLife(form.ficheType, form.article, shelfLifeQuery.data);
  const operatorOptions = useOperators();
  const managerOptions = useManagers();
  const [ctgProducts, setCtgProducts] = useState<Record<CtgProductKey, CtgProductRow>>(initialCtgProducts());
  const [decoProducts, setDecoProducts] = useState<Record<string, DecoProductRow>>(initialDecoProducts());
  const [editEntry, setEditEntry] = useState<AutocontrolEntry | null>(null);
  const [editVisa, setEditVisa] = useState("");
  const [editExtra, setEditExtra] = useState<CtgExtraData | null>(null);
  const [editFields, setEditFields] = useState<{ quantity: string; quantity2: string; lotNumber: string; dlc: string }>({
    quantity: "",
    quantity2: "",
    lotNumber: "",
    dlc: "",
  });
  const [savingEdit, setSavingEdit] = useState(false);
  const [viewEntry, setViewEntry] = useState<AutocontrolEntry | null>(null);
  const viewRef = useRef<HTMLDivElement>(null);
  const printViewFiche = () => {
    if (!viewEntry) return;
    printStructuredPdf(buildAutocontrolPdf(viewEntry)).catch((err: any) => {
      toast.error("Erreur impression", { description: err?.message ?? String(err) });
      if (viewRef.current) printElement(viewRef.current);
    });
  };
  const formatStatus = (v: unknown) =>
    v === "conforme" || v === true ? "Conforme / Fait" : v === "non_conforme" ? "Non conforme" : "—";
  const cleanLabel = (key: string) => key.replace(/([A-Z])/g, " $1").replace(/^./, (c) => c.toUpperCase());
  const buildAutocontrolPdf = (entry: AutocontrolEntry) => {
    const sections: PdfTableSection[] = [
      {
        title: "Informations générales",
        columns: [
          { header: "Date", dataKey: "date", width: 24 },
          { header: "Fiche", dataKey: "fiche", width: 48 },
          { header: "Collaborateur", dataKey: "collaborateur", width: 36 },
          { header: "Article", dataKey: "article", width: 48 },
          { header: "Lot", dataKey: "lot", width: 42, tone: "lot" },
          { header: "Quantité", dataKey: "quantite", width: 22, halign: "center" },
          { header: "DLC", dataKey: "dlc", width: 24 },
          { header: "Visa manager", dataKey: "visa", width: 34, tone: entry.visaManager?.trim() ? undefined : "warning" },
        ],
        rows: [{
          date: formatDateFR(entry.controlDate),
          fiche: entry.ficheType,
          collaborateur: entry.collaborateur,
          article: entry.article,
          lot: entry.lotNumber ? formatMaybeDate(entry.lotNumber) : "—",
          quantite: entry.quantity ?? "—",
          dlc: entry.dlc ? formatDateFR(entry.dlc) : "—",
          visa: entry.visaManager?.trim() || "En attente",
        }],
      },
    ];

    if (entry.extraData?.ingredients?.length) {
      sections.push({
        title: "Ingrédients",
        columns: [
          { header: "Nom", dataKey: "name", width: 90 },
          { header: "Quantité", dataKey: "quantity", width: 45, halign: "center" },
          { header: "Lot", dataKey: "lot", width: 120, tone: "lot" },
        ],
        rows: entry.extraData.ingredients.map((i) => ({ name: i.name, quantity: ingredientQuantity(i), lot: i.lot || "—" })),
      });
    }
    if (entry.extraData?.matieresPremieres?.length) {
      sections.push({
        title: "Matières premières",
        columns: [
          { header: "Nom", dataKey: "name", width: 120 },
          { header: "Lot", dataKey: "lot", width: 135, tone: "lot" },
        ],
        rows: entry.extraData.matieresPremieres.map((m) => ({ name: m.name, lot: m.lot || "—" })),
      });
    }
    if (entry.extraData?.cleaning) {
      const perteKg = (entry.extraData as any)?.perteKg;
      if (entry.ficheType === "Cornet/Tulipe/Gaufrette" && perteKg && String(perteKg).trim() !== "") {
        const unit = CTG_UNIT_WEIGHT_KG[entry.article] ?? 0;
        const q = Number(entry.quantity);
        const prodKg = Number.isFinite(q) && q > 0 ? q * unit : 0;
        const pct = ctgPertePercent(perteKg, prodKg);
        sections.push({
          title: "Perte",
          columns: [
            { header: "Perte", dataKey: "perte", width: 60, halign: "center" },
            { header: "Production", dataKey: "prod", width: 60, halign: "center" },
            { header: "% de perte", dataKey: "pct", width: 60, halign: "center" },
          ],
          rows: [{
            perte: `${perteKg} kg`,
            prod: prodKg > 0 ? `${prodKg.toFixed(3)} kg` : "—",
            pct: formatPercent(pct),
          }],
        });
      }
      sections.push({
        title: "Nettoyage",
        columns: [
          { header: "Point de contrôle", dataKey: "label", width: 140 },
          { header: "Résultat", dataKey: "status", width: 80, halign: "center" },
        ],
        rows: Object.entries(entry.extraData.cleaning)
          .filter(([k]) => k !== "notes")
          .map(([k, v]) => ({ label: cleanLabel(k), status: formatStatus(v) })),
      });
    }
    if (entry.extraData?.managerControl) {
      sections.push({
        title: "Contrôle manager",
        columns: [
          { header: "Point de contrôle", dataKey: "label", width: 140 },
          { header: "Résultat", dataKey: "status", width: 80, halign: "center" },
        ],
        rows: Object.entries(entry.extraData.managerControl)
          .filter(([k]) => k !== "notes")
          .map(([k, v]) => ({ label: cleanLabel(k), status: formatStatus(v) })),
      });
    }

    const safe = `${entry.ficheType}-${entry.controlDate}-${entry.article}`.replace(/[^a-zA-Z0-9-_]+/g, "_");
    return {
      filename: `fiche-${safe}.pdf`,
      title: `Autocontrôle — ${entry.ficheType}`,
      subtitle: `Date : ${formatDateFR(entry.controlDate)}`,
      meta: [`Collaborateur : ${entry.collaborateur}`, `Généré le ${formatDateFR(new Date().toISOString())}`],
      sections,
    };
  };
  const downloadViewFiche = async () => {
    if (!viewEntry) return;
    toast.info("Génération du PDF...");
    try {
      await downloadStructuredPdf(buildAutocontrolPdf(viewEntry));
    } catch (err: any) {
      toast.error("Erreur PDF", { description: err?.message ?? String(err) });
    }
  };

  const handleMonthlyExport = async () => {
    if (!exportMonth) {
      toast.error("Sélectionnez un mois");
      return;
    }
    const monthEntries = entries.filter((e) => (e.controlDate ?? "").slice(0, 7) === exportMonth);
    if (monthEntries.length === 0) {
      toast.error("Aucune fiche pour ce mois");
      return;
    }
    setExportingMonth(true);
    try {
      const sections: PdfTableSection[] = [];
      // Group by fiche type, preserving FICHE_TYPES order
      for (const ficheType of FICHE_TYPES) {
        const rows = monthEntries
          .filter((e) => e.ficheType === ficheType)
          .sort((a, b) => a.controlDate.localeCompare(b.controlDate));
        if (rows.length === 0) continue;
        sections.push({
          title: `${ficheType} (${rows.length})`,
          columns: [
            { header: "Date", dataKey: "date", width: 22 },
            { header: "Collaborateur", dataKey: "collab", width: 34 },
            { header: "Article", dataKey: "article", width: 50 },
            { header: "Lot", dataKey: "lot", width: 44, tone: "lot" },
            { header: "Qté", dataKey: "qte", width: 18, halign: "center" },
            { header: "DLC", dataKey: "dlc", width: 22 },
            { header: "Visa manager", dataKey: "visa", width: 36 },
            { header: "Notes", dataKey: "notes", width: 50 },
          ],
          rows: rows.map((e) => ({
            date: formatDateFR(e.controlDate),
            collab: e.collaborateur,
            article: e.article,
            lot: e.lotNumber ? formatMaybeDate(e.lotNumber) : "—",
            qte: e.quantity ?? "—",
            dlc: e.dlc ? formatDateFR(e.dlc) : "—",
            visa: e.visaManager?.trim() || "En attente",
            notes: e.notes || "—",
          })),
        });
      }
      const [y, m] = exportMonth.split("-");
      const monthLabel = new Date(Number(y), Number(m) - 1, 1).toLocaleDateString("fr-FR", {
        month: "long",
        year: "numeric",
      });
      await downloadStructuredPdf({
        filename: `autocontroles-${exportMonth}.pdf`,
        title: "Autocontrôles — Récapitulatif mensuel",
        subtitle: `Mois : ${monthLabel}`,
        meta: [`${monthEntries.length} fiche(s)`, `Généré le ${formatDateFR(new Date().toISOString())}`],
        sections,
      });
      toast.success("PDF mensuel généré");
    } catch (err: any) {
      toast.error("Erreur PDF", { description: err?.message ?? String(err) });
    } finally {
      setExportingMonth(false);
    }
  };

  const isCtg = form.ficheType === "Cornet/Tulipe/Gaufrette";
  const isConfit = form.article === "Orange confit" || form.article === "Bigarreaux confits";
  const isDecoration = form.ficheType === "Décoration";
  const isPanache = form.ficheType === "Panaché";
  const isPerte = form.ficheType === "Suivi perte produit et casse matériel";
  const perteType: "produit" | "materiel" =
    (form.extraData as any)?.perteType === "materiel" ? "materiel" : "produit";
  const perteOptions = useMemo(() => {
    if (!isPerte) return [] as string[];
    if (perteType === "materiel") return MATERIEL_ARTICLES.map((a) => a.name);
    const stock = [...getProducts("alimentaire"), ...getProducts("emballage")].filter(p => isProductActive(p.id)).map((p) => p.name);
    const all = [
      ...stock,
      ...WEEKLY_TARTE_ARTICLES,
      ...WEEKLY_GLACE_ARTICLES,
      ...WEEKLY_NETTOYANT_ARTICLES,
    ];
    return Array.from(new Set(all.map((n) => n.trim()).filter(Boolean))).sort((a, b) =>
      a.localeCompare(b, "fr"),
    );
  }, [isPerte, perteType]);
  const isAutoDlc = shelfLifeDays != null;

  const refresh = useCallback(async () => {
    try {
      const data = await getAutocontrols();
      setEntries(data);
    } catch (e: any) {
      toast.error("Erreur de chargement", { description: e.message });
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    refresh();
    const ch = supabase
      .channel("autocontrols-rt")
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "autocontrols" },
        () => refresh()
      )
      .subscribe();
    return () => {
      supabase.removeChannel(ch);
    };
  }, [refresh]);

  // Auto-remplissage FIFO des lots CTG depuis Gestion des lots
  useEffect(() => {
    if (!isCtg) return;
    const ingredients = form.extraData?.ingredients;
    if (!ingredients || ingredients.length === 0) return;
    if (ingredients.every((i) => i.lot.trim().length > 0)) return;
    let cancelled = false;
    (async () => {
      const products = getProducts("alimentaire");
      const filled = await Promise.all(
        ingredients.map(async (ing) => {
          if (ing.lot.trim().length > 0) return ing;
          const pattern = CTG_INGREDIENT_PRODUCT_PATTERN[ing.name];
          if (!pattern) return ing;
          const prod = products.find((p) => pattern.test(p.name));
          if (!prod) return ing;
          const lot = await fetchFifoLotForProduct(prod.id);
          return lot ? { ...ing, lot } : ing;
        }),
      );
      if (cancelled) return;
      setForm((f) => {
        if (!f.extraData?.ingredients) return f;
        return { ...f, extraData: { ...f.extraData, ingredients: filled } };
      });
    })();
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isCtg, form.extraData?.ingredients?.map((i) => i.name).join("|")]);

  // N° de lot Panaché = date du jour (JJ.MM.AAAA)
  useEffect(() => {
    if (!isPanache || !form.controlDate) return;
    const [y, m, d] = form.controlDate.slice(0, 10).split("-");
    const lot = `${d}.${m}.${y}`;
    if (form.lotNumber !== lot) setForm((f) => ({ ...f, lotNumber: lot }));
  }, [isPanache, form.controlDate, form.lotNumber]);

  // Auto-remplissage des lots Panaché depuis Mouvement glaces (dernière saisie)
  useEffect(() => {
    if (!isPanache) return;
    const matieres = form.extraData?.matieresPremieres;
    if (!matieres || matieres.length === 0) return;
    if (matieres.every((m) => m.lot.trim().length > 0)) return;
    let cancelled = false;
    (async () => {
      const filled = await Promise.all(
        matieres.map(async (m) => {
          if (m.lot.trim().length > 0) return m;
          const article = PANACHE_FLAVOR_ARTICLE[m.name];
          if (!article) return m;
          const lot = await fetchLatestGlaceLot(article);
          return lot ? { ...m, lot } : m;
        }),
      );
      if (cancelled) return;
      setForm((f) => {
        if (!f.extraData?.matieresPremieres) return f;
        return { ...f, extraData: { ...f.extraData, matieresPremieres: filled } };
      });
    })();
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isPanache, form.extraData?.matieresPremieres?.map((m) => m.name).join("|")]);

  // Auto-remplissage des lots Décoration depuis Mouvement tarte (dernière saisie)
  useEffect(() => {
    if (!isDecoration) return;
    const selected = Object.entries(decoProducts).filter(
      ([, r]) => r.selected && r.lotNumber.trim().length === 0,
    );
    const needsDemi =
      decoProducts["Tarte 12"]?.selected &&
      !(decoProducts["Tarte 12"]?.lotNumberDemi ?? "").trim();
    if (selected.length === 0 && !needsDemi) return;
    let cancelled = false;
    (async () => {
      const updates: Record<string, string> = {};
      await Promise.all(
        selected.map(async ([name]) => {
          const article = DECORATION_TARTE_ARTICLE[name];
          if (!article) return;
          const lot = await fetchLatestGlaceLot(article);
          if (lot) updates[name] = lot;
        }),
      );
      const demiLot = needsDemi ? await fetchLatestGlaceLot("Demis") : null;
      if (cancelled || (Object.keys(updates).length === 0 && !demiLot)) return;
      setDecoProducts((s) => {
        const next = { ...s };
        for (const [name, lot] of Object.entries(updates)) {
          if (next[name] && !next[name].lotNumber.trim()) {
            next[name] = { ...next[name], lotNumber: lot };
          }
        }
        if (demiLot && next["Tarte 12"]?.selected && !(next["Tarte 12"].lotNumberDemi ?? "").trim()) {
          next["Tarte 12"] = { ...next["Tarte 12"], lotNumberDemi: demiLot };
        }
        return next;
      });
    })();
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [
    isDecoration,
    Object.entries(decoProducts)
      .filter(([, r]) => r.selected)
      .map(([n]) => n)
      .join("|"),
  ]);

  // Choix parmi les 3 derniers N° de lot pour chaque case auto-remplie
  const [lotChoices, setLotChoices] = useState<Record<string, string[]>>({});
  useEffect(() => {
    if (!isConfit || form.lotNumber) return;
    const first = lotChoices[confitKey(form.article)]?.[0];
    if (first) setForm((f) => (f.lotNumber ? f : { ...f, lotNumber: first }));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isConfit, form.article, lotChoices]);
  const ctgKey = (ingName: string): string | null => {
    const pattern = CTG_INGREDIENT_PRODUCT_PATTERN[ingName];
    if (!pattern) return null;
    const prod = getProducts("alimentaire").find((p) => pattern.test(p.name));
    return prod ? `p:${prod.id}` : null;
  };
  useEffect(() => {
    const keys = new Set<string>();
    if (isPanache) Object.values(PANACHE_FLAVOR_ARTICLE).forEach((a) => keys.add(`g:${a}`));
    if (isDecoration) {
      Object.values(DECORATION_TARTE_ARTICLE).forEach((a) => keys.add(`g:${a}`));
      keys.add("g:Demis");
    }
    if (isConfit) keys.add(confitKey(form.article));
    if (isCtg) (form.extraData?.ingredients ?? []).forEach((i) => {
      const k = ctgKey(i.name);
      if (k) keys.add(k);
    });
    const missing = [...keys].filter((k) => !(k in lotChoices));
    if (missing.length === 0) return;
    let cancelled = false;
    Promise.all(
      missing.map(async (k) => [k, k.startsWith("g:") ? await fetchRecentGlaceLots(k.slice(2)) : k.startsWith("a:") ? await fetchRecentAutocontrolLots(k.slice(2)) : await fetchRecentProductLots(k.slice(2))] as const),
    ).then((pairs) => {
      if (!cancelled) setLotChoices((s) => ({ ...s, ...Object.fromEntries(pairs) }));
    });
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isPanache, isDecoration, isCtg, isConfit, form.article, form.extraData?.ingredients?.map((i) => i.name).join("|")]);

  // Auto-remplissage de la DLC pour la fiche principale (Panaché, Oranges/Bigarreaux confits)
  useEffect(() => {
    const auto = autocontrolDlc(form.controlDate, shelfLifeDays);
    if (!auto) return;
    if (form.ficheType === "Cornet/Tulipe/Gaufrette") return; // géré par produit
    setForm((f) => (f.dlc === auto ? f : { ...f, dlc: auto }));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [form.ficheType, form.article, form.controlDate, shelfLifeDays]);

  // Auto-remplissage de la DLC des produits CTG (Cornet/Tulipe/Gaufrette : +20 j)
  useEffect(() => {
    if (form.ficheType !== "Cornet/Tulipe/Gaufrette") return;
    const auto = autocontrolDlc(form.controlDate, shelfLifeDays);
    if (!auto) return;
    setCtgProducts((s) => {
      let changed = false;
      const next = { ...s };
      for (const key of CTG_PRODUCTS) {
        if (next[key].dlc !== auto) {
          next[key] = { ...next[key], dlc: auto };
          changed = true;
        }
      }
      return changed ? next : s;
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [form.ficheType, form.controlDate, shelfLifeDays]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (shelfLifeQuery.isPending || shelfLifeQuery.isError) {
      toast.error("Attendez le chargement des durées de conservation ou réessayez");
      return;
    }

    const errors: string[] = [];
      // Pour Panaché on relâche l'exigence article (remplacé par matières premières)
      const formForBase = isPanache
      ? { ...form, article: form.article || "Panaché" }
      : isCtg
      ? { ...form, article: form.article || "Cornet", lotNumber: form.lotNumber || "_", quantity: form.quantity || "1", dlc: form.dlc || "" }
      : isDecoration
      ? { ...form, article: form.article || "Décoration", lotNumber: form.lotNumber || "_", quantity: form.quantity || "1", dlc: "" }
      : isPerte
      ? { ...form, lotNumber: form.lotNumber || "_", dlc: "" }
      : form;
    const baseResult = baseAutocontrolSchema.safeParse(formForBase);
    if (!baseResult.success) {
      baseResult.error.issues.forEach((i) => errors.push(i.message));
    }

    if ((isCtg || isPateFiche(form.ficheType)) && !ingredientUnitsQuery.isSuccess) {
      toast.error("Attendez le chargement des unités des ingrédients");
      return;
    }
    const extraData = isCtg && form.extraData ? { ...form.extraData, ingredients: withIngredientUnits(form.extraData.ingredients ?? [], form.ficheType, ingredientUnitsQuery.data ?? {}) } : null;
    if (isCtg) {
      const extraResult = ctgIngredientsSchema.safeParse(extraData);
      if (!extraResult.success) {
        extraResult.error.issues.forEach((i) => errors.push(i.message));
      }
      if (form.visaManager && form.visaManager.trim()) {
        const mgrRes = ctgManagerSchema.safeParse(extraData);
        if (!mgrRes.success) mgrRes.error.issues.forEach((i) => errors.push(i.message));
      }
      const selected = CTG_PRODUCTS.filter((p) => ctgProducts[p].selected);
      if (selected.length === 0) {
        errors.push("Sélectionner au moins un produit (Cornet / Tulipe / Gaufrette)");
      }
      selected.forEach((p) => {
        const row = ctgProducts[p];
        const qty = Number(row.quantity);
        if (!Number.isFinite(qty) || qty <= 0) errors.push(`${p} : quantité obligatoire`);
      });
    }

    const decorationExtra = isDecoration ? form.extraData : null;
    if (isDecoration) {
      if (form.visaManager && form.visaManager.trim()) {
        const dRes = decorationExtraSchema.safeParse(decorationExtra);
        if (!dRes.success) {
          dRes.error.issues.forEach((i) => errors.push(i.message));
        }
      }
      const selectedDeco = Object.entries(decoProducts).filter(([, r]) => r.selected);
      if (selectedDeco.length === 0) {
        errors.push("Sélectionner au moins un article décoré");
      }
      selectedDeco.forEach(([name, row]) => {
        const qty = Number(row.quantity);
        if (!Number.isFinite(qty) || qty <= 0) errors.push(`${name} : quantité obligatoire`);
        if (!row.lotNumber.trim()) errors.push(`${name} : N° de lot obligatoire`);
        else if (!isDecorationLotAllowed(row.lotNumber, lotChoices[`g:${DECORATION_TARTE_ARTICLE[name]}`] ?? [])) {
          errors.push(`${name} : choisir un lot du suivi hebdomadaire de ce PDV`);
        }
        if (name === "Tarte 12" && row.lotNumberDemi?.trim() &&
          !isDecorationLotAllowed(row.lotNumberDemi, lotChoices["g:Demis"] ?? [])) {
          errors.push(`${name} : choisir un lot Demi de ce PDV`);
        }
      });
    }

    const panacheExtra = isPanache ? form.extraData : null;
    if (isPanache) {
      const pMatRes = panacheMatieresSchema.safeParse(panacheExtra);
      if (!pMatRes.success) pMatRes.error.issues.forEach((i) => errors.push(i.message));
      if (form.visaManager && form.visaManager.trim()) {
        const pRes = panacheManagerSchema.safeParse(panacheExtra);
        if (!pRes.success) pRes.error.issues.forEach((i) => errors.push(i.message));
      }
    }

    if (isPerte) {
      if (!form.notes || form.notes.trim().length === 0) {
        errors.push("Causes : champ obligatoire");
      }
    }

    if (errors.length > 0) {
      const unique = Array.from(new Set(errors));
      toast.error("Fiche incomplète — remplissez tous les champs", {
        description: unique.slice(0, 6).join(" • ") + (unique.length > 6 ? "…" : ""),
      });
      return;
    }

    if (!baseResult.success || (isCtg && !extraData) || (isDecoration && !decorationExtra) || (isPanache && !panacheExtra)) return;
    if (!Number.isFinite(baseResult.data.quantity)) {
      toast.error("Fiche incomplète", { description: "Quantité obligatoire" });
      return;
    }

    setSubmitting(true);
    try {
      // Pour Panaché : afficher "Panaché" dans l'historique (les matières sont dans extraData)
      let articleToSave = baseResult.data.article;
      const lotToSave: string | null = baseResult.data.lotNumber;
      if (isPanache) {
        articleToSave = "Panaché";
      }
      if (isCtg) {
        const selected = CTG_PRODUCTS.filter((p) => ctgProducts[p].selected);
        const productionLot = getCtgProductionLot(baseResult.data.controlDate);
        const perteKgNum = Number((extraData as any)?.perteKg);
        const hasPerte = Number.isFinite(perteKgNum) && perteKgNum > 0;
        for (const p of selected) {
          const row = ctgProducts[p];
          const qty2 = Number(row.quantity2);
          const perEntryExtra = Number.isFinite(qty2) && qty2 > 0
            ? { ...(extraData as any), quantity2: qty2 }
            : extraData;
          // Historique lisible dans la colonne Notes : perte, production, %
          let notesToSave = baseResult.data.notes ?? "";
          if (hasPerte) {
            const q = Number(row.quantity);
            const prodKg = Number.isFinite(q) && q > 0 ? q * (CTG_UNIT_WEIGHT_KG[p] ?? 0) : 0;
            const pct = ctgPertePercent(perteKgNum, prodKg);
            const line = `Perte : ${perteKgNum} kg — Production ${p} : ${prodKg.toFixed(3)} kg — % de perte : ${formatPercent(pct)}`;
            notesToSave = notesToSave ? `${notesToSave}\n${line}` : line;
          }
          await addAutocontrol({
            ficheType: form.ficheType,
            controlDate: baseResult.data.controlDate,
            collaborateur: baseResult.data.collaborateur,
            article: p,
            lotNumber: productionLot,
            quantity: Number(row.quantity),
            dlc: row.dlc || null,
            visaManager: baseResult.data.visaManager,
            notes: notesToSave || null,
            extraData: perEntryExtra,
          });
          await syncTarteMovementEntry(
            p,
            Number(row.quantity),
            productionLot,
            baseResult.data.controlDate,
          );
          if (Number.isFinite(qty2) && qty2 > 0) {
            await syncTarteMovementEntry(
              p,
              qty2,
              productionLot,
              baseResult.data.controlDate,
            );
          }
        }
      } else if (isDecoration) {
        const selectedDeco = Object.entries(decoProducts).filter(([, r]) => r.selected);
        for (const [name, row] of selectedDeco) {
          await addAutocontrol({
            ficheType: form.ficheType,
            controlDate: baseResult.data.controlDate,
            collaborateur: baseResult.data.collaborateur,
            article: name,
            lotNumber: row.lotNumber.trim(),
            quantity: Number(row.quantity),
            dlc: null,
            visaManager: baseResult.data.visaManager,
            notes: baseResult.data.notes,
            extraData: decorationExtra,
          });
          if (name === "Tarte 12" && (row.lotNumberDemi ?? "").trim()) {
            await addAutocontrol({
              ficheType: form.ficheType,
              controlDate: baseResult.data.controlDate,
              collaborateur: baseResult.data.collaborateur,
              article: "Tarte 12 - Demi",
              lotNumber: row.lotNumberDemi!.trim(),
              quantity: Number(row.quantity),
              dlc: null,
              visaManager: baseResult.data.visaManager,
              notes: baseResult.data.notes,
              extraData: decorationExtra,
            });
          }
        }
      } else {
      await addAutocontrol({
        ficheType: form.ficheType,
        controlDate: baseResult.data.controlDate,
        collaborateur: baseResult.data.collaborateur,
        article: articleToSave,
        lotNumber: isPerte ? null : lotToSave,
        quantity: baseResult.data.quantity,
          dlc: (isDecoration || isPerte) ? null : (baseResult.data.dlc || null),
        visaManager: baseResult.data.visaManager,
        notes: baseResult.data.notes,
        extraData: isCtg
          ? extraData
          : isDecoration
            ? decorationExtra
            : isPanache
              ? panacheExtra
              : isPerte
                ? ({ perteType } as any)
                : null,
      });
      if (isPanache) {
        await syncTarteMovementEntry(
          "Panaché",
          Number(baseResult.data.quantity),
          (lotToSave ?? "").toString().trim(),
          baseResult.data.controlDate,
        );
      }
      }
      toast.success("Fiche ajoutée");
      await refresh();
      setForm({
        ...initialForm,
        ficheType: form.ficheType,
        article: DEFAULT_ARTICLE_BY_FICHE[form.ficheType] ?? "",
        extraData: isCtg ? initialCtgExtra() : isDecoration ? initialDecorationExtra() : isPanache ? initialPanacheExtra() : null,
      });
      if (isCtg) setCtgProducts(initialCtgProducts());
      if (isDecoration) setDecoProducts(initialDecoProducts());
    } catch (e: any) {
      toast.error("Erreur", { description: e.message });
    } finally {
      setSubmitting(false);
    }
  };

  const confirmDelete = async () => {
    if (!deleteId) return;
    try {
      await deleteAutocontrol(deleteId);
      toast.success("Fiche supprimée");
    } catch (e: any) {
      toast.error("Erreur", { description: e.message });
    } finally {
      setDeleteId(null);
    }
  };

  const pendingEntries = useMemo(
    () => entries.filter((e) => !e.visaManager || !e.visaManager.trim()),
    [entries],
  );
  const filtered = useMemo(
    () =>
      filterType === "__all__"
        ? entries
        : filterType === "__pending__"
        ? pendingEntries
        : filterType === "__validated__"
        ? entries.filter((e) => !!e.visaManager && !!e.visaManager.trim())
        : entries.filter((e) => e.ficheType === filterType),
    [entries, pendingEntries, filterType],
  );
  const visible = useMemo(() => filtered.slice(0, visibleCount), [filtered, visibleCount]);
  useEffect(() => {
    setVisibleCount(30);
  }, [filterType]);

  return (
    <div className="space-y-6">
      {/* Form */}
      <div className="bg-card rounded-xl border p-5 shadow-sm">
        <div className="flex items-center gap-2 mb-4">
          <ClipboardCheck className="h-5 w-5 text-primary" />
          <h2 className="text-lg font-semibold">Nouvelle fiche d'autocontrôle</h2>
        </div>
        {!showClaims && pdvId && (shelfLifeQuery.isError
          ? <p role="alert" className="mb-3 text-sm text-destructive">Impossible de charger les durées de conservation. <Button variant="outline" onClick={() => shelfLifeQuery.refetch()}>Réessayer</Button></p>
          : shelfLifeQuery.isPending
            ? <p className="mb-3 text-sm text-muted-foreground">Chargement des durées de conservation…</p>
            : isAdmin && <AutocontrolShelfLifeSettings settings={shelfLifeQuery.data ?? {}} canEdit={isAdmin} />)}
        {!showClaims && INGREDIENT_CONTROLS[form.ficheType] && (ingredientUnitsQuery.isError
          ? <p role="alert" className="mb-3 text-sm text-destructive">Impossible de charger les unités des ingrédients. <Button variant="outline" onClick={() => ingredientUnitsQuery.refetch()}>Réessayer</Button></p>
          : ingredientUnitsQuery.isPending
            ? <p className="mb-3 text-sm text-muted-foreground">Chargement des unités des ingrédients…</p>
            : <AutocontrolIngredientUnitSettings key={form.ficheType} fiche={form.ficheType} settings={ingredientUnitsQuery.data ?? {}} canEdit={isAdmin} />)}
        <div className="mb-3">
          <label htmlFor="autocontrol-type" className="text-xs font-medium text-muted-foreground">Type de fiche *</label>
          <Select
            value={showClaims ? (showClaims as string) : form.ficheType}
            onValueChange={(v) => {
              if (v === CLAIMS_FICHE) {
                setShowClaims(v);
                return;
              }
              setShowClaims(false);
              const newType = v as FicheType;
              setForm((f) => ({
                ...f,
                ficheType: newType,
                dlc: "",
                article: DEFAULT_ARTICLE_BY_FICHE[newType] ?? f.article,
                extraData:
                  newType === "Cornet/Tulipe/Gaufrette"
                    ? initialCtgExtra()
                    : newType === "Décoration"
                    ? initialDecorationExtra()
                    : newType === "Panaché"
                    ? initialPanacheExtra()
                    : null,
              }));
            }}
          >
            <SelectTrigger id="autocontrol-type"><SelectValue /></SelectTrigger>
            <SelectContent>
              {FICHE_TYPES.map((t) => (
                <SelectItem key={t} value={t}>{t}</SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        {!showClaims && isPateFiche(form.ficheType) && (
          <PateAutocontrolForm ficheType={form.ficheType} operatorOptions={operatorOptions} onSaved={refresh} shelfLifeDays={shelfLifeDays} ingredientUnits={ingredientUnitsQuery.data ?? {}} unitsReady={ingredientUnitsQuery.isSuccess} />
        )}
        {!showClaims && !isPateFiche(form.ficheType) && (
        <form onSubmit={handleSubmit} className="grid grid-cols-1 sm:grid-cols-2 gap-3">

          <div>
            <label htmlFor="autocontrol-date" className="text-xs font-medium text-muted-foreground">Date *</label>
            <Input
              id="autocontrol-date"
              type="date"
              value={form.controlDate}
              onChange={(e) => setForm((f) => ({ ...f, controlDate: e.target.value }))}
              // validated by Zod
            />
          </div>
          <div>
            <label className="text-xs font-medium text-muted-foreground">Collaborateur *</label>
            <Select
              value={form.collaborateur}
              onValueChange={(v) => setForm((f) => ({ ...f, collaborateur: v }))}
            >
              <SelectTrigger><SelectValue placeholder="Sélectionner un opérateur" /></SelectTrigger>
              <SelectContent searchable>
                {operatorOptions.map((o) => (
                  <SelectItem key={o} value={o}>{o}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          {isPerte && (
            <div className="sm:col-span-2">
              <label className="text-xs font-medium text-muted-foreground">Type de perte *</label>
              <Select
                value={perteType}
                onValueChange={(v) =>
                  setForm((f) => ({
                    ...f,
                    article: "",
                    extraData: { ...(f.extraData as any), perteType: v } as any,
                  }))
                }
              >
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="produit">Perte produit</SelectItem>
                  <SelectItem value="materiel">Casse matériel</SelectItem>
                </SelectContent>
              </Select>
            </div>
          )}

          {!isPanache && !isCtg && !isDecoration && (
          <div className="sm:col-span-2">
            <label className="text-xs font-medium text-muted-foreground">
              {isPerte ? (perteType === "materiel" ? "Matériel *" : "Produit *") : "Article / Désignation *"}
            </label>
            {isPerte ? (
              <Select
                value={form.article}
                onValueChange={(v) => setForm((f) => ({ ...f, article: v }))}
              >
                <SelectTrigger><SelectValue placeholder="Choisir..." /></SelectTrigger>
                <SelectContent className="max-h-72">
                  {perteOptions.map((opt) => (
                    <SelectItem key={opt} value={opt}>{opt}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            ) : ARTICLE_OPTIONS_BY_FICHE[form.ficheType] && ARTICLE_OPTIONS_BY_FICHE[form.ficheType]!.length > 0 ? (
              <Select
                value={form.article}
                onValueChange={(v) => setForm((f) => ({ ...f, article: v }))}
              >
                <SelectTrigger><SelectValue placeholder="Choisir..." /></SelectTrigger>
                <SelectContent>
                  {(ARTICLE_OPTIONS_BY_FICHE[form.ficheType] ?? []).map((opt) => (
                    <SelectItem key={opt} value={opt}>{opt}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            ) : (
              <Input
                value={form.article}
                onChange={(e) => setForm((f) => ({ ...f, article: e.target.value }))}
                maxLength={120}
                // validated by Zod
                placeholder={isPerte ? "Ex: Crème, matériel, ..." : undefined}
              />
            )}
          </div>
          )}

          {isDecoration && (
            <div className="sm:col-span-2 bg-muted/30 rounded-lg p-3">
              <h4 className="text-sm font-semibold mb-1">Articles décorés *</h4>
              <p className="text-xs text-muted-foreground mb-3">
                Cochez chaque article décoré et renseignez sa quantité et son N° de lot.
              </p>
              <div className="space-y-2">
                {(ARTICLE_OPTIONS_BY_FICHE["Décoration"] ?? []).map((name) => {
                  const row = decoProducts[name] ?? { selected: false, quantity: "", lotNumber: "" };
                  return (
                    <div key={name} className="border rounded-md p-2 bg-background">
                      <label className="flex items-center gap-2 cursor-pointer">
                        <Checkbox
                          checked={row.selected}
                          onCheckedChange={(v) =>
                            setDecoProducts((s) => ({ ...s, [name]: { ...row, selected: !!v } }))
                          }
                        />
                        <span className="font-medium text-sm">{name}</span>
                      </label>
                      {row.selected && (
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 mt-2">
                          <div>
                            <label className="text-xs text-muted-foreground">Quantité décorée *</label>
                            <Input
                              type="number"
                              step="any"
                              min="0.01"
                              value={row.quantity}
                              onChange={(e) =>
                                setDecoProducts((s) => ({ ...s, [name]: { ...row, quantity: e.target.value } }))
                              }
                            />
                          </div>
                          <div>
                            <label className="text-xs text-muted-foreground">N° de lot *</label>
                            <LotPicker
                              value={row.lotNumber}
                              options={lotChoices[`g:${DECORATION_TARTE_ARTICLE[name] ?? ""}`] ?? []}
                              placeholder="Auto (Mouvement tarte)"
                              onChange={(v) =>
                                setDecoProducts((s) => ({ ...s, [name]: { ...s[name], lotNumber: v } }))
                              }
                            />
                          </div>
                          {name === "Tarte 12" && (
                            <div className="sm:col-span-2">
                              <label className="text-xs text-muted-foreground">N° de lot Demi</label>
                              <LotPicker
                                value={row.lotNumberDemi ?? ""}
                                options={lotChoices["g:Demis"] ?? []}
                                placeholder="Auto (Demis – Mouvement tarte)"
                                onChange={(v) =>
                                  setDecoProducts((s) => ({ ...s, [name]: { ...s[name], lotNumberDemi: v } }))
                                }
                              />
                            </div>
                          )}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {isCtg && (
            <div className="sm:col-span-2 bg-muted/30 rounded-lg p-3">
              <h4 className="text-sm font-semibold mb-1">Produits fabriqués *</h4>
              <p className="text-xs text-muted-foreground mb-3">
                Cochez chaque produit fabriqué avec ces ingrédients et renseignez sa quantité, son N° de lot et sa DLC.
              </p>
              <div className="space-y-3">
                {CTG_PRODUCTS.map((p) => {
                  const row = ctgProducts[p];
                  return (
                    <div key={p} className="border rounded-md p-2 bg-background">
                      <label className="flex items-center gap-2 cursor-pointer">
                        <Checkbox
                          checked={row.selected}
                          onCheckedChange={(v) =>
                            setCtgProducts((s) => ({ ...s, [p]: { ...s[p], selected: !!v } }))
                          }
                        />
                        <span className="font-medium text-sm">{p}</span>
                      </label>
                      {row.selected && (
                        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 mt-2">
                          <div>
                            <label className="text-xs text-muted-foreground">Quantité *</label>
                            <Input
                              type="number"
                              step="any"
                              min="0.01"
                              value={row.quantity}
                              onChange={(e) =>
                                setCtgProducts((s) => ({ ...s, [p]: { ...s[p], quantity: e.target.value } }))
                              }
                            />
                          </div>
                          <div>
                            <label className="text-xs text-muted-foreground">Quantité 2</label>
                            <Input
                              type="number"
                              step="any"
                              min="0"
                              placeholder="Optionnel"
                              value={row.quantity2}
                              onChange={(e) =>
                                setCtgProducts((s) => ({ ...s, [p]: { ...s[p], quantity2: e.target.value } }))
                              }
                            />
                          </div>
                          <div>
                            <label className="text-xs text-muted-foreground">N° de lot *</label>
                            <Input
                              value={getCtgProductionLot(form.controlDate)}
                              readOnly
                            />
                          </div>
                          <div>
                            <label className="text-xs text-muted-foreground">DLC</label>
                            <Input
                              type="date"
                              value={row.dlc}
                              readOnly
                              disabled
                              className="bg-muted"
                            />
                          </div>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {isPanache && form.extraData?.matieresPremieres && (
            <div className="sm:col-span-2 bg-muted/30 rounded-lg p-3">
              <h4 className="text-sm font-semibold mb-2">Matières premières *</h4>
              <p className="text-xs text-muted-foreground mb-2">
                Saisissez le N° de lot pour chaque matière première.
              </p>
              <div className="space-y-2">
                {form.extraData.matieresPremieres.map((mat, idx) => (
                  <div key={mat.name} className="grid grid-cols-12 gap-2 items-center">
                    <div className="col-span-6 text-sm font-medium px-2 py-2 bg-muted/40 rounded">
                      {mat.name}
                    </div>
                    <div className="col-span-6">
                      <LotPicker
                        value={mat.lot}
                        options={lotChoices[`g:${PANACHE_FLAVOR_ARTICLE[mat.name] ?? ""}`] ?? []}
                        placeholder="N° de lot"
                        onChange={(v) =>
                          setForm((f) => {
                            const arr = [...f.extraData!.matieresPremieres!];
                            arr[idx] = { ...arr[idx], lot: v };
                            return { ...f, extraData: { ...f.extraData!, matieresPremieres: arr } };
                          })
                        }
                      />
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {isConfit && (
            <div className="sm:col-span-2">
              <label className="text-xs font-medium text-muted-foreground">N° de lot avant découpe *</label>
              <LotPicker
                value={form.lotNumber}
                options={lotChoices[confitKey(form.article)] ?? []}
                onChange={(v) => setForm((f) => ({ ...f, lotNumber: v }))}
                placeholder="N° de lot avant découpe"
              />
            </div>
          )}

          {isCtg && form.extraData && (
            <div className="sm:col-span-2">
              <h4 className="text-sm font-semibold mb-2">Ingrédients (recette)</h4>
              <div className="space-y-2">
                {form.extraData.ingredients.map((ing, idx) => (
                  <div key={idx} className="grid grid-cols-12 gap-2 items-center">
                    <div className="col-span-5 text-sm font-medium px-2 py-2 bg-muted/40 rounded">
                      {ing.name}
                      <span className="ml-1 text-xs text-muted-foreground">({ingredientUnit(ingredientUnitsQuery.data ?? {}, form.ficheType, ing.name)})</span>
                    </div>
                    <Input
                      className="col-span-3"
                      placeholder={`Quantité (${ingredientUnit(ingredientUnitsQuery.data ?? {}, form.ficheType, ing.name)})`}
                      aria-label={`Quantité de ${ing.name} (${ingredientUnit(ingredientUnitsQuery.data ?? {}, form.ficheType, ing.name)})`}
                      value={ing.quantity}
                      maxLength={80}
                      // validated by Zod
                      onChange={(e) =>
                        setForm((f) => {
                          const arr = [...f.extraData!.ingredients];
                          arr[idx] = { ...arr[idx], quantity: e.target.value };
                          return { ...f, extraData: { ...f.extraData!, ingredients: arr } };
                        })
                      }
                    />
                    <div className="col-span-4">
                      <LotPicker
                        value={ing.lot}
                        options={lotChoices[ctgKey(ing.name) ?? ""] ?? []}
                        placeholder="N° lot"
                        onChange={(v) =>
                          setForm((f) => {
                            const arr = [...f.extraData!.ingredients];
                            arr[idx] = { ...arr[idx], lot: v };
                            return { ...f, extraData: { ...f.extraData!, ingredients: arr } };
                          })
                        }
                      />
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {!isConfit && !isCtg && !isDecoration && !isPerte && (
            <div>
              <label className="text-xs font-medium text-muted-foreground">N° de lot</label>
              <Input
                value={form.lotNumber}
                onChange={(e) => setForm((f) => ({ ...f, lotNumber: e.target.value }))}
                readOnly={isPanache}
                maxLength={120}
              />
            </div>
          )}
          {!isCtg && !isDecoration && (
          <div>
            <label className="text-xs font-medium text-muted-foreground">
              {isDecoration ? "Quantité décorée" : "Quantité"}
            </label>
            <Input
              type="number"
              step="any"
              min="0.01"
              value={form.quantity}
              onChange={(e) => setForm((f) => ({ ...f, quantity: e.target.value }))}
            />
          </div>
          )}
          {!isCtg && !isPerte && (!isDecoration || isAutoDlc) && (
            <div>
              <label htmlFor="autocontrol-dlc" className="text-xs font-medium text-muted-foreground">DLC</label>
              <Input
                id="autocontrol-dlc"
                type="date"
                value={form.dlc}
                readOnly={isAutoDlc}
                disabled={isAutoDlc}
                className={isAutoDlc ? "bg-muted" : undefined}
                onChange={(e) => setForm((f) => ({ ...f, dlc: e.target.value }))}
              />
            </div>
          )}

          {isDecoration && form.extraData && (
            <div className="sm:col-span-2 bg-primary/5 rounded-lg p-3 mt-2">
              <h4 className="text-sm font-semibold mb-2">Contrôle manager</h4>
              <div className="space-y-2">
                {([
                  ["etiquettesInterneExterne", "Étiquette interne et externe"],
                  ["conformiteDecoration", "Conformité de décoration"],
                  ["etatEmballage", "État de l'emballage"],
                ] as const).map(([key, label]) => (
                  <div key={key} className="flex flex-wrap items-center justify-between gap-2 text-sm">
                    <span className="font-medium">{label}</span>
                    <div className="flex items-center gap-3">
                      {(["conforme", "non_conforme"] as const).map((status) => (
                        <label key={status} className="flex items-center gap-1 cursor-pointer">
                          <Checkbox
                            checked={(form.extraData!.managerControl as any)?.[key] === status}
                            onCheckedChange={(v) =>
                              setForm((f) => ({
                                ...f,
                                extraData: {
                                  ...(f.extraData as any),
                                  managerControl: {
                                    ...((f.extraData as any)?.managerControl ?? {}),
                                    [key]: v ? status : null,
                                  },
                                },
                              }))
                            }
                          />
                          <span className={status === "conforme" ? "text-emerald-600" : "text-destructive"}>
                            {status === "conforme" ? "Conforme" : "Non conforme"}
                          </span>
                        </label>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {isPanache && form.extraData && (
            <div className="sm:col-span-2 bg-primary/5 rounded-lg p-3 mt-2">
              <h4 className="text-sm font-semibold mb-2">Contrôle manager</h4>
              <div className="space-y-2">
                {([
                  ["etiquettes", "Étiquettes"],
                  ["poids", "Poids"],
                  ["remplissage", "Remplissage"],
                ] as const).map(([key, label]) => (
                  <div key={key} className="flex flex-wrap items-center justify-between gap-2 text-sm">
                    <span className="font-medium">{label}</span>
                    <div className="flex items-center gap-3">
                      {(["conforme", "non_conforme"] as const).map((status) => (
                        <label key={status} className="flex items-center gap-1 cursor-pointer">
                          <Checkbox
                            checked={(form.extraData!.managerControl as any)?.[key] === status}
                            onCheckedChange={(v) =>
                              setForm((f) => ({
                                ...f,
                                extraData: {
                                  ...(f.extraData as any),
                                  managerControl: {
                                    ...((f.extraData as any)?.managerControl ?? {}),
                                    [key]: v ? status : null,
                                  },
                                },
                              }))
                            }
                          />
                          <span className={status === "conforme" ? "text-emerald-600" : "text-destructive"}>
                            {status === "conforme" ? "Conforme" : "Non conforme"}
                          </span>
                        </label>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {isCtg && form.extraData && (
            <div className="sm:col-span-2 space-y-4 mt-2 border-t pt-4">
              {/* Perte (kg) */}
              <div className="bg-amber-50 border border-amber-200 rounded-lg p-3">
                <label className="text-sm font-semibold block mb-2">
                  Perte (kg)
                </label>
                <Input
                  type="number"
                  step="0.01"
                  min="0"
                  inputMode="decimal"
                  placeholder="0.00"
                  value={(form.extraData as any).perteKg ?? ""}
                  onChange={(e) =>
                    setForm((f) => ({
                      ...f,
                      extraData: { ...f.extraData!, perteKg: e.target.value } as any,
                    }))
                  }
                  className="max-w-[160px]"
                />
                {(() => {
                  const perte = Number((form.extraData as any).perteKg);
                  const prodKg = CTG_PRODUCTS.reduce((sum, p) => {
                    const row = ctgProducts[p];
                    if (!row?.selected) return sum;
                    const q = Number(row.quantity);
                    if (!Number.isFinite(q) || q <= 0) return sum;
                    return sum + q * (CTG_UNIT_WEIGHT_KG[p] ?? 0);
                  }, 0);
                  const pct = ctgPertePercent(perte, prodKg);
                  return (
                    <p className="mt-2 text-xs text-amber-800">
                      Production : <strong>{prodKg.toFixed(3)} kg</strong>
                      {" — "}
                      % de perte : <strong>{formatPercent(pct)}</strong>
                    </p>
                  );
                })()}
              </div>

              {/* Nettoyage */}
              <div className="bg-muted/30 rounded-lg p-3">
                <h4 className="text-sm font-semibold mb-2">Nettoyage</h4>
                <div className="space-y-2">
                  {([
                    ["lavageMachine", "Lavage machine"],
                    ["lavageTorchons", "Lavage torchons"],
                    ["desinfection", "Désinfection"],
                    ["rangementUstensiles", "Rangement ustensiles"],
                  ] as const).map(([key, label]) => (
                    <label key={key} className="flex items-center justify-between gap-2 text-sm cursor-pointer">
                      <span className="font-medium">{label}</span>
                      <div className="flex items-center gap-1">
                        <Checkbox
                          checked={form.extraData!.cleaning[key] === true}
                          onCheckedChange={(v) =>
                            setForm((f) => ({
                              ...f,
                              extraData: {
                                ...f.extraData!,
                                cleaning: {
                                  ...f.extraData!.cleaning,
                                  [key]: !!v,
                                },
                              },
                            }))
                          }
                        />
                        <span className="text-emerald-600">Fait</span>
                      </div>
                    </label>
                  ))}
                </div>
              </div>

              {/* Contrôle manager */}
              <div className="bg-primary/5 rounded-lg p-3">
                <h4 className="text-sm font-semibold mb-2">Contrôle manager</h4>
                <div className="space-y-2">
                  {([
                    ["etiquettes", "Étiquettes"],
                    ["cuisson", "Cuisson"],
                    ["forme", "Forme"],
                    ["nettoyage", "Nettoyage"],
                  ] as const).map(([key, label]) => (
                    <div key={key} className="flex flex-wrap items-center justify-between gap-2 text-sm">
                      <span className="font-medium">{label}</span>
                      <div className="flex items-center gap-3">
                        {(["conforme", "non_conforme"] as const).map((status) => (
                          <label key={status} className="flex items-center gap-1 cursor-pointer">
                            <Checkbox
                              checked={form.extraData!.managerControl[key] === status}
                              onCheckedChange={(v) =>
                                setForm((f) => ({
                                  ...f,
                                  extraData: {
                                    ...f.extraData!,
                                    managerControl: {
                                      ...f.extraData!.managerControl,
                                      [key]: v ? status : null,
                                    },
                                  },
                                }))
                              }
                            />
                            <span className={status === "conforme" ? "text-emerald-600" : "text-destructive"}>
                              {status === "conforme" ? "Conforme" : "Non conforme"}
                            </span>
                          </label>
                        ))}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}

          {isPerte && (
            <div className="sm:col-span-2">
              <label className="text-xs font-medium text-muted-foreground">Causes *</label>
              <Textarea
                value={form.notes ?? ""}
                onChange={(e) => setForm((f) => ({ ...f, notes: e.target.value }))}
                maxLength={1000}
                rows={3}
                placeholder="Décrire la cause de la perte ou de la casse"
              />
            </div>
          )}

          {!isPerte && (
          <div className="sm:col-span-2">
            <label className="text-xs font-medium text-muted-foreground">Visa manager</label>
            <Select
              value={form.visaManager ?? ""}
              onValueChange={(v) => setForm((f) => ({ ...f, visaManager: v }))}
            >
              <SelectTrigger><SelectValue placeholder="—" /></SelectTrigger>
              <SelectContent searchable>
                {managerOptions.map((m) => (
                  <SelectItem key={m} value={m}>{m}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          )}

          <div className="sm:col-span-2">
            <Button type="submit" disabled={submitting} className="w-full">
              <Plus className="h-4 w-4 mr-1" />
              {submitting ? "Ajout..." : "Ajouter la fiche"}
            </Button>
          </div>
        </form>
        )}
        {showClaims && (
          <Suspense fallback={<p className="text-sm text-muted-foreground">Chargement…</p>}>
            <ClaimsReturns />
          </Suspense>
        )}
      </div>


      {/* List */}
      <div className="bg-card rounded-xl border p-5 shadow-sm">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-4">
          <h3 className="text-lg font-semibold">Historique des autocontrôles</h3>
          <div className="flex flex-col sm:flex-row sm:items-center gap-2 w-full sm:w-auto">
            <div className="flex items-center gap-2">
              <Input
                type="month"
                value={exportMonth}
                onChange={(e) => setExportMonth(e.target.value)}
                className="w-full sm:w-40"
              />
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={handleMonthlyExport}
                disabled={exportingMonth}
              >
                <FileDown className="h-4 w-4 mr-1" />
                {exportingMonth ? "Génération..." : "PDF du mois"}
              </Button>
            </div>
            <Select value={filterType} onValueChange={setFilterType}>
            <SelectTrigger className="w-full sm:w-64"><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value="__all__">Toutes les fiches</SelectItem>
              <SelectItem value="__pending__">
                En attente de visa{pendingEntries.length > 0 ? ` (${pendingEntries.length})` : ""}
              </SelectItem>
              <SelectItem value="__validated__">Visées</SelectItem>
              {FICHE_TYPES.map((t) => (
                <SelectItem key={t} value={t}>{t}</SelectItem>
              ))}
            </SelectContent>
            </Select>
          </div>
        </div>

        {loading ? (
          <p className="text-sm text-muted-foreground">Chargement...</p>
        ) : filtered.length === 0 ? (
          <p className="text-sm text-muted-foreground">Aucune fiche enregistrée.</p>
        ) : (
          <div className="overflow-x-auto rounded-lg border border-border">
            <table className="w-full text-sm border-collapse">
              <thead>
                <tr className="bg-muted/80 text-left text-xs uppercase tracking-wide text-muted-foreground border-b border-border">
                  <th className="py-3 px-3 font-semibold border-r border-border/50">Date</th>
                  <th className="py-3 px-3 font-semibold border-r border-border/50">Fiche</th>
                  <th className="py-3 px-3 font-semibold border-r border-border/50">Collaborateur</th>
                  <th className="py-3 px-3 font-semibold border-r border-border/50">Article</th>
                  <th className="py-3 px-3 font-semibold border-r border-border/50">Lot</th>
                  <th className="py-3 px-3 font-semibold border-r border-border/50 text-center">Qté</th>
                  <th className="py-3 px-3 font-semibold border-r border-border/50">DLC</th>
                  <th className="py-3 px-3 font-semibold border-r border-border/50">Visa</th>
                  <th className="py-3 px-3 font-semibold border-r border-border/50">Notes</th>
                  <th className="py-3 px-3 font-semibold text-center">Actions</th>
                </tr>
              </thead>
              <tbody>
                {visible.map((e, idx) => (
                  <tr
                    key={e.id}
                    className={cn(
                      "border-b border-border/60 hover:bg-accent/30 transition-colors",
                      idx % 2 === 0 ? "bg-background" : "bg-muted/20",
                    )}
                  >
                    <td className="py-3 px-3 whitespace-nowrap border-r border-border/40 font-medium">
                      {formatDateFR(e.controlDate)}
                    </td>
                    <td className="py-3 px-3 border-r border-border/40">
                      <span className="inline-flex items-center px-2 py-0.5 rounded-md bg-primary/10 text-primary text-xs font-medium">
                        {e.ficheType}
                      </span>
                    </td>
                    <td className="py-3 px-3 border-r border-border/40">{e.collaborateur}</td>
                    <td className="py-3 px-3 border-r border-border/40 font-medium">{e.article}</td>
                    <td className="py-3 px-3 border-r border-border/40 text-xs font-mono text-muted-foreground">
                      {e.lotNumber ? formatMaybeDate(e.lotNumber) : "—"}
                    </td>
                    <td className="py-3 px-3 border-r border-border/40 text-center font-semibold tabular-nums">
                      {e.quantity ?? "—"}
                      {(e.extraData as any)?.quantity2 ? (
                        <span className="text-muted-foreground font-normal"> + {(e.extraData as any).quantity2}</span>
                      ) : null}
                    </td>
                    <td className="py-3 px-3 border-r border-border/40 whitespace-nowrap text-xs">
                      {e.dlc ? formatDateFR(e.dlc) : "—"}
                    </td>
                    <td className="py-3 px-3 border-r border-border/40">
                      {e.visaManager && e.visaManager.trim() ? (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-700 text-xs font-semibold">
                          <FileCheck className="h-3 w-3" />
                          {e.visaManager}
                        </span>
                      ) : (
                        <span className="inline-flex items-center px-2 py-0.5 rounded-full bg-amber-100 text-amber-700 text-xs font-semibold">
                          En attente
                        </span>
                      )}
                    </td>
                    <td className="py-3 px-3 border-r border-border/40 max-w-[260px]">
                      {e.extraData ? (
                        <details className="text-xs">
                          <summary className="cursor-pointer text-primary font-medium hover:underline">Voir détails</summary>
                          <div className="mt-2 space-y-2 p-2 bg-muted/40 rounded-md border border-border/50">
                            {e.extraData.ingredients && e.extraData.ingredients.length > 0 && (
                              <div>
                                <strong className="text-xs uppercase tracking-wide text-muted-foreground">Ingrédients</strong>
                                <ul className="mt-1 ml-3 list-disc space-y-0.5">
                                  {e.extraData.ingredients.map((i, k) => (
                                    <li key={k}>
                                      {i.name} — {ingredientQuantity(i)} (lot {i.lot || "—"})
                                    </li>
                                  ))}
                                </ul>
                              </div>
                            )}
                            {e.extraData.matieresPremieres && e.extraData.matieresPremieres.length > 0 && (
                              <div>
                                <strong className="text-xs uppercase tracking-wide text-muted-foreground">Matières premières</strong>
                                <ul className="mt-1 ml-3 list-disc space-y-0.5">
                                  {e.extraData.matieresPremieres.map((m, k) => (
                                    <li key={k}>{m.name} — lot {m.lot || "—"}</li>
                                  ))}
                                </ul>
                              </div>
                            )}
                            {e.extraData.cleaning && (
                              <div>
                                {e.ficheType === "Cornet/Tulipe/Gaufrette" && (e.extraData as any)?.perteKg && (
                                  <div className="mb-1 text-xs">
                                    <strong className="uppercase tracking-wide text-muted-foreground">Perte :</strong>{" "}
                                    <span className="font-medium text-amber-700">{(e.extraData as any).perteKg} kg</span>
                                    {(() => {
                                      const unit = CTG_UNIT_WEIGHT_KG[e.article] ?? 0;
                                      const q = Number(e.quantity);
                                      const prodKg = Number.isFinite(q) && q > 0 ? q * unit : 0;
                                      const pct = ctgPertePercent((e.extraData as any).perteKg, prodKg);
                                      return pct !== null ? (
                                        <span className="ml-2 text-amber-800">
                                          ({formatPercent(pct)} de la production)
                                        </span>
                                      ) : null;
                                    })()}
                                  </div>
                                )}
                                <strong className="text-xs uppercase tracking-wide text-muted-foreground">Nettoyage</strong>{" "}
                                <div className="mt-1 flex flex-wrap gap-1">
                                  {Object.entries(e.extraData.cleaning)
                                    .filter(([k]) => k !== "notes")
                                    .map(([k, v]) => (
                                      <span
                                        key={k}
                                        className={cn(
                                          "inline-flex items-center px-1.5 py-0.5 rounded text-[10px] font-medium",
                                          v === true || v === "conforme"
                                            ? "bg-emerald-100 text-emerald-700"
                                            : "bg-muted text-muted-foreground",
                                        )}
                                      >
                                        {k.replace(/([A-Z])/g, " $1").replace(/^./, (c) => c.toUpperCase())}: {v === true || v === "conforme" ? "✓" : "—"}
                                      </span>
                                    ))}
                                </div>
                              </div>
                            )}
                            {e.extraData.managerControl && (
                              <div>
                                <strong className="text-xs uppercase tracking-wide text-muted-foreground">Contrôle manager</strong>{" "}
                                <div className="mt-1 flex flex-wrap gap-1">
                                  {Object.entries(e.extraData.managerControl)
                                    .filter(([k]) => k !== "notes")
                                    .map(([k, v]) => (
                                      <span
                                        key={k}
                                        className={cn(
                                          "inline-flex items-center px-1.5 py-0.5 rounded text-[10px] font-medium",
                                          v === "conforme" || v === true
                                            ? "bg-emerald-100 text-emerald-700"
                                            : v === "non_conforme"
                                            ? "bg-red-100 text-red-700"
                                            : "bg-muted text-muted-foreground",
                                        )}
                                      >
                                        {k.replace(/([A-Z])/g, " $1").replace(/^./, (c) => c.toUpperCase())}: {v === "conforme" || v === true ? "✓" : v === "non_conforme" ? "✗" : "—"}
                                      </span>
                                    ))}
                                </div>
                              </div>
                            )}
                          </div>
                        </details>
                      ) : (
                        <span className="truncate block text-muted-foreground">—</span>
                      )}
                    </td>
                    <td className="py-3 px-3">
                      <div className="flex items-center justify-center gap-1">
                        {!e.visaManager?.trim() && (
                          <Button
                            size="sm"
                            variant="ghost"
                            title="Compléter la fiche"
                            onClick={() => {
                              setEditEntry(e);
                              setEditVisa(e.visaManager ?? "");
                              setEditExtra(
                                e.extraData
                                  ? JSON.parse(JSON.stringify(e.extraData))
                                  : null,
                              );
                              setEditFields({
                                quantity: e.quantity != null ? String(e.quantity) : "",
                                quantity2:
                                  (e.extraData as any)?.quantity2 != null
                                    ? String((e.extraData as any).quantity2)
                                    : "",
                                lotNumber: e.lotNumber ?? "",
                                dlc: e.dlc ?? "",
                              });
                            }}
                          >
                            <FileCheck className="h-4 w-4 text-primary" />
                          </Button>
                        )}
                        <Button
                          size="sm"
                          variant="ghost"
                          title="Voir / Imprimer / Télécharger PDF"
                          onClick={() => setViewEntry(e)}
                        >
                          <Eye className="h-4 w-4 text-primary" />
                        </Button>
                        <Button
                          size="sm"
                          variant="ghost"
                          onClick={() => {
                            if (can("delete_autocontrol")) {
                              setDeleteId(e.id);
                            } else {
                              toast.error("Opération non autorisée");
                            }
                          }}
                        >
                          <Trash2 className="h-4 w-4 text-destructive" />
                        </Button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            {visible.length < filtered.length && (
              <div className="flex justify-center p-3">
                <Button type="button" variant="outline" size="sm" onClick={() => setVisibleCount((c) => c + 30)}>
                  Afficher plus ({filtered.length - visible.length} restantes)
                </Button>
              </div>
            )}
          </div>
        )}
      </div>

      <AlertDialog open={deleteId !== null} onOpenChange={(open) => !open && setDeleteId(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Confirmer la suppression</AlertDialogTitle>
            <AlertDialogDescription>
              Voulez-vous vraiment supprimer cette fiche d'autocontrôle ?
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Annuler</AlertDialogCancel>
            <AlertDialogAction onClick={confirmDelete} className="bg-destructive text-destructive-foreground hover:bg-destructive/90">
              Supprimer
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      <Dialog
        open={editEntry !== null}
        onOpenChange={(open) => {
          if (!open) {
            setEditEntry(null);
            setEditExtra(null);
            setEditVisa("");
            setEditFields({ quantity: "", quantity2: "", lotNumber: "", dlc: "" });
          }
        }}
      >
        <DialogContent className="max-w-lg max-h-[85vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Compléter la fiche</DialogTitle>
          </DialogHeader>
          {editEntry && (
            <div className="space-y-4 text-sm">
              <div className="bg-muted/40 rounded p-3 space-y-1 text-xs">
                <div><strong>{editEntry.ficheType}</strong> — {formatDateFR(editEntry.controlDate)}</div>
                <div>Collaborateur : {editEntry.collaborateur}</div>
                <div>Article : {editEntry.article} {editEntry.lotNumber ? `(lot ${formatMaybeDate(editEntry.lotNumber)})` : ""}</div>
                <div>Quantité : {editEntry.quantity ?? "—"}{editEntry.dlc ? ` • DLC ${formatDateFR(editEntry.dlc)}` : ""}</div>
              </div>

              {editEntry.ficheType === "Cornet/Tulipe/Gaufrette" && editExtra && (
                <>
                  <div className="bg-muted/30 rounded-lg p-3">
                    <h4 className="text-sm font-semibold mb-2">Produit — {editEntry.article}</h4>
                    <div className="grid grid-cols-2 gap-2">
                      <div>
                        <label className="text-xs text-muted-foreground">Quantité *</label>
                        <Input
                          type="number"
                          step="any"
                          min="0.01"
                          value={editFields.quantity}
                          readOnly
                          disabled
                        />
                      </div>
                      <div>
                        <label className="text-xs text-muted-foreground">Quantité 2</label>
                        <Input
                          type="number"
                          step="any"
                          min="0"
                          placeholder="Optionnel"
                          value={editFields.quantity2}
                          onChange={(e) => setEditFields((f) => ({ ...f, quantity2: e.target.value }))}
                        />
                      </div>
                      <div>
                        <label className="text-xs text-muted-foreground">N° de lot *</label>
                        <Input
                          value={editFields.lotNumber}
                          maxLength={120}
                          readOnly
                          disabled
                        />
                      </div>
                      <div>
                        <label className="text-xs text-muted-foreground">DLC</label>
                        <Input
                          type="date"
                          value={editFields.dlc}
                          readOnly
                          disabled
                          className="bg-muted"
                          onChange={(e) => setEditFields((f) => ({ ...f, dlc: e.target.value }))}
                        />
                      </div>
                    </div>
                  </div>
                  <div className="bg-amber-50 border border-amber-200 rounded-lg p-3">
                    <label className="text-sm font-semibold block mb-2">
                      Perte (kg)
                    </label>
                    <Input
                      type="number"
                      step="0.01"
                      min="0"
                      inputMode="decimal"
                      placeholder="0.00"
                      value={(editExtra as any)?.perteKg ?? ""}
                      onChange={(e) =>
                        setEditExtra((x) => ({ ...(x as any), perteKg: e.target.value }))
                      }
                      className="max-w-[160px]"
                    />
                    {(() => {
                      const unit = CTG_UNIT_WEIGHT_KG[editEntry.article] ?? 0;
                      const q = Number(editFields.quantity);
                      const prodKg = Number.isFinite(q) && q > 0 ? q * unit : 0;
                      const pct = ctgPertePercent((editExtra as any)?.perteKg, prodKg);
                      return (
                        <p className="mt-2 text-xs text-amber-800">
                          Production ({editEntry.article}) : <strong>{prodKg.toFixed(3)} kg</strong>
                          {" — "}
                          % de perte : <strong>{formatPercent(pct)}</strong>
                        </p>
                      );
                    })()}
                  </div>
                  <div className="bg-muted/30 rounded-lg p-3">
                    <h4 className="text-sm font-semibold mb-2">Nettoyage</h4>
                    <div className="space-y-2">
                      {([
                        ["lavageMachine", "Lavage machine"],
                        ["lavageTorchons", "Lavage torchons"],
                        ["desinfection", "Désinfection"],
                        ["rangementUstensiles", "Rangement ustensiles"],
                      ] as const).map(([key, label]) => (
                        <label key={key} className="flex items-center justify-between gap-2 cursor-pointer">
                          <span className="font-medium">{label}</span>
                          <div className="flex items-center gap-1">
                            <Checkbox
                              checked={(editExtra.cleaning as any)?.[key] === true}
                              onCheckedChange={(v) =>
                                setEditExtra((x) => ({
                                  ...(x as any),
                                  cleaning: { ...((x as any)?.cleaning ?? {}), [key]: !!v },
                                }))
                              }
                            />
                            <span className="text-emerald-600">Fait</span>
                          </div>
                        </label>
                      ))}
                    </div>
                  </div>
                  <ManagerControlEditor
                    extra={editExtra}
                    onChange={setEditExtra}
                    fields={[
                      ["etiquettes", "Étiquettes"],
                      ["cuisson", "Cuisson"],
                      ["forme", "Forme"],
                      ["nettoyage", "Nettoyage"],
                    ]}
                  />
                </>
              )}

              {editEntry.ficheType === "Décoration" && (
                <ManagerControlEditor
                  extra={editExtra ?? initialDecorationExtra()}
                  onChange={setEditExtra}
                  fields={[
                    ["etiquettesInterneExterne", "Étiquette interne et externe"],
                    ["conformiteDecoration", "Conformité de décoration"],
                    ["etatEmballage", "État de l'emballage"],
                  ]}
                />
              )}

              {editEntry.ficheType === "Panaché" && (
                <ManagerControlEditor
                  extra={editExtra ?? { managerControl: {} } as any}
                  onChange={setEditExtra}
                  fields={[
                    ["etiquettes", "Étiquettes"],
                    ["poids", "Poids"],
                    ["remplissage", "Remplissage"],
                  ]}
                />
              )}

              {isPateFiche(editEntry.ficheType) && (
                <ManagerControlEditor
                  extra={editExtra ?? { managerControl: {} }}
                  onChange={setEditExtra}
                  fields={PATE_MANAGER_CONTROLS.map((c) => [c.key, c.label])}
                />
              )}

              <div>
                <label className="text-xs font-medium text-muted-foreground">Visa manager</label>
                <Select
                  value={editVisa ?? ""}
                  onValueChange={(v) => setEditVisa(v)}
                >
                  <SelectTrigger><SelectValue placeholder="—" /></SelectTrigger>
                  <SelectContent searchable>
                    {managerOptions.map((m) => (
                      <SelectItem key={m} value={m}>{m}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>
          )}
          <DialogFooter>
            <Button
              variant="ghost"
              onClick={() => setEditEntry(null)}
            >
              Annuler
            </Button>
            <Button
              disabled={savingEdit}
              onClick={async () => {
                if (!editEntry) return;
                setSavingEdit(true);
                try {
                  const isCtgEdit = editEntry.ficheType === "Cornet/Tulipe/Gaufrette";
                  if (isPateFiche(editEntry.ficheType)) {
                    const errors = validatePateManager(editVisa, editExtra?.managerControl ?? {});
                    if (errors.length) throw new Error(errors.join(" • "));
                  }
                  let nextExtra: any = editExtra;
                  const patch: any = {
                    visaManager: editVisa.trim() || (null as any),
                    extraData: editExtra,
                  };
                  if (isCtgEdit) {
                    const qty = Number(editFields.quantity);
                    if (!Number.isFinite(qty) || qty <= 0) {
                      throw new Error("Quantité invalide");
                    }
                    if (!editFields.lotNumber.trim()) {
                      throw new Error("N° de lot obligatoire");
                    }
                    const qty2 = Number(editFields.quantity2);
                    nextExtra = { ...(editExtra as any) };
                    if (Number.isFinite(qty2) && qty2 > 0) {
                      nextExtra.quantity2 = qty2;
                    } else {
                      delete nextExtra.quantity2;
                    }
                    patch.extraData = nextExtra;
                    patch.quantity = qty;
                    patch.lotNumber = editFields.lotNumber.trim();
                    patch.dlc = editFields.dlc || null;
                  }
                  await updateAutocontrol(editEntry.id, patch);
                  if (isCtgEdit) {
                    const qty2New = Number(editFields.quantity2);
                    const prevQty2 = Number((editExtra as any)?.quantity2 ?? 0);
                    const delta = (Number.isFinite(qty2New) && qty2New > 0 ? qty2New : 0) - (Number.isFinite(prevQty2) ? prevQty2 : 0);
                    if (delta > 0) {
                      await syncTarteMovementEntry(
                        editEntry.article,
                        delta,
                        editFields.lotNumber.trim(),
                        editEntry.controlDate,
                      );
                    }
                  }
                  toast.success("Fiche mise à jour");
                  setEditEntry(null);
                  setEditExtra(null);
                  setEditVisa("");
                  setEditFields({ quantity: "", quantity2: "", lotNumber: "", dlc: "" });
                  await refresh();
                } catch (err: any) {
                  toast.error("Erreur", { description: err.message });
                } finally {
                  setSavingEdit(false);
                }
              }}
            >
              {savingEdit ? "Enregistrement..." : "Enregistrer"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog
        open={viewEntry !== null}
        onOpenChange={(open) => { if (!open) setViewEntry(null); }}
      >
        <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="flex items-center justify-between gap-2">
              <span>Fiche d'autocontrôle</span>
              <div className="flex items-center gap-2 no-print mr-6">
                <Button size="sm" variant="outline" onClick={printViewFiche}>
                  <Printer className="h-4 w-4 mr-1" /> Imprimer
                </Button>
                <Button size="sm" variant="outline" onClick={downloadViewFiche}>
                  <FileDown className="h-4 w-4 mr-1" /> Télécharger PDF
                </Button>
              </div>
            </DialogTitle>
          </DialogHeader>
          {viewEntry && (
            <div ref={viewRef} className="bg-background p-4 space-y-4 text-sm">
              <div className="border-b pb-2">
                <h2 className="text-lg font-bold">{viewEntry.ficheType}</h2>
                <p className="text-xs text-muted-foreground">
                  Date : {formatDateFR(viewEntry.controlDate)} • Collaborateur : {viewEntry.collaborateur}
                </p>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div><span className="text-muted-foreground">Article :</span> <strong>{viewEntry.article}</strong></div>
                <div><span className="text-muted-foreground">Lot :</span> {viewEntry.lotNumber ? formatMaybeDate(viewEntry.lotNumber) : "—"}</div>
                <div>
                  <span className="text-muted-foreground">Quantité :</span> {viewEntry.quantity ?? "—"}
                  {(viewEntry.extraData as any)?.quantity2
                    ? ` (+ ${(viewEntry.extraData as any).quantity2})`
                    : ""}
                </div>
                <div><span className="text-muted-foreground">DLC :</span> {viewEntry.dlc ? formatDateFR(viewEntry.dlc) : "—"}</div>
                <div className="col-span-2">
                  <span className="text-muted-foreground">Visa manager :</span>{" "}
                  {viewEntry.visaManager?.trim() ? <strong>{viewEntry.visaManager}</strong> : <em className="text-amber-600">En attente</em>}
                </div>
              </div>

              {viewEntry.extraData?.ingredients && viewEntry.extraData.ingredients.length > 0 && (
                <div>
                  <h3 className="font-semibold mb-1">Ingrédients</h3>
                  <table className="w-full text-xs border">
                    <thead className="bg-muted">
                      <tr>
                        <th className="text-left p-1.5 border">Nom</th>
                        <th className="text-left p-1.5 border">Quantité</th>
                        <th className="text-left p-1.5 border">Lot</th>
                      </tr>
                    </thead>
                    <tbody>
                      {viewEntry.extraData.ingredients.map((i, k) => (
                        <tr key={k}>
                          <td className="p-1.5 border">{i.name}</td>
                          <td className="p-1.5 border">{ingredientQuantity(i)}</td>
                          <td className="p-1.5 border">{i.lot || "—"}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}

              {viewEntry.extraData?.matieresPremieres && viewEntry.extraData.matieresPremieres.length > 0 && (
                <div>
                  <h3 className="font-semibold mb-1">Matières premières</h3>
                  <table className="w-full text-xs border">
                    <thead className="bg-muted">
                      <tr>
                        <th className="text-left p-1.5 border">Nom</th>
                        <th className="text-left p-1.5 border">Lot</th>
                      </tr>
                    </thead>
                    <tbody>
                      {viewEntry.extraData.matieresPremieres.map((m, k) => (
                        <tr key={k}>
                          <td className="p-1.5 border">{m.name}</td>
                          <td className="p-1.5 border">{m.lot || "—"}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}

              {viewEntry.extraData?.cleaning && (
                <div>
                  {viewEntry.ficheType === "Cornet/Tulipe/Gaufrette" && (viewEntry.extraData as any)?.perteKg && (
                    <div className="mb-2 text-sm">
                      <strong>Perte :</strong> {(viewEntry.extraData as any).perteKg} kg
                      {(() => {
                        const unit = CTG_UNIT_WEIGHT_KG[viewEntry.article] ?? 0;
                        const q = Number(viewEntry.quantity);
                        const prodKg = Number.isFinite(q) && q > 0 ? q * unit : 0;
                        const pct = ctgPertePercent((viewEntry.extraData as any).perteKg, prodKg);
                        return pct !== null ? (
                          <span className="ml-2 text-amber-700">
                            — Production : {prodKg.toFixed(3)} kg — % de perte : <strong>{formatPercent(pct)}</strong>
                          </span>
                        ) : null;
                      })()}
                    </div>
                  )}
                  <h3 className="font-semibold mb-1">Nettoyage</h3>
                  <ul className="text-xs space-y-1">
                    {Object.entries(viewEntry.extraData.cleaning)
                      .filter(([k]) => k !== "notes")
                      .map(([k, v]) => (
                        <li key={k}>
                          {k} : {v === true || v === "conforme" ? "✓ Fait" : "—"}
                        </li>
                      ))}
                  </ul>
                </div>
              )}

              {viewEntry.extraData?.managerControl && (
                <div>
                  <h3 className="font-semibold mb-1">Contrôle manager</h3>
                  <ul className="text-xs space-y-1">
                    {Object.entries(viewEntry.extraData.managerControl)
                      .filter(([k]) => k !== "notes")
                      .map(([k, v]) => (
                        <li key={k}>
                          {k} :{" "}
                          {v === "conforme" || v === true
                            ? "✓ Conforme"
                            : v === "non_conforme"
                              ? "✗ Non conforme"
                              : "—"}
                        </li>
                      ))}
                  </ul>
                </div>
              )}
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}

function ManagerControlEditor({
  extra,
  onChange,
  fields,
}: {
  extra: CtgExtraData | null;
  onChange: (v: CtgExtraData | null) => void;
  fields: ReadonlyArray<readonly [string, string]>;
}) {
  return (
    <div className="bg-primary/5 rounded-lg p-3">
      <h4 className="text-sm font-semibold mb-2">Contrôle manager</h4>
      <div className="space-y-2">
        {fields.map(([key, label]) => (
          <div key={key} className="flex flex-wrap items-center justify-between gap-2 text-sm">
            <span className="font-medium">{label}</span>
            <div className="flex items-center gap-3">
              {(["conforme", "non_conforme"] as const).map((status) => (
                <label key={status} className="flex items-center gap-1 cursor-pointer">
                  <Checkbox
                    checked={(extra?.managerControl as any)?.[key] === status}
                    onCheckedChange={(v) =>
                      onChange({
                        ...(extra as any),
                        managerControl: {
                          ...((extra as any)?.managerControl ?? {}),
                          [key]: v ? status : null,
                        },
                      })
                    }
                  />
                  <span className={status === "conforme" ? "text-emerald-600" : "text-destructive"}>
                    {status === "conforme" ? "Conforme" : "Non conforme"}
                  </span>
                </label>
              ))}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
