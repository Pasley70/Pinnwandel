// Karten mit Bedeutung: Typ, Quelle, Bezüge und Prüfstatus an einem Zettel. Reine Daten und Prüfungen, ohne DOM.
// Ein Format schaltet sie mit `cards` frei (formats.js). Alles ist optional: Ein Zettel ohne Felder bleibt ein Zettel.
//   type    Schlüssel aus CARD_TYPES. Hängt nie am Feld, in dem der Zettel liegt.
//   source  Woher wissen wir das? Freier Text, darin darf eine Webadresse stehen
//   refs    IDs anderer Zettel. Sie überstehen Stapeln und Verschieben
//   status  nur bei Typen mit check. Fehlt er, ist die Karte offen
//   brief   Auftrag, aus dem sie zurückkam (briefing.js), rid = Nummer des Ergebnisses darin
//   made    'ai' = laut Einreicher:in mit KI entstanden. Eine Angabe, kein Nachweis

export const CARD_TYPES = {
  observation: { name: 'Beobachtung', icon: 'eye', ask: 'Was habt ihr gesehen oder gehört?' },
  question: { name: 'Frage', icon: 'ask', ask: 'Was müssen wir herausfinden?' },
  hypothesis: { name: 'Hypothese', icon: 'why', check: true, ask: 'Was vermuten wir? Es muss sich prüfen lassen.' },
  evidence: { name: 'Evidenz', icon: 'clipboard', check: true, ask: 'Was wissen wir, und woher? Auch Testergebnisse.' },
  problem: { name: 'Problem', icon: 'flag', ask: 'Wer hat welches Problem?' },
  idea: { name: 'Idee', icon: 'spark', ask: 'Wie könnten wir es lösen?' },
  prototype: { name: 'Prototyp', icon: 'cards', ask: 'Was lässt sich ausprobieren? Der Link kommt in die Quelle.' },
};
export const CARD_ORDER = Object.keys(CARD_TYPES);
export const typeOf = (n) => (Object.hasOwn(CARD_TYPES, n?.type || '') ? CARD_TYPES[n.type] : null);

export const STATUS = { supported: 'gestützt', refuted: 'widerlegt', unclear: 'unklar' };
export const OPEN = 'offen';
/** Prüfstatus als Wort. Leer bei Karten, die nichts zu prüfen haben. */
export const statusText = (n) => (typeOf(n)?.check ? STATUS[n.status] || OPEN : '');

export const SOURCE_MAX = 200;
export const REFS_MAX = 5;

export const cleanType = (fmt, t) => (typeof t === 'string' && fmt?.cards?.includes(t) ? t : null);
export const cleanStatus = (t) => (typeof t === 'string' && Object.hasOwn(STATUS, t) ? t : null);
export const cleanSource = (t) => (typeof t === 'string' ? t.replace(/\s+/g, ' ').trim().slice(0, SOURCE_MAX) : '');

/** Die erste Webadresse in einer Quelle, nur http und https. Sonst null. */
export function sourceUrl(t) {
  const hit = /https?:\/\/[^\s<>"'„“]+/i.exec(t || '')?.[0].replace(/[).,;:!?]+$/, '');
  if (!hit) return null;
  try {
    const u = new URL(hit);
    return ['http:', 'https:'].includes(u.protocol) && !u.username && !u.password ? { href: u.href, text: hit } : null;
  } catch { return null; }
}

/** Hängt dieser Zettel oder Stapel an nichts Früherem? Nur bei Formaten mit `derive`, nie im ersten Feld. */
export const isLoose = (fmt, items) => !!fmt?.derive && fmt.zones.findIndex((z) => z.id === items[0]?.zone) > 0
  && items.some((n) => n.text) && !items.some((n) => n.ghost || n.refs?.length);

/** Alles zu einer Karte in einer Zeile, für Ergebnis und Auftrag. find(id) liefert den Zettel zu einem Bezug. */
export function cardLine(n, find = () => null) {
  const short = (t) => (t.length > 60 ? `${t.slice(0, 60)}…` : t).replace(/\s+/g, ' ');
  const refs = (n.refs || []).map((id) => find(id)?.text).filter(Boolean).map((t) => `„${short(t)}“`);
  return [
    [typeOf(n)?.name, statusText(n)].filter(Boolean).join(', '),
    n.source && `Quelle: ${n.source}`,
    refs.length && `Bezug: ${refs.join(', ')}`,
    n.made === 'ai' && 'mit KI entstanden',
  ].filter(Boolean).join(' · ');
}
