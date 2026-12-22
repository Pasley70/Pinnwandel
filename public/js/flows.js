// Ein Raum läuft entweder als Retro (FORMATS) oder mit einer Methode (METHODS): Schätzen oder Ausrichten.
// Beide haben dieselbe Form: Schritte, Regeln, Regie-Stichworte. Die IDs sind verschieden.

import { FORMATS } from './formats.js';
import { METHODS, methodFor } from './estimate.js';

export const FLOWS = { ...FORMATS, ...METHODS };
/** Ablauf des Raums. Manche Skalen bringen eigene Texte mit (methodFor). */
export const flowOf = (v) => (METHODS[v?.formatId] ? methodFor(v.est, v.formatId) : FLOWS[v?.formatId]) || null;
export const stepNow = (v) => (v?.phase === 'retro' ? flowOf(v)?.steps[v.stepIdx] || null : null);

// Rubriken: Was machen wir? Schätzen und Ausrichten teilen sich den Ablauf (host-est.js), nur die Methoden sind andere.
// Neue Rubrik = ein Eintrag hier, die Methoden bekommen kind (siehe METHODS). Der Name steht nur hier.
export const KINDS = {
  retro: { id: 'retro', name: 'Retro', sub: 'Zurückschauen, Actions finden', icon: 'continue', ph: 'Sprint 42 Retro', run: 'die Retro' },
  est: { id: 'est', name: 'Schätzen', sub: 'Poker, Bucket, WSJF, Reife-Check', icon: 'cards', ph: 'Refinement KW 51', run: 'die Schätzung' },
  decide: { id: 'decide', name: 'Ausrichten', sub: 'Wert-Check, Übergabe', icon: 'compass', ph: 'Planung Q1', run: 'die Runde' },
};
export const KIND_ORDER = ['retro', 'est', 'decide'];
export const kindOf = (k) => KINDS[k] || KINDS.retro;
/** Läuft die Rubrik mit Methoden (Schätzen, Ausrichten) statt mit Retro-Formaten? */
export const estKind = (k) => k === 'est' || k === 'decide';
export const isEst = (v) => estKind(v?.kind);
