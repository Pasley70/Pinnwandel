// Prüfung an der Leitung: Alles, was von einem anderen Browser kommt, geht hier durch, bevor es jemand benutzt.
// Beide Seiten brauchen das. Ein Gast kann der Moderation etwas unterschieben, und ein fremder Raum seinen Gästen.
//
// Grundsatz: Erlaubt ist, was bekannt ist. Freier Text darf nur unter den Schlüsseln in TEXT stehen, und den maskiert
// die Oberfläche mit esc(). Alles andere (Kennungen, Stufen, Farben) ist kurz und schlicht: ohne Zeichen, aus denen
// HTML oder CSS wird. Ein neues Feld mit freiem Text kommt in die Liste, sonst verliert es seine Sonderzeichen.
// tools/durchlauf.mjs prüft das.

/** Schlüssel mit freiem Text, samt allem, was darunter liegt (tally: Namen je Format, brief: Texte je Feld). */
const TEXT = new Set([
  'text', 'title', 'name', 'by', 'to', 'from', 'statusBy', 'editBy', 'tally', 'opts', 'say', 'label', 'hint',
  'intro', 'context', 'as', 'aiRole', 'owner', 'due', 'goal', 'source', 'brief', 'key', 'type', 'desc', 'ac', 'sp', 'status', 'prio', 'parent',
]);
const MARKUP = /[<>"'`&;(){}\\]/;
const MARKUP_ALL = new RegExp(MARKUP, 'g');
const MAX_DEPTH = 24; // ein Unterschied (patch.js) ist etwa doppelt so tief wie der Stand

/** Namen, die jedes Objekt schon mitbringt (constructor, __proto__, toString …). Als Kennung träfen sie etwas anderes. */
const builtin = (k) => k in Object.prototype;

function walk(o, text, depth) {
  for (const k of Object.keys(o)) {
    if (builtin(k) || MARKUP.test(k)) { delete o[k]; continue; }
    const v = o[k], free = text || TEXT.has(k);
    if (typeof v === 'string') { if (!free) o[k] = builtin(v) ? '' : v.replace(MARKUP_ALL, ''); }
    else if (v && typeof v === 'object') { if (depth >= MAX_DEPTH) delete o[k]; else walk(v, free, depth + 1); }
  }
}

/** Nachricht aus dem Netz säubern, an Ort und Stelle. Null, wenn es keine Nachricht ist. */
export function safeMessage(m) {
  if (!m || typeof m !== 'object' || Array.isArray(m)) return null;
  walk(m, false, 0);
  return m;
}

/** Eintrag einer Liste nach Kennung, nur wenn es ihn wirklich gibt: own({}, 'constructor') ist undefined. */
export const own = (map, id) => (typeof id === 'string' && Object.hasOwn(map, id) ? map[id] : undefined);
