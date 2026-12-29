// Ein Raum läuft entweder auf dem Board (FORMATS: Retro, Entdecken, Story Map) oder mit Items (METHODS: Planen, Ausrichten).
// Beide haben dieselbe Form: Schritte, Regeln, Regie-Stichworte. Die IDs sind verschieden.

import { FORMATS, formatsOf, formatOf } from './formats.js';
import { REST } from './breaks.js';
import { METHODS, methodFor, methodKind, methodsOf } from './estimate.js';

export const FLOWS = { ...FORMATS, ...METHODS };
/** Ablauf des Raums. Manche Skalen bringen eigene Texte mit (methodFor). */
export const flowOf = (v) => (METHODS[v?.formatId] ? methodFor(v.est, v.formatId) : formatOf(v));
/** Laufender Schritt. Eine Pause zwischen zwei Items geht vor. */
export const stepNow = (v) => (v?.phase === 'retro' ? (v.rest ? REST : null) || flowOf(v)?.steps[v.stepIdx] || null : null);

// Rubriken: Was machen wir? Neue Rubrik = ein Eintrag hier, ihre Formate oder Methoden bekommen kind. Der Name steht nur hier.
//   flow   – womit die Rubrik beginnt: board = Zettel auf dem Board (FORMATS, host.js), items = Item für Item am Tisch (METHODS, host-est.js).
//            Eine Items-Rubrik kann zusätzlich Formate haben. Was wirklich läuft, sagt isEst: Es hängt an der gewählten Methode.
//   noun   – so heißt die Runde („Retro beenden“). Fehlt das, gilt der Name des Formats oder der Methode.
//   claim  – worum es geht, im Umschalter unter dem Namen
//   soon   – Methoden, die noch folgen: gestrichelte Plätze ohne Funktion
//   lobby  – Zeile über dem Titel, für alle ohne Umschalter
export const KINDS = {
  discover: { id: 'discover', flow: 'board', name: 'Entdecken', claim: 'Probleme verstehen, Lösungen entwickeln', soon: ['Discovery Sprint', 'AI Hackathon'], lobby: 'Entdecken', icon: 'what', ph: 'Registrierung neu denken', run: 'die Runde' },
  decide: { id: 'decide', flow: 'items', name: 'Ausrichten', claim: 'Wert erkennen, Entscheidungen treffen', soon: ['Value Stream Identification'], icon: 'compass', ph: 'Planung Q1', run: 'die Runde' },
  est: { id: 'est', flow: 'items', name: 'Planen', claim: 'Aufwand schätzen, Arbeit priorisieren', noun: 'Schätzung', icon: 'cards', ph: 'Refinement KW 51', run: 'die Schätzung' },
  retro: { id: 'retro', flow: 'board', name: 'Reflektieren', claim: 'Zurückschauen und besser werden', soon: ['Value Stream Mapping'], noun: 'Retro', lobby: 'Retrospektive', icon: 'continue', ph: 'Sprint 42 Retro', run: 'die Retro' },
};
export const KIND_ORDER = ['discover', 'decide', 'est', 'retro'];
export const kindOf = (k) => KINDS[k] || KINDS.retro;
/** Beginnt die Rubrik mit Items (Planen, Ausrichten) statt mit dem Board? Für einen Raum gilt isEst. */
export const estKind = (k) => KINDS[k]?.flow === 'items';
/** Läuft dieser Raum mit Items? Es zählt, was läuft oder gewählt ist, sonst die Rubrik. */
export const isEst = (v) => { const id = v?.formatId || v?.pick; return id ? !!METHODS[id] : estKind(v?.kind); };
/** Gehört dieses Format oder diese Methode zur Rubrik? */
export const fitsKind = (k, id) => (METHODS[id] ? methodKind(id) : FORMATS[id]?.kind) === k;
/** Alle Formate oder Methoden einer Rubrik, in der Reihenfolge der Karten. */
export const idsOf = (k) => [...(estKind(k) ? methodsOf(k) : []), ...formatsOf(k)];
/** Board-Rubriken: Welches Format steht fest? Von der Moderation gewählt oder das einzige. null = das Team stimmt ab. */
export const fixedPick = (v) => { const ids = idsOf(v.kind); return ids.length === 1 ? ids[0] : v.pick || null; };
/** Name der Runde für Titel und Dateien: „Retro“, nicht „Reflektieren“. */
export const roundName = (k) => kindOf(k).noun || kindOf(k).name;
/** Name der Runde für einen Raum: Manche Formate heißen anders als ihre Rubrik. */
export const roundOf = (v) => flowOf(v)?.noun || roundName(v.kind);
/** „… beenden“, „… beendet“: Wie heißt die laufende Runde? */
export const nounOf = (v) => flowOf(v)?.noun || kindOf(v?.kind).noun || flowOf(v)?.name || 'Runde';
