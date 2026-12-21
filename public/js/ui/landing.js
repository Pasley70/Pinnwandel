// Startseite: Raum betreten (Teilnehmende) oder Raum erstellen (Moderation) – für Retro, Schätzen oder Ausrichten.
// Dazu: die gespeicherten Räume der Moderation und der Einstieg in den Proberaum.

import { icon } from '../formats.js';
import { KINDS, KIND_ORDER, kindOf, estKind } from '../flows.js';
import { esc, genCode, normCode, ago, left, field } from '../util.js';
import { listHosted, loadHosted, forgetHosted, isRoomOpen, KEEP_DAYS } from '../rooms.js';
import { APP_NAME, ENV, BUILD } from '../config.js';
import { LOGO, toast } from './common.js';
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
          <span>${k.name} · ${ended ? 'beendet' : `${esc(where)} · ${esc(r.code)}`}</span>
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

// Proberaum gibt es für Retro und Schätzen. Ausrichten läuft am selben Tisch wie Planning Poker: geübt wird dort.
const PROBE = {
  retro: '<b>Erst mal ausprobieren?</b> 5 Minuten mit erfundenem Team. Niemand sieht zu.',
  est: '<b>Erst mal ausprobieren?</b> 5 Minuten mit erfundenem Team. Niemand sieht zu.',
  decide: '<b>Erst mal ausprobieren?</b> Wert-Check und Übergabe laufen wie Planning Poker. Geübt wird dort: 5 Minuten mit erfundenem Team.',
};
const practiceKind = (k) => (k === 'decide' ? 'est' : k);

export function renderLanding(root, { onCreate, onJoin, onResume, onPractice, onMode, mode, error, prefill = {} }) {
  document.title = APP_NAME;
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
        <span class="eyebrow">Teilnehmen</span>
        <h2>Raum betreten</h2>
        <label class="field"><span>Einladungs-Code</span>
          <input ${field('code')} required spellcheck="false" autocapitalize="characters" placeholder="z. B. OTTER-KEKS-427" value="${esc(prefill.code || '')}"></label>
        <label class="field"><span>Dein Name</span>
          <input ${field('name')} required maxlength="24" placeholder="So sehen dich die anderen" value="${esc(prefill.name || '')}"></label>
        <button class="btn primary big" type="submit">Rein da ${icon('arrow')}</button>
        ${mode === 'local' ? '' : `<button class="link land-check" type="button" data-netcheck>Klappt es nicht? Verbindung testen</button>`}
      </form>

      <form class="card entry-card mod" data-form="create" autocomplete="off">
        <span class="eyebrow">Moderieren</span>
        <h2>Raum erstellen</h2>
        <div class="kind-pick" role="radiogroup" aria-label="Was machen wir?">
          ${KIND_ORDER.map((id) => { const k = KINDS[id]; return `<label><input type="radio" name="kind" value="${id}" ${id === pre ? 'checked' : ''}><span>${icon(k.icon)}<b>${k.name}</b><small>${k.sub}</small></span></label>`; }).join('')}
        </div>
        <label class="field"><span>Titel</span>
          <input ${field('title')} required maxlength="60" placeholder="${KINDS[pre].ph}"></label>
        <details class="cr-more"><summary>Code und Name anpassen</summary><div>
          <label class="field"><span>Einladungs-Code</span>
            <span class="code-row"><input ${field('code')} maxlength="24" spellcheck="false" value="${freeCode()}">
            <button type="button" class="icon-btn" data-reroll title="Neuen Code würfeln" aria-label="Neuen Code würfeln">${icon('dice')}</button></span></label>
          <label class="field"><span>Dein Name <em>optional</em></span>
            <input ${field('name')} maxlength="24" placeholder="Moderation"></label>
        </div></details>
        <button class="btn big" type="submit">Raum öffnen</button>
        ${prefill.code ? '' : `<div class="probe">
          <p class="probe-t">${PROBE[pre]}</p>
          <button class="btn" type="button" data-practice>Proberaum öffnen</button>
        </div>`}
      </form>
    </section>

    <section class="resume" aria-label="Deine Räume" hidden></section>

    <footer class="land-foot">
      <label class="tabs-only"><input type="checkbox" data-tabs-only ${mode === 'local' ? 'checked' : ''}>
        <span>Nur in diesem Browser <em>– ohne Netz, zum Testen mit mehreren Tabs</em></span></label>
      <span class="land-legal">${BUILD.version ? `<span class="build" title="${esc([BUILD.commit, BUILD.date].filter(Boolean).join(' · '))}">${esc(BUILD.version)}</span>` : ''}<a href="2028.html" title="Pinnwandel 2028 – ein Essay">2028</a><a href="impressum.html">Impressum</a><a href="datenschutz.html">Datenschutz</a></span>
    </footer>
  </main>`;

  const join = root.querySelector('[data-form="join"]');
  const create = root.querySelector('[data-form="create"]');
  const kind = () => create.querySelector('input[name="kind"]:checked')?.value || 'retro';

  join.addEventListener('submit', (e) => {
    e.preventDefault();
    const code = normCode(join.code.value);
    const name = join.name.value.trim();
    if (!code) return join.code.focus();
    onJoin({ code, name });
  });
  create.addEventListener('submit', (e) => {
    e.preventDefault();
    const code = normCode(create.code.value) || freeCode(); // leer gelassen: Das Feld ist meist zugeklappt, also nicht nachfragen
    const old = loadHosted(code);
    if (old && !confirm(`Unter ${code} ist hier noch „${old.title}“ gespeichert.\nNeuen Raum anlegen und den alten löschen?`)) { create.querySelector('.cr-more').open = true; create.code.focus(); return; }
    onCreate({ code, title: create.title.value.trim(), name: create.name.value.trim(), kind: kind() });
  });
  create.addEventListener('change', (e) => {
    if (e.target.name !== 'kind') return;
    create.title.placeholder = KINDS[kind()].ph;
    const pt = create.querySelector('.probe-t');
    if (pt) pt.innerHTML = PROBE[kind()];
  });
  create.code.addEventListener('blur', () => { create.code.value = normCode(create.code.value); });
  root.querySelector('[data-reroll]').addEventListener('click', () => { create.code.value = freeCode(); });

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

  root.querySelector('[data-practice]')?.addEventListener('click', () => onPractice(practiceKind(kind()))); // übt, was darüber gewählt ist

  if (prefill.code && !prefill.name) join.name.focus();
  if (prefill.kind) { create.title.focus({ preventScroll: true }); create.scrollIntoView({ block: 'center' }); } // kommt aus dem Proberaum
}
