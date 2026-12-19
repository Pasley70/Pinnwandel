// Startseite: Raum betreten (Teilnehmende) oder Raum erstellen (Moderation) – für Retro oder Schätzen.
// Dazu: gespeicherte Räume der Moderation und die Definition of Ready dieses Browsers verwalten.

import { icon } from '../formats.js';
import { esc, genCode, normCode, ago, left, download } from '../util.js';
import { listHosted, loadHosted, forgetHosted, isRoomOpen, KEEP_DAYS } from '../rooms.js';
import { APP_NAME, ENV, BUILD } from '../config.js';
import { activeDor, saveOwnDor, resetOwnDor, dorTemplateFile, FALLBACK } from '../dor.js';
import { LOGO, toast } from './common.js';
import { openNetCheck } from './netui.js';
import { modal } from './estparts.js';

/** Neuer Code, unter dem in diesem Browser noch kein Raum gespeichert ist. */
const freeCode = () => { let c; do c = genCode(); while (loadHosted(c)); return c; };

/** „Deine Räume“: offene zum Weitermachen, beendete zum Nachlesen. Sieht nur, wer moderiert hat. */
function savedRooms() {
  const rooms = listHosted();
  if (!rooms.length) return '';
  const tile = (r) => {
    const est = r.kind === 'est', ended = r.phase === 'ended';
    const where = r.step ? `Schritt „${r.step}“` : est ? 'Vorbereitung' : 'Lobby';
    return `
      <li class="resume-item">
        <button class="ri-open" data-resume="${esc(r.code)}">
          <b>${icon(est ? 'cards' : 'continue')}<span>${esc(r.title)}</span></b>
          <span>${est ? 'Schätzen' : 'Retro'} · ${ended ? 'beendet' : `${esc(where)} · ${esc(r.code)}`}</span>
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

const PLACEHOLDER = { retro: 'Sprint 42 Retro', est: 'Refinement KW 51' };

export function renderLanding(root, { onCreate, onJoin, onResume, onMode, mode, error, prefill = {} }) {
  document.title = APP_NAME;
  root.innerHTML = `
  <main class="landing">
    <header class="land-top">
      <div class="brand">${LOGO}<span>${esc(APP_NAME)}</span>${ENV && ENV !== 'prod' ? `<span class="env-badge" title="Umgebung: ${esc(ENV)} – nicht die echte Instanz">${esc(ENV)}</span>` : ''}</div>
      <span class="land-pill">${icon('lock')} Peer-to-Peer · ohne Cloud-Speicher</span>
    </header>

    <section class="hero">
      <h1>Zurückschauen.<br>Vorausschätzen.<br><span class="hl">Besser</span> weitermachen.</h1>
      <p class="lead">Retros und Schätzungen für 5–15 Leute, direkt im Browser.<br>Ohne Konto. Ohne Cloud. Ohne Ausreden.</p>
    </section>

    ${error ? `<div class="land-error" role="alert">${esc(error)}</div>` : ''}

    <section class="entry">
      <form class="card entry-card" data-form="join" autocomplete="off">
        <span class="eyebrow">Teilnehmen</span>
        <h2>Raum betreten</h2>
        <label class="field"><span>Einladungs-Code</span>
          <input name="code" required spellcheck="false" autocapitalize="characters" placeholder="z. B. OTTER-KEKS-427" value="${esc(prefill.code || '')}"></label>
        <label class="field"><span>Dein Name</span>
          <input name="name" required maxlength="24" placeholder="So sehen dich die anderen" value="${esc(prefill.name || '')}"></label>
        <button class="btn primary big" type="submit">Rein da ${icon('arrow')}</button>
        ${mode === 'local' ? '' : `<button class="link land-check" type="button" data-netcheck>Klappt es nicht? Verbindung testen</button>`}
      </form>

      <form class="card entry-card mod" data-form="create" autocomplete="off">
        <span class="eyebrow">Moderieren</span>
        <h2>Raum erstellen</h2>
        <div class="kind-pick" role="radiogroup" aria-label="Was machen wir?">
          <label><input type="radio" name="kind" value="retro" checked><span>${icon('continue')}<b>Retro</b><small>Zurückschauen, Actions finden</small></span></label>
          <label><input type="radio" name="kind" value="est"><span>${icon('cards')}<b>Schätzen</b><small>Poker, Bucket, WSJF, Reife-Check</small></span></label>
        </div>
        <label class="field"><span>Titel</span>
          <input name="title" required maxlength="60" placeholder="${PLACEHOLDER.retro}"></label>
        <label class="field"><span>Einladungs-Code</span>
          <span class="code-row"><input name="code" required maxlength="24" spellcheck="false" value="${freeCode()}">
          <button type="button" class="icon-btn" data-reroll title="Neuen Code würfeln" aria-label="Neuen Code würfeln">${icon('dice')}</button></span></label>
        <label class="field"><span>Dein Name <em>optional</em></span>
          <input name="name" maxlength="24" placeholder="Moderation"></label>
        <button class="btn big" type="submit">Raum öffnen</button>
      </form>
    </section>

    <section class="resume" aria-label="Deine Räume" hidden></section>

    <footer class="land-foot">
      <div class="facts">
        <span>${icon('lock')} Daten bleiben in euren Browsern</span>
        <span>${icon('users')} Gemacht für 5–15 Leute</span>
        <button class="fact-btn" data-dor>${icon('clipboard')} Definition of Ready</button>
        <span class="land-legal"><a href="impressum.html">Impressum</a><a href="datenschutz.html">Datenschutz</a></span>
        ${BUILD.version ? `<span class="build" title="${esc([BUILD.commit, BUILD.date].filter(Boolean).join(' · '))}">${esc(BUILD.version)}</span>` : ''}
      </div>
      <label class="demo"><input type="checkbox" data-demo ${mode === 'local' ? 'checked' : ''}>
        Demo-Modus <em>– läuft nur in Tabs dieses Browsers, ganz ohne Netz</em></label>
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
    const code = normCode(create.code.value);
    if (!code) { create.code.value = freeCode(); return; }
    const old = loadHosted(code);
    if (old && !confirm(`Unter ${code} ist hier noch „${old.title}“ gespeichert.\nNeuen Raum anlegen und den alten löschen?`)) { create.code.focus(); return; }
    onCreate({ code, title: create.title.value.trim(), name: create.name.value.trim(), kind: kind() });
  });
  create.addEventListener('change', (e) => {
    if (e.target.name === 'kind') create.title.placeholder = PLACEHOLDER[kind()];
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
  root.querySelector('[data-demo]').addEventListener('change', (e) => onMode(e.target.checked ? 'local' : 'peer'));
  root.querySelector('[data-dor]').addEventListener('click', dorAdmin);
  root.querySelector('[data-netcheck]')?.addEventListener('click', openNetCheck);

  if (prefill.code && !prefill.name) join.name.focus();
}

/** Definition of Ready verwalten: ansehen, Vorlage laden, eigene hochladen, zurücksetzen. */
function dorAdmin() {
  const m = modal({ title: 'Definition of Ready', wide: true });
  const input = document.createElement('input');
  input.type = 'file';
  input.accept = '.md,.markdown,.txt,.json';
  input.hidden = true;
  m.el.appendChild(input);

  const draw = () => {
    const d = activeDor();
    const list = (arr) => `<ol class="dor-view">${arr.map((c) => `<li><span>${esc(c.text)}${c.must ? ' <em class="must">Pflicht</em>' : ''}</span>${c.hint ? `<small>${esc(c.hint)}</small>` : ''}</li>`).join('')}</ol>`;
    m.setTitle(d.name);
    m.body.innerHTML = `
      <p class="dor-active">${icon('clipboard')} Aktiv: <b>${esc(d.source)}</b> · gilt für neue Schätz-Räume aus diesem Browser.</p>
      <div class="dor-cols"><section><h4>Story</h4>${list(d.sets.story)}</section><section><h4>Epic · Feature · Enabler</h4>${list(d.sets.epic)}</section></div>
      <div class="modal-foot left">
        <button class="btn sm" data-dl>${icon('download')} Als Vorlage laden (.md)</button>
        <button class="btn sm primary" data-up>${icon('upload')} Eigene hochladen</button>
        ${d.own ? `<button class="btn sm ghost" data-reset>${icon('reset')} Zurück zur Standard-Vorlage</button>` : ''}
      </div>
      <details class="howto"><summary>Für alle im Team (Admin)</summary>
        <ol>
          <li>Vorlage laden und anpassen. Eine Zeile pro Kriterium, als Liste: <code>- [ ] Akzeptanzkriterien sind testbar. (Pflicht)</code></li>
          <li><code>## Story</code> und <code>## Epic</code> trennen die beiden Listen. Text nach „ – “ ist ein Hilfetext.</li>
          <li>Als <code>dor.md</code> neben <code>index.html</code> auf den Server legen. Dann gilt sie für alle, die das Tool von dort öffnen.</li>
          <li>„Eigene hochladen“ hier gilt nur für diesen Browser und hat Vorrang. In der Vorbereitung lässt sich zusätzlich eine DoR nur für einen Raum laden.</li>
        </ol></details>`;
  };
  draw();

  m.body.addEventListener('click', async (e) => {
    const b = e.target.closest('button');
    if (!b) return;
    if (b.hasAttribute('data-dl')) download('dor.md', dorTemplateFile() || FALLBACK);
    else if (b.hasAttribute('data-up')) input.click();
    else if (b.hasAttribute('data-reset')) { await resetOwnDor(); toast('Standard gilt wieder.'); draw(); }
  });
  input.addEventListener('change', async () => {
    const f = input.files?.[0];
    input.value = '';
    if (!f) return;
    try {
      const d = saveOwnDor(await f.text(), f.name);
      toast(`Übernommen: ${d.sets.story.length} Story- und ${d.sets.epic.length} Epic-Kriterien.`);
      draw();
    } catch (err) { toast(err.message || 'Die Datei ließ sich nicht lesen.'); }
  });
}
