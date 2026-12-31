# Pinnwandel

**Retros, Schätzungen und Entscheidungen für 5–15 Leute. Direkt im Browser, Peer-to-Peer – ohne Konto, ohne Cloud-Speicher.**

Zettel an die Wand, gemeinsam draufschauen, und danach ändert sich was. Pinnwandel ist ein Whiteboard für
Retrospektiven, Double Diamond und User Story Mapping, dazu ein Kartentisch für Planning Poker, Bucket System, Aufwand-Nutzen-Matrix, WSJF, den Wert-Check und die Übergabe an Agenten. Der Browser der Moderation
ist der Raum. Alle anderen verbinden sich direkt mit ihm. Inhalte liegen nur in den Browsern der Teilnehmenden.

▶️ [Ausprobieren](#ausprobieren) · 📖 [Handbuch](docs/HANDBUCH.md) · 🛠 [Selbst betreiben](docs/BETRIEB.md) · 📝 [Änderungen](CHANGELOG.md)

---

## Was es kann

**Entdecken** (neu)
- **Double Diamond** (Beta) – erst das richtige Problem, dann die richtige Lösung: Beobachtungen sammeln, sich auf ein Problem
  einigen, Ideen entwickeln, prüfen und mit Begründung entscheiden. Zurückspringen geht jederzeit
- **Karten** sagen auf Wunsch, was sie sind: Beobachtung, Hypothese oder Evidenz, mit Quelle, Bezügen und Prüfstatus
- **Anknüpfen** – aus einer Karte eine neue herausziehen. Linien zeigen, worauf sich eine Idee stützt
- **Auftrag** – Recherche, Bauen oder Testen nach draußen geben und Ergebnisse geprüft zurückholen, per Kopieren und Einfügen

**Ausrichten** (neu)
- **Wert-Check** – nicht „Wie groß?“, sondern „Woher wissen wir, dass es gebraucht wird?“: Belegstufen von Vermutung
  bis gemessen, daraus der nächste Schritt (lernen, probieren, bauen, lassen) und je Item eine Wette mit Signal und
  Termin zum Nachschauen
- **Agenten-Übergabe** – „Wie viel kann unser Agent hier allein?“: Leitplanken für alle Items, Stufen 0–4, ⚠ für
  Einbahnstraßen, ein Steckbrief je Item und eine Übergabe-Liste für die eigenen Agenten. Dazu eine DoR-Vorlage für
  Agenten
- Gleicher Tisch, gleicher Import, gleiche Ergebnis-Liste wie beim Schätzen

**Planen**
- **Planning Poker** mit Auswertung (Spanne, Ausreißer, Vorschlag – nie der Durchschnitt), auf Wunsch
  ohne Punkte: Skala „#NoEstimates“
- **Bucket System / Magic Estimation** für viele Items
- **Aufwand-Nutzen-Matrix** (Value vs. Effort) in fünf Stufen, als Bild mit Rangfolge
- **WSJF** mit Eimer-Board je Kriterium und Rangliste
- **Reife-Check** gegen die eigene Definition of Ready
- **User Story Mapping** – der Weg der Nutzer:innen, die Stories darunter, dann das erste Release. Stories als CSV zum Weiterschätzen
- Jira-Import (CSV, Excel), Ergebnis-Liste mit Strich („Das schaffen wir“)

**Reflektieren**
- Drei Retro-Formate: *Start, Stop, Continue* · *Was, warum, und jetzt?* · *TRIZ* – mit Regeln, Timer und Regie für die Moderation
- Whiteboard mit Zetteln, Stapeln, wachsenden Feldern, Bühne, Punkten, Actions mit Wer & Bis wann, auf Wunsch mit Beschreibung
- **Fokus beim Schreiben:** Man sieht, *dass* andere schreiben, nicht *was*. Danach steht an
  jedem Zettel, von wem er ist.

**Für alle**
- Chat in der Seitenleiste. Er schreibt mit, was wann dran war, mit Links zur Stelle. Auf Nachrichten kann man reagieren
- Ergebnis für Confluence, als Markdown, HTML oder CSV
- Verbindungstest und Klartext-Fehlermeldungen, wenn ein Firmennetz blockiert
- **Proberaum** für alle, die zum ersten Mal moderieren: mit erfundenem Team, in rund fünf Minuten
- Läuft auf Wunsch ganz ohne Netz in mehreren Tabs eines Browsers

## Ausprobieren

**Ohne Installation:** auf [pinnwandel.de](https://pinnwandel.de) einen Raum erstellen und den Link teilen.
Erst allein ausprobieren? Auf der Startseite bei „Raum erstellen“ auf „Retro üben“ oder „Poker üben“ klicken.

**Lokal:**

```bash
git clone https://github.com/Pasley70/Pinnwandel.git
cd Pinnwandel
python3 tools/devserver.py
```

`http://localhost:5173` öffnen, Häkchen bei **Nur in diesem Browser**, Raum erstellen, Einladungs-Link in einem zweiten Tab öffnen.

Nötig ist nur Python 3 für den Dev-Server. Jeder andere statische Webserver auf `public/` geht genauso.

## Wie es gebaut ist

- **Statische Dateien, kein Build:** HTML, CSS und JavaScript-Module in `public/`. Keine Pakete, kein Node, kein Docker.
- **Peer-to-Peer über WebRTC** ([PeerJS](https://peerjs.com), mitgeliefert). Der Moderations-Browser hält den Zustand
  und schickt jeder Person nur, was sie sehen darf. Was nicht ankommt, kann niemand in den DevTools finden.
- **Optionaler TURN-Server** (Metered oder Cloudflare, per Konfiguration) als Plan B für strenge Firmennetze. Ohne läuft alles, nur eben ohne diesen Umweg.
- **Konfiguration je Umgebung** in `config/<umgebung>.json`, Vorlage in [`config/example.json`](config/example.json).
  Zugangsdaten bleiben außerhalb des Repos. Eigene Seiten (z. B. „Über uns“) kommen beim Ausspielen aus `config/public/` dazu.

```
public/      die App – dieser Ordner kommt auf den Webserver
config/      Umgebungen (dev, test, prod) und eigene Seiten – im Repo nur Vorlagen
cloudflare/  Worker für TURN und Hosting bei Cloudflare – optional
tools/       build.py · deploy.sh · check.py · devserver.py – optional, jede Pipeline geht
docs/        Handbuch und Betrieb
```

Details: [Handbuch](docs/HANDBUCH.md) (Bedienung, Architektur, Netz) und [Selbst betreiben](docs/BETRIEB.md)
(Konfiguration, TURN, Ausspielen auf den eigenen Webspace oder zu Cloudflare, Sicherheit, Datenschutz).

## Datenschutz in einem Satz

Inhalte gehen verschlüsselt von Browser zu Browser und werden nicht zentral gespeichert; der Raum liegt nur im Browser der
Moderation (Frist: 7 Tage). Webserver, Vermittlung und STUN/TURN-Server sehen IP-Adressen (die Vermittlung auch Raum-Code
und Anzeigenamen), aber keine Zettel, Stimmen oder Schätzungen –
siehe [Selbst betreiben → Datenschutz](docs/BETRIEB.md#datenschutz). Wer Pinnwandel selbst hostet, füllt Impressum und
Datenschutzerklärung über die eigene Konfiguration ([Selbst betreiben → Impressum](docs/BETRIEB.md#impressum-und-datenschutzerklärung)).

## Mitmachen

Fehler und Ideen gern als Issue. Sicherheitslücken bitte nicht öffentlich, sondern wie in [SECURITY.md](SECURITY.md) beschrieben.
Vor einem Pull Request: `python3 tools/check.py`. Was für jede Änderung gilt – Leitplanken und getroffene
Entscheidungen –, steht in [AGENTS.md](AGENTS.md), für Menschen und Coding-Agenten. Pull Requests werden vor dem Zusammenführen gelesen –
Änderungen an `tools/`, `.github/` und `public/js/vendor/` besonders genau.

## Lizenz

[MIT](LICENSE) © 2026 Pascal Orth.
Mitgelieferte Bibliotheken und ihre Lizenzen: [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md).
