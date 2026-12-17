# Chess Tournament

Plataforma web para **almacenar, organizar, reproducir y consultar** las partidas y resultados de una comunidad de ajedrez: torneos por categoría (8 divisiones), enfrentamientos entre divisiones con contador histórico de victorias, jugadas brillantes, errores determinantes y aperturas — todo alimentado por PGN en bruto (Chess.com, Lichess, cualquier exportador).

**Análisis automático con Stockfish**: al importar un PGN, el servidor analiza cada posición de la partida con **Stockfish** (paquete oficial `stockfish`, compilación WASM; profundidad fija `go depth 10`), calcula evaluaciones (perspectiva de blancas), pérdida de ventaja por jugada (perspectiva del jugador), clasificación automática (brillante, gran jugada, mejor, excelente, buena, de libro, imprecisión, error, fallo, error garrafal — umbrales documentados en `src/lib/analysis/classify.ts`), mejor jugada del motor y precisión por jugador (fórmula win% estilo Lichess). La versión EXACTA del motor queda registrada en cada partida. Las anotaciones tradicionales del PGN (NAG, glifos `!?`/`??`) se muestran aparte, como símbolo de texto, y las clasificaciones **manuales del administrador y las directivas del PGN tienen prioridad** sobre las calculadas.

> **Sitio público**: [ferreirasanabriasamuel-code.github.io/chess_tournament](https://ferreirasanabriasamuel-code.github.io/chess_tournament/) — versión de solo lectura publicada en GitHub Pages (rama `gh-pages`) que se regenera en cada envío a `main` con los datos reales del torneo (hoy, la partida oficial TokaiTeio16 vs. samuk_xx). La aplicación editable (panel de administración, importación de PGN, base de datos) se ejecuta en local o en cualquier alojamiento Node.js; ver [Despliegue](#despliegue) y [docs/DEPLOYMENT.md](docs/DEPLOYMENT.md).

---

## Contenido

- [Puesta en marcha](#puesta-en-marcha)
- [Arquitectura](#arquitectura)
- [Estructura de la base de datos](#estructura-de-la-base-de-datos)
- [Cómo importar partidas](#cómo-importar-partidas)
- [Acceso administrativo](#acceso-administrativo)
- [Formatos de anotación compatibles](#formatos-de-anotación-compatibles)
- [Datos de ejemplo y reinicio real](#datos-de-ejemplo-y-reinicio-real)
- [Pruebas](#pruebas)
- [Despliegue](#despliegue)
- [Limitaciones conocidas](#limitaciones-conocidas)

---

## Puesta en marcha

Requisitos: Node.js 20+ (probado con 24) y npm.

```bash
cp .env.example .env   # y edita los valores (ver tabla inferior)
npm install            # dependencias
npm run db:push        # crea/actualiza la base de datos SQLite
npm run seed           # divisiones + administrador + partida oficial del torneo
npm run dev            # servidor de desarrollo en http://localhost:3000
```

> `npm run db:reset` hace un **reinicio real** de la base de datos: borra todos
> los registros, recrea el esquema y vuelve a ejecutar la semilla. Ejecutar
> `npm run seed` sobre una base existente NO borra registros previos.

> **Motor de análisis**: el paquete oficial WASM `stockfish` (≈100 MB) no va
> en las dependencias para mantener la instalación ligera y `npm ci` rápido;
> la primera vez que la semilla o el panel necesiten analizar, lo instalan
> automáticamente con versión exacta (`npm install --no-save stockfish@19.0.2`).
> También sirve un binario del sistema en el PATH (`apt install stockfish`).

Variables de entorno (plantilla en `.env.example`; `.env` **nunca** se versiona):

| Variable          | Descripción                                                              |
| ----------------- | ------------------------------------------------------------------------ |
| `DATABASE_URL`    | Ruta de la base de datos SQLite (p. ej. `file:./chess.db`, relativa a `prisma/`). SQLite necesita almacenamiento persistente en el servidor (ver [Despliegue](#despliegue)) |
| `ADMIN_USERNAME`  | Usuario administrador (solo se usa al crear o restablecer el admin)      |
| `ADMIN_PASSWORD`  | Contraseña inicial del administrador (requisitos abajo)                 |

**Credenciales del administrador**:

- No hay valores por defecto: el seed falla con un error claro si faltan.
- La contraseña debe tener **10 caracteres o más combinando letras y números**
  (se valida en `npm run seed` y en `npm run reset-admin`).
- `npm run reset-admin` restablece el administrador con las credenciales del
  `.env` e invalida todas las sesiones anteriores.
- Cambia la contraseña desde el panel tras el primer arranque y **antes de
  cualquier publicación**. Nunca escribas credenciales reales en la
  documentación, issues o commits.

## Arquitectura

```
Next.js 16 (App Router, React 19, TypeScript)
├── Interfaz pública — Server Components con acceso directo a Prisma
│   ├── /                      Portada: dos apartados principales + opciones compactas
│   ├── /partidas              Listado + /partidas/[id] reproductor interactivo
│   ├── /categorias            8 divisiones + /categorias/[code] historial de torneos
│   ├── /torneos/[id]          Ficha del torneo (finalistas, campeón, partida final)
│   ├── /enfrentamientos       4 pareos + /enfrentamientos/[slug] historial y contadores
│   ├── /jugadas/{brillantes,errores,aperturas}
│   └── Botón flotante «Analizar en Chesserly» (solo enlaza a la herramienta)
├── Panel administrativo — /admin (protegido por sesión)
└── API — /api/admin/* (todas las mutaciones verifican sesión en servidor)
```

Decisiones técnicas principales:

- **SQLite + Prisma** en lugar de Supabase/PostgreSQL: cero servicios externos para empezar, mismo modelo de datos. La migración a PostgreSQL (p. ej. Supabase) es un cambio de `provider` en `prisma/schema.prisma` + `DATABASE_URL` (ver [Despliegue](#despliegue)).
- **Parser PGN propio** (`src/lib/pgn/parser.ts`): conservación total del original, semántica correcta de comentarios (un comentario *siguiente* a una jugada pertenece a esa jugada), NAG, glifos, variantes en crudo y archivos multi-partida.
- **chess.js** únicamente para validar jugadas y calcular FEN/casillas — no para analizar.
- **Tablero propio** (`src/components/chess/Board.tsx`) con piezas cburnett (SVG), resalte de última jugada y de jaque, coordenadas internas estilo Chesserly y orientación invertible.
- **Autenticación**: contraseña con scrypt (sal por usuario), sesiones con token aleatorio almacenado como SHA-256 (la cookie nunca contiene datos sensibles), cookie `HttpOnly` + `SameSite=Lax`. Todas las operaciones de escritura devuelven 401 sin sesión válida — la seguridad no depende de ocultar botones. El inicio de sesión está limitado contra fuerza bruta (ver [Acceso administrativo](#acceso-administrativo)).
- **Integridad de datos**: la importación, la sustitución de PGN y las correcciones de clasificación se ejecutan en transacciones; un PGN con errores o varias partidas se rechaza sin tocar la partida original.
- **Sistema visual**: ver [`DESIGN.md`](./DESIGN.md) (paleta, tipografías, componentes, tablero, estados, responsive).

## Estructura de la base de datos

Modelos principales (ver el esquema completo en `prisma/schema.prisma`):

| Modelo         | Descripción |
| -------------- | ----------- |
| `Division`     | Las 8 divisiones: C1A, C1B, C2A, C2B, C3A, C3B, C4A, C4B (Categoría 1 = nivel más alto). |
| `Tournament`   | Torneos por división (historial completo): fecha, finalistas, resultado, campeón y partida final (`finalGameId`). |
| `Encounter`    | Enfrentamientos 1A–1B, 2A–2B, 3A–3B: jugadores, color, **resultado registrado** (`A`/`B`/`DRAW`) y partida asociada. Los contadores públicos se calculan SIEMPRE desde estos resultados. |
| `Game`         | Partida: metadatos (jugadores, fecha, ECO, apertura…), `pgnOriginal` intacto, `pgnHash` anti-duplicados (SHA-256), y `moves` (JSON con jugadas + FEN + anotaciones + variantes). |
| `NotableMove`  | Jugadas destacadas derivadas de las anotaciones del PGN (una fila por media-jugada clasificada). Alimenta las secciones de brillantes y errores. |
| `AdminUser` / `AdminSession` | Credenciales y sesiones del panel. |
| `LoginAttempt` | Intentos de inicio de sesión (protección contra fuerza bruta, persistente para despliegues multi-instancia). |

Relaciones importantes:

- Borrar un torneo **no** borra sus partidas (quedan sin torneo).
- Borrar una partida elimina sus jugadas destacadas en cascada y desvincula torneos/enfrentamientos.
- El recuento de aperturas se calcula agregando `Game.eco` + `Game.openingName`.

## Cómo importar partidas

Flujo recomendado (apartado 6 de la especificación):

1. El administrador consigue el **PGN en bruto** de la partida (Chess.com, Lichess,
   cualquier exportador — no hace falta analizarlo fuera de la plataforma).
2. Entra en el panel → **Importar PGN**.
3. Sube el archivo `.pgn` (o pega el texto).
4. Pulsa **Analizar PGN**: el sistema muestra un diagnóstico por partida
   (jugadores, fecha, resultado, ECO, nº de jugadas, avisos y detección de
   duplicados). Si el archivo contiene varias partidas se navega entre ellas
   sin perder la separación.
5. Elige la **división**, el **torneo** o el **enfrentamiento** correspondiente
   (opcional) y confirma.
6. Al confirmar, el **servidor analiza la partida automáticamente con
   Stockfish** (profundidad fija 10): el panel muestra el progreso en vivo
   (posiciones evaluadas / total) y, al terminar, el resumen (evaluaciones
   obtenidas, jugadas clasificadas, precisión B/N, versión del motor). Si el
   análisis falla, la partida NO queda marcada como analizada y puede
   reintentarse sin duplicar nada (o cancelarse mientras corre).
7. La partida queda disponible públicamente con evaluaciones, clasificaciones,
   barra de evaluación y estadísticas; si se marcó «es la partida final»,
   se asocia al torneo.

Reglas de seguridad de la importación:

- Nunca se sobrescribe una partida existente en silencio (hash anti-duplicados).
- Un PGN con movimientos ilegales o ambiguos se rechaza indicando la media-jugada exacta.
- Las partidas sin clasificaciones del PGN se admiten: el motor las clasifica todas.
- Al sustituir el PGN de una partida existente: un PGN con errores o con
  varias partidas se rechaza (hay que dejar una sola) y la partida original
  permanece intacta hasta que la nueva versión supera todas las validaciones;
  el análisis anterior se invalida y se relanza automáticamente, y las
  clasificaciones MANUALES del administrador se conservan.
- El PGN y las solicitudes tienen límites de tamaño (512 KB por PGN, 50
  partidas por archivo).

## Acceso administrativo

1. `npm run seed` crea el usuario con `ADMIN_USERNAME`/`ADMIN_PASSWORD`
   (sin contraseñas por defecto; ver [Puesta en marcha](#puesta-en-marcha)).
2. Entra en `/admin` (enlace «Panel de administración» al pie de la barra lateral).
3. **Cambia la contraseña** desde el panel (Sección «Seguridad»). Al cambiarla
   caducan todas las sesiones.

El inicio de sesión está protegido contra fuerza bruta: 5 fallos por
combinación IP+usuario en 15 minutos aplican un bloqueo temporal progresivo
(30 s → 15 min). El registro de intentos es persistente (tabla
`LoginAttempt`), válido también en despliegues con varias instancias. Los
errores de login son siempre genéricos: no se revela si el usuario existe.

El panel permite: crear/editar/eliminar torneos y enfrentamientos, importar y
editar partidas (metadatos, ECO/apertura manual, sustituir PGN, corrección
manual de clasificaciones por jugada), editar las descripciones de las 8
divisiones y eliminar de una sola vez los registros marcados como DEMO que
pudieran existir.

## Formatos de anotación compatibles

La web distingue DOS sistemas independientes que coexisten sin confundirse:

**A) Anotaciones tradicionales del PGN** — se muestran como **símbolo de texto** junto a la jugada, en la lista y en el panel. Nunca generan clasificaciones:

| Formato       | Ejemplo              | Símbolo mostrado |
| ------------- | -------------------- | ---------------- |
| Glifo pegado al SAN | `Nxb5!!`, `Bg4?!` | el propio glifo (`!!`, `?!`, …) |
| NAG numérico   | `$1`(!) `$2`(?) `$3`(!!) `$4`(??) `$5`(!?) `$6`(?!) | el equivalente (`!`, `?`, …) |

**B) Clasificaciones de jugada (estilo Chess.com)** — se muestran como **insignia de color** con símbolo propio (14 px) junto a la jugada, con explicación al pasar el cursor. Solo se obtienen de fuentes reales; nunca se calculan ni se inventan:

| Fuente                          | Ejemplo                                       | Clasificación resultante |
| ------------------------------- | --------------------------------------------- | ------------------------ |
| Directiva explícita             | `{[%classification blunder]}` (español o inglés) | la indicada |
| Comentario ES                   | `{Brillante}`, `{Gran jugada}`, `{Imprecisión: …}` | la indicada |
| Comentario EN                   | `{Brilliant!}`, `{Best move.}`, `{Blunder.}` | la indicada |
| Etiqueta como comentario completo | `{Mejor}`, `{Book}`, `{La mejor}` | la indicada |
| Valor ya almacenado en la BD     | corrección manual del administrador           | la almacenada |

Prioridad dentro de un comentario: directiva > etiqueta completa > palabra clave.
Si una media-jugada no tiene ninguna de esas fuentes, permanece **«sin clasificar»**
(sin insignia): un `?!` es una anotación, no una «Imprecisión» inventada. Las
variantes `( … )` se conservan en crudo y pueden consultarse en el reproductor
(desplegable «Variante»). El PGN original se guarda íntegro en `Game.pgnOriginal`.

> **Nota**: si la herramienta de análisis de la comunidad exporta un formato de
> anotación distinto, el paso de diagnóstico de la importación lo hará visible
> inmediatamente (0 jugadas clasificadas), y las clasificaciones pueden
> corregirse manualmente por jugada desde el panel mientras se adapta el lector.

## Datos de ejemplo y reinicio real

Esta plataforma ya **no incluye datos de demostración**: la semilla crea las
divisiones, el administrador y la partida oficial del torneo (TokaiTeio16 vs.
samuk_xx, Chess.com, 15/12/2026, 15 min, victoria por tiempo), importada
íntegra desde su PGN y **analizada en el propio proceso de siembra con
Stockfish** (el despliegue de GitHub Pages regenera ese análisis en cada build).

Los antiguos juegos de ejemplo (Ópera 1858, Inmortal 1851, Kasparov–Topalov
1999, Byrne–Fischer 1956) se eliminaron del repositorio. Si una base de datos
antigua todavía los contiene (insignia **DEMO**), elimínalos de una vez desde
el panel (Resumen → «Eliminar datos de demostración») o haz un reinicio real
con `npm run db:reset`.

## Pruebas

```bash
npm run test:stockfish  # wrapper del motor: versión exacta, depth 10, signos, mate, MultiPV, FEN inválidos
npm run test:analysis   # pipeline completo: import → Stockfish → datos (manual preservado, duplicados, cancelación)
npm run test:parser     # 109 pruebas del parser PGN (formatos, asociación, límites, errores)
npm run test:import     # 41 pruebas de importación/clasificación/sustitución (BD temporal)
npm run test:ratelimit  # 9 pruebas del límite de intentos de login (BD temporal)
npm run lint            # ESLint (0 errores, 0 avisos)
npm run build           # build de producción con verificación de tipos
```

Los scripts `test:import` y `test:ratelimit` exigen un `DATABASE_URL` que
apunte a una base de datos de prueba (comprueban el nombre y abortan si
detectan la real); la cabecera de cada script indica el comando exacto.

Además se realizaron pruebas funcionales con navegador real (navegación,
importación por UI, duplicados, contadores, CRUD completo, deep-links,
teclado) y revisión visual en escritorio (1440px) y móvil (390px).

## Despliegue

**GitHub y despliegue son cosas distintas.** GitHub será el repositorio del
código fuente; publicar la aplicación requiere además un servicio de
alojamiento compatible con Next.js **con almacenamiento persistente para la
base de datos** (con SQLite, un VPS; en plataformas con disco efímero como
Vercel, una base PostgreSQL gestionada tipo Supabase). Pasos generales:

1. **Subir a GitHub** (cuando el proyecto se apruebe):
   ```bash
   git init && git add . && git commit -m "Chess Tournament"
   git remote add origin <URL_DEL_REPOSITORIO>
   git push -u origin main
   ```
   `.env` está en `.gitignore`; usa los secretos de la plataforma para
   `DATABASE_URL`, `ADMIN_USERNAME` y `ADMIN_PASSWORD`.

2. **Opción A — Vercel (u otra plataforma con disco efímero):** la base SQLite
   en disco se reinicia con cada despliegue. Para datos persistentes, crea una
   base PostgreSQL (p. ej. Supabase) y:
   - En `prisma/schema.prisma` cambia `provider = "sqlite"` por `"postgresql"`.
   - Define `DATABASE_URL` con la cadena de conexión de Supabase.
   - Ejecuta `npx prisma db push` y `npm run seed` (con las variables de entorno
     de producción) para crear tablas y administrador.

3. **Opción B — VPS/servidor propio:** `npm run build && npm start` (puerto 3000)
   con un proxy inverso (nginx/Caddy). SQLite persiste en disco; añade copias de
   seguridad del archivo `prisma/chess.db` (o la ruta de `DATABASE_URL`).

4. Tras el primer arranque: cambiar la contraseña del administrador.

## Limitaciones conocidas

- Las variantes se conservan y muestran en crudo, pero **no se reproducen**
  en el tablero (según la especificación, inicialmente solo se reproduce la
  línea principal).
- El motor corre SOLO en el entorno administrativo (servidor Node.js con la
  base de datos): **GitHub Pages es estático y no ejecuta Stockfish ni la
  API** — el sitio público muestra los resultados ya calculados y guardados.
- La precisión estimada usa la fórmula win% (estilo Lichess) documentada;
  no reproduce el porcentaje exacto de Chess.com.
- El recuento de aperturas depende de los metadatos ECO/Opening del PGN o de la
  cumplimentación manual desde el panel.
- SQLite admite un administrador único (el flujo pensado para esta comunidad).

---

**Créditos**: piezas de ajedrez SVG del conjunto *cburnett* (Colin M.L. Burnett,
licencia CC-BY-SA, vía [lichess](https://github.com/lichess-org/lila)), con las
que se construyó este tablero. Diseño inspirado en el lenguaje visual de
[Chesserly](https://chesserly.blitzo.workers.dev/) (sin copiar código, marca ni
contenido).
