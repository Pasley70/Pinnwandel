// Regeln vor dem Schätzen (Onboarding): Worum geht's, Spielregeln, Ablauf, Tipps nur für die Moderation.

import { METHODS, scaleLabel, deckOf, wsjfScale } from '../estimate.js';
import { icon, levelDots } from '../formats.js';
import { esc } from '../util.js';

export function erulesScreen(el, ctx) {
  el.innerHTML = '<main class="erules"></main>';
  const box = el.firstElementChild;
  let sig = '';

  el.addEventListener('click', (e) => {
    if (e.target.closest('[data-go]')) ctx.send({ t: 'goto', i: ctx.view().stepIdx + 1 });
  });

  return {
    update(v) {
      const m = METHODS[v.formatId];
      const e = v.est;
      const n = e.items.length;
      const facts = [
        `${icon('list')} ${n} ${n === 1 ? 'Item' : 'Items'}`,
        m.id === 'wsjf' ? `${icon('scale')} Skala ${esc(wsjfScale(e).range)}, je Spalte relativ` : m.id === 'dor' ? `${icon('clipboard')} ${esc(e.dor.name)}` : `${icon('cards')} ${esc(scaleLabel(e))}`,
        m.id === 'poker' ? `${icon('clock')} ${e.timebox} min pro Item` : '',
        m.id === 'poker' ? `${icon('eye')} ${e.named ? 'Aufdecken mit Namen' : 'Anonym aufdecken'}` : '',
      ].filter(Boolean);
      const extras = m.id === 'poker' ? deckOf(e).filter((x) => ['?', '∞', '☕'].includes(x)) : [];
      const extraTxt = { '?': '? = Ich verstehe es nicht', '∞': '∞ = Zu groß, bitte schneiden', '☕': '☕ = Ich brauche eine Pause' };
      const html = `
      <div class="rules-card">
        <div class="rules-side">
          <div class="rules-art">${m.art}</div>
          ${v.isMod ? `<section class="rules-mod"><h5>${icon('spark')} Nur für dich</h5><ul>${m.modTips.map((t) => `<li>${esc(t)}</li>`).join('')}</ul></section>` : ''}
        </div>
        <div class="rules-body">
          <span class="eyebrow">${levelDots(m)} · ${esc(m.scope)} · ${esc(m.pace)}</span>
          <h2>${esc(m.name)}</h2>
          <p class="rules-tag">${esc(m.about)}</p>
          <p class="er-facts">${facts.map((f) => `<span>${f}</span>`).join('')}</p>
          <div class="rules-cols">
            <section><h5>Spielregeln</h5><ol class="rules-list">${m.rules.map((r) => `<li>${esc(r)}</li>`).join('')}</ol>
              ${extras.length ? `<p class="er-extras">${extras.map((x) => `<span>${esc(extraTxt[x])}</span>`).join('')}</p>` : ''}</section>
            <section><h5>Ablauf</h5><ol class="agenda">${m.steps.map((s, i) => `<li class="${i === v.stepIdx ? 'now' : ''}"><span>${esc(s.title)}</span><em>${s.perItem ? `${e.timebox} min/Item` : `${s.min} min`}</em></li>`).join('')}</ol></section>
          </div>
          <div class="rules-foot">${v.isMod
            ? `<button class="btn primary big" data-go>Los geht’s ${icon('arrow')}</button><span class="muted">Regeln kurz vorlesen. Dann starten.</span>`
            : '<span class="waiting"><i></i><i></i><i></i></span><span class="muted">Gleich geht’s los. Die Moderation startet.</span>'}</div>
        </div>
      </div>`;
      if (html === sig) return;
      sig = html;
      box.classList.toggle('mod', v.isMod);
      box.innerHTML = html;
    },
  };
}
