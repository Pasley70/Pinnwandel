#!/usr/bin/env bash
# Pinnwandel ausspielen – nach Test oder Produktion.
#
#   tools/deploy.sh test             # Test ausspielen
#   tools/deploy.sh prod             # Produktion (nur sauberer Stand auf main, fragt nach)
#   tools/deploy.sh test --dry-run   # nur zeigen, was sich ändern würde
#   tools/deploy.sh test --first     # erstes Mal in einen Ordner: lädt hoch, löscht nichts
#   tools/deploy.sh prod --yes       # ohne Rückfrage (z. B. aus einem Skript)
#
# Ablauf: Prüfungen (tools/check.py) → public/ in einen Zwischenordner kopieren → config/<umgebung>.json
# als config.json dazulegen, mit Version und Commit → per rsync zum Ziel aus config/deploy.env →
# kurzer Abruf der Seite, ob der neue Stand ankommt.
set -euo pipefail

ROOT="$(cd "$(dirname "$0")/.." && pwd)"
cd "$ROOT"
MARKER=".pinnwandel-deploy"

say()  { printf '%s\n' "$*"; }
die()  { printf '✗ %s\n' "$*" >&2; exit 1; }
usage() { sed -n '2,9p' "$0" | sed 's/^# \{0,1\}//'; exit 2; }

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
case "$TARGET" in */) ;; *) die "Ziel muss mit / enden (sonst landet public/ als Unterordner): $TARGET" ;; esac
REMOTE=0; case "${TARGET%%/*}" in *:*) REMOTE=1 ;; esac
SSH_OPTS=()
[ "$REMOTE" = 1 ] && SSH_OPTS=(-e "ssh -p ${SSH_PORT:-22} -o ConnectTimeout=15")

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

# --- Zwischenordner bauen ---
STAGE="$(mktemp -d)"; trap 'rm -rf "$STAGE"' EXIT
rsync -a --exclude '.DS_Store' --exclude 'config.json' public/ "$STAGE/"
CFG="config/$ENV.json"
[ -f "$CFG" ] || say "Hinweis: $CFG fehlt – Pinnwandel läuft dort mit Standardwerten (ohne TURN)."
python3 - "$CFG" "$ENV" "$VERSION" "$COMMIT" > "$STAGE/config.json" <<'PY'
import json, pathlib, sys, datetime
cfg, env, version, commit = sys.argv[1:5]
p = pathlib.Path(cfg)
data = json.loads(p.read_text(encoding="utf-8")) if p.is_file() else {}
data = {k: v for k, v in data.items() if not k.startswith("_") and k != "operator"}  # Kommentare und Betreiber-Angaben nicht in config.json
data["env"] = env
data["build"] = {"version": version, "commit": commit, "date": datetime.date.today().isoformat(), "env": env}
print(json.dumps(data, ensure_ascii=False, indent=1))
PY
printf '%s %s %s\n' "$VERSION" "$COMMIT" "$(date -u +%Y-%m-%dT%H:%M:%SZ)" > "$STAGE/$MARKER"

# Impressum und Datenschutz mit den Betreiber-Angaben aus config/<umgebung>.json füllen
if ! python3 tools/legal.py check "$ENV" >/dev/null; then
  [ "$ENV" = prod ] && { python3 tools/legal.py check "$ENV" >&2 || true; die "Ohne vollständiges Impressum geht nichts nach Produktion."; }
  say "Hinweis: Betreiber-Angaben in $CFG unvollständig – Impressum und Datenschutz zeigen Lücken (python3 tools/legal.py check $ENV)."
fi
python3 tools/legal.py render "$ENV" "$STAGE" || die "Impressum/Datenschutz ließen sich nicht erzeugen."

# Suchmaschinen: Produktion ja, Test nein
if [ "$ENV" = prod ]; then printf 'User-agent: *\nAllow: /\n' > "$STAGE/robots.txt"; else printf 'User-agent: *\nDisallow: /\n' > "$STAGE/robots.txt"; fi

# --- Sicherheitsnetz: nur dort löschen, wo schon einmal Pinnwandel ausgespielt wurde ---
if rsync ${SSH_OPTS[@]+"${SSH_OPTS[@]}"} --list-only "${TARGET}${MARKER}" >/dev/null 2>&1; then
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

FLAGS=(-rlptz --chmod=Du=rwx,Dgo=rx,Fu=rw,Fgo=r --exclude '.DS_Store' --itemize-changes)
[ "$DRY" = 1 ] && FLAGS+=(--dry-run)
rsync ${SSH_OPTS[@]+"${SSH_OPTS[@]}"} "${FLAGS[@]}" "${DELETE[@]+"${DELETE[@]}"}" "$STAGE/" "$TARGET"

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
  else
    say "⚠ $URL meldet „${got:-nichts}“ statt $VERSION – Domain noch nicht verbunden, kein HTTPS, Cache oder falscher Ordner?"
  fi
fi
if [ "$ENV" = prod ] && ! git describe --tags --exact-match >/dev/null 2>&1; then
  say "Tipp: Diesen Stand als Version markieren, z. B.: git tag -a v0.9.0 -m 'Version 0.9.0' && git push --tags"
fi
