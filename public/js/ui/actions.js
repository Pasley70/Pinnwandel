// Actions ableiten: links die Top-Themen (nach Punkten), rechts konkrete Schritte mit Namen und Termin.

import { laneName } from '../grid.js';
import { formatOf, actWords, zoneOf, icon } from '../formats.js';
import { stacks, stackText } from '../stacks.js';
import { esc, field } from '../util.js';
import { ACT_MAX } from '../host.js';
import { toast, choice, byline, flash, actMore, keepOpen } from './common.js';

const short = (t, n) => (t.length > n ? t.slice(0, n) + '…' : t);

export function actionsScreen(el, ctx) {
  el.innerHTML = `
  <div class="acts">
    <header class="acts-head">
      <span class="eyebrow acts-step"></span>
      <h1 class="acts-title"></h1>
      <p class="acts-sub"></p>
    </header>
    <div class="acts-grid">
      <section class="panel topics">
        <div class="panel-head"><h2 class="t-head"></h2><span class="muted t-sort"></span></div>
        <ol class="topic-list"></ol>
        <button class="link more" hidden></button>
      </section>
      <section class="panel actions">
        <div class="panel-head"><h2><span class="a-word"></span> <span class="cnt"></span></h2><span class="muted">Was? Wer? Bis wann?</span></div>
        <form class="act-form" autocomplete="off">
          <p class="act-ed" hidden></p>
          <div class="act-ref" hidden></div>
          <textarea ${field('text')} rows="2" maxlength="${ACT_MAX.text}" required></textarea>
          <details class="act-desc"><summary>Beschreibung ergänzen</summary>
            <textarea ${field('desc')} rows="5" maxlength="${ACT_MAX.desc}" aria-label="Beschreibung, optional" placeholder="Optional. Zum Beispiel als Story mit Akzeptanzkriterien."></textarea></details>
          <div class="act-row">
            <label class="mini">${icon('user')}<select class="pick" aria-label="Wer?"></select><input ${field('owner')} maxlength="40" placeholder="Name" hidden></label>
            <label class="mini">${icon('clock')}<input ${field('due')} maxlength="40" placeholder="Bis wann?"></label>
            <button class="btn primary" type="submit"></button>
            <button class="btn ghost" type="button" data-cancel hidden>Abbrechen</button>
          </div>
        </form>
        <ul class="act-list"></ul>
      </section>
    </div>
  </div>`;

  const q = (s) => el.querySelector(s);
  const form = q('.act-form');
  const owner = choice(q('.mini .pick'), form.owner, { empty: 'Wer?', other: 'Jemand anderes …' });
  owner.reset();
  const sig = {};
  let ref = null, showAll = false, v = null, gs = [];
  // Stapel zählen als ein Thema; Bezüge zeigen auf die Wurzel des Stapels.
  const groupOf = (id) => gs.find((g) => g.items.some((n) => n.id === id)) || null;

  // Bearbeiten nutzt dasselbe Formular. Was dort schon stand, kommt danach zurück.
  let editing = null, draft = null;
  const read = () => ({ text: form.text.value.trim(), desc: form.desc.value.trim(), owner: owner.value, due: form.due.value.trim(), ref });
  const fill = (a) => {
    form.text.value = a?.text || '';
    form.desc.value = a?.desc || '';
    form.due.value = a?.due || '';
    owner.reset(a?.owner || '');
    more.open = !!a?.desc;
    setRef(a?.ref || null);
  };
  const same = (a, b) => ['text', 'desc', 'owner', 'due', 'ref'].every((k) => (a[k] || '') === (b[k] || ''));
  function setMode(a) {
    editing = a;
    const head = q('.act-ed');
    head.hidden = !a;
    head.textContent = a ? `Du bearbeitest: „${short(a.text, 60)}“` : '';
    form.querySelector('[type=submit]').innerHTML = a ? `${icon('check')} Speichern` : `${icon('plus')} Hinzufügen`;
    q('[data-cancel]').hidden = !a;
    more.querySelector('summary').textContent = a?.desc ? 'Beschreibung' : 'Beschreibung ergänzen';
    sig.acts = null;
    if (v) renderActions();
  }
  function startEdit(id) {
    const a = v.actions.find((x) => x.id === id);
    if (!a || editing?.id === id) return;
    if (editing && !same(read(), editing) && !confirm('Deine Änderungen sind noch nicht gespeichert. Verwerfen?')) return;
    if (!editing) draft = read();
    setMode(a);
    fill(a);
    form.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
    form.text.focus({ preventScroll: true });
  }
  /** Zurück zum Hinzufügen. Der Fokus geht an den Stift der Action, von der man kommt. */
  function stopEdit() {
    const { id } = editing;
    setMode(null);
    fill(draft);
    draft = null;
    q(`[data-edit="${id}"]`)?.focus();
  }

  function setRef(id) {
    ref = id;
    const g = groupOf(id);
    const box = q('.act-ref');
    box.hidden = !g;
    box.innerHTML = g ? `<span>${icon('note')} Bezug: „${esc(short(stackText(g.items), 70))}“</span><button type="button" data-unref aria-label="Bezug entfernen">${icon('x')}</button>` : '';
    sig.topics = null;
    renderTopics();
  }

  el.addEventListener('click', (e) => {
    const b = e.target.closest('button');
    if (!b) return;
    if (b.dataset.derive) { setRef(b.dataset.derive); form.text.focus(); }
    else if (b.hasAttribute('data-unref')) setRef(null);
    else if (b.dataset.del) ctx.send({ t: 'act:del', id: b.dataset.del });
    else if (b.dataset.edit) startEdit(b.dataset.edit);
    else if (b.hasAttribute('data-cancel')) stopEdit();
    else if (b.classList.contains('more')) { showAll = !showAll; sig.topics = null; renderTopics(); }
  });

  const more = q('.act-desc');
  more.querySelector('summary').addEventListener('click', () => setTimeout(() => { if (more.open) form.desc.focus(); }));
  setMode(null);
  form.addEventListener('keydown', (e) => { if (e.key === 'Escape' && editing && !e.defaultPrevented) { e.stopPropagation(); stopEdit(); } });
  form.addEventListener('submit', (e) => {
    e.preventDefault();
    const a = read();
    if (!a.text) return form.text.focus();
    if (editing) { ctx.send({ t: 'act:edit', id: editing.id, ...a }); return stopEdit(); }
    ctx.send({ t: 'act:add', ...a });
    fill(null);
    form.text.focus();
  });
  form.text.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); form.requestSubmit(); }
  });

  function renderTopics() {
    const fmt = formatOf(v), words = actWords(fmt);
    const step = fmt.steps[v.stepIdx];
    const voteStep = fmt.steps.find((s) => s.type === 'vote');
    const all = gs.filter((g) => !g.root.ghost && g.items.some((n) => n.text) && (!voteStep?.voteZones || voteStep.voteZones.includes(g.root.zone)));
    const voted = all.filter((g) => g.root.dots > 0).sort((a, b) => b.root.dots - a.root.dots);
    const rest = all.filter((g) => !(g.root.dots > 0));
    // Ohne Punkten zählt die Lage im Raster: oberste Bahn zuerst, darin von links nach rechts.
    const place = ({ root: n }) => { const z = zoneOf(fmt, n.zone); return z ? [z.row, z.col, n.y] : [99, 0, n.y]; };
    if (fmt.grid) rest.sort((a, b) => { const p = place(a), q = place(b); return p[0] - q[0] || p[1] - q[1] || p[2] - q[2]; });
    q('.t-head').textContent = fmt.grid ? 'Stories' : 'Top-Themen';
    q('.t-sort').textContent = !fmt.grid ? 'nach Punkten' : `${laneName(fmt, v.grid.lanes[0])} zuerst`;
    const list = showAll ? [...voted, ...rest] : (voted.length ? voted.slice(0, 6) : rest.slice(0, 6));
    const linked = (id) => v.actions.filter((a) => a.ref === id).length;
    const html = list.length ? list.map(({ root: n, items }, i) => {
      const z = zoneOf(fmt, n.zone);
      const k = linked(n.id);
      const texts = items.filter((x) => x.text);
      return `<li class="topic${ref === n.id ? ' on' : ''}${k ? ' has' : ''}">
        <span class="t-rank">${n.dots > 0 ? i + 1 : '·'}</span>
        <div class="t-body">
          <div class="t-texts${texts.length > 1 ? ' stack' : ''}">${texts.map((x) => `<p>${esc(x.text)}${byline(x) ? ` <span class="by">${byline(x)}</span>` : ''}</p>`).join('')}</div>
          <span class="t-meta">${z ? `<span class="ztag tone-${z.tone}">${esc(z.label)}</span>` : ''}${texts.length > 1 ? `<span class="t-stack">${icon('stack')} ${texts.length}</span>` : ''}${n.dots > 0 ? `<span class="t-dots">● ${n.dots}</span>` : ''}${k ? `<span class="t-linked">${icon('check')} ${k} ${k > 1 ? words.many : words.one}</span>` : ''}</span>
        </div>
        <button class="t-derive" data-derive="${esc(n.id)}" title="${words.one} daraus ableiten">${step.type === 'actions' ? 'Ableiten' : ''} ${icon('arrow')}</button>
      </li>`;
    }).join('') : '<li class="empty">Keine Zettel im Spiel. Dann direkt rechts los.</li>';
    if (html !== sig.topics) { sig.topics = html; q('.topic-list').innerHTML = html; }
    const more = q('.more');
    const hidden = voted.length + rest.length - list.length;
    more.hidden = !showAll && hidden <= 0;
    more.textContent = showAll ? (voteStep ? 'Nur Top-Themen' : 'Weniger zeigen') : `Alle Zettel zeigen (+${hidden})`;
  }

  function renderActions() {
    const words = actWords(formatOf(v));
    const html = v.actions.length ? v.actions.map((a) => {
      const r = groupOf(a.ref);
      return `<li class="act${a.mine ? ' mine' : ''}${editing?.id === a.id ? ' editing' : ''}" data-act="${esc(a.id)}">
        <span class="a-box">${icon('check')}</span>
        <div class="a-body">
          <p>${esc(a.text)}</p>
          ${actMore(a)}
          <span class="a-meta">
            ${a.owner ? `<span class="chip">${icon('user')}${esc(a.owner)}</span>` : '<span class="chip warn">Wer?</span>'}
            ${a.due ? `<span class="chip">${icon('clock')}${esc(a.due)}</span>` : ''}
            ${byline(a) ? `<span class="by">notiert von ${byline(a)}</span>` : ''}
            ${a.editBy ? `<span class="by">geändert von <span>${esc(a.editBy)}</span></span>` : ''}
            ${r ? `<span class="a-ref">↳ ${esc(short(stackText(r.items), 60))}</span>` : ''}
          </span>
        </div>
        ${a.mine || v.isMod ? `<button class="a-del" data-edit="${esc(a.id)}" title="Bearbeiten" aria-label="${words.one} bearbeiten">${icon('edit')}</button><button class="a-del" data-del="${esc(a.id)}" title="Entfernen" aria-label="${words.one} entfernen">${icon('x')}</button>` : ''}
      </li>`;
    }).join('') : `<li class="empty">Noch keine ${words.yet || words.many}. Fang klein an.</li>`;
    if (html !== sig.acts) {
      const at = document.activeElement?.dataset.edit; // nach dem Speichern steht der Fokus auf dem Stift, dort soll er bleiben
      sig.acts = html;
      keepOpen(q('.act-list'), html);
      if (at) q(`[data-edit="${at}"]`)?.focus({ preventScroll: true });
    }
    q('.cnt').textContent = v.actions.length ? `· ${v.actions.length}` : '';
    owner.set([...v.people.filter((p) => p.role !== 'ai').map((p) => p.name), 'Alle']);
  }

  return {
    update(nv) {
      v = nv;
      gs = stacks(v.notes);
      const fmt = formatOf(v);
      q('.a-word').textContent = actWords(fmt).many;
      const step = fmt.steps[v.stepIdx];
      q('.acts-step').textContent = `${v.stepIdx + 1}/${fmt.steps.length} · ${step.title}`;
      q('.acts-title').textContent = step.head || 'Von Themen zu Taten.';
      q('.acts-sub').textContent = step.hint || '';
      form.text.placeholder = step.placeholder || 'Was genau tun wir?';
      if (ref && !groupOf(ref)) setRef(null);
      // Inzwischen gelöscht: Der Text bleibt im Formular und lässt sich neu hinzufügen.
      if (editing && !v.actions.some((a) => a.id === editing.id)) { draft = null; setMode(null); toast('Die Action gibt es nicht mehr. Dein Text steht noch im Formular.'); }
      renderTopics();
      renderActions();
    },
    /** Zu einer Action springen (Link im Chat). false: steht hier nicht. */
    show(to) {
      const li = to.action && q(`[data-act="${to.action}"]`);
      if (!li) return false;
      li.scrollIntoView({ block: 'center', behavior: 'smooth' });
      flash(li);
      return true;
    },
  };
}
