// Konfiguration.
//
// Hier stehen nur Standardwerte ohne Geheimnisse. Alles, was je Umgebung (Entwicklung, Test, Produktion)
// anders ist, steht in einer optionalen Datei config.json neben index.html. Sie ist nicht im Git:
//   · Vorlage:     config/example.json (im Repo, ohne Zugangsdaten)
//   · je Umgebung: config/dev.json, config/test.json, config/prod.json (lokal, per .gitignore ausgeschlossen)
//   · tools/devserver.py liefert config/dev.json als /config.json aus, tools/deploy.sh legt beim Ausspielen
//     config/<umgebung>.json als config.json ab.
// Fehlt config.json oder ist sie kaputt, läuft Pinnwandel mit den Standardwerten: direkte Verbindungen
// über STUN, kein Umweg-Server (TURN). Das reicht in den meisten Netzen.
//
// Netz in Kürze (Details: docs/BETRIEB.md):
//   1. Vermittlung (PeerJS-Server): Standard ist der öffentliche Server 0.peerjs.com.
//      Eigener Server: "peerServer": { "host": "peer.example.com", "port": 443, "path": "/", "secure": true }
//   2. STUN: verrät dem Browser seine öffentliche Adresse. Reicht in den meisten Heimnetzen.
//   3. TURN (optional): leitet um, wenn direkte Verbindungen blockiert sind – typisch in Firmennetzen.
//      Nur Plan B: Erst wird es direkt versucht; scheitert das, holt der Gast die Zugangsdaten und wählt
//      über den Umweg neu. Feste Zugangsdaten ("turnServers") oder eine Adresse, die sie liefert
//      ("turnCredentialsUrl", z. B. Metered). Ohne beides gibt es keinen Plan B, sonst ändert sich nichts.

// Name des Tools, überall in der Oberfläche und im Export.
export const APP_NAME = 'Pinnwandel';

// Kurzname für interne Kennungen: Peer-ID, localStorage, BroadcastChannel.
export const NS = 'pinnwandel';

// Präfix der Peer-ID des Moderations-Browsers: <präfix><code>. Ändern trennt laufende Räume von neuen Gästen.
export const ID_PREFIX = `${NS}-v1-`;

// Die PeerJS-Bibliothek wird nur geladen, wenn sie gebraucht wird (nicht bei „Nur in diesem Browser“ und im Proberaum).
// Zuerst die mitgelieferte Kopie (js/vendor, unabhängig von gesperrten CDNs), dann die CDNs als Ersatz.
// Pfad relativ zu index.html.
export const PEERJS_URLS = [
  'js/vendor/peerjs.min.js',
  'https://unpkg.com/peerjs@1.5.4/dist/peerjs.min.js',
  'https://cdn.jsdelivr.net/npm/peerjs@1.5.4/dist/peerjs.min.js',
];

const DEFAULT_STUN = ['stun:stun.l.google.com:19302', 'stun:stun.cloudflare.com:3478'];

/* ---------- config.json lesen ---------- */

const LOCAL = await (async () => {
  try {
    const ctl = new AbortController();
    const timer = setTimeout(() => ctl.abort(), 3000);
    const r = await fetch('config.json', { cache: 'no-store', signal: ctl.signal });
    clearTimeout(timer);
    if (!r.ok) return {}; // keine config.json: Standardwerte
    const j = JSON.parse(await r.text()); // manche Server liefern statt 404 die Startseite – dann greift catch
    return j && typeof j === 'object' && !Array.isArray(j) ? j : {};
  } catch (e) {
    console.warn(`[${NS}] config.json nicht lesbar – es gelten die Standardwerte.`, e);
    return {};
  }
})();

const list = (v) => (Array.isArray(v) ? v : []);
const obj = (v) => (v && typeof v === 'object' && !Array.isArray(v) ? v : null);

// Umgebung (dev, test, prod) und Stand – setzt tools/deploy.sh. Außerhalb von prod zeigt die Startseite die Umgebung an.
export const ENV = typeof LOCAL.env === 'string' ? LOCAL.env : '';
export const BUILD = obj(LOCAL.build) || {};

// PeerJS-Optionen (eigener Vermittlungs-Server). Leer = öffentlicher Server 0.peerjs.com.
export const PEER_OPTIONS = obj(LOCAL.peerServer) || {};

// STUN- und TURN-Server. TURN am besten auch über TLS auf Port 443 anbieten (turns:…:443) –
// das kommt durch fast jede Firmen-Firewall, weil es wie normaler HTTPS-Verkehr aussieht.
// TURN-Zugangsdaten sind im Browser für jeden lesbar. Das lässt sich nicht vermeiden – deshalb beim
// Anbieter ein festes Limit setzen (keine Überziehung) und je Umgebung eigene Zugangsdaten nehmen.
export const ICE_SERVERS = [
  { urls: list(LOCAL.stunServers).length ? list(LOCAL.stunServers) : DEFAULT_STUN },
  ...list(LOCAL.turnServers).filter((x) => obj(x) && x.urls),
];

// Adresse, die TURN-Zugangsdaten liefert (JSON: Liste von ICE-Servern oder { iceServers: [...] }).
// Passt z. B. zu Metered (https://<app>.metered.live/api/v1/turn/credentials?apiKey=…), einem
// Cloudflare-Worker oder einem eigenen Dienst. Abgerufen wird erst, wenn ein Gast den Umweg braucht.
export const ICE_URL = typeof LOCAL.turnCredentialsUrl === 'string' ? LOCAL.turnCredentialsUrl : '';

// Definition of Ready für alle: diese Datei neben index.html ablegen (Admin). Fehlt sie, gilt die eingebaute Vorlage.
export const DOR_URL = typeof LOCAL.dorUrl === 'string' && LOCAL.dorUrl ? LOCAL.dorUrl : 'dor.md';

// Eigene Links im Footer der Startseite, vor Impressum und Datenschutz. Zum Beispiel zu einer eigenen Seite,
// die beim Ausspielen aus config/public/ dazukommt (docs/BETRIEB.md, „Eigene Seiten“):
//   "footerLinks": [{ "href": "ueber-uns.html", "text": "Über uns", "title": "Wer diese Instanz betreibt" }]
// Erlaubt sind relative Adressen und http(s). Alles andere (javascript: …) fällt weg.
export const FOOTER_LINKS = list(LOCAL.footerLinks)
  .filter((l) => obj(l) && typeof l.href === 'string' && typeof l.text === 'string' && l.text.trim())
  .filter((l) => !/^[a-z][a-z0-9+.-]*:/i.test(l.href.trim()) || /^https?:/i.test(l.href.trim()))
  .map((l) => ({ href: l.href.trim(), text: l.text.trim(), title: typeof l.title === 'string' ? l.title : '' }));

// Umzug der Browser-Daten vom alten Namen (bis Dezember 2026 „retromat:…“ und „teamtisch:…“):
// eigene DoR, laufende Räume der Moderation, wer man im Raum ist. Läuft einmal, danach findet er nichts mehr.
try {
  for (const store of [localStorage, sessionStorage]) {
    for (const k of Object.keys(store)) {
      const old = /^(retromat|teamtisch):/.exec(k);
      if (!old) continue;
      const neu = `${NS}:${k.slice(old[0].length)}`;
      if (store.getItem(neu) === null) store.setItem(neu, store.getItem(k));
      store.removeItem(k);
    }
  }
} catch { /* Speicher gesperrt (privater Modus) – dann gibt es auch nichts umzuziehen */ }
