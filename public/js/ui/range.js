// Bereich einer Skala wählen: alle Werte in einer Leiste, der gewählte Abschnitt ist hervorgehoben.
// Bedienung wie bei Reisedaten: klicken oder ziehen. Was ein Klick bewirkt, zeigt schon das Überfahren.

import { esc } from '../util.js';

const MIN = 3; // weniger Werte wären keine Schätzung; der Host prüft das ebenfalls

/**
 * Neuer Bereich nach einem Klick auf Wert i – oder null, wenn zu wenig übrig bliebe.
 * Außerhalb: erweitern bis dorthin. Auf einem Ende: dieses Ende fällt weg.
 * Dazwischen: das nähere Ende rückt heran, genau in der Mitte das obere.
 */
export function clickRange([a, b], i) {
  const r = i < a ? [i, b] : i > b ? [a, i]
    : i === a ? [a + 1, b] : i === b ? [a, b - 1]
    : i - a < b - i ? [i, b] : [a, i];
  return r[1] - r[0] + 1 >= MIN ? r : null;
}

/** Neuer Bereich beim Ziehen von Wert `from` nach `to`: ein Ende verschieben oder neu aufziehen. Immer gültig. */
export function dragRange([a, b], from, to, last) {
  const gap = MIN - 1;
  if (to === from) return [a, b];
  if (from === a) return [Math.min(to, b - gap), b];
  if (from === b) return [a, Math.max(to, a + gap)];
  let lo = Math.min(from, to), hi = Math.max(from, to);
  if (hi - lo < gap) { if (to > from) hi = lo + gap; else lo = hi - gap; }
  if (hi > last) { hi = last; lo = last - gap; }
  if (lo < 0) { lo = 0; hi = gap; }
  return [lo, hi];
}

export function rangeStrip({ onChange, onTooSmall }) {
  const el = document.createElement('span');
  el.className = 'rg';
  el.innerHTML = '<span class="rg-track"><span class="rg-in" role="group"></span></span><span class="set-h rg-hint"></span>';
  const box = el.querySelector('.rg-in'), hint = el.querySelector('.rg-hint');
  let values = [], range = [0, 0], cells = [];
  let drag = null, dragged = false; // drag: { from, r }

  const name = ([a, b]) => `${values[a]} bis ${values[b]}`;
  const cellOf = (e) => { const c = e.target.closest?.('[data-rv]'); return c ? +c.dataset.rv : null; };
  const cellAt = (x) => {
    const r = box.getBoundingClientRect();
    return Math.max(0, Math.min(values.length - 1, Math.floor(((x - r.left) / r.width) * values.length)));
  };

  /** Bereich zeichnen; next = was beim Klicken daraus würde (Überfahren). */
  function paint([a, b], next = null) {
    box.style.setProperty('--a', a);
    box.style.setProperty('--b', b);
    cells.forEach((c, i) => {
      const on = i >= a && i <= b, then = next ? i >= next[0] && i <= next[1] : on;
      c.classList.toggle('in', on);
      c.classList.toggle('end', i === a || i === b);
      c.classList.toggle('add', !on && then);
      c.classList.toggle('drop', on && !then);
      c.setAttribute('aria-pressed', on);
    });
    box.setAttribute('aria-label', `Bereich der Skala: ${name([a, b])}`);
    hint.textContent = next || drag ? name(next || [a, b]) : 'Klicken oder ziehen';
  }

  function focusable(i) { cells.forEach((c, k) => { c.tabIndex = k === i ? 0 : -1; }); }

  function commit(r) {
    if (r[0] === range[0] && r[1] === range[1]) { paint(range); return; }
    range = r;
    paint(r);
    onChange([...r]);
  }

  box.addEventListener('click', (e) => {
    const i = cellOf(e);
    if (i === null || dragged) return;
    const r = clickRange(range, i);
    if (r) commit(r); else onTooSmall();
  });
  box.addEventListener('pointerover', (e) => {
    const i = cellOf(e);
    if (e.pointerType === 'mouse' && !drag && i !== null) paint(range, clickRange(range, i));
  });
  box.addEventListener('pointerleave', () => { if (!drag) paint(range); });
  box.addEventListener('focusin', (e) => { const i = cellOf(e); if (i !== null) focusable(i); });
  box.addEventListener('keydown', (e) => {
    const d = { ArrowLeft: -1, ArrowRight: 1 }[e.key], i = cellOf(e);
    if (!d || i === null) return;
    e.preventDefault();
    cells[i + d]?.focus();
  });

  box.addEventListener('pointerdown', (e) => {
    const from = cellOf(e);
    if (from === null || e.button || drag) return;
    const id = e.pointerId;
    dragged = false;
    const move = (ev) => {
      if (ev.pointerId !== id) return;
      const to = cellAt(ev.clientX);
      if (!drag && to === from) return;
      dragged = true;
      drag = { r: dragRange(range, from, to, values.length - 1) };
      el.classList.add('dragging');
      paint(drag.r);
    };
    const end = (ev) => {
      if (ev.pointerId !== id) return;
      document.removeEventListener('pointermove', move);
      document.removeEventListener('pointerup', end);
      document.removeEventListener('pointercancel', end);
      el.classList.remove('dragging');
      const r = drag?.r;
      drag = null;
      if (r && ev.type === 'pointerup' && el.isConnected) commit(r); else paint(range);
      setTimeout(() => { dragged = false; }); // erst nach dem click, der auf pointerup folgt
    };
    document.addEventListener('pointermove', move);
    document.addEventListener('pointerup', end);
    document.addEventListener('pointercancel', end);
  });

  return {
    el,
    update(vals, r) {
      if (vals !== values) {
        values = vals;
        box.style.setProperty('--n', vals.length);
        box.innerHTML = `<i class="rg-band"></i><i class="rg-end a"></i><i class="rg-end b"></i>${vals.map((x, i) => `<button type="button" data-rv="${i}">${esc(x)}</button>`).join('')}`;
        cells = [...box.querySelectorAll('[data-rv]')];
        focusable(r[0]);
        range = [...r];
        paint(range);
      } else if (r[0] !== range[0] || r[1] !== range[1]) {
        range = [...r];
        if (!drag) paint(range);
      }
    },
  };
}
