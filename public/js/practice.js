// Proberaum: Die Moderation übt mit einem erfundenen Team. Es ist ein echter Raum mit echtem Host –
// nur sitzen am anderen Ende der Leitung keine Browser, sondern das Drehbuch hier.
//   · Das Team schickt dieselben Nachrichten wie echte Gäste (note:add, dot, e:vote …). Der Host prüft sie genauso.
//   · Kein Netz, kein Code, nichts wird gespeichert (state.practice, siehe host.js).
//     Ausnahme auf Klick: admit() öffnet den Raum für den eigenen KI-Agenten. Menschen kommen auch dann nicht hinein.
//   · Das Team richtet sich nach dem Stand des Raums, nicht nach einer festen Uhr: vor, zurück, überspringen – alles geht.
//   · say() = ein Satz „Probier mal“. Mehr Anleitung gibt es absichtlich nicht, den Rest sagt die Regie.

import { Host } from './host.js';
import { LocalSession } from './session.js';
import { FORMATS, NOTE_W, NOTE_H } from './formats.js';
import { pokerStats, scaleValues, deckOf, fitScale, wsjfScale, wsjfRanking, resultOrder } from './estimate.js';
import { flowOf } from './flows.js';
import { parseCsv, analyze, toItems } from './importer.js';
import { sampleCsv } from './sample.js';
import { uid } from './util.js';

const TEAM = ['Aylin', 'Ben', 'Mira', 'Tom'];
const AYLIN = 0, BEN = 1, MIRA = 2, TOM = 3;

/** Öffnet einen Proberaum (Schlüssel aus PRACTICE). stop() beendet das Team, aufräumen muss der Aufrufer Host und Session. */
export function openPractice(id) {
  const { kind, script } = PRACTICE[id];
  const bots = (script.team || TEAM).map((name, i) => ({ i, name, cid: `probe${i}`, pid: `probeteam${i}`, secret: uid(16), on: false }));
  const timers = new Set(); // gelten nur für den aktuellen Stand (key)
  let over = false, key = null, net = null; // net: Transport nach außen, erst nach admit()

  const out = (b) => !!host.state.people[b.pid]?.out; // von der Moderation entfernt: bleibt weg

  // Die „Leitung“. Antworten des Hosts braucht das Team nicht, es liest den Stand direkt.
  // Gäste aus dem Netz tragen ein Kürzel vor ihrer Verbindungs-ID, damit sich keiner für das Team ausgeben kann.
  const NET = 'net:', guest = (cid) => cid.startsWith(NET) && cid.slice(NET.length);
  const line = {
    send(cid, m) { const g = guest(cid); if (g) net?.send(g, m); },
    close(cid) {
      const g = guest(cid);
      if (g) { net?.close(g); return; }
      // Host hat jemanden als still aussortiert (z. B. Rechner war im Ruhezustand): einfach wiederkommen
      const b = bots.find((x) => x.cid === cid);
      if (!b) return;
      b.on = false;
      if (!out(b)) setTimeout(() => join(b), 1000);
    },
    destroy() { net?.destroy(); net = null; },
  };
  const host = new Host({ code: 'PROBERAUM', title: 'Proberaum', kind, transport: line, practice: script.flow });
  const session = new LocalSession(host);

  const room = {
    s: host.state,
    once: new Set(),
    step: () => host.step(),
    send: (b, m) => { if (!over && b.on) line.onData(b.cid, m); },
    later(ms, fn) { const t = setTimeout(() => { timers.delete(t); fn(); }, ms); timers.add(t); },
    bot: (i) => bots[i],
    all: (test) => bots.filter((b) => !out(b)).every((b) => b.on && test(b)),
  };

  function join(b) {
    if (over || b.on) return;
    b.on = true;
    line.onConnect(b.cid);
    line.onData(b.cid, { t: 'join', pid: b.pid, secret: b.secret, name: b.name });
    script.play(room, b);
  }

  function tick() {
    const s = host.state;
    const k = script.key(s);
    if (k !== key) {
      key = k;
      timers.forEach(clearTimeout); timers.clear();
      bots.forEach((b) => { if (b.on) script.play(room, b); });
    }
    script.react?.(room);
    const say = script.say(room) || '';
    if (say !== s.practice.say) { s.practice.say = say; host.changed(); }
  }

  if (script.items) host.receive(host.modPid, { t: 'e:cfg', method: script.flow });
  if (script.items) host.receive(host.modPid, { t: 'e:add', items: script.items });
  session.on('state', tick);
  tick();
  const arrivals = bots.map((b) => setTimeout(() => join(b), 700 + b.i * 800));
  const ping = setInterval(() => bots.forEach((b) => room.send(b, { t: 'ping' })), 20000);

  /** Den Raum nach außen öffnen, nur für KI-Agenten. transport wie bei einem echten Raum (openHost). */
  function admit(transport, code) {
    if (over) { transport.destroy(); return; }
    net = transport;
    net.onConnect = (cid) => line.onConnect(NET + cid);
    net.onClose = (cid) => line.onClose(NET + cid);
    net.onFail = (info) => line.onFail(info);
    net.onData = (cid, m) => {
      if (m?.t === 'join' && m.ai !== true) { net.send(cid, { t: 'error', code: 'agents' }); return; }
      line.onData(NET + cid, m);
    };
    host.state.code = code;
    host.state.practice.open = true;
    host.changed();
  }

  return {
    host, session, admit,
    stop() { over = true; clearInterval(ping); [...arrivals, ...timers].forEach(clearTimeout); },
  };
}

/* ---------- Retro: Start, Stop, Continue ---------- */

// „review“ und „pull“ meinen dasselbe: der Anlass zum Stapeln.
const NOTES = [
  { id: 'review', by: AYLIN, zone: 'start', text: 'Reviews noch am selben Tag' },
  { id: 'pull', by: TOM, zone: 'start', text: 'Pull Requests schneller anschauen' },
  { id: 'pair', by: MIRA, zone: 'start', text: 'Einmal pro Woche zu zweit programmieren' },
  { id: 'agenda', by: BEN, zone: 'stop', text: 'Meetings ohne Agenda' },
  { id: 'daily', by: TOM, zone: 'stop', text: 'Dailys, die 40 Minuten dauern' },
  { id: 'swap', by: MIRA, zone: 'stop', text: 'Tickets mitten im Sprint tauschen' },
  { id: 'demo', by: AYLIN, zone: 'continue', text: 'Demo mit echten Nutzern' },
  { id: 'cake', by: BEN, zone: 'continue', text: 'Kuchen am Freitag' },
].map((n) => ({ ...n, id: `probe${n.id}` }));
const DOTS = [['review', 'review', 'daily'], ['agenda', 'pull', 'daily'], ['pull', 'swap', 'agenda'], ['review', 'swap', 'daily']];
const FORMAT_VOTES = ['ssc', 'ssc', 'wwj', 'ssc'];
const ROTI = [4, 5, 3, 4];
const CHEERS = ['💡', '👏', '😂', '❤️'];

const rootOf = (s, n) => { while (n?.in && s.notes[n.in]) n = s.notes[n.in]; return n; };
const dotsUsed = (s, pid) => Object.values(s.notes).reduce((a, n) => a + (n.dots[pid] || 0), 0);

/** Freier Platz in einem Feld, zwei Zettel nebeneinander. */
function slot(s, zoneId) {
  const z = FORMATS.ssc.zones.find((x) => x.id === zoneId);
  const taken = (x, y) => Object.values(s.notes).some((n) => Math.abs(n.x - x) < NOTE_W && Math.abs(n.y - y) < NOTE_H + 20);
  for (let k = 0; k < 10; k++) {
    const x = z.x + 34 + (k % 2) * 212, y = z.y + 124 + Math.floor(k / 2) * 138 + (k % 2) * 16;
    if (!taken(x, y)) return { x, y };
  }
  return { x: z.x + 140, y: z.y + 600 };
}

function writeNote(r, b, n, slow) {
  const old = r.s.notes[n.id];
  if (!old && !r.once.has(n.id)) { // einmal geschrieben: Was die Moderation löscht, bleibt weg
    r.once.add(n.id);
    r.send(b, { t: 'note:add', id: n.id, ...slot(r.s, n.zone), zone: n.zone, az: n.zone, text: slow ? '' : n.text });
    if (!slow) return;
    r.send(b, { t: 'typing', id: n.id });
    r.later(1500, () => r.send(b, { t: 'note:edit', id: n.id, text: n.text }));
  } else if (old && !old.text) r.send(b, { t: 'note:edit', id: n.id, text: n.text });
}

const RETRO = {
  flow: 'ssc',
  key: (s) => [s.phase, s.revealed, s.stepIdx].join('|'),

  play(r, b) {
    const { s } = r, n = b.i, step = r.step();
    if (s.phase === 'lobby') {
      if (!s.revealed) r.later(1200 + (n % 2) * 700, () => r.send(b, { t: 'vote', f: FORMAT_VOTES[n] }));
      return;
    }
    if (s.phase !== 'retro') return;
    if (step.type !== 'discuss' && s.people[b.pid]?.hand) r.later(50, () => r.send(b, { t: 'hand', v: false }));
    const mine = NOTES.filter((x) => x.by === n);
    switch (step.type) {
      case 'write':
        mine.forEach((x, k) => r.later(800 + n * 600 + k * 3000, () => writeNote(r, b, x, true)));
        r.later(1800 + n * 600 + mine.length * 3000, () => r.send(b, { t: 'done', v: true }));
        break;
      case 'discuss': // zu früh weitergeklickt? Dann liegen die restlichen Zettel jetzt da.
        mine.forEach((x) => r.later(100 + n * 120, () => writeNote(r, b, x, false)));
        break;
      case 'vote': {
        const roots = Object.values(s.notes).filter((x) => x.text && !x.in);
        const wish = DOTS[n].map((id) => s.notes[`probe${id}`]?.id).filter(Boolean);
        const yours = roots.find((x) => x.author === s.modPid);
        if (yours && n === BEN) wish[wish.length - 1] = yours.id; // ein Punkt für den Zettel der Moderation
        while (roots.length && wish.length < step.dots) wish.push(roots[(n + wish.length) % roots.length].id);
        wish.slice(dotsUsed(s, b.pid), step.dots).forEach((id, k) => r.later(900 + n * 500 + k * 800, () => r.send(b, { t: 'dot', id, d: 1 })));
        break;
      }
      case 'actions':
        if (n === BEN && !r.once.has('action')) r.later(5000, () => {
          r.once.add('action');
          r.send(b, { t: 'act:add', text: 'Jede Einladung bekommt eine Agenda', owner: 'Ben', due: 'ab morgen', ref: 'probeagenda' });
        });
        break;
      case 'close': r.later(1200 + n * 900, () => r.send(b, { t: 'roti', v: ROTI[n] })); break;
      default: break;
    }
  },

  // Auf der Bühne: Das Team reagiert, und jemand meldet sich einmal.
  react(r) {
    const { s } = r;
    if (r.step()?.type !== 'discuss' || s.phase !== 'retro' || !s.spotlight || s.spotlight === r.spot) return;
    r.spot = s.spotlight;
    r.cheer = (r.cheer ?? -1) + 1;
    const b = r.bot(r.cheer % TEAM.length), e = CHEERS[r.cheer % CHEERS.length];
    r.later(1100, () => r.send(b, { t: 'react', e }));
    if (!r.once.has('hand')) r.later(2600, () => { if (!r.once.has('hand')) { r.once.add('hand'); r.send(r.bot(MIRA), { t: 'hand', v: true }); } });
  },

  say(r) {
    const { s } = r, step = r.step();
    if (s.phase === 'lobby') {
      if (s.revealed) return 'Das Team will „Start, Stop, Continue“. Starte damit.';
      return r.all((b) => s.votes[b.pid]) ? 'Alle haben gewählt. Zeig das Ergebnis.' : 'Dein Team kommt dazu und wählt geheim ein Format. Warte kurz, bis alle so weit sind.';
    }
    if (s.phase !== 'retro') return '';
    const notes = Object.values(s.notes).filter((n) => n.text);
    switch (step.type) {
      case 'intro': return 'In echt liest du das kurz vor. Hier reicht „Los geht’s“.';
      case 'write': return r.all((b) => s.people[b.pid]?.done) ? 'Alle sind fertig. Weiter zur Reflexion.'
        : 'Dein Team schreibt. Du siehst alles mit, die anderen sehen fremde Zettel nur als Umriss. Schreib gern mit.';
      case 'discuss': {
        if (s.people[r.bot(MIRA).pid]?.hand) return 'Mira meldet sich. Klick oben rechts auf die Leute, dann auf „Dran gewesen“.';
        const [a, b] = ['probereview', 'probepull'].map((id) => s.notes[id]);
        if (a && b && rootOf(s, a) !== rootOf(s, b)) return `Zwei Zettel bei „Start“ meinen dasselbe: schnellere Reviews. Zieh den einen auf den anderen.${s.spotlight ? '' : ' Danach: „Bühne starten“.'}`;
        return s.spotlight ? 'Mit ‹ › geht es zum nächsten Zettel. Du musst hier nicht alle durchgehen.' : 'Klick auf „Bühne starten“. So besprecht ihr einen Zettel nach dem anderen.';
      }
      case 'vote': return !notes.length ? 'Hier fehlen Zettel. Geh zurück zu „Sammeln“.'
        : r.all((b) => dotsUsed(s, b.pid) >= step.dots) ? 'Alle Punkte sind vergeben. Weiter zu den Actions.'
        : 'Dein Team punktet still. Die Summen siehst vorerst nur du.';
      case 'actions': return s.actions.some((a) => a.by === s.modPid) ? 'Ein Schritt, ein Name, ein Termin. Mehr braucht es nicht. Weiter zum Abschluss.'
        : 'Klick beim Top-Thema auf „Ableiten“ und trag ein: was, wer, bis wann.';
      case 'close': return r.all((b) => s.roti[b.pid]) ? 'Alle haben bewertet. Jetzt kannst du die Retro beenden.' : 'Dein Team bewertet gerade, ob sich die Zeit gelohnt hat.';
      default: return '';
    }
  },
};

/* ---------- Schätzen: Planning Poker ---------- */

const ITEMS = [
  { key: 'WEB-12', type: 'Story', title: 'Passwort per E-Mail zurücksetzen',
    desc: 'Als Kundin möchte ich mein Passwort selbst zurücksetzen, damit ich nicht beim Support anrufen muss.',
    ac: '- Link kommt per E-Mail und gilt 30 Minuten.\n- Danach ist das alte Passwort ungültig.' },
  { key: 'WEB-17', type: 'Story', title: 'Rechnung als PDF herunterladen',
    desc: 'Als Kunde möchte ich meine Rechnungen als PDF laden, damit ich sie ablegen kann.',
    ac: '- Knopf „PDF“ an jeder Rechnung.\n- Das PDF sieht aus wie die Rechnung per Post.' },
  { key: 'WEB-23', type: 'Story', title: 'Suche verbessern', desc: 'Die Suche soll besser werden.' },
];
// Je Item und Runde: Platz der Karte auf der Skala (0 = kleinste) oder „?“. So passt es zu jeder gewählten Skala.
// WEB-12: nah beieinander · WEB-17: erst weit auseinander, dann nah · WEB-23: nicht reif
const CARDS = { 'WEB-12': [[2, 2, 2, 3]], 'WEB-17': [[3, 3, 2, 5], [4, 4, 3, 4]], 'WEB-23': [['?', '?', '?', '?']] };
// Skalen zum Zählen (#NoEstimates) haben nur „passt“ und „zu groß“. WEB-17: erst hält Tom es für zu groß, dann einig.
const CARDS_FIT = { 'WEB-12': [[0, 0, 0, 0]], 'WEB-17': [[0, 0, 0, 1], [0, 0, 0, 0]], 'WEB-23': CARDS['WEB-23'] };
const CONFIDENCE = [4, 4, 3, 5];

function cardOf(e, i) {
  const fit = fitScale(e);
  const rounds = (fit ? CARDS_FIT : CARDS)[e.items[e.current].key] || (fit ? [[0, 0, 0, 0]] : [[3, 3, 4, 3]]);
  const x = rounds[Math.min(e.round, rounds.length) - 1][i];
  const vals = scaleValues(e), top = vals[vals.length - 1];
  return x === '?' ? (deckOf(e).includes('?') ? '?' : top) : vals[x] ?? top;
}

const POKER = {
  flow: 'poker',
  items: ITEMS,
  key: (s) => [s.phase, s.stepIdx, s.est.current, s.est.round, s.est.revealed].join('|'),

  play(r, b) {
    const { s } = r, e = s.est, type = s.phase === 'retro' ? r.step().type : '';
    if (type === 'poker' && e.items[e.current] && !e.revealed) r.later(1500 + b.i * 900, () => { if (e.items[e.current]) r.send(b, { t: 'e:vote', v: cardOf(e, b.i) }); });
    if (type === 'close') r.later(1200 + b.i * 900, () => r.send(b, { t: 'roti', v: CONFIDENCE[b.i] }));
  },

  say(r) {
    const { s } = r, e = s.est;
    if (s.phase === 'lobby') return 'Drei Beispiel-Items liegen bereit. In echt kommen sie aus Jira oder aus einer Liste. Starte unten das Planning Poker.';
    if (s.phase !== 'retro') return '';
    const type = r.step().type, it = e.items[e.current];
    if (type === 'intro') return 'In echt liest du das kurz vor. Hier reicht „Los geht’s“.';
    if (type === 'close') return e.cut === null ? 'Zieh die Items in eure Reihenfolge und setz den Strich: Was nehmt ihr euch vor?' : 'Was über dem Strich liegt, nehmt ihr euch vor. Jetzt kannst du die Schätzung beenden.';
    if (!it) return Object.values(e.items).some((i) => i.state === 'open') ? '' : 'Alle Items sind durch. Weiter zum Abschluss.';
    if (!e.revealed) {
      if (!r.all((b) => e.votes[b.pid])) return e.round > 1 ? `Runde ${e.round}. Die Karten liegen wieder verdeckt.` : 'In echt stellt jetzt jemand das Item vor. Dein Team wählt verdeckt eine Karte.';
      return e.modVotes && !e.votes[s.modPid] ? 'Du schätzt mit: Wähl unten deine Karte.' : 'Alle haben gewählt. Deck auf.';
    }
    const st = pokerStats(Object.values(e.votes), e);
    if (st.verdict === 'special') return 'Nur Fragezeichen: Das Item ist noch nicht reif. Drück „Nicht bereit“.';
    if (st.verdict === 'split') return 'Alle sagen: zu groß. In echt schneidet ihr jetzt. Übernimm ∞, dann geht es weiter.';
    if (st.verdict === 'apart' || st.verdict === 'unlike') {
      if (it.key !== 'WEB-17' || !e.named || ![MIRA, TOM].every((i) => e.votes[r.bot(i).pid])) return st.verdict === 'unlike' ? 'Uneinig. In echt erzählt jetzt zuerst, wer ∞ gelegt hat. Dann „Runde wiederholen“.' : 'Weit auseinander. In echt erklären jetzt die höchste und die niedrigste Karte. Dann „Runde wiederholen“.';
      const card = (i) => e.votes[r.bot(i).pid];
      return `Mira (${card(MIRA)}): „Die Vorlage gibt es doch schon.“ Tom (${card(TOM)}): „Aber die Signatur fehlt.“ Jetzt „Runde wiederholen“.`;
    }
    return `${st.verdict === 'same' ? 'Einig' : 'Nah beieinander'}. Übernimm den Vorschlag ${st.suggest}.`;
  },
};

/* ---------- Schätzen: WSJF mit mehreren Teams ---------- */

// Vier Leute aus mehreren Teams. Absichtlich uneinheitlich, wie in echt: Kein Code liest etwas aus den Namen heraus.
const WSJF_TEAM = ['Aylin D., Team A', 'Ben, Test Management', 'Mira, Team B', 'Tom'];
const PAY = 'SHOP-101', LOGIN = 'SHOP-104', EINV = 'SHOP-115', MERGE = 'SHOP-119', REPORT = 'SHOP-123';
// Wer legt das Epic, und auf welche Stufe (0 = kleinste)? So passt es zu beiden Skalen.
// Ergebnis: „Rechnung online bezahlen“ liegt vorn, der Login, den es braucht, fast hinten.
const PLACES = {
  [PAY]: { by: AYLIN, bv: 4, tc: 3, rr: 1, size: 2 },
  [LOGIN]: { by: MIRA, bv: 0, tc: 1, rr: 2, size: 3 },
  'SHOP-108': { by: BEN, bv: 2, tc: 1, rr: 0, size: 1 },
  'SHOP-112': { by: AYLIN, bv: 2, tc: 1, rr: 1, size: 1 },
  [EINV]: { by: MIRA, bv: 2, tc: 4, rr: 3, size: 3 },
  [MERGE]: { by: TOM, bv: 3, tc: 0, rr: 3, size: 4 },
  [REPORT]: { by: TOM, bv: 1, tc: 0, rr: 0, size: 0 },
  'SHOP-127': { by: BEN, bv: 1, tc: 0, rr: 0, size: 3 },
};
const DIMS = ['bv', 'tc', 'rr', 'size'];
/** Eigene Items (selbst geladener Export): reihum verteilt, bunt gemischt, die kleinste Stufe ist besetzt. */
const placeOf = (it, i, dim) => {
  const p = PLACES[it.key];
  return p ? { by: p.by, x: p[dim] } : { by: i % WSJF_TEAM.length, x: (i * 3 + DIMS.indexOf(dim)) % 5 };
};
const EARLY = 1; // Mira hält die E-Rechnung für wenig eilig. Aylin kennt die Frist und will darüber sprechen.
const itemsOf = (s) => Object.values(s.est.items).sort((a, b) => a.order - b.order);
const byKey = (s, k) => itemsOf(s).find((i) => i.key === k) || null;
/** An diese Karte traut sich niemand. Die Moderation legt sie mit dem Team. */
const yours = (it, dim) => dim === 'bv' && it.key === REPORT;

const WSJF = {
  flow: 'wsjf',
  team: WSJF_TEAM,
  get items() { const { body, map } = analyze(parseCsv(sampleCsv())); return toItems(body, map); }, // derselbe Weg wie beim Import
  key: (s) => [s.phase, s.stepIdx].join('|'),

  play(r, b) {
    const { s } = r, step = s.phase === 'retro' ? r.step() : null;
    if (step?.type === 'close') r.later(1200 + b.i * 900, () => r.send(b, { t: 'roti', v: CONFIDENCE[b.i] }));
    if (step?.type !== 'bucket') return;
    const dim = step.dim, vals = wsjfScale(s.est).values;
    const put = (it, x) => r.send(b, { t: 'e:place', id: it.id, b: vals[x] });
    const mine = itemsOf(s).map((it, i) => ({ it, ...placeOf(it, i, dim) })).filter((p) => p.by === b.i && !yours(p.it, dim));
    const gap = Math.min(2200, 12000 / Math.max(1, mine.length)); // auch ein großer Export ist in Sekunden gelegt
    mine.forEach(({ it, x }, k) => r.later(1200 + b.i * 600 + k * gap, () => {
      if (s.est.items[it.id]?.wsjf[dim] === null) put(it, dim === 'tc' && it.key === EINV ? EARLY : x);
    }));
    if (dim === 'tc' && b.i === AYLIN) r.later(8000, () => {
      const it = byKey(s, EINV);
      if (r.once.has('frist') || it?.wsjf.tc !== vals[EARLY]) return;
      r.once.add('frist');
      r.send(b, { t: 'e:hot', id: it.id, v: true });
    });
  },

  say(r) {
    const { s } = r, e = s.est, items = itemsOf(s);
    if (s.phase === 'lobby') {
      if (!items.length) return 'Lade deinen eigenen Export. Dein Team schätzt ihn mit, die Werte sind erfunden.';
      return byKey(s, PAY) ? 'Acht Epics aus einem Beispiel-Export liegen bereit, vier Leute aus mehreren Teams kommen dazu. In echt lädst du hier euren Jira-Export. Starte unten WSJF.' : 'Deine Items liegen bereit. Dein Team schätzt sie mit, die Werte sind erfunden. Starte unten WSJF.';
    }
    if (s.phase !== 'retro') return '';
    const step = r.step(), next = flowOf(s)?.steps[s.stepIdx + 1]?.title;
    if (step.type === 'intro') return 'In echt liest du das kurz vor. Hier reicht „Los geht’s“.';
    if (step.type === 'bucket') {
      const open = items.filter((i) => i.wsjf[step.dim] === null);
      if (open.length === 1 && yours(open[0], step.dim)) return `An „${open[0].title}“ traut sich niemand. In echt liest du es vor und ihr legt es gemeinsam.`;
      if (open.length) return `Dein Team sortiert still. Gerade zählt nur „${step.title}“.`;
      if (step.dim === 'tc' && byKey(s, EINV)) {
        if (byKey(s, EINV).hot) return `${TEAM[AYLIN]} will über „${byKey(s, EINV).title}“ sprechen: „Die Frist ist gesetzlich.“ Zieh die Karte weiter nach rechts. Dann anklicken und „Besprochen“ drücken.`;
        if (!r.once.has('frist') && byKey(s, EINV).wsjf.tc === wsjfScale(e).values[EARLY]) return 'Alle Karten liegen. Aber jemand ist noch nicht einverstanden.';
      }
      return `Alle Karten liegen. Weiter zu „${next}“.`;
    }
    const pay = byKey(s, PAY), login = byKey(s, LOGIN);
    if (step.type === 'rank') {
      const rows = wsjfRanking(items);
      if (rows.some((x) => x.score === null)) return 'Es fehlen noch Werte. Trag sie in der Tabelle nach oder geh einen Schritt zurück.';
      const rank = (it) => rows.find((x) => x.it === it)?.rank;
      if (pay && login && rank(pay) < rank(login)) return `${TEAM[MIRA]}: „Die Online-Zahlung braucht unseren Login. Der steht erst auf Platz ${rank(login)}.“ Die Werte bleiben, die Reihenfolge ändert ihr im Abschluss.`;
      return 'Höchster Wert zuerst. Passt das zum Bauchgefühl? Weiter zum Abschluss.';
    }
    const order = resultOrder(items, e.rank, true), at = (it) => order.indexOf(it);
    if (pay && login && at(pay) < at(login)) return `Zieh „${login.title}“ über „${pay.title}“. Erst dann kann Team A anfangen.`;
    if (e.cut === null) return 'Die Reihenfolge passt. Setz den Strich: Was tragen alle beteiligten Teams mit?';
    const merge = byKey(s, MERGE), einv = byKey(s, EINV);
    if (merge && einv && at(merge) >= e.cut && at(einv) < e.cut) return `„${merge.title}“ liegt unter dem Strich. ${TEAM[TOM]}: „Dann haben wir Zeit für die E-Rechnung.“ Jetzt kannst du die Schätzung beenden.`;
    return 'Was über dem Strich liegt, tragen alle Teams mit. Jetzt kannst du die Schätzung beenden.';
  },
};

/** Alle Proberäume, in der Reihenfolge der Startseite. Der Schlüssel steht auch im Link: ?practice=wsjf */
export const PRACTICE = {
  retro: { label: 'Retro üben', kind: 'retro', script: RETRO },
  est: { label: 'Poker üben', kind: 'est', script: POKER },
  wsjf: { label: 'WSJF üben', kind: 'est', script: WSJF },
};
