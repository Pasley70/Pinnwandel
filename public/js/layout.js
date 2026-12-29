// Wachsende Spalten – reine Rechnung ohne DOM, bei allen gleich.
//
// Ragt ein Zettel über den Rand seines Felds, wächst das Feld (Breite oder Höhe) und schiebt
// die Nachbarn beiseite: wächst es nach rechts, rücken die Felder rechts davon nach rechts;
// nach links entsprechend nach links. Wächst eins nach unten oder oben, wachsen alle mit –
// die Reihe bleibt gleich hoch. Fehlt der Grund, schrumpft alles bis zur Grundgröße zurück.
//
// Dafür speichern Zettel ihre Lage im Grundraster des Formats plus einen Anker `az`:
//   az = Feld, in dem (oder überlappend mit dem) der Zettel liegt → wandert mit dem Feld mit
//        und bestimmt dessen Größe.
//   az = null → liegt frei daneben, ändert keine Feldgröße, rückt aber mit, wie sich die
//        Felder um ihn herum dehnen (wie die Pfeile dazwischen).
// Gezeichnet wird die Welt-Lage = Grundraster + Verschiebung.
//
// Liegen Felder auch untereinander (grid.js: `col` und `row` am Feld), gilt für Zeilen dasselbe wie für Spalten:
// Eine Spalte ist überall gleich breit, eine Zeile überall gleich hoch.

import { NOTE_W, NOTE_H } from './formats.js';

export const PAD = 20;   // Luft zwischen Zettel und Feldrand
export const HEAD = 100; // Kopf des Felds (Titel, Frage): Zettel darüber schieben das Feld nach oben

const area = (a, b) =>
  Math.max(0, Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x)) *
  Math.max(0, Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y));

/** Feld mit der größten Überdeckung – oder null, wenn der Zettel kein Feld berührt. */
export function overlapZone(rects, x, y, w = NOTE_W, h = NOTE_H) {
  let best = null, top = 0;
  for (const r of rects) {
    const a = area({ x, y, w, h }, r);
    if (a > top) { top = a; best = r.id; }
  }
  return best;
}

export const isFree = (x, y, list) => !list.some((n) => Math.abs(n.x - x) < NOTE_W - 30 && n.y - y < NOTE_H && y - n.y < (n.h ? n.h + 6 : NOTE_H - 20));

/** Geschätzte Höhe eines Zettels, wo niemand messen kann (Schnittstelle, Proberaum, noch nicht gezeichnet). */
export const guessH = (n) => Math.max(NOTE_H, 46 + Math.ceil((n.text || '').length / 16) * 21 + (n.type || n.source ? 26 : 0));

/** Freier Platz in einem Feld (Grundraster). Ist es voll, geht es nach unten weiter, das Feld wächst mit. list: Zettel, um dx verschoben. */
export function freeSpot(z, list, dx = 0) {
  const gx = NOTE_W + 12, gy = NOTE_H + 14;
  const cols = Math.max(1, Math.floor((z.w - 24 + 12) / gx));
  const x0 = z.x + Math.round((z.w - (cols * gx - 12)) / 2);
  const top = z.head ? z.head + 8 : 112; // unter Titel + Frage des Felds
  for (let r = 0; r < 40; r++) {
    for (let c = 0; c < cols; c++) {
      const x = x0 + c * gx, y = z.y + top + r * gy;
      if (isFree(x + dx, y, list)) return { x, y };
    }
  }
  const k = list.length % 12;
  return { x: z.x + 20 + (k % 4) * 18, y: z.y + top + k * 14 };
}

/** Anker eines Zettels. Alte Räume kennen `az` nicht: dann zählt die Lage im Grundraster. */
export const anchorOf = (n, fmt) => (n.az !== undefined ? n.az : overlapZone(fmt.zones, n.x, n.y));

// Stückweise lineare, streng steigende Abbildung über Stützstellen [basis, welt]; außen Steigung 1.
function pwl(knots) {
  const run = (i, o) => (t) => {
    const k0 = knots[0], kn = knots[knots.length - 1];
    if (t <= k0[i]) return t + k0[o] - k0[i];
    for (let j = 1; j < knots.length; j++) {
      const a = knots[j - 1], b = knots[j];
      if (t <= b[i]) return b[i] === a[i] ? b[o] : a[o] + ((t - a[i]) * (b[o] - a[o])) / (b[i] - a[i]);
    }
    return t + kn[o] - kn[i];
  };
  return { fwd: run(0, 1), inv: run(1, 0) };
}

/**
 * Layout für die aktuellen Zettel.
 * @param fmt     Format (Grundraster: fmt.zones)
 * @param roots   Zettel bzw. Stapel-Wurzeln mit x, y (Grundraster) und az
 * @param heightOf  id -> gezeichnete Höhe (Stapel sind höher); fehlt sie, gilt NOTE_H
 */
export function computeLayout(fmt, roots, heightOf = () => NOTE_H) {
  const zs = [...fmt.zones].sort((a, b) => a.x - b.x).map((z, i) => ({ col: i, row: 0, ...z }));
  const byId = new Map(zs.map((z) => [z.id, z]));
  // Spalten und Zeilen: Lage im Grundraster und wie weit sie davor und dahinter wachsen.
  const line = (key, pos, size) => [...new Map(zs.map((z) => [z[key], { k: z[key], at: z[pos], len: z[size], pre: 0, post: 0, off: 0 }])).values()].sort((a, b) => a.k - b.k);
  const cols = line('col', 'x', 'w'), rows = line('row', 'y', 'h');
  const colOf = new Map(cols.map((c) => [c.k, c])), rowOf = new Map(rows.map((r) => [r.k, r]));

  for (const n of roots) {
    const z = byId.get(anchorOf(n, fmt));
    if (!z) continue;
    const c = colOf.get(z.col), r = rowOf.get(z.row);
    const h = heightOf(n.id) || NOTE_H;
    c.pre = Math.max(c.pre, Math.ceil(z.x + PAD - n.x));
    c.post = Math.max(c.post, Math.ceil(n.x + NOTE_W + PAD - (z.x + z.w)));
    r.pre = Math.max(r.pre, Math.ceil(z.y + (z.head ?? HEAD) - n.y));
    r.post = Math.max(r.post, Math.ceil(n.y + h + PAD - (z.y + z.h)));
  }
  // Wachstum nach rechts schiebt alles rechts davon, nach links alles links davon. Nach unten und oben genauso.
  for (const list of [cols, rows]) list.forEach((q, i) => {
    q.off = 0;
    list.forEach((o, j) => { if (j < i) q.off += o.post; else if (j > i) q.off -= o.pre; });
  });
  const shift = (az) => { const z = byId.get(az); return z ? { x: colOf.get(z.col).off, y: rowOf.get(z.row).off } : null; };

  const rects = zs.map((z) => {
    const c = colOf.get(z.col), r = rowOf.get(z.row);
    return { id: z.id, x: z.x + c.off - c.pre, y: z.y + r.off - r.pre, w: z.w + c.pre + c.post, h: z.h + r.pre + r.post };
  });

  // Freie Dinge (Zettel ohne Anker, Pfeile) dehnen sich mit: im Feldbereich anteilig, sonst parallel.
  const knots = (list) => pwl(list.flatMap((q) => [[q.at, q.at + q.off - q.pre], [q.at + q.len, q.at + q.len + q.off + q.post]]));
  const hx = knots(cols), vy = knots(rows);
  const cx = NOTE_W / 2, cy = NOTE_H / 2;

  return {
    rects,
    rect: (id) => rects.find((r) => r.id === id) || null,
    grown: [...cols, ...rows].some((q) => q.pre + q.post > 0),
    /** Welt-Lage (linke obere Ecke) eines Zettels */
    toWorld(n) {
      const o = shift(anchorOf(n, fmt));
      if (o) return { x: n.x + o.x, y: n.y + o.y };
      return { x: Math.round(hx.fwd(n.x + cx) - cx), y: Math.round(vy.fwd(n.y + cy) - cy) };
    },
    /** Zurück ins Grundraster – für eine Ablage an Welt-Lage (x, y) mit Anker az */
    toBase(x, y, az) {
      const o = shift(az);
      if (o) return { x: Math.round(x - o.x), y: Math.round(y - o.y) };
      return { x: Math.round(hx.inv(x + cx) - cx), y: Math.round(vy.inv(y + cy) - cy) };
    },
    /** Punkt (z. B. Pfeil-Mitte) aus dem Grundraster in die Welt */
    point: (x, y) => ({ x: hx.fwd(x), y: vy.fwd(y) }),
    /** Feld unter einem Welt-Punkt */
    zoneAt(x, y) { return rects.find((r) => x >= r.x && x <= r.x + r.w && y >= r.y && y <= r.y + r.h)?.id || null; },
    /** Anker für einen Zettel an Welt-Lage (x, y): Feld mit der größten Überdeckung */
    anchorAt: (x, y, h = NOTE_H) => overlapZone(rects, x, y, NOTE_W, h),
  };
}
