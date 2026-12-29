// Schätzen: Skalen, Methoden (Ablauf, Regeln, Regie-Stichworte), Rechenhilfen.
// Wie die Retro-Formate reine Daten. Eine neue Methode = ein neuer Eintrag in METHODS (+ METHOD_ORDER).
//   step.type: intro · poker (ein Item nach dem anderen) · bucket (Karten in Eimer) · rank (Rangfolge aus den Spalten) · close
//   rank:   view = 'matrix' zeigt über der Tabelle die Matrix (ui/matrix.js)
//   also  = zweiter Name (alias) steht mit auf der Karte: „oder Magic Estimation“
//   dims  = Spalten, die einzeln geschätzt werden (WSJF, Matrix). score = wie ihr Quotient heißt, siehe rankingOf
//   poker:  noVote = nur Reife prüfen, ohne Karten
//   bucket: dim  = was gelegt wird (est = Schätzung, sonst eine Spalte aus dims)
//           mode = wer legt: anchor (Moderation, Team spricht) · own (jede:r die eigenen) · all (alle alles) · clarify (Moderation klärt)
//   hintMod: Hinweis nur für die Moderation, wenn er sich von dem der Teilnehmenden unterscheidet

import { maturity } from './dor.js';

/* ---------- Skalen ---------- */

// Optional je Skala:
//   numeric: false = Werte sind keine Mengen, es gibt keine Summe
//   only    = nur für diese Methoden (ohne Angabe: für alle mit Skala)
//   fixed   = Werte stehen fest, kein Bereich zum Einstellen
//   names   = Namen der Karten
//   fit     = Zählen statt Schätzen: Diese Karte heißt „passt“. Jede andere ist ein Grund zu reden.
//   texts   = ersetzt Texte der Methode (siehe methodFor), cues je Schritt
export const SCALES = {
  fib: { id: 'fib', name: 'Fibonacci', short: 'Fibonacci', values: ['1', '2', '3', '5', '8', '13', '21', '34', '55', '89'], def: [0, 6] },
  mfib: { id: 'mfib', name: 'Fibonacci, modifiziert', short: 'Mod. Fibonacci', values: ['0', '½', '1', '2', '3', '5', '8', '13', '20', '40', '100'], def: [2, 8] },
  tshirt: { id: 'tshirt', name: 'T-Shirt-Größen', short: 'T-Shirt', values: ['XS', 'S', 'M', 'L', 'XL', 'XXL'], def: [0, 4], numeric: false },
  pow2: { id: 'pow2', name: 'Zweierpotenzen', short: 'Zweierpotenzen', values: ['1', '2', '4', '8', '16', '32', '64'], def: [0, 5] },
  // #NoEstimates: keine Punkte. Items klein und ähnlich groß schneiden, dann zählen, was fertig wird (Durchsatz).
  noest: { id: 'noest', name: '#NoEstimates', short: '#NoEstimates', values: ['1', '∞'], def: [0, 1], numeric: false, only: ['poker'], fixed: true,
    names: { 1: 'Passt', '∞': 'Zu groß' }, fit: '1',
    info: 'Keine Punkte. Eine Frage: Ist das Item klein genug? Geplant wird mit der Anzahl der Items, die ihr sonst pro Sprint schafft.',
    texts: {
      about: 'Ein Item nach dem anderen, aber ohne Punkte. Die einzige Frage: Ist es klein genug? Jede:r wählt still: passt, zu groß oder unklar. Gemeinsam aufdecken. Was zu groß ist, schneiden wir. Geplant wird mit der Anzahl der Items, die wir sonst schaffen.',
      rules: ['Erst verstehen, dann wählen. Fragen vor der ersten Runde.', '1 heißt: klein genug. Faustregel: höchstens ein halber Sprint.', '∞ heißt: zu groß. Dann schneiden wir das Item.', 'Uneinig? Wer ∞ gelegt hat, erzählt zuerst.', 'Wir zählen Items, keine Punkte.'],
      modTips: ['Vorher nachsehen: Wie viele Items wurden in den letzten Sprints fertig? Damit plant ihr am Ende.', 'Die Items müssen nicht gleich groß sein, nur ähnlich klein.', 'Teile gleich anlegen: links unter der Liste „+ Item hinzufügen“.', 'Neues Team, noch keine Zahlen? Ein paar Sprints zählen. Bis dahin hilft eine andere Skala.', 'Du moderierst, du wählst nicht mit – außer du baust mit.'],
      stuck: 'Runde 3: Im Zweifel schneiden oder zurückstellen.',
      verb: 'besprochen', doneTitle: 'Besprochen.', estHead: 'Zuschnitt', watch: 'Ich wähle nicht mit', acceptLabel: 'Zuschnitt übernehmen:',
      verdicts: { special: { t: 'Unklar', s: 'Niemand kann es einordnen. Erst klären, dann neu wählen.' } },
      confQ: 'Sind die Items klein genug, können wir damit planen?',
      cutHint: 'Der Strich trennt, was ihr euch vornehmt, vom Rest. Setzt ihn nach so vielen Items, wie ihr sonst pro Sprint schafft.',
      cues: {
        rules: ['Ziel nennen: Welche Items besprechen wir heute?', 'Die Karten erklären: 1 passt, ∞ zu groß, ? unklar.', 'Regeln vorlesen. Fragen klären.'],
        poker: ['PO stellt das Item vor. Unreif? „Nicht bereit“.', 'Alle wählen still. Dann aufdecken.', 'Zu groß? Schneiden, Teile als neue Items anlegen.'],
        close: ['Zusammenfassen: passt, zu groß, offen.', 'Wie viele Items schaffen wir sonst? Dort den Strich setzen.', 'Was ist noch zu schneiden: wer macht es bis wann?'],
      },
    } },
};
export const SCALE_ORDER = ['fib', 'mfib', 'tshirt', 'pow2', 'noest'];
export const scaleFits = (id, method) => !!SCALES[id] && (!SCALES[id].only || SCALES[id].only.includes(method));
export const scalesFor = (method) => SCALE_ORDER.filter((id) => scaleFits(id, method));
/** Skala, die gerade gilt. Passt die gewählte nicht zur Methode (z. B. #NoEstimates im Bucket System): Fibonacci. */
export const scaleOf = (cfg) => (scaleFits(cfg?.scale, cfg?.method) ? SCALES[cfg.scale] : SCALES.fib);
/** Gewählter Bereich der geltenden Skala. */
export const rangeOf = (cfg) => { const sc = scaleOf(cfg); return sc.fixed || sc.id !== cfg.scale || !cfg.range ? sc.def : cfg.range; };

// Sonderkarten. Im Bucket-System werden „?“ und „∞“ zu eigenen Eimern.
// „⚠“ gibt es nur bei der Übergabe: Wer sie spielt, hält das Item für nicht umkehrbar.
// „✕“ gibt es nur beim Wert-Check: Wer sie spielt, würde das Item heute nicht anfangen.
export const EXTRAS = {
  unsure: { v: '?', label: 'Unklar', long: 'Unklar – Fragen offen' },
  big: { v: '∞', label: 'Zu groß', long: 'Zu groß – schneiden' },
  coffee: { v: '☕', label: 'Pause', long: 'Ich brauche eine Pause' },
  oneway: { v: '⚠', label: 'Einbahnstraße', long: 'Einbahnstraße – lässt sich nicht zurückdrehen' },
  drop: { v: '✕', label: 'Lassen', long: 'Lassen – würden wir heute nicht anfangen' },
};
export const EXTRA_KEYS = Object.keys(EXTRAS);
/** Welche Sonderkarten zu einer Methode gehören, in der Reihenfolge der Hand. Methoden mit Karten bringen ihre eigenen mit. */
const baseExtras = (method) => METHODS[method]?.extras || (method === 'bucket' ? ['unsure', 'big'] : ['unsure', 'big', 'coffee']);
/** … ohne die, die schon als Karte auf der Skala stehen („∞“ bei #NoEstimates). */
export const extrasOf = (cfg) => { const vals = scaleValues(cfg); return baseExtras(cfg.method).filter((k) => !vals.includes(EXTRAS[k].v)); };
/** Ist eine Sonderkarte an? „⚠“ und „✕“ sind es auch in Räumen, die die Einstellung noch nicht kennen. */
export const extraOn = (cfg, k) => (k === 'oneway' || k === 'drop' ? cfg?.extras?.[k] !== false : !!cfg?.extras?.[k]);

// Übergabe: Wie viel kann unser Agent hier allein – mit dem, was er heute weiß? Statt Story Points fünf Stufen.
// Bereit ist ein Item nie für sich, sondern nur für einen Empfänger mit seinem Kontext. Deshalb zwei Teile:
//   GUARDS (Leitplanken) gelten für alle Items und werden einmal je Sitzung geprüft: Steht das, wo der Agent liest?
//   BRIEF (Steckbrief) ist je Item: Ziel, Grenzen, Prüfweg, „Frag, wenn …“. Er geht mit in die Übergabe-Liste.
// Höchstens Stufe 2 (Menschen prüfen alles), solange ⚠ liegt, Leitplanken fehlen oder kein Prüfweg da ist.
export const LEVELS = [
  { v: '0', name: 'Selbst', long: 'Wir machen es selbst. Hier zählen Urteil, Beziehung oder Verantwortung.' },
  { v: '1', name: 'Vorschlag', long: 'Der Agent entwirft. Wir entscheiden und bauen.' },
  { v: '2', name: 'Prüfen', long: 'Der Agent baut. Wir prüfen alles, bevor es live geht.' },
  { v: '3', name: 'Stichprobe', long: 'Der Agent baut, die Prüfungen laufen automatisch. Wir schauen in Stichproben.' },
  { v: '4', name: 'Abgeben', long: 'Der Agent macht es allein. Wir erfahren davon und können zurückdrehen.' },
];
/** Höchste Stufe, wenn jemand „⚠“ gespielt hat: Was sich nicht zurückdrehen lässt, prüfen Menschen ganz. */
export const ONEWAY_MAX = '2';
export const levelOf = (v) => LEVELS.find((l) => l.v === v) || null;

/** Leitplanken: gelten für alle Items. Fehlt eine, ist das Aufschreiben die erste Aufgabe – bis dahin höchstens Stufe 2. */
export const GUARDS = [
  { k: 'sec', name: 'Sicherheit', long: 'Was der Agent nie tut: Zugangsdaten, echte Kundendaten, fremde Systeme.' },
  { k: 'checks', name: 'Prüfungen', long: 'Tests oder Prüfskripte laufen automatisch. Er kann sich selbst prüfen.' },
  { k: 'integ', name: 'Integration', long: 'Der Weg ins Produkt ist klar: Branch, Review, wer übernimmt.' },
  { k: 'rights', name: 'Rechte', long: 'Was er allein darf: committen, deployen, löschen?' },
  { k: 'decide', name: 'Entscheidungen', long: 'Konventionen und Geschmack stehen aufgeschrieben, zum Beispiel in einer AGENTS.md.' },
];
/** Steckbrief je Item: das, was einer klassischen Story für einen Agenten fehlt. */
export const BRIEF = [
  { k: 'goal', name: 'Ziel', ph: 'Was soll sich ändern? Woran merken wir es?' },
  { k: 'bounds', name: 'Grenzen', ph: 'Was bleibt unangetastet?' },
  { k: 'check', name: 'Prüfweg', ph: 'Wer oder was prüft das Ergebnis?' },
  { k: 'ask', name: 'Frag, wenn …', ph: '… er das Datenmodell ändern müsste' },
];
/** Ab dieser Stufe prüfen keine Menschen mehr alles – dann braucht es einen Prüfweg. */
export const CHECK_FROM = '3';
export const guardCount = (est) => GUARDS.filter((g) => est?.guard?.[g.k]).length;
export const guardOk = (est) => guardCount(est) === GUARDS.length;
/** Steht das Pflichtfeld im Steckbrief bzw. in der Wette (Übergabe: Prüfweg, Wert-Check: Signal)? */
export const hasCheck = (it, mid = 'handover') => { const k = briefOf(mid)?.need?.k; return !k || !!String(it?.brief?.[k] || '').trim(); };
export const briefCount = (it, mid = 'handover') => (briefOf(mid)?.fields || []).filter((b) => String(it?.brief?.[b.k] || '').trim()).length;
/** Übergabe: Stufe ab 3, aber kein Prüfweg. Wert-Check: eingestuft, aber kein Signal. */
export function needsCheck(it, mid = 'handover') {
  const need = briefOf(mid)?.need;
  return !!need && !!cardOf(mid, it?.est) && +it.est >= +need.from && !hasCheck(it, mid);
}
/** Deckel für den Vorschlag der Übergabe: höchstens Stufe 2, solange Leitplanken oder Prüfweg fehlen. */
export function handoverCap(it, est) {
  const why = [];
  if (!guardOk(est)) why.push('guard');
  if (!hasCheck(it)) why.push('check');
  return why.length ? { max: '2', why } : null;
}

// Wert-Check: Woher wissen wir, dass es gebraucht wird? Statt Story Points fünf Belegstufen.
// Gesagt ist nicht gesehen: Ein Wunsch ist Stufe 1, beobachtetes Verhalten Stufe 2.
// Aus der Stufe folgt der nächste Schritt (next): unter 2 erst lernen, ab 3 bauen. „✕“ heißt lassen.
// Je Item eine kleine Wette (BET): für wen, woran merken wir es, kleinster Versuch, wann schauen wir nach.
export const EVIDENCE = [
  { v: '0', name: 'Vermutung', long: 'Wir glauben, dass es hilft. Gesehen hat es niemand.', next: 'learn' },
  { v: '1', name: 'Gewünscht', long: 'Jemand hat danach gefragt. Ob es das Problem löst, wissen wir nicht.', next: 'learn' },
  { v: '2', name: 'Beobachtet', long: 'Wir haben das Problem bei echten Nutzer:innen gesehen.', next: 'try' },
  { v: '3', name: 'Erprobt', long: 'Ein kleiner Versuch mit echten Nutzer:innen hat es bestätigt.', next: 'build' },
  { v: '4', name: 'Gemessen', long: 'Zahlen aus echter Nutzung zeigen den Wert.', next: 'build' },
];
export const NEXT = {
  learn: { k: 'learn', name: 'Lernen', long: 'Erst herausfinden, ob es gebraucht wird: zuschauen, nachfragen, eine Attrappe zeigen.' },
  try: { k: 'try', name: 'Probieren', long: 'Klein bauen, echten Nutzer:innen geben, das Signal messen.' },
  build: { k: 'build', name: 'Bauen', long: 'Der Bedarf ist belegt. Bauen und weiter messen.' },
  drop: { k: 'drop', name: 'Lassen', long: 'Würden wir heute nicht anfangen. Von der Liste nehmen.' },
};
export const NEXT_ORDER = ['build', 'try', 'learn', 'drop'];
export const BET = [
  { k: 'who', name: 'Für wen', ph: 'Wer hat das Problem? Wo haben wir es gesehen?' },
  { k: 'signal', name: 'Signal', ph: 'Woran merken wir, dass es wirkt? Eine Zahl oder eine Beobachtung.' },
  { k: 'probe', name: 'Kleinster Versuch', ph: 'Was lernen wir in ein paar Tagen, bevor wir groß bauen?' },
  { k: 'when', name: 'Nachschauen', ph: 'Wann und wo? Zum Beispiel im Review in vier Wochen.' },
];

// Einstufen statt Schätzen: Methoden mit benannten Karten (cards) statt Zahlen-Skala – Übergabe und Wert-Check.
// Die Werte sind Ziffern, aber keine Mengen: keine Summe, im Zweifel die vorsichtigere Karte (unterer Median).
// brief = was je Item festgehalten wird; need = welches Feld ab welcher Stufe nicht fehlen darf.
export const cardsOf = (mid) => METHODS[mid]?.cards || null;
export const cardOf = (mid, v) => cardsOf(mid)?.find((c) => c.v === v) || null;
export const briefOf = (mid) => METHODS[mid]?.brief || null;
/** Nächster Schritt beim Wert-Check: aus der Stufe, „✕“ heißt lassen. */
export const nextOf = (mid, v) => (!METHODS[mid]?.next ? null : v === EXTRAS.drop.v ? NEXT.drop : NEXT[cardOf(mid, v)?.next] || null);
/** Welcher Rubrik eine Methode gehört (est = Planen, decide = Ausrichten). */
export const methodKind = (id) => METHODS[id]?.kind || 'est';

/** Name einer Karte der Skala („Passt“, „Zu groß“) – leer bei Skalen ohne Namen und bei Methoden mit Stufen. */
export const scaleName = (cfg, v) => (cardsOf(cfg?.method) ? '' : scaleOf(cfg).names?.[v] || '');
/** Skala zum Zählen statt Schätzen (fit)? Dann die Skala, sonst null. */
export const fitScale = (cfg) => { const sc = cardsOf(cfg?.method) || !USES_SCALE.includes(cfg?.method) ? null : scaleOf(cfg); return sc?.fit ? sc : null; };
/** Methode mit den Texten der gewählten Skala. cfg = Einstellungen des Raums (v.est). */
export function methodFor(cfg, id = cfg?.method) {
  const m = METHODS[id], t = m && fitScale({ ...cfg, method: id })?.texts;
  if (!t) return m;
  return { ...m, ...t, steps: m.steps.map((s) => (t.cues?.[s.key] ? { ...s, cue: t.cues[s.key] } : s)) };
}

/** Ergebnis zum Lesen: „2 · Prüfen“, „2 · Beobachtet“, „✕ · Lassen“, „1 · Passt“ – sonst der Wert. */
export function estText(cfg, v) {
  const c = cardOf(cfg?.method, v);
  if (c) return `${v} · ${c.name}`;
  if (v === EXTRAS.drop.v && METHODS[cfg?.method]?.next) return `${v} · ${EXTRAS.drop.label}`;
  const n = scaleName(cfg, v);
  return n ? `${v} · ${n}` : v ?? '';
}

// WSJF: je Spalte relativ, das kleinste Item bekommt die kleinste Stufe. Zwei Skalen, gleiche Rechnung:
//   safe   = modifizierte Fibonacci-Folge nach SAFe
//   simple = T-Shirt-Größen. Gespeichert und gerechnet wird mit den Zahlen (values), labels sind nur die Anzeige.
//            Die Werte sind die ersten fünf SAFe-Stufen. Weiter spreizen ändert die Rangfolge kaum;
//            weniger Stufen bringen dagegen deutlich mehr Gleichstände.
//   limit  = Hinweis an der größten Stufe, je Spalte
export const WSJF_SCALES = {
  safe: { id: 'safe', name: 'Klassisch', label: 'SAFe 1–20', range: '1–20', values: ['1', '2', '3', '5', '8', '13', '20'], info: 'Skala nach SAFe, fein abgestuft.' },
  simple: { id: 'simple', name: 'Einfach', label: 'T-Shirt XS–XL', range: 'XS–XL', values: ['1', '2', '3', '5', '8'], labels: ['XS', 'S', 'M', 'L', 'XL'],
    limit: Object.fromEntries(['size', 'eff'].map((k) => [k, 'Füllt den ganzen Zeitraum (z. B. PI, Quartal) oder mehr. Später schneiden.'])),
    info: 'Weniger Stufen, gut für den Einstieg. Bei der Jobgröße ist XL die Grenze: füllt euren ganzen Zeitraum, z. B. PI oder Quartal. Nennt ihn zu Beginn.' },
};
export const WSJF_SCALE_ORDER = ['safe', 'simple'];
/** Skala der Spalten: fest an der Methode (dimScale) oder gewählt. Räume von früher haben noch keine Wahl: dann klassisch. */
export const wsjfScale = (cfg) => WSJF_SCALES[METHODS[cfg?.method]?.dimScale || cfg?.wsjfScale] || WSJF_SCALES.safe;
/** Anzeige eines WSJF-Werts: klassisch die Zahl, einfach die T-Shirt-Größe. */
export function wsjfLabel(cfg, v) {
  const sc = wsjfScale(cfg);
  return sc.labels?.[sc.values.indexOf(v)] ?? v;
}
//   Eine Spalte heißt überall gleich: Schritt, Board, Tabelle, Formel, Regeln, Export.
//   head = der Name mit erlaubten Umbrüchen für schmale Tabellenköpfe
//   top  = zählt über dem Bruchstrich, sonst wird dadurch geteilt. role = dasselbe in Worten, im Kopf des Boards
//   low = was in die kleinste Stufe gehört, need = dasselbe kurz, solange sie leer ist
export const WSJF_DIMS = [
  { id: 'bv', name: 'Nutzen', top: true, role: 'zählt zum Cost of Delay', q: 'Wie wertvoll ist das für Nutzer:innen und fürs Geschäft?',
    low: 'Der kleinste Nutzen kommt in die kleinste Stufe.', need: 'Kleinster Nutzen hierher', cue: 'Hier zählt nur der Nutzen. Dringlichkeit und Aufwand kommen in eigenen Schritten dran.', tip: 'Business Owner und PM haben hier das letzte Wort.' },
  { id: 'tc', name: 'Zeitkritikalität', head: 'Zeit\u00ADkritikalität', top: true, role: 'zählt zum Cost of Delay', q: 'Wie dringend ist es? Verliert es an Wert, wenn es später kommt?',
    low: 'Was am ehesten warten kann, kommt in die kleinste Stufe.', need: 'Was am ehesten warten kann, hierher', cue: 'Dringlichkeit, nicht Dauer. Gibt es feste Termine?' },
  { id: 'rr', name: 'Risikoabbau & Chancen', head: 'Risikoabbau &\u00A0Chancen', top: true, role: 'zählt zum Cost of Delay', q: 'Wie stark senkt es Risiken oder macht Neues möglich?',
    low: 'Was hier am wenigsten bringt, kommt in die kleinste Stufe.', need: 'Was hier am wenigsten bringt, hierher', cue: 'Hoch heißt: senkt viel Risiko oder öffnet viele Chancen. Nicht: ist riskant.' },
  { id: 'size', name: 'Jobgröße', head: 'Job\u00ADgröße', role: 'teilt den Cost of Delay', q: 'Wie groß ist der Aufwand im Vergleich?',
    low: 'Das kleinste Item kommt in die kleinste Stufe.', need: 'Kleinstes Item hierher', cue: 'Aufwand, nicht Dauer. Relativ zueinander.', tip: 'Liegt schon eine Schätzung vor? Als Anhalt nutzen.' },
];
/** „Nutzen + Zeitkritikalität + Risikoabbau & Chancen“ */
const COD_SUM = WSJF_DIMS.filter((d) => d.top).map((d) => d.name).join(' + ');
// Matrix: zwei Spalten statt vier. Dringlichkeit steckt in der Frage nach dem Nutzen – das ist Cost of Delay in einem Satz.
export const MATRIX_DIMS = [
  { id: 'val', name: 'Nutzen', top: true, role: 'Achse nach oben', q: 'Was geht verloren, wenn wir es nicht tun?',
    low: 'Wo am wenigsten verloren geht, kommt in die kleinste Stufe.', need: 'Kleinster Nutzen hierher', cue: 'Hier zählt nur der Nutzen, auch was Warten kostet. Der Aufwand kommt im nächsten Schritt.', tip: 'Woran machen wir den Nutzen fest? Ein Beleg zählt mehr als eine laute Stimme.' },
  { id: 'eff', name: 'Aufwand', role: 'Achse nach rechts', q: 'Wie groß ist der Aufwand im Vergleich?',
    low: 'Das kleinste Item kommt in die kleinste Stufe.', need: 'Kleinstes Item hierher', cue: 'Aufwand, nicht Dauer. Der Nutzen spielt hier keine Rolle mehr.', tip: 'Wer baut, hat hier das letzte Wort. Liegt schon eine Schätzung vor? Als Anhalt nutzen.' },
];
// Ecken der Matrix. Nur Beschriftung: Sortiert wird nach Nutzen ÷ Aufwand, nicht nach Ecke.
export const CORNERS = {
  quick: { name: 'Schnelle Erfolge', long: 'Viel Nutzen, wenig Aufwand. Zuerst machen.' },
  big: { name: 'Große Vorhaben', long: 'Viel Nutzen, viel Aufwand. Bewusst planen, wenige zugleich.' },
  fill: { name: 'Füllarbeit', long: 'Wenig Nutzen, wenig Aufwand. Wenn Luft ist.' },
  drain: { name: 'Zeitfresser', long: 'Wenig Nutzen, viel Aufwand. Lassen oder neu denken.' },
};
const ALL_DIMS = [...WSJF_DIMS, ...MATRIX_DIMS];
export const dimOf = (id) => ALL_DIMS.find((d) => d.id === id) || null;
/** Leere Werte für alle Spalten. Am Item heißen sie aus alter Zeit „wsjf“, auch bei der Matrix. */
export const noDims = () => Object.fromEntries(ALL_DIMS.map((d) => [d.id, null]));
/** Spalten einer Methode (WSJF vier, Matrix zwei) – null bei Methoden, die einen Wert je Item schätzen. */
export const dimsOf = (mid) => METHODS[mid]?.dims || null;

export const DEFAULT_CFG = { method: 'poker', scale: 'fib', range: [0, 6], wsjfScale: 'safe', extras: { unsure: true, big: true, coffee: true, oneway: true }, named: true, modVotes: false, timebox: 3 };

/** Werte der Skala im gewählten Bereich. Die Übergabe hat feste Stufen statt einer Skala. */
export function scaleValues(cfg) {
  const cards = cardsOf(cfg.method);
  if (cards) return cards.map((c) => c.v);
  const sc = scaleOf(cfg);
  const [a, b] = rangeOf(cfg);
  return sc.values.slice(Math.max(0, a), Math.min(sc.values.length - 1, b) + 1);
}

/** Karten auf der Hand beim Planning Poker. */
export function deckOf(cfg) {
  const d = scaleValues(cfg);
  for (const k of extrasOf(cardsOf(cfg.method) ? cfg : { ...cfg, method: 'poker' })) if (extraOn(cfg, k)) d.push(EXTRAS[k].v);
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
  const vals = scaleValues(cfg), graded = cardsOf(cfg.method);
  if (!graded && scaleOf(cfg).fixed) return scaleOf(cfg).short;
  return `${graded ? METHODS[cfg.method].cardsLabel || 'Stufen' : scaleOf(cfg).short} ${vals[0]}–${vals[vals.length - 1]}`;
};

const NUM = { '½': 0.5 };
export const numOf = (v) => (v in NUM ? NUM[v] : /^\d+(\.\d+)?$/.test(String(v)) ? +v : null);
/** Lassen sich die Werte addieren? Stufen (Übergabe, Wert-Check) sind Zahlen, aber keine Mengen. */
export const isNumericScale = (cfg) => scaleOf(cfg).numeric !== false && !cardsOf(cfg.method);
/** Summe der Schätzungen (nur Zahlen-Skalen). */
export function sumOf(values) {
  let s = 0, n = 0;
  for (const v of values) { const x = numOf(v); if (x !== null) { s += x; n++; } }
  return n ? Math.round(s * 10) / 10 : null;
}

/**
 * Auswertung einer Poker-Runde. Kein Durchschnitt: Der läge oft zwischen den Karten
 * und ließe Ausreißer das Ergebnis verzerren. Stattdessen: häufigster Wert, sonst oberer Median.
 * Methoden mit Stufen (Übergabe, Wert-Check): Im Zweifel die vorsichtigere Stufe, also der untere Median.
 * Übergabe: Hat jemand „⚠“ gespielt, höchstens Stufe 2. cap (handoverCap) deckelt zusätzlich; uncapped ist der Vorschlag ohne Deckel.
 * Zählen statt Schätzen (fit): Schon eine abweichende Karte heißt reden. Sagen alle „zu groß“, heißt das Urteil „schneiden“.
 * Wert-Check: Hat jemand „✕“ gespielt, heißt das Ergebnis „Lassen?“ – erst reden. Nur „✕“ auf dem Tisch: Vorschlag ✕.
 */
export function pokerStats(values, cfg, cap = null) {
  const scale = scaleValues(cfg);
  const idx = (v) => scale.indexOf(v);
  const cards = values.filter((v) => idx(v) >= 0).sort((a, b) => idx(a) - idx(b));
  const special = { '?': 0, '∞': 0, '☕': 0, '⚠': 0, '✕': 0 };
  values.forEach((v) => { if (v in special) special[v]++; });
  const count = {};
  cards.forEach((v) => { count[v] = (count[v] || 0) + 1; });
  const careful = !!cardsOf(cfg.method);
  if (!cards.length) return { n: 0, cards, count, special, verdict: !values.length ? 'none' : special['✕'] ? 'drop' : 'special', suggest: special['∞'] ? '∞' : special['✕'] ? '✕' : null, outliers: [], careful };
  const lo = idx(cards[0]), hi = idx(cards[cards.length - 1]);
  const spread = hi - lo;
  const top = Math.max(...Object.values(count));
  const modes = Object.keys(count).filter((v) => count[v] === top);
  let suggest = modes.length === 1 && top > 1 ? modes[0] : cards[careful ? Math.ceil(cards.length / 2) - 1 : Math.floor(cards.length / 2)];
  const uncapped = suggest;
  if (careful && special['⚠'] && idx(suggest) > idx(ONEWAY_MAX)) suggest = ONEWAY_MAX;
  if (careful && cap?.max && idx(suggest) > idx(cap.max)) suggest = cap.max;
  let verdict = spread === 0 ? 'same' : spread === 1 ? 'close' : 'apart';
  const fit = fitScale(cfg)?.fit;
  if (fit) verdict = spread ? 'unlike' : cards[0] === fit ? 'same' : 'split';
  if (careful && special['⚠'] && verdict !== 'apart') verdict = 'oneway'; // nicht „Einig“, solange jemand ⚠ sagt
  else if (careful && special['✕'] && verdict !== 'apart') verdict = 'drop'; // nicht „Einig“, solange jemand lassen will
  else if (careful && verdict !== 'apart' && suggest !== uncapped) verdict = 'capped'; // einig über 2, aber Leitplanken oder Prüfweg fehlen
  // Ausreißer: höchster und niedrigster Wert – außer, die Mehrheit liegt genau dort.
  const ends = [cards[0], cards[cards.length - 1]];
  // Ausreißer = Extreme in der Minderheit. Ist das Team gespalten (z. B. 3,3,13,13), erklären beide Lager.
  const minority = ends.filter((x) => count[x] < top || top === 1);
  const outliers = ['apart', 'unlike'].includes(verdict) ? (minority.length ? minority : ends) : [];
  return { n: cards.length, cards, count, special, lo: cards[0], hi: cards[cards.length - 1], spread, suggest, uncapped, verdict, outliers, careful };
}

export const VERDICT = {
  same: { t: 'Einig', s: 'Alle haben dieselbe Karte. Übernehmen und weiter.' },
  close: { t: 'Nah beieinander', s: 'Kurz abgleichen, dann den Vorschlag übernehmen.' },
  apart: { t: 'Auseinander', s: 'Ausreißer erklären lassen. Dann Runde wiederholen.' },
  unlike: { t: 'Uneinig', s: 'Wer ∞ gelegt hat, erzählt zuerst. Dann schneiden – oder Runde wiederholen.' },
  split: { t: 'Zu groß', s: 'Alle sagen: zu groß. Jetzt schneiden und die Teile als neue Items anlegen. Dann ∞ übernehmen.' },
  special: { t: 'Keine Zahl', s: 'Nur Sonderkarten. Erst klären, dann neu schätzen.' },
  oneway: { t: 'Einbahnstraße?', s: 'Wer ⚠ gespielt hat, erzählt zuerst. Dann entscheiden: höchstens Stufe 2 – oder Runde wiederholen.' },
  capped: { t: 'Gedeckelt', s: 'Mehr ginge, aber etwas fehlt. Erst nachliefern – oder bewusst höher übernehmen.' },
  drop: { t: 'Lassen?', s: 'Wer ✕ gespielt hat, erzählt zuerst. Dann entscheiden: lassen – oder eine Stufe übernehmen.' },
  none: { t: 'Keine Karten', s: 'Niemand hat gewählt.' },
};

/**
 * Quotient aus den Spalten der Methode: Summe über dem Bruchstrich (top) ÷ Größe. Nie von Hand gesetzt.
 * WSJF: Cost of Delay (drei Spalten) ÷ Jobgröße. Matrix: Nutzen ÷ Aufwand. Fehlt ein Wert, gibt es keinen.
 */
export function scoreOf(mid, w) {
  const dims = dimsOf(mid) || [], add = (list) => list.reduce((a, d) => { const x = numOf(w?.[d.id]); return a === null || x === null ? null : a + x; }, 0);
  const top = add(dims.filter((d) => d.top)), size = add(dims.filter((d) => !d.top));
  return { top, score: top !== null && size ? Math.round((top / size) * 100) / 100 : null };
}

/** Rangfolge: höchster Quotient zuerst, bei Gleichstand mehr Nutzen zuerst. Unvollständige ans Ende. */
export function rankingOf(items, mid) {
  return items.map((it) => ({ it, ...scoreOf(mid, it.wsjf) }))
    .sort((a, b) => (b.score ?? -1) - (a.score ?? -1) || (b.top ?? -1) - (a.top ?? -1) || a.it.order - b.it.order)
    .map((r, i) => ({ ...r, rank: r.score !== null ? i + 1 : null }));
}

/* ---------- Ergebnis-Liste: Reihenfolge und Strich ---------- */

/**
 * Reihenfolge auf der Ergebnis-Seite. Standard: Rangfolge aus den Spalten (WSJF, Matrix) bzw. Backlog-Reihenfolge (wie importiert).
 * Hat die Moderation sortiert (rank = Liste von IDs), gilt ihre Reihenfolge; neue Items kommen ans Ende.
 */
export function resultOrder(items, rank, mid) {
  const base = dimsOf(mid) ? rankingOf(items, mid).map((r) => r.it) : [...items].sort((a, b) => a.order - b.order);
  if (!rank?.length) return base;
  const pos = new Map(rank.map((id, i) => [id, i]));
  const key = new Map(base.map((it, i) => [it.id, pos.has(it.id) ? pos.get(it.id) : rank.length + i]));
  return [...base].sort((a, b) => key.get(a.id) - key.get(b.id));
}

/**
 * Kennzahlen für einen Teil der Ergebnis-Liste (über bzw. unter dem Strich).
 * Zahlen-Skalen: Anzahl und Summe. T-Shirt: nur Anzahl. WSJF und Matrix: Summe der Größen. Reife-Check: wie viele bereit.
 * #NoEstimates: keine Summe – wie viele passen, wie viele zu groß sind.
 * Übergabe: keine Summe – wie viele an Agenten gehen, mit ⚠ und ohne Prüfweg. Eine Summe aus Gewichten täuschte
 * Genauigkeit vor und übersähe den größten Aufwand: Kontext nachliefern.
 * Wert-Check: keine Summe – wie viele belegt sind (ab Stufe 2), was erst gelernt werden muss, was gelassen wird.
 */
export function sliceStats(items, cfg, methodId) {
  const size = dimsOf(methodId)?.find((d) => !d.top), isD = methodId === 'dor', isH = methodId === 'handover', isV = methodId === 'value';
  const graded = !!cardsOf(methodId);
  const fit = fitScale({ ...cfg, method: methodId })?.fit || null;
  const numeric = !!size || (!isD && !graded && isNumericScale(cfg));
  const vals = isD ? [] : items.map((i) => (size ? i.wsjf?.[size.id] : i.est) ?? null);
  const nums = vals.map(numOf).filter((x) => x !== null);
  const mats = items.map((i) => maturity(i, cfg.dor).level);
  const card = (v) => cardOf(methodId, v);
  return {
    n: items.length, isD, isH, isV, isFit: !!fit,
    fits: fit ? vals.filter((v) => v === fit).length : 0,
    tooBig: fit ? vals.filter((v) => v === EXTRAS.big.v).length : 0,
    // ohne eine einzige Zahl kein „Σ 0“
    sum: numeric && nums.length ? Math.round(nums.reduce((a, b) => a + b, 0) * 10) / 10 : null,
    unit: size ? size.name : graded ? 'Stufe' : numeric ? 'SP' : '',
    agents: isH ? items.filter((i) => card(i.est) && i.est !== '0').length : 0,
    oneway: isH ? items.filter((i) => i.oneway && card(i.est)).length : 0,
    backed: isV ? items.filter((i) => card(i.est) && +i.est >= 2).length : 0,
    learn: isV ? items.filter((i) => card(i.est)?.next === 'learn').length : 0,
    drop: isV ? items.filter((i) => i.est === EXTRAS.drop.v).length : 0,
    noCheck: graded ? items.filter((i) => needsCheck(i, methodId)).length : 0,
    miss: briefOf(methodId)?.need?.miss || '',
    noNum: isD ? 0 : fit ? vals.filter((v) => !v || v === '?').length : vals.filter((v) => (graded ? !card(v) && !(isV && v === EXTRAS.drop.v) : numeric ? numOf(v) === null : !v || v === '?' || v === '∞')).length,
    ready: mats.filter((l) => l === 'ready').length,
    notReady: items.filter((it, k) => it.state === 'notready' || mats[k] === 'not').length,
    nrLabel: METHODS[methodId]?.notReady || 'nicht bereit',
  };
}

/** Kurztext zu sliceStats: „7 Items · Σ 34“ plus Warnungen („1 ohne Punkte“). */
export function sliceText(st) {
  const main = [`${st.n} ${st.n === 1 ? 'Item' : 'Items'}`];
  if (st.sum !== null) main.push(`Σ ${st.unit === 'SP' || !st.unit ? '' : `${st.unit} `}${String(st.sum).replace('.', ',')}`);
  if (st.isD) main.push(`${st.ready} bereit`);
  if (st.isH) main.push(`${st.agents} an Agenten`);
  if (st.isV) main.push(`${st.backed} belegt`);
  if (st.isFit) main.push(`${st.fits} ${st.fits === 1 ? 'passt' : 'passen'}`);
  const warns = [];
  if (st.tooBig) warns.push(`${st.tooBig} zu groß`);
  if (st.oneway) warns.push(`${st.oneway} ⚠ Einbahnstraße`);
  if (st.learn) warns.push(`${st.learn} erst lernen`);
  if (st.drop) warns.push(`${st.drop} ✕ Lassen`);
  if (st.noCheck) warns.push(`${st.noCheck} ${st.miss}`);
  if (st.noNum) warns.push(st.isFit ? `${st.noNum} offen` : `${st.noNum} ohne ${st.unit === 'SP' ? 'Punkte' : st.unit || 'Größe'}`);
  if (st.notReady) warns.push(`${st.notReady} ${st.nrLabel}`);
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
  // Zwei Achsen, vier Karten. Oben links liegt, was sich zuerst lohnt.
  matrix: svg(`
    <path d="M34 12v84h100"/><path d="M29 18l5-7 5 7M128 91l7 5-7 5"/>
    <path d="M84 16v76M38 54h92" opacity=".3"/>
    <rect x="46" y="20" width="24" height="26" rx="3" transform="rotate(-6 58 33)" style="fill:var(--mint-note)" stroke="none"/>
    <rect x="98" y="22" width="24" height="26" rx="3" transform="rotate(5 110 35)" style="fill:var(--sand-note)" stroke="none"/>
    <rect x="48" y="62" width="24" height="26" rx="3" transform="rotate(4 60 75)" style="fill:var(--sky-note)" stroke="none"/>
    <rect x="96" y="61" width="24" height="26" rx="3" transform="rotate(-4 108 74)" style="fill:var(--rose-note)" stroke="none"/>
    ${txt(58, 38, '1', 14)}
    <path d="M52 12l-3-5M60 10V4M68 12l3-5" style="stroke:var(--accent)"/>`),
  dor: svg(`
    <rect x="44" y="16" width="72" height="88" rx="8" style="fill:var(--paper-note)" stroke="none"/>
    <rect x="62" y="10" width="36" height="12" rx="4" style="fill:var(--ink)" stroke="none"/>
    <path d="m56 40 4 4 8-8" style="stroke:var(--ok)" stroke-width="2.6"/><path d="M76 40h28"/>
    <path d="m56 60 4 4 8-8" style="stroke:var(--ok)" stroke-width="2.6"/><path d="M76 60h22"/>
    <path d="M57 77l9 9M66 77l-9 9" style="stroke:var(--accent)" stroke-width="2.6"/><path d="M76 82h26"/>`),
  // Ein Mensch reicht einem Agenten eine Karte: Stufe 2.
  handover: svg(`
    <circle cx="32" cy="42" r="11" style="fill:var(--sand-note)" stroke="none"/>
    <path d="M12 96c0-15 9-26 20-26s20 11 20 26z" style="fill:var(--sand-note)" stroke="none"/>
    <rect x="109" y="32" width="34" height="28" rx="8" style="fill:var(--ink)" stroke="none"/>
    <circle cx="120" cy="46" r="3" style="fill:var(--mint-note)" stroke="none"/><circle cx="132" cy="46" r="3" style="fill:var(--mint-note)" stroke="none"/>
    <path d="M126 32v-8"/><circle cx="126" cy="21" r="3" style="fill:var(--accent);stroke:var(--accent)"/>
    <path d="M107 96c0-15 8-26 19-26s19 11 19 26z" style="fill:var(--ink)" stroke="none"/>
    <g transform="rotate(-8 80 62)"><rect x="64" y="40" width="32" height="44" rx="5" style="fill:var(--mint-note)" stroke="none"/>${txt(80, 69, '2')}</g>
    <path d="M58 26c12-9 32-9 44 0" style="stroke:var(--accent)"/><path d="M96 21l6 5-7 3" style="stroke:var(--accent)"/>`),
  // Gesagt ist nicht gesehen: links die Sprechblase, rechts das Auge, dazwischen die Karte: Stufe 2, beobachtet.
  value: svg(`
    <path d="M14 22a8 8 0 0 1 8-8h34a8 8 0 0 1 8 8v14a8 8 0 0 1-8 8H33l-10 9v-9a9 9 0 0 1-9-8z" style="fill:var(--lilac-note)" stroke="none"/>
    <circle cx="29" cy="29" r="2.4" style="fill:var(--ink)" stroke="none"/><circle cx="39" cy="29" r="2.4" style="fill:var(--ink)" stroke="none"/><circle cx="49" cy="29" r="2.4" style="fill:var(--ink)" stroke="none"/>
    <circle cx="32" cy="72" r="10" style="fill:var(--sand-note)" stroke="none"/>
    <path d="M13 106c0-14 8-23 19-23s19 9 19 23z" style="fill:var(--sand-note)" stroke="none"/>
    <path d="M98 38c8-11 17-15 26-15s18 4 26 15c-8 11-17 15-26 15s-18-4-26-15z" style="fill:var(--paper-note)"/>
    <circle cx="124" cy="38" r="7" style="fill:var(--ink)" stroke="none"/><circle cx="126.5" cy="35.5" r="2" style="fill:var(--paper-note)" stroke="none"/>
    <path d="M116 60c-3 7-8 11-14 13" style="stroke:var(--accent)"/><path d="M101 68l1 6 6-1" style="stroke:var(--accent)"/>
    <g transform="rotate(8 84 82)"><rect x="68" y="60" width="32" height="44" rx="5" style="fill:var(--mint-note)" stroke="none"/>${txt(84, 89, '2')}</g>`),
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
  cue: ['Zusammenfassen: geschätzt, offen, nicht bereit.', 'Reihenfolge ziehen. Strich setzen: Was nehmen wir uns vor?', 'Offene Fragen: wer klärt was bis wann?'],
  ...x,
});
const BUCKET = (x) => ({ type: 'bucket', dim: 'est', ...x });
const DIM = (id, min) => {
  const d = dimOf(id);
  return BUCKET({
    key: id, dim: id, mode: 'all', title: d.name, min, q: d.q,
    hint: `${d.q} ${d.low}`,
    cue: [d.cue,
      'Zum Einstieg gern ein bekanntes Item gemeinsam legen. Dann still: Jede:r legt, was er oder sie gut kennt.',
      'Bleibt etwas liegen? Vorlesen und gemeinsam legen.',
      'Dann die Karten mit ⚑: Wer sie gesetzt hat, begründet. Ergebnis als Notiz, dann „Besprochen“.',
      ...(d.tip ? [d.tip] : [])],
  });
};

/** Methoden, die eine Skala aus SCALES nutzen. */
const USES_SCALE = ['poker', 'bucket'];

export const METHODS = {
  poker: {
    id: 'poker', name: 'Planning Poker', level: 1, levelLabel: 'Einfach', scope: 'Stories', pace: '≈ 3 min pro Item',
    tagline: 'Alle wählen geheim, alle decken gleichzeitig auf. Wer weit weg liegt, erzählt.',
    about: 'Ein Item nach dem anderen. Erst verstehen, dann wählt jede:r still eine Karte. Gemeinsam aufdecken. Die Ausreißer erklären, dann Runde wiederholen – bis wir nah beieinander sind.',
    rules: ['Erst verstehen, dann schätzen. Fragen vor der ersten Runde.', 'Jede:r wählt geheim. Aufgedeckt wird gemeinsam.', 'Wir schätzen relativ: Größe im Vergleich, nicht Stunden.', 'Ausreißer zuerst: höchste und niedrigste Karte erklären.', 'Nie den Durchschnitt nehmen. Lieber Runde wiederholen.'],
    modTips: ['Items vorher sortieren: das Wichtigste zuerst.', 'Eine Referenz-Story nennen, die alle kennen („Das war eine 3“).', 'Du moderierst, du schätzt nicht – außer du baust mit.', 'Product Owner erklärt und beantwortet Fragen, schätzt aber nicht mit.', 'Nach 3 Runden ohne Einigung: höheren Wert nehmen oder zurückstellen.'],
    stuck: 'Runde 3: Höheren Wert nehmen oder zurückstellen.',
    steps: [
      RULES({ cue: ['Ziel nennen: Welche Items schätzen wir heute?', 'Referenz-Story nennen, die alle kennen.', 'Regeln vorlesen. Fragen klären.'] }),
      { key: 'poker', type: 'poker', title: 'Schätzen', min: 3, perItem: true,
        hint: 'Item verstehen. Karte wählen. Gemeinsam aufdecken.',
        cue: ['PO stellt das Item vor. Unreif? „Nicht bereit“.', 'Alle wählen still. Dann aufdecken.', 'Ausreißer erklären lassen. Die Leisen zuerst.'] },
      CLOSE(),
    ],
    art: ART.poker,
  },

  bucket: {
    id: 'bucket', name: 'Bucket System', alias: 'Magic Estimation', also: true, level: 2, levelLabel: 'Mittel', scope: 'Viele Items', pace: '≈ 20–100 Items/h',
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
        cue: ['Jede:r darf jede Karte schieben. Still.', 'Wandert eine Karte zweimal, bekommt sie ein ⚑.', 'Uneinig? Karte anklicken, „Besprechen“. Der Name steht dann an der Karte.'] }),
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
    dims: WSJF_DIMS, score: { name: 'WSJF', sum: 'Cost of Delay', rank: 'WSJF-Rang', by: 'nach WSJF', done: 'mit WSJF' },
    tagline: 'Was bringt pro Aufwand am meisten – und was kostet uns Warten?',
    about: 'Cost of Delay geteilt durch Jobgröße. Cost of Delay heißt: Was kostet uns Warten? Er ist die Summe aus Nutzen, Zeitkritikalität sowie Risikoabbau & Chancen. Diese drei und die Jobgröße schätzen wir Spalte für Spalte, relativ zueinander. Den Rest rechnet Pinnwandel.',
    rules: ['Eine Spalte nach der anderen – nicht Item für Item.', 'Relativ schätzen: In jeder Spalte liegt mindestens ein Item auf der kleinsten Stufe.', 'Erst legt jede:r still, was er oder sie gut kennt. Den Rest und alles mit ⚑ besprechen wir gemeinsam.', 'Verschieben geht jederzeit, wenn wir uns einig sind.', `Cost of Delay = ${COD_SUM}.`, 'WSJF = Cost of Delay ÷ Jobgröße. Höchster Wert zuerst.'],
    modTips: ['Für Epics, Features und Enabler – nicht für einzelne Stories.', 'Die richtigen Leute holen: Business Owner, PM, Architektur.', 'Mehrere Teams dabei? Klärt zu Beginn kurz, wer für welches Team spricht.', 'Größe ist Aufwand, nicht Dauer. Vorhandene Schätzungen helfen.', 'Das Ergebnis ist Diskussionsgrundlage, kein Urteil.', 'Nach SAFe (Scaled Agile Framework).'],
    steps: [
      RULES({ min: 5, cue: ['Ziel nennen: Reihenfolge für Epics/Features.', 'Die vier Spalten kurz erklären: drei ergeben den Cost of Delay, die vierte teilt ihn.', 'Zeigen: Karte anklicken. Beschreibung zum Nachlesen, Reife bei Zweifeln, Notizen fürs Ergebnis, ⚑ zum Besprechen.'] }),
      DIM('bv', 10), DIM('tc', 8), DIM('rr', 8), DIM('size', 10),
      { key: 'rank', type: 'rank', title: 'Rangfolge', min: 8,
        hint: 'WSJF = Cost of Delay ÷ Jobgröße. Passt die Reihenfolge?',
        cue: ['Top 3 laut vorlesen. Passt das Bauchgefühl?', 'Überraschungen anschauen, nicht wegdiskutieren.', 'Werte nachjustieren nur mit Begründung. Cost of Delay und WSJF rechnen mit.', 'Braucht ein Epic andere Teams? Können alle Beteiligten jetzt damit anfangen?', 'Wartet ein wichtiges Epic auf Vorarbeit? Ziehen wir sie vor?'] },
      CLOSE({ cue: ['Zusammenfassen: geschätzt, offen, nicht bereit.', 'Reihenfolge ziehen. Strich setzen: Was nehmen wir uns vor?',
        'Ein Team kann noch nicht? Was müsste vorher fertig sein? Sonst rückt das Epic nach unten.',
        'Rutscht ein Epic unter den Strich: Wer gewinnt dadurch Zeit? Welchem Epic hilft das?',
        'Vor der Abstimmung: Trägt jedes beteiligte Team, was über dem Strich steht?', 'Offene Fragen: wer klärt was bis wann?'] }),
    ],
    art: ART.wsjf,
  },

  // Nutzen gegen Aufwand. Geschätzt wird Spalte für Spalte wie bei WSJF, damit beide Urteile unabhängig bleiben.
  // Die Matrix ist nur Ansicht (view), gelegt wird dort nichts.
  matrix: {
    id: 'matrix', name: 'Aufwand-Nutzen-Matrix', alias: 'Value vs. Effort', also: true, level: 2, levelLabel: 'Mittel', scope: 'Epics & Features', pace: '≈ 20–40 min', fresh: true,
    dims: MATRIX_DIMS, dimScale: 'simple',
    dimInfo: 'Fünf Stufen für beide Achsen. Beim Aufwand ist XL die Grenze: füllt euren ganzen Zeitraum, z. B. PI oder Quartal. Nennt ihn zu Beginn.',
    score: { name: 'Nutzen ÷ Aufwand', rank: 'Matrix-Rang', by: 'nach Nutzen ÷ Aufwand', done: 'in der Matrix' },
    tagline: 'Was lohnt sich zuerst? Zwei Fragen, ein Bild.',
    about: 'Erst schätzen wir den Nutzen, dann den Aufwand, jeweils relativ zueinander. Danach zeigt die Matrix, was wo liegt: oben links die schnellen Erfolge, unten rechts die Zeitfresser. Pinnwandel schlägt daraus eine Reihenfolge vor.',
    rules: ['Eine Frage nach der anderen: erst Nutzen, dann Aufwand.', 'Nutzen heißt: Was geht verloren, wenn wir es nicht tun?', 'Relativ schätzen: In jeder Spalte liegt mindestens ein Item auf der kleinsten Stufe.', 'Erst legt jede:r still, was er oder sie gut kennt. Den Rest und alles mit ⚑ besprechen wir gemeinsam.', 'Die Matrix ist ein Vorschlag. Entscheiden tun wir.'],
    modTips: ['Gut, wenn WSJF zu lang und eine reine Größe zu wenig ist.', 'Product Owner und Leute, die bauen, gehören beide an den Tisch.', 'Klärt zu Beginn, woran ihr den Nutzen festmacht: Umsatz, Zufriedenheit, Risiko?', 'Abhängigkeiten zeigt die Matrix nicht. Fragt danach.', 'Zählen Fristen und Risiken einzeln? Dann passt WSJF besser.'],
    steps: [
      RULES({ cue: ['Ziel nennen: Was gehen wir zuerst an?', 'Klären: Woran machen wir den Nutzen fest?', 'Regeln vorlesen. Zeigen: Karte anklicken für Details, Notizen und ⚑.'] }),
      DIM('val', 10), DIM('eff', 8),
      { key: 'rank', type: 'rank', view: 'matrix', title: 'Matrix', min: 6,
        hint: 'Oben links lohnt sich zuerst. Passt das Bild?',
        cue: ['Die Ecken durchgehen: Was überrascht?', 'Kleines steht vor einem großen Vorhaben? Die Rechnung belohnt wenig Aufwand. Umsortieren geht im Abschluss.', 'Werte nachjustieren nur mit Begründung.', 'Wartet etwas auf Vorarbeit? Das zeigt die Matrix nicht.'] },
      CLOSE({ cue: ['Zusammenfassen: Was machen wir zuerst, was lassen wir?', 'Reihenfolge ziehen. Große Vorhaben bewusst einplanen.', 'Strich setzen: Was nehmen wir uns vor?', 'Offene Fragen: wer klärt was bis wann?'] }),
    ],
    art: ART.matrix,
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
        cue: ['PO stellt das Item vor.', 'Kriterien laut durchgehen.', 'Was fehlt? Als Notiz: wer klärt es bis wann.'] },
      CLOSE(),
    ],
    art: ART.dor,
  },

  // Rubrik „Ausrichten“ (kind: 'decide'). Mechanik wie Planning Poker, Karten mit Namen (cards) statt Skala.
  // Eigene Texte: notReady (+ Title), unsure (Zusatz zu „?“), verb, confQ, cutUp, cutHint. brief = Feldsatz je Item.

  // Nicht „Wie groß?“, sondern „Wie viel trauen wir einem Agenten zu?“. Karten: LEVELS, dazu Leitplanken (GUARDS) und Steckbrief (BRIEF).
  handover: {
    id: 'handover', kind: 'decide', name: 'Agenten-Übergabe', alias: 'Was geben wir an Agenten ab?', level: 2, levelLabel: 'Mittel', scope: 'Stories & Epics', pace: '≈ 4 min pro Item', fresh: true,
    cards: LEVELS, cardsLabel: 'Stufen', extras: ['unsure', 'oneway', 'coffee'],
    special: { k: 'oneway', long: `Lässt sich nicht zurückdrehen. Dann höchstens Stufe ${ONEWAY_MAX}.` },
    brief: { name: 'Steckbrief', fields: BRIEF, icon: 'hand', need: { k: 'check', from: CHECK_FROM, miss: 'ohne Prüfweg' },
      foot: `Geht mit in die Übergabe-Liste. Ab Stufe ${CHECK_FROM} braucht es einen Prüfweg.` },
    tagline: 'Was geben wir an Agenten ab – und was behalten wir bewusst?',
    about: 'Nicht „Wie groß ist das?“, sondern „Wie viel kann unser Agent hier allein – mit dem, was er heute weiß?“. Zuerst prüft das Team einmal die Leitplanken, die für alle Items gelten. Dann Item für Item: Jede:r wählt geheim eine Stufe, von 0 (machen wir selbst) bis 4 (der Agent macht es allein). Gemeinsam aufdecken, Ausreißer zuerst. Ein kurzer Steckbrief hält fest, was der Agent mitbekommt: Ziel, Grenzen, Prüfweg und wann er fragen soll.',
    rules: ['Erst die Absicht: Was soll sich ändern, woran merken wir es?', 'Wir stufen für unseren Agenten ein, mit dem, was er heute weiß.', 'Ausreißer zuerst: Umkehrbar? Prüfbar? Kontext lesbar? Urteil nötig?', 'Höchstens Stufe 2, solange ⚠ liegt, Leitplanken fehlen oder kein Prüfweg da ist.', 'Steckbrief füllen. Fehlt Kontext: zurückstellen und nachliefern.'],
    modTips: ['Für Teams, die mit Coding-Agenten arbeiten oder damit anfangen.', 'Wer baut und prüft, stuft ein. Product Owner erklärt die Absicht.', 'Verschiedene Karten sind der Wert dieser Runde: Dort liegen Vertrauen, Risiko und fehlendes Wissen.', 'Fehlen Leitplanken, ist Aufschreiben die erste Aufgabe – nicht Abgeben.', 'Nach ein paar Wochen in der Retro: Wo zu viel, wo zu wenig abgegeben? Was mussten wir zweimal erklären?'],
    stuck: 'Runde 3: Vorsichtigere Stufe nehmen oder Kontext nachliefern.',
    acceptLabel: 'Stufe übernehmen:',
    notReady: 'Kontext fehlt',
    notReadyTitle: 'Dem Agenten fehlt Kontext. Erst nachliefern, dann einstufen.',
    unsure: 'Absicht unklar oder Kontext fehlt',
    unsureHint: 'oder es fehlt Kontext',
    verb: 'eingestuft',
    confQ: 'Trauen wir uns diese Übergabe zu?',
    cutUp: 'Über dem Strich: Das können wir verantworten',
    cutHint: 'Der Strich trennt, was ihr jetzt abgebt und verantworten könnt, vom Rest. Am Strich steht, wie viel davon an Agenten geht – und wo noch ein Prüfweg fehlt.',
    steps: [
      RULES({ cue: ['Leitplanken prüfen: Was steht, wo der Agent es liest?', 'Die fünf Stufen zeigen. ⚠ erklären.', 'Regeln vorlesen. Fragen klären.'] }),
      { key: 'handover', type: 'poker', title: 'Einstufen', min: 4, perItem: true,
        hint: 'Absicht verstehen. Stufe wählen. Steckbrief füllen.',
        cue: ['PO erklärt die Absicht. Kontext fehlt? Zurückstellen.', 'Alle wählen still. Aufdecken, Ausreißer zuerst.', 'Steckbrief füllen, dann übernehmen.'] },
      CLOSE({ hint: 'Ergebnis anschauen. Trauen wir uns das zu?',
        cue: ['Was behalten wir, was geben wir ab?', 'Strich: Was können wir verantworten?', 'Übergabe-Liste sichern. In der Retro nachjustieren.'] }),
    ],
    art: ART.handover,
  },

  // Nicht „Wie groß?“, sondern „Woher wissen wir, dass es gebraucht wird?“. Karten: EVIDENCE, dazu „✕ Lassen“ und die Wette (BET).
  value: {
    id: 'value', kind: 'decide', name: 'Wert-Check', alias: 'Woher wissen wir, dass es gebraucht wird?', level: 1, levelLabel: 'Einfach', scope: 'Ideen & Epics', pace: '≈ 3 min pro Item', fresh: true,
    cards: EVIDENCE, cardsLabel: 'Belege', extras: ['unsure', 'drop', 'coffee'], next: true,
    special: { k: 'drop', long: NEXT.drop.long },
    brief: { name: 'Wette', fields: BET, icon: 'eye', need: { k: 'signal', from: '0', miss: 'ohne Signal' },
      foot: 'Geht mit ins Ergebnis. Jede Wette braucht ein Signal.' },
    tagline: 'Woher wissen wir, dass das jemand braucht – und was lernen wir als Nächstes?',
    about: 'Nicht „Wie groß ist das?“, sondern „Woher wissen wir, dass es gebraucht wird?“. Wenn Bauen billig wird, ist das die teure Frage. Jede:r wählt geheim eine Karte, von 0 (Vermutung) bis 4 (gemessen). Gemeinsam aufdecken, Ausreißer zuerst: Oft weiß jemand etwas, das die anderen nicht wissen. Dann eine kleine Wette: für wen, woran wir es merken, wann wir nachschauen.',
    rules: ['Erst der Bedarf: Wessen Problem löst das?', 'Gesagt ist nicht gesehen. Ein Wunsch ist Stufe 1, beobachtetes Verhalten Stufe 2.', 'Ausreißer zuerst: Was hast du gesehen, das wir nicht kennen?', 'Unter Stufe 2 nicht bauen, sondern lernen: der kleinste Versuch.', 'Jede Wette bekommt ein Signal und einen Termin zum Nachschauen.'],
    modTips: ['Für Refinement, Planung und Kickoffs: wenn mehr Ideen da sind als Zeit.', 'Wer nah an Nutzer:innen ist, gehört an den Tisch: Support, Vertrieb, UX.', 'Verschiedene Karten heißen meist: Jemand weiß etwas. Erst zuhören, dann neu wählen.', '„✕ Lassen“ ist ein gutes Ergebnis. Was nicht gebaut wird, kostet nichts.', 'Signal und Termin gehören ins Review. Dort zeigt sich, ob die Wette aufging.'],
    stuck: 'Runde 3: Die niedrigere Stufe nehmen und den kleinsten Versuch planen.',
    acceptLabel: 'Stufe übernehmen:',
    notReady: 'Bedarf unklar',
    notReadyTitle: 'Unklar, wessen Problem das ist. Erst klären, dann einstufen.',
    unsure: 'Unklar, wessen Problem das ist',
    unsureHint: 'oder es ist unklar, wessen Problem das ist',
    verb: 'eingestuft',
    confQ: 'Setzen wir auf die richtigen Dinge?',
    cutUp: 'Über dem Strich: Darauf setzen wir jetzt',
    cutHint: 'Der Strich trennt, worauf ihr jetzt setzt, vom Rest. Am Strich steht, wie viel davon belegt ist – und was ihr erst lernen müsst.',
    steps: [
      RULES({ cue: ['Ziel nennen: Worauf setzen wir als Nächstes?', 'Die fünf Stufen zeigen. „Gesagt ist nicht gesehen“ betonen.', 'Regeln vorlesen. Fragen klären.'] }),
      { key: 'value', type: 'poker', title: 'Einstufen', min: 3, perItem: true,
        hint: 'Bedarf klären. Stufe wählen. Wette festhalten.',
        cue: ['PO erzählt: Wessen Problem löst das?', 'Alle wählen still. Aufdecken, Ausreißer zuerst.', 'Wette füllen: Signal und Nachschauen. Dann übernehmen.'] },
      CLOSE({ hint: 'Ergebnis anschauen. Setzen wir auf die richtigen Dinge?',
        cue: ['Was bauen wir, was lernen wir erst, was lassen wir?', 'Strich: Worauf setzen wir jetzt?', 'Signale und Termine ins Review mitnehmen.'] }),
    ],
    art: ART.value,
  },
};

// Ausrichten: erst der Wert-Check (Lohnt es sich?), dann die Übergabe (Wer macht es?).
export const METHOD_ORDER = ['poker', 'bucket', 'matrix', 'wsjf', 'dor', 'value', 'handover'];
/** Methoden einer Rubrik (est | decide), in der Reihenfolge der Karten. */
export const methodsOf = (kind) => METHOD_ORDER.filter((id) => methodKind(id) === kind);
/** Startmethode einer Rubrik. Für Retro-Räume bleibt Planning Poker voreingestellt. */
export const firstMethod = (kind) => methodsOf(kind)[0] || METHOD_ORDER[0];
export const methodLabel = (m) => (m?.also ? `${m.name} · ${m.alias}` : m?.name || '');

/** Für die Abschluss-Bewertung beim Schätzen: Confidence Vote („Fist of Five“). */
export const CONFIDENCE = [
  [1, 'Bauchweh'],
  [2, 'Wackelig'],
  [3, 'Geht so'],
  [4, 'Ziemlich sicher'],
  [5, 'Felsenfest'],
];

export const ICON_OF = { poker: 'cards', bucket: 'bucket', matrix: 'matrix', wsjf: 'scale', dor: 'clipboard', handover: 'hand', value: 'eye' };
