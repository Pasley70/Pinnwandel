// Ein Raum läuft entweder auf dem Board (FORMATS: Retro, Entdecken) oder mit Items (METHODS: Planen, Ausrichten).
// Beide haben dieselbe Form: Schritte, Regeln, Regie-Stichworte. Die IDs sind verschieden.

import { FORMATS, formatsOf } from './formats.js';
import { REST } from './breaks.js';
import { METHODS, methodFor, methodKind, methodsOf } from './estimate.js';

export const FLOWS = { ...FORMATS, ...METHODS };
/** Ablauf des Raums. Manche Skalen bringen eigene Texte mit (methodFor). */
export const flowOf = (v) => (METHODS[v?.formatId] ? methodFor(v.est, v.formatId) : FLOWS[v?.formatId]) || null;
/** Laufender Schritt. Eine Pause zwischen zwei Items geht vor. */
export const stepNow = (v) => (v?.phase === 'retro' ? (v.rest ? REST : null) || flowOf(v)?.steps[v.stepIdx] || null : null);

// Rubriken: Was machen wir? Neue Rubrik = ein Eintrag hier, ihre Formate oder Methoden bekommen kind. Der Name steht nur hier.
//   flow   – Ablaufart: board = Zettel auf dem Board (FORMATS, host.js), items = Item für Item am Tisch (METHODS, host-est.js)
//   noun   – so heißt die Runde („Retro beenden“). Fehlt das, gilt der Name des Formats oder der Methode.
//   claim  – worum es geht, im Umschalter unter dem Namen
//   soon   – Methoden, die noch folgen: gestrichelte Plätze ohne Funktion
//   lobby  – Zeile über dem Titel, für alle ohne Umschalter
export const KINDS = {
  discover: { id: 'discover', flow: 'board', name: 'Entdecken', claim: 'Probleme verstehen, Lösungen entwickeln', soon: ['Discovery Sprint', 'AI Hackathon'], lobby: 'Entdecken', icon: 'what', ph: 'Registrierung neu denken', run: 'die Runde' },
  decide: { id: 'decide', flow: 'items', name: 'Ausrichten', claim: 'Wert erkennen, Entscheidungen treffen', icon: 'compass', ph: 'Planung Q1', run: 'die Runde' },
  est: { id: 'est', flow: 'items', name: 'Planen', claim: 'Aufwand schätzen, Arbeit priorisieren', soon: ['User Story Mapping'], noun: 'Schätzung', icon: 'cards', ph: 'Refinement KW 51', run: 'die Schätzung' },
  retro: { id: 'retro', flow: 'board', name: 'Reflektieren', claim: 'Zurückschauen und besser werden', noun: 'Retro', lobby: 'Retrospektive', icon: 'continue', ph: 'Sprint 42 Retro', run: 'die Retro' },
};
export const KIND_ORDER = ['discover', 'decide', 'est', 'retro'];
export const kindOf = (k) => KINDS[k] || KINDS.retro;
/** Läuft die Rubrik mit Items (Planen, Ausrichten) statt auf dem Board? */
export const estKind = (k) => KINDS[k]?.flow === 'items';
export const isEst = (v) => estKind(v?.kind);
/** Gehört dieses Format oder diese Methode zur Rubrik? */
export const fitsKind = (k, id) => (estKind(k) ? !!METHODS[id] && methodKind(id) === k : !!FORMATS[id] && FORMATS[id].kind === k);
/** Alle Formate oder Methoden einer Rubrik, in der Reihenfolge der Karten. */
export const idsOf = (k) => (estKind(k) ? methodsOf(k) : formatsOf(k));
/** Board-Rubriken: Welches Format steht fest? Von der Moderation gewählt oder das einzige. null = das Team stimmt ab. */
export const fixedPick = (v) => { const ids = formatsOf(v.kind); return ids.length === 1 ? ids[0] : v.pick || null; };
/** Name der Runde für Titel und Dateien: „Retro“, nicht „Reflektieren“. */
export const roundName = (k) => kindOf(k).noun || kindOf(k).name;
/** „… beenden“, „… beendet“: Wie heißt die laufende Runde? */
export const nounOf = (v) => kindOf(v?.kind).noun || flowOf(v)?.name || 'Runde';
