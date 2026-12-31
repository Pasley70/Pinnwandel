// Der Moderations-Browser ist der Host: Er hält den einzigen vollständigen Zustand,
// prüft jede Aktion und schickt jedem Gast eine eigene, gefilterte Sicht ("Projektion").
// So bleiben fremde Zettel in der Fokus-Phase wirklich privat – nicht nur per CSS versteckt.

import { BREAK_MIN, addBreaks } from './breaks.js';
import { FORMATS, NOTE_W, formatOf, zoneAt, zoneOf, formatsOf, isFrozen } from './formats.js';
import { freshGrid, editGrid, gridOpen } from './grid.js';
import { methodKind, firstMethod } from './estimate.js';
import { KINDS, estKind, isEst, flowOf, fitsKind, roundName } from './flows.js';
import { overlapZone } from './layout.js';
import { uid, clamp, debounce, NAME_MAX } from './util.js';
import { STAND, differs } from './stand.js';
import { safeMessage, own } from './safe.js';
import { freshEst, applyEst, deal, enterStep, startEst, estDone, projectEst } from './host-est.js';
import { roomDor } from './dor.js';
import { diff, patch } from './patch.js';
import { addLog, projectLog, react, CHAT_MAX } from './log.js';
import { typeOf, cleanType, cleanStatus, cleanSource, REFS_MAX } from './cards.js';
import { orderOf, GOAL_MAX } from './briefing.js';
import { ROLE_MAX } from './airoles.js';
import { saveHosted, sealRoom, newRoomId } from './rooms.js';

// Weiße Initialen darauf brauchen Kontrast 4,5 (tools/check.py rechnet nach).
export const COLORS = ['#BC5839', '#2F7D6D', '#4A6FD1', '#8960C5', '#966F11', '#277D9B', '#BF4D7C', '#568136',
  '#9B6A43', '#5B6BBF', '#AF6022', '#3B8363', '#A85570', '#3D7BA3', '#7C6B58'];
export const REACTIONS = ['👏', '😂', '💡', '❤️', '🤔'];

const FX = new Set(['cursor', 'drag', 'typing', 'react']);
const MAX_PEOPLE = 30;
const LATE = 5000; // so lange nach einem Schrittwechsel kommt noch an, was jemand gerade getippt hat (ms)
// Beim Schätzen gibt es keine Zettel: nur diese allgemeinen Nachrichten (plus alles mit „e:“).
// Eine KI darf fragen, zusammenfassen und vorschlagen, egal in welcher Rolle, sonst nichts: keine Karten, Punkte, Haken, Actions und keine fremden Zettel.
const AI_OK = new Set(['chat', 'typing', 'hand', 'note:add', 'note:edit', 'note:del', 'note:card', 'e:note', 'e:unnote', 'e:peek', 'ask']);
const MAX_AI = 3;
// Wer bekommt einen eigenen KI-Link? Fürs Erste nur die Moderation. Für alle: 'part' ergänzen, mehr braucht es nicht.
export const AI_INVITERS = new Set(['mod']);
const AI_GRACE = 150000; // so lange darf der Mensch hinter einer KI weg sein (neu laden, Netz weg), dann geht sie auch
// Private Frage einer KI an ihren Menschen, mit fertigen Antworten. Eine auf einmal.
export const ASK = { text: 200, opt: 40, opts: 3 };
const EST_OK = new Set(['rest', 'pick', 'chat', 'chat:react', 'agent', 'ask', 'answer', 'kick', 'mark', 'start', 'goto', 'timer', 'end', 'done', 'hand', 'lower', 'roti', 'kind', 'resume']);

const num = (v) => (Number.isFinite(+v) ? Math.round(clamp(+v, -4000, 8000)) : 0);
const clean = (s, n) => String(s ?? '').replace(/\s+/g, ' ').trim().slice(0, n);
export const INTRO_MAX = CHAT_MAX; // Vorstellung einer KI, kommt mit der Anmeldung
export const CONTEXT_MAX = 1000; // was ein Mensch seiner KI vorab mitgibt
export const TEXT_MAX = 280; // Zettel und Notizen
export const ACT_MAX = { text: 200, desc: 2000 }; // Action: Titel und optionale Beschreibung
export const STICKY_MAX = 400; // Zettel je Raum
export const BRIEFS_MAX = 50; // Aufträge je Raum
const NOTE_ID = /^[a-z0-9]{6,24}$/;
const cleanText = (s, n = TEXT_MAX) => String(s ?? '').replace(/\r/g, '').replace(/\n{3,}/g, '\n\n').trim().slice(0, n);
const chatText = (s) => cleanText(s, CHAT_MAX);

function fresh(code, title, modName, kind, practice) {
  const modPid = 'm' + uid(8);
  kind = KINDS[kind] ? kind : 'retro';
  return {
    v: 1, code, rid: newRoomId(), title: clean(title, 60) || roundName(kind), createdAt: Date.now(), touchedAt: Date.now(), modPid,
    kind, // Rubrik aus KINDS (flows.js)
    practice: practice ? { flow: practice, say: '' } : null, // Proberaum (practice.js): festes Format, wird nie gespeichert
    names: true, // Beiträge tragen Namen. Fehlt das (Räume von früher), bleiben sie anonym: So wurde dort geschrieben.
    phase: 'lobby', // lobby | retro (= läuft, bei Retro wie beim Schätzen) | ended
    people: {
      [modPid]: { pid: modPid, name: clean(modName, NAME_MAX) || 'Moderation', role: 'mod', color: '#1C1F26', online: true, joinedAt: Date.now(), done: false, hand: 0 },
    },
    colorIdx: 0,
    votes: {}, revealed: false, pick: null, // pick: Format, das die Moderation festlegt. null = das Team stimmt ab
    grid: null, // vom Team angelegte Schritte und Releases (grid.js), nur bei Formaten mit grid
    formatId: null, stepIdx: 0, breaks: true, // breaks: Schrittnummern zählen Pausen mit (breaks.js)
    rest: null, // Pause zwischen zwei Items: { left, dur } = Timer von davor
    timer: { dur: 0, left: 0, endsAt: null, running: false, rang: 0 },
    notes: {}, spotlight: null, actions: [], roti: {}, briefs: [], // briefs: Aufträge nach draußen (briefing.js)
    zTop: 0, siTop: 0,
    log: [], logTop: 0, // Chat und Protokoll (log.js)
    est: freshEst(roomDor(), kind),
  };
}

export class Host {
  constructor({ code, title, modName, kind, transport, restore, practice }) {
    this.t = transport;
    this.state = restore || fresh(code, title, modName, kind, practice);
    this.modPid = this.state.modPid;
    const st = this.state;
    st.zTop ??= 0; st.siTop ??= 0; st.log ??= []; st.briefs ??= [];
    st.kind ??= 'retro';
    st.rid ??= newRoomId();
    st.touchedAt ??= Date.now();
    st.est ??= freshEst(roomDor(), st.kind);
    st.est.peek = {};
    // Räume von vor der Rubrik „Ausrichten“: Übergabe lief unter Schätzen.
    if (st.kind === 'est' && methodKind(st.est.method) === 'decide') st.kind = 'decide';
    // Format gibt es nicht mehr (z. B. Sailboat)? Zurück in die Lobby statt kaputtem Raum.
    for (const [p, f] of Object.entries(st.votes || {})) if (!FORMATS[f]) delete st.votes[p];
    if (!FORMATS[st.pick] || !fitsKind(st.kind, st.pick)) st.pick = null;
    if (st.formatId && !fitsKind(st.kind, st.formatId)) Object.assign(st, { phase: 'lobby', formatId: null, stepIdx: 0, revealed: false, notes: {}, spotlight: null });
    // Räume von vor den wachsenden Spalten: Anker aus der Lage bestimmen (Grundraster = bisherige Welt).
    addBreaks(st, flowOf(st));
    const f0 = formatOf(st);
    if (f0?.zones) for (const n of Object.values(st.notes)) if (n.az === undefined) { const az = overlapZone(f0.zones, n.x, n.y); n.az = az === n.zone ? az : null; }
    for (const p of Object.values(this.state.people)) { p.online = p.role === 'mod'; if (p.role !== 'mod') { p.hand = 0; p.offAt = Date.now(); } }
    // Läuft der Timer hier noch, wurde der Tab nicht sauber geschlossen (Absturz): Restzeit vom letzten Stand.
    this.pauseTimer(st.touchedAt);

    this.topic = this.topicNow(); // zuletzt vermerktes Thema: Wiederherstellen ist kein neues
    this.v = STAND;
    this.mixed = ''; // zuletzt gemeldet: Wer hat einen anderen Stand?
    this.conns = new Map(); // Verbindungs-ID -> { pid, seen, mixed }
    // Quittungen: bis zu welcher Nummer eine Person alles losgeworden ist, je Zählung (sid). Sie stehen im gespeicherten Raum,
    // im selben Stand wie die Beiträge: Lädt die Moderation neu, zählt Nachgeschicktes trotzdem nur einmal.
    st.acks ??= {};
    delete st.acks[this.modPid]; // zählt nach dem Neuladen von vorn
    this.aliases = new Map(); // Decknamen beim stillen Schreiben (alias). Nur hier im Speicher
    this.local = null;
    this.unsaved = false; // Speicher voll oder gesperrt?
    this.saveSoon = debounce(() => this.save(), 400, 2000); // bei einem Absturz fehlen höchstens zwei Sekunden

    this.t.onConnect = (id) => this.conns.set(id, { pid: null, seen: Date.now() });
    this.t.onData = (id, m) => this.onData(id, m);
    this.t.onClose = (id) => this.drop(id);
    // Jemand wollte rein, aber die Direktverbindung kam nicht zustande: Die Moderation soll es erfahren.
    this.t.onFail = (info) => this.local?.fx({ t: 'net:fail', name: clean(info?.name, NAME_MAX), relay: !!info?.relay });

    this.sweeper = setInterval(() => this.sweep(), 3000);
    this.ticker = setInterval(() => this.checkTimer(), 500);
    this.save();
  }

  attachLocal(l) { this.local = l; this.flush(); }

  save() {
    if (this.dead || this.state.practice) return; // Raum ist zu: Nachzügler dürfen einen gelöschten Raum nicht wieder anlegen
    const bad = !saveHosted(this.state);
    if (bad !== this.unsaved) { this.unsaved = bad; this.local?.saved?.(!bad); }
  }

  // Raum geht zu: Der Timer pausiert, damit nach der Unterbrechung noch Zeit übrig ist.
  // Ein beendeter Raum wird zum reinen Ergebnis (ohne Zuordnung, wer wie gepunktet oder bewertet hat).
  shut() {
    this.pauseTimer();
    sealRoom(this.state);
    this.save();
  }

  pauseTimer(now = Date.now()) {
    const t = this.state.timer;
    if (!t.running) return;
    Object.assign(t, { running: false, left: clamp(t.endsAt - now, 0, t.dur), endsAt: null });
  }

  destroy() {
    clearInterval(this.sweeper); clearInterval(this.ticker);
    this.pauseTimer();
    this.flush(); // letzter Stand an alle – mit angehaltenem Timer
    this.shut();
    this.dead = true;
    for (const id of this.conns.keys()) this.t.send(id, { t: 'bye' });
    setTimeout(() => this.t.destroy(), 120);
  }

  // Tab wird neu geladen/geschlossen: sichern und Leitungen kappen, damit Gäste sofort neu verbinden.
  suspend() {
    this.shut();
    try { this.t.destroy(); } catch { /* egal */ }
  }

  step() { return flowOf(this.state)?.steps[this.state.stepIdx] || null; }

  /* ---------- Verbindungen ---------- */

  onData(id, m) {
    m = safeMessage(m);
    if (!m) return;
    let c = this.conns.get(id);
    if (!c) { c = { pid: null, seen: 0 }; this.conns.set(id, c); }
    c.seen = Date.now();
    if (m.t === 'ping') return this.t.send(id, { t: 'pong', now: Date.now() });
    if (m.t === 'join') return this.join(id, m);
    if (m.t === 'full') { if (c.pid) { c.sent = null; this.sendState(id, c); } return; } // dem Gast fehlt etwas
    if (c.pid) this.receive(c.pid, m);
  }

  join(id, m) {
    const s = this.state;
    const name = clean(m.name, NAME_MAX);
    let pid = typeof m.pid === 'string' && /^[a-z0-9]{4,24}$/.test(m.pid) && !(m.pid in Object.prototype) ? m.pid : null;
    // Gleicher Code, anderer Raum: Wer noch auf den alten wartet, soll nicht unbemerkt hier landen.
    if (typeof m.rid === 'string' && m.rid !== s.rid) { this.t.send(id, { t: 'error', code: 'other' }); return; }
    let p = pid ? own(s.people, pid) : null;
    if (p && (p.role === 'mod' || p.secret !== m.secret)) { this.t.send(id, { t: 'error', code: 'auth' }); return; }
    if (p?.out) { this.t.send(id, { t: 'error', code: 'kicked' }); return; }
    if (!p) {
      if (s.phase === 'ended') { this.t.send(id, { t: 'error', code: 'ended' }); return; }
      if (!name) { this.t.send(id, { t: 'error', code: 'name' }); return; }
      if (Object.values(s.people).filter((x) => x.role === 'part' && !x.out).length >= MAX_PEOPLE) { this.t.send(id, { t: 'error', code: 'full' }); return; }
      // Eigene Rolle statt Merkmal: Wer „part“ zählt (Stimmen, Fertig, Teilnehmende), zählt die KI nie mit.
      // ki: der Schlüssel aus dem KI-Link einer Person im Raum. Ohne gültigen Schlüssel kommt keine KI hinein (ki.md).
      const ki = typeof m.ki === 'string' ? m.ki : '';
      const role = ki ? 'ai' : 'part';
      const from = ki ? Object.values(s.people).find((x) => x.ticket === ki && !x.out) : null;
      if (ki && !from) { this.t.send(id, { t: 'error', code: 'ticket' }); return; }
      if (from && !from.online) { this.t.send(id, { t: 'error', code: 'away' }); return; } // keine KI ohne ihren Menschen
      // Eine KI pro Person: Kommt über denselben Link eine neue, löst sie die alte ab.
      if (from) this.kickAiOf(from);
      if (role === 'ai' && Object.values(s.people).filter((x) => x.role === 'ai' && !x.out).length >= MAX_AI) { this.t.send(id, { t: 'error', code: 'full' }); return; }
      pid = pid || 'p' + uid(8);
      p = s.people[pid] = {
        pid, secret: String(m.secret || '').slice(0, 40), name, role,
        color: COLORS[s.colorIdx++ % COLORS.length], online: true, joinedAt: Date.now(), done: false, hand: 0,
        ...(role === 'ai' && m.intro ? { intro: chatText(m.intro) } : {}),
        ...(from?.aiRole ? { as: from.aiRole } : {}), // ihre Rolle, sehen alle
        ...(from ? { from: from.pid } : {}), // wer sie dazugeholt hat. Das weiß der Raum, niemand tippt es ein.
      };
      if (role === 'ai') { this.log({ k: 'ai', by: pid, name }); if (s.phase === 'retro') this.introduce(); }
    }
    for (const [cid, c] of this.conns) if (c.pid === pid && cid !== id) { this.conns.delete(cid); this.t.close(cid); }
    p.online = true;
    if (name) p.name = name;
    Object.assign(this.conns.get(id), { pid, mixed: differs(m.v, this.v), patch: m.patch === 1, sent: null, n: 0 });
    const sid = typeof m.sid === 'string' ? m.sid.slice(0, 24) : '';
    s.acks ??= {};
    if (!sid || s.acks[pid]?.sid !== sid) s.acks[pid] = { sid, n: 0 }; // neue Zählung, zum Beispiel nach dem Neuladen
    this.t.send(id, { t: 'welcome', pid, rid: s.rid, v: this.v });
    this.changed();
  }

  drop(id) {
    const c = this.conns.get(id);
    this.conns.delete(id);
    if (!c?.pid) return;
    if ([...this.conns.values()].some((x) => x.pid === c.pid)) return;
    const p = this.state.people[c.pid];
    if (p) { p.online = false; p.hand = 0; p.offAt = Date.now(); }
    this.changed();
  }

  /**
   * Jemanden aus dem Raum nehmen. Kein Bann: Mit dem Link geht es als neue Person wieder hinein.
   * Der Eintrag bleibt (out), damit Beiträge ihren Namen behalten und der alte Browser nicht von selbst zurückkommt.
   */
  kick(p) {
    Object.assign(p, { out: true, online: false, hand: 0, done: false });
    delete p.ask;
    this.dropOpen(p);
    for (const [id, c] of this.conns) {
      if (c.pid !== p.pid) continue;
      this.conns.delete(id);
      this.t.send(id, { t: 'error', code: 'kicked' });
      setTimeout(() => this.t.close(id), 300); // erst die Nachricht ankommen lassen
    }
  }

  /**
   * Vorstellung der KI in den Chat stellen, einmal. Vor dem Start wartet sie, damit alle sie zu Beginn sehen.
   * Der Raum macht das selbst: Viele Agenten dürfen von sich aus nichts senden oder merken nicht, wann es losgeht.
   */
  introduce() {
    for (const p of Object.values(this.state.people)) {
      if (p.role !== 'ai' || p.out || !p.intro || p.said) continue;
      p.said = true;
      this.log({ k: 'chat', by: p.pid, name: p.name, text: p.intro });
    }
  }

  /** Die KI, die jemand dazugeholt hat. */
  aiOf(p) { return Object.values(this.state.people).filter((x) => x.from === p.pid && !x.out); }
  kickAiOf(p) { this.aiOf(p).forEach((x) => this.kick(x)); }

  /** Von der Moderation als KI gekennzeichnet (oder zurück). Ab dann gelten die Rechte der Rolle. */
  mark(p, on) {
    if (on) { delete p.ticket; this.kickAiOf(p); Object.assign(p, { role: 'ai', marked: true, done: false, watch: false }); this.dropOpen(p); this.log({ k: 'ai', by: p.pid, name: p.name }); }
    else { p.role = 'part'; delete p.marked; this.state.log = this.state.log.filter((e) => e.k !== 'ai' || e.by !== p.pid); } // war ein Irrtum
  }

  /** Offene Stimmen und Karten einer Person, die nicht mehr mitzählt. */
  dropOpen(p) {
    const s = this.state, step = this.step();
    // Was noch offen ist, zählt nicht mehr. Abgeschlossene Abstimmungen bleiben, wie sie sind.
    delete s.votes[p.pid]; delete s.est.votes[p.pid]; delete s.est.peek[p.pid];
    if (s.phase === 'retro' && step?.type === 'vote') for (const n of Object.values(s.notes)) delete n.dots[p.pid];
    if (s.phase === 'retro' && step?.type === 'close') delete s.roti[p.pid];
    if (s.phase === 'retro' && step?.type === 'bucket' && step.mode === 'own') deal(s); // offene Karten an die anderen
  }

  sweep() {
    const now = Date.now();
    // Großzügig: Hintergrund-Tabs pingen u. U. nur einmal pro Minute. Echte Abbrüche meldet der Transport selbst.
    for (const [id, c] of this.conns) if (now - c.seen > 75000) { this.t.close(id); this.drop(id); }
    // Keine KI ohne ihren Menschen: Ist er länger weg, endet auch ihr Auftrag. Nach dem Ende bleibt die Liste, wie sie war.
    const s = this.state;
    if (s.phase === 'ended') return;
    const lone = Object.values(s.people).filter((p) => p.from && !p.out && !s.people[p.from]?.online && now - (s.people[p.from]?.offAt || 0) > AI_GRACE);
    if (lone.length) { lone.forEach((p) => this.kick(p)); this.changed(); }
  }

  /* ---------- Nachrichten ---------- */

  receive(pid, m) {
    if (Number.isSafeInteger(m.seq) && this.state.acks) {
      const a = (this.state.acks[pid] ??= { sid: '', n: 0 });
      if (m.seq <= a.n) { this.changed(); return; } // nachgeschickt, aber schon da: nur noch einmal quittieren
      a.n = m.seq;
    }
    if (this.state.people[pid]?.role === 'ai' && !AI_OK.has(m.t)) { this.changed(); return; } // changed: Der Gast bekommt seine Quittung
    if (FX.has(m.t)) return this.fx(pid, m);
    this.apply(pid, m);
    this.trackTopic();
    this.trackAsks();
    this.changed();
  }

  // Flüchtige Signale (Cursor, Ziehen, Tippen, Reaktionen) werden nur weitergereicht.
  // In der Fokus-Phase anonymisiert: Bewegung ja, Absender nein.
  fx(pid, m) {
    const s = this.state, step = this.step();
    if (!s.people[pid]) return;
    const anon = s.phase === 'retro' && !!step?.focus;
    let out;
    switch (m.t) {
      case 'cursor':
        out = m.off ? { t: 'cursor', off: true } : { t: 'cursor', x: num(m.x), y: num(m.y) };
        break;
      case 'drag': {
        const n = own(s.notes, m.id);
        if (!n || n.in || !this.canMove(pid, n)) return;
        out = { t: 'drag', id: n.id, x: num(m.x), y: num(m.y) }; // Welt-Lage, nur live – gespeichert wird beim Ablegen
        break;
      }
      case 'typing': {
        const n = own(s.notes, m.id);
        if (!n || n.author !== pid) return;
        out = { t: 'typing', id: n.id };
        break;
      }
      case 'react':
        if (!REACTIONS.includes(m.e)) return;
        out = { t: 'react', e: m.e };
        break;
      default: return;
    }
    out.from = anon ? this.alias(pid, step.key) : pid;
    if (anon) out.anon = true;
    for (const [cid, c] of this.conns) if (c.pid && c.pid !== pid) this.t.send(cid, out);
    if (pid !== this.modPid) this.local?.fx(out);
  }

  /**
   * Deckname einer Person für einen stillen Schritt. Gewürfelt, nicht berechnet: Die Kennungen kennen alle im Raum,
   * aus einer Rechnung damit ließe sich ablesen, wer gerade an welchem verdeckten Zettel tippt.
   */
  alias(pid, key) {
    const k = `${pid}|${key}`;
    if (!this.aliases.has(k)) this.aliases.set(k, 'a' + uid(8));
    return this.aliases.get(k);
  }

  /* ---------- Protokoll ---------- */

  log(e) { addLog(this.state, e); }

  // Worum geht es gerade? Item beim Poker und beim Klären, Zettel auf der Bühne. Sonst null.
  topicNow() {
    const s = this.state, step = this.step();
    if (s.phase !== 'retro' || !step) return null;
    if (isEst(s)) return s.est.current ? { item: s.est.current } : null;
    return step.type === 'discuss' && s.spotlight ? { note: s.spotlight } : null;
  }

  trackTopic() {
    const ref = this.topicNow();
    if (JSON.stringify(ref) === JSON.stringify(this.topic)) return;
    this.topic = ref;
    if (ref) this.log({ k: 'topic', ref });
  }

  // Private Fragen gelten nur für den Schritt, in dem sie gestellt wurden. Am Ende bleibt nichts davon übrig.
  stepKey() { return `${this.state.phase}:${this.state.stepIdx}`; }
  trackAsks() {
    for (const p of Object.values(this.state.people)) {
      if (!p.ask) continue;
      if (this.state.phase === 'ended') delete p.ask;
      else if (p.ask.pick === null && p.ask.step !== this.stepKey()) p.ask.pick = 'gone';
    }
  }

  canMove(pid, n) {
    const s = this.state;
    if (s.phase !== 'retro' || this.frozen(n.zone)) return false;
    if (n.author === pid || this.modOf(pid, n)) return true;
    return this.step()?.type === 'discuss';
  }

  // Die Moderation darf an jeden Zettel, den sie lesen kann. Verdeckte gehören beim stillen Schreiben nur der Person selbst.
  modOf(pid, n) { return this.state.people[pid]?.role === 'mod' && (n.author === pid || !covered(this.step(), n)); }

  /* ---------- Stapel ---------- */

  root(n) {
    const s = this.state;
    for (let i = 0; n?.in && s.notes[n.in] && i < 50; i++) n = s.notes[n.in];
    return n;
  }

  members(r) {
    return [r, ...Object.values(this.state.notes).filter((n) => n.in === r.id).sort((a, b) => (a.si || 0) - (b.si || 0))];
  }

  // Darf jemand ein Feld „betreten“? Beim Schreiben und Besprechen nur die offenen Felder des Schritts.
  zoneOk(pid, zid) {
    const step = this.step();
    return this.state.people[pid]?.role === 'mod' || !['write', 'discuss'].includes(step?.type) || !step.zones || step.zones.includes(zid);
  }

  // Fest, weil das Feld nicht dran ist? Gilt auch für die Moderation: Sie springt zurück, wenn dort etwas zu ändern ist.
  frozen(zid) { return isFrozen(flowOf(this.state), this.step(), zid); }
  // Wer beim Wechsel noch tippt, verliert nichts.
  sealedNote(n) { return this.frozen(n.zone) && !(Date.now() - (this.movedAt || 0) < LATE); }

  setZone(r, zid) { for (const n of this.members(r)) n.zone = zid; }

  // Anker eines abgelegten Zettels: ein Feld des Formats, null (frei) – oder bei alten Clients aus der Lage.
  anchor(fmt, az, x, y) {
    if (az === null) return null;
    if (typeof az === 'string' && fmt.zones.some((z) => z.id === az)) return az;
    return overlapZone(fmt.zones, x, y);
  }

  canStack(pid, a, target) {
    const step = this.step();
    if (!step || !['write', 'discuss'].includes(step.type)) return false;
    const r = this.root(target);
    if (!r || r.id === a.id || this.frozen(r.zone)) return false;
    if (r.zone && !this.zoneOk(pid, r.zone)) return false; // Stapel in einem geschlossenen Feld
    if (step.type === 'discuss') return true;
    // Beim Schreiben (Fokus) nur eigene Zettel – fremde sind ja noch verdeckt. Die Moderation auch solche, die schon offen liegen.
    return [...this.members(a), ...this.members(r)].every((n) => n.author === pid || this.modOf(pid, n));
  }

  // a (samt seinem Stapel) wandert auf den Stapel r. Punkte und Bühne gehen mit.
  stack(a, r) {
    const s = this.state;
    const moving = this.members(a);
    const ids = new Set(moving.map((n) => n.id));
    for (const n of moving) {
      Object.assign(n, { in: r.id, si: ++s.siTop, zone: r.zone, az: r.az ?? null, x: r.x, y: r.y });
      for (const [p, c] of Object.entries(n.dots)) r.dots[p] = (r.dots[p] || 0) + c;
      n.dots = {};
    }
    if (ids.has(s.spotlight)) s.spotlight = r.id;
    s.actions.forEach((x) => { if (ids.has(x.ref)) x.ref = r.id; });
    r.z = ++s.zTop;
  }

  // Wurzel verlässt den Stapel: der nächste Zettel übernimmt Platz, Punkte und Bühne.
  promote(r) {
    const s = this.state;
    const [, next, ...rest] = this.members(r);
    if (!next) return;
    Object.assign(next, { in: null, x: r.x, y: r.y, z: r.z, zone: r.zone, az: r.az ?? null, dots: r.dots });
    r.dots = {};
    rest.forEach((n) => { n.in = next.id; });
    if (s.spotlight === r.id) s.spotlight = next.id;
  }

  /* ---------- Karten und Aufträge (cards.js, briefing.js) ---------- */

  /** Einschätzung zurücknehmen: Sie galt für den alten Text. */
  unverify(n) { delete n.status; delete n.statusBy; }

  /** Typ, Quelle und Bezüge setzen, soweit in m angegeben. Bezüge nur auf Zettel, die schon alle lesen können. */
  setCard(pid, n, m) {
    const s = this.state, fmt = flowOf(s), step = this.step();
    if (!fmt.cards) return;
    const put = (k, v) => { if (v) n[k] = v; else delete n[k]; };
    if (m.type !== undefined) { const t = cleanType(fmt, m.type); if (t !== (n.type || null)) this.unverify(n); put('type', t); }
    if (m.source !== undefined) { const t = cleanSource(m.source); if (t !== (n.source || '')) this.unverify(n); put('source', t); }
    if (m.refs !== undefined) {
      const ok = (id) => typeof id === 'string' && id !== n.id && Object.hasOwn(s.notes, id) && !covered(step, s.notes[id]);
      const list = [...new Set(Array.isArray(m.refs) ? m.refs : [])].filter(ok).slice(0, REFS_MAX);
      put('refs', list.length ? list : null);
    }
  }

  /** Herkunft einer Rückgabe, oder null: unbekannter Auftrag, schon übernommen oder von einer KI eingereicht. */
  fromBrief(me, m) {
    const s = this.state;
    if (me.role === 'ai' || this.step().type !== 'discuss' || !s.briefs.some((b) => b.id === m.brief)) return null;
    if (typeof m.rid !== 'string' || !/^[\w.-]{1,40}$/.test(m.rid) || !cleanText(m.text)) return null;
    if (Object.values(s.notes).some((n) => n.brief === m.brief && n.rid === m.rid)) return null;
    return { brief: m.brief, rid: m.rid, ...(m.made === 'ai' ? { made: 'ai' } : {}) };
  }

  apply(pid, m) {
    const s = this.state, me = s.people[pid];
    if (!me || typeof m.t !== 'string') return;
    const mod = me.role === 'mod';
    if (m.t.startsWith('e:')) return applyEst(this, pid, m);
    if (isEst(s) && !EST_OK.has(m.t)) return;
    const fmt = flowOf(s);
    const step = this.step();
    const inRetro = s.phase === 'retro' && !!step;

    switch (m.t) {
      case 'chat': {
        const text = chatText(m.text);
        // Name dazu: Wer vor dem Start wieder geht, verschwindet aus der Liste, die Nachricht bleibt.
        if (text && !s.sealed) this.log({ k: 'chat', by: pid, name: me.name, text });
        break;
      }
      case 'chat:react': // Der Host prüft hier, wer darf: Eine KI steht nicht in AI_OK
        if (!s.sealed) react(s, m.id, pid, me.name, m.r);
        break;
      case 'kind':
        if (mod && s.phase === 'lobby' && !s.practice && KINDS[m.k] && m.k !== s.kind) {
          Object.assign(s, { kind: m.k, votes: {}, revealed: false, pick: null });
          if (estKind(m.k) && methodKind(s.est.method) !== m.k) s.est.method = firstMethod(m.k); // Methode passt zur Rubrik
        }
        break;
      case 'pick': { // Format festlegen oder (null) das Team wählen lassen. In Rubriken mit Items heißt null: zurück zur Methode mit Items
        const f = m.f || null;
        if (mod && s.phase === 'lobby' && !s.practice && f !== s.pick && (!f || (FORMATS[f] && fitsKind(s.kind, f)))) Object.assign(s, { pick: f, votes: {}, revealed: false });
        break;
      }
      case 'vote':
        if (s.phase === 'lobby' && !s.pick && !s.revealed && !mod) {
          if (fitsKind(s.kind, m.f)) s.votes[pid] = m.f; else delete s.votes[pid];
        }
        break;
      case 'reveal': if (mod && s.phase === 'lobby' && !s.pick) s.revealed = true; break;
      case 'revote': if (mod && s.phase === 'lobby') { s.revealed = false; s.votes = {}; } break;
      case 'start':
        if (mod && s.phase === 'lobby' && fitsKind(s.kind, m.f) && (!s.practice || s.practice.flow === m.f)) {
          Object.assign(s, { phase: 'retro', formatId: m.f, notes: {}, actions: [], roti: {}, briefs: [] });
          s.grid = FORMATS[m.f]?.grid ? freshGrid(uid(8)) : null;
          if (isEst(s)) { s.est.method = m.f; startEst(s); }
          // Wer zum Start nicht (mehr) da ist, verschwindet aus der Liste – kommt er zurück, ist er einfach neu.
          for (const p of Object.values(s.people)) if (p.role === 'part' && !p.online && !p.out && !this.aiOf(p).length) delete s.people[p.pid];
          this.goto(0);
          this.introduce();
        }
        break;
      case 'goto': if (mod && inRetro) this.goto(clamp(m.i | 0, 0, fmt.steps.length - 1)); break;
      case 'rest': // Pause zwischen zwei Items, danach läuft der Timer dort weiter, wo er stand
        if (!mod || !inRetro || !step.perItem || !!m.v === !!s.rest) break;
        if (m.v) {
          const t = s.timer;
          s.rest = { dur: t.dur, left: t.running ? Math.max(0, t.endsAt - Date.now()) : t.left };
          s.est.restAt = Object.values(s.est.items).filter((i) => i.state !== 'open').length;
          this.setTimer(BREAK_MIN * 60000, true);
        } else {
          const { dur, left } = s.rest;
          s.rest = null;
          this.setTimer(left, left > 0);
          s.timer.dur = dur;
        }
        break;
      case 'timer': if (mod && inRetro) this.timer(m.c, m.v); break;
      case 'end': if (mod && s.phase === 'retro') { this.log({ k: 'end' }); this.uncover(); s.phase = 'ended'; s.rest = null; s.timer.running = false; s.timer.endsAt = null; } break;
      case 'resume': if (mod && s.phase === 'ended' && !s.sealed) { s.phase = 'retro'; this.log({ k: 'step', i: s.stepIdx }); } break; // „Doch weitermachen“: zurück in den Abschluss
      case 'done': if (inRetro) me.done = !!m.v; break;
      case 'hand': if (!mod) me.hand = m.v ? (me.hand || Date.now()) : 0; break;
      case 'kick': { const p = mod && !s.sealed && own(s.people, m.pid); if (p && p.role !== 'mod' && !p.out) { this.kick(p); this.kickAiOf(p); delete p.ticket; if (s.people[p.from]) delete s.people[p.from].ticket; } break; } // Der KI-Link gilt danach nicht mehr
      case 'agent': // Schlüssel für den eigenen KI-Link. as: Rolle der KI, sehen alle. context: was sie vorab wissen soll, sieht nur sie
        if (!AI_INVITERS.has(me.role) || s.sealed || s.phase === 'ended') break;
        me.ticket ??= uid(12);
        if (typeof m.as === 'string') { me.aiRole = clean(m.as, ROLE_MAX); for (const p of this.aiOf(me)) p.as = me.aiRole; }
        if (typeof m.context === 'string') me.context = m.context.replace(/\r/g, '').trim().slice(0, CONTEXT_MAX);
        break;
      // Private Frage: nur von einer KI an den Menschen, der sie dazugeholt hat. Niemand sonst bekommt sie zu sehen.
      case 'ask': {
        const text = clean(m.text, ASK.text), opts = (Array.isArray(m.opts) ? m.opts : []).slice(0, ASK.opts).map((o) => clean(o, ASK.opt)).filter(Boolean);
        if (!s.people[me.from] || s.phase === 'ended' || me.ask?.pick === null || !text || !opts.length) break;
        me.ask = { id: uid(6), text, opts, step: this.stepKey(), pick: null };
        break;
      }
      case 'answer': { // i: Nummer der Antwort, -1 = „Nicht jetzt“
        const a = this.aiOf(me).find((p) => p.ask?.id === m.id)?.ask;
        if (a?.pick === null && (m.i === -1 || (Number.isInteger(m.i) && a.opts[m.i]))) a.pick = m.i;
        break;
      }
      case 'mark': {
        const p = mod && !s.sealed && own(s.people, m.pid);
        if (p && !p.out && (m.v ? p.role === 'part' : p.marked)) this.mark(p, !!m.v); // Wer selbst als KI kam, bleibt eine
        break;
      }
      case 'lower': { const p = mod && own(s.people, m.pid); if (p) p.hand = 0; break; }

      case 'grid': { // Schritte und Releases: anlegen, benennen, schieben, löschen (nur leer)
        if (!s.grid || !inRetro) break;
        const late = m.do === 'name' && Date.now() - (this.movedAt || 0) < LATE && gridOpen(this.before, m.what, mod); // beim Wechsel noch getippt
        if (!late && !gridOpen(step, m.what, mod)) break;
        const busy = (c, l) => fmt.zones.some((z) => (z.colId === c || z.laneId === l) && Object.values(s.notes).some((n) => n.zone === z.id || n.az === z.id));
        this.setGrid(editGrid(fmt, s.grid, m, busy));
        break;
      }
      case 'note:add': {
        if (!inRetro || !['write', 'discuss'].includes(step.type)) break;
        if (typeof m.id !== 'string' || !NOTE_ID.test(m.id) || m.id in s.notes) break;
        if (Object.keys(s.notes).length >= STICKY_MAX) break;
        const back = m.brief === undefined ? {} : this.fromBrief(me, m); // Ergebnis eines Auftrags
        if (!back) break;
        const x = num(m.x), y = num(m.y);
        // Das angeklickte Feld bestimmt Farbe & Zugehörigkeit – egal, wo der Zettel später liegt.
        let zone = m.zone === null ? null : fmt.zones.some((z) => z.id === m.zone) ? m.zone : zoneAt(fmt, x + NOTE_W / 2, y + 30);
        // Anker: im Feld angelegt = wandert mit dem Feld. Ohne Angabe (alte Clients): Lage im Grundraster.
        let az = this.anchor(fmt, m.az, x, y);
        if (m.az === undefined && az !== zone) az = null; // alte Clients: das angeklickte Feld hat Vorrang
        if (az) zone = az;
        if (!mod && step.type === 'write' && !zone) break; // beim Schreiben immer in ein Feld
        if (zone && !this.zoneOk(pid, zone)) break;
        if (this.frozen(zone)) break;
        s.notes[m.id] = { id: m.id, author: pid, text: cleanText(m.text), x, y, zone, az, stepKey: step.key, at: Date.now(), dots: {}, z: ++s.zTop, in: null, si: 0, ...back };
        this.setCard(pid, s.notes[m.id], { type: zoneOf(fmt, zone)?.type, ...m }); // ohne Angabe: der Typ, mit dem das Feld beginnt
        if (!step.focus) this.log({ k: 'act', what: 'sticky', by: pid, ref: { note: m.id } }); // beim stillen Schreiben nie
        break;
      }
      case 'note:edit': {
        const n = own(s.notes, m.id);
        if (!n || n.author !== pid || !inRetro || this.sealedNote(n)) break;
        const text = cleanText(m.text);
        if (text === n.text) break;
        n.text = text;
        n.rev = (n.rev || 0) + 1;
        this.unverify(n);
        break;
      }
      case 'note:card': { // Typ, Quelle, Bezüge: wer den Zettel geschrieben hat oder moderiert
        const n = own(s.notes, m.id);
        if (n && fmt.cards && inRetro && !this.frozen(n.zone) && ['write', 'discuss'].includes(step.type) && (n.author === pid || this.modOf(pid, n))) this.setCard(pid, n, m);
        break;
      }
      case 'note:status': { // Einschätzen dürfen beim Besprechen alle Menschen. Null = wieder offen
        const n = own(s.notes, m.id);
        if (!n || !inRetro || step.type !== 'discuss' || !typeOf(n)?.check) break;
        const st = cleanStatus(m.s);
        if (st) Object.assign(n, { status: st, statusBy: pid }); else this.unverify(n);
        break;
      }
      case 'brief:add': { // Auftrag vermerken: nur Verweise auf die Karten, keine Kopien ihrer Texte
        const goal = clean(m.goal, GOAL_MAX);
        if (!fmt?.orders || !inRetro || step.type !== 'discuss' || !orderOf(m.kind) || !goal || s.briefs.length >= BRIEFS_MAX) break;
        if (typeof m.id !== 'string' || !NOTE_ID.test(m.id) || s.briefs.some((b) => b.id === m.id)) break;
        const refs = [...new Set(Array.isArray(m.refs) ? m.refs : [])].filter((id) => typeof id === 'string' && Object.hasOwn(s.notes, id));
        if (refs.length) s.briefs.push({ id: m.id, kind: m.kind, goal, by: pid, at: Date.now(), refs: Object.fromEntries(refs.map((id) => [id, s.notes[id].rev || 0])) });
        break;
      }
      case 'note:move': {
        const n = own(s.notes, m.id);
        if (!n || n.in || !this.canMove(pid, n)) break;
        const target = own(s.notes, m.onto);
        if (target && this.canStack(pid, n, target)) { n.z = ++s.zTop; this.stack(n, this.root(target)); break; }
        const x = num(m.x), y = num(m.y);
        // In ein Feld gezogen: neue Zugehörigkeit (falls offen). Daneben abgelegt: bleibt, was er war.
        const az = this.anchor(fmt, m.az, x, y);
        if (az && az !== n.zone && (this.frozen(az) || !this.zoneOk(pid, az))) break;
        Object.assign(n, { x, y, z: ++s.zTop });
        if (az && az !== n.zone) this.setZone(n, az);
        for (const k of this.members(n)) k.az = az;
        break;
      }
      case 'note:unstack': {
        const n = own(s.notes, m.id);
        if (!n || !inRetro || !['write', 'discuss'].includes(step.type) || this.frozen(n.zone)) break;
        if (!(step.type === 'discuss' || n.author === pid || this.modOf(pid, n))) break;
        const r = this.root(n);
        if (this.members(r).length < 2) break;
        const x = num(m.x), y = num(m.y);
        const az = m.az === undefined ? (r.az ?? null) : this.anchor(fmt, m.az, x, y);
        if (az && az !== n.zone && (this.frozen(az) || !this.zoneOk(pid, az))) break;
        if (n === r) this.promote(r);
        Object.assign(n, { in: null, x, y, az, z: ++s.zTop });
        if (az) n.zone = az;
        break;
      }
      case 'note:del': {
        const n = own(s.notes, m.id);
        if (n && (n.author === pid || this.modOf(pid, n)) && !this.sealedNote(n)) {
          if (!n.in) this.promote(n);
          delete s.notes[m.id];
          if (s.spotlight === m.id) s.spotlight = null;
          s.actions.forEach((a) => { if (a.ref === m.id) a.ref = null; });
          for (const x of Object.values(s.notes)) if (x.refs?.includes(m.id)) { x.refs = x.refs.filter((id) => id !== m.id); if (!x.refs.length) delete x.refs; }
          for (const b of s.briefs) if (Object.hasOwn(b.refs, m.id)) { delete b.refs[m.id]; b.gone = (b.gone || 0) + 1; }
        }
        break;
      }
      case 'dot': {
        if (!inRetro || step.type !== 'vote') break;
        const n = this.root(own(s.notes, m.id));
        if (!n) break;
        const open = !step.voteZones || step.voteZones.includes(n.zone); // Zurücknehmen geht immer: Der Zettel kann inzwischen woanders liegen
        const used = Object.values(s.notes).reduce((a, x) => a + (x.dots[pid] || 0), 0);
        const cur = n.dots[pid] || 0;
        if (m.d > 0 && open && used < step.dots) n.dots[pid] = cur + 1;
        else if (m.d < 0 && cur > 0) { if (cur === 1) delete n.dots[pid]; else n.dots[pid] = cur - 1; }
        break;
      }
      case 'spot':
        if (mod && inRetro) s.spotlight = this.root(own(s.notes, m.id))?.id || null;
        break;

      case 'act:add': {
        if (!inRetro || (!mod && step.type !== 'actions')) break;
        const text = clean(m.text, ACT_MAX.text), desc = cleanText(m.desc, ACT_MAX.desc);
        if (text && s.actions.length < 50) {
          s.actions.push({ id: uid(8), text, ...(desc ? { desc } : {}), owner: clean(m.owner, 40), due: clean(m.due, 40), ref: this.root(own(s.notes, m.ref))?.id || null, by: pid, at: Date.now() });
          this.log({ k: 'act', what: 'action', by: pid, ref: { action: s.actions[s.actions.length - 1].id } });
        }
        break;
      }
      case 'act:edit': { // wer sie notiert hat oder moderiert. Ändert jemand anderes sie, steht das dabei: Oben steht ja ein Name
        const a = s.actions.find((x) => x.id === m.id), text = clean(m.text, ACT_MAX.text), desc = cleanText(m.desc, ACT_MAX.desc);
        if (!a || !text || !inRetro || !(mod || (a.by === pid && step.type === 'actions'))) break;
        const next = { text, desc, owner: clean(m.owner, 40), due: clean(m.due, 40), ref: this.root(own(s.notes, m.ref))?.id || null };
        if (Object.keys(next).every((k) => (a[k] || '') === (next[k] || ''))) break;
        Object.assign(a, next);
        if (!desc) delete a.desc;
        if (a.by === pid) delete a.edit; else a.edit = pid;
        break;
      }
      case 'act:del': {
        const i = s.actions.findIndex((a) => a.id === m.id);
        if (i >= 0 && (mod || s.actions[i].by === pid)) s.actions.splice(i, 1);
        break;
      }
      case 'roti':
        if (inRetro && step.type === 'close' && m.v >= 1 && m.v <= 5) s.roti[pid] = m.v | 0;
        break;
      default: break;
    }
  }

  /** Ein Schritt ist vorbei: Seine Zettel liegen jetzt offen. Das bleibt so, auch wenn die Moderation zurückspringt. */
  uncover() { for (const n of Object.values(this.state.notes)) n.open = true; }

  /** Neues Raster übernehmen. Zettel wandern mit ihrem Feld: Ihre Lage zählt im Grundraster. */
  setGrid(grid) {
    const s = this.state;
    if (!grid) return;
    const was = new Map(formatOf(s).zones.map((z) => [z.id, z]));
    s.grid = grid;
    const now = new Map(formatOf(s).zones.map((z) => [z.id, z]));
    for (const n of Object.values(s.notes)) {
      const a = was.get(n.az), b = now.get(n.az);
      if (a && b) { n.x += b.x - a.x; n.y += b.y - a.y; }
    }
  }

  goto(i) {
    const s = this.state;
    if (flowOf(s).steps[i].split && s.grid.lanes.length < 2) this.setGrid(editGrid(flowOf(s), s.grid, { do: 'add', what: 'lanes', id: uid(8) }));
    const step = flowOf(s).steps[i];
    const again = s.stepIdx === i && s.log.some((e) => e.k === 'step'); // Klick auf den laufenden Schritt
    if (!again) { this.log({ k: 'step', i }); this.topic = null; this.uncover(); this.movedAt = Date.now(); this.before = this.step(); }
    s.stepIdx = i;
    s.rest = null;
    s.spotlight = null;
    for (const p of Object.values(s.people)) p.done = false;
    this.setTimer(this.stepMin(step) * 60000, !['intro', 'close'].includes(step.type));
    if (isEst(s)) enterStep(this, step); // Poker: Timebox läuft pro Item
  }

  // Beim Poker gilt die Timebox pro Item aus der Vorbereitung.
  stepMin(step) { return step?.perItem ? this.state.est?.timebox || step.min : step?.min || 5; }

  setTimer(ms, run) {
    const now = Date.now();
    this.state.timer = { dur: ms, left: ms, endsAt: run ? now + ms : null, running: !!run, rang: this.state.timer?.rang || 0 };
  }

  timer(c, v) {
    const t = this.state.timer, now = Date.now();
    const left = t.running ? Math.max(0, t.endsAt - now) : t.left;
    if (c === 'toggle') {
      if (t.running) { t.running = false; t.left = left; t.endsAt = null; }
      else { const l = left > 0 ? left : t.dur; t.running = true; t.left = l; t.endsAt = now + l; }
    } else if (c === 'add') {
      const nl = Math.max(0, left + clamp(v | 0, -600000, 600000));
      t.left = nl; t.dur = Math.max(t.dur, nl);
      if (t.running) t.endsAt = now + nl;
    } else if (c === 'reset') {
      this.setTimer((this.state.rest ? BREAK_MIN : this.stepMin(this.step())) * 60000, false);
    }
  }

  checkTimer() {
    const t = this.state.timer;
    if (t?.running && Date.now() >= t.endsAt) {
      Object.assign(t, { running: false, left: 0, endsAt: null, rang: Date.now() });
      this.changed();
    }
  }

  /* ---------- Verteilen ---------- */

  // Microtask statt setTimeout: Hintergrund-Tabs drosseln Timer, Microtasks nicht.
  changed() {
    if (this.dead) return;
    this.state.touchedAt = Date.now(); // ab hier zählt die Aufbewahrungsfrist
    this.saveSoon();
    if (this.q) return;
    this.q = true;
    queueMicrotask(() => { this.q = false; if (!this.dead) this.flush(); });
  }

  ackOf(pid) { return this.state.acks?.[pid]?.n || 0; }

  flush() {
    for (const [cid, c] of this.conns) if (c.pid) this.sendState(cid, c);
    this.local?.state(project(this.state, this.modPid, this.ackOf(this.modPid)));
    this.checkMixed();
  }

  /**
   * Stand an eine Verbindung. Der erste geht ganz hinaus, danach nur noch der Unterschied (patch.js, Gegenstück in session.js).
   * c.sent: was dort zuletzt ankam, als eigene Kopie. c.n zählt mit, damit der Gast eine Lücke bemerkt.
   */
  sendState(cid, c) {
    const now = Date.now(), s = project(this.state, c.pid, this.ackOf(c.pid));
    if (!c.patch) { // Gast mit einer älteren Version: immer alles, nur der Chat fehlt, wenn er gleich blieb
      const log = JSON.stringify(s.log);
      if (c.log === log) delete s.log; else c.log = log;
      return this.t.send(cid, { t: 'state', s, now });
    }
    const copy = (x) => JSON.parse(JSON.stringify(x)); // s zeigt noch auf den echten Raum und ändert sich mit ihm
    if (!c.sent) { c.sent = copy(s); return this.t.send(cid, { t: 'state', s, now, n: ++c.n }); }
    const d = diff(c.sent, s);
    if (!d) return; // für diese Person hat sich nichts geändert
    c.sent = patch(c.sent, copy(d)); // wie beim Gast
    this.t.send(cid, { t: 'patch', d, now, n: ++c.n });
  }

  /** Sitzt jemand mit einem anderen Stand im Raum? Der Moderation nur melden, wenn sich etwas ändert. */
  checkMixed() {
    const names = [...this.conns.values()].filter((c) => c.pid && c.mixed).map((c) => this.state.people[c.pid].name), key = JSON.stringify(names);
    if (!this.local?.mixed || key === (this.mixed || '[]')) return;
    this.mixed = key;
    this.local.mixed(names);
  }
}

/** Von wem ist ein Beitrag? { by: Name, ai? } – leer in Räumen von früher (ohne `names`). */
export function signed(s, pid) {
  const p = s.names ? s.people[pid] : null;
  return p ? { by: p.name, ...(p.role === 'ai' ? { ai: true } : {}) } : {};
}

/** In diesem stillen Schritt geschrieben und noch nie aufgedeckt? Dann liest es nur die eigene Person, auch die Moderation nicht. */
const covered = (step, n) => !!step?.focus && n.stepKey === step.key && !n.open;

/** Felder einer Karte, nur was gesetzt ist. Verdeckte Zettel bekommen nichts davon. */
const cardView = (s, n) => ({
  ...(n.type ? { type: n.type } : {}), ...(n.source ? { source: n.source } : {}), ...(n.refs ? { refs: n.refs } : {}),
  ...(n.status ? { status: n.status, statusBy: signed(s, n.statusBy).by || '' } : {}),
  ...(n.brief ? { brief: n.brief, rid: n.rid } : {}), ...(n.made ? { made: n.made } : {}),
  ...(n.rev && s.briefs?.length ? { rev: n.rev } : {}),
});

/** Woher eine KI kommt: from/by = wer sie dazugeholt hat, marked = von der Moderation gekennzeichnet, sonst selbst angemeldet (ging bis 0.18, gespeicherte Räume kennen es noch). */
const aiInfo = (s, p) => (p.role !== 'ai' ? {} : { ...(p.from ? { from: p.from, by: s.people[p.from]?.name || '' } : {}), ...(p.as ? { as: p.as } : {}), ...(p.marked ? { marked: true } : {}) });

/** Nur zwischen einer KI und ihrem Menschen: sein Kontext für sie, dazu die private Frage. Die KI sieht ihre letzte samt Antwort, er nur die offene. Alle anderen nichts. */
function askView(s, me) {
  if (me?.role === 'ai') {
    const to = !me.out && s.people[me.from]?.name;
    return to ? { to, ...(s.people[me.from].role === 'mod' ? { toMod: true } : {}), ...(me.as ? { as: me.as } : {}), ...(s.people[me.from].context ? { context: s.people[me.from].context } : {}), ...(me.intro ? { hello: me.said ? 'said' : 'waits' } : {}), ask: me.ask ? { text: me.ask.text, opts: me.ask.opts, pick: me.ask.pick } : null } : null;
  }
  const p = me && Object.values(s.people).find((x) => x.from === me.pid && !x.out && x.ask?.pick === null);
  return p ? { from: p.name, pid: p.pid, ask: { id: p.ask.id, text: p.ask.text, opts: p.ask.opts } } : null;
}

// Die Sicht einer Person auf den Raum. Namen an Zetteln erst nach dem stillen Schreiben, niemals fremde Stimmen vor dem Aufdecken.
export function project(s, viewer, ack) {
  const me = s.people[viewer];
  const isMod = me?.role === 'mod';
  const fmt = flowOf(s);
  const est = isEst(s);
  const step = s.phase === 'retro' ? fmt?.steps[s.stepIdx] : null;
  const voteIdx = fmt ? fmt.steps.findIndex((x) => x.type === 'vote') : -1;
  const showTotals = isMod || s.phase === 'ended' || (voteIdx >= 0 && s.stepIdx > voteIdx);

  const usedBy = {};
  for (const n of Object.values(s.notes)) for (const [p, c] of Object.entries(n.dots)) usedBy[p] = (usedBy[p] || 0) + c;
  const budget = fmt?.steps[voteIdx]?.dots || 0;

  const people = Object.values(s.people).filter((p) => !p.out)
    .sort((a, b) => a.joinedAt - b.joinedAt)
    .map((p) => ({
      pid: p.pid, name: p.name, role: p.role, color: p.color, online: p.online, hand: p.hand, watch: !!p.watch, ...aiInfo(s, p),
      voted: !!s.votes[p.pid],
      done: est ? estDone(s, p, step) : step?.type === 'vote' ? (usedBy[p.pid] || 0) >= step.dots : step?.type === 'close' ? !!s.roti[p.pid] : p.done,
    }));
  const parts = people.filter((p) => p.role === 'part' && p.online);

  let tally = null;
  if (s.revealed) {
    tally = {};
    for (const id of formatsOf(s.kind)) tally[id] = [];
    for (const [pid, f] of Object.entries(s.votes)) if (tally[f] && s.people[pid]) tally[f].push(s.people[pid].name);
  }

  const notes = Object.values(s.notes).sort((a, b) => a.at - b.at).map((n) => {
    const mine = n.author === viewer;
    const hid = covered(step, n);
    if (hid && !mine) {
      return { id: n.id, x: n.x, y: n.y, az: n.az ?? null, z: n.z || 0, in: n.in || null, si: n.si || 0, zone: n.zone, ghost: true, len: n.text.length, mine: false };
    }
    const total = Object.values(n.dots).reduce((a, b) => a + b, 0);
    return { id: n.id, x: n.x, y: n.y, az: n.az ?? null, z: n.z || 0, in: n.in || null, si: n.si || 0, zone: n.zone, text: n.text, mine, ...cardView(s, n), ...(hid ? { hid: true } : signed(s, n.author)), myDots: n.dots[viewer] || 0, dots: showTotals ? total : null };
  });

  const rv = Object.values(s.roti);
  const dist = [0, 0, 0, 0, 0];
  rv.forEach((x) => dist[x - 1]++);

  return {
    code: s.code, title: s.title, createdAt: s.createdAt, kind: s.kind, practice: s.practice ? { ...s.practice } : null,
    phase: s.phase, formatId: s.formatId, stepIdx: s.stepIdx, rest: !!s.rest,
    est: est ? projectEst(s, viewer, isMod, signed) : null,
    me: viewer, isMod, isAi: me?.role === 'ai', aiLink: AI_INVITERS.has(me?.role), ticket: me?.ticket || null, ...(me?.context ? { context: me.context } : {}), ...(me?.aiRole ? { aiRole: me.aiRole } : {}), // Schlüssel zum eigenen KI-Link, sieht sonst niemand
    people, names: !!s.names,
    gone: Object.values(s.people).filter((p) => p.out).map((p) => ({ pid: p.pid, name: p.name, role: p.role, color: p.color, ...aiInfo(s, p) })), // entfernt: nur für Namen an Beiträgen
    revealed: s.revealed, pick: s.pick || null, ...(s.grid ? { grid: structuredClone(s.grid) } : {}),
    votes: { mine: s.votes[viewer] || null, count: parts.filter((p) => p.voted).length, of: parts.length, tally },
    timer: { ...s.timer },
    notes,
    spotlight: step?.type === 'discuss' ? s.spotlight : null,
    dots: { budget, used: usedBy[viewer] || 0 },
    briefs: (s.briefs || []).map((b) => ({ id: b.id, kind: b.kind, goal: b.goal, at: b.at, refs: b.refs, ...(b.gone ? { gone: b.gone } : {}), mine: b.by === viewer, ...signed(s, b.by) })),
    actions: s.actions.map((a) => ({ id: a.id, text: a.text, ...(a.desc ? { desc: a.desc } : {}), owner: a.owner, due: a.due, ref: a.ref, mine: a.by === viewer, ...signed(s, a.by), ...(a.edit && signed(s, a.edit).by ? { editBy: signed(s, a.edit).by } : {}) })),
    roti: { mine: s.roti[viewer] || 0, count: rv.length, avg: rv.length ? rv.reduce((a, b) => a + b, 0) / rv.length : 0, dist },
    log: projectLog(s, viewer, signed),
    whisper: askView(s, me),
    ack: ack || 0,
  };
}
