#!/usr/bin/env node
// ---------------------------------------------------------------------------
// Post-proceso del export estático para GitHub Pages.
//
//   node scripts/make-404-fallback.mjs <carpeta-out> <basePath>
//     p. ej.  node scripts/make-404-fallback.mjs out /chess_tournament
//
// Hace dos cosas:
//  1. Escribe .nojekyll (evita que Pages procese el sitio con Jekyll y
//     oculte carpetas como _next).
//  2. Convierte el 404.html generado por Next en un REDIRECCIONADOR de las
//     URL antiguas (rutas dinámicas del servidor) a las nuevas rutas por
//     query param, que es lo que sirve el sitio estático:
//       /partidas/123?ply=7   → /partidas/ver?id=123&ply=7
//       /torneos/5            → /torneos/ver?id=5
//       /categorias/C1A       → /categorias/ver?code=C1A
//       /enfrentamientos/1a-1b → /enfrentamientos/ver?slug=1a-1b
//     Cualquier otra ruta desconocida cae en la portada.
//
// GitHub Pages sirve 404.html ante cualquier ruta inexistente: ahí vive este
// redirector. Los enlaces internos de la app ya apuntan a las rutas nuevas.
// ---------------------------------------------------------------------------

import { existsSync, readFileSync, readdirSync, statSync, writeFileSync } from "node:fs";
import { join } from "node:path";

const outDir = process.argv[2];
const basePath = (process.argv[3] ?? "").replace(/\/+$/, "");

if (!outDir) {
  console.error("Uso: node scripts/make-404-fallback.mjs <carpeta-out> <basePath>");
  process.exit(1);
}

// ---------------------------------------------------------------------------
// Mapa de rutas generadas: todo *.html del export (sin 404.html ni _next/).
// Se incrusta en el redirector para canonizar URLs con barra final: GitHub
// Pages sirve /admin/login (→ admin/login.html) pero /admin/login/ buscaría
// admin/login/index.html (no existe en el export sin trailingSlash) y caería
// aquí. Así cualquier enlace con barra final aterriza en su página real.
// ---------------------------------------------------------------------------
function collectRoutes(dir, prefix = "") {
  const routes = [];
  for (const entry of readdirSync(dir)) {
    const full = join(dir, entry);
    if (statSync(full).isDirectory()) {
      if (entry === "_next" || entry === "pieces") continue;
      routes.push(...collectRoutes(full, `${prefix}/${entry}`));
    } else if (entry.endsWith(".html")) {
      const base = entry === "index.html" ? prefix : `${prefix}/${entry.slice(0, -5)}`;
      if (base !== "" && base !== "/404") routes.push(base);
    }
  }
  return routes;
}
const routes = existsSync(outDir) ? collectRoutes(outDir).sort() : [];

// 1) .nojekyll
writeFileSync(join(outDir, ".nojekyll"), "");

// 2) 404.html con el redirector de URL antiguas
const redirector = `
<!-- Redireccionador de URL antiguas (rutas dinámicas del servidor) a las
     rutas estáticas por query param. Generado por scripts/make-404-fallback.mjs -->
<script>
(function () {
  "use strict";
  var base = ${JSON.stringify(basePath)};
  var path = window.location.pathname;
  var routes = ${JSON.stringify(routes)};
  // Ruta relativa al basePath ("" si estamos en la raíz del sitio)
  var rel = base && path.indexOf(base + "/") === 0 ? path.slice(base.length) : path;

  // Nunca redirigir activos con extensión de archivo (js/css/png/…)
  if (/\\.[a-z0-9]{1,8}$/i.test(rel)) {
    document.documentElement.innerHTML = "<body style=\\"font:14px/1.5 system-ui;padding:40px;color:#c9c6bd;background:#10130B\\">Recurso no encontrado.</body>";
    return;
  }

  var params = new URLSearchParams(window.location.search);
  function go(target, extra) {
    var q = new URLSearchParams(extra || "");
    // Conservar los query params originales (p. ej. ?ply=7) sin pisar los nuevos
    for (var pair of params.entries()) if (!q.has(pair[0])) q.append(pair[0], pair[1]);
    var qs = q.toString();
    window.location.replace((base || "") + target + (qs ? "?" + qs : ""));
  }

  var m;
  // 1) Ruta conocida escrita con barra final: canonizar (/admin/login/ →
  //    /admin/login). GitHub Pages sirve foo.html en la ruta sin extensión
  //    pero NO foo/ sin index.html — esas peticiones llegan a este 404.
  var clean = rel.replace(/\\/+$/, "");
  if (clean !== rel && routes.indexOf(clean) !== -1) {
    go(clean);
  } else if (routes.indexOf(rel) !== -1) {
    // Salvavidas (GitHub Pages no debería 404 en la ruta canónica): pedir
    // el archivo .html directo rompe cualquier posible bucle.
    go(rel + ".html");
  } else if ((m = rel.match(/^\\/partidas\\/(\\d+)\\/?$/))) go("/partidas/ver", { id: m[1] });
  else if ((m = rel.match(/^\\/torneos\\/(\\d+)\\/?$/))) go("/torneos/ver", { id: m[1] });
  else if ((m = rel.match(/^\\/categorias\\/([A-Za-z0-9]+)\\/?$/))) go("/categorias/ver", { code: m[1] });
  else if ((m = rel.match(/^\\/enfrentamientos\\/([A-Za-z0-9-]+)\\/?$/))) go("/enfrentamientos/ver", { slug: m[1] });
  else go("/");
})();
</script>
`;

const notFoundPath = join(outDir, "404.html");
if (existsSync(notFoundPath)) {
  let html = readFileSync(notFoundPath, "utf8");
  if (html.includes("make-404-fallback")) {
    html = html.replace(/<!-- Redireccionador de URL antiguas[\s\S]*?<\/script>/, redirector.trim());
  } else {
    html = html.replace(/<\/body>/i, `${redirector}\n</body>`);
  }
  writeFileSync(notFoundPath, html);
} else {
  writeFileSync(
    notFoundPath,
    `<!DOCTYPE html>
<html lang="es">
<head>
<meta charset="utf-8">
<title>Página no encontrada</title>
<meta name="viewport" content="width=device-width, initial-scale=1">
</head>
<body>
${redirector}
<noscript><p>La página no existe. <a href="${basePath || "/"}/">Volver al inicio</a></p></noscript>
</body>
</html>
`
  );
}

console.log(`✓ .nojekyll y 404.html redireccionador escritos en ${outDir} (basePath: ${basePath || "(raíz)"})`);
