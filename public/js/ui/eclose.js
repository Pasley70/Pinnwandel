// Abschluss beim Schätzen: Ergebnis-Liste, Confidence Vote („Fist of Five“), Export.
// Die Moderation kann die Liste per Ziehen (oder ↑/↓ am Griff) sortieren und einen Strich setzen:
// Was darüber liegt, nehmen wir uns vor – mit Anzahl und Summe. Alle sehen Reihenfolge und Strich live.
// Jira wird nicht verändert – das Ergebnis geht als Datei oder in die Zwischenablage.
// Übergabe: Der Strich zählt, was an Agenten geht, ⚠ und fehlende Prüfwege. Dazu die Übergabe-Liste für Agenten.
// Wert-Check: Je Item der nächste Schritt (Bauen, Probieren, Lernen, Lassen). Der Strich zählt, was belegt ist.

import { icon } from '../formats.js';
import { esc, copyText, copyRich, download } from '../util.js';
import { METHODS, methodFor, scaleName, CONFIDENCE, LEVELS, GUARDS, EXTRAS, NEXT, NEXT_ORDER, cardOf, nextOf, briefOf, guardCount, guardOk, needsCheck, dimsOf, scoreOf, rankingOf, sumOf, scaleLabel, isNumericScale, resultOrder, sliceStats, sliceText } from '../estimate.js';
import { maturity } from '../dor.js';
import { estMarkdown, estHtml, estHtmlFile, estCsv, estFileName, handoverMarkdown, handoverFileName } from '../export-est.js';
import { itemPanel, itemById, keyTag, typeBadge, typeName, matBadge, modal, stateLabel } from './estparts.js';
import { toast, confetti, keepNote, endedBar } from './common.js';

export function ecloseScreen(el, ctx) {
  el.innerHTML = `
  <div class="fin efin">
    <header class="fin-head">
      <span class="eyebrow fin-eyebrow"></span>
      <h1 class="fin-title"></h1>
      <p class="fin-stats"></p>
      <div class="fin-open" hidden></div>
    </header>
    <div class="fin-grid">
      <section class="panel ef-res">
        <div class="panel-head"><h2 class="ef-h">Ergebnis</h2><span class="muted ef-sub"></span><span class="ef-tools"></span></div>
        <p class="ef-hint muted" hidden></p>
        <div class="ef-sum"></div>
        <ul class="ef-list"></ul>
      </section>
      <div class="fin-side">
        <section class="panel fin-roti">
          <div class="panel-head"><h2>Wie sicher sind wir?</h2><span class="muted">anonym</span></div>
          <p class="muted ef-conf-q">Confidence Vote: Passen die Ergebnisse, können wir damit planen?</p>
          <div class="roti-btns" role="radiogroup" aria-label="Confidence"></div>
          <div class="roti-res"></div>
        </section>
        <section class="panel fin-export">
          <div class="panel-head"><h2>Ergebnis sichern</h2></div>
          <p class="muted fin-keep"></p>
          <div class="fin-hand" hidden>
            <p><b>Übergabe-Liste für eure Agenten</b><span class="muted">Markdown fürs Repo oder den Kontext eurer Agenten: Leitplanken, Stufe und Steckbrief je Item.</span></p>
            <div class="fin-btns"><button class="btn" data-handmd>${icon('download')} Laden</button><button class="btn" data-handcopy>${icon('copy')} Kopieren</button></div>
          </div>
          <div class="fin-btns">
            <button class="btn primary" data-copyhtml>${icon('copy')} Für Confluence kopieren</button>
          </div>
          <p class="fin-note">Tabelle mit <span class="fn-what">Schätzung</span>, Reife und Notizen. Klappt auch in Word und Outlook. Nach Jira geht nichts automatisch.</p>
          <details class="fin-more"><summary>Weitere Formate</summary><div class="fin-files">
            <div class="ff"><span>Excel (CSV)</span><button class="btn sm" data-csv>${icon('download')} Laden</button></div>
            <div class="ff"><span>Markdown</span>
              <button class="btn sm" data-md>${icon('download')} Laden</button>
              <button class="btn sm" data-copymd>${icon('copy')} Kopieren</button></div>
            <div class="ff"><span>HTML-Datei</span><button class="btn sm" data-html>${icon('download')} Laden</button></div>
          </div></details>
        </section>
      </div>
    </div>
  </div>`;

  const q = (s) => el.querySelector(s);
  const ul = q('.ef-list');
  const sig = {};
  const CUT = '|';
  let v = null, celebrated = false, dlg = null, panel = null, openId = null;
  let drag = null, swallow = false, focusKey = null;

  const canSort = () => !!v && v.isMod && v.phase === 'retro';
  /** Aktuelle Ergebnis-Liste: Items in Reihenfolge und Position des Strichs (oder null). */
  const view = () => {
    const order = resultOrder(v.est.items, v.est.rank, v.formatId);
    return { order, cut: v.est.cut === null || v.est.cut === undefined ? null : Math.min(v.est.cut, order.length) };
  };
  const seqOf = ({ order, cut }) => {
    const seq = order.map((it) => it.id);
    if (cut !== null) seq.splice(cut, 0, CUT);
    return seq;
  };

  /** Neue Reihenfolge (IDs mit Strich-Marke) an den Host. Nur, was sich geändert hat. */
  function commit(seq) {
    const ids = seq.filter((k) => k !== CUT);
    const ci = seq.indexOf(CUT);
    const cut = ci < 0 ? null : ci;
    const cur = view();
    const sameOrder = ids.join() === cur.order.map((it) => it.id).join();
    if (sameOrder && cut === cur.cut) { draw(); return; }
    const msg = { t: 'e:rank' };
    if (!sameOrder) {
      const def = resultOrder(v.est.items, null, v.formatId).map((it) => it.id);
      if (ids.join() === def.join()) msg.reset = true; else msg.order = ids;
    }
    if (cut !== cur.cut) msg.cut = cut;
    ctx.send(msg);
  }

  // Nach einem Zug keinen Klick auslösen (sonst öffnet sich das Item).
  el.addEventListener('click', (e) => { if (swallow) { e.stopPropagation(); e.preventDefault(); } }, true);

  el.addEventListener('click', async (e) => {
    const b = e.target.closest('button');
    if (!b || !v) return;
    if (b.dataset.roti && v.phase === 'retro') ctx.send({ t: 'roti', v: +b.dataset.roti });
    else if (b.hasAttribute('data-addcut') && canSort()) {
      // Startpunkt: Mitte der Liste. Von dort zieht die Moderation den Strich an die richtige Stelle.
      const { order } = view();
      ctx.send({ t: 'e:rank', cut: Math.max(1, Math.ceil(order.length / 2)) });
      focusKey = CUT;
    }
    else if (b.hasAttribute('data-uncut') && canSort()) ctx.send({ t: 'e:rank', cut: null });
    else if (b.hasAttribute('data-unrank') && canSort()) ctx.send({ t: 'e:rank', reset: true });
    else if (b.dataset.grip !== undefined) b.focus();
    else if (b.dataset.open) {
      openId = b.dataset.open;
      ctx.send({ t: 'e:peek', id: openId });
      panel = itemPanel(ctx, { canDor: (vv) => vv.phase === 'retro', tab: 'notes' });
      dlg = modal({ title: 'Item', wide: true, onClose: () => { ctx.send({ t: 'e:peek', id: null }); dlg = null; panel = null; openId = null; } });
      dlg.body.appendChild(panel.el);
      panel.update(itemById(v, openId), v);
    }
    else if (b.hasAttribute('data-copyhtml')) toast((await copyRich(estHtml(v), estMarkdown(v))) ? 'Kopiert. Jetzt in Confluence einfügen.' : 'Kopieren hat nicht geklappt.');
    else if (b.hasAttribute('data-md')) download(estFileName(v), estMarkdown(v));
    else if (b.hasAttribute('data-csv')) download(estFileName(v, 'csv'), estCsv(v), 'text/csv;charset=utf-8');
    else if (b.hasAttribute('data-html')) download(estFileName(v, 'html'), estHtmlFile(v), 'text/html;charset=utf-8');
    else if (b.hasAttribute('data-copymd')) toast((await copyText(estMarkdown(v))) ? 'Markdown kopiert.' : 'Kopieren hat nicht geklappt.');
    else if (b.hasAttribute('data-handmd')) download(handoverFileName(v), handoverMarkdown(v));
    else if (b.hasAttribute('data-handcopy')) toast((await copyText(handoverMarkdown(v))) ? 'Übergabe-Liste kopiert.' : 'Kopieren hat nicht geklappt.');
  });

  /* ---------- Sortieren: Ziehen (Maus überall an der Zeile, Finger am Griff) und Tastatur ---------- */

  const scroller = () => el.closest('.screen') || el;
  ul.addEventListener('pointerdown', (e) => {
    if (!canSort() || e.button !== 0 || e.target.closest('[data-uncut]')) return;
    const row = e.target.closest('li[data-k]');
    if (!row) return;
    const grip = e.target.closest('.ef-grip');
    if (e.pointerType !== 'mouse' && !grip) return; // auf Touch-Geräten scrollt die Zeile, gezogen wird am Griff
    if (grip) e.preventDefault();
    drag = { row, x0: e.clientX, y0: e.clientY, y: e.clientY, moved: false };
  });
  const onMove = (e) => {
    if (!drag) return;
    drag.y = e.clientY;
    if (!drag.moved) {
      if (Math.hypot(e.clientX - drag.x0, e.clientY - drag.y0) < 6) return;
      drag.moved = true;
      const r = drag.row.getBoundingClientRect();
      const g = drag.row.cloneNode(true);
      g.classList.add('ef-ghost');
      g.style.width = `${r.width}px`;
      g.style.left = `${r.left}px`;
      document.body.appendChild(g);
      drag.ghost = g; drag.dy = e.clientY - r.top;
      drag.row.classList.add('lifted');
      el.classList.add('sorting');
      window.getSelection()?.removeAllRanges();
      drag.raf = requestAnimationFrame(edge);
    }
    e.preventDefault();
    follow();
  };
  // Ghost dem Zeiger nach, Platzhalter an die passende Stelle.
  function follow() {
    drag.ghost.style.transform = `translateY(${drag.y - drag.dy}px)`;
    const sibs = [...ul.children].filter((c) => c !== drag.row && c.dataset.k);
    const next = sibs.find((c) => { const r = c.getBoundingClientRect(); return drag.y < r.top + r.height / 2; }) || null;
    if (drag.row.nextElementSibling !== next && !(next === null && ul.lastElementChild === drag.row)) ul.insertBefore(drag.row, next);
  }
  // Am Rand weiterscrollen, solange gezogen wird.
  function edge() {
    if (!drag?.moved) return;
    const sc = scroller(), r = sc.getBoundingClientRect();
    const d = drag.y < r.top + 70 ? -1 : drag.y > r.bottom - 70 ? 1 : 0;
    if (d) { sc.scrollTop += d * 12; follow(); }
    drag.raf = requestAnimationFrame(edge);
  }
  const onUp = () => {
    if (!drag) return;
    const d = drag;
    drag = null;
    if (!d.moved) return;
    cancelAnimationFrame(d.raf);
    d.ghost.remove();
    d.row.classList.remove('lifted');
    el.classList.remove('sorting');
    swallow = true; setTimeout(() => { swallow = false; }, 0);
    commit([...ul.children].map((c) => c.dataset.k).filter(Boolean));
  };
  // Safari zieht sonst beim Ziehen eine Textauswahl über die Liste auf.
  const noSelect = (e) => { if (drag) e.preventDefault(); };
  window.addEventListener('pointermove', onMove, { passive: false });
  window.addEventListener('pointerup', onUp);
  window.addEventListener('pointercancel', onUp);
  document.addEventListener('selectstart', noSelect);

  el.addEventListener('keydown', (e) => {
    const g = e.target.closest?.('.ef-grip');
    if (!g || !canSort() || (e.key !== 'ArrowUp' && e.key !== 'ArrowDown')) return;
    e.preventDefault();
    const seq = seqOf(view());
    const i = seq.indexOf(g.dataset.grip), j = i + (e.key === 'ArrowUp' ? -1 : 1);
    if (i < 0 || j < 0 || j >= seq.length) return;
    [seq[i], seq[j]] = [seq[j], seq[i]];
    focusKey = g.dataset.grip;
    commit(seq);
  });

  /* ---------- Liste zeichnen ---------- */

  const num = (x) => String(x).replace('.', ',');
  const grip = (k, label) => `<button class="ef-grip" data-grip="${k}" title="Ziehen oder mit ↑/↓ verschieben" aria-label="${esc(label)} verschieben (Pfeiltasten hoch/runter)">${icon('grip')}</button>`;

  // Eine Zeile pro Item, damit beim Sortieren viel auf den Schirm passt: Titel wird gekürzt (ganz im Tooltip),
  // Reife nur als Punkt, Typ nur, wenn die Liste gemischt ist. Der WSJF-Wert steht ohne Etikett – der Kopf sagt „nach WSJF“.
  function rowHtml(it, i, below, wr, edit, mixed) {
    const e = v.est, mid = METHODS[v.formatId]?.id;
    const r = wr?.get(it.id);
    let right, stateShown = false;
    if (dimsOf(mid)) {
      const sc = METHODS[mid].score;
      const moved = e.rank && r?.rank && r.rank !== i + 1;
      right = `<span class="ef-ws" title="${esc(sc.name)}${moved ? ` · ${esc(sc.by)} Platz ${r.rank}` : ''}">${moved ? `<em>#${r.rank}</em>` : ''}<b>${r?.score == null ? '–' : num(r.score)}</b></span>`;
    } else if (mid === 'dor') right = matBadge(it, e.dor, maturity(it, e.dor).level === 'unchecked'); // „Ungeprüft“ nur als ○ mit Tooltip
    else if (cardOf(mid, it.est) || nextOf(mid, it.est)) {
      // Stufe mit Namen. Wert-Check: Der Name ist der nächste Schritt, die Belegstufe steht im Tooltip.
      const c = cardOf(mid, it.est), nx = nextOf(mid, it.est);
      const nc = needsCheck(it, mid), miss = briefOf(mid)?.need?.miss || '';
      const name = c ? c.name : EXTRAS.drop.label;
      right = `<span class="ef-lvl${nc ? ' nochk' : ''}" title="Stufe ${esc(it.est)} · ${esc(name)}${c && nx ? ` → ${esc(nx.name)}` : ''}${it.oneway ? ' · Einbahnstraße' : ''}${nc ? ` · ${esc(miss)}` : ''}">${nc ? `<span class="ef-nochk">${esc(miss)}</span>` : ''}${it.oneway ? '<span class="ef-ow" title="Einbahnstraße: lässt sich nicht zurückdrehen">⚠</span>' : ''}<em>${esc(nx ? nx.name : name)}</em><b class="q-est">${esc(it.est)}</b></span>`;
    } else if (scaleName(e, it.est)) right = `<span class="ef-lvl" title="${esc(it.est)} · ${esc(scaleName(e, it.est))}"><em>${esc(scaleName(e, it.est))}</em><b class="q-est">${esc(it.est)}</b></span>`;
    else if (it.est) right = `<b class="q-est">${esc(it.est)}</b>`;
    else { right = `<span class="q-st ${it.state}">${stateLabel(it.state, v.formatId) || 'offen'}</span>`; stateShown = true; }
    const n = it.notes.length;
    return {
      key: it.id, cls: `ef-row${below ? ' below' : ''}${edit ? ' can' : ''}`,
      html: `${edit ? grip(it.id, it.key || it.title) : ''}<span class="t-rank">${i + 1}</span>
        <button class="ef-open" data-open="${esc(it.id)}" title="${esc(it.title)}">${mid === 'dor' ? '' : matBadge(it, e.dor, true)}${mixed ? typeBadge(it) : ''}${keyTag(it)}<span class="ef-t">${esc(it.title)}</span>${n ? `<span class="chip sm ef-n" title="${n} ${n === 1 ? 'Notiz' : 'Notizen'}">${icon('note')} ${n}</span>` : ''}${it.state === 'notready' && !stateShown ? `<span class="chip sm warn">${esc(stateLabel('notready', v.formatId))}</span>` : ''}</button>
        ${right}`,
    };
  }

  function cutHtml(order, cut, edit) {
    const mid = METHODS[v.formatId]?.id;
    const up = sliceText(sliceStats(order.slice(0, cut), v.est, mid));
    const dn = sliceText(sliceStats(order.slice(cut), v.est, mid));
    return {
      key: CUT, cls: `ef-cut${edit ? ' can' : ''}`,
      html: `${edit ? grip(CUT, 'Strich') : ''}
        <span class="cut-up" title="${esc(METHODS[v.formatId]?.cutUp || 'Über dem Strich: nehmen wir uns vor')}">${icon('up')}<b>${up.main}</b>${up.warns.map((w) => `<span class="cut-w">${w}</span>`).join('')}</span>
        <span class="cut-dn" title="Unter dem Strich">${icon('down')}${dn.main}</span>
        ${edit ? `<button class="cut-x" data-uncut title="Strich entfernen" aria-label="Strich entfernen">${icon('x')}</button>` : ''}`,
    };
  }

  /** Liste abgleichen statt neu schreiben: Zeilen behalten ihren Platz im DOM, Verschiebungen gleiten (FLIP). */
  function draw() {
    if (!v) return;
    if (drag?.moved) return; // erst nach dem Loslassen – dann zeichnet die neue Sicht
    const { order, cut } = view();
    const edit = canSort();
    const wr = dimsOf(v.formatId) ? new Map(rankingOf(v.est.items, v.formatId).map((r) => [r.it.id, r])) : null;
    const mixed = new Set(order.map(typeName)).size > 1;
    const rows = order.map((it, i) => rowHtml(it, i, cut !== null && i >= cut, wr, edit, mixed));
    if (cut !== null) rows.splice(cut, 0, cutHtml(order, cut, edit));
    ul.classList.toggle('has-cut', cut !== null);
    if (!rows.length) { ul.innerHTML = '<li class="empty">Keine Items.</li>'; return; }
    ul.querySelector(':scope > .empty')?.remove();
    const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
    const before = calm ? null : new Map([...ul.children].map((c) => [c, c.getBoundingClientRect().top]));
    const old = new Map([...ul.children].map((c) => [c.dataset.k, c]));
    let prev = null;
    for (const r of rows) {
      let li = old.get(r.key);
      if (li) old.delete(r.key);
      else { li = document.createElement('li'); li.dataset.k = r.key; }
      if (li.className !== r.cls) li.className = r.cls;
      if (li._h !== r.html) { li._h = r.html; li.innerHTML = r.html; }
      const want = prev ? prev.nextSibling : ul.firstChild;
      if (want !== li) ul.insertBefore(li, want);
      prev = li;
    }
    old.forEach((li) => li.remove());
    if (!ul.classList.contains('settled')) setTimeout(() => ul.classList.add('settled'), 700);
    if (before) {
      for (const c of ul.children) {
        const t0 = before.get(c);
        if (t0 === undefined) continue;
        const dy = t0 - c.getBoundingClientRect().top;
        if (Math.abs(dy) > 1) c.animate([{ transform: `translateY(${dy}px)` }, { transform: 'none' }], { duration: 260, easing: 'cubic-bezier(.2, .8, .2, 1)' });
      }
    }
    if (focusKey) { ul.querySelector(`li[data-k="${focusKey}"] .ef-grip`)?.focus({ preventScroll: false }); focusKey = null; }
  }

  return {
    update(nv) {
      v = nv;
      const m = methodFor(v.est, v.formatId);
      const e = v.est;
      const ended = v.phase === 'ended';
      const items = e.items;
      const parts = v.people.filter((p) => p.role === 'part').length;
      const isW = !!m?.dims;
      const isD = m?.id === 'dor';
      const isH = m?.id === 'handover', isV = m?.id === 'value', graded = !!m?.cards;
      const done = items.filter((i) => (isW ? scoreOf(m.id, i.wsjf).score !== null : isD ? i.state === 'done' : i.est !== null)).length;
      const notReady = items.filter((i) => i.state === 'notready' || maturity(i, e.dor).level === 'not').length;
      const later = items.filter((i) => i.state === 'parked').length;
      q('.fin-eyebrow').textContent = v.archive ? 'Gespeichertes Ergebnis' : ended ? (v.kind === 'decide' ? `${m.name} beendet` : 'Schätzung beendet') : `${v.stepIdx + 1}/${m.steps.length} · Abschluss`;
      q('.fin-title').textContent = v.archive ? 'Das kam raus.' : ended ? 'Danke fürs Mitmachen.' : isD ? 'Geprüft.' : isW ? 'Reihenfolge steht.' : graded ? 'Eingestuft.' : m?.doneTitle || 'Geschätzt.';
      const sum = !isW && !isD && isNumericScale(e) ? sumOf(items.map((i) => i.est).filter(Boolean)) : null;
      q('.fin-stats').textContent = [
        `${items.length} ${items.length === 1 ? 'Item' : 'Items'}`, isD ? `${done} geprüft` : isW ? `${done} ${m.score.done}` : `${done} ${m?.verb || 'geschätzt'}`,
        later ? `${later} zurückgestellt` : '', notReady ? `${notReady} ${m?.notReady || 'nicht bereit'}` : '', sum !== null ? `Σ ${String(sum).replace('.', ',')}` : '',
        `${parts} ${parts === 1 ? 'Person' : 'Leute'}`, m?.name || '',
      ].filter(Boolean).join(' · ');
      const bar = endedBar(v);
      if (sig.bar !== bar) { sig.bar = bar; q('.fin-open').innerHTML = bar; q('.fin-open').hidden = !bar; }
      const keep = keepNote(v);
      if (sig.keep !== keep) { sig.keep = keep; q('.fin-keep').textContent = keep; }
      if (!celebrated && !v.archive) { celebrated = true; setTimeout(() => confetti(q('.fin-title')), 250); }
      q('.ef-sub').textContent = e.rank ? `eigene Reihenfolge · ${isW ? m.score.name : isD ? 'Reife' : scaleLabel(e)}` : isW ? m.score.by : isD ? 'Reife laut DoR' : scaleLabel(e);

      // Verteilung (Schätzwerte) bzw. Reife-Übersicht. Übergabe: zuerst, was wir behalten und was wir abgeben.
      let sumHtml = '';
      if (isH) {
        const n = (x) => items.filter((i) => i.est === x).length;
        const ow = items.filter((i) => i.oneway && cardOf('handover', i.est)).length;
        const nc = items.filter((i) => needsCheck(i)).length;
        const gc = guardCount(e);
        sumHtml += `<div class="ef-levels">${LEVELS.filter((l) => n(l.v)).map((l) => `<span class="lvc lv-${l.v}" title="${esc(l.long)}"><b>${l.v}</b>${esc(l.name)} <em>${n(l.v)}</em></span>`).join('')}${ow ? `<span class="lvc ow" title="Einbahnstraße: lässt sich nicht zurückdrehen"><b>⚠</b>Einbahnstraße <em>${ow}</em></span>` : ''}${nc ? `<span class="lvc nc" title="Ab Stufe 3 übernommen, aber ohne Prüfweg im Steckbrief"><b>!</b>ohne Prüfweg <em>${nc}</em></span>` : ''}</div>
          <p class="ef-guard${guardOk(e) ? ' ok' : ''}" title="${esc(GUARDS.filter((g) => !e.guard?.[g.k]).map((g) => g.name).join(', ') || 'Alle da')}">Leitplanken ${gc}/${GUARDS.length}${guardOk(e) ? '' : ` · fehlt: ${esc(GUARDS.filter((g) => !e.guard?.[g.k]).map((g) => g.name).join(', '))}`}</p>`;
      }
      if (isV) {
        const cnt = (k) => items.filter((i) => nextOf('value', i.est)?.k === k).length;
        const nc = items.filter((i) => needsCheck(i, 'value')).length;
        const ic = { build: 'check', try: 'spark', learn: 'eye', drop: 'x' };
        sumHtml += `<div class="ef-levels">${NEXT_ORDER.filter((k) => cnt(k)).map((k) => `<span class="lvc nx-${k}" title="${esc(NEXT[k].long)}"><b>${icon(ic[k])}</b>${esc(NEXT[k].name)} <em>${cnt(k)}</em></span>`).join('')}${nc ? `<span class="lvc nc" title="Eingestuft, aber ohne Signal in der Wette"><b>!</b>ohne Signal <em>${nc}</em></span>` : ''}</div>`;
      }
      if (!isW) {
        const lv = { ready: 0, almost: 0, not: 0, unchecked: 0 };
        items.forEach((i) => { lv[maturity(i, e.dor).level]++; });
        const mats = `<div class="ef-mats">${[['ready', 'Bereit'], ['almost', 'Fast'], ['not', 'Nicht bereit'], ['unchecked', 'Ungeprüft']].filter(([k]) => lv[k]).map(([k, l]) => `<span class="mat mat-${k}"><i></i>${l} <b>${lv[k]}</b></span>`).join('')}</div>`;
        sumHtml += mats;
      }
      q('.fin-hand').hidden = !isH;
      q('.fn-what').textContent = isV ? 'Stufe, nächstem Schritt, Wette' : graded ? 'Stufe' : m?.estHead || 'Schätzung';
      q('.ef-conf-q').textContent = `Confidence Vote: ${m?.confQ || 'Passen die Ergebnisse, können wir damit planen?'}`;
      if (sig.sum !== sumHtml) { sig.sum = sumHtml; q('.ef-sum').innerHTML = sumHtml; }

      const tools = !canSort() ? '' : [
        e.rank ? `<button class="btn ghost sm" data-unrank title="Eigene Reihenfolge verwerfen">${icon('reset')} ${isW ? `N${m.score.by.slice(1)}` : 'Original-Reihenfolge'}</button>` : '',
        e.cut === null || e.cut === undefined ? `<button class="btn sm" data-addcut ${items.length ? '' : 'disabled'}>${icon('minus')} Strich ziehen</button>` : '',
      ].join('');
      if (sig.tools !== tools) { sig.tools = tools; q('.ef-tools').innerHTML = tools; }
      const hint = !canSort() || !items.length ? '' : `Zum Sortieren ziehen – oder am Griff ${icon('grip')} mit ↑/↓.${e.cut === null || e.cut === undefined ? ` ${m?.cutHint || 'Der Strich trennt, was ihr euch vornehmt, vom Rest.'}` : ''}`;
      if (sig.hint !== hint) { sig.hint = hint; q('.ef-hint').innerHTML = hint; q('.ef-hint').hidden = !hint; }
      draw();

      const r = v.roti;
      const btns = CONFIDENCE.map(([n, label]) => `
        <button class="roti-b${r.mine === n ? ' on' : ''}" data-roti="${n}" role="radio" aria-checked="${r.mine === n}" ${ended ? 'disabled' : ''}>
          <b>${n}</b><span>${label}</span></button>`).join('');
      if (btns !== sig.btns) { sig.btns = btns; q('.roti-btns').innerHTML = btns; }
      const showRes = r.mine || v.isMod || ended;
      const mx = Math.max(1, ...r.dist);
      const res = !r.count ? '<p class="muted">Noch keine Stimme.</p>'
        : !showRes ? `<p class="muted">${r.count} ${r.count === 1 ? 'Stimme' : 'Stimmen'}. Ergebnis nach deiner.</p>`
        : `<div class="roti-avg"><b>${r.avg.toFixed(1).replace('.', ',')}</b><span>Ø von 5 · ${r.count} ${r.count === 1 ? 'Stimme' : 'Stimmen'}${r.avg < 3 ? '<br>Unsicher? Kurz nachfragen, was fehlt.' : ''}</span></div>
           <div class="roti-dist">${r.dist.map((c, i) => `<span><i style="--h:${Math.round((c / mx) * 100)}%"></i><em>${i + 1}</em></span>`).join('')}</div>`;
      if (res !== sig.res) { sig.res = res; q('.roti-res').innerHTML = res; }
      if (panel && openId) panel.update(itemById(v, openId), v);
    },
    destroy() {
      dlg?.close();
      if (drag?.ghost) { cancelAnimationFrame(drag.raf); drag.ghost.remove(); }
      drag = null;
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      window.removeEventListener('pointercancel', onUp);
      document.removeEventListener('selectstart', noSelect);
    },
  };
}
