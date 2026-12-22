# Estado de la migración: Supabase + GitHub Pages

Última actualización: 2026-12-22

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

- Los runs de stockfish-analysis creados por pushes recientes aparecen como failure y sin jobs. Como el workflow sólo declara workflow_dispatch y schedule, esos runs no prueban una ejecución del worker. La causa exacta de esos runs vacíos debe diagnosticarse con validación de workflow/Actions.
- No se ha demostrado todavía que npm ci, Prisma validate/generate, lint, TypeScript y build estático pasen en el commit actual.
- test:import parece heredado de SQLite y referencia un modelo AdminUser que ya no está en el schema PostgreSQL. No debe declararse como prueba válida hasta adaptarlo.
- test:analysis crea y elimina partidas; sólo puede ejecutarse contra una base de pruebas aislada, nunca contra el Supabase real.
- Ejecutar test:parser y test:stockfish, además de pruebas seguras de RLS/RPC en un proyecto aislado.
- Confirmar que el worker se ejecuta con una cola de prueba controlada.
- Confirmar que la Edge Function desplegada en Supabase corresponde al código actual y tiene sus secrets configurados.
- Revisar módulos heredados restantes antes de eliminarlos; Prisma sigue siendo necesario para el worker.
- Probar lectura pública, login administrativo, CRUD, importación PGN, cola y análisis con un entorno de prueba controlado.

## Restricciones

- No volver a ejecutar las migraciones SQL ya aplicadas.
- No ejecutar prisma db push contra Supabase.
- No conservar ni importar datos antiguos: la base se configuró para comenzar limpia.
- Mantener la identidad del administrador existente al adaptar la autenticación.
- No hacer merge, no modificar main ni desplegar una versión definitiva sin autorización expresa.
