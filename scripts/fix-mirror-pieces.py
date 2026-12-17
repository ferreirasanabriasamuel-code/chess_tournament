#!/usr/bin/env python3
"""Correcciones del espejo estático:
1. Rutas de piezas: /pieces/ -> /chess_tournament/pieces/ (HTML y chunks JS).
   Red de seguridad: con el build GITHUB_PAGES=true el tablero ya emite rutas
   con el basePath, así que normalmente no queda nada que corregir. El
   lookbehind negativo evita duplicar el prefijo en las rutas ya correctas.
2. Copia los 12 SVG de piezas del proyecto al espejo.
"""
import glob
import os
import re
import shutil

MIRROR = "/tmp/mirror/chess_tournament"
# El proyecto puede estar en cualquier raíz (local o CI): igual que
# build-pages-mirror.sh, la raíz se toma de ROOT.
PROJECT = os.path.join(os.environ.get("ROOT", "/home/z/my-project"), "chess-tournament")

# Solo reescribe /pieces/ cuando NO va precedido del prefijo
UNPREFIXED = re.compile(r"(?<!chess_tournament)/pieces/")


def main() -> None:
    # 1. rutas de piezas en HTML
    n_html = 0
    for hf in glob.glob(MIRROR + "/**/*.html", recursive=True):
        with open(hf, encoding="utf-8") as f:
            c = f.read()
        if UNPREFIXED.search(c):
            c = UNPREFIXED.sub("/chess_tournament/pieces/", c)
            n_html += 1
        with open(hf, "w", encoding="utf-8") as f:
            f.write(c)
    print(f"HTML corregidos: {n_html}")

    # 2. chunk JS (template literal)
    n_js = 0
    for jf in glob.glob(MIRROR + "/_next/static/chunks/*.js"):
        with open(jf, encoding="utf-8") as f:
            c = f.read()
        if UNPREFIXED.search(c):
            c = UNPREFIXED.sub("/chess_tournament/pieces/", c)
            n_js += 1
            with open(jf, "w", encoding="utf-8") as f:
                f.write(c)
    print(f"chunks JS corregidos: {n_js}")

    # copiar SVG de piezas
    dest = os.path.join(MIRROR, "pieces")
    os.makedirs(dest, exist_ok=True)
    for svg in glob.glob(PROJECT + "/public/pieces/*.svg"):
        shutil.copy(svg, dest)
    print("SVG copiados:", len(glob.glob(dest + "/*.svg")))


if __name__ == "__main__":
    main()
