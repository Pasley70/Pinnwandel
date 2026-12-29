// Vorbereitung beim Planen und Ausrichten (Lobby): Methode wählen, Skala einstellen, Items laden (Jira-Export,
// Einfügen, von Hand), Definition of Ready ansehen und ersetzen. Teilnehmende sehen Methode, Regeln und die Items.

import { icon, levelDots } from '../formats.js';
import { esc, field, download } from '../util.js';
import { itemPlan } from '../breaks.js';
import { METHODS, SCALES, scalesFor, scaleOf, rangeOf, methodFor, EXTRAS, extrasOf, extraOn, WSJF_SCALES, WSJF_SCALE_ORDER, wsjfScale, scaleLabel, EPIC_TYPES, nextOf } from '../estimate.js';
import { KINDS, idsOf } from '../flows.js';
import { FIELDS, readFile, readPaste, readList, analyze, toItems } from '../importer.js';
import { SAMPLE_NAME, sampleCsv } from '../sample.js';
import { parseDor, activeDor, saveOwnDor, resetOwnDor, roomDor, dorToMd, agentDor, DOR_NAME } from '../dor.js';
import { kindSwitch, methodCards, pickMsg, showChosen, whoRenderer, inviteRenderer } from './lobby.js';
import { itemPanel, itemById, keyTag, typeBadge, matBadge, modal, wsjfPreview, short, levelsHtml } from './estparts.js';
import { rangeStrip } from './range.js';
import { toast, choice } from './common.js';
import { howButton, openAbout } from './about.js';

const TYPES = ['Story', 'Bug', 'Task', 'Spike', 'Epic', 'Feature', 'Enabler'];

export function prepScreen(el, ctx) {
  el.innerHTML = `
  <div class="lobby prep">
    <div class="lobby-main">
      <header class="lobby-head">
        <span class="eyebrow pr-eye"></span>
        <h1 class="lobby-title"></h1>
        <div class="kind-slot"></div>
        <p class="lobby-sub"></p>
      </header>
      <div class="pr-cards"></div>
      <section class="panel pr-set" hidden></section>
      <section class="panel pr-items">
        <div class="panel-head"><h2>Items <span class="cnt"></span></h2><div class="pr-acts"></div></div>
        <div class="pr-import" hidden></div>
        <div class="pr-drop" hidden></div>
        <ol class="pr-list"></ol>
        <div class="pr-foot" hidden></div>
        <div class="pr-dor" hidden></div>
      </section>
      <div class="lobby-bar pr-bar"></div>
    </div>
    <aside class="lobby-side">
      <section class="card invite" hidden></section>
      <section class="card who">
        <h3>Im Raum <span class="who-cnt"></span></h3>
        <ul class="who-list"></ul>
        <p class="who-empty" hidden>Noch leer hier. Die anderen holen sicher noch Kaffee.</p>
      </section>
    </aside>
  </div>
  <input type="file" class="pr-file" accept=".csv,.tsv,.txt,.xlsx,.xlsm,.xls,.html,.htm" hidden>
  <input type="file" class="pr-dorfile" accept=".md,.markdown,.txt,.json" hidden>`;

  const q = (s) => el.querySelector(s);
  const sig = {};
  const who = whoRenderer(q, (p) => (p.watch ? `<span class="tag">${icon('eye')} schaut zu</span>` : ''));
  const invite = inviteRenderer(q, ctx);
  const strip = rangeStrip({
    onChange: (range) => ctx.send({ t: 'e:cfg', range }),
    onTooSmall: () => toast('Mindestens drei Werte, sonst gibt’s nichts zu schätzen.'),
  });
  let v = null;
  let imp = null; // laufender Import: { name, header, body, map, off: Set(Typ), skip: Set(Zeile) }
  let dlg = null, dlgPanel = null, dlgId = null;
  let cardsOpen = false; // Karten trotz Items offen: nach „Ändern“ oder einem Wechsel der Rubrik
  let setOpen = false; // Einstellungen (Poker, Bucket) starten als eine Zeile
  let dorDlg = null, dorKeep = true; // DoR-Dialog; Häkchen „für neue Räume merken“

  /* ---------- Eingaben ---------- */

  el.addEventListener('click', (e) => {
    const b = e.target.closest('button');
    if (!b || !v) return;
    const d = b.dataset;
    if (d.roomKind) ctx.send({ t: 'kind', k: d.roomKind });
    else if (b.hasAttribute('data-cards')) { cardsOpen = true; renderCards(); q('.mcard.chosen')?.focus({ preventScroll: true }); }
    else if (d.how) openAbout(d.how);
    else if (d.method && v.isMod) { cardsOpen = false; ctx.send(pickMsg(d.method)); renderCards(); }
    else if (d.scale) ctx.send({ t: 'e:cfg', scale: d.scale });
    else if (d.wscale) ctx.send({ t: 'e:cfg', wsjfScale: d.wscale });
    else if (d.extra) ctx.send({ t: 'e:cfg', extras: { [d.extra]: !extraOn(v.est, d.extra) } });
    else if (d.timebox) ctx.send({ t: 'e:cfg', timebox: +d.timebox });
    else if (d.named) ctx.send({ t: 'e:cfg', named: d.named === '1' });
    else if (b.hasAttribute('data-setopen')) { setOpen = !setOpen; renderSet(); q('[data-setopen]')?.focus({ preventScroll: true }); }
    else if (b.hasAttribute('data-import')) q('.pr-file').click();
    else if (b.hasAttribute('data-sample')) download(SAMPLE_NAME, `\uFEFF${sampleCsv()}`, 'text/csv;charset=utf-8'); // mit BOM, sonst zeigt Excel Umlaute falsch
    else if (b.hasAttribute('data-paste')) pasteDialog();
    else if (b.hasAttribute('data-new')) editDialog(null);
    else if (d.open) openItem(d.open);
    else if (d.up || d.down) ctx.send({ t: 'e:order', id: d.up || d.down, d: d.up ? -1 : 1 });
    else if (d.del) ctx.send({ t: 'e:del', id: d.del });
    else if (b.hasAttribute('data-clear')) { if (confirm(`Alle ${v.est.items.length} Items entfernen?`)) ctx.send({ t: 'e:clear' }); }
    else if (b.hasAttribute('data-start')) ctx.send({ t: 'start', f: v.est.method });
    else if (b.hasAttribute('data-dor') && v.isMod) dorDialog();
    else if (d.impType !== undefined) { const t = d.impType; imp.off.has(t) ? imp.off.delete(t) : imp.off.add(t); renderImport(); }
    else if (b.hasAttribute('data-imp-cancel')) { imp = null; renderImport(); }
    else if (b.hasAttribute('data-imp-go')) importGo();
  });
  el.addEventListener('change', (e) => {
    const t = e.target;
    if (t.matches('[data-modvotes]')) ctx.send({ t: 'e:cfg', modVotes: t.checked });
    else if (t.matches('select[data-map]')) { imp.map[t.dataset.map] = +t.value; imp.skip.clear(); renderImport(); }
    else if (t.matches('[data-imp-row]')) { t.checked ? imp.skip.delete(+t.dataset.impRow) : imp.skip.add(+t.dataset.impRow); renderImportFoot(); }
    else if (t.matches('[data-imp-all]')) { const rows = impRows(); if (t.checked) imp.skip.clear(); else rows.forEach((r) => imp.skip.add(r.i)); renderImport(); }
  });

  q('.pr-file').addEventListener('change', async (e) => {
    const f = e.target.files?.[0];
    e.target.value = '';
    if (f) loadFile(f);
  });
  q('.pr-dorfile').addEventListener('change', async (e) => {
    const f = e.target.files?.[0];
    e.target.value = '';
    if (!f) return;
    try {
      const text = await f.text();
      const d = parseDor(text, f.name); // wirft bei Unsinn
      ctx.send({ t: 'e:dorset', dor: { ...d, source: `Eigene (${short(f.name, 30)})` } });
      let kept = true;
      if (dorKeep) try { saveOwnDor(text, f.name); } catch { kept = false; }
      toast(`DoR übernommen: ${d.sets.story.length} Story- und ${d.sets.epic.length} Epic-Kriterien.${kept ? '' : ' Merken ging nicht, sie gilt nur für diesen Raum.'}`);
      drawDor();
    } catch (err) { toast(err.message || 'Die Datei ließ sich nicht lesen.'); }
  });

  // Ziehen & Ablegen auf die Item-Fläche
  const items = q('.pr-items');
  items.addEventListener('dragover', (e) => { if (!v?.isMod) return; e.preventDefault(); items.classList.add('dropping'); });
  items.addEventListener('dragleave', (e) => { if (!items.contains(e.relatedTarget)) items.classList.remove('dropping'); });
  items.addEventListener('drop', (e) => {
    items.classList.remove('dropping');
    if (!v?.isMod) return;
    e.preventDefault();
    const f = e.dataTransfer?.files?.[0];
    if (f) loadFile(f);
  });

  /* ---------- Import ---------- */

  async function loadFile(f) {
    try {
      const rows = await readFile(f);
      if (!rows.length) throw new Error('Die Datei ist leer.');
      startImport(f.name, rows);
    } catch (err) { toast(err.message || 'Die Datei ließ sich nicht lesen.'); }
  }

  function startImport(name, rows) {
    const a = analyze(rows);
    imp = { name, ...a, off: new Set(), skip: new Set() };
    // Unteraufgaben schätzt man selten – erst mal ausblenden
    for (const t of new Set(impAll().map((r) => r.x.type))) if (/sub|unteraufgabe/i.test(t)) imp.off.add(t);
    renderImport();
    q('.pr-import').scrollIntoView({ block: 'nearest', behavior: 'smooth' });
  }

  const impAll = () => toItems(imp.body, imp.map).map((x, i) => ({ x, i }));
  const impRows = () => impAll().filter((r) => !imp.off.has(r.x.type));
  const impChosen = () => impRows().filter((r) => !imp.skip.has(r.i));

  function renderImport() {
    const box = q('.pr-import');
    box.hidden = !imp;
    if (!imp) { box.innerHTML = ''; return; }
    const all = impAll();
    const types = {};
    all.forEach((r) => { const t = r.x.type || 'Ohne Typ'; types[t] = (types[t] || 0) + 1; });
    const rows = impRows();
    const opt = (sel) => `<option value="-1">– nicht –</option>${imp.header.map((h, i) => `<option value="${i}" ${sel === i ? 'selected' : ''}>${esc(short(h, 40))}</option>`).join('')}`;
    box.innerHTML = `
      <div class="imp-head"><span>${icon('file')} <b>${esc(imp.name)}</b> · ${all.length} ${all.length === 1 ? 'Zeile' : 'Zeilen'} mit Titel</span>
        <button class="btn ghost sm" data-imp-cancel>Abbrechen</button></div>
      <details class="imp-map"${imp.map.title < 0 ? ' open' : ''}><summary>Spalten-Zuordnung ${FIELDS.filter((f) => imp.map[f.id] >= 0).length}/${FIELDS.length} erkannt</summary>
        <div class="imp-grid">${FIELDS.map((f) => `<label><span>${esc(f.label)}${f.need ? ' *' : ''}</span><select data-map="${esc(f.id)}">${opt(imp.map[f.id])}</select></label>`).join('')}</div></details>
      ${Object.keys(types).length > 1 ? `<div class="imp-types"><span class="muted">Typen:</span>${Object.entries(types).map(([t, n]) => `<button class="tchip${imp.off.has(t === 'Ohne Typ' ? '' : t) ? '' : ' on'}" data-imp-type="${esc(t === 'Ohne Typ' ? '' : t)}">${esc(t)} <b>${n}</b></button>`).join('')}</div>` : ''}
      <div class="imp-rows"><table><thead><tr><th><input type="checkbox" data-imp-all ${rows.every((r) => !imp.skip.has(r.i)) ? 'checked' : ''} aria-label="Alle"></th><th>Key</th><th>Titel</th><th>Typ</th><th>SP</th></tr></thead>
        <tbody>${rows.slice(0, 300).map((r) => `<tr><td><input type="checkbox" data-imp-row="${r.i}" ${imp.skip.has(r.i) ? '' : 'checked'}></td><td class="mono">${esc(r.x.key)}</td><td>${esc(short(r.x.title, 120))}${r.x.desc ? ` <span class="muted" title="Beschreibung vorhanden">${icon('note')}</span>` : ''}</td><td>${esc(r.x.type)}</td><td>${esc(r.x.sp)}</td></tr>`).join('')}</tbody></table>
        ${rows.length > 300 ? `<p class="muted">… und ${rows.length - 300} weitere.</p>` : ''}</div>
      <div class="imp-foot"></div>`;
    renderImportFoot();
  }
  function renderImportFoot() {
    const n = impChosen().length;
    const room = 150 - v.est.items.length;
    q('.imp-foot').innerHTML = `<span class="muted">${n > room ? `Platz für ${room} – es werden die ersten ${room} übernommen.` : 'Beschreibung und Akzeptanzkriterien kommen mit, wenn zugeordnet.'}</span><span class="grow"></span>
      <button class="btn primary" data-imp-go ${n ? '' : 'disabled'}>${icon('check')} ${n} ${n === 1 ? 'Item' : 'Items'} übernehmen</button>`;
  }
  function importGo() {
    const list = impChosen().map((r) => r.x);
    if (!list.length) return;
    // In Häppchen senden: eine Nachricht bleibt so klein genug fürs Netz.
    for (let i = 0; i < list.length; i += 25) ctx.send({ t: 'e:add', items: list.slice(i, i + 25) });
    toast(`${Math.min(list.length, 150 - v.est.items.length)} Items übernommen.`);
    imp = null;
    renderImport();
  }

  function pasteDialog() {
    const m = modal({ title: 'Items einfügen' });
    m.body.innerHTML = `
      <p class="muted">Aus Jira oder Excel kopierte Zeilen (mit Kopfzeile) – oder eine einfache Liste, ein Item pro Zeile: <code>ABC-12 Login per SSO</code></p>
      <textarea class="paste-ta" ${field('list')} rows="10" placeholder="ABC-12 Login per SSO&#10;ABC-13 Passwort zurücksetzen&#10;Export als PDF"></textarea>
      <div class="modal-foot"><button class="btn ghost" data-close>Abbrechen</button><button class="btn primary" data-go>Weiter ${icon('arrow')}</button></div>`;
    const ta = m.body.querySelector('textarea');
    ta.focus();
    m.body.querySelector('[data-close]').onclick = m.close;
    m.body.querySelector('[data-go]').onclick = () => {
      const t = ta.value;
      const table = readPaste(t);
      if (table && table.length > 1) { m.close(); startImport('Eingefügt', table); return; }
      const list = readList(t);
      if (!list.length) return ta.focus();
      for (let i = 0; i < list.length; i += 25) ctx.send({ t: 'e:add', items: list.slice(i, i + 25) });
      toast(`${list.length} ${list.length === 1 ? 'Item' : 'Items'} übernommen.`);
      m.close();
    };
  }

  function editDialog(it) {
    const m = modal({ title: it ? 'Item bearbeiten' : 'Item hinzufügen', wide: true });
    m.body.innerHTML = `
      <form class="edit-form" autocomplete="off">
        <div class="edit-row"><label class="field"><span>Key <em>optional</em></span><input ${field('key')} maxlength="40" placeholder="ABC-123" value="${esc(it?.key || '')}"></label>
          <label class="field"><span>Typ</span><select class="pick"></select><input ${field('type')} maxlength="30" placeholder="Typ" hidden></label></div>
        <label class="field"><span>Titel</span><input ${field('title')} required maxlength="200" value="${esc(it?.title || '')}"></label>
        <label class="field"><span>Beschreibung</span><textarea ${field('desc')} rows="5" maxlength="3000">${esc(it?.desc || '')}</textarea></label>
        <label class="field"><span>Akzeptanzkriterien</span><textarea ${field('ac')} rows="4" maxlength="2000">${esc(it?.ac || '')}</textarea></label>
        <div class="modal-foot"><button type="button" class="btn ghost" data-close>Abbrechen</button><button class="btn primary" type="submit">${it ? 'Speichern' : `${icon('plus')} Hinzufügen`}</button></div>
      </form>`;
    const f = m.body.querySelector('form');
    const type = choice(f.querySelector('.pick'), f.type, { other: 'Anderer Typ …' });
    type.set(TYPES, it?.type || 'Story');
    f.title.focus();
    m.body.querySelector('[data-close]').onclick = m.close;
    f.addEventListener('submit', (e) => {
      e.preventDefault();
      const x = { key: f.key.value, type: type.value || 'Story', title: f.title.value, desc: f.desc.value, ac: f.ac.value };
      if (!x.title.trim()) return f.title.focus();
      if (it) ctx.send({ t: 'e:edit', id: it.id, ...x, kind: EPIC_TYPES.test(x.type) ? 'epic' : 'story' });
      else ctx.send({ t: 'e:add', items: [x] });
      m.close();
      if (it) openItem(it.id);
    });
  }

  function openItem(id) {
    dlgId = id;
    ctx.send({ t: 'e:peek', id });
    dlgPanel = itemPanel(ctx, { canDor: (vv) => vv.isMod });
    dlg = modal({ title: 'Item', wide: true, onClose: () => { ctx.send({ t: 'e:peek', id: null }); dlg = null; dlgPanel = null; dlgId = null; } });
    if (v.isMod) {
      dlg.tools.innerHTML = `<button class="btn sm" data-edit>${icon('edit')} Bearbeiten</button>`;
      dlg.tools.querySelector('[data-edit]').onclick = () => { const it = itemById(v, id); dlg.close(); editDialog(it); };
    }
    dlg.body.appendChild(dlgPanel.el);
    dlgPanel.update(itemById(v, id), v);
  }

  /** Definition of Ready: ansehen, als Vorlage laden, durch eine eigene ersetzen, zurücksetzen. Nur Moderation. */
  function dorDialog() {
    dorDlg = modal({ title: DOR_NAME, wide: true, onClose: () => { dorDlg = null; sig.dorDlg = null; } });
    dorDlg.body.addEventListener('click', async (e) => {
      const b = e.target.closest('button');
      if (!b) return;
      if (b.hasAttribute('data-dl')) download('dor.md', dorToMd(v.est.dor));
      else if (b.hasAttribute('data-up')) q('.pr-dorfile').click();
      else if (b.hasAttribute('data-agent')) { ctx.send({ t: 'e:dorset', dor: roomDor(agentDor()) }); toast('Vorlage für Agenten gilt jetzt in diesem Raum.'); drawDor(); }
      else if (b.hasAttribute('data-back')) { ctx.send({ t: 'e:dorset', dor: roomDor() }); toast(`Wieder: ${activeDor().source}.`); drawDor(); }
      else if (b.hasAttribute('data-reset')) {
        ctx.send({ t: 'e:dorset', dor: roomDor(await resetOwnDor()) });
        toast('Die Standard-Vorlage gilt wieder, hier und für neue Räume.');
        drawDor();
      }
    });
    dorDlg.body.addEventListener('change', (e) => { if (e.target.matches('[data-keep]')) dorKeep = e.target.checked; });
    drawDor();
  }

  function drawDor() {
    if (!dorDlg) return;
    const d = v.est.dor;
    const own = activeDor().own || /^Eigene/.test(d.source || '');
    const agent = d.source === 'Vorlage für Agenten';
    const list = (arr) => `<ol class="dor-view">${arr.map((c) => `<li><span>${esc(c.text)}${c.must ? ' <em class="must">Pflicht</em>' : ''}</span>${c.hint ? `<small>${esc(c.hint)}</small>` : ''}</li>`).join('')}</ol>`;
    const html = `
      <p class="dor-active">${icon('clipboard')} <span>In diesem Raum gilt: <b>${esc(d.source || '')}</b></span></p>
      <div class="dor-cols"><section><h4>Story</h4>${list(d.sets.story)}</section><section><h4>Epic · Feature · Enabler</h4>${list(d.sets.epic)}</section></div>
      <p class="muted">Bereit heißt: alle Pflicht-Kriterien erfüllt und mindestens 80 % insgesamt. „Trifft nicht zu“ zählt nicht mit.</p>
      <div class="dor-own">
        <div class="modal-foot left">
          <button class="btn sm primary" data-up>${icon('upload')} Eigene hochladen</button>
          <button class="btn sm" data-dl>${icon('download')} Als Vorlage laden (.md)</button>
          ${agent ? `<button class="btn sm ghost" data-back>${icon('reset')} Zurück zu: ${esc(activeDor().source)}</button>`
            : `<button class="btn sm" data-agent title="Was ein Agent je Item braucht. Gilt nur für diesen Raum. Passt zur Übergabe.">${icon('hand')} Vorlage für Agenten</button>`}
          ${own && !agent ? `<button class="btn sm ghost" data-reset>${icon('reset')} Zurück zur Standard-Vorlage</button>` : ''}
        </div>
        <label class="set-check"><input type="checkbox" data-keep ${dorKeep ? 'checked' : ''}> <span>Hochgeladene für neue Räume merken <span class="set-h">– nur in diesem Browser</span></span></label>
      </div>
      <details class="howto"><summary>Eigene DoR schreiben</summary>
        <ol>
          <li>Vorlage laden und anpassen. Eine Zeile pro Kriterium, als Liste: <code>- [ ] Akzeptanzkriterien sind testbar. (Pflicht)</code></li>
          <li><code>## Story</code> und <code>## Epic</code> trennen die beiden Listen. Text nach „ – “ ist ein Hilfetext.</li>
          <li>Für alle im Team: Als <code>dor.md</code> neben <code>index.html</code> auf den Server legen (Admin). Eine eigene hat Vorrang.</li>
        </ol></details>`;
    if (sig.dorDlg === html) return;
    sig.dorDlg = html;
    dorDlg.setTitle(d.name);
    dorDlg.body.innerHTML = html;
  }

  /* ---------- Zeichnen ---------- */

  function renderCards(back = false) {
    const e = v.est;
    let html, fold = false;
    if (v.isMod) {
      // Nur die Methoden der Rubrik. Was noch folgt (soon), steht gestrichelt dahinter.
      const ids = idsOf(v.kind);
      // Liegen Items bereit, zählt die Methode nur noch als Zeile. „Ändern“ holt die Karten zurück.
      fold = !!e.items.length && !cardsOpen;
      const m = METHODS[e.method];
      html = fold ? `<div class="panel-head"><h2>${esc(m.name)}</h2><span class="muted set-sum">${levelDots(m)} · ${esc(m.scope)} · ${esc(m.pace)}</span>${howButton(e.method)}${v.practice ? '' : '<button class="btn sm" data-cards aria-expanded="false">Ändern</button>'}</div>`
        : methodCards(ids, { on: e.method, off: (id) => !!v.practice && v.practice.flow !== id, soon: v.practice ? [] : KINDS[v.kind].soon }); // Proberaum: nur die geübte Methode
    } else {
      const m = methodFor(e);
      html = `<div class="card msolo">
        <div class="ms-art">${m.art}</div>
        <div class="ms-body"><span class="eyebrow">${levelDots(m)} · ${esc(m.scope)} · ${esc(m.pace)}</span>
          <h2>${esc(m.name)}${m.also ? ` <small>· ${esc(m.alias)}</small>` : ''}</h2>
          <p>${esc(m.about)}</p>
          <ol class="rules-list">${m.rules.map((r) => `<li>${esc(r)}</li>`).join('')}</ol>
          ${m.cards ? `<h5 class="lv-h">Die Karten</h5>${levelsHtml(m.id)}` : ''}</div></div>`;
    }
    if (sig.cards !== html) {
      sig.cards = html;
      const box = q('.pr-cards');
      const had = box.contains(document.activeElement);
      box.classList.toggle('mcards', !fold);
      box.classList.toggle('panel', fold);
      box.classList.toggle('m-line', fold);
      box.classList.toggle('solo', !v.isMod);
      if (!sig.intro && back) { sig.intro = true; setTimeout(() => showChosen(box)); } // von einer Methode auf dem Board zurück
      if (!sig.intro && v.isMod) { sig.intro = true; box.classList.add('intro'); setTimeout(() => box.classList.remove('intro'), 1200); }
      box.innerHTML = html;
      if (had) box.querySelector('[data-cards], .mcard.chosen')?.focus({ preventScroll: true });
    }
  }

  function renderSet() {
    const box = q('.pr-set');
    box.hidden = !v.isMod;
    if (!v.isMod) return;
    const e = v.est, m = e.method;
    const sc = scaleOf(e);
    const graded = !!METHODS[m].cards; // Übergabe, Wert-Check: Stufen mit Namen statt Skala
    const folds = ['poker', 'bucket'].includes(m) || graded; // WSJF, Matrix und Reife-Check haben höchstens eine Einstellung
    const cards = m === 'poker' || graded; // Karten auf der Hand: Aufdecken, Timebox, Pause
    const toggle = folds ? `<button class="btn sm" data-setopen aria-expanded="${setOpen}">${setOpen ? 'Einklappen' : 'Anpassen'}</button>` : `<span class="muted">${esc(METHODS[m].name)}</span>`;
    box.classList.toggle('folded', folds && !setOpen);
    if (folds && !setOpen) {
      // Sonderkarten und „schätzt mit“ stehen nur da, wenn sie vom Üblichen abweichen.
      const off = extrasOf(e).filter((k) => !extraOn(e, k)).map((k) => EXTRAS[k].v);
      const sum = [scaleLabel(e), ...(cards ? [e.named ? 'mit Namen' : 'anonym', `${e.timebox} min pro Item`] : []),
        off.length ? `ohne ${off.join(' ')}` : '', e.modVotes ? (graded ? 'du stufst mit ein' : 'du schätzt mit') : ''].filter(Boolean).join(' · ');
      const line = `<div class="panel-head"><h2>Einstellungen</h2><span class="muted set-sum">${esc(sum)}</span>${toggle}</div>`;
      if (sig.set !== line) { sig.set = line; box.innerHTML = line; }
      return;
    }
    const seg = (items, cur, attr) => `<span class="seg">${items.map(([val, label]) => `<button data-${attr}="${val}" class="${String(cur) === String(val) ? 'on' : ''}">${label}</button>`).join('')}</span>`;
    const scaleRows = ['poker', 'bucket'].includes(m) ? `
      <div class="set-row"><span class="set-l">Skala</span>${seg(scalesFor(m).map((id) => [id, SCALES[id].short]), sc.id, 'scale')}</div>
      ${sc.info ? `<p class="set-info">${icon('cards')} ${esc(sc.info)}</p>` : ''}
      ${sc.fixed ? `<div class="set-row"><span class="set-l">Karten</span><span class="mini-deck lv">${sc.values.map((x) => `<i>${esc(x)}<small>${esc(sc.names?.[x] || '')}</small></i>`).join('')}</span></div>`
        : '<div class="set-row"><span class="set-l">Bereich</span><span class="rg-slot"></span></div>'}
      <div class="set-row"><span class="set-l">Sonderkarten</span>${extraChips()}</div>` : '';
    const levelRows = graded ? `
      <div class="set-row"><span class="set-l">${esc(METHODS[m].cardsLabel)}</span><span class="mini-deck lv">${METHODS[m].cards.map((l) => `<i title="${esc(l.long)}${nextOf(m, l.v) ? ` → ${esc(nextOf(m, l.v).name)}` : ''}">${l.v}<small>${esc(l.name)}</small></i>`).join('')}</span></div>
      <div class="set-row"><span class="set-l">Sonderkarten</span>${extraChips()}</div>` : '';
    const ws = wsjfScale(e);
    const dimRows = METHODS[m].dims ? `
      <div class="set-row"><span class="set-l">Skala</span>${METHODS[m].dimScale ? '' : seg(WSJF_SCALE_ORDER.map((id) => [id, WSJF_SCALES[id].name]), ws.id, 'wscale')}${wsjfPreview(e)}</div>` : '';
    const pokerRows = cards ? `
      <div class="set-row"><span class="set-l">Aufdecken</span>${seg([['1', 'Mit Namen'], ['0', 'Anonym']], e.named ? '1' : '0', 'named')}
        <span class="set-h">${e.named ? 'Ausreißer sind sichtbar und erklären.' : 'Nur die Werte. Wer will, erklärt.'}</span></div>` : '';
    const tbRows = ['poker', 'dor'].includes(m) || graded ? `
      <div class="set-row"><span class="set-l">Timebox</span>${seg([2, 3, 5, 8].map((n) => [n, `${n} min`]), e.timebox, 'timebox')}<span class="set-h">pro Item</span></div>` : '';
    const modRow = folds ? `
      <div class="set-row"><span class="set-l">Moderation</span><label class="set-check"><input type="checkbox" data-modvotes ${e.modVotes ? 'checked' : ''}> ${graded ? 'stuft mit ein' : 'schätzt mit'} <span class="set-h">– nur, wenn du selbst mitbaust</span></label></div>` : '';
    const info = METHODS[m].dims ? `<p class="set-info">${icon('scale')} ${esc(METHODS[m].dimInfo || ws.info)}</p>`
      : m === 'dor' ? `<p class="set-info">${icon('clipboard')} Geprüft wird gegen <b>${esc(e.dor.name)}</b> (${esc(e.dor.source || '')}). <button class="link" data-dor>Ansehen oder ersetzen</button></p>` : '';
    const html = `<div class="panel-head"><h2>Einstellungen</h2>${toggle}</div>${dimRows}${info}${scaleRows}${levelRows}${pokerRows}${tbRows}${modRow}`;
    if (sig.set !== html) { sig.set = html; box.innerHTML = html; box.querySelector('.rg-slot')?.append(strip.el); }
    if (!sc.fixed) strip.update(sc.values, rangeOf(e));
  }

  /** Sonderkarten der gewählten Methode zum An- und Abschalten. */
  function extraChips() {
    const e = v.est;
    return `<span class="tchips">${extrasOf(e).map((k) => { const x = EXTRAS[k], on = extraOn(e, k); return `<button class="tchip${on ? ' on' : ''}" data-extra="${k}" title="${esc(x.long)}" aria-pressed="${on}"><b>${x.v}</b> ${esc(x.label)}</button>`; }).join('')}</span>`;
  }

  function renderItems() {
    const e = v.est;
    q('.cnt').textContent = e.items.length ? `· ${e.items.length}` : '';
    const acts = v.isMod ? `<button class="btn sm primary" data-import>${icon('upload')} Jira-Export laden</button><button class="btn sm" data-paste>${icon('copy')} Einfügen</button><button class="btn sm" data-new>${icon('plus')} Item</button>` : '';
    if (sig.acts !== acts) { sig.acts = acts; q('.pr-acts').innerHTML = acts; }

    const drop = q('.pr-drop');
    drop.hidden = !!e.items.length || !!imp;
    const dropHtml = v.isMod
      ? `<button class="drop-zone" data-import>${icon('upload')}<b>Jira-Export hierher ziehen</b><span>CSV, Excel (.xlsx) oder Jira-„Excel“ (.xls) – oder klicken.</span></button>
         <details class="howto"><summary>So exportierst du aus Jira</summary><ol>
           <li>Filter oder Board-Backlog öffnen (z. B. <code>sprint in openSprints() OR status = "Ready for Refinement"</code>).</li>
           <li>Oben rechts <b>Exportieren</b> → <b>CSV (alle Felder)</b> oder <b>Excel</b>.</li>
           <li>Datei hier ablegen. Titel, Key, Typ, Beschreibung, Akzeptanzkriterien und Story Points werden erkannt.</li>
           <li>Nichts verlässt diesen Browser. Jira wird nicht verändert.</li></ol></details>
         <p class="pr-sample"><button class="link" data-sample>Beispiel-Export herunterladen (CSV)</button></p>`
      : '<p class="muted pr-wait">Die Moderation lädt gleich die Items. Danach kannst du sie hier schon lesen.</p>';
    if (sig.drop !== dropHtml) { sig.drop = dropHtml; drop.innerHTML = dropHtml; }

    const list = e.items.map((it, i) => `
      <li class="pr-it">
        <span class="pr-n">${i + 1}</span>
        <button class="pr-open" data-open="${esc(it.id)}"><span class="pr-k">${typeBadge(it)}${keyTag(it)}</span><span class="pr-t">${esc(it.title)}</span></button>
        <span class="pr-meta">${it.sp ? `<span class="chip sm" title="Story Points laut Jira">Jira · ${esc(it.sp)}</span>` : ''}${it.notes.length ? `<span class="chip sm">${icon('note')} ${it.notes.length}</span>` : ''}${matBadge(it, e.dor, true)}</span>
        ${v.isMod ? `<span class="pr-tools"><button data-up="${esc(it.id)}" title="Nach oben" aria-label="Nach oben" ${i === 0 ? 'disabled' : ''}>${icon('up')}</button><button data-down="${esc(it.id)}" title="Nach unten" aria-label="Nach unten" ${i === e.items.length - 1 ? 'disabled' : ''}>${icon('down')}</button><button data-del="${esc(it.id)}" title="Entfernen" aria-label="Entfernen">${icon('x')}</button></span>` : ''}
      </li>`).join('');
    if (sig.list !== list) { sig.list = list; q('.pr-list').innerHTML = list; }
    const foot = q('.pr-foot');
    foot.hidden = !v.isMod || !e.items.length;
    const fh = `<span class="muted">${icon('lock')} Items liegen nur in diesem Raum. Höchstens 150.</span><span class="grow"></span><button class="link" data-clear>Alle entfernen</button>`;
    if (sig.foot !== fh) { sig.foot = fh; foot.innerHTML = fh; }
  }

  /** Zeile unter den Items, nur für die Moderation. Teilnehmende sehen die Kriterien am Item (Reiter „Reife“). */
  function renderDor() {
    const box = q('.pr-dor');
    box.hidden = !v.isMod || !!v.practice; // Eine hochgeladene DoR bliebe im Browser – der Proberaum speichert nichts.
    if (box.hidden) return;
    const d = v.est.dor;
    const html = `${icon('clipboard')}<span class="pd-t"><b>${DOR_NAME}</b>
      <small>${d.name !== DOR_NAME ? `${esc(d.name)} · ` : ''}${esc(d.source || '')} · ${d.sets.story.length} Story- und ${d.sets.epic.length} Epic-Kriterien</small></span>
      <button class="btn sm" data-dor>${icon('eye')} Ansehen oder ersetzen</button>`;
    if (sig.dor !== html) { sig.dor = html; box.innerHTML = html; }
  }

  function renderBar() {
    const e = v.est, m = METHODS[e.method], n = e.items.length;
    let html;
    if (v.isMod) {
      const epics = e.items.filter((i) => i.kind === 'epic').length;
      const warn = !n ? 'Erst Items laden.'
        : m.id === 'wsjf' && epics < n / 2 ? 'Tipp: WSJF ist für Epics und Features gedacht.'
        : m.id === 'bucket' && n < 10 ? 'Tipp: Bei wenigen Items ist Planning Poker oft besser.'
        : m.id === 'poker' && n > 25 ? 'Tipp: Viele Items? Das Bucket System ist schneller.' : '';
      const plan = itemPlan(m, e);
      html = `<span class="bar-msg"><b>${esc(m.name)}</b>&nbsp;· ${n} ${n === 1 ? 'Item' : 'Items'}${plan?.breaks ? ` · ≈ ${plan.min} min mit ${plan.breaks === 1 ? '1 Pause' : `${plan.breaks} Pausen`}` : ''}</span>
        ${warn ? `<span class="bar-msg muted pr-warn">${esc(warn)}</span>` : ''}<span class="grow"></span>
        <button class="btn primary" data-start ${n ? '' : 'disabled'}>${esc(m.name)} starten ${icon('arrow')}</button>`;
    } else {
      html = `<span class="bar-msg">${icon('clock')} Die Moderation bereitet vor. Lies gern schon die Items.</span>`;
    }
    q('.pr-bar').classList.toggle('stick', v.isMod); // Der Startknopf bleibt sichtbar, egal wie lang die Liste ist
    if (sig.bar !== html) { sig.bar = html; q('.pr-bar').innerHTML = html; }
  }

  return {
    update(nv, prev) {
      v = nv;
      if (prev && prev.kind !== v.kind) cardsOpen = true; // Neue Rubrik: Die Methode ist noch nicht gewählt
      const ho = !!METHODS[v.est.method]?.cards; // Übergabe, Wert-Check: Es wird eingestuft, nicht geschätzt
      const sw = v.isMod && !v.practice; // Mit Umschalter steht die Rubrik schon dort
      q('.pr-eye').textContent = sw ? 'Vorbereitung' : v.isMod ? `Vorbereitung · ${KINDS[v.kind].name}` : `Lobby · Gleich wird ${ho ? 'eingestuft' : 'geschätzt'}`;
      q('.lobby-title').textContent = v.title;
      q('.lobby-sub').textContent = v.isMod
        ? (v.practice ? 'Die Items liegen bereit. Dann los.' : 'Methode wählen, Items laden, Code teilen. Dann los.')
        : `Gleich ${ho ? 'stufen wir gemeinsam ein' : 'schätzen wir gemeinsam'}. Kurz die Regeln lesen.`;
      const ks = sw ? kindSwitch(v.kind) : '';
      if (sig.ks !== ks) { sig.ks = ks; q('.kind-slot').innerHTML = ks; }
      renderCards(prev?.kind === v.kind && !!prev.pick);
      renderSet();
      renderItems();
      renderDor();
      renderBar();
      who(v);
      invite(v);
      if (imp) q('.imp-foot') && renderImportFoot();
      drawDor();
      if (dlgPanel && dlgId) { const it = itemById(v, dlgId); if (it) dlgPanel.update(it, v); else dlg?.close(); }
    },
    destroy() { dlg?.close(); dorDlg?.close(); },
  };
}
