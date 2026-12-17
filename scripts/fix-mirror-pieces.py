#!/usr/bin/env python3
"""Correcciones del espejo estático tras la primera verificación:
1. Rutas de piezas: "/pieces/ -> "/chess_tournament/pieces/ (HTML) y
   `/pieces/${ -> `/chess_tournament/pieces/${ (chunk JS), porque el <img>
   del tablero usa una ruta raíz sin basePath.
2. Copia los 12 SVG de piezas del proyecto al espejo.
3. Reubica el distintivo "Demo estática" junto al botón de Chesserly para
   no tapar el pie de la barra lateral.
"""
import glob
import shutil

MIRROR = "/tmp/mirror/chess_tournament"
PROJECT = "/home/z/my-project/chess-tournament"

BADGE_OLD = 'style="position:fixed;left:0.75rem;bottom:0.75rem;z-index:20;'
BADGE_NEW = 'style="position:fixed;right:4.75rem;bottom:1.75rem;z-index:20;pointer-events:none;'


def main() -> None:
    # 1. rutas de piezas en HTML
    n_html = 0
    for hf in glob.glob(MIRROR + "/**/*.html", recursive=True):
        with open(hf, encoding="utf-8") as f:
            c = f.read()
        if '"/pieces/' in c:
            c = c.replace('"/pieces/', '"/chess_tournament/pieces/')
            n_html += 1
        # 3. badge
        if BADGE_OLD in c:
            c = c.replace(BADGE_OLD, BADGE_NEW)
        with open(hf, "w", encoding="utf-8") as f:
            f.write(c)
    print(f"HTML corregidos: {n_html}")

    # 2. chunk JS (template literal)
    n_js = 0
    for jf in glob.glob(MIRROR + "/_next/static/chunks/*.js"):
        with open(jf, encoding="utf-8") as f:
            c = f.read()
        if "/pieces/${" in c:
            c = c.replace("/pieces/${", "/chess_tournament/pieces/${")
            n_js += 1
            with open(jf, "w", encoding="utf-8") as f:
                f.write(c)
    print(f"chunks JS corregidos: {n_js}")

    # copiar SVG de piezas
    import os
    dest = os.path.join(MIRROR, "pieces")
    os.makedirs(dest, exist_ok=True)
    for svg in glob.glob(PROJECT + "/public/pieces/*.svg"):
        shutil.copy(svg, dest)
    print("SVG copiados:", len(glob.glob(dest + "/*.svg")))


if __name__ == "__main__":
    main()
