// Abschluss: Actions-Rückblick, ROTI (Return on Time Invested), Export.

import { formatOf, actWords, icon } from '../formats.js';
import { nounOf } from '../flows.js';
import { esc, copyText, copyRich, download } from '../util.js';
import { toMarkdown, toHtml, toHtmlFile, toCsv, fileName } from '../export.js';
import { toast, confetti, keepNote, endedBar, actMore, keepOpen } from './common.js';

const ROTI = [
  [1, 'Hätte eine Mail sein können'],
  [2, 'Naja'],
  [3, 'Solide'],
  [4, 'Gut investiert'],
  [5, 'Würde ich Eintritt zahlen'],
];

export function closeScreen(el, ctx) {
  el.innerHTML = `
  <div class="fin">
    <header class="fin-head">
      <span class="eyebrow fin-eyebrow"></span>
      <h1 class="fin-title"></h1>
      <p class="fin-stats"></p>
      <div class="fin-open" hidden></div>
    </header>
    <div class="fin-grid">
      <section class="panel fin-acts">
        <div class="panel-head"><h2 class="fin-acts-h"></h2></div>
        <ul class="act-list"></ul>
      </section>
      <div class="fin-side">
        <section class="panel fin-roti">
          <div class="panel-head"><h2>Hat sich’s gelohnt?</h2><span class="muted">anonym</span></div>
          <div class="roti-btns" role="radiogroup" aria-label="Return on Time Invested"></div>
          <div class="roti-res"></div>
        </section>
        <section class="panel fin-export">
          <div class="panel-head"><h2>Ergebnis sichern</h2></div>
          <p class="muted fin-keep"></p>
          <div class="fin-btns">
            <button class="btn primary" data-copyhtml>${icon('copy')} Für Confluence kopieren</button>
          </div>
          <p class="fin-note">Danach in Confluence einfügen. Überschriften, Tabelle und Listen bleiben.</p>
          <details class="fin-more"><summary>Weitere Formate</summary><div class="fin-files">
            <div class="ff"><span>Markdown</span>
              <button class="btn sm" data-md>${icon('download')} Laden</button>
              <button class="btn sm" data-copymd>${icon('copy')} Kopieren</button></div>
            <div class="ff"><span>HTML-Datei</span>
              <button class="btn sm" data-html>${icon('download')} Laden</button></div>
            <div class="ff ff-csv" hidden><span>Stories (CSV)</span>
              <button class="btn sm" data-csv>${icon('download')} Laden</button></div>
          </div></details>
          <p class="fin-note ff-csv" hidden>Weiter zum Schätzen? Lad die Stories als CSV (unter „Weitere Formate“) und importier sie in einem neuen Raum in „Planen“.</p>
        </section>
      </div>
    </div>
  </div>`;

  const q = (s) => el.querySelector(s);
  const sig = {};
  let v = null, celebrated = false;

  el.addEventListener('click', async (e) => {
    const b = e.target.closest('button');
    if (!b) return;
    if (b.dataset.roti && v.phase === 'retro') ctx.send({ t: 'roti', v: +b.dataset.roti });
    else if (b.hasAttribute('data-copyhtml')) toast((await copyRich(toHtml(v), toMarkdown(v))) ? 'Kopiert. Jetzt in Confluence einfügen.' : 'Kopieren hat nicht geklappt.');
    else if (b.hasAttribute('data-md')) download(fileName(v), toMarkdown(v));
    else if (b.hasAttribute('data-html')) download(fileName(v, 'html'), toHtmlFile(v), 'text/html;charset=utf-8');
    else if (b.hasAttribute('data-csv')) download(fileName(v, 'csv'), toCsv(v), 'text/csv;charset=utf-8');
    else if (b.hasAttribute('data-copymd')) toast((await copyText(toMarkdown(v))) ? 'Markdown kopiert.' : 'Kopieren hat nicht geklappt.');
  });

  return {
    update(nv) {
      v = nv;
      const fmt = formatOf(v), words = actWords(fmt);
      el.querySelectorAll('.ff-csv').forEach((x) => { x.hidden = !fmt?.grid; });
      q('.fin-acts-h').textContent = words.ours;
      const ended = v.phase === 'ended';
      const parts = v.people.filter((p) => p.role === 'part');
      const notes = v.notes.filter((n) => n.text);
      q('.fin-eyebrow').textContent = v.archive ? 'Gespeichertes Ergebnis' : ended ? `${nounOf(v)} beendet` : `${v.stepIdx + 1}/${fmt.steps.length} · Abschluss`;
      q('.fin-title').textContent = v.archive ? 'Das kam raus.' : ended ? 'Danke fürs Mitmachen.' : 'Geschafft.';
      q('.fin-stats').textContent = `${notes.length} Zettel · ${v.actions.length} ${v.actions.length === 1 ? words.one : words.many} · ${parts.length} ${parts.length === 1 ? 'Person' : 'Leute'} · ${fmt?.name || ''}`;
      const bar = endedBar(v);
      if (sig.bar !== bar) { sig.bar = bar; q('.fin-open').innerHTML = bar; q('.fin-open').hidden = !bar; }
      const keep = keepNote(v);
      if (sig.keep !== keep) { sig.keep = keep; q('.fin-keep').textContent = keep; }
      if (!celebrated && !v.archive) { celebrated = true; setTimeout(() => confetti(q('.fin-title')), 250); }

      const acts = v.actions.length ? v.actions.map((a) => `
        <li class="act">
          <span class="a-box">${icon('check')}</span>
          <div class="a-body"><p>${esc(a.text)}</p>
            ${actMore(a)}
            <span class="a-meta">${a.owner ? `<span class="chip">${icon('user')}${esc(a.owner)}</span>` : ''}${a.due ? `<span class="chip">${icon('clock')}${esc(a.due)}</span>` : ''}</span>
          </div>
        </li>`).join('') : `<li class="empty">${words.none} Auch mal schön – oder ein Warnsignal?</li>`;
      if (acts !== sig.acts) { sig.acts = acts; keepOpen(q('.act-list'), acts); }

      const r = v.roti;
      const btns = ROTI.map(([n, label]) => `
        <button class="roti-b${r.mine === n ? ' on' : ''}" data-roti="${n}" role="radio" aria-checked="${r.mine === n}" ${ended ? 'disabled' : ''}>
          <b>${n}</b><span>${label}</span>
        </button>`).join('');
      if (btns !== sig.btns) { sig.btns = btns; q('.roti-btns').innerHTML = btns; }

      const showRes = r.mine || v.isMod || ended;
      const max = Math.max(1, ...r.dist);
      const res = !r.count ? '<p class="muted">Noch keine Bewertung.</p>'
        : !showRes ? `<p class="muted">${r.count} ${r.count === 1 ? 'Bewertung' : 'Bewertungen'}. Ergebnis nach deiner.</p>`
        : `<div class="roti-avg"><b>${r.avg.toFixed(1).replace('.', ',')}</b><span>Ø von 5 · ${r.count} ${r.count === 1 ? 'Stimme' : 'Stimmen'}</span></div>
           <div class="roti-dist">${r.dist.map((c, i) => `<span><i style="--h:${Math.round((c / max) * 100)}%"></i><em>${i + 1}</em></span>`).join('')}</div>`;
      if (res !== sig.res) { sig.res = res; q('.roti-res').innerHTML = res; }
    },
  };
}
