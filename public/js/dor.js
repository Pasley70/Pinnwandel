// Definition of Ready: Checklisten für Stories und Epics, Reifegrad je Item.
//
// Woher kommt die DoR? (die erste, die es gibt)
//   1. Eigene, im Raum hochgeladen (Vorbereitung)        → nur dieser Raum
//   2. Eigene, dabei „für neue Räume merken“ angehakt    → dieser Browser (localStorage)
//   3. dor.md neben index.html auf dem Server            → alle, die das Tool von dort öffnen (Admin)
//   4. Eingebaute Standard-Vorlage (FALLBACK unten, gleicher Inhalt wie dor.md im Repo)
//
// Format: Markdown, Text oder JSON. Siehe dor.md.

import { hash } from './util.js';
import { DOR_URL, NS } from './config.js';

const KEY = `${NS}:dor`;
const MAX_CRIT = 30;
export const DOR_NAME = 'Definition of Ready';

const FALLBACK = `# Definition of Ready

## Story

- [ ] Nutzen ist klar: Wer profitiert, und warum? (Pflicht) – „Als … möchte ich …, damit …“
- [ ] Akzeptanzkriterien sind formuliert und testbar. (Pflicht) – Woran erkennen wir „fertig“?
- [ ] Das Team hat die Story verstanden. – Offene Fragen sind geklärt oder notiert.
- [ ] Klein genug für einen Sprint. (Pflicht) – Sonst schneiden.
- [ ] Abhängigkeiten sind bekannt und blockieren nicht. – Andere Teams, Systeme, Zulieferungen.
- [ ] Nötiges liegt vor: Design, Daten, Schnittstellen. – Oder ist bewusst Teil der Story.
- [ ] Nicht-funktionales ist bedacht. – Sicherheit, Datenschutz, Performance, Barrierefreiheit.
- [ ] Ansprechperson ist benannt. – Wer beantwortet Fragen während des Sprints?

## Epic

- [ ] Problem und Ziel sind beschrieben. (Pflicht) – Welche Hypothese prüfen wir?
- [ ] Erfolg ist messbar. (Pflicht) – Woran merken wir, dass es wirkt?
- [ ] Zielgruppe und Stakeholder sind benannt.
- [ ] Umfang ist abgegrenzt. – Was gehört dazu, was ausdrücklich nicht?
- [ ] Akzeptanzkriterien auf Epic- oder Feature-Ebene liegen vor. (Pflicht)
- [ ] Abhängigkeiten zu Teams und Systemen sind bekannt.
- [ ] Erste Stories sind skizziert. – Grob geschnitten, nicht fertig.
- [ ] Nutzen und Dringlichkeit sind grob eingeschätzt. – Bereit für WSJF.
- [ ] Risiken und Annahmen sind benannt. – Bei Enablern: technischer Nutzen erklärt.
`;

// Vorlage für Agenten (passt zur Übergabe): was ein Agent je Item braucht. Was für alle Items gilt – Sicherheit,
// Prüfungen, Integration, Rechte, Entscheidungen –, steht nicht hier, sondern einmal im Repo (Leitplanken, z. B. AGENTS.md).
// Lädt nur für den Raum; „Als Vorlage laden (.md)“ macht daraus eine eigene Datei.
const AGENT = `# DoR für Agenten

## Story

- [ ] Absicht und Erfolg sind klar. (Pflicht) – Was soll sich ändern, woran merken wir es? Ein Satz reicht, wenn der Kontext im Repo steht.
- [ ] Prüfweg steht. (Pflicht) – Test, Prüfskript oder eine Person, die in Stichproben schaut.
- [ ] Umkehrbar oder als ⚠ Einbahnstraße markiert. (Pflicht) – Migrationen, Löschungen, Mails an Kunden.
- [ ] Grenzen sind genannt. – Was bleibt unangetastet: Dateien, Schnittstellen, Verhalten?
- [ ] Kontext ist lesbar. – Was der Agent wissen muss, steht im Repo oder im Item, nicht nur in Köpfen.
- [ ] Rückfragepunkt ist benannt. – Wann stoppt er und fragt, statt zu raten?
- [ ] Klein genug, um es am Stück zu prüfen. – Was niemand in einem Rutsch prüfen kann, schneiden.
- [ ] Klar, wo Urteil oder Geschmack nötig ist. – Texte, Gestaltung, Ton: dort entscheiden Menschen.

## Epic

- [ ] Problem und Ziel sind beschrieben. (Pflicht) – Welche Hypothese prüfen wir?
- [ ] Erfolg ist messbar. (Pflicht) – Woran merken wir, dass es wirkt?
- [ ] Umfang ist abgegrenzt. – Was gehört dazu, was ausdrücklich nicht?
- [ ] Entscheidungen für alle Stories stehen im Repo. – Begriffe, Architektur, Konventionen.
- [ ] Einbahnstraßen sind benannt. – Was lässt sich später nicht zurückdrehen?
- [ ] Spezifiziert wird nur, wo Probieren teuer ist. – Sonst ist der Prototyp die Spezifikation.
`;
export const agentDor = () => ({ ...parseDor(AGENT), source: 'Vorlage für Agenten' });

const clean = (s, n) => String(s ?? '').replace(/\s+/g, ' ').trim().slice(0, n);
const MUST = /\s*[([]\s*(pflicht|muss|must|required)\s*[)\]]\s*|^\s*!\s*/i;
const EPIC = /epic|feature|enabler|capability|initiative|thema|vorhaben/i;
const STORY = /stor(y|ies)|aufgabe|task|backlog.?item|pbi/i;

function crit(raw) {
  let text = clean(raw, 400);
  if (!text) return null;
  const must = MUST.test(text);
  text = text.replace(new RegExp(MUST.source, 'gi'), ' ').replace(/\s+/g, ' ').trim();
  let hint = '';
  const m = text.match(/^(.+?)\s+(?:–|—|--|\|)\s+(.+)$/);
  if (m) { text = m[1].trim(); hint = m[2].trim(); }
  text = text.replace(/\*\*|__|`/g, '').slice(0, 160);
  if (!text) return null;
  return { id: 'c' + hash(text.toLowerCase()).toString(36), text, must, hint: hint.replace(/\*\*|__|`/g, '').slice(0, 200) };
}

/** Text (Markdown/Text) oder JSON → { name, sets: { story: [...], epic: [...] } } */
export function parseDor(text, fileName = '') {
  const raw = String(text || '').replace(/^﻿/, '');
  if (/\.json$/i.test(fileName) || /^\s*[{[]/.test(raw)) {
    let j;
    try { j = JSON.parse(raw); } catch { throw new Error('Die JSON-Datei ist nicht lesbar.'); }
    const list = (a) => (Array.isArray(a) ? a : []).map((x) => (typeof x === 'string' ? crit(x) : x && crit(`${x.must ? '(Pflicht) ' : ''}${x.text || ''}${x.hint ? ' – ' + x.hint : ''}`))).filter(Boolean);
    const story = list(Array.isArray(j) ? j : j.story || j.Story || j.criteria);
    const epic = list(j.epic || j.Epic || j.feature);
    return finish(clean(j.name || j.title, 80), story, epic.length ? epic : null);
  }
  let name = '';
  const sections = []; // { head, items }
  let cur = null;
  for (const line of raw.split(/\r?\n/)) {
    const l = line.trim();
    if (!l) continue;
    let m;
    if ((m = l.match(/^#\s+(.+)/))) { if (!name) name = clean(m[1], 80); continue; }
    if ((m = l.match(/^#{2,6}\s+(.+)/)) || (m = l.match(/^([^-*•\d].{0,40}):$/))) { cur = { head: m[1], items: [] }; sections.push(cur); continue; }
    if ((m = l.match(/^(?:[-*•]|\d+[.)])\s+(?:\[[ xX]?\]\s*)?(.+)/))) {
      if (!cur) { cur = { head: '', items: [] }; sections.push(cur); }
      cur.items.push(m[1]);
      continue;
    }
    // Lose Zeilen nur in reinen Textdateien ohne Listen: eine Zeile = ein Kriterium
    if (/\.txt$/i.test(fileName) && !/^[A-ZÄÖÜ].*[.:]$/.test(l)) {
      if (!cur) { cur = { head: '', items: [] }; sections.push(cur); }
      cur.items.push(l);
    }
  }
  // Abschnitte mit passendem Namen haben Vorrang („## Story“, „## Epic“). Sonst nach Reihenfolge.
  const valid = sections.map((s) => ({ head: s.head, items: s.items.map(crit).filter(Boolean) })).filter((s) => s.items.length);
  const epicSec = valid.find((s) => EPIC.test(s.head)) || null;
  let storySec = valid.find((s) => STORY.test(s.head) && !EPIC.test(s.head)) || null;
  if (!storySec) {
    const rest = valid.filter((s) => s !== epicSec);
    storySec = rest.find((s) => s.head) || rest[0] || null;
  }
  if (!storySec && epicSec) return finish(name, epicSec.items, null);
  return finish(name, storySec?.items || [], epicSec?.items || null);
}

function finish(name, story, epic) {
  const dedupe = (a) => { const seen = new Set(); return a.filter((c) => !seen.has(c.id) && seen.add(c.id)).slice(0, MAX_CRIT); };
  story = dedupe(story);
  if (!story.length) throw new Error('Keine Kriterien gefunden. Eine Zeile pro Kriterium, als Liste („- …“).');
  return { name: name || DOR_NAME, sets: { story, epic: dedupe(epic || story) } };
}

/** Eine DoR aus dem Netz (Gast-Sicht) vor dem Speichern im Raum prüfen und begrenzen. */
export function sanitizeDor(d) {
  try {
    const list = (a) => (Array.isArray(a) ? a : []).slice(0, MAX_CRIT).map((c) => crit(`${c?.must ? '(Pflicht) ' : ''}${c?.text || ''}${c?.hint ? ' – ' + c.hint : ''}`)).filter(Boolean);
    const story = list(d?.sets?.story);
    if (!story.length) return null;
    const epic = list(d?.sets?.epic);
    return { name: clean(d?.name, 80) || DOR_NAME, source: clean(d?.source, 40) || 'Eigene', sets: { story, epic: epic.length ? epic : story } };
  } catch { return null; }
}

/* ---------- Laden & Merken ---------- */

let active = null; // { name, source, sets, text }

export async function loadDor() {
  const own = localStorage.getItem(KEY);
  if (own) {
    try { active = { ...parseDor(own), source: 'Eigene (dieser Browser)', text: own, own: true }; return active; } catch { localStorage.removeItem(KEY); }
  }
  try {
    const r = await fetch(DOR_URL, { cache: 'no-store' });
    if (r.ok) {
      const t = await r.text();
      if (!/<html/i.test(t.slice(0, 300))) { active = { ...parseDor(t, DOR_URL), source: 'Server (dor.md)', text: t }; return active; }
    }
  } catch { /* offline oder Datei fehlt */ }
  active = { ...parseDor(FALLBACK), source: 'Standard-Vorlage', text: FALLBACK };
  return active;
}

export const activeDor = () => active || { ...parseDor(FALLBACK), source: 'Standard-Vorlage', text: FALLBACK };

export function saveOwnDor(text, fileName = '') {
  const d = parseDor(text, fileName); // wirft bei Unsinn
  const md = dorToMd(d); // einheitlich als Markdown merken – egal ob .md, .txt oder .json kam
  localStorage.setItem(KEY, md);
  active = { ...d, source: 'Eigene (dieser Browser)', text: md, own: true };
  return active;
}

export function dorToMd(d) {
  const line = (c) => `- [ ] ${c.text}${c.must ? ' (Pflicht)' : ''}${c.hint ? ` – ${c.hint}` : ''}`;
  return `# ${d.name}\n\n## Story\n\n${d.sets.story.map(line).join('\n')}\n\n## Epic\n\n${d.sets.epic.map(line).join('\n')}\n`;
}
export function resetOwnDor() { localStorage.removeItem(KEY); return loadDor(); }

/** Was in den Raum wandert: ohne den Rohtext. */
export const roomDor = (d = activeDor()) => ({ name: d.name, source: d.source, sets: d.sets });

/* ---------- Reifegrad ---------- */

export const LEVELS = {
  unchecked: { label: 'Ungeprüft', tone: 'none' },
  not: { label: 'Nicht bereit', tone: 'rose' },
  almost: { label: 'Fast bereit', tone: 'sand' },
  ready: { label: 'Bereit', tone: 'mint' },
};

export const critsFor = (dor, kind) => dor?.sets?.[kind === 'epic' ? 'epic' : 'story'] || dor?.sets?.story || [];

/**
 * Reifegrad: Bereit = alle Pflicht-Kriterien erfüllt und mind. 80 % insgesamt.
 * Fast bereit = keine Pflicht verletzt und mind. 50 %. Sonst nicht bereit.
 * „Trifft nicht zu“ zählt nicht mit.
 */
export function maturity(item, dor) {
  const list = critsFor(dor, item.kind);
  let met = 0, miss = 0, na = 0, open = 0, mustMiss = 0, mustOpen = 0;
  const missing = [];
  for (const c of list) {
    const v = item.dor?.[c.id];
    if (v === 1) met++;
    else if (v === 0) { miss++; missing.push(c.text); if (c.must) mustMiss++; }
    else if (v === -1) na++;
    else { open++; if (c.must) mustOpen++; }
  }
  const total = list.length - na;
  const pct = total > 0 ? Math.round((met / total) * 100) : 100;
  let level;
  if (met + miss + na === 0) level = 'unchecked';
  else if (!mustMiss && !mustOpen && pct >= 80) level = 'ready';
  else if (!mustMiss && pct >= 50) level = 'almost';
  else level = 'not';
  return { level, ...LEVELS[level], pct, met, miss, na, open, count: list.length, missing };
}

