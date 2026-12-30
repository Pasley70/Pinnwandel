# Sicherheit

## Lücke gefunden?

Bitte **nicht** als öffentliches Issue melden. Stattdessen über GitHub:
**Security → Report a vulnerability** in diesem Repository (private Meldung).

Hilfreich: was passiert, wie man es nachstellt, welcher Browser. Du bekommst eine Antwort, sobald ich es mir angesehen habe.
Gemeldet wird gern alles, was Inhalte eines Raums an Unbefugte gibt, Code in fremden Browsern ausführt
(z. B. über Zettel-Texte oder Importe) oder geheime Stimmen und verdeckte Zettel vorzeitig zeigt.

## Unterstützte Versionen

Nur der aktuelle Stand auf `main` und die neueste getaggte Version. Wer Pinnwandel selbst betreibt,
spielt Korrekturen mit `tools/deploy.sh` selbst aus.

## Bekannte Grenzen (keine Lücken)

- **Wer den Raum-Code kennt, kommt rein.** Gewürfelte Codes nehmen (rund 416.000 Möglichkeiten), nicht öffentlich posten.
  Der Code gilt nur, solange der Raum bei der Moderation offen ist. In beendete Räume kommt niemand Neues.
- **Verdeckt heißt nicht verschlüsselt.** Beim stillen Schreiben zeigt Pinnwandel auch der Moderation keine fremden Texte.
  Ihr Browser hält aber den ganzen Raum: Wer dort die Entwicklerwerkzeuge öffnet, kann sie finden.
- **Die KI-Rolle lässt sich nicht beweisen.** Bei einem KI-Link weiß der Raum nur, wer ihn erzeugt hat. Schickt jemand einen Agenten, der sich nicht zu erkennen gibt, bekommt er einen
  normalen Platz. Die Moderation kann ihn kennzeichnen oder entfernen. Eine KI liest ab dem Beitritt mit, auch den Chat.
- **TURN-Zugangsdaten sind im Browser lesbar.** Das ist bei TURN unvermeidbar. Bei Metered deshalb mit festem Limit.
  Über Cloudflare laufen sie nach 8 Stunden ab, der Schlüssel selbst bleibt im Worker.
- Details: [Handbuch → Grenzen](docs/HANDBUCH.md#grenzen).
