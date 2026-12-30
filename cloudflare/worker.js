// Cloudflare Worker für Pinnwandel. Er macht zwei Dinge, beide optional:
//   1. GET /api/turn: kurzlebige TURN-Zugangsdaten von Cloudflare holen und an den Browser geben.
//      Der Schlüssel bleibt hier. In config/<umgebung>.json steht nur "turnCredentialsUrl": "api/turn".
//   2. Alles andere: die statischen Dateien ausliefern (nur wenn die Seite selbst bei Cloudflare liegt).
//
// Einrichten: docs/BETRIEB.md, „TURN“ und „Bei Cloudflare hosten“.
//
// Geheimnisse (wrangler secret put …):  TURN_KEY_ID, TURN_KEY_SECRET. Fehlen sie, antwortet /api/turn mit 503.
// Variablen (optional):
//   ALLOWED_ORIGINS  Liegt die Seite woanders: ihre Adresse, mehrere mit Komma. Zum Beispiel https://example.org
//   TURN_LABEL       Kennzeichen für die Auswertung bei Cloudflare, z. B. „prod“. Keine Personen-Daten.
//
// Was das schützt und was nicht: Fremde Seiten können den Dienst nicht einbinden, eine Adresse kann ihn nicht
// fluten, abgegriffene Zugangsdaten laufen ab. Wer ein eigenes Skript schreibt, kommt trotzdem an Zugangsdaten:
// Ohne Konten lässt sich das nicht verhindern. Deshalb den Verbrauch im Blick behalten.

const API = 'https://rtc.live.cloudflare.com/v1/turn/keys/';
// 8 Stunden: länger als ein Workshop-Tag am Stück. Danach verbindet sich der Gast mit neuen Zugangsdaten.
// Nicht exportieren: Cloudflare erlaubt hier nur Funktionen und Handler, sonst startet der Worker nicht.
const TTL = 8 * 60 * 60;

const reply = (status, body, headers = {}) => new Response(body === null ? null : JSON.stringify(body), {
  status,
  headers: {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store',
    'X-Content-Type-Options': 'nosniff',
    Vary: 'Origin, Sec-Fetch-Site',
    ...headers,
  },
});

/** Darf diese Seite fragen? Die eigene immer, fremde nur aus ALLOWED_ORIGINS. */
function access(request, env) {
  const origin = request.headers.get('Origin');
  const site = request.headers.get('Sec-Fetch-Site');
  if (origin && origin !== new URL(request.url).origin) {
    const allowed = String(env.ALLOWED_ORIGINS || '').split(',').map((s) => s.trim().replace(/\/$/, '')).filter(Boolean);
    return allowed.includes(origin) ? { ok: true, cors: { 'Access-Control-Allow-Origin': origin } } : { ok: false };
  }
  // Bei Abrufen der eigenen Seite fehlt Origin. Dann sagt Sec-Fetch-Site, woher sie kommen (ältere Browser: nichts).
  return { ok: !!origin || !site || site === 'same-origin' };
}

async function turn(request, env) {
  const { ok, cors } = access(request, env);
  if (!ok) return reply(403, { error: 'origin' });
  if (request.method === 'OPTIONS') return reply(204, null, { ...cors, 'Access-Control-Allow-Methods': 'GET' });
  if (request.method !== 'GET') return reply(405, { error: 'method' }, { ...cors, Allow: 'GET, OPTIONS' });
  if (!env.TURN_KEY_ID || !env.TURN_KEY_SECRET) return reply(503, { error: 'not-configured' }, cors);
  if (env.TURN_LIMIT) {
    const { success } = await env.TURN_LIMIT.limit({ key: request.headers.get('CF-Connecting-IP') || 'unbekannt' });
    if (!success) return reply(429, { error: 'too-many' }, { ...cors, 'Retry-After': '60' });
  }
  try {
    const r = await fetch(`${API}${encodeURIComponent(env.TURN_KEY_ID)}/credentials/generate-ice-servers`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${env.TURN_KEY_SECRET}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ ttl: TTL, ...(env.TURN_LABEL ? { customIdentifier: String(env.TURN_LABEL).slice(0, 64) } : {}) }),
      signal: AbortSignal.timeout(4000), // die App wartet 5 Sekunden
    });
    if (!r.ok) throw new Error(`Status ${r.status}`);
    // Nur die TURN-Einträge: STUN hat die App schon. Port 53 sperren viele Browser.
    const iceServers = [].concat((await r.json()).iceServers || [])
      .map((s) => ({ ...s, urls: [].concat(s.urls || []).filter((u) => /^turns?:/i.test(u) && !/:53(\?|$)/.test(u)) }))
      .filter((s) => s.urls.length);
    if (!iceServers.length) throw new Error('keine TURN-Adressen in der Antwort');
    return reply(200, { iceServers }, cors);
  } catch (e) {
    console.error('TURN-Zugangsdaten nicht bekommen:', e.message); // nie die Antwort oder den Schlüssel protokollieren
    return reply(502, { error: 'upstream' }, cors);
  }
}

export default {
  async fetch(request, env) {
    const { pathname } = new URL(request.url);
    if (pathname === '/api/turn') return turn(request, env);
    if (env.ASSETS && !pathname.startsWith('/api/')) return env.ASSETS.fetch(request);
    return reply(404, { error: 'not-found' });
  },
};
