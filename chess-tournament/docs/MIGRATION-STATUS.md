# Estado de la migración: Supabase + GitHub Pages

Última actualización: 2026-12-22

## Rama de trabajo

Toda la migración se está realizando en `migration/complete-supabase`.
`main` no debe modificarse ni fusionarse hasta completar las verificaciones y recibir autorización expresa.

## Componentes ya presentes en la rama

- Migraciones SQL de Supabase: esquema, políticas RLS y funciones RPC.
- Edge Function `trigger-analysis`, que valida la sesión administrativa antes de solicitar el workflow de análisis.
- Cliente Supabase para el navegador y capa de consultas cliente.
- Páginas públicas y administrativas migradas a componentes cliente.
- Componentes de administración para categorías, torneos, enfrentamientos, partidas, importación PGN y análisis.
- Worker Stockfish y scripts de estado de cola.
- Configuración de exportación estática de Next.js y redireccionador de rutas antiguas.
- Dependencias y lockfile de npm.

## Cambios realizados en esta revisión

- Eliminadas las rutas API antiguas de administración (login, logout, password y purge-demo).
- Eliminadas las páginas dinámicas antiguas basadas en Prisma para categorías, torneos, enfrentamientos, partidas y edición de partidas en administración.
- Añadido `.github/workflows/stockfish-analysis.yml` para ejecutar el worker manualmente o cada 30 minutos.
- Reemplazado `.github/workflows/gh-pages.yml`: ahora genera el export estático de Next.js con la configuración pública de Supabase y publica el resultado en `gh-pages`; ya no usa SQLite, `seed:demo` ni el mirror antiguo.

## Configuración requerida en GitHub

Configurar en Settings → Secrets and variables → Actions:

- `NEXT_PUBLIC_SUPABASE_URL` (variable o secret).
- `NEXT_PUBLIC_SUPABASE_ANON_KEY` (variable o secret).
- `DATABASE_URL` (secret; cadena PostgreSQL de Supabase para Prisma/worker).

La Edge Function también necesita el secreto de GitHub configurado en Supabase para disparar el workflow de análisis. No se deben guardar claves privadas ni tokens en el repositorio.

## Verificaciones pendientes antes de fusionar

1. Ejecutar `npm ci`, `npx prisma generate`, `npm run lint` y `npx tsc --noEmit` en `chess-tournament`.
2. Ejecutar las pruebas de parser, importación, RLS/RPC y análisis disponibles.
3. Ejecutar manualmente `Publicar sitio (GitHub Pages)` y `Análisis Stockfish (worker)` desde la rama de migración; confirmar sus logs.
4. Confirmar que la exportación estática genera `out/` y que no quedan rutas dinámicas ni dependencias de Prisma en páginas del navegador.
5. Revisar y retirar únicamente los módulos/scripts heredados que no tengan referencias activas.
6. Actualizar README y DEPLOYMENT para que describan la arquitectura real; añadir la guía operativa de Supabase.
7. Verificar el sitio publicado y las operaciones administrativas contra el proyecto Supabase real.

## Restricciones

- No ejecutar las migraciones SQL otra vez: ya fueron aplicadas en el proyecto Supabase.
- No ejecutar `prisma db push` contra Supabase.
- No conservar ni importar los datos antiguos: la base se configuró para comenzar limpia.
- Mantener la identidad del administrador existente al adaptar la autenticación.
- No hacer merge, no modificar `main` y no desplegar una versión definitiva sin autorización expresa.
