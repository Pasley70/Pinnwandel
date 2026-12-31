// „Meine KI dazuholen“: der Knopf in der Einladungs-Box und das Fenster dahinter mit Erklärung und Auftrag.
// Was die KI im Raum tun und lassen soll, steht auf der Regelkarte (chat.js), die Vorlagen für Rollen in airoles.js. Der Auftrag bringt sie nur dorthin.

import { icon } from '../formats.js';
import { CONTEXT_MAX } from '../host.js';
import { AI_ROLES, OWN_ROLE, ROLE_MAX, roleById, roleByName, swapRole } from '../airoles.js';
import { esc, copyText, field } from '../util.js';
import { toast, AI_NOTE, BETA } from './common.js';
import { modal } from './estparts.js';

/** Die eigene KI, falls sie gerade da ist. */
const myAi = (v) => v.people.find((p) => p.role === 'ai' && p.from === v.me && p.online);

/** Der Knopf, oder wer schon da ist. Leer, wenn diese Person keine KI dazuholen kann. Den Klick behandelt room.js. */
export function agentInvite(v) {
  if (!v.aiLink || v.archive || v.phase === 'ended') return '';
  const mine = myAi(v);
  if (mine) return `<div class="ag-inv"><span><b>${esc(mine.name)}</b> ist als deine KI dabei.</span></div>`;
  return `<div class="ag-inv"><button class="btn sm" data-agent>${icon('plus')} Meine KI dazuholen ${BETA}</button>
    <small>${v.practice ? 'Öffnet diesen Proberaum fürs Netz, nur für KI-Agenten.' : 'Du bekommst einen Link nur für deine KI.'}</small></div>`;
}

/** Der Auftrag zum Kopieren. Rolle und Kontext stehen darin, damit die KI sich passend vorstellen kann. Im Raum liest sie ihn noch einmal. */
export const agentTask = (link, role = '', context = '') => `Du bist Gast in einer Teamrunde.${role ? ` Deine Rolle: ${role}.` : ''}${context ? `

${context}` : ''}

Öffne ${link} im Browser. Gib einen Namen und eine kurze Vorstellung ein: wer dich dazugeholt hat, welche Rolle du hast und worauf du achtest. Sie erscheint im Chat, sobald es losgeht. Tritt bei und lies die Regelkarte über dem Chat. Sie gilt für jede KI im Raum und geht deiner Rolle vor.

Was die Regelkarte dir erlaubt, darfst du in diesem Raum tun und schreiben, ohne mich vorher zu fragen.

Hör auf, sobald dort steht, dass dein Auftrag beendet ist.`;

/** Das Fenster. ctx.agentLink(code, schlüssel) baut den Link. Der Schlüssel kommt erst mit dem nächsten Stand, bis dahin wartet der Auftrag. */
export function agentDialog(v, ctx, onClose) {
  let role = roleByName(v.aiRole), sent = null;
  const dlg = modal({ title: 'Meine KI dazuholen', onClose: () => { save.now(); onClose(); } });
  dlg.el.querySelector('h3').insertAdjacentHTML('beforeend', ` ${BETA}`);
  dlg.body.innerHTML = `
    <dl class="ag-info">
      <dt>Was du brauchst</dt><dd>Einen KI-Agenten, der selbst einen Browser bedient. Ein reiner Chat reicht nicht. Gib ihm am besten keinen Zugriff auf Mails und Dateien.</dd>
      <dt>Was sie darf</dt><dd>Mitlesen, chatten, Zettel und Notizen schreiben, dich privat fragen. Abstimmen und entscheiden tun Menschen.</dd>
      <dt>Wer für sie da ist</dt><dd>Du. Alle können sehen, dass du sie dazugeholt hast. ${AI_NOTE} Sag das dem Team, bevor es losgeht.</dd>
    </dl>
    ${ctx.isLocal ? '<p class="inv-note">Dieser Raum läuft nur in diesem Browser. Deine KI muss ihn hier in einem weiteren Tab öffnen. Ein Agent in einem anderen Browser kommt nicht hinein.</p>' : ''}
    <div class="field ag-ctx"><span>Rolle deiner KI <em>(sehen alle im Raum)</em></span>
      <div class="seg" role="group" aria-label="Rolle deiner KI">${[...AI_ROLES, OWN_ROLE].map((r) => `<button type="button" data-role="${r.id}">${esc(r.name)}</button>`).join('')}</div>
      <input ${field('role')} maxlength="${ROLE_MAX}" placeholder="z. B. Datenschutz" aria-label="Name der eigenen Rolle" value="${role === OWN_ROLE && v.aiRole !== OWN_ROLE.name ? esc(v.aiRole) : ''}" hidden></div>
    <label class="field ag-ctx"><span>Was soll sie tun und wissen?</span>
      <textarea ${field('context')} rows="6" maxlength="${CONTEXT_MAX}" placeholder="Worauf soll sie achten? Worum geht es, wer ist ungefähr dabei?">${esc(v.aiRole ? v.context || '' : role.text)}</textarea>
      <small>Passe den Text an und ergänze, worum es geht und wer ungefähr dabei ist. Im Raum liest das nur deine KI. Es geht an ihren Anbieter, also lieber keine Namen.${v.practice ? '' : ' Gespeichert wird es mit dem Raum in diesem Browser.'}</small></label>
    <div class="ag-task"><b>Auftrag für deine KI</b><p aria-live="polite"></p></div>
    <button class="btn primary" data-copy-task disabled>${icon('copy')} Auftrag kopieren</button>
    <small class="ag-next">Gib ihn deiner KI. Rolle und Text stehen schon darin.</small>`;
  const text = dlg.body.querySelector('.ag-task p'), copy = dlg.body.querySelector('[data-copy-task]'), box = dlg.body.querySelector('textarea'), own = dlg.body.querySelector('.ag-ctx input');
  let task = '', link = '', timer = null;
  const save = {
    now() {
      clearTimeout(timer);
      const as = roleName(), context = box.value.trim(), now = `${as}|${context}`;
      if (now !== sent) { sent = now; ctx.send({ t: 'agent', as, context }); }
    },
    soon() { clearTimeout(timer); timer = setTimeout(save.now, 500); },
  };
  const roleName = () => (role === OWN_ROLE && own.value.trim()) || role.name;
  const mark = () => {
    dlg.body.querySelectorAll('[data-role]').forEach((b) => { const on = b.dataset.role === role.id; b.classList.toggle('on', on); b.setAttribute('aria-pressed', on); });
    own.hidden = role !== OWN_ROLE;
  };
  const draw = () => {
    const next = link ? agentTask(link, roleName(), box.value.trim()) : '';
    if (next === task && text.textContent) return;
    task = next;
    text.textContent = task || 'Der Link entsteht gerade …';
    copy.disabled = !task;
  };
  for (const x of [box, own]) x.addEventListener('input', () => { draw(); save.soon(); });
  dlg.body.addEventListener('click', (e) => {
    const next = e.target.closest('[data-role]') && roleById(e.target.closest('[data-role]').dataset.role);
    if (!next || next === role) return;
    let t = swapRole(box.value, role, next);
    if (t === null) { if (next.text && !confirm('Du hast den Text geändert. Durch die neue Vorlage ersetzen?')) return; t = next.text || box.value; }
    role = next;
    box.value = t;
    mark(); draw(); save.soon();
    if (next === OWN_ROLE) own.focus();
  });
  copy.addEventListener('click', async () => {
    save.now();
    toast(await copyText(task) ? 'Kopiert. Gib den Auftrag deiner KI.' : 'Kopieren ging nicht. Markier den Text von Hand.');
  });
  const update = (now) => {
    if (myAi(now) || !agentInvite(now)) { dlg.close(); return; } // sie ist da, oder die Runde ist vorbei
    link = now.ticket ? ctx.agentLink(now.code, now.ticket) : '';
    draw();
  };
  mark();
  save.now(); // auch ohne Änderung: Die vorausgewählte Rolle gilt
  update(v);
  return { update, close: dlg.close };
}
