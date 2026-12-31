// Einheitliche Schnittstelle für die Oberfläche – egal ob Moderation (lokaler Host) oder Gast (Netz).
//   send(msg) -> seq,  on('state'|'fx'|'status', fn),  last (letzte Sicht),  pid,  offset (Uhr-Versatz zum Host)

import { openClient } from './net.js';
import { uid } from './util.js';
import { safeMessage } from './safe.js';
import { Outbox } from './outbox.js';
import { patch } from './patch.js';
import { STAND, differs, outdated } from './stand.js';

// Wiederverbinden mit wachsendem Abstand: 1 s, 2 s, 4 s … bis 60 s, leicht gestreut, nach 30 Minuten Schluss.
// Jeder Versuch ist eine neue Anmeldung bei der Vermittlung. Die zählt Anmeldungen je IP-Adresse – und in
// Firmen teilen sich viele Leute eine. Vergessene Tabs (Raum längst zu) sollen sie nicht für alle sperren.
const RETRY = { first: 1000, max: 60000, giveUp: 30 * 60000 };
const spread = (ms) => Math.round(ms * (0.8 + Math.random() * 0.4)); // nicht alle Gäste im selben Takt

class Emitter {
  constructor() { this.handlers = {}; }
  on(t, fn) { (this.handlers[t] ||= []).push(fn); }
  emit(t, ...a) { (this.handlers[t] || []).forEach((fn) => fn(...a)); }
  off() { this.handlers = {}; }

  /**
   * Am anderen Ende läuft ein anderer Stand (stand.js). names: bei wem. Leer = alles gleich.
   * this.mixed: { names, me } oder null. me: true = dieser Tab ist alt, false = der andere, null = nicht zu klären.
   */
  async mix(names, mine) {
    const turn = this.mixTurn = (this.mixTurn || 0) + 1;
    const me = names.length ? await outdated(mine) : null;
    if (turn !== this.mixTurn) return; // inzwischen hat sich etwas geändert
    const had = this.mixed;
    this.mixed = names.length ? { names, me } : null;
    if (had || this.mixed) this.emit('mixed', this.mixed);
  }
}

export class LocalSession extends Emitter {
  constructor(host) {
    super();
    this.host = host;
    this.pid = host.modPid;
    this.isHost = true;
    this.seq = 0;
    this.offset = 0;
    this.last = null;
    host.attachLocal({
      state: (s) => { this.last = s; this.emit('state', s); },
      fx: (m) => this.emit('fx', m),
      saved: (ok) => this.emit('status', ok ? 'online' : 'unsaved'),
      mixed: (names) => this.mix(names, host.v),
    });
  }
  send(m) { m.seq = ++this.seq; this.host.receive(this.pid, m); return m.seq; }
  close() { this.off(); }
}

/** Ergebnis eines beendeten Raums, nur aus dem Speicher dieses Browsers: kein Host, kein Netz, nichts änderbar. */
export class ArchiveSession extends Emitter {
  constructor(view) {
    super();
    this.pid = view.me;
    this.isHost = true;
    this.offset = 0;
    this.last = view;
  }
  send() { return 0; }
  close() { this.off(); }
}

// So lange versucht eine KI, zurückzukommen (die Moderation lädt neu, das Netz wackelt). Danach ist ihr Auftrag beendet.
const AI_WAIT = 2 * 60000;

export class NetSession extends Emitter {
  /** rid: Kennung des Raums vom letzten Mal – läuft unter dem Code inzwischen ein anderer, lehnt er ab („other“). */
  constructor({ mode, code, name, pid, secret, rid, ki, intro }) {
    super();
    Object.assign(this, { mode, code, name, rid, ki, intro, ai: !!ki });
    this.pid = pid || 'p' + uid(8);
    this.secret = secret || uid(16);
    this.sid = uid(12); // diese Zählung: Nach dem Neuladen beginnt sie von vorn, das muss der Host wissen
    this.v = STAND;
    this.seq = 0;
    this.out = new Outbox();
    this.ready = false; // verbunden und auf dem neuen Stand. Vorher geht nichts hinaus, sonst käme die Reihenfolge durcheinander
    this.offset = 0;
    this.last = null;
    this.closed = false;
    this.reconnecting = false;
  }

  /** opts: { onPhase, signal } – nur beim ersten Beitreten; Wiederverbinden läuft still im Hintergrund. */
  async connect(opts = {}) {
    const t = await openClient(this.mode, this.code, { ...opts, name: this.name });
    if (this.closed) { t.destroy(); throw new Error('closed'); }
    this.t = t;
    this.ready = false;
    this.lastRx = Date.now();
    t.onData = (m) => this.onData(m);
    t.onClose = () => this.lost();
    clearInterval(this.hb);
    this.hb = setInterval(() => {
      this.t?.send({ t: 'ping' });
      // Nur im Vordergrund prüfen: Hintergrund-Tabs werden gedrosselt und wären sonst „tot“.
      if (document.visibilityState === 'visible' && Date.now() - this.lastRx > 15000) this.lost();
    }, 3000);
    if (!this.onVis) {
      this.onVis = () => {
        if (document.visibilityState !== 'visible') return;
        // Wieder vorne und gerade ohne Verbindung: nicht bis zum nächsten (vielleicht fernen) Versuch warten.
        if (this.reconnecting) { if (Date.now() - (this.lastTry || 0) > 10000) this.retryNow(); return; }
        if (!this.t) return;
        this.lastRx = Math.max(this.lastRx, Date.now() - 5000);
        this.t.send({ t: 'ping' });
      };
      document.addEventListener('visibilitychange', this.onVis);
      this.onOnline = () => this.retryNow(); // Netz wieder da
      window.addEventListener('online', this.onOnline);
    }
    return new Promise((res, rej) => {
      this.waiting = { res, rej };
      setTimeout(() => { if (this.waiting) { this.waiting = null; rej(Object.assign(new Error('timeout'), { stage: 'join' })); } }, 8000);
      t.send(this.hello());
    });
  }

  /** Anmeldung beim Host, beim ersten Mal und nach jeder Lücke. */
  hello() { return { t: 'join', pid: this.pid, secret: this.secret, name: this.name, rid: this.rid, ki: this.ki, ...(this.intro ? { intro: this.intro } : {}), sid: this.sid, v: this.v, patch: 1 }; } // patch: versteht Unterschiede

  onData(m) {
    m = safeMessage(m); // auch ein Raum kann Böses schicken, nicht nur ein Gast
    if (!m) return;
    this.lastRx = Date.now();
    switch (m.t) {
      case 'welcome':
        this.pid = m.pid;
        this.rid = m.rid;
        this.waiting?.res(); this.waiting = null;
        this.lostAt = null; this.lastErr = null; this.gaveUp = false;
        this.emit('status', 'online');
        this.mix(differs(m.v, this.v) ? ['Die Moderation'] : [], this.v);
        break;
      case 'state':
        this.offset = m.now - Date.now();
        m.s.log ??= this.last?.log || []; // fehlt bei einer Moderation mit älterer Version, wenn sich am Chat nichts geändert hat
        this.base = m.n ? { s: structuredClone(m.s), n: m.n } : null; // unberührte Kopie, die Oberfläche bekommt eine eigene
        this.settle(m.s);
        break;
      case 'patch': {
        this.offset = m.now - Date.now();
        const b = this.base;
        if (!b) break; // der ganze Stand ist schon unterwegs
        try {
          if (m.n !== b.n + 1) throw new Error('gap');
          b.s = patch(b.s, m.d);
          b.n = m.n;
        } catch { // etwas fehlt oder passt nicht: einmal alles holen
          this.base = null;
          this.t?.send({ t: 'full' });
          break;
        }
        this.settle(structuredClone(b.s));
        break;
      }
      case 'pong': this.offset = m.now - Date.now(); break;
      case 'bye':
        if (this.ai || this.last?.phase === 'ended') this.finish('closed'); // beendet und zu: nichts mehr, worauf man warten könnte. Eine KI wartet nie, ob es weitergeht.
        else this.emit('status', 'host-left');
        break;
      case 'error':
        if (m.code === 'kicked' && !this.waiting) this.finish('kicked');
        else if (this.waiting) { this.waiting.rej(Object.assign(new Error(m.code), { stage: 'join' })); this.waiting = null; }
        else this.emit('status', 'error:' + m.code);
        break;
      default: this.emit('fx', m);
    }
  }

  /**
   * Neuer Stand: Quittiertes abhaken und nach einer Lücke den Rest nachschicken.
   * ack heißt für die Oberfläche: Bis hierhin ist alles erledigt, angekommen oder überholt.
   */
  settle(s) {
    this.out.settle(s.ack || 0);
    let lost = [];
    if (!this.ready) {
      this.ready = true;
      const r = this.out.resume(s);
      lost = r.lost;
      for (const m of r.again) this.t?.send(m);
    }
    lost = [...lost, ...this.out.missing(s)];
    s.ack = this.out.list.length ? this.out.list[0].m.seq - 1 : this.seq;
    this.last = s;
    this.emit('state', s);
    if (lost.length) this.emit('late', lost);
  }

  /** Texte, die noch niemand hat. */
  unsent() { return this.out.texts(); }
  pending(seq) { return this.out.has(seq); }

  // Endgültig vorbei: keine weiteren Versuche. Die letzte Ansicht bleibt stehen (Ergebnis sichern geht noch).
  finish(why) {
    this.over = true;
    this.reconnecting = false;
    this.ready = false;
    clearInterval(this.hb);
    clearTimeout(this.retryTimer); this.retryTimer = null;
    try { this.t?.destroy(); } catch { /* egal */ }
    this.t = null;
    this.emit('status', why);
    const lost = this.unsent();
    this.out = new Outbox();
    if (lost.length) this.emit('late', lost);
  }

  lost() {
    if (this.over || this.closed || this.reconnecting) return;
    this.reconnecting = true;
    this.ready = false;
    clearInterval(this.hb);
    try { this.t?.destroy(); } catch { /* egal */ }
    this.t = null;
    if (this.waiting) { this.waiting.rej(new Error('network')); this.waiting = null; }
    this.lostAt = this.lostAt || Date.now();
    this.emit('status', 'reconnecting', { since: this.lostAt });
    this.retry(RETRY.first);
  }

  async retry(delay) {
    clearTimeout(this.retryTimer); this.retryTimer = null;
    if (this.closed || this.trying) return;
    this.trying = true;
    this.lastTry = Date.now();
    try {
      await this.connect();
      this.reconnecting = false;
    } catch (e) {
      if (this.closed) return;
      if (e.message === 'other' || e.message === 'kicked') { this.finish(e.message); return; }
      if (this.last?.phase === 'ended' && ['notfound', 'nohost', 'ended'].includes(e.message)) { this.finish('closed'); return; }
      // Warum klappt es nicht? Für den Hinweis im Raum (z. B. „Raum nicht gefunden“ = Moderation weg).
      this.lastErr = e;
      if (this.ai && Date.now() - this.lostAt > AI_WAIT) { this.finish('closed'); return; }
      if (Date.now() - this.lostAt > RETRY.giveUp) {
        this.gaveUp = true; // Schluss mit automatischen Versuchen – der Knopf im Banner startet neu
        this.emit('status', 'gaveup', { since: this.lostAt, err: e });
        return;
      }
      this.emit('status', 'reconnecting', { since: this.lostAt, err: e, delay });
      this.retryTimer = setTimeout(() => this.retry(Math.min(delay * 2, RETRY.max)), spread(delay));
    } finally {
      this.trying = false;
    }
  }

  /** Sofort neu versuchen: Knopf im Banner, Netz wieder da, Tab wieder vorne. */
  retryNow() {
    if (this.closed || !this.reconnecting || this.trying) return;
    if (this.gaveUp) { this.gaveUp = false; this.lostAt = Date.now(); this.emit('status', 'reconnecting', { since: this.lostAt }); }
    this.retry(RETRY.first);
  }

  send(m) {
    m.seq = ++this.seq;
    if (this.over) return m.seq; // Raum zu, da kommt nichts mehr an
    this.out.add(m, this.last);
    if (this.ready) this.t?.send(m);
    return m.seq;
  }

  close() {
    this.closed = true;
    if (this.waiting) { this.waiting.rej(new Error('cancel')); this.waiting = null; }
    clearInterval(this.hb);
    clearTimeout(this.retryTimer);
    if (this.onVis) document.removeEventListener('visibilitychange', this.onVis);
    if (this.onOnline) window.removeEventListener('online', this.onOnline);
    try { this.t?.destroy(); } catch { /* egal */ }
    this.off();
  }
}
