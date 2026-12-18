// Jira-Export einlesen – ganz im Browser, ohne Bibliothek und ohne Upload.
//   CSV (Jira Cloud & Server, Komma/Semikolon/Tab), Excel .xlsx, Jira-„Excel“ (.xls als HTML-Tabelle),
//   eingefügte Tabellen (aus Excel/Jira kopiert) und einfache Listen („ABC-12 Titel“).
// Ergebnis: eine Tabelle (Zeilen × Spalten) + eine Spalten-Zuordnung, die man in der Vorbereitung anpassen kann.

export const FIELDS = [
  { id: 'title', label: 'Titel', need: true, names: ['summary', 'zusammenfassung', 'titel', 'title', 'name', 'überschrift'] },
  { id: 'key', label: 'Key', names: ['issue key', 'schlüssel', 'vorgangsschlüssel', 'key', 'ticket', 'vorgang', 'work item key', 'id'] },
  { id: 'type', label: 'Typ', names: ['issue type', 'vorgangstyp', 'work type', 'arbeitstyp', 'typ', 'type'] },
  { id: 'desc', label: 'Beschreibung', names: ['description', 'beschreibung'] },
  { id: 'ac', label: 'Akzeptanzkriterien', names: ['acceptance criteria', 'akzeptanzkriterien', 'akzeptanz', 'acceptance'] },
  { id: 'sp', label: 'Story Points', names: ['story points', 'story point estimate', 'storypoints', 'story-points', 'story-punkte', 'storypunkte', 'punkte', 'sp'] },
  { id: 'status', label: 'Status', names: ['status'] },
  { id: 'prio', label: 'Priorität', names: ['priority', 'priorität'] },
  { id: 'parent', label: 'Übergeordnet', names: ['parent summary', 'epic link', 'epic-link', 'epic name', 'parent', 'übergeordnet', 'übergeordneter vorgang'] },
];

const norm = (h) => String(h || '').toLowerCase().replace(/\s+/g, ' ').trim()
  .replace(/^(custom field|benutzerdefiniertes feld|feld)\s*\((.*)\)$/, '$2').trim();

/* ---------- Datei → Tabelle ---------- */

export async function readFile(file) {
  const name = file.name || '';
  const ext = (name.split('.').pop() || '').toLowerCase();
  const buf = await file.arrayBuffer();
  const head = new Uint8Array(buf.slice(0, 8));
  if (head[0] === 0x50 && head[1] === 0x4B) return readXlsx(buf);                      // ZIP → xlsx
  if (head[0] === 0xD0 && head[1] === 0xCF) throw new Error('Alte Excel-Datei (.xls, binär). Bitte in Excel als .xlsx oder .csv speichern.');
  if (['xlsx', 'xlsm'].includes(ext)) throw new Error('Die Excel-Datei ist beschädigt oder kein .xlsx.');
  const text = decode(buf);
  if (/<table[\s>]/i.test(text.slice(0, 200000))) return readHtml(text);              // Jira „Excel“-Export
  return parseCsv(text);
}

// UTF-8, sonst Windows-1252 (alte Excel-CSV).
function decode(buf) {
  const u = new TextDecoder('utf-8').decode(buf);
  if (!u.includes('�')) return u.replace(/^﻿/, '');
  try { return new TextDecoder('windows-1252').decode(buf); } catch { return u; }
}

/** Text aus der Zwischenablage: Tabelle (mit Tabs) oder Liste. */
export function readPaste(text) {
  const t = String(text || '').replace(/^﻿/, '').trim();
  if (!t) return [];
  if (!t.includes('\t')) return null; // keine Tabelle → Liste
  const rows = parseCsv(t, '\t');
  // Ohne Kopfzeile und mit höchstens zwei gefüllten Spalten ist es eine Liste („ABC-12 ⇥ Titel“ aus Excel).
  const header = rows.slice(0, 12).some((r) => r.some((c) => FIELDS[0].names.includes(norm(c))));
  const wide = Math.max(...rows.map((r) => r.filter((c) => String(c).trim()).length));
  return !header && wide <= 2 ? null : rows;
}

/** Liste: eine Zeile pro Item. „ABC-12 Titel“, „ABC-12: Titel“ oder nur ein Titel. */
export function readList(text) {
  return String(text || '').split(/\r?\n/).map((l) => l.replace(/^\s*(?:[-*•]|\d+[.)])\s+/, '').trim()).filter(Boolean).map((l) => {
    const m = l.match(/^([A-Z][A-Z0-9_]+-\d+)\s*[:\-–|]?\s+(.+)$/);
    return m ? { key: m[1], title: m[2] } : { title: l };
  });
}

/** CSV nach RFC 4180 – Anführungszeichen, Zeilenumbrüche in Zellen. Trennzeichen wird erraten. */
export function parseCsv(text, delim) {
  const t = String(text || '').replace(/^﻿/, '');
  if (!delim) {
    const first = firstLine(t);
    const score = (d) => first.split(d).length;
    delim = [',', ';', '\t'].sort((a, b) => score(b) - score(a))[0];
  }
  const rows = [];
  let row = [], cell = '', q = false;
  for (let i = 0; i < t.length; i++) {
    const c = t[i];
    if (q) {
      if (c === '"') { if (t[i + 1] === '"') { cell += '"'; i++; } else q = false; }
      else cell += c;
    } else if (c === '"' && cell === '') q = true;
    else if (c === delim) { row.push(cell); cell = ''; }
    else if (c === '\n' || c === '\r') {
      if (c === '\r' && t[i + 1] === '\n') i++;
      row.push(cell); rows.push(row); row = []; cell = '';
    } else cell += c;
  }
  if (cell !== '' || row.length) { row.push(cell); rows.push(row); }
  return rows.filter((r) => r.some((c) => c.trim() !== ''));
}

function firstLine(t) {
  let q = false;
  for (let i = 0; i < t.length && i < 20000; i++) {
    if (t[i] === '"') q = !q;
    else if (!q && (t[i] === '\n' || t[i] === '\r')) return t.slice(0, i);
  }
  return t.slice(0, 20000);
}

/** HTML-Tabelle (Jira Server: „Excel (alle Felder)“ ist HTML mit .xls-Endung). */
function readHtml(text) {
  const doc = new DOMParser().parseFromString(text, 'text/html');
  const tables = [...doc.querySelectorAll('table')];
  if (!tables.length) return [];
  const t = doc.getElementById('issuetable') || tables.sort((a, b) => b.rows.length - a.rows.length)[0];
  const cellText = (td) => {
    const html = td.innerHTML.replace(/<br\s*\/?>/gi, '\n').replace(/<\/(p|div|li|h\d)>/gi, '\n');
    const d = doc.createElement('div');
    d.innerHTML = html;
    return d.textContent.replace(/[ \t ]+/g, ' ').replace(/\n\s*\n\s*\n+/g, '\n\n').trim();
  };
  return [...t.rows].map((tr) => [...tr.cells].map(cellText)).filter((r) => r.some(Boolean));
}

/* ---------- xlsx: ZIP + XML, mit dem eingebauten Entpacker des Browsers ---------- */

async function readXlsx(buf) {
  const files = unzipIndex(buf);
  const get = async (path) => {
    const f = files.get(path) || files.get(path.replace(/^\//, ''));
    return f ? inflate(buf, f) : null;
  };
  const xml = (s) => (s ? new DOMParser().parseFromString(s, 'application/xml') : null);
  const all = (doc, tag) => (doc ? [...doc.getElementsByTagNameNS('*', tag)] : []);

  // Erstes Tabellenblatt finden
  let sheetPath = 'xl/worksheets/sheet1.xml';
  const wb = xml(await get('xl/workbook.xml'));
  const rels = xml(await get('xl/_rels/workbook.xml.rels'));
  const first = all(wb, 'sheet')[0];
  if (first && rels) {
    const rid = first.getAttribute('r:id') || first.getAttributeNS('http://schemas.openxmlformats.org/officeDocument/2006/relationships', 'id');
    const rel = all(rels, 'Relationship').find((r) => r.getAttribute('Id') === rid);
    if (rel) {
      const tg = rel.getAttribute('Target');
      sheetPath = tg.startsWith('/') ? tg.slice(1) : 'xl/' + tg.replace(/^\.\//, '');
    }
  }
  const shared = all(xml(await get('xl/sharedStrings.xml')), 'si').map((si) => all(si, 't').map((t) => t.textContent).join(''));
  const sheet = xml(await get(sheetPath));
  if (!sheet) throw new Error('Kein Tabellenblatt in der Excel-Datei gefunden.');

  const colIdx = (ref) => {
    const letters = String(ref || '').replace(/\d+/g, '');
    let n = 0;
    for (const ch of letters) n = n * 26 + (ch.charCodeAt(0) - 64);
    return n - 1;
  };
  const rows = [];
  for (const r of all(sheet, 'row')) {
    const row = [];
    let next = 0;
    for (const c of all(r, 'c')) {
      const ref = c.getAttribute('r');
      const i = ref ? colIdx(ref) : next;
      next = i + 1;
      const type = c.getAttribute('t');
      const v = all(c, 'v')[0]?.textContent ?? '';
      let val;
      if (type === 's') val = shared[+v] ?? '';
      else if (type === 'inlineStr') val = all(c, 't').map((t) => t.textContent).join('');
      else if (type === 'b') val = v === '1' ? 'TRUE' : 'FALSE';
      else val = v;
      row[i] = val;
    }
    rows.push(Array.from(row, (x) => x ?? ''));
  }
  return rows.filter((r) => r.some((c) => String(c).trim() !== ''));
}

function unzipIndex(buf) {
  const dv = new DataView(buf);
  let eocd = -1;
  for (let i = buf.byteLength - 22; i >= Math.max(0, buf.byteLength - 70000); i--) {
    if (dv.getUint32(i, true) === 0x06054b50) { eocd = i; break; }
  }
  if (eocd < 0) throw new Error('Die Excel-Datei ist beschädigt.');
  const count = dv.getUint16(eocd + 10, true);
  let p = dv.getUint32(eocd + 16, true);
  const dec = new TextDecoder();
  const files = new Map();
  for (let k = 0; k < count && dv.getUint32(p, true) === 0x02014b50; k++) {
    const method = dv.getUint16(p + 10, true);
    const csize = dv.getUint32(p + 20, true);
    const nlen = dv.getUint16(p + 28, true), xlen = dv.getUint16(p + 30, true), clen = dv.getUint16(p + 32, true);
    const off = dv.getUint32(p + 42, true);
    const name = dec.decode(new Uint8Array(buf, p + 46, nlen));
    files.set(name, { method, csize, off });
    p += 46 + nlen + xlen + clen;
  }
  return files;
}

async function inflate(buf, f) {
  const dv = new DataView(buf);
  const start = f.off + 30 + dv.getUint16(f.off + 26, true) + dv.getUint16(f.off + 28, true);
  const data = new Uint8Array(buf, start, f.csize);
  if (f.method === 0) return new TextDecoder().decode(data);
  if (f.method !== 8 || typeof DecompressionStream === 'undefined') throw new Error('Dieser Browser kann die Excel-Datei nicht entpacken. Bitte als .csv exportieren.');
  const stream = new Blob([data]).stream().pipeThrough(new DecompressionStream('deflate-raw'));
  return new Response(stream).text();
}

/* ---------- Tabelle → Items ---------- */

/** Kopfzeile finden (Jira setzt manchmal Titelzeilen davor) und Spalten zuordnen. */
export function analyze(rows) {
  let hi = 0;
  for (let i = 0; i < Math.min(rows.length, 12); i++) {
    if (rows[i].some((c) => FIELDS[0].names.includes(norm(c)))) { hi = i; break; }
  }
  const header = (rows[hi] || []).map((h, i) => String(h || '').trim() || `Spalte ${i + 1}`);
  const map = guessMap(header);
  // Keine Kopfzeile erkannt? Dann ist die erste Zeile schon Inhalt, Titel = längste Spalte.
  let body = rows.slice(hi + 1);
  if (map.title < 0) {
    body = rows.slice(hi);
    const width = Math.max(...rows.map((r) => r.length));
    const sample = body.slice(0, 30);
    // Spalte mit Jira-Keys (ABC-12) erkennen – die ist dann sicher nicht der Titel.
    const KEY = /^[A-Z][A-Z0-9_]+-\d+$/;
    let keyCol = -1;
    for (let c = 0; c < width && keyCol < 0; c++) {
      const vals = sample.map((r) => String(r[c] || '').trim()).filter(Boolean);
      if (vals.length && vals.filter((x) => KEY.test(x)).length / vals.length >= 0.8) keyCol = c;
    }
    if (keyCol >= 0 && map.key < 0) map.key = keyCol;
    let best = 0, bestLen = -1;
    for (let c = 0; c < width; c++) {
      if (c === map.key) continue;
      const len = sample.reduce((a, r) => a + String(r[c] || '').length, 0);
      if (len > bestLen) { bestLen = len; best = c; }
    }
    map.title = best;
    header.forEach((_, i) => { header[i] = `Spalte ${i + 1}`; });
  }
  return { header, map, body };
}

export function guessMap(header) {
  const h = header.map(norm);
  const map = {};
  const used = new Set();
  for (const f of FIELDS) {
    map[f.id] = -1;
    // erst exakte Treffer, dann „enthält“ – aber nur für eindeutige, lange Namen
    // („name“ steckt auch in „Project name“, „id“ in „Sprint id“)
    for (const pass of ['eq', 'has']) {
      for (const n of f.names) {
        if (pass === 'has' && n.length < 8 && !n.includes(' ')) continue;
        const i = h.findIndex((x, k) => !used.has(k) && (pass === 'eq' ? x === n : x.includes(n)));
        if (i >= 0) { map[f.id] = i; used.add(i); break; }
      }
      if (map[f.id] >= 0) break;
    }
  }
  return map;
}

/** Jira-Wiki-Markup grob in lesbaren Text. */
export function cleanMarkup(t) {
  return String(t || '').replace(/\r/g, '')
    .replace(/\{(code|noformat|quote|panel|expand)(:[^}]*)?\}/g, '')
    .replace(/\{color(:[^}]*)?\}/g, '')
    .replace(/^h[1-6]\.\s*/gm, '')
    .replace(/\[([^|\]]+)\|[^\]]+\]/g, '$1')
    .replace(/\[~accountid:[^\]]+\]/g, '@…')
    .replace(/^\s*[*#]+\s+/gm, '• ')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

export function toItems(body, map) {
  const at = (r, id) => (map[id] >= 0 ? String(r[map[id]] ?? '').trim() : '');
  return body.map((r) => ({
    key: at(r, 'key'), title: at(r, 'title').replace(/\s+/g, ' '), type: at(r, 'type'),
    desc: cleanMarkup(at(r, 'desc')), ac: cleanMarkup(at(r, 'ac')), sp: at(r, 'sp').replace(/\.0+$/, ''),
    status: at(r, 'status'), prio: at(r, 'prio'), parent: at(r, 'parent'),
  })).filter((x) => x.title);
}
