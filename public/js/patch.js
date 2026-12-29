// Nur schicken, was sich geändert hat. Reine Rechnung ohne Netz und DOM.
// Der Host merkt sich je Verbindung, was er zuletzt geschickt hat, und schickt den Unterschied (flush in host.js).
// Der Gast setzt ihn auf seinen letzten Stand (session.js). Den ganzen Stand gibt es nach jedem Verbinden, und wenn etwas fehlt.
//
// Ein Unterschied hat dieselben Schlüssel wie der Stand selbst. Nur so erkennt safe.js, wo freier Text stehen darf.
//   Objekt: { s: { Schlüssel: neuer Wert }, p: { Schlüssel: Unterschied }, d: [weggefallene Schlüssel] }
//   Liste:  { o: [ab, Anzahl, …], u: [{ i, v: neuer Eintrag } | { i, p: Unterschied }] }
//           o: woher die Einträge der neuen Liste stammen, als Stücke der alten. ab = -1: neu, steht in u. Fehlt o, bleibt die Reihenfolge.
// Listen ohne Kennungen (id oder pid) gehen ganz hinaus.

const isObj = (x) => !!x && typeof x === 'object' && !Array.isArray(x);

/** Kennungen aller Einträge, oder null, wenn einer keine hat oder zwei dieselbe. */
function idsOf(list) {
  const ids = list.map((x) => (isObj(x) ? x.id ?? x.pid : undefined));
  return ids.includes(undefined) || new Set(ids).size < ids.length ? null : ids;
}

function diffList(a, b) {
  const ia = idsOf(a), ib = idsOf(b);
  if (!ia || !ib || !ia.length || !ib.length) return JSON.stringify(a) === JSON.stringify(b) ? undefined : null;
  const at = new Map(ia.map((id, i) => [id, i])), o = [], u = [];
  ib.forEach((id, i) => {
    const from = at.get(id) ?? -1, n = o.length;
    if (n && (from < 0 ? o[n - 2] < 0 : o[n - 2] >= 0 && o[n - 2] + o[n - 1] === from)) o[n - 1]++; else o.push(from, 1);
    if (from < 0) return void u.push({ i, v: b[i] });
    const p = diff(a[from], b[i]);
    if (p) u.push({ i, p });
  });
  const still = o.length === 2 && o[0] === 0 && o[1] === a.length;
  if (still && !u.length) return undefined;
  return { ...(still ? {} : { o }), ...(u.length ? { u } : {}) };
}

/**
 * Unterschied von a nach b. undefined: keiner. null: lässt sich nicht einzeln ausdrücken, b geht ganz hinaus.
 * a kommt aus JSON. b darf noch der lebende Stand sein: Was dort undefined ist, gilt wie in JSON als nicht da.
 */
export function diff(a, b) {
  if (a === b) return undefined;
  if (Array.isArray(a) && Array.isArray(b)) return diffList(a, b);
  if (!isObj(a) || !isObj(b)) return null;
  const s = {}, p = {}, d = Object.keys(a).filter((k) => !Object.hasOwn(b, k) || b[k] === undefined);
  for (const k of Object.keys(b)) {
    if (b[k] === undefined) continue;
    const x = Object.hasOwn(a, k) ? diff(a[k], b[k]) : null;
    if (x === null) s[k] = b[k]; else if (x) p[k] = x;
  }
  const out = { ...(Object.keys(s).length ? { s } : {}), ...(Object.keys(p).length ? { p } : {}), ...(d.length ? { d } : {}) };
  return Object.keys(out).length ? out : undefined;
}

const need = (ok) => { if (!ok) throw new Error('patch'); };
const isIdx = (i, n) => Number.isInteger(i) && i >= 0 && i < n;

/** Unterschied auf a setzen, gibt den neuen Stand zurück. a wird dabei verändert. Passt etwas nicht zusammen: Fehler. */
export function patch(a, x) {
  need(isObj(x));
  if (Array.isArray(a)) {
    let list = a;
    if (x.o !== undefined) {
      need(Array.isArray(x.o) && x.o.length % 2 === 0);
      list = [];
      for (let k = 0; k < x.o.length; k += 2) {
        const from = x.o[k], n = x.o[k + 1];
        need(Number.isInteger(n) && n > 0 && n <= 10000);
        if (from === -1) for (let i = 0; i < n; i++) list.push(undefined);
        else { need(isIdx(from, a.length) && from + n <= a.length); list.push(...a.slice(from, from + n)); }
      }
    }
    for (const e of x.u || []) {
      need(isIdx(e?.i, list.length));
      if (e.p) list[e.i] = patch(list[e.i], e.p); else { need(isObj(e.v)); list[e.i] = e.v; }
    }
    need(!list.includes(undefined));
    return list;
  }
  need(isObj(a));
  for (const k of x.d || []) delete a[k];
  for (const k of Object.keys(x.p || {})) { need(Object.hasOwn(a, k)); a[k] = patch(a[k], x.p[k]); }
  return Object.assign(a, x.s);
}
