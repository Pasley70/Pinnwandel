// Ausgang eines Gasts: was er geschickt hat, bis die Moderation es quittiert. Reine Rechnung ohne Netz und DOM.
// Bricht die Verbindung ab, bleibt es hier liegen. Nach dem Wiederverbinden geht es in derselben Reihenfolge noch einmal
// hinaus (session.js). Der Host erkennt an der laufenden Nummer, was er schon hat (receive in host.js).
//
// Inzwischen kann die Runde weiter sein. Darum zwei Sorten:
//   · Geschriebenes (WRITTEN) geht immer nach. Der Host entscheidet, ob es noch passt.
//   · Alles andere (Stimmen, „Fertig“, Verschieben) gilt nur dort, wo es gemeint war. Sonst zählte eine Karte beim nächsten Item.
// Kommt Geschriebenes nicht mehr an, erfährt die Person es und bekommt ihren Text zurück.

const FLEETING = new Set(['cursor', 'drag', 'typing', 'react']); // überholt, sobald sie ankämen
const WRITTEN = new Set(['chat', 'chat:react', 'note:add', 'note:edit', 'note:card', 'note:del', 'act:add', 'act:edit', 'act:del', 'grid', 'brief:add', 'e:note', 'e:unnote', 'e:brief']);

const flat = (t) => String(t ?? '').replace(/\s+/g, ' ').trim();
const same = (a, b) => flat(a) === flat(b);

/** Wo die Runde steht: Schritt, Item, Schätzrunde. */
const place = (s) => (s ? [s.phase, s.formatId, s.stepIdx, s.est?.current, s.est?.round].join('|') : '');
const itemOf = (s, id) => s?.est?.items.find((i) => i.id === id);
const briefNow = (s, m) => (m.t === 'e:brief' ? itemOf(s, m.id)?.brief?.[m.k] || '' : null);

/** Der Text einer Nachricht, um den es schade wäre. */
const textOf = (m) => (WRITTEN.has(m.t) ? flat(m.text ?? m.label ?? m.goal) : '');

/** Steht der Text dieser Nachricht im Raum? Verglichen wird der Anfang, der Host kürzt Langes. */
function arrived(s, m) {
  const has = (t) => flat(t).startsWith(textOf(m).slice(0, 40).trim());
  switch (m.t) {
    case 'note:add': case 'note:edit': return s.notes.some((n) => n.id === m.id && has(n.text));
    case 'act:add': return s.actions.some((a) => a.mine && has(a.text));
    case 'act:edit': return s.actions.some((a) => a.id === m.id && has(a.text) && flat(a.desc) === flat(m.desc));
    case 'grid': return !s.grid || [...s.grid.cols, ...s.grid.lanes].some((x) => has(x.label));
    case 'brief:add': return s.briefs.some((b) => b.id === m.id);
    case 'e:note': return !!itemOf(s, m.id)?.notes.some((n) => n.mine && has(n.text));
    case 'e:brief': return has(briefNow(s, m));
    default: return s.log.some((e) => e.k === 'chat' && e.mine && has(e.text));
  }
}

export class Outbox {
  constructor() { this.list = []; this.sent = []; } // list: { m, at, was } ohne Quittung. sent: nachgeschickt, Ergebnis noch offen

  /** Nachricht merken. s: der Stand, den die Person beim Schicken vor sich hatte. */
  add(m, s) { if (!FLEETING.has(m.t)) this.list.push({ m, at: place(s), was: briefNow(s, m) }); }

  /** Bis hierhin hat die Moderation alles. */
  settle(ack) { while (this.list.length && this.list[0].m.seq <= ack) this.list.shift(); }

  has(seq) { return this.list.some((e) => e.m.seq === seq); }

  /** Texte, die noch nicht angekommen sind. */
  texts() { return this.#last(this.list.map((e) => e.m)); }

  /**
   * Wieder verbunden, s ist der neue Stand: Was geht noch einmal hinaus?
   * lost: Texte, die nicht mehr passen, weil inzwischen jemand anderes dasselbe Feld geändert hat.
   */
  resume(s) {
    const lost = [], here = place(s);
    this.list = this.list.filter(({ m, at, was }) => {
      if (m.t === 'e:brief' && !same(briefNow(s, m), was) && !same(briefNow(s, m), m.text)) { if (textOf(m)) lost.push(textOf(m)); return false; }
      return WRITTEN.has(m.t) || at === here;
    });
    this.sent = this.list.map((e) => e.m);
    return { again: this.sent, lost };
  }

  /** Alles Nachgeschickte ist quittiert: Welche Texte hat der Raum nicht übernommen? */
  missing(s) {
    if (!this.sent.length || this.has(this.sent.at(-1).seq)) return [];
    const sent = this.sent;
    this.sent = [];
    return this.#last(sent, (m) => !arrived(s, m));
  }

  /** Texte aus Nachrichten: je Zettel, Action und Feld nur die letzte Fassung, nichts Gelöschtes. */
  #last(ms, want = () => true) {
    const by = new Map();
    for (const m of ms) {
      const note = /^note:(add|edit|del)$/.test(m.t), key = note ? `note|${m.id}` : /^act:(edit|del)$/.test(m.t) ? `act|${m.id}` : m.t === 'e:brief' ? `${m.id}|${m.k}` : m.seq;
      if (m.t === 'note:del' || m.t === 'act:del' || textOf(m) || by.has(key)) by.set(key, m);
    }
    return [...by.values()].filter((m) => textOf(m) && want(m)).map((m) => [textOf(m), m.t.startsWith('act:') ? flat(m.desc) : ''].filter(Boolean).join(' – '));
  }
}
