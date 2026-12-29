// Ergebnis einer Schätzung sichern: Markdown, HTML (Confluence), HTML-Datei, CSV (Excel).
// Kein Rückspielen nach Jira – die CSV hat aber Key und Titel, falls ihr selbst übertragen wollt.
// Reihenfolge wie auf der Ergebnis-Seite. Gibt es einen Strich, kommen zwei Tabellen: darüber und darunter.
// Übergabe: zusätzlich die Übergabe-Liste (handoverMarkdown), gedacht fürs Repo oder den Kontext von Agenten.
// Wert-Check: zusätzlich „Wetten zum Nachschauen“ – Signal und Termin je Item, gedacht fürs nächste Review.
// Die CSV bekommt Steckbrief bzw. Wette als eigene Spalten.

import { METHODS, methodFor, fitScale, scaleLabel, wsjfScale, wsjfLabel, rankingOf, sumOf, isNumericScale, CONFIDENCE, resultOrder, sliceStats, sliceText, LEVELS, EXTRAS, ONEWAY_MAX, GUARDS, BRIEF, BET, cardOf, nextOf, briefOf, estText, guardCount, guardOk, needsCheck } from './estimate.js';
import { maturity } from './dor.js';
import { APP_NAME } from './config.js';
import { ppl, signer } from './util.js';

const line = (t) => String(t ?? '').replace(/\s*\n\s*/g, ' / ').trim();
const esc = (t) => String(t ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const md = (t) => line(t).replace(/\|/g, '\\|');
const num = (n) => (n === null || n === undefined ? '' : String(n).replace('.', ','));
const STATE = { open: 'offen', done: 'erledigt', parked: 'zurückgestellt', notready: 'nicht bereit' };
const FOOT = () => `Erstellt mit ${APP_NAME}. Peer-to-Peer, nichts auf einem Server gespeichert. Jira wurde nicht verändert.`;

function digest(v) {
  const e = v.est, m = methodFor(e, METHODS[v.formatId] ? v.formatId : e.method);
  const dims = m?.dims || null, isW = !!dims, isD = m?.id === 'dor', isH = m?.id === 'handover', isV = m?.id === 'value', graded = !!m?.cards;
  const rank = isW ? new Map(rankingOf(e.items, m.id).map((r) => [r.it.id, r])) : null;
  const order = resultOrder(e.items, e.rank, m?.id);
  // Einfache Skala: „L (5)“ zum Lesen. Die CSV behält reine Zahlen, damit Excel rechnen kann.
  const shown = (x) => (x === null || x === undefined ? '' : wsjfLabel(e, x) === x ? x : `${wsjfLabel(e, x)} (${x})`);
  const cut = e.cut === null || e.cut === undefined ? null : Math.min(e.cut, order.length);
  const rows = order.map((it, i) => {
    const mt = maturity(it, e.dor);
    const w = rank?.get(it.id);
    return {
      pos: i + 1, above: cut === null ? null : i < cut,
      key: it.key, title: it.title, type: it.type || (it.kind === 'epic' ? 'Epic' : 'Story'),
      est: graded ? `${estText(e, it.est)}${it.oneway && it.est ? ' ⚠' : ''}` : estText(e, it.est), lv: graded ? cardOf(m.id, it.est) : null, oneway: !!it.oneway,
      next: graded ? nextOf(m.id, it.est) : null,
      brief: { ...(it.brief || {}) }, noCheck: graded && needsCheck(it, m.id),
      state: (it.state === 'notready' && m?.notReady ? m.notReady : STATE[it.state]) || '', jira: it.sp || '', itemState: it.state,
      mat: mt.level === 'unchecked' ? 'ungeprüft' : `${mt.label} (${mt.pct} %)`, missing: mt.missing, notes: it.notes.map((n) => n.text + (signer(n) ? ` (${signer(n)})` : '')), plain: it.notes.map((n) => n.text),
      wsjf: w ? { ...it.wsjf, top: w.top, score: w.score, rank: w.rank, show: Object.fromEntries(dims.map((d) => [d.id, shown(it.wsjf[d.id])])) } : null,
    };
  });
  const part = (title, a, b) => {
    const t = sliceText(sliceStats(order.slice(a, b), e, m?.id));
    return { title, stats: [t.main, ...t.warns].join(' · '), rows: rows.slice(a, b) };
  };
  // Spalten der Tabelle bei WSJF und Matrix. raw = reine Zahl für die CSV.
  const dimCol = (x) => ({ h: x.name, show: (r) => r.wsjf.show[x.id], raw: (r) => r.wsjf[x.id] ?? '' });
  const cols = !dims ? null : [
    ...dims.filter((x) => x.top).map(dimCol),
    ...(m.score.sum ? [{ h: m.score.sum, show: (r) => num(r.wsjf.top) }] : []),
    ...dims.filter((x) => !x.top).map(dimCol),
    { h: m.score.name, show: (r) => num(r.wsjf.score), strong: true },
  ];
  const parts = cut === null ? [{ title: null, stats: '', rows }]
    : [part('Über dem Strich', 0, cut), part('Unter dem Strich', cut, order.length)].filter((p) => p.rows.length);
  return {
    title: v.title, isW, cols, rankHead: m?.score?.rank, grid: m?.steps.some((s) => s.view === 'matrix') ? gridOf(rows, e, dims) : null, isD, isH, isV, rows, parts, cut, manual: !!e.rank?.length, estHead: graded ? 'Stufe' : m?.estHead || 'Schätzung', brief: briefOf(m?.id),
    date: new Date(v.createdAt).toLocaleDateString('de-DE', { day: '2-digit', month: '2-digit', year: 'numeric' }),
    method: m?.name || '–',
    scale: isW ? wsjfScale(e).label : isD ? e.dor.name : scaleLabel(e),
    people: v.people.filter((p) => p.role === 'part').length,
    sum: !isW && !isD && isNumericScale(e) ? sumOf(e.items.map((i) => i.est).filter(Boolean)) : null,
    tally: !isW && !isD && fitScale(e) ? part('', 0, order.length).stats : null, // #NoEstimates: gezählt statt summiert
    conf: v.roti.count ? { avg: v.roti.avg.toFixed(1).replace('.', ','), count: v.roti.count, label: CONFIDENCE[Math.round(v.roti.avg) - 1]?.[1] || '' } : null,
    dor: e.dor.name,
  };
}

/** Matrix als Tabelle: Zeilen = Nutzen (oben am meisten), Spalten = Aufwand, in den Feldern die Nummern aus der Ergebnis-Liste. */
function gridOf(rows, e, dims) {
  const vals = wsjfScale(e).values, up = dims.find((x) => x.top), right = dims.find((x) => !x.top);
  return {
    head: [`${up.name} ↑ / ${right.name} →`, ...vals.map((x) => wsjfLabel(e, x))],
    rows: [...vals].reverse().map((y) => [wsjfLabel(e, y), ...vals.map((x) => rows.filter((r) => r.wsjf[up.id] === y && r.wsjf[right.id] === x).map((r) => r.pos).join(', '))]),
  };
}

const head = (d) => `${d.date} · ${d.method} · ${d.scale} · ${ppl(d.people)}`;

/* ---------- Markdown ---------- */

export function estMarkdown(v) {
  const d = digest(v);
  let out = `# ${d.title}\n\n${head(d)}\n\n## Ergebnis\n`;
  if (d.manual) out += `\nReihenfolge von Hand festgelegt.\n`;
  for (const p of d.parts) {
    out += p.title ? `\n### ${p.title}\n\n${p.stats}\n\n` : '\n';
    if (d.isW) {
      out += `| # | Key | Titel | ${d.cols.map((x) => x.h).join(' | ')} | ${d.rankHead} |\n|---|---|---|${'---|'.repeat(d.cols.length + 1)}\n`;
      for (const r of p.rows) out += `| ${r.pos} | ${md(r.key)} | ${md(r.title)} | ${d.cols.map((x) => x.show(r)).join(' | ')} | ${r.wsjf.rank ?? ''} |\n`;
    } else {
      out += `| # | Key | Titel | ${d.isD ? 'Status' : d.estHead} | Reife | Notizen |\n|---|---|---|---|---|---|\n`;
      for (const r of p.rows) out += `| ${r.pos} | ${md(r.key)} | ${md(r.title)} | ${md(d.isD ? r.state : r.est || r.state)} | ${md(r.mat)} | ${r.notes.length} |\n`;
    }
  }
  if (d.grid) out += `\n### Matrix\n\nDie Zahlen sind die Nummern aus dem Ergebnis.\n\n| ${d.grid.head.join(' | ')} |\n${'|---'.repeat(d.grid.head.length)}|\n${d.grid.rows.map((r) => `| **${r[0]}** | ${r.slice(1).join(' | ')} |\n`).join('')}`;
  if (d.sum !== null) out += `\nSumme gesamt: **${num(d.sum)}**\n`;
  if (d.tally) out += `\nGesamt: **${d.tally}**\n`;
  if (d.isV) out += betsMarkdown(d);
  const gaps = d.rows.filter((r) => r.missing.length || r.notes.length);
  if (gaps.length) {
    out += '\n## Offene Punkte\n';
    for (const r of gaps) {
      out += `\n### ${r.key ? r.key + ' · ' : ''}${line(r.title)}\n\n`;
      r.missing.forEach((x) => { out += `- [ ] Fehlt laut DoR: ${line(x)}\n`; });
      r.notes.forEach((x) => { out += `- ${line(x)}\n`; });
    }
  }
  if (d.conf) out += `\n## Confidence\n\nØ ${d.conf.avg} von 5 (${d.conf.count} ${d.conf.count === 1 ? 'Stimme' : 'Stimmen'}) · ${d.conf.label}\n`;
  out += `\n---\n_${FOOT()} DoR: ${d.dor}._\n`;
  return out;
}

/** Wert-Check: Wetten zum Nachschauen. Gelassene Items nicht – sie brauchen kein Signal mehr. */
const bets = (d) => d.rows.filter((r) => r.lv && (r.above ?? true));
function betsMarkdown(d) {
  const list = bets(d);
  if (!list.length) return '';
  let out = `\n## Wetten zum Nachschauen\n\nFürs nächste Review: Hat sich das Signal gezeigt? Wenn nicht: lernen, ändern oder lassen.\n`;
  for (const r of list) {
    out += `\n### ${r.key ? `${md(r.key)} · ` : ''}${line(r.title)}\n\nStufe ${r.lv.v} · ${r.lv.name} → **${r.next.name}**\n\n`;
    for (const b of BET) {
      const t = line(r.brief[b.k]);
      if (t) out += `- **${b.name}:** ${t}\n`;
      else if (b.k === 'signal') out += `- **${b.name}:** fehlt noch\n`;
    }
  }
  return out;
}

/* ---------- HTML (Confluence) ---------- */

export function estHtml(v) {
  const d = digest(v);
  const o = [`<h1>${esc(d.title)}</h1>`, `<p>${esc(head(d))}</p>`, '<h2>Ergebnis</h2>'];
  if (d.manual) o.push('<p>Reihenfolge von Hand festgelegt.</p>');
  for (const p of d.parts) {
    if (p.title) o.push(`<h3>${esc(p.title)}</h3>`, `<p><strong>${esc(p.stats)}</strong></p>`);
    if (d.isW) {
      o.push(`<table><thead><tr><th>#</th><th>Key</th><th>Titel</th>${d.cols.map((x) => `<th>${esc(x.h)}</th>`).join('')}<th>${esc(d.rankHead)}</th></tr></thead><tbody>`);
      for (const r of p.rows) o.push(`<tr><td>${r.pos}</td><td>${esc(r.key)}</td><td>${esc(r.title)}</td>${d.cols.map((x) => (x.strong ? `<td><strong>${x.show(r)}</strong></td>` : `<td>${x.show(r)}</td>`)).join('')}<td>${r.wsjf.rank ?? ''}</td></tr>`);
    } else {
      o.push(`<table><thead><tr><th>#</th><th>Key</th><th>Titel</th><th>${d.isD ? 'Status' : d.estHead}</th><th>Reife</th><th>Fehlt laut DoR</th><th>Notizen</th></tr></thead><tbody>`);
      for (const r of p.rows) {
        o.push(`<tr><td>${r.pos}</td><td>${esc(r.key)}</td><td>${esc(r.title)}</td><td><strong>${esc(d.isD ? r.state : r.est || r.state)}</strong></td><td>${esc(r.mat)}</td><td>${r.missing.map(esc).join('<br>')}</td><td>${r.notes.map((x) => esc(line(x))).join('<br>')}</td></tr>`);
      }
    }
    o.push('</tbody></table>');
  }
  if (d.grid) o.push('<h3>Matrix</h3><p>Die Zahlen sind die Nummern aus dem Ergebnis.</p>', `<table><thead><tr>${d.grid.head.map((x) => `<th>${esc(x)}</th>`).join('')}</tr></thead><tbody>${d.grid.rows.map((r) => `<tr><th>${esc(r[0])}</th>${r.slice(1).map((x) => `<td>${x}</td>`).join('')}</tr>`).join('')}</tbody></table>`);
  if (d.sum !== null) o.push(`<p>Summe gesamt: <strong>${num(d.sum)}</strong></p>`);
  if (d.tally) o.push(`<p>Gesamt: <strong>${esc(d.tally)}</strong></p>`);
  if (d.isV && bets(d).length) {
    o.push('<h2>Wetten zum Nachschauen</h2><p>Fürs nächste Review: Hat sich das Signal gezeigt? Wenn nicht: lernen, ändern oder lassen.</p>');
    o.push(`<table><thead><tr><th>Key</th><th>Titel</th><th>Stufe</th><th>Nächster Schritt</th>${BET.map((b) => `<th>${esc(b.name)}</th>`).join('')}</tr></thead><tbody>`);
    for (const r of bets(d)) o.push(`<tr><td>${esc(r.key)}</td><td>${esc(r.title)}</td><td>${esc(`${r.lv.v} · ${r.lv.name}`)}</td><td><strong>${esc(r.next.name)}</strong></td>${BET.map((b) => `<td>${esc(line(r.brief[b.k])) || (b.k === 'signal' ? '<em>fehlt noch</em>' : '')}</td>`).join('')}</tr>`);
    o.push('</tbody></table>');
  }
  if (d.isW) {
    const gaps = d.rows.filter((r) => r.notes.length);
    if (gaps.length) {
      o.push('<h2>Notizen</h2><ul>');
      for (const r of gaps) o.push(`<li><strong>${esc(r.key || r.title)}</strong><ul>${r.notes.map((x) => `<li>${esc(line(x))}</li>`).join('')}</ul></li>`);
      o.push('</ul>');
    }
  }
  if (d.conf) o.push(`<h2>Confidence</h2><p>Ø <strong>${d.conf.avg}</strong> von 5 (${d.conf.count} ${d.conf.count === 1 ? 'Stimme' : 'Stimmen'}) · ${esc(d.conf.label)}</p>`);
  o.push(`<hr><p><em>${esc(FOOT())} DoR: ${esc(d.dor)}.</em></p>`);
  return o.join('\n');
}

export function estHtmlFile(v) {
  return `<!DOCTYPE html>
<html lang="de">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(v.title)} · Schätzung</title>
<style>
  body { font: 15px/1.5 system-ui, -apple-system, "Segoe UI", sans-serif; color: #1C1F26; max-width: 1040px; margin: 48px auto; padding: 0 24px; }
  h1 { font-size: 32px; letter-spacing: -.02em; margin: 0 0 4px; }
  h1 + p { color: #5B606B; margin-top: 0; }
  h2 { margin-top: 36px; font-size: 21px; }
  table { border-collapse: collapse; width: 100%; }
  th, td { border: 1px solid #E3E1DB; padding: 7px 9px; text-align: left; vertical-align: top; }
  th { background: #F4F2EE; font-size: 13px; }
  em { color: #5B606B; }
  hr { border: 0; border-top: 1px solid #E3E1DB; margin: 40px 0 12px; }
</style>
</head>
<body>
${estHtml(v)}
</body>
</html>
`;
}

/* ---------- CSV (Excel, deutsch: Semikolon + BOM) ---------- */

export function estCsv(v) {
  const d = digest(v);
  const c = (x) => { const s = String(x ?? ''); return /[;"\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s; };
  const cut = d.cut !== null;
  const headCols = ['Rang', ...(cut ? ['Über dem Strich'] : []), 'Key', 'Titel', 'Typ', ...(d.isW ? [d.rankHead, ...d.cols.map((x) => x.h)] : [d.estHead, ...(d.isV ? ['Nächster Schritt'] : []), 'Status']), ...(d.brief ? d.brief.fields.map((b) => b.name) : []), 'Jira-Schätzung', 'Reife', 'Fehlt laut DoR', 'Notizen'];
  const lines = [headCols.map(c).join(';')];
  for (const r of d.rows) {
    const w = r.wsjf;
    lines.push([r.pos, ...(cut ? [r.above ? 'ja' : 'nein'] : []), r.key, r.title, r.type, ...(d.isW ? [w.rank ?? '', ...d.cols.map((x) => (x.raw || x.show)(r))] : [r.est, ...(d.isV ? [r.next?.name || ''] : []), r.state]), ...(d.brief ? d.brief.fields.map((b) => line(r.brief[b.k])) : []), r.jira, r.mat, r.missing.join(' / '), r.notes.map(line).join(' / ')].map(c).join(';'));
  }
  return '﻿' + lines.join('\r\n') + '\r\n';
}

const isoDay = (t) => { const x = new Date(t); return `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, '0')}-${String(x.getDate()).padStart(2, '0')}`; };
export const estFileName = (v, ext = 'md') => `schaetzung-${isoDay(v.createdAt)}-${String(v.title).toLowerCase().replace(/[^a-z0-9äöüß]+/g, '-').replace(/^-|-$/g, '').slice(0, 40) || 'ergebnis'}.${ext}`;

/* ---------- Übergabe-Liste (Markdown) ---------- */

/**
 * Was das Team abgibt, nach Stufen von 0 (selbst) bis 4 (abgeben). Gedacht zum Ablegen im Repo oder im Kontext
 * der Agenten. Zwei Teile wie in der Sitzung: „Gilt für alle“ (Leitplanken) und je Item Stufe und Steckbrief.
 * Notizen stehen hier ohne Namen: Die Liste ist fürs Repo gedacht, und das lesen oft mehr Leute als das Team.
 * Gibt es einen Strich, gilt die Liste nur über dem Strich; der Rest steht unter „Später“.
 */
export function handoverMarkdown(v) {
  const d = digest(v);
  const e = v.est;
  const now = d.cut === null ? d.rows : d.rows.filter((r) => r.above);
  const later = d.cut === null ? [] : d.rows.filter((r) => !r.above);
  const head = (r) => `${r.key ? `${md(r.key)} · ` : ''}${line(r.title)}`;
  const item = (r) => {
    let o = `\n### ${head(r)}${r.oneway ? ' ⚠ Einbahnstraße' : ''}\n\n`;
    for (const b of BRIEF) {
      const t = line(r.brief[b.k]);
      // „Frag, wenn …“ liest sich als Satz weiter: kein Doppelpunkt, ein getipptes „wenn“ fällt weg.
      const lbl = b.k === 'ask' ? '**Frag, wenn**' : `**${b.name}:**`;
      if (t) o += `- ${lbl} ${b.k === 'ask' ? t.replace(/^(…|\.\.\.)?\s*wenn\s+/i, '') : t}\n`;
      else if (b.k === 'check' && r.noCheck) o += `- ${lbl} fehlt noch. Melde nichts als fertig, was niemand prüfen kann – frag.\n`;
    }
    r.plain.forEach((x) => { o += `- Notiz: ${line(x)}\n`; });
    return o;
  };
  let out = `# Übergabe: ${d.title}\n\n${d.date} · eingestuft von ${d.people} ${d.people === 1 ? 'Person' : 'Leuten'} mit ${APP_NAME}\n\n`;
  out += 'Für Agenten, die an diesen Items arbeiten: wie viel ihr hier allein machen dürft. Das Team hat es festgelegt; es gilt, bis das Team neu einstuft. Für Items, die hier fehlen, ist nichts festgelegt. **Fehlt dir etwas: frag, statt zu raten.**\n';
  const gc = guardCount(e);
  out += `\n## Gilt für alle\n\nLeitplanken ${gc} von ${GUARDS.length}. Abgehakt heißt: Es steht dort, wo ihr lest (zum Beispiel AGENTS.md). Hier steht nur, ob es da ist.\n\n`;
  out += GUARDS.map((g) => `- [${e.guard?.[g.k] ? 'x' : ' '}] **${g.name}** – ${g.long}${e.guard?.[g.k] ? '' : ' _Fehlt noch._'}`).join('\n') + '\n';
  if (!guardOk(e)) out += `\n${GUARDS.length - gc === 1 ? 'Eine fehlt' : `${GUARDS.length - gc} fehlen`} noch. Verlass dich dort auf nichts, was du nicht nachlesen kannst: frag.\n`;
  out += `\n## Die Stufen\n\n| Stufe | Bedeutet |\n|---|---|\n${LEVELS.map((l) => `| ${l.v} · ${l.name} | ${l.long} |`).join('\n')}\n| ${EXTRAS.oneway.v} ${EXTRAS.oneway.label} | Lässt sich nicht zurückdrehen. Höchstens Stufe ${ONEWAY_MAX}. |\n`;
  for (const l of LEVELS) {
    const rows = now.filter((r) => r.lv?.v === l.v);
    if (rows.length) out += `\n## ${l.v} · ${l.name}\n\n${l.long}\n${rows.map(item).join('')}`;
  }
  const open = now.filter((r) => !r.lv);
  if (open.length) out += `\n## Noch nicht eingestuft\n\nHier nichts allein anfangen.\n\n${open.map((r) => `- ${head(r)} (${r.state || 'offen'})\n`).join('')}`;
  if (later.length) out += `\n## Später (unter dem Strich)\n\nDas nimmt sich das Team jetzt noch nicht vor.\n\n${later.map((r) => `- ${head(r)}${r.lv ? ` (Stufe ${r.lv.v} · ${r.lv.name})` : ''}\n`).join('')}`;
  out += '\n## Nachjustieren\n\nFürs Team, in der Retro nach ein paar Wochen: Wo haben wir zu viel abgegeben, wo zu wenig? Was mussten wir zweimal erklären? Jede Antwort wird eine Zeile in den Leitplanken.\n';
  const order = resultOrder(e.items, e.rank, 'handover');
  const st = sliceText(sliceStats(order.slice(0, d.cut ?? order.length), e, 'handover'));
  out += `\n---\n_${d.cut === null ? 'Insgesamt' : 'Über dem Strich'}: ${[st.main, ...st.warns].join(' · ')}._\n`;
  return out;
}

export const handoverFileName = (v) => estFileName(v).replace(/^schaetzung-/, 'uebergabe-');
