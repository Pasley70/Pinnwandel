// Automatischer Durchlauf: Im Proberaum (public/js/practice.js) wird eine Retro (Start, Stop, Continue) und eine
// Schätzung (Planning Poker) von Anfang bis Ende durchgespielt, ohne Browser. Braucht Node ab Version 20, sonst nichts.
//
//   node tools/durchlauf.mjs                 prüft public/js
//   node tools/durchlauf.mjs --js <ordner>   prüft einen anderen Ordner, z. B. eine absichtlich kaputte Kopie
//
// So läuft es schnell, obwohl das erfundene Team seine echten Wartezeiten behält:
//   · Virtuelle Uhr: setTimeout, setInterval und Date laufen hier auf einer eigenen Uhr. Der Test stellt sie vor,
//     statt zu warten. Ein ganzer Durchlauf dauert so Bruchteile einer Sekunde.
//   · In public/js liegt keine package.json. Deshalb kopiert der Test die Module in einen Temp-Ordner und legt dort
//     {"type":"module"} dazu. So braucht Node kein Flag.
//   · fetch antwortet mit 404 (keine config.json, es gelten die Standardwerte). localStorage und sessionStorage
//     sind leere Speicher im Arbeitsspeicher. Am Ende prüft der Test, dass der Proberaum nichts hineingeschrieben hat.
// Die Moderation steuert wie die Oberfläche über die Session. Das Team schickt seine Nachrichten wie gehabt über
// die „Leitung“ aus practice.js. Geprüft werden der Stand im Host, die Sicht einzelner Personen (project) und der
// Satz, den die Regie im Proberaum zeigt.
// Stimmt ein Schritt nicht, steht er mit ✗ in der Ausgabe, und das Skript endet mit Code 1.

import { cpSync, mkdtempSync, realpathSync, rmSync, writeFileSync, existsSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, relative, resolve, sep } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const major = +process.versions.node.split('.')[0];
if (major < 20) {
  console.log(`Hinweis: Durchlauf übersprungen, er braucht Node 20 oder neuer (hier ${process.version}).`);
  process.exit(0);
}

/* ---------- Virtuelle Uhr ---------- */

const clock = { now: Date.UTC(2026, 0, 5, 8, 0), seq: 0, q: new Map() };
const RealDate = Date;
globalThis.Date = class extends RealDate {
  constructor(...a) { super(...(a.length ? a : [clock.now])); }
  static now() { return clock.now; }
};
const plan = (fn, ms, every, args) => {
  const id = ++clock.seq;
  if (typeof fn === 'function') clock.q.set(id, { fn: () => fn(...args), at: clock.now + Math.max(0, +ms || 0), every });
  return id;
};
globalThis.setTimeout = (fn, ms, ...a) => plan(fn, ms, 0, a);
globalThis.setInterval = (fn, ms, ...a) => plan(fn, ms, Math.max(1, +ms || 0), a);
globalThis.clearTimeout = globalThis.clearInterval = (id) => { clock.q.delete(id); };

// Erst alle Microtasks abarbeiten (host.changed() verteilt per queueMicrotask). setImmediate läuft auf der echten Uhr.
const settle = () => new Promise((r) => setImmediate(r));

/** Uhr um ms vorstellen. Fällige Timer laufen der Reihe nach, nach jedem kommen die Microtasks dran. */
async function advance(ms) {
  const end = clock.now + ms;
  for (;;) {
    let next = null;
    for (const [id, t] of clock.q) if (t.at <= end && (!next || t.at < next.t.at)) next = { id, t };
    if (!next) break;
    clock.now = next.t.at;
    if (next.t.every) next.t.at += next.t.every; else clock.q.delete(next.id);
    next.t.fn();
    await settle();
  }
  clock.now = end;
  await settle();
}

/** In Schritten von 100 ms vorstellen, bis test() stimmt. Höchstens max Millisekunden Spielzeit. */
async function until(test, what, max = 60000) {
  const t0 = clock.now;
  while (!test()) {
    if (clock.now - t0 >= max) throw new Fehler(`Nach ${sek(max)} Spielzeit noch nicht so weit: ${what}`);
    await advance(100);
  }
}

/* ---------- Browser-Ersatz ---------- */

class Speicher {
  #m = new Map();
  get length() { return this.#m.size; }
  key(i) { return [...this.#m.keys()][i] ?? null; }
  getItem(k) { return this.#m.has(String(k)) ? this.#m.get(String(k)) : null; }
  setItem(k, v) { this.#m.set(String(k), String(v)); }
  removeItem(k) { this.#m.delete(String(k)); }
  clear() { this.#m.clear(); }
}
const speicher = { localStorage: new Speicher(), sessionStorage: new Speicher() };
for (const [k, v] of Object.entries(speicher)) {
  try { Object.defineProperty(globalThis, k, { value: v, configurable: true, writable: true }); } catch { /* bleibt, wie Node es mitbringt */ }
}
globalThis.fetch = async () => new Response(null, { status: 404 });

/* ---------- Module laden (Kopie mit package.json) ---------- */

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const arg = process.argv.indexOf('--js');
const src = arg > 0 && process.argv[arg + 1] ? resolve(process.argv[arg + 1]) : join(ROOT, 'public', 'js');
if (!existsSync(join(src, 'practice.js'))) {
  console.log(`✗ Durchlauf: ${src}/practice.js nicht gefunden.`);
  process.exit(1);
}
const shown = src.startsWith(ROOT + sep) ? relative(ROOT, src) : src;
const tmp = realpathSync(mkdtempSync(join(tmpdir(), 'pinnwandel-durchlauf-')));
process.on('exit', () => rmSync(tmp, { recursive: true, force: true }));
cpSync(src, join(tmp, 'js'), { recursive: true });
writeFileSync(join(tmp, 'js', 'package.json'), '{ "type": "module" }\n');
const mod = (f) => import(pathToFileURL(join(tmp, 'js', f)).href);

const { openPractice } = await mod('practice.js');
const { project } = await mod('host.js');
const { FLOWS } = await mod('flows.js');
const { pokerStats } = await mod('estimate.js');

/* ---------- Prüfhilfen ---------- */

class Fehler extends Error {}
const sek = (ms) => `${(ms / 1000).toFixed(1).replace('.', ',')} s`;
const ok = (cond, msg) => { if (!cond) throw new Fehler(msg); };
/** Fehlermeldung: bei verletzten Regeln nur der Satz, bei Abstürzen die ersten Zeilen der Spur – mit Pfaden ins Original. */
const spur = (e) => (e instanceof Fehler ? e.message
  : String(e?.stack || e).split(pathToFileURL(join(tmp, 'js')).href).join(shown).split('\n').slice(0, 4).join('\n'));
const gleich = (ist, soll, was) => {
  const a = JSON.stringify(ist), b = JSON.stringify(soll);
  if (a !== b) throw new Fehler(`${was}: ${a} statt ${b}`);
};
/** Der Satz der Regie im Proberaum passt zum Stand. */
const sagt = (s, stichwort) => ok(s.practice?.say?.includes(stichwort), `Regie sagt „${s.practice?.say || ''}“, erwartet war „${stichwort}“`);

let schritte = 0, fehler = 0;
/** Ein Schritt: läuft, gibt eine kurze Beschreibung zurück und wird mit ✓ oder ✗ ausgegeben. */
async function schritt(name, fn) {
  const t0 = clock.now;
  try {
    const info = await fn();
    schritte++;
    console.log(`  ✓ ${name}${info ? ` – ${info}` : ''} (${sek(clock.now - t0)})`);
  } catch (e) {
    fehler++;
    console.log(`  ✗ ${name}: ${spur(e)}`);
    throw new Abbruch();
  }
}
class Abbruch extends Error {}

/** Öffnet einen Proberaum wie die App und liefert die Griffe für den Test. */
function proberaum(kind) {
  const p = openPractice(kind);
  const h = p.host, s = h.state, flow = FLOWS[s.practice.flow];
  const fx = [];
  p.session.on('fx', (m) => fx.push(m));
  return {
    p, h, s, fx,
    send: async (m) => { p.session.send(m); await settle(); }, // wie ein Klick der Moderation
    als: async (pid, m) => { h.receive(pid, m); await settle(); }, // wie eine Nachricht eines Gasts
    gehe: async (key) => {
      const i = flow.steps.findIndex((x) => x.key === key);
      ok(i >= 0, `Schritt „${key}“ fehlt im Ablauf`);
      p.session.send({ t: 'goto', i });
      await settle();
    },
    team: () => Object.values(s.people).filter((x) => x.role === 'part'),
    wer: (name) => Object.values(s.people).find((x) => x.name === name),
    sicht: (pid) => project(s, pid, 0),
    // Wie teardown() in app.js: Session zu, Host zu, Team stoppen. Danach darf keine Uhr mehr laufen.
    async schliessen() {
      p.session.close(); h.destroy(); p.stop();
      await advance(1000);
      return clock.q.size;
    },
  };
}

async function aufraeumen(r) {
  await schritt('Schließen: keine Uhr läuft weiter, nichts gespeichert', async () => {
    const offen = await r.schliessen();
    gleich(offen, 0, 'Timer nach dem Schließen');
    for (const [k, v] of Object.entries(speicher)) gleich(v.length, 0, `Einträge in ${k}`);
    ok(r.s.sealed, 'Raum ist nach dem Schließen nicht versiegelt');
    return 'Ergebnis versiegelt';
  });
}

/* ---------- Retro: Start, Stop, Continue ---------- */

async function retro() {
  const r = proberaum('retro');
  const { s, send, als, gehe, team, wer, sicht } = r;
  const zettel = () => Object.values(s.notes);
  const summe = (n) => Object.values(n.dots).reduce((a, b) => a + b, 0);
  const punkteVon = (pid) => zettel().reduce((a, n) => a + (n.dots[pid] || 0), 0);
  try {
    await schritt('Lobby: Team kommt und wählt, Moderation deckt auf und startet', async () => {
      sagt(s, 'Dein Team kommt dazu');
      await until(() => team().length === 4 && team().every((b) => b.online && s.votes[b.pid]), 'vier Stimmen');
      sagt(s, 'Alle haben gewählt');
      gleich(sicht(s.modPid).votes.tally, null, 'Ergebnis vor dem Aufdecken');
      await send({ t: 'reveal' });
      const tally = sicht(s.modPid).votes.tally;
      gleich([tally.ssc.length, tally.wwj], [3, ['Mira']], 'Stimmen für Start, Stop, Continue und für Was? So what? Jetzt?');
      sagt(s, 'Starte damit');
      await send({ t: 'start', f: 'wwj' });
      gleich(s.phase, 'lobby', 'Phase nach dem Start mit einem anderen Format');
      await send({ t: 'start', f: 'ssc' });
      gleich([s.phase, r.h.step()?.type], ['retro', 'intro'], 'Phase und Schritt nach dem Start');
      sagt(s, 'Los geht');
      return '4 Stimmen, 3 × Start, Stop, Continue';
    });

    const mira = wer('Mira');
    await schritt('Sammeln: acht Zettel, fremde bleiben verdeckt', async () => {
      await gehe('collect');
      sagt(s, 'Dein Team schreibt');
      await send({ t: 'note:add', id: 'modzettel01', x: 34, y: 640, zone: 'start', az: 'start', text: 'Mehr Pausen zwischen Meetings' });
      ok(s.notes.modzettel01, 'Zettel der Moderation fehlt');
      await until(() => team().every((b) => b.done), 'alle fertig');
      sagt(s, 'Alle sind fertig');
      const vomTeam = zettel().filter((n) => n.author !== s.modPid);
      gleich(vomTeam.length, 8, 'Zettel vom Team');
      ok(vomTeam.every((n) => n.text), 'Zettel vom Team ohne Text');
      const proFeld = Object.fromEntries(['start', 'stop', 'continue'].map((z) => [z, vomTeam.filter((n) => n.zone === z).length]));
      gleich(proFeld, { start: 3, stop: 3, continue: 2 }, 'Zettel je Feld');
      const v = sicht(mira.pid).notes, fremd = v.filter((n) => !n.mine);
      gleich([v.length - fremd.length, fremd.length], [2, 7], 'eigene und fremde Zettel in Miras Sicht');
      ok(fremd.every((n) => n.ghost && !('text' in n)), 'Mira kann beim Sammeln fremde Zettel lesen');
      ok(sicht(s.modPid).notes.every((n) => n.text && !n.ghost), 'Moderation sieht nicht alle Texte');
      await als(mira.pid, { t: 'note:edit', id: 'probereview', text: 'geändert' });
      gleich(s.notes.probereview.text, 'Reviews noch am selben Tag', 'Mira ändert einen fremden Zettel');
      return '8 Zettel (3 / 3 / 2), Mira liest nur ihre 2';
    });

    await schritt('Reflexion: stapeln, Bühne, Reaktion, Meldung', async () => {
      await gehe('reflect');
      ok(sicht(mira.pid).notes.every((n) => n.text && !n.ghost), 'In der Reflexion sind noch Zettel verdeckt');
      sagt(s, 'Zieh den einen auf den anderen');
      await send({ t: 'note:move', id: 'probepull', onto: 'probereview', x: 0, y: 0 });
      gleich(s.notes.probepull.in, 'probereview', 'Stapel „Pull Requests“ auf „Reviews“');
      sagt(s, 'Bühne starten');
      await send({ t: 'spot', id: 'probepull' });
      gleich(s.spotlight, 'probereview', 'Bühne zeigt den Stapel');
      await until(() => r.fx.some((m) => m.t === 'react') && mira.hand, 'Reaktion und Meldung');
      sagt(s, 'Mira meldet sich');
      await send({ t: 'lower', pid: mira.pid });
      gleich(mira.hand, 0, 'Miras Hand nach „Dran gewesen“');
      sagt(s, 'zum nächsten Zettel');
      const re = r.fx.find((m) => m.t === 'react');
      return `Stapel aus 2 Zetteln, Reaktion ${re.e}, Mira war dran`;
    });

    await schritt('Punkten: je drei Punkte, Summen nur für die Moderation', async () => {
      await gehe('vote');
      sagt(s, 'punktet still');
      await until(() => team().every((b) => punkteVon(b.pid) === 3), 'alle Punkte vergeben');
      sagt(s, 'Alle Punkte sind vergeben');
      await als(mira.pid, { t: 'dot', id: 'probecake', d: 1 });
      gleich(punkteVon(mira.pid), 3, 'Miras Punkte nach einem vierten Versuch');
      gleich(zettel().reduce((a, n) => a + summe(n), 0), 12, 'Punkte insgesamt');
      gleich(summe(s.notes.modzettel01), 1, 'Punkte auf dem Zettel der Moderation');
      const top = zettel().filter((n) => !n.in).sort((a, b) => summe(b) - summe(a))[0];
      gleich([top.id, summe(top)], ['probereview', 5], 'Top-Thema');
      ok(sicht(mira.pid).notes.every((n) => n.dots === null), 'Gäste sehen beim Punkten schon Summen');
      gleich(sicht(s.modPid).notes.find((n) => n.id === 'probereview').dots, 5, 'Summe in der Sicht der Moderation');
      return '12 Punkte, Top-Thema „Reviews“ mit 5';
    });

    await schritt('Actions: Ben schlägt eine vor, die Moderation leitet eine ab', async () => {
      await gehe('actions');
      sagt(s, 'Ableiten');
      await until(() => s.actions.length === 1, 'Action vom Team');
      gleich([s.actions[0].owner, s.actions[0].ref], ['Ben', 'probeagenda'], 'Bens Action');
      await send({ t: 'act:add', text: 'Reviews noch am selben Tag', owner: 'Mira', due: 'Freitag', ref: 'probepull' });
      gleich(s.actions.length, 2, 'Actions');
      gleich(s.actions[1].ref, 'probereview', 'Bezug der Action (Stapel statt einzelnem Zettel)');
      sagt(s, 'Ein Schritt, ein Name, ein Termin');
      return '2 Actions';
    });

    await schritt('Abschluss: ROTI, dann beenden', async () => {
      await gehe('close');
      sagt(s, 'Dein Team bewertet');
      await until(() => Object.keys(s.roti).length === 4, 'vier Bewertungen');
      sagt(s, 'Alle haben bewertet');
      const roti = sicht(s.modPid).roti;
      gleich([roti.count, roti.avg], [4, 4], 'ROTI (Anzahl, Schnitt)');
      await send({ t: 'end' });
      gleich(s.phase, 'ended', 'Phase nach „Beenden“');
      return 'ROTI 4,0 aus 4 Stimmen';
    });

    await aufraeumen(r);
  } catch (e) {
    if (!(e instanceof Abbruch)) throw e;
  } finally {
    if (!r.s.sealed) await r.schliessen().catch(() => {});
    clock.q.clear();
  }
}

/* ---------- Schätzen: Planning Poker ---------- */

// Was das erfundene Team je Skala am Ende schätzt (Plätze auf der Skala stehen in practice.js).
const SOLL = { fib: { 'WEB-12': '3', 'WEB-17': '8' }, tshirt: { 'WEB-12': 'M', 'WEB-17': 'XL' } };

async function poker({ scale, named }) {
  const r = proberaum('est');
  const { s, send, als, gehe, team, wer, sicht } = r, e = s.est;
  const item = (key) => Object.values(e.items).find((i) => i.key === key);
  const soll = SOLL[scale];

  /** Eine Runde: alle wählen verdeckt, die Moderation deckt auf. Liefert die Auswertung. */
  async function runde(key, n) {
    gleich([e.items[e.current]?.key, e.round], [key, n], 'Item und Runde');
    await until(() => team().every((b) => e.votes[b.pid] != null), `Karten für ${key}`);
    for (const p of [s.people[s.modPid], wer('Tom')]) {
      const v = sicht(p.pid).est.voting;
      ok(v.count === 4 && v.cards === null && v.seats.every((x) => x.voted && x.v === null), `${p.name} sieht Karten vor dem Aufdecken`);
    }
    sagt(s, 'Deck auf');
    await send({ t: 'e:reveal' });
    const v = sicht(s.modPid).est.voting, karten = team().map((b) => e.votes[b.pid]);
    gleich(v.cards.length, 4, 'aufgedeckte Karten');
    if (named) gleich(team().map((b) => v.seats.find((x) => x.pid === b.pid)?.v), karten, 'Karten mit Namen');
    else ok(v.seats.every((x) => x.v === null), 'Anonym aufgedeckt, aber Karten stehen bei Namen');
    const tom = wer('Tom').pid, vorher = e.votes[tom];
    await als(tom, { t: 'e:vote', v: karten.find((x) => x !== vorher) ?? '?' });
    gleich(e.votes[tom], vorher, 'Toms Karte nach dem Aufdecken');
    return pokerStats(Object.values(e.votes), e);
  }

  try {
    await schritt('Vorbereitung: drei Items, Team kommt, Planning Poker startet', async () => {
      gleich(Object.values(e.items).map((i) => i.key).sort(), ['WEB-12', 'WEB-17', 'WEB-23'], 'Items');
      sagt(s, 'Drei Beispiel-Items');
      await send({ t: 'e:cfg', scale, named });
      gleich([e.scale, e.named], [scale, named], 'Skala und Aufdecken mit Namen');
      await until(() => team().length === 4 && team().every((b) => b.online), 'Team da');
      await send({ t: 'start', f: 'bucket' });
      gleich(s.phase, 'lobby', 'Phase nach dem Start mit einer anderen Methode');
      await send({ t: 'start', f: 'poker' });
      gleich([s.phase, r.h.step()?.type], ['retro', 'intro'], 'Phase und Schritt nach dem Start');
      sagt(s, 'Los geht');
      return '3 Items, 4 Leute';
    });

    await schritt('WEB-12: verdeckt wählen, aufdecken, Vorschlag übernehmen', async () => {
      await gehe('poker');
      sagt(s, 'wählt verdeckt');
      const st = await runde('WEB-12', 1);
      gleich([st.verdict, st.suggest], ['close', soll['WEB-12']], 'Auswertung WEB-12');
      sagt(s, `Übernimm den Vorschlag ${st.suggest}`);
      await send({ t: 'e:accept', id: item('WEB-12').id, v: st.suggest });
      gleich([item('WEB-12').state, item('WEB-12').est], ['done', soll['WEB-12']], 'WEB-12 nach dem Übernehmen');
      return `nah beieinander, ${st.suggest} übernommen`;
    });

    await schritt('WEB-17: weit auseinander, Runde wiederholen, übernehmen', async () => {
      let st = await runde('WEB-17', 1);
      gleich(st.verdict, 'apart', 'Auswertung WEB-17, Runde 1');
      sagt(s, named ? `Mira (${e.votes[wer('Mira').pid]})` : 'Weit auseinander');
      await send({ t: 'e:revote' });
      sagt(s, 'Runde 2');
      st = await runde('WEB-17', 2);
      gleich([st.verdict, st.suggest], ['close', soll['WEB-17']], 'Auswertung WEB-17, Runde 2');
      await send({ t: 'e:accept', id: item('WEB-17').id, v: st.suggest });
      gleich([item('WEB-17').est, item('WEB-17').rounds], [soll['WEB-17'], 2], 'WEB-17 (Schätzung, Runden)');
      return `2 Runden, ${st.suggest} übernommen`;
    });

    await schritt('WEB-23: nur Fragezeichen, nicht bereit', async () => {
      const st = await runde('WEB-23', 1);
      gleich(st.verdict, 'special', 'Auswertung WEB-23');
      sagt(s, 'Nicht bereit');
      await send({ t: 'e:park', id: item('WEB-23').id, why: 'notready' });
      gleich([item('WEB-23').state, e.current], ['notready', null], 'WEB-23 und aktuelles Item');
      sagt(s, 'Alle Items sind durch');
      return 'zurückgestellt';
    });

    await schritt('Abschluss: Zuversicht, Strich, beenden', async () => {
      await gehe('close');
      sagt(s, 'setz den Strich');
      await until(() => Object.keys(s.roti).length === 4, 'vier Bewertungen');
      gleich(Object.values(s.roti).sort(), [3, 4, 4, 5], 'Zuversicht');
      await send({ t: 'e:rank', cut: 2 });
      gleich(e.cut, 2, 'Strich');
      sagt(s, 'über dem Strich');
      await send({ t: 'end' });
      gleich(s.phase, 'ended', 'Phase nach „Beenden“');
      return `WEB-12 = ${soll['WEB-12']}, WEB-17 = ${soll['WEB-17']}, WEB-23 nicht bereit`;
    });

    await aufraeumen(r);
  } catch (err) {
    if (!(err instanceof Abbruch)) throw err;
  } finally {
    if (!r.s.sealed) await r.schliessen().catch(() => {});
    clock.q.clear();
  }
}

/* ---------- Los ---------- */

const LAEUFE = [
  ['Retro · Start, Stop, Continue', () => retro()],
  ['Schätzen · Planning Poker · Fibonacci, Karten mit Namen', () => poker({ scale: 'fib', named: true })],
  ['Schätzen · Planning Poker · T-Shirt, anonym aufgedeckt', () => poker({ scale: 'tshirt', named: false })],
];
const start = performance.now(), spiel0 = clock.now;
console.log(`Durchlauf im Proberaum (${shown})`);
for (const [titel, fn] of LAEUFE) {
  console.log(titel);
  try { await fn(); } catch (e) { fehler++; console.log(`  ✗ unerwarteter Fehler: ${spur(e)}`); clock.q.clear(); }
}
const spiel = clock.now - spiel0, echt = performance.now() - start;
const dauer = `Spielzeit ${Math.floor(spiel / 60000)}:${String(Math.round((spiel % 60000) / 1000)).padStart(2, '0')} min, echt ${sek(echt)}`;
if (fehler) {
  console.log(`✗ Durchlauf: ${fehler} Fehler (${dauer}).`);
  process.exit(1);
}
console.log(`✓ Durchlauf: ${LAEUFE.length} Abläufe, ${schritte} Schritte in Ordnung (${dauer}).`);
process.exit(0);
