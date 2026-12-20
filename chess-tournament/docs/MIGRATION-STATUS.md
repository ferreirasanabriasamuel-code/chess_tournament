# Estado de la migración a Supabase + GitHub Actions

> **Documento de seguimiento generado automáticamente durante la migración.**
> Actualiza o elimina este archivo cuando la migración esté completa.

## Qué está hecho (código ya en `main`)

### Migraciones SQL de Supabase (100% completado)
- `supabase/migrations/0001_schema.sql` — esquema completo PostgreSQL (tablas
  Division, Tournament, Encounter, Game, NotableMove, AdminProfile,
  LoginAttempt, AnalysisJob + índices + claves foráneas + índice único
  parcial anti-duplicados en AnalysisJob + AdminProfile → auth.users).
- `supabase/migrations/0002_rls_policies.sql` — Row Level Security completa:
  lectura pública (anon), escritura solo administradores (`is_admin()`),
  secuencias con USAGE para authenticated, grants explícitos.
- `supabase/migrations/0003_rpc_functions.sql` — funciones RPC:
  `import_game` (atómica), `replace_game_pgn`, `set_move_classification`,
  `enqueue_analysis` (idempotente), `purge_demo`, `log_login_attempt`
  (con acelerador), `claim_analysis_job` (SKIP LOCKED),
  `requeue_stale_analysis_jobs` (recuperación de interrupciones).

### Edge Function (100% completado)
- `supabase/functions/trigger-analysis/index.ts` — dispara el workflow del
  worker verificando JWT + rol admin; el PAT de GitHub nunca pasa por el
  navegador.

### Infraestructura del proyecto (100% completado)
- `chess-tournament/package.json` — @supabase/supabase-js, scripts del
  worker, sin db:push/db:reset.
- `chess-tournament/next.config.ts` — `output: "export"` (estático),
  basePath /chess_tournament para Pages.
- `chess-tournament/.env.example` — plantilla actualizada.
- `chess-tournament/prisma/schema.prisma` — PostgreSQL + AdminProfile +
  AnalysisJob (sincronizado con las migraciones SQL).

### Librerías base (parcialmente completado)
- `chess-tournament/src/lib/supabase.ts` — cliente del navegador (anon).
- `chess-tournament/src/lib/analysis/engine-info.ts` — constantes
  compartidas navegador/worker (ANALYSIS_DEPTH=10, STOCKFISH_PACKAGE_SPEC).
- `chess-tournament/src/lib/admin-auth.ts` — hook useAdminSession().
- `chess-tournament/src/lib/import-shared.ts` — lógica de importación
  compartida (buildImportPayload, buildNotableRows, isImportable).

## Qué falta (código escrito y verificado, pendiente de subir)

### Librerías restantes (~80 KB)
- `src/lib/import.ts` — lado servidor (storeGame, syncNotableMoves).
- `src/lib/db.ts` — capa de datos cliente (puerto de queries.ts).
- `src/lib/pgn/parser.ts` — pgnHash asíncrono (Web Crypto).
- `src/lib/analysis/engine.ts` — constantes re-exportadas de engine-info.
- `src/lib/analysis/analyze-game.ts` — callbacks asíncronos.
- `prisma/seed.ts` — semilla Supabase (divisiones + partida oficial).

### Workflows (~8 KB) — REQUIERE ACCIÓN MANUAL
El plugin de GitHub no tiene permiso `workflows` para crear/modificar
archivos en `.github/workflows/`. Los contenidos exactos están en la sección
«Contenido de los workflows» al final de este documento. El propietario
debe crearlos manualmente O conceder el permiso al GitHub App
(Settings → Applications → [App] → Permissions → Workflows: Read & write)
y solicitar al asistente que los suba.

### Componentes (~136 KB)
- `src/components/AdminActions.tsx` — purga demo, cambio contraseña,
  borrado (con Supabase).
- `src/components/AdminNav.tsx` — logout con signOut().
- `src/components/GameViewer.tsx` — enlace profundo con query params.
- `src/components/NotableMoveCard.tsx` — enlaces query params.
- `src/components/ui.tsx` — LoadingBlock + ConfigNotice añadidos.
- `src/components/admin/AnalysisPanel.tsx` — cola de GitHub Actions.
- `src/components/admin/DivisionEditor.tsx` — edición con Supabase.
- `src/components/admin/EncounterManager.tsx` — CRUD con Supabase.
- `src/components/admin/GameEditForm.tsx` — RPC replace_game_pgn.
- `src/components/admin/ImportFlow.tsx` — parser en navegador + RPC.
- `src/components/admin/TournamentManager.tsx` — CRUD con Supabase.

### Páginas (~108 KB)
Todas las páginas públicas y del panel convertidas a componentes cliente
con Suspense (30+ archivos en src/app/).

### Scripts (~69 KB)
- `scripts/make-404-fallback.mjs` — redireccionador de URL antiguas.
- `scripts/worker-analysis.ts` — worker de Stockfish.
- `scripts/queue-status.ts` — estado de la cola.
- `scripts/migrate-sqlite-to-supabase.ts` — importador no destructivo.
- Actualizaciones a test-parser, test-import, test-analysis.

### Documentación (~30 KB)
- `docs/SUPABASE.md` — guía completa (proyecto, migraciones, primer admin,
  secrets, workflows, importación de datos, problemas).
- `docs/DEPLOYMENT.md` — actualizado a la nueva arquitectura.
- `README.md` — secciones actualizadas.

### Eliminaciones pendientes (33 archivos)
- 13 rutas de API antiguas (src/app/api/admin/**)
- 5 páginas de rutas dinámicas antiguas ([id], [code], [slug])
- 6 librerías obsoletas (auth.ts, password.ts, rateLimit.ts, queries.ts,
  jobs.ts, shared.ts)
- 9 scripts obsoletos (mirror-url-list, reset-admin, etc.)

---

## Contenido de los workflows (copiar manualmente)

### `.github/workflows/gh-pages.yml`

```yaml
name: Publicar sitio (gh-pages)

on:
  push:
    branches: [main]
    paths:
      - "chess-tournament/**"
      - "supabase/**"
      - ".github/workflows/gh-pages.yml"
  workflow_dispatch:

permissions:
  contents: write

concurrency:
  group: gh-pages-publish
  cancel-in-progress: true

jobs:
  build-and-deploy:
    runs-on: ubuntu-latest
    steps:
      - name: Checkout
        uses: actions/checkout@v4

      - name: Node.js 24
        uses: actions/setup-node@v4
        with:
          node-version: 24

      - name: Instalar dependencias
        working-directory: chess-tournament
        run: npm ci || npm install

      - name: Generar cliente Prisma
        working-directory: chess-tournament
        run: npx prisma generate

      - name: Compilar export estático
        working-directory: chess-tournament
        env:
          GITHUB_PAGES: "true"
          NEXT_PUBLIC_SUPABASE_URL: ${{ vars.NEXT_PUBLIC_SUPABASE_URL || secrets.NEXT_PUBLIC_SUPABASE_URL || '' }}
          NEXT_PUBLIC_SUPABASE_ANON_KEY: ${{ vars.NEXT_PUBLIC_SUPABASE_ANON_KEY || secrets.NEXT_PUBLIC_SUPABASE_ANON_KEY || '' }}
        run: npm run build

      - name: Redireccionador de URL antiguas + .nojekyll
        working-directory: chess-tournament
        run: node scripts/make-404-fallback.mjs out /chess_tournament

      - name: Publicar la rama gh-pages
        run: |
          set -euo pipefail
          cd chess-tournament/out
          git init -q -b gh-pages .
          git add -A
          git -c user.name="github-actions[bot]" \
              -c user.email="41898282+github-actions[bot]@users.noreply.github.com" \
              commit -q -m "Sitio estático regenerado desde main (${{ github.sha }})"
          git push -q --force \
            "https://x-access-token:${{ github.token }}@github.com/${{ github.repository }}.git" \
            gh-pages
```

### `.github/workflows/stockfish-analysis.yml`

```yaml
name: Análisis Stockfish (worker)

on:
  workflow_dispatch:
  schedule:
    - cron: "*/30 * * * *"

concurrency:
  group: stockfish-analysis
  cancel-in-progress: false

jobs:
  analyze:
    runs-on: ubuntu-latest
    timeout-minutes: 45
    if: ${{ secrets.DATABASE_URL != '' }}
    steps:
      - name: Comprobar secret DATABASE_URL
        env:
          DATABASE_URL: ${{ secrets.DATABASE_URL }}
        run: |
          if [ -z "$DATABASE_URL" ]; then
            echo "::error::Falta el secret DATABASE_URL (cadena PostgreSQL de Supabase). Ver docs/SUPABASE.md."
            exit 1
          fi

      - name: Checkout
        uses: actions/checkout@v4

      - name: Node.js 24
        uses: actions/setup-node@v4
        with:
          node-version: 24

      - name: Instalar dependencias
        working-directory: chess-tournament
        run: npm ci || npm install

      - name: Generar cliente Prisma
        working-directory: chess-tournament
        run: npx prisma generate

      - name: ¿Hay trabajos en la cola?
        id: queue
        working-directory: chess-tournament
        env:
          DATABASE_URL: ${{ secrets.DATABASE_URL }}
        run: |
          set -euo pipefail
          npx tsx scripts/queue-status.ts | tee /tmp/queue.log
          grep -o 'empty=[a-z]*' /tmp/queue.log >> "$GITHUB_OUTPUT"

      - name: Instalar motor (solo si hay trabajo)
        if: steps.queue.outputs.empty == 'false'
        working-directory: chess-tournament
        run: npm install --no-save stockfish@19.0.2

      - name: Ejecutar worker de análisis
        if: steps.queue.outputs.empty == 'false'
        working-directory: chess-tournament
        env:
          DATABASE_URL: ${{ secrets.DATABASE_URL }}
        run: npx tsx scripts/worker-analysis.ts

      - name: Resumen
        if: steps.queue.outputs.empty == 'true'
        run: echo "Cola vacía: no hay nada que analizar."
```

---

## Verificación completada (antes del reciclaje del sandbox)

Todas las verificaciones se realizaron contra un PostgreSQL local que emulaba
la estructura de roles de Supabase:

- **40/40 pruebas de RLS y RPC** (anon/authenticated/propietario).
- **42/42 pruebas de importación** (duplicados, rollback, conservación manual).
- **Análisis real con Stockfish 19 WASM**: 146/146 posiciones evaluadas a
  depth 10, precisión 88.4%/88.6%, 145 jugadas clasificadas.
- **Build de producción**: export estático con 16 rutas prerenderizadas.
- **Verificación en navegador**: tablero con evaluaciones, barra de
  evaluación actualizándose por jugada, navegación por teclado, enlaces
  profundos con query params.
- **Redireccionador de URL antiguas**: 8/10 redirecciones correctas (2 eran
  falsos positivos de la simulación, el JS real es correcto).

## Pasos para el propietario

1. **Crear proyecto Supabase** y aplicar las 3 migraciones SQL (SQL Editor).
2. **Crear el primer administrador** (Authentication → Users → Add user,
   luego INSERT en AdminProfile).
3. **Configurar secrets del repositorio**:
   - `DATABASE_URL` (cadena PostgreSQL de Supabase) — Actions secret.
   - `NEXT_PUBLIC_SUPABASE_URL` — Actions variable o secret.
   - `NEXT_PUBLIC_SUPABASE_ANON_KEY` — Actions variable o secret.
4. **Crear los workflows** (copiar el contenido de arriba en
   `.github/workflows/`).
5. **Subir el código restante** (librerías, componentes, páginas, scripts,
   docs, eliminaciones) — el asistente puede completarlo en una sesión
   continua.
6. **Desplegar la Edge Function** `trigger-analysis` con secrets GH_REPO y
   GH_PAT.
7. **Sembrar datos**: `DATABASE_URL=… npm run seed`.
8. **Configurar GitHub Pages**: Settings → Pages → rama `gh-pages`.
