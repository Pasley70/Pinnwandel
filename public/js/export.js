// Ergebnis sichern – denn der Raum bleibt nur ein paar Tage und nur im Browser der Moderation.
// Ein Auszug (digest), drei Ausgaben: Markdown, HTML zum Einfügen (Confluence), HTML-Datei.

import { formatOf, actWords } from './formats.js';
import { roundOf } from './flows.js';
import { colName, laneName } from './grid.js';
import { stacks } from './stacks.js';
import { cardLine } from './cards.js';
import { orderOf } from './briefing.js';
import { APP_NAME } from './config.js';
import { ppl, signer } from './util.js';

const line = (t) => String(t || '').replace(/\s*\n\s*/g, ' / ').trim();
const esc = (t) => String(t ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const escBr = (t) => esc(String(t || '').trim()).replace(/\s*\n\s*/g, '<br>');
const pts = (n) => `${n} ${n === 1 ? 'Punkt' : 'Punkte'}`;
const votes = (n) => `${n} ${n === 1 ? 'Stimme' : 'Stimmen'}`;
const by = (n) => (signer(n) ? ` (${line(signer(n))})` : ''); // Name hinter dem Text
const FOOT = `Erstellt mit ${APP_NAME}. Peer-to-Peer, nichts auf einem Server gespeichert.`;

/** Alles, was ins Ergebnis gehört – unabhängig vom Ausgabeformat. */
function digest(v) {
  const f = formatOf(v);
  const zl = (id) => f?.zones.find((z) => z.id === id)?.label || 'Ohne Feld';
  // Stapel = ein Thema mit mehreren Zetteln
  const gs = stacks(v.notes.filter((n) => !n.ghost))
    .map((g) => ({ ...g, items: g.items.filter((n) => n.text) }))
    .filter((g) => g.items.length)
    .map((g) => ({ texts: g.items.map((n) => n.text), who: g.items.map(by), ids: g.items.map((n) => n.id), cards: g.items.map((n) => line(cardLine(n, (id) => v.notes.find((x) => x.id === id && !x.ghost)))), dots: g.root.dots || 0, y: g.root.y, zone: g.root.zone || null }));
  // Raster (Story Map): eine Tabelle, Bahnen als Zeilen, Schritte als Spalten. Das Wichtigste liegt oben.
  const map = f?.grid ? { cols: v.grid.cols.map(colName), rows: v.grid.lanes.map((l) => ({ label: laneName(f, l), cells: v.grid.cols.map((c) => gs.filter((g) => g.zone === `${c.id}-${l.id}`).sort((a, b) => a.y - b.y)) })) } : null;
  const zones = [...(map ? [] : f?.zones || []), { id: null, label: 'Ohne Feld' }]
    .map((z) => ({ label: z.label, groups: gs.filter((g) => g.zone === z.id) }))
    .filter((z) => z.groups.length);
  return {
    title: v.title,
    date: new Date(v.createdAt).toLocaleDateString('de-DE', { day: '2-digit', month: '2-digit', year: 'numeric' }),
    format: f?.name || '–', words: actWords(f),
    people: v.people.filter((p) => p.role === 'part').length,
    actions: v.actions.map((a) => ({ text: a.text, desc: a.desc || '', owner: a.owner, due: a.due, ref: gs.find((g) => g.ids.includes(a.ref))?.texts || null })),
    top: gs.filter((g) => g.dots > 0).sort((a, b) => b.dots - a.dots).map((g) => ({ ...g, zoneLabel: zl(g.zone) })),
    zones, map,
    orders: (v.briefs || []).map((b) => { const n = v.notes.filter((x) => x.brief === b.id).length; return `${orderOf(b.kind)?.name || 'Auftrag'}: ${line(b.goal)}${by(b)}, ${n ? `${n} ${n === 1 ? 'Ergebnis' : 'Ergebnisse'}` : 'noch nichts zurück'}`; }),
    roti: v.roti.count ? { avg: v.roti.avg.toFixed(1).replace('.', ','), count: v.roti.count } : null,
  };
}

/* ---------- Markdown ---------- */

export function toMarkdown(v) {
  const d = digest(v);
  const txt = (texts, who = []) => texts.map((t, i) => line(t) + (who[i] || '')).join(' / ');

  let md = `# ${d.title}\n\n${d.date} · ${d.format} · ${ppl(d.people)}\n\n## ${d.words.many}\n\n`;
  if (!d.actions.length) md += `_${d.words.none}_\n`;
  for (const a of d.actions) {
    md += `- [ ] ${line(a.text)}${a.owner ? ` — **${line(a.owner)}**` : ''}${a.due ? ` · Wann: ${line(a.due)}` : ''}\n`;
    if (a.desc) md += `\n${a.desc.split('\n').map((l) => (l.trim() ? `  ${l.trimEnd()}` : '')).join('\n')}\n\n`; // eingerückt: gehört zum Punkt darüber
    if (a.ref) md += `  - Bezug: „${txt(a.ref)}“\n`;
  }

  if (d.top.length) {
    md += '\n## Top-Themen\n\n';
    d.top.forEach((g, i) => { md += `${i + 1}. ${txt(g.texts, g.who)} _(${g.zoneLabel}, ${g.dots} ●)_\n`; });
  }

  if (d.map) {
    md += `\n## Story Map\n\nDer Weg: ${d.map.cols.map(line).join(' → ')}\n`;
    for (const r of d.map.rows) {
      md += `\n### ${line(r.label)}\n\n`;
      if (!r.cells.some((c) => c.length)) md += '_Noch leer._\n';
      r.cells.forEach((gs, i) => { if (gs.length) md += `- **${line(d.map.cols[i])}**\n${gs.map((g) => `  - ${txt(g.texts, g.who)}\n`).join('')}`; });
    }
  }

  if (d.zones.length || !d.map) md += `\n## ${d.map ? 'Neben der Karte' : 'Alle Zettel'}\n`;
  for (const z of d.zones) {
    md += `\n### ${z.label}\n\n`;
    for (const g of z.groups) {
      const dt = g.dots ? ` (${g.dots} ●)` : '';
      if (g.texts.length === 1) { md += `- ${line(g.texts[0])}${g.who[0]}${dt}\n${g.cards[0] ? `  - ${g.cards[0]}\n` : ''}`; continue; }
      md += `- Stapel aus ${g.texts.length}${dt}\n`;
      g.texts.forEach((t, i) => { md += `  - ${line(t)}${g.who[i]}\n${g.cards[i] ? `    - ${g.cards[i]}\n` : ''}`; });
    }
  }

  if (d.orders.length) md += `\n## Aufträge\n\n${d.orders.map((x) => `- ${x}\n`).join('')}`;
  if (d.roti) md += `\n## ROTI\n\nØ ${d.roti.avg} von 5 (${votes(d.roti.count)})\n`;
  md += `\n---\n_${FOOT}_\n`;
  return md;
}

/* ---------- HTML ---------- */

// Schlichtes, semantisches HTML: Confluence übernimmt beim Einfügen Überschriften,
// Tabellen, Listen und Fettungen. Klassen und Styles verwirft es ohnehin.
export function toHtml(v) {
  const d = digest(v);
  const stackHtml = (texts, who = []) => texts.map((t, i) => escBr(t) + esc(who[i] || '')).join('<br>');
  const out = [];
  const card = (t) => (t ? `<br><em>${esc(t)}</em>` : '');

  out.push(`<h1>${esc(d.title)}</h1>`);
  out.push(`<p>${esc(d.date)} · ${esc(d.format)} · ${ppl(d.people)}</p>`);

  out.push(`<h2>${d.words.many}</h2>`);
  if (!d.actions.length) out.push(`<p><em>${d.words.none}</em></p>`);
  else {
    out.push(`<table><thead><tr><th>${d.words.one}</th><th>Wer</th><th>Bis wann</th><th>Bezug</th></tr></thead><tbody>`);
    for (const a of d.actions) {
      out.push(`<tr><td><strong>${escBr(a.text)}</strong>${a.desc ? `<br>${escBr(a.desc)}` : ''}</td><td>${esc(line(a.owner))}</td><td>${esc(line(a.due))}</td><td>${a.ref ? stackHtml(a.ref) : ''}</td></tr>`);
    }
    out.push('</tbody></table>');
  }

  if (d.top.length) {
    out.push('<h2>Top-Themen</h2><ol>');
    for (const g of d.top) out.push(`<li>${stackHtml(g.texts, g.who)} <em>(${esc(g.zoneLabel)}, ${pts(g.dots)})</em></li>`);
    out.push('</ol>');
  }

  if (d.map) {
    out.push(`<h2>Story Map</h2><table><thead><tr><th></th>${d.map.cols.map((c) => `<th>${esc(c)}</th>`).join('')}</tr></thead><tbody>`);
    for (const r of d.map.rows) out.push(`<tr><th>${esc(r.label)}</th>${r.cells.map((gs) => `<td>${gs.length ? `<ul>${gs.map((g) => `<li>${stackHtml(g.texts, g.who)}</li>`).join('')}</ul>` : ''}</td>`).join('')}</tr>`);
    out.push('</tbody></table>');
  }

  if (d.zones.length || !d.map) out.push(`<h2>${d.map ? 'Neben der Karte' : 'Alle Zettel'}</h2>`);
  for (const z of d.zones) {
    out.push(`<h3>${esc(z.label)}</h3><ul>`);
    for (const g of z.groups) {
      const dt = g.dots ? ` <em>(${pts(g.dots)})</em>` : '';
      if (g.texts.length === 1) { out.push(`<li>${escBr(g.texts[0])}${esc(g.who[0])}${dt}${card(g.cards[0])}</li>`); continue; }
      out.push(`<li>Stapel aus ${g.texts.length}${dt}<ul>${g.texts.map((t, i) => `<li>${escBr(t)}${esc(g.who[i])}${card(g.cards[i])}</li>`).join('')}</ul></li>`);
    }
    out.push('</ul>');
  }

  if (d.orders.length) out.push(`<h2>Aufträge</h2><ul>${d.orders.map((x) => `<li>${esc(x)}</li>`).join('')}</ul>`);
  if (d.roti) out.push(`<h2>ROTI</h2><p>Ø <strong>${d.roti.avg}</strong> von 5 (${votes(d.roti.count)})</p>`);
  out.push(`<hr><p><em>${FOOT}</em></p>`);
  return out.join('\n');
}

/** Stories als CSV (Semikolon, mit BOM für Excel). Die Spalten erkennt der Import in „Planen“ wieder. Ein Stapel ist eine Story. */
export function toCsv(v) {
  const { map } = digest(v), q = (x) => { const s = String(x ?? ''); return /[;"\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s; };
  const rows = map.rows.flatMap((r) => r.cells.flatMap((gs, i) => gs.map((g) => [line(g.texts[0]), 'Story', map.cols[i], r.label, g.texts.slice(1).map(line).join('\n')])));
  return `\uFEFF${[['Titel', 'Typ', 'Übergeordnet', 'Release', 'Beschreibung'], ...rows].map((r) => r.map(q).join(';')).join('\r\n')}\r\n`;
}

/** Eigenständige HTML-Datei: zum Ablegen, Öffnen im Browser oder Weitergeben. */
export function toHtmlFile(v) {
  return `<!DOCTYPE html>
<html lang="de">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(v.title)} · ${esc(roundOf(v))}</title>
<style>
  body { font: 16px/1.55 system-ui, -apple-system, "Segoe UI", sans-serif; color: #1C1F26; max-width: 820px; margin: 48px auto; padding: 0 24px; }
  h1 { font-size: 34px; letter-spacing: -.02em; margin: 0 0 4px; }
  h1 + p { color: #5B606B; margin-top: 0; }
  h2 { margin-top: 36px; font-size: 22px; }
  h3 { margin-top: 22px; font-size: 17px; }
  table { border-collapse: collapse; width: 100%; }
  th, td { border: 1px solid #E3E1DB; padding: 8px 10px; text-align: left; vertical-align: top; }
  th { background: #F4F2EE; font-size: 14px; }
  em { color: #5B606B; }
  hr { border: 0; border-top: 1px solid #E3E1DB; margin: 40px 0 12px; }
</style>
</head>
<body>
${toHtml(v)}
</body>
</html>
`;
}

// Lokales Datum (nicht UTC), passend zum Datum im Dokument
const isoDay = (t) => { const d = new Date(t); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
const slug = (v) => `${roundOf(v).toLowerCase().replace(/\s+/g, '-')}-${isoDay(v.createdAt)}-${String(v.title).toLowerCase().replace(/[^a-z0-9äöüß]+/g, '-').replace(/^-|-$/g, '').slice(0, 40) || 'ergebnis'}`;
export const fileName = (v, ext = 'md') => `${slug(v)}.${ext}`;
