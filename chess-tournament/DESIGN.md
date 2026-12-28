# DESIGN.md — Sistema visual de Chess Tournament

Identidad visual inspirada en el lenguaje de [Chesserly](https://chesserly.blitzo.workers.dev/)
(distribución, tono oscuro, superficies planas, acento verde, jerarquía sobria) con una
identidad propia: paleta cálida neutra, tipografía Inter + JetBrains Mono, e indicadores
de clasificación discretos diseñados para consulta prolongada de partidas.

Este documento es normativo: cualquier componente nuevo debe respetarlo.

---

## 1. Paleta de colores

Tema único: **oscuro** (no hay modo claro). La plataforma es un archivo de consulta;
el oscuro reduce fatiga visual en sesiones largas sobre tableros.

### Fondos y superficies

| Token (CSS var)    | Valor              | Uso                                                |
| ------------------- | ------------------ | -------------------------------------------------- |
| `--bg-0`           | `#111111`          | Fondo de página (área de contenido)                |
| `--bg-1`           | `#161616`          | Barra lateral de navegación (la más oscura visible)|
| `--bg-2`           | `#1B1B1A`          | Paneles y tarjetas                                |
| `--bg-3`           | `#232322`          | Superficies elevadas: chips, cabeceras, inputs     |
| `--bg-inset`       | `#0D0D0D`          | Pozos: listas de jugadas, código, tableros contorno|

### Texto

| Token        | Valor     | Uso                                        |
| ------------ | --------- | ------------------------------------------ |
| `--text-1`   | `#E8E6E1` | Texto principal (blanco cálido, no puro)   |
| `--text-2`   | `#9E9A93` | Texto secundario, descripciones            |
| `--text-3`   | `#85827C` | Texto atenuado, metadatos (≥4.5:1 sobre `--bg-0`/`--bg-2`, AA) |

### Bordes y separaciones

| Token          | Valor                      | Uso                              |
| -------------- | -------------------------- | -------------------------------- |
| `--line`       | `rgba(255,255,255,0.08)`   | Hairline entre elementos         |
| `--line-strong`| `rgba(255,255,255,0.14)`   | Bordes de inputs y botones       |

### Acentos

| Token           | Valor     | Uso                                                  |
| --------------- | --------- | ---------------------------------------------------- |
| `--accent`      | `#86B656` | Acción principal, enlaces activos, foco, marca       |
| `--accent-hi`   | `#9ACB68` | Hover del acento                                     |
| `--accent-dim`  | `rgba(134,182,86,0.15)` | Fondo suave de selección, fila activa    |
| `--amber`       | `#D9A521` | Uso mínimo: corona del campeón, avisos y el acceso flotante a Chesserly (§17) |
| `--danger`      | `#E5484D` | Eliminar, errores                                    |

### Colores de clasificación de jugadas (indicadores discretos)

Usados en las insignias de clasificación (fondo) y en el texto de etiqueta;
nunca para grandes áreas.

| Clasificación    | Valor     |
| ---------------- | --------- |
| Brillante        | `#26C6DA` |
| Gran jugada      | `#5C7CFA` |
| Mejor            | `#66BB6A` |
| Excelente        | `#8BC34A` |
| Buena            | `#AED581` |
| De libro         | `#A1887F` |
| Imprecisión      | `#D9B44A` |
| Error            | `#E8873B` |
| Fallo            | `#EF6C57` |
| Error garrafal   | `#E5484D` |
| Sin clasificar   | `--text-3`|

### Tablero

| Elemento           | Valor                          |
| ------------------ | ------------------------------ |
| Casillas claras    | `#C9C6BD` (gris cálido)        |
| Casillas oscuras   | `#61615C`                      |
| Última jugada      | `rgba(134,182,86,0.40)` sobre ambas casillas |
| Rey en jaque       | `rgba(229,72,77,0.45)`         |
| Coordenadas        | 11px, color contrastado según casilla |
| Piezas             | Set cburnett (SVG), sin sombras |

---

## 2. Tipografías

- **Inter** (variable, `next/font`): UI completa, títulos, tablas.
- **JetBrains Mono** (variable, `next/font`): notación de jugadas, evaluaciones,
  ECO, fechas ISO, cifras tabulares.

No se usan otras familias. No se usan serif decorativas ni fuentes de display.

## 3. Jerarquías tipográficas

| Nivel           | Fuente        | Tamaño/línea     | Peso | Notas                                  |
| --------------- | ------------- | ---------------- | ---- | -------------------------------------- |
| Título de página| Inter         | 24/32px          | 600  | Una por página                         |
| Subtítulo/sección| Inter        | 16/24px          | 600  |                                        |
| Título de tarjeta| Inter        | 15/22px          | 600  |                                        |
| Cuerpo          | Inter         | 14/22px          | 400  | Base de todo                           |
| Secundario      | Inter         | 13/20px          | 400  | `--text-2`                             |
| Etiqueta        | Inter         | 11/16px, mayúsculas, +0.06em | 600 | Contadores, cabeceras de tabla |
| Notación        | JetBrains Mono| 13.5/20px        | 500  | Números de jugada en `--text-3`        |

Regla: nunca más de dos niveles de tamaño consecutivos en el mismo bloque; el
tamaño no sustituye a la jerarquía semántica.

## 4. Espaciados

Escala de 4px: `4, 8, 12, 16, 24, 32, 48, 64`.

- Contenedor máximo de contenido: `1100px`, padding lateral 24px (16px en móvil).
- Entre secciones de una página: 32px.
- Entre tarjetas de una rejilla: 12px.
- Interior de tarjeta: 16px.
- La barra lateral tiene 232px en escritorio y desaparece bajo un menú en móvil.

## 5. Bordes y radios

| Radio      | Uso                                    |
| ---------- | -------------------------------------- |
| `6px`      | Miniaturas, badges pequeños            |
| `8px`      | Botones, inputs, chips, filas de lista |
| `10px`     | Tarjetas y paneles                     |
| `12px`     | Contenedor del tablero, opciones compactas, botón flotante |
| `16px`     | Bloques principales de la portada (§16) |

Bordes de 1px `--line` por defecto; `--line-strong` solo en controles interactivos.
**Sin sombras de caja** salvo: menú móvil desplegado y dropdowns
(`0 8px 24px rgba(0,0,0,0.4)`) y el botón flotante de Chesserly (§17,
`0 6px 18px rgba(0,0,0,0.35)`).

## 6. Botones

Tres variantes, altura 34px, padding 0 14px, radio 8px, fuente Inter 13.5px/600.

| Variante     | Reposo                             | Hover                              |
| ------------ | ---------------------------------- | ---------------------------------- |
| Primaria     | Fondo `--accent`, texto `#10130B`  | Fondo `--accent-hi`                |
| Secundaria   | Fondo `--bg-3`, borde `--line-strong`, texto `--text-1` | Borde `--accent`, texto blanco |
| Fantasma     | Transparente, texto `--text-2`     | Fondo `rgba(255,255,255,0.06)`, texto `--text-1` |
| Peligro      | Texto `--danger`, borde `rgba(229,72,77,0.4)` | Fondo `rgba(229,72,77,0.12)` |

- Foco visible: `outline: 2px solid var(--accent); outline-offset: 2px` (accesible).
- Estados deshabilitados: opacidad 0.45, `cursor: not-allowed`.
- Un botón primario por vista como máximo.

## 7. Tarjetas

- Fondo `--bg-2`, radio 10px, borde 1px `--line`, padding 16px.
- Sin sombras, sin hover elevado. Solo en elementos clicables: borde pasa a
  `rgba(134,182,86,0.5)` en hover.
- Contenido mínimo: título + un dato real. Nunca tarjetas vacías decorativas
  (si no hay datos, se muestra estado vacío, ver §13).
- Badge DEMO: chip ámbar `rgba(217,165,33,0.15)` texto `--amber` 10.5px/600.

## 8. Menús

- Navegación lateral (escritorio): fondo `--bg-1`, items de 36px con radio 8px,
  icono 16px + etiqueta 13.5px. Item activo: fondo `--bg-3` + texto blanco +
  barra izquierda 2px `--accent`.
- Menú móvil: botón hamburguesa arriba a la izquierda; panel desliza desde la
  izquierda con el mismo estilo, fondo `rgba(0,0,0,0.5)` de fondo al abrirse.
- Dropdowns (solo admin): fondo `--bg-3`, borde `--line-strong`, sombra suave.

## 9. Componentes de navegación

- **Barra lateral** con secciones agrupadas: Principal (Inicio, Partidas),
  Competición (Categorías, Enfrentamientos), Análisis (Jugadas brillantes,
  Errores, Aperturas). El enlace activo se marca por ruta.
- **Migas de pan** solo en niveles 3+ (p. ej. Categoría N° 2 → División A → Torneo).
- **Paginación** textual simple (‹ Anterior · Siguiente ›) en listas largas.
- Enlaces: color `--text-2`, hover `--accent` y subrayado sutil.

## 10. Tableros de ajedrez

- Contenedor `aspect-ratio: 1/1`, ancho `min(100%, 560px)` en la vista de partida.
- Coordenadas dentro de las casillas de borde (estilo Chesserly), tamaño 11px,
  color según contraste de casilla, sin barras externas.
- Piezas cburnett SVG (`/pieces/*.svg`) al 92% de la casilla, en una capa
  absoluta independiente de la rejilla (cada pieza ocupa 12.5% y se
  desplaza con `transform`).
- Resalte de última jugada: velo verde en casillas origen y destino.
- Rey en jaque: círculo rojo de gradiente radial que late (1.2s infinito),
  medido de Chesserly (`ct-check-pulse`), en lugar del velo plano.
- Barra de evaluación vertical a la derecha del tablero (28px) cuando la partida
  tiene evaluaciones: blanco abajo, negro arriba, proporción sigmoidea, valor
  numérico en píldora. Si no hay evaluaciones, no se muestra (nada decorativo).
- El tablero JAMÁS se recorta: en móvil ocupa `calc(100vw - 32px)` como máximo.

### 10.1 Animación de piezas (sistema medido de Chesserly)

El tablero anima reaccionando SOLO al FEN (única fuente de verdad): da igual
si el cambio llega del autoplay, del teclado, de un clic en el historial o de
los botones — nunca se duplica una animación. Valores extraídos del bundle de
[chesserly.blitzo.workers.dev](https://chesserly.blitzo.workers.dev/):

- **Deslizamiento**: `transition: transform` con duración POR DISTANCIA —
  `180ms × min(1.45, 0.8 + 0.09·√distancia)` → 160ms (1 casilla), 167ms
  (diagonal), 225ms (salto de caballo), 252ms (7 casillas); curva
  `cubic-bezier(.22,.7,.25,1)`.
- **Elevación** (`ct-lift`): durante el deslizamiento la pieza sube
  (translateY −6%, scale 1.07 al 38% del trayecto) y se asienta al llegar.
- **Captura**: la víctima se encoge a 55% y se desvanece (200ms, `ct-cap`);
  la capturadora aterriza con rebote squash & stretch (`ct-land`, misma
  duración que el deslizamiento).
- **Enroque**: rey y torre se deslizan a la vez, cada uno con su duración por
  distancia (así navega Chesserly; el retardo de 54ms de la torre solo existe
  en su modo de juego interactivo, no en el visor).
- **Promoción**: el peón se desliza y, 20ms después de aterrizar, cambia de
  tipo con un salto elástico (`ct-morph`, 360ms, overshoot a 1.16).
- **Navegación por diff**: al cambiar de posición, las piezas coincidentes
  por color+tipo se emparejan por distancia mínima y se deslizan; las piezas
  nuevas aparecen en cascada (`ct-spawn`, 320ms, 14ms de retardo por pieza);
  las que desaparecen se desvanecen como capturadas. La captura al paso no
  produce rebote (la víctima no ocupa la casilla destino), igual que el
  original.
- **Cascada inicial** (`initialSpawn`): el visor de partida reparte las piezas
  al cargar; los mini-tableros estáticos (tarjetas de jugadas destacadas) no
  animan.
- **Accesibilidad**: `prefers-reduced-motion` deja todo instantáneo.

## 11. Indicadores de evaluación (doble sistema, estilo Chess.com)

Conviven DOS sistemas independientes en la misma lista, sin confundirse:

**A) Anotación tradicional** — símbolo de texto (`!`, `?`, `!!`, `??`, `!?`, `?!`)
tal como figura en el PGN: pegado al SAN o en su equivalente NAG ($1–$6).
Va fuera del tramo truncable del SAN para que nunca se recorte. Color `--text-2`.

**B) Insignia de clasificación** — círculo «gelatina brillante» estilo Chesserly
(14px en lista/leyenda, 18px en panel): gradiente radial con foco de luz arriba
a la izquierda, reborde interior claro, sombra inferior interna y sombra
proyectada; la marca interior es blanca. «Brillante» es la excepción: superficie
plana con halo de color. Colores medidos del original. Iconografía propia, sin
emoji:

| Clasificación    | Marca dentro de la insignia      | Color Chesserly |
| ---------------- | -------------------------------- | --------------- |
| Brillante        | texto `!!`                       | `#03AEA7` (plana con halo) |
| Muy buena        | texto `!`                        | `#4C8CB5` |
| Mejor jugada     | icono ★ (trazo)                  | `#6AD13F` |
| Excelente        | icono 👍 pulgar (trazo)          | `#90BC36` |
| Buena            | icono ✓ (trazo)                  | `#8EAE83` |
| De libro         | icono de libro abierto (trazo)   | `#AD8760` |
| Imprecisión      | texto `?!`                       | `#F2BC43` |
| Error            | texto `?`                        | `#F38800` |
| Oportunidad perdida | icono ✕ (trazo)               | `#FF7769` |
| Error garrafal   | texto `??`                       | `#FF0000` |

- Sobre el tablero, la insignia de la jugada activa se ancla a la esquina
  superior derecha de la casilla destino: 50% del tamaño de la casilla,
  `translate(30%, −30%)`, sombra proyectada y pop de entrada de 240ms
  (`ct-badge-in`) — como en Chesserly.
- La insignia va ANTES del SAN (mismo ancho fijo: la lista queda alineada);
  la anotación va DESPUÉS del SAN; la evaluación numérica queda alineada a la
  derecha en mono `--text-2`.
- `title` y `aria-label` con la etiqueta y una explicación breve ("Brillante —
  Jugada excepcional, difícil de encontrar para la mayoría."); en móvil la
  insignia es visible sin romper la cuadrícula blancas/negras (14 px caben en
  la fila táctil de 29 px).
- Panel "Jugada actual": insignia de 18 px + etiqueta con su color, evaluación
  y comentario completo (sin las directivas `[%…]`), más el símbolo junto a la
  notación.
- Leyenda "Clasificaciones en esta partida" al pie del historial: insignia +
  etiqueta + recuento, solo con las clasificaciones realmente presentes.
- Si un movimiento no tiene clasificación, no hay insignia y el panel muestra
  "Sin clasificar" en `--text-3`. **Nunca se infiere ni se inventa**: las
  anotaciones del sistema A jamás generan insignias del sistema B.

### 11.1 Sonidos del tablero (síntesis original calibrada con Chesserly)

Seis sonidos sintetizados con Web Audio (`src/lib/chess-sounds.ts`), sin
archivos externos, calibrados sobre mediciones del original (frecuencias
fundamentales, parciales y duraciones audibles):

| Sonido         | Diseño                                                        |
| -------------- | ------------------------------------------------------------- |
| Movimiento     | golpe seco ~170 Hz (parcial 255 Hz), ~100 ms                  |
| Captura        | golpe más grave (~141 Hz + parcial 193 Hz + ráfaga de ruido)  |
| Enroque        | dos golpes (~151 y ~194 Hz) separados 108 ms                  |
| Promoción      | golpe + arpegio ascendente Do5–Mi5–Sol5                       |
| Jaque          | golpe + campana en La5 (880 Hz + octava), decaimiento largo  |
| Jaque mate     | arpegio descendente Sol5–Mi5–Do5, lento                       |

- Prioridad del sonido primario: captura > enroque > promoción > movimiento
  (misma lógica que Chesserly); el jaque (no mate) superpone su campana
  120 ms después y el mate su arpegio 250 ms después.
- Avanzar de una en una suena la jugada concreta; retroceder o saltar
  (inicio/fin/historial) suena el golpe simple — igual que el original.
- Ganancia maestra 0.6. El control de sonidos existente (botón +
  `localStorage`) sigue mandando; la primera posición cargada nunca suena.
- Todos los osciladores se auto-detienen: la navegación rápida no acumula
  nodos. El teclado usa el ritmo de Chesserly: mínimo 90 ms entre pasos y
  auto-repetición propia de 110 ms tras 200 ms de tecla mantenida.

## 12. Tablas y estadísticas

- Tablas: cabecera con etiquetas mayúsculas 11px `--text-2`, filas de 40px,
  separadores 1px `--line`, sin zebra. Cifras en JetBrains Mono.
- Contadores de enfrentamientos: tres cifras grandes (mono 22px) con etiqueta
  debajo — victorias A / empates / victorias B — calculadas SIEMPRE desde los
  resultados registrados, nunca desde conteos de partidas.
- Estadísticas de aperturas: tabla ECO | Apertura | Partidas | % Blancas/Negras/Tablas.
- Listas responsivas: en móvil la tabla se convierte en filas apiladas con
  etiquetas (no scroll horizontal de página).

## 13. Estados de carga, error y ausencia de información

- **Carga**: skeletons de `--bg-3` con pulso suave (opacity 0.5→1, 1.2s), nunca spinners.
- **Vacío**: icono de pieza de ajedrez en `--text-3` (SVG de peón, 40px) + un
  texto explicativo + (si aplica) enlace a la acción que llena el contenido.
  Ejemplo: "Aún no hay partidas en esta división".
- **Error**: caja con borde `rgba(229,72,77,0.4)`, fondo `rgba(229,72,77,0.08)`,
  icono y mensaje concreto. En formularios, el error va bajo el campo.
- **Aviso**: mismo patrón en ámbar.
- Nunca se dejan secciones en blanco sin explicación.

## 14. Adaptación móvil

Puntos de corte: 640px (móvil), 1024px (tablet), resto escritorio.

- **≤1024px**: la barra lateral se oculta; barra superior fija con logo +
  hamburguesa. El visor de partida pasa de 2 columnas a 1.
- **≤640px**: tablero `calc(100vw - 32px)`; controles del reproductor en fila
  fija bajo el tablero con botones de 44px táctiles; historial de jugadas con
  scroll horizontal de una línea + panel desplegable; tablas convertidas en
  listas; paddings de 16px; tipografía de cuerpo nunca por debajo de 13px.
- **Portada en móvil**: los dos bloques principales se apilan verticalmente
  conservando su altura mínima de 200px y su composición; las opciones
  compactas forman una rejilla 2×2 cómoda de pulsar con los dedos.
- **Botón flotante de Chesserly**: visible también en móvil; cuadrado de 48px
  (tamaño táctil cómodo); respeta `env(safe-area-inset-bottom)` (ver §17).
- Objetivo cero desbordamiento horizontal (`overflow-x: hidden` solo como
  red de seguridad, no como solución).

---

## 15. Encabezado e identidad de marca

El nombre y el tablero del logotipo funcionan como una única identidad gráfica,
centrada.

- **Escritorio (barra lateral, 232px)**: la cabecera (altura 56px) centra el
  conjunto tablero + «Chess Tournament». Tablero de 28px, título en una sola
  línea, Inter 14.5px/600, separación 10px, `white-space: nowrap`.
- **Móvil (barra superior fija, 56px)**: botón de menú a la izquierda, acceso
  administrativo a la derecha y el conjunto logo + título **centrado
  absolutamente** (`left: 50%; translate-x(-50%)`), de modo que permanece
  centrado con independencia del ancho de los elementos laterales. Tablero de
  26px, título 14px/600.
- El símbolo (tablero 2×2 de casillas cálidas con esquinas suaves) no se
  rediseña: solo se ajusta su presencia a 26–28px.
- El título nunca se parte en dos líneas ni se reduce por falta de espacio.

## 16. Portada

Jerarquía en tres niveles, de mayor a menor protagonismo:

1. **Dos bloques principales** (`PortalCard`, componente `ui.tsx`): son las
   puertas de entrada de la plataforma — *Torneos por categoría* y
   *Enfrentamientos entre divisiones*.
   - Rejilla de 2 columnas en escritorio (≥768px), apilada en móvil; misma
     altura por fila (grid stretch), proporciones similares entre ambos.
   - Altura mínima 200px (240px en escritorio), padding 24px, radio 16px,
     fondo `--bg-2`, borde 1px `--line`.
   - Anatomía: icono de 22px dentro de un contenedor de 44px (borde
     `--line-strong`, fondo `--bg-3`, radio 12px); título Inter 19px/600;
     descripción breve de una o dos líneas en 13.5px `--text-2`; al pie,
     «Explorar» (12.5px `--text-3`) a la izquierda y flecha → (16px
     `--accent`) a la derecha.
   - **Toda la superficie es clicable** (es un `Link`). Hover: borde pasa a
     `rgba(134,182,86,0.6)`, icono a `--accent`, flecha se desplaza 2px a la
     derecha. Focus visible con el outline estándar.
2. **Opciones secundarias compactas** (`CompactLink`): Partidas, Brillantes,
   Errores y Aperturas. Altura 58px, radio 12px, icono 16px `--text-3`,
   etiqueta 13.5px/500, metadato opcional en mono 12px, chevron a la derecha.
   Rejilla de 2 columnas en móvil y 4 en escritorio, separación 10px. Las tres
   opciones de jugadas destacadas comparten el mismo tratamiento visual
   (familia reconocible) con accesos independientes.
3. **Estadísticas** reales de la base de datos, con protagonismo reducido:
   franja en línea (radio 10px, borde `--line`, fondo `--bg-2` al 60%),
   cifras en mono 16px `--text-2` con etiqueta 11px mayúsculas `--text-3`.
   Nunca compiten con los bloques principales y nunca se inventan cifras.

Jerarquía de textos de la portada: título de página breve, sin subtítulo
explicativo; las descripciones de los bloques no repiten el título ni
explican lo obvio.

## 17. Botón flotante de Chesserly

Acceso rápido a la herramienta externa de análisis. **Únicamente enlaza a
`https://chesserly.blitzo.workers.dev/`**: no envía partidas ni existe
integración entre ambas plataformas (el `aria-label` lo deja claro).

- **Posición**: fija, esquina inferior derecha. `bottom: calc(1rem +
  env(safe-area-inset-bottom))`, `right: 1rem`.
- **Aspecto**: cuadrado 48×48 con esquinas redondeadas (radio 12px), fondo
  `--amber` (`#D9A521`), icono de caballo de ajedrez de 26px (trazo 2,
  estilo de línea, mismo icono que el acceso a «Aperturas»), centrado y sin
  texto visible. Sombra discreta `0 6px 18px rgba(0,0,0,0.35)`.
  Hover `#E2B436`; presión `#C99720` con `scale(0.95)` (transición 150ms).
  El ámbar se reserva a este botón y detalles puntuales (corona, avisos).
- **Accesibilidad**: al no haber texto visible, el `aria-label`
  («Abrir Chesserly…») y el `title` describen la acción; foco visible con el
  outline estándar.
- **Comportamiento**: `target="_blank"` + `rel="noopener noreferrer"`, abre
  siempre en pestaña nueva.
- **Visibilidad**: en todas las páginas públicas; oculto dentro del panel
  administrativo para no estorbar sus formularios.
- **Reglas antisolapamiento**:
  - Z-index 20: queda por debajo de la barra superior (40) y del menú móvil
    desplegado (30), de modo que nunca flota sobre ellos.
  - El contenedor de página reserva ~96px inferiores de modo que el último
    contenido nunca quede cubierto al hacer scroll hasta el final.
  - En pantallas ≥1244px el botón cae en el margen del contenedor de 1100px;
    por debajo, solo puede solaparse con el espacio reservado, nunca con
    controles interactivos.
  - Respeto al área segura de iOS (safe-area-inset-bottom).

---

## Qué se evita (registro de decisiones)

- Gradientes decorativos, glassmorphism, sombras grandes.
- Tarjetas sin datos reales, secciones "próximamente".
- Animaciones de entrada escalonadas, parallax, cuenta atrás.
- Emojis como iconos (solo SVG).
- Colores de clasificación saturados en grandes áreas.
- Modo claro (no aporta al caso de uso y duplica el mantenimiento).
