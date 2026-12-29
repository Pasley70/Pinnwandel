// Raster: Felder, die das Team im Raum selbst anlegt (User Story Mapping). Reine Rechnung ohne DOM.
//   Spalten = Schritte von links nach rechts, Bahnen = Abschnitte von oben nach unten. Ein Feld ist eine Zelle daraus.
//   Der Raum hält nur Namen und Reihenfolge ({ cols, lanes }), die Felder rechnet gridFormat daraus.
//   Ein Format bekommt ein Raster mit `grid: { cols: { one, first }, lanes: { one, pool } }`. Dazu je Schritt:
//     grid  – was alle dort anlegen und ändern dürfen: 'cols', 'lanes'. Die Moderation darf beides beim Schreiben und Besprechen.
//     lanes – nur diese Bahnen sind offen, [] = noch keine Zettel
//     split – beim Betreten entsteht die erste Bahn über der untersten

export const POOL = 'pool'; // unterste Bahn: noch nicht zugeordnet. Sie ist immer da
export const LABEL_MAX = 60;
const MAX = { cols: 20, lanes: 8 };
const W = 216, H = 250, GAP = 14, HEAD = 42;
const TONES = ['mint', 'sky', 'lilac', 'rose'];
const ID = /^[a-z0-9]{2,24}$/;

export const freshGrid = (id) => ({ cols: [{ id, label: '' }], lanes: [{ id: POOL, label: '' }] });
const cleanLabel = (s) => String(s ?? '').replace(/\s+/g, ' ').trim().slice(0, LABEL_MAX);
export const colName = (c) => c.label || 'Ohne Namen';
export const laneName = (f, l) => (l.id === POOL ? f.grid.lanes.pool : l.label);

const cache = new Map(); // gleiche Namen, gleiches Format: Die Ansicht erkennt daran, ob sich etwas geändert hat
/** Format mit den Feldern dieses Raums. */
export function gridFormat(f, grid) {
  const g = grid || freshGrid('s1'), key = f.id + JSON.stringify(g);
  const hit = cache.get(key);
  if (hit) return hit;
  const zones = g.cols.flatMap((c, col) => g.lanes.map((l, row) => ({
    id: `${c.id}-${l.id}`, colId: c.id, laneId: l.id, col, row, head: HEAD,
    label: g.lanes.length > 1 ? `${colName(c)} · ${laneName(f, l)}` : colName(c), hint: laneName(f, l),
    tone: l.id === POOL ? 'sand' : TONES[row % TONES.length],
    x: col * (W + GAP), y: row * (H + GAP), w: W, h: H,
  })));
  const steps = f.steps.map((s) => (s.lanes ? { ...s, zones: zones.filter((z) => s.lanes.includes(z.laneId)).map((z) => z.id) } : s));
  const out = { ...f, zones, steps };
  if (cache.size > 20) cache.clear();
  cache.set(key, out);
  return out;
}

/** Darf hier jemand Spalten oder Bahnen ändern? what: 'cols' oder 'lanes' */
export const gridOpen = (step, what, mod) => ['write', 'discuss'].includes(step?.type) && (mod || !!step.grid?.includes(what));

/**
 * Eine Änderung am Raster. Gibt das neue Raster zurück, oder null, wenn sie nicht geht.
 * m: { do: 'add'|'name'|'move'|'del', what, id, label?, d? }. busy(colId, laneId): Liegt dort noch etwas?
 */
export function editGrid(f, grid, m, busy = () => false) {
  if (!Object.hasOwn(MAX, m.what)) return null;
  const list = [...grid[m.what]], i = list.findIndex((x) => x.id === m.id), label = cleanLabel(m.label), lanes = m.what === 'lanes';
  if (m.do === 'add') {
    if (i >= 0 || typeof m.id !== 'string' || !ID.test(m.id) || list.length >= MAX[m.what]) return null;
    if (lanes) list.splice(list.length - 1, 0, { id: m.id, label: label || `${f.grid.lanes.one} ${list.length}` }); // über der untersten
    else list.push({ id: m.id, label });
  } else if (i < 0 || (lanes && m.id === POOL)) return null;
  else if (m.do === 'name') {
    if (!label || label === list[i].label) return null;
    list[i] = { ...list[i], label };
  } else if (m.do === 'move' && !lanes) {
    const to = i + (m.d > 0 ? 1 : -1);
    if (!list[to]) return null;
    [list[i], list[to]] = [list[to], list[i]];
  } else if (m.do === 'del') {
    if (list.length < 2 || busy(lanes ? null : m.id, lanes ? m.id : null)) return null;
    list.splice(i, 1);
  } else return null;
  return { ...grid, [m.what]: list };
}

/** Was liegt wo? Zahl der Stapel in der obersten Bahn, und welche Schritte dort noch leer sind. */
export function gridStats(v, fmt) {
  const { cols, lanes } = v.grid, top = lanes[0], roots = v.notes.filter((n) => !n.in);
  const at = (c, l) => roots.filter((n) => n.zone === `${c.id}-${l.id}`).length;
  return { cols: cols.filter((c) => c.label).length, cut: lanes.length > 1, top: laneName(fmt, top), stories: cols.reduce((a, c) => a + at(c, top), 0), gaps: cols.filter((c) => !at(c, top)).length };
}
export function gridStatus(v, fmt, step) {
  const s = gridStats(v, fmt), n = (k, one, many) => `${k} ${k === 1 ? one : many}`;
  if (step.lanes && !step.lanes.length) return n(s.cols, fmt.grid.cols.one, fmt.grid.cols.many);
  if (step.split && s.cut) return `${s.top}: ${n(s.stories, 'Story', 'Stories')}${s.stories && s.gaps ? ` · ${n(s.gaps, fmt.grid.cols.one, fmt.grid.cols.many)} noch ohne` : ''}`;
  return '';
}
/** Ist der Schritt so weit, dass „Weiter“ der nächste sinnvolle Griff ist? null = das Raster weiß es nicht. */
export function gridReady(v, fmt, step) {
  const s = gridStats(v, fmt);
  if (step.lanes && !step.lanes.length) return s.cols > 1;
  return step.split ? s.cut && s.stories > 0 && !s.gaps : null;
}
