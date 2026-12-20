// Gemeinsame UI-Bausteine: Toasts, schwebende Reaktionen, Konfetti, Logo.

import { icon } from '../formats.js';
import { esc, left } from '../util.js';
import { KEEP_DAYS } from '../rooms.js';

export const LOGO = `<svg class="logo-mark" viewBox="0 0 32 32" aria-hidden="true">
  <rect width="32" height="32" rx="9" fill="currentColor"/>
  <path d="M10.6 12.2a7 7 0 1 1-1 7.9" fill="none" stroke="#fff" stroke-width="2.4" stroke-linecap="round"/>
  <path d="M9 7.8v4.8h4.8" fill="none" stroke="#fff" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/>
  <circle cx="16.6" cy="16.4" r="2.3" fill="var(--accent)"/>
</svg>`;

export function toast(msg, kind = '') {
  const host = document.getElementById('toasts');
  if (!host) return;
  const el = document.createElement('div');
  el.className = `toast ${kind}`;
  el.textContent = msg;
  host.appendChild(el);
  while (host.children.length > 3) host.firstChild.remove();
  setTimeout(() => el.classList.add('out'), 2800);
  setTimeout(() => el.remove(), 3200);
}

/** „Ergebnis sichern“: Wo liegt es, und wie lange? Für Moderation, Gäste und gespeicherte Ergebnisse verschieden. */
export const keepNote = (v) => (v.practice ? 'Im Proberaum wird nichts gespeichert. Die Knöpfe gehen trotzdem: Probier aus, wie euer Ergebnis später aussieht.'
  : v.archive ? `Liegt nur in diesem Browser, ${left(v.archive.until)}. Danach wird es gelöscht.`
  : v.isMod ? `Nichts liegt auf einem Server. Das Ergebnis bleibt ${KEEP_DAYS} Tage in diesem Browser. Für die anderen oder für länger: hier sichern.`
  : 'Nichts liegt auf einem Server – auch nicht in deinem Browser. Sichere das Ergebnis, bevor du den Tab schließt.');

/** Leiste unter der Überschrift, wenn der Raum beendet, aber noch offen ist (nur Moderation). */
export const endedBar = (v) => (v.phase !== 'ended' || !v.isMod || v.archive ? '' : v.practice ? `
  <button class="btn primary" data-real>Jetzt mit deinem Team ${icon('arrow')}</button>
  <button class="btn ghost" data-leave>Proberaum verlassen</button>` : `
  <button class="btn sm" data-resume-room>${icon('reset')} Doch weitermachen</button>
  <button class="btn sm ghost" data-leave>Raum schließen</button>
  <span class="muted">Noch offen: Alle sehen das Ergebnis. Nach dem Schließen geht Weitermachen nicht mehr.</span>`);

export function floatReaction(emoji, name) {
  const host = document.getElementById('reactions');
  if (!host) return;
  const el = document.createElement('div');
  el.className = 'rx';
  el.style.left = `${12 + Math.random() * 76}%`;
  el.style.setProperty('--drift', `${Math.round((Math.random() - 0.5) * 80)}px`);
  el.innerHTML = `<span class="rx-e">${esc(emoji)}</span>${name ? `<span class="rx-n">${esc(name)}</span>` : ''}`;
  host.appendChild(el);
  if (host.children.length > 24) host.firstChild.remove();
  setTimeout(() => el.remove(), 2600);
}

// Ein Hauch Konfetti, gedämpfte Farben. Keine Party, eher ein Schulterklopfen.
export function confetti(anchor) {
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const r = anchor?.getBoundingClientRect() || { left: innerWidth / 2, top: innerHeight / 3, width: 0, height: 0 };
  const host = document.getElementById('reactions');
  const tones = ['var(--mint-note)', 'var(--rose-note)', 'var(--sky-note)', 'var(--sand-note)', 'var(--lilac-note)', 'var(--accent)'];
  for (let i = 0; i < 28; i++) {
    const p = document.createElement('i');
    p.className = 'confetti';
    const a = Math.random() * Math.PI * 2, d = 80 + Math.random() * 160;
    p.style.left = `${r.left + r.width / 2}px`;
    p.style.top = `${r.top + r.height / 2}px`;
    p.style.background = tones[i % tones.length];
    p.style.setProperty('--dx', `${Math.cos(a) * d}px`);
    p.style.setProperty('--dy', `${Math.sin(a) * d * 0.6 + 120}px`);
    p.style.setProperty('--rot', `${Math.round(Math.random() * 720 - 360)}deg`);
    p.style.animationDelay = `${Math.random() * 120}ms`;
    host.appendChild(p);
    setTimeout(() => p.remove(), 1800);
  }
}

export function loading(root, title, sub = '') {
  root.innerHTML = `<div class="loading"><div class="loader"><i></i><i></i><i></i></div><p class="loading-t">${esc(title)}</p>${sub ? `<p class="loading-s">${esc(sub)}</p>` : ''}</div>`;
}

/**
 * Auswahl mit Ausweg: ein natives <select> wie alle anderen Auswahlfelder, dazu ein Textfeld für freie Eingaben.
 * „Andere …“ schaltet auf das Textfeld um; leer verlassen oder Esc führt zurück zur vorigen Wahl.
 * `set(namen)` füllt die Liste neu und behält die aktuelle Wahl, auch wenn sie nicht (mehr) darin steht.
 */
const OTHER = '\u0001andere';
export function choice(sel, inp, { empty = '', other = 'Andere …' } = {}) {
  let list = [], prev = '';
  const mark = () => sel.classList.toggle('empty', !sel.value);
  const draw = (val) => {
    const names = val && !list.includes(val) ? [...list, val] : list;
    sel.innerHTML = (empty ? `<option value="">${esc(empty)}</option>` : '')
      + names.map((n) => `<option value="${esc(n)}">${esc(n)}</option>`).join('')
      + `<option value="${OTHER}">${esc(other)}</option>`;
    sel.value = prev = val;
    mark();
  };
  const back = (val = prev) => { inp.hidden = true; inp.value = ''; sel.hidden = false; draw(val); };
  sel.addEventListener('change', () => {
    if (sel.value !== OTHER) { prev = sel.value; return mark(); }
    sel.hidden = true;
    inp.hidden = false;
    inp.focus();
  });
  inp.addEventListener('keydown', (e) => {
    if (e.key !== 'Escape') return;
    e.preventDefault();
    e.stopPropagation();
    back();
    sel.focus();
  });
  inp.addEventListener('blur', () => { if (!inp.value.trim()) back(); });
  return {
    get value() { return inp.hidden ? (sel.value === OTHER ? '' : sel.value) : inp.value.trim(); },
    set(names, val = this.value) {
      const next = [...new Set(names.filter(Boolean))];
      if (next.join('\n') === list.join('\n')) return;
      list = next;
      if (inp.hidden) draw(val);
    },
    reset: () => back(''),
  };
}
