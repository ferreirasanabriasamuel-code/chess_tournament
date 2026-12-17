#!/usr/bin/env python3
"""Post-proceso del espejo estático de Chess Tournament para GitHub Pages.

1. Mueve las páginas capturadas con query string (p. ej. partidas/7?ply=6.html)
   a rutas reales (partidas/7/ply-6.html) y reescribe todos los enlaces.
2. favicon.ico?hash.ico -> favicon.ico
3. Convierte cada X.html en X/index.html para que las URLs sin extensión
   funcionen en cualquier servidor estático (GitHub Pages incluido).
4. Inyecta un script de navegación dura (evita el router cliente de Next.js,
   que no funciona sin servidor) y un distintivo de "demo estática".
"""
import glob
import os
import re
import shutil

ROOT = "/tmp/mirror/chess_tournament"

NAV_SCRIPT = """<script>(function(){
  'use strict';
  function sameTargetLink(a){return a && a.getAttribute('href') && !a.getAttribute('href').startsWith('#') && a.target !== '_blank';}
  document.addEventListener('click', function(e){
    if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    var a = e.target && e.target.closest ? e.target.closest('a') : null;
    if (!sameTargetLink(a)) return;
    if (a.origin !== location.origin) return;
    if (a.href === location.href) { e.preventDefault(); return; }
    e.preventDefault(); e.stopImmediatePropagation();
    location.href = a.href;
  }, true);
})();</script>
<div id="static-demo-badge" style="position:fixed;left:0.75rem;bottom:0.75rem;z-index:20;padding:0.25rem 0.6rem;border-radius:9999px;background:rgba(23,19,10,0.85);border:1px solid #e2b436;color:#e2b436;font-size:11px;line-height:1.4;letter-spacing:0.02em;font-family:ui-sans-serif,system-ui,sans-serif" title="Instantánea de solo lectura para GitHub Pages. La aplicación completa (panel de administración, importación de PGN, filtros y base de datos) requiere el servidor Node.js del repositorio.">Demo estática</div>"""


def inject(html_path: str) -> None:
    with open(html_path, encoding="utf-8") as f:
        content = f.read()
    if "static-demo-badge" in content or "</body>" not in content:
        return
    idx = content.rfind("</body>")
    content = content[:idx] + NAV_SCRIPT + "\n" + content[idx:]
    with open(html_path, "w", encoding="utf-8") as f:
        f.write(content)


def main() -> None:
    # --- 1. archivos con query string --------------------------------------
    rewrites: list[tuple[str, str]] = []  # (subcadena URL vieja, nueva)
    for path in sorted(glob.glob(ROOT + "/**/*", recursive=True)):
        if not os.path.isfile(path) or "?" not in os.path.basename(path):
            continue
        rel = os.path.relpath(path, ROOT)
        m = re.match(r"^(.*)\?(.*)\.html$", rel)
        if not m:
            print("  eliminando (no html):", rel)
            os.remove(path)
            continue
        base_rel, query = m.group(1), m.group(2)
        if base_rel == "favicon.ico":
            os.rename(path, os.path.join(ROOT, "favicon.ico"))
            print("  favicon renombrado")
            continue
        slug = re.sub(r"[^A-Za-z0-9]+", "-", query).strip("-")
        new_rel = f"{base_rel}/{slug}.html"
        os.makedirs(os.path.dirname(os.path.join(ROOT, new_rel)), exist_ok=True)
        os.rename(path, os.path.join(ROOT, new_rel))
        rewrites.append((f"{base_rel}?{query}", f"{base_rel}/{slug}"))
        print(f"  {rel}  ->  {new_rel}")

    # --- 2. reescribir enlaces en todos los html ----------------------------
    html_files = sorted(glob.glob(ROOT + "/**/*.html", recursive=True))
    for hf in html_files:
        with open(hf, encoding="utf-8") as f:
            content = f.read()
        original = content
        for old, new in rewrites:
            content = content.replace(old, new)
        if content != original:
            with open(hf, "w", encoding="utf-8") as f:
                f.write(content)
            print("  enlaces reescritos en", os.path.relpath(hf, ROOT))

    # --- 3. X.html -> X/index.html ------------------------------------------
    for hf in sorted(glob.glob(ROOT + "/**/*.html", recursive=True)):
        if os.path.basename(hf) == "index.html":
            continue
        target_dir = hf[:-5]  # quitar .html
        if os.path.isdir(target_dir) and not os.path.exists(os.path.join(target_dir, "index.html")):
            os.rename(hf, os.path.join(target_dir, "index.html"))
        elif not os.path.isdir(target_dir):
            os.makedirs(target_dir)
            os.rename(hf, os.path.join(target_dir, "index.html"))
        else:
            shutil.copy(hf, os.path.join(target_dir, "index.html"))
            os.remove(hf)

    # --- 4. inyectar script + distintivo ------------------------------------
    for hf in sorted(glob.glob(ROOT + "/**/*.html", recursive=True)):
        inject(hf)

    total = sum(len(files) for _, _, files in os.walk(ROOT))
    print(f"LISTO: {total} archivos, {len(rewrites)} redirecciones query->ruta")


if __name__ == "__main__":
    main()
