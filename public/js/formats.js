// Formate für das Board: Felder (Canvas-Layout in Welt-Koordinaten), Schritte, Texte, Illustrationen.
// Ein neues Format = ein neuer Eintrag in FORMATS (+ ID in FORMAT_ORDER).
//   kind     – Rubrik (KINDS in flows.js)
//   acts     – eigene Wörter für die Actions (siehe actWords), sonst heißen sie Actions
//   cards    – Kartentypen (cards.js). Fehlt das, gibt es nur einfache Zettel
//   orders   – Aufträge nach draußen (briefing.js): je Art das Feld, in dem Ergebnisse landen sollen
//   about    – Worum geht's? (für alle, in der Regel-Ansicht)
//   modTips  – Tipps nur für die Moderation
//   rules    – Spielregeln, kurz
//   steps    – Ablauf; cue = Regie-Stichworte (höchstens drei), hint = Text für alle
//              zones (Schreiben & Besprechen) = offene Felder; die übrigen sind abgedunkelt und zu.
//              STEP_BREAK = Pause (breaks.js). minutes = alle Schritte samt Pausen, mit etwas Puffer aufgerundet.
//              type an einem Feld: Typ, mit dem neue Zettel dort beginnen. Danach hängt er am Zettel.
//              sign an einem Feld: Zeichen im Kopf (fertiges SVG, siehe DIAMONDS).
//              Ohne zones ist alles offen. Die Moderation darf immer überall hin.
//              stage: false = beim Besprechen ohne Bühne
//   grid     – das Team legt die Felder selbst an, Schritt für Schritt (grid.js). zones bleibt dann leer
//   noun, run – so heißt die Runde, wenn der Name der Rubrik nicht passt („Story Map beenden“, „die Story Map“)

import { STEP_BREAK } from './breaks.js';
import { stacks } from './stacks.js';
import { CARD_ORDER } from './cards.js';
import { gridFormat } from './grid.js';

export const NOTE_W = 176;
export const NOTE_H = 100;

export const ICONS = {
  start: '<path d="M8 5.5v13l10.5-6.5z"/>',
  stop: '<rect x="6" y="6" width="12" height="12" rx="2.5"/>',
  continue: '<path d="M20 12a8 8 0 1 1-2.34-5.66"/><path d="M20 4v4.5h-4.5"/>',
  what: '<circle cx="10.5" cy="10.5" r="6.5"/><path d="m15.3 15.3 5.2 5.2"/>',
  why: '<path d="M9.5 18h5M10.5 21h3"/><path d="M12 3a6 6 0 0 0-3.6 10.8c.7.5 1.1 1.3 1.1 2.2h5c0-.9.4-1.7 1.1-2.2A6 6 0 0 0 12 3z"/>',
  now: '<circle cx="12" cy="12" r="8.5"/><path d="M8 12h8M12.5 8l4 4-4 4"/>',
  out: '<path d="M14 4h6v6"/><path d="m20 4-8 8"/><path d="M18 14v4a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4"/>',
  stack: '<rect x="4" y="8" width="13" height="12" rx="2"/><path d="M8 5h10a2 2 0 0 1 2 2v9"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  minus: '<path d="M5 12h14"/>',
  x: '<path d="M6.5 6.5l11 11M17.5 6.5l-11 11"/>',
  arrow: '<path d="M5 12h14M13 6l6 6-6 6"/>',
  back: '<path d="M19 12H5M11 6l-6 6 6 6"/>',
  check: '<path d="m5 12.5 4.5 4.5L19 7"/>',
  lock: '<rect x="5" y="11" width="14" height="9" rx="2.5"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/>',
  users: '<circle cx="9" cy="9" r="3.2"/><path d="M3.5 19a5.5 5.5 0 0 1 11 0"/><circle cx="17" cy="10" r="2.5"/><path d="M15.5 14.6A4.5 4.5 0 0 1 21 19"/>',
  spark: '<path d="M12 3.5 13.8 10.2 20.5 12l-6.7 1.8L12 20.5l-1.8-6.7L3.5 12l6.7-1.8z"/>',
  copy: '<rect x="8" y="8" width="12" height="12" rx="2.5"/><path d="M16 8V6a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v8a2 2 0 0 0 2 2h2"/>',
  clock: '<circle cx="12" cy="12" r="8.5"/><path d="M12 7.5V12l3 2"/>',
  user: '<circle cx="12" cy="8.5" r="3.5"/><path d="M5 20a7 7 0 0 1 14 0"/>',
  play: '<path d="M8 5.5v13l10.5-6.5z"/>',
  pause: '<path d="M9 6v12M15 6v12"/>',
  reset: '<path d="M4 12a8 8 0 1 0 2.4-5.7"/><path d="M4 4v4.5h4.5"/>',
  eyeoff: '<path d="M3 3l18 18"/><path d="M10.6 5.6A9.7 9.7 0 0 1 12 5.5c6 0 9.5 6.5 9.5 6.5a17 17 0 0 1-3 3.8M6.4 6.9C3.9 8.6 2.5 12 2.5 12S6 18.5 12 18.5c1.7 0 3.2-.5 4.5-1.2"/><path d="M9.9 10a3 3 0 0 0 4.2 4.1"/>',
  spot: '<path d="M12 3a3 3 0 0 1 3 3v5a3 3 0 0 1-6 0V6a3 3 0 0 1 3-3z"/><path d="M6 11a6 6 0 0 0 12 0M12 17v4"/>',
  chevl: '<path d="m15 6-6 6 6 6"/>',
  chevr: '<path d="m9 6 6 6-6 6"/>',
  fit: '<path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5"/>',
  download: '<path d="M12 4v11M7 10l5 5 5-5M5 20h14"/>',
  bot: '<rect x="4.5" y="8.5" width="15" height="11" rx="3"/><path d="M12 8.5V5.2"/><circle cx="12" cy="4" r="1.2"/><path d="M9.3 13v1.8M14.7 13v1.8M2 12.8v2.8M22 12.8v2.8"/>',
  hand: '<path d="M8 13V6.5a1.5 1.5 0 0 1 3 0V11"/><path d="M11 10.5v-6a1.5 1.5 0 0 1 3 0V11"/><path d="M14 6.5a1.5 1.5 0 0 1 3 0V12"/><path d="M17 9.5a1.5 1.5 0 0 1 3 0V14a7 7 0 0 1-7 7h-.6a7 7 0 0 1-5.6-2.8L4.5 15a1.6 1.6 0 0 1 2.5-2l1 1.2"/>',
  chat: '<path d="M5 5h14a1.5 1.5 0 0 1 1.5 1.5v9A1.5 1.5 0 0 1 19 17h-7l-4.5 3.5V17H5a1.5 1.5 0 0 1-1.5-1.5v-9A1.5 1.5 0 0 1 5 5z"/><path d="M8 9.5h8M8 12.5h5"/>',
  smile: '<circle cx="12" cy="12" r="8.5"/><path d="M8.5 14.2a4.3 4.3 0 0 0 7 0M9.2 9.6v.6M14.8 9.6v.6"/>',
  note: '<path d="M5 4h14v10l-6 6H5z"/><path d="M13 20v-6h6"/>',
  min: '<path d="M6 15l6-6 6 6"/>',
  max: '<path d="M6 9l6 6 6-6"/>',
  dockb: '<rect x="4" y="5" width="16" height="14" rx="2.5"/><rect x="12.5" y="12.5" width="4.5" height="3.5" rx=".6" fill="currentColor"/>',
  dockt: '<rect x="4" y="5" width="16" height="14" rx="2.5"/><rect x="12.5" y="8" width="4.5" height="3.5" rx=".6" fill="currentColor"/>',
  sound: '<path d="M4 9.5h3.5L12 5.5v13l-4.5-4H4z"/><path d="M15.5 9.2a4 4 0 0 1 0 5.6M18 6.7a7.5 7.5 0 0 1 0 10.6"/>',
  mute: '<path d="M4 9.5h3.5L12 5.5v13l-4.5-4H4z"/><path d="m16 9.5 5 5M21 9.5l-5 5"/>',
  ask: '<circle cx="12" cy="12" r="8.5"/><path d="M9.6 9.6a2.5 2.5 0 1 1 3.6 2.3c-.8.4-1.2.9-1.2 1.8"/><path d="M12 16.6h.01" stroke-width="2.6"/>',
  link: '<path d="M10 14a4 4 0 0 0 5.7 0l3-3A4 4 0 0 0 13 5.3l-1 1"/><path d="M14 10a4 4 0 0 0-5.7 0l-3 3A4 4 0 0 0 11 18.7l1-1"/>',
  book: '<path d="M5 5.5A1.5 1.5 0 0 1 6.500 4H19v13H6.500A1.500 1.500 0 0 0 5 18.500z"/><path d="M5 18.500A1.500 1.500 0 0 0 6.500 20H19v-3"/>',
  // Schätzen
  cards: '<rect x="3.5" y="6.5" width="10" height="14" rx="2" transform="rotate(-10 8.5 13.5)"/><rect x="10.5" y="4" width="10" height="14" rx="2"/>',
  bucket: '<path d="M4.5 8.5h15l-1.8 11a1.5 1.5 0 0 1-1.5 1.3H7.8a1.5 1.5 0 0 1-1.5-1.3z"/><path d="M4 8.5c0-2.5 3.6-4.5 8-4.5s8 2 8 4.5"/>',
  scale: '<path d="M12 4v16M7 20h10"/><path d="M5 7h14"/><path d="M5 7l-2.5 6a2.5 2.5 0 0 0 5 0zM19 7l-2.5 6a2.5 2.5 0 0 0 5 0z"/>',
  matrix: '<path d="M4 3.5V20h16.5"/><rect x="7.5" y="5" width="5" height="5" rx="1.2"/><rect x="14.5" y="12" width="5" height="5" rx="1.2"/>',
  clipboard: '<rect x="5" y="4.5" width="14" height="16.5" rx="2.5"/><path d="M9 4.5V3.5h6v1"/><path d="m8.5 11 1.6 1.6 3-3.2M8.5 16.5h7"/>',
  upload: '<path d="M12 16V5M7 10l5-5 5 5M5 20h14"/>',
  file: '<path d="M6 3h8l4 4v14H6z"/><path d="M14 3v4h4"/>',
  flag: '<path d="M5 21V4"/><path d="M5 4h11l-2 4 2 4H5"/>',
  compass: '<circle cx="12" cy="12" r="9"/><path d="M15.5 8.5l-2 5-5 2 2-5z"/>',
  edit: '<path d="M4 20h4L19 9l-4-4L4 16z"/><path d="m13.5 6.5 4 4"/>',
  trash: '<path d="M5 7h14M10 7V4.5h4V7"/><path d="M6.5 7l1 13h9l1-13"/>',
  eye: '<path d="M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12z"/><circle cx="12" cy="12" r="2.8"/>',
  up: '<path d="M12 19V5M6 11l6-6 6 6"/>',
  down: '<path d="M12 5v14M6 13l6 6 6-6"/>',
  grip: '<path d="M9 6h.01M15 6h.01M9 12h.01M15 12h.01M9 18h.01M15 18h.01" stroke-width="3.2"/>',
  list: '<path d="M9 6h11M9 12h11M9 18h11"/><circle cx="4.5" cy="6" r="1" fill="currentColor"/><circle cx="4.5" cy="12" r="1" fill="currentColor"/><circle cx="4.5" cy="18" r="1" fill="currentColor"/>',
  coffee: '<path d="M5 9h11v5a5 5 0 0 1-5 5h-1a5 5 0 0 1-5-5z"/><path d="M16 10.5h1.5a2.5 2.5 0 0 1 0 5H16"/><path d="M8.5 3.5c-.6 1 .6 1.6 0 2.6M12 3.5c-.6 1 .6 1.6 0 2.6"/>',
  skip: '<path d="M6 5.5v13l9-6.5z"/><path d="M18 5.5v13"/>',
};

export const icon = (n, cls = '') =>
  `<svg class="ic${cls ? ' ' + cls : ''}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICONS[n] || ''}</svg>`;

const svg = (vb, body) =>
  `<svg viewBox="${vb}" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${body}</svg>`;

/** Beide Diamanten nebeneinander, je Phase eine Hälfte gefüllt: öffnen, verdichten, öffnen, verdichten. */
const HALVES = ['M12 3 2.5 12l9.5 9', 'M12 3l9.5 9-9.5 9', 'M34 3l-9.5 9 9.5 9', 'M34 3l9.5 9-9.5 9'];
const DIAMONDS = HALVES.map((_, on) => svg('0 0 46 24', HALVES.map((d, i) =>
  (i === on ? `<path d="${d}z" fill="currentColor"/>` : `<path d="${d}" opacity=".55"/>`)).join('')));

// Illustrationen für Karten und Regel-Ansicht.
const ART = {
  ssc: svg('0 0 160 110', `
    <g transform="rotate(-7 30 58)"><rect x="6" y="32" width="48" height="52" rx="4" style="fill:var(--mint-note)" stroke="none"/><g transform="translate(16 44) scale(1.15)">${ICONS.start}</g></g>
    <g transform="rotate(4 80 54)"><rect x="56" y="28" width="48" height="52" rx="4" style="fill:var(--rose-note)" stroke="none"/><g transform="translate(66 40) scale(1.15)">${ICONS.stop}</g>
      <rect x="69" y="22" width="22" height="9" rx="1.5" style="fill:var(--accent)" stroke="none" opacity=".75"/></g>
    <g transform="rotate(-3 130 58)"><rect x="106" y="32" width="48" height="52" rx="4" style="fill:var(--sky-note)" stroke="none"/><g transform="translate(116 44) scale(1.15)">${ICONS.continue}</g></g>`),
  wwj: svg('0 0 160 110', `
    <path d="M18 94h124" opacity=".35"/>
    <g transform="rotate(-5 30 74)"><rect x="8" y="56" width="42" height="38" rx="4" style="fill:var(--sky-note)" stroke="none"/><g transform="translate(18 64) scale(.95)">${ICONS.what}</g></g>
    <g transform="rotate(3 80 56)"><rect x="59" y="37" width="42" height="38" rx="4" style="fill:var(--sand-note)" stroke="none"/><g transform="translate(69 45) scale(.95)">${ICONS.why}</g></g>
    <g transform="rotate(-3 130 38)"><rect x="110" y="18" width="42" height="38" rx="4" style="fill:var(--mint-note)" stroke="none"/><g transform="translate(120 26) scale(.95)">${ICONS.now}</g></g>
    <path d="M44 50c4-8 9-12 15-14" stroke-dasharray="1 5"/><path d="M95 31c4-8 9-12 15-14" stroke-dasharray="1 5"/>
    <path d="M131 12l3-3M136 14l4-1M127 10l-1-4" style="stroke:var(--accent)"/>`),
  dd: svg('0 0 160 110', `
    <path d="M42 21 8 55l34 34z" style="fill:var(--sky-note)" stroke="none"/><path d="M42 21l34 34-34 34z" style="fill:var(--sand-note)" stroke="none"/>
    <path d="M118 21 84 55l34 34z" style="fill:var(--lilac-note)" stroke="none"/><path d="M118 21l34 34-34 34z" style="fill:var(--mint-note)" stroke="none"/>
    <path d="M42 21l34 34-34 34L8 55z"/><path d="M118 21l34 34-34 34-34-34z"/>
    <path d="M42 30v50M118 30v50" stroke-dasharray="1 5"/>
    <circle cx="80" cy="55" r="3.5" style="fill:var(--accent)" stroke="none"/>`),
  story: svg('0 0 160 110', `
    <rect x="12" y="14" width="30" height="20" rx="4" style="fill:var(--accent)" stroke="none" opacity=".8"/><rect x="50" y="14" width="30" height="20" rx="4" style="fill:var(--accent)" stroke="none" opacity=".8"/><rect x="88" y="14" width="30" height="20" rx="4" style="fill:var(--accent)" stroke="none" opacity=".8"/>
    <path d="M126 24h18M138 18l6 6-6 6"/>
    <g style="fill:var(--mint-note)" stroke="none"><rect x="12" y="44" width="30" height="18" rx="3"/><rect x="50" y="44" width="30" height="18" rx="3"/><rect x="88" y="44" width="30" height="18" rx="3"/></g>
    <path d="M8 71h136" stroke-dasharray="1 5"/>
    <g style="fill:var(--sand-note)" stroke="none"><rect x="12" y="80" width="30" height="18" rx="3"/><rect x="88" y="80" width="30" height="18" rx="3"/></g>`),
  triz: svg('0 0 160 110', `
    <circle cx="72" cy="66" r="27" style="fill:var(--lilac-note)"/>
    <path d="M58 55c3-6 8-9 14-10"/>
    <path d="M89 47l6-6" stroke-width="5"/>
    <path d="M95 41c3-7 10-10 17-7"/>
    <g style="stroke:var(--accent)"><path d="M116 21v5M116 34v5M107 30h5M120 30h5M110 24l3 3M119 33l3 3M122 24l-3 3M113 33l-3 3"/></g>`),
};

const STEP_VOTE = (x = {}) => ({
  key: 'vote', type: 'vote', title: 'Punkten', min: 3, dots: 3,
  hint: '3 Punkte. Klick auf einen Zettel oder Stapel – gern auch mehrfach.',
  cue: ['Alle punkten still und gleichzeitig.', 'Summen gibt’s erst danach.', 'Wer alle Punkte gesetzt hat, ist automatisch ✓.'],
  ...x,
});
const STEP_ACTIONS = (x = {}) => ({
  key: 'actions', type: 'actions', title: 'Actions', min: 12,
  hint: 'Aus Top-Themen werden kleine, konkrete Schritte.',
  head: 'Von Themen zu Taten.',
  placeholder: 'Was genau tun wir?',
  cue: ['Höchstens 3 Actions. Weniger ist mehr.', 'Jede Action bekommt einen Namen.', 'Bis zur nächsten Retro schaffbar?'],
  ...x,
});
const STEP_CLOSE = (x = {}) => ({
  key: 'close', type: 'close', title: 'Abschluss', min: 5,
  hint: 'Kurzes Feedback. Dann Feierabend.',
  cue: ['Actions einmal laut vorlesen.', 'ROTI: Hat sich die Zeit gelohnt?', 'Danke sagen. Ergebnis sichern lassen.'],
  ...x,
});
const STEP_RULES = (x = {}) => ({
  key: 'rules', type: 'intro', title: 'Regeln', min: 3,
  hint: 'Kurz zuhören. Gleich geht’s los.',
  cue: ['Ziel der Retro in einem Satz.', 'Regeln vorlesen. Fragen klären.'],
  ...x,
});
const CUE_WRITE = ['Stille aushalten. Das ist Denkzeit.', 'Wer fertig ist, klickt „Fertig“.'];
// data-x/-y/-s: Lage im Grundraster – das Board rückt Pfeile mit, wenn Felder wachsen.
const arrow = (x, y) => `<svg class="deco" data-x="${x}" data-y="${y}" data-s="36" style="left:${x}px;top:${y}px;width:36px;height:36px" viewBox="0 0 24 24">${ICONS.arrow}</svg>`;

export const FORMATS = {
  ssc: {
    id: 'ssc', kind: 'retro', name: 'Start, Stop, Continue', level: 1, levelLabel: 'Einfach', minutes: 45,
    tagline: 'Der Klassiker. Wie Filterkaffee: unspektakulär, wirkt aber.',
    about: 'Drei Fragen: Was fangen wir an? Was lassen wir? Was behalten wir? Schnell erklärt, schnell bei Ergebnissen.',
    rules: ['Eine Idee pro Zettel.', 'Kurz, konkret, ehrlich.', 'Über Dinge reden, nicht über Personen.', 'Nach dem Schreiben steht dein Name am Zettel.'],
    modTips: ['Gut zum Einstieg und wenn die Zeit knapp ist.', 'Vorab klären: Auf welchen Zeitraum schauen wir?', 'Beim Sammeln nicht reden. Stille ist Denkzeit.', 'Lieber eine Action, die passiert, als fünf, die liegen bleiben.'],
    zones: [
      { id: 'start', label: 'Start', hint: 'Was sollten wir anfangen?', tone: 'mint', x: 0, y: 0, w: 460, h: 760 },
      { id: 'stop', label: 'Stop', hint: 'Was sollten wir lassen?', tone: 'rose', x: 488, y: 0, w: 460, h: 760 },
      { id: 'continue', label: 'Continue', hint: 'Was soll unbedingt bleiben?', tone: 'sky', x: 976, y: 0, w: 460, h: 760 },
    ],
    steps: [
      STEP_RULES(),
      { key: 'collect', type: 'write', title: 'Sammeln', min: 7, focus: true, hint: 'Schreib still. Eine Idee pro Zettel.', cue: CUE_WRITE },
      { key: 'reflect', type: 'discuss', title: 'Reflexion', min: 15, hint: 'Alles ist offen. Lesen und nachfragen.', cue: ['„Bühne starten“: Zettel für Zettel.', 'Erst verstehen, dann bewerten. Die Stillen zuerst.', 'Gleiches aufeinanderziehen = Stapel.'] },
      STEP_VOTE(),
      STEP_ACTIONS(),
      STEP_CLOSE({ min: 4 }),
    ],
    art: ART.ssc,
    deco: '',
  },

  wwj: {
    id: 'wwj', kind: 'retro', name: 'Was, warum, und jetzt?', level: 2, levelLabel: 'Mittel', minutes: 60,
    tagline: 'Erst Fakten, dann Bedeutung, dann Taten. Schön der Reihe nach.',
    about: 'Drei Fragen, strikt nacheinander: Was ist passiert? Warum war das wichtig? Und was tun wir jetzt? So schauen wir unter die Oberfläche.',
    rules: ['Erst Fakten. Deuten kommt später.', 'Eine Beobachtung pro Zettel.', 'Gleiches wird gestapelt.', 'Nach dem Schreiben steht dein Name am Zettel.'],
    modTips: ['Für Themen, die tiefer gehen als „lief halt nicht“.', 'Ebenen trennen: Wer bei „Was?“ schon deutet, parkt es freundlich für „Warum?“.', 'Fakt: „Das Review fiel zweimal aus.“ Deutung: „Uns fehlt Feedback.“', 'Herkunft: Terry Borton (1970), bekannt aus den Liberating Structures.'],
    zones: [
      { id: 'what', label: 'Was?', hint: 'Was ist passiert? Was ist uns aufgefallen?', tone: 'sky', x: 0, y: 0, w: 460, h: 760 },
      { id: 'why', label: 'Warum?', hint: 'Warum war das wichtig? Was steckt dahinter?', tone: 'sand', x: 520, y: 0, w: 460, h: 760 },
      { id: 'now', label: 'Und jetzt?', hint: 'Was tun wir als Nächstes?', tone: 'mint', x: 1040, y: 0, w: 460, h: 760 },
    ],
    steps: [
      STEP_RULES({ cue: ['Drei Fragen, strikt nacheinander.', 'Erst Fakten. Deutung kommt später.', 'Ziel nennen: Worauf schauen wir zurück?'] }),
      { key: 'what', type: 'write', title: 'Was?', min: 7, focus: true, zones: ['what'], hint: 'Was ist passiert? Nur Fakten, die keiner bestreitet.', cue: ['Nur Beobachtungen. Keine Meinung.', 'Stille aushalten. Das ist Denkzeit.'] },
      { key: 'facts', type: 'discuss', title: 'Fakten teilen', min: 6, zones: ['what'], hint: 'Vorlesen. Noch nicht deuten.', cue: ['„Bühne starten“: Zettel für Zettel kurz vorlesen.', 'Doppeltes aufeinanderziehen.', 'Deutungen freundlich parken: „Gleich bei Warum.“'] },
      { key: 'why', type: 'write', title: 'Warum?', min: 7, focus: true, zones: ['why'], hint: 'Warum war das wichtig? Was steckt dahinter?', cue: ['Jetzt darf gedeutet werden.', 'Muster, Ursachen, Annahmen.', 'Stille aushalten.'] },
      { key: 'sense', type: 'discuss', title: 'Bedeutung', min: 8, zones: ['what', 'why'], hint: 'Vorlesen, nachfragen, Muster finden.', cue: ['Wo tauchen Muster auf?', 'Ähnliches stapeln. Dann benennen.', 'Die Stillen zuerst fragen.'] },
      { key: 'now', type: 'write', title: 'Und jetzt?', min: 7, focus: true, zones: ['now'], hint: 'Was tun wir als Nächstes? Klein und konkret.', cue: ['Ein Schritt pro Zettel.', 'Bis zur nächsten Retro machbar?'] },
      STEP_VOTE({ min: 4, voteZones: ['now'], hint: '3 Punkte auf „Und jetzt?“, je Klick einer. Was bringt uns am meisten?', cue: ['Erst kurz alles lesen. Dann punkten.', 'Summen gibt’s erst danach.', 'Wer alle Punkte gesetzt hat, ist automatisch ✓.'] }),
      STEP_ACTIONS({ title: 'Festhalten', min: 9, head: 'Und jetzt? Konkret.', hint: 'Die Top-Ideen werden Actions. Mit Namen und Termin.' }),
      STEP_CLOSE({ min: 4 }),
    ],
    art: ART.wwj,
    deco: arrow(472, 362) + arrow(992, 362),
  },

  triz: {
    id: 'triz', kind: 'retro', name: 'TRIZ', level: 3, levelLabel: 'Anspruchsvoll', minutes: 70,
    tagline: 'Erst alles kaputt denken. Dann reparieren.',
    about: 'Die Kopfstand-Methode: Wir planen den sicheren Absturz. Dann prüfen wir ehrlich, was davon wir schon tun. Und hören damit auf.',
    rules: ['Ziel umdrehen: Wie fahren wir’s garantiert gegen die Wand?', 'Übertreiben erlaubt. Lachen auch.', 'Dann schonungslos ehrlich: Tun wir das schon?', 'Nach dem Schreiben steht dein Name am Zettel.'],
    modTips: ['Frischer Wind, wenn Standardformate müde werden.', 'Erst das echte Ziel nennen. Dann umdrehen.', 'Teil 1 darf albern sein. Teil 2 muss ehrlich sein.', 'Es geht um „wir“, nie um „du“.'],
    zones: [
      { id: 'nightmare', label: 'Albtraum-Plan', hint: 'Wie verfehlen wir unser Ziel garantiert?', tone: 'lilac', x: 0, y: 0, w: 560, h: 760 },
      { id: 'never', label: 'Tun wir nie', hint: 'Puh. Glück gehabt.', tone: 'mint', x: 608, y: 0, w: 340, h: 760 },
      { id: 'sometimes', label: 'Manchmal', hint: 'Ab und zu. Hmm.', tone: 'sand', x: 968, y: 0, w: 340, h: 760 },
      { id: 'already', label: 'Ertappt', hint: 'Machen wir. Leider.', tone: 'rose', x: 1328, y: 0, w: 340, h: 760 },
    ],
    steps: [
      STEP_RULES({ min: 6, cue: ['Echtes Ziel nennen. Dann umdrehen.', 'Beispiel: „Nie Feedback geben.“', 'Humor ist ausdrücklich erlaubt.'] }),
      { key: 'worst', type: 'write', title: 'Albtraum', min: 10, focus: true, zones: ['nightmare'], hint: 'Wie verfehlen wir unser Ziel garantiert?', cue: ['Je absurder, desto besser.', 'Stille aushalten. Fies sein ist erlaubt.'] },
      { key: 'sort', type: 'discuss', title: 'Einsortieren', min: 20, hint: 'Pro Zettel: Tun wir das schon – auch nur ein bisschen? Dann nach rechts ziehen.', cue: ['Erst alles vorlesen. Lachen erlaubt.', 'Pro Zettel: Tun wir das? Dann nach rechts ziehen.', 'Uneinig? Dann „Manchmal“. Gleiches stapeln.'] },
      STEP_VOTE({ min: 4, voteZones: ['sometimes', 'already'], hint: '3 Punkte auf „Manchmal“ und „Ertappt“, je Klick einer. Was tut am meisten weh?' }),
      STEP_ACTIONS({ title: 'Erste Schritte', min: 20, hint: 'Wie hören wir damit auf? Kleinster erster Schritt.', head: 'Wie hören wir damit auf?', placeholder: 'Erster Schritt, um damit aufzuhören …' }),
      STEP_CLOSE(),
    ],
    art: ART.triz,
    deco: arrow(566, 362),
  },

  // Bis zur Problemdefinition der erste Diamant, danach der zweite. Rücksprünge sind Teil der Methode.
  dd: {
    id: 'dd', kind: 'discover', name: 'Double Diamond', beta: true, level: 3, levelLabel: 'Anspruchsvoll', minutes: 135,
    tagline: 'Erst das richtige Problem finden. Dann die richtige Lösung.',
    about: 'Zweimal öffnen, zweimal verdichten: Wir sammeln, was wir über ein Problem wissen, und einigen uns auf den Kern. Dann entwickeln wir mehrere Lösungen, prüfen sie und entscheiden.',
    rules: ['Erst das Problem, dann die Lösung.', 'Sag dazu, was du weißt und was du vermutest.', 'Ein Gedanke pro Zettel.', 'Zurückgehen ist erlaubt. Verwerfen auch.', 'Nach dem Schreiben steht dein Name am Zettel.'],
    modTips: ['Vorab klären: Um welches Thema geht es, und für wen?', 'Neue Erkenntnis? Spring über den Ablauf oben zurück. Alle Zettel bleiben.', 'Braucht ihr erst Interviews oder Daten? Schließ den Raum und mach später weiter. Er bleibt 7 Tage in deinem Browser.', 'Was eine KI vorschlägt, ist eine Vermutung, kein Beleg.', 'Herkunft: Design Council (2005).'],
    cards: CARD_ORDER,
    derive: true, // Felder bauen aufeinander auf: Aus Karten lassen sich rechts neue ziehen. Felder, die nicht dran sind, sind fest
    orders: { research: 'discover', build: 'develop', test: 'deliver', story: 'develop' },
    acts: { one: 'Entscheidung', many: 'Entscheidungen', ours: 'Unsere Entscheidungen', none: 'Keine Entscheidungen.', goal: 'mit Begründung' },
    zones: [
      { id: 'discover', label: 'Entdecken', hint: 'Discover · Was beobachten wir? Was wissen wir noch nicht?', sign: DIAMONDS[0], tone: 'sky', x: 0, y: 0, w: 400, h: 760 },
      { id: 'define', label: 'Definieren', hint: 'Define · Welches Problem lösen wir, und für wen?', sign: DIAMONDS[1], type: 'problem', tone: 'sand', x: 428, y: 0, w: 400, h: 760 },
      { id: 'develop', label: 'Entwickeln', hint: 'Develop · Wie könnten wir es lösen?', sign: DIAMONDS[2], type: 'idea', tone: 'lilac', x: 888, y: 0, w: 400, h: 760 },
      { id: 'deliver', label: 'Überprüfen', hint: 'Deliver · Was spricht dafür, was dagegen?', sign: DIAMONDS[3], tone: 'mint', x: 1316, y: 0, w: 400, h: 760 },
    ],
    steps: [
      STEP_RULES({ min: 5, cue: ['Thema und Zielgruppe in einem Satz.', 'Erst Problem, dann Lösung. Regeln vorlesen.', 'Sagen, wie viel Zeit ihr habt.'] }),
      { key: 'discover', type: 'write', title: 'Entdecken', min: 10, focus: true, zones: ['discover'], hint: 'Was hast du beobachtet? Was fragst du dich? Noch keine Lösungen.', cue: ['Beobachtungen, Fragen, Vermutungen. Keine Lösungen.', 'Woher wissen wir das? Quelle dazuschreiben.'] },
      { key: 'sift', type: 'discuss', title: 'Sichten', min: 15, zones: ['discover'], hint: 'Lesen, nachfragen, Ähnliches stapeln.', cue: ['„Bühne starten“: Zettel für Zettel.', 'Bei jedem fragen: Wissen wir das, oder vermuten wir es?', 'Ähnliches stapeln. Lücken als Frage aufschreiben oder als „Auftrag“ hinausgeben.'] },
      { key: 'frame', type: 'write', title: 'Problem', min: 7, focus: true, zones: ['define'], hint: 'Dein Satz zum Problem: Wer hat es? Was hindert sie? Zieh ihn am Loch aus einer Karte links heraus oder schreib frei.', cue: ['Jede:r schreibt einen eigenen Satz.', 'Worauf stützt er sich? Am Loch unten rechts aus der Karte ziehen.', 'Steckt eine Lösung darin? Dann noch mal.'] },
      { key: 'agree', type: 'discuss', title: 'Einigen', min: 15, zones: ['discover', 'define'], hint: 'Aus vielen Sätzen wird einer. Was offen ist, bleibt als Frage stehen.', cue: ['Sätze vorlesen. Was ist gleich, was nicht?', 'Eine gemeinsame Fassung schreiben, den Rest daraufstapeln.', 'Fragen: Kann jede:r damit arbeiten? Sonst zurück zu „Entdecken“.'] },
      STEP_BREAK({ min: 15 }), // zwischen den beiden Diamanten: Das Problem steht, die Lösungen beginnen
      { key: 'ideas', type: 'write', title: 'Ideen', min: 10, focus: true, zones: ['develop'], hint: 'Wie könnten wir das Problem lösen? Zieh Ideen am Loch aus dem Problem heraus oder schreib frei. Mehrere Ideen, auch ungewöhnliche.', cue: ['Problem noch einmal vorlesen. Ideen am Loch herausziehen.', 'Menge vor Güte. Mindestens zwei Ideen pro Person.'] },
      { key: 'shape', type: 'discuss', title: 'Ausarbeiten', min: 15, zones: ['develop'], hint: 'Ideen vorstellen, zusammenlegen, weiterdenken.', cue: ['„Bühne starten“: Idee für Idee.', 'Jedes Mal fragen: Welchen Teil des Problems löst das?', '„Ohne Bezug“: verknüpfen, stehen lassen oder verwerfen?', 'Etwas ausprobieren? „Auftrag“ in der Leiste unten.'] },
      { key: 'check', type: 'discuss', title: 'Überprüfen', min: 15, zones: ['develop', 'deliver'], hint: 'Was spricht für die Ideen, was dagegen? Was müssten wir testen?', cue: ['Ideen bleiben links. Befunde und Zweifel kommen nach rechts.', 'Was müsste stimmen, damit das klappt?', 'Problem falsch verstanden? Zurück zu „Einigen“.'] },
      STEP_VOTE({ min: 4, voteZones: ['develop'], hint: '3 Punkte auf die Ideen, je Klick einer. Womit sollten wir weitermachen?', cue: ['Gepunktet werden Ideen, nicht Befunde.', 'Summen gibt’s erst danach.', 'Punkte zeigen eine Tendenz. Entschieden wird im nächsten Schritt.'] }),
      STEP_ACTIONS({ title: 'Entscheiden', head: 'Was machen wir daraus?', hint: 'Bauen, weiter testen, verwerfen oder zurück zum Problem. Immer mit Grund.', placeholder: 'Wir bauen / testen / verwerfen …, weil …', cue: ['Pro Idee: bauen, weiter testen oder verwerfen?', 'Das „weil“ gehört dazu.', 'Wer kümmert sich, bis wann?'] }),
      STEP_CLOSE({ cue: ['Entscheidungen einmal laut vorlesen.', 'ROTI: Hat sich die Zeit gelohnt?', 'Danke sagen. Ergebnis sichern lassen.'] }),
    ],
    art: ART.dd,
    deco: arrow(840, 362),
  },

  // Nach Jeff Patton: erst der ganze Weg in der Breite, dann die Tiefe, dann waagerecht schneiden.
  story: {
    id: 'story', kind: 'est', name: 'User Story Mapping', noun: 'Story Map', run: 'die Story Map', fresh: true, level: 2, levelLabel: 'Mittel', minutes: 95,
    tagline: 'Erst der ganze Weg. Dann, was zuerst kommt.',
    about: 'Wir legen den Weg der Nutzer:innen von links nach rechts aus und hängen unsere Stories darunter. So werden Lücken sichtbar. Dann schneiden wir waagerecht: Was reicht, damit der ganze Weg einmal funktioniert?',
    rules: ['Erzähl aus Sicht der Nutzer:innen, nicht aus Sicht der Technik.', 'Oben stehen die großen Schritte, darunter die Stories.', 'Eine Story pro Zettel, das Wichtigste nach oben.', 'Das erste Release geht einmal durch den ganzen Weg.', 'Nach dem Schreiben steht dein Name am Zettel.'],
    modTips: ['Vorab klären: Wer ist die Person, und was will sie erreichen?', '5 bis 10 große Schritte reichen meist. Epics gehören nach oben.', 'Erst in die Breite, dann in die Tiefe. Details kommen beim Schreiben.', 'Danach schätzen? Lad im Abschluss die Stories als CSV und importier sie in einem neuen Raum.', 'Herkunft: Jeff Patton, „User Story Mapping“ (2014).'],
    grid: { cols: { one: 'Schritt', many: 'Schritte', first: 'Womit fängt es an?' }, lanes: { one: 'Release', pool: 'Ohne Release' } },
    acts: { one: 'Nächster Schritt', many: 'Nächste Schritte', yet: 'nächsten Schritte', ours: 'Unsere nächsten Schritte', none: 'Keine nächsten Schritte.', goal: 'mit Namen' },
    zones: [],
    steps: [
      STEP_RULES({ min: 5, cue: ['Für wen ist das, und was will die Person erreichen? Ein Satz.', 'Regeln vorlesen. Fragen klären.'] }),
      { key: 'path', type: 'discuss', title: 'Weg', min: 15, stage: false, grid: ['cols'], lanes: [], hint: 'Was tut die Person, eins nach dem anderen? Legt gemeinsam die großen Schritte an.', cue: ['Eine Person erzählt, die anderen ergänzen.', 'Nur große Schritte, von Anfang bis Ende. Am besten mit Verb: „Artikel suchen“.', 'Lücke entdeckt? Schritt anlegen und an seinen Platz schieben.'] },
      { key: 'stories', type: 'write', title: 'Stories', min: 10, focus: true, lanes: ['pool'], hint: 'Was braucht die Person in jedem Schritt? Schreib still. Eine Story pro Zettel.', cue: ['Zu jedem Schritt: Was muss gehen? Was wäre schön?', ...CUE_WRITE] },
      { key: 'walk', type: 'discuss', title: 'Durchgehen', min: 20, grid: ['cols'], hint: 'Einmal den ganzen Weg entlang. Was fehlt, was ist doppelt?', cue: ['„Bühne starten“: Schritt für Schritt, von links nach rechts.', 'Fragen: Was passiert hier noch? Was geht schief?', 'Gleiches stapeln. Das Wichtigste nach oben.'] },
      STEP_BREAK(), // Die Karte steht, jetzt wird geschnitten
      { key: 'slice', type: 'discuss', title: 'Schneiden', min: 20, stage: false, split: true, grid: ['cols', 'lanes'], hint: 'Was reicht, damit der ganze Weg einmal funktioniert? Zieh es nach oben ins erste Release.', cue: ['Pro Schritt: Was ist das Wenige, das reicht?', 'Ein Schritt bleibt leer? Dann bricht der Weg dort ab. Ist das gewollt?', 'Weitere Releases erst, wenn das erste steht.'] },
      STEP_ACTIONS({ title: 'Nächste Schritte', min: 10, head: 'Was brauchen wir für das erste Release?', hint: 'Offene Fragen, Abhängigkeiten, Zuständige. Klein und konkret.', placeholder: 'Was klären oder tun wir als Nächstes?', cue: ['Was ist noch unklar? Wer klärt es?', 'Wovon hängen wir ab?', 'Jeder nächste Schritt bekommt einen Namen.'] }),
      STEP_CLOSE({ cue: ['Das erste Release einmal laut erzählen.', 'ROTI: Hat sich die Zeit gelohnt?', 'Ergebnis sichern. Stories als CSV zum Schätzen mitnehmen.'] }),
    ],
    art: ART.story,
    deco: '',
  },
};

export const FORMAT_ORDER = ['ssc', 'wwj', 'triz', 'dd', 'story'];
/** Formate einer Rubrik, in der Reihenfolge der Karten. Items-Rubriken haben keine. */
/** Karte neben den Formaten: Die Moderation gibt die Wahl ans Team. */
export const TEAM_PICK = {
  name: 'Team wählt selbst', tagline: 'Alle stimmen geheim ab. Du deckst auf und startest.',
  art: `<svg viewBox="0 0 160 110" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
    <rect x="26" y="34" width="32" height="42" rx="3" fill="#CFDDEE" stroke="none" transform="rotate(-8 42 55)"/><rect x="102" y="34" width="32" height="42" rx="3" fill="#D3E5D8" stroke="none" transform="rotate(8 118 55)"/>
    <rect x="62" y="24" width="36" height="48" rx="3" fill="#F2D5CC" stroke="none"/><path d="m72 48 6 6 11-12"/>
    <circle cx="42" cy="94" r="4"/><circle cx="68" cy="94" r="4"/><circle cx="92" cy="94" r="4"/><circle cx="118" cy="94" r="4"/></svg>`,
};
export const formatsOf = (kind) => FORMAT_ORDER.filter((id) => FORMATS[id].kind === kind);
/** Format des Raums. Legt das Team die Felder selbst an, stehen sie hier schon drin. */
export const formatOf = (v) => { const f = FORMATS[v?.formatId]; return f?.grid ? gridFormat(f, v.grid) : f || null; };

const ACTS = { one: 'Action', many: 'Actions', ours: 'Unsere Actions', none: 'Keine Actions.', goal: 'höchstens 3' };
/** Wie heißen die Actions in diesem Format? */
export const actWords = (f) => f?.acts || ACTS;

export const stepOf = (v) => formatOf(v)?.steps[v.stepIdx] || null;

export function zoneAt(fmt, x, y) {
  if (!fmt) return null;
  for (const z of fmt.zones) if (x >= z.x && x <= z.x + z.w && y >= z.y && y <= z.y + z.h) return z.id;
  return null;
}

export const zoneOf = (fmt, id) => fmt?.zones.find((z) => z.id === id) || null;

/** Platz eines Felds in der Reihe, von links. -1 = kein Feld. */
export const zoneIdx = (fmt, id) => (fmt ? fmt.zones.findIndex((z) => z.id === id) : -1);
/** Das Feld, an dem gerade gearbeitet wird: das am weitesten rechts im Schritt. Nur bei Formaten mit `derive`, sonst null. */
export function activeZone(fmt, step) {
  if (!fmt?.derive || !step?.zones || !['write', 'discuss'].includes(step.type)) return null;
  return fmt.zones.filter((z) => step.zones.includes(z.id)).at(-1)?.id || null;
}
/** Nicht dran in diesem Schritt: Das Feld ist auf dem Board blass. */
export function isIdle(step, id) {
  const open = ['write', 'discuss'].includes(step?.type) ? step.zones : step?.type === 'vote' ? step.voteZones : null;
  return !!open && !open.includes(id);
}
/** Blasse Felder sind in Formaten mit `derive` fest: nichts dazu, nichts weg, nichts verschieben, auch nicht durch die Moderation. */
export const isFrozen = (fmt, step, id) => !!fmt?.derive && zoneIdx(fmt, id) >= 0 && isIdle(step, id);

// Reihenfolge, in der die Moderation Zettel auf die Bühne holt: Feld für Feld, von oben nach unten.
// Stapel zählen als ein Eintrag.
export function stageOrder(v) {
  const f = formatOf(v);
  if (!f) return [];
  const zi = (z) => { const i = f.zones.findIndex((x) => x.id === z); return i < 0 ? 99 : i; };
  return stacks(v.notes).filter((g) => !g.root.ghost && g.items.some((n) => n.text)).map((g) => g.root)
    .sort((a, b) => zi(a.zone) - zi(b.zone) || a.y - b.y || a.x - b.x);
}

export const levelDots = (f) =>
  `<span class="lvl" aria-label="Schwierigkeit: ${f.levelLabel}">${[1, 2, 3].map((k) => `<i class="${k <= f.level ? 'on' : ''}"></i>`).join('')}<b>${f.levelLabel}</b></span>`;
