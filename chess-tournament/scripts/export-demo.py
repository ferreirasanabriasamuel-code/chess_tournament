#!/usr/bin/env python3
"""Crea una instantánea HTML navegable de la demo ejecutándose en Next.js."""
from html.parser import HTMLParser
from pathlib import Path
from urllib.parse import urljoin, urlsplit, unquote
from urllib.request import Request, urlopen
import os
import re
import shutil
import sys

BASE_URL = os.environ.get("DEMO_BASE_URL", "http://127.0.0.1:3000/chess_tournament/")
BASE = urlsplit(BASE_URL)
BASE_PATH = BASE.path.rstrip("/")
OUT = Path("site")
MAX_PAGES = 1500
TIMEOUT = 30
seen = set()
queue = [BASE_PATH + "/"]
asset_pattern = re.compile(r"url\((?:['\"]?)(.*?)(?:['\"]?)\)", re.IGNORECASE)

class Links(HTMLParser):
    def __init__(self):
        super().__init__()
        self.values = []
    def handle_starttag(self, tag, attrs):
        attrs = dict(attrs)
        for key in ("href", "src", "poster"):
            value = attrs.get(key)
            if value:
                self.values.append(value)

def local_url(raw, current):
    if not raw or raw.startswith(("data:", "mailto:", "tel:", "javascript:")):
        return None
    absolute = urljoin(current, raw)
    p = urlsplit(absolute)
    if p.netloc != BASE.netloc or p.scheme not in ("http", "https"):
        return None
    path = unquote(p.path)
    if path != BASE_PATH and not path.startswith(BASE_PATH + "/"):
        return None
    relative = path[len(BASE_PATH):].lstrip("/")
    if relative == "admin" or relative.startswith(("admin/", "api/")):
        return None
    # Evita parámetros RSC y fragmentos: cada ruta se captura como HTML normal.
    normalized = BASE_PATH + ("/" + relative if relative else "/")
    return normalized

def destination(path):
    relative = path[len(BASE_PATH):].lstrip("/")
    if not relative:
        return OUT / "index.html"
    target = OUT / relative
    if not Path(relative).suffix:
        return target / "index.html"
    return target

if OUT.exists():
    shutil.rmtree(OUT)
OUT.mkdir(parents=True)

while queue and len(seen) < MAX_PAGES:
    path = queue.pop(0)
    if path in seen:
        continue
    seen.add(path)
    url = BASE.scheme + "://" + BASE.netloc + path
    try:
        req = Request(url, headers={"User-Agent": "ChessTournament-DemoExporter/1.0"})
        with urlopen(req, timeout=TIMEOUT) as response:
            content = response.read()
            content_type = response.headers.get("Content-Type", "")
    except Exception as exc:
        print(f"ERROR al capturar {url}: {exc}", file=sys.stderr)
        raise

    target = destination(path)
    target.parent.mkdir(parents=True, exist_ok=True)
    target.write_bytes(content)

    text = None
    if "text/html" in content_type:
        text = content.decode("utf-8", errors="replace")
        parser = Links()
        parser.feed(text)
        for raw in parser.values:
            found = local_url(raw, url)
            if found and found not in seen:
                queue.append(found)
    elif "text/css" in content_type or path.endswith(".css"):
        text = content.decode("utf-8", errors="replace")
        for raw in asset_pattern.findall(text):
            found = local_url(raw.strip(), url)
            if found and found not in seen:
                queue.append(found)

    print(f"OK {path}")

if queue:
    raise SystemExit(f"Se alcanzó el límite de {MAX_PAGES} recursos; quedan {len(queue)} pendientes.")

# GitHub Pages debe omitir el procesamiento Jekyll.
(OUT / ".nojekyll").write_text("", encoding="utf-8")
print(f"Instantánea creada: {len(seen)} recursos en {OUT}/")
