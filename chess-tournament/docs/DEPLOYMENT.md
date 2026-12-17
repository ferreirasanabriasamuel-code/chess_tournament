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
2. Elimina los datos de demostración si los sembraste (Resumen → «Eliminar
   datos de demostración»).
3. Importa los PGN reales de la comunidad.

---

## Escenario B — Servidor propio (VPS) con SQLite

Adecuado si el sitio vive en una máquina de la comunidad.

```bash
# 1. Clonar e instalar
git clone <URL_DEL_REPOSITORIO> && cd chess-tournament
npm ci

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

## Demo estática en GitHub Pages (rama `gh-pages`)

GitHub Pages solo sirve archivos estáticos: **no puede ejecutar** esta
aplicación (rutas dinámicas, API del panel y base de datos SQLite exigen un
servidor Node.js). Por eso el repositorio ofrece una **demo de solo lectura**
en <https://ferreirasanabriasamuel-code.github.io/chess_tournament/>.

- La demo se reconstruye automáticamente en cada push a `main` que modifique
  `chess-tournament/` (también puede iniciarse manualmente desde Actions).
- El workflow `.github/workflows/deploy-demo.yml` crea una base SQLite temporal,
  ejecuta `npm run seed:demo`, compila Next.js con el prefijo
  `/chess_tournament`, inicia el servidor y captura las páginas públicas y sus
  recursos en HTML/CSS/JS. Después publica el resultado completo en `gh-pages`.
- `npm run export:demo` ejecuta localmente el capturador. Requiere que la
  aplicación ya esté ejecutándose con `GITHUB_PAGES=true` y que
  `DEMO_BASE_URL` apunte a su URL, normalmente
  `http://127.0.0.1:3000/chess_tournament/`.
- La base de datos y el usuario administrador de Actions son efímeros: no se
  publican ni se usan en producción.
- **No funcionan** el panel de administración, la importación de PGN ni
  ningún cambio en la base de datos (no hay servidor).
- La rama `gh-pages` es un artefacto de publicación: no contiene el código
  fuente y se regenera por completo; cualquier corrección se hace en `main`.
- La regeneración es automática: el flujo de trabajo
  `.github/workflows/gh-pages.yml` (GitHub Actions) reconstruye la demo con
  `npm run seed:demo` y publica la rama en cada envío a `main`. Para
  regenerarla a mano desde local existe `scripts/build-pages-mirror.sh`
  (raíz del repositorio), que usa la base de datos indicada en lugar de la
  semilla.

---

## Lista de comprobación pre-publicación

- [ ] Contraseña de administrador cambiada (distinta de la del `.env` de desarrollo).
- [ ] Ninguna credencial real versionada (`git status` limpio; `.env` ignorado).
- [ ] Datos de demostración eliminados (si se sembraron).
- [ ] `npm run build` sin errores y `npm run lint` limpio.
- [ ] Importación de un PGN real de la herramienta de la comunidad comprobada
      en el entorno de producción.
- [ ] Copias de seguridad de la base de datos programadas.
