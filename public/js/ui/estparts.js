// Bausteine fürs Schätzen: Item-Detail (Beschreibung · Reife · Notizen), Modal, Abzeichen, Regie-Status.
// Das Item-Detail aktualisiert seine Teile einzeln – so verliert niemand die halb getippte Notiz,
// wenn nebenan jemand eine Karte legt.

import { icon } from '../formats.js';
import { esc, field } from '../util.js';
import { byline } from './common.js';
import { maturity, critsFor } from '../dor.js';
import { typeTone, scoreOf, wsjfScale, wsjfLabel, METHODS, methodFor, EXTRAS, GUARDS, ONEWAY_MAX, guardCount, briefCount, briefOf, nextOf, CHECK_FROM } from '../estimate.js';

export const itemsOf = (v) => v?.est?.items || [];
export const itemById = (v, id) => itemsOf(v).find((i) => i.id === id) || null;
export const typeName = (it) => it.type || (it.kind === 'epic' ? 'Epic' : 'Story');
export const short = (t, n) => (String(t || '').length > n ? String(t).slice(0, n - 1) + '…' : String(t || ''));

export const typeBadge = (it) => `<span class="ty t-${typeTone(typeName(it))}">${esc(typeName(it))}</span>`;
export const keyTag = (it) => (it.key ? `<span class="ikey">${esc(it.key)}</span>` : '');

export function matBadge(it, dor, compact = false) {
  const m = maturity(it, dor);
  const t = m.level === 'unchecked' ? 'Noch nicht gegen die DoR geprüft' : `${m.met} von ${m.count - m.na} Kriterien erfüllt${m.miss ? ` · ${m.miss} ${m.miss === 1 ? 'fehlt' : 'fehlen'}` : ''}`;
  if (compact) return `<span class="mat dot mat-${m.level}" title="Reife: ${esc(m.label)} · ${esc(t)}"><i></i></span>`;
  return `<span class="mat mat-${m.level}" title="${esc(t)}"><i></i>${esc(m.label)}${m.level !== 'unchecked' ? ` <b>${m.pct} %</b>` : ''}</span>`;
}

export const STATE_LABEL = { open: 'offen', done: 'fertig', parked: 'später', notready: 'nicht bereit' };
/** Status zum Lesen. Übergabe: „nicht bereit“ heißt dort „Kontext fehlt“. */
export const stateLabel = (state, formatId) => (state === 'notready' && METHODS[formatId]?.notReady ? METHODS[formatId].notReady : STATE_LABEL[state]);

/** Status-Zeile in der Regie. */
export function estStatus(v, st) {
  const e = v.est;
  const items = e.items, n = items.length;
  const parts = v.people.filter((p) => p.role === 'part' && p.online).length;
  switch (st.type) {
    case 'intro': return `${parts} ${parts === 1 ? 'Person' : 'Leute'} im Raum · ${n} ${n === 1 ? 'Item' : 'Items'}`;
    case 'poker': {
      const done = items.filter((i) => i.state !== 'open').length;
      if (st.noVote) return `${done}/${n} geprüft`;
      const est = items.filter((i) => i.state === 'done').length;
      const back = done - est;
      const sum = `${est}/${n} ${methodFor(v.est, v.formatId)?.verb || 'geschätzt'}${back ? ` · ${back} zurückgestellt` : ''}`;
      return e.current ? `${e.voting.count}/${e.voting.of} haben gewählt · ${sum}` : sum;
    }
    case 'bucket': {
      const val = (i) => (st.dim === 'est' ? i.est : i.wsjf[st.dim]);
      const placed = items.filter((i) => val(i) !== null).length;
      const hot = items.filter((i) => i.hot).length;
      if (st.mode === 'clarify') return hot ? `${hot} mit ⚑ · noch zu klären` : 'Keine Karte mehr mit ⚑';
      if (st.dim !== 'est') return `${placed}/${n} gelegt${placed && !items.some((i) => val(i) === '1') ? ` · noch kein${wsjfScale(e).labels ? '' : 'e'} ${wsjfLabel(e, '1')}!` : ''}${hot ? ` · ${hot} mit ⚑` : ''}`;
      return `${placed}/${n} gelegt${hot ? ` · ${hot} mit ⚑` : ''}`;
    }
    case 'rank': return `${items.filter((i) => scoreOf(v.formatId, i.wsjf).score !== null).length}/${n} vollständig`;
    case 'close': return `${v.roti.count}/${parts} haben bewertet`;
    default: return '';
  }
}

/** Ist der Schritt erledigt? Davon hängt ab, ob „Weiter“ in der Regie hell ist. */
export function estReady(v, st) {
  const e = v.est, items = e.items;
  const parts = v.people.filter((p) => p.role === 'part' && p.online);
  if (st.type === 'close') return parts.length > 0 && parts.every((p) => p.done);
  if (!items.length) return false;
  switch (st.type) {
    case 'poker': return items.every((i) => i.state !== 'open');
    case 'rank': return items.every((i) => scoreOf(v.formatId, i.wsjf).score !== null);
    case 'bucket': {
      const val = (i) => (st.dim === 'est' ? i.est : i.wsjf[st.dim]);
      if (st.mode === 'anchor') return items.some((i) => val(i) !== null);
      if (st.mode === 'clarify') return !items.some((i) => i.hot);
      if (st.mode === 'own') return items.every((i) => val(i) !== null);
      if (st.dim !== 'est') return items.every((i) => val(i) !== null) && items.some((i) => val(i) === '1') && !items.some((i) => i.hot); // kleinste Stufe besetzt, alles besprochen
      return false; // Gegenprüfen hat kein messbares Ende: Da zählt die Zeit
    }
    default: return false;
  }
}

/* ---------- Modal ---------- */

export function modal({ title, wide = false, onClose } = {}) {
  const el = document.createElement('div');
  el.className = 'modal';
  el.innerHTML = `<div class="modal-card${wide ? ' wide' : ''}" role="dialog" aria-modal="true" aria-label="${esc(title || '')}">
    <header class="modal-head"><h3>${esc(title || '')}</h3><div class="modal-tools"></div><button class="icon-btn" data-close aria-label="Schließen">${icon('x')}</button></header>
    <div class="modal-body"></div></div>`;
  const before = document.activeElement; // dorthin geht es nach dem Schließen zurück
  document.body.appendChild(el);
  const card = el.querySelector('.modal-card');
  card.tabIndex = -1;
  card.focus({ preventScroll: true });
  const close = () => {
    if (!el.isConnected || el.classList.contains('out')) return;
    const inside = el.contains(document.activeElement);
    el.classList.add('out');
    if (inside && before?.isConnected) before.focus({ preventScroll: true });
    document.removeEventListener('keydown', onKey);
    setTimeout(() => el.remove(), 180);
    onClose?.();
  };
  const onKey = (e) => {
    if (e.key === 'Escape') return close();
    if (e.key !== 'Tab' || [...document.querySelectorAll('.modal:not(.out)')].at(-1) !== el) return;
    // Tab bleibt im Fenster: Was dahinter liegt, ist gerade nicht bedienbar.
    const all = [...card.querySelectorAll('a[href], button, input, select, textarea, [tabindex="0"]')].filter((x) => !x.disabled && x.tabIndex >= 0 && x.checkVisibility());
    const on = document.activeElement, end = e.shiftKey ? all[0] : all.at(-1);
    if (!all.length || on === end || !card.contains(on) || (e.shiftKey && on === card)) { e.preventDefault(); (e.shiftKey ? all.at(-1) : all[0])?.focus(); }
  };
  document.addEventListener('keydown', onKey);
  el.addEventListener('mousedown', (e) => { if (e.target === el) close(); });
  el.querySelector('[data-close]').addEventListener('click', close);
  return { el, body: el.querySelector('.modal-body'), tools: el.querySelector('.modal-tools'), close, setTitle: (t) => { el.querySelector('h3').textContent = t; } };
}

/* ---------- Item-Detail ---------- */

const para = (t) => esc(t).replace(/\n/g, '<br>');

/**
 * Item-Detail. opts.dorHint – ein Satz über der Checkliste.  opts.canDor(v) – darf diese Person Kriterien abhaken?  opts.tab – Start-Reiter.
 * update(it, v) zeichnet nur, was sich geändert hat.
 */
export function itemPanel(ctx, opts = {}) {
  const el = document.createElement('div');
  el.className = 'idet';
  el.innerHTML = `
    <header class="idet-head"></header>
    <h2 class="idet-title"></h2>
    <p class="idet-parent" hidden></p>
    <nav class="itabs" role="tablist">
      <button data-tab="text" role="tab">Beschreibung</button>
      <button data-tab="brief" role="tab" hidden><span class="it-bname">Steckbrief</span> <span class="it-brief"></span></button>
      <button data-tab="dor" role="tab">Reife <span class="it-mat"></span></button>
      <button data-tab="notes" role="tab">Notizen <span class="it-cnt"></span></button>
    </nav>
    <div class="ipane" data-pane="text"></div>
    <div class="ipane" data-pane="brief"></div>
    <div class="ipane" data-pane="dor"></div>
    <div class="ipane" data-pane="notes">
      <ul class="inotes"></ul>
      <form class="inote-form" autocomplete="off">
        <textarea ${field('text')} rows="2" maxlength="280" placeholder="Was haben wir geklärt? Was ist offen? Wer kümmert sich?"></textarea>
        <button class="btn sm primary" type="submit">${icon('plus')} Notiz</button>
      </form>
      <p class="inote-foot">${icon('user')} Dein Name steht an der Notiz. Sie bleibt hier und geht nicht zurück nach Jira.</p>
    </div>`;
  const q = (s) => el.querySelector(s);
  const form = q('.inote-form');
  let it = null, v = null, tab = opts.tab || 'text';
  const sig = {};

  function setTab(t) {
    tab = t;
    el.querySelectorAll('[data-tab]').forEach((b) => { b.classList.toggle('on', b.dataset.tab === t); b.setAttribute('aria-selected', b.dataset.tab === t); });
    el.querySelectorAll('[data-pane]').forEach((p) => { p.hidden = p.dataset.pane !== t; });
  }

  el.addEventListener('click', (e) => {
    const b = e.target.closest('button');
    if (!b || !it) return;
    if (b.dataset.tab) setTab(b.dataset.tab);
    else if (b.dataset.dc) {
      const val = +b.dataset.val;
      const cur = it.dor?.[b.dataset.dc];
      ctx.send({ t: 'e:dor', id: it.id, c: b.dataset.dc, v: cur === val ? null : val });
    } else if (b.dataset.kind) ctx.send({ t: 'e:kind', id: it.id, kind: b.dataset.kind });
    else if (b.dataset.unnote) ctx.send({ t: 'e:unnote', id: it.id, nid: b.dataset.unnote });
    else if (b.dataset.allok) critsFor(v.est.dor, it.kind).forEach((c) => { if (it.dor?.[c.id] === undefined) ctx.send({ t: 'e:dor', id: it.id, c: c.id, v: 1 }); });
  });
  form.addEventListener('submit', (e) => {
    e.preventDefault();
    const t = form.text.value.trim();
    if (!t || !it) return form.text.focus();
    ctx.send({ t: 'e:note', id: it.id, text: t });
    form.reset();
    form.text.focus();
  });
  form.text.addEventListener('keydown', (e) => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); form.requestSubmit(); } });
  // Steckbrief bzw. Wette: gespeichert wird beim Verlassen des Felds oder mit Enter. Wer tippt, wird nicht überschrieben.
  const saveBrief = (ta) => {
    if (!it || ta.disabled) return;
    const t = ta.value.trim();
    if (t !== String(it.brief?.[ta.dataset.brief] || '')) ctx.send({ t: 'e:brief', id: it.id, k: ta.dataset.brief, text: t });
  };
  const isBrief = (t) => t?.dataset?.brief !== undefined;
  el.addEventListener('change', (e) => { if (isBrief(e.target)) saveBrief(e.target); });
  el.addEventListener('keydown', (e) => { if (isBrief(e.target) && e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); saveBrief(e.target); e.target.blur(); } });
  /** Felder je Methode: Übergabe = Steckbrief, Wert-Check = Wette. */
  const briefPane = (b) => `<div class="ibrief">${b.fields.map((f) => `<label class="ib-row" data-bk="${f.k}"><span class="ib-l">${esc(f.name)} <span class="by"></span></span>
      <textarea data-brief="${f.k}" rows="2" maxlength="280" placeholder="${esc(f.ph)}"></textarea></label>`).join('')}</div>
    <p class="inote-foot">${icon(b.icon || 'note')} ${esc(b.foot)}</p>`;

  function update(nit, nv) {
    v = nv;
    if (!nit) { it = null; el.hidden = true; return; }
    el.hidden = false;
    const newItem = nit.id !== it?.id;
    // Springt die Runde weiter, während jemand im Steckbrief tippt: erst fürs alte Item speichern.
    const typing = document.activeElement?.dataset?.brief !== undefined && el.contains(document.activeElement) ? document.activeElement : null;
    if (newItem && typing) { saveBrief(typing); typing.blur(); }
    if (newItem) { for (const k of Object.keys(sig)) delete sig[k]; form.reset(); }
    // Übergabe: Steckbrief-Reiter, Wert-Check: Wette. Der gewählte Reiter bleibt beim nächsten Item.
    const mid = v.est.method, bf = briefOf(mid);
    q('[data-tab="brief"]').hidden = !bf;
    if (bf && sig.bm !== mid) {
      sig.bm = mid;
      q('.it-bname').textContent = bf.name;
      q('[data-pane="brief"]').innerHTML = briefPane(bf);
    }
    if (newItem) setTab(!bf && tab === 'brief' ? 'text' : opts.tab || tab);
    it = nit;
    const isAi = v.isAi; // schreibt Notizen, hakt nichts ab (AI_OK in host.js)
    if (bf) {
      const ro = v.phase === 'ended' || isAi;
      el.querySelectorAll('[data-brief]').forEach((ta) => {
        const val = String(it.brief?.[ta.dataset.brief] || '');
        if (document.activeElement !== ta && ta.value !== val) ta.value = val;
        ta.disabled = ro;
        ta.closest('.ib-row').classList.toggle('filled', !!val);
        const who = byline(it.briefBy?.[ta.dataset.brief] || {}), box = ta.closest('.ib-row').querySelector('.by');
        if (box._h !== who) { box._h = who; box.innerHTML = who && `zuletzt ${who}`; }
      });
      const bc = `${briefCount(it, mid)}/${bf.fields.length}`;
      if (q('.it-brief').textContent !== bc) q('.it-brief').textContent = bc;
    }
    const dor = v.est.dor;
    const canDor = !isAi && (opts.canDor ? opts.canDor(v, it) : true);

    const head = `${typeBadge(it)}${keyTag(it)}${it.sp ? `<span class="chip sm" title="Story Points laut Jira-Export">Jira · ${esc(it.sp)}</span>` : ''}${it.status ? `<span class="chip sm">${esc(it.status)}</span>` : ''}${it.prio ? `<span class="chip sm">${esc(it.prio)}</span>` : ''}`;
    if (sig.head !== head) { sig.head = head; q('.idet-head').innerHTML = head; }
    if (q('.idet-title').textContent !== it.title) q('.idet-title').textContent = it.title;
    const par = q('.idet-parent');
    par.hidden = !it.parent;
    if (it.parent && par.textContent !== `↳ ${it.parent}`) par.textContent = `↳ ${it.parent}`;

    const text = it.full || (!it.hasDesc && !it.hasAc)
      ? `${it.desc ? `<section><h5>Beschreibung</h5><p>${para(it.desc)}</p></section>` : ''}
         ${it.ac ? `<section><h5>Akzeptanzkriterien</h5><p>${para(it.ac)}</p></section>` : ''}
         ${!it.desc && !it.ac ? '<p class="muted">Keine Beschreibung im Export. Die Person, die das Item kennt, erzählt.</p>' : ''}`
      : '<p class="muted loading-txt">Lädt …</p>';
    if (sig.text !== text) { sig.text = text; q('[data-pane="text"]').innerHTML = text; }

    const m = maturity(it, dor);
    const crit = critsFor(dor, it.kind);
    const dis = canDor ? '' : 'disabled';
    const dorHtml = `${opts.dorHint ? `<p class="dor-hint">${esc(opts.dorHint)}</p>` : ''}
      <div class="dor-top">${matBadge(it, dor)}
        <span class="seg sm" role="group" aria-label="Checkliste">
          <button data-kind="story" class="${it.kind !== 'epic' ? 'on' : ''}" ${dis}>Story</button><button data-kind="epic" class="${it.kind === 'epic' ? 'on' : ''}" ${dis}>Epic / Feature</button>
        </span></div>
      <div class="dor-meter"><i style="--w:${m.level === 'unchecked' ? 0 : m.pct}%" class="mat-${m.level}"></i></div>
      <ul class="dor-list">${crit.map((c) => {
        const val = it.dor?.[c.id];
        const st = val === 1 ? 'ok' : val === 0 ? 'no' : val === -1 ? 'na' : '';
        return `<li class="dc ${st}">
          <div class="dc-t"><span>${esc(c.text)}${c.must ? ' <em class="must">Pflicht</em>' : ''}</span>${c.hint ? `<small>${esc(c.hint)}</small>` : ''}</div>
          <div class="dc-b" role="group" aria-label="${esc(c.text)}">
            <button data-dc="${esc(c.id)}" data-val="1" class="b-ok${val === 1 ? ' on' : ''}" title="Erfüllt" aria-pressed="${val === 1}" ${dis}>${icon('check')}</button>
            <button data-dc="${esc(c.id)}" data-val="0" class="b-no${val === 0 ? ' on' : ''}" title="Fehlt" aria-pressed="${val === 0}" ${dis}>${icon('x')}</button>
            <button data-dc="${esc(c.id)}" data-val="-1" class="b-na${val === -1 ? ' on' : ''}" title="Trifft nicht zu" aria-pressed="${val === -1}" ${dis}>–</button>
          </div></li>`;
      }).join('')}</ul>
      <p class="dor-src">${icon('clipboard')} ${esc(dor.name)} · ${esc(dor.source || '')}${canDor && m.open ? ` · <button class="link" data-allok>Offene als erfüllt</button>` : ''}${canDor ? '' : ' · Abhaken, sobald es losgeht.'}</p>`;
    if (sig.dor !== dorHtml) { sig.dor = dorHtml; q('[data-pane="dor"]').innerHTML = dorHtml; }
    const tm = matBadge(it, dor, true);
    if (sig.tm !== tm) { sig.tm = tm; q('.it-mat').innerHTML = tm; }

    const notes = it.notes.length ? it.notes.map((n) => `<li class="${n.ai ? 'ai' : ''}" data-note="${esc(n.id)}"><p>${para(n.text)}</p>${byline(n) ? `<span class="by">${byline(n)}</span>` : ''}${(n.mine || v.isMod) && v.phase !== 'ended' ? `<button data-unnote="${esc(n.id)}" aria-label="Notiz löschen" title="Löschen">${icon('x')}</button>` : ''}</li>`).join('')
      : '<li class="empty">Noch keine Notizen.</li>';
    if (sig.notes !== notes) { sig.notes = notes; q('.inotes').innerHTML = notes; }
    q('.it-cnt').textContent = it.notes.length || '';
    form.hidden = v.phase === 'ended';
  }

  setTab(tab);
  return { el, update, setTab, get id() { return it?.id || null; } };
}

/** Hinweise, wenn die Übergabe den Vorschlag deckelt (handoverCap): nur, wenn ohne Deckel mehr als 2 herausgekommen wäre. */
export function capHints(st, cap, est) {
  if (!cap || !st?.uncapped || +st.uncapped <= +cap.max) return [];
  const out = [];
  if (cap.why.includes('guard')) out.push(`${icon('lock')} Leitplanken fehlen noch (${guardCount(est)} von ${GUARDS.length}). Bis sie stehen, höchstens Stufe ${cap.max}.`);
  if (cap.why.includes('check')) out.push(`${icon('hand')} Noch kein Prüfweg im Steckbrief. Ab Stufe ${CHECK_FROM} braucht es einen – sonst höchstens Stufe ${cap.max}.`);
  return out;
}

/** Sonderkarten-Hinweise nach dem Aufdecken. mid = Methode (Übergabe, Wert-Check: eigener Zusatz zu „?“). */
export function specialHints(st, mid) {
  const out = [];
  const unsure = METHODS[mid]?.unsureHint;
  if (st.special['☕']) out.push(`${icon('coffee')} ${st.special['☕'] === 1 ? 'Jemand wünscht' : `${st.special['☕']} wünschen`} sich eine Pause.`);
  if (st.special['?']) out.push(`? ${st.special['?'] === 1 ? 'Jemand braucht' : `${st.special['?']} brauchen`} mehr Infos${unsure ? ` – ${esc(unsure)}` : ''}.`);
  if (st.special['✕']) out.push(`✕ ${st.special['✕'] === 1 ? 'Jemand würde' : `${st.special['✕']} würden`} das lassen. Was wissen sie, was die anderen nicht wissen?`);
  if (st.special['∞']) out.push(`∞ ${st.special['∞'] === 1 ? 'Jemand hält' : `${st.special['∞']} halten`} das für zu groß. Schneiden?`);
  if (st.special['⚠']) out.push(`⚠ ${st.special['⚠'] === 1 ? 'Jemand hält' : `${st.special['⚠']} halten`} das für eine Einbahnstraße. Lässt es sich zurückdrehen? Sonst höchstens Stufe ${ONEWAY_MAX}.`);
  return out;
}

/** Die Karten einer Methode mit Stufen zum Lesen (Lobby der Teilnehmenden, Regeln). Wert-Check: mit nächstem Schritt. */
export function levelsHtml(mid) {
  const m = METHODS[mid];
  if (!m?.cards) return '';
  const x = m.special && EXTRAS[m.special.k];
  const nx = (v) => { const n = nextOf(mid, v); return n ? ` <em class="lv-next">→ ${esc(n.name)}</em>` : ''; };
  return `<ol class="lv-list">${m.cards.map((l) => `<li><b>${l.v}</b><span><strong>${esc(l.name)}</strong> ${esc(l.long)}${nx(l.v)}</span></li>`).join('')}
  ${x ? `<li class="lv-x"><b>${x.v}</b><span><strong>${esc(x.label)}</strong> ${esc(m.special.long)}</span></li>` : ''}</ol>`;
}

/** Leitplanken der Übergabe: abhaken darf nur die Moderation (edit). */
export function guardsHtml(est, edit) {
  const n = guardCount(est), all = n === GUARDS.length;
  return `<p class="gd-state${all ? ' ok' : ''}">${all ? `${icon('check')} Alle ${GUARDS.length} stehen dort, wo euer Agent liest. Stufe 3 und 4 sind möglich.`
    : `${n} von ${GUARDS.length} stehen dort, wo euer Agent liest. Solange etwas fehlt: höchstens Stufe 2.`}</p>
  <ul class="gd-list">${GUARDS.map((g) => {
    const on = !!est?.guard?.[g.k];
    const inner = `<i class="gd-box">${on ? icon('check') : ''}</i><span><strong>${esc(g.name)}</strong> ${esc(g.long)}</span>`;
    return `<li class="gd${on ? ' on' : ''}">${edit ? `<button data-guard="${g.k}" aria-pressed="${on}">${inner}</button>` : `<span class="gd-ro">${inner}</span>`}</li>`;
  }).join('')}</ul>`;
}

/** Mini-Deck als Vorschau (Vorbereitung). */
export const wsjfPreview = (cfg) => `<span class="mini-deck">${wsjfScale(cfg).values.map((x) => `<i>${esc(wsjfLabel(cfg, x))}</i>`).join('')}</span>`;
