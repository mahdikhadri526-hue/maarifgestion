import { useEffect, useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { getProducts } from "@/lib/stockData";
import { useManagers } from "@/lib/roster";
import { fetchLotChoicesForProduct } from "@/lib/lotSuggestions";
import { addAutocontrol, type FicheType, type ConformityStatus } from "@/lib/autocontrolData";
import { formatDateFR } from "@/lib/utils";
import { PATE_MANAGER_CONTROLS as CONTROLS, validatePateIngredients, validatePateManager } from "@/lib/pateValidation";
import { autocontrolDlc } from "@/lib/autocontrolShelfLife";
import { INGREDIENT_CONTROLS, ingredientUnit, withIngredientUnits, type IngredientUnitSettings } from "@/lib/autocontrolIngredientUnits";

export const PATE_FICHES: Record<string, { article: string; ingredients: string[] }> = {
  "Pâte à crêpe": {
    article: "Pâte à crêpe",
    ingredients: INGREDIENT_CONTROLS["Pâte à crêpe"],
  },
  "Pâte à gaufre": {
    article: "Pâte à gaufre",
    ingredients: INGREDIENT_CONTROLS["Pâte à gaufre"],
  },
};

// Ingrédients dont le lot est importé automatiquement (FIFO Gestion des lots). Aucun lot demandé pour l'œuf.
const LOT_PATTERN: Record<string, RegExp> = {
  "Sucre granulé": /SUCRE\s*GRANUL/i,
  "Beurre": /BEURRE/i,
  "Lait": /LAIT/i,
  "Farine": /FARINE/i,
  "Levure déshydratée": /LEVURE/i,
  "Sel": /^SEL\b/i,
};

export const isPateFiche = (t: string) => t in PATE_FICHES;


const localIso = () => {
  const d = new Date();
  const p = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
};
const today = () => localIso();
// Date du jour au format JJ.MM.AAAA, utilisée pour préremplir « N° lot / Date de production ».
const todayFr = () => formatDateFR(localIso());

export function PateAutocontrolForm({
  ficheType,
  operatorOptions,
  onSaved,
  shelfLifeDays = null,
  ingredientUnits = {},
  unitsReady = true,
}: {
  ficheType: FicheType;
  operatorOptions: string[];
  onSaved: () => void;
  shelfLifeDays?: number | null;
  ingredientUnits?: IngredientUnitSettings;
  unitsReady?: boolean;
}) {
  const def = PATE_FICHES[ficheType];
  const [date, setDate] = useState(today());
  const [agent, setAgent] = useState("");
  const [ings, setIngs] = useState(def.ingredients.map((name) => ({ name, quantity: "", lot: "" })));
  const [qty, setQty] = useState("");
  const [lot, setLot] = useState(todayFr());
  const [dlc, setDlc] = useState("");
  const [controls, setControls] = useState<Record<string, ConformityStatus>>({});
  const [visa, setVisa] = useState("");
  const [notes, setNotes] = useState("");
  const [saving, setSaving] = useState(false);
  const managerOptions = useManagers();

  const [lotChoices, setLotChoices] = useState<Record<string, string[]>>({});

  // Lots proposés pour chaque matière première (sauf l'œuf) : lots encore en
  // stock d'abord (FIFO), complétés par les derniers lots reçus.
  const autoFillLots = async () => {
    const products = getProducts("alimentaire");
    const entries = await Promise.all(
      def.ingredients.map(async (name) => {
        const pat = LOT_PATTERN[name];
        const prod = pat && products.find((p) => pat.test(p.name));
        if (!prod) return [name, []] as const;
        return [name, await fetchLotChoicesForProduct(prod.id, 3)] as const;
      }),
    );
    const map = Object.fromEntries(entries) as Record<string, string[]>;
    setLotChoices(map);
    setIngs((s) => s.map((x) => (LOT_PATTERN[x.name] ? { ...x, lot: map[x.name]?.[0] ?? "" } : x)));
  };

  useEffect(() => {
    setIngs(def.ingredients.map((name) => ({ name, quantity: "", lot: "" })));
    setControls({});
    setLot(todayFr());
    setDlc("");
    autoFillLots();
  }, [ficheType]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    setDlc(autocontrolDlc(date, shelfLifeDays));
  }, [date, shelfLifeDays, ficheType]);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!unitsReady) { toast.error("Attendez le chargement des unités des ingrédients"); return; }
    const errors: string[] = [];
    if (!date) errors.push("Date obligatoire");
    if (!agent) errors.push("Agent de production obligatoire");
    errors.push(...validatePateIngredients(withIngredientUnits(ings, ficheType, ingredientUnits)));
    if (!(Number(qty) > 0)) errors.push("Quantité produite obligatoire");
    if (!lot.trim()) errors.push("N° lot / date de production obligatoire");
    if (!dlc) errors.push("DLC obligatoire");
    errors.push(...validatePateManager(visa, controls));
    if (errors.length) {
      toast.error("Fiche incomplète — remplissez tous les champs", {
        description: errors.slice(0, 6).join(" • ") + (errors.length > 6 ? "…" : ""),
      });
      return;
    }
    setSaving(true);
    try {
      await addAutocontrol({
        ficheType,
        controlDate: date,
        collaborateur: agent,
        article: def.article,
        lotNumber: lot.trim(),
        quantity: Number(qty),
        dlc,
        visaManager: visa.trim() || null,
        notes:
          [ings.map((i) => `${i.name} ${i.quantity} ${ingredientUnit(ingredientUnits, ficheType, i.name)}${i.lot ? ` (lot ${i.lot})` : ""}`).join(" ; "), notes.trim()]
            .filter(Boolean)
            .join(" — ") || null,
        extraData: {
          ingredients: withIngredientUnits(ings, ficheType, ingredientUnits),
          managerControl: { ...controls } as any,
        },
      });
      toast.success(`Fiche ${def.article} enregistrée`);
      setIngs(def.ingredients.map((name) => ({ name, quantity: "", lot: "" })));
      setQty("");
      setLot(todayFr());
      setDlc(autocontrolDlc(date, shelfLifeDays));
      setControls({});
      setVisa("");
      setNotes("");
      autoFillLots();
      onSaved();
    } catch (err: any) {
      toast.error("Erreur d'enregistrement", { description: err?.message ?? String(err) });
    } finally {
      setSaving(false);
    }
  };

  return (
    <form onSubmit={submit} className="space-y-4">
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <div>
          <label htmlFor="pate-date" className="text-xs font-medium text-muted-foreground">Date *</label>
          <Input id="pate-date" type="date" value={date} onChange={(e) => setDate(e.target.value)} />
        </div>
        <div>
          <label className="text-xs font-medium text-muted-foreground">Agent de production *</label>
          <Select value={agent} onValueChange={setAgent}>
            <SelectTrigger><SelectValue placeholder="Sélectionner un opérateur" /></SelectTrigger>
            <SelectContent searchable>
              {operatorOptions.map((o) => (
                <SelectItem key={o} value={o}>{o}</SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      </div>

      <div className="rounded-md border overflow-x-auto">
        <table className="w-full text-sm">
          <thead className="bg-muted">
            <tr>
              <th className="p-2 text-left">Ingrédient</th>
              <th className="p-2 text-left">Quantité *</th>
              <th className="p-2 text-left">N° de lot *</th>
            </tr>
          </thead>
          <tbody>
            {ings.map((i, idx) => (
              <tr key={i.name} className="border-t">
                <td className="p-2 font-medium whitespace-nowrap">{i.name}</td>
                <td className="p-1">
                  <Input
                    aria-label={`Quantité de ${i.name} (${ingredientUnit(ingredientUnits, ficheType, i.name)})`}
                    type="number"
                    inputMode="decimal"
                    className="h-8 min-w-[90px]"
                    value={i.quantity}
                    onChange={(e) =>
                      setIngs((s) => s.map((x, j) => (j === idx ? { ...x, quantity: e.target.value } : x)))
                    }
                  />
                  <span className="text-xs text-muted-foreground">{ingredientUnit(ingredientUnits, ficheType, i.name)}</span>
                </td>
                <td className="p-1">
                  {i.name === "Œuf" ? (
                    <span className="text-xs text-muted-foreground">—</span>
                  ) : LOT_PATTERN[i.name] ? (
                    (lotChoices[i.name]?.length ?? 0) > 0 ? (
                      <Select
                        value={i.lot}
                        onValueChange={(v) =>
                          setIngs((s) => s.map((x, j) => (j === idx ? { ...x, lot: v } : x)))
                        }
                      >
                        <SelectTrigger className="h-8 min-w-[110px]"><SelectValue placeholder="Choisir" /></SelectTrigger>
                        <SelectContent>
                          {lotChoices[i.name].map((l) => (
                            <SelectItem key={l} value={l}>{l}</SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    ) : (
                      <span className="text-xs text-muted-foreground">Aucun lot en stock</span>
                    )
                  ) : (
                    <Input
                      className="h-8 min-w-[110px]"
                      placeholder="Saisir"
                      value={i.lot}
                      onChange={(e) =>
                        setIngs((s) => s.map((x, j) => (j === idx ? { ...x, lot: e.target.value } : x)))
                      }
                    />
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <div>
          <label className="text-xs font-medium text-muted-foreground">Quantité produite *</label>
          <Input type="number" inputMode="decimal" value={qty} onChange={(e) => setQty(e.target.value)} />
        </div>
        <div>
          <label className="text-xs font-medium text-muted-foreground">N° lot / Date de production *</label>
          <Input value={lot} onChange={(e) => setLot(e.target.value)} />
        </div>
        <div>
          <label htmlFor="pate-dlc" className="text-xs font-medium text-muted-foreground">DLC *</label>
          <Input id="pate-dlc" type="date" value={dlc} readOnly={shelfLifeDays != null} onChange={(e) => setDlc(e.target.value)} />
        </div>
      </div>

      <div className="rounded-md border p-3 space-y-2">
        <p className="text-sm font-semibold">Contrôle du manager</p>
        {CONTROLS.map((c) => (
          <div key={c.key} className="flex items-center justify-between gap-2">
            <span className="text-sm">{c.label}</span>
            <div className="flex gap-1">
              {(["conforme", "non_conforme"] as const).map((v) => (
                <Button
                  key={v}
                  type="button"
                  size="sm"
                  variant={controls[c.key] === v ? (v === "conforme" ? "default" : "destructive") : "outline"}
                  onClick={() => setControls((s) => ({ ...s, [c.key]: v }))}
                >
                  {v === "conforme" ? "C" : "NC"}
                </Button>
              ))}
            </div>
          </div>
        ))}
        <div>
          <label className="text-xs font-medium text-muted-foreground">Visa manager</label>
          <Select value={visa || "__none__"} onValueChange={(v) => setVisa(v === "__none__" ? "" : v)}>
            <SelectTrigger><SelectValue placeholder="Sélectionner un manager" /></SelectTrigger>
            <SelectContent searchable>
              <SelectItem value="__none__">— Aucun —</SelectItem>
              {managerOptions.map((m) => (
                <SelectItem key={m} value={m}>{m}</SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      </div>

      <div>
        <label className="text-xs font-medium text-muted-foreground">Observations</label>
        <Input value={notes} onChange={(e) => setNotes(e.target.value)} />
      </div>

      <Button type="submit" disabled={saving || !unitsReady} className="w-full sm:w-auto">
        {saving ? "Enregistrement…" : "Enregistrer la fiche"}
      </Button>
    </form>
  );
}
