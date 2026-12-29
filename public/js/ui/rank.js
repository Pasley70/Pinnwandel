// Rangfolge aus den Spalten einer Methode: WSJF (Cost of Delay ÷ Jobgröße) oder Matrix (Nutzen ÷ Aufwand). Höchster Wert zuerst.
// Mit view = 'matrix' steht das Bild über der Tabelle. Die Moderation kann Werte nachjustieren.

import { icon } from '../formats.js';
import { esc } from '../util.js';
import { METHODS, dimOf, wsjfScale, wsjfLabel, rankingOf } from '../estimate.js';
import { matrixHtml } from './matrix.js';
import { itemPanel, itemById, keyTag, typeBadge, typeName, modal } from './estparts.js';

const fmt = (n) => (n === null || n === undefined ? '–' : String(n).replace('.', ','));

export function rankScreen(el, ctx) {
  el.innerHTML = `
  <div class="rk">
    <header class="acts-head">
      <span class="eyebrow rk-step"></span>
      <h1></h1>
      <p class="rk-formula"><span class="rk-name"></span> = <span class="frac"></span><em class="rk-first"></em><em class="rk-key"></em></p>
      <p class="rk-note"></p>
    </header>
    <section class="panel rk-matrix" hidden></section>
    <section class="panel rk-panel"><div class="rk-wrap"><table class="rk-table"></table></div></section>
  </div>`;
  const q = (s) => el.querySelector(s);
  let v = null, sig = '', mxSig = '', dlg = null, panel = null, openId = null;

  el.addEventListener('click', (e) => {
    const b = e.target.closest('[data-open]');
    if (!b) return;
    openId = b.dataset.open;
    ctx.send({ t: 'e:peek', id: openId });
    panel = itemPanel(ctx, { canDor: (vv) => vv.isMod || vv.phase === 'retro' });
    dlg = modal({ title: 'Item', wide: true, onClose: () => { ctx.send({ t: 'e:peek', id: null }); dlg = null; panel = null; openId = null; } });
    dlg.body.appendChild(panel.el);
    panel.update(itemById(v, openId), v);
  });
  el.addEventListener('change', (e) => {
    const s = e.target.closest('select[data-w]');
    if (!s) return;
    const [id, dim] = s.dataset.w.split('|');
    ctx.send({ t: 'e:wsjf', id, dim, v: s.value || null });
  });

  return {
    update(nv) {
      v = nv;
      const m = METHODS[v.formatId];
      q('.rk-step').textContent = `${v.stepIdx + 1}/${m.steps.length} · ${m.steps[v.stepIdx]?.title || 'Rangfolge'}`;
      const st = m.steps[v.stepIdx], sc = wsjfScale(v.est);
      const top = m.dims.filter((d) => d.top), size = m.dims.find((d) => !d.top), sum = m.score.sum;
      q('h1').textContent = st?.title || 'Rangfolge';
      q('.rk-name').textContent = sum ? m.score.name : 'Rang';
      q('.rk-first').textContent = sum ? 'Höchster Wert zuerst.' : 'Bestes Verhältnis zuerst.';
      const names = top.map((d) => d.name).join(' + ');
      q('.frac').innerHTML = `<b>${sum ? `${esc(sum)} <i>(${esc(names)})</i>` : esc(names)}</b><b>${esc(size.name)}</b>`;
      const rows = rankingOf(v.est.items, m.id);
      const max = Math.max(1, ...rows.map((r) => r.score || 0));
      const edit = v.isMod && v.phase === 'retro';
      const lab = (x) => wsjfLabel(v.est, x);
      // Einfache Skala: Umrechnung einmal bei der Formel zeigen, damit die Rechnung nachvollziehbar bleibt.
      q('.rk-key').textContent = sc.labels ? sc.values.map((x) => `${lab(x)} = ${x}`).join(' · ') : '';
      q('.rk-note').textContent = sum ? `Der ${sum} ist die Summe der drei Werte davor.${edit ? ' Er rechnet mit, wenn du einen davon änderst.' : ''}`
        : edit ? 'Werte änderst du in der Tabelle. Bild und Rang rechnen mit.' : '';
      const mixed = new Set(rows.map((r) => typeName(r.it))).size > 1; // Typ nur, wenn die Liste gemischt ist (wie im Abschluss)
      const sumText = (r) => (r.top === null ? 'Es fehlt noch ein Wert' : `${top.map((d) => `${d.name} ${r.it.wsjf[d.id]}`).join(' + ')} = ${fmt(r.top)}`);
      const th = (d) => `<th title="${esc(d.q)}">${esc(d.head || d.name)}</th>`;
      const cell = (it, d) => edit
        ? `<select data-w="${esc(it.id)}|${d}" aria-label="${esc(dimOf(d).name)}"><option value="">–</option>${sc.values.map((x) => `<option value="${x}" ${it.wsjf[d] === x ? 'selected' : ''}>${esc(lab(x))}</option>`).join('')}</select>`
        : `<span class="rk-v">${it.wsjf[d] === null ? '–' : esc(lab(it.wsjf[d]))}</span>`;
      const html = `
        <thead><tr><th>#</th><th>Item</th>${top.map(th).join('')}${sum ? `<th class="cod" title="${esc(names)}">${esc(sum.replace(' ', '\u00A0'))}</th>` : ''}${th(size)}<th class="ws">${esc(m.score.name)}</th></tr></thead>
        <tbody>${rows.map((r) => `
          <tr class="${r.rank && r.rank <= 3 ? 'top' : ''}${r.score === null ? ' inc' : ''}">
            <td class="rk-n">${r.rank ?? '·'}</td>
            <td class="rk-item"><button class="rk-open" data-open="${esc(r.it.id)}">${mixed ? typeBadge(r.it) : ''}${keyTag(r.it)}<span>${esc(r.it.title)}</span></button></td>
            ${top.map((d) => `<td>${cell(r.it, d.id)}</td>`).join('')}
            ${sum ? `<td class="cod" title="${esc(sumText(r))}"><b>${fmt(r.top)}</b></td>` : ''}
            <td>${cell(r.it, size.id)}</td>
            <td class="ws"><span class="ws-bar"><i style="--w:${r.score ? Math.round((r.score / max) * 100) : 0}%"></i></span><b>${fmt(r.score)}</b></td>
          </tr>`).join('') || '<tr><td colspan="8" class="empty">Keine Items.</td></tr>'}</tbody>`;
      const mx = st?.view === 'matrix' && rows.length ? matrixHtml(rows, v.est, m.id) : '';
      if (mx !== mxSig) { mxSig = mx; q('.rk-matrix').innerHTML = mx; q('.rk-matrix').hidden = !mx; }
      if (html !== sig) { sig = html; q('.rk-table').innerHTML = html; }
      if (panel && openId) panel.update(itemById(v, openId), v);
    },
    destroy() { dlg?.close(); },
  };
}
