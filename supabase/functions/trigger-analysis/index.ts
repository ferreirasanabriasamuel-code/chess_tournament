// ---------------------------------------------------------------------------
// Edge Function: trigger-analysis
// Dispara el workflow de GitHub Actions que ejecuta el worker de Stockfish.
// ---------------------------------------------------------------------------

import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const WORKFLOW_FILE = "stockfish-analysis.yml";
const corsHeaders = {
  "Access-Control-Allow-Origin": "https://ferreirasanabriasamuel-code.github.io",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Vary": "Origin",
};

Deno.serve(async (req: Request) => {
  // El navegador envía OPTIONS antes del POST. Debe responderse sin autenticar.
  if (req.method === "OPTIONS") {
    return new Response("ok", { status: 204, headers: corsHeaders });
  }

  if (req.method !== "POST") {
    return json({ error: "Método no permitido." }, 405);
  }

  const authHeader = req.headers.get("Authorization") ?? "";
  if (!authHeader.startsWith("Bearer ")) {
    return json({ error: "No autenticado." }, 401);
  }
  const token = authHeader.slice(7);

  const supabase = createClient(
    Deno.env.get("SUPABASE_URL")!,
    Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,
    { auth: { persistSession: false } }
  );

  const { data: userData, error: userError } = await supabase.auth.getUser(token);
  if (userError || !userData?.user) {
    return json({ error: "Sesión no válida." }, 401);
  }

  const { data: profile } = await supabase
    .from("AdminProfile")
    .select("id,role")
    .eq("id", userData.user.id)
    .maybeSingle();

  if (!profile || profile.role !== "admin") {
    return json({ error: "Se requiere rol de administrador." }, 403);
  }

  const repo = Deno.env.get("GH_REPO");
  const pat = Deno.env.get("GH_PAT");
  // El worker ya está integrado en main; ignoramos GH_REF para evitar
  // que un secreto antiguo apunte a la rama de migración.
  const ref = "main";

  if (!repo || !pat) {
    return json(
      { error: "Edge Function sin configurar: faltan los secrets GH_REPO y GH_PAT." },
      500
    );
  }

  const ghRes = await fetch(
    `https://api.github.com/repos/${repo}/actions/workflows/${WORKFLOW_FILE}/dispatches`,
    {
      method: "POST",
      headers: {
        Authorization: `Bearer ${pat}`,
        Accept: "application/vnd.github+json",
        "X-GitHub-Api-Version": "2022-11-28",
        "User-Agent": "chess-tournament-edge",
      },
      body: JSON.stringify({ ref }),
    }
  );

  if (!ghRes.ok && ghRes.status !== 204) {
    const detail = await ghRes.text().catch(() => "");
    return json(
      { error: `GitHub rechazó el disparo (${ghRes.status}).`, detail: detail.slice(0, 300) },
      502
    );
  }

  return json({ ok: true });
});

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });
}
