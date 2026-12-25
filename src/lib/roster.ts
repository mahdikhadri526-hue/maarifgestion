import { useCallback, useEffect } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useAuth } from "@/contexts/AuthContext";
import { supabase } from "@/integrations/supabase/client";
import { OPERATORS } from "@/lib/operators";
import { MANAGERS } from "@/lib/managers";

// Les listes de noms (Effectué par / Collaborateur / Visa manager) ne sont
// visibles que pour les administrateurs Maarif et le compte des étiquettes.
// Pour tous les autres PDV/comptes, seules les personnalisations du PDV sont visibles.
const ALLOWED_EMAILS = ["khadri1982@gmail.com", "gestionmaarif1@gmail.com", "gestion-etiquettes@oliveri.com"];

export function useRosterAllowed(): boolean {
  const { user, isAdmin } = useAuth();
  const email = (user?.email ?? "").toLowerCase();
  return isAdmin || ALLOWED_EMAILS.includes(email);
}

export type RosterKind = "operator" | "manager";

export interface RosterName {
  id: string;
  kind: RosterKind;
  name: string;
}

// Noms personnalisés du PDV courant (table roster_names), gérables avec la
// permission `manage_roster`.
export function usePdvRoster() {
  const { pdvId, user } = useAuth();
  const client = useQueryClient();
  const queryKey = ["pdv-roster", user?.id, pdvId];
  const query = useQuery({
    queryKey,
    enabled: !!pdvId && !!user,
    queryFn: async (): Promise<RosterName[]> => {
      const { data, error } = await supabase.from("roster_names" as any)
        .select("id, kind, name").eq("pdv_id", pdvId!).order("name").order("id");
      if (error) throw error;
      return (data ?? []) as unknown as RosterName[];
    },
  });
  const load = useCallback(async () => {
    await client.invalidateQueries({ queryKey: ["pdv-roster", user?.id, pdvId] });
  }, [client, user?.id, pdvId]);

  useEffect(() => {
    if (!pdvId || !user) return;
    let timer: ReturnType<typeof setTimeout> | undefined;
    let subscribed = false;
    const refresh = () => {
      if (timer) clearTimeout(timer);
      timer = setTimeout(() => { void load(); }, 200);
    };
    const channel = supabase.channel(`pdv-roster-${pdvId}-${crypto.randomUUID()}`);
    for (const event of ["INSERT", "UPDATE"] as const) {
      channel.on("postgres_changes", { event, schema: "public", table: "roster_names", filter: `pdv_id=eq.${pdvId}` }, refresh);
    }
    channel.subscribe((status) => {
      if (status === "SUBSCRIBED") {
        if (subscribed) refresh();
        subscribed = true;
      }
    });
    return () => {
      if (timer) clearTimeout(timer);
      void supabase.removeChannel(channel);
    };
  }, [pdvId, user?.id, load]);

  const add = useCallback(
    async (kind: RosterKind, name: string) => {
      const clean = name.trim();
      if (!pdvId || !clean) return false;
      const { error } = await supabase
        .from("roster_names" as any)
        .insert({ pdv_id: pdvId, kind, name: clean });
      if (error) return false;
      await load();
      return true;
    },
    [pdvId, load],
  );

  const remove = useCallback(
    async (id: string) => {
      const { error } = await supabase.from("roster_names" as any).delete().eq("id", id);
      if (error) return false;
      await load();
      return true;
    },
    [load],
  );

  return { rows: query.data ?? [], loading: query.isFetching, error: query.error, reload: load, add, remove };
}

function useRosterList(kind: RosterKind, base: string[]): string[] {
  const allowed = useRosterAllowed();
  const { rows } = usePdvRoster();
  const custom = rows.filter((r) => r.kind === kind).map((r) => r.name);
  const merged = allowed ? [...base, ...custom] : custom;
  return Array.from(new Set(merged));
}

export function useOperators(): string[] {
  return useRosterList("operator", OPERATORS);
}

export function useManagers(): string[] {
  return useRosterList("manager", MANAGERS);
}
