# Despliegue de Chess Tournament

## Arquitectura de producción

La aplicación se publica como frontend estático en GitHub Pages. Supabase proporciona PostgreSQL, autenticación y funciones RPC protegidas por Row Level Security. El análisis Stockfish se ejecuta en GitHub Actions, no en el navegador.

- Código fuente: rama migration/complete-supabase hasta su aprobación.
- Frontend publicado: rama gh-pages, generada por Actions.
- Base de datos: proyecto Supabase existente.
- Worker: workflow Análisis Stockfish.

No se necesita Vercel, VPS ni servidor Node.js permanente para el frontend.

## 1. Variables de GitHub Actions

En GitHub → Settings → Secrets and variables → Actions configura:

Variables o secrets públicos:
- NEXT_PUBLIC_SUPABASE_URL
- NEXT_PUBLIC_SUPABASE_ANON_KEY

Secret privado del worker:
- DATABASE_URL: cadena PostgreSQL de Supabase.

La clave anon/publishable está diseñada para usarse en el navegador; la seguridad depende de RLS. Nunca pongas service_role en el frontend.

## 2. Configurar Supabase

Las migraciones SQL están en supabase/migrations/ y crean el esquema, las políticas RLS y las funciones RPC. En el proyecto existente ya fueron ejecutadas. No las vuelvas a ejecutar ni uses prisma db push.

Configura el administrador en Supabase Auth y en AdminProfile. Los pasos están detallados en SUPABASE.md.

## 3. Configurar la Edge Function

La función trigger-analysis valida el JWT de Supabase y comprueba que el usuario tenga rol administrador. Después solicita a GitHub el workflow stockfish-analysis.yml.

En Supabase → Edge Functions → Secrets configura:
- GH_REPO: ferreirasanabriasamuel-code/chess_tournament
- GH_PAT: token de GitHub con permiso Actions: write y acceso al repositorio.

No copies el token al código, al frontend, a Git ni a mensajes. SUPABASE_URL y SUPABASE_SERVICE_ROLE_KEY son variables automáticas de Supabase; service_role nunca debe exponerse al navegador.

Despliega la función desde la CLI de Supabase o el panel. La función despacha el workflow con ref main; por ello, el archivo del workflow debe estar presente en la rama predeterminada de GitHub antes de que el disparo desde la web pueda funcionar. Durante la migración, el cron/manual se puede validar desde la rama de trabajo, pero no se debe fusionar sólo para probarlo.

## 4. Publicar GitHub Pages

El workflow .github/workflows/gh-pages.yml:
1. Instala dependencias con npm ci.
2. Genera el cliente Prisma requerido por la compilación.
3. Compila Next.js con GITHUB_PAGES=true y las variables públicas de Supabase.
4. Genera el fallback de rutas antiguas en out/404.html.
5. Publica out/ en la rama gh-pages.

El workflow está limitado a pushes en main y a ejecución manual. No cambies ese trigger para publicar automáticamente la rama de migración.

En Settings → Pages, la fuente debe apuntar a la rama gh-pages y a la raíz / si se utiliza el método de publicación por rama.

## 5. Worker de Stockfish

El workflow .github/workflows/stockfish-analysis.yml se ejecuta manualmente o cada 30 minutos. Necesita DATABASE_URL. Comprueba la cola con scripts/queue-status.ts y ejecuta scripts/worker-analysis.ts cuando encuentra trabajos pendientes.

El worker usa Prisma contra PostgreSQL y Stockfish WASM. No requiere una clave Supabase en el frontend ni expone credenciales.

## 6. Verificación antes de publicar

- [ ] Variables públicas de Supabase configuradas en Actions.
- [ ] DATABASE_URL configurado como secret.
- [ ] Cuenta de administrador vinculada a AdminProfile.
- [ ] Edge Function desplegada y secrets GH_REPO / GH_PAT configurados.
- [ ] npm ci, validación Prisma, lint, TypeScript y build estático correctos.
- [ ] Workflow de GitHub Pages ejecutado correctamente.
- [ ] Worker ejecutado correctamente con una cola de prueba controlada.
- [ ] Lectura pública, login, operaciones administrativas e importación PGN comprobadas.
- [ ] RLS verificada con usuario anónimo y administrador.
- [ ] No quedan credenciales privadas en el repositorio.
- [ ] Aprobación explícita antes de fusionar a main o desplegar la versión definitiva.

## Seguridad y datos

La base fue configurada para comenzar limpia; los datos antiguos no se migran. Las migraciones SQL ya aplicadas no deben repetirse. Nunca apuntes pruebas que crean o eliminan partidas a la base real.
