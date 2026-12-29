// Das Board: ein bewusst einfaches Whiteboard.
//   Mausrad/Pinch = zoomen · Ziehen auf freier Fläche = verschieben · Doppelklick ins Feld = neue Notiz
//   Zettel ziehen = umsortieren · Zettel auf Zettel = Stapel · Klick auf markierten eigenen Zettel = bearbeiten
//   Bauen Felder aufeinander auf (derive): Am Loch unten rechts lässt sich eine neue, verknüpfte Karte herausziehen, in ein Feld weiter rechts.
//   Auf eine vorhandene Karte gezogen, verknüpft das Loch beide. Linien zeigen, was woran hängt. Klick auf ihren Endpunkt trennt.
//   Abstimmen = Klick auf Zettel oder Stapel
//   Alles auch per Tastatur (boardkeys.js)
//   Felder wachsen mit ihren Zetteln und schieben die Nachbarn beiseite (siehe layout.js).
//   Legt das Team die Felder selbst an (grid.js), stehen Schritte und Bahnen als Köpfe am Rand (gridheads.js).
//   Zettel liegen im Grundraster (x, y + Anker az); gezeichnet wird die Welt-Lage aus dem Layout.

import { formatOf, NOTE_W, NOTE_H, zoneOf, zoneIdx, activeZone, isIdle, isFrozen, icon, levelDots } from '../formats.js';
import { stacks, rootIdOf } from '../stacks.js';
import { computeLayout, anchorOf, freeSpot, isFree } from '../layout.js';
import { esc, uid, throttle, clamp, hash } from '../util.js';
import { toast, byline, flash } from './common.js';
import { isLoose, REFS_MAX } from '../cards.js';
import { cardMeta, cardDialog, orderDialog } from './cards.js';
import { gridHeads } from './gridheads.js';
import { boardKeys, nextTo } from './boardkeys.js';

const MINZ = 0.2, MAXZ = 2.5;
const STACK_HIT = 0.45; // Anteil Überdeckung, ab dem zwei Zettel verschmelzen
const HOLE = 20;        // Mitte des Lochs, von rechts und unten am Zettel (wie .n-hole)
const LINE_CHARS = 20;  // so viele Zeichen passen etwa in eine Zeile: für die grauen Linien verdeckter Zettel

export function boardScreen(el, ctx) {
  el.innerHTML = `
  <div class="board">
    <div class="viewport">
      <div class="world">
        <div class="l-zones"></div>
        <div class="l-deco"></div>
        <div class="l-heads" hidden></div>
        <svg class="l-links" aria-hidden="true"></svg>
        <div class="l-notes"></div>
        <svg class="l-links on" aria-hidden="true"></svg>
        <div class="l-ends"></div>
        <div class="l-cursors"></div>
      </div>
    </div>
    <div class="hint" aria-live="polite"></div>
    <div class="stage" hidden></div>
    <div class="kb-hint" id="kb-hint" hidden></div>
    <div class="sr" aria-live="polite"></div>
    <div class="toolbar" role="toolbar" aria-label="Board"></div>
    <div class="rules" hidden></div>
  </div>`;

  const $ = (s) => el.querySelector(s);
  const boardEl = $('.board'), vp = $('.viewport'), world = $('.world');
  const lZones = $('.l-zones'), lDeco = $('.l-deco'), lLinks = $('.l-links:not(.on)'), lLinksOn = $('.l-links.on'), // unter den Karten, die der markierten Karte darüber
     lEnds = $('.l-ends'), lNotes = $('.l-notes'), lCur = $('.l-cursors');
  const hintEl = $('.hint'), stageEl = $('.stage'), toolEl = $('.toolbar'), rulesEl = $('.rules');

  const heads = gridHeads($('.l-heads'), { send: ctx.send, onEdit: (p) => bring(p) });

  const srEl = $('.sr');
  const say = (t) => { srEl.textContent = ''; requestAnimationFrame(() => { srEl.textContent = t; }); }; // nur für Screenreader

  const cam = { x: 40, y: 80, z: 0.8 };
  let v = null, fmt = null, step = null, stepKey = null, fitted = false;
  // noteEls: Wurzel-ID -> Element (ein Element pro Stapel). byId: alle Zettel. groups: Wurzel-ID -> Stapel-Inhalt.
  const noteEls = new Map(), pending = new Map(), cursors = new Map(), pointers = new Map();
  let byId = new Map(), groups = new Map();
  // Layout der wachsenden Spalten + Welt-Lage jedes Stapels (Wurzel-ID -> {x, y, h})
  let lay = null, freshFormat = false;
  const wpos = new Map();
  let editing = null, selected = null, drag = null, pull = null, pulled = false, pan = null, pinch = null, dropZone = null;
  const sig = {};

  /* ---------- Kamera ---------- */

  function applyCam(glide) {
    if (glide) {
      world.classList.add('glide');
      clearTimeout(applyCam.t);
      applyCam.t = setTimeout(() => world.classList.remove('glide'), 480);
    }
    world.style.transform = `translate3d(${cam.x}px,${cam.y}px,0) scale(${cam.z})`;
    const g = 26 * cam.z;
    vp.style.backgroundSize = `${g}px ${g}px`;
    vp.style.backgroundPosition = `${cam.x}px ${cam.y}px`;
    cursors.forEach(placeCursor);
    const zl = toolEl.querySelector('[data-zl]');
    if (zl) zl.textContent = `${Math.round(cam.z * 100)}%`;
  }

  const rect = () => vp.getBoundingClientRect();
  function toWorld(cx, cy) {
    const r = rect();
    return { x: (cx - r.left - cam.x) / cam.z, y: (cy - r.top - cam.y) / cam.z };
  }
  function zoomAt(cx, cy, nz, glide) {
    const r = rect(), px = cx - r.left, py = cy - r.top;
    nz = clamp(nz, MINZ, MAXZ);
    cam.x = px - (px - cam.x) * (nz / cam.z);
    cam.y = py - (py - cam.y) * (nz / cam.z);
    cam.z = nz;
    applyCam(glide);
  }
  function zoomBy(f) { const r = rect(); zoomAt(r.left + r.width / 2, r.top + r.height / 2, cam.z * f, true); }

  function safeArea() {
    const r = rect();
    const right = v?.isMod && !ctx.ui.regieMin && r.width > 900 ? 352 : 32;
    const top = hintEl.hidden ? 32 : hintEl.offsetTop + hintEl.offsetHeight + 20;
    return { l: 32, t: top, r: right, b: 96, w: r.width, h: r.height };
  }

  const narrow = () => rect().width < 720;

  // Auf schmalen Screens: nur die Felder, um die es gerade geht.
  const zoneRects = () => lay?.rects || fmt.zones;
  function focusZones() {
    const ids = ['write', 'discuss'].includes(step?.type) ? step.zones : step?.type === 'vote' ? step.voteZones : null;
    const zs = ids ? zoneRects().filter((z) => ids.includes(z.id)) : [];
    return zs.length ? zs : zoneRects();
  }

  function fit(glide = true) {
    if (!fmt) return;
    const a = safeArea();
    if (!a.w) return;
    const aw = Math.max(160, a.w - a.l - a.r), ah = Math.max(160, a.h - a.t - a.b);
    const zs = narrow() ? focusZones() : zoneRects();
    const box = (list) => {
      const minX = Math.min(...list.map((z) => z.x)), minY = Math.min(...list.map((z) => z.y));
      const maxX = Math.max(...list.map((z) => z.x + z.w)), maxY = Math.max(...list.map((z) => z.y + z.h));
      return { minX, minY, bw: maxX - minX, bh: maxY - minY };
    };
    const p = heads.pad();
    if (narrow()) p.l = p.r = 0; // am Handy zählt der Platz für die Zettel
    let b = box(zs);
    // Zu klein zum Lesen? Dann erstes Feld zeigen, der Rest liegt seitlich.
    if (narrow() && Math.min(aw / b.bw, ah / b.bh) < 0.45) b = box([zs.find((z) => z.id === activeZone(fmt, step)) || zs[0]]);
    const minX = b.minX - p.l, minY = b.minY - p.t, bw = b.bw + p.l + p.r, bh = b.bh + p.t; // samt Köpfen am Raster
    cam.z = clamp(Math.min(aw / bw, ah / bh), MINZ, 1.1);
    cam.x = a.l + (aw - bw * cam.z) / 2 - minX * cam.z;
    cam.y = a.t + (ah - bh * cam.z) / 2 - minY * cam.z;
    applyCam(glide);
  }

  // Zettel ins Blickfeld holen, falls er außerhalb liegt.
  function ensureVisible(n) {
    const p = wpos.get(rootOf(n.id)) || lay?.toWorld(n) || n;
    bring({ x: p.x, y: p.y, w: NOTE_W, h: NOTE_H });
  }
  function bring(p) {
    const a = safeArea();
    const sx = cam.x + p.x * cam.z, sy = cam.y + p.y * cam.z;
    const w = p.w * cam.z, h = p.h * cam.z;
    if (sx >= a.l && sy >= a.t && sx + w <= a.w - a.r && sy + h <= a.h - a.b) return;
    cam.x = a.l + (a.w - a.l - a.r) / 2 - (p.x + p.w / 2) * cam.z;
    cam.y = a.t + (a.h - a.t - a.b) / 2 - (p.y + p.h / 2) * cam.z;
    applyCam(true);
  }

  /* ---------- Rechte ---------- */

  const inStep = (...types) => v?.phase === 'retro' && step && types.includes(step.type);
  // Offene Felder im Schritt (Schreiben & Besprechen). Ohne Angabe: alle. Die Moderation darf immer.
  const stepOpen = (zid) => !step?.zones || step.zones.includes(zid);
  const ice = (zid) => isFrozen(fmt, step, zid); // nicht dran und darum fest
  const canWriteZone = (zid) => !!zid && canAdd() && !ice(zid) && (v.isMod || stepOpen(zid));
  /** Gibt es in diesem Schritt überhaupt neue Zettel? [] = noch keine (Raster wird erst gebaut). */
  const canAdd = () => inStep('write', 'discuss') && !(step.zones && !step.zones.length);
  // Darf ein Zettel in dieses Feld wandern?
  const zoneOpen = (zid) => !zid || (!ice(zid) && (v.isMod || !inStep('write', 'discuss') || stepOpen(zid)));
  const itemsOf = (rid) => groups.get(rid) || (byId.has(rid) ? [byId.get(rid)] : []);
  const hasText = (rid) => itemsOf(rid).some((n) => n.text);
  const canMove = (n) => !!n && !n.ghost && !ice(n.zone) && v.phase === 'retro' && (v.isMod || n.mine || step?.type === 'discuss');
  const canEdit = (n) => !!n && !n.ghost && !ice(n.zone) && n.mine && inStep('write', 'discuss');
  const canDel = (n) => !!n && !n.ghost && !ice(n.zone) && (n.mine || v.isMod) && inStep('write', 'discuss');
  const canCard = (n) => !!fmt?.cards && !!n && !n.ghost && !!n.text && inStep('write', 'discuss');
  const canUnstack = (n) => !!n && !n.ghost && !ice(n.zone) && inStep('write', 'discuss') && (v.isMod || n.mine || step.type === 'discuss');
  // Herausziehen geht nur nach rechts in ein offenes Feld, und nur aus Karten, die schon alle lesen können.
  const rightOf = (src, zid) => zoneIdx(fmt, zid) > zoneIdx(fmt, src.zone);
  const canPullTo = (src, zid) => canWriteZone(zid) && rightOf(src, zid);
  const canPull = (n) => !!fmt?.derive && !!n && !n.ghost && !n.hid && !!n.text && !!n.zone && fmt.zones.some((z) => canPullTo(n, z.id));
  const pullFrom = (rid) => itemsOf(rid).find(canPull) || null; // ein Stapel hat ein Loch, es gehört zum obersten Zettel
  const canLink = (src, n) => canCard(n) && !ice(n.zone) && rightOf(src, n.zone);
  const canVote = (n) => !v.isAi && !!n && !n.ghost && hasText(n.id) && step?.type === 'vote' && (!step.voteZones || step.voteZones.includes(n.zone));
  const canUnvote = (n) => !v.isAi && !!n && !n.ghost && step?.type === 'vote' && n.myDots > 0; // auch wenn der Zettel inzwischen woanders liegt
  function canStackOnto(dragId, t) {
    if (!t || t.ghost || t.id === dragId || !inStep('write', 'discuss')) return false;
    if (!zoneOpen(t.zone)) return false; // Stapel in einem geschlossenen Feld
    if (step.type === 'discuss') return true;
    return [...itemsOf(dragId), ...itemsOf(t.id)].every((n) => n.mine || (v.isMod && !n.ghost));
  }
  const isDim = (zid) => isIdle(step, zid);

  /* ---------- Felder ---------- */

  function renderFormat() {
    lZones.innerHTML = fmt.zones.map((z) => `
      <section class="zone tone-${z.tone}" data-zone="${esc(z.id)}" style="left:${z.x}px;top:${z.y}px;width:${z.w}px;height:${z.h}px">
        <header${z.head ? ' class="slim"' : ''}>
          <div class="z-tx">${z.head ? `<p>${fmt.grid && v.grid.lanes.length > 1 ? esc(z.hint) : ''}</p></div>` : `<h3>${z.sign ? `<span class="z-sign">${z.sign}</span>` : ''}${esc(z.label)}</h3><p>${esc(z.hint)}</p></div>`}
          ${fmt.derive ? `<span class="z-ice" title="Dieses Feld ist gerade fest.">${icon('lock')}</span>` : ''}
          <button class="z-add" data-add="${esc(z.id)}" title="Neue Notiz in „${esc(z.label)}“ · oder Doppelklick ins Feld">${icon('plus')}<span>Notiz</span></button>
        </header>
      </section>`).join('');
    lDeco.innerHTML = fmt.deco || '';
    freshFormat = true;
  }

  function updateZones() {
    for (const zel of lZones.children) {
      const id = zel.dataset.zone;
      zel.classList.toggle('writable', canWriteZone(id));
      zel.classList.toggle('dim', isDim(id));
      zel.classList.toggle('frozen', ice(id));
    }
  }

  /* ---------- Zettel ---------- */

  function setPending(id, fields, seq) {
    pending.set(id, { ...(pending.get(id) || {}), ...fields, seq, at: Date.now() });
  }

  // Server-Stand + eigene, noch unbestätigte Änderungen.
  function merged() {
    const out = [], ids = new Set();
    for (const n of v.notes) {
      ids.add(n.id);
      const p = pending.get(n.id);
      if (p?.deleted) continue;
      if (!p) { out.push(n); continue; }
      const m = { ...n };
      if (p.x != null) { m.x = p.x; m.y = p.y; }
      if (p.text != null) m.text = p.text;
      if (p.z != null) m.z = p.z;
      if ('in' in p) m.in = p.in;
      if ('zone' in p && !p.isNew) m.zone = p.zone;
      if ('az' in p) m.az = p.az;
      out.push(m);
    }
    for (const [id, p] of pending) {
      if (p.isNew && !p.deleted && !ids.has(id)) out.push({ id, x: p.x, y: p.y, az: p.az ?? null, z: p.z, in: null, zone: p.zone, text: p.text ?? '', ...(p.refs ? { refs: p.refs } : {}), mine: true, myDots: 0, dots: null });
    }
    return out;
  }

  const noteOf = (id) => byId.get(id) || null;
  const rootOf = (id) => rootIdOf(byId, id);
  const elOf = (id) => noteEls.get(rootOf(id)) || null;
  const itemEl = (id) => lNotes.querySelector(`.n-item[data-item="${id}"]`);
  const toneOf = (zid) => zoneOf(fmt, zid)?.tone || 'paper';

  function ghostLines(id, len) {
    if (!len) return '<div class="g-dots"><i></i><i></i><i></i></div>';
    const lines = clamp(Math.ceil(len / LINE_CHARS), 1, 5);
    let h = hash(id), out = '';
    for (let i = 0; i < lines; i++) {
      h = (h * 9301 + 49297) % 233280;
      out += `<i style="width:${i === lines - 1 ? 30 + (h % 50) : 78 + (h % 20)}%"></i>`;
    }
    return `<div class="g-lines">${out}</div>`;
  }

  function makeNote(n) {
    const e = document.createElement('div');
    e.className = 'note';
    e.setAttribute('role', 'group');
    e.setAttribute('aria-describedby', 'kb-hint');
    e.dataset.id = n.id;
    e.innerHTML = `
      <div class="n-card">
        <div class="n-items"></div>
        <div class="n-stickers"></div>
        <div class="n-foot">
          <span class="n-by"></span>
          <span class="n-count">${icon('stack')}<b></b></span>
          <span class="n-tools">
            <button class="n-card-b" data-card title="Typ, Quelle und Bezüge" aria-label="Karte öffnen">${icon('clipboard')}</button>
            <button class="n-spot" data-spot title="Auf die Bühne holen" aria-label="Auf die Bühne">${icon('spot')}</button>
            <button class="n-del" data-del title="Löschen" aria-label="Löschen">${icon('x')}</button>
          </span>
          <span class="n-total"></span>
          <button class="n-minus" data-dot="-1" title="Punkt zurücknehmen" aria-label="Punkt zurücknehmen">${icon('minus')}</button>
        </div>
        <i class="n-stub"></i>
        <button class="n-hole" data-pull title="Neue Karte herausziehen" aria-label="Neue Karte daraus ableiten">${icon('plus')}</button>
      </div>`;
    return e;
  }

  function makeItem(id) {
    const ie = document.createElement('div');
    ie.className = 'n-item';
    ie.dataset.item = id;
    ie.innerHTML = `<div class="n-body"></div><div class="n-meta"></div>
      <div class="n-irow"><span class="n-by"></span><span class="n-iact">
        <button data-card title="Typ, Quelle und Bezüge" aria-label="Karte öffnen">${icon('clipboard')}</button>
        <button data-out title="Aus dem Stapel lösen" aria-label="Aus dem Stapel lösen">${icon('out')}</button>
        <button data-idel title="Diesen Zettel löschen" aria-label="Zettel löschen">${icon('x')}</button>
      </span></div>`;
    return ie;
  }

  function setBy(box, n) {
    const h = n && !n.ghost ? byline(n) : '';
    if (box._h !== h) { box._h = h; box.innerHTML = h; box.title = n?.by || ''; }
  }

  // Ein Zettel im Stapel: Text oder (verdeckt) graue Linien.
  function paintItem(e, ie, n, loose) {
    const by = ie.querySelector('.n-by');
    setBy(by, n);
    ie.classList.toggle('has-by', !!by._h);
    ie.classList.toggle('ghost', !!n.ghost);
    ie.querySelector('[data-out]').hidden = !canUnstack(n);
    ie.querySelector('[data-idel]').hidden = !canDel(n);
    ie.querySelector('[data-card]').hidden = !canCard(n);
    ie.classList.toggle('can-act', canUnstack(n) || canDel(n) || canCard(n));
    const meta = ie.querySelector('.n-meta'), mh = cardMeta(n, loose);
    if (meta._h !== mh) { meta._h = mh; meta.innerHTML = mh; }
    if (editing === n.id) return;
    const body = ie.querySelector('.n-body');
    if (n.ghost) {
      const k = 'g' + (n.len ? clamp(Math.ceil(n.len / LINE_CHARS), 1, 5) : 0);
      if (body.dataset.k !== k) { body.dataset.k = k; body.innerHTML = ghostLines(n.id, n.len); }
      return;
    }
    const t = n.text || '';
    const wasGhost = body.dataset.k?.startsWith('g');
    if (body.dataset.k !== 't' || body.textContent !== t) {
      body.dataset.k = 't';
      body.textContent = t;
      if (wasGhost) { e.classList.remove('reveal'); void e.offsetWidth; e.classList.add('reveal'); }
    }
    ie.classList.toggle('empty', !t);
  }

  function paintNote(e, n, items) {
    e._n = n;
    const tone = toneOf(n.zone);
    if (e.dataset.tone !== tone) e.dataset.tone = tone;
    const stacked = items.length > 1;
    e.classList.toggle('stacked', stacked);
    e.classList.toggle('ghost', items.every((x) => x.ghost));
    setBy(e.querySelector('.n-foot .n-by'), stacked ? null : n); // im Stapel steht der Name am einzelnen Zettel
    e.classList.toggle('spot', v.spotlight === n.id);
    e.classList.toggle('movable', canMove(n));
    e.classList.toggle('votable', canVote(n));
    e.classList.toggle('can-del', !stacked && canDel(n));
    e.classList.toggle('can-card', !stacked && canCard(n));
    const hole = items.some(canPull);
    e.classList.toggle('can-pull', hole);
    e.querySelector('.n-hole').disabled = !hole;
    e.classList.toggle('can-spot', v.isMod && step?.type === 'discuss' && !n.ghost);
    e.classList.toggle('sel', selected === n.id);
    e.classList.toggle('dimmed', step?.type === 'vote' && !canVote(n));

    // Zettel im Stapel abgleichen, ohne ein offenes Textfeld anzufassen.
    const box = e.querySelector('.n-items');
    const want = items.map((x) => x.id), loose = isLoose(fmt, items);
    const have = new Map([...box.children].map((c) => [c.dataset.item, c]));
    for (const [id, c] of have) if (!want.includes(id)) c.remove();
    want.forEach((id, i) => {
      let ie = have.get(id) || null;
      if (!ie) ie = itemEl(id) || makeItem(id); // aus einem anderen Stapel herübergewandert
      if (box.children[i] !== ie) box.insertBefore(ie, box.children[i] || null);
      paintItem(e, ie, items[i], loose);
    });

    e.querySelector('.n-count b').textContent = stacked ? String(items.length) : '';
    const st = e.querySelector('.n-stickers');
    const md = n.ghost ? 0 : n.myDots || 0;
    while (st.childElementCount < md) st.appendChild(document.createElement('i'));
    while (st.childElementCount > md) st.lastChild.remove();

    const tot = e.querySelector('.n-total');
    const showTot = n.dots != null && n.dots > 0;
    const tt = showTot ? `● ${n.dots}` : '';
    if (tot.textContent !== tt) tot.textContent = tt;
    tot.hidden = !showTot;
    e.classList.toggle('has-total', showTot);
    e.querySelector('.n-minus').hidden = !canUnvote(n);
  }

  function renderNotes() {
    const list = merged();
    byId = new Map(list.map((n) => [n.id, n]));
    const gs = stacks(list).sort((a, b) => (a.root.z || 0) - (b.root.z || 0));
    groups = new Map(gs.map((g) => [g.root.id, g.items]));
    const seen = new Set();
    gs.forEach((g, i) => {
      const n = g.root;
      seen.add(n.id);
      let e = noteEls.get(n.id);
      if (!e) {
        e = makeNote(n);
        noteEls.set(n.id, e);
        e.classList.add('enter');
        setTimeout(() => e.classList.remove('enter'), 400);
        lNotes.appendChild(e);
      }
      e.style.zIndex = i + 1; // zuletzt angelegt/bewegt = oben
      paintNote(e, n, g.items);
    });
    for (const [id, e] of noteEls) {
      if (seen.has(id)) continue;
      noteEls.delete(id);
      wpos.delete(id);
      if (selected === id) selected = null;
      e.classList.add('leaving');
      setTimeout(() => e.remove(), 200);
    }
    paintLinks();
    relayout();
    keys.update();
    // Bearbeiteter Zettel ist verschwunden oder umgezogen? Dann sauber beenden.
    if (editing && !itemEl(editing)?.querySelector('textarea')) { editing = null; renderNotes(); }
  }

  const hOf = (id) => noteEls.get(id)?.offsetHeight || NOTE_H;
  const place = (e, p) => { e.style.transform = `translate(${p.x}px,${p.y}px)`; };

  // Wachsende Spalten: Layout aus den Zetteln rechnen, dann Felder, Pfeile und Zettel an ihre Welt-Lage.
  function relayout() {
    if (!fmt) return;
    if (freshFormat) { // erster Aufbau: ohne Animation an Ort und Stelle
      freshFormat = false;
      boardEl.classList.add('no-trans');
      requestAnimationFrame(() => requestAnimationFrame(() => boardEl.classList.remove('no-trans')));
    }
    lay = computeLayout(fmt, roots(), hOf);
    for (const zel of lZones.children) {
      const r = lay.rect(zel.dataset.zone);
      const key = r && `${r.x},${r.y},${r.w},${r.h}`;
      if (!r || zel._r === key) continue;
      zel._r = key;
      Object.assign(zel.style, { left: `${r.x}px`, top: `${r.y}px`, width: `${r.w}px`, height: `${r.h}px` });
    }
    for (const d of lDeco.children) {
      if (d.dataset.x == null) continue;
      const half = (+d.dataset.s || 0) / 2;
      const p = lay.point(+d.dataset.x + half, +d.dataset.y + half);
      d.style.left = `${Math.round(p.x - half)}px`;
      d.style.top = `${Math.round(p.y - half)}px`;
    }
    for (const [id, e] of noteEls) {
      if (!e._n) continue;
      const p = lay.toWorld(e._n);
      wpos.set(id, { ...p, h: hOf(id) });
      if ((drag?.id === id && drag.moved) || e.classList.contains('remote')) continue; // folgt gerade dem Zeiger
      place(e, p);
    }
    heads.place(lay);
    drawLinks();
  }
  const relayoutSoon = () => { if (!relayoutSoon.r) relayoutSoon.r = requestAnimationFrame(() => { relayoutSoon.r = 0; relayout(); }); };

  function select(id) {
    if (selected === id) return;
    noteEls.get(selected)?.classList.remove('sel');
    selected = id;
    noteEls.get(id)?.classList.add('sel');
    keys.at(id);
    paintLinks();
    drawLinks();
  }

  /* ---------- Verbindungen: vom Loch der früheren Karte an die linke Kante der späteren ---------- */

  const livePos = (id) => (drag?.id === id && drag.moved ? drag : noteEls.get(id)?._live || wpos.get(id));
  const holeOf = (id) => { const p = livePos(id); return p && { x: p.x + NOTE_W - HOLE, y: p.y + hOf(id) - HOLE }; };
  function curve(a, b) {
    const x = a.x + HOLE, d = Math.max(40, Math.abs(b.x - x) / 2);
    return `M${a.x} ${a.y}H${x}C${x + d} ${a.y} ${b.x - d} ${b.y} ${b.x} ${b.y}`;
  }
  const lineTo = (a, b) => `<path d="${curve(a, b)}"/><rect x="${b.x - 9}" y="${b.y - 4}" width="10" height="8" rx="2"/>`;

  let hot = null; // Linie, über deren Endpunkt der Zeiger steht: 'Ziel|Quelle'
  /** Zettel im Stapel id, die an der Karte oder dem Stapel src hängen. Eine Linie kann für mehrere stehen. */
  const linkedTo = (id, src) => itemsOf(id).filter((n) => n.refs?.some((r) => rootOf(r) === src));
  const canCut = (id, src) => linkedTo(id, src).every((n) => canCard(n) && !ice(n.zone) && (n.mine || v.isMod));

  function drawLinks() {
    const out = new Set();
    let html = '', top = '', ends = '';
    for (const [id] of noteEls) {
      const to = livePos(id);
      if (!to) continue;
      const from = [...new Set(itemsOf(id).flatMap((n) => n.refs || []).map(rootOf))].filter((r) => r !== id && noteEls.has(r) && livePos(r))
        .map((r) => ({ r, a: holeOf(r) })).sort((p, q) => p.a.y - q.a.y);
      from.forEach(({ r, a }, i) => {
        out.add(r);
        const y = Math.round(to.y + (hOf(id) * (i + 1)) / (from.length + 1)), key = `${id}|${r}`, line = lineTo(a, { x: to.x, y });
        if (canCut(id, r)) ends += `<button class="l-end${selected === id ? ' on' : ''}" data-cut="${esc(key)}" style="left:${to.x - 4}px;top:${y}px" title="Verbindung trennen" aria-label="Verbindung trennen">${icon('x')}</button>`;
        if (selected === id || selected === r || hot === key) top += line; else html += line;
      });
    }
    if (sig.links !== html) { sig.links = html; lLinks.innerHTML = html; }
    if (sig.linksOn !== top) { sig.linksOn = top; lLinksOn.innerHTML = top; }
    if (sig.ends !== ends) { sig.ends = ends; lEnds.innerHTML = ends; }
    for (const [id, e] of noteEls) e.classList.toggle('has-out', out.has(id));
  }
  const drawSoon = () => { if (!drawSoon.r) drawSoon.r = requestAnimationFrame(() => { drawSoon.r = 0; drawLinks(); }); };

  // Ist eine Karte markiert, leuchten die Karten mit, an denen sie hängt und die an ihr hängen.
  function paintLinks() {
    const own = itemsOf(selected), ids = new Set(own.map((n) => n.id)), up = new Set(own.flatMap((n) => n.refs || []));
    for (const [id, e] of noteEls) e.classList.toggle('linked', id !== selected && itemsOf(id).some((n) => up.has(n.id) || n.refs?.some((r) => ids.has(r))));
  }

  const roots = () => [...noteEls.values()].map((e) => e._n).filter(Boolean);
  // Frei = kein anderer Stapel deckt die Stelle deutlich ab (Welt-Lagen, Höhe zählt mit).

  // Freier Platz im Feld (Grundraster). dx: so weit ist das Feld gerade verschoben.
  function freeIn(z, more = []) { // more: gerade vergebene Plätze (Grundraster), die noch nicht gezeichnet sind
    const dx = lay ? lay.toWorld({ x: 0, y: 0, az: z.id }).x : 0;
    return freeSpot(z, [...wpos.values(), ...more.map((p) => ({ ...p, x: p.x + dx }))], dx);
  }
  const cardDlg = cardDialog(ctx);
  const orderDlg = orderDialog(ctx, { place: freeIn, openZones: () => fmt.zones.filter((z) => canWriteZone(z.id)) });

  // Platz neben einem Stapel (Welt-Lage), für herausgelöste Zettel.
  function freeNear(r) {
    const list = [...wpos].filter(([id]) => id !== r.id).map(([, p]) => p);
    const p = wpos.get(r.id) || { x: r.x, y: r.y, h: NOTE_H };
    const cand = [[p.x + NOTE_W + 22, p.y], [p.x + NOTE_W + 22, p.y + NOTE_H + 16], [p.x, p.y + p.h + 22], [p.x - NOTE_W - 22, p.y], [p.x + NOTE_W + 22, p.y + 2 * (NOTE_H + 16)]];
    const hit = cand.find(([x, y]) => isFree(x, y, list)) || cand[0];
    return { x: Math.round(hit[0]), y: Math.round(hit[1]) };
  }

  // x, y im Grundraster; az = Feld, an dem der Zettel hängt (null = frei daneben); refs = Karten, aus denen er entsteht
  function createNote(x, y, zid, az = zid, refs = null) {
    const id = uid(10);
    const seq = ctx.send({ t: 'note:add', id, x, y, zone: zid, az, text: '', ...(refs ? { refs } : {}) });
    setPending(id, { isNew: true, x, y, refs, az, z: 1e9, text: '', zone: zid }, seq);
    renderNotes();
    select(id);
    const n = noteOf(id);
    if (n) ensureVisible(n);
    startEdit(id);
  }

  /** Neue Karte aus einer früheren. at: Welt-Lage, sonst ein freier Platz im aktiven Feld. */
  function derive(src, zid = activeZone(fmt, step), at = null) {
    if (!canPull(src) || !canPullTo(src, zid)) return;
    const p = at ? lay.toBase(at.x, at.y, zid) : freeIn(zoneOf(fmt, zid));
    createNote(p.x, p.y, zid, zid, [src.id]);
  }

  /** Bezüge eines Zettels neu setzen und sofort zeigen. Der Host bestätigt gleich. */
  function setRefs(id, refs) {
    ctx.send({ t: 'note:card', id, refs });
    const vn = v.notes.find((x) => x.id === id);
    if (vn) vn.refs = refs;
  }

  function cut(id, src) {
    if (!canCut(id, src)) return;
    const cuts = linkedTo(id, src).map((n) => ({ id: n.id, gone: n.refs.filter((r) => rootOf(r) === src) }));
    for (const c of cuts) setRefs(c.id, noteOf(c.id).refs.filter((r) => !c.gone.includes(r)));
    hot = null;
    renderNotes();
    toast('Verbindung getrennt.', '', { label: 'Rückgängig', run() {
      const back = cuts.filter((c) => { const n = noteOf(c.id); return canCard(n) && !ice(n.zone) && c.gone.some((r) => noteOf(r)); });
      if (!back.length) return toast('Das geht gerade nicht mehr.');
      for (const c of back) setRefs(c.id, [...new Set([...(noteOf(c.id).refs || []), ...c.gone.filter((r) => noteOf(r))])].slice(0, REFS_MAX));
      renderNotes();
    } });
  }

  function link(src, n) {
    if (!n.mine && !v.isMod) return toast('Verknüpfen kann hier, wer die Karte geschrieben hat, oder die Moderation.');
    const refs = n.refs || [];
    if (refs.includes(src.id)) return toast('Die beiden sind schon verknüpft.');
    if (refs.length >= REFS_MAX) return toast(`Mehr als ${REFS_MAX} Bezüge gehen nicht.`);
    setRefs(n.id, [...refs, src.id]);
    renderNotes();
    select(rootOf(n.id));
    toast('Verknüpft.');
  }

  function addSomewhere() {
    if (!fmt || !canAdd()) return;
    const r = rect();
    const c = toWorld(r.left + r.width / 2, r.top + r.height / 2);
    const cand = zoneRects().filter((z) => canWriteZone(z.id));
    if (!cand.length) return toast('Gerade keine Notizen möglich.');
    const d = (z) => Math.hypot(z.x + z.w / 2 - c.x, z.y + z.h / 2 - c.y);
    const hit = lay?.zoneAt(c.x, c.y);
    const zr = cand.find((zz) => zz.id === hit) || cand.sort((a, b) => d(a) - d(b))[0];
    const z = zoneOf(fmt, zr.id);
    const p = freeIn(z);
    createNote(p.x, p.y, z.id);
  }

  const sendTyping = throttle((id) => ctx.send({ t: 'typing', id }), 900);

  function startEdit(id) {
    const ie = itemEl(id);
    const n = noteOf(id);
    if (!ie || !canEdit(n)) return;
    if (editing === id) { ie.querySelector('textarea')?.focus({ preventScroll: true }); return; }
    if (editing) commitEdit();
    editing = id;
    const byKey = keys.byKey(); // danach zurück auf den Zettel
    ie.classList.add('editing');
    ie.closest('.note')?.classList.add('editing');
    const body = ie.querySelector('.n-body');
    body.dataset.k = 'edit';
    const ta = document.createElement('textarea');
    ta.value = n.text || '';
    ta.maxLength = 280;
    ta.rows = 2;
    ta.placeholder = 'Kurz & konkret …';
    ta.name = 'search-note'; // keine Vorschläge von Safari, siehe field() in util.js
    ta.autocomplete = 'off';
    ta.setAttribute('aria-label', 'Notiz-Text');
    body.replaceChildren(ta);
    const size = () => { ta.style.height = 'auto'; ta.style.height = `${ta.scrollHeight}px`; };
    ta.addEventListener('input', () => { size(); sendTyping(id); relayoutSoon(); });
    ta.addEventListener('keydown', (ev) => {
      ev.stopPropagation();
      // Enter und Esc heißen „fertig“ wie in Whiteboards: Text bleibt
      if ((ev.key === 'Enter' && !ev.shiftKey) || ev.key === 'Escape') { ev.preventDefault(); commitEdit(); if (byKey) keys.go(rootOf(id)); }
    });
    ta.addEventListener('blur', () => { if (editing === id && ta.isConnected) commitEdit(); });
    ta.focus({ preventScroll: true });
    ta.setSelectionRange(ta.value.length, ta.value.length);
    size();
    requestAnimationFrame(size);
  }

  function commitEdit() {
    const id = editing;
    if (!id) return;
    editing = null;
    const ie = itemEl(id);
    const n = noteOf(id);
    const ta = ie?.querySelector('textarea');
    const before = n?.text || '';
    const text = ta ? ta.value.trim() : before;
    ie?.classList.remove('editing');
    ie?.closest('.note')?.classList.remove('editing');
    if (ie) ie.querySelector('.n-body').dataset.k = '';
    if (!text) {
      setPending(id, { deleted: true }, ctx.send({ t: 'note:del', id }));
    } else if (text !== before) {
      setPending(id, { text }, ctx.send({ t: 'note:edit', id, text }));
    }
    renderNotes();
  }

  function deleteNote(id) {
    if (editing === id) editing = null;
    setPending(id, { deleted: true }, ctx.send({ t: 'note:del', id }));
    renderNotes();
  }

  function unstack(id) {
    const n = noteOf(id), r = noteOf(rootOf(id));
    if (!canUnstack(n) || !r) return;
    const w = freeNear(r);
    const az = anchorOf(r, fmt) ?? null; // bleibt beim Feld seines Stapels
    const p = lay ? lay.toBase(w.x, w.y, az) : w;
    setPending(id, { in: null, x: p.x, y: p.y, az, z: 1e9 }, ctx.send({ t: 'note:unstack', id, x: p.x, y: p.y, az }));
    renderNotes();
    select(id);
  }

  function stackOn(id, tgt) {
    setPending(id, { in: tgt, z: 1e9 }, ctx.send({ t: 'note:move', id, onto: tgt }));
    renderNotes();
    select(tgt);
    const te = noteEls.get(tgt);
    if (te) { te.classList.remove('merged'); void te.offsetWidth; te.classList.add('merged'); }
  }

  /** p: Lage im Grundraster, zid: Feld (null = frei daneben) */
  function moveTo(id, p, zid) {
    setPending(id, { x: p.x, y: p.y, az: zid, z: 1e9, zone: zid || noteOf(id)?.zone || null }, ctx.send({ t: 'note:move', id, x: p.x, y: p.y, az: zid }));
    renderNotes();
  }

  function dot(id, d) {
    const n = noteOf(id);
    if (!(d > 0 ? canVote(n) : canUnvote(n))) return;
    if (d > 0 && v.dots.used >= v.dots.budget) { toast('Alle Punkte verteilt. Mit − nimmst du einen zurück.'); return; }
    ctx.send({ t: 'dot', id, d });
    // sofort zeigen, der Host bestätigt gleich
    const vn = v.notes.find((x) => x.id === id);
    if (vn) vn.myDots = (vn.myDots || 0) + d;
    v.dots.used += d;
    const left = v.dots.budget - v.dots.used;
    say(`${d > 0 ? 'Punkt gesetzt' : 'Punkt zurückgenommen'}, ${left ? `noch ${left}` : 'alle verteilt'}.`);
    renderNotes();
    renderTools();
  }

  /* ---------- Tastatur (boardkeys.js) ---------- */

  const editable = (id) => itemsOf(id).find(canEdit);
  const spotOf = (id) => { const p = wpos.get(id); return { id, x: p.x, y: p.y, w: NOTE_W, h: p.h }; };
  const nameOf = (zid) => { const z = zoneOf(fmt, zid); return z ? z.label || z.hint : ''; };
  const keys = boardKeys(vp, noteEls, $('.kb-hint'), {
    // Lesereihenfolge: Feld für Feld, darin von oben nach unten
    spots: () => [...noteEls.keys()].filter((id) => wpos.has(id) && noteOf(id)).sort((a, b) =>
      zoneIdx(fmt, noteOf(a).zone) - zoneIdx(fmt, noteOf(b).zone) || wpos.get(a).y - wpos.get(b).y || wpos.get(a).x - wpos.get(b).x).map(spotOf),
    label(id) {
      const n = noteOf(id), items = itemsOf(id);
      if (!n) return '';
      const text = items.map((x) => (x.ghost ? 'Verdeckter Zettel' : `${x.text || 'Leerer Zettel'}${x.mine ? ', von dir' : x.by ? `, von ${x.by}` : ''}`)).join('. ');
      return [nameOf(n.zone), items.length > 1 ? `Stapel aus ${items.length}` : '', text, n.myDots ? `${n.myDots} ${n.myDots === 1 ? 'Punkt' : 'Punkte'} von dir` : '', n.dots ? `${n.dots} ${n.dots === 1 ? 'Punkt' : 'Punkte'} insgesamt` : ''].filter(Boolean).join('. ');
    },
    help(id) {
      const n = noteOf(id), out = ['Pfeile: nächster Zettel'];
      if (canVote(n)) out.push('Enter: Punkt setzen'); else if (editable(id)) out.push('Enter: bearbeiten');
      if (canUnvote(n)) out.push('Entf: Punkt zurück');
      if (canMove(n) && inStep('write', 'discuss')) out.push('Umschalt + Pfeil: verschieben');
      if ([...noteEls.values()].some((e) => e._n && canStackOnto(id, e._n)) && canMove(n)) out.push('S: stapeln');
      return out.join(' · ');
    },
    focus(id) { select(id); ensureVisible(noteOf(id)); },
    use(id) { const n = noteOf(id), x = editable(id); if (canVote(n)) dot(id, 1); else if (x) startEdit(x.id); },
    back(id) { const ok = canUnvote(noteOf(id)); if (ok) dot(id, -1); return ok; },
    move(id, dir) {
      const n = noteOf(id);
      if (!canMove(n)) return;
      const rects = zoneRects(), from = rects.find((z) => z.id === n.zone) || spotOf(id);
      const to = nextTo(from, rects.filter((z) => z.id !== n.zone && zoneOpen(z.id)), dir);
      if (!to) return say('Dort ist kein offenes Feld.');
      moveTo(id, freeIn(zoneOf(fmt, to.id)), to.id);
      ensureVisible(noteOf(id));
      say(`Verschoben nach ${nameOf(to.id)}.`);
    },
    say,
    canStack: (id, tgt) => canMove(noteOf(id)) && canStackOnto(id, noteOf(tgt)),
    stack(id, tgt) { stackOn(id, tgt); say('Gestapelt.'); },
  });

  /* ---------- Cursor & Live-Signale ---------- */

  const sendCursor = throttle((x, y) => ctx.send({ t: 'cursor', x, y }), 90);
  const sendDrag = throttle((id, x, y) => ctx.send({ t: 'drag', id, x, y }), 70);

  function placeCursor(c) { c.el.style.transform = `translate(${c.x}px,${c.y}px) scale(${1 / cam.z})`; }

  function cursorFx(m) {
    let c = cursors.get(m.from);
    if (m.off) { c?.el.classList.add('idle'); return; }
    if (!c) {
      const e = document.createElement('div');
      e.className = 'cursor';
      e.innerHTML = '<svg viewBox="0 0 20 20" aria-hidden="true"><path d="M3 2.5 16.5 9l-6 1.6L8 16.8z"/></svg><span></span>';
      lCur.appendChild(e);
      c = { el: e, x: m.x, y: m.y };
      cursors.set(m.from, c);
    }
    const p = m.anon ? null : v.people.find((pp) => pp.pid === m.from);
    c.el.classList.toggle('anon', !p);
    if (p) {
      c.el.style.setProperty('--c', p.color);
      const s = c.el.querySelector('span');
      if (s.textContent !== p.name) s.textContent = p.name;
    }
    c.x = m.x; c.y = m.y;
    placeCursor(c);
    c.el.classList.remove('idle');
    clearTimeout(c.t);
    c.t = setTimeout(() => c.el.classList.add('idle'), 5000);
  }

  function clearCursors() { cursors.forEach((c) => { clearTimeout(c.t); c.el.remove(); }); cursors.clear(); }

  function fx(m) {
    if (m.t === 'cursor') cursorFx(m);
    else if (m.t === 'drag') {
      const e = noteEls.get(m.id);
      if (!e || drag?.id === m.id || (editing && rootOf(editing) === m.id)) return;
      place(e, m); // Welt-Lage beim Ziehenden
      e.style.zIndex = 1400;
      e.classList.add('remote');
      e._live = { x: m.x, y: m.y };
      drawSoon();
      clearTimeout(e._rt);
      e._rt = setTimeout(() => {
        e.classList.remove('remote');
        e._live = null;
        drawSoon();
        const p = wpos.get(m.id);
        if (p && drag?.id !== m.id) place(e, p); // zurück ins Layout (bzw. an die neue Lage)
      }, 450);
    } else if (m.t === 'typing') {
      const e = elOf(m.id);
      if (!e) return;
      e.classList.add('typing');
      clearTimeout(e._tt);
      e._tt = setTimeout(() => e.classList.remove('typing'), 1800);
    }
  }

  /* ---------- Zeiger ---------- */

  function onDown(e) {
    if (e.pointerType === 'mouse' && e.button !== 0 && e.button !== 1) return;
    pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (pointers.size === 2) { startPinch(); return; }
    pulled = false;
    const he = e.target.closest('[data-pull]')?.closest('.note'), from = he && pullFrom(he.dataset.id);
    if (from) {
      if (editing) commitEdit();
      select(he.dataset.id);
      pull = { src: from.id, rid: he.dataset.id, sx: e.clientX, sy: e.clientY };
      return;
    }
    if (e.target.closest('button, textarea')) return;

    const ne = e.target.closest('.note');
    if (ne && e.button === 0 && ne._n) {
      const n = ne._n;
      const itemId = e.target.closest('.n-item')?.dataset.item || n.id;
      if (editing && editing !== itemId) commitEdit();
      if (editing === itemId) return;
      e.preventDefault();
      const wasSel = selected === n.id;
      select(n.id);
      const w = toWorld(e.clientX, e.clientY);
      const p = wpos.get(n.id) || n;
      drag = { id: n.id, itemId, el: ne, sx: e.clientX, sy: e.clientY, ox: w.x - p.x, oy: w.y - p.y, x: p.x, y: p.y, nh: hOf(n.id), moved: false, fixed: !canMove(n), wasSel, tgt: null };
      return;
    }
    if (editing) commitEdit();
    select(null);
    pan = { sx: e.clientX, sy: e.clientY, cx: cam.x, cy: cam.y, moved: false };
    vp.classList.add('panning');
  }

  const dragH = (d) => d.nh || NOTE_H;

  // Liegt der gezogene Zettel deutlich über einem anderen? Dann ist das das Stapel-Ziel.
  function stackTarget(d) {
    if (!d.h) {
      d.h = new Map([...noteEls].map(([id, te]) => [id, te.offsetHeight || NOTE_H]));
    }
    const dh = d.h.get(d.id) || NOTE_H;
    let best = null, bestR = STACK_HIT;
    for (const [id, te] of noteEls) {
      const t = wpos.get(id);
      if (id === d.id || !t || !canStackOnto(d.id, te._n)) continue;
      const th = d.h.get(id) || NOTE_H;
      const ix = Math.min(d.x + NOTE_W, t.x + NOTE_W) - Math.max(d.x, t.x);
      const iy = Math.min(d.y + dh, t.y + th) - Math.max(d.y, t.y);
      if (ix <= 0 || iy <= 0) continue;
      const r = (ix * iy) / (NOTE_W * Math.min(dh, th));
      if (r > bestR) { bestR = r; best = id; }
    }
    return best;
  }

  function setTarget(d, id) {
    if (d.tgt === id) return;
    noteEls.get(d.tgt)?.classList.remove('stack-target');
    d.tgt = id;
    noteEls.get(id)?.classList.add('stack-target');
    d.el.classList.toggle('will-stack', !!id);
  }

  /* Herausziehen: Eine leere Karte hängt am Zeiger, die Linie führt zum Loch. Losgelassen wird sie in einem Feld weiter rechts, sonst verschwindet sie. */
  function movePull(e, w) {
    const d = pull, src = noteOf(d.src), a = holeOf(d.rid);
    if (!src || !a) return endPull();
    if (!d.el) {
      d.el = document.createElement('div');
      d.el.className = 'l-pull';
      d.el.innerHTML = '<svg class="l-links on" aria-hidden="true"></svg><div class="pl-card">Neue Karte</div>';
      world.appendChild(d.el);
      pulled = true;
    }
    const hit = document.elementFromPoint(e.clientX, e.clientY), te = vp.contains(hit) ? hit.closest('.note') : null;
    const n = te && noteOf(hit.closest('.n-item')?.dataset.item || te.dataset.id);
    d.onto = n && canLink(src, n) ? n.id : null;
    if (d.over !== te || !d.onto) { d.over?.classList.remove('stack-target'); d.over = d.onto ? te : null; d.over?.classList.add('stack-target'); }
    const zid = lay?.zoneAt(w.x, w.y) || null;
    d.zone = !d.onto && canPullTo(src, zid) ? zid : null;
    markDrop(d.zone);
    d.at = { x: Math.round(w.x - NOTE_W / 2), y: Math.round(w.y - 24) };
    const card = d.el.querySelector('.pl-card'), root = d.onto && rootOf(d.onto), t = root && wpos.get(root);
    card.style.transform = `translate(${d.at.x}px,${d.at.y}px)`;
    card.dataset.tone = d.zone ? toneOf(d.zone) : '';
    card.classList.toggle('ok', !!d.zone);
    card.classList.toggle('over', !!d.onto);
    d.el.querySelector('svg').innerHTML = lineTo(a, t ? { x: t.x, y: t.y + hOf(root) / 2 } : { x: d.at.x, y: d.at.y + NOTE_H / 2 });
  }
  function endPull(drop) {
    const d = pull;
    pull = null;
    markDrop(null);
    if (!d?.el) return;
    d.over?.classList.remove('stack-target');
    const src = noteOf(d.src), n = d.onto && noteOf(d.onto);
    if (drop && src && (n || d.zone)) {
      d.el.remove();
      if (n) link(src, n); else derive(src, d.zone, d.at);
      return;
    }
    d.el.classList.add('gone');
    setTimeout(() => d.el.remove(), 200);
  }
  function markDrop(zid) {
    if (zid === dropZone) return;
    lZones.querySelector(`[data-zone="${dropZone}"]`)?.classList.remove('drop');
    dropZone = zid;
    if (zid) lZones.querySelector(`[data-zone="${zid}"]`)?.classList.add('drop');
  }

  function onMove(e) {
    if (pointers.has(e.pointerId)) pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (pinch) { if (pointers.size === 2) doPinch(); return; }
    const overBoard = vp.contains(e.target) || drag || pull || pan;
    if (!overBoard) return;
    const w = toWorld(e.clientX, e.clientY);
    if (v?.phase === 'retro') sendCursor(Math.round(w.x), Math.round(w.y));

    if (pull) {
      if (pull.el || Math.hypot(e.clientX - pull.sx, e.clientY - pull.sy) >= 4) movePull(e, w);
    } else if (drag) {
      const far = Math.hypot(e.clientX - drag.sx, e.clientY - drag.sy) >= 4;
      if (!drag.moved && !far) return;
      if (drag.fixed) { drag.moved = true; return; }
      if (!drag.moved) { drag.moved = true; drag.el.classList.add('dragging'); }
      drag.x = Math.round(w.x - drag.ox);
      drag.y = Math.round(w.y - drag.oy);
      drag.el.style.transform = `translate(${drag.x}px,${drag.y}px)`;
      sendDrag(drag.id, drag.x, drag.y);
      drawSoon();
      setTarget(drag, stackTarget(drag));
      const zid = drag.tgt ? null : lay?.anchorAt(drag.x, drag.y, dragH(drag)) || null;
      markDrop(zid);
    } else if (pan) {
      const dx = e.clientX - pan.sx, dy = e.clientY - pan.sy;
      if (!pan.moved && Math.hypot(dx, dy) < 3) return;
      pan.moved = true;
      cam.x = pan.cx + dx;
      cam.y = pan.cy + dy;
      applyCam();
    }
  }

  function onUp(e) {
    pointers.delete(e.pointerId);
    if (pinch) { if (pointers.size < 2) pinch = null; return; }
    if (pull) { endPull(e.type !== 'pointercancel'); return; }
    if (drag) {
      const d = drag;
      drag = null;
      markDrop(null);
      const tgt = d.tgt;
      setTarget(d, null);
      if (d.moved && !d.fixed) {
        d.el.classList.remove('dragging');
        if (tgt) {
          // Verschmelzen: der gezogene Stapel landet auf dem Ziel.
          stackOn(d.id, tgt);
          return;
        }
        // Anker = Feld mit der größten Überdeckung. Ganz daneben: frei, ändert keine Feldgröße.
        const zid = lay?.anchorAt(d.x, d.y, dragH(d)) || null;
        if (!zoneOpen(zid)) {
          toast('Dieses Feld ist gerade zu.');
          const p = wpos.get(d.id);
          if (p) place(d.el, p);
          drawLinks();
          return;
        }
        // Ohne den gezogenen Zettel gerechnet: So bleibt er genau da, wo er losgelassen wurde –
        // nur die anderen Felder machen Platz oder rücken wieder zusammen.
        const L0 = computeLayout(fmt, roots().filter((r) => r.id !== d.id), hOf);
        const b = L0.toBase(d.x, d.y, zid);
        moveTo(d.id, b, zid);
      } else if (!d.moved) {
        const n = noteOf(d.id);
        if (canVote(n)) dot(d.id, 1);
        else if (d.wasSel && canEdit(noteOf(d.itemId))) startEdit(d.itemId);
      }
    }
    if (pan) { pan = null; vp.classList.remove('panning'); }
  }

  function startPinch() {
    const [a, b] = [...pointers.values()];
    if (drag?.moved && !drag.fixed) { drag.el.classList.remove('dragging'); setTarget(drag, null); }
    endPull();
    markDrop(null);
    drag = null; pan = null;
    vp.classList.remove('panning');
    pinch = { d: Math.hypot(a.x - b.x, a.y - b.y) || 1, z: cam.z, cx: (a.x + b.x) / 2, cy: (a.y + b.y) / 2, camx: cam.x, camy: cam.y };
  }
  function doPinch() {
    const [a, b] = [...pointers.values()];
    const r = rect();
    const nz = clamp(pinch.z * (Math.hypot(a.x - b.x, a.y - b.y) / pinch.d), MINZ, MAXZ);
    const px = pinch.cx - r.left, py = pinch.cy - r.top;
    const cx = (a.x + b.x) / 2, cy = (a.y + b.y) / 2;
    cam.z = nz;
    cam.x = px - (px - pinch.camx) * (nz / pinch.z) + (cx - pinch.cx);
    cam.y = py - (py - pinch.camy) * (nz / pinch.z) + (cy - pinch.cy);
    applyCam();
  }

  // Mausrad = zoomen (zum Mauszeiger hin). Shift + Rad = seitlich schieben.
  function onWheel(e) {
    e.preventDefault();
    if (e.shiftKey) { cam.x -= e.deltaY || e.deltaX; applyCam(); return; }
    const unit = e.deltaMode === 1 ? 33 : e.deltaMode === 2 ? 400 : 1;
    const dy = clamp(e.deltaY * unit, -160, 160);
    const k = e.ctrlKey ? 0.01 : 0.0024; // ctrlKey = Pinch auf dem Trackpad
    zoomAt(e.clientX, e.clientY, cam.z * Math.exp(-dy * k));
  }

  function onDbl(e) {
    if (e.target.closest('button, .gh')) return;
    const ne = e.target.closest('.note');
    if (ne) {
      const id = e.target.closest('.n-item')?.dataset.item || ne._n?.id;
      if (canEdit(noteOf(id))) startEdit(id);
      return;
    }
    if (!canAdd()) return;
    const w = toWorld(e.clientX, e.clientY);
    const zid = lay?.zoneAt(w.x, w.y) || null;
    // Das angeklickte Feld bestimmt die Farbe. Daneben (ohne Feld) nur beim Besprechen.
    if (zid ? !canWriteZone(zid) : !(step.type === 'discuss' || v.isMod)) {
      toast(zid ? 'Dieses Feld ist gerade zu. Die hellen Felder sind offen.' : 'Doppelklick in ein helles Feld.');
      return;
    }
    const b = lay.toBase(Math.round(w.x - NOTE_W / 2), Math.round(w.y - 24), zid);
    createNote(b.x, b.y, zid);
  }

  function onClick(e) {
    const b = e.target.closest('button');
    if (!b || !el.contains(b)) return;
    // Doppeltippen auf einen Zettel: Der erste Tipp blendet die Werkzeuge ein, der zweite darf sie nicht auslösen.
    if (e.detail > 1 && b.closest('.n-tools, .n-iact')) return;
    const nid = b.closest('.note')?.dataset.id;
    const iid = b.closest('.n-item')?.dataset.item;
    if (b.dataset.cut) cut(...b.dataset.cut.split('|'));
    else if (b.hasAttribute('data-pull')) { if (!pulled) derive(pullFrom(nid)); pulled = false; } // Tippen oder Enter: legt die Karte ins aktive Feld
    else if (b.hasAttribute('data-card')) { const id = iid || nid; if (editing) commitEdit(); if (canCard(noteOf(id))) cardDlg.open(id); }
    else if (b.dataset.add) {
      const z = zoneOf(fmt, b.dataset.add);
      if (z && canWriteZone(z.id)) { const p = freeIn(z); createNote(p.x, p.y, z.id); }
    } else if (b.hasAttribute('data-out') && iid) unstack(iid);
    else if (b.hasAttribute('data-idel') && iid) deleteNote(iid);
    else if (b.hasAttribute('data-del') && nid) deleteNote(nid);
    else if (b.hasAttribute('data-spot') && nid) ctx.send({ t: 'spot', id: v.spotlight === nid ? null : nid });
    else if (b.dataset.dot && nid) dot(nid, +b.dataset.dot);
    else if (b.dataset.act) {
      switch (b.dataset.act) {
        case 'add': addSomewhere(); break;
        case 'cols': case 'lanes': heads.add(b.dataset.act); break;
        case 'order': orderDlg.open(); break;
        case 'done': ctx.send({ t: 'done', v: !v.people.find((p) => p.pid === v.me)?.done }); break;
        case 'zin': zoomBy(1.25); break;
        case 'zout': zoomBy(0.8); break;
        case 'fit': fit(true); break;
        case 'go': ctx.send({ t: 'goto', i: v.stepIdx + 1 }); break;
        default: break;
      }
    }
  }

  function onKey(e) {
    if (e.target.closest?.('input, textarea, select, [contenteditable]') || (e.key === 'Enter' && e.target.closest?.('button'))) return;
    if (e.metaKey || e.ctrlKey || e.altKey || document.querySelector('.modal')) return; // im Fenster gelten keine Board-Tasten
    const n = noteOf(selected);
    const single = n && itemsOf(n.id).length === 1;
    if ((e.key === 'Delete' || e.key === 'Backspace') && single && canDel(n)) { e.preventDefault(); deleteNote(n.id); }
    else if (e.key === 'Enter' && single && canEdit(n)) { e.preventDefault(); startEdit(n.id); }
    else if (e.key === 'Escape') select(null);
    else if (e.key === 'n' || e.key === 'N') { if (inStep('write', 'discuss')) { e.preventDefault(); addSomewhere(); } }
    else if (e.key === '+' || e.key === '=') zoomBy(1.25);
    else if (e.key === '-') zoomBy(0.8);
    else if (e.key === '0') fit(true);
  }

  const onLeaveVp = () => { if (v?.phase === 'retro') ctx.send({ t: 'cursor', off: true }); };

  const onEnd = (e) => { const k = (e.type === 'pointerover' && e.target.closest('[data-cut]')?.dataset.cut) || null; if (k !== hot) { hot = k; drawLinks(); } };
  lEnds.addEventListener('pointerover', onEnd);
  lEnds.addEventListener('pointerout', onEnd);
  vp.addEventListener('pointerdown', onDown);
  vp.addEventListener('wheel', onWheel, { passive: false });
  vp.addEventListener('dblclick', onDbl);
  vp.addEventListener('pointerleave', onLeaveVp);
  el.addEventListener('click', onClick);
  window.addEventListener('pointermove', onMove);
  window.addEventListener('pointerup', onUp);
  window.addEventListener('pointercancel', onUp);
  window.addEventListener('keydown', onKey);

  /* ---------- Overlays ---------- */

  function renderHint() {
    if (!step) return;
    // Nur die Aufgabe, nur für Teilnehmende. Die Moderation hat die Regie, die Phase steht in der Kopfleiste (am Handy fehlt sie dort: .h-n).
    hintEl.hidden = v.isMod;
    const html = `
      <div class="h-main"><span class="h-n">${v.stepIdx + 1}/${fmt.steps.length} ${esc(step.title)}</span><span class="h-t">${esc(step.hint || '')}</span>${step.focus ? `<span class="h-focus">${icon('eyeoff')}Alle sehen nur ihre eigenen Texte.</span>` : ''}</div>`;
    if (sig.hint === html) return;
    const newStep = sig.hintStep !== undefined && sig.hintStep !== v.stepIdx;
    sig.hint = html;
    sig.hintStep = v.stepIdx;
    hintEl.innerHTML = html;
    hintEl.classList.remove('in', 'step');
    void hintEl.offsetWidth;
    hintEl.classList.add('in');
    hintEl.classList.toggle('step', newStep); // neuer Schritt: kurzer Akzent-Ring statt Overlay
  }

  function renderTools() {
    if (!step) return;
    const parts = [];
    if (fmt.grid) for (const what of step.grid || []) if (heads.can(what)) parts.push(`<button class="tb-btn ${canAdd() ? 'tb-order' : 'tb-add'}" data-act="${what}" title="${esc(fmt.grid[what].one)} anlegen" aria-label="${esc(fmt.grid[what].one)} anlegen">${icon(what === 'cols' ? 'plus' : 'list')}<span>${esc(fmt.grid[what].one)}</span></button>`);
    if (canAdd()) parts.push(`<button class="tb-btn tb-add" data-act="add" title="Neue Notiz (N) · oder Doppelklick ins Feld">${icon('plus')}<span>Notiz</span></button>`);
    if (fmt.orders && step.type === 'discuss' && !v.isAi) parts.push(`<button class="tb-btn tb-order" data-act="order" title="Arbeit nach draußen geben und Ergebnisse zurückbringen" aria-label="Auftrag">${icon('out')}<span>Auftrag</span></button>`);
    if (step.type === 'write' && !v.isMod && !v.isAi) {
      const done = !!v.people.find((p) => p.pid === v.me)?.done;
      parts.push(`<button class="tb-btn tb-done${done ? ' on' : ''}" data-act="done" aria-pressed="${done}">${icon('check')}<span>${done ? 'Fertig!' : 'Ich bin fertig'}</span></button>`);
    }
    if (step.type === 'vote' && !v.isAi) {
      const { budget, used } = v.dots;
      parts.push(`<span class="tb-dots" title="Deine Punkte">${Array.from({ length: budget }, (_, k) => `<i class="${k < budget - used ? 'on' : ''}"></i>`).join('')}<span>${used >= budget ? 'Alle verteilt' : `noch ${budget - used}`}</span></span>`);
    }
    if (parts.length) parts.push('<span class="tb-sep"></span>');
    parts.push(`
      <button class="tb-btn icon" data-act="zout" title="Kleiner (−) · oder Mausrad" aria-label="Verkleinern">${icon('minus')}</button>
      <button class="tb-btn zl" data-act="fit" title="Alles zeigen (0)"><span data-zl>${Math.round(cam.z * 100)}%</span></button>
      <button class="tb-btn icon" data-act="zin" title="Größer (+) · oder Mausrad" aria-label="Vergrößern">${icon('plus')}</button>
      <button class="tb-btn icon" data-act="fit" title="Alles zeigen (0)" aria-label="Alles zeigen">${icon('fit')}</button>`);
    const html = parts.join('');
    const key = html.replace(/\d+%/, '');
    if (sig.tools !== key) { sig.tools = key; toolEl.innerHTML = html; }
  }

  function renderStage() {
    const n = step?.type === 'discuss' && v.spotlight ? noteOf(v.spotlight) : null;
    if (!n) {
      if (!stageEl.hidden && !stageEl.classList.contains('out')) {
        stageEl.classList.add('out');
        setTimeout(() => { if (!sig.stage) { stageEl.hidden = true; stageEl.classList.remove('out'); } }, 220);
      }
      sig.stage = null;
      return;
    }
    const items = itemsOf(n.id).filter((x) => x.text);
    const z = zoneOf(fmt, n.zone);
    const loose = isLoose(fmt, items);
    const stBy = (x) => { const h = byline(x), m = cardMeta(x, loose); return `${h ? `<span class="by">${h}</span>` : ''}${m ? `<span class="n-meta">${m}</span>` : ''}${x.source ? `<span class="st-src">Quelle: ${esc(x.source)}</span>` : ''}`; };
    const body = items.length > 1
      ? `<ol class="st-stack">${items.map((x) => `<li>${esc(x.text)}${stBy(x)}</li>`).join('')}</ol>`
      : `<p class="st-text">${esc(items[0]?.text || '')}</p>${items[0] ? stBy(items[0]) : ''}`;
    const html = `<span class="eyebrow">${icon('spot')} Auf der Bühne${z ? ` · ${esc(z.label)}` : ''}${items.length > 1 ? ` · Stapel aus ${items.length}` : ''}</span>${body}
      <span class="st-hint">${v.isMod ? 'Weiter mit › in der Regie' : 'Fragen? Hand heben oder kurz reagieren.'}</span>`;
    if (sig.stage === html) return;
    const first = !sig.stage;
    sig.stage = html;
    stageEl.innerHTML = html;
    stageEl.hidden = false;
    stageEl.classList.remove('out', 'in');
    void stageEl.offsetWidth;
    stageEl.classList.add('in');
    if (first || n.id !== stageEl.dataset.id) ensureVisible(n);
    stageEl.dataset.id = n.id;
  }

  function renderRules() {
    if (step?.type !== 'intro') { rulesEl.hidden = true; sig.rules = null; return; }
    const html = `
      <div class="rules-card">
        <div class="rules-side">
          <div class="rules-art">${fmt.art}</div>
          ${v.isMod && fmt.modTips?.length ? `<section class="rules-mod"><h5>${icon('spark')} Nur für dich</h5><ul>${fmt.modTips.map((t) => `<li>${esc(t)}</li>`).join('')}</ul></section>` : ''}
        </div>
        <div class="rules-body">
          <span class="eyebrow">${levelDots(fmt)} · ≈ ${fmt.minutes} min</span>
          <h2>${esc(fmt.name)}</h2>
          <p class="rules-tag">${esc(fmt.about || fmt.tagline)}</p>
          <div class="rules-cols">
            <section><h5>Spielregeln</h5><ol class="rules-list">${fmt.rules.map((r) => `<li>${esc(r)}</li>`).join('')}</ol></section>
            <section><h5>Ablauf</h5><ol class="agenda">${fmt.steps.map((s, i) => `<li class="${i === v.stepIdx ? 'now' : s.type === 'break' ? 'break' : ''}"><span>${esc(s.title)}</span><em>${s.min} min</em></li>`).join('')}</ol></section>
          </div>
          <div class="rules-foot">${v.isMod
            ? `<button class="btn primary big" data-act="go">Los geht’s ${icon('arrow')}</button><span class="muted">Regeln kurz vorlesen. Dann starten.</span>`
            : '<span class="waiting"><i></i><i></i><i></i></span><span class="muted">Gleich geht’s los. Die Moderation startet.</span>'}</div>
        </div>
      </div>`;
    if (sig.rules === html) return;
    sig.rules = html;
    rulesEl.classList.toggle('mod', v.isMod);
    rulesEl.innerHTML = html;
    rulesEl.hidden = false;
  }

  /* ---------- Update ---------- */

  function update(nv) {
    v = nv;
    for (const [id, p] of pending) if (v.ack >= p.seq || (Date.now() - p.at > 8000 && !ctx.waiting(p.seq))) pending.delete(id);
    const f = formatOf(v);
    let refit = false;
    if (f !== fmt) { // Beim Raster auch, wenn das Team Schritte oder Releases ändert: Dann bleibt der Ausschnitt
      if (f?.id !== fmt?.id) fitted = false; else refit = f.zones.length !== fmt.zones.length && !narrow() && f.steps[v.stepIdx]?.zones?.length === 0;
      fmt = f;
      renderFormat();
    }
    const st = f?.steps[v.stepIdx] || null;
    if (st?.key !== stepKey) {
      step = st;
      stepKey = st?.key;
      clearCursors();
      if (editing && !canEdit(noteOf(editing))) commitEdit();
      boardEl.dataset.step = step?.type || '';
      if (fitted && (narrow() || step?.split)) requestAnimationFrame(() => fit(true));
    }
    step = st;
    boardEl.classList.toggle('focus-mode', !!step?.focus);
    boardEl.classList.toggle('spotting', !!v.spotlight && step?.type === 'discuss');
    updateZones();
    heads.update(v, fmt, step);
    renderNotes();
    renderHint();
    renderTools();
    renderStage();
    renderRules();
    cardDlg.update(v);
    orderDlg.update(v);
    if (!fitted) { fitted = true; requestAnimationFrame(() => fit(false)); } else if (refit) requestAnimationFrame(() => fit(true));
  }

  return {
    update,
    fx,
    fit: () => fit(true),
    /** Zu einem Zettel springen (Link im Chat). false: liegt hier nicht. */
    show(to) {
      const n = to.note && noteOf(to.note), e = n && elOf(to.note);
      if (!e) return false;
      ensureVisible(n);
      flash(e);
      return true;
    },
    destroy() {
      if (v?.phase === 'retro') heads.commit();
      if (editing && v?.phase === 'retro') commitEdit(); // Getipptes geht beim Wechsel in die Pause nicht verloren
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      window.removeEventListener('pointercancel', onUp);
      window.removeEventListener('keydown', onKey);
      keys.destroy();
      cardDlg.close();
      orderDlg.close();
      clearCursors();
    },
  };
}
