# Estado de la migración: Supabase + GitHub Pages

Última actualización: 2026-12-23

## Rama de trabajo

Toda la migración se realiza en migration/complete-supabase. main no debe modificarse ni fusionarse hasta completar las verificaciones y recibir autorización expresa.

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

### Pendientes del propietario (acciones concretas)

1. GitHub → Settings → Secrets and variables → Actions: crear NEXT_PUBLIC_SUPABASE_URL y NEXT_PUBLIC_SUPABASE_ANON_KEY (variables) y DATABASE_URL (secret) con los valores del proyecto Supabase existente. El build de esta auditoría usó la URL pública conocida y una anon key de marcador: el sitio publicado real necesita las variables auténticas.
2. Supabase → Edge Functions: desplegar trigger-analysis (todavía no está desplegada) y configurar sus secrets GH_REPO, GH_PAT y, mientras no se fusione la migración, GH_REF = migration/complete-supabase. Sin GH_REF la función dispara ref main, donde stockfish-analysis.yml todavía no existe, y GitHub responde 502. Tras el merge, eliminar GH_REF o volver a "main". Un 403 al invocar con sesión indicaría falta de fila AdminProfile; un 500, secrets ausentes.
3. Supabase → Authentication → URL Configuration → Redirect URLs: añadir https://ferreirasanabriasamuel-code.github.io/chess_tournament/admin/set-password (SIN barra final). Sin esa entrada, Supabase rechaza el envío del correo de crear/restablecer contraseña.
4. Tras autorizar la integración a main: el workflow stockfish-analysis.yml debe existir en la rama predeterminada para que el cron cada 30 minutos y el disparo desde la Edge Function (ref main) funcionen. Hoy sólo está en esta rama.
5. Probar el flujo completo con el administrador real: login del panel, importación PGN, cola y análisis (requiere los puntos 1, 2 y 3).

## Restricciones

- No volver a ejecutar las migraciones SQL ya aplicadas.
- No ejecutar prisma db push contra Supabase.
- No conservar ni importar datos antiguos: la base se configuró para comenzar limpia.
- Mantener la identidad del administrador existente al adaptar la autenticación.
- No hacer merge, no modificar main ni desplegar una versión definitiva sin autorización expresa.
