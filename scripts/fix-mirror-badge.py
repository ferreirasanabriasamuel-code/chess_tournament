#!/usr/bin/env python3
"""Sustituye el distintivo fijo "Demo estática" (que tapaba contenido al
hacer scroll) por: sufijo en <title> + nota al pie integrada en el flujo
de la página (imposible que tape nada)."""
import glob

MIRROR = "/tmp/mirror/chess_tournament"

OLD_BADGE_MARK = 'id="static-demo-badge"'
OLD_BADGE_DIV_START = '<div id="static-demo-badge"'
OLD_BADGE_DIV_END = ">Demo estática</div>"

FOOT_NOTE = (
    '<div style="margin:0 auto;padding:0.9rem 1rem 1.1rem;max-width:72rem;'
    'text-align:center;font-size:11px;line-height:1.5;color:#8a8578;'
    'font-family:ui-sans-serif,system-ui,sans-serif;border-top:1px solid rgba(255,255,255,0.06)">'
    "Demo estática para GitHub Pages · solo lectura con datos de ejemplo · "
    "la aplicación completa (panel de administración, importación de PGN y base de datos) "
    "se ejecuta con el servidor Node.js del repositorio</div>"
)


def main() -> None:
    fixed = 0
    for hf in sorted(glob.glob(MIRROR + "/**/*.html", recursive=True)):
        with open(hf, encoding="utf-8") as f:
            c = f.read()
        original = c
        # 1. quitar el distintivo fijo completo
        if OLD_BADGE_MARK in c:
            i = c.find(OLD_BADGE_DIV_START)
            j = c.find(OLD_BADGE_DIV_END, i)
            if i != -1 and j != -1:
                c = c[:i] + c[j + len(OLD_BADGE_DIV_END):]
        # 2. sufijo en <title>
        if "</title>" in c and "· Demo estática" not in c:
            c = c.replace("</title>", " · Demo estática</title>", 1)
        # 3. nota al pie en el flujo, antes del script de navegación dura
        if FOOT_NOTE not in c and "</body>" in c:
            c = c.replace("</body>", FOOT_NOTE + "\n</body>", 1)
        if c != original:
            fixed += 1
            with open(hf, "w", encoding="utf-8") as f:
                f.write(c)
    print(f"archivos actualizados: {fixed}")


if __name__ == "__main__":
    main()
