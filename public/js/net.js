// Transporte: PeerJS (WebRTC, geräteübergreifend) und BroadcastChannel (nur Tabs eines Browsers).
// Beide bieten dieselbe kleine Schnittstelle:
//   Host:   onConnect(id), onData(id, msg), onClose(id), onFail({ name, relay }), send(id, msg), close(id), destroy()
//   Client: onData(msg), onClose(), send(msg), destroy()
// Der Verbindungsaufbau meldet seine Etappen (opts.onPhase), damit niemand vor einer stummen Sanduhr sitzt:
//   lib (Bibliothek laden) → signal (Vermittlung) → room (Raum suchen) → direct (Direktverbindung) → join
//   Ist ein Umweg-Server (TURN) eingerichtet, kommt bei Bedarf nach „direct“ noch → relay (Plan B).
// Fehler tragen einen Code (err.message) und die Etappe, in der es hakte (err.stage).

import { PEER_OPTIONS, PEERJS_URL, ID_PREFIX, ICE_SERVERS, ICE_URL, NS } from './config.js';
import { uid } from './util.js';
import { pack, unpacker } from './parts.js';

export function getMode() {
  return new URLSearchParams(location.search).get('net') === 'local' ? 'local' : 'peer';
}

const hostId = (code) => ID_PREFIX + code.toLowerCase();
const noop = () => {};
const makeT = () => ({ onConnect: noop, onData: noop, onClose: noop, onFail: noop, send: noop, close: noop, destroy: noop });
const err = (code, stage) => Object.assign(new Error(code), { stage });

export const openHost = (mode, code, opts = {}) => (mode === 'local' ? localHost(code, opts) : peerHost(code, opts));
export const openClient = (mode, code, opts = {}) => (mode === 'local' ? localClient(code, opts) : peerClient(code, opts));

// Wie lange jede Etappe dauern darf (ms).
// direct: ohne Plan B. tryDirect: erster, direkter Versuch, wenn es danach noch den Umweg gibt.
// relay: Zugangsdaten holen plus Verbindung über den Umweg-Server.
const LIMIT = { lib: 10000, signal: 12000, room: 10000, direct: 20000, tryDirect: 10000, relay: 25000 };
// Fehler des Signalisierungs-Servers – nach dem Verbindungsaufbau unkritisch.
const SIGNAL_ERR = ['network', 'disconnected', 'server-error', 'socket-error', 'socket-closed', 'ssl-unavailable'];

/* ---------- PeerJS laden ---------- */

let peerLib = null;
function loadScript(src, ms) {
  return new Promise((res, rej) => {
    const s = document.createElement('script');
    // Hängt die Anfrage (Proxy hält sie fest), nicht ewig warten.
    const timer = setTimeout(() => { s.onload = s.onerror = null; s.remove(); rej(new Error('lib')); }, ms);
    s.src = src; s.async = true; s.crossOrigin = 'anonymous';
    s.onload = () => { clearTimeout(timer); res(); };
    s.onerror = () => { clearTimeout(timer); s.remove(); rej(new Error('lib')); };
    document.head.appendChild(s);
  });
}
export function loadPeer() {
  if (window.Peer) return Promise.resolve(window.Peer);
  if (!peerLib) {
    peerLib = (async () => {
      try { await loadScript(PEERJS_URL, LIMIT.lib); } catch { /* fehlt oder hängt */ }
      if (window.Peer) return window.Peer;
      throw err('lib', 'lib');
    })();
    peerLib.catch(() => { peerLib = null; });
  }
  return peerLib;
}

/* ---------- STUN/TURN ---------- */
// Der Umweg-Server (TURN) ist Plan B: Erst versuchen Gast und Moderation es direkt, nur mit STUN.
// Scheitert das, holt der Gast die TURN-Zugangsdaten und wählt neu; die Moderation nutzt den Umweg
// dann nur für diese eine Verbindung. So erfährt der TURN-Anbieter nur von Gästen, die ihn brauchen.

const isTurnUrl = (u) => /^turns?:/i.test(u);
/** Nur die STUN- (turn = false) oder nur die TURN-Adressen (turn = true) einer ICE-Liste. */
const only = (list, turn) => list
  .map((x) => ({ ...x, urls: [].concat(x?.urls).filter((u) => typeof u === 'string' && isTurnUrl(u) === turn) }))
  .filter((x) => x.urls.length);
const baseList = () => PEER_OPTIONS.config?.iceServers || ICE_SERVERS; // alte Konfiguration hat Vorrang

/** Ist eine TURN-Adresse eingetragen? */
export const hasTurn = (list) => list.some((x) => [].concat(x.urls).some(isTurnUrl));
/** Gibt es einen Umweg – fest eingetragen oder über ICE_URL? */
export const relayConfigured = () => hasTurn(baseList()) || (!!ICE_URL && !PEER_OPTIONS.config?.iceServers);
/** Server für den direkten Weg. Ohne TURN: Der Umweg-Anbieter bekommt davon nichts mit. */
export const stunServers = () => only(baseList(), false);

let iceCache = null; // { at, list }
/** TURN-Server mit Zugangsdaten: feste aus config.json plus – falls eingerichtet – die von ICE_URL. Erst bei Bedarf holen. */
export async function turnServers() {
  const fixed = only(baseList(), true);
  if (!ICE_URL || PEER_OPTIONS.config?.iceServers) return fixed;
  if (iceCache && Date.now() - iceCache.at < 10 * 60000) return [...fixed, ...iceCache.list];
  try {
    const ctl = new AbortController();
    const timer = setTimeout(() => ctl.abort(), 5000);
    const r = await fetch(ICE_URL, { signal: ctl.signal, cache: 'no-store' });
    clearTimeout(timer);
    if (!r.ok) throw new Error(`Status ${r.status}`); // nicht merken, der nächste Versuch fragt neu
    const j = await r.json();
    const got = only(Array.isArray(j) ? j : j?.iceServers || [], true);
    iceCache = { at: Date.now(), list: got };
    return [...fixed, ...got];
  } catch (e) {
    console.warn(`[${NS}] TURN-Zugangsdaten nicht abrufbar`, e);
    return fixed;
  }
}
/** Alles zusammen (für den Verbindungstest). */
export async function iceServers() { return [...stunServers(), ...(await turnServers())]; }

const peerConfig = (ice) => ({ ...(PEER_OPTIONS.config || {}), iceServers: ice });

// Die Moderation übernimmt die TURN-Liste, die ein Gast im zweiten Versuch mitschickt. Damit ihr Browser
// nicht an beliebige Adressen geschickt werden kann: nur turn:/turns: mit Namen (keine IP, kein localhost)
// und üblichen Ports – oder genau die Adressen, die in config.json stehen.
const RELAY_URL = /^turns?:([a-z0-9-]+\.)+[a-z]{2,}(:(53|80|443|3478|5349))?(\?transport=(udp|tcp))?$/i;
function cleanRelay(list) {
  if (!Array.isArray(list)) return [];
  const own = new Set(only(baseList(), true).flatMap((x) => x.urls));
  const str = (v) => typeof v === 'string' && v.length <= 256;
  return list.slice(0, 8).map((x) => ({
    urls: [].concat(x?.urls).filter((u) => str(u) && (own.has(u) || RELAY_URL.test(u))).slice(0, 6),
    ...(str(x?.username) ? { username: x.username } : {}),
    ...(str(x?.credential) ? { credential: x.credential } : {}),
  })).filter((x) => x.urls.length);
}
// Der Umweg nur für diese eine Verbindung. Greift, solange die Antwort an den Gast noch nicht steht –
// PeerJS meldet „connection“, bevor es die Antwort erzeugt.
function addRelay(pc, relay) {
  try {
    const c = pc.getConfiguration();
    pc.setConfiguration({ ...c, iceServers: [...(c.iceServers || []), ...relay] });
    return true;
  } catch (e) {
    console.warn(`[${NS}] Umweg für diese Verbindung nicht gesetzt`, e);
    return false;
  }
}

// Brauchte der Gast schon einmal den Umweg, geht er bei der nächsten Verbindung (Neuladen, Wiederverbinden)
// gleich mit – statt wieder 10 Sekunden auf den direkten Weg zu warten.
const RELAY_KEY = `${NS}:relay`;
const relayFirst = () => { try { return sessionStorage.getItem(RELAY_KEY) === '1'; } catch { return false; } };
const rememberRelay = () => { try { sessionStorage.setItem(RELAY_KEY, '1'); } catch { /* egal */ } };

/* ---------- PeerJS: Moderation ---------- */

async function peerHost(code, { onPhase = noop } = {}) {
  onPhase('lib');
  const Peer = await loadPeer();
  onPhase('signal');
  return new Promise((resolve, reject) => {
    const t = makeT();
    const conns = new Map();
    let open = false, wait = 2000, again = null; // wait/again: Neuanmeldung bei der Vermittlung
    const peer = new Peer(hostId(code), { debug: 1, ...PEER_OPTIONS, config: peerConfig(stunServers()) });
    const timer = setTimeout(() => { if (!open) { peer.destroy(); reject(err('signal', 'signal')); } }, LIMIT.signal);

    // Wieder bei der Vermittlung angemeldet: Abstand für das nächste Mal zurücksetzen.
    peer.on('open', () => { open = true; clearTimeout(timer); wait = 2000; resolve(t); });
    peer.on('error', (e) => {
      if (!open) {
        clearTimeout(timer); peer.destroy();
        reject(err(e.type === 'unavailable-id' ? 'taken' : e.type === 'browser-incompatible' ? 'webrtc' : 'signal', 'signal'));
      } else if (e.type !== 'peer-unavailable') {
        console.warn(`[${NS}] peer`, e.type, e.message);
      }
    });
    // Verbindung zum Signalisierungs-Server weg: Datenkanäle laufen weiter, neue Gäste brauchen ihn aber.
    // Neu anmelden mit wachsendem Abstand (2 s … 30 s): Ist die Vermittlung weg oder sperrt sie gerade
    // (zu viele Anmeldungen von dieser IP), macht Hämmern es nur schlimmer.
    peer.on('disconnected', () => {
      if (!open || peer.destroyed) return;
      clearTimeout(again);
      again = setTimeout(() => { try { if (!peer.destroyed && peer.disconnected) peer.reconnect(); } catch { /* egal */ } }, Math.round(wait * (0.8 + Math.random() * 0.4)));
      wait = Math.min(wait * 2, 30000);
    });
    peer.on('connection', (conn) => {
      const id = conn.connectionId;
      const meta = conn.metadata || {};
      const name = typeof meta.name === 'string' ? meta.name.slice(0, 24) : '';
      // Zweiter Versuch des Gasts: Umweg-Server für diese Verbindung dazunehmen.
      const relay = cleanRelay(meta.relay);
      const viaRelay = relay.length > 0 && !!conn.peerConnection && addRelay(conn.peerConnection, relay);
      // Erster Versuch mit Plan B: Scheitert er, versucht es der Gast gleich über den Umweg – kein Alarm.
      const quiet = meta.fallback === true;
      let opened = false, failed = false;
      const whole = unpacker();
      // Kommt die Verbindung nicht zustande, erfährt es die Moderation – sonst wartet der Gast im Stillen.
      const fail = () => {
        if (opened || failed) return;
        failed = true; clearTimeout(slow);
        if (!quiet) t.onFail({ name, relay: viaRelay });
        try { conn.close(); } catch { /* egal */ }
      };
      const slow = setTimeout(fail, (viaRelay ? LIMIT.relay : LIMIT.direct) + 5000);
      const gone = () => { if (!opened) return fail(); if (conns.delete(id)) t.onClose(id); };
      conn.on('open', () => { opened = true; clearTimeout(slow); conns.set(id, conn); t.onConnect(id); });
      conn.on('data', (d) => { const m = conns.has(id) && whole(d); if (m) t.onData(id, m); });
      conn.on('close', gone);
      conn.on('error', gone);
      conn.on('iceStateChanged', (s) => { if (s === 'failed' || s === 'closed') gone(); });
    });

    t.send = (id, m) => { const c = conns.get(id); if (c?.open) { try { for (const x of pack(m)) c.send(x); } catch { /* Kanal zu */ } } };
    t.close = (id) => { const c = conns.get(id); conns.delete(id); try { c?.close(); } catch { /* egal */ } };
    t.destroy = () => { clearTimeout(again); try { peer.destroy(); } catch { /* egal */ } };
  });
}

/* ---------- PeerJS: Gast ---------- */

async function peerClient(code, { onPhase = noop, name = '', signal } = {}) {
  onPhase('lib');
  const Peer = await loadPeer();
  if (signal?.aborted) throw err('cancel', 'lib');
  onPhase('signal');
  const stun = stunServers();
  const canRelay = relayConfigured();
  // relay: null = Umweg noch nicht versucht, sonst die TURN-Liste (leer = keine Zugangsdaten bekommen).
  let relay = canRelay && relayFirst() ? await turnServers() : null;
  if (relay && !relay.length) relay = null;
  if (signal?.aborted) throw err('cancel', 'signal');
  return new Promise((resolve, reject) => {
    const t = makeT();
    let settled = false, closed = false, stage = 'signal', timer = null, conn = null, planned = !!relay;
    const peer = new Peer({ debug: 1, ...PEER_OPTIONS, config: peerConfig(relay ? [...stun, ...relay] : stun) });
    const fail = (why) => {
      if (settled) return;
      if (why === 'blocked' && canRelay && !planned) return void planB();
      settled = true; clearTimeout(timer);
      try { peer.destroy(); } catch { /* egal */ }
      const e = err(why, stage);
      e.relay = !canRelay ? 'none' : relay?.length ? 'tried' : 'nocreds'; // für die Fehlermeldung
      reject(e);
    };
    // Jede Etappe hat ihre Frist. Läuft sie ab, sagen wir, wo es hakt.
    const enter = (st, why, ms = LIMIT[st]) => {
      stage = st; onPhase(st);
      clearTimeout(timer); timer = setTimeout(() => fail(why), ms);
    };
    const lost = () => {
      if (!settled) return fail(stage === 'direct' || stage === 'relay' ? 'blocked' : stage === 'room' ? 'nohost' : 'network');
      if (closed) return;
      closed = true; t.onClose();
    };
    // Plan B: Direkt kam nichts zustande → TURN-Zugangsdaten holen und über den Umweg neu wählen.
    const planB = async () => {
      planned = true;
      const old = conn; conn = null;
      try { old?.close(); } catch { /* egal */ }
      enter('relay', 'blocked');
      relay = await turnServers();
      if (settled) return; // inzwischen abgebrochen
      if (!relay.length) return fail('blocked');
      peer.options.config = peerConfig([...stun, ...relay]);
      dial();
    };
    const dial = () => {
      const metadata = { name };
      if (relay) metadata.relay = relay; // die Moderation nimmt den Umweg für diese Verbindung dazu
      else if (canRelay) metadata.fallback = true; // scheitert es, kommt gleich ein zweiter Versuch
      const c = peer.connect(hostId(code), { reliable: true, serialization: 'json', metadata });
      conn = c;
      const whole = unpacker();
      const mine = () => c === conn; // Ereignisse eines aufgegebenen Versuchs zählen nicht
      // Antwort der Moderation da → Raum gefunden, jetzt läuft die Suche nach einem Weg.
      const answered = () => {
        if (!mine() || settled || stage !== 'room') return;
        if (relay) enter('relay', 'blocked');
        else enter('direct', 'blocked', canRelay ? LIMIT.tryDirect : LIMIT.direct);
      };
      const pc = c.peerConnection;
      pc?.addEventListener?.('signalingstatechange', () => { if (pc.signalingState === 'stable' && pc.remoteDescription) answered(); });
      c.on('open', () => {
        if (!mine() || settled) return;
        settled = true; clearTimeout(timer);
        if (relay) rememberRelay();
        onPhase('join');
        resolve(t);
      });
      c.on('data', (d) => { const m = mine() && whole(d); if (m) t.onData(m); });
      c.on('close', () => { if (mine()) lost(); });
      c.on('error', () => { if (mine()) lost(); });
      c.on('iceStateChanged', (s) => {
        if (!mine()) return;
        if (s === 'checking') answered();
        if (s === 'failed' || s === 'closed') lost();
      });
    };
    enter('signal', 'signal');
    signal?.addEventListener('abort', () => fail('cancel'));

    peer.on('error', (e) => {
      if (!settled) {
        if (e.type === 'peer-unavailable') return fail('notfound');
        if (e.type === 'browser-incompatible') return fail('webrtc');
        if (stage === 'signal') return fail('signal');
        if (SIGNAL_ERR.includes(e.type)) return; // Vermittlung wackelt – die Direktverbindung kann trotzdem klappen
        return lost();
      }
      if (SIGNAL_ERR.includes(e.type)) return;
      lost();
    });
    peer.on('open', () => {
      enter('room', 'nohost');
      dial();
    });
    t.send = (m) => { if (conn?.open) { try { for (const x of pack(m)) conn.send(x); } catch { /* Kanal zu */ } } };
    t.destroy = () => { closed = true; clearTimeout(timer); try { peer.destroy(); } catch { /* egal */ } };
  });
}

/* ---------- BroadcastChannel („Nur in diesem Browser“) ---------- */

function localHost(code, { onPhase = noop } = {}) {
  onPhase('signal');
  return new Promise((resolve, reject) => {
    const bc = new BroadcastChannel(`${NS}:` + code);
    const t = makeT();
    const conns = new Set();
    const probe = uid();
    let taken = false;
    bc.onmessage = (e) => { if (e.data?.k === 'probe-ack' && e.data.to === probe) taken = true; };
    bc.postMessage({ k: 'probe', from: probe });

    setTimeout(() => {
      if (taken) { bc.close(); reject(err('taken', 'signal')); return; }
      bc.onmessage = (e) => {
        const m = e.data || {};
        if (m.k === 'probe') bc.postMessage({ k: 'probe-ack', to: m.from });
        else if (m.k === 'hello') {
          if (conns.has(m.from)) { conns.delete(m.from); t.onClose(m.from); }
          conns.add(m.from);
          bc.postMessage({ k: 'hi', to: m.from });
          t.onConnect(m.from);
        } else if (m.k === 'msg' && m.to === 'host' && conns.has(m.from)) t.onData(m.from, m.d);
        else if (m.k === 'bye' && conns.delete(m.from)) t.onClose(m.from);
      };
      bc.postMessage({ k: 'host-up' });
      resolve(t);
    }, 300);

    t.send = (id, d) => { if (conns.has(id)) bc.postMessage({ k: 'msg', to: id, d }); };
    t.close = (id) => { if (conns.delete(id)) bc.postMessage({ k: 'kick', to: id }); };
    t.destroy = () => { try { bc.postMessage({ k: 'host-down' }); bc.close(); } catch { /* egal */ } };
  });
}

function localClient(code, { onPhase = noop, signal } = {}) {
  onPhase('room');
  return new Promise((resolve, reject) => {
    const bc = new BroadcastChannel(`${NS}:` + code);
    const me = uid();
    const t = makeT();
    let ok = false, closed = false;
    const bye = () => { try { bc.postMessage({ k: 'bye', from: me }); } catch { /* egal */ } };
    bc.onmessage = (e) => {
      const m = e.data || {};
      if (m.k === 'hi' && m.to === me) { if (!ok) { ok = true; onPhase('join'); resolve(t); } }
      else if (m.k === 'msg' && m.to === me) t.onData(m.d);
      // host-up: Die Moderation hat neu geladen – sofort neu verbinden.
      else if (ok && !closed && (m.k === 'host-down' || m.k === 'host-up' || (m.k === 'kick' && m.to === me))) { closed = true; t.onClose(); }
    };
    bc.postMessage({ k: 'hello', from: me });
    setTimeout(() => { if (!ok) { bc.close(); reject(err('notfound', 'room')); } }, 1500);
    signal?.addEventListener('abort', () => { if (!ok) { ok = true; bc.close(); reject(err('cancel', 'room')); } });
    window.addEventListener('pagehide', bye);

    t.send = (d) => { if (!closed) bc.postMessage({ k: 'msg', from: me, to: 'host', d }); };
    t.destroy = () => { closed = true; bye(); window.removeEventListener('pagehide', bye); try { bc.close(); } catch { /* egal */ } };
  });
}
