#!/usr/bin/env python3
"""Gebauten Ordner für Cloudflare Workers vorbereiten. Aufgerufen von tools/deploy.sh.

    python3 tools/cloudflare.py <env> <worker-name> <url> <gebauter-ordner> <wrangler.json>

  - legt _headers (Sicherheits-Header) und .assetsignore (keine versteckten Dateien) in den Ordner
  - schreibt die Konfiguration für wrangler. Sie enthält keine Geheimnisse.

Die Adresse entscheidet über die Domain: https://<name>.<konto>.workers.dev nimmt die kostenlose Adresse von
Cloudflare, alles andere wird als eigene Domain verbunden (die Domain muss dafür in Cloudflare aktiv sein).
"""
import json
import pathlib
import re
import shutil
import sys
import urllib.parse
import zlib

ROOT = pathlib.Path(__file__).resolve().parent.parent
COMPAT = "2026-12-01"


def wrangler_config(env, name, url, stage):
    if not re.fullmatch(r"[a-z0-9]([a-z0-9-]{0,61}[a-z0-9])?", name):
        sys.exit(f"✗ Ungültiger Worker-Name: {name!r} (erlaubt: a–z, 0–9, -)")
    u = urllib.parse.urlsplit(url)
    host = u.hostname or ""
    if u.scheme != "https" or "." not in host or u.port or u.path not in ("", "/"):
        sys.exit(f"✗ Für Cloudflare braucht die Umgebung {env} eine Adresse wie https://example.org in config/deploy.env (ist: {url!r})")
    own = not host.endswith(".workers.dev")
    return {
        "name": name,
        "main": str(ROOT / "cloudflare" / "worker.js"),
        "compatibility_date": COMPAT,
        "workers_dev": not own,
        "preview_urls": False,
        **({"routes": [{"pattern": host, "custom_domain": True}]} if own else {}),
        # Der Worker läuft nur für /api/*. Abrufe der Dateien zählen nicht ins Tageslimit.
        "assets": {"directory": str(stage), "binding": "ASSETS", "run_worker_first": ["/api/*"]},
        # Keine Protokolle: Sie enthielten IP-Adressen. Zum Suchen eines Fehlers: npx wrangler tail <name>
        "observability": {"enabled": False},
        # Je IP und Minute. Großzügig, weil sich ein Firmennetz oft eine Adresse teilt. Eigene Zählung je Worker.
        "ratelimits": [{"name": "TURN_LIMIT", "namespace_id": str((zlib.crc32(name.encode()) & 0x7FFFFFFF) or 1),
                        "simple": {"limit": 60, "period": 60}}],
        "vars": {"TURN_LABEL": env},
    }


def prepare(env, name, url, stage, target):
    cfg = wrangler_config(env, name, url, stage)
    shutil.copy2(ROOT / "cloudflare" / "_headers", stage / "_headers")
    (stage / ".assetsignore").write_text(".*\n", encoding="utf-8")  # .htaccess, Deploy-Marker …
    target.write_text(json.dumps(cfg, ensure_ascii=False, indent=1) + "\n", encoding="utf-8")


if __name__ == "__main__":
    if len(sys.argv) != 6:
        sys.exit(__doc__)
    prepare(*sys.argv[1:4], pathlib.Path(sys.argv[4]).resolve(), pathlib.Path(sys.argv[5]))
