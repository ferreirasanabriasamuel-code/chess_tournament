#!/usr/bin/env bash
# ---------------------------------------------------------------------------
# Regenera por completo el sitio estático de GitHub Pages (rama gh-pages) a
# partir de la aplicación real en ejecución, con los datos reales del torneo.
#
# La compilación se hace con GITHUB_PAGES=true, de modo que Next.js integra
# el basePath /chess_tournament: el router cliente hidrata y navega
# correctamente bajo ese prefijo (sin esto, los botones del visor quedarían
# muertos en el sitio estático) y todos los enlaces ya salen con el prefijo.
#
# Pasos:
#   1. GITHUB_PAGES=true npm run build (producción con basePath)
#   2. arranca next start en 127.0.0.1:3111 con la base real (custom.db)
#   3. captura todas las URL públicas bajo /chess_tournament (scripts/
#      mirror-url-list.ts) con curl
#   4. copia los recursos estáticos (_next/static, piezas, favicon)
#   5. reescritura de seguridad de URL raíz-relativas (no-op si ya llevan
#      el prefijo) y limpieza de la consulta del favicon
#   6. post-proceso: prepare-pages-mirror.py, fix-mirror-pieces.py y
#      check-mirror-links.py
#   7. detiene el servidor
#
# Uso: ROOT=<raíz del repo> bash scripts/build-pages-mirror.sh
# ---------------------------------------------------------------------------
set -euo pipefail

# Raíz del repositorio (en CI: $GITHUB_WORKSPACE; en local: /home/z/my-project)
ROOT="${ROOT:-/home/z/my-project}"
PROJ=$ROOT/chess-tournament
SCRIPTS=$ROOT/scripts
OUT=/tmp/mirror/chess_tournament
PORT="${PORT:-3111}"
BASE=/chess_tournament
DB=$ROOT/db/custom.db

echo "== 0. Limpieza (conservando .git del espejo) =="
if [ -d "$OUT/.git" ]; then
  mv "$OUT/.git" /tmp/mirror-git-backup
fi
rm -rf "$OUT"
mkdir -p "$OUT"
if [ -d /tmp/mirror-git-backup ]; then
  mv /tmp/mirror-git-backup "$OUT/.git"
fi

echo "== 1. Compilación de producción (basePath /chess_tournament) =="
(cd "$PROJ" && GITHUB_PAGES=true NEXT_PUBLIC_BASE_PATH="$BASE" npm run build >/tmp/mirror-build.log 2>&1)
tail -2 /tmp/mirror-build.log

echo "== 2. Servidor temporal en 127.0.0.1:$PORT =="
pushd "$PROJ" >/dev/null
DATABASE_URL="file:$DB" GITHUB_PAGES=true NEXT_PUBLIC_BASE_PATH="$BASE" nohup "$PROJ/node_modules/.bin/next" start -H 127.0.0.1 -p $PORT \
  > /tmp/mirror-server.log 2>&1 &
SERVER_PID=$!
popd >/dev/null
trap 'kill $SERVER_PID 2>/dev/null || true' EXIT
for i in $(seq 1 40); do
  if curl -sf -o /dev/null "http://127.0.0.1:$PORT$BASE/"; then break; fi
  sleep 0.5
done
curl -sf -o /dev/null "http://127.0.0.1:$PORT$BASE/" || { echo "✗ El servidor no arrancó"; exit 1; }

echo "== 3. Captura de páginas (bajo $BASE) =="
(cd "$PROJ" && DATABASE_URL="file:$DB" MIRROR_BASE="$BASE" npx tsx scripts/mirror-url-list.ts) > /tmp/mirror-urls.tsv
while IFS=$'\t' read -r save url; do
  [ -z "$save" ] && continue
  mkdir -p "$OUT/$(dirname "$save")"
  code=$(curl -sL -o "$OUT/$save" -w '%{http_code}' "http://127.0.0.1:$PORT$url")
  # La ruta 404 es deliberada; el resto debe ser 200
  if [ "$code" != "200" ] && [ "$save" != "404.html" ]; then
    echo "  ✗ $url → HTTP $code"
    exit 1
  fi
done < /tmp/mirror-urls.tsv
echo "  páginas capturadas: $(wc -l < /tmp/mirror-urls.tsv)"

echo "== 4. Recursos estáticos =="
mkdir -p "$OUT/_next"
cp -r "$PROJ/.next/static" "$OUT/_next/static"
mkdir -p "$OUT/pieces"
cp "$PROJ"/public/pieces/*.svg "$OUT/pieces/"
# favicon: Next lo sirve desde src/app/favicon.ico bajo el basePath
curl -sf -o "$OUT/favicon.ico" "http://127.0.0.1:$PORT$BASE/favicon.ico" || { echo "✗ favicon no capturado"; exit 1; }

echo "== 5. Reescritura de seguridad de URL raíz-relativas → $BASE =="
# Con basePath integrado en el build todos los enlaces ya llevan el prefijo;
# esta pasada es una red de seguridad (la regex omite los que ya lo llevan).
python3 - "$OUT" "$BASE" <<'PYEOF'
import glob, re, sys

out, base = sys.argv[1], sys.argv[2]
# href|src="/algo"  →  href|src="/chess_tournament/algo"
# (se omiten //, #, data:, mailto:, y las que ya llevan el prefijo)
root_rel = re.compile(r'((?:href|src)=")/((?!/|#|chess_tournament)[^"#]*)(")')
fixed = 0
for hf in glob.glob(out + "/**/*.html", recursive=True):
    with open(hf, encoding="utf-8") as f:
        c = f.read()
    orig = c
    c = root_rel.sub(r"\1" + base + r"/\2\3", c)
    # favicon: quitar la consulta del enlace (el archivo real no la lleva)
    c = re.sub(r'(href="[^"]*favicon\.ico)\?[^"]*(")', r"\1\2", c)
    if c != orig:
        fixed += 1
        with open(hf, "w", encoding="utf-8") as f:
            f.write(c)
print(f"  html reescritos: {fixed}")
PYEOF

echo "== 6. Post-proceso del espejo =="
python3 "$SCRIPTS/prepare-pages-mirror.py"
ROOT="$ROOT" python3 "$SCRIPTS/fix-mirror-pieces.py"
python3 "$SCRIPTS/check-mirror-links.py"

echo "== 7. Detener servidor =="
kill $SERVER_PID 2>/dev/null || true
pkill -f "next start.*$PORT" 2>/dev/null || true
trap - EXIT

total=$(find "$OUT" -type f | wc -l)
echo "LISTO: $total archivos en $OUT"
