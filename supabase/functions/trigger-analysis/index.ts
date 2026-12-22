// ---------------------------------------------------------------------------
// Edge Function: trigger-analysis
// ---------------------------------------------------------------------------
// Dispara el workflow de GitHub Actions que ejecuta el worker de Stockfish.
//
// Seguridad (en este orden):
//   1. El llamado se hace con la SESIÓN de Supabase del administrador
//      (supabase-js functions.invoke manda el JWT en Authorization). La
//      plataforma valida el JWT ANTES de ejecutar la función.
//   2. Dentro, se comprueba el ROL contra AdminProfile (service role): sin
//      rol de administrador → 403.
//   3. El token de GitHub (PAT) NUNCA pasa por el navegador: vive como
//      secret de la Edge Function y solo se usa hacia api.github.com.
//
// Secrets de la función (Dashboard → Edge Functions → Secrets):
//   GH_REPO     → "propietario/repositorio" (p. ej. la ubicación de este proyecto)
//   GH_PAT      → Personal Access Token con permiso de Actions (write) sobre
//                 ese repositorio. Classic: scope «repo». Fine-grained:
//                 Contents: read + Actions: write.
//   GH_REF      → OPCIONAL: rama que ejecuta el workflow (por defecto "main").
//                 Antes de fusionar la migración, el workflow solo existe en
//                 migration/complete-supabase: configúrala ahí para que el
//                 disparo inmediato funcione; tras el merge vuelve a "main"
//                 (o elimina el secret).
//
// Variables automáticas de la plataforma: SUPABASE_URL,
// SUPABASE_SERVICE_ROLE_KEY (nunca se exponen al cliente).
// ---------------------------------------------------------------------------

import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const WORKFLOW_FILE = "stockfish-analysis.yml";

Deno.serve(async (req: Request) => {
  if (req.method !== "POST") {
    return json({ error: "Método no permitido." }, 405);
  }

  // 1) ¿Quién llama? El JWT viaja en Authorization (lo inyecta supabase-js).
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

  // 2) ¿Tiene rol de administrador? (misma comprobación que RLS)
  const { data: profile } = await supabase
    .from("AdminProfile")
    .select("id,role")
    .eq("id", userData.user.id)
    .maybeSingle();
  if (!profile || profile.role !== "admin") {
    return json({ error: "Se requiere rol de administrador." }, 403);
  }

  // 3) Disparar el workflow del worker. La rama es configurable (GH_REF):
  //    por defecto "main" (rama predeterminada tras la integración); antes
  //    de fusionar la migración debe apuntar a la rama que contiene el
  //    workflow (migration/complete-supabase).
  const repo = Deno.env.get("GH_REPO");
  const pat = Deno.env.get("GH_PAT");
  const ref = Deno.env.get("GH_REF") ?? "main";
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

function json(body: unknown, status: number): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}
