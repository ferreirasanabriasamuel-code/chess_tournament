# Estado de la migración: Supabase + GitHub Pages

Última actualización: 2026-12-23

## Rama de trabajo

La rama migration/complete-supabase se integró en main mediante el PR #1 (2026-12-22) y las correcciones posteriores entraron por los PRs #2–#9. main es la rama de integración y publicación; los cambios siguen entrando por Pull Request.

## Componentes presentes

- Migraciones SQL de Supabase: esquema, políticas RLS y funciones RPC.
- Edge Function trigger-analysis, con validación de JWT y rol administrativo.
- Cliente Supabase para navegador y capa de consultas cliente.
- Páginas públicas y administrativas preparadas para el frontend estático.
- Worker Stockfish y scripts de estado de cola.
- Exportación estática de Next.js y fallback de rutas antiguas.
- Workflows de GitHub Pages y análisis Stockfish.
- README, guía de despliegue y guía de configuración de Supabase actualizados para la nueva arquitectura.

## Cambios realizados

- Eliminadas las rutas API antiguas de administración.
- Eliminadas páginas dinámicas antiguas basadas en Prisma para categorías, torneos, enfrentamientos y partidas.
- Añadido .github/workflows/stockfish-analysis.yml para ejecución manual y programada cada 30 minutos.
- Reemplazado .github/workflows/gh-pages.yml para compilar el export estático y publicar out/ en gh-pages.
- Actualizados chess-tournament/README.md y chess-tournament/docs/DEPLOYMENT.md.
- Añadido chess-tournament/docs/SUPABASE.md con configuración, administrador, RLS y Edge Function.

## Configuración requerida

En GitHub → Settings → Secrets and variables → Actions:
- NEXT_PUBLIC_SUPABASE_URL (variable o secret).
- NEXT_PUBLIC_SUPABASE_ANON_KEY (variable o secret).
- DATABASE_URL (secret privado PostgreSQL para Prisma/worker).

En Supabase Edge Function Secrets:
- GH_REPO.
- GH_PAT con Actions: write.

No guardar claves privadas ni tokens en el repositorio. La clave anon/publishable es pública por diseño; RLS debe proteger las escrituras.

## Hallazgos y verificaciones pendientes

### Resueltos en esta auditoría (2026-12-22)

- package-lock.json estaba desincronizado con package.json (faltaba @supabase/supabase-js@2.121.0 y @types/node quedaba en v20): npm ci fallaba y con él los dos workflows. Lock regenerado y verificado.
- stockfish-analysis.yml tenía YAML inválido en el paso «Cola vacía» (dos puntos dentro de un escalar plano): cualquier disparo quedaba como failure SIN jobs («Invalid workflow file»). Corregido y validado con parser YAML.
- Causa adicional de runs failure sin jobs en main: la versión de gh-pages.yml en main tiene branches: ain] (escalar en lugar de lista [main]); se corregirá al integrar la rama de migración.
- Módulos muertos de la era SQLite/cookie eliminados tras verificar cero referencias: src/lib/auth.ts, src/lib/password.ts, src/lib/analysis/jobs.ts, scripts/reset-admin.ts, scripts/test-ratelimit.ts, scripts/migrate-classifications.ts, src/lib/queries.ts (mirror-url-list.ts ahora importa MATCHUP_PAIRINGS desde db.ts).
- test:import reescrito contra base PostgreSQL aislada y contra las RPC reales (import_game, replace_game_pgn, set_move_classification): 50/50 comprobaciones superadas.
- test:analysis adaptado (barrera contra la base real + clasificación manual vía RPC) y ejecutado con Stockfish 19 WASM: todas las comprobaciones superadas; worker completo verificado (146/146 posiciones, precisión 88.4%/88.6%, cola drenada).
- test:parser corregido para pgnHash async: 108/108. test:stockfish: superado (depth 10, MultiPV 2, signos, mate, FEN inválido).
- RLS/RPC verificadas funcionalmente en PostgreSQL 17 aislado con roles reales (anon/authenticated/authenticator): 15/15 (lectura pública OK; escrituras anónimas y sin rol denegadas; claim_analysis_job revocado para la API; is_admin solo por AdminProfile).
- npm run lint: 0 errores, 0 advertencias. npx tsc --noEmit: limpio. prisma validate: esquema válido. Build estático GITHUB_PAGES=true: 20 rutas prerenderizadas, basePath /chess_tournament aplicado, redirector 404 generado, sin rutas API ni Prisma en el bundle.
- npm run seed verificado idempotente contra base aislada (8 divisiones, partida oficial, trabajo en cola).

### Resueltos en esta auditoría (2026-12-23)

- Enlace de crear/restablecer contraseña roto en GitHub Pages: el redirectTo apuntaba a /admin/set-password/ (barra final) y el export sin trailingSlash no genera index.html de directorio → 404 redirector → portada. Corregido a la ruta canónica y el redirector 404 ahora canoniza cualquier URL con barra final mediante un mapa de rutas generado en build (simulación del redirector: 9/9, incluido el ?code=PKCE del correo).
- Edge Function trigger-analysis: ref del workflow pasa a ser el secret opcional GH_REF (por defecto main). Antes del merge el disparo inmediato con ref main fallaría (el workflow solo existe en esta rama).
- Re-verificación completa en el HEAD final: tsc y lint limpios; build estático 20 rutas; test:parser 108/108; test:import 50/50; test:analysis, test:stockfish y worker con la partida oficial (146/146 posiciones) superados; batería RLS ampliada (anon / autenticado sin rol / admin / propietario): 46/46.

### Diagnóstico del análisis automático (2026-12-23)

- Síntoma inicial reportado: partida 4 con AnalysisJob pending (attempts=0, startedAt=null) y OPTIONS → HTTP 500 en trigger-analysis (función v4).
- Verificación contra producción con la clave publishable del sitio: la función desplegada responde OPTIONS 204 con CORS correcto (allow-origin del sitio, methods POST/OPTIONS, Vary: Origin), POST sin sesión 401 «No autenticado.», POST con sesión no válida 401 «Sesión no válida.» y GET 405 — mensajes exactos del código de main. La función desplegada YA corresponde al código actual de main; el 500 pertenecía al despliegue anterior (v4), ya reemplazado.
- Causa raíz del trabajo atrapado: con el disparo de importación caído por aquel 500, la única vía de recuperación era el cron "*/30 * * * *", que sólo dispara en los minutos pico (:00/:30), donde GitHub documenta retrasos y omisiones de los runs programados. De las ~29 ventanas entre el merge a main (22:05Z del 22-12) y el mediodía del 23-12, el cron disparó sólo 2 veces (runs #23 y #24, barridos con la cola vacía); ninguna durante las 4+ ventanas en que el trabajo estuvo pendiente (00:42–02:45Z).
- El análisis de la partida 4 terminó a las 02:45:14Z (64/64 posiciones, precisión 86.3%/83.0%, Stockfish 19 WASM depth 10) sin run de Actions correspondiente: se ejecutó fuera de GitHub Actions (worker local). Cualquiera que fuera la vía, la cadena automática no lo produjo.
- Corrección: cron "13,43 * * * *" (fuera de picos, mantiene el barrido cada ~30 min) y disparo push a main como red de seguridad: cada integración barre la cola (~1 min con la cola vacía gracias al gate empty=). Los eventos push funcionan de forma fiable en este repositorio (5 runs de gh-pages el 23-12). El disparo inmediato por Edge Function al confirmar una importación se conserva sin cambios.

### Pendientes del propietario (acciones concretas)

1. Verificar GH_PAT/GH_REPO en Supabase → Edge Functions → Secrets: con sesión de administrador, pulsar una vez «Iniciar worker ahora» (o importar una partida de prueba) y comprobar que aparece un run nuevo de «Análisis Stockfish (worker)» con evento workflow_dispatch. Un 500 con «faltan los secrets» o un 502 «GitHub rechazó el disparo» indican que falta configurarlos. (El barrido por cron y por push a main no depende de este token.)
2. Supabase → Authentication → URL Configuration → Redirect URLs: confirmar https://ferreirasanabriasamuel-code.github.io/chess_tournament/admin/set-password (SIN barra final) para el enlace de crear/restablecer contraseña.
3. Vigilar en Actions que aparecen runs «Scheduled» de «Análisis Stockfish (worker)» en los minutos :13/:43 tras la corrección del cron. Si tras varios ciclos no aparece ninguno, revisar Settings → Actions → General (política de acciones permitidas) y el estado del workflow.

## Restricciones

- No volver a ejecutar las migraciones SQL ya aplicadas.
- No ejecutar prisma db push contra Supabase.
- No conservar ni importar datos antiguos: la base se configuró para comenzar limpia.
- Mantener la identidad del administrador existente al adaptar la autenticación.
- Integrar cambios en main mediante Pull Requests; no reescribir historial publicado.
- No exponer secrets ni claves privadas en código, logs ni documentación.
