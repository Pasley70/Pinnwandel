// Pause: für alle dieselbe ruhige Ansicht. Wann geht es weiter, und womit?

import { flowOf } from '../flows.js';
import { icon } from '../formats.js';
import { esc } from '../util.js';

export function pauseScreen(el, ctx) {
  let sig = '';
  return {
    update(v) {
      const t = v.timer, next = v.rest ? v.est?.items.find((i) => i.id === v.est.current)?.title : flowOf(v)?.steps[v.stepIdx + 1]?.title;
      const at = t.running && new Date(t.endsAt - ctx.offset()).toLocaleTimeString('de-DE', { hour: '2-digit', minute: '2-digit' });
      const html = `<div class="pause">
        <span class="pause-art">${icon('coffee')}</span>
        <h2>${at ? `Pause bis ${at} Uhr` : t.left > 0 ? 'Pause' : 'Gleich geht’s weiter.'}</h2>
        <p>${at || t.left > 0 ? 'Aufstehen, lüften, etwas trinken.' : 'Seid ihr alle wieder da?'}</p>
        ${next ? `<p class="pause-next">Danach: <b>${esc(next)}</b></p>` : ''}</div>`;
      if (html !== sig) { sig = html; el.innerHTML = html; }
    },
  };
}
