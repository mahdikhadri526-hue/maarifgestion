import { NameSelect } from "@/components/ui/name-select";
import { canEditStockDate, canEditPiecesPerKg, stockCurrentDay } from "@/lib/stockEditRules";
import { useStockCategories } from "@/hooks/useStockCategories";
import { useGlaceGrammages } from "@/hooks/useGlaceGrammages";
import { useState, useEffect, useDeferredValue, useMemo, useRef } from "react";
import {
  MACARON_ARTICLES, MACARON_AGG_ID, SIROP_AGG_ID, CHANTILLY_AGG_ID, AMANDES_AGG_ID,
  NESPRESSO_AGG_ID_CONST, NUTELLA_NESTLE_AGG_ID, THE_AROMATISE_AGG_ID,
  SIROP_CHOCOLAT_ALI_ID, NUTELLA_ALI_ID, NESTLE_CARAMEL_ALI_ID,
  SIROP_CARAMEL_WEEKLY_ARTICLE, CHANTILLY_WEEKLY_ARTICLE, AMANDES_WEEKLY_ARTICLE,
  EXTRA_AGG_IDS, isReadOnlyAggId, DAYS,
  buildWeeklyAggregateTotals, formatISODate, numericValue, parseISODate, trackingDate,
  type WeeklyTrackingOrderRecord,
} from "@/lib/stockWeeklyAggregates";
import {
  Category,
  visibleProductRows,
  visibleOrderItems,
  UnitType,
  setProductUnit,
  resolveStockDisplayUnit,
  getMovements,
  getGlaceAggregateForRange,
  getToppingsDailyHistory,
  getInitialStocks,
  getProductUnits,
  getProductUnitConfigs,
  movementPiecesToDisplay,
  roundStockQuantity,
  movementFlow,
  setInitialStock,
  getGlaceBreakdownForRange,
  TOPPINGS_ALI_PRODUCT_IDS,
  TOPPINGS_WEEKLY_ARTICLES,
  getToppingsBreakdown,
  HIDE_PIECE_PRODUCTS,
  type ProductUnitConfig,
  type AggregateBreakdownRow,
} from "@/lib/stockData";
import { isRequisitionProduct } from "@/lib/requisitionData";
import { useStockLevels } from "@/hooks/useStockData";
import { fetchAllRows } from "@/lib/supabasePaginate";
import { cached } from "@/lib/requestCache";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Search, Save, History, Trash2, FileDown, Eye, EyeOff, Pencil } from "lucide-react";
import { useMiseEnPlace, MiseEnPlaceInput } from "@/components/MiseEnPlaceCell";
import { weekStartOf, inventoryDayOfWeek, getMiseEnPlaceClosingForPeriod, canEditMiseEnPlace, canEditPackagingMep, type PackagingMepInputs } from "@/lib/miseEnPlaceData";
import { getOperators } from "@/lib/operators";
import { useOperators } from "@/lib/roster";
import { toast } from "sonner";
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter, DialogTrigger,
} from "@/components/ui/dialog";
import logo from "@/assets/logo.jpeg";
import { useAuth } from "@/contexts/AuthContext";
import { ENABLE_ORDER_COLUMNS } from "@/lib/featureFlags";
import { supabase } from "@/lib/db";
import { cn, formatDateFR } from "@/lib/utils";
import { stockReferenceQuantity, sumStockReferenceSources } from "@/lib/stockReference";
import { dailyMepValues, emballageMepTotal, mepPiecesFromGrams } from "@/lib/emballageMep";
import { sortiesTotalFromBalance, stockTotalFromRemaining, loadPreviousStockTotals, stockCarryPeriodForFilter } from "@/lib/stockInitialTotal";
import { downloadStructuredPdf } from "@/lib/printExport";
import { WEEKLY_FRUIT_ARTICLES as FRUIT_ARTICLES, WEEKLY_NETTOYANT_ARTICLES as NETTOYANT_ARTICLES, WEEKLY_ALL_ARTICLES as ALL_WEEKLY_ARTICLES } from "@/lib/weeklyArticles";
import { applyWeeklyArticleSettings, isWeeklyArticleVisible, type WeeklyCategory } from "@/lib/weeklyArticleSettings";
import { useWeeklyArticleSettings } from "@/hooks/useWeeklyArticleSettings";
import { STOCK_TARTE_ARTICLES as TARTE_ARTICLES, stockRecipeIngredientId, getStockRecipeAggregates } from "@/lib/stockRecipeIngredients";
import { StockColumnHeaders } from "@/components/StockColumnHeaders";
import { WeeklyStockColumns } from "@/components/WeeklyStockColumns";
import { createStockReferenceSaver, type StockReferencePatch } from "@/lib/stockReferenceSave";
import { GlaceStockDetails } from "@/components/GlaceStockDetails";
import { CustomStockGroups } from "@/components/CustomStockGroups";
import { AggregateSourceDetails } from "@/components/AggregateSourceDetails";
import { getSourceDailyDetails, type SourceDailyDetail } from "@/lib/stockData";
import type { GlaceStockDetail } from "@/lib/glaceStockAggregate";
import { canInitializeStockTotal, loadStockTotalOpenings, type StockTotalOpening } from "@/lib/stockTotalOpening";
import { useWeeklyFollowups, useBuiltinFollowupsOff } from "@/hooks/useWeeklyFollowups";
import { followupFicheKey, isStockFollowupCategory, visibleFollowups, visibleStockFollowupCategories } from "@/lib/weeklyFollowups";
import { StockTotalOpeningDialog, type StockTotalOpeningTarget } from "@/components/StockTotalOpeningDialog";

const GLACE_ARTICLES = [
  "Nougat", "Praliné", "Vanille", "Chocolat", "Pistache", "Caramel", "Moka",
  "Parfait", "Fraise", "Framboise", "Orange", "Mangue", "Citron", "Pêche",
  "Banane", "Citron menthe", "Orange cannelle", "Réglisse",
  "Crème fraîche (mousse fouettée)",
];

const UNITS: UnitType[] = ["PIECE", "KILO", "LITRE", "PAQUET", "COLIS", "ROULEAU"];
const UNIT_LABELS: Record<UnitType, string> = { PIECE: "Pièce", KILO: "Kilo", LITRE: "Litre", PAQUET: "Paquet", COLIS: "Colis", ROULEAU: "Rouleau" };
// Arrondit toujours à la valeur supérieure au multiple de 5 (2 → 5, 11 → 15).
function ceilTo5(n: number) {
  if (!isFinite(n) || n <= 0) return 0;
  return Math.ceil(n / 5) * 5;
}

// Décale une date ISO de n jours (utilisé pour borner week_start côté serveur).
function shiftISO(iso: string, days: number) {
  const d = parseISODate(iso);
  d.setDate(d.getDate() + days);
  return formatISODate(d);
}

// Bornes de semaines à charger selon le filtre période (évite de tout télécharger).
function weekRangeFilter(
  mode: string,
  day: string,
  month: string,
  start: string,
  end: string,
): { from?: string } {
  let s: string | undefined;
  let e: string | undefined;
  if (mode === "day" && day) { s = day; e = day; }
  else if (mode === "month" && month) { s = `${month}-01`; e = `${month}-31`; }
  else if (mode === "period") { s = start || undefined; e = end || undefined; }
  // une semaine peut démarrer jusqu'à 7 jours avant la période
  void e;
  // Pas de borne haute : le "stock actuel" doit toujours refléter les dernières saisies.
  return { from: s ? shiftISO(s, -7) : undefined };
}

function buildWeeklyOrderRows(
  records: WeeklyTrackingOrderRecord[],
  articles: readonly string[],
  isInSelectedPeriod: (date: string) => boolean,
) {
  type DayBucket = { si: number | null; entrees: number; explicitSorties: number };
  const articleSet = new Set(articles);
  const byArticle = new Map<string, Map<string, DayBucket>>();
  const ensureBucket = (article: string, date: string) => {
    if (!byArticle.has(article)) byArticle.set(article, new Map());
    const days = byArticle.get(article)!;
    if (!days.has(date)) days.set(date, { si: null, entrees: 0, explicitSorties: 0 });
    return days.get(date)!;
  };

  records.forEach((r) => {
    const article = (r.article ?? "").trim();
    if (!articleSet.has(article)) return;
    const dayIdx = DAYS.indexOf(r.day_of_week as typeof DAYS[number]);
    if (dayIdx < 0 || !r.week_start) return;
    const bucket = ensureBucket(article, trackingDate(r.week_start, dayIdx));
    if (r.stock_initial !== "" && r.stock_initial != null) bucket.si = numericValue(r.stock_initial);
    bucket.entrees += numericValue(r.entrees);
    if (r.sorties !== "" && r.sorties != null) bucket.explicitSorties += numericValue(r.sorties);
  });

  const totals: Record<string, number> = {};
  const latestStock: Record<string, number> = {};
  articles.forEach((article) => {
    totals[article] = 0;
    latestStock[article] = 0;
  });

  byArticle.forEach((days, article) => {
    const entries = Array.from(days.entries()).sort(([a], [b]) => a.localeCompare(b));
    const closedDates = new Set<string>();
    let prevSI: number | null = null;
    let spanStart: string | null = null;
    let pendingEntries = 0;
    let firstEntryDate: string | null = null;

    for (const [date, bucket] of entries) {
      if (bucket.si != null) {
        if (prevSI != null && spanStart) {
          const sortie = Math.max(0, prevSI + pendingEntries - bucket.si);
          if (isInSelectedPeriod(spanStart)) totals[article] += sortie;
          for (let d = parseISODate(spanStart); formatISODate(d) < date; d.setDate(d.getDate() + 1)) {
            closedDates.add(formatISODate(d));
          }
        } else if (prevSI == null && pendingEntries > 0 && firstEntryDate) {
          // Article récent : premières entrées avant tout comptage → stock initial 0.
          const sortie = Math.max(0, pendingEntries - bucket.si);
          if (isInSelectedPeriod(firstEntryDate)) totals[article] += sortie;
          for (let d = parseISODate(firstEntryDate); formatISODate(d) < date; d.setDate(d.getDate() + 1)) {
            closedDates.add(formatISODate(d));
          }
        }
        prevSI = bucket.si;
        spanStart = date;
        pendingEntries = bucket.entrees;
        latestStock[article] = bucket.si;
      } else {
        if (prevSI == null && firstEntryDate == null && bucket.entrees > 0) firstEntryDate = date;
        pendingEntries += bucket.entrees;
      }
    }

    entries.forEach(([date, bucket]) => {
      if (bucket.explicitSorties > 0 && !closedDates.has(date) && isInSelectedPeriod(date)) {
        totals[article] += bucket.explicitSorties;
      }
    });

    if (prevSI != null) {
      const openExplicit = entries.reduce((sum, [date, bucket]) => (
        !closedDates.has(date) && bucket.explicitSorties > 0 ? sum + bucket.explicitSorties : sum
      ), 0);
      latestStock[article] = Math.max(0, prevSI + pendingEntries - openExplicit);
    }
  });

  return articles.map((article) => ({
    article,
    sorties: roundStockQuantity(totals[article] ?? 0),
    stockActuel: roundStockQuantity(latestStock[article] ?? 0),
  }));
}

type FilterMode = "all" | "day" | "month" | "period";
const todayISO = stockCurrentDay;
const currentMonthISO = () => todayISO().slice(0, 7);
const monthEndISO = (month: string) => {
  if (!month) return "";
  const [year, monthNumber] = month.split("-").map(Number);
  return formatISODate(new Date(year, monthNumber, 0));
};

function StockReferenceValue({ quantity, reference }: {
  quantity: number;
  reference?: { conversion: string; unitRef: string };
}) {
  const value = stockReferenceQuantity(quantity, reference?.conversion ?? "");
  if (value === null) return <span className="text-muted-foreground">—</span>;
  return <>{value}{reference?.unitRef ? <span className="text-[10px] text-muted-foreground ml-1">{reference.unitRef}</span> : null}</>;
}

export function StockTable({ variant = "stock" }: { variant?: "stock" | "order" } = {}) {
  const [category, setCategory] = useState<Category | "all" | "tarte" | "fruits" | "glace" | "nettoyant" | "creme" | `Suivi personnalisé:${string}` | `stock:${string}`>(variant === "order" ? "alimentaire" : "all");
  const [search, setSearch] = useState("");
  // Saisie non bloquante : le filtrage de la longue liste suit la frappe sans la figer.
  const deferredSearch = useDeferredValue(search);

  // Le stock restant courant est la vue principale : elle utilise directement
  // les agrégats rapides. Les commandes conservent leur filtre mensuel.
  const [mode, setMode] = useState<FilterMode>(variant === "stock" ? "day" : "month");
  const [day, setDay] = useState<string>(todayISO());
  const [month, setMonth] = useState<string>(currentMonthISO());
  const [start, setStart] = useState<string>("");
  const [end, setEnd] = useState<string>(todayISO());
  const weeklyPeriodStart = mode === "day" ? day : mode === "month" ? `${month}-01` : mode === "period" ? start : undefined;
  const [periodTotals, setPeriodTotals] = useState<Record<string, { stockInitial: number; entrees: number; sorties: number; stockRestant: number }>>({});
  const [periodLoading, setPeriodLoading] = useState(false);
  const [weeklyRows, setWeeklyRows] = useState<Array<{ article: string; sorties: number; stockActuel: number }>>([]);
  const [weeklyLoading, setWeeklyLoading] = useState(false);
  const [macaronAgg, setMacaronAgg] = useState<{ stockInitial: number; entrees: number; sorties: number; stockRestant: number } | null>(null);
  const macaronDataRef = useRef<WeeklyTrackingOrderRecord[]>([]);
  const [siropWeekly, setSiropWeekly] = useState<{ stockInitial: number; entrees: number; sorties: number; stockRestant: number } | null>(null);
  const [chantillyAgg, setChantillyAgg] = useState<{ stockInitial: number; entrees: number; sorties: number; stockRestant: number } | null>(null);
  const [amandesAgg, setAmandesAgg] = useState<{ stockInitial: number; entrees: number; sorties: number; stockRestant: number } | null>(null);
  const { can, isAdmin, user, pdvId } = useAuth();
  const stockCategories = useStockCategories();
  const displayStockCategory = stockCategories.categories.find(row => row.category_key === category);
  const weeklyArticleSettings = useWeeklyArticleSettings(pdvId).data ?? [];
  const { data: glaceGrammagesForKey } = useGlaceGrammages();
  // Kg/bac partagés : tout changement relance les calculs GLACE (totaux et détail).
  const followupsQuery = useWeeklyFollowups(pdvId);
  const builtinFollowupsOffQuery = useBuiltinFollowupsOff(pdvId);
  const customFollowups = useMemo(() => visibleFollowups(followupsQuery.data ?? [], pdvId), [followupsQuery.data, pdvId]);
  const customFollowup = customFollowups.find(row => followupFicheKey(row.id) === category);
  const weeklyStockCategories = useMemo(
    () => visibleStockFollowupCategories(variant === "order", builtinFollowupsOffQuery.data),
    [variant, builtinFollowupsOffQuery.data],
  );
  useEffect(() => {
    const hiddenBuiltin = isStockFollowupCategory(category) && !weeklyStockCategories.includes(category);
    const hiddenCustom = category.startsWith("Suivi personnalisé:") && followupsQuery.isSuccess && !customFollowup;
    if (!hiddenBuiltin && !hiddenCustom) return;
    setCategory((variant === "order" ? stockCategories.activeCategories[0]?.category_key ?? "alimentaire" : "all") as typeof category);
  }, [category, customFollowup, followupsQuery.isSuccess, stockCategories.activeCategories, variant, weeklyStockCategories]);
  const customFollowupArticles = useMemo(() => (customFollowup?.articles ?? []).filter(a => a.active).map(a => a.name), [customFollowup]);
  const weeklySettingsKey = JSON.stringify([weeklyArticleSettings, glaceGrammagesForKey ?? null, customFollowup?.id ?? null, customFollowupArticles]);
  const operatorOptions = useOperators();
  const [showRefColsRaw, setShowRefCols] = useState<boolean>(false);
  const [showMepColsRaw, setShowMepCols] = useState<boolean>(false);
  const [showMepCountColsRaw, setShowMepCountCols] = useState<boolean>(false);
  // Permission unique : affichage Stock mise en place / Stock total / Sorties
  // total + boutons « Colonnes Réf. » et « Mise en place / total ».
  const canToggleExtraCols = can("toggle_stock_extra_cols");
  const canEditCapacity = isAdmin || can("edit_storage_capacity");
  const showRefCols = canToggleExtraCols && showRefColsRaw;
  const showMepCountCols = canToggleExtraCols && showMepCountColsRaw;
  const [adjustOpen, setAdjustOpen] = useState(false);
  const [adjustData, setAdjustData] = useState<{
    productId: string;
    productName: string;
    category: Category;
    diff: number;
    oldRestant: number;
    newRestant: number;
  } | null>(null);
  const [adjustInputValue, setAdjustInputValue] = useState("");
  const [adjustPerformedBy, setAdjustPerformedBy] = useState<string>("");
  const [adjustSaving, setAdjustSaving] = useState(false);

  const [currentDay, setCurrentDay] = useState(todayISO);
  useEffect(() => {
    const update = () => setCurrentDay(todayISO());
    const timer = window.setInterval(update, 60_000);
    window.addEventListener("focus", update);
    return () => { window.clearInterval(timer); window.removeEventListener("focus", update); };
  }, []);
  const dateEditable = variant !== "stock" || canEditStockDate(mode, day, isAdmin, new Date(`${currentDay}T12:00:00Z`));
  const canEditStock = can("edit_stock") && dateEditable;
  const canEditRemaining = can("edit_remaining_stock") && dateEditable;
  const piecesPerKgEditable = canEditPiecesPerKg(isAdmin, canEditStock);
  // Shared stock rows also identify packaging entries in the daily MEP view.
  const { data: levels, loading, refresh } = useStockLevels();
  // Semaine sélectionnée pour la colonne « Stock mise en place » (lundi ISO).
  // Semaine suivie par le filtre de date : chaque semaine a ses propres saisies.
  const mepWeek = useMemo(() => {
    const ref =
      mode === "day" && day ? day
      : mode === "month" && month ? (month === currentMonthISO() ? todayISO() : monthEndISO(month))
      : mode === "period" && end ? end
      : todayISO();
    return weekStartOf(new Date(`${ref}T00:00:00`));
  }, [mode, day, month, end]);
  const mepInventoryDay = inventoryDayOfWeek(mepWeek);
  // En filtre « Jour », chaque saisie est rattachée au jour même (clé = date du jour) ;
  // les anciennes saisies hebdomadaires restent lues le jour de comptage.
  const mepDailyKey = mode === "day" && day ? day : undefined;
  const mepLegacyFallback = mepDailyKey && mepDailyKey === formatISODate(mepInventoryDay) && mepDailyKey !== mepWeek ? mepWeek : undefined;
  const mepStorageKey = mepDailyKey ?? mepWeek;
  const { map: mepMapRaw, save: saveMepRaw, packagingInputs } = useMiseEnPlace(mepStorageKey, mepDailyKey, mepLegacyFallback);
  const saveMep = async (productId: string, value: number, inputs?: PackagingMepInputs) => {
    if (!canEditRemaining || (variant === "stock" && !canEditStockDate(mode, day, isAdmin))) return;
    await saveMepRaw(productId, value, inputs);
  };
  // Les colonnes Mise en place / Sorties total / Stock total ne s'affichent
  // que si le jour de comptage tombe dans le filtre affiché (lecture seule,
  // sans aucun impact sur les données du tableau).
  const countingDayInFilter = useMemo(() => {
    const inv = formatISODate(mepInventoryDay);
    if (mode === "day") return !!day && day === inv;
    if (mode === "month") return !!month && inv.startsWith(month);
    if (mode === "period") return (!start || inv >= start) && (!end || inv <= end);
    return false; // vue « Tout » : colonnes masquées
  }, [mode, day, month, start, end, mepInventoryDay]);
  const showMepCols = canToggleExtraCols && showMepColsRaw;
  const [previousStockTotals, setPreviousStockTotals] = useState<Record<string, number>>({});
  const [previousStockLoading, setPreviousStockLoading] = useState(false);
  const [stockOpenings, setStockOpenings] = useState<StockTotalOpening[]>([]);
  const [openingTarget, setOpeningTarget] = useState<StockTotalOpeningTarget | null>(null);
  const [openingRevision, setOpeningRevision] = useState(0);
  useEffect(() => {
    setOpeningTarget(null);
  }, [pdvId, mode, day]);
  const previousPeriodStart = mode === "day" ? day : mode === "month" ? `${month}-01` : mode === "period" ? start : "";
  useEffect(() => {
    let cancelled = false;
    setPreviousStockTotals({});
    setStockOpenings([]);
    if (variant !== "stock" || !showMepCols) {
      setPreviousStockLoading(false);
      return;
    }
    setPreviousStockLoading(true);
    loadStockTotalOpenings().then(async openings => {
      if (cancelled) return;
      setStockOpenings(openings);
      if (!previousPeriodStart) return;
      const values = await loadPreviousStockTotals(previousPeriodStart, {
      [MACARON_AGG_ID]: MACARON_ARTICLES,
      [CHANTILLY_AGG_ID]: [CHANTILLY_WEEKLY_ARTICLE],
      [AMANDES_AGG_ID]: [AMANDES_WEEKLY_ARTICLE],
      [SIROP_AGG_ID]: [SIROP_CARAMEL_WEEKLY_ARTICLE],
      ...Object.fromEntries([...TARTE_ARTICLES, ...FRUIT_ARTICLES, ...NETTOYANT_ARTICLES, ...GLACE_ARTICLES].map(article => [stockRecipeIngredientId(article), [article]])),
      }, stockCarryPeriodForFilter(mode), openings);
      if (!cancelled) setPreviousStockTotals(values);
    })
      .catch(() => { if (!cancelled) toast.error("Impossible de lire le dernier stock total précédent"); })
      .finally(() => { if (!cancelled) setPreviousStockLoading(false); });
    return () => { cancelled = true; };
  }, [variant, showMepCols, previousPeriodStart, mode, pdvId, openingRevision, weeklySettingsKey]);
  // En filtre mois / période / tout, la colonne « Stock mise en place »
  // affiche le TOTAL des saisies de la période (somme des comptages
  // hebdomadaires déjà enregistrés), en lecture seule.
  const mepPeriodStart = mode === "month" && month ? `${month}-01` : mode === "period" ? (start || null) : mode === "all" ? null : null;
  const mepPeriodEnd = mode === "month" && month ? monthEndISO(month) : mode === "period" ? (end || null) : mode === "all" ? null : null;
  const [mepPeriodTotals, setMepPeriodTotals] = useState<Record<string, number>>({});
  const [packagingMepDrafts, setPackagingMepDrafts] = useState<{ week: string; values: Record<string, number> }>({ week: "", values: {} });
  const [packagingInputDrafts, setPackagingInputDrafts] = useState<{ week: string; values: Record<string, PackagingMepInputs> }>({ week: "", values: {} });
  const packagingInputDraftRef = useRef(packagingInputDrafts);
  useEffect(() => {
    let cancelled = false;
    setMepPeriodTotals({});
    if (variant !== "stock" || !showMepCols || mode === "day") return;
    (mepPeriodEnd ? getMiseEnPlaceClosingForPeriod(mepPeriodEnd) : Promise.resolve({} as Record<string, number>))
      .then(values => { if (!cancelled) setMepPeriodTotals(values); })
      .catch(() => { if (!cancelled) toast.error("Impossible de lire les totaux de mise en place"); });
    return () => { cancelled = true; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [variant, showMepCols, mode, mepPeriodStart, mepPeriodEnd]);
  // En filtre « jour », la saisie n'apparaît que le jour même du comptage.
  // En filtre mois / période / tout : total des saisies de la période.
  const mepMap = useMemo<Record<string, number>>(
    () => {
      if (mode !== "day") return mepPeriodTotals;
      return dailyMepValues(
        mepMapRaw, true,
        (levels ?? []).filter(row => row.category === "emballage").map(row => row.productId),
        packagingMepDrafts.week === mepStorageKey ? packagingMepDrafts.values : {},
      );
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [mepMapRaw, mepPeriodTotals, mode, day, mepStorageKey, levels, packagingMepDrafts]
  );
  // Pas de report : le stock initial du lendemain est le stock de la veille
  // (la mise en place reste uniquement dans sa colonne, sans toucher au SI).
  // Saisie uniquement le jour de comptage de la semaine sélectionnée.
  // Hors filtre « jour », la colonne affiche un total de période : lecture seule.
  const mepEditable = dateEditable && canEditMiseEnPlace(mode, day, mepWeek);
  const packagingMepEditable = dateEditable && canEditPackagingMep(mode, day, mepWeek);
  // Dimanche, ou dernier jour du mois pour la semaine de fin de mois.

  // Détails du calcul pour les articles agrégés (GLACE / TOPPINGS / NESPRESSO / MACARON)
  const [detailsOpen, setDetailsOpen] = useState(false);
  const [detailsTitle, setDetailsTitle] = useState("");
  const [detailsRows, setDetailsRows] = useState<AggregateBreakdownRow[]>([]);
  const [detailsUnit, setDetailsUnit] = useState<string>("");
  const [detailsLoading, setDetailsLoading] = useState(false);
  const [glaceDetails, setGlaceDetails] = useState<GlaceStockDetail[] | null>(null);
  const [detailsPeriod, setDetailsPeriod] = useState("");
  const [sourceDaily, setSourceDaily] = useState<SourceDailyDetail[]>([]);

  // Conversion + Unité Réf. par produit (partagées via Supabase, synchronisées en temps réel)
  const REF_STORAGE_KEY = "stock_ref_conversions_v1";
  type RefRow = { conversion: string; unitRef: string; mepGrams: string; piecesPerKg: string; mepDirectPieces: string };
  const [refMap, setRefMap] = useState<Record<string, RefRow>>({});
  const pendingRefKey = `stock_ref_pending_v2:${user?.id ?? "signed-out"}`;
  const pendingRefs = useRef<Record<string, StockReferencePatch>>({});
  const persistPendingRefs = () => {
    try { localStorage.setItem(pendingRefKey, JSON.stringify(pendingRefs.current)); } catch {}
  };
  const saveReference = useMemo(() => createStockReferenceSaver(async (productId, patch) => {
    const payload: { product_id: string; conversion?: string; unit_ref?: string; mep_grams?: string; pieces_per_kg?: string; mep_direct_pieces?: string; updated_at: string } = {
      product_id: productId, updated_at: new Date().toISOString(),
    };
    if (patch.conversion !== undefined) payload.conversion = patch.conversion;
    if (patch.unitRef !== undefined) payload.unit_ref = patch.unitRef;
    if (patch.mepGrams !== undefined) payload.mep_grams = patch.mepGrams;
    if (patch.piecesPerKg !== undefined) payload.pieces_per_kg = patch.piecesPerKg;
    if (patch.mepDirectPieces !== undefined) payload.mep_direct_pieces = patch.mepDirectPieces;
    return await supabase.from("stock_ref_conversions").upsert(payload, { onConflict: "product_id" });
  }), []);
  const commitReference = async (productId: string, patch: StockReferencePatch) => {
    if (patch.piecesPerKg !== undefined && !piecesPerKgEditable) {
      const { piecesPerKg: _locked, ...allowed } = patch;
      if (Object.keys(allowed).length) await commitReference(productId, allowed);
      return;
    }
    try {
      await saveReference(productId, patch);
      const pending = pendingRefs.current[productId];
      if (pending) {
        for (const key of ["conversion", "unitRef", "mepGrams", "piecesPerKg", "mepDirectPieces"] as const) {
          if (patch[key] !== undefined && pending[key] === patch[key]) delete pending[key];
        }
        if (Object.keys(pending).length === 0) delete pendingRefs.current[productId];
      }
      persistPendingRefs();
    } catch {
      toast.error("Conversion / unité Réf. non enregistrée : saisie conservée sur cet appareil. Réessayez.");
    }
  };

  // Configurations (paquet/carton) par produit — utilisé pour afficher MASQUE/GANT en paquets
  const [unitConfigs, setUnitConfigs] = useState<Record<string, ProductUnitConfig>>({});
  const [weeklyUnits, setWeeklyUnits] = useState<Record<string, UnitType>>({});
  useEffect(() => {
    let cancelled = false;
    const load = async () => {
      try {
        const [cfgs, units] = await Promise.all([getProductUnitConfigs(), getProductUnits()]);
        if (!cancelled) {
          setUnitConfigs(cfgs);
          setWeeklyUnits(units);
        }
      } catch {
        /* ignore */
      }
    };
    load();
    const channel = supabase
      .channel("stock_table_unit_configs")
      .on("postgres_changes", { event: "*", schema: "public", table: "initial_stocks" }, () => load())
      .subscribe();
    return () => {
      cancelled = true;
      supabase.removeChannel(channel);
    };
  }, []);

  // Affiche la valeur en paquets pour les produits MASQUE/GANT, sinon brute
  const fmtQty = (productId: string, value: number): string => {
    const cfg = unitConfigs[productId];
    if (
      HIDE_PIECE_PRODUCTS.has(productId) &&
      cfg?.paquetEnabled &&
      cfg.piecesPerPaquet > 0
    ) {
      const paq = value / cfg.piecesPerPaquet;
      const rounded = Number.isInteger(paq) ? paq : Math.round(paq * 100) / 100;
      return `${rounded} paq.`;
    }
    return String(value);
  };

  useEffect(() => {
    let cancelled = false;
    const load = async () => {
      const { data, error } = await supabase
        .from("stock_ref_conversions")
        .select("product_id, conversion, unit_ref, mep_grams, pieces_per_kg, mep_direct_pieces");
      if (cancelled) return;
      if (error) {
        toast.error("Impossible de charger les conversions et unités Réf. enregistrées.");
        return;
      }
      const next: Record<string, RefRow> = {};
      if (!error && data) {
        for (const r of data as any[]) {
          next[r.product_id] = { conversion: r.conversion ?? "", unitRef: r.unit_ref ?? "", mepGrams: r.mep_grams ?? "", piecesPerKg: r.pieces_per_kg ?? "", mepDirectPieces: r.mep_direct_pieces ?? "" };
        }
      }
      // Preserve legacy entries until their database write actually succeeds.
      try {
        const raw = localStorage.getItem(REF_STORAGE_KEY);
        if (raw) {
          const local = JSON.parse(raw) as Record<string, RefRow>;
          const rows = Object.entries(local)
            .filter(([id]) => !next[id])
            .filter(([, v]) => v && (v.conversion || v.unitRef))
            .map(([product_id, v]) => ({ product_id, conversion: v.conversion ?? "", unit_ref: v.unitRef ?? "" }));
          if (rows.length) {
            const { error: migrationError } = await supabase.from("stock_ref_conversions").upsert(rows, { onConflict: "product_id" });
            if (migrationError) throw migrationError;
            for (const r of rows) next[r.product_id] = { conversion: r.conversion, unitRef: r.unit_ref, mepGrams: "", piecesPerKg: "", mepDirectPieces: "" };
          }
          if (Object.entries(local).every(([id, value]) => next[id]?.conversion === value.conversion && next[id]?.unitRef === value.unitRef)) {
            localStorage.removeItem(REF_STORAGE_KEY);
          }
        }
      } catch { toast.error("Anciennes conversions conservées sur cet appareil : récupération non enregistrée."); }
      try {
        const saved = JSON.parse(localStorage.getItem(pendingRefKey) ?? "{}") as Record<string, StockReferencePatch>;
        pendingRefs.current = { ...saved, ...pendingRefs.current };
        if (!piecesPerKgEditable) {
          for (const patch of Object.values(pendingRefs.current)) delete patch.piecesPerKg;
        }
      } catch {}
      for (const [id, patch] of Object.entries(pendingRefs.current)) {
        next[id] = { conversion: "", unitRef: "", mepGrams: "", piecesPerKg: "", mepDirectPieces: "", ...next[id], ...patch };
        if (canEditStock) void commitReference(id, { ...patch });
      }
      if (!cancelled) setRefMap(prev => ({ ...next, ...Object.fromEntries(Object.entries(pendingRefs.current).map(([id, patch]) => [id, { conversion: "", unitRef: "", mepGrams: "", piecesPerKg: "", mepDirectPieces: "", ...next[id], ...prev[id], ...patch }])) }));
    };
    load();
    const ch = supabase
      .channel("stock_ref_conversions_sync")
      .on("postgres_changes", { event: "*", schema: "public", table: "stock_ref_conversions" }, (payload: any) => {
        setRefMap((prev) => {
          const next = { ...prev };
          if (payload.eventType === "DELETE") {
            const id = payload.old?.product_id;
            if (id && !pendingRefs.current[id]) delete next[id];
          } else {
            const r = payload.new;
            if (r?.product_id) {
              const p = pendingRefs.current[r.product_id];
              next[r.product_id] = {
                conversion: p?.conversion ?? r.conversion ?? "",
                unitRef: p?.unitRef ?? r.unit_ref ?? "",
                mepGrams: p?.mepGrams ?? r.mep_grams ?? "",
                piecesPerKg: p?.piecesPerKg ?? r.pieces_per_kg ?? "",
                mepDirectPieces: p?.mepDirectPieces ?? r.mep_direct_pieces ?? "",
              };
            }
          }
          return next;
        });
      })
      .subscribe();
    return () => {
      cancelled = true;
      supabase.removeChannel(ch);
    };
  }, [pendingRefKey, canEditStock, piecesPerKgEditable]);

  const updateRef = (productId: string, patch: Partial<RefRow>) => {
    if (!canEditStock || (patch.piecesPerKg !== undefined && !piecesPerKgEditable)) {
      toast.error("Opération non autorisée");
      return;
    }
    pendingRefs.current[productId] = { ...pendingRefs.current[productId], ...patch };
    persistPendingRefs();
    setRefMap((prev) => {
      const merged = { conversion: "", unitRef: "", mepGrams: "", piecesPerKg: "", mepDirectPieces: "", ...prev[productId], ...patch };
      const next = { ...prev, [productId]: merged };
      return next;
    });
    void commitReference(productId, patch);
  };

  const getPackagingInputs = (productId: string): PackagingMepInputs => {
    if (mode !== "day") return { mepGrams: "", mepDirectPieces: "" };
    return (packagingInputDraftRef.current.week === mepStorageKey ? packagingInputDraftRef.current.values[productId] : undefined)
      ?? packagingInputs[productId] ?? { mepGrams: "", mepDirectPieces: "" };
  };
  const updateEmballageMep = (productId: string, patch: Partial<RefRow>) => {
    if (!canEditStock || !canEditRemaining || !packagingMepEditable) return;
    if (patch.piecesPerKg !== undefined && !piecesPerKgEditable) return;
    const inputs = { ...getPackagingInputs(productId), ...patch };
    const next = { week: mepStorageKey, values: { ...(packagingInputDraftRef.current.week === mepStorageKey ? packagingInputDraftRef.current.values : {}), [productId]: inputs } };
    packagingInputDraftRef.current = next;
    setPackagingInputDrafts(next);
    if (patch.piecesPerKg !== undefined) updateRef(productId, { piecesPerKg: patch.piecesPerKg });
    const reference = { ...refMap[productId], ...inputs, piecesPerKg: patch.piecesPerKg ?? refMap[productId]?.piecesPerKg ?? "" };
    const total = emballageMepTotal(reference.mepGrams ?? "", reference.piecesPerKg ?? "", reference.mepDirectPieces ?? "");
    setPackagingMepDrafts(prev => ({
      week: mepStorageKey,
      values: { ...(prev.week === mepStorageKey ? prev.values : {}), [productId]: total },
    }));
  };

  // Explicit edits alone update the selected week; historical counts are never rewritten on load.
  const saveEmballageMep = async (productId: string) => {
    if (!canEditStock || !canEditRemaining || !packagingMepEditable) return;
    const inputs = getPackagingInputs(productId);
    const piecesPerKg = pendingRefs.current[productId]?.piecesPerKg ?? refMap[productId]?.piecesPerKg ?? "";
    try {
      if (piecesPerKgEditable) await saveReference(productId, { piecesPerKg });
      await saveMep(productId, emballageMepTotal(inputs.mepGrams, piecesPerKg, inputs.mepDirectPieces), inputs);
    } catch {
      toast.error("Mise en place non enregistrée : réessayez.");
    }
  };

  const getAdjustmentDate = () => {
    const today = todayISO();
    if (mode === "day" && day) return day;
    if (mode === "month" && month) return today.startsWith(month) ? today : monthEndISO(month);
    if (mode === "period") {
      if (start && today < start) return start;
      if (end && today > end) return end;
    }
    return today;
  };

  const openStockAdjustment = (level: typeof filtered[number], currentRestant: number) => {
    if (!canEditRemaining) return;
    setAdjustData({
      productId: level.productId,
      productName: level.productName,
      category: level.category,
      diff: 0,
      oldRestant: currentRestant,
      newRestant: currentRestant,
    });
    setAdjustInputValue(String(currentRestant));
    setAdjustPerformedBy("");
    setAdjustOpen(true);
  };

  const confirmAdjust = async () => {
    if (!canEditRemaining || (variant === "stock" && !canEditStockDate(mode, day, isAdmin))) {
      toast.error("Modification du stock restant non autorisée");
      return;
    }
    if (!adjustData) return;
    const newRestant = Number(adjustInputValue);
    if (!Number.isFinite(newRestant)) {
      toast.error("Valeur invalide");
      return;
    }
    const diff = roundStockQuantity(newRestant - adjustData.oldRestant);
    if (diff === 0) {
      toast.error("Modifiez le stock restant avant de confirmer");
      return;
    }
    if (!Number.isInteger(Math.abs(diff))) {
      toast.error("Veuillez saisir un nombre entier");
      return;
    }
    const op = adjustPerformedBy.trim();
    if (!op) {
      toast.error("Sélectionnez l'opérateur");
      return;
    }
    setAdjustSaving(true);
    try {
      // Régularisation : impacte les sorties du mois courant
      // diff > 0 (stock augmenté) → type=entree, source=regularisation → soustrait des sorties
      // diff < 0 (stock diminué) → type=sortie, source=regularisation → ajoute aux sorties
      const adjustmentDate = getAdjustmentDate();
      const base = {
        product_id: adjustData.productId,
        product_name: adjustData.productName,
        category: adjustData.category,
        performed_by: op,
        unit_used: "PIECE",
        source: "regularisation",
      };
      let rows: any[];
      if (diff < 0) {
        rows = [{ ...base, date: adjustmentDate, type: "sortie", quantity: Math.abs(diff) }];
      } else {
        // Diminuer uniquement les sorties du jour : jamais les entrées,
        // jamais le stock initial, et jamais de sorties négatives.
        const { data: past, error: pastErr } = await supabase
          .from("stock_movements")
          .select("date, type, quantity, source")
          .eq("product_id", adjustData.productId)
          .gte("date", adjustmentDate)
          .lte("date", adjustmentDate + "T23:59:59");
        if (pastErr) throw pastErr;
        const daySorties = roundStockQuantity(((past || []) as any[]).reduce((sum, m) => sum + movementFlow(m, Number(m.quantity) || 0).s, 0));
        if (diff > daySorties) {
          toast.error(`Impossible : les sorties du jour (${Math.max(0, daySorties)}) ne peuvent pas devenir négatives. Maximum possible : ${roundStockQuantity(adjustData.oldRestant + Math.max(0, daySorties))}`);
          setAdjustSaving(false);
          return;
        }
        rows = [{ ...base, date: adjustmentDate, type: "entree", quantity: diff }];
      }
      const { error } = await supabase.from("stock_movements").insert(rows as any);
      if (error) throw error;
      toast.success(`Régularisation enregistrée (${adjustData.oldRestant} → ${newRestant})`);
      setAdjustOpen(false);
      setAdjustData(null);
      setAdjustInputValue("");
      refresh();
    } catch (e) {
      console.error(e);
      toast.error("Erreur lors de l'ajustement");
    } finally {
      setAdjustSaving(false);
    }
  };

  const isWeeklyCat = (isStockFollowupCategory(category) && weeklyStockCategories.includes(category)) || !!customFollowup;
  const stockCategory = displayStockCategory?.base_category;
  // Un seul chargement pour toutes les catégories : le filtre Alim./Emb. est
  // appliqué côté client pour un basculement instantané (pas de refetch).
  const NESPRESSO_IDS = ["ali-29", "ali-30", "ali-31", "ali-32"];
  const NESPRESSO_AGG_ID = "__nespresso_agg__";
  // Toute la construction des lignes (filtre catégorie, agrégats, recherche)
  // est mémoïsée : taper dans la recherche ou changer de filtre ne relance
  // plus les boucles d'agrégation, seulement le rendu nécessaire.
  const withAgg = useMemo(() => {
    const baseLevels = isWeeklyCat
      ? []
      : (levels || []).filter((l) => !stockCategory || l.category === stockCategory);
    const nespressoSources = baseLevels.filter((l) => NESPRESSO_IDS.includes(l.productId));

    let rows = baseLevels;
  if ((category === "all" || category === "alimentaire") && nespressoSources.length > 0) {
    const agg = {
      productId: NESPRESSO_AGG_ID,
      productName: "NESPRESSO (Total)",
      conditionnement: "",
      unit: nespressoSources[0].unit,
      category: "alimentaire" as Category,
      stockInitial: roundStockQuantity(nespressoSources.reduce((s, l) => s + l.stockInitial, 0)),
      totalEntrees: roundStockQuantity(nespressoSources.reduce((s, l) => s + l.totalEntrees, 0)),
      totalSorties: roundStockQuantity(nespressoSources.reduce((s, l) => s + l.totalSorties, 0)),
      stockRestant: roundStockQuantity(nespressoSources.reduce((s, l) => s + l.stockRestant, 0)),
    };
    rows = [...baseLevels, agg];
  }
  if (category === "all" || category === "alimentaire") {
    const nutellaSources = baseLevels.filter(
      (l) => l.productId === NUTELLA_ALI_ID || l.productId === NESTLE_CARAMEL_ALI_ID,
    );
    if (nutellaSources.length > 0) {
      rows = [...rows, {
        productId: NUTELLA_NESTLE_AGG_ID,
        productName: "Nutella/Nestlé caramel",
        conditionnement: "",
        unit: nutellaSources[0].unit,
        category: "alimentaire" as Category,
        stockInitial: roundStockQuantity(nutellaSources.reduce((s, l) => s + l.stockInitial, 0)),
        totalEntrees: roundStockQuantity(nutellaSources.reduce((s, l) => s + l.totalEntrees, 0)),
        totalSorties: roundStockQuantity(nutellaSources.reduce((s, l) => s + l.totalSorties, 0)),
        stockRestant: roundStockQuantity(nutellaSources.reduce((s, l) => s + l.stockRestant, 0)),
      }];
    }
    const tchabaSources = baseLevels.filter((l) => /tchaba/i.test(l.productName));
    if (tchabaSources.length > 0) {
      rows = [...rows, {
        productId: THE_AROMATISE_AGG_ID,
        productName: "Thé aromatisé (Tchaba)",
        conditionnement: "",
        unit: tchabaSources[0].unit,
        category: "alimentaire" as Category,
        stockInitial: roundStockQuantity(tchabaSources.reduce((s, l) => s + l.stockInitial, 0)),
        totalEntrees: roundStockQuantity(tchabaSources.reduce((s, l) => s + l.totalEntrees, 0)),
        totalSorties: roundStockQuantity(tchabaSources.reduce((s, l) => s + l.totalSorties, 0)),
        stockRestant: roundStockQuantity(tchabaSources.reduce((s, l) => s + l.stockRestant, 0)),
      }];
    }
  }
  if (variant === "stock" && category === "all" && macaronAgg) {
    rows = [...rows, {
      productId: MACARON_AGG_ID,
      productName: "MACARON (tous parfums)",
      conditionnement: "",
      unit: "PIECE" as UnitType,
      category: "alimentaire" as Category,
      stockInitial: macaronAgg.stockInitial,
      totalEntrees: macaronAgg.entrees,
      totalSorties: macaronAgg.sorties,
      stockRestant: macaronAgg.stockRestant,
    }];
  }
  if (variant === "stock" && category === "all") {
    const extras: typeof rows = [];
    if (siropWeekly) {
      const aliSrc = baseLevels.find((l) => l.productId === SIROP_CHOCOLAT_ALI_ID);
      const aliPart = mode === "all"
        ? {
            stockInitial: aliSrc?.stockInitial ?? 0,
            entrees: aliSrc?.totalEntrees ?? 0,
            sorties: aliSrc?.totalSorties ?? 0,
            stockRestant: aliSrc?.stockRestant ?? 0,
          }
        : (periodTotals[SIROP_CHOCOLAT_ALI_ID] ?? { stockInitial: 0, entrees: 0, sorties: 0, stockRestant: 0 });
      extras.push({
        productId: SIROP_AGG_ID,
        productName: "Sirop caramel/chocolat",
        conditionnement: "",
        unit: "KILO" as UnitType,
        category: "alimentaire" as Category,
        stockInitial: roundStockQuantity(aliPart.stockInitial + siropWeekly.stockInitial),
        totalEntrees: roundStockQuantity(aliPart.entrees + siropWeekly.entrees),
        totalSorties: roundStockQuantity(aliPart.sorties + siropWeekly.sorties),
        stockRestant: roundStockQuantity(aliPart.stockRestant + siropWeekly.stockRestant),
      });
    }
    if (chantillyAgg) {
      extras.push({
        productId: CHANTILLY_AGG_ID,
        productName: "Crème chantilly",
        conditionnement: "",
        unit: "KILO" as UnitType,
        category: "alimentaire" as Category,
        stockInitial: chantillyAgg.stockInitial,
        totalEntrees: chantillyAgg.entrees,
        totalSorties: chantillyAgg.sorties,
        stockRestant: chantillyAgg.stockRestant,
      });
    }
    if (amandesAgg) {
      extras.push({
        productId: AMANDES_AGG_ID,
        productName: "Amandes caramélisées",
        conditionnement: "",
        unit: "KILO" as UnitType,
        category: "alimentaire" as Category,
        stockInitial: amandesAgg.stockInitial,
        totalEntrees: amandesAgg.entrees,
        totalSorties: amandesAgg.sorties,
        stockRestant: amandesAgg.stockRestant,
      });
    }
    if (extras.length) rows = [...rows, ...extras];
  }
    return rows.map(row => ({ ...row, unit: resolveStockDisplayUnit(row.productId, row.unit, weeklyUnits) }));
  }, [levels, isWeeklyCat, stockCategory, category, variant, macaronAgg, siropWeekly, chantillyAgg, amandesAgg, periodTotals, mode, weeklyUnits]);

  const filtered = useMemo(() => {
    const searchQuery = deferredSearch
      .normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().trim();
    const visible = visibleProductRows(withAgg).filter(row => stockCategories.matches(row.productId, row.category, displayStockCategory ? category : "all")).filter(row => isWeeklyArticleVisible(pdvId, weeklyArticleSettings, row.productId, row.productName));
    return searchQuery
      ? visible.filter((l) =>
          l.productName.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().trim().includes(searchQuery))
      : visible;
  }, [withAgg, deferredSearch, pdvId, weeklySettingsKey, category, stockCategories.categories, stockCategories.assignments]);


  // Load weekly_tracking data for Tarte/Glace categories
  useEffect(() => {
    if (variant !== "order" || !isWeeklyCat) {
      setWeeklyRows([]);
      return;
    }
    let cancelled = false;
    setWeeklyLoading(true);
    (async () => {
      try {
        const baseList =
          category === "tarte" ? TARTE_ARTICLES
          : category === "fruits" ? FRUIT_ARTICLES
          : category === "nettoyant" ? NETTOYANT_ARTICLES
          : GLACE_ARTICLES;
        const list = customFollowup ? customFollowupArticles : applyWeeklyArticleSettings(baseList, pdvId, category as WeeklyCategory, weeklyArticleSettings);
        const ficheType = customFollowup ? followupFicheKey(customFollowup.id) : "Mouvement glaces & tartes";
        const wr = weekRangeFilter(mode, day, month, start, end);
        const data = await cached(
          `st_weekly_orders_${category}_${pdvId}_${weeklySettingsKey}_${wr.from ?? "all"}`,
          ["weekly_tracking"],
          () =>
            fetchAllRows<WeeklyTrackingOrderRecord>(() => {
              let q = supabase
                .from("weekly_tracking")
                .select("article, sorties, entrees, stock_initial, day_of_week, week_start")
                .eq("fiche_type", ficheType)
                .in("article", list as unknown as string[]);
              if (wr.from) q = q.gte("week_start", wr.from);
              return q;
            }),
        );
        if (cancelled) return;
        const isInSelectedPeriod = (date: string) => {
          if (mode === "day") return day ? date === day : true;
          if (mode === "month") return month ? date.startsWith(month) : true;
          if (mode === "period") {
            if (start && date < start) return false;
            if (end && date > end) return false;
            return true;
          }
          return true;
        };
        setWeeklyRows(buildWeeklyOrderRows(data || [], list, isInSelectedPeriod));
      } catch (error) {
        if (!cancelled) {
          toast.error("Erreur de chargement des sorties");
          setWeeklyRows([]);
        }
      } finally {
        if (!cancelled) setWeeklyLoading(false);
      }
    })();
    return () => { cancelled = true; };
  }, [variant, category, isWeeklyCat, mode, day, month, start, end, pdvId, weeklySettingsKey]);

  // Stock restant : catégories hebdo (crème fraîche, tartes, glaces, nettoyants)
  // Même principe que alimentaire/emballage : SI + Entrées - Sorties = Restant.
  const [stockWeeklyRows, setStockWeeklyRows] = useState<Array<{ article: string; stockInitial: number; entrees: number; sorties: number; stockRestant: number }>>([]);
  useEffect(() => {
    if (variant !== "stock" || !isWeeklyCat) {
      setStockWeeklyRows([]);
      return;
    }
    let cancelled = false;
    setWeeklyLoading(true);
    (async () => {
      try {
        const baseList =
          category === "tarte" ? TARTE_ARTICLES
          : category === "fruits" ? FRUIT_ARTICLES
          : category === "nettoyant" ? NETTOYANT_ARTICLES
          : category === "glace" ? GLACE_ARTICLES.filter((a) => a !== CHANTILLY_WEEKLY_ARTICLE)
          : [CHANTILLY_WEEKLY_ARTICLE];
        const list = customFollowup ? customFollowupArticles : (["tarte", "fruits", "nettoyant", "glace"] as string[]).includes(category)
          ? applyWeeklyArticleSettings(baseList, pdvId, category as WeeklyCategory, weeklyArticleSettings).filter((a) => a !== CHANTILLY_WEEKLY_ARTICLE)
          : baseList;
        const ficheType = customFollowup ? followupFicheKey(customFollowup.id) : "Mouvement glaces & tartes";
        const data = await cached(
          `st_weekly_stock_${category}_${pdvId}_${weeklySettingsKey}_all`,
          ["weekly_tracking"],
          () =>
            fetchAllRows<WeeklyTrackingOrderRecord>(() => {
              let q = supabase
                .from("weekly_tracking")
                .select("article, sorties, entrees, stock_initial, day_of_week, week_start, row_index")
                .eq("fiche_type", ficheType)
                .in("article", list as unknown as string[]);
              return q;
            }),
        );
        if (cancelled) return;
        const isInSelectedPeriod = (date: string) => {
          if (mode === "day") return day ? date === day : true;
          if (mode === "month") return month ? date.startsWith(month) : true;
          if (mode === "period") {
            if (start && date < start) return false;
            if (end && date > end) return false;
            return true;
          }
          return true;
        };
        // Garder le comptage du lendemain pour fermer les sorties du dernier
        // jour, mais ne jamais inclure ses entrées dans la période sélectionnée.
        const rows = (list as readonly string[])
          .map((article) => ({
            article,
            ...buildWeeklyAggregateTotals(data || [], [article], isInSelectedPeriod, mode === "all", false, weeklyPeriodStart),
          }))
          .filter((r) => r.stockInitial !== 0 || r.entrees !== 0 || r.sorties !== 0 || r.stockRestant !== 0);

        setStockWeeklyRows(rows);
      } catch {
        if (!cancelled) {
          toast.error("Erreur de chargement du stock hebdomadaire");
          setStockWeeklyRows([]);
        }
      } finally {
        if (!cancelled) setWeeklyLoading(false);
      }
    })();
    return () => { cancelled = true; };
  }, [variant, category, isWeeklyCat, mode, day, month, start, end, pdvId, weeklySettingsKey]);

  // Load weekly_tracking data for MACARON aggregate row in Stock Restant
  useEffect(() => {
    if (variant !== "stock" || category !== "all") {
      setMacaronAgg(null);
      setSiropWeekly(null);
      setChantillyAgg(null);
      setAmandesAgg(null);
      return;
    }
    let cancelled = false;
    (async () => {
      try {
        const extraArticles = [
          SIROP_CARAMEL_WEEKLY_ARTICLE,
          CHANTILLY_WEEKLY_ARTICLE,
          AMANDES_WEEKLY_ARTICLE,
        ];
        const data = await cached(
          `st_weekly_aggs_all`,
          ["weekly_tracking"],
          () =>
            fetchAllRows<WeeklyTrackingOrderRecord>(() => {
              let q = supabase
                .from("weekly_tracking")
                .select("article, sorties, entrees, stock_initial, day_of_week, week_start, row_index")
                .eq("fiche_type", "Mouvement glaces & tartes")
                .in("article", [...MACARON_ARTICLES, ...extraArticles] as unknown as string[]);
              return q;
            }),
        );
        if (cancelled) return;
        macaronDataRef.current = data || [];
        const isInSelectedPeriod = (date: string) => {
          if (mode === "day") return day ? date === day : true;
          if (mode === "month") return month ? date.startsWith(month) : true;
          if (mode === "period") {
            if (start && date < start) return false;
            if (end && date > end) return false;
            return true;
          }
          return true;
        };
        const totals = buildWeeklyAggregateTotals(
          data || [],
          MACARON_ARTICLES,
          isInSelectedPeriod,
          mode === "all",
          false, weeklyPeriodStart,
        );
        setMacaronAgg(totals);
        setSiropWeekly(buildWeeklyAggregateTotals(
          data || [], [SIROP_CARAMEL_WEEKLY_ARTICLE], isInSelectedPeriod, mode === "all", false, weeklyPeriodStart,
        ));
        setChantillyAgg(buildWeeklyAggregateTotals(
          data || [], [CHANTILLY_WEEKLY_ARTICLE], isInSelectedPeriod, mode === "all", false, weeklyPeriodStart,
        ));
        setAmandesAgg(buildWeeklyAggregateTotals(
          data || [], [AMANDES_WEEKLY_ARTICLE], isInSelectedPeriod, mode === "all", false, weeklyPeriodStart,
        ));
      } catch {
        if (!cancelled) {
          setMacaronAgg(null);
          setSiropWeekly(null);
          setChantillyAgg(null);
          setAmandesAgg(null);
        }
      }
    })();
    return () => { cancelled = true; };
  }, [variant, category, mode, day, month, start, end]);

  // Recalcule les totaux par produit selon le filtre période
  useEffect(() => {
    if (mode === "all" || !levels || isWeeklyCat) {
      setPeriodTotals({});
      return;
    }
    let cancelled = false;
    setPeriodLoading(true);
    (async () => {
      const matchDate = (d: string) => {
        const dd = d.slice(0, 10);
        if (mode === "day") return day ? dd === day : true;
        if (mode === "month") return month ? dd.startsWith(month) : true;
        if (mode === "period") {
          if (start && dd < start) return false;
          if (end && dd > end) return false;
          return true;
        }
        return true;
      };
      const isBefore = (d: string) => {
        const dd = d.slice(0, 10);
        if (mode === "day") return dd < day;
        if (mode === "month") return dd < `${month}-01`;
        if (mode === "period") return start ? dd < start : false;
        return false;
      };
      // Fetch global data ONCE instead of per-product (avoids N+1 round-trips)
      const [allMovements, initialStocks, units, configs] = await Promise.all([
        getMovements(),
        getInitialStocks(),
        getProductUnits(),
        getProductUnitConfigs(),
      ]);
      // Group movements by productId -> date -> { entrees, sorties }
      const byProduct: Record<string, Record<string, { entrees: number; sorties: number }>> = {};
      const productIds = new Set<string>();
      levels.forEach((l) => productIds.add(l.productId));
      allMovements.forEach((m) => {
        if (!productIds.has(m.productId)) return;
        const unit = units[m.productId] || "PIECE";
        const cfg = configs[m.productId];
        const dq = movementPiecesToDisplay(m.quantity, unit, cfg, m.productId);
        const d = m.date.split("T")[0];
        if (!byProduct[m.productId]) byProduct[m.productId] = {};
        const bd = byProduct[m.productId];
        if (!bd[d]) bd[d] = { entrees: 0, sorties: 0 };
        const flow = movementFlow(m, dq);
        bd[d].entrees += flow.e;
        bd[d].sorties += flow.s;
      });
      const results: Record<string, { stockInitial: number; entrees: number; sorties: number; stockRestant: number }> = {};
      levels.forEach((lvl) => {
        const initial = initialStocks[lvl.productId] || 0;
        const byDate = byProduct[lvl.productId] || {};
        const dates = Object.keys(byDate).sort();
        let cumul = initial;
        let stockInitialPeriod: number | null = null;
        let stockRestantPeriod = initial;
        let entreesPeriod = 0;
        let sortiesPeriod = 0;
        let lastBeforeRestant = initial;
        for (const date of dates) {
          const stockInitialDay = cumul;
          const { entrees, sorties } = byDate[date];
          cumul = stockInitialDay + entrees - sorties;
          if (matchDate(date)) {
            if (stockInitialPeriod === null) stockInitialPeriod = stockInitialDay;
            entreesPeriod += entrees;
            sortiesPeriod += sorties;
            stockRestantPeriod = cumul;
          } else if (isBefore(date)) {
            lastBeforeRestant = cumul;
          }
        }
        if (stockInitialPeriod === null) {
          stockInitialPeriod = lastBeforeRestant;
          stockRestantPeriod = lastBeforeRestant;
        }
        results[lvl.productId] = {
          stockInitial: roundStockQuantity(stockInitialPeriod),
          entrees: roundStockQuantity(entreesPeriod),
          sorties: roundStockQuantity(sortiesPeriod),
          stockRestant: roundStockQuantity(stockRestantPeriod),
        };
      });
      const glaceLevel = levels.find((lvl) => lvl.productName === "GLACE" && lvl.category === "alimentaire");
      if (glaceLevel) {
        const rangeStart = mode === "day" ? day : mode === "month" ? `${month}-01` : mode === "period" ? start : undefined;
        const rangeEnd = mode === "day" ? day : mode === "month" ? monthEndISO(month) : mode === "period" ? end : undefined;
        const glaceAgg = await getGlaceAggregateForRange(rangeStart || undefined, rangeEnd || undefined);
        results[glaceLevel.productId] = {
          stockInitial: roundStockQuantity(glaceAgg.stockInitial),
          entrees: roundStockQuantity(glaceAgg.entrees),
          sorties: roundStockQuantity(glaceAgg.sorties),
          stockRestant: roundStockQuantity(glaceAgg.stockRestant),
        };
      }
      const toppingsLevel = levels.find((lvl) => lvl.productName === "TOPPINGS" && lvl.category === "alimentaire");
      if (toppingsLevel) {
        const parts = await getToppingsBreakdown(matchDate, isBefore, {});
        const sum = (k: "stockInitial" | "entrees" | "sorties" | "stockRestant") =>
          roundStockQuantity(parts.reduce((t, p) => t + p[k], 0));
        results[toppingsLevel.productId] = {
          stockInitial: sum("stockInitial"),
          entrees: sum("entrees"),
          sorties: sum("sorties"),
          stockRestant: sum("stockRestant"),
        };
      }
      if (!cancelled) {
        setPeriodTotals(results);
        setPeriodLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [mode, day, month, start, end, levels, variant, isWeeklyCat, pdvId, weeklySettingsKey]);

  const cycleUnit = async (productId: string, currentUnit: UnitType) => {
    if (!canEditStock) return;
    const nextIndex = (UNITS.indexOf(currentUnit) + 1) % UNITS.length;
    const nextUnit = UNITS[nextIndex];
    try {
      await setProductUnit(productId, nextUnit);
      setWeeklyUnits(current => ({ ...current, [productId]: nextUnit }));
      refresh();
      toast.success(`Unité changée en ${UNIT_LABELS[nextUnit]}`);
    } catch {
      toast.error("Erreur lors du changement d'unité");
    }
  };

  const updateWeeklyUnit = async (productId: string, unit: UnitType) => {
    if (!canEditStock) return;
    try {
      await setProductUnit(productId, unit);
      setWeeklyUnits(current => ({ ...current, [productId]: unit }));
      toast.success(`Unité changée en ${UNIT_LABELS[unit]}`);
    } catch {
      toast.error("Erreur lors du changement d'unité");
    }
  };

  const getRowValues = (level: typeof filtered[number]) => {
    if (mode === "all") {
      return {
        stockInitial: level.stockInitial,
        entrees: level.totalEntrees,
        sorties: level.totalSorties,
        stockRestant: level.stockRestant,
      };
    }
    if (level.productId === NESPRESSO_AGG_ID) {
      const sum = NESPRESSO_IDS.reduce(
        (acc, id) => {
          const t = periodTotals[id];
          if (!t) return acc;
          return {
            stockInitial: acc.stockInitial + t.stockInitial,
            entrees: acc.entrees + t.entrees,
            sorties: acc.sorties + t.sorties,
            stockRestant: acc.stockRestant + t.stockRestant,
          };
        },
        { stockInitial: 0, entrees: 0, sorties: 0, stockRestant: 0 },
      );
      return {
        stockInitial: roundStockQuantity(sum.stockInitial),
        entrees: roundStockQuantity(sum.entrees),
        sorties: roundStockQuantity(sum.sorties),
        stockRestant: roundStockQuantity(sum.stockRestant),
      };
    }
    if (level.productId === MACARON_AGG_ID) {
      return {
        stockInitial: level.stockInitial,
        entrees: level.totalEntrees,
        sorties: level.totalSorties,
        stockRestant: level.stockRestant,
      };
    }
    if (level.productId === THE_AROMATISE_AGG_ID || level.productId === NUTELLA_NESTLE_AGG_ID) {
      const ids = level.productId === THE_AROMATISE_AGG_ID
        ? (levels || []).filter((l) => /tchaba/i.test(l.productName)).map((l) => l.productId)
        : [NUTELLA_ALI_ID, NESTLE_CARAMEL_ALI_ID];
      const sum = ids.reduce((acc, id) => {
        const t = periodTotals[id];
        return t ? { stockInitial: acc.stockInitial + t.stockInitial, entrees: acc.entrees + t.entrees, sorties: acc.sorties + t.sorties, stockRestant: acc.stockRestant + t.stockRestant } : acc;
      }, { stockInitial: 0, entrees: 0, sorties: 0, stockRestant: 0 });
      return { stockInitial: roundStockQuantity(sum.stockInitial), entrees: roundStockQuantity(sum.entrees), sorties: roundStockQuantity(sum.sorties), stockRestant: roundStockQuantity(sum.stockRestant) };
    }
    if (EXTRA_AGG_IDS.includes(level.productId)) {
      return {
        stockInitial: level.stockInitial,
        entrees: level.totalEntrees,
        sorties: level.totalSorties,
        stockRestant: level.stockRestant,
      };
    }
    return periodTotals[level.productId] ?? { stockInitial: 0, entrees: 0, sorties: 0, stockRestant: 0 };
  };

  // ===== Historique des commandes (variant === "order") =====
  type SavedOrder = {
    id: string;
    order_date: string;
    category: string;
    performed_by: string | null;
    notes: string | null;
    items: { name: string; quantity: number }[];
    total_items: number;
    created_at: string;
  };
  const [savedOrders, setSavedOrders] = useState<SavedOrder[]>([]);
  const [historyOpen, setHistoryOpen] = useState(false);
  const [saveOpen, setSaveOpen] = useState(false);
  const [savePerformedBy, setSavePerformedBy] = useState("");
  const [saveNotes, setSaveNotes] = useState("");
  const [savingOrder, setSavingOrder] = useState(false);
  // Overrides manuels de "Qté à commander" (clé = productId ou nom d'article pour glace/tarte)
  const [orderQtyOverrides, setOrderQtyOverrides] = useState<Record<string, string>>({});
  const setOverride = (key: string, value: string) => {
    setOrderQtyOverrides((prev) => ({ ...prev, [key]: value }));
  };
  // Livraison en cours par article (clé = nom d'article pour weekly, productId sinon)
  const [livraisonOverrides, setLivraisonOverrides] = useState<Record<string, string>>({});
  const setLivraison = (key: string, value: string) => {
    setLivraisonOverrides((prev) => ({ ...prev, [key]: value }));
  };
  // Capacité de stockage par parfum de glace (partagée via la base, synchro temps réel)
  const CAPACITY_KEY = "glace_storage_capacity";
  const [capacityByArticle, setCapacityByArticle] = useState<Record<string, string>>({});
  useEffect(() => {
    let cancelled = false;
    const load = async () => {
      const { data } = await supabase.from("glace_storage_capacity").select("article, capacity");
      if (cancelled) return;
      const next: Record<string, string> = {};
      for (const r of (data as any[]) || []) {
        next[r.article] = r.capacity === null || r.capacity === undefined ? "" : String(r.capacity);
      }
      // Migration unique depuis localStorage
      try {
        const raw = localStorage.getItem(CAPACITY_KEY);
        if (raw && Object.keys(next).length === 0) {
          const local = JSON.parse(raw) as Record<string, string>;
          const rows = Object.entries(local)
            .filter(([, v]) => v !== "" && v !== undefined && !isNaN(Number(v)))
            .map(([article, v]) => ({ article, capacity: Number(v) }));
          if (rows.length) {
            await supabase.from("glace_storage_capacity").upsert(rows, { onConflict: "article" });
            for (const r of rows) next[r.article] = String(r.capacity);
          }
          localStorage.removeItem(CAPACITY_KEY);
        }
      } catch { /* ignore */ }
      setCapacityByArticle(next);
    };
    load();
    const ch = supabase
      .channel("glace_storage_capacity_sync")
      .on("postgres_changes", { event: "*", schema: "public", table: "glace_storage_capacity" }, (payload: any) => {
        setCapacityByArticle((prev) => {
          const next = { ...prev };
          if (payload.eventType === "DELETE") {
            const a = payload.old?.article;
            if (a) delete next[a];
          } else if (payload.new?.article) {
            const c = payload.new.capacity;
            next[payload.new.article] = c === null || c === undefined ? "" : String(c);
          }
          return next;
        });
      })
      .subscribe();
    return () => {
      cancelled = true;
      supabase.removeChannel(ch);
    };
  }, []);
  const setCapacity = (key: string, value: string) => {
    setCapacityByArticle((prev) => ({ ...prev, [key]: value }));
    const n = value === "" ? null : Number(value);
    void supabase
      .from("glace_storage_capacity")
      .upsert(
        { article: key, capacity: n !== null && isNaN(n) ? null : n, updated_at: new Date().toISOString() },
        { onConflict: "article" },
      );
  };
  const capacityFor = (article: string): number | null => {
    const raw = capacityByArticle[article];
    if (raw === undefined || raw === "") return null;
    const n = Number(raw);
    return isNaN(n) ? null : n;
  };
  // Plafonne la quantité à commander par la capacité de stockage (glace uniquement)
  const capQty = (article: string, qty: number) => {
    const cap = capacityFor(article);
    if (cap === null) return qty;
    return Math.max(0, Math.min(qty, cap));
  };
  // Dialogue "Choisir une commande" — applique une commande enregistrée à toutes les lignes
  const [pickOrderOpen, setPickOrderOpen] = useState(false);
  const applyOrderAsLivraison = (o: SavedOrder) => {
    const next: Record<string, string> = { ...livraisonOverrides };
    for (const it of o.items || []) {
      const nm = (it.name || "").trim().toLowerCase();
      if (!nm) continue;
      if (isWeeklyCat) {
        // clé = nom d'article (recherche insensible à la casse dans la liste affichée)
        const match = weeklyRows.find((r) => r.article.trim().toLowerCase() === nm);
        if (match) next[match.article] = String(it.quantity);
      } else {
        const match = filtered.find((l) => l.productName.trim().toLowerCase() === nm);
        if (match) next[match.productId] = String(it.quantity);
      }
    }
    setLivraisonOverrides(next);
    setPickOrderOpen(false);
    toast.success(`Livraison appliquée depuis la commande du ${o.order_date}`);
  };

  const loadSavedOrders = async () => {
    const { data, error } = await supabase
      .from("saved_orders")
      .select("*")
      .order("created_at", { ascending: false })
      .limit(200);
    if (error) {
      toast.error("Erreur de chargement de l'historique");
      return;
    }
    setSavedOrders((data || []) as any);
  };

  useEffect(() => {
    if (variant !== "order") return;
    loadSavedOrders();
    const ch = supabase
      .channel("saved_orders_rt")
      .on("postgres_changes", { event: "*", schema: "public", table: "saved_orders" }, () => loadSavedOrders())
      .subscribe();
    return () => { supabase.removeChannel(ch); };
  }, [variant]);

  const buildOrderItems = (): { name: string; quantity: number }[] => {
    if (isWeeklyCat) {
      return weeklyRows
        .map((r) => {
          const liv = Number(livraisonOverrides[r.article] || 0) || 0;
          const def = category === "glace"
            ? ceilTo5(Math.max(0, r.sorties - r.stockActuel - liv))
            : ceilTo5(Math.max(0, r.sorties - r.stockActuel));
          const ov = orderQtyOverrides[r.article];
          const raw = ov !== undefined && ov !== "" ? Number(ov) : def;
          const safe = isNaN(raw) ? 0 : raw;
          const qty = category === "glace" ? capQty(r.article, safe) : safe;
          return { name: r.article, quantity: qty };
        })
        .filter((x) => x.quantity > 0);
    }
    return filtered
      .map((level) => {
        const v = getRowValues(level);
        const def = Math.max(0, v.sorties - level.stockRestant);
        const ov = orderQtyOverrides[level.productId];
        const qty = ov !== undefined && ov !== "" ? Number(ov) : def;
        return { name: level.productName, quantity: qty };
      })
      .filter((x) => x.quantity > 0);
  };

  const handleSaveOrder = async () => {
    if (!savePerformedBy.trim()) {
      toast.error("Prénom obligatoire");
      return;
    }
    const items = buildOrderItems();
    if (items.length === 0) {
      toast.error("Aucun produit à commander");
      return;
    }
    setSavingOrder(true);
    const total = items.reduce((a, b) => a + b.quantity, 0);
    const { error } = await supabase.from("saved_orders").insert({
      order_date: new Date().toISOString().slice(0, 10),
      category: String(category),
      performed_by: savePerformedBy.trim(),
      notes: saveNotes.trim() || null,
      items: items as any,
      total_items: total,
    });
    setSavingOrder(false);
    if (error) {
      toast.error("Erreur lors de l'enregistrement");
      return;
    }
    toast.success("Commande enregistrée");
    setSaveOpen(false);
    setSaveNotes("");
    loadSavedOrders();
  };

  const deleteSavedOrder = async (id: string) => {
    if (!confirm("Supprimer cette commande de l'historique ?")) return;
    const { error } = await supabase.from("saved_orders").delete().eq("id", id);
    if (error) { toast.error("Suppression impossible"); return; }
    toast.success("Commande supprimée");
    loadSavedOrders();
  };

  const exportOrderPdf = (
    items: { name: string; quantity: number }[],
    meta: { date: string; category: string; performedBy?: string | null; notes?: string | null },
  ) => {
    if (!items.length) { toast.error("Aucun produit à exporter"); return; }
    downloadStructuredPdf({
      filename: `commande-${meta.category}-${meta.date}.pdf`,
      title: "Bon de commande",
      subtitle: `${meta.category.toUpperCase()} — ${meta.date}`,
      orientation: "portrait",
      singlePage: true,
      meta: [
        meta.performedBy ? `Effectué par : ${meta.performedBy}` : "",
        meta.notes ? `Notes : ${meta.notes}` : "",
      ].filter(Boolean),
      sections: [
        {
          title: "Articles à commander",
          columns: [
            { header: "Article", dataKey: "name", halign: "left" },
            { header: "Qté", dataKey: "qty", halign: "center", width: 18 },
            { header: "Lot 1", dataKey: "lot", halign: "left", width: 38 },
            { header: "Lot 2", dataKey: "lot2", halign: "left", width: 38 },
            { header: "Lot 3", dataKey: "lot3", halign: "left", width: 38 },
          ],
          rows: items.map((it) => ({ name: it.name, qty: it.quantity, lot: " ", lot2: " ", lot3: " " })),
        },
      ],
    });
  };

  // Calcul de la période courante (utilisé pour les détails d'agrégat)
  const currentRange = (): { start?: string; end?: string; matchAll: boolean } => {
    if (mode === "all") return { matchAll: true };
    if (mode === "day") return { start: day, end: day, matchAll: false };
    if (mode === "month") return { start: `${month}-01`, end: monthEndISO(month), matchAll: false };
    return { start: start || undefined, end: end || undefined, matchAll: false };
  };

  const openDetails = async (level: typeof filtered[number]) => {
    const isNespresso = level.productId === NESPRESSO_AGG_ID;
    const isMacaron = level.productId === MACARON_AGG_ID;
    const isGlace = level.productName === "GLACE" && level.category === "alimentaire";
    const isToppings = level.productName === "TOPPINGS" && level.category === "alimentaire";
    const isThe = level.productId === THE_AROMATISE_AGG_ID;
    if (!isNespresso && !isMacaron && !isGlace && !isToppings && !isThe) return;
    setSourceDaily([]);

    setDetailsTitle(level.productName);
    setDetailsUnit(isGlace ? "Kg" : "");
    setDetailsRows([]);
    setGlaceDetails(null);
    setDetailsOpen(true);
    setDetailsLoading(true);
    try {
      const range = currentRange();
      const rangeMatch = (d: string) => {
        const dd = d.slice(0, 10);
        if (mode === "day") return day ? dd === day : true;
        if (mode === "month") return month ? dd.startsWith(month) : true;
        if (mode === "period") return (!start || dd >= start) && (!end || dd <= end);
        return true;
      };
      if (isNespresso || isThe || isToppings) {
        const ids = isNespresso ? NESPRESSO_IDS
          : isThe ? (levels || []).filter((l) => /tchaba/i.test(l.productName)).map((l) => l.productId)
          : TOPPINGS_ALI_PRODUCT_IDS;
        const names: Record<string, string> = {};
        ids.forEach((id) => { names[id] = (levels || []).find((l) => l.productId === id)?.productName || id; });
        setDetailsPeriod(range.start && range.end ? `Du ${formatDateFR(range.start)} au ${formatDateFR(range.end)}` : "Toutes les dates");
        getSourceDailyDetails(ids, names, mode === "all" ? null : rangeMatch, isToppings)
          .then(setSourceDaily).catch(() => setSourceDaily([]));
      }
      if (isNespresso || isThe) {
        const ids = isNespresso ? NESPRESSO_IDS : (levels || []).filter((l) => /tchaba/i.test(l.productName)).map((l) => l.productId);
        const rows: AggregateBreakdownRow[] = ids.map((id) => {
          const src = (levels || []).find((l) => l.productId === id);
          if (!src) return null;
          if (mode === "all") {
            return {
              name: src.productName,
              stockInitial: src.stockInitial,
              entrees: src.totalEntrees,
              sorties: src.totalSorties,
              stockRestant: src.stockRestant,
            };
          }
          const t = periodTotals[id];
          if (!t) return { name: src.productName, stockInitial: 0, entrees: 0, sorties: 0, stockRestant: 0 };
          return { name: src.productName, ...t };
        }).filter(Boolean) as AggregateBreakdownRow[];
        setDetailsRows(rows);
      } else if (isGlace) {
        let bStart = range.start;
        let bEnd = range.end;
        if (mode === "all") {
          // La ligne GLACE en vue générale = semaine en cours (lundi → dimanche)
          const d = new Date();
          d.setDate(d.getDate() + ((d.getDay() === 0 ? -6 : 1) - d.getDay()));
          const iso = (x: Date) =>
            `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, "0")}-${String(x.getDate()).padStart(2, "0")}`;
          bStart = iso(d);
          const s = new Date(d);
          s.setDate(s.getDate() + 6);
          bEnd = iso(s);
        }
        const breakdown = await getGlaceBreakdownForRange(bStart, bEnd, mode === "all");
        setDetailsRows(breakdown);
        setGlaceDetails(breakdown);
        setDetailsPeriod(bStart && bEnd ? `Du ${formatDateFR(bStart)} au ${formatDateFR(bEnd)}` : "Toutes les dates");
      } else if (isMacaron) {
        // Mêmes données (même filtre de semaines) que la ligne MACARON
        const data = macaronDataRef.current;
        const isInPeriod = (d: string) => {
          if (mode === "day") return day ? d === day : true;
          if (mode === "month") return month ? d.startsWith(month) : true;
          if (mode === "period") {
            if (start && d < start) return false;
            if (end && d > end) return false;
            return true;
          }
          return true;
        };
        const rows: AggregateBreakdownRow[] = MACARON_ARTICLES.map((art) => {
          const t = buildWeeklyAggregateTotals(data || [], [art], isInPeriod, mode === "all", false, weeklyPeriodStart);
          return { name: art, ...t };
        });
        setDetailsRows(rows);
      } else if (isToppings) {
        const labels: Record<string, string> = {};
        TOPPINGS_ALI_PRODUCT_IDS.forEach((id) => {
          const src = (levels || []).find((l) => l.productId === id);
          labels[id] = src?.productName || id;
        });
        const matchDate = (d: string) => {
          const dd = d.slice(0, 10);
          if (mode === "day") return day ? dd === day : true;
          if (mode === "month") return month ? dd.startsWith(month) : true;
          if (mode === "period") {
            if (start && dd < start) return false;
            if (end && dd > end) return false;
            return true;
          }
          return true;
        };
        const isBefore = (d: string) => {
          const dd = d.slice(0, 10);
          if (mode === "day") return dd < day;
          if (mode === "month") return dd < `${month}-01`;
          if (mode === "period") return start ? dd < start : false;
          return false;
        };
        const rows = await getToppingsBreakdown(mode === "all" ? null : matchDate, isBefore, labels);
        setDetailsRows(rows);
      }
    } catch (e) {
      toast.error("Erreur lors du chargement des détails");
    } finally {
      setDetailsLoading(false);
    }
  };

  const isAggregateLevel = (level: typeof filtered[number]) =>
    level.productId === NESPRESSO_AGG_ID ||
    level.productId === THE_AROMATISE_AGG_ID ||
    level.productId === MACARON_AGG_ID ||
    (level.productName === "GLACE" && level.category === "alimentaire") ||
    (level.productName === "TOPPINGS" && level.category === "alimentaire");

  return (
    <>
    <div className="bg-card rounded-lg border animate-fade-in">
      <div className="p-4 border-b">
        <div className="flex flex-col sm:flex-row gap-3 items-start sm:items-center justify-between">
            <h2 className="text-lg font-semibold flex items-center gap-2">
            <div className="w-6 h-6 rounded-full overflow-hidden flex-shrink-0">
              <img src={logo} alt="Logo" className="w-full h-full object-cover" />
            </div>
            {variant === "order" ? "Commande" : "Stock Restant"}
          </h2>
          <div className="flex gap-2 items-center flex-wrap">
            <div className="relative">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
              <Input
                placeholder="Rechercher..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="pl-9 w-48"
              />
            </div>
            <div className="flex flex-wrap rounded-md border overflow-hidden">
              {[
                ...(variant === "stock" ? ["all"] : []),
                ...stockCategories.activeCategories.map(row => row.category_key),
                ...weeklyStockCategories,
              ].map(c => c as typeof category).concat(customFollowups.map(row => followupFicheKey(row.id) as typeof category)).map((cat) => (
                <Button
                  key={cat}
                  variant="ghost"
                  size="sm"
                  onClick={() => setCategory(cat)}
                  aria-pressed={category === cat}
                  className={`h-auto rounded-none px-3 py-1.5 text-xs font-medium transition-colors ${
                    category === cat
                      ? "bg-primary text-primary-foreground hover:bg-primary hover:text-primary-foreground"
                      : "bg-card text-muted-foreground hover:bg-muted"
                  }`}
                >
                  {stockCategories.categories.find(row => row.category_key === cat)?.name ?? customFollowups.find(row => followupFicheKey(row.id) === cat)?.name ?? (cat === "all" ? "Tout" : cat === "alimentaire" ? "Alimentaire" : cat === "emballage" ? "Emballage" : cat === "creme" ? "Crème fraîche" : cat === "tarte" ? "Tartes" : cat === "fruits" ? "Fruits" : cat === "nettoyant" ? "Nettoyants" : "Glaces")}
                </Button>
              ))}
            </div>
          </div>
        </div>

        {/* Filtres par date */}
        <div className="mt-3 flex flex-col gap-2">
          <div className="flex flex-wrap gap-2">
            <Button size="sm" variant={mode === "day" ? "default" : "outline"} onClick={() => setMode("day")}>Jour</Button>
            <Button size="sm" variant={mode === "month" ? "default" : "outline"} onClick={() => setMode("month")}>Mois</Button>
            <Button size="sm" variant={mode === "period" ? "default" : "outline"} onClick={() => setMode("period")}>Période</Button>
          </div>
          {mode === "day" && (
            <Input type="date" aria-label="Jour du stock" value={day} onChange={(e) => setDay(e.target.value)} className="w-full sm:w-48" />
          )}
          {mode === "month" && (
            <Input type="month" value={month} onChange={(e) => setMonth(e.target.value)} className="w-full sm:w-48" />
          )}
          {mode === "period" && (
            <div className="flex flex-col sm:flex-row gap-2">
              <div className="flex items-center gap-2">
                <span className="text-xs text-muted-foreground w-8">Du</span>
                <Input type="date" value={start} onChange={(e) => setStart(e.target.value)} className="w-full sm:w-44" />
              </div>
              <div className="flex items-center gap-2">
                <span className="text-xs text-muted-foreground w-8">Au</span>
                <Input type="date" value={end} onChange={(e) => setEnd(e.target.value)} className="w-full sm:w-44" />
              </div>
            </div>
          )}
          {variant === "order" && (
            <div className="flex flex-wrap gap-2 mt-1">
              <Button size="sm" variant="default" onClick={() => setSaveOpen(true)}>
                <Save className="h-4 w-4 mr-1" /> Enregistrer la commande
              </Button>
              <Button size="sm" variant="outline" onClick={() => setHistoryOpen(true)}>
                <History className="h-4 w-4 mr-1" /> Historique ({savedOrders.length})
              </Button>
              <Button size="sm" variant="secondary" onClick={() => setPickOrderOpen(true)}>
                Livraison en cours
              </Button>
            </div>
          )}
          {variant !== "order" && canToggleExtraCols && (
            <div className="flex flex-wrap gap-2 mt-1">
              <Button size="sm" variant="outline" aria-pressed={showRefCols} onClick={() => setShowRefCols((s) => !s)}>
                {showRefCols ? <EyeOff className="h-4 w-4 mr-1" /> : <Eye className="h-4 w-4 mr-1" />}
                {showRefCols ? "Masquer colonnes Réf." : "Afficher colonnes Réf."}
              </Button>
              {(
                <Button size="sm" variant="outline" onClick={() => setShowMepCols((s) => !s)}>
                  {showMepCols ? <EyeOff className="h-4 w-4 mr-1" /> : <Eye className="h-4 w-4 mr-1" />}
                  {showMepCols ? "Masquer mise en place / total" : "Afficher mise en place / total"}
                </Button>
              )}
              <Button size="sm" variant="outline" aria-pressed={showMepCountCols} onClick={() => setShowMepCountCols((s) => !s)}>
                {showMepCountCols ? <EyeOff className="h-4 w-4 mr-1" /> : <Eye className="h-4 w-4 mr-1" />}
                {showMepCountCols ? "Masquer comptage mise en place" : "Afficher comptage mise en place"}
              </Button>
            </div>
          )}
          {variant !== "order" && (
            <div className="flex flex-wrap items-center gap-2 mt-1 rounded-md border bg-muted/30 px-2 py-1.5">
              {mode !== "day" ? (
                <span className="text-xs text-muted-foreground">
                  Stock mise en place : total des saisies de la période affichée (lecture seule — saisie en filtre « Jour »).
                </span>
              ) : mepEditable ? (
                <span className="text-xs text-muted-foreground">
                  Saisie mise en place ouverte.
                </span>
              ) : (
                <span className="text-xs text-muted-foreground">
                  Saisie mise en place verrouillée.
                </span>
              )}
            </div>
          )}
        </div>
      </div>
      {(loading || periodLoading || weeklyLoading) ? (
        <p className="text-center text-muted-foreground py-8">Chargement...</p>
      ) : isWeeklyCat && variant === "order" ? (
        <div className="bg-card rounded-lg border overflow-x-auto max-w-full">
          <table className="weekly-sticky-table text-sm" style={{ borderCollapse: "separate", borderSpacing: 0, width: "max-content", minWidth: "100%", overflow: "visible" }}>
            <thead className="bg-muted sticky top-0 z-30">
              <tr className="border-b bg-muted/50">
                <th className="text-left p-3 text-xs font-semibold text-muted-foreground uppercase tracking-wider weekly-sticky-column weekly-sticky-head bg-muted border-r w-[140px] min-w-[140px]" style={{ position: "sticky", left: 0, zIndex: 45 }}>Article</th>
                <th className="text-right p-3 text-xs font-semibold text-muted-foreground uppercase tracking-wider">Sorties période</th>
                <th className="text-right p-3 text-xs font-semibold text-muted-foreground uppercase tracking-wider">Stock actuel</th>
                <th className="text-right p-3 text-xs font-semibold text-muted-foreground uppercase tracking-wider">Livraison en cours</th>
                {category === "glace" && (
                  <th className="text-right p-3 text-xs font-semibold text-muted-foreground uppercase tracking-wider">Capacité de stockage</th>
                )}
                <th className="text-right p-3 text-xs font-semibold text-muted-foreground uppercase tracking-wider">Qté à commander</th>
              </tr>
            </thead>
            <tbody>
              {weeklyRows
                .filter((r) => r.article.toLowerCase().includes(search.toLowerCase()))
                .map((r, rowI) => (
                  <tr key={r.article} className={cn("border-b last:border-0 hover:bg-muted/30 transition-colors", rowI % 2 === 1 && "bg-muted/30")}>
                    <td className="p-3 text-sm font-medium weekly-sticky-column border-r bg-card w-[140px] min-w-[140px]" style={{ position: "sticky", left: 0, zIndex: 25 }}>{r.article}</td>
                    <td className="p-3 text-right font-mono text-sm text-accent-foreground">{r.sorties}</td>
                    <td className="p-3 text-right font-mono text-sm">{r.stockActuel}</td>
                    <td className="p-3 text-right">
                      <input
                        type="number"
                        min="0"
                        value={livraisonOverrides[r.article] ?? ""}
                        onChange={(e) => setLivraison(r.article, e.target.value)}
                        className="w-20 text-right bg-background border rounded px-2 py-1 text-sm font-mono"
                      />
                    </td>
                    {category === "glace" && (
                      <td className="p-3 text-right">
                        {canEditCapacity ? (
                          <input
                            type="number"
                            min="0"
                            placeholder="—"
                            value={capacityByArticle[r.article] ?? ""}
                            onChange={(e) => setCapacity(r.article, e.target.value)}
                            className="w-20 text-right bg-background border rounded px-2 py-1 text-sm font-mono"
                          />
                        ) : (
                          <span className="inline-block w-20 text-right text-sm font-mono text-muted-foreground" title="Vous n'avez pas la permission de modifier la capacité de stockage">
                            {capacityByArticle[r.article] || "—"}
                          </span>
                        )}
                      </td>
                    )}
                    {category === "glace" && (() => {
                      const def = ceilTo5(Math.max(0, r.sorties - r.stockActuel - (Number(livraisonOverrides[r.article] || 0) || 0)));
                      const ov = orderQtyOverrides[r.article];
                      const rawN = ov !== undefined && ov !== "" ? Number(ov) : def;
                      const capped = capQty(r.article, isNaN(rawN) ? 0 : rawN);
                      const isCapped = capacityFor(r.article) !== null && capped < (isNaN(rawN) ? 0 : rawN);
                      const diff = (isNaN(rawN) ? 0 : rawN) - capped;
                      return (
                        <td className="p-3 text-right">
                          <div className="inline-flex flex-col items-end gap-0.5">
                          <input
                            type="number"
                            min="0"
                            value={String(capped)}
                            onChange={(e) => setOverride(r.article, e.target.value)}
                            className={cn(
                              "w-20 text-right bg-background border rounded px-2 py-1 text-sm font-mono font-semibold",
                              isCapped ? "text-destructive border-destructive/50" : "text-warning",
                            )}
                            title={isCapped ? `Dépassement de ${diff} — limité par la capacité de stockage (${capacityFor(r.article)}). Demandé : ${isNaN(rawN) ? 0 : rawN}` : undefined}
                          />
                          {isCapped && (
                            <span className="text-[10px] font-medium text-destructive whitespace-nowrap">
                              +{diff} au-dessus (dem. {isNaN(rawN) ? 0 : rawN})
                            </span>
                          )}
                          </div>
                        </td>
                      );
                    })()}
                    {category !== "glace" && (
                      <td className="p-3 text-right">
                        <input
                          type="number"
                          min="0"
                          value={orderQtyOverrides[r.article] ?? String(ceilTo5(Math.max(0, r.sorties - r.stockActuel)))}
                          onChange={(e) => setOverride(r.article, e.target.value)}
                          className="w-20 text-right bg-background border rounded px-2 py-1 text-sm font-mono font-semibold text-warning"
                        />
                      </td>
                    )}
                  </tr>
                ))}
            </tbody>
          </table>
          {weeklyRows.length === 0 && (
            <p className="text-center text-muted-foreground py-8">Aucune donnée</p>
          )}
        </div>
      ) : isWeeklyCat ? (
        <div className="bg-card rounded-lg border overflow-auto max-h-[70vh] max-w-full">
          <WeeklyStockColumns
            rows={stockWeeklyRows.filter(row => row.article.toLowerCase().includes(search.toLowerCase()))}
            categoryLabel={customFollowup ? customFollowup.name : category === "tarte" ? "Tartes" : category === "fruits" ? "Fruits" : category === "nettoyant" ? "Nettoyants" : category === "glace" ? "Glaces" : "Crème fraîche"}
            showRefCols={showRefCols} showMepCols={showMepCols}
            references={refMap} updateRef={updateRef}
            mepMap={mepMap} saveMep={saveMep} editable={canEditRemaining && mepEditable}
            previousTotals={previousStockTotals} previousLoading={previousStockLoading}
            units={weeklyUnits} unitLabels={UNIT_LABELS} canEditUnit={canEditStock} updateUnit={updateWeeklyUnit}
          />
          {stockWeeklyRows.length === 0 && (
            <p className="text-center text-muted-foreground py-8">Aucune donnée</p>
          )}
        </div>
      ) : variant === "order" ? (
        <div className="overflow-x-auto max-w-full">
          <table className="stock-sticky-table text-sm" style={{ borderCollapse: "separate", borderSpacing: 0, width: "max-content", minWidth: "100%", overflow: "visible" }}>
            <thead>
              <tr className="border-b bg-muted/50">
                <th className="text-left p-3 text-xs font-semibold text-muted-foreground uppercase tracking-wider bg-muted border-r stock-sticky-column stock-sticky-head" style={{ position: "sticky", left: 0, zIndex: 45 }}>Produit</th>
                <th className="text-right p-3 text-xs font-semibold text-muted-foreground uppercase tracking-wider">Sorties période</th>
                <th className="text-right p-3 text-xs font-semibold text-muted-foreground uppercase tracking-wider">Stock actuel</th>
                <th className="text-right p-3 text-xs font-semibold text-muted-foreground uppercase tracking-wider">Livraison en cours</th>
                <th className="text-right p-3 text-xs font-semibold text-muted-foreground uppercase tracking-wider">Qté à commander</th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((level) => {
                const v = getRowValues(level);
                const stockActuel = level.stockRestant;
                const aCommander = Math.max(0, v.sorties - stockActuel);
                return (
                  <tr key={level.productId} className={`border-b last:border-0 hover:bg-muted/30 transition-colors ${
                    isRequisitionProduct(level.productId) ? "bg-amber-50 dark:bg-amber-950/20" : ""
                  }`}>
                    <td className={`p-3 text-sm font-medium border-r stock-sticky-column ${isRequisitionProduct(level.productId) ? "bg-amber-50 dark:bg-amber-950/20" : "bg-card"}`} style={{ position: "sticky", left: 0, zIndex: 25 }}>
                      <div className="flex items-center gap-1.5">
                      {isRequisitionProduct(level.productId) && <span className="w-2 h-2 rounded-full bg-amber-500 flex-shrink-0" />}
                      {level.productName}
                      </div>
                    </td>
                    <td className="p-3 text-right font-mono text-sm text-accent-foreground">{fmtQty(level.productId, v.sorties)}</td>
                    <td className="p-3 text-right font-mono text-sm">{fmtQty(level.productId, stockActuel)}</td>
                    <td className="p-3 text-right">
                      <input
                        type="number"
                        min="0"
                        value={livraisonOverrides[level.productId] ?? ""}
                        onChange={(e) => setLivraison(level.productId, e.target.value)}
                        className="w-20 text-right bg-background border rounded px-2 py-1 text-sm font-mono"
                      />
                    </td>
                    <td className="p-3 text-right">
                      <input
                        type="number"
                        min="0"
                        value={orderQtyOverrides[level.productId] ?? String(aCommander)}
                        onChange={(e) => setOverride(level.productId, e.target.value)}
                        className="w-20 text-right bg-background border rounded px-2 py-1 text-sm font-mono font-semibold text-warning"
                      />
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
          {filtered.length === 0 && (
            <p className="text-center text-muted-foreground py-8">Aucun produit trouvé</p>
          )}
        </div>
      ) : (
        <>
        <div className="overflow-auto max-h-[70vh] max-w-full">
          <table className="stock-sticky-table remaining-stock-header-table text-sm" style={{ borderCollapse: "separate", borderSpacing: 0, width: "max-content", minWidth: "100%", overflow: "visible" }}>
            <thead>
              <tr className="border-b bg-muted/50">
                <th className="text-left p-3 text-xs font-semibold text-muted-foreground uppercase tracking-wider bg-muted border-r stock-sticky-column stock-sticky-head" style={{ position: "sticky", left: 0, zIndex: 45 }}>Produit</th>
                <StockColumnHeaders showRefCols={showRefCols} showMepCols={showMepCols} showMepCountCols={showMepCountCols} />

              </tr>
            </thead>
            <tbody>
              {filtered.map((level) => {
                const v0 = getRowValues(level);
                const v = v0;
                const stockTotal = stockTotalFromRemaining(Number(v.stockRestant) || 0, mepMap[level.productId] ?? 0);
                // Lignes issues entièrement du Suivi hebdo : SI total = Stock initial.
                const fromWeekly = (level.productName === "GLACE" && level.category === "alimentaire")
                  || level.productId === MACARON_AGG_ID || level.productId === CHANTILLY_AGG_ID || level.productId === AMANDES_AGG_ID;
                const initialTotal: number | undefined = fromWeekly ? Number(v.stockInitial) || 0 : previousStockTotals[level.productId];
                const sortiesTotal = sortiesTotalFromBalance(
                  initialTotal,
                  Number(v.entrees) || 0,
                  stockTotal,
                  Number(v.sorties) || 0,
                  mepMap[level.productId] ?? 0,
                );
                const aggregate = getStockRecipeAggregates((levels || []).map(row => ({ id: row.productId, name: row.productName })))
                  .find(row => row.id === level.productId && row.sourceIds.some(id => levels?.some(source => source.productId === id)));
                const opening = stockOpenings.find(row => row.product_id === level.productId);
                const canOpenInitial = canInitializeStockTotal({ variant, mode, category: level.category,
                  productId: level.productId, canEditRemaining, hasOpening: !!opening, derived: !!aggregate });
                const renderReference = (field: "entrees" | "sorties" | "stockRestant" | "initialTotal" | "miseEnPlace" | "sortiesTotal" | "stockTotal", quantity: number | undefined) => {
                  if (!aggregate) return quantity === undefined ? "—" : <StockReferenceValue quantity={quantity} reference={refMap[level.productId]} />;
                  const ids = aggregate.sourceIds.filter(id => levels?.some(source => source.productId === id));
                  const quantities = Object.fromEntries(ids.map(id => {
                    const source = levels?.find(row => row.productId === id);
                    if (!source) return [id, undefined];
                    const values = getRowValues(source);
                    const sourceStockTotal = stockTotalFromRemaining(Number(values.stockRestant) || 0, mepMap[id] ?? 0);
                    return [id, field === "initialTotal" ? previousStockTotals[id] : field === "miseEnPlace" ? mepMap[id] ?? 0 : field === "sortiesTotal" ? sortiesTotalFromBalance(previousStockTotals[id], values.entrees, sourceStockTotal, values.sorties, mepMap[id] ?? 0) : field === "stockTotal" ? sourceStockTotal : values[field]];
                  }));
                  const ref = sumStockReferenceSources(ids, quantities, refMap, refMap[level.productId]);
                  return ref === null ? <span title="Conversion manquante ou unités Réf. différentes">—</span> : <>{ref.quantity} <span className="text-[10px] text-muted-foreground">{ref.unit}</span></>;
                };
                return (
                <tr key={level.productId} className={`border-b last:border-0 hover:bg-muted/30 transition-colors ${
                  isRequisitionProduct(level.productId) ? "bg-amber-50 dark:bg-amber-950/20" : ""
                }`}>
                  <td className={`p-3 text-sm font-medium border-r stock-sticky-column ${isRequisitionProduct(level.productId) ? "bg-amber-50 dark:bg-amber-950/20" : "bg-card"}`} style={{ position: "sticky", left: 0, zIndex: 25 }}>
                    <div className="flex items-center gap-1.5">
                    {isRequisitionProduct(level.productId) && <span className="w-2 h-2 rounded-full bg-amber-500 flex-shrink-0" />}
                    {isAggregateLevel(level) ? (
                      <button
                        type="button"
                        onClick={() => openDetails(level)}
                        className="text-left hover:underline text-primary font-semibold"
                        title="Voir le détail du calcul"
                      >
                        {level.productName}
                      </button>
                    ) : (
                      level.productName
                    )}
                    </div>
                  </td>
                  <td className="p-3">
                    <Button
                      variant="outline"
                      size="sm"
                      aria-label={`Unité ${level.productName}`}
                      disabled={!canEditStock}
                      onClick={() => {
                        if (canEditStock) {
                          cycleUnit(level.productId, level.unit);
                        } else {
                          toast.error("Opération non autorisée");
                        }
                      }}
                      className="cursor-pointer text-xs px-2 py-1 rounded-md border font-medium transition-colors hover:bg-muted select-none"
                      title="Cliquer pour changer l'unité"
                    >
                      {UNIT_LABELS[level.unit] || "Pièce"}
                    </Button>
                  </td>
                  {showRefCols && <>
                  <td className="p-3 text-right">
                    <input
                      type="number"
                      step="any"
                      aria-label={`Conversion ${level.productName}`}
                      disabled={!canEditStock}
                      value={refMap[level.productId]?.conversion ?? ""}
                      onChange={(e) => updateRef(level.productId, { conversion: e.target.value })}
                      placeholder="—"
                      className="w-20 text-right bg-background border rounded px-2 py-1 text-xs font-mono"
                    />
                  </td>
                  <td className="p-3">
                    <select
                      aria-label={`Unité Réf. ${level.productName}`}
                      disabled={!canEditStock}
                      value={refMap[level.productId]?.unitRef ?? ""}
                      onChange={(e) => updateRef(level.productId, { unitRef: e.target.value })}
                      className="w-24 bg-background border rounded px-2 py-1 text-xs"
                    >
                      <option value="">—</option>
                      <option value="kg">kg</option>
                      <option value="g">g</option>
                      <option value="L">L</option>
                      <option value="ml">ml</option>
                      <option value="pièce">pièce</option>
                      <option value="paquet">paquet</option>
                      <option value="carton">carton</option>
                      <option value="bac">bac</option>
                      <option value="boîte">boîte</option>
                      <option value="sachet">sachet</option>
                      <option value="bouteille">bouteille</option>
                      <option value="rouleau">rouleau</option>
                    </select>
                  </td>
                  </>}
                  <td className="p-3">
                    <span className={`text-xs px-2 py-0.5 rounded-full font-medium ${
                      level.category === "alimentaire"
                        ? "bg-primary/10 text-primary"
                        : "bg-accent/10 text-accent-foreground"
                    }`}>
                      {stockCategories.labelFor(level.productId, level.category)}
                    </span>
                  </td>
                  <td className="p-3 text-right font-mono text-sm text-primary font-semibold">{fmtQty(level.productId, v.stockInitial)}</td>
                  {showMepCols && <td className="p-3 text-right font-mono text-sm text-primary font-semibold">
                    <div className="flex items-center justify-end gap-1">
                      <span title={opening ? `Stock de départ défini le ${formatDateFR(opening.opening_date)} par ${opening.performed_by}` : undefined}>
                        {previousStockLoading ? "…" : initialTotal === undefined ? "—" : fmtQty(level.productId, initialTotal)}
                      </span>
                      <Button variant="ghost" size="icon" className="h-7 w-7 shrink-0" disabled={previousStockLoading || !canOpenInitial}
                        aria-label={`Définir le stock total de départ ${level.productName}`}
                        title={!canOpenInitial ? "Modification non autorisée pour cet article" : "Modifier le stock initial total de départ"}
                        onClick={() => { if (!canOpenInitial || (level.category !== "alimentaire" && level.category !== "emballage")) return;
                          setOpeningTarget({ productId: level.productId, name: level.productName, category: level.category,
                            date: opening?.opening_date ?? (previousPeriodStart || todayISO()), current: opening?.quantity ?? previousStockTotals[level.productId], existing: !!opening, unit: UNIT_LABELS[level.unit] }); }}>
                        <Pencil className="h-3.5 w-3.5" />
                      </Button>
                    </div>
                  </td>}
                  {showMepCols && showRefCols && <td className="p-3 text-right font-mono text-sm text-muted-foreground">
                    {previousStockLoading ? "…" : renderReference("initialTotal", initialTotal)}
                  </td>}
                  <td className="p-3 text-right font-mono text-sm text-success">{fmtQty(level.productId, v.entrees)}</td>
                  {showRefCols && (
                    <td className="p-3 text-right font-mono text-sm text-muted-foreground">
                      {renderReference("entrees", v.entrees)}
                    </td>
                  )}
                  <td className="p-3 text-right font-mono text-sm text-accent-foreground">{fmtQty(level.productId, v.sorties)}</td>
                  {showRefCols && (
                    <td className="p-3 text-right font-mono text-sm text-muted-foreground">
                      {renderReference("sorties", v.sorties)}
                    </td>
                  )}
                  <td className={`p-3 text-right font-mono text-sm font-semibold ${
                    v.stockRestant < 0 ? "text-destructive" : v.stockRestant === 0 ? "text-muted-foreground" : ""
                  }`}>
                    <button
                      type="button"
                      aria-label={`Modifier le stock restant ${level.productName}`}
                      disabled={!canEditRemaining || isReadOnlyAggId(level.productId)}
                      onClick={() => {
                        if (isReadOnlyAggId(level.productId)) return;
                        openStockAdjustment(level, v.stockRestant);
                      }}
                      className={canEditRemaining && !isReadOnlyAggId(level.productId) ? "hover:underline cursor-pointer" : "cursor-default"}
                      title={canEditRemaining ? "Cliquer pour modifier le stock restant" : undefined}
                    >
                      {fmtQty(level.productId, v.stockRestant)}
                    </button>
                  </td>
                  {showRefCols && (
                    <td className="p-3 text-right font-mono text-sm font-semibold text-muted-foreground">
                      {renderReference("stockRestant", v.stockRestant)}
                    </td>
                  )}
                  {(showMepCols || showMepCountCols) && (
                    <>
                      <td className="p-3 text-right">
                        {level.category === "emballage" ? (
                          <input
                            type="number"
                            step="any"
                            value={getPackagingInputs(level.productId).mepGrams}
                            onChange={(e) => updateEmballageMep(level.productId, { mepGrams: e.target.value })}
                            disabled={!canEditStock || !canEditRemaining || !packagingMepEditable}
                            onBlur={() => { void saveEmballageMep(level.productId); }}
                            placeholder="—"
                            title="Poids de la mise en place relevé à la balance (grammes)"
                            className="w-20 text-right bg-background border rounded px-2 py-1 text-xs font-mono"
                          />
                        ) : (
                          <span className="text-muted-foreground">—</span>
                        )}
                      </td>
                      {showMepCols && <td className="p-3 text-right">
                        {level.category === "emballage" ? (
                          <input
                            type="number"
                            step="any"
                            value={refMap[level.productId]?.piecesPerKg ?? ""}
                            aria-label={`Pièces / 1000 g ${level.productName}`}
                            onChange={(e) => updateEmballageMep(level.productId, { piecesPerKg: e.target.value })}
                            disabled={!piecesPerKgEditable || !canEditRemaining || !packagingMepEditable}
                            onBlur={() => { void saveEmballageMep(level.productId); }}
                            placeholder="—"
                            title="Nombre de pièces pour 1000 g"
                            className="w-20 text-right bg-background border rounded px-2 py-1 text-xs font-mono"
                          />
                        ) : (
                          <span className="text-muted-foreground">—</span>
                        )}
                      </td>}
                      <td className="p-3 text-right font-mono text-sm font-semibold text-primary">
                        {(() => {
                          if (level.category !== "emballage") return <span className="text-muted-foreground">—</span>;
                          const pieces = mepPiecesFromGrams(getPackagingInputs(level.productId).mepGrams, refMap[level.productId]?.piecesPerKg ?? "");
                          return pieces === null ? <span className="text-muted-foreground">—</span> : <span title="MEP (g) × Pièces / 1000 g ÷ 1000">{pieces}</span>;
                        })()}
                      </td>
                      <td className="p-3 text-right">
                        {level.category === "emballage" ? (
                          <Input
                            type="number" step="any" inputMode="decimal"
                            aria-label={`MEP directement en pièces ${level.productName}`}
                            value={getPackagingInputs(level.productId).mepDirectPieces}
                            disabled={!canEditStock || !canEditRemaining || !packagingMepEditable}
                            onChange={e => updateEmballageMep(level.productId, { mepDirectPieces: e.target.value })}
                            onBlur={() => { void saveEmballageMep(level.productId); }}
                            placeholder="—" className="w-24 h-8 text-right text-xs font-mono ml-auto"
                          />
                        ) : <span className="text-muted-foreground">—</span>}
                      </td>
                    </>
                  )}
                  {showMepCols && (
                    <>
                  <td className="p-3 text-right font-mono text-sm">
                    {level.category !== "emballage" && canEditRemaining && mepEditable ? (
                      <MiseEnPlaceInput
                        value={mepMap[level.productId] ?? 0}
                        onSave={(n) => saveMep(level.productId, n)}
                      />
                    ) : (
                      <span className="text-muted-foreground">{roundStockQuantity(mepMap[level.productId] ?? 0)}</span>
                    )}
                  </td>
                  {showRefCols && (
                    <td className="p-3 text-right font-mono text-sm text-muted-foreground">
                      {renderReference("miseEnPlace", mepMap[level.productId] ?? 0)}
                    </td>
                  )}
                   <td className="p-3 text-right font-mono text-sm font-bold">
                     <span className={sortiesTotal < 0 ? "text-destructive" : "text-accent-foreground"}>
                       {fmtQty(level.productId, sortiesTotal)}
                     </span>
                   </td>
                   {showRefCols && (
                     <td className="p-3 text-right font-mono text-sm font-bold text-muted-foreground">
                       {renderReference("sortiesTotal", sortiesTotal)}
                     </td>
                   )}
                   <td className="p-3 text-right font-mono text-sm font-bold text-primary">
                     {previousStockLoading ? "…" : stockTotal === undefined ? "—" : fmtQty(level.productId, stockTotal)}
                   </td>
                   {showRefCols && (
                     <td className="p-3 text-right font-mono text-sm font-bold text-muted-foreground">
                       {previousStockLoading ? "…" : renderReference("stockTotal", stockTotal)}
                     </td>
                   )}
                    </>
                  )}
                </tr>
                );
              })}

            </tbody>
          </table>
          {filtered.length === 0 && (
            <p className="text-center text-muted-foreground py-8">Aucun produit trouvé</p>
          )}
        </div>
        </>
      )}

      {variant === "order" && (
        <>
          <Dialog open={saveOpen} onOpenChange={setSaveOpen}>
            <DialogContent className="max-w-md">
              <DialogHeader>
                <DialogTitle>Enregistrer la commande</DialogTitle>
              </DialogHeader>
              <div className="space-y-3">
                <p className="text-xs text-muted-foreground">
                  {buildOrderItems().length} article(s) à commander seront enregistrés avec la date du jour.
                </p>
                <div>
                  <label className="text-xs font-medium">Effectué par *</label>
                  <NameSelect
                    value={savePerformedBy}
                    onChange={(e) => setSavePerformedBy(e.target.value)}
                    className="w-full h-10 rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
                  >
                    <option value="">Choisir...</option>
                    {operatorOptions.map((op) => (
                      <option key={op} value={op}>{op}</option>
                    ))}
                  </NameSelect>
                </div>
                <div className="max-h-48 overflow-auto border rounded-md p-2 text-xs">
                  {buildOrderItems().map((it) => (
                    <div key={it.name} className="flex justify-between py-0.5">
                      <span>{it.name}</span>
                      <span className="font-mono font-semibold">{it.quantity}</span>
                    </div>
                  ))}
                  {buildOrderItems().length === 0 && (
                    <p className="text-muted-foreground text-center py-2">Aucun produit à commander</p>
                  )}
                </div>
              </div>
              <DialogFooter>
                <Button variant="outline" onClick={() => setSaveOpen(false)}>Annuler</Button>
                <Button
                  variant="outline"
                  onClick={() =>
                    exportOrderPdf(buildOrderItems(), {
                      date: new Date().toISOString().slice(0, 10),
                      category: stockCategories.categoryLabel(String(category)),
                      performedBy: savePerformedBy.trim() || null,
                    })
                  }
                >
                  <FileDown className="h-4 w-4 mr-1" /> PDF
                </Button>
                <Button onClick={handleSaveOrder} disabled={savingOrder}>
                  {savingOrder ? "Enregistrement..." : "Enregistrer"}
                </Button>
              </DialogFooter>
            </DialogContent>
          </Dialog>

          <Dialog open={historyOpen} onOpenChange={setHistoryOpen}>
            <DialogContent className="max-w-2xl max-h-[85vh] overflow-y-auto">
              <DialogHeader>
                <DialogTitle>Historique des commandes</DialogTitle>
              </DialogHeader>
              <div className="space-y-3">
                {savedOrders.length === 0 && (
                  <p className="text-center text-muted-foreground py-6 text-sm">Aucune commande enregistrée</p>
                )}
                {savedOrders.map((o) => (
                  <div key={o.id} className="border rounded-lg p-3">
                    <div className="flex items-start justify-between gap-2 mb-2">
                      <div>
                        <div className="font-semibold text-sm">
                          {formatDateFR(o.order_date)} — <span className="capitalize">{stockCategories.categoryLabel(o.category)}</span>
                        </div>
                        <div className="text-xs text-muted-foreground">
                          Par {o.performed_by || "—"} · {o.total_items} unité(s) · {formatDateFR(o.created_at)} {new Date(o.created_at).toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit" })}
                        </div>
                        
                      </div>
                      {isAdmin && (
                        <Button size="sm" variant="ghost" onClick={() => deleteSavedOrder(o.id)}>
                          <Trash2 className="h-4 w-4 text-destructive" />
                        </Button>
                      )}
                    </div>
                    <div className="flex justify-end mb-2">
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() =>
                          exportOrderPdf(visibleOrderItems(o.items || [], o.category), {
                            date: o.order_date,
                            category: stockCategories.categoryLabel(o.category),
                            performedBy: o.performed_by,
                          })
                        }
                      >
                        <FileDown className="h-4 w-4 mr-1" /> Exporter PDF
                      </Button>
                    </div>
                    <div className="text-xs grid grid-cols-2 gap-x-4 gap-y-0.5 max-h-40 overflow-auto">
                      {visibleOrderItems(o.items || [], o.category).map((it, i) => (
                        <div key={i} className="flex justify-between border-b last:border-0 py-0.5">
                          <span>{it.name}</span>
                          <span className="font-mono font-semibold">{it.quantity}</span>
                        </div>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            </DialogContent>
          </Dialog>

          <Dialog open={pickOrderOpen} onOpenChange={setPickOrderOpen}>
            <DialogContent className="max-w-2xl max-h-[85vh] overflow-y-auto">
              <DialogHeader>
                <DialogTitle>Livraison en cours</DialogTitle>
              </DialogHeader>
              <div className="space-y-3">
                {savedOrders.length === 0 && (
                  <p className="text-center text-muted-foreground py-6 text-sm">Aucune commande enregistrée</p>
                )}
                {savedOrders.map((o) => (
                  <button
                    key={o.id}
                    type="button"
                    onClick={() => applyOrderAsLivraison(o)}
                    className="w-full text-left border rounded-lg p-3 hover:bg-muted/50 transition-colors"
                  >
                    <div className="font-semibold text-sm">
                      {o.order_date} — <span className="capitalize">{stockCategories.categoryLabel(o.category)}</span>
                    </div>
                    <div className="text-xs text-muted-foreground mb-2">
                      Par {o.performed_by || "—"} · {o.total_items} unité(s) · {(o.items || []).length} article(s)
                    </div>
                    <div className="text-xs grid grid-cols-2 gap-x-4 gap-y-0.5 max-h-32 overflow-auto">
                      {visibleOrderItems(o.items || [], o.category).map((it, i) => (
                        <div key={i} className="flex justify-between border-b last:border-0 py-0.5">
                          <span className="truncate">{it.name}</span>
                          <span className="font-mono font-semibold">{it.quantity}</span>
                        </div>
                      ))}
                    </div>
                  </button>
                ))}
              </div>
            </DialogContent>
          </Dialog>
        </>
      )}
      {variant === "stock" && <CustomStockGroups
        start={mode === "day" ? day : mode === "month" ? `${month}-01` : mode === "period" ? start || undefined : undefined}
        end={mode === "day" ? day : mode === "month" ? monthEndISO(month) : mode === "period" ? end || undefined : undefined}
        mep={mepMap} previous={previousStockTotals} references={refMap} updateRef={updateRef}
        showTotals={showMepCols} showRefs={showRefCols}
      />}
    </div>

    <Dialog open={detailsOpen} onOpenChange={setDetailsOpen}>
      <DialogContent className="max-w-4xl max-h-[85vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Détails du calcul — {detailsTitle}</DialogTitle>
        </DialogHeader>
        {detailsLoading ? (
          <p className="text-center text-muted-foreground py-6 text-sm">Chargement...</p>
        ) : glaceDetails ? (
          <GlaceStockDetails rows={glaceDetails} period={detailsPeriod} />
        ) : detailsRows.length === 0 ? (
          <p className="text-center text-muted-foreground py-6 text-sm">Aucune donnée pour la période</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b bg-muted/50">
                  <th className="text-left p-2 text-xs font-semibold text-muted-foreground uppercase tracking-wider">Source</th>
                  <th className="text-right p-2 text-xs font-semibold text-muted-foreground uppercase tracking-wider">Stock Initial</th>
                  <th className="text-right p-2 text-xs font-semibold text-muted-foreground uppercase tracking-wider">Entrées</th>
                  <th className="text-right p-2 text-xs font-semibold text-muted-foreground uppercase tracking-wider">Sorties</th>
                  <th className="text-right p-2 text-xs font-semibold text-muted-foreground uppercase tracking-wider">Stock Restant</th>
                </tr>
              </thead>
              <tbody>
                {visibleOrderItems(detailsRows, "all").map((r, i) => (
                  <tr key={`${r.name}-${i}`} className="border-b last:border-0 hover:bg-muted/30 transition-colors">
                    <td className="p-2 font-medium">{r.name}</td>
                    <td className="p-2 text-right font-mono text-primary">{r.stockInitial}</td>
                    <td className="p-2 text-right font-mono text-success">{r.entrees}</td>
                    <td className="p-2 text-right font-mono text-accent-foreground">{r.sorties}</td>
                    <td className={`p-2 text-right font-mono font-semibold ${r.stockRestant < 0 ? "text-destructive" : ""}`}>{r.stockRestant}</td>
                  </tr>
                ))}
                {(() => {
                  const tot = detailsRows.reduce(
                    (acc, r) => ({
                      stockInitial: acc.stockInitial + r.stockInitial,
                      entrees: acc.entrees + r.entrees,
                      sorties: acc.sorties + r.sorties,
                      stockRestant: acc.stockRestant + r.stockRestant,
                    }),
                    { stockInitial: 0, entrees: 0, sorties: 0, stockRestant: 0 },
                  );
                  return (
                    <tr className="bg-muted/40 font-semibold">
                      <td className="p-2">TOTAL{detailsUnit ? ` (${detailsUnit})` : ""}</td>
                      <td className="p-2 text-right font-mono">{roundStockQuantity(tot.stockInitial)}</td>
                      <td className="p-2 text-right font-mono">{roundStockQuantity(tot.entrees)}</td>
                      <td className="p-2 text-right font-mono">{roundStockQuantity(tot.sorties)}</td>
                      <td className="p-2 text-right font-mono">{roundStockQuantity(tot.stockRestant)}</td>
                    </tr>
                  );
                })()}
              </tbody>
            </table>
          </div>
        )}
        {!detailsLoading && !glaceDetails && <AggregateSourceDetails sources={sourceDaily} period={detailsPeriod} />}
      </DialogContent>
    </Dialog>

    <StockTotalOpeningDialog key={openingTarget ? `${pdvId}:${openingTarget.productId}:${openingTarget.date}` : "closed"}
      target={openingTarget} operators={operatorOptions} canEdit={canEditRemaining && variant === "stock"} isAdmin={isAdmin}
      onClose={() => setOpeningTarget(null)} onSaved={opening => {
        setStockOpenings(rows => [...rows.filter(row => row.product_id !== opening.product_id), opening]);
        setOpeningRevision(value => value + 1);
      }} />
    <Dialog open={adjustOpen} onOpenChange={(o) => { if (!adjustSaving) setAdjustOpen(o); }}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>Modifier le stock restant</DialogTitle>
        </DialogHeader>
        {adjustData && (
          <div className="space-y-3 text-sm">
            <div className="rounded-md border bg-muted/40 p-3 space-y-1">
              <div className="font-semibold">{adjustData.productName}</div>
              <div className="text-xs text-muted-foreground">
                Stock restant actuel : <span className="font-mono font-semibold">{adjustData.oldRestant}</span>
              </div>
              {(() => {
                const newValue = Number(adjustInputValue);
                const diff = Number.isFinite(newValue) ? roundStockQuantity(newValue - adjustData.oldRestant) : 0;
                return (
                  <div className="text-xs">
                    Différence : <span className={`font-mono font-semibold ${diff > 0 ? "text-success" : diff < 0 ? "text-destructive" : ""}`}>
                      {diff > 0 ? "+" : ""}{diff}
                    </span>
                    {diff !== 0 && (
                      <span className="text-muted-foreground ml-1">
                        ({diff > 0 ? "ajoute une entrée" : "ajoute une sortie"})
                      </span>
                    )}
                  </div>
                );
              })()}
            </div>
            <div>
              <label className="text-xs font-medium">Nouveau stock restant *</label>
              <Input
                type="number"
                step="1"
                value={adjustInputValue}
                onChange={(e) => setAdjustInputValue(e.target.value)}
                className="mt-1 text-right font-mono"
                autoFocus
              />
              <p className="mt-1 text-[11px] text-muted-foreground">
                L'ajustement sera enregistré comme régularisation dans le filtre affiché.
              </p>
            </div>
            <div>
              <label className="text-xs font-medium">Effectué par *</label>
              <NameSelect
                value={adjustPerformedBy}
                onChange={(e) => setAdjustPerformedBy(e.target.value)}
                className="w-full h-10 rounded-md border border-input bg-background px-3 py-2 text-sm"
              >
                <option value="">Choisir...</option>
                {operatorOptions.map((op) => (
                  <option key={op} value={op}>{op}</option>
                ))}
              </NameSelect>
            </div>
          </div>
        )}
        <DialogFooter>
          <Button variant="outline" onClick={() => setAdjustOpen(false)} disabled={adjustSaving}>Annuler</Button>
          <Button onClick={confirmAdjust} disabled={!canEditRemaining || adjustSaving || !adjustPerformedBy.trim() || !adjustInputValue.trim()}>
            {adjustSaving ? "Enregistrement..." : "Confirmer"}
          </Button>
        </DialogFooter>
      </DialogContent>
      </Dialog>
    </>
  );
}