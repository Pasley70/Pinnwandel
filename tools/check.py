#!/usr/bin/env python3
"""Prüfungen vor Commit und Ausspielen. Nur Python-Standardbibliothek; Node ist optional.

    python3 tools/check.py

Prüft:
  1. Keine Zugangsdaten in Dateien, die ins Git oder auf den Server gehen (TURN-Passwörter, API-Schlüssel),
     auch nicht in eigenen Seiten aus config/public/.
  2. Alle JSON-Dateien in config/ sind gültig.
  3. Jeder relative Import in public/js löst sich auf, jede Datei aus index.html ist da.
  4. JavaScript-Syntax (nur wenn Node installiert ist – in GitHub Actions immer).
  5. PeerJS in public/js/vendor hat die Prüfsumme aus dem README dort.
  6. Alte Namen (Retromat, Teamtisch) tauchen in public/ nicht mehr auf.
  7. Schriftfarben haben genug Kontrast (4,5 nach WCAG AA) auf den Flächen, auf denen sie stehen.
  8. Automatischer Durchlauf: Im Proberaum laufen eine Retro und eine Schätzung von Anfang bis Ende
     (tools/durchlauf.mjs, nur mit Node ab Version 20).
Beendet sich mit Code 1, wenn etwas nicht stimmt.
"""
import hashlib
import json
import pathlib
import re
import shutil
import subprocess
import sys
import tempfile

ROOT = pathlib.Path(__file__).resolve().parent.parent
PUBLIC = ROOT / "public"
errors, notes = [], []


def rel(p):
    return p.relative_to(ROOT).as_posix()


def shipped_files():
    """Was ins Git geht (getrackt oder neu, nicht ignoriert) – ohne Git: alles außer config/."""
    try:
        out = subprocess.run(["git", "ls-files", "-z", "--cached", "--others", "--exclude-standard"],
                             cwd=ROOT, capture_output=True, check=True).stdout.decode()
        files = [ROOT / f for f in out.split("\0") if f]
    except Exception:
        files = [p for p in ROOT.rglob("*") if p.is_file() and ".git" not in p.parts
                 and not (p.parts[len(ROOT.parts)] == "config" and p.name not in ("example.json", "deploy.example.env"))]
    # public/ und eigene Seiten (config/public/) gehen immer komplett auf den Server – auch Dateien, die Git ignoriert
    files += [p for p in PUBLIC.rglob("*") if p.is_file()]
    files += [p for p in (ROOT / "config" / "public").rglob("*") if p.is_file()]
    return sorted({p for p in files if p.is_file()})


# 1. Zugangsdaten
SECRET_PATTERNS = [
    (re.compile(r"""["']?credential["']?\s*:\s*["'](?![A-Z0-9-]*PASSWORT|geheim|\.\.\.)([^"']{6,})["']"""), "TURN-Passwort (credential)"),
    (re.compile(r"""apiKey=(?!DEIN)[A-Za-z0-9_-]{12,}"""), "API-Schlüssel in einer Adresse"),
    (re.compile(r"""["']?username["']?\s*:\s*["'][0-9a-f]{20,}["']"""), "TURN-Benutzer (Metered-Format)"),
    (re.compile(r"""TURN_KEY_(?:ID|SECRET)["']?\s*[:=]\s*["']?[A-Za-z0-9_-]{20,}"""), "Cloudflare-TURN-Schlüssel (gehört in wrangler secret put)"),
    (re.compile(r"""-----BEGIN [A-Z ]*PRIVATE KEY-----"""), "privater Schlüssel"),
]
SKIP_SECRET = {"tools/check.py"}
files = shipped_files()
for p in files:
    if rel(p) in SKIP_SECRET or p.suffix in (".png", ".jpg", ".ico", ".woff2") or p.name == "peerjs.min.js":
        continue
    try:
        text = p.read_text(encoding="utf-8")
    except (UnicodeDecodeError, OSError):
        continue
    for rx, what in SECRET_PATTERNS:
        for m in rx.finditer(text):
            line = text.count("\n", 0, m.start()) + 1
            errors.append(f"{rel(p)}:{line}: {what} – gehört in config/<umgebung>.json (nicht im Git)")
if (PUBLIC / "config.json").exists():
    errors.append("public/config.json liegt im Web-Ordner – sie entsteht nur beim Ausspielen. Bitte löschen, Werte nach config/<umgebung>.json.")

# 2. JSON
for p in sorted((ROOT / "config").glob("*.json")):
    try:
        data = json.loads(p.read_text(encoding="utf-8"))
        if not isinstance(data, dict):
            errors.append(f"{rel(p)}: muss ein Objekt {{ … }} sein")
        elif data.get("turnServers") and not all(isinstance(x, dict) and x.get("urls") for x in data["turnServers"]):
            errors.append(f"{rel(p)}: turnServers braucht je Eintrag \"urls\"")
    except ValueError as e:
        errors.append(f"{rel(p)}: kein gültiges JSON ({e})")

# 3. Importe und Verweise
IMPORT = re.compile(r"""(?:^|\s)(?:import|export)\s[^'"]*?from\s*['"](\.{1,2}/[^'"]+)['"]|import\(\s*['"](\.{1,2}/[^'"]+)['"]\s*\)|^\s*import\s*['"](\.{1,2}/[^'"]+)['"]""", re.M)
js_files = sorted(p for p in (PUBLIC / "js").rglob("*.js") if "vendor" not in p.parts)
for p in js_files:
    src = p.read_text(encoding="utf-8")
    for m in IMPORT.finditer(src):
        target = (p.parent / next(g for g in m.groups() if g)).resolve()
        if not target.is_file():
            errors.append(f"{rel(p)}: Import nicht gefunden: {next(g for g in m.groups() if g)}")
html = (PUBLIC / "index.html").read_text(encoding="utf-8")
for ref in re.findall(r"""(?:src|href)=["'](?!https?:|data:|#|mailto:)([^"']+)["']""", html):
    if not (PUBLIC / ref).is_file():
        errors.append(f"public/index.html: Datei fehlt: {ref}")
cfg_js = (PUBLIC / "js" / "config.js").read_text(encoding="utf-8")
for url in re.findall(r"""['"](js/vendor/[^'"]+)['"]""", cfg_js):
    if not (PUBLIC / url).is_file():
        errors.append(f"public/js/config.js: PEERJS_URL verweist auf fehlende Datei {url}")
# Skripte nur vom eigenen Server: Ein CDN liefert jedes Paket aus, auch das eines Angreifers.
csp = re.search(r"""Content-Security-Policy" content="([^"]*)\"""", html)
if not csp or [x.split() for x in csp[1].split(";") if x.split()[:1] == ["script-src"]] != [["script-src", "'self'"]]:
    errors.append("public/index.html: Die Sicherheitsrichtlinie muss Skripte auf den eigenen Server begrenzen (script-src 'self')")

# 3b. Impressum und Datenschutz: Vorlagen lassen sich erzeugen (keine unbekannten Felder/Bedingungen)
sys.path.insert(0, str(ROOT / "tools"))
import legal  # noqa: E402
example = json.loads((ROOT / "config" / "example.json").read_text(encoding="utf-8"))
for name in legal.PAGES:
    if not (PUBLIC / name).is_file():
        errors.append(f"public/{name} fehlt")
        continue
    for variant in (example, {**example, "operator": example.get("_operator_beispiel", {}), "turnServers": [{"urls": ["turn:x.example:443"]}]}):
        try:
            out = legal.render_file(name, variant, "check")
            if "{{" in out or "<!--if" in out:
                errors.append(f"public/{name}: Platzhalter bleiben nach dem Einsetzen übrig")
        except ValueError as e:
            errors.append(f"public/{name}: {e}")

# 3c. Bauen klappt so, wie es eine fremde Pipeline aufrufen würde (tools/build.py)
import build  # noqa: E402
with tempfile.TemporaryDirectory() as tmp:
    out = pathlib.Path(tmp) / "dist"
    try:
        extra = build.EXTRA if build.EXTRA.is_dir() else None  # eigene Seiten: überschreiben sie nichts?
        build.build("check", out, {**example, "operator": example.get("_operator_beispiel", {})}, "check", "", extra)
        shipped = json.loads((out / "config.json").read_text(encoding="utf-8"))
        if "operator" in shipped or any(k.startswith("_") for k in shipped):
            errors.append("tools/build.py: config.json enthält Kommentare oder Betreiber-Angaben")
        for f in ("index.html", "robots.txt", *legal.PAGES):
            if not (out / f).is_file():
                errors.append(f"tools/build.py: {f} fehlt im Ergebnis")
    except (SystemExit, OSError, ValueError) as e:
        errors.append(f"tools/build.py: {e}")

# 3d. Cloudflare: Konfiguration lässt sich erzeugen, die Sicherheits-Header sind dieselben wie in .htaccess
import cloudflare  # noqa: E402
cf = cloudflare.wrangler_config("check", "beispiel", "https://test.example.org", pathlib.Path("x"))
if cf["workers_dev"] or cf["routes"] != [{"pattern": "test.example.org", "custom_domain": True}]:
    errors.append("tools/cloudflare.py: eigene Domain wird nicht verbunden")
if "routes" in cloudflare.wrangler_config("check", "beispiel", "https://beispiel.konto.workers.dev", pathlib.Path("x")):
    errors.append("tools/cloudflare.py: workers.dev darf keine eigene Domain verbinden")
apache = dict(re.findall(r'Header always set ([\w-]+) "([^"]*)"', (PUBLIC / ".htaccess").read_text(encoding="utf-8")))
cf_headers = dict(re.findall(r"^  ([\w-]+): (.+)$", (ROOT / "cloudflare" / "_headers").read_text(encoding="utf-8").split("/config.json")[0], re.M))
if apache != cf_headers:
    errors.append("Sicherheits-Header in public/.htaccess und cloudflare/_headers unterscheiden sich: "
                  + ", ".join(sorted(k for k in {*apache, *cf_headers} if apache.get(k) != cf_headers.get(k))))
try:
    json.loads((ROOT / "cloudflare" / "wrangler-turn.example.json").read_text(encoding="utf-8"))
except ValueError as e:
    errors.append(f"cloudflare/wrangler-turn.example.json: kein gültiges JSON ({e})")

# 3e. Git-Hooks nicht aus einem Ordner des Repos laden (sonst wird jede neue Hook-Datei von selbst aktiv)
try:
    hp = subprocess.run(["git", "config", "--get", "core.hooksPath"], cwd=ROOT, capture_output=True, text=True, timeout=5).stdout.strip()
except Exception:
    hp = ""
if hp and (ROOT / hp).resolve().is_relative_to(ROOT) and not (ROOT / hp).resolve().is_relative_to(ROOT / ".git"):
    notes.append(f"core.hooksPath zeigt auf {hp} im Repo. Sicherer: git config --unset core.hooksPath && cp tools/hooks/pre-commit .git/hooks/")

# 4. Syntax (optional, mit Node)
node = shutil.which("node")
before_syntax = len(errors)
if node:
    with tempfile.TemporaryDirectory() as tmp:
        for p in [*js_files, ROOT / "cloudflare" / "worker.js"]:
            t = pathlib.Path(tmp) / (rel(p).replace("/", "__") + ".mjs")  # .mjs: immer als ES-Modul prüfen
            t.write_text(p.read_text(encoding="utf-8"), encoding="utf-8")
            r = subprocess.run([node, "--check", str(t)], capture_output=True, text=True)
            if r.returncode:
                msg = next((l for l in r.stderr.splitlines() if "Error" in l), r.stderr.strip()[:200])
                errors.append(f"{rel(p)}: Syntaxfehler – {msg}")
    syntax_ok = len(errors) == before_syntax
else:
    notes.append("Node nicht gefunden – JavaScript-Syntax nicht geprüft (in GitHub Actions läuft sie mit).")

# 5. Prüfsumme PeerJS
vendor_readme = (PUBLIC / "js" / "vendor" / "README.md").read_text(encoding="utf-8")
want = re.search(r"`([0-9a-f]{64})`", vendor_readme)
have = hashlib.sha256((PUBLIC / "js" / "vendor" / "peerjs.min.js").read_bytes()).hexdigest()
if not want or want.group(1) != have:
    errors.append(f"public/js/vendor/peerjs.min.js: Prüfsumme {have[:16]}… passt nicht zu public/js/vendor/README.md")

# 6. Alte Namen
OLD = re.compile(r"retromat|teamtisch", re.I)
for p in PUBLIC.rglob("*"):
    if not p.is_file() or p.suffix not in (".js", ".html", ".css", ".md") or p.name == "peerjs.min.js":
        continue
    for i, line in enumerate(p.read_text(encoding="utf-8").splitlines(), 1):
        if OLD.search(line) and not (p.name == "config.js" and ("Umzug" in line or "(retromat|teamtisch)" in line)):
            errors.append(f"{rel(p)}:{i}: alter Name – bitte Pinnwandel bzw. APP_NAME/NS aus config.js")

# 7. Kontrast: Farben aus app.css und die Farben der Personen (weiße Initialen darauf)
def luminance(h):
    c = [int(h[i:i + 2], 16) / 255 for i in (1, 3, 5)]
    c = [x / 12.92 if x <= .03928 else ((x + .055) / 1.055) ** 2.4 for x in c]
    return .2126 * c[0] + .7152 * c[1] + .0722 * c[2]


def contrast(a, b):
    a, b = sorted((luminance(a), luminance(b)), reverse=True)
    return (a + .05) / (b + .05)


css = (PUBLIC / "css" / "app.css").read_text(encoding="utf-8")
colors = dict(re.findall(r"--([\w-]+): (#[0-9A-Fa-f]{6})\b", css))
plain = ["surface", "surface-2", "bg", "mint", "rose", "sky", "sand", "lilac"]
pairs = [(ink, area) for ink in ("ink", "ink-2", "ink-3", "accent-ink", "ok") for area in plain]
pairs += [("accent-ink", "accent-soft")] + [(f"{t}-ink", a) for t in ("mint", "rose", "sky", "sand", "lilac") for a in (t, f"{t}-note")]
pairs += [("surface", x) for x in ("ink", "accent-ink", "ok")]  # weiße Schrift
for ink, area in pairs:
    if ink not in colors or area not in colors:
        errors.append(f"public/css/app.css: Farbe --{ink if ink not in colors else area} fehlt oder ist nicht als #RRGGBB angegeben")
    elif contrast(colors[ink], colors[area]) < 4.5:
        errors.append(f"public/css/app.css: --{ink} auf --{area} hat nur Kontrast {contrast(colors[ink], colors[area]):.1f}, nötig sind 4,5")
for c in re.findall(r"#[0-9A-Fa-f]{6}", re.search(r"COLORS = \[(.*?)\]", (PUBLIC / "js" / "host.js").read_text(encoding="utf-8"), re.S)[1]):
    if contrast(c, "#FFFFFF") < 4.5:
        errors.append(f"public/js/host.js: Weiße Initialen auf {c} haben nur Kontrast {contrast(c, '#FFFFFF'):.1f}, nötig sind 4,5")
for i, line in enumerate(css.splitlines(), 1):
    sel = line.split("{")[0].strip()
    if (re.search(r"(?<![-\w])color: var\(--accent\)", line) and not sel.endswith(".ic")) or (
            "background: var(--accent);" in line and re.search(r"(?<![-\w])color: #fff", line)):
        errors.append(f"public/css/app.css:{i}: --accent ist zu hell für Schrift, nimm --accent-ink")

# 8. Automatischer Durchlauf im Proberaum (optional, mit Node): Retro und Planning Poker von Anfang bis Ende
played = False
if node and not syntax_ok:
    notes.append("Durchlauf im Proberaum übersprungen – erst die Syntaxfehler beheben.")
elif node:
    try:
        r = subprocess.run([node, str(ROOT / "tools" / "durchlauf.mjs")], cwd=ROOT, capture_output=True,
                           text=True, encoding="utf-8", timeout=60)
        out = r.stdout.splitlines()
        notes += [l.removeprefix("Hinweis: ") for l in out if l.startswith("Hinweis: ")]
        if r.returncode:
            bad = [l.strip() for l in out if l.lstrip().startswith("✗") and not l.startswith("✗ Durchlauf")]
            bad = bad or [(r.stderr or r.stdout).strip()[-400:]]
            errors += [f"tools/durchlauf.mjs: {l.lstrip('✗ ')}" for l in bad]
        else:
            played = any(l.startswith("✓ Durchlauf") for l in out)
    except subprocess.TimeoutExpired:
        errors.append("tools/durchlauf.mjs: nach 60 s abgebrochen – hängt ein Schritt?")

for n in notes:
    print(f"Hinweis: {n}")
if errors:
    print(f"\n{len(errors)} Problem(e):")
    for e in errors:
        print(f"  ✗ {e}")
    sys.exit(1)
print(f"✓ Alles in Ordnung ({len(js_files)} JS-Dateien, {len(files)} Dateien auf Zugangsdaten geprüft"
      f"{', Proberaum durchgespielt' if played else ''}).")
