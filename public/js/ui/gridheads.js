// Köpfe am Raster (grid.js): oben die Schritte, links die Bahnen. Anlegen, benennen, schieben, löschen direkt am Board.
// Die Köpfe liegen in der Welt des Boards und folgen dem Layout, wenn Felder wachsen.

import { icon } from '../formats.js';
import { POOL, LABEL_MAX, gridOpen, laneName } from '../grid.js';
import { esc, uid } from '../util.js';

const TOP = 104, LEFT = 196; // so weit ragen die Köpfe über die Felder hinaus

export function gridHeads(layer, ctx) {
  const els = new Map(); // 'cols:id' | 'lanes:id' | 'add' -> Element
  let v = null, fmt = null, step = null, lay = null, editing = null, wanted = null;

  const can = (what) => v?.phase === 'retro' && !v.isAi && gridOpen(step, what, v.isMod);
  const lanesOn = () => v.grid.lanes.length > 1 || (can('lanes') && !!step.grid?.includes('lanes'));
  const listOf = (what) => v.grid[what];

  function inner(what, x, i) {
    const g = fmt.grid[what], own = can(what) && x.id !== POOL, name = what === 'lanes' ? laneName(fmt, x) : x.label;
    const full = v.notes.some((n) => n.zone && fmt.zones.find((z) => z.id === n.zone)?.[what === 'lanes' ? 'laneId' : 'colId'] === x.id);
    const text = name ? esc(name) : `<i>${i === 0 && g.first ? esc(g.first) : `${esc(g.one)} …`}</i>`;
    const b = (k, ic, title, off) => `<button data-g="${k}" title="${title}" aria-label="${title}" ${off ? 'disabled' : ''}>${icon(ic)}</button>`;
    const tools = !own ? '' : `<span class="gh-tools">${what === 'cols' ? b('left', 'chevl', 'Nach links', i === 0) + b('right', 'chevr', 'Nach rechts', i === listOf(what).length - 1) : ''}${b('name', 'edit', 'Umbenennen')}${listOf(what).length > 1 ? b('del', 'trash', full ? 'Löschen geht erst, wenn keine Zettel mehr darunter liegen' : 'Löschen', full) : ''}</span>`;
    return `${own ? `<button class="gh-name" data-g="name" title="Umbenennen">${text}</button>` : `<span class="gh-name">${text}</span>`}${tools}`;
  }

  function paint(key, cls, html) {
    let e = els.get(key);
    if (!e) { e = document.createElement('div'); e.dataset.key = key; layer.appendChild(e); els.set(key, e); }
    if (editing === key && e.querySelector('textarea')) return;
    if (e.className !== cls) e.className = cls;
    if (e._h !== html) { e._h = html; e.innerHTML = html; }
  }

  function update(nv, f, st) {
    v = nv; fmt = f; step = st;
    layer.hidden = !fmt?.grid;
    if (!fmt?.grid) return;
    const seen = new Set();
    const put = (key, cls, html) => { seen.add(key); paint(key, cls, html); };
    v.grid.cols.forEach((c, i) => put(`cols:${c.id}`, `gh gh-col${c.label ? '' : ' empty'}`, inner('cols', c, i)));
    if (lanesOn()) v.grid.lanes.forEach((l, i) => put(`lanes:${l.id}`, `gh gh-lane${l.id === POOL ? ' pool' : ''}`, inner('lanes', l, i)));
    if (can('cols')) put('add-cols', 'gh-plus', `<button data-g="add" data-what="cols">${icon('plus')} ${esc(fmt.grid.cols.one)}</button>`);
    if (lanesOn() && can('lanes')) put('add-lanes', 'gh-plus', `<button data-g="add" data-what="lanes" title="Entsteht über „${esc(fmt.grid.lanes.pool)}“">${icon('plus')} ${esc(fmt.grid.lanes.one)}</button>`);
    for (const [key, e] of els) if (!seen.has(key)) { if (editing === key) editing = null; els.delete(key); e.remove(); }
  }

  /** Köpfe an die Felder setzen. Danach, falls gerade angelegt: gleich benennen. */
  function place(l) {
    lay = l;
    if (!fmt?.grid || !lay) return;
    const at = (e, x, y, w) => { if (e) Object.assign(e.style, { left: `${x}px`, top: `${y}px`, ...(w ? { width: `${w}px` } : {}) }); };
    const r = (c, l2) => lay.rect(`${c.id}-${l2.id}`), { cols, lanes } = v.grid, last = r(cols.at(-1), lanes[0]), first = r(cols[0], lanes[0]);
    if (!first || !last) return;
    for (const c of cols) { const q = r(c, lanes[0]); at(els.get(`cols:${c.id}`), q.x, q.y - TOP, q.w); }
    for (const x of lanes) at(els.get(`lanes:${x.id}`), first.x - LEFT, r(cols[0], x).y, LEFT - 16);
    at(els.get('add-cols'), last.x + last.w + 16, last.y - TOP);
    at(els.get('add-lanes'), first.x - LEFT, r(cols[0], lanes.at(-1)).y + 74);
    if (wanted && els.has(wanted)) { const k = wanted; wanted = null; start(k); }
  }

  function start(key) {
    const e = els.get(key), [what, id] = key.split(':'), x = listOf(what)?.find((q) => q.id === id);
    if (!e || !x || !can(what) || id === POOL || editing === key) return;
    commit();
    editing = key;
    const ta = document.createElement('textarea');
    Object.assign(ta, { value: x.label, maxLength: LABEL_MAX, rows: 2, name: 'search-step', autocomplete: 'off', placeholder: what === 'cols' ? 'Was tut die Person?' : 'Name' });
    ta.setAttribute('aria-label', `${fmt.grid[what].one} benennen`);
    e._h = null;
    e.classList.add('editing');
    e.replaceChildren(ta);
    ta.addEventListener('keydown', (ev) => {
      ev.stopPropagation();
      if ((ev.key === 'Enter' && !ev.shiftKey) || ev.key === 'Escape') { ev.preventDefault(); commit(); }
    });
    ta.addEventListener('blur', () => { if (editing === key && ta.isConnected) commit(); });
    ta.focus({ preventScroll: true });
    ta.select();
    ctx.onEdit({ x: e.offsetLeft, y: e.offsetTop, w: e.offsetWidth, h: e.offsetHeight });
  }

  function commit() {
    const key = editing;
    if (!key) return;
    editing = null;
    const [what, id] = key.split(':'), list = listOf(what), x = list.find((q) => q.id === id), label = els.get(key)?.querySelector('textarea')?.value.replace(/\s+/g, ' ').trim() || '';
    if (x && label && label !== x.label) { ctx.send({ t: 'grid', do: 'name', what, id, label }); x.label = label; } // sofort zeigen, der Host bestätigt gleich
    else if (x && !label && !x.label && list.length > 1) ctx.send({ t: 'grid', do: 'del', what, id }); // leer angelegt und nicht benannt
    update(v, fmt, step);
  }

  function add(what) {
    if (!can(what)) return;
    commit();
    const blank = what === 'cols' && v.grid.cols.length === 1 && !v.grid.cols[0].label ? v.grid.cols[0] : null; // der erste Schritt ist schon da
    if (blank) return start(`cols:${blank.id}`);
    const id = uid(8);
    wanted = `${what}:${id}`;
    ctx.send({ t: 'grid', do: 'add', what, id });
  }

  layer.addEventListener('click', (e) => {
    const b = e.target.closest('[data-g]');
    if (!b) return;
    const k = b.dataset.g;
    if (k === 'add') return add(b.dataset.what);
    const key = b.closest('[data-key]').dataset.key, [what, id] = key.split(':');
    if (k === 'name') start(key);
    else if (k === 'del') ctx.send({ t: 'grid', do: 'del', what, id });
    else ctx.send({ t: 'grid', do: 'move', what, id, d: k === 'left' ? -1 : 1 });
  });

  return {
    update, place, add, commit,
    /** So viel Platz brauchen die Köpfe rund um die Felder, beim Einpassen. */
    pad: () => (fmt?.grid ? { l: lanesOn() ? LEFT : 0, t: TOP, r: can('cols') ? 130 : 0 } : { l: 0, t: 0, r: 0 }),
    can,
  };
}
