// Matrix: Nutzen nach oben, Aufwand nach rechts. Nur Ansicht – geschätzt wird Spalte für Spalte im Eimer-Board (bucket.js),
// nachjustiert in der Tabelle darunter (rank.js). Die Zahl am Item ist sein Rang, die Ecken sind nur Beschriftung.

import { esc } from '../util.js';
import { dimsOf, wsjfScale, wsjfLabel, CORNERS } from '../estimate.js';

const FULL = 3; // Ab so vielen Items in einem Feld stehen dort nur noch die Zahlen

/** rows aus rankingOf. Items mit fehlendem Wert stehen nur in der Tabelle. */
export function matrixHtml(rows, cfg, mid) {
  const vals = wsjfScale(cfg).values, n = vals.length;
  const up = dimsOf(mid).find((d) => d.top), right = dimsOf(mid).find((d) => !d.top);
  const side = (i) => (i < (n - 1) / 2 ? 0 : i > (n - 1) / 2 ? 1 : null); // die mittlere Stufe gehört zu keiner Ecke
  const corner = (y, x) => (y === null || x === null ? '' : y ? (x ? 'big' : 'quick') : x ? 'drain' : 'fill');
  const lab = (k) => `<span class="mx-c ${k}" title="${esc(CORNERS[k].long)}">${esc(CORNERS[k].name)}</span>`;
  const placed = rows.filter((r) => r.score !== null), miss = rows.length - placed.length;
  const cells = [...vals.keys()].reverse().map((y) => `<span class="mx-t y">${esc(wsjfLabel(cfg, vals[y]))}</span>${vals.map((v, x) => {
    const here = placed.filter((r) => r.it.wsjf[up.id] === vals[y] && r.it.wsjf[right.id] === v);
    const k = corner(side(y), side(x));
    return `<div class="mx-f${k ? ` ${k}` : ''}${here.length >= FULL ? ' full' : ''}">${here.map((r) => {
      const name = `${r.it.key ? `${r.it.key} ` : ''}${r.it.title}`;
      return `<button class="mx-i${r.rank <= 3 ? ' top' : ''}" data-open="${esc(r.it.id)}" title="${esc(name)}" aria-label="Rang ${r.rank}: ${esc(name)}, ${esc(up.name)} ${esc(wsjfLabel(cfg, vals[y]))}, ${esc(right.name)} ${esc(wsjfLabel(cfg, v))}"><b>${r.rank}</b><span>${esc(r.it.title)}</span></button>`;
    }).join('')}</div>`;
  }).join('')}`).join('');
  return `<div class="mx" style="--n:${n}">
    <div class="mx-ends">${lab('quick')}${lab('big')}</div>
    <span class="mx-y">${esc(up.name)} →</span>
    <div class="mx-grid">${cells}<span></span>${vals.map((v) => `<span class="mx-t">${esc(wsjfLabel(cfg, v))}</span>`).join('')}</div>
    <span class="mx-x">${esc(right.name)} →</span>
    <div class="mx-ends">${lab('fill')}${lab('drain')}</div>
  </div>${miss ? `<p class="mx-miss">${miss} ${miss === 1 ? 'Item fehlt' : 'Items fehlen'} im Bild, weil noch ein Wert fehlt.</p>` : ''}`;
}
