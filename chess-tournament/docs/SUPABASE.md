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

La función se encuentra en ../supabase/functions/trigger-analysis/index.ts. Responde al preflight OPTIONS con 204 sin autenticación (CORS para el sitio público), valida el JWT con Supabase Auth, comprueba AdminProfile.role = admin y sólo entonces dispara el workflow stockfish-analysis.yml contra la rama main.

En Supabase → Edge Functions → Secrets deben existir:
- GH_REPO = ferreirasanabriasamuel-code/chess_tournament
- GH_PAT = token de GitHub con Actions: write y acceso al repositorio.

SUPABASE_URL y SUPABASE_SERVICE_ROLE_KEY son variables automáticas disponibles en el entorno Edge Function. No las copies al frontend. (El antiguo secret opcional GH_REF ya no se usa: la función dispara siempre la rama main, donde vive el workflow.)

Despliegue desde la raíz del repositorio, con la CLI de Supabase (`supabase login` previo):

    supabase functions deploy trigger-analysis --project-ref yolxxrqqnhzaxeoiqpax --no-verify-jwt

El flag --no-verify-jwt es necesario para que el preflight OPTIONS del navegador (que no viaja con Authorization) llegue a la función. No expone nada: la propia función valida sesión y rol (sin sesión responde 401 «No autenticado.», con sesión no válida 401 «Sesión no válida.» y sin rol admin 403).

Verificación rápida tras desplegar, sin credenciales:
- OPTIONS debe devolver 204 con Access-Control-Allow-Origin del sitio.
- POST sin Authorization debe devolver 401 con {"error":"No autenticado."}.
- GET debe devolver 405.

El disparo real del workflow se prueba con una sesión de administrador desde el panel: al confirmar una importación (o pulsar «Iniciar worker ahora») debe aparecer un run «workflow_dispatch» de «Análisis Stockfish (worker)» en Actions. Un 500 con «faltan los secrets» o un 502 «GitHub rechazó el disparo» indican que GH_REPO/GH_PAT no están configurados.

## Cola de análisis

La RPC import_game crea la partida y un registro pendiente en AnalysisJob (idempotente: reintentar el disparo no duplica trabajos). El worker de GitHub Actions usa DATABASE_URL para reclamar trabajos con claim_analysis_job, recuperar trabajos obsoletos mediante requeue_stale_analysis_jobs y guardar el progreso/resultado.

El workflow stockfish-analysis.yml se dispara por tres vías, de modo que ningún trabajo quede indefinidamente en cola:
1. Edge Function trigger-analysis: al confirmar una importación (o al pulsar «Iniciar worker ahora» en el panel), disparo inmediato.
2. Cron cada 30 minutos en los minutos 13 y 43, fuera de los picos de carga documentados de GitHub Actions (:00/:30), donde los runs programados sufren retrasos u omisiones.
3. Cada push a main: barrido de seguridad; si la cola está vacía termina en ~1 minuto.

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
