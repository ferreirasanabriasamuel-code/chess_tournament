# Guía de despliegue

Chess Tournament es una aplicación Next.js estándar: puede desplegarse en
cualquier plataforma Node.js. Esta guía cubre los dos escenarios previstos:
plataforma administrada (Vercel + Supabase/PostgreSQL) y servidor propio
(VPS con SQLite).

Dos conceptos que NO hay que confundir:

- **GitHub** es el repositorio del código fuente. Subirlo no publica nada.
- **Desplegar** exige además un servicio de alojamiento compatible con
  Next.js **con almacenamiento persistente para la base de datos**: con
  SQLite eso significa un VPS (Escenario B); en plataformas de disco
  efímero como Vercel hay que usar una base PostgreSQL gestionada
  (Escenario A).

Antes de desplegar: sube el código al repositorio de GitHub acordado
(`.env` está ignorado; los secretos se configuran en la plataforma).

---

## Escenario A — Vercel + Supabase (recomendado para publicar en Internet)

Las funciones serverless no tienen disco persistente, así que la base de datos
se mueve a PostgreSQL gestionado (Supabase u otro). El modelo de datos es
idéntico; solo cambia el conector.

### 1. Crear la base de datos en Supabase

1. Crea un proyecto en [supabase.com](https://supabase.com).
2. En **Project Settings → Database → Connection string → URI** copia la
   cadena de conexión (usa la **pooler** en puerto 6543 para serverless y
   añade `?pgbouncer=true&connection_limit=1`).
3. Guarda también la contraseña.

### 2. Ajustar el conector de Prisma

En `prisma/schema.prisma`:

```diff
 datasource db {
-  provider = "sqlite"
+  provider = "postgresql"
   url      = env("DATABASE_URL")
 }
```

> Nota: los tipos `String` del esquema funcionan igual en PostgreSQL. No hay
> campos específicos de SQLite en el modelo.

### 3. Crear las tablas y el administrador

En local, con las variables de entorno de producción:

```bash
DATABASE_URL="postgresql://..." npx prisma db push
DATABASE_URL="postgresql://..." ADMIN_USERNAME="admin" ADMIN_PASSWORD="clave-segura" npm run seed
```

### 4. Configurar Vercel

1. Importa el repositorio desde GitHub.
2. Variables de entorno (Production y Preview):
   - `DATABASE_URL` → cadena de conexión de Supabase
   - (opcional) `ADMIN_USERNAME`, `ADMIN_PASSWORD` — solo se usan si ejecutas
     el seed desde la plataforma; lo habitual es sembrar desde local.
3. Deploy. Framework preset: **Next.js** (build `next build`, se detecta solo).

### 5. Primer arranque

1. Entra en `https://<tu-dominio>/admin` y cambia la contraseña.
2. Importa los PGN reales de la comunidad.

---

## Escenario B — Servidor propio (VPS) con SQLite

Adecuado si el sitio vive en una máquina de la comunidad.

```bash
# 1. Clonar e instalar
git clone <URL_DEL_REPOSITORIO> && cd chess-tournament
npm ci   # el lock es el original: la dependencia del motor (≈100 MB) no viaja en él

# 2. Base de datos y semilla
cp .env.example .env       # edita DATABASE_URL y ADMIN_PASSWORD
                           # (mínimo 10 caracteres, letras y números; sin
                           # valores por defecto, el seed lo exige)
npm run db:push
npm run seed

# 3. Compilar y arrancar (puerto 3000)
npm run build
npm start
```

Con systemd (recomendado):

```ini
# /etc/systemd/system/chess-tournament.service
[Unit]
Description=Chess Tournament
After=network.target

[Service]
WorkingDirectory=/srv/chess-tournament
ExecStart=/usr/bin/npm start
Restart=always
Environment=NODE_ENV=production
# Configura DATABASE_URL/ADMIN_* aquí o en un EnvironmentFile

[Install]
WantedBy=multi-user.target
```

Y un proxy inverso con TLS (Caddy es lo más simple):

```
ajedrez.tudominio.com {
    reverse_proxy localhost:3000
}
```

**Copias de seguridad**: la base completa es un único archivo (por defecto
`prisma/chess.db`). Añade un `cron` que la copie a otro soporte; el PGN
original de cada partida vive dentro de esa base, así que esa copia es todo
el archivo histórico de la comunidad.

---

## Sitio público en GitHub Pages (rama `gh-pages`)

GitHub Pages solo sirve archivos estáticos: **no puede ejecutar** esta
aplicación (rutas dinámicas, API del panel y base de datos SQLite exigen un
servidor Node.js). Por eso el repositorio publica una **versión de solo
lectura** en <https://ferreirasanabriasamuel-code.github.io/chess_tournament/>.

- El sitio se reconstruye automáticamente en cada push a `main` que modifique
  `chess-tournament/` o `scripts/` (también puede iniciarse manualmente desde
  la pestaña Actions).
- El workflow `.github/workflows/gh-pages.yml` crea una base SQLite temporal,
  ejecuta la semilla (divisiones, administrador y la partida oficial del
  torneo: TokaiTeio16 vs. samuk_xx, **analizada en el propio build con
  Stockfish** a profundidad fija — la semilla instala el motor WASM
  automáticamente con versión exacta (`npm install --no-save
  stockfish@19.0.2`) antes de analizar), compila Next.js, arranca el servidor y
  captura todas las URL públicas — la lista se deriva de la base real con
  `chess-tournament/scripts/mirror-url-list.ts`, incluidos los saltos directos
  a jugadas concretas (`/partidas/N/ply-M`) y los filtros ECO — y publica el
  resultado en la rama `gh-pages`.
- La base de datos y el usuario administrador de Actions son efímeros: no se
  publican ni se usan en producción.
- **No funcionan** el panel de administración, la importación de PGN ni
  ningún cambio en la base de datos (no hay servidor).
- La rama `gh-pages` es un artefacto de publicación: no contiene el código
  fuente y se regenera por completo; cualquier corrección se hace en `main`.
- Para regenerarla a mano desde local existe `scripts/build-pages-mirror.sh`
  (raíz del repositorio), que usa la base de datos indicada en lugar de la
  semilla.

---

## Lista de comprobación pre-publicación

- [ ] Contraseña de administrador cambiada (distinta de la del `.env` de desarrollo).
- [ ] Ninguna credencial real versionada (`git status` limpio; `.env` ignorado).
- [ ] Base de datos con los datos reales del torneo (`npm run db:reset` para un
      reinicio limpio, si hace falta).
- [ ] `npm run build` sin errores y `npm run lint` limpio.
- [ ] Importación de un PGN real de la herramienta de la comunidad comprobada
      en el entorno de producción.
- [ ] Copias de seguridad de la base de datos programadas.
