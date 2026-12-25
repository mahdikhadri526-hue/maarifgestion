import { lazy, Suspense, useEffect, useState } from "react";
import { CustomerOrdersAlert } from "@/components/CustomerOrders";
import { PdvHandoverAlert } from "@/components/PdvHandoverAlert";
import { loadProductCatalog } from "@/lib/productCatalog";
import { ExpiryAlerts, StockOutAlerts, LowStockAlerts, PendingAutocontrolAlerts } from "@/components/LotManagement";
// Lazy-loaded heavy tab modules — réduit le bundle initial et accélère le premier affichage.
const StockTable = lazy(() => import("@/components/StockTable").then((m) => ({ default: m.StockTable })));
const MovementForm = lazy(() => import("@/components/MovementForm").then((m) => ({ default: m.MovementForm })));
const MovementHistory = lazy(() => import("@/components/MovementHistory").then((m) => ({ default: m.MovementHistory })));
const InitialStockForm = lazy(() => import("@/components/InitialStockForm").then((m) => ({ default: m.InitialStockForm })));
const RequisitionForm = lazy(() => import("@/components/RequisitionForm").then((m) => ({ default: m.RequisitionForm })));
const LotManager = lazy(() => import("@/components/LotManagement").then((m) => ({ default: m.LotManager })));
const AutocontrolManager = lazy(() => import("@/components/AutocontrolManager").then((m) => ({ default: m.AutocontrolManager })));
const WeeklyTracking = lazy(() => import("@/components/WeeklyTracking").then((m) => ({ default: m.WeeklyTracking })));
const FridgeTemperatureManager = lazy(() => import("@/components/FridgeTemperatureManager").then((m) => ({ default: m.FridgeTemperatureManager })));
const RecipeManager = lazy(() => import("@/components/RecipeManager").then((m) => ({ default: m.RecipeManager })));
const MaterialVarianceModule = lazy(() => import("@/components/MaterialVarianceModule").then((m) => ({ default: m.MaterialVarianceModule })));
const CleaningManager = lazy(() => import("@/components/CleaningManager").then((m) => ({ default: m.CleaningManager })));
const GlaceStuffControl = lazy(() => import("@/components/GlaceStuffControl").then((m) => ({ default: m.GlaceStuffControl })));
const EcartModule = lazy(() => import("@/components/EcartModule").then((m) => ({ default: m.EcartModule })));
const EcartHub = lazy(() => import("@/components/EcartProduitModule").then((m) => ({ default: m.EcartHub })));
const PepModule = lazy(() => import("@/components/pep/PepModule").then((m) => ({ default: m.PepModule })));
const TechModule = lazy(() => import("@/components/tech/TechModule").then((m) => ({ default: m.TechModule })));
const AttendanceModule = lazy(() => import("@/components/attendance/AttendanceModule").then((m) => ({ default: m.AttendanceModule })));
const HrModule = lazy(() => import("@/components/hr/HrModule").then((m) => ({ default: m.HrModule })));
const PlanningModule = lazy(() => import("@/components/hr/PlanningModule").then((m) => ({ default: m.PlanningModule })));
const CustomerOrders = lazy(() => import("@/components/CustomerOrders").then((m) => ({ default: m.CustomerOrders })));
const ClaimsReturns = lazy(() => import("@/components/ClaimsReturns").then((m) => ({ default: m.ClaimsReturns })));
const UserManagement = lazy(() => import("@/components/auth/UserManagement").then((m) => ({ default: m.UserManagement })));
const AnomalyCenter = lazy(() => import("@/components/anomalies/AnomalyCenter").then((m) => ({ default: m.AnomalyCenter })));
import { LayoutDashboard, History, PlusCircle, Database, FileText, BarChart3, ClipboardList, Boxes, ClipboardCheck, CalendarDays, ArrowRight, ArrowLeftRight, Thermometer, ChefHat, Sparkles, Snowflake, Scale, CalendarClock, Wrench, ScanFace, Users, Printer, MessageSquareWarning } from "lucide-react";
import { PepTodayCard } from "@/components/pep/PepTodayCard";
import { HandoverAccess } from "@/components/HandoverAccess";
import { TechAlertsCard } from "@/components/tech/TechAlertsCard";
import { ManagerVerifyAlert } from "@/components/tech/ManagerVerifyAlert";
import { isTechEnabled, isPreviewHost, TECH_ACCOUNT_EMAILS } from "@/lib/techFeature";
import logo from "@/assets/logo.jpeg";
import { ENABLE_DASHBOARD_ORDER_TABLE } from "@/lib/featureFlags";
import { useAuth } from "@/contexts/AuthContext";
import { UserMenu } from "@/components/auth/UserMenu";
import { KioskToggle } from "@/components/KioskToggle";
import { VoiceGuideManager } from "@/components/VoiceGuideManager";
import { PageTitle } from "@/components/PageTitle";
import { useSharedCatalogRevision } from "@/hooks/useSharedCatalogRevision";

type Tab = "commandes-clients" | "dashboard" | "passation" | "rh" | "planning" | "stock-initial" | "mouvements" | "historique" | "produit" | "requisition" | "lots" | "autocontrole" | "stuffs-glace" | "hebdo" | "temperatures" | "recettes" | "etiquettes" | "reclamations" | "nettoyage" | "ecarts" | "ecarts-matieres" | "pep" | "tech" | "pointage";

const Index = () => {
  const [tab, setTab] = useState<Tab>("dashboard");
  const [refreshKey, setRefreshKey] = useState(0);
  const [showStock, setShowStock] = useState(false);
  const [showAdmin, setShowAdmin] = useState(false);
  const [showAnomalies, setShowAnomalies] = useState(false);
  const [kiosk, setKiosk] = useState(false);
  const { can, isAdmin, hasAdminRole, isRegionalAdmin, user, pdvId } = useAuth();
  const catalogRevision = useSharedCatalogRevision(["product_catalog"], pdvId);

  // Charge le catalogue produits personnalisé (ajouts / modifications / suppressions)
  useEffect(() => {
    void loadProductCatalog().then(() => setRefreshKey((k) => k + 1));
  }, [pdvId, catalogRevision]);

  // Mode kiosque automatique : 2 secondes après la connexion (désactivé à la déconnexion)
  useEffect(() => {
    if (!user) {
      setKiosk(false);
      return;
    }
    const t = setTimeout(() => setKiosk(true), 2000);
    return () => clearTimeout(t);
  }, [user]);

  // Le navigateur exige un geste de l'utilisateur : le vrai plein écran
  // s'enclenche au premier toucher/clic une fois le kiosque actif.
  useEffect(() => {
    if (!kiosk) return;
    const enter = () => {
      try { void document.documentElement.requestFullscreen?.().catch(() => undefined); } catch { /* indisponible */ }
    };
    window.addEventListener("pointerdown", enter, { once: true });
    return () => window.removeEventListener("pointerdown", enter);
  }, [kiosk]);
  const TECH_ENABLED = isTechEnabled(user?.email);
  // Le compte technique (gestion-technique@oliveri.com) : le tableau de bord
  // affiche uniquement les signalisations des PDV — aucun élément stock/DLC/commande.
  const isTechAccount = TECH_ACCOUNT_EMAILS.includes((user?.email ?? "").toLowerCase());

  const refresh = () => setRefreshKey((k) => k + 1);

  const allTabs = [
    { id: "dashboard" as Tab, label: "Tableau de bord", icon: LayoutDashboard, perm: "view_dashboard" },
    { id: "commandes-clients" as Tab, label: "Commande clients & traiteurs", icon: ClipboardList, perm: "view_customer_orders" },
    { id: "passation" as Tab, label: "Passation", icon: ArrowLeftRight, perm: "view_handover" },
    { id: "stock-initial" as Tab, label: "Stock Initial", icon: Database, perm: "view_stock" },
    { id: "mouvements" as Tab, label: "Mouvements", icon: PlusCircle, perm: "edit_movements" },
    { id: "historique" as Tab, label: "Historique Mouvements", icon: History, perm: "view_movements" },
    { id: "produit" as Tab, label: "Stock Restant", icon: FileText, perm: "view_reports" },
    { id: "lots" as Tab, label: "Lots / DLC", icon: Boxes, perm: "view_lots" },
    { id: "requisition" as Tab, label: "Réquisition", icon: ClipboardList, perm: "view_requisitions" },
    { id: "autocontrole" as Tab, label: "Autocontrôle", icon: ClipboardCheck, perm: "view_autocontrol" },
    { id: "stuffs-glace" as Tab, label: "Contrôle STUFFS de glace", icon: Snowflake, perm: "view_glace", alt: "view_autocontrol" },
    { id: "hebdo" as Tab, label: "Suivi hebdomadaire", icon: CalendarDays, perm: "view_weekly" },
    { id: "temperatures" as Tab, label: "Températures frigos", icon: Thermometer, perm: "view_temperatures" },
    { id: "recettes" as Tab, label: "Recettes des produits finis", icon: ChefHat, perm: "view_recipes" },
    { id: "etiquettes" as Tab, label: "Étiquettes", icon: Printer, perm: "view_labels" },
    { id: "reclamations" as Tab, label: "Réclamations & Retours", icon: MessageSquareWarning, perm: "view_claims" },
    { id: "nettoyage" as Tab, label: "Nettoyage", icon: Sparkles, perm: "view_cleaning" },
    { id: "ecarts" as Tab, label: "Calcul des écarts", icon: Scale, perm: "view_ecarts" },
    { id: "ecarts-matieres" as Tab, label: "Analyse des écarts matières", icon: BarChart3, perm: "view_ecarts" },
    { id: "pep" as Tab, label: "Agenda PEP", icon: CalendarClock, perm: "view_pep" },
    { id: "tech" as Tab, label: "Suivi Technique", icon: Wrench, perm: "view_tech" },
    { id: "pointage" as Tab, label: "Pointage", icon: ScanFace, perm: "view_attendance" },
    { id: "rh" as Tab, label: "RH — Plannings", icon: Users, perm: "view_hr" },
    { id: "planning" as Tab, label: "Planning", icon: CalendarDays, perm: "view_planning", alt: "view_hr" },
  ];
  const ATTENDANCE_ENABLED = isPreviewHost();
  const tabs = allTabs.filter(
    (t) => ((t.id === "passation" || t.id === "commandes-clients") ? !!pdvId && !isTechAccount && can(t.perm) : (can(t.perm) || ("alt" in t && typeof t.alt === "string" && can(t.alt)))) && (t.id !== "tech" || TECH_ENABLED) && (t.id !== "pointage" || ATTENDANCE_ENABLED) && (t.id !== "rh" || ATTENDANCE_ENABLED) && (t.id !== "planning" || ATTENDANCE_ENABLED)
  );
  const pageTitles: Partial<Record<Tab, string>> = {
    "commandes-clients": "Commande clients & traiteurs",
    passation: "Passation",
    "stock-initial": "Stock Initial",
    mouvements: "Nouveau Mouvement",
    historique: "Historique Mouvements",
    produit: "Stock Restant",
    requisition: "Réquisition",
    lots: "Gestion des Lots / DLC",
    autocontrole: "Autocontrôle",
    "stuffs-glace": "Contrôle des STUFFS de glace",
    hebdo: "Suivi hebdomadaire",
    temperatures: "Températures frigos",
    recettes: "Recettes des produits finis",
    etiquettes: "Étiquettes",
    reclamations: "Réclamations & Retours",
    nettoyage: "Suivi de nettoyage quotidien",
    ecarts: "Calcul des écarts",
    "ecarts-matieres": "Analyse des écarts matières",
    pep: "Agenda PEP",
    tech: "Suivi Technique",
    rh: "RH — Plannings",
    planning: "Planning",
  };

  // Ensure current tab is allowed
  if (tabs.length > 0 && !tabs.some((t) => t.id === tab)) {
    setTimeout(() => setTab(tabs[0].id), 0);
  }

  return (
    <div className="min-h-screen bg-background">
      {kiosk ? (
        <header className="bg-sidebar text-sidebar-foreground border-b border-sidebar-border">
          <div className="max-w-7xl mx-auto px-4 py-2 flex items-center gap-3">
            <div className="w-9 h-9 rounded-full overflow-hidden flex-shrink-0">
              <img src={logo} alt="Logo Oliveri" className="w-full h-full object-cover" />
            </div>
            <span className="font-semibold flex-1">Gestion Oliveri</span>
            <KioskToggle active={kiosk} onChange={setKiosk} />
          </div>
        </header>
      ) : (
        <header className="bg-sidebar text-sidebar-foreground border-b border-sidebar-border">
          <div className="max-w-7xl mx-auto px-4 py-4 flex items-center gap-3">
            <div className="w-10 h-10 rounded-full overflow-hidden">
              <img src={logo} alt="Oliveri Logo" className="w-full h-full object-cover" />
            </div>
            <div className="flex-1">
              <h1 className="text-lg font-bold tracking-tight">Gestion Oliveri</h1>
              <p className="text-xs text-sidebar-foreground/60">Suivi des entrées, sorties et stock restant</p>
            </div>
            <KioskToggle active={kiosk} onChange={setKiosk} />
            <UserMenu
              onOpenAdmin={() => { setShowAnomalies(false); setShowAdmin(true); }}
              onOpenAnomalies={() => { setShowAdmin(false); setShowAnomalies(true); }}
            />
          </div>
        </header>
      )}

      {showAnomalies && (isAdmin || can("view_anomalies")) ? (
        <main data-voice-guide-scope className="max-w-5xl mx-auto px-4 py-6 space-y-5">
          <VoiceGuideManager moduleKey="anomalies" />
          <div className="rounded-lg border bg-card p-4 shadow-sm sm:p-5">
            <PageTitle title="Centre des anomalies" />
          </div>
          <div className="page-module-content">
          <Suspense fallback={<TabFallback />}>
            <AnomalyCenter onBack={() => setShowAnomalies(false)} />
          </Suspense>
          </div>
        </main>
      ) : showAdmin && (hasAdminRole || isRegionalAdmin) ? (
        <main data-voice-guide-scope className="max-w-5xl mx-auto px-4 py-6 space-y-5">
          <VoiceGuideManager moduleKey="administration" />
          <div className="rounded-lg border bg-card p-4 shadow-sm sm:p-5">
            <PageTitle title="Gestion des utilisateurs" />
          </div>
          <div className="page-module-content">
          <Suspense fallback={<TabFallback />}>
            <UserManagement onBack={() => setShowAdmin(false)} />
          </Suspense>
          </div>
        </main>
      ) : (
      <>
      <nav className="bg-card border-b sticky top-0 z-20">
        <div className="max-w-7xl mx-auto px-4 flex gap-1 overflow-x-auto">
          {tabs.map((t) => (
            <button
              key={t.id}
              aria-label={t.id === "passation" || t.id === "commandes-clients" ? t.label : undefined}
              onClick={() => setTab(t.id)}
              className={`flex items-center gap-2 px-4 py-3 text-sm font-medium border-b-2 transition-colors whitespace-nowrap ${
                tab === t.id
                  ? "border-primary text-primary"
                  : "border-transparent text-muted-foreground hover:text-foreground"
              }`}
            >
              <t.icon className="h-4 w-4" />
              <span className="hidden sm:inline">{t.label}</span>
            </button>
          ))}
        </div>
      </nav>

      <main data-voice-guide-scope className="max-w-7xl mx-auto px-4 py-6 space-y-6 overflow-x-hidden min-w-0">
        <VoiceGuideManager moduleKey={tab} />
        {tabs.length === 0 && (
          <div className="bg-card border rounded-xl p-8 text-center">
            <h2 className="text-lg font-semibold mb-2">Aucune permission</h2>
            <p className="text-sm text-muted-foreground">Votre compte n'a accès à aucune section. Contactez l'administrateur.</p>
          </div>
        )}
        {tab === "dashboard" && (<>
          {/* Hero Section */}
            <div className="relative bg-gradient-to-br from-primary/10 via-primary/5 to-transparent rounded-2xl border p-6 sm:p-8 overflow-hidden">
              <div className="absolute top-0 right-0 w-40 h-40 bg-primary/5 rounded-full -translate-y-1/2 translate-x-1/2" />
              <div className="absolute bottom-0 left-0 w-24 h-24 bg-primary/5 rounded-full translate-y-1/2 -translate-x-1/2" />
              <div className="relative flex items-center gap-5">
                <div className="w-16 h-16 sm:w-20 sm:h-20 rounded-2xl overflow-hidden shadow-lg border-2 border-primary/20 flex-shrink-0">
                  <img src={logo} alt="Logo" className="w-full h-full object-cover" />
                </div>
                <div>
                  <h2 className="text-xl sm:text-2xl font-bold text-foreground tracking-tight">
                    Bienvenue sur votre espace de gestion
                  </h2>
                  <p className="text-sm text-muted-foreground mt-1">
                    Gérez vos stocks alimentaires et emballages en toute simplicité
                  </p>
                </div>
              </div>
            </div>

          <div key={refreshKey}>
            <div role="group" aria-label="Alertes" className="mt-4 grid grid-cols-2 items-stretch gap-2 sm:grid-cols-3 lg:grid-cols-4">
            {!isTechAccount && !!pdvId && can("view_handover") && <PdvHandoverAlert onOpen={() => setTab("passation")} />}
            {!isTechAccount && !!pdvId && can("view_customer_orders") && <CustomerOrdersAlert onOpen={() => setTab("commandes-clients")} />}
            {/* Fiches autocontrôle en attente — masquées pour le compte technique */}
            {!isTechAccount && <PendingAutocontrolAlerts onOpen={() => setTab("autocontrole")} />}

            {/* Agenda PEP — uniquement les tâches du jour */}
            {!isTechAccount && can("view_pep") && <PepTodayCard onOpen={() => setTab("pep")} />}

            {/* Suivi Technique — signalements, retards, refus manager */}
            {TECH_ENABLED && can("view_tech") && <TechAlertsCard onOpen={() => setTab("tech")} />}
            {!isTechAccount && TECH_ENABLED && can("view_pep") && <ManagerVerifyAlert onOpen={() => setTab("pep")} />}

            {/* Stock Alerts */}
            {!isTechAccount && <StockOutAlerts />}

            {/* Stock minimum atteint */}
            {!isTechAccount && <LowStockAlerts />}

            {/* Expiry Alerts */}
            {!isTechAccount && <ExpiryAlerts />}
            </div>

            {/* Pro navigation buttons - access to all tables */}
            <div className="bg-card rounded-xl border shadow-sm p-4 mt-4">
              <h2 className="text-sm font-semibold text-muted-foreground uppercase tracking-wider mb-3">Accès rapide</h2>
              <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-2">
                {tabs.filter((t) => t.id !== "dashboard").map((b) => (
                  <button
                    key={b.id}
                    onClick={() => setTab(b.id)}
                    className="group flex items-center justify-between gap-2 px-3 py-2.5 rounded-lg border bg-background hover:bg-primary hover:text-primary-foreground hover:border-primary transition-all text-xs font-medium shadow-sm"
                  >
                    <span className="flex items-center gap-2">
                      <b.icon className="h-3.5 w-3.5" />
                      {b.label}
                    </span>
                    <ArrowRight className="h-3 w-3 opacity-0 group-hover:opacity-100 transition-opacity" />
                  </button>
                ))}
              </div>
            </div>

            {ENABLE_DASHBOARD_ORDER_TABLE && !isTechAccount && (
            <div className="bg-card rounded-xl border shadow-sm p-4 mt-4">
              <div className="flex items-center justify-between mb-3 flex-wrap gap-2">
                <h2 className="text-lg font-semibold flex items-center gap-2">
                  <div className="w-5 h-5 rounded-full overflow-hidden flex-shrink-0">
                    <img src={logo} alt="Logo" className="w-full h-full object-cover" />
                  </div>
                  Commande
                </h2>
                <button
                  onClick={() => setShowStock(!showStock)}
                  className="text-sm font-medium text-primary hover:underline"
                >
                  {showStock ? "Masquer" : "Consulter"}
                </button>
              </div>
              {showStock && (
                <Suspense fallback={<TabFallback />}>
                  <StockTable variant="order" />
                </Suspense>
              )}
            </div>
            )}


          </div></>
        )}

        {tab !== "dashboard" && (
          <div className="space-y-5">
          {tab !== "pointage" && pageTitles[tab] ? (
            <div className="rounded-lg border bg-card p-4 shadow-sm sm:p-5">
              <PageTitle title={pageTitles[tab] ?? ""} />
            </div>
          ) : null}
          <div className="page-module-content">
          <Suspense fallback={<TabFallback />}>
            {tab === "commandes-clients" && !isTechAccount && !!pdvId && can("view_customer_orders") && <CustomerOrders key={pdvId} />}
            {tab === "passation" && !isTechAccount && !!pdvId && can("view_handover") && <HandoverAccess key={pdvId} />}
            {tab === "stock-initial" && <InitialStockForm key={refreshKey} onUpdated={refresh} />}
            {tab === "mouvements" && (
              <div key={refreshKey} className="max-w-xl mx-auto">
                <MovementForm onMovementAdded={refresh} />
              </div>
            )}
            {tab === "historique" && <MovementHistory key={refreshKey} onMovementDeleted={refresh} />}
            {tab === "produit" && <StockTable />}
            {tab === "requisition" && <RequisitionForm onUpdated={refresh} />}
            {tab === "lots" && <LotManager />}
            {tab === "autocontrole" && <AutocontrolManager />}
            {tab === "stuffs-glace" && <GlaceStuffControl />}
            {tab === "hebdo" && <WeeklyTracking />}
            {tab === "temperatures" && <FridgeTemperatureManager />}
            {tab === "recettes" && can("view_recipes") && <RecipeManager />}
            {tab === "etiquettes" && can("view_labels") && <RecipeManager labelsOnly />}
            {tab === "reclamations" && can("view_claims") && <ClaimsReturns />}
            {tab === "ecarts-matieres" && <MaterialVarianceModule />}
            {tab === "nettoyage" && <CleaningManager />}
            {tab === "ecarts" && <EcartHub glace={<EcartModule />} />}
            {tab === "pep" && <PepModule />}
            {TECH_ENABLED && tab === "tech" && <TechModule />}
            {ATTENDANCE_ENABLED && tab === "pointage" && (
              <div className="fixed inset-0 z-50 bg-background overflow-y-auto p-4">
                <AttendanceModule onExit={() => setTab("dashboard")} />
              </div>
            )}
            {ATTENDANCE_ENABLED && tab === "rh" && <HrModule />}
            {ATTENDANCE_ENABLED && tab === "planning" && <PlanningModule />}
          </Suspense>
          </div>
          </div>
        )}
      </main>
      </>
      )}
    </div>
  );
};

export default Index;

function TabFallback() {
  return (
    <div className="min-h-[40vh] flex items-center justify-center text-sm text-muted-foreground">
      Chargement…
    </div>
  );
}
