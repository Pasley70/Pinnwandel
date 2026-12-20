// Schätzen: Skalen, Methoden (Ablauf, Regeln, Regie-Stichworte), Rechenhilfen.
// Wie die Retro-Formate reine Daten. Eine neue Methode = ein neuer Eintrag in METHODS (+ METHOD_ORDER).
//   step.type: intro · poker (ein Item nach dem anderen) · bucket (Karten in Eimer) · rank (WSJF-Tabelle) · close
//   poker:  noVote = nur Reife prüfen, ohne Karten
//   bucket: dim  = was gelegt wird (est = Schätzung, bv/tc/rr/size = WSJF-Spalte)
//           mode = wer legt: anchor (Moderation, Team spricht) · own (jede:r die eigenen) · all (alle alles) · clarify (Moderation klärt)
//   hintMod: Hinweis nur für die Moderation, wenn er sich von dem der Teilnehmenden unterscheidet

import { maturity } from './dor.js';

/* ---------- Skalen ---------- */

export const SCALES = {
  fib: { id: 'fib', name: 'Fibonacci', short: 'Fibonacci', values: ['1', '2', '3', '5', '8', '13', '21', '34', '55', '89'], def: [0, 6] },
  mfib: { id: 'mfib', name: 'Fibonacci, modifiziert', short: 'Mod. Fibonacci', values: ['0', '½', '1', '2', '3', '5', '8', '13', '20', '40', '100'], def: [2, 8] },
  tshirt: { id: 'tshirt', name: 'T-Shirt-Größen', short: 'T-Shirt', values: ['XS', 'S', 'M', 'L', 'XL', 'XXL'], def: [0, 4] },
  pow2: { id: 'pow2', name: 'Zweierpotenzen', short: 'Zweierpotenzen', values: ['1', '2', '4', '8', '16', '32', '64'], def: [0, 5] },
};
export const SCALE_ORDER = ['fib', 'mfib', 'tshirt', 'pow2'];

// Sonderkarten. Im Bucket-System werden „?“ und „∞“ zu eigenen Eimern.
export const EXTRAS = {
  unsure: { v: '?', label: 'Unklar', long: 'Unklar – Fragen offen' },
  big: { v: '∞', label: 'Zu groß', long: 'Zu groß – schneiden' },
  coffee: { v: '☕', label: 'Pause', long: 'Ich brauche eine Pause' },
};

// WSJF: je Spalte relativ, das kleinste Item bekommt die kleinste Stufe. Zwei Skalen, gleiche Rechnung:
//   safe   = modifizierte Fibonacci-Folge nach SAFe
//   simple = T-Shirt-Größen. Gespeichert und gerechnet wird mit den Zahlen (values), labels sind nur die Anzeige.
//            Die Werte sind die ersten fünf SAFe-Stufen. Weiter spreizen ändert die Rangfolge kaum;
//            weniger Stufen bringen dagegen deutlich mehr Gleichstände.
//   limit  = Hinweis an der größten Stufe, je Spalte
export const WSJF_SCALES = {
  safe: { id: 'safe', name: 'Klassisch', label: 'SAFe 1–20', range: '1–20', values: ['1', '2', '3', '5', '8', '13', '20'], info: 'Skala nach SAFe, fein abgestuft.' },
  simple: { id: 'simple', name: 'Einfach', label: 'T-Shirt XS–XL', range: 'XS–XL', values: ['1', '2', '3', '5', '8'], labels: ['XS', 'S', 'M', 'L', 'XL'],
    limit: { size: 'Füllt den ganzen Zeitraum (z. B. PI, Quartal) oder mehr. Später schneiden.' },
    info: 'Weniger Stufen, gut für den Einstieg. Bei der Jobgröße ist XL die Grenze: füllt euren ganzen Zeitraum, z. B. PI oder Quartal. Nennt ihn zu Beginn.' },
};
export const WSJF_SCALE_ORDER = ['safe', 'simple'];
/** Gewählte WSJF-Skala. Räume von früher haben noch keine Wahl: dann klassisch. */
export const wsjfScale = (cfg) => WSJF_SCALES[cfg?.wsjfScale] || WSJF_SCALES.safe;
/** Anzeige eines WSJF-Werts: klassisch die Zahl, einfach die T-Shirt-Größe. */
export function wsjfLabel(cfg, v) {
  const sc = wsjfScale(cfg);
  return sc.labels?.[sc.values.indexOf(v)] ?? v;
}
export const WSJF_DIMS = [
  { id: 'bv', short: 'Nutzen', name: 'Nutzen für Kunde & Geschäft', q: 'Wie wertvoll ist das für Nutzer:innen und fürs Geschäft?' },
  { id: 'tc', short: 'Zeit', name: 'Zeitkritikalität', q: 'Verliert es an Wert, wenn es später kommt? Gibt es feste Termine?' },
  { id: 'rr', short: 'Risiko & Chancen', name: 'Risiko senken & Chancen öffnen', q: 'Senkt es Risiken oder macht es Neues möglich?' },
  { id: 'size', short: 'Größe', name: 'Jobgröße', q: 'Wie groß ist der Aufwand – im Vergleich?' },
];
export const dimOf = (id) => WSJF_DIMS.find((d) => d.id === id) || null;

export const DEFAULT_CFG = { method: 'poker', scale: 'fib', range: [0, 6], wsjfScale: 'safe', extras: { unsure: true, big: true, coffee: true }, named: true, modVotes: false, timebox: 3 };

/** Werte der Skala im gewählten Bereich. */
export function scaleValues(cfg) {
  const sc = SCALES[cfg.scale] || SCALES.fib;
  const [a, b] = cfg.range || sc.def;
  return sc.values.slice(Math.max(0, a), Math.min(sc.values.length - 1, b) + 1);
}

/** Karten auf der Hand beim Planning Poker. */
export function deckOf(cfg) {
  const d = scaleValues(cfg);
  for (const k of ['unsure', 'big', 'coffee']) if (cfg.extras?.[k]) d.push(EXTRAS[k].v);
  return d;
}

/** Eimer im Bucket-System: Skala + „Unklar“ und „Zu groß“, je nach Einstellung. Für WSJF die gewählte WSJF-Skala (v = Zahl, label = Anzeige). */
export function bucketsOf(cfg, dim = 'est') {
  if (dim !== 'est') {
    const sc = wsjfScale(cfg), last = sc.values.length - 1;
    return sc.values.map((v, i) => ({ v, label: wsjfLabel(cfg, v), ...(i === last && sc.limit?.[dim] ? { limit: sc.limit[dim] } : {}) }));
  }
  const out = scaleValues(cfg).map((v) => ({ v, label: v }));
  if (cfg.extras?.unsure) out.push({ v: '?', label: EXTRAS.unsure.label, extra: true });
  if (cfg.extras?.big) out.push({ v: '∞', label: EXTRAS.big.label, extra: true });
  return out;
}

export const scaleLabel = (cfg) => {
  const vals = scaleValues(cfg);
  return `${(SCALES[cfg.scale] || SCALES.fib).short} ${vals[0]}–${vals[vals.length - 1]}`;
};

const NUM = { '½': 0.5 };
export const numOf = (v) => (v in NUM ? NUM[v] : /^\d+(\.\d+)?$/.test(String(v)) ? +v : null);
export const isNumericScale = (cfg) => cfg.scale !== 'tshirt';

/** Summe der Schätzungen (nur Zahlen-Skalen). */
export function sumOf(values) {
  let s = 0, n = 0;
  for (const v of values) { const x = numOf(v); if (x !== null) { s += x; n++; } }
  return n ? Math.round(s * 10) / 10 : null;
}

/**
 * Auswertung einer Poker-Runde. Kein Durchschnitt: Der läge oft zwischen den Karten
 * und ließe Ausreißer das Ergebnis verzerren. Stattdessen: häufigster Wert, sonst oberer Median.
 */
export function pokerStats(values, cfg) {
  const scale = scaleValues(cfg);
  const idx = (v) => scale.indexOf(v);
  const cards = values.filter((v) => idx(v) >= 0).sort((a, b) => idx(a) - idx(b));
  const special = { '?': 0, '∞': 0, '☕': 0 };
  values.forEach((v) => { if (v in special) special[v]++; });
  const count = {};
  cards.forEach((v) => { count[v] = (count[v] || 0) + 1; });
  if (!cards.length) return { n: 0, cards, count, special, verdict: values.length ? 'special' : 'none', suggest: special['∞'] ? '∞' : null, outliers: [] };
  const lo = idx(cards[0]), hi = idx(cards[cards.length - 1]);
  const spread = hi - lo;
  const top = Math.max(...Object.values(count));
  const modes = Object.keys(count).filter((v) => count[v] === top);
  const suggest = modes.length === 1 && top > 1 ? modes[0] : cards[Math.floor(cards.length / 2)];
  const verdict = spread === 0 ? 'same' : spread === 1 ? 'close' : 'apart';
  // Ausreißer: höchster und niedrigster Wert – außer, die Mehrheit liegt genau dort.
  const ends = [cards[0], cards[cards.length - 1]];
  // Ausreißer = Extreme in der Minderheit. Ist das Team gespalten (z. B. 3,3,13,13), erklären beide Lager.
  const minority = ends.filter((x) => count[x] < top || top === 1);
  const outliers = verdict === 'apart' ? (minority.length ? minority : ends) : [];
  return { n: cards.length, cards, count, special, lo: cards[0], hi: cards[cards.length - 1], spread, suggest, verdict, outliers };
}

export const VERDICT = {
  same: { t: 'Einig', s: 'Alle haben dieselbe Karte. Übernehmen und weiter.' },
  close: { t: 'Nah beieinander', s: 'Kurz abgleichen, dann den Vorschlag übernehmen.' },
  apart: { t: 'Auseinander', s: 'Ausreißer erklären lassen. Dann Runde wiederholen.' },
  special: { t: 'Keine Zahl', s: 'Nur Sonderkarten. Erst klären, dann neu schätzen.' },
  none: { t: 'Keine Karten', s: 'Niemand hat gewählt.' },
};

/** WSJF = Cost of Delay / Jobgröße. Cost of Delay = Nutzen + Zeitkritikalität + Risiko & Chancen. */
export function wsjfOf(w) {
  const [bv, tc, rr, size] = ['bv', 'tc', 'rr', 'size'].map((k) => numOf(w?.[k]));
  const cod = bv !== null && tc !== null && rr !== null ? bv + tc + rr : null;
  const score = cod !== null && size ? Math.round((cod / size) * 100) / 100 : null;
  return { cod, score };
}

/** WSJF-Rangfolge: höchster Wert zuerst. Unvollständige ans Ende. */
export function wsjfRanking(items) {
  return items.map((it) => ({ it, ...wsjfOf(it.wsjf) }))
    .sort((a, b) => (b.score ?? -1) - (a.score ?? -1) || (b.cod ?? -1) - (a.cod ?? -1) || a.it.order - b.it.order)
    .map((r, i) => ({ ...r, rank: r.score !== null ? i + 1 : null }));
}

/* ---------- Ergebnis-Liste: Reihenfolge und Strich ---------- */

/**
 * Reihenfolge auf der Ergebnis-Seite. Standard: WSJF-Rang bzw. Backlog-Reihenfolge (wie importiert).
 * Hat die Moderation sortiert (rank = Liste von IDs), gilt ihre Reihenfolge; neue Items kommen ans Ende.
 */
export function resultOrder(items, rank, isW) {
  const base = isW ? wsjfRanking(items).map((r) => r.it) : [...items].sort((a, b) => a.order - b.order);
  if (!rank?.length) return base;
  const pos = new Map(rank.map((id, i) => [id, i]));
  const key = new Map(base.map((it, i) => [it.id, pos.has(it.id) ? pos.get(it.id) : rank.length + i]));
  return [...base].sort((a, b) => key.get(a.id) - key.get(b.id));
}

/**
 * Kennzahlen für einen Teil der Ergebnis-Liste (über bzw. unter dem Strich).
 * Zahlen-Skalen: Anzahl und Summe. T-Shirt: nur Anzahl. WSJF: Summe der Jobgrößen. Reife-Check: wie viele bereit.
 */
export function sliceStats(items, cfg, methodId) {
  const isW = methodId === 'wsjf', isD = methodId === 'dor';
  const numeric = isW || (!isD && isNumericScale(cfg));
  const vals = isD ? [] : items.map((i) => (isW ? i.wsjf?.size : i.est) ?? null);
  const nums = vals.map(numOf).filter((x) => x !== null);
  const mats = items.map((i) => maturity(i, cfg.dor).level);
  return {
    n: items.length, isD,
    sum: numeric && nums.length ? Math.round(nums.reduce((a, b) => a + b, 0) * 10) / 10 : null, // ohne eine einzige Zahl kein „Σ 0“
    unit: isW ? 'Größe' : numeric ? 'SP' : '',
    noNum: isD ? 0 : vals.filter((v) => (numeric ? numOf(v) === null : !v || v === '?' || v === '∞')).length,
    ready: mats.filter((l) => l === 'ready').length,
    notReady: items.filter((it, k) => it.state === 'notready' || mats[k] === 'not').length,
  };
}

/** Kurztext zu sliceStats: „7 Items · Σ 34“ plus Warnungen („1 ohne Punkte“). */
export function sliceText(st) {
  const main = [`${st.n} ${st.n === 1 ? 'Item' : 'Items'}`];
  if (st.sum !== null) main.push(`Σ ${st.unit === 'Größe' ? 'Größe ' : ''}${String(st.sum).replace('.', ',')}`);
  if (st.isD) main.push(`${st.ready} bereit`);
  const warns = [];
  if (st.noNum) warns.push(`${st.noNum} ohne ${st.unit === 'SP' ? 'Punkte' : 'Größe'}`);
  if (st.notReady) warns.push(`${st.notReady} nicht bereit`);
  return { main: main.join(' · '), warns };
}

/* ---------- Item-Typen ---------- */

export const EPIC_TYPES = /epic|feature|initiative|capability|enabler|thema|vorhaben/i;
export function typeTone(t) {
  const s = String(t || '').toLowerCase();
  if (/bug|fehler|defect/.test(s)) return 'rose';
  if (/epic|initiative|thema/.test(s)) return 'lilac';
  if (/feature|capability|vorhaben/.test(s)) return 'sand';
  if (/enabler|task|aufgabe|spike|sub/.test(s)) return 'sky';
  return 'mint';
}

/* ---------- Illustrationen ---------- */

const svg = (body) => `<svg viewBox="0 0 160 110" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${body}</svg>`;
const txt = (x, y, t, size = 20) => `<text x="${x}" y="${y}" text-anchor="middle" font-size="${size}" font-weight="800" fill="currentColor" stroke="none" style="font-family:var(--display)">${t}</text>`;
const ART = {
  poker: svg(`
    <g transform="rotate(-14 52 66)"><rect x="30" y="34" width="42" height="60" rx="6" style="fill:var(--sky-note)" stroke="none"/>${txt(51, 72, '3')}</g>
    <g transform="rotate(2 80 60)"><rect x="59" y="26" width="42" height="60" rx="6" style="fill:var(--mint-note)" stroke="none"/>${txt(80, 64, '5')}</g>
    <g transform="rotate(16 110 66)"><rect x="89" y="34" width="42" height="60" rx="6" style="fill:var(--ink)" stroke="none"/>
      <path d="M100 52l20 24M120 52l-20 24" stroke="#fff" stroke-width="1.6" opacity=".35"/><circle cx="110" cy="64" r="4" style="fill:var(--accent)" stroke="none"/></g>
    <path d="M78 14l2-6M86 16l5-4M70 16l-4-4" style="stroke:var(--accent)"/>`),
  bucket: svg(`
    <path d="M14 100h132" opacity=".35"/>
    <g style="fill:var(--sand-note)" stroke="none"><path d="M16 64h34l-4 34H20z"/><path d="M63 58h34l-4 40H67z"/><path d="M110 50h36l-4 48h-28z"/></g>
    <path d="M16 64h34M63 58h34M110 50h36"/>
    <rect x="25" y="40" width="16" height="20" rx="2.5" transform="rotate(-10 33 50)" style="fill:var(--mint-note)" stroke="none"/>
    <rect x="72" y="26" width="16" height="20" rx="2.5" transform="rotate(8 80 36)" style="fill:var(--sky-note)" stroke="none"/>
    <rect x="120" y="14" width="16" height="20" rx="2.5" transform="rotate(-6 128 24)" style="fill:var(--rose-note)" stroke="none"/>
    <path d="M128 8v-3M134 10l2-2" style="stroke:var(--accent)"/>
    ${txt(33, 90, '1', 13)}${txt(80, 88, '3', 13)}${txt(128, 84, '8', 13)}`),
  wsjf: svg(`
    <rect x="20" y="22" width="22" height="26" rx="3" style="fill:var(--mint-note)" stroke="none"/>
    <rect x="46" y="16" width="22" height="32" rx="3" style="fill:var(--sand-note)" stroke="none"/>
    <rect x="72" y="28" width="22" height="20" rx="3" style="fill:var(--lilac-note)" stroke="none"/>
    <path d="M16 58h82"/>
    <rect x="44" y="66" width="26" height="22" rx="3" style="fill:var(--sky-note)" stroke="none"/>
    <path d="M106 58h10"/>
    <path d="M124 82V66M134 82V52M144 82V60" stroke-width="7" style="stroke:var(--ink)"/>
    <path d="M134 40l-3 -6h6z" style="fill:var(--accent);stroke:var(--accent)"/>`),
  dor: svg(`
    <rect x="44" y="16" width="72" height="88" rx="8" style="fill:var(--paper-note)" stroke="none"/>
    <rect x="62" y="10" width="36" height="12" rx="4" style="fill:var(--ink)" stroke="none"/>
    <path d="m56 40 4 4 8-8" style="stroke:var(--ok)" stroke-width="2.6"/><path d="M76 40h28"/>
    <path d="m56 60 4 4 8-8" style="stroke:var(--ok)" stroke-width="2.6"/><path d="M76 60h22"/>
    <path d="M57 77l9 9M66 77l-9 9" style="stroke:var(--accent)" stroke-width="2.6"/><path d="M76 82h26"/>`),
};

/* ---------- Methoden ---------- */

const RULES = (x = {}) => ({
  key: 'rules', type: 'intro', title: 'Regeln', min: 3,
  hint: 'Kurz zuhören. Gleich geht’s los.',
  cue: ['Ziel in einem Satz: Was wollen wir heute wissen?', 'Regeln vorlesen. Fragen klären.'],
  ...x,
});
const CLOSE = (x = {}) => ({
  key: 'close', type: 'close', title: 'Abschluss', min: 4,
  hint: 'Ergebnis anschauen. Wie sicher sind wir?',
  cue: ['Ergebnis zusammenfassen: geschätzt, offen, nicht bereit.', 'Reihenfolge ziehen. Strich setzen: Was nehmen wir uns vor?', 'Offene Fragen: wer klärt was bis wann?', 'Confidence: Wie sicher fühlen wir uns?', 'Ergebnis sichern. Jira bleibt unverändert.'],
  ...x,
});
const BUCKET = (x) => ({ type: 'bucket', dim: 'est', ...x });
const DIM = (id, min) => {
  const d = dimOf(id);
  return BUCKET({
    key: id, dim: id, mode: 'all', title: d.short, min, q: d.q,
    hint: `${d.q} Kleinstes Item in die kleinste Stufe, die anderen im Vergleich.`,
    cue: id === 'size'
      ? ['Aufwand, nicht Dauer. Relativ zueinander.', 'Das kleinste Item bekommt die kleinste Stufe.', 'Liegt schon eine Schätzung vor? Als Anhalt nutzen.']
      : ['Nur diese Spalte. Andere Werte ausblenden.', 'Das kleinste Item zuerst in die kleinste Stufe.', 'Alle dürfen schieben. Dann gemeinsam prüfen.', id === 'bv' ? 'Business Owner und PM haben hier das letzte Wort.' : 'Uneinig? Kurz begründen, dann entscheiden.'],
  });
};

export const METHODS = {
  poker: {
    id: 'poker', name: 'Planning Poker', level: 1, levelLabel: 'Einfach', scope: 'Stories', pace: '≈ 3 min pro Item',
    tagline: 'Alle wählen geheim, alle decken gleichzeitig auf. Wer weit weg liegt, erzählt.',
    about: 'Ein Item nach dem anderen. Erst verstehen, dann wählt jede:r still eine Karte. Gemeinsam aufdecken. Die Ausreißer erklären, dann Runde wiederholen – bis wir nah beieinander sind.',
    rules: ['Erst verstehen, dann schätzen. Fragen vor der ersten Runde.', 'Jede:r wählt geheim. Aufgedeckt wird gemeinsam.', 'Wir schätzen relativ: Größe im Vergleich, nicht Stunden.', 'Ausreißer zuerst: höchste und niedrigste Karte erklären.', 'Nie den Durchschnitt nehmen. Lieber Runde wiederholen.'],
    modTips: ['Items vorher sortieren: das Wichtigste zuerst.', 'Eine Referenz-Story nennen, die alle kennen („Das war eine 3“).', 'Du moderierst, du schätzt nicht – außer du baust mit.', 'Product Owner erklärt und beantwortet Fragen, schätzt aber nicht mit.', 'Nach 3 Runden ohne Einigung: höheren Wert nehmen oder zurückstellen.'],
    steps: [
      RULES({ cue: ['Ziel nennen: Welche Items schätzen wir heute?', 'Referenz-Story nennen, die alle kennen.', 'Regeln vorlesen. Fragen klären.'] }),
      { key: 'poker', type: 'poker', title: 'Schätzen', min: 3, perItem: true,
        hint: 'Item verstehen. Karte wählen. Gemeinsam aufdecken.',
        cue: ['PO stellt das Item vor. Kurz.', 'Reif genug? Sonst zurückstellen.', 'Alle wählen still. Dann aufdecken.', 'Ausreißer erklären lassen. Die Leisen zuerst.', 'Timebox pro Item. Nach 3 Runden entscheiden.'] },
      CLOSE(),
    ],
    art: ART.poker,
  },

  bucket: {
    id: 'bucket', name: 'Bucket System', alias: 'Magic Estimation', level: 2, levelLabel: 'Mittel', scope: 'Viele Items', pace: '≈ 20–100 Items/h',
    tagline: 'Viele Items in kurzer Zeit. Still sortieren, nur über Strittiges reden.',
    about: 'Karten wandern in Eimer: größer, kleiner, gleich? Erst legen wir gemeinsam Anker – das Team sagt wohin, die Moderation legt. Dann bekommt jede:r Karten mit dem eigenen Namen und sortiert sie still ein. Beim Gegenprüfen darf jede:r jede Karte verschieben. Was hin- und herwandert, bekommt ein ⚑ und wird besprochen.',
    rules: ['Wir vergleichen: größer, kleiner oder gleich?', 'Anker: Ihr sagt, wohin – die Moderation legt.', 'Dann legt jede:r still die Karten mit dem eigenen Namen.', 'Danach darf jede:r jede Karte verschieben – still.', 'Was hin- und herwandert, bekommt ein ⚑ und wird besprochen.'],
    modTips: ['Ideal für 20 bis 100+ Items, z. B. vor einem Release oder PI.', 'Anker zuerst: Ein bekanntes, mittleres Item in die Mitte legen.', 'Unklares nach „?“, Riesiges nach „Zu groß“. Nicht erzwingen.', 'Das Ergebnis ist grob. Für den Sprint ggf. per Poker nachschärfen.', 'Nach Wiki Nygard (Bucket System) und Boris Gloger (Magic Estimation).'],
    steps: [
      RULES({ cue: ['Ziel nennen: grobe Größen für viele Items.', 'Regeln vorlesen: Beim Sortieren schweigen wir.', 'Skala zeigen. „?“ und „Zu groß“ erklären.'] }),
      BUCKET({ key: 'anchor', mode: 'anchor', title: 'Anker', min: 5,
        hint: 'Gemeinsam 1–3 bekannte Items legen. Die Moderation übernimmt das Legen. Laut denken erlaubt.',
        hintMod: 'Gemeinsam 1–3 bekannte Items legen. Das Team sagt wohin, du legst. Laut denken erlaubt.',
        cue: ['Ein mittleres, bekanntes Item in die Mitte.', 'Ein kleines und ein großes dazu.', 'Du legst, das Team sagt wohin.'] }),
      BUCKET({ key: 'sort', mode: 'own', title: 'Einsortieren', min: 10,
        hint: 'Karten mit deinem Namen still in die Eimer legen. Vergleich mit den Ankern ⚓.',
        hintMod: 'Alle legen still die Karten mit ihrem Namen. Du darfst jede Karte schieben.',
        cue: ['Auf jeder Karte steht, wer sie legt. Still einsortieren.', 'Unklar? Ab nach „?“. Nicht grübeln.', 'Neue Leute da? Karten neu verteilen.'] }),
      BUCKET({ key: 'check', mode: 'all', title: 'Gegenprüfen', min: 8, flagMoves: true,
        hint: 'Alles anschauen. Was falsch liegt, still verschieben. Ab dem zweiten Verschieben bekommt die Karte ein ⚑.',
        cue: ['Jede:r darf jede Karte schieben. Still.', 'Wandert eine Karte zweimal, bekommt sie ein ⚑.', 'Ein ⚑ setzen geht auch im Detail: „Besprechen“.'] }),
      BUCKET({ key: 'clarify', mode: 'clarify', title: 'Klären', min: 10,
        hint: 'Karten mit ⚑ nacheinander besprechen. Die Moderation legt fest.',
        hintMod: 'Karten mit ⚑ nacheinander auf die Bühne holen, besprechen, festlegen.',
        cue: ['Karten mit ⚑ nacheinander auf die Bühne.', 'Kurz begründen, dann legst du fest.', 'Ganz unklar? In „?“ lassen und nachschärfen.'] }),
      CLOSE(),
    ],
    art: ART.bucket,
  },

  wsjf: {
    id: 'wsjf', name: 'WSJF', alias: 'Weighted Shortest Job First', level: 3, levelLabel: 'Anspruchsvoll', scope: 'Epics & Features', pace: '≈ 45–90 min',
    tagline: 'Was bringt pro Aufwand am meisten – und was kostet uns Warten?',
    about: 'Cost of Delay geteilt durch Jobgröße. Wir schätzen Spalte für Spalte relativ: Nutzen, Zeitkritikalität, Risiko & Chancen, Größe. Das kleinste Item jeder Spalte bekommt die kleinste Stufe. Am Ende steht eine Reihenfolge.',
    rules: ['Eine Spalte nach der anderen – nicht Item für Item.', 'Relativ schätzen: Das kleinste Item bekommt die kleinste Stufe.', 'In jeder Spalte ist die kleinste Stufe besetzt.', 'Cost of Delay = Nutzen + Zeit + Risiko & Chancen.', 'WSJF = Cost of Delay ÷ Größe. Höchster Wert zuerst.'],
    modTips: ['Für Epics, Features und Enabler – nicht für einzelne Stories.', 'Die richtigen Leute holen: Business Owner, PM, Architektur.', 'Größe ist Aufwand, nicht Dauer. Vorhandene Schätzungen helfen.', 'Das Ergebnis ist Diskussionsgrundlage, kein Urteil.', 'Nach SAFe (Scaled Agile Framework).'],
    steps: [
      RULES({ min: 5, cue: ['Ziel nennen: Reihenfolge für Epics/Features.', 'Die vier Spalten kurz erklären.', 'In jeder Spalte die kleinste Stufe besetzen. Relativ!'] }),
      DIM('bv', 10), DIM('tc', 8), DIM('rr', 8), DIM('size', 10),
      { key: 'rank', type: 'rank', title: 'Rangfolge', min: 8,
        hint: 'WSJF = Cost of Delay ÷ Größe. Passt die Reihenfolge?',
        cue: ['Top 3 laut vorlesen. Passt das Bauchgefühl?', 'Überraschungen anschauen, nicht wegdiskutieren.', 'Werte nachjustieren nur mit Begründung.'] },
      CLOSE(),
    ],
    art: ART.wsjf,
  },

  dor: {
    id: 'dor', name: 'Reife-Check', alias: 'Definition of Ready', level: 1, levelLabel: 'Einfach', scope: 'Stories & Epics', pace: '≈ 3 min pro Item',
    tagline: 'Ist das wirklich bereit? Erst prüfen, dann schätzen.',
    about: 'Wir gehen die Items durch und halten sie gegen unsere Definition of Ready. Kriterium für Kriterium: erfüllt, fehlt oder egal. Was fehlt, wird als Notiz festgehalten.',
    rules: ['Ein Item nach dem anderen.', 'Je Kriterium: erfüllt, fehlt oder trifft nicht zu.', 'Was fehlt, wird als Notiz festgehalten.', 'Bereit heißt: alle Pflicht-Kriterien und mindestens 80 % erfüllt.', 'Wir bewerten das Item, nicht die Person, die es geschrieben hat.'],
    modTips: ['Gut vor einem Planning oder Refinement.', 'Product Owner stellt vor, das Team prüft.', 'Nicht bereit ist ein Ergebnis, kein Versagen.', 'Notizen bleiben hier. Ins Ticket übertragt ihr sie selbst.'],
    steps: [
      RULES({ cue: ['Ziel nennen: Welche Items sind bereit?', 'DoR kurz zeigen. Pflicht-Kriterien betonen.'] }),
      { key: 'ready', type: 'poker', noVote: true, title: 'Prüfen', min: 3, perItem: true,
        hint: 'Item verstehen. Kriterien durchgehen. Lücken notieren.',
        cue: ['PO stellt das Item vor.', 'Kriterien laut durchgehen.', 'Was fehlt? Als Notiz: wer klärt es bis wann.', 'Timebox pro Item.'] },
      CLOSE(),
    ],
    art: ART.dor,
  },
};

export const METHOD_ORDER = ['poker', 'bucket', 'wsjf', 'dor'];
export const methodLabel = (m) => (m?.alias && m.id === 'bucket' ? `${m.name} · ${m.alias}` : m?.name || '');

/** Für die Abschluss-Bewertung beim Schätzen: Confidence Vote („Fist of Five“). */
export const CONFIDENCE = [
  [1, 'Bauchweh'],
  [2, 'Wackelig'],
  [3, 'Geht so'],
  [4, 'Ziemlich sicher'],
  [5, 'Felsenfest'],
];

export const ICON_OF = { poker: 'cards', bucket: 'bucket', wsjf: 'scale', dor: 'clipboard' };
