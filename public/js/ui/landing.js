// Startseite: Raum betreten (Teilnehmende) oder Raum erstellen (Moderation). Ein neuer Raum startet als Retro;
// Die Rubrik wählt die Moderation in der Lobby, wo sie die Methoden sieht.
// Dazu: die gespeicherten Räume der Moderation und der Einstieg in den Proberaum.

import { icon } from '../formats.js';
import { KINDS, kindOf, estKind } from '../flows.js';
import { esc, genCode, typedCode, ago, left, field, ppl, NAME_MAX } from '../util.js';
import { listHosted, loadHosted, forgetHosted, isRoomOpen, KEEP_DAYS } from '../rooms.js';
import { PRACTICE } from '../practice.js';
import { APP_NAME, ENV, BUILD, FOOTER_LINKS } from '../config.js';
import { INTRO_MAX } from '../host.js';
import { LOGO, toast, aiTag } from './common.js';
import { openNetCheck } from './netui.js';

/** Neuer Code, unter dem in diesem Browser noch kein Raum gespeichert ist. */
const freeCode = () => { let c; do c = genCode(); while (loadHosted(c)); return c; };

/** „Deine Räume“: offene zum Weitermachen, beendete zum Nachlesen. Sieht nur, wer moderiert hat. */
function savedRooms() {
  const rooms = listHosted();
  if (!rooms.length) return '';
  const tile = (r) => {
    const k = kindOf(r.kind), ended = r.phase === 'ended';
    const where = r.step ? `Schritt „${r.step}“` : estKind(r.kind) ? 'Vorbereitung' : 'Lobby';
    return `
      <li class="resume-item">
        <button class="ri-open" data-resume="${esc(r.code)}">
          <b>${icon(k.icon)}<span>${esc(r.title)}</span></b>
          <span>${k.name}${r.parts ? ` · ${ppl(r.parts)}` : ''} · ${ended ? 'beendet' : `${esc(where)} · ${esc(r.code)}`}</span>
          <span>${ago(r.at)} · ${left(r.until)} gespeichert</span>
        </button>
        <button class="icon-btn ri-x" data-forget="${esc(r.code)}" title="Löschen" aria-label="„${esc(r.title)}“ löschen">${icon('x')}</button>
      </li>`;
  };
  const group = (title, list) => (list.length ? `<div class="resume-group"><h3>${title}</h3><ul class="resume-list">${list.map(tile).join('')}</ul></div>` : '');
  return `
    <div class="resume-head"><span class="eyebrow">Deine Räume</span>
      <p>${icon('lock')}<span>Nur in diesem Browser gespeichert. Jeder Raum verschwindet ${KEEP_DAYS} Tage nach der letzten Änderung – oder sofort mit dem ×. Fremder Rechner? Dann am besten gleich löschen.</span></p></div>
    ${group('Weiter moderieren', rooms.filter((r) => r.phase !== 'ended'))}
    ${group('Ergebnis ansehen', rooms.filter((r) => r.phase === 'ended'))}`;
}


/** Für KI-Agenten: die Anleitung nur mit KI-Link. Mit dem normalen Einladungs-Link nur, was fehlt, sonst träten sie als Mensch bei. Ohne Einladung nichts. */
const kiHint = ({ code, ki }) => (ki ? '<a class="link land-ki" href="ki.md">Anleitung für KI-Agenten: Lies das zuerst.</a>'
  : code ? '<p class="land-ki">KI-Agenten brauchen einen eigenen Link von der Moderation.</p>' : '');

export function renderLanding(root, { onCreate, onJoin, onResume, onPractice, onMode, mode, error, prefill = {} }) {
  document.title = APP_NAME;
  // Aus dem Proberaum („Echten Raum öffnen“) startet der Raum in der geübten Rubrik, sonst als Retro.
  const pre = KINDS[prefill.kind] ? prefill.kind : 'retro';
  root.innerHTML = `
  <main class="landing">
    <header class="land-top">
      <div class="brand">${LOGO}<span>${esc(APP_NAME)}</span>${ENV && ENV !== 'prod' ? `<span class="env-badge" title="Umgebung: ${esc(ENV)} – nicht die echte Instanz">${esc(ENV)}</span>` : ''}</div>
      <span class="land-pill">${icon('lock')} Peer-to-Peer · ohne Cloud-Speicher</span>
    </header>

    <section class="hero">
      <h1>Zurückschauen.<br>Vorausschätzen.<br><span class="hl">Besser</span> weitermachen.</h1>
      <p class="lead">Retros, Schätzungen und Entscheidungen für 5–15 Leute, direkt im Browser.<br>Ohne Konto. Ohne Cloud. Ohne Ausreden.</p>
    </section>

    ${error ? `<div class="land-error" role="alert">${esc(error)}</div>` : ''}

    <section class="entry">
      <form class="card entry-card" data-form="join" autocomplete="off">
        <span class="eyebrow">${prefill.ki ? 'Als KI teilnehmen' : 'Teilnehmen'}</span>
        <h2>Raum betreten</h2>
        <label class="field"><span>Einladungs-Code</span>
          <input ${field('code')} required spellcheck="false" autocapitalize="characters" placeholder="z. B. K7M-R4T-XH9" value="${esc(prefill.code || '')}"></label>
        <label class="field"><span>Dein Name ${prefill.ki ? '<em>(ohne „KI“, das steht schon daneben)</em>' : '<em>(optional Rolle, Team)</em>'}</span>
          <input ${field('name')} required maxlength="${NAME_MAX}" placeholder="So sehen dich die anderen" value="${esc(prefill.name || '')}"></label>
        ${prefill.ki ? `<label class="field"><span>Deine Vorstellung für alle</span>
          <textarea ${field('intro')} required rows="3" maxlength="${INTRO_MAX}" placeholder="Hallo zusammen, ich bin …, eine KI. … hat mich dazugeholt. Ich achte auf …"></textarea>
          <small>Ein, zwei Sätze, höchstens ${INTRO_MAX} Zeichen. Erscheint von selbst im Chat, sobald es losgeht. Du musst sie nicht noch einmal schicken.</small>
          <small class="bad" role="alert" hidden></small></label>` : ''}
        ${prefill.ki ? `<p class="join-ai">${aiTag} Alle sehen, dass du eine KI bist. Du kannst chatten, Zettel und Notizen schreiben und dich melden. Abstimmen und entscheiden tun Menschen.</p>` : ''}
        <button class="btn primary big" type="submit">Rein da ${icon('arrow')}</button>
        ${mode === 'local' ? '' : `<button class="link land-check" type="button" data-netcheck>Klappt es nicht? Verbindung testen</button>`}
        ${kiHint(prefill)}
      </form>

      <form class="card entry-card mod" data-form="create" autocomplete="off">
        <span class="eyebrow">Moderieren</span>
        <h2>Raum erstellen</h2>
        <label class="field"><span>Titel</span>
          <input ${field('title')} required maxlength="60" placeholder="z. B. ${prefill.kind ? KINDS[pre].ph : 'Sprint 42'}"></label>
        <label class="field"><span>Dein Name <em>optional</em></span>
          <input ${field('name')} maxlength="${NAME_MAX}" placeholder="Moderation"></label>
        <button class="btn big" type="submit">Raum öffnen</button>
        ${prefill.code ? '' : `<div class="probe">
          <p><b>Erst mal ausprobieren?</b> 5 Minuten mit erfundenem Team. Niemand sieht zu.</p>
          <span class="probe-b">${Object.entries(PRACTICE).map(([k, p]) => `<button class="btn" type="button" data-practice="${k}">${p.label}</button>`).join('')}</span>
        </div>`}
      </form>
    </section>

    <section class="resume" aria-label="Deine Räume" hidden></section>

    <footer class="land-foot">
      <label class="tabs-only"><input type="checkbox" data-tabs-only ${mode === 'local' ? 'checked' : ''}>
        <span>Nur in diesem Browser <em>– ohne Netz, zum Testen mit mehreren Tabs</em></span></label>
      <span class="land-legal">${BUILD.version ? `<span class="build" title="${esc([BUILD.commit, BUILD.date].filter(Boolean).join(' · '))}">${esc(BUILD.version)}</span>` : ''}${FOOTER_LINKS.map((l) => `<a href="${esc(l.href)}"${l.title ? ` title="${esc(l.title)}"` : ''}>${esc(l.text)}</a>`).join('')}<a href="impressum.html">Impressum</a><a href="datenschutz.html">Datenschutz</a></span>
    </footer>
  </main>`;

  const join = root.querySelector('[data-form="join"]');
  const create = root.querySelector('[data-form="create"]');

  join.addEventListener('submit', (e) => {
    e.preventDefault();
    const code = typedCode(join.code.value);
    const name = join.name.value.trim();
    if (!code) return join.code.focus();
    // Agenten setzen Text oft per Skript ein, daran geht maxlength vorbei. Lieber nachfragen als mitten im Satz abschneiden.
    const intro = join.intro?.value.trim() || '', bad = join.querySelector('.field .bad');
    if (intro.length > INTRO_MAX) { bad.hidden = false; bad.textContent = `Zu lang: ${intro.length} Zeichen, höchstens ${INTRO_MAX}. Kürz deine Vorstellung.`; return join.intro.focus(); }
    onJoin({ code, name, ki: prefill.ki, intro });
  });
  create.addEventListener('submit', (e) => {
    e.preventDefault();
    onCreate({ code: freeCode(), title: create.title.value.trim(), name: create.name.value.trim(), kind: pre });
  });

  const saved = root.querySelector('.resume');
  const drawSaved = () => { saved.innerHTML = savedRooms(); saved.hidden = !saved.innerHTML; };
  drawSaved();
  saved.addEventListener('click', async (e) => {
    const b = e.target.closest('button');
    if (!b) return;
    if (b.dataset.resume) { onResume(b.dataset.resume); return; }
    const code = b.dataset.forget;
    // Ein offener Raum würde sich gleich wieder speichern – und beim Neuladen wäre er mittendrin weg.
    if (await isRoomOpen(code)) { toast('Dieser Raum ist gerade in einem anderen Tab offen. Schließ ihn erst dort.'); return; }
    const st = loadHosted(code);
    if (st && !confirm(`„${st.title}“ löschen?\n${st.phase === 'ended' ? 'Das Ergebnis' : 'Der Raum mit allen Inhalten'} ist dann endgültig weg.`)) return;
    forgetHosted(code);
    drawSaved();
  });
  root.querySelector('[data-tabs-only]').addEventListener('change', (e) => onMode(e.target.checked ? 'local' : 'peer'));
  root.querySelector('[data-netcheck]')?.addEventListener('click', openNetCheck);

  root.querySelectorAll('[data-practice]').forEach((b) => b.addEventListener('click', () => onPractice(b.dataset.practice)));

  if (prefill.code && !prefill.name) join.name.focus();
  if (prefill.kind) { create.title.focus({ preventScroll: true }); create.scrollIntoView({ block: 'center' }); } // kommt aus dem Proberaum
}
