// Automatischer Durchlauf: Im Proberaum (public/js/practice.js) wird eine Retro (Start, Stop, Continue) und eine
// Schätzung (Planning Poker, WSJF, Übergabe) von Anfang bis Ende durchgespielt, ohne Browser. Braucht Node ab Version 20, sonst nichts.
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
const { project, AI_INVITERS } = await mod('host.js');
const { FLOWS, flowOf } = await mod('flows.js');
const { pokerStats, deckOf, scaleValues, scalesFor, sliceStats, sliceText, resultOrder, handoverCap, guardCount, guardOk, needsCheck, nextOf } = await mod('estimate.js');
const { estReady } = await mod('ui/estparts.js');
const { parseCsv, analyze, readList } = await mod('importer.js');
const { sampleCsv } = await mod('sample.js');
const { handoverMarkdown, estMarkdown, estCsv } = await mod('export-est.js');
const { toMarkdown } = await mod('export.js');
const { sealRoom } = await mod('rooms.js');
const { pack, unpacker } = await mod('parts.js');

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
      ok(fremd.every((n) => !('by' in n)), 'Beim Sammeln steht schon ein Name an fremden Zetteln');
      ok(sicht(s.modPid).notes.every((n) => n.text && !n.ghost && !('by' in n)), 'Moderation sieht nicht alle Texte oder schon Namen');
      await als(mira.pid, { t: 'note:edit', id: 'probereview', text: 'geändert' });
      gleich(s.notes.probereview.text, 'Reviews noch am selben Tag', 'Mira ändert einen fremden Zettel');
      return '8 Zettel (3 / 3 / 2), Mira liest nur ihre 2';
    });

    await schritt('Reflexion: stapeln, Bühne, Reaktion, Meldung', async () => {
      await gehe('reflect');
      ok(sicht(mira.pid).notes.every((n) => n.text && !n.ghost), 'In der Reflexion sind noch Zettel verdeckt');
      gleich(sicht(mira.pid).notes.find((n) => n.id === 'probereview').by, 'Aylin', 'Name am Zettel nach dem Schreiben');
      // Räume von früher: Dort war Anonymität versprochen, also bleibt es dabei.
      const alt = structuredClone(s);
      delete alt.names;
      ok(project(alt, mira.pid, 0).notes.every((n) => !('by' in n)), 'Raum von früher zeigt Namen');
      sealRoom(Object.assign(alt, { phase: 'ended' }));
      ok(Object.values(alt.notes).every((n) => n.author === null), 'Raum von früher behält nach dem Beenden die Zuordnung');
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
      ok(toMarkdown(sicht(s.modPid)).includes('Reviews noch am selben Tag (Aylin)'), 'Name fehlt am Zettel im Ergebnis');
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
const SOLL = { fib: { 'WEB-12': '3', 'WEB-17': '8' }, tshirt: { 'WEB-12': 'M', 'WEB-17': 'XL' }, noest: { 'WEB-12': '1', 'WEB-17': '1' } };
// #NoEstimates kennt kein „nah beieinander“: Passt das Item für alle, sind sie einig. Sonst reden.
const URTEIL = { noest: ['same', 'unlike'] };

async function poker({ scale, named }) {
  const r = proberaum('est');
  const { s, send, als, gehe, team, wer, sicht } = r, e = s.est;
  const item = (key) => Object.values(e.items).find((i) => i.key === key);
  const soll = SOLL[scale], [einig, uneinig] = URTEIL[scale] || ['close', 'apart'];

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
      gleich([st.verdict, st.suggest], [einig, soll['WEB-12']], 'Auswertung WEB-12');
      sagt(s, `Übernimm den Vorschlag ${st.suggest}`);
      await send({ t: 'e:accept', id: item('WEB-12').id, v: st.suggest });
      gleich([item('WEB-12').state, item('WEB-12').est], ['done', soll['WEB-12']], 'WEB-12 nach dem Übernehmen');
      return `${einig === 'same' ? 'einig' : 'nah beieinander'}, ${st.suggest} übernommen`;
    });

    await schritt('WEB-17: weit auseinander, Runde wiederholen, übernehmen', async () => {
      let st = await runde('WEB-17', 1);
      gleich(st.verdict, uneinig, 'Auswertung WEB-17, Runde 1');
      sagt(s, named ? `Mira (${e.votes[wer('Mira').pid]})` : 'Weit auseinander');
      await send({ t: 'e:revote' });
      sagt(s, 'Runde 2');
      st = await runde('WEB-17', 2);
      gleich([st.verdict, st.suggest], [einig, soll['WEB-17']], 'Auswertung WEB-17, Runde 2');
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

    if (scale === 'noest') await schritt('#NoEstimates: Karten, Urteile, Zählen statt Summe', async () => {
      gleich(deckOf(e), ['1', '∞', '?', '☕'], 'Karten auf der Hand');
      const st = (...x) => { const p = pokerStats(x, e); return [p.verdict, p.suggest, p.outliers]; };
      gleich(st('∞', '∞', '∞'), ['split', '∞', []], 'Alle: zu groß');
      gleich(st('1', '1', '∞'), ['unlike', '1', ['∞']], 'Eine Karte ∞');
      gleich(st('1', '∞'), ['unlike', '∞', ['1', '∞']], 'Gleichstand: im Zweifel zu groß');
      const t = sliceText(sliceStats([{ est: '1' }, { est: '1' }, { est: '∞' }, { est: null }], e, 'poker'));
      gleich([t.main, ...t.warns], ['4 Items · 2 passen', '1 zu groß', '1 offen'], 'Zählung');
      ok(flowOf(sicht(s.modPid)).steps[2].cue[1].includes('Wie viele Items'), 'Regie-Stichworte zum Abschluss passen nicht zur Skala');
      // Im Bucket System gibt es die Skala nicht. Dort gilt Fibonacci.
      gleich(scaleValues({ ...e, method: 'bucket' }), ['1', '2', '3', '5', '8', '13', '21'], 'Eimer trotz #NoEstimates');
      gleich([scalesFor('poker').includes('noest'), scalesFor('bucket').includes('noest')], [true, false], 'Angebot der Skala');
      const text = estMarkdown(sicht(s.modPid));
      ok(text.includes('1 · Passt') && text.includes('Gesamt: **3 Items · 2 passen') && !text.includes('Summe'), 'Export zählt nicht richtig');
      return '2 passen, 1 offen, keine Summe';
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

/* ---------- Schätzen: WSJF mit mehreren Teams ---------- */

async function wsjf({ skala }) {
  const r = proberaum('wsjf');
  const { s, send, gehe, team, wer, sicht } = r, e = s.est;
  const item = (key) => Object.values(e.items).find((i) => i.key === key);
  const liste = () => resultOrder(Object.values(e.items), e.rank, true);
  const voll = (dim) => Object.values(e.items).every((i) => i.wsjf[dim] !== null);
  try {
    await schritt('Vorbereitung: Beispiel-Export läuft durch den Import, vier Leute kommen', async () => {
      const { header, map, body } = analyze(parseCsv(sampleCsv()));
      gleich(['title', 'key', 'type', 'desc', 'ac', 'status', 'prio'].map((k) => header[map[k]]),
        ['Summary', 'Issue key', 'Issue Type', 'Description', 'Custom field (Acceptance Criteria)', 'Status', 'Priority'], 'erkannte Spalten');
      gleich([body.length, body.every((z) => z.length === header.length)], [8, true], 'Zeilen und ihre Breite');
      gleich([e.method, Object.keys(e.items).length, Object.values(e.items).every((i) => i.kind === 'epic')], ['wsjf', 8, true], 'Methode und Epics');
      ok(item('SHOP-108').desc.includes('"kurz anzurufen"') && item('SHOP-101').desc.includes('\n\nZuarbeit: Team B'), 'Anführungszeichen oder Absätze gehen beim Import verloren');
      // Titel sind frei: Teams in Klammern, davor oder gar nicht – nichts wird abgetrennt oder umgedeutet.
      const titel = ['[Team A] Rechnung online bezahlen', '[Team A, C] E-Rechnung einführen', 'Kundendaten zusammenführen (B + C)', 'Team C: Alte Kundensuche ablösen'];
      gleich(['SHOP-101', 'SHOP-115', 'SHOP-119', 'SHOP-127'].map((k) => item(k).title), titel, 'Titel nach dem Import');
      gleich(readList(titel.join('\n')).map((x) => x.title), titel, 'Titel nach dem Einfügen als Liste');
      await send({ t: 'e:cfg', wsjfScale: skala });
      gleich(e.wsjfScale, skala, 'Skala');
      sagt(s, 'Acht Epics');
      await until(() => team().length === 4 && team().every((b) => b.online), 'Team da');
      gleich(team().map((b) => b.name), ['Aylin D., Team A', 'Ben, Test Management', 'Mira, Team B', 'Tom'], 'Namen im Team');
      await send({ t: 'start', f: 'poker' });
      gleich(s.phase, 'lobby', 'Phase nach dem Start mit einer anderen Methode');
      await send({ t: 'start', f: 'wsjf' });
      gleich([s.phase, r.h.step()?.type], ['retro', 'intro'], 'Phase und Schritt nach dem Start');
      return '8 Epics, 4 Leute';
    });

    await schritt('Nutzen: Team legt sieben Karten, an die letzte traut sich niemand', async () => {
      await gehe('bv');
      await r.als(wer('Tom').pid, { t: 'e:place', id: item('SHOP-108').id, b: '3' });
      gleich(item('SHOP-108').wsjf.bv, '3', 'Karte vom Team, ohne dass die Moderation anfängt');
      sagt(s, 'sortiert still');
      await until(() => Object.values(e.items).filter((i) => i.wsjf.bv === null).length === 1, 'sieben Karten');
      sagt(s, 'traut sich niemand');
      await advance(15000);
      gleich(item('SHOP-123').wsjf.bv, null, 'Karte der Moderation');
      await gehe('rank');
      sagt(s, 'Es fehlen noch Werte');
      await gehe('bv');
      await send({ t: 'e:place', id: item('SHOP-123').id, b: '2' });
      sagt(s, 'Weiter zu „Zeitkritikalität“');
      return '7 vom Team, 1 gemeinsam';
    });

    await schritt('Zeit: Aylin will über die E-Rechnung sprechen, die Moderation hakt ab', async () => {
      await gehe('tc');
      await until(() => voll('tc'), 'alle Karten');
      gleich(item('SHOP-115').wsjf.tc, '2', 'E-Rechnung zuerst');
      sagt(s, 'noch nicht einverstanden');
      const er = item('SHOP-115'), aylin = wer('Aylin D., Team A').pid, tom = wer('Tom').pid;
      const fahnen = () => er.flags.map((f) => f.pid);
      await until(() => er.hot, 'Aylin setzt ⚑');
      sagt(s, 'Die Frist ist gesetzlich');
      ok(!estReady(sicht(s.modPid), r.h.step()), '„Weiter“ ist hell, obwohl noch etwas zu besprechen ist');
      // Mehrere Fahnen: mit Namen für alle, jede:r nimmt nur die eigene zurück
      await r.als(tom, { t: 'e:hot', id: er.id, v: true });
      await r.als(tom, { t: 'e:hot', id: er.id, v: true });
      gleich(sicht(wer('Mira, Team B').pid).est.items.find((i) => i.id === er.id).flags, [{ pid: aylin, dim: 'tc' }, { pid: tom, dim: 'tc' }], 'Fahnen in der Sicht des Teams');
      await r.als(tom, { t: 'e:hot', id: er.id, v: false });
      gleich([er.hot, fahnen()], [true, [aylin]], 'Fahnen, nachdem Tom seine zurücknimmt');
      await send({ t: 'e:place', id: er.id, b: '8' });
      await r.als(tom, { t: 'e:hot', id: er.id, v: true });
      await send({ t: 'e:hot', id: er.id, v: false });
      gleich([er.hot, fahnen()], [false, []], 'Fahnen nach „Besprochen“');
      sagt(s, 'Weiter zu');
      return '2 Fahnen, besprochen, von 2 auf 8';
    });

    await schritt('Risiko und Größe: alle Karten liegen, die kleinste Stufe ist in jeder Spalte besetzt', async () => {
      for (const dim of ['rr', 'size']) { await gehe(dim); await until(() => voll(dim), `Spalte ${dim}`); }
      for (const dim of ['bv', 'tc', 'rr', 'size']) ok(Object.values(e.items).some((i) => i.wsjf[dim] === '1'), `Kleinste Stufe fehlt in ${dim}`);
      return '4 Spalten vollständig';
    });

    await schritt('Rangfolge: Bezahlen liegt vorn, der nötige Login weit hinten', async () => {
      await gehe('rank');
      gleich(liste().map((i) => i.key.slice(5)), ['101', '123', '112', '115', '108', '119', '104', '127'], 'Rangfolge');
      sagt(s, 'Der steht erst auf Platz 7');
      return 'Platz 1 wartet auf Platz 7';
    });

    await schritt('Abschluss: Login vorziehen, Strich setzen, beenden', async () => {
      await gehe('close');
      sagt(s, 'Zieh „[Team B] Einheitlicher Login“');
      ok(flowOf(sicht(wer('Mira, Team B').pid)).steps[s.stepIdx].cue.some((c) => c.includes('jedes beteiligte Team')), 'Regie fragt nicht nach den beteiligten Teams');
      const login = item('SHOP-104').id;
      await send({ t: 'e:rank', order: [login, ...liste().map((i) => i.id).filter((id) => id !== login)] });
      sagt(s, 'Setz den Strich');
      await send({ t: 'e:rank', cut: 6 });
      sagt(s, 'Dann haben wir Zeit');
      await until(() => Object.keys(s.roti).length === 4, 'vier Bewertungen');
      const csv = estCsv(sicht(s.modPid)).split('\r\n');
      ok(csv[0].includes('Nutzen;Zeitkritikalität;Risikoabbau & Chancen;Cost of Delay;Jobgröße;WSJF'), 'Spalten im Export heißen anders als im Raum');
      ok(csv[1].includes('SHOP-104') && csv[0].includes('WSJF-Rang'), 'Export ohne eigene Reihenfolge oder WSJF-Rang');
      ok(csv.some((z) => z.includes('[Team A, C] E-Rechnung einführen')), 'Export verändert Titel');
      await send({ t: 'end' });
      gleich(s.phase, 'ended', 'Phase nach „Beenden“');
      return 'Login vor Bezahlen, 6 über dem Strich';
    });

    await aufraeumen(r);
  } catch (err) {
    if (!(err instanceof Abbruch)) throw err;
  } finally {
    if (!r.s.sealed) await r.schliessen().catch(() => {});
    clock.q.clear();
  }
}

/** Eigener Export im Proberaum: Das Team schätzt auch Items, die es nicht kennt. */
async function wsjfEigene() {
  const r = proberaum('wsjf');
  const { s, send, gehe } = r, e = s.est;
  try {
    await schritt('40 eigene Items: Team füllt alle vier Spalten', async () => {
      await send({ t: 'e:clear' });
      sagt(s, 'eigenen Export');
      await send({ t: 'e:add', items: Array.from({ length: 40 }, (_, i) => ({ key: `ABC-${i}`, title: `Thema ${i}`, type: 'Epic' })) });
      sagt(s, 'Deine Items');
      await until(() => Object.values(s.people).length === 5, 'Team da');
      await send({ t: 'start', f: 'wsjf' });
      for (const dim of ['bv', 'tc', 'rr', 'size']) {
        await gehe(dim);
        await until(() => Object.values(e.items).every((i) => i.wsjf[dim] !== null), `Spalte ${dim}`, 20000);
        ok(Object.values(e.items).some((i) => i.wsjf[dim] === '1'), `Kleinste Stufe fehlt in ${dim}`);
      }
      await gehe('rank');
      sagt(s, 'Höchster Wert zuerst');
      await gehe('close');
      await send({ t: 'end' });
      return 'je Spalte höchstens 20 s';
    });
    await aufraeumen(r);
  } catch (err) {
    if (!(err instanceof Abbruch)) throw err;
  } finally {
    if (!r.s.sealed) await r.schliessen().catch(() => {});
    clock.q.clear();
  }
}

/* ---------- Ausrichten: Übergabe ---------- */

// Der Proberaum kennt aus „Ausrichten“ keine Methode. Für diese Läufe macht der Test ihn zur Rubrik „Ausrichten“ und öffnet ihm
// eine Methode daraus: gleicher Tisch, andere Karten. Das erfundene Team legt dieselben Plätze wie beim Poker,
// hier sind es Stufen 0–4 (WEB-12: 2, 2, 2, 3 · WEB-17: erst 3, 3, 2, 4, dann 4, 4, 3, 4 · WEB-23: nur „?“).
function ausrichten(flow) {
  const r = proberaum('est');
  Object.assign(r.s, { kind: 'decide' });
  r.s.practice.flow = flow;
  return r;
}

async function uebergabe() {
  const r = ausrichten('handover');
  const { s, send, als, team, wer, sicht } = r, e = s.est;
  const item = (key) => Object.values(e.items).find((i) => i.key === key);
  const schrittZu = (key) => send({ t: 'goto', i: FLOWS.handover.steps.findIndex((x) => x.key === key) });

  async function runde(key, n, vorDemAufdecken) {
    gleich([e.items[e.current]?.key, e.round], [key, n], 'Item und Runde');
    await until(() => team().every((b) => e.votes[b.pid] != null), `Karten für ${key}`);
    if (vorDemAufdecken) await vorDemAufdecken();
    await send({ t: 'e:reveal' });
    return pokerStats(Object.values(e.votes), e);
  }

  try {
    await schritt('Vorbereitung: Übergabe wählen, Stufen statt Skala, ⚠ auf der Hand', async () => {
      await send({ t: 'e:cfg', method: 'handover' });
      gleich(e.method, 'handover', 'Methode');
      await send({ t: 'e:cfg', method: 'wsjf' }); // Schätzen gehört nicht zur Rubrik „Ausrichten“
      gleich(e.method, 'handover', 'Methode nach WSJF-Wunsch im Raum „Ausrichten“');
      gleich(deckOf(e), ['0', '1', '2', '3', '4', '?', '⚠', '☕'], 'Karten auf der Hand');
      // Im Zweifel die vorsichtigere Stufe: unterer Median statt oberer wie beim Poker
      gleich([pokerStats(['1', '3'], e).suggest, pokerStats(['1', '3'], { method: 'poker', scale: 'fib', range: [0, 6] }).suggest], ['1', '3'], 'Vorschlag bei 1 und 3: Übergabe, Poker');
      await until(() => team().length === 4 && team().every((b) => b.online), 'Team da');
      await send({ t: 'start', f: 'handover' });
      gleich([s.phase, s.formatId, r.h.step()?.type], ['retro', 'handover', 'intro'], 'Phase, Methode und Schritt nach dem Start');
      // Leitplanken im Regel-Schritt: abhaken darf nur die Moderation
      for (const k of ['sec', 'checks', 'integ', 'rights']) await send({ t: 'e:guard', k, v: true });
      await als(wer('Tom').pid, { t: 'e:guard', k: 'decide', v: true });
      await send({ t: 'e:guard', k: 'nix', v: true });
      gleich([guardCount(e), guardOk(e), sicht(wer('Tom').pid).est.guard.sec], [4, false, true], 'Leitplanken (Anzahl, vollständig, Sicht von Tom)');
      return '3 Items, 4 Leute, 4 von 5 Leitplanken';
    });

    await schritt('WEB-12: Steckbrief, Deckel aus Leitplanken und Prüfweg, nur Stufen lassen sich übernehmen', async () => {
      await schrittZu('handover');
      const st = await runde('WEB-12', 1);
      gleich([st.verdict, st.suggest], ['close', '2'], 'Auswertung WEB-12');
      const id = item('WEB-12').id, tom = wer('Tom').pid;
      // Steckbrief: alle dürfen schreiben, höchstens 280 Zeichen. Wer zuletzt schrieb, steht daneben (briefBy).
      await als(tom, { t: 'e:brief', id, k: 'goal', text: 'Login klappt auch mit Umlauten. ' + 'x'.repeat(400) });
      await als(tom, { t: 'e:brief', id, k: 'wer', text: 'gibt es nicht' });
      gleich([item('WEB-12').brief.goal.length, 'wer' in item('WEB-12').brief], [280, false], 'Steckbrief (Länge, fremdes Feld)');
      gleich(sicht(wer('Mira').pid).est.items.find((i) => i.id === id).briefBy, { goal: { mine: false, by: 'Tom' } }, 'Steckbrief: zuletzt geschrieben');
      // Deckel: Leitplanken fehlen, dann der Prüfweg. Ohne Deckel wäre 3 der Vorschlag.
      const hoch = ['3', '3', '4'];
      let cap = handoverCap(item('WEB-12'), e);
      gleich([cap?.why, pokerStats(hoch, e, cap).suggest, pokerStats(hoch, e, cap).uncapped], [['guard', 'check'], '2', '3'], 'Deckel ohne Leitplanken und Prüfweg');
      gleich([pokerStats(['4', '4'], e, cap).verdict, pokerStats(['4', '4'], e, null).verdict], ['capped', 'same'], 'Einig auf 4: mit und ohne Deckel');
      await send({ t: 'e:guard', k: 'decide', v: true });
      gleich(handoverCap(item('WEB-12'), e)?.why, ['check'], 'Deckel mit allen Leitplanken, ohne Prüfweg');
      await send({ t: 'e:brief', id, k: 'check', text: 'Login-Test im Prüfskript' });
      cap = handoverCap(item('WEB-12'), e);
      gleich([cap, pokerStats(hoch, e, cap).suggest], [null, '3'], 'Ohne Deckel');
      for (const v of ['⚠', '?', '☕', '5']) await send({ t: 'e:accept', id, v });
      gleich([item('WEB-12').state, item('WEB-12').est], ['open', null], 'WEB-12 nach Sonderkarten statt Stufe');
      // Das Team darf über dem Vorschlag übernehmen: Prüfweg steht, also 3
      await send({ t: 'e:accept', id, v: '3' });
      gleich([item('WEB-12').state, item('WEB-12').est, item('WEB-12').oneway, needsCheck(item('WEB-12'))], ['done', '3', false, false], 'WEB-12 nach dem Übernehmen');
      return 'Deckel 2 → 3 mit Prüfweg, 3 · Stichprobe übernommen';
    });

    await schritt('WEB-17: Tom spielt ⚠, Vorschlag höchstens Stufe 2, Item merkt sich die Einbahnstraße', async () => {
      let st = await runde('WEB-17', 1);
      gleich(st.verdict, 'apart', 'Auswertung WEB-17, Runde 1');
      await send({ t: 'e:revote' });
      const tom = wer('Tom').pid;
      st = await runde('WEB-17', 2, () => als(tom, { t: 'e:vote', v: '⚠' }));
      gleich([st.verdict, st.special['⚠'], st.suggest], ['oneway', 1, '2'], 'Auswertung WEB-17, Runde 2');
      await send({ t: 'e:accept', id: item('WEB-17').id, v: st.suggest });
      gleich([item('WEB-17').est, item('WEB-17').oneway], ['2', true], 'WEB-17 (Stufe, Einbahnstraße)');
      return 'Stufe 2 statt 4, ⚠ gemerkt';
    });

    await schritt('WEB-23: nur Fragezeichen, nicht bereit', async () => {
      const st = await runde('WEB-23', 1);
      gleich(st.verdict, 'special', 'Auswertung WEB-23');
      await send({ t: 'e:park', id: item('WEB-23').id, why: 'notready' });
      gleich(item('WEB-23').state, 'notready', 'WEB-23');
      return 'zurückgestellt';
    });

    await schritt('Abschluss: Strich zählt statt zu summieren, Übergabe-Liste mit Leitplanken und Steckbrief', async () => {
      await schrittZu('close');
      await send({ t: 'e:rank', cut: 2 });
      const v = sicht(s.modPid), order = resultOrder(v.est.items, v.est.rank, false);
      const oben = sliceText(sliceStats(order.slice(0, 2), v.est, 'handover'));
      gleich([oben.main, oben.warns], ['2 Items · 2 an Agenten', ['1 ⚠ Einbahnstraße']], 'Am Strich');
      // Stufe 4 ohne Prüfweg fällt am Strich auf, Stufe 0 geht nicht an Agenten
      const probe = sliceText(sliceStats([{ est: '4', brief: {} }, { est: '0', brief: {} }], v.est, 'handover'));
      gleich([probe.main, probe.warns], ['2 Items · 1 an Agenten', ['1 ohne Prüfweg']], 'Strich mit Stufe 4 ohne Prüfweg');
      const md = handoverMarkdown(v);
      for (const t of ['# Übergabe: ', 'frag, statt zu raten', '## Gilt für alle', 'Leitplanken 5 von 5', '- [x] **Sicherheit**', '## 2 · Prüfen', '## 3 · Stichprobe', '### WEB-12 · ', '- **Prüfweg:** Login-Test im Prüfskript', '- **Ziel:** Login klappt', '⚠ Einbahnstraße', '## Später (unter dem Strich)', '## Nachjustieren', 'Was mussten wir zweimal erklären?', '_Über dem Strich: 2 Items · 2 an Agenten · 1 ⚠ Einbahnstraße._'])
        ok(md.includes(t), `Übergabe-Liste ohne „${t}“`);
      ok(!md.includes('## 4 · Abgeben') && !md.includes('Aufmerksamkeit'), 'Übergabe-Liste hat eine leere Stufe oder noch die Aufmerksamkeit');
      const em = estMarkdown(v);
      ok(em.includes('| Stufe |') && em.includes('2 · Prüfen ⚠') && em.includes('Kontext fehlt'), 'Markdown-Ergebnis ohne Stufe mit Namen oder ohne „Kontext fehlt“');
      ok(estCsv(v).split('\r\n')[0].includes(';Ziel;Grenzen;Prüfweg;Frag, wenn …;'), 'CSV ohne Steckbrief-Spalten');
      await send({ t: 'end' });
      gleich(s.phase, 'ended', 'Phase nach „Beenden“');
      return '2 an Agenten, 1 ⚠ über dem Strich, Liste mit Leitplanken';
    });

    await aufraeumen(r);
  } catch (err) {
    if (!(err instanceof Abbruch)) throw err;
  } finally {
    if (!r.s.sealed) await r.schliessen().catch(() => {});
    clock.q.clear();
  }
}

/* ---------- Ausrichten: Wert-Check ---------- */

// Gleiche Plätze wie bei der Übergabe, hier Belegstufen: WEB-12 landet bei 2 (beobachtet → probieren),
// bei WEB-17 spielt Tom „✕“ und das Team lässt es, WEB-23 ist unklar.
async function wertcheck() {
  const r = ausrichten('value');
  const { s, send, als, team, wer, sicht } = r, e = s.est;
  const item = (key) => Object.values(e.items).find((i) => i.key === key);
  const schrittZu = (key) => send({ t: 'goto', i: FLOWS.value.steps.findIndex((x) => x.key === key) });

  async function runde(key, n, vorDemAufdecken) {
    gleich([e.items[e.current]?.key, e.round], [key, n], 'Item und Runde');
    await until(() => team().every((b) => e.votes[b.pid] != null), `Karten für ${key}`);
    if (vorDemAufdecken) await vorDemAufdecken();
    await send({ t: 'e:reveal' });
    return pokerStats(Object.values(e.votes), e);
  }

  try {
    await schritt('Vorbereitung: Wert-Check wählen, Belege statt Skala, ✕ auf der Hand', async () => {
      await send({ t: 'e:cfg', method: 'value' });
      gleich(e.method, 'value', 'Methode');
      gleich(deckOf(e), ['0', '1', '2', '3', '4', '?', '✕', '☕'], 'Karten auf der Hand');
      gleich(['1', '2', '4', '✕'].map((x) => nextOf('value', x)?.name), ['Lernen', 'Probieren', 'Bauen', 'Lassen'], 'Nächster Schritt je Stufe');
      await until(() => team().length === 4 && team().every((b) => b.online), 'Team da');
      await send({ t: 'start', f: 'value' });
      gleich([s.phase, s.formatId, r.h.step()?.type], ['retro', 'value', 'intro'], 'Phase, Methode und Schritt nach dem Start');
      return '3 Items, 4 Leute';
    });

    await schritt('WEB-12: Wette mit Namen, Signal fehlt erst, Stufe 2 heißt probieren', async () => {
      await schrittZu('value');
      const st = await runde('WEB-12', 1);
      gleich([st.verdict, st.suggest], ['close', '2'], 'Auswertung WEB-12');
      const id = item('WEB-12').id, tom = wer('Tom').pid;
      await als(tom, { t: 'e:brief', id, k: 'who', text: 'Neue Kund:innen im Support gesehen. ' + 'x'.repeat(400) });
      await als(tom, { t: 'e:brief', id, k: 'check', text: 'Feld der Übergabe' });
      gleich([item('WEB-12').brief.who.length, 'check' in item('WEB-12').brief], [280, false], 'Wette (Länge, Feld der Übergabe)');
      gleich(sicht(wer('Mira').pid).est.items.find((i) => i.id === id).briefBy.who, { mine: false, by: 'Tom' }, 'Wette: zuletzt geschrieben');
      for (const v of ['⚠', '?', '☕', '5']) await send({ t: 'e:accept', id, v });
      gleich([item('WEB-12').state, item('WEB-12').est], ['open', null], 'WEB-12 nach fremden Karten');
      await send({ t: 'e:accept', id, v: '2' });
      gleich([item('WEB-12').est, needsCheck(item('WEB-12'), 'value')], ['2', true], 'WEB-12 übernommen, noch ohne Signal');
      await send({ t: 'e:brief', id, k: 'signal', text: 'Weniger Rückfragen im Support' });
      gleich(needsCheck(item('WEB-12'), 'value'), false, 'WEB-12 mit Signal');
      return '2 · Beobachtet → Probieren, Signal steht';
    });

    await schritt('WEB-17: Tom spielt ✕, „Lassen?“ statt „Einig“, das Team lässt es', async () => {
      let st = await runde('WEB-17', 1);
      gleich(st.verdict, 'apart', 'Auswertung WEB-17, Runde 1');
      await send({ t: 'e:revote' });
      st = await runde('WEB-17', 2, () => als(wer('Tom').pid, { t: 'e:vote', v: '✕' }));
      gleich([st.verdict, st.special['✕']], ['drop', 1], 'Auswertung WEB-17, Runde 2');
      gleich([pokerStats(['✕', '✕'], e).verdict, pokerStats(['✕', '✕'], e).suggest], ['drop', '✕'], 'Nur ✕ auf dem Tisch');
      await send({ t: 'e:accept', id: item('WEB-17').id, v: '✕' });
      gleich([item('WEB-17').est, needsCheck(item('WEB-17'), 'value'), nextOf('value', item('WEB-17').est)?.k], ['✕', false, 'drop'], 'WEB-17 gelassen');
      return 'Lassen, braucht kein Signal';
    });

    await schritt('WEB-23: nur Fragezeichen, Bedarf unklar', async () => {
      const st = await runde('WEB-23', 1);
      gleich(st.verdict, 'special', 'Auswertung WEB-23');
      await send({ t: 'e:park', id: item('WEB-23').id, why: 'notready' });
      gleich(item('WEB-23').state, 'notready', 'WEB-23');
      return 'zurückgestellt';
    });

    await schritt('Abschluss: Strich zählt Belege, Wetten zum Nachschauen im Ergebnis', async () => {
      await schrittZu('close');
      await send({ t: 'e:rank', cut: 2 });
      const v = sicht(s.modPid), order = resultOrder(v.est.items, v.est.rank, false);
      const oben = sliceText(sliceStats(order.slice(0, 2), v.est, 'value'));
      gleich([oben.main, oben.warns], ['2 Items · 1 belegt', ['1 ✕ Lassen']], 'Am Strich');
      const probe = sliceText(sliceStats([{ est: '0', brief: {} }, { est: '3', brief: { signal: 'Umsatz' } }, { est: '4', brief: {} }], v.est, 'value'));
      gleich([probe.main, probe.warns], ['3 Items · 2 belegt', ['1 erst lernen', '2 ohne Signal']], 'Strich mit Vermutung und fehlendem Signal');
      const em = estMarkdown(v);
      for (const t of ['| Stufe |', '2 · Beobachtet', '✕ · Lassen', 'Bedarf unklar', '## Wetten zum Nachschauen', 'Stufe 2 · Beobachtet → **Probieren**', '- **Signal:** Weniger Rückfragen im Support', '- **Für wen:** Neue Kund:innen'])
        ok(em.includes(t), `Markdown-Ergebnis ohne „${t}“`);
      ok(!em.includes('### WEB-17'), 'Gelassenes Item steht bei den Wetten');
      ok(estCsv(v).split('\r\n')[0].includes(';Stufe;Nächster Schritt;Status;Für wen;Signal;Kleinster Versuch;Nachschauen;'), 'CSV ohne Wette oder nächsten Schritt');
      await send({ t: 'end' });
      gleich(s.phase, 'ended', 'Phase nach „Beenden“');
      return '1 belegt, 1 gelassen über dem Strich, Wetten im Ergebnis';
    });

    await aufraeumen(r);
  } catch (err) {
    if (!(err instanceof Abbruch)) throw err;
  } finally {
    if (!r.s.sealed) await r.schliessen().catch(() => {});
    clock.q.clear();
  }
}

/* ---------- KI als Gast ---------- */

async function kiGast() {
  const r = proberaum('est');
  const { h, s, send, als, team, wer, sicht } = r;
  const post = [];
  const rein = async (id, m) => { h.t.send = ((alt) => (cid, x) => (cid === id ? post.push(x) : alt?.call(h.t, cid, x)))(h.t.send); h.onData(id, { t: 'join', secret: 'x'.repeat(16), ...m }); await settle(); };
  try {
    await schritt('Beitreten: eigene Rolle, zählt nirgends mit', async () => {
      await until(() => team().length === 4, 'vier Leute');
      await rein('ki', { name: 'Klara', ki: 'gibtesnicht1' });
      gleich([post.at(-1).code, !!wer('Klara')], ['ticket', false], 'KI mit falschem Schlüssel');
      const ben = wer('Ben').pid;
      await als(ben, { t: 'agent' });
      gleich([sicht(ben).aiLink, sicht(ben).ticket, sicht(s.modPid).aiLink], [false, null, true], 'Fürs Erste bekommt nur die Moderation einen KI-Link');
      AI_INVITERS.add('part'); // Ab hier für alle: Der Weg für Teilnehmende ist fertig und soll es bleiben.
      await als(ben, { t: 'agent' });
      const ki = sicht(ben).ticket;
      await als(ben, { t: 'agent' });
      ok(ki && sicht(ben).ticket === ki, 'Der KI-Link bleibt nicht derselbe');
      ok(!JSON.stringify([sicht(wer('Mira').pid), sicht(s.modPid)]).includes(ki), 'Andere sehen den Schlüssel');
      await rein('ki0', { name: 'Karla', ki });
      await rein('ki', { name: 'Klara', ki });
      const v0 = sicht(wer('Mira').pid), k = v0.people.find((x) => x.name === 'Klara');
      gleich([k.by, k.from, v0.log.at(-1).k, v0.log.at(-1).ai], ['Ben', ben, 'ai', true], '„Dazugeholt von Ben“ für alle sichtbar');
      ok(!v0.people.some((x) => x.name === 'Karla') && post.some((x) => x.code === 'kicked'), 'Zweite KI über denselben Link löst die erste nicht ab');
      gleich([wer('Klara')?.role, team().length], ['ai', 4], 'Rolle der KI und Zahl der Teilnehmenden');
      await send({ t: 'start', f: 'poker' });
      await send({ t: 'goto', i: FLOWS.poker.steps.findIndex((x) => x.type === 'poker') });
      ok(!sicht(s.modPid).est.voting.seats.some((x) => x.name === 'Klara'), 'KI sitzt beim Poker am Tisch');
      return 'nicht unter den Stimmen';
    });
    await schritt('Notiz ja, alles andere nein', async () => {
      const ki = wer('Klara').pid, id = s.est.current;
      await als(ki, { t: 'e:note', id, text: 'Was passiert bei einem Ausfall?' });
      const n = sicht(wer('Mira').pid).est.items.find((i) => i.id === id).notes.at(-1);
      gleich([n.by, n.ai, n.mine], ['Klara', true, false], 'Kennzeichen der KI an der Notiz');
      const vorher = JSON.stringify([s.est.votes[ki], s.est.items[id].dor, s.est.items[id].brief, Object.keys(s.est.items).length, s.people[ki].watch]);
      const krit = s.est.dor.sets.story[0].id;
      for (const m of [{ t: 'e:vote', v: '3' }, { t: 'e:dor', id, c: krit, v: 1 }, { t: 'e:brief', id, k: 'goal', text: 'x' }, { t: 'e:add', items: [{ title: 'x' }] }, { t: 'e:watch', v: false }, { t: 'e:reveal' }, { t: 'end' }]) await als(ki, m);
      gleich(JSON.stringify([s.est.votes[ki], s.est.items[id].dor, s.est.items[id].brief, Object.keys(s.est.items).length, s.people[ki].watch]), vorher, 'Stand nach verbotenen Aktionen der KI');
      gleich([s.phase, s.est.revealed], ['retro', false], 'Ablauf nach verbotenen Aktionen der KI');
      const md = estMarkdown(sicht(s.modPid));
      ok(md.includes('Was passiert bei einem Ausfall? (Klara · KI)'), 'KI ist im Ergebnis nicht gekennzeichnet');
      ok(md.includes('4 Leute') || !md.includes('5 Leute'), 'KI zählt im Ergebnis als Person');
      return 'gekennzeichnet, auch im Ergebnis';
    });
    await schritt('Chat: liest mit und antwortet, gekennzeichnet', async () => {
      const ki = wer('Klara').pid;
      await send({ t: 'chat', text: 'Klara, was ist noch offen?' });
      gleich(sicht(ki).log.at(-1).text, 'Klara, was ist noch offen?', 'Frage bei der KI');
      await als(ki, { t: 'chat', text: 'Der Ausfall ist noch offen.' });
      const e = sicht(wer('Mira').pid).log.at(-1);
      gleich([e.by, e.ai], ['Klara', true], 'Antwort der KI');
      ok(sicht(ki).isAi && !sicht(ki).isMod, 'Die KI hat die Sicht der Moderation');
      return 'als „KI“';
    });
    await schritt('Private Frage: sieht nur der eigene Mensch', async () => {
      const ben = wer('Ben').pid, ki = sicht(s.modPid).people.find((x) => x.name === 'Klara').pid, frage = 'Soll ich die offenen Punkte notieren?';
      await als(ki, { t: 'ask', text: frage, opts: [] });
      ok(!sicht(ki).whisper.ask, 'Frage ohne Antworten geht durch');
      await als(ki, { t: 'ask', text: frage, opts: ['Ja', 'Nein', ' ', 'Vier'] });
      const w = sicht(ben).whisper;
      gleich([w.from, w.ask.text, w.ask.opts], ['Klara', frage, ['Ja', 'Nein']], 'Frage beim eigenen Menschen');
      ok(![s.modPid, wer('Mira').pid].some((p) => JSON.stringify(sicht(p)).includes(frage)), 'Andere sehen die private Frage');
      await als(ki, { t: 'ask', text: 'Noch eine?', opts: ['Ja'] });
      gleich(sicht(ben).whisper.ask.text, frage, 'Zweite Frage, solange die erste offen ist');
      await als(wer('Mira').pid, { t: 'answer', id: w.ask.id, i: 0 });
      await als(ben, { t: 'answer', id: w.ask.id, i: 7 });
      gleich(sicht(ki).whisper.ask.pick, null, 'Antwort von Fremden oder eine, die es nicht gibt');
      await als(ben, { t: 'answer', id: w.ask.id, i: 1 });
      gleich([sicht(ki).whisper.ask.pick, sicht(ben).whisper], [1, null], 'Antwort bei der KI, Frage beim Menschen weg');
      await als(ki, { t: 'ask', text: 'Gilt nur jetzt', opts: ['Ok'] });
      const i = s.stepIdx;
      await send({ t: 'goto', i: i - 1 });
      gleich([sicht(ki).whisper.ask.pick, sicht(ben).whisper], ['gone', null], 'Frage nach dem Schrittwechsel');
      await send({ t: 'goto', i });
      await als(wer('Mira').pid, { t: 'ask', text: 'x', opts: ['y'] });
      ok(!s.people[wer('Mira').pid].ask, 'Ein Mensch kann private Fragen stellen');
      ok(!JSON.stringify([s.log, estMarkdown(sicht(ben))]).includes('Gilt nur jetzt'), 'Private Frage steht im Protokoll oder im Export');
      return 'Antwort kommt an, danach weg';
    });
    await schritt('Selbst angemeldet, und der Link nach dem Entfernen', async () => {
      await rein('ki2', { name: 'Kora', ki: '1' });
      const k = sicht(s.modPid).people.find((x) => x.name === 'Kora');
      gleich([k.role, k.by ?? null], ['ai', null], 'KI ohne KI-Link');
      await als(k.pid, { t: 'agent' });
      ok(!sicht(k.pid).ticket, 'Eine KI kann weitere KIs dazuholen');
      const ben = wer('Ben').pid, alt = sicht(ben).ticket;
      await als(ben, { t: 'agent' });
      await rein('ki3', { name: 'Kuno', ki: alt });
      await send({ t: 'kick', pid: wer('Kuno').pid });
      await rein('ki4', { name: 'Kuno', ki: alt });
      gleich([post.at(-1).code, sicht(ben).ticket], ['ticket', null], 'KI-Link nach dem Entfernen');
      await als(ben, { t: 'agent' });
      await rein('ki5', { name: 'Klara', ki: sicht(ben).ticket });
      await send({ t: 'kick', pid: k.pid });
      return 'alter Link gilt nicht mehr';
    });
    await schritt('Keine KI ohne ihren Menschen', async () => {
      const ki = (n) => sicht(s.modPid).people.find((x) => x.name === n);
      await rein('leo', { name: 'Leo' });
      const leo = ki('Leo').pid, geh = async () => { h.drop('leo'); await settle(); }, komm = () => rein('leo', { name: 'Leo', pid: leo });
      await als(leo, { t: 'agent' });
      const link = sicht(leo).ticket;
      await send({ t: 'kick', pid: ki('Klara').pid }); // Platz schaffen, Klara kommt unten wieder
      const lebt = async (ms, ...wer) => { for (let i = 0; i < ms; i += 30000) { for (const c of ['luna', ...wer]) h.onData(c, { t: 'ping' }); await advance(30000); } };
      await rein('luna', { name: 'Luna', ki: link });
      await geh();
      await lebt(120000);
      ok(!!ki('Luna'), 'Die KI geht schon bei einer kurzen Unterbrechung');
      await komm();
      await lebt(180000, 'leo');
      ok(!!ki('Luna'), 'Die KI geht, obwohl ihr Mensch zurück ist');
      await geh();
      await rein('lara', { name: 'Lara', ki: link });
      gleich([post.at(-1).code, !!ki('Lara')], ['away', false], 'KI-Link, während der Mensch weg ist');
      await lebt(180000);
      ok(!ki('Luna'), 'Die KI bleibt ohne ihren Menschen im Raum');
      await komm();
      await rein('luna', { name: 'Luna', ki: link });
      ok(!!ki('Luna'), 'Mit dem Menschen gilt der KI-Link wieder');
      await send({ t: 'kick', pid: leo });
      gleich([!!ki('Leo'), !!ki('Luna')], [false, false], 'Entfernt die Moderation den Menschen, geht die KI mit');
      const ben = wer('Ben').pid;
      await als(ben, { t: 'agent' });
      await rein('ki6', { name: 'Klara', ki: sicht(ben).ticket });
      return 'bleibt bei kurzer Pause, geht danach mit';
    });
    await schritt('Nachträglich als KI kennzeichnen und zurück', async () => {
      const mira = wer('Mira').pid, klara = sicht(s.modPid).people.find((x) => x.name === 'Klara').pid, p = (id) => sicht(s.modPid).people.find((x) => x.pid === id);
      await als(mira, { t: 'e:vote', v: '3' });
      await als(wer('Ben').pid, { t: 'mark', pid: mira, v: true });
      gleich(p(mira).role, 'part', 'Teilnehmende können andere kennzeichnen');
      await send({ t: 'mark', pid: mira, v: true });
      await als(mira, { t: 'e:vote', v: '3' });
      gleich([p(mira).role, s.est.votes[mira] ?? null], ['ai', null], 'Nach dem Kennzeichnen');
      await send({ t: 'mark', pid: mira, v: false });
      await send({ t: 'mark', pid: klara, v: false });
      gleich([p(mira).role, p(klara).role], ['part', 'ai'], 'Zurücknehmen geht nur beim Kennzeichen der Moderation');
      ok(!s.log.some((e) => e.k === 'ai' && e.by === mira), 'Nach dem Zurücknehmen steht noch „als KI dabei“ im Protokoll');
      const kl = klara;
      await als(kl, { t: 'ask', text: 'Zusammenfassen?', opts: ['Ja'] });
      ok(s.people[kl].ask, 'Private Frage nicht gestellt');
      await send({ t: 'end' });
      ok(!s.people[kl].ask, 'Private Frage bleibt nach dem Ende gespeichert');
      return 'Karte zählt nicht mehr';
    });
    await aufraeumen(r);
  } catch (e) {
    if (!(e instanceof Abbruch)) throw e;
  } finally {
    AI_INVITERS.delete('part');
    if (!s.sealed) await r.schliessen().catch(() => {});
    clock.q.clear();
  }
}

/** Proberaum: Der eigene Agent kommt über einen eigenen Link dazu, sonst niemand. */
async function probeAgent() {
  const r = proberaum('est');
  const { h, s, p, send, team, wer, sicht } = r;
  const post = [], zu = [];
  const netz = { send: (id, m) => post.push([id, m]), close: (id) => zu.push(id), destroy: () => zu.push('alles') };
  const rein = async (id, m) => { netz.onConnect(id); netz.onData(id, { t: 'join', secret: 'x'.repeat(16), ...m }); await settle(); };
  try {
    await schritt('Erst der Klick öffnet, und nur für Agenten', async () => {
      await until(() => team().length === 4, 'vier Leute');
      ok(!sicht(s.modPid).practice.open, 'Proberaum ist von selbst offen');
      p.admit(netz, 'LAMA-TEST-123');
      const v = sicht(s.modPid);
      gleich([v.practice.open, v.code], [true, 'LAMA-TEST-123'], 'Offen und Code');
      await rein('a', { name: 'Kim' });
      gleich([post.at(-1), !!wer('Kim')], [['a', { t: 'error', code: 'agents' }], false], 'Mensch am Proberaum');
      await send({ t: 'agent' });
      await rein('probe0', { name: 'Klara', ki: sicht(s.modPid).ticket });
      gleich([wer('Klara').role, team().length, wer('Aylin').online], ['ai', 4, true], 'Agent am Proberaum');
      return 'Mensch abgewiesen, Agent dabei';
    });
    await schritt('Agent antwortet, das Team spielt weiter', async () => {
      await send({ t: 'start', f: 'poker' });
      await send({ t: 'goto', i: FLOWS.poker.steps.findIndex((x) => x.type === 'poker') });
      netz.onData('probe0', { t: 'chat', text: 'Bin da.' });
      netz.onData('probe0', { t: 'e:note', id: s.est.current, text: 'Was ist offen?' });
      await settle();
      gleich([sicht(s.modPid).log.filter((e) => e.k === 'chat').map((e) => [e.by, e.ai])], [[['Klara', true]]], 'Chat des Agenten');
      ok(s.est.items[s.est.current].notes.length === 1, 'Notiz des Agenten fehlt');
      await until(() => team().every((b) => s.est.votes[b.pid] != null), 'Karten des Teams');
      ok(post.some(([id, m]) => id === 'probe0' && m.t !== 'error'), 'Der Agent bekommt keinen Stand');
      await send({ t: 'kick', pid: wer('Klara').pid });
      await advance(400);
      gleich([post.at(-1)[1].code, zu.includes('probe0')], ['kicked', true], 'Agent entfernt');
      await send({ t: 'end' });
      return 'vier Karten liegen, Agent wieder draußen';
    });
    await aufraeumen(r);
    ok(zu.includes('alles'), 'Die Verbindung nach außen bleibt nach dem Verlassen offen');
  } catch (e) {
    if (!(e instanceof Abbruch)) throw e;
  } finally {
    if (!s.sealed) await r.schliessen().catch(() => {});
    clock.q.clear();
  }
}

/** Chat und Protokoll: was mitläuft, was verdeckt bleibt, und ob lange Stände durch die Leitung passen. */
async function chatSchaetzen() {
  const r = proberaum('est');
  const { h, s, send, als, team, wer, sicht } = r;
  const arten = (pid) => sicht(pid).log.map((e) => e.what || e.k);
  try {
    await schritt('Chat ab der Lobby, mit Namen', async () => {
      await until(() => team().length === 4, 'vier Leute');
      await als(wer('Mira').pid, { t: 'chat', text: '  Hallo zusammen  ' });
      await als(wer('Mira').pid, { t: 'chat', text: '   ' });
      const [m] = sicht(s.modPid).log;
      gleich([sicht(s.modPid).log.length, m.k, m.text, m.by, m.mine], [1, 'chat', 'Hallo zusammen', wer('Mira').name, false], 'Nachricht bei der Moderation');
      ok(sicht(wer('Mira').pid).log[0].mine, 'Die eigene Nachricht ist nicht als eigene markiert');
      return 'leere Nachricht zählt nicht';
    });
    await schritt('Schritt, Thema und Notiz mit Verweis', async () => {
      const i = FLOWS.poker.steps.findIndex((x) => x.type === 'poker');
      await send({ t: 'start', f: 'poker' });
      await send({ t: 'goto', i });
      await send({ t: 'goto', i });
      const id = s.est.current;
      await als(wer('Mira').pid, { t: 'e:note', id, text: 'Wer testet das?' });
      const log = sicht(s.modPid).log;
      gleich(log.filter((e) => e.k === 'step').map((e) => e.i), [0, i], 'Schritt-Linien, der doppelte Klick zählt nicht');
      ok(log.some((e) => e.k === 'topic' && e.ref.item === id), 'Das aktuelle Item fehlt im Protokoll');
      const n = log.find((e) => e.what === 'note' && e.ref.item === id);
      gleich([n?.by, n?.ref.note], [wer('Mira').name, s.est.items[id].notes.at(-1).id], 'Verweis auf die Notiz');
      ok(!JSON.stringify(s.log).includes('Wer testet das?'), 'Der Text der Notiz steht als Kopie im Protokoll');
      return 'ohne Kopie des Texts';
    });
    await schritt('Karten bleiben draußen', async () => {
      const vorher = s.log.length;
      await als(wer('Mira').pid, { t: 'e:vote', v: '5' });
      gleich(s.log.slice(vorher).filter((e) => e.by === wer('Mira').pid).length, 0, 'Zeilen nach dem Legen einer Karte');
      return `${arten(s.modPid).length} Einträge`;
    });
    await schritt('Große Stände passen in Teilen durch die Leitung', async () => {
      for (let k = 0; k < 120; k++) await als(wer('Mira').pid, { t: 'chat', text: `Nachricht ${k} „mit“ \"Zeichen\" 👏 `.repeat(6) });
      const m = { t: 'state', s: sicht(s.modPid) }, teile = pack(m), rein = unpacker();
      ok(teile.length > 1 && teile.every((x) => new TextEncoder().encode(JSON.stringify(x)).length < 16300), 'Ein Teil ist zu groß für PeerJS');
      gleich(teile.map(rein).filter(Boolean), [JSON.parse(JSON.stringify(m))], 'Zusammengesetzter Stand');
      gleich(pack({ t: 'ping' }), [{ t: 'ping' }], 'Kleine Nachricht');
      for (let k = 0; k < 400; k++) await als(wer('Mira').pid, { t: 'chat', text: `n${k}` });
      ok(s.log.length <= 400 && s.log.some((e) => e.k === 'step'), 'Obergrenze oder Schritt-Linien stimmen nicht');
      await send({ t: 'end' });
      gleich(s.log.at(-1).k, 'end', 'Letzter Eintrag nach dem Beenden');
      return `${teile.length} Teile`;
    });
    await aufraeumen(r);
  } catch (e) {
    if (!(e instanceof Abbruch)) throw e;
  } finally {
    if (!s.sealed) await r.schliessen().catch(() => {});
    clock.q.clear();
  }
}

async function chatRetro() {
  const r = proberaum('retro');
  const { s, send, als, team, wer, sicht } = r;
  try {
    await schritt('Stilles Schreiben hinterlässt keine Spur, Besprechen schon', async () => {
      await until(() => team().length === 4, 'vier Leute');
      await send({ t: 'start', f: Object.keys(FLOWS).find((k) => FLOWS[k].kind !== 'est' && FLOWS[k].steps.some((x) => x.focus)) });
      const steps = FLOWS[s.formatId].steps, mira = wer('Mira').pid, zone = FLOWS[s.formatId].zones[0];
      const leg = (id) => als(mira, { t: 'note:add', id, x: zone.x + 20, y: zone.y + 120, zone: zone.id, text: `Text ${id}` });
      await send({ t: 'goto', i: steps.findIndex((x) => x.focus) });
      await leg('stiller1');
      ok(s.notes.stiller1, 'Zettel wurde nicht angelegt');
      ok(!s.log.some((e) => e.what === 'sticky'), 'Das Protokoll verrät, wer still schreibt');
      await send({ t: 'goto', i: steps.findIndex((x) => x.type === 'discuss') });
      await leg('offener1');
      await send({ t: 'spot', id: 'stiller1' });
      const log = sicht(wer('Mira').pid).log;
      gleich(log.filter((e) => e.what === 'sticky').map((e) => [e.ref.note, e.mine]), [['offener1', true]], 'Zettel im Protokoll');
      gleich(log.at(-1).ref, { note: 'stiller1' }, 'Thema auf der Bühne');
      await send({ t: 'end' });
      return 'Bühne wird zum Thema';
    });
    await aufraeumen(r);
  } catch (e) {
    if (!(e instanceof Abbruch)) throw e;
  } finally {
    if (!s.sealed) await r.schliessen().catch(() => {});
    clock.q.clear();
  }
}

/** Jemanden entfernen: Verbindung weg, offene Stimmen weg, Beiträge bleiben, kein Rückweg mit den alten Zugangsdaten. */
async function entfernen() {
  const r = proberaum('est');
  const { h, s, send, als, team, wer, sicht } = r;
  const post = [], zu = [];
  const rein = async (id, m) => { h.onData(id, { t: 'join', secret: 'x'.repeat(16), name: 'Robin', pid: 'robin1', ...m }); await settle(); };
  try {
    await schritt('Entfernen: sofort getrennt, Karte zählt nicht mehr', async () => {
      await until(() => team().length === 4, 'vier Leute');
      h.t.send = ((alt) => (cid, x) => (cid.startsWith('gast') ? post.push(x) : alt.call(h.t, cid, x)))(h.t.send);
      h.t.close = ((alt) => (cid) => (cid.startsWith('gast') ? zu.push(cid) : alt.call(h.t, cid)))(h.t.close);
      await rein('gast1');
      await send({ t: 'start', f: 'poker' });
      await send({ t: 'goto', i: FLOWS.poker.steps.findIndex((x) => x.type === 'poker') });
      const id = s.est.current;
      await als('robin1', { t: 'e:note', id, text: 'Bleibt stehen.' });
      await als('robin1', { t: 'e:vote', v: '5' });
      await als(wer('Mira').pid, { t: 'kick', pid: 'robin1' });
      ok(sicht(s.modPid).people.some((x) => x.pid === 'robin1'), 'Teilnehmende können andere entfernen');
      await send({ t: 'kick', pid: s.modPid });
      ok(!s.people[s.modPid].out, 'Die Moderation kann sich selbst entfernen');
      await send({ t: 'kick', pid: 'robin1' });
      const v = sicht(s.modPid);
      gleich([v.people.some((x) => x.pid === 'robin1'), s.est.votes.robin1 ?? null, post.at(-1).code], [false, null, 'kicked'], 'Nach dem Entfernen');
      gleich(v.est.items.find((i) => i.id === id).notes.at(-1).by, 'Robin', 'Name an der Notiz');
      await advance(400);
      gleich(zu, ['gast1'], 'Geschlossene Verbindungen');
      return 'Notiz bleibt mit Namen';
    });
    await schritt('Kein Rückweg von selbst, neu beitreten geht', async () => {
      await rein('gast2');
      gleich([post.at(-1).code, sicht(s.modPid).people.some((x) => x.name === 'Robin')], ['kicked', false], 'Rückkehr mit alten Zugangsdaten');
      await rein('gast3', { pid: 'robin2' });
      ok(sicht(s.modPid).people.some((x) => x.pid === 'robin2'), 'Neu beitreten geht nicht');
      return 'kein Bann';
    });
    await schritt('Proberaum: Das Team macht ohne die entfernte Person weiter', async () => {
      await send({ t: 'kick', pid: wer('Tom').pid });
      await advance(5000);
      ok(!sicht(s.modPid).people.some((x) => x.name === 'Tom'), 'Tom ist von selbst zurück');
      await send({ t: 'kick', pid: 'robin2' });
      await until(() => /Deck|deck/.test(s.practice.say), 'Hinweis zum Aufdecken');
      await send({ t: 'end' });
      return 'niemand wartet';
    });
    await aufraeumen(r);
  } catch (e) {
    if (!(e instanceof Abbruch)) throw e;
  } finally {
    if (!s.sealed) await r.schliessen().catch(() => {});
    clock.q.clear();
  }
}

/* ---------- Los ---------- */

const LAEUFE = [
  ['Retro · Start, Stop, Continue', () => retro()],
  ['Schätzen · Planning Poker · Fibonacci, Karten mit Namen', () => poker({ scale: 'fib', named: true })],
  ['Schätzen · Planning Poker · T-Shirt, anonym aufgedeckt', () => poker({ scale: 'tshirt', named: false })],
  ['Schätzen · Planning Poker · #NoEstimates, passt oder zu groß', () => poker({ scale: 'noest', named: true })],
  ['Schätzen · WSJF · mehrere Teams, klassische Skala', () => wsjf({ skala: 'safe' })],
  ['Schätzen · WSJF · mehrere Teams, einfache Skala', () => wsjf({ skala: 'simple' })],
  ['Schätzen · WSJF · eigener Export', () => wsjfEigene()],
  ['Ausrichten · Übergabe · Leitplanken, Steckbrief, Stufen 0–4 mit Einbahnstraße', () => uebergabe()],
  ['Ausrichten · Wert-Check · Belege 0–4, Wette, Lassen', () => wertcheck()],
  ['Gast · KI mit eigener Rolle', () => kiGast()],
  ['Proberaum · mit eigenem Agenten', () => probeAgent()],
  ['Entfernen · Leute aus dem Raum nehmen', () => entfernen()],
  ['Chat · Schätzen, mit Protokoll', () => chatSchaetzen()],
  ['Chat · Retro, stilles Schreiben', () => chatRetro()],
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
