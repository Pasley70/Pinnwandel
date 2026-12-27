// „Wie läuft das?“: Worum es geht, Ablauf und Tipps – schon vor der Wahl. Nur für die Moderation.
// Keine eigenen Texte: Alles kommt aus FORMATS und METHODS, wie im Regeln-Schritt.

import { FLOWS } from '../flows.js';
import { icon, levelDots } from '../formats.js';
import { esc } from '../util.js';
import { modal } from './estparts.js';

/** Knopf an einer Karte. Den Klick fängt die Ansicht ab (data-how) und ruft openAbout. */
export const howButton = (id) => `<button class="link fc-how" data-how="${id}" aria-label="${esc(FLOWS[id].name)}: Wie läuft das?">Wie läuft das?</button>`;

export function openAbout(id) {
  const f = FLOWS[id];
  const m = modal({ title: f.name, wide: true });
  m.body.innerHTML = `
    <span class="eyebrow">${levelDots(f)} · ${f.minutes ? `≈ ${f.minutes} min` : `${esc(f.scope)} · ${esc(f.pace)}`}</span>
    <p class="rules-tag">${esc(f.about)}</p>
    <div class="about-cols">
      <section><h5>Ablauf</h5><ol class="agenda">${f.steps.map((s) => `<li class="${s.type === 'break' ? 'break' : ''}"><span>${esc(s.title)}</span><em>${s.min} min${s.perItem ? ' pro Item' : ''}</em></li>`).join('')}</ol></section>
      <section class="rules-mod"><h5>${icon('spark')} Nur für dich</h5><ul>${f.modTips.map((t) => `<li>${esc(t)}</li>`).join('')}</ul></section>
    </div>`;
}
