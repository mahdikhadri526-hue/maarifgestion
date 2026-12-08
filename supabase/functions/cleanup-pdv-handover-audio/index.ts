import { createClient } from "npm:@supabase/supabase-js@2";
import { corsHeaders } from "npm:@supabase/supabase-js@2/cors";
import { authenticateCronRequest } from "../_shared/cron-auth.ts";

const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), {
  status,
  headers: { ...corsHeaders, "Content-Type": "application/json" },
});

Deno.serve(async (request) => {
  if (request.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  const authFailure = authenticateCronRequest(request);
  if (authFailure) {
    return new Response(await authFailure.text(), { status: authFailure.status, headers: corsHeaders });
  }
  if (request.method !== "POST") return json({ error: "Méthode non autorisée" }, 405);

  const url = Deno.env.get("SUPABASE_URL");
  const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  if (!url || !serviceRoleKey) return json({ error: "Configuration du service incomplète" }, 500);
  const database = createClient(url, serviceRoleKey);
  const now = new Date().toISOString();
  let cleaned = 0;

  // Bounded batches keep the daily job short; any failure leaves rows intact for the next run.
  for (let batch = 0; batch < 20; batch += 1) {
    const { data: handovers, error: readError } = await database
      .from("pdv_handovers")
      .select("id, audio_path")
      .eq("kind", "voice")
      .not("audio_path", "is", null)
      .lt("expires_at", now)
      .order("expires_at", { ascending: true })
      .limit(100);
    if (readError) return json({ error: "Lecture des audios expirés impossible", cleaned }, 500);
    if (!handovers?.length) break;

    const paths = handovers.map((handover) => handover.audio_path).filter((path): path is string => Boolean(path));
    const { error: storageError } = await database.storage.from("pdv-handovers").remove(paths);
    if (storageError) return json({ error: "Suppression des audios expirés impossible", cleaned }, 500);

    const ids = handovers.map((handover) => handover.id);
    const { error: updateError } = await database
      .from("pdv_handovers")
      .update({ audio_path: null, audio_mime_type: null, audio_duration_seconds: null })
      .in("id", ids);
    if (updateError) return json({ error: "Clôture des audios expirés impossible", cleaned }, 500);
    cleaned += handovers.length;
    if (handovers.length < 100) break;
  }

  return json({ cleaned });
});
