// Große Nachrichten in Teilen verschicken. PeerJS lehnt im JSON-Modus alles ab 16.300 Bytes ab und meldet einen Fehler,
// die Verbindung gilt dann als kaputt. Der Stand eines Raums ist schnell größer: ab etwa 26 Items oder 74 Zetteln.
// Die Leitung liefert zuverlässig und der Reihe nach, darum genügt einfaches Anhängen.

const LIMIT = 15000; // Bytes, mit Abstand zur Grenze
const SLICE = 4500; // Zeichen: höchstens 3 Bytes je Zeichen, dazu etwas Luft für Maskierung
const MAX_PARTS = 1000; // rund 4,5 Millionen Zeichen
const enc = new TextEncoder();

/** Nachricht → Liste von Nachrichten, die einzeln durch die Leitung passen. Kleine bleiben, wie sie sind. */
export function pack(m) {
  const s = JSON.stringify(m);
  if (s.length < LIMIT / 3 || enc.encode(s).length < LIMIT) return [m];
  const of = Math.ceil(s.length / SLICE);
  return Array.from({ length: of }, (_, i) => ({ t: 'part', i, of, d: s.slice(i * SLICE, (i + 1) * SLICE) }));
}

/** Empfänger einer Verbindung: gibt die ganze Nachricht zurück, oder null, solange noch Teile fehlen. */
export function unpacker() {
  let buf = [];
  return (m) => {
    if (m?.t !== 'part') return m;
    if (m.i === 0) buf = [];
    if (m.i !== buf.length || typeof m.d !== 'string' || !(m.of <= MAX_PARTS)) { buf = []; return null; }
    buf.push(m.d);
    if (buf.length < m.of) return null;
    const s = buf.join('');
    buf = [];
    try { return JSON.parse(s); } catch { return null; }
  };
}
