# Sicherheit

## Lücke gefunden?

Bitte **nicht** als öffentliches Issue melden. Stattdessen über GitHub:
**Security → Report a vulnerability** in diesem Repository (private Meldung).

Hilfreich: was passiert, wie man es nachstellt, welcher Browser. Du bekommst eine Antwort, sobald ich es mir angesehen habe.
Gemeldet wird gern alles, was Inhalte eines Raums an Unbefugte gibt, Code in fremden Browsern ausführt
(z. B. über Zettel-Texte oder Importe) oder die Anonymität von Zetteln und Stimmen aufhebt.

## Unterstützte Versionen

Nur der aktuelle Stand auf `main` und die neueste getaggte Version. Wer Pinnwandel selbst betreibt,
spielt Korrekturen mit `tools/deploy.sh` selbst aus.

## Bekannte Grenzen (keine Lücken)

- **Wer den Raum-Code kennt, kommt rein.** Gewürfelte Codes nehmen (rund 416.000 Möglichkeiten), nicht öffentlich posten.
  Der Code gilt nur, solange der Raum bei der Moderation offen ist. In beendete Räume kommt niemand Neues.
- **Die Moderation sieht alles**, auch wer welchen Zettel geschrieben hat. Anonym ist es für die Gruppe.
- **TURN-Zugangsdaten sind im Browser lesbar.** Das ist bei TURN unvermeidbar; deshalb mit festem Limit beim Anbieter.
- Details: [Handbuch → Grenzen](docs/HANDBUCH.md#grenzen).
