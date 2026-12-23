// WSJF-Rangfolge: Cost of Delay ÷ Jobgröße. Höchster Wert zuerst. Die Moderation kann Werte nachjustieren.

import { icon } from '../formats.js';
import { esc } from '../util.js';
import { METHODS, WSJF_DIMS, COD_SUM, dimOf, wsjfScale, wsjfLabel, wsjfRanking } from '../estimate.js';
import { itemPanel, itemById, keyTag, typeBadge, typeName, modal } from './estparts.js';

const fmt = (n) => (n === null || n === undefined ? '–' : String(n).replace('.', ','));

export function rankScreen(el, ctx) {
  el.innerHTML = `
  <main class="rk">
    <header class="acts-head">
      <span class="eyebrow rk-step"></span>
      <h1>Rangfolge</h1>
      <p class="rk-formula"><span>WSJF</span> = <span class="frac"><b>Cost of Delay <i>(${esc(COD_SUM)})</i></b><b>Jobgröße</b></span><em>Höchster Wert zuerst.</em><em class="rk-key"></em></p>
      <p class="rk-note"></p>
    </header>
    <section class="panel rk-panel"><div class="rk-wrap"><table class="rk-table"></table></div></section>
  </main>`;
  const q = (s) => el.querySelector(s);
  let v = null, sig = '', dlg = null, panel = null, openId = null;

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
      const rows = wsjfRanking(v.est.items);
      const max = Math.max(1, ...rows.map((r) => r.score || 0));
      const edit = v.isMod && v.phase === 'retro';
      const sc = wsjfScale(v.est);
      const lab = (x) => wsjfLabel(v.est, x);
      // Einfache Skala: Umrechnung einmal bei der Formel zeigen, damit die Rechnung nachvollziehbar bleibt.
      q('.rk-key').textContent = sc.labels ? sc.values.map((x) => `${lab(x)} = ${x}`).join(' · ') : '';
      q('.rk-note').textContent = `Der Cost of Delay ist die Summe der drei Werte davor.${edit ? ' Er rechnet mit, wenn du einen davon änderst.' : ''}`;
      const mixed = new Set(rows.map((r) => typeName(r.it))).size > 1; // Typ nur, wenn die Liste gemischt ist (wie im Abschluss)
      const sumOf3 = (r) => (r.cod === null ? 'Es fehlt noch ein Wert' : `${WSJF_DIMS.filter((d) => d.cod).map((d) => `${d.name} ${r.it.wsjf[d.id]}`).join(' + ')} = ${fmt(r.cod)}`);
      const cell = (it, d) => edit
        ? `<select data-w="${it.id}|${d}" aria-label="${esc(dimOf(d).name)}"><option value="">–</option>${sc.values.map((x) => `<option value="${x}" ${it.wsjf[d] === x ? 'selected' : ''}>${esc(lab(x))}</option>`).join('')}</select>`
        : `<span class="rk-v">${it.wsjf[d] === null ? '–' : esc(lab(it.wsjf[d]))}</span>`;
      const html = `
        <thead><tr><th>#</th><th>Item</th>${WSJF_DIMS.slice(0, 3).map((d) => `<th title="${esc(d.q)}">${esc(d.head || d.name)}</th>`).join('')}<th class="cod" title="${esc(COD_SUM)}">Cost\u00A0of Delay</th><th title="${esc(WSJF_DIMS[3].q)}">${esc(WSJF_DIMS[3].head)}</th><th class="ws">WSJF</th></tr></thead>
        <tbody>${rows.map((r) => `
          <tr class="${r.rank && r.rank <= 3 ? 'top' : ''}${r.score === null ? ' inc' : ''}">
            <td class="rk-n">${r.rank ?? '·'}</td>
            <td class="rk-item"><button class="rk-open" data-open="${r.it.id}">${mixed ? typeBadge(r.it) : ''}${keyTag(r.it)}<span>${esc(r.it.title)}</span></button></td>
            ${['bv', 'tc', 'rr'].map((d) => `<td>${cell(r.it, d)}</td>`).join('')}
            <td class="cod" title="${esc(sumOf3(r))}"><b>${fmt(r.cod)}</b></td>
            <td>${cell(r.it, 'size')}</td>
            <td class="ws"><span class="ws-bar"><i style="--w:${r.score ? Math.round((r.score / max) * 100) : 0}%"></i></span><b>${fmt(r.score)}</b></td>
          </tr>`).join('') || '<tr><td colspan="8" class="empty">Keine Items.</td></tr>'}</tbody>`;
      if (html !== sig) { sig = html; q('.rk-table').innerHTML = html; }
      if (panel && openId) panel.update(itemById(v, openId), v);
    },
    destroy() { dlg?.close(); },
  };
}
