// Das Board per Tastatur: von Zettel zu Zettel gehen, bearbeiten, punkten, verschieben, stapeln.
//   Tab führt auf das Board und wieder hinaus. Dazwischen ist immer nur ein Zettel samt seinen Knöpfen an der Reihe,
//   sonst müsste man sich durch jeden einzelnen tippen. Die Pfeiltasten wechseln den Zettel.
// Was die Tasten bewirken, macht board.js. Hier steht nur, welcher Zettel dran ist und welche Taste was heißt.

const DIR = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] };

const CARRY = 'Wohin stapeln? Pfeile zum Ziel, dann Enter · Esc bricht ab';

/**
 * Das nächste Rechteck in einer Richtung: nah in der Richtung, möglichst wenig zur Seite.
 * from, list: { x, y, w, h }. Liegt dort nichts: null.
 */
export function nextTo(from, list, [dx, dy]) {
  const mid = (r) => [r.x + r.w / 2, r.y + r.h / 2], [fx, fy] = mid(from);
  let best = null, bestD = Infinity;
  for (const r of list) {
    const [x, y] = mid(r), ahead = (x - fx) * dx + (y - fy) * dy, side = Math.abs((x - fx) * dy) + Math.abs((y - fy) * dx);
    if (ahead < 8) continue;
    const d = ahead + side * 2.5;
    if (d < bestD) { bestD = d; best = r; }
  }
  return best;
}

/**
 * vp: Fläche mit den Zetteln, els: Map Kennung -> Element, hint: Zeile mit den Tasten.
 * b: { spots() -> [{ id, x, y, w, h }] in Lesereihenfolge, label(id), help(id), focus(id), use(id), back(id), move(id, dir), canStack(id, tgt), stack(id, tgt), say(text) }
 */
export function boardKeys(vp, els, hint, b) {
  let cur = null, last = null, carry = null; // Zettel, der dran ist · wo er lag · Zettel, der gestapelt werden soll
  let pointer = false; // kam die letzte Eingabe von Maus oder Finger?

  const focused = () => document.activeElement?.closest?.('.note');
  const go = (id) => els.get(id)?.focus({ preventScroll: true });

  function showHint() {
    const e = focused(), on = !!e && e === document.activeElement && e.matches(':focus-visible');
    const txt = !on ? '' : carry ? CARRY : b.help(e.dataset.id);
    hint.hidden = !txt;
    if (hint.textContent !== txt) hint.textContent = txt;
  }

  /** Nach jedem Zeichnen: genau ein Zettel ist per Tab erreichbar. */
  function update() {
    const spots = b.spots(), here = focused(), gone = here && !els.has(here.dataset.id);
    if (!els.has(cur)) {
      // Zettel ist weg (gelöscht, gestapelt): Es geht beim nächstgelegenen weiter.
      const d = (r) => Math.hypot(r.x - last.x, r.y - last.y);
      cur = (last && [...spots].sort((p, q) => d(p) - d(q))[0] || spots[0])?.id || null;
    }
    last = spots.find((r) => r.id === cur) || last;
    if (!els.has(carry)) carry = null;
    for (const [id, e] of els) {
      const label = b.label(id);
      if (e._label !== label) { e._label = label; e.setAttribute('aria-label', label); }
      const tab = id === cur ? 0 : -1;
      if (e.getAttribute('tabindex') !== String(tab)) e.tabIndex = tab; // ohne Attribut meldet ein div auch -1, nimmt aber keinen Fokus an
      for (const x of e.querySelectorAll('button')) if (x.tabIndex !== tab) x.tabIndex = tab;
    }
    if (gone && cur) go(cur);
    showHint();
  }

  const at = (id) => { if (id && id !== cur && els.has(id)) { cur = id; update(); } };

  function onKey(e) {
    if (e.metaKey || e.ctrlKey || e.altKey) return;
    const ne = e.target.closest('.note');
    if (!ne || e.target.matches('textarea')) return;
    const id = ne.dataset.id;
    if (e.target !== ne) { // auf einem Knopf im Zettel: Esc führt zurück zum Zettel
      if (e.key === 'Escape') { e.stopPropagation(); go(id); }
      return;
    }
    const done = () => { e.preventDefault(); e.stopPropagation(); showHint(); }; // die Tasten der Regie und des Boards gelten dann nicht
    if (DIR[e.key]) {
      if (e.shiftKey) b.move(id, DIR[e.key]);
      else {
        const spots = b.spots(), to = nextTo(spots.find((r) => r.id === id), spots.filter((r) => r.id !== id && (!carry || r.id === carry || b.canStack(carry, r.id))), DIR[e.key]);
        if (to) go(to.id);
      }
      return done();
    }
    if (e.key === 'Enter' || e.key === ' ') {
      if (carry) { const c = carry; carry = null; if (c !== id && b.canStack(c, id)) { b.stack(c, id); go(id); } } else b.use(id);
      return done();
    }
    if (e.key === 'Escape' && carry) { carry = null; return done(); }
    if ((e.key === 's' || e.key === 'S') && b.spots().some((r) => r.id !== id && b.canStack(id, r.id))) { carry = id; b.say(CARRY); return done(); }
    if ((e.key === 'Backspace' || e.key === 'Delete') && b.back(id)) done();
  }

  const onIn = (e) => {
    const ne = e.target.closest('.note');
    if (ne && els.has(ne.dataset.id)) {
      vp.scrollLeft = vp.scrollTop = 0; // der Browser rückt sonst die Fläche selbst zurecht, das macht die Kamera
      at(ne.dataset.id);
      if (e.target === ne) b.focus(ne.dataset.id);
    }
    showHint();
  };
  const onOut = () => setTimeout(() => { if (!focused()) carry = null; showHint(); });
  // Ein Klick auf einen Zettel markiert ihn nur. Bekäme er den Fokus, blätterten die Pfeiltasten danach Zettel statt Bühne.
  const onMouse = (e) => { if (e.target.closest('.note') && !e.target.closest('button, textarea')) e.preventDefault(); };
  const onPointer = () => { pointer = true; if (document.activeElement?.matches?.('.note')) document.activeElement.blur(); }, // ab jetzt gilt, was angeklickt ist
    onAnyKey = () => { pointer = false; };

  vp.addEventListener('keydown', onKey);
  vp.addEventListener('focusin', onIn);
  vp.addEventListener('focusout', onOut);
  vp.addEventListener('mousedown', onMouse);
  window.addEventListener('pointerdown', onPointer, true);
  window.addEventListener('keydown', onAnyKey, true);

  return {
    update, at, go,
    byKey: () => !pointer,
    destroy() { window.removeEventListener('pointerdown', onPointer, true); window.removeEventListener('keydown', onAnyKey, true); },
  };
}
