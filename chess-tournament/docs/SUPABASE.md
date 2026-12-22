# Configuración de Supabase

Esta guía describe el proyecto Supabase utilizado por Chess Tournament. La base está preparada para comenzar limpia; no se importan los datos antiguos.

## Componentes

- PostgreSQL: tablas Division, Tournament, Encounter, Game, NotableMove, AdminProfile, LoginAttempt y AnalysisJob.
- Supabase Auth: identidad, contraseña y sesiones del administrador.
- RLS: lectura pública de los datos de torneo y escritura reservada a usuarios con perfil admin.
- RPC: operaciones atómicas de importación, sustitución de PGN, clasificación manual y gestión de la cola de análisis.
- Edge Function trigger-analysis: valida al administrador y solicita a GitHub Actions iniciar Stockfish.

## Migraciones

Los SQL versionados son:

1. ../supabase/migrations/0001_schema.sql
2. ../supabase/migrations/0002_rls_policies.sql
3. ../supabase/migrations/0003_rpc_functions.sql

Estas tres migraciones ya fueron ejecutadas en el proyecto Supabase de esta migración. No las ejecutes otra vez sobre esa base y no ejecutes prisma db push: Prisma se conserva para el worker, pero los SQL son la fuente de verdad del esquema, RLS y funciones.

## Variables

Frontend (públicas):
- NEXT_PUBLIC_SUPABASE_URL
- NEXT_PUBLIC_SUPABASE_ANON_KEY

Worker/Prisma (privada):
- DATABASE_URL

La clave anon/publishable se puede incluir en el bundle del navegador. RLS debe impedir cualquier escritura no autorizada. La clave service_role y la contraseña PostgreSQL son privadas: nunca las pongas en NEXT_PUBLIC_*, Git, archivos versionados ni capturas.

## Administrador

La contraseña y la sesión las administra Supabase Auth. El permiso administrativo se concede mediante una fila en AdminProfile.

1. En Supabase Dashboard → Authentication → Users, comprueba si la cuenta administrativa existente está presente. Si no existe, crea/invita la cuenta correspondiente desde Auth.
2. Copia el UUID de esa cuenta.
3. En SQL Editor, inserta el perfil usando el UUID y el correo exactos de la cuenta. Ejemplo (sustituye los dos marcadores antes de ejecutar):

    INSERT INTO public."AdminProfile" ("id", "email", "role")
    VALUES ('UUID-DEL-USUARIO-AUTH', 'CORREO-DEL-ADMIN', 'admin')
    ON CONFLICT ("id") DO UPDATE
    SET "email" = EXCLUDED."email", "role" = 'admin';

No insertes una contraseña en AdminProfile. No crees un usuario distinto si la identidad administrativa existente ya está en Auth. La app verifica la sesión y luego consulta esta tabla; una cuenta sin fila admin no puede usar el panel.

### Crear o restablecer la contraseña (enlace por correo)

El enlace «Crear o restablecer contraseña» del inicio de sesión usa resetPasswordForEmail con redirección a /admin/set-password. Para que funcione, la URL pública de esa página debe estar permitida en Supabase Dashboard → Authentication → URL Configuration → Redirect URLs:

- https://ferreirasanabriasamuel-code.github.io/chess_tournament/admin/set-password

Sin esa entrada, Supabase rechaza el envío del correo. La URL va SIN barra final: en GitHub Pages el export estático sirve /admin/set-password.html en la ruta sin extensión, pero /admin/set-password/ (con barra) buscaría un index.html inexistente y caería en el redirector 404.

## Edge Function trigger-analysis

La función se encuentra en ../supabase/functions/trigger-analysis/index.ts. Valida el JWT, obtiene el usuario mediante Supabase Auth, comprueba AdminProfile.role = admin y sólo entonces llama a GitHub Actions.

En Supabase → Edge Functions → Secrets deben existir:
- GH_REPO = ferreirasanabriasamuel-code/chess_tournament
- GH_PAT = token de GitHub con Actions: write y acceso al repositorio.
- GH_REF (opcional) = rama que ejecuta el workflow. Por defecto "main".

SUPABASE_URL y SUPABASE_SERVICE_ROLE_KEY son variables automáticas disponibles en el entorno Edge Function. No las copies al frontend. La función despacha stockfish-analysis.yml en la rama GH_REF (por defecto main): el workflow debe existir en esa rama para que el disparo inmediato desde el panel funcione. Mientras la migración no se fusione, stockfish-analysis.yml SOLO existe en migration/complete-supabase: configura GH_REF = migration/complete-supabase durante esa etapa y vuelve a "main" (o elimina el secret) tras el merge. El barrido programado (cron cada 30 min) solo actúa desde la rama predeterminada, así que también queda pendiente del merge.

La función debe desplegarse desde el proyecto Supabase correcto. Tras desplegarla, prueba el flujo con una sesión de administrador; una llamada sin sesión debe rechazarse.

## Cola de análisis

La RPC import_game crea la partida y un registro pendiente en AnalysisJob. El worker de GitHub Actions usa DATABASE_URL para reclamar trabajos con claim_analysis_job, recuperar trabajos obsoletos mediante requeue_stale_analysis_jobs y guardar el progreso/resultado.

Otras funciones RPC usadas por el panel:
- replace_game_pgn
- set_move_classification
- enqueue_analysis
- purge_demo
- log_login_attempt

No invoques manualmente estas funciones en producción salvo que conozcas sus parámetros y efectos.

## Comprobación de seguridad

- Usuario anónimo: puede leer datos públicos, pero no crear, editar ni eliminar.
- Usuario autenticado sin AdminProfile admin: no puede realizar operaciones administrativas.
- Usuario con AdminProfile admin: puede operar el panel.
- Worker: usa DATABASE_URL desde Actions; sus credenciales no se exponen al navegador.

No pruebes permisos destructivos contra datos reales. Usa una base/proyecto de pruebas separado para pruebas que creen, modifiquen o eliminen registros.
