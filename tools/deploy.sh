#!/usr/bin/env bash
# Pinnwandel ausspielen – nach Test oder Produktion.
#
#   tools/deploy.sh test             # Test ausspielen
#   tools/deploy.sh prod             # Produktion (nur sauberer Stand auf main, fragt nach)
#   tools/deploy.sh test --dry-run   # nur zeigen, was sich ändern würde
#   tools/deploy.sh test --first     # erstes Mal in einen Ordner: lädt hoch, löscht nichts
#   tools/deploy.sh prod --yes       # ohne Rückfrage (z. B. aus einem Skript)
#
# Ziel ist ein Webspace (rsync, per SSH oder lokal) oder Cloudflare Workers ("cloudflare:<worker-name>").
# Bei Cloudflare gibt es kein --first: Jedes Ausspielen ist dort eine eigene Version (npx wrangler rollback).
#
# Ablauf: Prüfungen (tools/check.py) → bauen in einen Zwischenordner (tools/build.py: public/, config.json,
# Impressum, Datenschutz, robots.txt) → zum Ziel aus config/deploy.env → kurzer Abruf der Seite.
# Eigene Pipeline? Dann reicht tools/build.py, dieses Skript ist optional.
set -euo pipefail

ROOT="$(cd "$(dirname "$0")/.." && pwd)"
cd "$ROOT"
MARKER=".pinnwandel-deploy"

say()  { printf '%s\n' "$*"; }
die()  { printf '✗ %s\n' "$*" >&2; exit 1; }
usage() { sed -n '2,12p' "$0" | sed 's/^# \{0,1\}//'; exit 2; }

ENV="${1:-}"; [ $# -gt 0 ] && shift
case "$ENV" in test|prod) ;; *) usage ;; esac
DRY=0 FIRST=0 YES=0
for a in "$@"; do
  case "$a" in
    -n|--dry-run) DRY=1 ;;
    --first) FIRST=1 ;;
    -y|--yes) YES=1 ;;
    *) usage ;;
  esac
done

# --- Ziel ---
[ -f config/deploy.env ] || die "config/deploy.env fehlt. Vorlage kopieren: cp config/deploy.example.env config/deploy.env"
# shellcheck disable=SC1091
source config/deploy.env
if [ "$ENV" = prod ]; then TARGET="${DEPLOY_PROD:-}"; URL="${URL_PROD:-}"; else TARGET="${DEPLOY_TEST:-}"; URL="${URL_TEST:-}"; fi
[ -n "$TARGET" ] || die "Kein Ziel für $ENV in config/deploy.env"
case "$TARGET" in *example.com*) die "config/deploy.env enthält noch die Beispiel-Adresse für $ENV" ;; esac
CLOUDFLARE=""
case "$TARGET" in cloudflare:*) CLOUDFLARE="${TARGET#cloudflare:}" ;; esac
[ -n "$CLOUDFLARE" ] || case "$TARGET" in */) ;; *) die "Ziel muss mit / enden (sonst landet public/ als Unterordner): $TARGET" ;; esac
REMOTE=0; [ -n "$CLOUDFLARE" ] || case "${TARGET%%/*}" in *:*) REMOTE=1 ;; esac
SSH_OPTS=()
[ "$REMOTE" = 1 ] && SSH_OPTS=(-e "ssh -p ${SSH_PORT:-22} -o ConnectTimeout=15")

# wrangler ist das Werkzeug von Cloudflare. Feste Version, damit ein Ausspielen heute und morgen dasselbe tut.
WRANGLER=(npx --yes "wrangler@${WRANGLER_VERSION:-4.177.0}")
if [ -n "$CLOUDFLARE" ]; then
  [ "$FIRST" = 0 ] || die "--first gibt es bei Cloudflare nicht. Einfach: tools/deploy.sh $ENV"
  node -e 'const [a, b] = process.versions.node.split(".").map(Number); process.exit(a > 22 || (a === 22 && b >= 19) ? 0 : 1)' 2>/dev/null \
    || die "Für Cloudflare braucht es Node ab 22.19 (hier: $(node -v 2>/dev/null || echo keins))."
fi

# --- Prüfungen ---
python3 tools/check.py || die "Prüfungen fehlgeschlagen – nichts ausgespielt."

if git rev-parse --git-dir >/dev/null 2>&1 && git rev-parse HEAD >/dev/null 2>&1; then
  VERSION="$(git describe --tags --always --dirty)"
  COMMIT="$(git rev-parse --short HEAD)"
  BRANCH="$(git symbolic-ref --short -q HEAD || echo '(kein Branch)')"
  if [ "$ENV" = prod ]; then
    [ -z "$(git status --porcelain)" ] || die "Produktion nur aus einem sauberen Stand. Erst committen (git status)."
    [ "$BRANCH" = main ] || die "Produktion nur von main (gerade: $BRANCH)."
  fi
else
  [ "$ENV" = prod ] && die "Produktion nur aus einem Git-Repo mit mindestens einem Commit."
  VERSION="ohne-git"; COMMIT=""; BRANCH=""
fi

# --- Zwischenordner bauen (tools/build.py – lässt sich ohne deploy.sh auch aus jeder anderen Pipeline aufrufen) ---
WORK="$(mktemp -d)"; trap 'rm -rf "$WORK"' EXIT
STAGE="$WORK/seite"
python3 tools/build.py "$ENV" "$STAGE" --version "$VERSION" --commit "$COMMIT" || die "Bauen fehlgeschlagen – nichts ausgespielt."
printf '%s %s %s\n' "$VERSION" "$COMMIT" "$(date -u +%Y-%m-%dT%H:%M:%SZ)" > "$STAGE/$MARKER"

# --- Sicherheitsnetz: nur dort löschen, wo schon einmal Pinnwandel ausgespielt wurde ---
if [ -n "$CLOUDFLARE" ]; then
  python3 tools/cloudflare.py "$ENV" "$CLOUDFLARE" "$URL" "$STAGE" "$WORK/wrangler.json" || die "Nichts ausgespielt."
elif rsync ${SSH_OPTS[@]+"${SSH_OPTS[@]}"} --list-only "${TARGET}${MARKER}" >/dev/null 2>&1; then
  DELETE=(--delete)
elif [ "$FIRST" = 1 ]; then
  DELETE=()
  say "Erstes Ausspielen nach $TARGET – es wird nur hochgeladen, nichts gelöscht."
else
  die "Im Ziel liegt kein $MARKER. Ist $TARGET der richtige Ordner? Beim ersten Mal: tools/deploy.sh $ENV --first"
fi

say "Pinnwandel $VERSION → $ENV ($TARGET)"
if [ "$ENV" = prod ] && [ "$DRY" = 0 ] && [ "$YES" = 0 ]; then
  read -r -p "Produktion ausspielen? [j/N] " ok || ok=""
  case "$ok" in j|J|ja|Ja) ;; *) die "Abgebrochen." ;; esac
fi

if [ -n "$CLOUDFLARE" ]; then
  CF_FLAGS=(deploy --config "$WORK/wrangler.json" --message "$VERSION")
  [ "$DRY" = 1 ] && CF_FLAGS+=(--dry-run)
  "${WRANGLER[@]}" "${CF_FLAGS[@]}" || die "wrangler ist gescheitert (Meldung oben)."
else
FLAGS=(-rlptz --chmod=Du=rwx,Dgo=rx,Fu=rw,Fgo=r --exclude '.DS_Store' --itemize-changes)
[ "$DRY" = 1 ] && FLAGS+=(--dry-run)
rsync ${SSH_OPTS[@]+"${SSH_OPTS[@]}"} "${FLAGS[@]}" "${DELETE[@]+"${DELETE[@]}"}" "$STAGE/" "$TARGET"
fi

if [ "$DRY" = 1 ]; then say "Probelauf – nichts geändert."; exit 0; fi
mkdir -p config && printf '%s\t%s\t%s\t%s\n' "$(date '+%Y-%m-%d %H:%M')" "$ENV" "$VERSION" "$TARGET" >> config/deploy.log
say "✓ Übertragen nach $TARGET"

# --- Kurzer Abruf: kommt der neue Stand an? (Nur Hinweise – ein Fehler hier bricht nichts mehr ab.) ---
if [ -n "$URL" ]; then
  got="$(curl -fsS --max-time 10 "${URL%/}/config.json" 2>/dev/null | python3 -c 'import sys,json; print(json.load(sys.stdin)["build"]["version"])' 2>/dev/null || true)"
  if [ "$got" = "$VERSION" ]; then
    say "✓ $URL meldet $got"
    type="$(curl -fsSI --max-time 10 "${URL%/}/js/app.js" 2>/dev/null | tr -d '\r' | awk -F': ' 'tolower($1)=="content-type"{print $2}' || true)"
    case "$type" in *javascript*) ;; *) say "⚠ js/app.js kommt als „${type:-?}“ – ES-Module brauchen text/javascript (siehe public/.htaccess)";; esac
    # Zugangsdaten für den Umweg: kommen welche? Nur zählen, nie anzeigen.
    if [ -n "$CLOUDFLARE" ] && grep -q '"turnCredentialsUrl": "api/turn"' "$STAGE/config.json"; then
      if curl -fsS --max-time 10 -H 'Sec-Fetch-Site: same-origin' "${URL%/}/api/turn" 2>/dev/null | grep -q 'turns:'; then
        say "✓ TURN über Cloudflare liefert Zugangsdaten"
      else
        say "⚠ $URL/api/turn liefert keine Zugangsdaten – TURN_KEY_ID und TURN_KEY_SECRET gesetzt? (docs/BETRIEB.md, „TURN“)"
      fi
    fi
  else
    say "⚠ $URL meldet „${got:-nichts}“ statt $VERSION – Domain noch nicht verbunden, kein HTTPS, Cache oder falscher Ordner?"
  fi
fi
if [ "$ENV" = prod ] && ! git describe --tags --exact-match >/dev/null 2>&1; then
  say "Tipp: Diesen Stand als Version markieren, z. B.: git tag -a v1.2.3 -m 'Version 1.2.3' && git push origin v1.2.3"
fi
