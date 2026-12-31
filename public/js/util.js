// Kleine Helfer.

import { icon } from './formats.js';

export const esc = (s) =>
  String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

const ALPH = 'abcdefghijkmnpqrstuvwxyz23456789';
export function uid(n = 10) {
  const a = crypto.getRandomValues(new Uint8Array(n));
  let s = '';
  for (const b of a) s += ALPH[b & 31];
  return s;
}

export const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
export const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

export function throttle(fn, ms) {
  let last = 0, timer = null, args = null;
  return (...a) => {
    args = a;
    const rem = ms - (Date.now() - last);
    if (rem <= 0) {
      clearTimeout(timer); timer = null; last = Date.now(); fn(...args);
    } else if (!timer) {
      timer = setTimeout(() => { timer = null; last = Date.now(); fn(...args); }, rem);
    }
  };
}

/** Erst ausführen, wenn ms lang nichts mehr kommt, bei Dauerbetrieb aber spätestens nach max. */
export function debounce(fn, ms, max = Infinity) {
  let t = null, since = 0;
  return (...a) => {
    if (t) clearTimeout(t); else since = Date.now();
    t = setTimeout(() => { t = null; fn(...a); }, Math.max(0, Math.min(ms, since + max - Date.now())));
  };
}

export function hash(str) {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 16777619); }
  return h >>> 0;
}

// Neun Zeichen in drei Gruppen, zum Beispiel „K7M-R4T-XH9“: rund 3,8 Billionen Codes. Ohne Selbstlaute, damit keine Wörter entstehen,
// und ohne Ziffern, die man mit Buchstaben verwechselt (0/O, 1/I, 2/Z, 5/S, 8/B).
const CODE_ALPH = 'BCDFGHJKMNPQRSTVWXYZ34679';
const pick = (n) => crypto.getRandomValues(new Uint32Array(1))[0] % n;
const inThrees = (c) => c.match(/.{3}/g).join('-');
export const genCode = () => inThrees(Array.from({ length: 9 }, () => CODE_ALPH[pick(CODE_ALPH.length)]).join(''));

/** Von Hand eingegeben: Striche und Leerzeichen dürfen fehlen oder woanders stehen. Andere Codes (Räume von früher) bleiben, wie sie sind. */
export function typedCode(c) {
  const code = normCode(c), plain = code.replace(/-/g, '');
  return plain.length === 9 && [...plain].every((x) => CODE_ALPH.includes(x)) ? inThrees(plain) : code;
}

// Codes werden Teil der Peer-ID: nur A-Z, 0-9 und Bindestrich.
export function normCode(c) {
  return String(c || '').trim().toUpperCase()
    .replace(/Ä/g, 'AE').replace(/Ö/g, 'OE').replace(/Ü/g, 'UE').replace(/ß/g, 'SS')
    .replace(/[\s_]+/g, '-').replace(/[^A-Z0-9-]/g, '').replace(/-+/g, '-').replace(/^-|-$/g, '')
    .slice(0, 24);
}

export function fmtTime(ms) {
  const s = Math.max(0, Math.ceil(ms / 1000));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}

/** Anzahl der Teilnehmenden als Text. */
export const ppl = (n) => `${n} ${n === 1 ? 'Person' : 'Teilnehmende'}`;

/** So lang darf ein Name sein. Was darin steht, ist frei: Aus Namen wird nichts abgeleitet. */
export const NAME_MAX = 40;

export function initials(name) {
  const w = String(name || '').split(/\s+/).map((x) => x.replace(/[^\p{L}\p{N}]/gu, '')).filter(Boolean); // „Kim (Team A)“ wird KT, nicht K(
  return ((w[0]?.[0] || '?') + (w[1]?.[0] || '')).toUpperCase();
}

/** Rund mit Kürzel bei Menschen, eckig mit Roboterkopf bei einer KI. */
export const avatar = (p, cls = '') =>
  `<span class="av ${cls}${p.role === 'ai' ? ' ai' : ''}" style="--c:${esc(p.color)}" title="${esc(p.name)}">${p.role === 'ai' ? icon('bot') : esc(initials(p.name))}</span>`;

export function ago(ts) {
  const m = Math.round((Date.now() - ts) / 60000);
  if (m < 1) return 'gerade eben';
  if (m < 60) return `vor ${m} min`;
  const h = Math.round(m / 60);
  return h < 24 ? `vor ${h} h` : `vor ${Math.round(h / 24)} T`;
}

/** Restzeit bis zu einem Zeitpunkt: „noch 5 Tage“, am letzten Tag in Stunden. */
export function left(ts) {
  const h = Math.max(1, Math.ceil((ts - Date.now()) / 3600000));
  return h < 24 ? `noch ${h} h` : `noch ${Math.round(h / 24)} ${Math.round(h / 24) === 1 ? 'Tag' : 'Tage'}`;
}

let fieldNo = 0;
/**
 * Attribute für ein Textfeld ohne Vorschläge des Browsers: `<input ${field('name')} …>`.
 * Safari übergeht autocomplete="off" und bietet bei „Name“, „Titel“ usw. Kontaktdaten an. Nur Felder, die es für
 * Suchfelder hält („search“ als Wort in name oder id), lässt es in Ruhe. Darum steht das Wort in der id.
 */
export const field = (name) => `name="${name}" id="search-${name}-${++fieldNo}" autocomplete="off"`;

export async function copyText(t) {
  try { await navigator.clipboard.writeText(t); return true; } catch { /* Fallback unten */ }
  const ta = document.createElement('textarea');
  ta.value = t; ta.style.position = 'fixed'; ta.style.opacity = '0';
  document.body.appendChild(ta); ta.select();
  let ok = false;
  try { ok = document.execCommand('copy'); } catch { ok = false; }
  ta.remove();
  return ok;
}

/** Formatiert kopieren: HTML für Confluence, Word & Co., Klartext als Rückfall. */
export async function copyRich(html, plain) {
  try {
    if (window.ClipboardItem && navigator.clipboard?.write) {
      await navigator.clipboard.write([new ClipboardItem({
        'text/html': new Blob([html], { type: 'text/html' }),
        'text/plain': new Blob([plain], { type: 'text/plain' }),
      })]);
      return true;
    }
  } catch { /* Fallback unten */ }
  // Fallback: Kopier-Ereignis abfangen und beide Formate selbst setzen.
  let ok = false;
  const onCopy = (e) => { e.clipboardData.setData('text/html', html); e.clipboardData.setData('text/plain', plain); e.preventDefault(); ok = true; };
  document.addEventListener('copy', onCopy);
  try { document.execCommand('copy'); } catch { ok = false; }
  document.removeEventListener('copy', onCopy);
  return ok;
}

export function download(name, text, type = 'text/markdown;charset=utf-8') {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([text], { type }));
  a.download = name;
  document.body.appendChild(a);
  a.click();
  setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 1000);
}

/** Name an einem Beitrag, als Text fürs Ergebnis. Leer in Räumen von früher. */
export const signer = (n) => (n?.by ? `${n.by}${n.ai ? ' · KI' : ''}` : '');
