import { createClient } from "npm:@supabase/supabase-js@2";
import { corsHeaders } from "npm:@supabase/supabase-js@2/cors";
import { z } from "npm:zod@3";
import { randomBytes, scryptSync, timingSafeEqual, createHash } from "node:crypto";
import { Buffer } from "node:buffer";

const schema = z.discriminatedUnion("action", [
  z.object({ action: z.literal("status") }),
  z.object({ action: z.literal("set"), code: z.string().min(12).max(128) }),
  z.object({ action: z.literal("unlock"), code: z.string().min(1).max(128), pdvId: z.string().uuid() }),
  z.object({ action: z.literal("revoke"), token: z.string().min(1).max(256) }),
]);
const digest = (value: string) => createHash("sha256").update(value).digest("hex");
const reply = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { ...corsHeaders, "Content-Type": "application/json", "Cache-Control": "no-store" } });

Deno.serve(async req => {
  if (req.method === "OPTIONS") return new Response(null, { headers: corsHeaders });
  if (req.method !== "POST") return reply({ error: "Requête invalide." }, 405);
  try {
    const url = Deno.env.get("SUPABASE_URL")!;
    const caller = createClient(url, Deno.env.get("SUPABASE_ANON_KEY")!, { global: { headers: { Authorization: req.headers.get("Authorization") ?? "" } } });
    const { data: { user }, error } = await caller.auth.getUser();
    if (error || !user) return reply({ error: "Connectez-vous pour continuer." }, 401);
    const parsed = schema.safeParse(await req.json());
    if (!parsed.success) return reply({ error: "Saisie invalide. Le nouveau code doit contenir au moins 12 caractères." }, 400);
    const body = parsed.data;
    const { data: adminRole, error: roleError } = await caller.rpc("has_role", { _user_id: user.id, _role: "admin" });
    if (roleError) return reply({ error: "Impossible de vérifier les droits." }, 403);
    if (body.action === "set" && !adminRole) return reply({ error: "Seul l’administrateur peut changer le code." }, 403);
    if (body.action === "unlock") {
      const { data: allowed, error: permissionError } = await caller.rpc("has_pdv_permission", { _user_id: user.id, _pdv_id: body.pdvId, _permission_key: "view_handover" });
      if (permissionError || !allowed) return reply({ error: "Accès à cette passation non autorisé." }, 403);
    }
    const admin = createClient(url, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, { auth: { persistSession: false, autoRefreshToken: false } });
    if (body.action === "revoke") {
      const { error } = await admin.from("cash_access_sessions").delete().eq("token_hash", digest(body.token)).eq("user_id", user.id);
      if (error) throw error;
      return reply({ ok: true });
    }
    if (body.action === "set") {
      const salt = randomBytes(32).toString("hex");
      const hash = scryptSync(body.code, salt, 64).toString("hex");
      const { error } = await admin.rpc("set_cash_access_hash", { _salt: salt, _hash: hash });
      if (error) throw error;
      return reply({ ok: true });
    }
    const { data: config, error: configError } = await admin.from("cash_access_config").select("password_salt,password_hash,session_version").eq("id", true).maybeSingle();
    if (configError) throw configError;
    if (body.action === "status") return reply({ configured: !!config });
    if (!config) return reply({ error: "L’administrateur doit d’abord définir le code." }, 409);
    // Atomic database counters, keyed to the authenticated caller and a global budget.
    const callerKey = `cash:caller:${user.id}`;
    for (const [key, limit, seconds] of [[callerKey, 30, 900], ["cash:shared", 3000, 3600]] as const) {
      const { data: permitted, error } = await admin.rpc("take_cash_access_attempt", { _key: key, _limit: limit, _window_seconds: seconds });
      if (error || permitted !== true) return reply({ error: "Trop de tentatives. Réessayez plus tard." }, 429);
    }
    const actual = scryptSync(body.code, config.password_salt, 64);
    const expected = Buffer.from(config.password_hash, "hex");
    if (actual.length !== expected.length || !timingSafeEqual(actual, expected)) return reply({ error: "Code incorrect." }, 403);
    await admin.from("cash_access_attempts").delete().eq("key", callerKey);
    await admin.rpc("return_cash_access_attempt", { _key: "cash:shared" });
    const token = randomBytes(32).toString("hex");
    const expiresAt = new Date(Date.now() + 30 * 60 * 1000).toISOString();
    const { error: sessionError } = await admin.from("cash_access_sessions").insert({ token_hash: digest(token), user_id: user.id, pdv_id: body.pdvId, session_version: config.session_version, expires_at: expiresAt });
    if (sessionError) throw sessionError;
    return reply({ token, expiresAt });
  } catch {
    return reply({ error: "Impossible de traiter la demande. Réessayez." }, 500);
  }
});