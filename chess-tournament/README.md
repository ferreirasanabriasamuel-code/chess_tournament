# Chess Tournament

Aplicación web para organizar y consultar torneos, enfrentamientos y partidas PGN de la comunidad. Incluye reproductor, estadísticas, aperturas, jugadas destacadas y un panel administrativo para gestionar datos e importar PGN.

## Arquitectura actual

- Frontend: Next.js con exportación estática (output: export), publicado en GitHub Pages bajo /chess_tournament/.
- Base de datos y autenticación: Supabase PostgreSQL + Supabase Auth.
- Seguridad: Row Level Security (RLS) en PostgreSQL. La clave NEXT_PUBLIC_SUPABASE_ANON_KEY es pública por diseño; nunca incluyas la clave service_role en el navegador.
- Importación: el panel analiza PGN en el navegador y utiliza funciones RPC de Supabase para guardar partidas y trabajos de análisis.
- Análisis: Stockfish se ejecuta en un worker de GitHub Actions. La cola vive en PostgreSQL.
- Rama de trabajo: migration/complete-supabase. No modificar main ni publicar la versión definitiva hasta aprobar la migración.

No se necesita un servidor Node.js permanente para el frontend. Prisma se conserva para el worker y herramientas de servidor que se conectan a PostgreSQL mediante DATABASE_URL.

## Desarrollo local

Requisitos: Node.js 24 y npm.

Desde esta carpeta, ejecuta npm ci, copia .env.example a .env y completa:

- NEXT_PUBLIC_SUPABASE_URL: URL del proyecto Supabase.
- NEXT_PUBLIC_SUPABASE_ANON_KEY: clave pública/anon.
- DATABASE_URL: cadena PostgreSQL, sólo para Prisma, scripts y worker.

Después ejecuta npm run dev. La aplicación estará en http://localhost:3000.

No ejecutes prisma db push contra Supabase: el esquema, RLS y RPC se gestionan mediante los SQL de la carpeta supabase/migrations.

## Configuración de Supabase

Las migraciones son:
1. supabase/migrations/0001_schema.sql
2. supabase/migrations/0002_rls_policies.sql
3. supabase/migrations/0003_rpc_functions.sql

En este proyecto ya fueron ejecutadas. No las vuelvas a aplicar. La autenticación administrativa utiliza Supabase Auth y la tabla AdminProfile. Crear una cuenta de Auth por sí sola no concede permisos: su UUID debe tener un perfil con role = admin. Consulta docs/SUPABASE.md.

## GitHub Actions

### Publicar sitio (GitHub Pages)

Workflow: .github/workflows/gh-pages.yml.

Se ejecuta al hacer push a main cuando cambian archivos de la aplicación, las migraciones o el workflow; también admite ejecución manual. Compila el export estático y publica out/ en gh-pages. No debe desplegarse desde la rama de migración como publicación definitiva.

Variables públicas requeridas en GitHub Actions:
- NEXT_PUBLIC_SUPABASE_URL
- NEXT_PUBLIC_SUPABASE_ANON_KEY

### Análisis Stockfish

Workflow: .github/workflows/stockfish-analysis.yml.

Se ejecuta manualmente y cada 30 minutos. Necesita el secret DATABASE_URL de PostgreSQL. Comprueba la cola y sólo instala/ejecuta Stockfish si hay trabajos pendientes.

La Edge Function trigger-analysis puede solicitar la ejecución desde el panel. Para ello necesita GH_REPO y GH_PAT como secrets de la Edge Function. El token nunca debe estar en el frontend ni en el repositorio.

## Comprobaciones

Comandos base:
- npm ci
- npx prisma validate
- npx prisma generate
- npm run lint
- npx tsc --noEmit
- npm run test:parser
- npm run test:stockfish
- GITHUB_PAGES=true npm run build

test:import y test:analysis requieren revisión y una base de datos aislada compatible con el esquema actual. No deben ejecutarse contra la base real: algunos scripts heredados fueron escritos para SQLite y otros crean/eliminan partidas de prueba.

## Reglas operativas

- No guardar claves privadas, tokens, contraseñas ni service_role en Git.
- No ejecutar prisma db push ni prisma migrate contra el proyecto Supabase configurado.
- No volver a ejecutar las migraciones SQL ya aplicadas.
- No usar la base real para pruebas destructivas.
- No fusionar migration/complete-supabase en main ni publicar una versión definitiva hasta aprobar build, pruebas, workflows y pruebas funcionales.

## Documentación

- docs/DEPLOYMENT.md
- docs/SUPABASE.md
- docs/MIGRATION-STATUS.md
