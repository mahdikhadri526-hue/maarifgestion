// Signs QZ Tray requests server-side so the private key never reaches the browser.
import { createClient } from "npm:@supabase/supabase-js@2";

const cors = { "Access-Control-Allow-Origin": "*", "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type" };
const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { ...cors, "Content-Type": "application/json" } });

function pemToDer(pem: string): ArrayBuffer {
  const b64 = pem.replace(/-----[^-]+-----/g, "").replace(/\s+/g, "");
  const bin = atob(b64);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out.buffer;
}

Deno.serve(async req => {
  if (req.method === "OPTIONS") return new Response(null, { headers: cors });
  const auth = req.headers.get("Authorization") ?? "";
  const client = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_ANON_KEY")!, { global: { headers: { Authorization: auth } } });
  const { data, error } = await client.auth.getClaims(auth.replace(/^Bearer\s+/i, ""));
  if (error || !data?.claims?.sub) return json({ error: "Non autorisé" }, 401);

  const certificate = Deno.env.get("QZ_CERTIFICATE")?.trim();
  const privateKey = Deno.env.get("QZ_PRIVATE_KEY")?.trim();
  const body = await req.json().catch(() => ({}));
  if (body.action === "certificate") return json({ certificate: certificate || null });
  if (body.action !== "sign" || typeof body.toSign !== "string" || body.toSign.length > 100_000) return json({ error: "Requête invalide" }, 400);
  if (!certificate || !privateKey) return json({ error: "Certificat QZ non configuré" }, 503);
  if (!privateKey.includes("BEGIN PRIVATE KEY")) return json({ error: "La clé privée doit être au format PKCS#8 (BEGIN PRIVATE KEY)." }, 500);
  const key = await crypto.subtle.importKey("pkcs8", pemToDer(privateKey), { name: "RSASSA-PKCS1-v1_5", hash: "SHA-512" }, false, ["sign"]);
  const sig = new Uint8Array(await crypto.subtle.sign("RSASSA-PKCS1-v1_5", key, new TextEncoder().encode(body.toSign)));
  let bin = ""; for (const b of sig) bin += String.fromCharCode(b);
  return json({ signature: btoa(bin) });
});
