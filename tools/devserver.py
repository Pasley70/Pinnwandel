#!/usr/bin/env python3
"""Statischer Dev-Server für Pinnwandel (nur für die Entwicklung, nicht für den Betrieb).

Liefert public/ aus, ohne Caching. /config.json kommt aus config/<umgebung>.json – so wie beim Ausspielen,
nur ohne Kopie. Was es in public/ nicht gibt, kommt aus config/public/ (eigene Seiten), falls vorhanden. Fehlt die Datei (oder --env none), antwortet /config.json mit 404 und die App nimmt
ihre Standardwerte (kein TURN).

    python3 tools/devserver.py                 # http://localhost:5173, config/dev.json
    python3 tools/devserver.py 8080 --env test # anderer Port, config/test.json
    python3 tools/devserver.py --env none      # ohne config.json testen
"""
import argparse
import http.server
import json
import pathlib
import sys

sys.path.insert(0, str(pathlib.Path(__file__).resolve().parent))
import build  # noqa: E402  (tools/build.py)
import legal  # noqa: E402  (tools/legal.py)

ROOT = pathlib.Path(__file__).resolve().parent.parent
PUBLIC = ROOT / "public"


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("port", nargs="?", type=int, default=5173)
    ap.add_argument("--env", default="dev", help="dev, test, prod oder none (Standard: dev)")
    ap.add_argument("--host", default="127.0.0.1", help="0.0.0.0 = auch im WLAN erreichbar (nur zum Testen mit anderen Geräten)")
    a = ap.parse_args()
    cfg_file = ROOT / "config" / f"{a.env}.json"

    class Handler(http.server.SimpleHTTPRequestHandler):
        def __init__(self, *args, **kw):
            super().__init__(*args, directory=str(PUBLIC), **kw)

        def translate_path(self, path):
            # Eigene Seiten (config/public/) wie beim Bauen: nur, was es in public/ nicht gibt
            p = pathlib.Path(super().translate_path(path))
            if not p.exists() and build.EXTRA.is_dir() and p.is_relative_to(PUBLIC):
                q = build.EXTRA / p.relative_to(PUBLIC)
                if q.exists():
                    return str(q)
            return str(p)

        def end_headers(self):
            self.send_header("Cache-Control", "no-store")
            self.send_header("X-Content-Type-Options", "nosniff")
            self.send_header("Referrer-Policy", "no-referrer")
            super().end_headers()

        def send_body(self, body, ctype):
            self.send_response(200)
            self.send_header("Content-Type", ctype)
            self.send_header("Content-Length", str(len(body)))
            self.end_headers()
            self.wfile.write(body)

        def do_GET(self):
            path = self.path.split("?")[0]
            if path.lstrip("/") in legal.PAGES:
                cfg = {} if a.env == "none" else legal.load_config(a.env)
                try:
                    return self.send_body(legal.render_file(path.lstrip("/"), cfg, a.env).encode(), "text/html; charset=utf-8")
                except ValueError as e:
                    return self.send_error(500, str(e))
            if path == "/config.json":
                if a.env == "none" or not cfg_file.is_file():
                    return self.send_error(404, "keine config.json")
                try:
                    data = json.loads(cfg_file.read_text(encoding="utf-8"))
                except ValueError as e:
                    return self.send_error(500, f"{cfg_file.name} ist kein gültiges JSON: {e}")
                version, commit = build.git_info()
                data = build.client_config(data, a.env, version or "dev", commit)  # wie beim Bauen: ohne operator
                return self.send_body(json.dumps(data, ensure_ascii=False).encode(), "application/json; charset=utf-8")
            super().do_GET()

        def log_message(self, *args):
            pass

    Handler.extensions_map.update({".md": "text/markdown; charset=utf-8", ".js": "text/javascript; charset=utf-8"})
    cfg = "ohne config.json" if a.env == "none" or not cfg_file.is_file() else f"config/{cfg_file.name}"
    print(f"Pinnwandel: http://localhost:{a.port}  ({cfg})", flush=True)
    http.server.ThreadingHTTPServer((a.host, a.port), Handler).serve_forever()


if __name__ == "__main__":
    main()
