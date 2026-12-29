// Schätzen im Host: Zustand, Regeln und Projektion. Ergänzt host.js – gleiche Prinzipien:
// Der Host prüft jede Aktion, jede Person bekommt nur ihre Sicht.
// Karten beim Poker bleiben verdeckt, bis die Moderation aufdeckt – auch für die Moderation selbst.
// Notizen an Items tragen den Namen der Person (signed in host.js), Räume von früher bleiben anonym.
// Übergabe und Wert-Check: laufen wie Poker. Übernommen werden nur Stufen (beim Wert-Check auch „✕ Lassen“).
// Lag beim Übernehmen ein „⚠“ auf dem Tisch, merkt sich das Item: Einbahnstraße (oneway). Die Moderation hakt
// Leitplanken ab (guard, gilt für alle Items); Steckbrief bzw. Wette je Item (brief) füllen alle; briefBy merkt je Feld, wer zuletzt schrieb.

import { METHODS, SCALES, scaleFits, scaleOf, DEFAULT_CFG, deckOf, bucketsOf, WSJF_SCALE_ORDER, wsjfScale, EPIC_TYPES, GUARDS, EXTRAS, EXTRA_KEYS, cardOf, cardsOf, briefOf, methodKind, firstMethod, dimsOf, noDims } from './estimate.js';
import { estKind, isEst } from './flows.js';
import { sanitizeDor, critsFor } from './dor.js';
import { uid, clamp } from './util.js';
import { own } from './safe.js';

const MAX_ITEMS = 150;
export const MAX_NOTES = 20;
const line = (s, n) => String(s ?? '').replace(/\s+/g, ' ').trim().slice(0, n);
const text = (s, n) => String(s ?? '').replace(/\r/g, '').replace(/\n{3,}/g, '\n\n').trim().slice(0, n);
const isId = (x) => typeof x === 'string' && /^[a-z0-9]{4,24}$/.test(x);

export function freshEst(dor, kind = 'est') {
  return {
    ...structuredClone(DEFAULT_CFG),
    method: estKind(kind) ? firstMethod(kind) : DEFAULT_CFG.method,
    items: {}, nextOrder: 0,
    current: null, round: 1, revealed: false, votes: {},
    dor, peek: {},
    guard: {}, // Übergabe: abgehakte Leitplanken (Schlüssel aus GUARDS)
    restAt: 0, // so viele Items waren bei der letzten Pause fertig
    rank: null, cut: null, // Ergebnis-Seite: eigene Reihenfolge (IDs) und Strich (Anzahl Items darüber)
  };
}

function makeItem(x, order) {
  const type = line(x.type, 30);
  return {
    id: uid(8), key: line(x.key, 40), title: line(x.title, 200) || 'Ohne Titel', type,
    desc: text(x.desc, 3000), ac: text(x.ac, 2000), sp: line(x.sp, 10), status: line(x.status, 30), prio: line(x.prio, 20), parent: line(x.parent, 120),
    kind: x.kind === 'epic' || x.kind === 'story' ? x.kind : EPIC_TYPES.test(type) ? 'epic' : 'story',
    order, est: null, state: 'open', rounds: 0, owner: null, moves: 0, hot: false, flags: [], anchor: false, oneway: false,
    wsjf: noDims(), dor: {}, notes: [],
    briefBy: {},
    brief: {}, // Steckbrief (Übergabe) oder Wette (Wert-Check), Felder laut briefOf(Methode)
  };
}

const sorted = (e) => Object.values(e.items).sort((a, b) => a.order - b.order);

/** Wer gibt beim Poker Karten ab / bekommt im Bucket-System Karten? */
export function voters(s) {
  const e = s.est;
  return Object.values(s.people)
    .filter((p) => p.online && ((p.role === 'part' && !p.watch) || (p.role === 'mod' && e.modVotes)))
    .sort((a, b) => a.joinedAt - b.joinedAt);
}

const nextOpen = (e, after) => {
  const list = sorted(e).filter((i) => i.state === 'open');
  const a = e.items[after];
  return (a && list.find((i) => i.order > a.order)) || list[0] || null;
};

/** Beim Betreten eines Schritts. */
export function enterStep(h, step) {
  const s = h.state, e = s.est;
  e.revealed = false; e.votes = {}; e.round = 1;
  if (step.type === 'poker') {
    const cur = e.items[e.current];
    pick(h, cur && cur.state === 'open' ? cur.id : nextOpen(e)?.id || null);
  } else if (step.type === 'bucket' && step.mode === 'own') {
    deal(s);
  } else if (step.type === 'bucket' && step.mode === 'clarify') {
    e.current = sorted(e).find((i) => i.hot)?.id || null;
  } else {
    e.current = null;
  }
}

function pick(h, id) {
  const s = h.state, e = s.est;
  e.current = id && e.items[id] ? id : null;
  e.round = 1; e.revealed = false; e.votes = {};
  const step = h.step();
  if (step?.perItem) h.setTimer((e.timebox || 3) * 60000, !!e.current);
}

// Karten im Bucket-System reihum verteilen: nur noch nicht gelegte, nur an Anwesende.
export function deal(s, all = false) {
  const e = s.est;
  const people = voters(s);
  const ids = new Set(people.map((p) => p.pid));
  const pool = sorted(e).filter((i) => i.est === null && (all || !i.owner || !ids.has(i.owner)));
  if (!people.length) { pool.forEach((i) => { i.owner = s.modPid; }); return; }
  // Wer schon Karten hat, bekommt erst mal keine neuen – gleichmäßig auffüllen.
  const load = Object.fromEntries(people.map((p) => [p.pid, all ? 0 : sorted(e).filter((i) => i.owner === p.pid && i.est === null).length]));
  for (const it of pool) {
    const p = people.reduce((a, b) => (load[b.pid] < load[a.pid] ? b : a));
    it.owner = p.pid; load[p.pid]++;
  }
}

/** Zeitpunkt „Start“: Laufende Werte zurücksetzen, Items bleiben. */
export function startEst(s) {
  const e = s.est;
  Object.assign(e, { current: null, round: 1, revealed: false, votes: {}, peek: {}, rank: null, cut: null });
  for (const it of Object.values(e.items)) Object.assign(it, { owner: null, moves: 0, hot: false, flags: [] });
}

export function applyEst(h, pid, m) {
  const s = h.state, e = s.est, me = s.people[pid];
  if (!me || !estKind(s.kind) || (s.phase !== 'lobby' && !isEst(s))) return;
  const mod = me.role === 'mod';
  const lobby = s.phase === 'lobby', run = s.phase === 'retro', open = s.phase !== 'ended';
  const step = run ? h.step() : null;
  const it = isId(m.id) ? own(e.items, m.id) || null : null;

  switch (m.t) {
    /* ----- Vorbereitung ----- */
    case 'e:cfg': {
      if (!mod || !lobby) break;
      if (METHODS[m.method] && methodKind(m.method) === s.kind) { e.method = m.method; s.pick = null; } // statt eines Formats auf dem Board
      if (scaleFits(m.scale, e.method) && m.scale !== e.scale) { e.scale = m.scale; e.range = [...SCALES[m.scale].def]; }
      if (WSJF_SCALE_ORDER.includes(m.wsjfScale)) e.wsjfScale = m.wsjfScale;
      if (Array.isArray(m.range) && !scaleOf(e).fixed) {
        // Gilt gerade eine andere Skala als die gewählte (siehe scaleOf), gehört der Bereich zu ihr.
        if (scaleOf(e).id !== e.scale) { e.scale = scaleOf(e).id; e.range = [...scaleOf(e).def]; }
        const n = SCALES[e.scale].values.length - 1;
        const a = clamp(m.range[0] | 0, 0, n), b = clamp(m.range[1] | 0, 0, n);
        if (b - a >= 2) e.range = [a, b];
      }
      if (m.extras && typeof m.extras === 'object') for (const k of EXTRA_KEYS) if (k in m.extras) e.extras[k] = !!m.extras[k];
      if ('named' in m) e.named = !!m.named;
      if ('modVotes' in m) e.modVotes = !!m.modVotes;
      if ('timebox' in m) e.timebox = clamp(m.timebox | 0, 1, 15);
      break;
    }
    case 'e:add': {
      if (!mod || !open || !Array.isArray(m.items)) break;
      for (const x of m.items) {
        if (Object.keys(e.items).length >= MAX_ITEMS) break;
        if (!x || !line(x.title, 200)) continue;
        const nit = makeItem(x, e.nextOrder++);
        e.items[nit.id] = nit;
      }
      break;
    }
    case 'e:edit': {
      if (!mod || !it) break;
      if ('title' in m && line(m.title, 200)) it.title = line(m.title, 200);
      if ('key' in m) it.key = line(m.key, 40);
      if ('type' in m) it.type = line(m.type, 30);
      if ('desc' in m) it.desc = text(m.desc, 3000);
      if ('ac' in m) it.ac = text(m.ac, 2000);
      if (m.kind === 'story' || m.kind === 'epic') it.kind = m.kind;
      break;
    }
    case 'e:del':
      if (!mod || !it || !(lobby || it.state !== 'done')) break;
      delete e.items[it.id];
      if (e.current === it.id) e.current = null;
      break;
    case 'e:clear': if (mod && lobby) { e.items = {}; e.current = null; } break;
    case 'e:order': {
      if (!mod || !open || !it) break;
      const list = sorted(e);
      const i = list.indexOf(it), j = clamp(i + (m.d < 0 ? -1 : 1), 0, list.length - 1);
      if (i === j) break;
      [list[i].order, list[j].order] = [list[j].order, list[i].order];
      break;
    }
    case 'e:dorset': {
      if (!mod || !lobby) break;
      const d = sanitizeDor(m.dor);
      if (d) e.dor = d;
      break;
    }

    /* ----- Poker & Reife-Check ----- */
    case 'e:pick':
      if (mod && run && (step.type === 'poker' || (step.type === 'bucket' && step.mode === 'clarify'))) {
        if (step.type === 'poker') pick(h, it?.id || null);
        else e.current = it?.id || null;
      }
      break;
    case 'e:vote': {
      if (!run || step.type !== 'poker' || step.noVote || !e.current || e.revealed) break;
      if (!voters(s).some((p) => p.pid === pid)) break;
      if (m.v === null) delete e.votes[pid];
      else if (deckOf(e).includes(m.v)) e.votes[pid] = m.v;
      break;
    }
    case 'e:reveal':
      if (mod && run && step.type === 'poker' && e.current && !e.revealed) {
        e.revealed = true;
        e.items[e.current].rounds = e.round;
      }
      break;
    case 'e:revote':
      if (mod && run && step.type === 'poker' && e.current) {
        e.round++; e.revealed = false; e.votes = {};
        h.setTimer((e.timebox || 3) * 60000, true);
      }
      break;
    case 'e:accept': {
      if (!mod || !run || step.type !== 'poker' || !it) break;
      if (!step.noVote) {
        const graded = !!cardsOf(e.method);
        const drop = m.v === EXTRAS.drop.v && METHODS[e.method]?.next; // Wert-Check: „Lassen“ ist ein Ergebnis
        if (graded ? !cardOf(e.method, m.v) && !drop : !deckOf(e).includes(m.v) || m.v === '☕') break;
        it.est = m.v;
        if (e.method === 'handover') it.oneway = Object.values(e.votes).includes('⚠');
      }
      it.state = 'done';
      h.log({ k: 'act', what: 'result', v: step.noVote ? null : it.est, ref: { item: it.id } });
      if (e.current === it.id) pick(h, nextOpen(e, it.id)?.id || null);
      break;
    }
    case 'e:park': {
      if (!mod || !run || !it) break;
      it.state = m.why === 'notready' ? 'notready' : 'parked';
      h.log({ k: 'act', what: 'park', v: it.state, ref: { item: it.id } });
      if (e.current === it.id) pick(h, nextOpen(e, it.id)?.id || null);
      break;
    }
    case 'e:reopen':
      if (mod && open && it) { it.state = 'open'; it.est = null; it.oneway = false; if (run && step.type === 'poker' && !e.current) pick(h, it.id); }
      break;
    case 'e:watch': if (!mod) { me.watch = !!m.v; if (me.watch) delete e.votes[pid]; } break;

    /* ----- Bucket-System, WSJF & Matrix ----- */
    case 'e:place': {
      if (!run || step.type !== 'bucket' || !it) break;
      const dim = step.dim;
      const ok = step.mode === 'all' || mod || (step.mode === 'own' && it.owner === pid);
      if (!ok) break;
      const v = m.b === null ? null : String(m.b);
      if (v !== null && !bucketsOf(e, dim).some((b) => b.v === v)) break;
      const prev = dim === 'est' ? it.est : it.wsjf[dim];
      if (prev === v) break;
      if (dim === 'est') it.est = v; else it.wsjf[dim] = v;
      if (step.mode === 'anchor') it.anchor = v !== null;
      // Gegenprüfen: Wandert eine Karte zum zweiten Mal, bekommt sie ein ⚑ (hot).
      if (step.flagMoves && prev !== null && !mod) { it.moves++; if (it.moves >= 2) it.hot = true; }
      if (step.mode === 'clarify' && mod && it.hot) {
        it.hot = false; it.flags = [];
        if (e.current === it.id) e.current = sorted(e).find((i) => i.hot)?.id || null;
      }
      break;
    }
    case 'e:hot':
      if (it && run && (mod || (step.type === 'bucket' && ['all', 'own'].includes(step.mode)))) {
        // Mehrere können dieselbe Karte markieren, jede:r nimmt nur die eigene Fahne zurück. „Besprochen“ sagt die Moderation, dann sind alle weg.
        const rest = (it.flags || []).filter((f) => f.pid !== pid);
        if (m.v && rest.length === (it.flags || []).length) h.log({ k: 'act', what: 'flag', by: pid, ref: { item: it.id } });
        if (m.v) it.flags = [...rest, { pid, dim: step.dim || null }];
        else it.flags = mod ? [] : rest;
        it.hot = !!m.v || (!mod && it.hot && (it.flags.length > 0 || it.moves >= 2)); // zweimal verschoben: bleibt, bis es besprochen ist
        if (!it.hot && e.current === it.id) e.current = sorted(e).find((i) => i.hot)?.id || null;
        if (it.hot && step.mode === 'clarify' && !e.current) e.current = it.id;
      }
      break;
    case 'e:deal': if (mod && run && step.type === 'bucket' && step.mode === 'own') deal(s, !!m.all); break;
    case 'e:wsjf': {
      if (!mod || !run || step.type !== 'rank' || !it || !dimsOf(e.method)?.some((d) => d.id === m.dim)) break;
      if (m.v === null || wsjfScale(e).values.includes(m.v)) it.wsjf[m.dim] = m.v;
      break;
    }

    /* ----- Ergebnis-Seite: Reihenfolge und Strich ----- */
    case 'e:rank': {
      if (!mod || !run || step.type !== 'close') break;
      if (m.reset) e.rank = null;
      else if (Array.isArray(m.order)) {
        const seen = new Set();
        e.rank = m.order.slice(0, MAX_ITEMS).filter((x) => isId(x) && own(e.items, x) && !seen.has(x) && seen.add(x));
      }
      if ('cut' in m) e.cut = m.cut === null ? null : clamp(m.cut | 0, 0, Object.keys(e.items).length);
      break;
    }

    /* ----- Reife & Notizen (überall) ----- */
    case 'e:dor': {
      if (!it || !open || (!mod && !run)) break;
      if (!critsFor(e.dor, it.kind).some((c) => c.id === m.c)) break;
      if ([1, 0, -1].includes(m.v)) it.dor[m.c] = m.v; else delete it.dor[m.c];
      break;
    }
    case 'e:kind':
      if (it && open && (mod || run) && (m.kind === 'story' || m.kind === 'epic')) it.kind = m.kind;
      break;
    case 'e:note': {
      if (!it || !open || it.notes.length >= MAX_NOTES) break;
      const t = text(m.text, 280);
      if (!t) break;
      it.notes.push({ id: uid(6), text: t, by: pid, at: Date.now() });
      h.log({ k: 'act', what: 'note', by: pid, ref: { item: it.id, note: it.notes[it.notes.length - 1].id } });
      break;
    }
    case 'e:unnote': {
      if (!it || !open) break;
      const i = it.notes.findIndex((n) => n.id === m.nid);
      if (i >= 0 && (mod || it.notes[i].by === pid)) it.notes.splice(i, 1);
      break;
    }
    case 'e:guard':
      if (mod && open && e.method === 'handover' && GUARDS.some((g) => g.k === m.k)) {
        e.guard = { ...(e.guard || {}) };
        if (m.v) e.guard[m.k] = true; else delete e.guard[m.k];
      }
      break;
    case 'e:brief': {
      if (!it || !open || !briefOf(e.method)?.fields.some((b) => b.k === m.k)) break;
      it.brief = { ...(it.brief || {}), [m.k]: text(m.text, 280) };
      it.briefBy = { ...(it.briefBy || {}), [m.k]: pid };
      if (!it.brief[m.k]) delete it.briefBy[m.k];
      else h.log({ k: 'act', what: 'brief', by: pid, ref: { item: it.id, field: m.k } });
      break;
    }
    case 'e:peek': e.peek[pid] = it ? it.id : null; break;
    default: break;
  }
}

/** Ist jemand mit dem aktuellen Schritt fertig? (für die Leute-Liste und die Regie) */
export function estDone(s, p, step) {
  const e = s.est;
  if (!step) return false;
  if (step.type === 'poker' && !step.noVote) return !!e.votes[p.pid];
  if (step.type === 'bucket' && step.mode === 'own') {
    const mine = Object.values(e.items).filter((i) => i.owner === p.pid);
    return mine.length > 0 && mine.every((i) => i.est !== null);
  }
  if (step.type === 'close') return !!s.roti[p.pid];
  return p.done;
}

/** Sicht einer Person aufs Schätzen. Lange Texte nur für das Item, um das es gerade geht. */
export function projectEst(s, viewer, isMod, signed) {
  const e = s.est;
  const heavy = new Set([e.current, e.peek[viewer]].filter(Boolean));
  const items = sorted(e).map((it) => {
    const full = isMod || heavy.has(it.id);
    return {
      id: it.id, key: it.key, title: it.title, type: it.type, kind: it.kind, sp: it.sp, status: it.status, prio: it.prio, parent: it.parent,
      order: it.order, est: it.est, state: it.state, rounds: it.rounds, moves: it.moves, hot: it.hot, flags: (it.flags || []).map((f) => ({ ...f })), anchor: it.anchor, oneway: !!it.oneway,
      mine: it.owner === viewer, owned: !!it.owner, owner: it.owner, // Bucket: wer die Karte legt (Name steht auf der Karte)
      wsjf: { ...noDims(), ...it.wsjf }, dor: { ...it.dor }, brief: { ...(it.brief || {}) },
      briefBy: Object.fromEntries(Object.entries(it.briefBy || {}).map(([k, p]) => [k, { mine: p === viewer, ...signed(s, p) }])),
      notes: it.notes.map((n) => ({ id: n.id, text: n.text, mine: n.by === viewer, ...signed(s, n.by) })),
      ...(full ? { desc: it.desc, ac: it.ac, full: true } : { hasDesc: !!it.desc, hasAc: !!it.ac }),
    };
  });
  const vs = voters(s);
  const seats = vs.map((p) => ({ pid: p.pid, name: p.name, color: p.color, voted: !!e.votes[p.pid], v: e.revealed && e.named ? e.votes[p.pid] ?? null : null }));
  // Anonym aufdecken: nur die Werte, sortiert – ohne Zuordnung zu Personen.
  const deck = deckOf(e);
  const cards = e.revealed ? vs.map((p) => e.votes[p.pid]).filter((x) => x != null).sort((a, b) => deck.indexOf(a) - deck.indexOf(b)) : null;
  return {
    method: e.method, scale: e.scale, range: [...e.range], wsjfScale: wsjfScale(e).id, extras: { ...e.extras }, named: e.named, modVotes: e.modVotes, timebox: e.timebox,
    dor: e.dor, guard: { ...(e.guard || {}) }, items, current: e.current, round: e.round, revealed: e.revealed,
    voting: { mine: e.votes[viewer] ?? null, seats, cards, count: vs.filter((p) => e.votes[p.pid] != null).length, of: vs.length, canVote: vs.some((p) => p.pid === viewer) },
    peek: e.peek[viewer] || null, restAt: e.restAt || 0,
    rank: e.rank?.length ? [...e.rank] : null, cut: e.cut ?? null,
  };
}
