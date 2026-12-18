#!/usr/bin/env python3
"""Pinnwandel bauen: public/ + Konfiguration → ein Ordner, der so auf den Webserver kann.

Für tools/deploy.sh und für jede andere Pipeline (GitHub Actions, GitLab CI, Jenkins, Skript …):

    python3 tools/build.py prod dist/                          # mit config/prod.json
    python3 tools/build.py prod dist/ --config /pfad/prod.json # Konfiguration von woanders, z. B. aus einem CI-Secret
    python3 tools/build.py test dist/ --version v1.2.3         # Version selbst setzen (sonst aus git describe)

Danach den Inhalt von dist/ auf den Webserver bringen – womit auch immer.

Was passiert:
  - public/ wird kopiert (ohne .DS_Store und ohne eine eventuell liegengebliebene config.json).
  - config.json entsteht aus der Konfiguration: ohne "_"-Kommentare und ohne "operator", mit env und build.
  - impressum.html und datenschutz.html werden mit den Angaben aus "operator" gefüllt.
    Bei prod bricht der Build ab, solange Pflichtangaben fehlen.
  - robots.txt: prod lässt Suchmaschinen zu, jede andere Umgebung nicht.

Nur Python-Standardbibliothek. Der Zielordner muss leer sein oder darf noch nicht existieren.
"""
import argparse
import datetime
import json
import pathlib
import re
import shutil
import subprocess
import sys

sys.path.insert(0, str(pathlib.Path(__file__).resolve().parent))
import legal  # noqa: E402  (tools/legal.py)

ROOT = pathlib.Path(__file__).resolve().parent.parent
PUBLIC = ROOT / "public"


def git_info():
    """Version und Commit aus Git – oder leer, wenn kein Git da ist (z. B. heruntergeladenes ZIP)."""
    def git(*args):
        try:
            r = subprocess.run(["git", *args], cwd=ROOT, capture_output=True, text=True, timeout=5)
            return r.stdout.strip() if r.returncode == 0 else ""
        except Exception:
            return ""
    return git("describe", "--tags", "--always", "--dirty"), git("rev-parse", "--short", "HEAD")


def client_config(cfg, env, version, commit):
    """Was der Browser als config.json bekommt: keine Kommentare, keine Betreiber-Angaben, dafür Build-Infos."""
    data = {k: v for k, v in cfg.items() if not k.startswith("_") and k != "operator"}
    data["env"] = env
    data["build"] = {"version": version, "commit": commit, "date": datetime.date.today().isoformat(), "env": env}
    return data


def build(env, out, cfg, version, commit):
    """Baut nach out. Gibt Hinweise zurück; Fehler als SystemExit."""
    notes = []
    gaps = legal.missing(cfg)
    if gaps and env == "prod":
        sys.exit("✗ Ohne vollständiges Impressum geht nichts nach Produktion. Es fehlt: " + ", ".join(gaps))
    if gaps:
        notes.append("Betreiber-Angaben unvollständig – Impressum und Datenschutz zeigen Lücken: " + ", ".join(gaps))

    shutil.copytree(PUBLIC, out, dirs_exist_ok=True, ignore=shutil.ignore_patterns(".DS_Store", "config.json"))
    (out / "config.json").write_text(json.dumps(client_config(cfg, env, version, commit), ensure_ascii=False, indent=1) + "\n", encoding="utf-8")
    for name in legal.PAGES:
        (out / name).write_text(legal.render_file(name, cfg, env), encoding="utf-8")
    (out / "robots.txt").write_text("User-agent: *\n" + ("Allow: /\n" if env == "prod" else "Disallow: /\n"), encoding="utf-8")
    return notes


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("env", help="Name der Umgebung, z. B. test oder prod (nur prod gilt als Produktion)")
    ap.add_argument("out", type=pathlib.Path, help="Zielordner (leer oder noch nicht vorhanden)")
    ap.add_argument("--config", type=pathlib.Path, help="Konfigurationsdatei (Standard: config/<env>.json)")
    ap.add_argument("--version", help="Versionsangabe (Standard: git describe)")
    ap.add_argument("--commit", help="Commit (Standard: aus Git)")
    a = ap.parse_args()

    if not re.fullmatch(r"[a-z0-9][a-z0-9-]*", a.env):
        sys.exit(f"✗ Ungültiger Umgebungsname: {a.env!r} (erlaubt: a–z, 0–9, -)")
    out = a.out.resolve()
    if out == ROOT or ROOT.is_relative_to(out) or out.is_relative_to(PUBLIC):
        sys.exit(f"✗ Zielordner {out} liegt im Projekt an falscher Stelle. Zum Beispiel dist/ nehmen.")
    if out.exists() and (not out.is_dir() or any(out.iterdir())):
        sys.exit(f"✗ Zielordner {out} ist nicht leer – es wird nichts überschrieben.")

    cfg_file = a.config or ROOT / "config" / f"{a.env}.json"
    notes = []
    if cfg_file.is_file():
        try:
            cfg = json.loads(cfg_file.read_text(encoding="utf-8"))
        except ValueError as e:
            sys.exit(f"✗ {cfg_file} ist kein gültiges JSON: {e}")
    elif a.config:
        sys.exit(f"✗ {cfg_file} gibt es nicht.")
    else:
        cfg = {}
        notes.append(f"{cfg_file.relative_to(ROOT)} fehlt – Pinnwandel läuft dort mit Standardwerten (ohne TURN).")

    version, commit = git_info()
    version = a.version if a.version is not None else (version or "ohne-git")
    commit = a.commit if a.commit is not None else commit

    notes += build(a.env, out, cfg, version, commit)
    for n in notes:
        print("Hinweis:", n)
    print(f"✓ Gebaut: {a.env} {version} → {out}")


if __name__ == "__main__":
    main()
