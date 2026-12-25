import { useState } from "react";
import { Category, getProducts, saveMovement, DEFAULT_UNIT_CONFIG, PAQUET_LABEL_OVERRIDES, HIDE_PIECE_PRODUCTS, getPieceLabelForProduct, applyBaseUnitLabel, getProductAvailableStockInBasePieces, formatQuantityForProduct } from "@/lib/stockData";
import { addLotEntry } from "@/lib/lotData";
import { useProductUnitConfigs } from "@/hooks/useStockData";
import { getOperators, rememberOperator } from "@/lib/operators";
import { useOperators } from "@/lib/roster";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Plus, Minus, Send, Check, ChevronsUpDown } from "lucide-react";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Command, CommandEmpty, CommandInput, CommandItem, CommandList } from "@/components/ui/command";
import { cn } from "@/lib/utils";
import { toast } from "sonner";
import { MultiUnitInput, MultiUnitValues, EMPTY_MULTI, totalPieces, dominantUnit } from "./MultiUnitInput";
import { ENABLE_TRANSFERTS } from "@/lib/featureFlags";
import { useAuth } from "@/contexts/AuthContext";
import { isProductActive } from "@/lib/stockData";
import { useTransferLocations } from "@/hooks/useTransferLocations";
import { useStockCategories } from "@/hooks/useStockCategories";

interface MovementFormProps {
  onMovementAdded: () => void;
}

export function MovementForm({ onMovementAdded }: MovementFormProps) {
  const { isAdmin } = useAuth();
  const [type, setType] = useState<"entree" | "sortie" | "transfert" | "hassan">("entree");
  const [transferDirection, setTransferDirection] = useState<"envoye" | "recu">("envoye");
  const [category, setCategory] = useState<Category>("alimentaire");
  const [displayCategory, setDisplayCategory] = useState("alimentaire");
  const stockCategories = useStockCategories();
  const [productId, setProductId] = useState("");
  const [productSearchOpen, setProductSearchOpen] = useState(false);
  const [multi, setMulti] = useState<MultiUnitValues>(EMPTY_MULTI);
  const [date, setDate] = useState(new Date().toISOString().split("T")[0]);
  const [lotNumber, setLotNumber] = useState("");
  const [expiryDate, setExpiryDate] = useState("");
  const [performedBy, setPerformedBy] = useState("");
  const [destination, setDestination] = useState("");
  const [customDestination, setCustomDestination] = useState("");
  const [addingSite, setAddingSite] = useState(false);
  const [newSite, setNewSite] = useState("");
  const { locations, add: addSite, isLoading: loadingSites, error: sitesError } = useTransferLocations();
  const operators = useOperators();
  const [submitting, setSubmitting] = useState(false);

  const products = getProducts(category).filter(p => isProductActive(p.id) && stockCategories.matches(p.id, p.category, displayCategory));
  const selectedProduct = products.find((p) => p.id === productId);
  const isAlimentaire = category === "alimentaire";
  const { data: configs } = useProductUnitConfigs();
  const config = configs?.[productId] || DEFAULT_UNIT_CONFIG;
  const totalQty = totalPieces(multi, config);
  const unitLabel = selectedProduct
    ? applyBaseUnitLabel(getPieceLabelForProduct(selectedProduct.id, selectedProduct.name, selectedProduct.category), config).plural
    : "Pièces";
  const paquetLabel = productId ? (PAQUET_LABEL_OVERRIDES[productId] || "Paquets") : "Paquets";

  const handleAddSite = async () => {
    try {
      const name = await addSite.mutateAsync(newSite);
      setDestination(name);
      setCustomDestination("");
      setNewSite("");
      setAddingSite(false);
      toast.success("Site ajouté");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Impossible d’ajouter ce site");
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!productId || totalQty <= 0) {
      toast.error("Veuillez remplir tous les champs correctement");
      return;
    }

    if (!performedBy.trim()) {
      toast.error("Veuillez saisir le prénom de la personne");
      return;
    }

    const resolvedDestination =
      destination === "__autre__" ? customDestination.trim() : destination.trim();
    if (type === "transfert" && !resolvedDestination) {
      toast.error(
        transferDirection === "envoye"
          ? "Veuillez saisir la destination du transfert"
          : "Veuillez saisir la provenance du transfert"
      );
      return;
    }

    if (isAlimentaire && type === "entree" && (!lotNumber || !expiryDate)) {
      toast.error("Veuillez saisir le numéro de lot et la date limite de consommation");
      return;
    }

    setSubmitting(true);
    try {
      const operatorName = performedBy.trim();
      const unitUsed = dominantUnit(multi, config);
      // Les transferts envoyés et "Direction" sont stockés comme des sorties,
      // les transferts reçus comme des entrées.
      const movementType: "entree" | "sortie" =
        type === "hassan"
          ? "sortie"
          : type === "transfert"
          ? transferDirection === "envoye"
            ? "sortie"
            : "entree"
          : type;
      // Bloquer toute sortie qui dépasserait le stock disponible
      if (movementType === "sortie") {
        const available = await getProductAvailableStockInBasePieces(productId);
        if (totalQty > available) {
          const availableLabel = formatQuantityForProduct(productId, available, config);
          toast.error(`Stock insuffisant : seulement ${availableLabel} disponible(s) pour ${selectedProduct?.name}`);
          setSubmitting(false);
          return;
        }
      }
      const destinationValue =
        type === "transfert"
          ? transferDirection === "envoye"
            ? resolvedDestination
            : `Reçu de ${resolvedDestination}`
          : type === "hassan"
          ? "Direction"
          : undefined;
      await saveMovement({
        date,
        productId,
        productName: selectedProduct?.name || "",
        category,
        type: movementType,
        quantity: totalQty,
        performedBy: operatorName,
        unitUsed,
        destination: destinationValue,
      });
      rememberOperator(operatorName);

      if (isAlimentaire) {
        if (type === "entree") {
          await addLotEntry({
            productId,
            lotNumber,
            expiryDate,
            quantity: totalQty,
            entryDate: date,
          });
          toast.success(`Entrée de ${totalQty} pièces ${selectedProduct?.name} (Lot: ${lotNumber}) enregistrée`);
        } else if (type === "sortie") {
          toast.success(`Sortie FIFO de ${totalQty} pièces ${selectedProduct?.name} enregistrée`);
        } else if (type === "transfert") {
          toast.success(
            transferDirection === "envoye"
              ? `Transfert FIFO de ${totalQty} pièces ${selectedProduct?.name} → ${resolvedDestination} enregistré`
              : `Réception de ${totalQty} pièces ${selectedProduct?.name} de ${resolvedDestination} enregistrée`
          );
        } else {
          toast.success(`Sortie Direction de ${totalQty} pièces ${selectedProduct?.name} enregistrée`);
        }
      } else {
        const label =
          type === "entree"
            ? "Entrée"
            : type === "sortie"
            ? "Sortie"
            : type === "transfert"
            ? transferDirection === "envoye"
              ? `Transfert → ${resolvedDestination}`
              : `Réception ← ${resolvedDestination}`
            : "Sortie Direction";
        toast.success(`${label} de ${totalQty} pièces ${selectedProduct?.name} enregistré`);
      }

      setProductId("");
      setMulti(EMPTY_MULTI);
      setLotNumber("");
      setExpiryDate("");
      setDestination("");
      setCustomDestination("");
      onMovementAdded();
    } catch (err) {
      toast.error("Erreur lors de l'enregistrement");
      console.error(err);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="bg-card rounded-lg border p-5 animate-fade-in">
      <h2 className="text-lg font-semibold mb-4">Nouveau Mouvement</h2>
      
      <div className="grid grid-cols-2 gap-2 mb-4">
        <button
          type="button"
          onClick={() => setType("entree")}
          className={`flex items-center justify-center gap-1.5 py-2.5 rounded-md text-xs font-medium transition-colors ${
            type === "entree" ? "bg-success text-success-foreground" : "bg-muted text-muted-foreground"
          }`}
        >
          <Plus className="h-4 w-4" /> Entrée
        </button>
        <button
          type="button"
          onClick={() => setType("sortie")}
          className={`flex items-center justify-center gap-1.5 py-2.5 rounded-md text-xs font-medium transition-colors ${
            type === "sortie" ? "bg-destructive text-destructive-foreground" : "bg-muted text-muted-foreground"
          }`}
        >
          <Minus className="h-4 w-4" /> Sortie
        </button>
        {ENABLE_TRANSFERTS && (
          <>
            <button
              type="button"
              onClick={() => setType("transfert")}
              className={`flex items-center justify-center gap-1.5 py-2.5 rounded-md text-xs font-medium transition-colors ${
                type === "transfert" ? "bg-primary text-primary-foreground" : "bg-muted text-muted-foreground"
              }`}
            >
              <Send className="h-3.5 w-3.5" /> Transfert
            </button>
            <button
              type="button"
              onClick={() => setType("hassan")}
              className={`flex items-center justify-center gap-1.5 py-2.5 rounded-md text-xs font-medium transition-colors ${
                type === "hassan" ? "bg-primary text-primary-foreground" : "bg-muted text-muted-foreground"
              }`}
            >
              <Send className="h-3.5 w-3.5" /> Direction
            </button>
          </>
        )}
      </div>

      <form onSubmit={handleSubmit} className="space-y-3">
        <div>
          <label className="text-xs font-medium text-muted-foreground mb-1 block">Date</label>
          <Input type="date" value={date} onChange={(e) => setDate(e.target.value)} />
        </div>
        <div>
          <label className="text-xs font-medium text-muted-foreground mb-1 block">Effectué par</label>
          <Select value={performedBy} onValueChange={setPerformedBy}>
            <SelectTrigger><SelectValue placeholder="Sélectionner un opérateur" /></SelectTrigger>
            <SelectContent searchable>
              {operators.map((o) => (
                <SelectItem key={o} value={o}>{o}</SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        <div>
          <label className="text-xs font-medium text-muted-foreground mb-1 block">Catégorie</label>
          <Select value={displayCategory} onValueChange={(v) => { const row = stockCategories.categories.find(c => c.category_key === v); if (!row) return; setDisplayCategory(v); setCategory(row.base_category); setProductId(""); setProductSearchOpen(false); }}>
            <SelectTrigger><SelectValue /></SelectTrigger>
            <SelectContent>
              {stockCategories.activeCategories.map(row => <SelectItem key={row.category_key} value={row.category_key}>{row.name}</SelectItem>)}
            </SelectContent>
          </Select>
        </div>
        <div>
          <label className="text-xs font-medium text-muted-foreground mb-1 block">Produit</label>
          <Popover open={productSearchOpen} onOpenChange={setProductSearchOpen}>
            <PopoverTrigger asChild>
              <Button
                type="button"
                variant="outline"
                role="combobox"
                aria-label="Produit"
                aria-expanded={productSearchOpen}
                className="w-full justify-between font-normal"
              >
                <span className="truncate">{selectedProduct?.name || "Sélectionner un produit"}</span>
                <ChevronsUpDown className="ml-2 h-4 w-4 shrink-0 opacity-50" />
              </Button>
            </PopoverTrigger>
            <PopoverContent align="start" className="w-[var(--radix-popover-trigger-width)] min-w-[280px] p-0">
              <Command>
                <CommandInput placeholder="Rechercher un produit…" aria-label="Rechercher un produit" />
                <CommandList>
                  <CommandEmpty>Aucun produit trouvé.</CommandEmpty>
                  {products.map((p) => (
                    <CommandItem
                      key={p.id}
                      value={`${p.name} ${p.id}`}
                      onSelect={() => {
                        setProductId(p.id);
                        setProductSearchOpen(false);
                      }}
                    >
                      <Check className={cn("mr-2 h-4 w-4", productId === p.id ? "opacity-100" : "opacity-0")} />
                      {p.name}
                    </CommandItem>
                  ))}
                </CommandList>
              </Command>
            </PopoverContent>
          </Popover>
        </div>
        <div>
          <label className="text-xs font-medium text-muted-foreground mb-1 block">
            Quantité
          </label>
          {productId ? (
            <MultiUnitInput config={config} values={multi} onChange={setMulti} pieceLabel={unitLabel} paquetLabel={paquetLabel} showTotal={false} hidePiece={HIDE_PIECE_PRODUCTS.has(productId) || (config.pieceHidden === true && (config.paquetEnabled || config.cartonEnabled || (config.extraPacks?.length ?? 0) > 0))} />
          ) : (
            <p className="text-xs text-muted-foreground italic">Sélectionnez un produit d'abord</p>
          )}
        </div>

        {isAlimentaire && type === "entree" && (
          <>
            <div>
              <label className="text-xs font-medium text-muted-foreground mb-1 block">N° de Lot</label>
              <Input type="text" placeholder="Ex: LOT-2026-001" value={lotNumber} onChange={(e) => setLotNumber(e.target.value)} />
            </div>
            <div>
              <label className="text-xs font-medium text-muted-foreground mb-1 block">Date Limite de Consommation (DLC)</label>
              <Input type="date" value={expiryDate} onChange={(e) => setExpiryDate(e.target.value)} />
            </div>
          </>
        )}

        {isAlimentaire && type === "sortie" && (
          <div className="bg-primary/5 border border-primary/20 rounded-md p-3">
            <p className="text-xs text-primary font-medium">
              ℹ️ FIFO : Les sorties seront automatiquement déduites des lots les plus anciens.
            </p>
          </div>
        )}

        {type === "transfert" && (
          <>
          <div>
            <label className="text-xs font-medium text-muted-foreground mb-1 block">
              Type de transfert
            </label>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => setTransferDirection("envoye")}
                className={`py-2 rounded-md text-xs font-medium transition-colors ${
                  transferDirection === "envoye"
                    ? "bg-primary text-primary-foreground"
                    : "bg-muted text-muted-foreground"
                }`}
              >
                Produit transféré
              </button>
              <button
                type="button"
                onClick={() => setTransferDirection("recu")}
                className={`py-2 rounded-md text-xs font-medium transition-colors ${
                  transferDirection === "recu"
                    ? "bg-success text-success-foreground"
                    : "bg-muted text-muted-foreground"
                }`}
              >
                Produit reçu
              </button>
            </div>
          </div>
          <div>
            <label className="text-xs font-medium text-muted-foreground mb-1 block">
              {transferDirection === "envoye"
                ? "Destination du transfert"
                : "Provenance du transfert"}
            </label>
            <Select
              value={destination}
              onValueChange={(v) => {
                setDestination(v);
                if (v !== "__autre__") setCustomDestination("");
              }}
            >
              <SelectTrigger>
                <SelectValue placeholder="Sélectionner un site" />
              </SelectTrigger>
              <SelectContent>
                {locations.map((loc) => (
                  <SelectItem key={loc} value={loc}>{loc}</SelectItem>
                ))}
                {isAdmin && <SelectItem value="__autre__">Autre (admin)…</SelectItem>}
              </SelectContent>
            </Select>
            {sitesError && <p role="alert" className="text-xs text-destructive mt-2">Impossible de charger les sites ajoutés.</p>}
            {isAdmin && (
              addingSite ? (
                <div className="space-y-2 mt-2">
                  <Input
                    aria-label="Nom du nouveau site"
                    placeholder="Nom du nouveau site"
                    maxLength={100}
                    value={newSite}
                    disabled={addSite.isPending}
                    onChange={e => setNewSite(e.target.value)}
                    onKeyDown={e => {
                      if (e.key === "Enter") {
                        e.preventDefault();
                        if (newSite.trim() && !addSite.isPending && !loadingSites && !sitesError) void handleAddSite();
                      }
                    }}
                  />
                  <div className="flex gap-2">
                    <Button type="button" size="sm" disabled={!newSite.trim() || addSite.isPending || loadingSites || !!sitesError} onClick={handleAddSite}>
                      <Plus className="h-4 w-4 mr-1" /> {addSite.isPending ? "Ajout…" : "Ajouter"}
                    </Button>
                    <Button type="button" size="sm" variant="ghost" disabled={addSite.isPending} onClick={() => { setAddingSite(false); setNewSite(""); }}>Annuler</Button>
                  </div>
                </div>
              ) : (
                <Button type="button" size="sm" variant="outline" className="mt-2" onClick={() => setAddingSite(true)}>
                  <Plus className="h-4 w-4 mr-1" /> Ajouter un site
                </Button>
              )
            )}
            {isAdmin && destination === "__autre__" && (
              <Input
                type="text"
                className="mt-2"
                placeholder="Saisir un site personnalisé"
                value={customDestination}
                onChange={(e) => setCustomDestination(e.target.value)}
              />
            )}
            {isAlimentaire && transferDirection === "envoye" && (
              <p className="text-[11px] text-primary mt-1">
                ℹ️ FIFO : déduit des lots les plus anciens.
              </p>
            )}
          </div>
          </>
        )}

        <Button type="submit" className="w-full" disabled={submitting}>
          {submitting ? "Enregistrement..." : "Enregistrer"}
        </Button>
      </form>
    </div>
  );
}
