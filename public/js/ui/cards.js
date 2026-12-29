// Karten und Aufträge auf dem Board: die Zeile am Zettel, das Karten-Fenster und das Fenster „Auftrag“.
// Regeln und Daten stehen in cards.js und briefing.js. Hier wird nur gezeigt und gefragt.

import { icon, zoneOf, formatOf, stepOf, isFrozen, zoneIdx } from '../formats.js';
import { guessH } from '../layout.js';
import { CARD_TYPES, typeOf, statusText, STATUS, OPEN, SOURCE_MAX, sourceUrl } from '../cards.js';
import { ORDERS, orderOf, briefText, parseReturn, drift, GOAL_MAX, RULES_MAX } from '../briefing.js';
import { TEXT_MAX, STICKY_MAX, BRIEFS_MAX } from '../host.js';
import { esc, uid, field, copyText } from '../util.js';
import { toast, byline } from './common.js';
import { modal } from './estparts.js';

const plain = (t, n = 70) => { const s = String(t || '').replace(/\s+/g, ' ').trim(); return s.length > n ? `${s.slice(0, n)}…` : s; };
const readable = (v) => v.notes.filter((n) => !n.ghost && n.text);
const count = (n, one, many) => `${n} ${n === 1 ? one : many}`;

/** Zeile am Zettel: Typ, Prüfstatus, Quelle, Bezüge. Leer, wenn nichts gesetzt ist. loose: hängt an nichts Früherem (isLoose). */
export function cardMeta(n, loose) {
  if (n.ghost) return '';
  const t = typeOf(n), st = statusText(n);
  return [
    t && `<span class="cm-t">${icon(t.icon)}${esc(t.name)}</span>`,
    st && `<span class="cm-s ${esc(n.status || 'open')}">${st}</span>`,
    n.source && `<span class="cm-i" title="Quelle: ${esc(n.source)}">${icon('book')}</span>`,
    n.refs?.length && `<span class="cm-i" title="${count(n.refs.length, 'Bezug', 'Bezüge')}">${icon('link')}${n.refs.length}</span>`,
    loose && n.text && '<span class="cm-l">ohne Bezug</span>',
    n.made === 'ai' && '<span class="cm-m">mit KI</span>',
  ].filter(Boolean).join('');
}

/** Auswahlliste der lesbaren Zettel, nach Feldern gruppiert. row(n) baut den Eintrag. */
function byZone(v, list, wrap) {
  const f = formatOf(v);
  return [...f.zones, { id: null, label: 'Ohne Feld' }]
    .map((z) => ({ z, notes: list.filter((n) => (n.zone || null) === z.id) }))
    .filter((g) => g.notes.length).map((g) => wrap(g.z.label, g.notes)).join('');
}

/* ---------- Eine Karte ---------- */

export function cardDialog(ctx) {
  let dlg = null, id = null, sig = {};
  const put = (name, html) => {
    if (sig[name] === html) return;
    sig[name] = html;
    dlg.body.querySelector(`[data-part="${name}"]`).innerHTML = html;
  };

  function update(v) {
    if (!dlg) return;
    const n = v.notes.find((x) => x.id === id && !x.ghost);
    if (!n) { dlg.close(); return; }
    const f = formatOf(v), type = stepOf(v)?.type, t = typeOf(n);
    const ice = isFrozen(f, stepOf(v), n.zone);
    const can = !ice && ['write', 'discuss'].includes(type) && (n.mine || v.isMod), off = can ? '' : 'disabled';
    const order = n.brief && v.briefs.find((b) => b.id === n.brief);
    put('text', `<p>${esc(n.text) || '…'}</p>${byline(n) ? `<span class="by">${byline(n)}</span>` : ''}
      ${order ? `<small>Zurück aus dem Auftrag „${esc(plain(order.goal))}“${n.made === 'ai' ? ', mit KI entstanden' : ''}.</small>` : ''}${ice ? '<small>Das Feld ist gerade fest. Zum Ändern springt die Moderation zurück.</small>' : ''}`);
    put('type', `<h4>Was ist das?</h4><div class="cd-types">${f.cards.map((k) => `<button type="button" class="cd-type" data-type="${k}" aria-pressed="${n.type === k}" ${off}>${icon(CARD_TYPES[k].icon)}${esc(CARD_TYPES[k].name)}</button>`).join('')}</div>
      <small>${t ? esc(t.ask) : 'Ohne Typ ist es ein einfacher Zettel. Das ist in Ordnung.'}</small>`);
    const judge = type === 'discuss' && !v.isAi;
    put('status', !t?.check ? '' : `<h4>Prüfstatus</h4><div class="seg sm">${[[null, OPEN], ...Object.entries(STATUS)].map(([k, name]) => `<button type="button" data-status="${k || ''}" class="${(n.status || null) === k ? 'on' : ''}" aria-pressed="${(n.status || null) === k}" ${judge ? '' : 'disabled'}>${name}</button>`).join('')}</div>
      <small>${n.status ? `Eingeschätzt von ${esc(n.statusBy || 'jemandem')}. Ändert sich Text, Typ oder Quelle, ist die Karte wieder offen.` : judge ? 'Sprecht kurz darüber. Dann setzt es eine:r für alle.' : 'Einschätzen geht beim Besprechen.'}</small>`);
    const src = dlg.body.querySelector('[data-src]');
    if (document.activeElement !== src) src.value = n.source || '';
    src.disabled = !can;
    const url = sourceUrl(n.source);
    put('link', url ? `<a href="${esc(url.href)}" target="_blank" rel="noopener noreferrer">${esc(plain(url.text, 60))} öffnen</a>` : '');
    const refs = (n.refs || []).map((r) => v.notes.find((x) => x.id === r)).filter((x) => x && !x.ghost);
    const back = v.notes.filter((x) => !x.ghost && x.refs?.includes(n.id));
    const row = (x, del) => `<li><span>${typeOf(x) ? `<b>${esc(typeOf(x).name)}</b> ` : ''}${esc(plain(x.text))}</span>${del ? `<button type="button" class="icon-btn" data-unref="${esc(x.id)}" aria-label="Bezug entfernen">${icon('x')}</button>` : ''}</li>`;
    // Verknüpft wird auf dem Board, durch Ziehen. Hier lässt sich ein Bezug nur nachlesen und lösen. Im ersten Feld gibt es nichts Früheres.
    put('refs', !refs.length && !back.length && zoneIdx(f, n.zone) < 1 ? '' : `<h4>Bezieht sich auf</h4>${refs.length ? `<ul class="cd-refs">${refs.map((x) => row(x, can)).join('')}</ul>` : ''}
      ${refs.length ? '' : `<small>Noch auf nichts.${can ? ' Zieh auf dem Board am Loch einer Karte weiter links, bis auf diesen Zettel.' : ''}</small>`}
      ${back.length ? `<h4>Darauf beziehen sich</h4><ul class="cd-refs">${back.map((x) => row(x, false)).join('')}</ul>` : ''}`);
  }

  function open(nid) {
    dlg?.close();
    id = nid; sig = {};
    const send = (m) => ctx.send({ t: 'note:card', id: nid, ...m });
    const now = () => ctx.view().notes.find((x) => x.id === nid);
    const d = modal({ title: 'Karte', onClose: () => { saveSource(); if (dlg === d) dlg = null; } });
    dlg = d;
    d.body.innerHTML = `<div class="cd-text" data-part="text"></div><section class="cd-sec" data-part="type"></section><section class="cd-sec" data-part="status"></section>
      <div class="cd-sec"><label class="field">Quelle<input data-src ${field('quelle')} maxlength="${SOURCE_MAX}" placeholder="Woher wissen wir das? Link, Datum, Gespräch"></label><span data-part="link"></span></div>
      <section class="cd-sec" data-part="refs"></section>`;
    const src = d.body.querySelector('[data-src]');
    function saveSource() { const n = now(); if (n && !src.disabled && src.value.trim() !== (n.source || '')) send({ source: src.value }); }
    src.addEventListener('change', saveSource);
    src.addEventListener('keydown', (e) => { if (e.key === 'Enter') src.blur(); });
    d.body.addEventListener('click', (e) => {
      const b = e.target.closest('button');
      if (!b) return;
      if (b.dataset.type) send({ type: now()?.type === b.dataset.type ? null : b.dataset.type });
      else if (b.dataset.status !== undefined) ctx.send({ t: 'note:status', id: nid, s: b.dataset.status || null });
      else if (b.dataset.unref) send({ refs: (now()?.refs || []).filter((r) => r !== b.dataset.unref) });
    });
    update(ctx.view());
  }

  return { open, update, close: () => dlg?.close() };
}

/* ---------- Aufträge: hinaus und zurück ---------- */

/** place(zone, taken): freier Platz im Feld. openZones(): Felder, in die diese Person gerade schreiben darf. */
export function orderDialog(ctx, { place, openZones }) {
  let dlg = null, refresh = null;
  const discussing = (v) => v.phase === 'retro' && stepOf(v)?.type === 'discuss';
  const late = 'Das geht nur, während ihr besprecht.';

  function open() {
    dlg?.close();
    const f = formatOf(ctx.view());
    const d = modal({ title: 'Auftrag', wide: true, onClose: () => { if (dlg === d) dlg = refresh = null; } });
    dlg = d;
    let tab = 'out', id = uid(10), sent = null, result = null, waiting = null, listSig = '';
    const kinds = Object.keys(f.orders);
    let kind = kinds[0];
    // Vorschlag: das Problem und was noch offen ist. Alles andere hakt man selbst an.
    const picked = new Set(readable(ctx.view()).filter((n) => n.type === 'problem' || n.type === 'question' || (n.type === 'hypothesis' && !['supported', 'refuted'].includes(n.status))).map((n) => n.id));

    d.body.innerHTML = `
      <div class="seg" role="group" aria-label="Richtung"><button type="button" data-tab="out">Vergeben</button><button type="button" data-tab="in">Zurückbringen</button></div>
      <div class="od" data-pane="out">
        <p class="muted">Für Arbeit außerhalb des Raums: selbst, im Team oder mit einer eigenen KI. Pinnwandel verschickt nichts, du kopierst den Text.</p>
        <div class="cd-types">${kinds.map((k) => `<button type="button" class="cd-type" data-kind="${k}">${icon(ORDERS[k].icon)}${esc(ORDERS[k].name)}</button>`).join('')}</div>
        <label class="field">Ziel<input data-goal ${field('ziel')} maxlength="${GOAL_MAX}"></label>
        <fieldset class="od-cards"><legend>Karten dazu</legend><div data-list></div></fieldset>
        <label class="field"><span>Was gilt dabei? <em>freiwillig</em></span><textarea data-rules rows="2" name="search-regeln" autocomplete="off" maxlength="${RULES_MAX}" placeholder="Keine Kundendaten. Fertig bis Donnerstag."></textarea></label>
        <label class="field">Vorschau<textarea data-prev rows="9" readonly name="search-vorschau"></textarea></label>
        <p class="od-warn">${icon('eye')} Namen an den Karten sind nicht dabei. Steht im Text etwas Vertrauliches? Dann erst ändern.</p>
        <div class="modal-foot"><button type="button" class="btn primary" data-copy-order>${icon('copy')} Auftrag kopieren</button></div>
      </div>
      <div class="od" data-pane="in">
        <div data-orders></div>
        <label class="field">Rückgabe<textarea data-raw rows="6" name="search-rueckgabe" autocomplete="off" placeholder="Hier die Antwort einfügen, mit dem JSON-Block"></textarea></label>
        <div class="modal-foot left"><button type="button" class="btn" data-check>Prüfen</button></div>
        <div data-result aria-live="polite"></div>
      </div>`;
    const q = (s) => d.body.querySelector(s);
    const goal = q('[data-goal]'), rules = q('[data-rules]'), prev = q('[data-prev]'), raw = q('[data-raw]');

    const chosen = () => readable(ctx.view()).filter((n) => picked.has(n.id));
    const text = () => briefText({ id, kind, goal: goal.value, rules: rules.value, cards: chosen(), textMax: TEXT_MAX });
    /** Geändert, seit der Auftrag vermerkt wurde? Dann ist es ein neuer. */
    const formSig = () => JSON.stringify([kind, goal.value.trim(), rules.value.trim(), chosen().map((n) => [n.id, n.text])]);
    function preview() {
      if (sent && sent !== formSig()) { id = uid(10); sent = null; }
      const ready = goal.value.trim() && chosen().length;
      prev.value = ready ? text() : 'Erst ein Ziel und mindestens eine Karte.';
      q('[data-copy-order]').disabled = !ready;
    }
    function list(v) {
      const html = byZone(v, readable(v), (label, ns) => `<h5>${esc(label)}</h5>${ns.map((n) => `<label><input type="checkbox" data-pick="${esc(n.id)}" ${picked.has(n.id) ? 'checked' : ''}><span>${typeOf(n) ? `<b>${esc(typeOf(n).name)}</b> ` : ''}${esc(plain(n.text, 110))}</span></label>`).join('')}`) || '<p class="muted">Noch keine Zettel.</p>';
      if (html !== listSig) { listSig = html; q('[data-list]').innerHTML = html; }
    }
    function orders(v) {
      q('[data-orders]').innerHTML = !v.briefs.length ? '<p class="muted">Noch kein Auftrag. Fang bei „Vergeben“ an.</p>' : `<ul class="od-list">${v.briefs.map((b) => {
        const back = v.notes.filter((n) => n.brief === b.id).length, x = drift(b, v.notes);
        const moved = [x.changed && count(x.changed, 'Karte geändert', 'Karten geändert'), x.gone && count(x.gone, 'Karte gelöscht', 'Karten gelöscht')].filter(Boolean).join(', ');
        return `<li>${icon(orderOf(b.kind).icon)}<span><b>${esc(b.goal)}</b><small>${esc(orderOf(b.kind).name)}${byline(b) ? ` · ${byline(b)}` : ''} · ${back ? count(back, 'Ergebnis', 'Ergebnisse') : 'noch nichts zurück'}${moved ? ` · seitdem ${moved}` : ''}</small></span></li>`;
      }).join('')}</ul>`;
    }
    function showResult() {
      const box = q('[data-result]');
      if (!result) { box.innerHTML = ''; return; }
      if (result.error) { box.innerHTML = `<p class="od-bad">${esc(result.error)}</p>`; return; }
      const zones = openZones(), want = f.orders[result.brief.kind];
      const good = result.items.filter((i) => !i.bad).length;
      box.innerHTML = `<h4>${count(result.items.length, 'Ergebnis', 'Ergebnisse')} zu „${esc(plain(result.brief.goal))}“</h4>
        <ul class="od-items">${result.items.map((it, i) => `<li class="${it.bad ? 'bad' : ''}"><label><input type="checkbox" data-take="${i}" ${it.bad ? 'disabled' : 'checked'}>
          <span>${it.type ? `<b>${esc(CARD_TYPES[it.type].name)}</b> ` : ''}${esc(it.text || 'Ohne Text')}${it.source ? `<small>Quelle: ${esc(it.source)}</small>` : ''}${it.bad ? `<small class="od-bad">${esc(it.bad)}</small>` : ''}${it.notes.map((x) => `<small>${esc(x)}</small>`).join('')}</span></label></li>`).join('')}</ul>
        ${good ? `<label class="field">In welches Feld?<select class="pick" data-zone>${zones.map((z) => `<option value="${z.id}" ${z.id === want ? 'selected' : ''}>${esc(z.label)}</option>`).join('')}</select></label>
        <label class="od-made"><input type="checkbox" data-made checked> Mit KI entstanden</label>
        <p class="muted">Die Karten tragen deinen Namen. Lies sie, bevor du sie übernimmst.</p>
        <div class="modal-foot"><button type="button" class="btn primary" data-import></button></div>` : ''}`;
      label();
    }
    const taken = () => [...d.body.querySelectorAll('[data-take]:checked')].map((x) => result.items[+x.dataset.take]);
    function label() { const b = q('[data-import]'); if (b) { const n = taken().length; b.disabled = !n || !!waiting; b.textContent = `${count(n, 'Karte', 'Karten')} übernehmen`; } }

    function show() {
      d.body.querySelectorAll('[data-tab]').forEach((b) => { b.classList.toggle('on', b.dataset.tab === tab); b.setAttribute('aria-pressed', b.dataset.tab === tab); });
      d.body.querySelectorAll('[data-pane]').forEach((p) => { p.hidden = p.dataset.pane !== tab; });
      d.body.querySelectorAll('[data-kind]').forEach((b) => b.setAttribute('aria-pressed', b.dataset.kind === kind));
      goal.placeholder = ORDERS[kind].ph;
    }

    async function copyOrder() {
      const v = ctx.view();
      preview();
      if (!discussing(v)) return toast(late);
      if (!sent && v.briefs.length >= BRIEFS_MAX) return toast(`Mehr als ${BRIEFS_MAX} Aufträge gehen nicht.`);
      const t = prev.value;
      if (!sent) { ctx.send({ t: 'brief:add', id, kind, goal: goal.value, refs: chosen().map((n) => n.id) }); sent = formSig(); }
      if (await copyText(t)) toast('Kopiert. Das Ergebnis kommt über „Zurückbringen“ wieder herein.');
      else { prev.focus(); prev.select(); toast('Kopieren ging nicht. Der Text ist markiert, kopier ihn von Hand.'); }
    }
    function take() {
      const v = ctx.view(), items = taken(), z = zoneOf(f, q('[data-zone]').value);
      if (!discussing(v) || !z || !openZones().some((x) => x.id === z.id)) return toast(late);
      if (v.notes.length + items.length > STICKY_MAX) return toast(`Der Raum fasst ${STICKY_MAX} Zettel. Das wären zu viele.`);
      const made = q('[data-made]').checked ? 'ai' : null, put = [], ids = [];
      let seq = 0;
      for (const it of items) {
        const nid = uid(10), p = place(z, put);
        put.push({ ...p, h: guessH(it) });
        ids.push(nid);
        seq = ctx.send({ t: 'note:add', id: nid, ...p, zone: z.id, az: z.id, text: it.text, type: it.type, source: it.source, refs: it.refs, brief: result.brief.id, rid: it.rid, made });
      }
      waiting = { ids, seq };
      label();
      refresh?.(ctx.view());
    }

    refresh = (v) => {
      list(v); orders(v); preview();
      if (!waiting || !(v.ack >= waiting.seq)) return;
      const n = v.notes.filter((x) => waiting?.ids.includes(x.id)).length, all = waiting.ids.length;
      waiting = null;
      toast(n === all ? `${count(n, 'Karte', 'Karten')} übernommen.` : `${n} von ${all} Karten übernommen. Den Rest hat der Raum nicht angenommen.`);
      if (n === all) d.close(); else { result = parseReturn(raw.value, v, f, TEXT_MAX); showResult(); }
    };

    d.body.addEventListener('input', (e) => { if (e.target === goal || e.target === rules) preview(); if (e.target === raw && result) { result = null; showResult(); } });
    d.body.addEventListener('change', (e) => {
      const p = e.target.dataset.pick;
      if (p) { if (e.target.checked) picked.add(p); else picked.delete(p); preview(); }
      if (e.target.dataset.take) label();
    });
    d.body.addEventListener('click', (e) => {
      const b = e.target.closest('button');
      if (!b) return;
      if (b.dataset.tab) { tab = b.dataset.tab; show(); }
      else if (b.dataset.kind) { kind = b.dataset.kind; show(); preview(); }
      else if (b.hasAttribute('data-copy-order')) copyOrder();
      else if (b.hasAttribute('data-check')) { result = parseReturn(raw.value, ctx.view(), f, TEXT_MAX); showResult(); }
      else if (b.hasAttribute('data-import')) take();
    });
    show();
    refresh(ctx.view());
  }

  return { open, update: (v) => refresh?.(v), close: () => dlg?.close() };
}
