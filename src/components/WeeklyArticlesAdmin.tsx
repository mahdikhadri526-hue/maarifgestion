import { useEffect, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { canDisplayAdminTable } from "@/lib/adminTableVisibility";
import { resolveWeeklyArticles, validateWeeklyArticle, WEEKLY_CATEGORY_LABELS, type WeeklyArticleSetting, type WeeklyCategory } from "@/lib/weeklyArticleSettings";
import { normalizeLimitRange, parseLimitInput } from "@/lib/fridgeLimits";
import { useWeeklyArticleSettings, weeklyArticleQueryKey } from "@/hooks/useWeeklyArticleSettings";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { ListPlus, Plus, RotateCcw, Trash2 } from "lucide-react";
import { toast } from "sonner";

function WeeklyTemperatureRange({
  article,
  setting,
  disabled,
  pending,
  onSave,
}: {
  article: string;
  setting?: WeeklyArticleSetting;
  disabled: boolean;
  pending: boolean;
  onSave: (min: number, max: number) => void;
}) {
  const [min, setMin] = useState("");
  const [max, setMax] = useState("");
  useEffect(() => {
    setMin(setting?.temperature_min == null ? "" : String(setting.temperature_min));
    setMax(setting?.temperature_max == null ? "" : String(setting.temperature_max));
  }, [setting?.temperature_min, setting?.temperature_max]);

  const save = () => {
    const parsedMin = parseLimitInput(min);
    const parsedMax = parseLimitInput(max);
    if (parsedMin === undefined || parsedMax === undefined) {
      toast.error("Saisissez des températures numériques valides.");
      return;
    }
    if (parsedMin === null || parsedMax === null) {
      toast.error("Renseignez les températures minimale et maximale conformes.");
      return;
    }
    const [nextMin, nextMax] = normalizeLimitRange(parsedMin, parsedMax);
    onSave(nextMin as number, nextMax as number);
  };

  return <div className="flex w-full flex-wrap items-center gap-1 sm:w-auto" aria-label={`Températures conformes — ${article}`}>
    <span className="text-[11px] text-muted-foreground">T° conformes</span>
    <Input type="number" inputMode="decimal" step="0.1" aria-label={`Température minimale conforme — ${article}`} title="Température minimale conforme" placeholder="Min °C" value={min} disabled={disabled || pending} onChange={e => setMin(e.target.value)} onKeyDown={e => { if (e.key === "Enter") { e.preventDefault(); save(); } }} className="h-8 w-20 px-2 text-xs" />
    <Input type="number" inputMode="decimal" step="0.1" aria-label={`Température maximale conforme — ${article}`} title="Température maximale conforme" placeholder="Max °C" value={max} disabled={disabled || pending} onChange={e => setMax(e.target.value)} onKeyDown={e => { if (e.key === "Enter") { e.preventDefault(); save(); } }} className="h-8 w-20 px-2 text-xs" />
    <Button type="button" size="sm" variant="outline" className="h-8 px-2 text-xs" disabled={disabled || pending} onClick={save}>Enregistrer</Button>
  </div>;
}

export function WeeklyArticlesAdmin({ category }: { category: WeeklyCategory }) {
  const { user, hasAdminRole, pdvId } = useAuth();
  const allowed = canDisplayAdminTable(user?.email, hasAdminRole);
  const [open, setOpen] = useState(false);
  const [scope, setScope] = useState<string | null>(pdvId);
  const [name, setName] = useState("");
  const [busy, setBusy] = useState(false);
  const queryClient = useQueryClient();
  const settingsQuery = useWeeklyArticleSettings(open && allowed ? scope : null);
  const settings = settingsQuery.data ?? [];
  const pdvsQuery = useQuery({
    queryKey: ["weekly-articles-admin-pdvs"], enabled: open && allowed,
    queryFn: async () => {
      const { data, error } = await supabase.from("pdvs").select("id,name").eq("active", true).order("name");
      if (error) throw error;
      return data ?? [];
    },
  });
  const articles = resolveWeeklyArticles(scope, category, settings, true);
  const disabled = busy || settingsQuery.isLoading || settingsQuery.isError || !scope;
  const decorationMutation = useMutation({
    mutationFn: async ({ article, enabled, pdv }: { article: string; enabled: boolean; pdv: string }) => {
      const active = settings.find(s => s.category === category && s.article === article)?.active ?? true;
      const { data, error } = await supabase.from("weekly_article_settings")
        .upsert({ pdv_id: pdv, category, article, active, decoration_enabled: enabled }, { onConflict: "pdv_id,category,article" })
        .select("decoration_enabled").single();
      if (error) throw error;
      if (!data || data.decoration_enabled !== enabled) throw new Error("Le choix n’a pas été enregistré.");
    },
    onSuccess: async (_, variables) => {
      await queryClient.invalidateQueries({ queryKey: weeklyArticleQueryKey(variables.pdv) });
      toast.success("Choix SI décoration enregistré");
    },
    onError: (error: Error) => toast.error(error.message),
  });

  const temperatureMutation = useMutation({
    mutationFn: async ({ article, enabled, pdv }: { article: string; enabled: boolean; pdv: string }) => {
      const active = settings.find(s => s.category === category && s.article === article)?.active ?? true;
      const { data, error } = await supabase.from("weekly_article_settings")
        .upsert({ pdv_id: pdv, category, article, active, temperature_enabled: enabled }, { onConflict: "pdv_id,category,article" })
        .select("temperature_enabled").single();
      if (error) throw error;
      if (!data || data.temperature_enabled !== enabled) throw new Error("Le choix n’a pas été enregistré.");
    },
    onSuccess: async (_, variables) => {
      await queryClient.invalidateQueries({ queryKey: weeklyArticleQueryKey(variables.pdv) });
      toast.success("Choix température des entrées enregistré");
    },
    onError: (error: Error) => toast.error(error.message),
  });

  const temperatureRangeMutation = useMutation({
    mutationFn: async ({ article, pdv, min, max }: { article: string; pdv: string; min: number; max: number }) => {
      const active = settings.find(s => s.category === category && s.article === article)?.active ?? true;
      const { data, error } = await supabase.from("weekly_article_settings")
        .upsert({ pdv_id: pdv, category, article, active, temperature_min: min, temperature_max: max }, { onConflict: "pdv_id,category,article" })
        .select("temperature_min,temperature_max").single();
      if (error) throw error;
      if (!data || Number(data.temperature_min) !== min || Number(data.temperature_max) !== max) throw new Error("Les températures conformes n’ont pas été enregistrées.");
    },
    onSuccess: async (_, variables) => {
      await queryClient.invalidateQueries({ queryKey: weeklyArticleQueryKey(variables.pdv) });
      toast.success("Températures conformes enregistrées");
    },
    onError: (error: Error) => toast.error(error.message),
  });

  async function save(article: string, active: boolean, adding = false) {
    if (!allowed || !scope || disabled) return;
    const selectedPdv = scope;
    if (adding) {
      const error = validateWeeklyArticle(article, category, selectedPdv, settings);
      if (error) { toast.error(error); return; }
    } else if (!active && !window.confirm(`Supprimer « ${article} » du suivi de ce PDV ? Les relevés et transferts restent conservés.`)) return;
    setBusy(true);
    try {
      const { data, error } = await supabase.from("weekly_article_settings").upsert({ pdv_id: selectedPdv, category, article: article.trim(), active }, { onConflict: "pdv_id,category,article" }).select("article,active").single();
      if (error) throw error;
      if (!data || data.active !== active) throw new Error("La modification n’a pas été enregistrée.");
      await queryClient.invalidateQueries({ queryKey: weeklyArticleQueryKey(selectedPdv) });
      if (adding) setName("");
      toast.success(adding ? "Article ajouté à ce PDV" : active ? "Article restauré" : "Article retiré de ce PDV — historique conservé");
    } catch (error) { toast.error(error instanceof Error ? error.message : "Impossible d’enregistrer l’article"); }
    finally { setBusy(false); }
  }

  if (!allowed) return null;
  return <>
    <Button size="sm" variant="outline" onClick={() => { setScope(pdvId); setName(""); setOpen(true); }}>
      <ListPlus className="h-4 w-4 mr-2" /> Gérer les articles par PDV
    </Button>
    <Dialog open={open} onOpenChange={value => { if (!busy) setOpen(value); }}>
      <DialogContent className="max-w-lg">
        <DialogHeader><DialogTitle>Articles — {WEEKLY_CATEGORY_LABELS[category]}</DialogTitle></DialogHeader>
        <div className="space-y-2">
          <Label>Point de vente</Label>
          <Select value={scope ?? ""} disabled={busy} onValueChange={value => { setScope(value); setName(""); }}>
            <SelectTrigger><SelectValue placeholder="Choisir un PDV" /></SelectTrigger>
            <SelectContent>{(pdvsQuery.data ?? []).map(p => <SelectItem key={p.id} value={p.id}>{p.name}</SelectItem>)}</SelectContent>
          </Select>
          {pdvsQuery.isError && <p className="text-sm text-destructive">Impossible de charger les points de vente.</p>}
        </div>
        {settingsQuery.isLoading ? <p className="text-sm text-muted-foreground">Chargement…</p> : settingsQuery.isError ? <div className="flex items-center gap-2"><p className="text-sm text-destructive">Articles indisponibles.</p><Button variant="outline" onClick={() => settingsQuery.refetch()}>Réessayer</Button></div> : scope && <>
          {category === "tarte" && <p className="text-sm text-muted-foreground">Cochez les articles concernés par SI décoration. Les comptages déjà enregistrés restent inclus dans le SI total.</p>}
          {(category === "glace" || category === "tarte") && <p className="text-sm text-muted-foreground">Cochez les articles dont la température doit être saisie, puis indiquez les bornes conformes. Une température plus froide reste conforme ; au-dessus du maximum, le compte qualité est alerté.</p>}
          <div className="max-h-[45vh] overflow-y-auto divide-y">
            {articles.map(article => {
              const setting = settings.find(s => s.category === category && s.article === article);
              const removed = setting?.active === false;
              return <div key={article} className="flex flex-wrap items-center gap-2 py-2">
                <span className={`min-w-0 flex-1 break-words text-sm ${removed ? "text-muted-foreground line-through" : "text-foreground"}`}>{article}</span>
                {category === "tarte" && <label className="flex items-center gap-1 text-xs whitespace-nowrap">
                  <input type="checkbox" aria-label={`SI décoration — ${article}`} checked={setting?.decoration_enabled ?? false}
                    disabled={disabled || removed || decorationMutation.isPending}
                    onChange={e => { if (allowed && scope) decorationMutation.mutate({ article, enabled: e.target.checked, pdv: scope }); }} />
                  SI décoration
                </label>}
                {(category === "glace" || category === "tarte") && <label className="flex items-center gap-1 text-xs whitespace-nowrap">
                  <input type="checkbox" aria-label={`Température des entrées — ${article}`} checked={setting?.temperature_enabled ?? false}
                    disabled={disabled || removed || temperatureMutation.isPending}
                    onChange={e => { if (allowed && scope) temperatureMutation.mutate({ article, enabled: e.target.checked, pdv: scope }); }} />
                  T° entrée
                </label>}
                {(category === "glace" || category === "tarte") && <WeeklyTemperatureRange
                  article={article}
                  setting={setting}
                  disabled={disabled || removed}
                  pending={temperatureRangeMutation.isPending}
                  onSave={(min, max) => { if (allowed && scope) temperatureRangeMutation.mutate({ article, pdv: scope, min, max }); }}
                />}
                {removed ? <Button size="sm" variant="outline" disabled={disabled} onClick={() => save(article, true)}><RotateCcw className="h-4 w-4 mr-1" /> Restaurer</Button> : <Button size="icon" variant="ghost" disabled={disabled} title={`Supprimer ${article} de ce PDV`} aria-label={`Supprimer ${article} de ce PDV`} onClick={() => save(article, false)}><Trash2 className="h-4 w-4 text-destructive" /></Button>}
              </div>;
            })}
          </div>
          <form className="flex flex-wrap items-end gap-2 border-t pt-3" onSubmit={e => { e.preventDefault(); void save(name, true, true); }}>
            <div className="flex-1 min-w-0 space-y-1"><Label htmlFor={`new-weekly-${category}`}>Nouvel article</Label><Input id={`new-weekly-${category}`} maxLength={120} value={name} disabled={disabled} onChange={e => setName(e.target.value)} /></div>
            <Button type="submit" disabled={disabled || !name.trim()}><Plus className="h-4 w-4 mr-1" /> Ajouter</Button>
          </form>
        </>}
      </DialogContent>
    </Dialog>
  </>;
}