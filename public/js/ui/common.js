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

/** Noch nicht ausreichend erprobt. Steht nur dort, wo die Moderation ihre KI dazuholt. */
export const BETA = '<span class="beta">Beta</span>';
export const aiTag = '<span class="ai-tag">KI</span>';
/** Dasselbe zum Anklicken, für Leute-Liste und Chat. Von wem sie ist, sagt der Klick: Den behandelt room.js mit aiInfoText. */
export const aiTagBtn = (pid) => `<button type="button" class="ai-tag" data-ai="${esc(pid)}" title="Woher kommt diese KI?" aria-label="KI. Woher kommt sie?">KI</button>`;
/** Ihre Rolle als zweite Zeile in der Leute-Liste. */
export const aiRole = (p) => (p.role === 'ai' && p.as ? `<small class="ai-role">Rolle: ${esc(p.as)}</small>` : '');
/** Leute-Liste: Jede KI steht direkt unter dem Menschen, der sie dazugeholt hat. Alle anderen behalten ihren Platz. */
export function aiBelow(people) {
  const under = (p) => p.role === 'ai' && p.from && people.some((x) => x.pid === p.from);
  return people.filter((p) => !under(p)).flatMap((p) => [p, ...people.filter((x) => under(x) && x.from === p.pid)]);
}
export const aiInfoText = (p) => `${p.name} ist eine KI. ${p.as ? `Rolle: ${p.as}. ` : ''}${p.by ? `Dazugeholt von ${p.by}. Kann von ${p.by} vorab Kontext bekommen und privat etwas fragen.` : p.marked ? 'Die Moderation hat sie gekennzeichnet.' : 'Sie hat sich selbst so angemeldet. Wer sie schickt, ist nicht bekannt.'}`;
/** Name an einem Beitrag: „du“ oder der Name, bei einer KI mit Kennzeichen. Leer, solange er noch nicht zu sehen ist. */
export const byline = (n) => (n.mine ? `<em>du</em>${n.ai ? ` ${aiTag}` : ''}` : n.by ? `<span>${esc(n.by)}</span>${n.ai ? ` ${aiTag}` : ''}` : '');

/** Beschreibung einer Action, zugeklappt. keepOpen lässt beim Neuzeichnen offen, was offen war. */
export const actMore = (a) => (a.desc ? `<details class="a-more" data-more="${esc(a.id)}"><summary>Beschreibung</summary><p>${esc(a.desc)}</p></details>` : '');
export function keepOpen(box, html) {
  const open = [...box.querySelectorAll('.a-more[open]')].map((d) => d.dataset.more);
  box.innerHTML = html;
  for (const d of box.querySelectorAll('.a-more')) d.open = open.includes(d.dataset.more);
}

/** Person zu einer Kennung, auch wenn sie inzwischen entfernt wurde. */
export const personOf = (v, pid) => v.people.find((p) => p.pid === pid) || v.gone?.find((p) => p.pid === pid) || null;
/** Knopf „Entfernen“ in den Leute-Listen (nur Moderation). Den Klick behandelt room.js. */
export const kickBtn = (v, p) => (!v.isMod || v.archive || p.role === 'mod' ? '' : `<button class="p-out" data-kick="${esc(p.pid)}" title="Aus dem Raum entfernen" aria-label="${esc(p.name)} aus dem Raum entfernen">${icon('x')}</button>`);

/** „Als KI kennzeichnen“, falls sich ein Agent nicht zu erkennen gibt. Nur die eigene Kennzeichnung lässt sich zurücknehmen. */
export const markBtn = (v, p) => (!v.isMod || v.archive || v.practice || p.role === 'mod' || (p.role === 'ai' && !p.marked) ? ''
  : `<button class="p-mark" data-mark="${esc(p.pid)}" title="${p.marked ? `${esc(p.name)} ist doch keine KI` : `${esc(p.name)} als KI kennzeichnen`}">${p.marked ? 'Keine KI' : 'KI?'}</button>`);
export const AI_NOTE = 'Was sie im Raum liest, geht an ihren Anbieter.';

/** Eine Stelle kurz hervorheben, zu der jemand gesprungen ist. */
export function flash(el) {
  el.classList.remove('found'); void el.offsetWidth; el.classList.add('found');
  setTimeout(() => el.classList.remove('found'), 2200);
}

/** Kurze Meldung unten. act: { label, run } = ein Knopf darin, zum Beispiel „Rückgängig“. Dann bleibt sie länger stehen. */
export function toast(msg, kind = '', act = null) {
  const host = document.getElementById('toasts');
  if (!host) return;
  const el = document.createElement('div');
  el.className = `toast ${kind}`;
  el.textContent = msg;
  if (act) {
    const b = document.createElement('button');
    b.type = 'button';
    b.textContent = act.label;
    b.addEventListener('click', () => { el.remove(); act.run(); }, { once: true });
    el.appendChild(b);
  }
  host.appendChild(el);
  while (host.children.length > 3) host.firstChild.remove();
  const ms = act ? 7000 : 2800;
  setTimeout(() => el.classList.add('out'), ms);
  setTimeout(() => el.remove(), ms + 400);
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
    reset: (val = '') => back(val),
  };
}
