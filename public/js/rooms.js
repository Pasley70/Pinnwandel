// Gespeicherte Räume – alles, was nach dem Schließen des Tabs im Browser bleibt.
//   Moderation: der Stand des Raums (offen: zum Weitermachen, beendet: nur das Ergebnis)
//   Gäste:      je Raum Name, Kennung und Schlüssel zum Wiederverbinden – keine Inhalte
// Beides verfällt 7 Tage nach der letzten Änderung. Bloßes Anschauen verlängert nichts.

import { FLOWS } from './flows.js';
import { addBreaks } from './breaks.js';
import { NS } from './config.js';
import { uid } from './util.js';

const DAY = 24 * 60 * 60 * 1000;
export const KEEP_DAYS = 7;
const TTL = KEEP_DAYS * DAY;
const HOST = `${NS}:host:`;
const ME = `${NS}:me:`;

const read = (store, k) => { try { return JSON.parse(store.getItem(k)); } catch { return null; } };
const keysOf = (store, prefix) => { try { return Object.keys(store).filter((k) => k.startsWith(prefix)); } catch { return []; } };
const alive = (r) => !!r && Date.now() - r.at < TTL;

/* ---------- Räume der Moderation ---------- */

/** Raum sichern. false: ging nicht (Speicher voll oder gesperrt). */
export function saveHosted(s) {
  try { localStorage.setItem(HOST + s.code, JSON.stringify({ s, at: s.touchedAt || Date.now() })); return true; } catch { return false; }
}

export function loadHosted(code) {
  const r = read(localStorage, HOST + code);
  if (!alive(r) || !r.s) return null;
  r.s.touchedAt = r.at;
  return addBreaks(r.s, FLOWS[r.s.formatId]);
}

export function listHosted() {
  return keysOf(localStorage, HOST).map((k) => read(localStorage, k)).filter((r) => alive(r) && r.s).map(({ s, at }) => ({ s: addBreaks(s, FLOWS[s.formatId]), at })).map(({ s, at }) => ({
    code: s.code, title: s.title, kind: s.kind || 'retro', phase: s.phase, at, until: at + TTL,
    parts: Object.values(s.people || {}).filter((p) => p.role === 'part' && !p.out).length, // ohne Moderation, wie im Abschluss und im Export
    step: s.phase === 'retro' ? FLOWS[s.formatId]?.steps[s.stepIdx]?.title || '' : '',
  })).sort((a, b) => b.at - a.at);
}

export function forgetHosted(code) { try { localStorage.removeItem(HOST + code); } catch { /* gesperrt */ } }

export const keptUntil = (s) => (s.touchedAt || Date.now()) + TTL;

/**
 * Beendeter Raum wird zum reinen Ergebnis: Niemand kommt mehr hinein, und wer wie gepunktet
 * oder bewertet hat, steht nicht mehr drin. Texte mit Namen, Summen und die Liste der Leute bleiben.
 * Räume von früher (ohne `names`) verlieren auch die Zuordnung der Texte: Dort war Anonymität versprochen.
 */
export function sealRoom(s) {
  if (s.phase !== 'ended' || s.sealed) return s;
  const sum = (o) => Object.values(o || {}).reduce((a, b) => a + b, 0);
  for (const n of Object.values(s.notes || {})) { if (!s.names) { n.author = null; delete n.statusBy; } const d = sum(n.dots); n.dots = d ? { alle: d } : {}; }
  if (!s.names) for (const a of s.actions || []) { a.by = null; delete a.edit; }
  if (!s.names) for (const e of s.log || []) if (e.k !== 'chat') e.by = null; // Im Chat stand der Name von Anfang an
  // Sortiert, damit auch die Reihenfolge der Bewertungen nichts verrät.
  s.roti = Object.fromEntries(Object.values(s.roti || {}).sort().map((v, i) => [`r${i}`, v]));
  s.votes = {};
  delete s.acks;
  if (s.est) {
    Object.assign(s.est, { votes: {}, peek: {}, current: null, revealed: false });
    for (const it of Object.values(s.est.items || {})) { it.owner = null; it.flags = []; if (!s.names) { it.briefBy = {}; for (const n of it.notes || []) n.by = null; } }
  }
  // „online“ heißt hier: war dabei. Der Schlüssel zum Wiederverbinden hat keinen Zweck mehr.
  for (const p of Object.values(s.people)) { delete p.secret; delete p.ticket; delete p.ask; delete p.intro; delete p.context; delete p.aiRole; p.online = true; p.hand = 0; }
  s.sealed = true;
  return s;
}

/* ---------- Gast: Wer bin ich in diesem Raum? ---------- */

// „Nur in diesem Browser“: Alle Tabs teilen sich einen Speicher – dort pro Tab merken.
const meStore = (mode) => (mode === 'local' ? sessionStorage : localStorage);
export function loadMe(mode, code) {
  const r = read(meStore(mode), ME + code);
  return r && (!r.at || alive(r)) ? r : null;
}
export function saveMe(mode, code, me) { try { meStore(mode).setItem(ME + code, JSON.stringify({ ...me, at: Date.now() })); } catch { /* egal */ } }
export function clearMe(mode, code) { try { meStore(mode).removeItem(ME + code); } catch { /* egal */ } }

/* ---------- Aufräumen (bei jedem Öffnen der Seite) ---------- */

export function sweepRooms() {
  for (const k of keysOf(localStorage, HOST)) {
    const r = read(localStorage, k);
    if (!alive(r) || !r.s) { localStorage.removeItem(k); continue; }
    // Beendet, aber nie sauber geschlossen (Absturz, ältere Version): jetzt nachholen.
    if (r.s.phase === 'ended' && !r.s.sealed) { r.s.touchedAt = r.at; saveHosted(sealRoom(r.s)); }
  }
  for (const k of keysOf(localStorage, ME)) {
    const r = read(localStorage, k);
    if (!r || (r.at && !alive(r))) localStorage.removeItem(k);
    else if (!r.at) { try { localStorage.setItem(k, JSON.stringify({ ...r, at: Date.now() })); } catch { /* egal */ } } // ältere Version: Frist läuft ab jetzt
  }
}

/* ---------- Ist der Raum gerade in einem Tab dieses Browsers offen? ---------- */

// Web Locks: Der Tab hält die Sperre, solange der Raum offen ist. Schließt oder stürzt er ab, gibt der Browser sie frei.
// Ohne Web Locks (kein HTTPS) gilt der Raum als nicht offen.
export function holdRoom(code) {
  let release = () => {};
  const done = new Promise((r) => { release = r; });
  navigator.locks?.request(HOST + code, () => done).catch(() => {});
  return release;
}
export async function isRoomOpen(code) {
  try { return (await navigator.locks.query()).held.some((l) => l.name === HOST + code); } catch { return false; }
}

/** Neue, zufällige Raum-Kennung: Der Code kann sich wiederholen, sie nicht. */
export const newRoomId = () => uid(12);
