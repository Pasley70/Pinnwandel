# Pinnwandel selbst betreiben

So entwickelst, konfigurierst und betreibst du eine eigene Pinnwandel-Instanz auf deinem Webspace oder Server.
Wie die App selbst funktioniert, steht im [Handbuch](HANDBUCH.md).

Pinnwandel besteht nur aus statischen Dateien: kein Build, keine Datenbank, kein Node, kein Docker.
Zum Entwickeln und Ausspielen reichen `python3`, `git`, `rsync` und `ssh`. Auf einem Mac sind sie schon da.

---

## Ordner

| Ordner | Was | Auf den Server? | Im Git? |
|---|---|---|---|
| `public/` | Die App: HTML, CSS, JS, `dor.md`, `.htaccess`, Vorlagen für Impressum und Datenschutz | **ja** | ja |
| `config/` | Umgebungen, Ausspiel-Ziele, eigene Seiten (`config/public/`) | `config.json` (wird erzeugt) und `config/public/` | nur die Vorlagen |
| `tools/` | Bauen, Ausspielen, Dev-Server, Prüfungen, Git-Hook – alles optional, siehe [Eigene Pipeline](#eigene-pipeline-statt-deploysh) | nein | ja |
| `docs/` | Handbuch, Betrieb | nein | ja |
| `.github/` | Automatische Prüfung bei jedem Push | nein | ja |

Der Webserver bekommt den Inhalt von `public/`, dazu die erzeugte `config.json` und deine eigenen Seiten. Was
sonst darüber liegt (Zugangsdaten, Werkzeuge, Git), kann so nie versehentlich öffentlich werden.

---

## Entwickeln

```bash
python3 tools/devserver.py              # http://localhost:5173 mit config/dev.json
python3 tools/devserver.py --env none   # ohne config.json: so läuft es ohne TURN
python3 tools/devserver.py 8080 --env test
```

Der Dev-Server liefert `public/` ohne Caching aus und `config/<umgebung>.json` als `/config.json`.
Mit anderen Geräten im WLAN testen: `--host 0.0.0.0`. Für echte WebRTC-Verbindungen zwischen Geräten braucht
es aber HTTPS, also besser auf `test` ausspielen.

**Vor jedem Commit** läuft `tools/check.py` (Git-Hook, siehe unten). Von Hand:

```bash
python3 tools/check.py
```

---

## Umgebungen und Konfiguration

| Umgebung | Datei | Wofür |
|---|---|---|
| `dev` | `config/dev.json` | lokal, `tools/devserver.py` |
| `test` | `config/test.json` | deine Test-Adresse, z. B. `https://test.example.org` – ausprobieren, bevor es live geht |
| `prod` | `config/prod.json` | deine Adresse, z. B. `https://example.org` |

Die Dateien sind **nicht im Git** (`.gitignore`). Im Repo liegt nur die Vorlage `config/example.json` mit
allen Schlüsseln und Erklärungen. Neue Umgebung anlegen:

```bash
cp config/example.json config/test.json
```

Alles darin ist optional. Fehlt die Datei ganz, läuft Pinnwandel mit Standardwerten:
öffentlicher Vermittlungs-Server `0.peerjs.com`, STUN von Google und Cloudflare, kein TURN.

| Schlüssel | Bedeutung | Standard |
|---|---|---|
| `env` | Name der Umgebung. Außer bei `prod` zeigt die Startseite ein Schild („TEST“). | – |
| `peerServer` | Eigener PeerJS-Server: `{ "host", "port", "path", "secure" }` | `0.peerjs.com` |
| `stunServers` | Liste von `stun:`-Adressen | Google, Cloudflare |
| `turnServers` | TURN mit festen Zugangsdaten: `[{ "urls": [...], "username", "credential" }]` | keiner |
| `turnCredentialsUrl` | Adresse, die TURN-Zugangsdaten als JSON liefert | keine |
| `dorUrl` | Definition of Ready für alle | `dor.md` |
| `footerLinks` | Eigene Links im Footer der Startseite: `[{ "href", "text", "title" }]`, siehe [Eigene Seiten](#eigene-seiten) | keine |
| `_irgendwas` | Kommentar, wird ignoriert und nicht ausgeliefert | |

Beim Ausspielen fügt `tools/deploy.sh` noch `build` hinzu (Version, Commit, Datum). Die Version steht
klein unten auf der Startseite.

### Eigene Seiten

Eine Seite „Über uns“, ein Hinweis für dein Team, ein eigener Text: Solche Dateien gehören zu deiner Installation,
nicht zu Pinnwandel. Leg sie in `config/public/`. Der Ordner ist wie der Rest von `config/` nicht im Git.

```
config/public/
  ueber-uns.html
  css/ueber-uns.css
```

Beim Bauen kommt der Inhalt neben den von `public/` in den Webordner, mit derselben Ordnerstruktur. Er ergänzt nur:
Würde eine Datei etwas aus `public/` überschreiben oder etwas, das beim Bauen entsteht (`config.json`, Impressum,
Datenschutz, `robots.txt`), bricht der Build ab. Eigene Seiten können `css/app.css` und `js/legal.js` einbinden,
dann sehen sie aus wie Impressum und Datenschutz.

Den Link dazu trägst du in `config/<umgebung>.json` ein. Er steht im Footer der Startseite vor Impressum und
Datenschutz:

```json
"footerLinks": [{ "href": "ueber-uns.html", "text": "Über uns", "title": "Wer diese Instanz betreibt" }]
```

So kann eine Seite in allen Umgebungen liegen, verlinkt aber nur dort, wo du es willst. `tools/devserver.py`
liefert `config/public/` mit aus, `tools/check.py` sucht darin nach Zugangsdaten wie im Rest. Ein Webserver, der
`public/` direkt ausliefert (ohne `build.py`), sieht die eigenen Seiten nicht.

### TURN (optional)

TURN ist nur **Plan B** für Gäste, deren Netz keine direkte Verbindung zulässt (Firmen-Firewall, VPN, Proxy).
Ohne TURN funktioniert Pinnwandel genauso – nur diese Gäste kommen nicht in den Raum, und die App sagt
ihnen und der Moderation, woran es liegt. Ob TURN eingetragen ist, zeigt der Verbindungstest auf der Startseite.

**Metered** (bewährt, Gratis-Kontingent):

1. Konto auf [metered.ca](https://www.metered.ca/), App anlegen, **festes Limit ohne Überziehung** setzen.
2. Je Umgebung eigene Zugangsdaten erzeugen (TURN Credentials), dann lassen sie sich einzeln sperren.
3. In `config/<umgebung>.json` eintragen – entweder fest:

   ```json
   "turnServers": [{
     "urls": ["turn:standard.relay.metered.ca:80", "turn:standard.relay.metered.ca:80?transport=tcp",
              "turn:standard.relay.metered.ca:443", "turns:standard.relay.metered.ca:443?transport=tcp"],
     "username": "…", "credential": "…"
   }]
   ```

   oder über die API:

   ```json
   "turnCredentialsUrl": "https://DEINE-APP.metered.live/api/v1/turn/credentials?apiKey=…"
   ```

   Der `apiKey` gehört zu genau einem Zugang und liefert immer dessen Zugangsdaten. Das schützt also nicht
   besser als der feste Eintrag. Wechselnde Zugangsdaten brauchen ein eigenes kleines Skript auf einem Server:
   Es legt mit dem `secretKey` regelmäßig neue mit Ablaufzeit an
   ([Anleitung von Metered](https://www.metered.ca/docs/turnserver-guides/rotating-turn-credentials/)) und gibt
   sie über `turnCredentialsUrl` aus. Der `secretKey` gilt für das ganze Konto und darf nie in den Browser.

**Wichtig:** TURN-Zugangsdaten bzw. der API-Schlüssel stehen zwangsläufig im Browser (in `config.json`) –
jede:r Besucher:in kann sie lesen. Deshalb das feste Limit beim Anbieter. Ins Git gehören sie trotzdem nicht:
Öffentliche Repos werden automatisch nach Schlüsseln durchsucht, und je Umgebung getrennte Zugangsdaten
lassen sich einzeln austauschen. `tools/check.py` schlägt Alarm, wenn welche in eine Datei geraten, die ins Git
oder auf den Server gehen würde.

Alternativen: eigener [coturn](https://github.com/coturn/coturn) (volle Kontrolle, TLS auf Port 443),
Cloudflare TURN (braucht einen kleinen Worker für `turnCredentialsUrl`). Hintergrund und Befund aus dem
Firmennetz: [Handbuch, „Verbindung im Firmennetz“](HANDBUCH.md#verbindung-im-firmennetz).

---

## Ausspielen

Ein Befehl, keine Pipeline-Infrastruktur:

```bash
tools/deploy.sh test             # nach Test
tools/deploy.sh prod             # nach Produktion (fragt nach)
tools/deploy.sh test --dry-run   # nur zeigen, was sich ändern würde
```

Was passiert:

1. `tools/check.py` – Zugangsdaten, JSON, Importe, Syntax, Prüfsumme, Durchlauf im Proberaum. Schlägt etwas fehl,
   wird nichts ausgespielt.
2. Bei `prod`: nur aus einem sauberen Stand (alles committet) auf `main`.
3. `public/` wird in einen Zwischenordner kopiert, `config/<umgebung>.json` kommt als `config.json` dazu
   (ohne `_`-Kommentare und Betreiber-Angaben, mit Version und Commit). Impressum und Datenschutz werden mit den
   Betreiber-Angaben gefüllt (bei `prod` nur, wenn sie vollständig sind), dazu kommt eine passende `robots.txt`.
   Zuletzt kommen [eigene Seiten](#eigene-seiten) aus `config/public/` dazu.
4. `rsync` überträgt nur Geändertes ins Ziel und löscht dort, was es nicht mehr gibt – aber **nur**, wenn im Ziel
   schon die Markierung `.pinnwandel-deploy` von einem früheren Ausspielen liegt. Ein falsch eingetragener
   Ordner wird so nie leergeräumt.
5. Kurzer Abruf von `URL/config.json`: kommt die neue Version an? Und kommt `js/app.js` als JavaScript?

Schritt 3 ist `tools/build.py` und lässt sich auch allein aufrufen (siehe unten).

### Eigene Pipeline statt deploy.sh

`tools/` ist kein Muss. `deploy.sh` ist nur ein bequemer Weg für rsync und SSH. Wer schon eine Pipeline hat
(GitHub Actions, GitLab CI, Jenkins …), braucht davon einen Schritt:

```bash
python3 tools/build.py prod dist/ --config /pfad/zur/prod.json
```

Danach den Inhalt von `dist/` hochladen, womit auch immer. `build.py` braucht nur Python 3 ohne Pakete und
erledigt, was sonst fehlen würde: `config.json` ohne Kommentare und Betreiber-Angaben, Impressum und
Datenschutz mit den Angaben aus `operator` (bei `prod` nur, wenn sie vollständig sind), eine passende `robots.txt`.
Ohne `--config` nimmt es `config/<umgebung>.json`. Ohne Git die Version mitgeben: `--version v1.2.3`.
Eigene Seiten von woanders: `--extra /pfad/zu/seiten/` (sonst `config/public/`, wenn es den Ordner gibt).

Ganz ohne `tools/` geht es auch: `public/` unverändert ausliefern, optional mit einer eigenen `config.json`.
Dann aber Impressum und Datenschutz selbst schreiben – die Dateien in `public/` sind Vorlagen mit Platzhaltern.

| Werkzeug | Wofür | Nötig? |
|---|---|---|
| `build.py` (nutzt `legal.py`) | auslieferbaren Ordner bauen | empfohlen, in jeder Pipeline |
| `check.py` | Zugangsdaten, Importe, Syntax, Prüfsumme, Probe-Build, Durchlauf | empfohlen, in der CI |
| `durchlauf.mjs` | spielt im Proberaum eine Retro, Planning Poker, Aufwand-Nutzen-Matrix, WSJF und User Story Mapping durch (Node ab 20, ohne Browser) | läuft in `check.py` mit |
| `deploy.sh` | bauen und per rsync ausspielen, mit Sicherheitsnetz | optional |
| `devserver.py` | lokal entwickeln | optional |
| `hooks/pre-commit` | `check.py` vor jedem Commit | optional |

### Einrichten (einmalig)

1. **Ziele eintragen:**

   ```bash
   cp config/deploy.example.env config/deploy.env
   ```

   Darin `DEPLOY_TEST`, `DEPLOY_PROD` und die URLs. Ziel ist alles, was rsync versteht:
   `benutzer@server:/pfad/` (SSH) oder ein lokaler Ordner wie `/Volumes/Webspace/pinnwandel/`
   (Sync-Ordner, gemountetes Laufwerk). Der Schrägstrich am Ende ist Pflicht.

   Achtung, Pfade: Was das Kundenmenü des Hosters als `/` anzeigt, ist per SSH oft ein Unterordner
   (z. B. `/kunden/…/`). Im Zweifel nachsehen mit `ssh benutzer@server pwd`, dann den Pfad relativ dazu
   oder vollständig eintragen. Teilt sich der Webspace mehrere Seiten, bekommt Pinnwandel je Umgebung einen
   eigenen, leeren Ordner. `deploy.sh` löscht nur dort, wo seine Markierung liegt.

2. **SSH-Schlüssel statt Passwort** (bei SSH-Zielen): Schlüssel im Kundenmenü des Hosters hinterlegen oder
   `ssh-copy-id benutzer@server`. Bequem mit einem Eintrag in `~/.ssh/config`:

   ```
   Host pinnwandel-web
     HostName server.example.com
     User benutzer
     IdentityFile ~/.ssh/id_ed25519
   ```

   Dann `DEPLOY_PROD="pinnwandel-web:/pfad/zum/webordner/"`.
   rsync muss auf dem Server verfügbar sein (bei den meisten Hostern mit SSH-Zugang der Fall).
   Gibt es nur SFTP, ist ein lokal gemounteter Ordner der Weg (z. B. mit Cyberduck/Mountain Duck oder macFUSE+sshfs).

3. **Erstes Ausspielen** in einen Ordner – lädt nur hoch, löscht nichts:

   ```bash
   tools/deploy.sh test --first
   ```

4. **Domains beim Hoster:** deine Domain → Prod-Ordner, eine Subdomain wie `test.…` → Test-Ordner,
   jeweils mit HTTPS-Zertifikat. Ohne HTTPS gibt es kein WebRTC. Holt der Hoster das Zertifikat über
   Let's Encrypt, muss `/.well-known/acme-challenge/` per HTTP erreichbar sein. `public/.htaccess` lässt
   diesen Pfad deshalb durch, auch wenn schon ausgespielt ist.

Jedes Ausspielen landet als Zeile in `config/deploy.log` (lokal).

### Versionen

Versionen sind Git-Tags nach [SemVer](https://semver.org/lang/de/): `v0.9.0`, `v0.9.1`, `v1.0.0`.
Änderungen stehen in [CHANGELOG.md](../CHANGELOG.md).

```bash
git tag -a v0.9.1 -m "Version 0.9.1"
git push origin v0.9.1   # nur dieses Tag, nicht alle lokalen (--tags)
tools/deploy.sh prod
```

Ohne Tag heißt die Version z. B. `v0.9.0-3-gabc1234` (3 Commits nach v0.9.0).

### Zurück auf einen alten Stand

```bash
git switch --detach v0.9.0   # alten Stand holen
tools/deploy.sh test         # erst prüfen
git switch main
```

Für Produktion den Fehler auf `main` rückgängig machen (`git revert <commit>`) und neu ausspielen – `prod` spielt nur von `main` aus.

---

## Git und GitHub

- Branch `main` ist immer auslieferbar. Größere Änderungen auf einem eigenen Branch, dann zusammenführen.
- **Git-Hook** (einmal pro Klon): prüft vor jedem Commit mit `tools/check.py`.

  ```bash
  cp tools/hooks/pre-commit .git/hooks/pre-commit
  ```

  Bewusst als Kopie und nicht per `git config core.hooksPath tools/hooks`: Dann würde jede Hook-Datei, die
  später über einen Merge in `tools/hooks/` landet, ohne Zutun aktiv – etwa ein `post-merge` beim nächsten
  `git pull`. `tools/check.py` weist darauf hin, falls `core.hooksPath` noch auf einen Ordner im Repo zeigt.

- **GitHub Actions** (`.github/workflows/check.yml`): dieselbe Prüfung bei jedem Push und Pull Request,
  zusätzlich mit JavaScript-Syntaxprüfung. Kein Ausspielen von GitHub aus – das bleibt bei `tools/deploy.sh`,
  damit die Zugangsdaten nur auf deinem Rechner liegen. Der Workflow hat nur Leserechte, keine Secrets und
  nutzt außer `actions/checkout` (auf einen Commit festgelegt) keine fremden Actions.

### Fremde Änderungen

- **Ins Repo kommt nur, wer Schreibrechte hat.** Alle anderen können einen Pull Request vorschlagen.
  Übernommen wird er erst, wenn jemand mit Schreibrechten ihn zusammenführt.
- **Git überträgt keine Hooks.** Weder Klonen noch Pullen richtet einen Hook ein. Er läuft nur, wenn du ihn
  selbst kopierst (siehe oben).
- **Pull Requests aus Forks** laufen in der GitHub-Prüfung ohne Schreibrechte und ohne Secrets. Sie können
  darüber nichts im Repo ändern und nichts ausspielen.
- **Genau lesen, was Code ausführt:** Änderungen an `tools/` und `.github/` laufen auf deinem Rechner bzw. in der
  CI, Änderungen an `public/` (vor allem `public/js/vendor/` samt Prüfsumme) bei allen im Browser.
- **Fremden Code nicht im Arbeitsordner starten.** Hook, `check.py`, `deploy.sh` und `devserver.py` laufen mit
  deinen Rechten und können deinen SSH-Schlüssel nutzen. Einen fremden Branch erst im Diff lesen und zum
  Ausprobieren einen separaten Klon nehmen.

Empfohlene Einstellungen für ein öffentliches Repo auf GitHub:

| Wo | Was |
|---|---|
| Konto | Zwei-Faktor-Anmeldung oder Passkey |
| Settings → Rules → Rulesets | Branch `main`: Löschen und Force-Push sperren. Tags `v*`: Löschen und Ändern sperren |
| Settings → Actions → General | Fork-Workflows: Freigabe für alle externen Beitragenden verlangen. Workflow-Rechte: nur lesen. Actions dürfen keine Pull Requests anlegen oder freigeben |
| Settings → Code security | Private vulnerability reporting einschalten (siehe `SECURITY.md`) |
| Settings → General → Features | Nicht genutzte Bereiche wie Wiki ausschalten |

---

## Sicherheit beim Hosting

- **Nur `public/` ausliefern.** Der Webspace-Ordner enthält nie `config/`, `tools/` oder `.git`.
- **HTTPS** ist Pflicht (WebRTC, Zwischenablage). `public/.htaccess` leitet HTTP auf HTTPS um.
- **Content-Security-Policy** steht als `<meta>` in `public/index.html`, läuft damit auf jedem Hoster:
  Skripte nur vom eigenen Server (plus die zwei CDNs als PeerJS-Ersatz), keine Inline-Skripte, keine Plugins.
  Verbindungen sind für `https:`/`wss:` offen, weil Vermittlung und TURN-Zugangsdaten je Umgebung woanders liegen.
  Wer es enger will und die Adressen kennt: `connect-src` in `index.html` auf diese Hosts begrenzen.
- **Header aus `public/.htaccess`** (Apache): `frame-ancestors 'none'`/`X-Frame-Options` (nicht einbettbar),
  `nosniff`, `Referrer-Policy: no-referrer` (Raum-Codes im Link gehen nicht an Dritte),
  `Permissions-Policy` (keine Kamera, kein Mikrofon …), `Cross-Origin-Opener-Policy`, HSTS, richtige MIME-Typen,
  `Cache-Control: no-cache` (neuer Stand gilt sofort), versteckte Dateien gesperrt, kein Verzeichnis-Listing.
- **nginx** statt Apache – sinngemäß:

  ```nginx
  root /pfad/zum/webordner;
  location ~ /\. { deny all; }
  add_header Content-Security-Policy "frame-ancestors 'none'" always;
  add_header X-Frame-Options DENY always;
  add_header X-Content-Type-Options nosniff always;
  add_header Referrer-Policy no-referrer always;
  add_header Permissions-Policy "camera=(), microphone=(), geolocation=(), payment=(), usb=()" always;
  add_header Strict-Transport-Security "max-age=15552000" always;
  location ~* \.(html|js|css|md|json)$ { add_header Cache-Control no-cache always; }
  types { text/javascript js; text/markdown md; application/json json; text/html html; text/css css; }
  ```

- Prüfen nach dem ersten Ausspielen: [securityheaders.com](https://securityheaders.com/) und
  [Mozilla Observatory](https://developer.mozilla.org/en-US/observatory) mit der eigenen Adresse.

---

## Datenschutz

Inhalte (Zettel, Stimmen, Schätzungen) laufen nur zwischen den Browsern, Ende-zu-Ende verschlüsselt (DTLS),
und werden nicht zentral gespeichert. Der Raum liegt nur im Browser der Moderation, mit 7 Tagen Frist
([Gespeicherte Räume](HANDBUCH.md#gespeicherte-räume)). Beteiligt sind trotzdem Dritte, die **IP-Adressen** sehen:

| Dienst | Wann | Sieht |
|---|---|---|
| Eigener Webhoster | immer | IP, abgerufene Dateien, bei Einladungs-Links auch den Raum-Code (Server-Logs) |
| PeerJS-Cloud `0.peerjs.com` (Vermittlung) | Raum anlegen, beitreten | IP, Raum-Code, Anzeigename beim Beitreten; beim Plan B auch die TURN-Liste |
| STUN (Google, Cloudflare) | beim Verbinden | IP |
| TURN-Anbieter (z. B. Metered), falls eingetragen | nur Gäste ohne direkten Weg und deren Moderation | IP, Zeitpunkt, Datenmenge – keine Inhalte. Metered speichert das nach eigenen Angaben 30 Tage |
| unpkg.com / jsDelivr | nur falls `js/vendor/peerjs.min.js` fehlt | IP |

Achtung: Die Vermittlung sieht beim Beitreten auch den **Anzeigenamen** (er reist in den Verbindungsdaten mit).
Mit eigenem PeerJS-Server (`peerServer`), eigenem STUN/TURN (coturn) und ohne CDN läuft alles auf eigener Infrastruktur.

**Nutzung zählen** geht ohne Analyse-Dienst aus den Server-Logs: Abrufe von `/` sind ungefähr die Besuche, Abrufe von
`js/vendor/peerjs.min.js` ungefähr die angelegten und betretenen Räume (Neuladen und Verbindungstest zählen mit).
Nur Summen aufheben, keine IP-Adressen und keine Raum-Codes – so steht es in der Datenschutzerklärung.

### Impressum und Datenschutzerklärung

`public/impressum.html` und `public/datenschutz.html` sind **Vorlagen**. Die Angaben der Betreiberin oder des
Betreibers stehen im Block `operator` von `config/<umgebung>.json`, also nicht im Git. Wer Pinnwandel selbst
hostet, trägt dort seine eigenen ein.

```json
"operator": {
  "name": "Vor- und Nachname (oder Firma)",
  "street": "Straße Nr.",
  "city": "PLZ Ort",
  "country": "Deutschland",
  "email": "kontakt@…",
  "phone": "",
  "hoster": "Name und Anschrift des Webhosters",
  "logRetention": "7 Tage",
  "turnProvider": "Metered (metered.ca)",
  "turnDetails": "Sitz, Speicherdauer, Verarbeitungsorte – Beispiel für Metered in config/example.json",
  "sourceUrl": "https://github.com/…/pinnwandel"
}
```

- Pflicht sind `name`, `street`, `city`, `email`, `hoster`, und `turnProvider`, sobald TURN eingetragen ist.
  Dazu gehört `turnDetails`: ganze Sätze zu Sitz, Speicherdauer und Verarbeitungsorten des TURN-Anbieters. Bleibt es leer,
  fehlt der Absatz. Die Angaben beim Anbieter nachlesen, sie können sich ändern.
  Prüfen: `python3 tools/legal.py check prod`.
- `tools/deploy.sh prod` bricht ab, solange etwas fehlt. Bei `test` gibt es nur einen Hinweis, und die Seiten zeigen
  die Lücken rot an. Der Dev-Server füllt die Seiten genauso, beim Abruf.
- Die Datenschutzerklärung passt sich der Konfiguration an: eigener oder öffentlicher Vermittlungs-Server,
  Standard- oder eigene STUN-Server, mit oder ohne TURN.
- `operator` geht nicht in die ausgelieferte `config.json`. Die E-Mail-Adresse steht auf den Seiten als
  Zeichen-Entitäten (für Menschen normal lesbar, für einfache Adress-Sammler nicht). Das Impressum ist `noindex`.
- Test-Instanzen bekommen eine `robots.txt` mit `Disallow: /`, Produktion `Allow: /`.

**Vor dem Livegang:**

1. Mit dem Hoster einen **Vertrag zur Auftragsverarbeitung** (AVV, Art. 28 DSGVO) schließen. Die meisten Hoster
   bieten ihn im Kundenmenü an. Die Datenschutzerklärung geht davon aus.
2. Beim Hoster nachsehen, wie lange **Server-Logs** aufbewahrt werden, und als `logRetention` eintragen.
   Wenn möglich IP-Adressen in den Logs kürzen lassen.
   Bei Metered läuft der Umweg nur dann sicher allein über EU-Server, wenn Metered das auf Anfrage schriftlich bestätigt
   ([Ziffer 1.16](https://www.metered.ca/gdpr)).
3. Die Texte sind eine sorgfältige Vorlage, **keine Rechtsberatung**. Für eine geschäftliche Nutzung von einer
   fachkundigen Stelle prüfen lassen. Ändert sich der Text, „Stand“ am Ende von `datenschutz.html` anpassen.
4. Nur geschäftsmäßig, etwa mit Firma: Angaben wie Rechtsform, Vertretung, Register oder USt-IdNr. ins Impressum
   ergänzen (Vorlage `public/impressum.html`).

---

## Abhängigkeiten aktualisieren

Einzige Bibliothek: PeerJS in `public/js/vendor/` (siehe README dort). Neue Version holen, mit jsDelivr
vergleichen, Prüfsumme und Version in `public/js/vendor/README.md` und `public/js/config.js` anpassen,
Lizenztexte in `public/js/vendor/LICENSES.txt` prüfen, `python3 tools/check.py`, auf `test` ausprobieren.
