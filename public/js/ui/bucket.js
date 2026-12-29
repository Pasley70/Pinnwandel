// Bucket-System / Magic Estimation – und die Spalten von WSJF und Matrix: Karten wandern in Eimer.
// Ziehen mit Maus oder Finger, oder Karte fokussieren und mit ← → schieben. Klick öffnet das Detail.
// Beim Einsortieren steht auf jeder Karte, wer sie legt. Wer eine Karte nicht schieben darf, erfährt warum.

import { icon } from '../formats.js';
import { esc, avatar } from '../util.js';
import { METHODS, bucketsOf, numOf, sumOf, dimOf, isNumericScale } from '../estimate.js';
import { itemPanel, itemById, keyTag, typeName, matBadge, short } from './estparts.js';
import { typeTone } from '../estimate.js';
import { toast, personOf as findPerson } from './common.js';

export function bucketScreen(el, ctx) {
  el.innerHTML = `
  <div class="bk">
    <header class="bk-head">
      <div class="bk-title"><span class="eyebrow bk-step"></span><h1></h1><p class="bk-hint"></p><p class="bk-legend"></p></div>
      <div class="bk-meta"></div>
    </header>
    <div class="bk-scroll"><div class="bk-cols"></div></div>
    <section class="bk-stage" hidden></section>
  </div>
  <aside class="bk-side" aria-label="Item-Detail">
    <header><span class="eyebrow">Item</span><button class="icon-btn" data-close-side aria-label="Schließen">${icon('x')}</button></header>
    <div class="bk-side-body"></div>
    <div class="bk-side-foot"></div>
  </aside>`;

  const q = (s) => el.querySelector(s);
  const side = q('.bk-side');
  const panel = itemPanel(ctx, { canDor: (v) => v.isMod || v.phase === 'retro', dorHint: 'Ist das Item klar genug zum Schätzen? Nur bei Zweifeln durchgehen.' });
  q('.bk-side-body').appendChild(panel.el);
  const sig = {};
  const pending = new Map(); // id -> { b, seq, at }
  let v = null, step = null, open = null, drag = null, told = 0;

  const dim = () => step.dim;
  const valOf = (it) => {
    const p = pending.get(it.id);
    if (p) return p.b;
    return dim() === 'est' ? it.est : it.wsjf[dim()];
  };
  const canMove = (it) => !v.isAi && v.phase === 'retro' && (step.mode === 'all' || v.isMod || (step.mode === 'own' && it.mine));
  const personOf = (pid) => findPerson(v, pid);

  // Wer möchte die Karte besprechen? Bei WSJF mit Spalte, wenn die Fahne aus einer anderen stammt.
  const flagNames = (it) => it.flags.map((f) => {
    const d = f.dim !== dim() && dimOf(f.dim);
    return `${f.pid === v.me ? 'du' : personOf(f.pid)?.name || 'jemand'}${d ? ` (${d.name})` : ''}`;
  }).join(' · ');
  const flagText = (it) => (it.flags.length ? `Besprechen: ${flagNames(it)}` : it.moves >= 2 ? 'Zu besprechen: mehrmals verschoben' : 'Zu besprechen');

  // Warum lässt sich die Karte nicht schieben? Einmal pro Versuch sagen, nicht bei jedem Zucken.
  function whyNot(it) {
    if (v.phase !== 'retro' || Date.now() - told < 2500) return;
    told = Date.now();
    if (step.mode === 'anchor') toast('Die Moderation legt die Anker. Sag laut, wohin die Karte gehört.');
    else if (step.mode === 'own') {
      const who = personOf(it.owner);
      toast(who ? `Diese Karte legt ${who.name}. Deine Karten tragen deinen Namen.` : 'Diese Karte legt jemand anderes.');
    } else if (step.mode === 'clarify') toast('Jetzt legt die Moderation fest. Begründe laut, wo du sie siehst.');
  }

  function place(id, b) {
    const it = itemById(v, id);
    if (!it || !canMove(it) || valOf(it) === b) return;
    const seq = ctx.send({ t: 'e:place', id, b });
    pending.set(id, { b, seq, at: Date.now() });
    renderCols();
  }

  function openDetail(id, tab) {
    open = id;
    if (tab) panel.setTab(tab);
    ctx.send({ t: 'e:peek', id });
    side.classList.add('open');
    renderSide();
  }
  function closeDetail() {
    open = null;
    ctx.send({ t: 'e:peek', id: null });
    side.classList.remove('open');
  }

  /* ---------- Ziehen ---------- */

  function onDown(e) {
    const card = e.target.closest('.bc');
    if (!card || e.button !== 0) return;
    const it = itemById(v, card.dataset.id);
    drag = { id: card.dataset.id, x0: e.clientX, y0: e.clientY, moved: false, can: it && canMove(it), card, it };
  }
  function onMove(e) {
    if (!drag) return;
    if (!drag.moved) {
      if (Math.hypot(e.clientX - drag.x0, e.clientY - drag.y0) < 6) return;
      if (!drag.can) { if (drag.it) whyNot(drag.it); drag.blocked = true; return; }
      drag.moved = true;
      const r = drag.card.getBoundingClientRect();
      const g = drag.card.cloneNode(true);
      g.classList.add('bc-ghost');
      g.style.width = `${r.width}px`;
      drag.dx = e.clientX - r.left; drag.dy = e.clientY - r.top;
      document.body.appendChild(g);
      drag.ghost = g;
      drag.card.classList.add('lifted');
      el.classList.add('dragging');
      window.getSelection()?.removeAllRanges();
    }
    drag.ghost.style.transform = `translate(${e.clientX - drag.dx}px, ${e.clientY - drag.dy}px) rotate(-2deg)`;
    const col = colAt(e.clientX, e.clientY);
    el.querySelectorAll('.bk-col.drop').forEach((c) => c !== col && c.classList.remove('drop'));
    col?.classList.add('drop');
    // Rand-Scrollen
    const sc = q('.bk-scroll'), r = sc.getBoundingClientRect();
    if (e.clientX > r.right - 60) sc.scrollLeft += 14;
    else if (e.clientX < r.left + 60) sc.scrollLeft -= 14;
  }
  function onUp(e) {
    if (!drag) return;
    const d = drag;
    drag = null;
    if (!d.moved) { if (!d.blocked && e.target.closest('.bc')?.dataset.id === d.id) openDetail(d.id); return; }
    const col = colAt(e.clientX, e.clientY); // vor dem Aufräumen: Solange die Geisterkarte lebt, ist die Regie durchlässig
    d.ghost?.remove();
    el.classList.remove('dragging');
    el.querySelectorAll('.bk-col.drop').forEach((c) => c.classList.remove('drop'));
    d.card.classList.remove('lifted');
    if (col) place(d.id, col.dataset.b === '' ? null : col.dataset.b);
  }
  const colAt = (x, y) => {
    const hit = document.elementFromPoint(x, y);
    return hit?.closest?.('.bk-col') || null;
  };

  // Safari zieht sonst beim Ziehen eine Textauswahl über Spaltenköpfe und Zähler auf.
  const noSelect = (e) => { if (drag) e.preventDefault(); };

  el.addEventListener('pointerdown', onDown);
  window.addEventListener('pointermove', onMove);
  window.addEventListener('pointerup', onUp);
  window.addEventListener('pointercancel', onUp);
  document.addEventListener('selectstart', noSelect);

  el.addEventListener('click', (e) => {
    const b = e.target.closest('button');
    if (!b || !v) return;
    if (b.hasAttribute('data-close-side')) closeDetail();
    else if (b.dataset.hot) { ctx.send({ t: 'e:hot', id: b.dataset.hot, v: b.dataset.on === '1' }); if (b.dataset.on === '1') toast('⚑ gesetzt. Dein Name steht jetzt an der Karte.'); }
    else if (b.dataset.final !== undefined) place(v.est.current, b.dataset.final === '' ? null : b.dataset.final);
    else if (b.dataset.stage) ctx.send({ t: 'e:pick', id: b.dataset.stage });
    else if (b.dataset.open) openDetail(b.dataset.open, b.dataset.tab);
  });
  el.addEventListener('keydown', (e) => {
    const card = e.target.closest?.('.bc');
    if (!card) return;
    if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); openDetail(card.dataset.id); return; }
    if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft') return;
    const it = itemById(v, card.dataset.id);
    if (!it) return;
    if (!canMove(it)) { whyNot(it); return; }
    e.preventDefault();
    const keys = [null, ...bucketsOf(v.est, dim()).map((b) => b.v)];
    const i = keys.indexOf(valOf(it));
    const j = Math.max(0, Math.min(keys.length - 1, i + (e.key === 'ArrowRight' ? 1 : -1)));
    place(it.id, keys[j]);
    requestAnimationFrame(() => el.querySelector(`.bc[data-id="${it.id}"]`)?.focus());
  });
  const onKey = (e) => { if (e.key === 'Escape' && open) closeDetail(); };
  window.addEventListener('keydown', onKey);

  /* ---------- Zeichnen ---------- */

  // Name der Person, die die Karte legt – nur beim Einsortieren. Danach gehört jede Karte allen.
  function who(it) {
    if (step.mode !== 'own' || !it.owner) return '';
    const p = personOf(it.owner);
    if (!p) return '';
    return `<span class="bc-who${it.mine ? ' me' : ''}" title="${it.mine ? 'Deine Karte' : `Legt ${esc(p.name)}`}">${avatar(p, 'xs').replace('<span ', '<span aria-hidden="true" ')}<b>${esc(p.name)}</b>${it.mine ? '<em>du</em>' : ''}</span>`;
  }

  function card(it) {
    const mov = canMove(it);
    const other = step.mode === 'own' && it.owned && !it.mine && valOf(it) === null;
    const cls = `bc t-${typeTone(typeName(it))}${mov ? ' movable' : ''}${it.mine && step.mode === 'own' ? ' mine' : ''}${it.hot ? ' hot' : ''}${other ? ' other' : ''}${it.id === v.est.current && step.mode === 'clarify' ? ' now' : ''}${pending.has(it.id) ? ' pend' : ''}`;
    const n = it.notes.length;
    return `<div class="${cls}" data-id="${esc(it.id)}" tabindex="0" role="button" aria-label="${esc(it.key ? it.key + ' ' : '')}${esc(it.title)}${it.hot ? `, ${esc(flagText(it))}` : ''}${n ? `, ${n} ${n === 1 ? 'Notiz' : 'Notizen'}` : ''}">
      <div class="bc-top">${keyTag(it)}${matBadge(it, v.est.dor, true)}<span class="bc-ic">${it.hot ? `<span class="bc-hot" title="${esc(flagText(it))}">${icon('flag')}${it.flags.length > 1 ? it.flags.length : ''}</span>` : ''}${n ? `<span class="bc-n" title="${n} ${n === 1 ? 'Notiz' : 'Notizen'}">${icon('note')}${n}</span>` : ''}${it.anchor && dim() === 'est' ? '<span class="bc-anchor" title="Anker">⚓</span>' : ''}</span></div>
      <p class="bc-t">${esc(short(it.title, 110))}</p>
      ${who(it) ? `<div class="bc-foot">${who(it)}</div>` : ''}
    </div>`;
  }

  function renderCols() {
    const e = v.est;
    for (const [id, p] of pending) if (v.ack >= p.seq || (Date.now() - p.at > 6000 && !ctx.waiting(p.seq))) pending.delete(id);
    const buckets = bucketsOf(e, dim());
    q('.bk-cols').style.setProperty('--n', buckets.length);
    const by = new Map([[null, []], ...buckets.map((b) => [b.v, []])]);
    for (const it of e.items) {
      const k = valOf(it);
      (by.get(k) || by.get(null)).push(it);
    }
    const pile = by.get(null);
    if (step.mode === 'own') pile.sort((a, b) => (b.mine - a.mine) || a.order - b.order);
    const numeric = dim() !== 'est' || isNumericScale(e);
    const col = (b, list) => {
      const isPile = b === null;
      const head = isPile
        ? `<span class="bh-v">Offen</span><span class="bh-c">${list.length}</span>`
        : `<span class="bh-v${b.extra ? ' x' : ''}">${esc(b.extra ? (b.v === '?' ? '?' : '∞') : b.label)}</span><span class="bh-c">${b.extra ? esc(b.label) + ' · ' : ''}${list.length}</span>`;
      const warn = !isPile && b.v === '1' && dim() !== 'est' && !list.length && e.items.some((i) => valOf(i) !== null);
      return `<section class="bk-col${isPile ? ' pile' : ''}${b?.extra ? ' extra' : ''}${warn ? ' need' : ''}" data-b="${isPile ? '' : esc(b.v)}">
        <header class="bk-ch">${head}</header>${b?.limit ? `<p class="bk-limit">${esc(b.limit)}</p>` : ''}
        <div class="bk-cards">${list.map(card).join('')}${warn ? `<p class="bk-need">${esc(dimOf(dim())?.need || '')}</p>` : ''}</div>
      </section>`;
    };
    const html = col(null, pile) + buckets.map((b) => col(b, by.get(b.v))).join('');
    if (sig.cols !== html) {
      sig.cols = html;
      const focused = document.activeElement?.closest?.('.bc')?.dataset.id;
      q('.bk-cols').innerHTML = html;
      if (focused) el.querySelector(`.bc[data-id="${focused}"]`)?.focus({ preventScroll: true });
    }
    // Kopf: Zähler und Hinweise
    const placed = e.items.filter((i) => valOf(i) !== null).length;
    const mineAll = e.items.filter((i) => i.mine);
    const mineLeft = mineAll.filter((i) => valOf(i) === null).length;
    const sum = dim() === 'est' && numeric ? sumOf(e.items.map(valOf).filter((x) => numOf(x) !== null)) : null;
    const chips = [
      `<span class="chip">${placed}/${e.items.length} gelegt</span>`,
      sum !== null && placed ? `<span class="chip">Σ ${String(sum).replace('.', ',')}</span>` : '',
      step.mode === 'own' && mineAll.length ? `<span class="chip ${mineLeft ? 'warn' : 'ok'}">${mineLeft ? `Deine Karten: noch ${mineLeft}` : `${icon('check')} Alle deine Karten liegen`}</span>` : '',
      ['own', 'all'].includes(step.mode) && dim() === 'est' ? `<span class="chip">${icon('eyeoff')} Still sein</span>` : '',
      dim() !== 'est' ? `<span class="chip">Kleinste Stufe = ${esc(buckets[0].label)}</span>` : '',
      e.items.some((i) => i.hot) ? `<span class="chip hotc">${icon('flag')} ${e.items.filter((i) => i.hot).length} zu besprechen</span>` : '',
    ].filter(Boolean).join('');
    if (sig.meta !== chips) { sig.meta = chips; q('.bk-meta').innerHTML = chips; }
    // Legende: nur Zeichen, die gerade auf den Karten vorkommen
    const has = (f) => e.items.some(f);
    const leg = [
      `<span title="Grün: bereit · Gelb: fast · Rot: nicht bereit · Leer: nicht geprüft">${['ready', 'almost', 'not'].map((l) => `<span class="mat dot mat-${l}"><i></i></span>`).join('')} Reife laut DoR</span>`,
      dim() === 'est' && has((i) => i.anchor) ? '<span><b>⚓</b> Anker</span>' : '',
      has((i) => i.hot) || ['all', 'clarify'].includes(step.mode) ? `<span class="lg-hot">${icon('flag')} zu besprechen</span>` : '',
      has((i) => i.notes.length) ? `<span>${icon('note')} Notizen</span>` : '',
      ['own', 'all'].includes(step.mode) ? '<span>Karte anklicken: Details, Notizen, Besprechen</span>' : '',
    ].filter(Boolean).join('');
    if (sig.leg !== leg) { sig.leg = leg; q('.bk-legend').innerHTML = leg; }
  }

  function renderStage() {
    const st = q('.bk-stage');
    const e = v.est;
    const show = step.mode === 'clarify';
    st.hidden = !show;
    if (!show) { sig.stage = ''; return; }
    const it = itemById(v, e.current);
    const hot = e.items.filter((i) => i.hot);
    const html = !it
      ? `<div class="bs-empty">${hot.length ? `${icon('flag')} ${hot.length} ${hot.length === 1 ? 'Karte' : 'Karten'} zu besprechen. ${v.isMod ? 'Eine auswählen:' : 'Die Moderation holt sie auf die Bühne.'}` : `${icon('check')} Keine Karte mehr mit ⚑. Alles geklärt.`}
          ${v.isMod && hot.length ? `<span class="bs-list">${hot.map((h) => `<button class="vchip" data-stage="${esc(h.id)}">${esc(h.key || short(h.title, 24))}${h.notes.length ? ` ${icon('note')}${h.notes.length}` : ''}</button>`).join('')}</span>` : ''}</div>`
      : `<span class="eyebrow">${icon('spot')} Auf der Bühne · ${icon('flag')} ${hot.length} zu besprechen</span>
        <div class="bs-row"><div class="bs-t">${keyTag(it)} <b>${esc(it.title)}</b></div>
          <span class="bs-btns">${it.notes.length ? `<button class="btn sm" data-open="${esc(it.id)}" data-tab="notes">${icon('note')} ${it.notes.length} ${it.notes.length === 1 ? 'Notiz' : 'Notizen'}</button>` : ''}
          <button class="btn sm" data-open="${esc(it.id)}">${icon('eye')} Details</button></span></div>
        <p class="bs-now">Liegt gerade in <b>${esc(valOf(it) ?? 'Offen')}</b>${it.moves ? ` · ${it.moves}× verschoben` : ''}${it.flags.length ? ` · ${icon('flag')} ${esc(flagNames(it))}` : ''}</p>
        ${v.isMod ? `<div class="pk-accept"><span class="pa-l">Festlegen:</span>${bucketsOf(e, dim()).map((b) => `<button class="vchip${valOf(it) === b.v ? ' sug' : ''}" data-final="${esc(b.v)}">${esc(b.v)}</button>`).join('')}
          <button class="btn ghost sm" data-hot="${esc(it.id)}" data-on="0">So lassen</button></div>` : '<p class="muted">Begründen, zuhören. Die Moderation legt fest.</p>'}`;
    if (sig.stage !== html) { sig.stage = html; st.innerHTML = html; }
  }

  function renderSide() {
    if (!open) return;
    const it = itemById(v, open);
    if (!it) { closeDetail(); return; }
    panel.update(it, v);
    const canFlag = !v.isAi && v.phase === 'retro' && (v.isMod || ['all', 'own'].includes(step.mode));
    const btn = (on, label, cls = '') => `<button class="btn ${cls}" data-hot="${esc(it.id)}" data-on="${on}">${label}</button>`;
    const me = it.flags.some((f) => f.pid === v.me);
    const say = it.hot ? `<p class="fl-who">${icon('flag')}<span>${esc(flagText(it))}</span></p>` : '';
    const act = !canFlag ? ''
      : v.isMod && it.hot ? `<p>Ergebnis als Notiz festhalten, dann abhaken.</p><div class="fl-b">${btn(0, `${icon('check')} Besprochen`, 'primary')}<button class="btn" data-open="${esc(it.id)}" data-tab="notes">${icon('note')} Notiz</button></div>`
      : me ? `<div class="fl-b">${btn(0, 'Hat sich erledigt')}</div>`
      : `<p>Du siehst es anders oder hast eine Frage? Dein Name steht dann an der Karte.</p><div class="fl-b">${btn(1, `${icon('flag')} ${it.hot ? 'Auch besprechen' : 'Besprechen'}`)}</div>`;
    const foot = say + act;
    if (sig.foot !== foot) { sig.foot = foot; q('.bk-side-foot').innerHTML = foot; }
  }

  return {
    update(nv) {
      v = nv;
      const m = METHODS[v.formatId];
      step = m.steps[v.stepIdx];
      const d = dimOf(step.dim);
      q('.bk-step').textContent = `${v.stepIdx + 1}/${m.steps.length} · ${m.name}${d ? ` · Spalte ${m.dims.indexOf(d) + 1}/${m.dims.length} · ${d.role}` : ''}`;
      q('.bk-title h1').textContent = d ? d.name : step.title;
      // Moderation bekommt eigene Worte, wenn sie anders handelt (Anker legen, festlegen) – außer sie hat selbst Karten.
      const own = step.mode === 'own' && v.est.items.some((i) => i.mine);
      q('.bk-hint').textContent = v.isMod && step.hintMod && !own ? step.hintMod : step.hint;
      el.classList.toggle('mode-' + step.mode, true);
      ['anchor', 'own', 'all', 'clarify'].forEach((k) => el.classList.toggle('mode-' + k, k === step.mode));
      renderCols();
      renderStage();
      renderSide();
    },
    destroy() {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      window.removeEventListener('pointercancel', onUp);
      document.removeEventListener('selectstart', noSelect);
      window.removeEventListener('keydown', onKey);
      drag?.ghost?.remove();
      if (open) ctx.send({ t: 'e:peek', id: null });
    },
  };
}
