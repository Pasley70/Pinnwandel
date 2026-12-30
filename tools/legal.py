#!/usr/bin/env python3
"""Impressum und Datenschutzerklärung aus Vorlage + Betreiber-Angaben erzeugen.

Die Vorlagen liegen in public/ (impressum.html, datenschutz.html), die Angaben im Block "operator"
von config/<umgebung>.json – also nicht im Git. Jede Instanz trägt so ihre eigenen Angaben ein.
Genutzt von tools/devserver.py (beim Abruf) und tools/deploy.sh (beim Ausspielen).

Vorlagen-Syntax:
    {{feld}}                       Wert, HTML-sicher (fehlt er: deutlich markierte Lücke)
    <!--if:bedingung--> … <!--/if:bedingung-->       nur wenn die Bedingung zutrifft
    <!--ifnot:bedingung--> … <!--/ifnot:bedingung--> nur wenn nicht

    python3 tools/legal.py check prod            # fehlende Pflichtangaben für config/prod.json anzeigen
    python3 tools/legal.py render test <ordner>  # Seiten für test in <ordner> schreiben
"""
import html
import json
import pathlib
import re
import sys

ROOT = pathlib.Path(__file__).resolve().parent.parent
PAGES = ("impressum.html", "datenschutz.html")
REQUIRED = ("name", "street", "city", "email", "hoster")


def load_config(env):
    p = ROOT / "config" / f"{env}.json"
    return json.loads(p.read_text(encoding="utf-8")) if p.is_file() else {}


def _turn(cfg):
    return bool(cfg.get("turnServers")) or bool(cfg.get("turnCredentialsUrl"))


def missing(cfg):
    """Pflichtangaben, die für eine öffentliche Instanz fehlen."""
    op = cfg.get("operator") or {}
    out = [f"operator.{k}" for k in REQUIRED if not str(op.get(k, "")).strip()]
    if _turn(cfg) and not str(op.get("turnProvider", "")).strip():
        out.append("operator.turnProvider (TURN ist eingetragen)")
    return out


def _email(addr):
    # Als Zeichen-Entitäten: für Menschen normal lesbar, für einfache Adress-Sammler nicht.
    enc = "".join(f"&#{ord(c)};" for c in addr)
    return f'<a href="&#109;&#97;&#105;&#108;&#116;&#111;&#58;{enc}">{enc}</a>'


def render(template, cfg, env=""):
    op = cfg.get("operator") or {}
    gap = lambda k: f'<mark class="gap">[fehlt: operator.{k} in config/{env or "…"}.json]</mark>'
    val = lambda k: html.escape(str(op[k]).strip()) if str(op.get(k, "")).strip() else gap(k)
    peer = cfg.get("peerServer") or {}
    fields = {
        "name": val("name"),
        "street": val("street"),
        "city": val("city"),
        "country": html.escape(str(op.get("country") or "Deutschland")),
        "email": _email(str(op["email"]).strip()) if str(op.get("email", "")).strip() else gap("email"),
        "phone": val("phone"),
        "hoster": val("hoster"),
        "hosterDetails": html.escape(str(op.get("hosterDetails", "")).strip()),
        "logRetention": val("logRetention") if str(op.get("logRetention", "")).strip() else "so lange, wie es der Hoster festlegt (in der Regel wenige Tage bis Wochen)",
        "turnProvider": val("turnProvider"),
        "turnDetails": html.escape(str(op.get("turnDetails", "")).strip()),
        "sourceUrl": html.escape(str(op.get("sourceUrl", "")).strip()),
        "peerHost": html.escape(str(peer.get("host", "")).strip()),
    }
    cond = {
        "turn": _turn(cfg),
        "hosterdetails": bool(str(op.get("hosterDetails", "")).strip()),
        "turndetails": bool(str(op.get("turnDetails", "")).strip()),
        "peercloud": not peer.get("host"),
        "stundefault": not cfg.get("stunServers"),
        "phone": bool(str(op.get("phone", "")).strip()),
        "source": bool(fields["sourceUrl"]),
        "missing": bool(missing(cfg)),
        "prod": env == "prod",
    }
    template = re.sub(r"<!-- Vorlage:.*?-->\n?", "", template, flags=re.S)  # Hinweis für Bearbeitende, nicht ausliefern
    for name, on in cond.items():
        template = re.sub(rf"<!--if:{name}-->(.*?)<!--/if:{name}-->", lambda m: m.group(1) if on else "", template, flags=re.S)
        template = re.sub(rf"<!--ifnot:{name}-->(.*?)<!--/ifnot:{name}-->", lambda m: "" if on else m.group(1), template, flags=re.S)
    left = re.findall(r"<!--/?if(?:not)?:(\w+)-->", template)
    if left:
        raise ValueError(f"Unbekannte Bedingung in Vorlage: {sorted(set(left))}")

    def sub(m):
        if m.group(1) not in fields:
            raise ValueError(f"Unbekanntes Feld in Vorlage: {{{{{m.group(1)}}}}}")
        return fields[m.group(1)]
    return re.sub(r"\{\{(\w+)\}\}", sub, template)


def render_file(name, cfg, env):
    return render((ROOT / "public" / name).read_text(encoding="utf-8"), cfg, env)


if __name__ == "__main__":
    # python3 tools/legal.py check <env>           fehlende Pflichtangaben anzeigen (Code 1, wenn welche fehlen)
    # python3 tools/legal.py render <env> <ordner> Seiten mit config/<env>.json in <ordner> schreiben
    cmd, env = (sys.argv[1:3] + ["check", "prod"][len(sys.argv[1:3]):])[:2]
    cfg = load_config(env)
    if cmd == "render":
        out = pathlib.Path(sys.argv[3])
        for name in PAGES:
            (out / name).write_text(render_file(name, cfg, env), encoding="utf-8")
        sys.exit(0)
    gaps = missing(cfg)
    if gaps:
        print(f"config/{env}.json – für Impressum und Datenschutz fehlen:", *gaps, sep="\n  ")
        sys.exit(1)
    print(f"config/{env}.json – Betreiber-Angaben vollständig.")
