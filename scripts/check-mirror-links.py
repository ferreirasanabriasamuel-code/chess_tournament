#!/usr/bin/env python3
"""Verificación de enlaces internos del espejo: cada href="/chess_tournament/..."
debe resolver a un archivo existente (dir/index.html o asset). También crea
.nojekyll para que GitHub Pages no ignore el directorio _next/ (Jekyll)."""
import glob
import os
import re
import urllib.parse

MIRROR = "/tmp/mirror/chess_tournament"

open(os.path.join(MIRROR, ".nojekyll"), "w").write("")

internal = re.compile(r'href="(/chess_tournament/[^"]#]*)"?')
missing: dict[str, set] = {}
checked: set[str] = set()


def resolves(url_path: str) -> bool:
    p = url_path[len("/chess_tournament/"):]
    p = urllib.parse.unquote(p)
    if not p:
        return True
    if os.path.isfile(os.path.join(MIRROR, p)):
        return True
    if os.path.isfile(os.path.join(MIRROR, p, "index.html")):
        return True
    return False


for hf in glob.glob(MIRROR + "/**/*.html", recursive=True):
    with open(hf, encoding="utf-8") as f:
        c = f.read()
    for m in internal.finditer(c):
        href = m.group(1)
        if href in checked:
            continue
        checked.add(href)
        if not resolves(href):
            missing.setdefault(href, set()).add(os.path.relpath(hf, MIRROR))

print(f"enlaces internos únicos comprobados: {len(checked)}")
if missing:
    print("ENLACES ROTOS:")
    for href, srcs in sorted(missing.items()):
        print(f"  {href}  <- {', '.join(sorted(srcs)[:3])}")
    raise SystemExit(1)
print("TODOS LOS ENLACES RESUELVEN ✓")
