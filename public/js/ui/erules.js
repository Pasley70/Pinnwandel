// Regeln vor dem Schätzen (Onboarding): Worum geht's, Spielregeln, Ablauf, Tipps nur für die Moderation.
// Übergabe: dazu die Leitplanken. Abhaken darf die Moderation, sehen alle.

import { methodFor, scaleName, scaleLabel, deckOf, wsjfScale } from '../estimate.js';
import { itemPlan } from '../breaks.js';
import { levelsHtml, guardsHtml } from './estparts.js';
import { icon, levelDots } from '../formats.js';
import { esc } from '../util.js';

export function erulesScreen(el, ctx) {
  el.innerHTML = '<div class="erules"></div>';
  const box = el.firstElementChild;
  let sig = '';

  el.addEventListener('click', (e) => {
    if (e.target.closest('[data-go]')) ctx.send({ t: 'goto', i: ctx.view().stepIdx + 1 });
    const g = e.target.closest('[data-guard]');
    if (g) ctx.send({ t: 'e:guard', k: g.dataset.guard, v: g.getAttribute('aria-pressed') !== 'true' });
  });

  return {
    update(v) {
      const m = methodFor(v.est, v.formatId);
      const e = v.est;
      const cards = m.id === 'poker' || !!m.cards;
      const n = e.items.length, plan = itemPlan(m, e);
      const facts = [
        `${icon('list')} ${n} ${n === 1 ? 'Item' : 'Items'}`,
        m.id === 'wsjf' ? `${icon('scale')} Skala ${esc(wsjfScale(e).range)}, je Spalte relativ` : m.id === 'dor' ? `${icon('clipboard')} ${esc(e.dor.name)}` : `${icon('cards')} ${esc(scaleLabel(e))}`,
        cards ? `${icon('clock')} ${e.timebox} min pro Item` : '',
        plan?.breaks ? `${icon('coffee')} ≈ ${plan.min} min, ${plan.breaks === 1 ? 'eine Pause' : `${plan.breaks} Pausen`}` : '',
        cards ? `${icon('eye')} ${e.named ? 'Aufdecken mit Namen' : 'Anonym aufdecken'}` : '',
      ].filter(Boolean);
      // Übergabe, Wert-Check: „⚠“ bzw. „✕“ steht schon bei den Stufen.
      const extras = cards ? deckOf(e).filter((x) => ['?', '∞', '☕'].includes(x) && !scaleName(e, x)) : [];
      const extraTxt = { '?': `? = ${m.unsure || 'Ich verstehe es nicht'}`, '∞': '∞ = Zu groß, bitte schneiden', '☕': '☕ = Ich brauche eine Pause' };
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
            <section><h5>Ablauf</h5><ol class="agenda">${m.steps.map((s, i) => `<li class="${i === v.stepIdx ? 'now' : s.type === 'break' ? 'break' : ''}"><span>${esc(s.title)}</span><em>${s.perItem ? `${e.timebox} min/Item` : `${s.min} min`}</em></li>`).join('')}</ol></section>
            ${m.id === 'handover' ? `<section class="er-guards"><h5>Leitplanken · gelten für alle Items</h5><p class="er-gq">Stehen sie dort, wo euer Agent sie liest?</p>${guardsHtml(e, v.isMod)}</section>` : ''}
            ${m.cards ? `<section class="er-levels"><h5>Die Karten</h5>${levelsHtml(m.id)}</section>` : ''}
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
