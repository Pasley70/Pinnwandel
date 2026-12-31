// Automatischer Durchlauf: Im Proberaum (public/js/practice.js) wird eine Retro (Start, Stop, Continue) und eine
// Schätzung (Planning Poker, Aufwand-Nutzen-Matrix, WSJF, Übergabe), dazu ein Double Diamond (mit und ohne erfundenes Team) und eine Story Map, von Anfang bis Ende durchgespielt, ohne Browser. Braucht Node ab Version 20, sonst nichts.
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
import { isDeepStrictEqual } from 'node:util';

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
const { Host, project, AI_INVITERS } = await mod('host.js');
const { FLOWS, flowOf, KINDS, KIND_ORDER, idsOf } = await mod('flows.js');
const { pokerStats, deckOf, briefOf, scaleValues, scalesFor, SCALES, sliceStats, sliceText, resultOrder, handoverCap, guardCount, guardOk, needsCheck, nextOf, rankingOf, wsjfScale } = await mod('estimate.js');
const { matrixHtml } = await mod('ui/matrix.js');
const { estReady } = await mod('ui/estparts.js');
const { aiBelow } = await mod('ui/common.js');
const { avatar, genCode, normCode, typedCode, initials } = await mod('util.js');
const { agentInvite, agentTask } = await mod('ui/agentui.js');
const { AI_ROLES, OWN_ROLE, ROLE_MAX, roleByName, swapRole } = await mod('airoles.js');
const { parseCsv, analyze, readList } = await mod('importer.js');
const { sampleCsv } = await mod('sample.js');
const { handoverMarkdown, estMarkdown, estHtml, estCsv } = await mod('export-est.js');
const { toMarkdown, toHtml, toCsv, fileName } = await mod('export.js');
const { addBreaks, itemPlan, restDue } = await mod('breaks.js');
const { formatOf, stageOrder } = await mod('formats.js');
const { computeLayout } = await mod('layout.js');
const { gridStatus, gridReady } = await mod('grid.js');
const { sourceUrl, isLoose } = await mod('cards.js');
const { briefText, parseReturn, drift } = await mod('briefing.js');
const { sealRoom, loadHosted, forgetHosted } = await mod('rooms.js');
const { offerAgentApi } = await mod('agent.js');
const { pack, unpacker } = await mod('parts.js');
const { safeMessage } = await mod('safe.js');
const { diff, patch } = await mod('patch.js');
const { NetSession, LocalSession } = await mod('session.js');

// In jedem Ablauf nebenbei: Was der Host verschickt, übersteht die Prüfung an der Leitung (safe.js) unverändert.
// Steht hier ein Pfad, fehlt ein Feld mit freiem Text in der Liste TEXT.
const verloren = new Set();
const unterschied = (a, b, pfad = '') => {
  if (a && b && typeof a === 'object' && typeof b === 'object') for (const k of Object.keys(a)) unterschied(a[k], b[k], `${pfad}.${/^\d+$/.test(k) ? '*' : k}`);
  else if (a !== b) verloren.add(pfad);
};
const leitung = (s) => {
  const roh = JSON.stringify({ t: 'state', s }), rein = safeMessage(JSON.parse(roh));
  if (JSON.stringify(rein) !== roh) unterschied(JSON.parse(roh), rein); // nur dann einzeln vergleichen, sonst dauert es
};
// Ebenfalls nebenbei: Der Unterschied zum vorigen Stand derselben Person, durch die Leitung geschickt und angewandt, ergibt den neuen (patch.js).
const letzte = new WeakMap(); // Raum -> { Person: letzter Stand }
const abweichung = new Set();
let unterschiede = 0;
const nachbau = (h, pid, s) => {
  if (!letzte.has(h)) letzte.set(h, {});
  const alle = letzte.get(h), soll = JSON.parse(JSON.stringify(s)), d = alle[pid] && diff(alle[pid], s);
  if (d) {
    unterschiede++;
    let ist; try { ist = patch(alle[pid], safeMessage(JSON.parse(JSON.stringify({ t: 'patch', d }))).d); } catch (e) { ist = e.message; }
    if (!isDeepStrictEqual(ist, soll)) abweichung.add(`${h.state.kind}, Schritt ${h.state.stepIdx + 1}`);
  } else if (alle[pid] && !isDeepStrictEqual(alle[pid], soll)) abweichung.add('Änderung übersehen');
  alle[pid] = soll;
};
let reihum = 0; // je Stand die Moderation und eine weitere Person, reihum. Alle wären zu langsam
const flush = Host.prototype.flush;
Host.prototype.flush = function () { const alle = Object.keys(this.state.people); for (const pid of new Set([this.modPid, alle[reihum++ % alle.length]])) { const s = project(this.state, pid, 0); leitung(s); nachbau(this, pid, s); } return flush.call(this); };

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
      const vomTeam = zettel().filter((n) => n.author !== s.modPid);
      gleich(vomTeam.length, 8, 'Zettel vom Team');
      ok(vomTeam.every((n) => n.text), 'Zettel vom Team ohne Text');
      const proFeld = Object.fromEntries(['start', 'stop', 'continue'].map((z) => [z, vomTeam.filter((n) => n.zone === z).length]));
      gleich(proFeld, { start: 3, stop: 3, continue: 2 }, 'Zettel je Feld');
      const v = sicht(mira.pid).notes, fremd = v.filter((n) => !n.mine);
      gleich([v.length - fremd.length, fremd.length], [2, 7], 'eigene und fremde Zettel in Miras Sicht');
      ok(fremd.every((n) => n.ghost && !('text' in n)), 'Mira kann beim Sammeln fremde Zettel lesen');
      ok(fremd.every((n) => !('by' in n)), 'Beim Sammeln steht schon ein Name an fremden Zetteln');
      const modSicht = sicht(s.modPid).notes;
      gleich(modSicht.filter((n) => n.text).map((n) => n.id), ['modzettel01'], 'Texte in der Sicht der Moderation beim Sammeln');
      ok(modSicht.filter((n) => !n.mine).every((n) => n.ghost && !('text' in n) && !('by' in n)), 'Moderation liest beim Sammeln fremde Zettel oder Namen');
      const vorher = JSON.stringify(s.notes.probereview);
      await send({ t: 'note:move', id: 'probereview', x: 400, y: 300, az: 'stop' });
      await send({ t: 'note:move', id: 'probereview', onto: 'modzettel01' });
      await send({ t: 'note:move', id: 'modzettel01', onto: 'probereview' });
      await send({ t: 'note:del', id: 'probereview' });
      gleich([JSON.stringify(s.notes.probereview), s.notes.modzettel01.in], [vorher, null], 'Moderation ändert einen verdeckten Zettel');
      await als(mira.pid, { t: 'note:edit', id: 'probereview', text: 'geändert' });
      gleich(s.notes.probereview.text, 'Reviews noch am selben Tag', 'Mira ändert einen fremden Zettel');
      return '8 Zettel (3 / 3 / 2), Mira liest nur ihre 2, die Moderation nur ihren';
    });

    await schritt('Reflexion: stapeln, Bühne, Reaktion, Meldung', async () => {
      await gehe('reflect');
      ok([mira.pid, s.modPid].every((p) => sicht(p).notes.every((n) => n.text && !n.ghost)), 'In der Reflexion sind noch Zettel verdeckt');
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
      const mehr = 'Als Team wollen wir schnell Rückmeldung.\n\n- Review am selben Tag\n- Höchstens <b>zwei</b> offen';
      await send({ t: 'act:add', text: 'Mit Beschreibung', desc: `  ${mehr}  ` });
      const v = sicht(wer('Mira').pid), md = toMarkdown(v), html = toHtml(v);
      gleich(v.actions[2].desc, mehr, 'Beschreibung mit Zeilen');
      ok(!('desc' in v.actions[1]), 'Ohne Beschreibung bleibt das Feld weg');
      ok(md.includes('- [ ] Mit Beschreibung\n\n  Als Team wollen wir schnell Rückmeldung.\n\n  - Review am selben Tag\n'), 'Beschreibung fehlt im Markdown');
      ok(html.includes('<strong>Mit Beschreibung</strong><br>Als Team') && html.includes('&lt;b&gt;zwei'), 'Beschreibung fehlt im HTML oder ist nicht maskiert');
      await send({ t: 'act:add', text: 'x'.repeat(250), desc: 'y'.repeat(2500) });
      gleich([s.actions[3].text.length, s.actions[3].desc.length], [200, 2000], 'Grenzen für Titel und Beschreibung');
      s.actions.splice(2);
      const eine = s.actions[0], zwei = s.actions[1].id, sicher = eine.text, neu = { text: 'Agenda in jede Einladung', desc: 'Drei Zeilen reichen.', owner: 'Mira', due: 'Montag', ref: 'probepull' };
      await als(wer('Mira').pid, { t: 'act:edit', id: eine.id, ...neu });
      gleich(eine.text, sicher, 'Fremde Action, geändert von einer Teilnehmenden');
      await send({ t: 'act:edit', id: eine.id, ...neu });
      const nach = sicht(wer('Mira').pid).actions[0];
      gleich([nach.text, nach.desc, nach.owner, nach.due, nach.ref, nach.by, nach.editBy], [neu.text, neu.desc, 'Mira', 'Montag', 'probereview', 'Ben', s.people[s.modPid].name], 'Geändert von der Moderation, notiert von Ben');
      await als(wer('Ben').pid, { t: 'act:edit', id: eine.id, text: neu.text, owner: 'Ben' });
      ok(!('desc' in eine) && !('editBy' in sicht(s.modPid).actions[0]) && eine.owner === 'Ben' && eine.ref === null, 'Ben ändert seine Action: ohne Beschreibung, ohne fremden Namen');
      await send({ t: 'act:edit', id: eine.id, text: '  ' });
      for (const id of ['gibtsnicht', 'constructor', null]) await send({ t: 'act:edit', id, text: 'x' });
      gleich([s.actions.length, eine.text, s.actions[1].id], [2, neu.text, zwei], 'Leerer Titel und Unbekanntes ändern nichts');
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
  const liste = () => resultOrder(Object.values(e.items), e.rank, 'wsjf');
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
      ok(!estMarkdown(sicht(s.modPid)).includes('### Matrix'), 'WSJF-Export enthält eine Matrix');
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

/* ---------- Schätzen: Matrix ---------- */

// Einen eigenen Proberaum hat die Matrix nicht. Der Test öffnet sie im Raum „Poker üben“ und legt die Karten selbst.
async function matrix() {
  const r = proberaum('est');
  r.s.practice.flow = 'matrix';
  const { s, send, als, team, wer, sicht } = r, e = s.est;
  const gehe = (key) => send({ t: 'goto', i: FLOWS.matrix.steps.findIndex((x) => x.key === key) });
  const item = (key) => Object.values(e.items).find((i) => i.key === key);
  const legen = async (werte) => { for (const [key, b] of Object.entries(werte)) await als(wer('Tom').pid, { t: 'e:place', id: item(key).id, b }); };
  const liste = () => resultOrder(Object.values(e.items), e.rank, 'matrix').map((i) => i.key);
  const bild = () => matrixHtml(rankingOf(sicht(s.modPid).est.items, 'matrix'), sicht(s.modPid).est, 'matrix');
  try {
    await schritt('Vorbereitung: feste Skala mit fünf Stufen, die Wahl bei WSJF bleibt davon unberührt', async () => {
      await send({ t: 'e:cfg', wsjfScale: 'safe' });
      await send({ t: 'e:cfg', method: 'matrix' });
      gleich([e.method, e.wsjfScale, wsjfScale(e).id, wsjfScale({ ...e, method: 'wsjf' }).id], ['matrix', 'safe', 'simple', 'safe'], 'Methode und Skalen');
      await send({ t: 'e:clear' });
      await send({ t: 'e:add', items: ['A', 'B', 'C', 'D', 'E'].map((key) => ({ key, title: `Thema ${key}`, type: 'Epic' })) });
      await until(() => team().length === 4 && team().every((b) => b.online), 'Team da');
      await send({ t: 'start', f: 'matrix' });
      gleich([s.phase, r.h.step()?.type], ['retro', 'intro'], 'Phase und Schritt nach dem Start');
      return '5 Epics, 4 Leute';
    });

    await schritt('Nutzen, dann Aufwand: getrennte Spalten, nur gültige Stufen, kleinste Stufe besetzt', async () => {
      await gehe('val');
      await legen({ A: '8', B: '8', C: '2', D: '1' });
      ok(!estReady(sicht(s.modPid), r.h.step()), '„Weiter“ ist hell, obwohl eine Karte fehlt');
      await legen({ E: '13' }); // Stufe gibt es hier nicht
      gleich(item('E').wsjf.val, null, 'Nutzen nach einer ungültigen Stufe');
      await legen({ E: '2' });
      ok(estReady(sicht(s.modPid), r.h.step()), '„Weiter“ bleibt dunkel, obwohl alles liegt');
      gleich(Object.values(e.items).every((i) => i.wsjf.eff === null), true, 'Aufwand ist noch leer');
      await gehe('eff');
      await legen({ A: '2', B: '5', C: '1', D: '8' });
      return '5-mal Nutzen, 4-mal Aufwand';
    });

    await schritt('Matrix: Fehlendes steht nur in der Tabelle, nachjustieren kann nur die Moderation', async () => {
      await gehe('rank');
      ok(bild().includes('1 Item fehlt im Bild') && !bild().includes('Thema E'), 'Unvollständiges Item steht im Bild');
      const m = { t: 'e:wsjf', id: item('E').id, dim: 'eff', v: '1' };
      await als(wer('Tom').pid, m);
      gleich(item('E').wsjf.eff, null, 'Aufwand nach dem Versuch von Tom');
      await send({ ...m, dim: 'size' }); // Spalte von WSJF
      gleich(item('E').wsjf.size, null, 'Fremde Spalte');
      await send(m);
      ok(estReady(sicht(s.modPid), r.h.step()) && !bild().includes('im Bild'), 'Bild ist nach dem Nachtragen nicht vollständig');
      // 8÷2 = 4 · 2÷1 = 2 (zweimal, dann wie importiert) · 8÷5 = 1,6 · 1÷8
      gleich(liste(), ['A', 'C', 'E', 'B', 'D'], 'Rangfolge');
      gleich(rankingOf(Object.values(e.items), 'matrix').map((x) => x.score), [4, 2, 2, 1.6, 0.13], 'Nutzen ÷ Aufwand');
      gleich(['quick', 'big', 'fill', 'drain'].map((k) => (bild().split(`class="mx-f ${k}"`).slice(1).map((x) => x.split('</div>')[0]).join('').match(/Thema [A-E]<\/span>/g) || []).map((x) => x[6]).join('')), ['A', 'B', 'CE', 'D'], 'Items in den Ecken');
      return 'A vorn, Kleines vor dem großen Vorhaben';
    });

    await schritt('Gleichstand: mehr Nutzen zuerst', async () => {
      const w = (id, val, eff, order) => ({ id, order, wsjf: { val, eff } });
      gleich(rankingOf([w('klein', '1', '1', 0), w('gross', '8', '8', 1), w('mittel', '3', '3', 2)], 'matrix').map((x) => x.it.id), ['gross', 'mittel', 'klein'], 'Reihenfolge bei Quotient 1');
      return 'groß vor klein';
    });

    await schritt('Abschluss: Großes vorziehen, Strich, Export mit Matrix', async () => {
      await gehe('close');
      await send({ t: 'e:rank', order: ['A', 'B', 'C', 'E', 'D'].map((k) => item(k).id) });
      await send({ t: 'e:rank', cut: 2 });
      const v = sicht(s.modPid);
      gleich(sliceText(sliceStats(resultOrder(v.est.items, v.est.rank, 'matrix').slice(0, 2), v.est, 'matrix')).main, '2 Items · Σ Aufwand 7', 'Text am Strich');
      const csv = estCsv(v).split('\r\n');
      ok(csv[0].includes('Matrix-Rang;Nutzen;Aufwand;Nutzen ÷ Aufwand;'), 'Spalten der CSV');
      ok(csv[2].startsWith('2;ja;B;Thema B;Epic;4;8;5;1,6;'), `Zeile von B: ${csv[2]}`);
      const text = estMarkdown(v);
      ok(text.includes('| Nutzen ↑ / Aufwand → | XS | S | M | L | XL |') && text.includes('| **XL** |  | 1 |  | 2 |  |'), 'Matrix fehlt im Markdown');
      ok(estHtml(v).includes('<h3>Matrix</h3>'), 'Matrix fehlt im HTML');
      await send({ t: 'end' });
      gleich(s.phase, 'ended', 'Phase nach „Beenden“');
      return '2 über dem Strich';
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
      const v = sicht(s.modPid), order = resultOrder(v.est.items, v.est.rank, v.formatId);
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
      const v = sicht(s.modPid), order = resultOrder(v.est.items, v.est.rank, v.formatId);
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
  for (let i = 0; i < 200; i++) {
    const c = genCode();
    ok(/^([B-DF-HJ-NP-TV-Z34679]{3}-){2}[B-DF-HJ-NP-TV-Z34679]{3}$/.test(c) && normCode(c) === c && typedCode(c.replace(/-/g, '').toLowerCase()) === c && typedCode(` ${c.replace(/-/g, ' ')} `) === c, `Raum-Code ${c}`);
  }
  const [co, qa] = AI_ROLES;
  gleich([swapRole('', OWN_ROLE, qa), swapRole(`${co.text}\n\nThema: Umzug.`, co, qa), swapRole(`${co.text} Mehr.`, co, OWN_ROLE), swapRole('Ganz anders.', co, qa)],
    [qa.text, `${qa.text}\n\nThema: Umzug.`, 'Mehr.', null], 'Vorlage wechseln: Ergänztes bleibt, Geändertes wird nicht still ersetzt');
  gleich([roleByName('').id, roleByName('Qualität').id, roleByName('Datenschutz').id], ['comod', 'qa', 'own'], 'Rolle zum Namen');
  ok(AI_ROLES.every((x) => x.name.length <= ROLE_MAX), 'Name einer Rolle ist zu lang');
  gleich([typedCode('otter keks 427'), typedCode('SPRINT-42')], ['OTTER-KEKS-427', 'SPRINT-42'], 'Codes von früher');
  gleich([initials('Claude (KI)'), initials('Kim (Team A)'), initials('Öz'), initials('()')], ['CK', 'KT', 'Ö', '?'], 'Kürzel ohne Klammern');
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
      await rein('ki', { name: 'Klara', ki, intro: 'Hallo, ich bin Klara.' });
      const v0 = sicht(wer('Mira').pid), k = v0.people.find((x) => x.name === 'Klara');
      gleich([k.by, k.from, v0.log.at(-1).k, v0.log.at(-1).ai], ['Ben', ben, 'ai', true], '„Dazugeholt von Ben“ für alle sichtbar');
      ok(!v0.people.some((x) => x.name === 'Karla') && post.some((x) => x.code === 'kicked'), 'Zweite KI über denselben Link löst die erste nicht ab');
      gleich([wer('Klara')?.role, team().length], ['ai', 4], 'Rolle der KI und Zahl der Teilnehmenden');
      const reihe = aiBelow(v0.people).map((p) => p.name);
      gleich([reihe[reihe.indexOf('Ben') + 1], reihe.length], ['Klara', v0.people.length], 'KI steht in der Leute-Liste unter ihrem Menschen');
      gleich(aiBelow(v0.people.filter((p) => p.pid !== ben)).filter((p) => p.name === 'Klara').length, 1, 'KI fehlt in der Liste, wenn ihr Mensch nicht darin steht');
      ok(avatar(k).includes(' ai"') && !avatar(v0.people.find((p) => p.pid === ben)).includes(' ai"'), 'Profilbild: eckig nur bei der KI');
      ok(agentInvite(sicht(ben)).includes('Klara') && !agentInvite(sicht(k.pid)), 'Knopf zum Dazuholen: beim Menschen die eigene KI, bei der KI nichts');
      const auftrag = agentTask('https://example.org/?join=X&ki=Y');
      ok(auftrag.includes('https://example.org/?join=X&ki=Y im Browser') && auftrag.startsWith('Du bist Gast') && !auftrag.includes('Ben'), 'Auftrag: Link, Rolle, kein Name');
      ok(agentTask('L', 'Qualität', 'Es geht um den Umzug.').includes('Deine Rolle: Qualität.\n\nEs geht um den Umzug.'), 'Auftrag ohne Rolle oder Kontext');
      gleich([k.as, sicht(k.pid).whisper.as], [undefined, undefined], 'Rolle, bevor jemand eine wählt');
      const sagt = (p) => sicht(p).log.filter((e) => e.k === 'chat' && e.text === 'Hallo, ich bin Klara.').length;
      gleich([sagt(s.modPid), sicht(k.pid).whisper.hello], [0, 'waits'], 'Vorstellung der KI wartet auf den Start');
      await als(ben, { t: 'agent', as: ' Qualität  &  Test ', context: 'Achte auf den Umzug.' });
      gleich([sicht(wer('Mira').pid).people.find((p) => p.name === 'Klara').as, sicht(k.pid).whisper.as, sicht(ben).aiRole], ['Qualität & Test', 'Qualität & Test', 'Qualität & Test'], 'Rolle der KI sehen alle');
      ok(!sicht(k.pid).whisper.toMod, 'Ben ist nicht die Moderation');
      gleich([sicht(k.pid).whisper.context, sicht(ben).context, sicht(ben).ticket], ['Achte auf den Umzug.', 'Achte auf den Umzug.', ki], 'Kontext bei der KI und ihrem Menschen');
      ok(!JSON.stringify([sicht(wer('Mira').pid), sicht(s.modPid)]).includes('Achte auf den Umzug'), 'Andere sehen den Kontext');
      await als(k.pid, { t: 'agent', context: 'x' });
      gleich([s.people[k.pid].context, sicht(ben).context], [undefined, 'Achte auf den Umzug.'], 'Die KI kann den Kontext ändern');
      await send({ t: 'start', f: 'poker' });
      const erste = sicht(wer('Mira').pid).log.filter((e) => e.k === 'chat')[0];
      gleich([sagt(wer('Mira').pid), erste.by, erste.ai, sicht(k.pid).whisper.hello], [1, 'Klara', true, 'said'], 'Vorstellung der KI nach dem Start');
      await send({ t: 'goto', i: 0 });
      await send({ t: 'goto', i: FLOWS.poker.steps.findIndex((x) => x.type === 'poker') });
      gleich(sagt(s.modPid), 1, 'Vorstellung der KI kommt nur einmal');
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
    await schritt('Ohne KI-Link kommt keine KI hinein, und der Link nach dem Entfernen', async () => {
      await rein('ki2', { name: 'Kora', ki: '1' });
      gleich([post.at(-1).code, !!wer('Kora')], ['ticket', false], 'KI ohne KI-Link');
      const k = wer('Klara');
      await als(k.pid, { t: 'agent' });
      ok(!sicht(k.pid).ticket, 'Eine KI kann weitere KIs dazuholen');
      const ben = wer('Ben').pid, alt = sicht(ben).ticket;
      await als(ben, { t: 'agent' });
      await rein('ki3', { name: 'Kuno', ki: alt });
      await send({ t: 'kick', pid: wer('Kuno').pid });
      await rein('ki4', { name: 'Kuno', ki: alt });
      gleich([post.at(-1).code, sicht(ben).ticket], ['ticket', null], 'KI-Link nach dem Entfernen');
      await als(ben, { t: 'agent' });
      await rein('ki5', { name: 'Klara', ki: sicht(ben).ticket, intro: 'Später dazu.' });
      gleich(sicht(s.modPid).log.at(-1).text, 'Später dazu.', 'Vorstellung einer KI, die erst nach dem Start kommt');
      return 'abgelehnt, alter Link gilt nicht mehr';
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

/**
 * Eine KI mit der Schnittstelle aus agent.js. Sie bekommt den Stand über die Leitung des Hosts, wie NetSession im Browser.
 * Liefert window.pinnwandel (hier ein eigenes Objekt), den Stand im Test und die Griffe für Verbindung und Ende.
 */
async function kiMitSchnittstelle(r, cid = 'kis') {
  const { h, s, send, sicht } = r, hoert = { state: [], status: [] }, fenster = {};
  const sag = (was, x) => hoert[was].forEach((fn) => fn(x));
  const session = { last: null, seq: 0, an: true, on: (t, fn) => hoert[t].push(fn), send(m) { m.seq = ++this.seq; if (this.an) h.onData(cid, m); return m.seq; } };
  const alt = h.t.send;
  h.t.send = (id, m) => {
    if (id !== cid) return alt?.call(h.t, id, m);
    if (m.t === 'state') { const v = structuredClone(m.s); v.log ??= session.last?.log || []; session.last = v; sag('state', v); }
    if (m.t === 'error' && m.code === 'kicked') sag('status', 'kicked');
  };
  const griff = offerAgentApi(session, fenster);
  await send({ t: 'agent' });
  h.onData(cid, { t: 'join', secret: 'x'.repeat(16), name: 'Klara', ki: sicht(s.modPid).ticket });
  await settle();
  /** Ruft auf und stellt die Uhr vor, bis die Antwort da ist. { r, ms } */
  const ruf = async (fn, ms = 0) => {
    const t0 = clock.now; let r = null;
    fn().then((x) => { r = x; });
    await settle();
    while (!r && clock.now - t0 < 60000) await advance(100);
    ok(r, 'Aufruf kommt nie zurück');
    ok(!ms || clock.now - t0 <= ms, `Aufruf dauert ${clock.now - t0} ms statt höchstens ${ms}`);
    return JSON.parse(JSON.stringify(r)); // Agenten bekommen es als JSON
  };
  return { api: fenster.pinnwandel, ruf, session, sag, griff, pid: () => session.last.me };
}

/** Schnittstelle in der Seite: Schätzen. Lesen, Warten, Handeln, Ablehnen, Ende. */
async function schnittstelleSchaetzen() {
  const r = proberaum('est');
  const { h, s, send, als, team, wer } = r;
  try {
    let ki, seit;
    await schritt('Nur für KIs, und der Stand als Daten', async () => {
      await until(() => team().length === 4, 'vier Leute');
      const mensch = {}, hoert = [];
      offerAgentApi({ last: r.sicht(wer('Mira').pid), on: (t, fn) => hoert.push(fn), send() {} }, mensch);
      ok(!mensch.pinnwandel, 'Ein Mensch bekommt die Schnittstelle');
      ki = await kiMitSchnittstelle(r);
      ok(ki.api?.hilfe.includes('pinnwandel.warte'), 'Schnittstelle oder Hilfe fehlt');
      await send({ t: 'start', f: 'poker' });
      await send({ t: 'goto', i: FLOWS.poker.steps.findIndex((x) => x.type === 'poker') });
      const { r: st } = await ruf(ki, () => ki.api.stand());
      seit = st.seit;
      gleich([st.ok, st.version, st.raum.dran, st.raum.leute.find((p) => p.du).name], [true, 1, s.est.current, 'Klara'], 'Stand');
      ok(st.kann.includes('notiz') && !st.kann.includes('zettel'), `kann: ${st.kann}`);
      return st.schritt.titel;
    });
    await schritt('Warten: Nachricht sofort, Frist ohne Neues, nichts geht verloren', async () => {
      let x = null;
      ki.api.warte({ seit, sekunden: 30 }).then((y) => { x = y; });
      await settle();
      await als(ki.pid(), { t: 'chat', text: 'Eigenes weckt nicht' });
      await als(wer('Mira').pid, { t: 'typing', id: 'x' });
      ok(!x, 'Eigenes oder Tippen weckt');
      await send({ t: 'chat', text: 'Klara, was fehlt?' });
      gleich([x?.neu.length, x?.neu[0].art, x?.neu[0].text], [1, 'chat', 'Klara, was fehlt?'], 'Neues');
      await send({ t: 'chat', text: 'Dazwischen' });
      const { r: y } = await ruf(ki, () => ki.api.warte({ seit: x.seit }));
      gleich([y.neu.length, y.neu[0]?.text], [1, 'Dazwischen'], 'Nachricht zwischen zwei Aufrufen');
      const t0 = clock.now, { r: z } = await ruf(ki, () => ki.api.warte({ seit: y.seit, sekunden: 999 }));
      gleich([z.ok, z.neu, Math.round((clock.now - t0) / 1000)], [true, [], 40], 'Frist');
      gleich([(await ruf(ki, () => ki.api.warte())).r.ok], [false], 'Warten ohne „seit“');
      seit = z.seit;
      return 'höchstens 40 s';
    });
    await schritt('Handeln: Notiz, Chat, Hand, Löschen, private Frage', async () => {
      const id = s.est.current;
      const { r: n } = await ruf(ki, () => ki.api.tu({ was: 'notiz', item: id, text: 'Wer macht den\nRückweg?' }), 100);
      gleich([n.ok, s.est.items[id].notes.some((x) => x.id === n.id && x.by === ki.pid())], [true, true], 'Notiz');
      gleich((await ruf(ki, () => ki.api.tu({ was: 'loeschen', id: n.id }), 100)).r.ok, true, 'Notiz löschen');
      ok(!s.est.items[id].notes.some((x) => x.id === n.id), 'Notiz ist noch da');
      gleich((await ruf(ki, () => ki.api.tu({ was: 'chat', text: 'Der Rückweg fehlt.' }), 100)).r, { ok: true }, 'Chat');
      const letzte = s.log.findLast((e) => e.k === 'chat');
      await send({ t: 'chat:react', id: letzte.id, r: 'yes' });
      await als(ki.pid(), { t: 'chat:react', id: letzte.id, r: 'no' });
      gleich((await ruf(ki, () => ki.api.stand())).r.raum.chat.at(-1).reaktionen, [{ art: 'Stimme ich zu', von: [s.people[s.modPid].name] }], 'Die KI liest Reaktionen, setzt aber keine');
      gleich([(await ruf(ki, () => ki.api.tu({ was: 'melden' }), 100)).r.ok, !!s.people[ki.pid()].hand], [true, true], 'Hand heben');
      gleich([(await ruf(ki, () => ki.api.tu({ was: 'melden', an: false }), 100)).r.ok, !!s.people[ki.pid()].hand], [true, false], 'Hand senken');
      gleich((await ruf(ki, () => ki.api.tu({ was: 'fragen', text: 'Aufschreiben?', antworten: ['Ja', 'Nein'] }), 100)).r.ok, true, 'Private Frage');
      ok(!(await ruf(ki, () => ki.api.tu({ was: 'fragen', text: 'Noch eine?', antworten: ['Ja'] }))).r.ok, 'Zweite offene Frage geht durch');
      await send({ t: 'answer', id: s.people[ki.pid()].ask.id, i: 0 });
      const { r: w } = await ruf(ki, () => ki.api.warte({ seit }), 100);
      gleich(w.neu, [{ art: 'antwort', frage: 'Aufschreiben?', antwort: 'Ja' }], 'Antwort weckt');
      gleich((await ruf(ki, () => ki.api.warte({ seit: w.seit, sekunden: 1 }))).r.neu, [], 'Antwort kommt nur einmal');
      return 'jede mit Bestätigung';
    });
    await schritt('Ablehnen mit Grund, verdeckte Karten bleiben verdeckt', async () => {
      const vorher = JSON.stringify([s.est.votes[ki.pid()], s.phase, s.stepIdx]);
      for (const a of [{ was: 'karte', wert: '3' }, { was: 'constructor' }, {}, null, { was: 'chat' }, { was: 'chat', text: 'x'.repeat(501) }, { was: 'notiz', item: 'gibtsnicht', text: 'x' }, { was: 'zettel', feld: 'start', text: 'x' }, { was: 'loeschen', id: 'fremd1' }, { was: 'fragen', text: 'x', antworten: ['1', '2', '3', '4'] }]) {
        const { r: x } = await ruf(ki, () => ki.api.tu(a), 100);
        ok(x.ok === false && x.grund, `Kein Grund bei ${JSON.stringify(a)}`);
      }
      gleich(JSON.stringify([s.est.votes[ki.pid()], s.phase, s.stepIdx]), vorher, 'Stand nach abgelehnten Aktionen');
      const id = s.est.current;
      while (s.est.items[id].notes.length < 19) await als(wer('Mira').pid, { t: 'e:note', id, text: `n${s.est.items[id].notes.length}` });
      const alt = h.receive; // Der Host verwirft etwas, das hier noch erlaubt aussah
      h.receive = function (pid, m) { if (m.t === 'e:note') { s.acks[pid].n = m.seq; this.changed(); return; } alt.call(this, pid, m); };
      const { r: x } = await ruf(ki, () => ki.api.tu({ was: 'notiz', item: id, text: 'Geht nicht' }), 2000);
      delete h.receive;
      ok(!x.ok && x.grund.includes('nicht übernommen'), 'Still verworfene Aktion gilt als erledigt');
      await until(() => team().every((b) => s.est.votes[b.pid] != null), 'Karten des Teams');
      const zu = (await ruf(ki, () => ki.api.stand())).r.raum;
      ok(!('karten' in zu), 'Karten vor dem Aufdecken');
      gleich([zu.leute.filter((p) => p.fertig).length, zu.runde], [4, 1], 'Wer gewählt hat, und die Runde');
      await send({ t: 'e:reveal' });
      gleich((await ruf(ki, () => ki.api.stand())).r.raum.karten?.length, 4, 'Karten nach dem Aufdecken');
      return 'auch still Verworfenes';
    });
    await schritt('Ganzes Item lesen, ohne etwas zu verstellen', async () => {
      const it = Object.values(s.est.items).find((i) => i.id !== s.est.current && (i.desc || i.ac));
      const vorher = s.est.peek[ki.pid()] ?? null;
      const { r: x } = await ruf(ki, () => ki.api.stand({ item: it.id }), 100);
      await settle();
      gleich([x.item.beschreibung, x.item.kriterien, s.est.peek[ki.pid()] ?? null], [it.desc || '', it.ac || '', vorher], 'Volles Item');
      return it.title;
    });
    await schritt('Verbindung weg, Ende, Weitermachen, Entfernen', async () => {
      ki.session.an = false; ki.sag('status', 'reconnecting');
      const { r: x } = await ruf(ki, () => ki.api.tu({ was: 'chat', text: 'Hallo?' }), 100);
      gleich([x.ok, (await ruf(ki, () => ki.api.stand())).r.verbunden], [false, false], 'Ohne Verbindung');
      ki.session.an = true; ki.sag('status', 'online');
      const { seit: jetzt } = (await ruf(ki, () => ki.api.stand())).r;
      let y = null;
      ki.api.warte({ seit: jetzt, sekunden: 30 }).then((z) => { y = z; });
      await settle();
      await send({ t: 'end' });
      ok(y?.ende && !y.ok, 'Das Ende beendet das Warten nicht');
      for (const f of ['stand', 'warte', 'tu']) ok((await ruf(ki, () => ki.api[f]({ was: 'chat', text: 'x' }))).r.ende, `${f}() nach dem Ende`);
      await send({ t: 'resume' });
      gleich((await ruf(ki, () => ki.api.stand())).r.ok, true, 'Nach „Doch weitermachen“');
      await send({ t: 'kick', pid: ki.pid() });
      ok((await ruf(ki, () => ki.api.stand())).r.ende, 'Nach dem Entfernen');
      await send({ t: 'end' });
      return '„Dein Auftrag ist beendet“';
    });
    await aufraeumen(r);
  } catch (e) {
    if (!(e instanceof Abbruch)) throw e;
  } finally {
    if (!s.sealed) await r.schliessen().catch(() => {});
    clock.q.clear();
  }
}
const ruf = (ki, fn, ms) => ki.ruf(fn, ms).then((x) => ({ r: x }));

/** Schnittstelle in der Seite: Retro. Verdecktes bleibt verdeckt, Zettel nur, wo sie hingehören. */
async function schnittstelleRetro() {
  const r = proberaum('retro');
  const { s, send, gehe, team, wer } = r;
  try {
    let ki, id;
    await schritt('Stilles Schreiben: fremde Zettel verdeckt, eigener geht', async () => {
      await until(() => team().length === 4, 'vier Leute');
      ki = await kiMitSchnittstelle(r);
      gleich((await ruf(ki, () => ki.api.stand())).r.kann.includes('zettel'), false, 'Zettel in der Lobby');
      await send({ t: 'start', f: 'ssc' });
      await gehe('collect');
      await until(() => Object.values(s.notes).filter((n) => n.text).length >= 4, 'vier Zettel');
      const { r: st } = await ruf(ki, () => ki.api.stand());
      gleich([st.schritt.still, st.raum.zettel, st.raum.verdeckt >= 4], [true, [], true], 'Verdeckte Zettel');
      const texte = Object.values(s.notes).map((n) => n.text).filter(Boolean);
      ok(!texte.some((t) => JSON.stringify(st).includes(t)), 'Verdeckter Text im Stand');
      const { r: z } = await ruf(ki, () => ki.api.tu({ was: 'zettel', feld: 'stop', text: 'Zu viele Übergaben' }), 100);
      id = z.id;
      gleich([z.ok, s.notes[id]?.zone, s.notes[id]?.author], [true, 'stop', ki.pid()], 'Zettel');
      const n = s.notes[id];
      ok(!Object.values(s.notes).some((x) => x.id !== id && x.zone === 'stop' && Math.abs(x.x - n.x) < 120 && Math.abs(x.y - n.y) < 60), 'Zettel liegt auf einem anderen');
      ok(!(await ruf(ki, () => ki.api.tu({ was: 'zettel', feld: 'quatsch', text: 'x' }))).r.ok, 'Zettel in ein Feld, das es nicht gibt');
      return 'nur die Zahl der verdeckten';
    });
    await schritt('Reflexion: alles lesbar, Eigenes ändern und löschen, Fremdes nicht', async () => {
      const { seit } = (await ruf(ki, () => ki.api.stand())).r;
      await gehe('reflect');
      gleich((await ruf(ki, () => ki.api.warte({ seit }), 100)).r.neu.map((x) => x.art), ['schritt'], 'Neuer Schritt weckt');
      const { r: st } = await ruf(ki, () => ki.api.stand());
      const fremd = st.raum.zettel.find((n) => !n.eigen);
      ok(fremd?.von && !st.raum.verdeckt, 'Zettel nach dem Schreiben');
      gleich([(await ruf(ki, () => ki.api.tu({ was: 'aendern', id, text: 'Weniger Übergaben' }), 100)).r.ok, s.notes[id].text], [true, 'Weniger Übergaben'], 'Ändern');
      for (const was of ['aendern', 'loeschen']) ok(!(await ruf(ki, () => ki.api.tu({ was, id: fremd.id, text: 'x' }))).r.ok, `Fremden Zettel ${was}`);
      gleich([(await ruf(ki, () => ki.api.tu({ was: 'loeschen', id }), 100)).r.ok, !!s.notes[id]], [true, false], 'Löschen');
      await send({ t: 'spot', id: fremd.id });
      const { r: w } = await ruf(ki, () => ki.api.warte({ seit: st.seit }), 100);
      gleich([w.neu.at(-1).art, w.neu.at(-1).id], ['zettel', s.spotlight], 'Zettel auf der Bühne weckt');
      return 'Bühne weckt';
    });
    await schritt('Punkten: eigener Zettel bleibt, wie er ist', async () => {
      const { r: z } = await ruf(ki, () => ki.api.tu({ was: 'zettel', feld: 'start', text: 'Bleibt so' }), 100);
      await gehe('vote');
      const { r: st } = await ruf(ki, () => ki.api.stand());
      ok(!['zettel', 'aendern', 'loeschen'].some((k) => st.kann.includes(k)), `kann beim Punkten: ${st.kann}`);
      for (const was of ['aendern', 'loeschen']) ok(!(await ruf(ki, () => ki.api.tu({ was, id: z.id, text: 'Anders' }))).r.ok, `${was} beim Punkten`);
      gleich(s.notes[z.id].text, 'Bleibt so', 'Zettel beim Punkten');
      return 'wie auf der Seite';
    });
    await schritt('Seite zu: Jeder Aufruf meldet das Ende', async () => {
      ki.griff.close();
      ok((await ruf(ki, () => ki.api.stand())).r.ende, 'Nach dem Schließen');
      await send({ t: 'end' });
    });
    await aufraeumen(r);
  } catch (e) {
    if (!(e instanceof Abbruch)) throw e;
  } finally {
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
    await schritt('Reaktionen: eine pro Person, mit Namen', async () => {
      const [a, b] = [wer('Mira'), team().find((p) => p.pid !== wer('Mira').pid)], id = s.log[0].id;
      const rx = (p) => sicht(p).log[0].rx;
      await als(a.pid, { t: 'chat:react', id, r: 'yes' });
      await als(b.pid, { t: 'chat:react', id, r: 'yes' });
      gleich([rx(a.pid), rx(s.modPid)], [[{ id: 'yes', by: [a.name, b.name], mine: true }], [{ id: 'yes', by: [a.name, b.name] }]], 'Zwei Zustimmungen');
      await als(b.pid, { t: 'chat:react', id, r: 'no' });
      gleich(rx(s.modPid).map((x) => [x.id, x.by]), [['yes', [a.name]], ['no', [b.name]]], 'Umentschieden: ersetzt statt ergänzt');
      for (const r of ['gibtsnicht', 'constructor', undefined, 5]) await als(b.pid, { t: 'chat:react', id, r });
      for (const x of [999, 'constructor', null]) await als(b.pid, { t: 'chat:react', id: x, r: 'yes' });
      gleich([rx(s.modPid).length, s.log.length], [2, 1], 'Unbekanntes ändert nichts');
      for (const p of [a, b]) await als(p.pid, { t: 'chat:react', id, r: null });
      ok(!('rx' in s.log[0]) && !rx(s.modPid), 'Zurückgenommen, aber noch da');
      return 'ersetzen, zurücknehmen';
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

/* ---------- Entdecken: Double Diamond ---------- */

/** Ohne Proberaum: ein echter Raum mit zwei Leuten und einer KI. Er wird gespeichert, darum räumt der Lauf am Ende auf. */
async function doubleDiamond() {
  const line = () => ({ send() {}, close() {}, destroy() {} });
  const flow = FLOWS.dd;
  const at = (key) => { const i = flow.steps.findIndex((x) => x.key === key); ok(i >= 0, `Schritt „${key}“ gibt es nicht`); return i; };
  let h = new Host({ code: 'DD-TEST', title: 'Registrierung', modName: 'Moderation', kind: 'retro', transport: line() });
  const mod = h.modPid;
  const als = async (pid, m) => { h.receive(pid, m); await settle(); };
  const send = (m) => als(mod, m), gehe = (key) => send({ t: 'goto', i: at(key) });
  const sicht = (pid) => project(h.state, pid, 0), zettel = (pid, id) => sicht(pid).notes.find((n) => n.id === id);
  const neu = (pid, id, zone, text) => als(pid, { t: 'note:add', id, x: flow.zones.find((z) => z.id === zone).x + 40, y: 130, zone, az: zone, text });
  const rein = async (cid, m) => { h.onData(cid, { t: 'join', secret: `geheim-${cid}`, ...m }); await settle(); };
  try {
    await schritt('Rubriken: Reihenfolge, Methoden, Skalen mit Namen', async () => {
      gleich(KIND_ORDER.map((k) => [KINDS[k].name, ...idsOf(k).map((id) => FLOWS[id].name)]), [
        ['Entdecken', 'Double Diamond'], ['Ausrichten', 'Wert-Check', 'Agenten-Übergabe'],
        ['Planen', 'Planning Poker', 'Bucket System', 'Aufwand-Nutzen-Matrix', 'WSJF', 'Reife-Check', 'User Story Mapping'],
        ['Reflektieren', 'Start, Stop, Continue', 'Was, warum, und jetzt?', 'TRIZ'],
      ], 'Rubriken');
      ok(KIND_ORDER.every((k) => KINDS[k].claim), 'Rubrik ohne Zeile darunter');
      ok(['poker', 'bucket'].every((m) => scalesFor(m).every((id) => SCALES[id].short)), 'Skala ohne Kurznamen');
      return `folgt: ${KIND_ORDER.flatMap((k) => KINDS[k].soon || []).join(', ')}`;
    });
    await schritt('Lobby: Moderation legt ein Format fest oder lässt das Team wählen', async () => {
      await rein('g1', { pid: 'anna1', name: 'Anna' });
      await rein('g2', { pid: 'bert1', name: 'Bert' });
      gleich(sicht('anna1').pick, null, 'Neuer Raum: Das Team wählt');
      await als('anna1', { t: 'vote', f: 'triz' });
      await als('anna1', { t: 'pick', f: 'ssc' });
      for (const f of ['dd', 'poker', 'gibtsnicht']) await send({ t: 'pick', f });
      gleich([h.state.pick, h.state.votes], [null, { anna1: 'triz' }], 'Festlegen durch Teilnehmende oder mit fremdem Format');
      await send({ t: 'pick', f: 'wwj' });
      gleich([sicht('anna1').pick, h.state.votes], ['wwj', {}], 'Festes Format, Stimmen verworfen');
      await als('anna1', { t: 'vote', f: 'triz' });
      await send({ t: 'reveal' });
      gleich([h.state.votes, h.state.revealed], [{}, false], 'Abstimmen bei festem Format');
      await send({ t: 'pick', f: null });
      await als('anna1', { t: 'vote', f: 'ssc' });
      gleich([h.state.pick, h.state.votes], [null, { anna1: 'ssc' }], 'Wieder das Team');
      await send({ t: 'pick', f: 'triz' });
      return 'fest und zurück';
    });

    await schritt('Lobby: Rubrik wechseln, nur passende Formate, Start ohne Abstimmung', async () => {
      await send({ t: 'start', f: 'dd' });
      gleich(h.state.phase, 'lobby', 'Double Diamond startet in der Rubrik Retro');
      await send({ t: 'kind', k: 'discover' });
      for (const f of ['ssc', 'poker']) await send({ t: 'start', f });
      await als('anna1', { t: 'vote', f: 'ssc' });
      gleich([h.state.kind, h.state.phase, h.state.votes, h.state.pick], ['discover', 'lobby', {}, null], 'Fremde Formate in der Rubrik Entdecken');
      await als('anna1', { t: 'start', f: 'dd' });
      gleich(h.state.phase, 'lobby', 'Start durch Teilnehmende');
      await send({ t: 'start', f: 'dd' });
      gleich([h.state.phase, h.state.formatId, sicht('anna1').est], ['retro', 'dd', null], 'Start');
      await send({ t: 'agent' });
      await rein('g3', { pid: 'robo1', name: 'Robo', ki: h.state.people[mod].ticket });
      gleich(h.state.people.robo1?.role, 'ai', 'KI im Raum');
      return '2 Leute, 1 KI';
    });

    await schritt('Entdecken: fremde Zettel verdeckt, andere Felder zu, KI darf schreiben', async () => {
      await gehe('discover');
      await neu('anna1', 'annazettel', 'discover', 'Viele brechen die Registrierung ab');
      await neu('robo1', 'robozettel', 'discover', 'Liegt es am Pflichtfeld Telefon?');
      await neu('bert1', 'bertfrueh1', 'develop', 'Login mit einem Klick');
      ok(!h.state.notes.bertfrueh1, 'Zettel in einem geschlossenen Feld');
      gleich([zettel('bert1', 'annazettel').ghost, 'text' in zettel('bert1', 'annazettel')], [true, false], 'Annas Zettel für Bert');
      const i = h.state.stepIdx;
      await als('robo1', { t: 'goto', i: 5 });
      gleich(h.state.stepIdx, i, 'KI wechselt den Schritt');
      return 'still';
    });

    await schritt('Rücksprung: Offenes bleibt offen, Neues ist wieder verdeckt', async () => {
      await gehe('sift');
      gleich([zettel('bert1', 'annazettel').text, zettel('bert1', 'annazettel').by], ['Viele brechen die Registrierung ab', 'Anna'], 'Nach dem Schreiben');
      await gehe('discover');
      gleich([zettel('bert1', 'annazettel').text, zettel('bert1', 'annazettel').by], ['Viele brechen die Registrierung ab', 'Anna'], 'Nach dem Rücksprung');
      await neu('anna1', 'annazwei22', 'discover', 'Am Handy ist es schlimmer');
      ok(zettel('bert1', 'annazwei22').ghost, 'Neuer Zettel in der zweiten Runde liegt offen');
      await gehe('discover'); // Klick auf den laufenden Schritt deckt nichts auf
      ok(zettel('bert1', 'annazwei22').ghost, 'Klick auf den laufenden Schritt deckt auf');
      return 'beide Runden';
    });

    await schritt('Definieren ohne Abstimmung, Stapel behält die Zettel', async () => {
      await gehe('frame');
      await neu('anna1', 'problemeins', 'define', 'Neue Kunden geben am Handy zu früh auf');
      await neu('bert1', 'problemzwei', 'define', 'Die Anmeldung fragt zu viel');
      await gehe('agree');
      await als('bert1', { t: 'note:move', id: 'problemzwei', onto: 'problemeins' });
      gleich([h.state.notes.problemzwei.in, h.state.notes.problemzwei.author], ['problemeins', 'bert1'], 'Stapel');
      await als('bert1', { t: 'dot', id: 'problemeins', d: 1 });
      gleich(sicht('bert1').dots.used, 0, 'Punkt außerhalb der Abstimmung');
      return 'Konsens';
    });

    await schritt('Punkten: nur Ideen, nie die KI, Punkte lassen sich immer zurücknehmen', async () => {
      await gehe('ideas');
      await neu('anna1', 'ideegast01', 'develop', 'Kaufen als Gast');
      await neu('bert1', 'ideekurz01', 'develop', 'Nur E-Mail abfragen');
      await gehe('vote');
      for (const id of ['problemeins', 'ideegast01', 'ideegast01', 'ideekurz01', 'ideekurz01']) await als('bert1', { t: 'dot', id, d: 1 });
      await als('robo1', { t: 'dot', id: 'ideegast01', d: 1 });
      gleich([h.state.notes.problemeins.dots, h.state.notes.ideegast01.dots, h.state.notes.ideekurz01.dots], [{}, { bert1: 2 }, { bert1: 1 }], 'Punkte');
      gleich(zettel('anna1', 'ideegast01').dots, null, 'Summe beim Punkten');
      await gehe('check');
      await send({ t: 'note:move', id: 'ideegast01', x: flow.zones[3].x + 40, y: 130, az: 'deliver' });
      await gehe('vote');
      await als('bert1', { t: 'dot', id: 'ideegast01', d: 1 });
      gleich(h.state.notes.ideegast01.dots.bert1, 2, 'Neuer Punkt außerhalb von „Entwickeln“');
      await als('bert1', { t: 'dot', id: 'ideegast01', d: -1 });
      await als('bert1', { t: 'dot', id: 'ideekurz01', d: 1 });
      gleich([h.state.notes.ideegast01.dots.bert1, h.state.notes.ideekurz01.dots.bert1], [1, 2], 'Punkt zurückgenommen und neu gesetzt');
      return 'Budget 3';
    });

    await schritt('Wiederaufnahme: Raum aus dem Speicher ist derselbe', async () => {
      h.suspend();
      h = new Host({ code: 'DD-TEST', transport: line(), restore: loadHosted('DD-TEST') });
      gleich([h.state.kind, h.state.formatId, h.step().key, Object.keys(h.state.notes).length], ['discover', 'dd', 'vote', 7], 'Nach dem Laden');
      await gehe('discover');
      gleich(zettel('bert1', 'annazettel').text, 'Viele brechen die Registrierung ab', 'Rücksprung nach dem Laden');
      return '7 Zettel';
    });

    await schritt('Entscheiden, beenden, Ergebnis mit eigenen Wörtern', async () => {
      await gehe('actions');
      gleich(h.step().title, 'Entscheiden', 'Schritt');
      await send({ t: 'act:add', text: 'Wir testen „Nur E-Mail“, weil es am wenigsten kostet', owner: 'Anna', ref: 'ideekurz01' });
      await gehe('close');
      await send({ t: 'end' });
      const v = sicht(mod), md = toMarkdown(v);
      for (const t of ['Double Diamond', '## Entscheidungen', '### Definieren', 'Kaufen als Gast (Anna)', 'Bezug: „Nur E-Mail abfragen“']) ok(md.includes(t), `„${t}“ fehlt im Ergebnis`);
      ok(!/Action|Retro/.test(md), 'Wörter aus der Retro im Ergebnis');
      ok(fileName(v).startsWith('entdecken-'), `Dateiname ${fileName(v)}`);
      return fileName(v);
    });
  } catch (e) {
    if (!(e instanceof Abbruch)) throw e;
  } finally {
    h.destroy();
    await advance(1000);
    forgetHosted('DD-TEST');
    clock.q.clear();
  }
}

async function karten() {
  const line = () => ({ send() {}, close() {}, destroy() {} });
  const flow = FLOWS.dd;
  let h = new Host({ code: 'DD-KARTE', title: 'Geheimprojekt', modName: 'Moderation', kind: 'discover', transport: line() });
  const mod = h.modPid, als = async (pid, m) => { h.receive(pid, m); await settle(); }, send = (m) => als(mod, m);
  const gehe = async (key) => { const i = flow.steps.findIndex((x) => x.key === key); ok(i >= 0, `Schritt „${key}“ gibt es nicht`); await send({ t: 'goto', i }); };
  const sicht = (pid) => project(h.state, pid, 0), n = (id) => h.state.notes[id];
  const neu = (pid, id, zone, text, mehr = {}) => als(pid, { t: 'note:add', id, x: flow.zones.find((z) => z.id === zone).x + 40, y: 130, zone, az: zone, text, ...mehr });
  const rein = async (cid, m) => { h.onData(cid, { t: 'join', secret: `geheim-${cid}`, ...m }); await settle(); };
  const auftrag = 'auftrag001';
  const rueckgabe = (findings, mehr = {}) => JSON.stringify({ schemaVersion: 1, briefId: auftrag, findings, ...mehr });
  const pruefe = (roh, pid = 'anna1') => parseReturn(roh, sicht(pid), flow, 280);
  try {
    await schritt('Karte: Typ, Quelle, Bezüge. Verdecktes verrät nichts', async () => {
      await rein('g1', { pid: 'anna1', name: 'Anna' });
      await rein('g2', { pid: 'bert1', name: 'Bert' });
      await send({ t: 'start', f: 'dd' });
      await send({ t: 'agent' });
      await rein('g3', { pid: 'robo1', name: 'Robo', ki: h.state.people[mod].ticket });
      await gehe('discover');
      await neu('anna1', 'hypothese1', 'discover', 'Das Formular ist zu lang', { type: 'hypothesis', source: ' Gespräch \n mit Support ' });
      await neu('anna1', 'befund0001', 'discover', 'Viele brechen ab', { type: 'quatsch', refs: ['hypothese1', 'gibtsnicht', 'befund0001'] });
      gleich([n('hypothese1').type, n('hypothese1').source, n('befund0001').type, n('befund0001').refs], ['hypothesis', 'Gespräch mit Support', undefined, undefined], 'Felder, noch ohne Bezug auf Verdecktes');
      const ghost = sicht('bert1').notes.find((x) => x.id === 'hypothese1');
      ok(ghost.ghost && !['type', 'source', 'refs', 'text', 'by', 'rev'].some((k) => k in ghost), 'Verdeckter Zettel verrät Felder');
      await neu('bert1', 'bertfrage1', 'discover', 'Was sagt der Support?', { type: 'question', refs: ['hypothese1'] });
      ok(!n('bertfrage1').refs, 'Bezug auf einen verdeckten Zettel');
      await als('bert1', { t: 'note:card', id: 'hypothese1', type: 'idea' });
      await als('robo1', { t: 'note:card', id: 'hypothese1', type: 'idea' });
      gleich(n('hypothese1').type, 'hypothesis', 'Fremde Karte geändert');
      await als('anna1', { t: 'note:status', id: 'hypothese1', s: 'supported' });
      ok(!n('hypothese1').status, 'Prüfstatus beim stillen Schreiben');
      gleich([sourceUrl('siehe https://example.org/a.').href, sourceUrl('javascript:alert(1)'), sourceUrl('https://a:b@example.org')], ['https://example.org/a', null, null], 'Adressen in der Quelle');
      return '3 Karten';
    });

    await schritt('Prüfstatus: jeder Mensch, nie die KI, neuer Text setzt zurück', async () => {
      await gehe('sift');
      await als('anna1', { t: 'note:card', id: 'befund0001', refs: ['hypothese1', 'gibtsnicht', 'befund0001'] });
      gleich(n('befund0001').refs, ['hypothese1'], 'Bezug beim Besprechen');
      await als('robo1', { t: 'note:status', id: 'hypothese1', s: 'supported' });
      ok(!n('hypothese1').status, 'KI setzt den Prüfstatus');
      await als('bert1', { t: 'note:status', id: 'bertfrage1', s: 'supported' });
      ok(!n('bertfrage1').status, 'Prüfstatus an einer Frage');
      await als('bert1', { t: 'note:status', id: 'hypothese1', s: 'supported' });
      const k = sicht('anna1').notes.find((x) => x.id === 'hypothese1');
      gleich([k.status, k.statusBy], ['supported', 'Bert'], 'Status mit Namen');
      await als('anna1', { t: 'note:edit', id: 'hypothese1', text: 'Das Formular ist am Handy zu lang' });
      gleich([n('hypothese1').status, n('hypothese1').rev], [undefined, 1], 'Nach neuem Text');
      await als('bert1', { t: 'note:move', id: 'befund0001', onto: 'bertfrage1' });
      gleich([n('befund0001').in, n('befund0001').refs], ['bertfrage1', ['hypothese1']], 'Stapeln behält Bezüge');
      return 'Bert schätzt ein';
    });

    await schritt('Stilles Schreiben: Bezug auf Offenes geht, auf Verdecktes nicht', async () => {
      await gehe('frame');
      await neu('anna1', 'problem001', 'define', 'Die Anmeldung kostet zu viel Zeit', { refs: ['hypothese1'] });
      await neu('anna1', 'problem002', 'define', 'Zu viele Felder', { refs: ['problem001'] });
      gleich([n('problem001').refs, n('problem002').refs], [['hypothese1'], undefined], 'Bezüge');
      const v = sicht('anna1').notes;
      gleich(['problem001', 'hypothese1'].map((id) => !!v.find((x) => x.id === id).hid), [true, false], 'Kennzeichen für Verdecktes');
      for (const id of ['problem001', 'problem002']) await send({ t: 'note:del', id });
      await gehe('sift');
      return 'erst Aufgedecktes';
    });

    await schritt('Blasse Felder sind fest, auch für die Moderation. Offene bleiben bearbeitbar', async () => {
      await gehe('frame');
      await advance(6000); // Was beim Wechsel noch getippt wurde, ist durch
      const vorher = JSON.stringify(n('hypothese1')), ort = { x: flow.zones[1].x + 40, y: 130, az: 'define' };
      for (const pid of ['anna1', mod]) for (const m of [{ t: 'note:edit', text: 'Anders' }, { t: 'note:card', type: 'idea' }, { t: 'note:move', ...ort }, { t: 'note:del' }]) await als(pid, { ...m, id: 'hypothese1' });
      await send({ t: 'note:unstack', id: 'befund0001', ...ort });
      gleich([JSON.stringify(n('hypothese1')), n('befund0001').in], [vorher, 'bertfrage1'], 'Karten im festen Feld');
      for (const zone of ['discover', 'develop', 'deliver']) await neu(mod, 'imfesten01', zone, 'Neu');
      ok(!n('imfesten01'), 'Neue Karte in einem festen Feld');
      await neu('anna1', 'problem003', 'define', 'Zu viele Felder', { refs: ['hypothese1', 'befund0001'] });
      await neu('anna1', 'problem004', 'define', 'Frei geschrieben');
      await send({ t: 'note:move', id: 'problem003', x: 40, y: 130, az: 'discover' });
      await send({ t: 'note:move', id: 'problem003', onto: 'hypothese1' });
      gleich([n('problem003').zone, n('problem003').in, n('problem003').refs], ['define', null, ['hypothese1', 'befund0001']], 'Abgeleitete Karte');
      await als('bert1', { t: 'note:card', id: 'problem003', refs: [] });
      gleich(n('problem003').refs?.length, 2, 'Fremde Verbindung getrennt');
      await als('anna1', { t: 'note:card', id: 'problem003', refs: ['befund0001'] });
      gleich(n('problem003').refs, ['befund0001'], 'Getrennt');
      await als('anna1', { t: 'note:card', id: 'problem003', refs: ['befund0001', 'hypothese1'] });
      gleich(n('problem003').refs, ['befund0001', 'hypothese1'], 'Rückgängig');
      const lose = (...ids) => isLoose(flow, sicht('anna1').notes.filter((x) => ids.includes(x.id)));
      gleich([lose('problem003'), lose('problem004'), lose('problem003', 'problem004'), lose('hypothese1')], [false, true, false, false], 'Ohne Bezug');
      await gehe('agree');
      await als('bert1', { t: 'note:status', id: 'hypothese1', s: 'unclear' });
      gleich(n('hypothese1').status, 'unclear', 'Prüfstatus');
      await als('anna1', { t: 'note:move', id: 'hypothese1', x: 60, y: 300, az: 'discover' });
      gleich([n('hypothese1').x, n('hypothese1').y], [60, 300], 'Offenes Feld links lässt sich bearbeiten');
      await gehe('ideas');
      await als('anna1', { t: 'note:edit', id: 'problem004', text: 'Beim Wechsel noch getippt' });
      gleich(n('problem004').text, 'Beim Wechsel noch getippt', 'Text direkt nach dem Wechsel');
      await gehe('sift'); // Rücksprung öffnet das Feld wieder
      await als('anna1', { t: 'note:status', id: 'hypothese1', s: null });
      for (const id of ['problem003', 'problem004']) await send({ t: 'note:del', id });
      gleich([n('problem003'), n('problem004')], [undefined, undefined], 'Nach dem Rücksprung');
      return '2 Bezüge, 1 frei';
    });

    await schritt('Auftrag: ohne Namen, Code und Titel. Nur Verweise im Raum', async () => {
      const refs = ['hypothese1', 'bertfrage1'];
      await als('robo1', { t: 'brief:add', id: auftrag, kind: 'research', goal: 'Warum?', refs });
      gleich(h.state.briefs, [], 'Auftrag von der KI');
      await als('anna1', { t: 'brief:add', id: auftrag, kind: 'research', goal: 'Warum brechen so viele ab?', refs: [...refs, 'gibtsnicht'] });
      gleich(h.state.briefs[0].refs, { hypothese1: 1, bertfrage1: 0 }, 'Verweise');
      const t = briefText({ id: auftrag, kind: 'research', goal: 'Warum brechen so viele ab?', rules: 'Keine Kundendaten', cards: sicht('anna1').notes.filter((x) => refs.includes(x.id)), textMax: 280 });
      for (const x of [auftrag, '[hypothese1]', 'Hypothese, offen', 'Quelle: Gespräch mit Support', 'Keine Kundendaten', 'Problemdefinition gibt es noch nicht']) ok(t.includes(x), `„${x}“ fehlt im Auftrag`);
      for (const x of ['Anna', 'Bert', 'Moderation', 'DD-KARTE', 'Geheimprojekt']) ok(!new RegExp(`\\b${x}\\b`).test(t), `„${x}“ steht im Auftrag`);
      const probe = pruefe(t.replace('Ein Gedanke, kurz und konkret', 'Drei Quellen sagen dasselbe')); // Der ganze Auftrag samt Beispiel, wie ihn eine KI zurückgibt
      gleich([probe.error, probe.items[0].bad, probe.items[0].refs], [undefined, '', ['hypothese1']], 'Das Beispiel im Auftrag ist selbst gültig');
      return `${t.length} Zeichen`;
    });

    await schritt('Rückgabe prüfen: kaputt, fremd, doppelt, zu lang', async () => {
      for (const [roh, satz] of [['', 'Füg hier'], ['Hallo', 'kein gültiger'], ['{"schemaVersion":1,', 'kein gültiger'], [rueckgabe([], { schemaVersion: 2 }), 'schemaVersion'], [rueckgabe([{}], { briefId: 'fremd' }), 'nicht'], [rueckgabe([]), 'kein Ergebnis'], [rueckgabe(Array(13).fill({})), 'Höchstens 12'], ['x'.repeat(60001), 'zu lang']]) {
        ok(pruefe(roh).error?.includes(satz), `„${satz}“ fehlt: ${pruefe(roh).error}`);
      }
      const r = pruefe(`Gern!\n\`\`\`json\n${rueckgabe([
        { resultId: 'r1', type: 'evidence', text: 'Sieben Felder sind zu viel', source: 'Studie, 2025', refs: ['hypothese1', 'weg'], status: 'supported' },
        { resultId: 'r1', type: 'evidence', text: 'Doppelt' }, { resultId: 'r2', type: 'story', text: 'Falscher Typ' },
        { resultId: 'r3', type: 'idea', text: 'x'.repeat(281) }, { type: 'idea', text: 'Ohne Nummer' }, null, { resultId: '__proto__', type: '__proto__', text: '<img src=x onerror=1>' },
      ])}\n\`\`\`\nViel Erfolg!`);
      gleich(r.items.map((x) => !x.bad), [true, false, false, false, false, false, false], 'Gültig');
      gleich([r.items[0].refs, r.items[0].notes.length], [['hypothese1'], 2], 'Bezug und Hinweise');
      return '1 von 7 brauchbar';
    });

    await schritt('Übernehmen: offen, mit Namen und Herkunft, nie doppelt', async () => {
      const add = (pid, id, mehr) => neu(pid, id, 'discover', 'Sieben Felder sind zu viel', { type: 'evidence', source: 'Studie, 2025', refs: ['hypothese1'], brief: auftrag, rid: 'r1', made: 'ai', ...mehr });
      await add('robo1', 'ergebnis00');
      await add('anna1', 'ergebnis00', { brief: 'fremd12345' });
      ok(!n('ergebnis00'), 'Rückgabe durch die KI oder zu einem fremden Auftrag');
      await add('anna1', 'ergebnis01', { status: 'supported' });
      await add('bert1', 'ergebnis02');
      ok(!n('ergebnis02'), 'Dasselbe Ergebnis zweimal');
      const k = sicht('bert1').notes.find((x) => x.id === 'ergebnis01');
      gleich([k.by, k.made, k.status, k.refs], ['Anna', 'ai', undefined, ['hypothese1']], 'Karte');
      gleich(pruefe(rueckgabe([{ resultId: 'r1', type: 'evidence', text: 'x' }])).items[0].bad, 'Schon übernommen.', 'Zweite Rückgabe');
      await als('anna1', { t: 'note:edit', id: 'hypothese1', text: 'Das Formular fragt zu viel' });
      ok(pruefe(rueckgabe([{ resultId: 'r9', type: 'evidence', text: 'x', source: 'y', refs: ['hypothese1'] }])).items[0].notes[0].includes('geändert'), 'Hinweis auf geänderte Karte');
      await send({ t: 'note:del', id: 'bertfrage1' });
      gleich(drift(sicht(mod).briefs[0], sicht(mod).notes), { changed: 1, gone: 1 }, 'Änderungen seit dem Auftrag');
      return '1 Karte';
    });

    await schritt('Laden, löschen, sichern', async () => {
      h.suspend();
      h = new Host({ code: 'DD-KARTE', transport: line(), restore: loadHosted('DD-KARTE') });
      gleich([h.state.briefs.length, n('ergebnis01').refs, n('ergebnis01').rid], [1, ['hypothese1'], 'r1'], 'Nach dem Laden');
      const v = sicht(mod), md = toMarkdown(v), html = toHtml(v);
      for (const t of ['Evidenz, offen · Quelle: Studie, 2025 · Bezug: „Das Formular fragt zu viel“ · mit KI entstanden', '## Aufträge', 'Recherche: Warum brechen so viele ab? (Anna), 1 Ergebnis']) ok(md.includes(t), `„${t}“ fehlt im Ergebnis`);
      ok(html.includes('<em>Evidenz, offen') && html.includes('<h2>Aufträge</h2>'), 'HTML ohne Karten oder Aufträge');
      await send({ t: 'note:del', id: 'hypothese1' });
      ok(!n('ergebnis01').refs, 'Bezug auf eine gelöschte Karte');
      return 'Markdown und HTML';
    });

    await schritt('Voller Raum: 400 Karten mit allen Feldern', async () => {
      for (let i = Object.keys(h.state.notes).length; i < 400; i++) await neu(mod, `voll${String(i).padStart(4, '0')}`, 'discover', 'x'.repeat(120), { type: 'evidence', source: 'Quelle '.repeat(5), refs: ['ergebnis01'] });
      await neu(mod, 'voll99999', 'discover', 'zu viel');
      gleich(Object.keys(h.state.notes).length, 400, 'Zettel');
      const msg = { t: 'state', state: sicht('anna1') }, kb = Math.round(JSON.stringify(msg).length / 1024);
      const take = unpacker();
      let got = null;
      for (const p of [pack(msg)].flat()) got = take(p) || got;
      gleich(got?.state.notes.length, 400, 'Über die Leitung');
      ok(kb < 250, `Stand ist ${kb} KB groß`);
      return `${kb} KB je Person`;
    });
  } catch (e) {
    if (!(e instanceof Abbruch)) throw e;
  } finally {
    h.destroy();
    await advance(1000);
    forgetHosted('DD-KARTE');
    clock.q.clear();
  }
}

async function probeEntdecken() {
  const r = proberaum('dd');
  const { s, send, team } = r;
  const gehe = async (key) => { const i = FLOWS.dd.steps.findIndex((x) => x.key === key); ok(i >= 0, key); await send({ t: 'goto', i }); };
  const fertig = () => until(() => team().every((b) => b.done), 'alle fertig');
  try {
    await schritt('Proberaum: Start bis Einigen, mit Auftrag', async () => {
      sagt(s, 'Registrierung');
      await until(() => team().length === 4 && team().every((b) => b.online), 'vier Leute');
      await send({ t: 'start', f: 'dd' });
      sagt(s, 'Los geht');
      await gehe('discover');
      sagt(s, 'schreibt still');
      await fertig();
      gleich(Object.values(s.notes).map((x) => x.type).sort(), ['hypothesis', 'observation', 'observation', 'question'], 'Karten');
      await gehe('sift');
      const ki = await kiMitSchnittstelle(r), tu = async (a) => (await ruf(ki, () => ki.api.tu({ was: 'zettel', feld: 'discover', text: 'Liegt es am Netz?', ...a }), 100)).r;
      const { r: st } = await ruf(ki, () => ki.api.stand());
      gleich([Object.keys(st.schritt.kartentypen).length, st.raum.zettel.find((x) => x.id === 'probezulang').status], [7, 'offen'], 'Karten im Stand der KI');
      ok(!(await tu({ typ: 'story' })).ok && !(await tu({ bezug: ['weg'] })).ok, 'Falscher Typ oder Bezug');
      const { id } = await tu({ typ: 'hypothesis', quelle: 'Vermutung', bezug: ['probezulang'] });
      gleich([s.notes[id]?.type, s.notes[id]?.source, s.notes[id]?.refs], ['hypothesis', 'Vermutung', ['probezulang']], 'Karte der KI');
      sagt(s, 'Bens Frage');
      await send({ t: 'brief:add', id: 'probeauftrag', kind: 'research', goal: 'Klären', refs: ['probetelefon'] });
      sagt(s, 'So geht Arbeit hinaus');
      await gehe('frame');
      await fertig();
      await gehe('agree');
      sagt(s, 'Zwei Sätze');
      await send({ t: 'note:move', id: 'probewozu', onto: 'probezuviel' });
      sagt(s, 'Ein Problem');
      return '6 Karten, 1 Auftrag';
    });
    await schritt('Proberaum: Ideen bis Ende, mit Prüfstatus', async () => {
      await gehe('ideas');
      await fertig();
      await gehe('shape');
      sagt(s, 'ohne Bezug');
      await send({ t: 'note:card', id: 'probegast', refs: ['probezuviel'] });
      sagt(s, 'In echt stellt');
      await gehe('check');
      await until(() => s.notes.probetest, 'Toms Test');
      gleich([s.notes.probetest.zone, s.notes.probetest.refs], ['deliver', ['probemail']], 'Toms Karte');
      sagt(s, 'setz den Prüfstatus');
      await send({ t: 'note:status', id: 'probetest', s: 'supported' });
      sagt(s, 'Eingeschätzt');
      await gehe('vote');
      await until(() => s.practice.say.includes('Alle Punkte'), 'alle Punkte');
      await gehe('actions');
      sagt(s, 'Ableiten');
      await send({ t: 'act:add', text: 'Wir testen „Nur die E-Mail“, weil der Test dafür spricht', ref: 'probemail' });
      sagt(s, 'Entschieden');
      await gehe('close');
      await until(() => s.practice.say.includes('beenden'), 'alle bewertet');
      await send({ t: 'end' });
      return 'Runde beendet';
    });
    await schritt('Proberaum: Schritte überspringen bricht nichts', async () => {
      const r2 = proberaum('dd');
      try {
        await until(() => r2.team().length === 4, 'vier Leute');
        await r2.send({ t: 'start', f: 'dd' });
        await r2.send({ t: 'goto', i: FLOWS.dd.steps.findIndex((x) => x.key === 'check') });
        await advance(6000);
        ok(r2.s.notes.probemail && r2.s.notes.probetest, 'Ideen oder Test fehlen');
        gleich(r2.s.notes.probetest.refs, ['probemail'], 'Bezug');
      } finally { await r2.schliessen(); }
      return 'direkt zu „Überprüfen“';
    });
  } catch (e) {
    if (!(e instanceof Abbruch)) throw e;
  }
  await aufraeumen(r).catch((e) => { if (!(e instanceof Abbruch)) throw e; });
}

/* ---------- Los ---------- */

/* ---------- Pausen ---------- */

async function pausen() {
  const h = new Host({ code: 'PAUSE-TEST', title: 'Refinement', modName: 'Moderation', kind: 'est', transport: { send() {}, close() {}, destroy() {} } });
  const s = h.state, send = async (m) => { h.receive(h.modPid, m); await settle(); }, sicht = () => project(s, h.modPid, 0);
  try {
    await schritt('Feste Abläufe: Pause erst nach 45–60 min, nur zwischen Abschnitten', async () => {
      const mit = [], sum = (list) => list.reduce((a, x) => a + x.min, 0);
      for (const f of Object.values(FLOWS).filter((x) => !x.steps.some((y) => y.perItem))) {
        const all = sum(f.steps), at = f.steps.flatMap((x, i) => (x.type === 'break' ? [i] : []));
        ok(!f.minutes || (f.minutes >= all && f.minutes <= all + 8), `${f.name}: ${f.minutes} min angegeben, Schritte zusammen ${all}`);
        const teile = [-1, ...at].map((a, k) => sum(f.steps.slice(a + 1, at[k] ?? f.steps.length)));
        teile.forEach((min, k) => {
          ok(min <= 65, `${f.name}: ${min} min am Stück`);
          if (k < at.length) ok(min >= 45 && min <= 60, `${f.name}: Pause nach ${min} min`);
        });
        for (const i of at) {
          ok(f.steps[i].min >= 10 && f.steps[i].min <= 15, `${f.name}: Pause ${f.steps[i].min} min`);
          ok(f.steps[i - 1].type === 'discuss' && (f.steps[i + 1].type === 'write' || f.steps[i + 1].split), `${f.name}: Pause mitten im Abschnitt`);
        }
        if (at.length) mit.push([f.id, ...at.map((i) => f.steps[i - 1].key)]);
      }
      gleich(mit, [['dd', 'agree'], ['story', 'walk']], 'Abläufe mit Pause');
      return 'Double Diamond zwischen den Diamanten, Story Map vor dem Schneiden';
    });
    await schritt('Pro Item: Pause wird fällig, Timer und Item bleiben', async () => {
      await send({ t: 'e:add', items: Array.from({ length: 24 }, (_, i) => ({ title: `Item ${i + 1}` })) });
      const plan = (n) => itemPlan(FLOWS.poker, { items: Array(n).fill({}), timebox: 3 }).breaks;
      gleich([plan(20), plan(23), plan(24), plan(40), plan(41)], [0, 0, 1, 1, 2], 'Pausen je nach Zahl der Items');
      gleich(itemPlan(FLOWS.poker, sicht().est), { breaks: 1, min: 90, every: 17, tail: 7 }, 'Plan für 24 Items');
      await send({ t: 'rest', v: true });
      gleich(s.rest, null, 'Pause in der Lobby');
      await send({ t: 'start', f: 'poker' });
      await send({ t: 'goto', i: 1 });
      for (let i = 0; i < 16; i++) await send({ t: 'e:accept', id: s.est.current, v: '3' });
      ok(!restDue(FLOWS.poker, sicht().est), 'Pause nach 16 Items fällig');
      await send({ t: 'e:accept', id: s.est.current, v: '3' });
      ok(restDue(FLOWS.poker, sicht().est), 'Pause nach 17 Items nicht fällig');
      await advance(60000);
      const cur = s.est.current, dur = s.timer.dur, left = s.timer.endsAt - clock.now;
      await send({ t: 'rest', v: true });
      gleich([sicht().rest, s.timer.dur, s.timer.running], [true, 600000, true], 'Pause läuft');
      await advance(300000);
      await send({ t: 'rest', v: false });
      gleich([sicht().rest, s.est.current, s.timer.dur, s.timer.endsAt - clock.now], [false, cur, dur, left], 'Nach der Pause');
      ok(!restDue(FLOWS.poker, sicht().est), 'Pause gleich wieder fällig');
      await send({ t: 'rest', v: true });
      await send({ t: 'goto', i: 2 });
      gleich(s.rest, null, 'Pause nach einem Sprung');
      return '24 Items, 1 Pause';
    });
    await schritt('Gespeicherte Räume von früher: Schritt bleibt derselbe', async () => {
      const alt = addBreaks({ stepIdx: 5, log: [{ k: 'step', i: 4 }, { k: 'step', i: 5 }] }, FLOWS.dd), key = (i) => FLOWS.dd.steps[i].key;
      gleich([key(alt.stepIdx), alt.log.map((e) => key(e.i))], ['ideas', ['agree', 'ideas']], 'Umgerechnet');
      gleich(addBreaks(alt, FLOWS.dd).stepIdx, 6, 'Zweimal umgerechnet');
      gleich(addBreaks({ stepIdx: 13, breaks: true }, FLOWS.dd).stepIdx, 11, 'Ablauf inzwischen kürzer');
      return 'Ideen';
    });
  } catch (e) {
    if (!(e instanceof Abbruch)) throw e;
  } finally {
    h.destroy();
    forgetHosted('PAUSE-TEST');
    clock.q.clear();
  }
}

/** User Story Mapping: Das Team legt die Felder selbst an. Ein echter Raum mit zwei Leuten und einer KI. */
async function storyMap() {
  const line = () => ({ send() {}, close() {}, destroy() {} });
  let h = new Host({ code: 'MAP-TEST', title: 'Neuer Shop', modName: 'Moderation', kind: 'est', transport: line() });
  const mod = h.modPid, als = async (pid, m) => { h.receive(pid, m); await settle(); }, send = (m) => als(mod, m);
  const gehe = (key) => send({ t: 'goto', i: FLOWS.story.steps.findIndex((x) => x.key === key) });
  const sicht = (pid = mod) => project(h.state, pid, 0), namen = () => h.state.grid.cols.map((c) => c.label);
  const rein = async (cid, m) => { h.onData(cid, { t: 'join', secret: `geheim-${cid}`, ...m }); await settle(); };
  const raster = (pid, m) => als(pid, { t: 'grid', what: 'cols', ...m });
  const feld = (id) => formatOf(sicht()).zones.find((z) => z.id === id);
  const neu = (pid, id, zone, text, y = 60) => { const z = feld(zone); return als(pid, { t: 'note:add', id, x: z.x + 20, y: z.y + y, zone, az: zone, text }); };
  try {
    await schritt('Vorbereitung: Ablauf hängt an der Methode, hin und zurück', async () => {
      await rein('g1', { pid: 'anna1', name: 'Anna' });
      await rein('g2', { pid: 'bert1', name: 'Bert' });
      gleich([sicht().est?.method, sicht().pick], ['poker', null], 'Neuer Raum in Planen');
      await als('anna1', { t: 'pick', f: 'story' });
      for (const f of ['ssc', 'poker']) await send({ t: 'pick', f });
      gleich(sicht().pick, null, 'Festlegen durch Teilnehmende oder mit fremder Methode');
      await send({ t: 'pick', f: 'story' });
      gleich([sicht().pick, sicht().est], ['story', null], 'Story Map gewählt');
      await als('anna1', { t: 'vote', f: 'story' });
      gleich(h.state.votes, {}, 'Abstimmen in Planen');
      await send({ t: 'e:cfg', method: 'bucket' });
      gleich([sicht().pick, sicht().est.method], [null, 'bucket'], 'Zurück zu einer Methode mit Items');
      await send({ t: 'pick', f: 'story' });
      await send({ t: 'start', f: 'story' });
      gleich([h.state.phase, h.state.formatId, h.state.grid.cols.length, h.state.grid.lanes.length], ['retro', 'story', 1, 1], 'Start');
      await send({ t: 'e:add', items: [{ title: 'Fremd' }] });
      gleich(Object.keys(h.state.est.items).length, 0, 'Items während der Story Map');
      await send({ t: 'agent' });
      await rein('g3', { pid: 'robo1', name: 'Robo', ki: h.state.people[mod].ticket });
      return 'Story Map, 2 Leute, 1 KI';
    });
    await schritt('Weg: alle legen Schritte an, benennen und schieben, die KI nicht', async () => {
      const erster = h.state.grid.cols[0].id;
      await raster('anna1', { do: 'name', id: erster, label: 'Zu früh' });
      gleich(namen(), [''], 'Schritt benennen im Regeln-Schritt');
      await gehe('path');
      await raster('anna1', { do: 'name', id: erster, label: '  Artikel   suchen ' });
      await raster('bert1', { do: 'add', id: 'zahlen', label: 'Bezahlen' });
      await raster('anna1', { do: 'add', id: 'korb', label: 'In den Korb legen' });
      await raster('anna1', { do: 'add', id: 'korb', label: 'Doppelt' });
      await raster('robo1', { do: 'add', id: 'robo', label: 'Von der KI' });
      await raster('bert1', { do: 'add', id: 'böse"id', label: 'x' });
      await raster('bert1', { do: 'add', what: 'lanes', id: 'frueh', label: 'Zu früh' });
      await raster('bert1', { do: 'add', what: '__proto__', id: 'abc' });
      gleich([namen(), h.state.grid.lanes.length], [['Artikel suchen', 'Bezahlen', 'In den Korb legen'], 1], 'Schritte');
      await raster('bert1', { do: 'move', id: 'korb', d: -1 });
      await raster('bert1', { do: 'move', id: erster, d: -1 });
      gleich(namen(), ['Artikel suchen', 'In den Korb legen', 'Bezahlen'], 'Nach dem Schieben');
      await neu('anna1', 'fruehzettel', 'korb-pool', 'Noch nicht');
      ok(!h.state.notes.fruehzettel, 'Zettel, bevor der Weg steht');
      const v = sicht(), f = formatOf(v), st = f.steps[v.stepIdx];
      gleich([gridStatus(v, f, st), gridReady(v, f, st)], ['3 Schritte', true], 'Regie');
      return namen().join(' → ');
    });
    const suchen = h.state.grid.cols[0].id;
    await schritt('Stories: still, nur unter den Schritten, Raster bleibt fest', async () => {
      await gehe('stories');
      await neu('anna1', 'annasuche1', `${suchen}-pool`, 'Nach Namen suchen');
      await neu('bert1', 'bertfilter', `${suchen}-pool`, 'Nach Farbe filtern', 180);
      await neu('bert1', 'bertkarte1', 'zahlen-pool', 'Mit Karte zahlen');
      const g = sicht('anna1').notes.find((n) => n.id === 'bertkarte1');
      gleich([g.ghost, 'text' in g], [true, false], 'Berts Story für Anna');
      await advance(6000);
      await raster('anna1', { do: 'add', id: 'spaet', label: 'Versand' });
      await raster('anna1', { do: 'name', id: 'korb', label: 'Anders' });
      gleich(namen().length + namen()[1], '3In den Korb legen', 'Teilnehmende ändern den Weg beim stillen Schreiben');
      return '3 Stories';
    });
    await schritt('Durchgehen: Bühne folgt dem Weg, Zettel wandern mit ihrem Schritt', async () => {
      await gehe('walk');
      gleich(stageOrder(sicht()).map((n) => n.id), ['annasuche1', 'bertfilter', 'bertkarte1'], 'Reihenfolge auf der Bühne');
      const n = h.state.notes.bertkarte1, ab = () => n.x - feld('zahlen-pool').x, vorher = ab(), x = n.x;
      await raster('anna1', { do: 'move', id: 'zahlen', d: -1 });
      ok(ab() === vorher && n.x !== x, 'Zettel bleibt beim Schieben zurück');
      await raster('anna1', { do: 'move', id: 'zahlen', d: 1 });
      gleich([ab(), n.x], [vorher, x], 'Zurückgeschoben');
      await raster('anna1', { do: 'del', id: 'zahlen' });
      gleich(namen().length, 3, 'Schritt mit Zetteln gelöscht');
      await raster('anna1', { do: 'add', id: 'leer', label: 'Leer' });
      await raster('anna1', { do: 'del', id: 'leer' });
      gleich(namen().length, 3, 'Leerer Schritt nicht gelöscht');
      return 'links nach rechts';
    });
    await schritt('Schneiden: erstes Release entsteht, Lücken stehen in der Regie', async () => {
      await gehe('slice');
      const r1 = h.state.grid.lanes[0].id;
      gleich(h.state.grid.lanes.map((l) => l.label), ['Release 1', ''], 'Bahnen');
      ok(h.state.notes.annasuche1.y > feld(`${suchen}-pool`).y, 'Zettel nicht mit ihrer Bahn gewandert');
      const hoch = (pid, id, c) => { const z = feld(`${c}-${r1}`); return als(pid, { t: 'note:move', id, x: z.x + 20, y: z.y + 60, az: z.id }); };
      await hoch('bert1', 'annasuche1', suchen);
      const v = sicht(), f = formatOf(v), st = f.steps[v.stepIdx];
      gleich([gridStatus(v, f, st), gridReady(v, f, st)], ['Release 1: 1 Story · 2 Schritte noch ohne', false], 'Regie');
      await hoch('anna1', 'bertkarte1', 'zahlen');
      await raster('anna1', { do: 'add', what: 'lanes', id: 'zwei' });
      await raster('anna1', { do: 'name', what: 'lanes', id: 'pool', label: 'Müll' });
      await raster('anna1', { do: 'del', what: 'lanes', id: 'pool' });
      gleich(h.state.grid.lanes.map((l) => l.label), ['Release 1', 'Release 2', ''], 'Zweites Release über „Ohne Release“');
      await gehe('walk'); await gehe('slice');
      gleich(h.state.grid.lanes.length, 3, 'Releases nach einem Rücksprung');
      return 'Release 1 und 2';
    });
    await schritt('Layout: Spalten gleich breit, Zeilen gleich hoch, hin und zurück', async () => {
      const f = formatOf(sicht()), z = f.zones, roots = [{ id: 'a', x: z[0].x + 150, y: z[0].y + 60, az: z[0].id }, { id: 'b', x: z[4].x + 20, y: z[4].y + 60, az: z[4].id }];
      const l = computeLayout(f, roots, (id) => (id === 'b' ? 500 : 100));
      const maß = (k, w) => new Set(z.map((x, i) => `${x[k]}:${l.rects[i][w]}`)).size;
      gleich([maß('col', 'w'), maß('row', 'h'), l.rects[0].w > l.rects[3].w, l.rects[1].h > l.rects[0].h], [3, 3, true, true], 'Maße');
      ok(l.rects.every((a, i) => l.rects.every((b, j) => i === j || a.x + a.w <= b.x || b.x + b.w <= a.x || a.y + a.h <= b.y || b.y + b.h <= a.y)), 'Felder überlappen');
      for (const n of roots) { const w = l.toWorld(n); gleich(l.toBase(w.x, w.y, n.az), { x: n.x, y: n.y }, 'Hin und zurück'); }
      return `${z.length} Felder`;
    });
    await schritt('Neu geladen: Karte steht noch', async () => {
      h.suspend();
      h = new Host({ code: 'MAP-TEST', restore: loadHosted('MAP-TEST'), transport: line() });
      gleich([h.state.formatId, namen().length, h.state.grid.lanes.length, h.step().key, Object.keys(h.state.notes).length], ['story', 3, 3, 'slice', 3], 'Nach dem Laden');
      return '3 Schritte, 2 Releases';
    });
    await schritt('Ergebnis: Tabelle, CSV passt in den Import', async () => {
      await gehe('close');
      await send({ t: 'end' });
      const v = sicht(), md = toMarkdown(v), html = toHtml(v), rows = parseCsv(toCsv(v).replace(/^\uFEFF/, ''));
      ok(md.includes('### Release 1\n\n- **Artikel suchen**\n  - Nach Namen suchen (Anna)') && !md.includes('Alle Zettel'), 'Markdown');
      ok(html.includes('<th>Bezahlen</th>') && html.includes('<li>Mit Karte zahlen (Bert)</li>'), 'HTML');
      gleich(fileName(v), 'story-map-2026-01-05-neuer-shop.md', 'Dateiname');
      gleich(rows.slice(0, 2), [['Titel', 'Typ', 'Übergeordnet', 'Release', 'Beschreibung'], ['Nach Namen suchen', 'Story', 'Artikel suchen', 'Release 1', '']], 'CSV');
      const { map } = analyze(rows);
      gleich([map.title, map.type, map.parent, map.desc], [0, 1, 2, 4], 'Spalten im Import');
      return `${rows.length - 1} Stories`;
    });
  } catch (e) {
    if (!(e instanceof Abbruch)) throw e;
  } finally {
    h.destroy();
    forgetHosted('MAP-TEST');
    clock.q.clear();
  }
}

/* ---------- Verbindungslücken: Nichts geht verloren, nichts zählt doppelt ---------- */

async function luecken() {
  const leitungen = new Map(); // cid -> Gast, nur solange die Leitung steht
  const line = () => ({ send: (cid, m) => leitungen.get(cid)?.onData(JSON.parse(JSON.stringify(m))), close(cid) { leitungen.delete(cid); }, destroy() {} });
  let h = new Host({ code: 'LUECKE-1', title: 'Lücken', modName: 'Moderation', kind: 'retro', transport: line() }), nr = 0;
  const send = async (m) => { h.receive(h.modPid, m); await settle(); };
  const gehe = (type) => send({ t: 'goto', i: flowOf(h.state).steps.findIndex((x) => x.type === type) });
  /** Ein Gast mit der echten NetSession. verbinde/trenne/stumm spielen das Netz, stumm = weg, aber noch niemand hat es gemerkt. */
  const gast = (name, mehr = {}) => {
    const g = new NetSession({ mode: 'local', code: 'LUECKE-1', name, ...mehr });
    const x = { g, cid: null, spaet: [], tu: async (m) => { const n = g.send(m); await settle(); return n; }, mein: (id) => g.last.notes.find((n) => n.id === id) };
    g.on('late', (t) => x.spaet.push(...t));
    x.stumm = () => { leitungen.delete(x.cid); };
    x.verbinde = async () => {
      const cid = x.cid = `c${++nr}`;
      leitungen.set(cid, g); g.ready = false; g.reconnecting = false; h.t.onConnect(cid);
      g.t = { send: (m) => { if (leitungen.has(cid)) h.onData(cid, JSON.parse(JSON.stringify(m))); }, destroy() {} };
      g.t.send(g.hello());
      await settle();
    };
    return x;
  };
  const zettel = (id, text) => ({ t: 'note:add', id, x: 40, y: 130, zone: 'start', az: 'start', text });
  try {
    const a = gast('Anna'), b = gast('Bert');
    await schritt('Geschrieben, bevor jemand die Lücke merkt: kommt nach dem Verbinden an', async () => {
      await a.verbinde(); await b.verbinde();
      await send({ t: 'start', f: 'ssc' });
      await gehe('write');
      await a.tu(zettel('annaeins1', 'Vor der Lücke'));
      ok(!a.g.unsent().length && h.state.notes.annaeins1, 'Ohne Lücke bleibt etwas liegen');
      a.stumm();
      const n = await a.tu(zettel('annazwei2', ''));
      await a.tu({ t: 'note:edit', id: 'annazwei2', text: 'In der Lücke' });
      await a.tu({ t: 'cursor', x: 1, y: 1 });
      await a.tu({ t: 'done', v: true });
      ok(a.g.pending(n) && !h.state.notes.annazwei2, 'Die Lücke ist keine');
      gleich(a.g.unsent(), ['In der Lücke'], 'Noch nicht angekommen');
      await a.verbinde();
      gleich([h.state.notes.annazwei2?.text, h.state.people[a.g.pid].done, a.mein('annazwei2')?.text, a.g.last.ack === a.g.seq, a.g.unsent(), a.spaet], ['In der Lücke', true, 'In der Lücke', true, [], []], 'Nach dem Verbinden');
      return 'Zettel, Änderung, „Fertig“';
    });
    await schritt('Angekommen, aber die Quittung ging verloren: zählt nur einmal', async () => {
      await send({ t: 'goto', i: FLOWS.ssc.steps.findIndex((x) => x.type === 'vote') });
      const cid = a.cid;
      leitungen.set(cid, { onData() {} }); // hinaus geht es noch, zurück kommt nichts
      await a.tu({ t: 'dot', id: 'annaeins1', d: 1 });
      await a.tu({ t: 'chat', text: 'Nur einmal' });
      ok(a.g.unsent().length === 1 && h.state.notes.annaeins1.dots[a.g.pid] === 1, 'Der Host hat es nicht bekommen');
      await a.verbinde();
      gleich([h.state.notes.annaeins1.dots[a.g.pid], h.state.log.filter((e) => e.text === 'Nur einmal').length, a.g.unsent()], [1, 1, []], 'Punkt und Nachricht');
      // Dasselbe, aber die Moderation lädt dazwischen neu.
      leitungen.set(a.cid, { onData() {} });
      await a.tu({ t: 'dot', id: 'annaeins1', d: 1 });
      await a.tu({ t: 'chat', text: 'Auch nur einmal' });
      h.suspend();
      h = new Host({ code: 'LUECKE-1', transport: line(), restore: loadHosted('LUECKE-1') });
      await a.verbinde(); await b.verbinde();
      gleich([h.state.notes.annaeins1.dots[a.g.pid], h.state.log.filter((e) => e.text === 'Auch nur einmal').length], [2, 1], 'Nach dem Neuladen der Moderation');
      await send({ t: 'spot', id: null });
      ok(project(h.state, h.modPid, h.ackOf(h.modPid)).ack === 0, 'Die Moderation zählt nach dem Neuladen nicht von vorn');
      return 'auch nach dem Neuladen der Moderation';
    });
    await schritt('Gast lädt neu: Seine Zählung beginnt von vorn', async () => {
      const neu = gast('Bert', { pid: b.g.pid, secret: b.g.secret, rid: b.g.rid });
      for (let i = 0; i < 20; i++) await b.tu({ t: 'cursor', x: i, y: 1 });
      b.stumm();
      await neu.verbinde();
      gleich([neu.g.pid, h.ackOf(b.g.pid)], [b.g.pid, 0], 'Quittung nach dem Neuladen');
      await neu.tu({ t: 'chat', text: 'Wieder da' });
      gleich([h.ackOf(b.g.pid), h.state.log.at(-1).text], [1, 'Wieder da'], 'Erste Nachricht danach');
      return 'nichts gilt zu früh als bestätigt';
    });
    await schritt('Die Runde ist weiter: Text kommt zurück, alte Stimmen zählen nicht', async () => {
      a.stumm();
      const vorher = h.state.notes.annaeins1.dots[a.g.pid];
      await a.tu({ t: 'dot', id: 'annaeins1', d: 1 });
      await a.tu({ t: 'done', v: true });
      await a.tu(zettel('annadrei3', 'Zu spät'));
      await a.tu(zettel('annavier4', 'Wieder gelöscht'));
      await a.tu({ t: 'note:del', id: 'annavier4' });
      await a.tu({ t: 'chat', text: 'Der Chat geht immer' });
      await gehe('actions');
      await a.verbinde();
      gleich([a.spaet, h.state.notes.annadrei3 ?? null, h.state.people[a.g.pid].done, h.state.notes.annaeins1.dots[a.g.pid]], [['Zu spät'], null, false, vorher], 'Zettel nach dem Schreiben');
      ok(h.state.log.some((e) => e.text === 'Der Chat geht immer') && !a.g.unsent().length, 'Chat aus der Lücke');
      a.spaet.length = 0; a.stumm();
      await a.tu({ t: 'chat', text: 'Raum ist zu' });
      a.g.finish('closed');
      gleich(a.spaet, ['Raum ist zu'], 'Raum schließt während der Lücke');
      return '„Zu spät“ steht beim Gast';
    });
    await schritt('Schätzen: Karte gilt nur für ihr Item, fremde Änderung am Steckbrief bleibt', async () => {
      h.destroy(); await advance(500);
      h = new Host({ code: 'LUECKE-1', title: 'Lücken', modName: 'Moderation', kind: 'decide', transport: line() });
      const c = gast('Cleo'), d = gast('Dora');
      await c.verbinde(); await d.verbinde();
      await send({ t: 'e:cfg', method: 'handover' });
      await send({ t: 'e:add', items: [{ title: 'Eins' }, { title: 'Zwei' }] });
      await send({ t: 'start', f: 'handover' });
      await gehe('poker');
      const eins = h.state.est.current, k = briefOf('handover').fields.map((f) => f.k), karte = deckOf(h.state.est)[1];
      c.stumm();
      await c.tu({ t: 'e:vote', v: karte });
      await c.tu({ t: 'e:note', id: eins, text: 'Notiz aus der Lücke' });
      await c.tu({ t: 'e:brief', id: eins, k: k[0], text: 'Alt von Cleo' });
      await c.tu({ t: 'e:brief', id: eins, k: k[1], text: 'Nur von Cleo' });
      await d.tu({ t: 'e:brief', id: eins, k: k[0], text: 'Neu von Dora' });
      await c.verbinde();
      const it = h.state.est.items[eins];
      gleich([h.state.est.votes[c.g.pid], it.notes.map((n) => n.text), it.brief[k[0]], it.brief[k[1]], c.spaet], [karte, ['Notiz aus der Lücke'], 'Neu von Dora', 'Nur von Cleo', ['Alt von Cleo']], 'Gleiches Item');
      c.stumm();
      await send({ t: 'e:revote' });
      await c.verbinde(); c.stumm();
      await c.tu({ t: 'e:vote', v: karte });
      await send({ t: 'e:pick', id: Object.keys(h.state.est.items).find((x) => x !== eins) });
      await c.verbinde();
      gleich([h.state.est.votes[c.g.pid] ?? null, c.g.last.ack === c.g.seq], [null, true], 'Karte beim nächsten Item');
      return 'keine Karte am falschen Item';
    });
    await schritt('Dauerbetrieb: Gespeichert wird trotzdem', async () => {
      let mal = 0; const alt = h.save;
      h.save = function () { mal++; return alt.call(this); };
      for (let i = 0; i < 50; i++) { await send({ t: 'chat', text: `Nachricht ${i}` }); await advance(200); }
      ok(mal >= 4 && mal <= 6, `${mal} mal gespeichert in 10 s`);
      gleich(loadHosted('LUECKE-1').log.filter((e) => e.k === 'chat').length >= 40, true, 'Nachrichten im Speicher');
      return `${mal} mal in 10 s`;
    });
  } catch (e) {
    if (!(e instanceof Abbruch)) throw e;
  } finally {
    h.destroy();
    await advance(1000);
    for (const k of Object.values(speicher)) k.clear();
    clock.q.clear();
  }
}

/* ---------- Kleine Updates: Nach dem ersten Stand geht nur der Unterschied hinaus ---------- */

async function updates() {
  const post = new Map(); // cid -> { g: Gast oder null, alle: [Nachrichten], weg: so viele gehen verloren }
  const h = new Host({ code: 'KLEIN-1', title: 'Klein', modName: 'Moderation', kind: 'retro', transport: {
    send(cid, m) { const x = post.get(cid), roh = JSON.parse(JSON.stringify(m)); x.alle.push(roh); if (x.weg) x.weg--; else x.g?.onData(roh); }, close() {}, destroy() {} } });
  const send = async (m) => { h.receive(h.modPid, m); await settle(); };
  const stand = (x) => { const s = JSON.parse(JSON.stringify(project(h.state, x.g.pid, 0))); return [{ ...x.g.last, ack: 0 }, s]; };
  const stimmt = (x, was) => { const [ist, soll] = stand(x); ok(isDeepStrictEqual(ist, soll), `${was}: Der Gast sieht etwas anderes als der Host`); };
  const gast = async (cid, name) => {
    const g = new NetSession({ mode: 'local', code: 'KLEIN-1', name }), x = { g, alle: [], weg: 0 };
    post.set(cid, x);
    g.t = { send: (m) => h.onData(cid, JSON.parse(JSON.stringify(m))), destroy() {} };
    h.t.onConnect(cid); g.t.send(g.hello()); await settle();
    return x;
  };
  try {
    await schritt('Listen und Objekte: neu, weg, umsortiert, geändert', async () => {
      const faelle = [
        [{ a: 1, b: { c: 2, d: 3 } }, { b: { c: 2, d: 4 }, e: null }],
        [{ l: [{ id: 'a' }, { id: 'b', t: 1 }, { id: 'c' }] }, { l: [{ id: 'c' }, { id: 'x' }, { id: 'y' }, { id: 'b', t: 2 }] }],
        [{ l: [{ id: 'a' }] }, { l: [] }], [{ l: [] }, { l: [{ id: 'a' }] }], [{ l: [1, 2] }, { l: [2] }], [{ l: { a: 1 } }, { l: [1] }], [{ l: null }, { l: { a: [] } }],
        [{ l: [{ id: 'a' }, { id: 'a' }] }, { l: [{ id: 'a', t: 1 }, { id: 'a' }] }],
      ];
      for (const [a, b] of faelle) ok(isDeepStrictEqual(patch(structuredClone(a), JSON.parse(JSON.stringify(diff(a, b)))), b), `${JSON.stringify(a)} → ${JSON.stringify(b)}`);
      gleich([diff({ a: [{ id: 1 }], b: [1] }, { a: [{ id: 1 }], b: [1], c: undefined }) ?? null], [null], 'Gleicher Stand');
      for (const [a, x] of [[{}, null], [{}, { p: { a: { s: {} } } }], [{ a: 1 }, { p: { a: { s: {} } } }], [[{ id: 1 }], { o: [0, 2] }], [[{ id: 1 }], { o: [-1, 1] }], [[{ id: 1 }], { o: [-1, 1e9] }], [[{ id: 1 }], { u: [{ i: 'length', v: {} }] }]]) {
        let kracht = false; try { patch(a, x); } catch { kracht = true; }
        ok(kracht, `Unpassendes geht durch: ${JSON.stringify(x)}`);
      }
      return `${faelle.length} Fälle`;
    });
    const a = await gast('c1', 'Anna'), b = await gast('c2', 'Bert');
    post.set('alt', { g: null, alle: [] });
    h.t.onConnect('alt'); h.onData('alt', { t: 'join', pid: 'altgast1', secret: 'x', name: 'Alter Tab' }); await settle();
    await schritt('Erst der ganze Stand, danach nur, was sich ändert', async () => {
      await send({ t: 'start', f: 'ssc' });
      await send({ t: 'goto', i: 1 });
      for (let i = 0; i < 40; i++) { a.g.send({ t: 'note:add', id: `zettel${String(i).padStart(2, '0')}`, x: i, y: i, zone: 'start', az: 'start', text: `Ein Zettel mit etwas Text, Nummer ${i}` }); await settle(); }
      stimmt(a, 'Anna'); stimmt(b, 'Bert');
      for (const x of [a, b]) x.alle.length = 0;
      a.g.send({ t: 'note:edit', id: 'zettel07', text: 'Neu' }); await settle();
      const gross = (x) => x.alle.reduce((n, m) => n + JSON.stringify(m).length, 0), klein = gross(b), ganz = JSON.stringify(project(h.state, a.g.pid, 0)).length;
      stimmt(a, 'Anna'); stimmt(b, 'Bert');
      ok(a.alle.every((m) => m.t === 'patch') && gross(a) < 400 && gross(b) < 400, `${gross(a)} und ${gross(b)} Zeichen für eine Änderung`);
      a.g.last.notes.length = 0; // was die Oberfläche mit ihrem Stand macht, darf den nächsten nicht stören
      await send({ t: 'goto', i: 2 });
      stimmt(a, 'Anna nach dem Aufdecken'); stimmt(b, 'Bert nach dem Aufdecken');
      return `${klein} statt ${ganz} Zeichen`;
    });
    await schritt('Etwas fehlt: Der Gast holt sich einmal alles', async () => {
      a.alle.length = 0; a.weg = 1;
      await send({ t: 'chat', text: 'Geht verloren' });
      await send({ t: 'chat', text: 'Kommt an' });
      gleich(a.alle.map((m) => m.t), ['patch', 'patch', 'state'], 'Nachrichten an Anna');
      stimmt(a, 'Anna');
      await send({ t: 'chat', text: 'Danach' });
      gleich([a.alle.at(-1).t, a.g.last.log.at(-1).text], ['patch', 'Danach'], 'Danach');
      stimmt(a, 'Anna');
      return 'eine Anfrage genügt';
    });
    await schritt('Gast mit älterer Version bekommt weiter den ganzen Stand', async () => {
      const x = post.get('alt').alle.filter((m) => m.t !== 'welcome');
      ok(x.length > 40 && x.every((m) => m.t === 'state' && m.s.notes), 'Ein alter Tab bekommt etwas, das er nicht versteht');
      return 'ohne Unterschiede';
    });
    await schritt('Alle Abläufe: Unterschied angewandt ergibt denselben Stand', async () => {
      gleich([...abweichung], [], 'Abweichungen');
      ok(unterschiede > 500, `Nur ${unterschiede} Unterschiede geprüft`);
      return `${unterschiede} Unterschiede`;
    });
  } catch (e) {
    if (!(e instanceof Abbruch)) throw e;
  } finally {
    h.destroy();
    await advance(1000);
    for (const k of Object.values(speicher)) k.clear();
    clock.q.clear();
  }
}

/* ---------- Tastatur: Wohin führt eine Pfeiltaste auf dem Board? ---------- */

async function tastatur() {
  try {
    await schritt('Pfeiltasten finden den Zettel, den man dort sieht', async () => {
      const { nextTo } = await mod('ui/boardkeys.js');
      // Zwei Spalten: links a über b, rechts c leicht versetzt neben a, d weit unten.
      const r = (id, x, y) => ({ id, x, y, w: 176, h: 100 }), [a, b, c, d] = [r('a', 0, 0), r('b', 0, 130), r('c', 400, 20), r('d', 420, 900)];
      const von = (x, dir) => nextTo(x, [a, b, c, d].filter((y) => y !== x), dir)?.id ?? null;
      gleich([von(a, [1, 0]), von(a, [0, 1]), von(b, [0, -1]), von(c, [-1, 0]), von(c, [0, 1]), von(a, [-1, 0]), von(d, [0, -1])], ['c', 'b', 'a', 'a', 'd', null, 'c'], 'Nächster Zettel');
      const orte = [a, b, c, d], da = new Set(['a']);
      for (let neu = true; neu;) { neu = false; for (const x of orte) if (da.has(x.id)) for (const dir of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const y = von(x, dir); if (y && !da.has(y)) { da.add(y); neu = true; } } }
      gleich(da.size, 4, 'Alle Zettel sind erreichbar');
      return 'rechts, unten, zurück';
    });
  } catch (e) { if (!(e instanceof Abbruch)) throw e; }
}

/* ---------- Versionsabgleich: Moderation und Gast mit verschiedenen Ständen ---------- */

// Der Worker für Cloudflare (cloudflare/worker.js): Wer bekommt TURN-Zugangsdaten, und was steht darin?
async function turnWorker() {
  const kopie = join(tmp, 'worker.mjs'), altFetch = globalThis.fetch;
  cpSync(join(dirname(fileURLToPath(import.meta.url)), '..', 'cloudflare', 'worker.js'), kopie);
  const modul = await import(pathToFileURL(kopie).href), worker = modul.default, TTL = 8 * 3600;
  const env = { TURN_KEY_ID: 'kennung', TURN_KEY_SECRET: 'nur-im-test', TURN_LABEL: 'test', ALLOWED_ORIGINS: 'https://example.org/, https://b.example' };
  const anfragen = [];
  let antwort = () => new Response(JSON.stringify({ iceServers: [
    { urls: ['stun:stun.cloudflare.com:3478'] },
    { urls: ['turn:turn.cloudflare.com:3478?transport=udp', 'turn:turn.cloudflare.com:53?transport=udp', 'turns:turn.cloudflare.com:443?transport=tcp'], username: 'u', credential: 'c' },
  ] }), { status: 201 });
  const frag = (headers = {}, e = env, method = 'GET', pfad = '/api/turn') => worker.fetch(new Request(`https://app.example${pfad}`, { method, headers }), e);
  const altError = console.error;
  globalThis.fetch = async (url, opt) => { anfragen.push({ url: String(url), opt }); return antwort(); };
  try {
    await schritt('Exportiert nur den Handler, sonst startet Cloudflare ihn nicht', async () => {
      gleich(Object.keys(modul), ['default'], 'Exporte');
      return 'nur default';
    });
    await schritt('Eigene Seite: nur TURN, ohne STUN und ohne Port 53, nie gespeichert', async () => {
      const r = await frag({ 'Sec-Fetch-Site': 'same-origin' }), text = await r.text();
      gleich([r.status, r.headers.get('Cache-Control')], [200, 'no-store'], 'Antwort');
      gleich(JSON.parse(text), { iceServers: [{ urls: ['turn:turn.cloudflare.com:3478?transport=udp', 'turns:turn.cloudflare.com:443?transport=tcp'], username: 'u', credential: 'c' }] }, 'Zugangsdaten');
      gleich(JSON.parse(anfragen[0].opt.body), { ttl: TTL, customIdentifier: 'test' }, 'Anfrage an Cloudflare');
      ok(anfragen[0].url.endsWith('/turn/keys/kennung/credentials/generate-ice-servers'), `falsche Adresse: ${anfragen[0].url}`);
      ok(!text.includes(env.TURN_KEY_SECRET), 'Der Schlüssel steht in der Antwort');
      return `gültig ${TTL / 3600} Stunden`;
    });
    await schritt('Fremde Seiten bekommen nichts, eingetragene schon', async () => {
      anfragen.length = 0;
      const status = [];
      for (const k of [{ Origin: 'https://fremd.example' }, { 'Sec-Fetch-Site': 'cross-site' }, { 'Sec-Fetch-Site': 'none' }]) status.push((await frag(k)).status);
      gleich([status, anfragen.length], [[403, 403, 403], 0], 'fremde Seiten');
      const r = await frag({ Origin: 'https://example.org', 'Sec-Fetch-Site': 'cross-site' });
      gleich([r.status, r.headers.get('Access-Control-Allow-Origin')], [200, 'https://example.org'], 'eingetragene Seite');
      return 'nach Origin und Sec-Fetch-Site';
    });
    await schritt('Ohne Schlüssel, zu oft, falsche Methode, Störung bei Cloudflare', async () => {
      console.error = () => {};
      const status = [(await frag({}, {})).status, (await frag({}, { ...env, TURN_LIMIT: { limit: async () => ({ success: false }) } })).status, (await frag({}, env, 'POST')).status];
      antwort = () => new Response('kaputt', { status: 500 });
      status.push((await frag()).status);
      gleich(status, [503, 429, 405, 502], 'Statuscodes');
      return status.join(', ');
    });
    await schritt('Alles andere sind Dateien, aber nicht unter /api/', async () => {
      const e = { ASSETS: { fetch: async () => new Response('datei') } };
      gleich([await (await frag({}, e, 'GET', '/index.html')).text(), (await frag({}, e, 'GET', '/api/x')).status, (await frag({}, {}, 'GET', '/')).status], ['datei', 404, 404], 'Wege');
      return 'Dateien ausgeliefert';
    });
  } finally { globalThis.fetch = altFetch; console.error = altError; }
}

async function staende() {
  const leitungen = new Map(), altFetch = globalThis.fetch;
  let server = 'v2', nr = 0; // Stand auf dem Server, null = keine config.json
  globalThis.fetch = async (url) => (url === 'config.json' && server ? new Response(JSON.stringify({ build: { version: server } })) : new Response(null, { status: 404 }));
  const line = { send: (cid, m) => leitungen.get(cid)?.(JSON.parse(JSON.stringify(m))), close(cid) { leitungen.delete(cid); }, destroy() {} };
  const h = new Host({ code: 'STAND-1', title: 'Stände', modName: 'Moderation', kind: 'retro', transport: line });
  h.v = 'v2';
  const mod = new LocalSession(h), gemeldet = [];
  mod.on('mixed', (x) => gemeldet.push(x));
  const warte = async () => { for (let i = 0; i < 5; i++) { await settle(); await new Promise((r) => setImmediate(r)); } };
  const rein = async (g, hello = g.hello()) => {
    const cid = g.cid = `s${++nr}`;
    leitungen.set(cid, (m) => g.onData(m)); h.t.onConnect(cid); h.onData(cid, JSON.parse(JSON.stringify(hello)));
    await warte();
  };
  const gast = (name, v, mehr = {}) => Object.assign(new NetSession({ mode: 'local', code: 'STAND-1', name, ...mehr }), { v });
  try {
    await schritt('Gleicher oder unbekannter Stand: kein Hinweis', async () => {
      const a = gast('Anna', 'v2'), b = gast('Bert', '');
      await rein(a); await rein(b);
      gleich([a.mixed ?? null, b.mixed ?? null, mod.mixed ?? null, gemeldet], [null, null, null, []], 'Hinweise');
      return 'niemand wird gestört';
    });
    await schritt('Gast ist alt: Beide wissen es, nach dem Neuladen ist der Hinweis weg', async () => {
      const c = gast('Cem', 'v1');
      await rein(c);
      gleich([c.mixed, mod.mixed], [{ names: ['Die Moderation'], me: true }, { names: ['Cem'], me: false }], 'Gast alt');
      ok(h.state.people[c.pid].online, 'Der Gast ist trotzdem im Raum');
      const d = gast('Cem', 'v2', { pid: c.pid, secret: c.secret, rid: c.rid });
      await rein(d);
      gleich([d.mixed ?? null, mod.mixed], [null, null], 'Nach dem Neuladen');
      return 'Hinweis mit Namen';
    });
    await schritt('Stand von vor dem Abgleich: wird auf beiden Seiten erkannt', async () => {
      const d = gast('Dora', 'v2'), { v, ...alt } = d.hello();
      await rein(d, alt);
      gleich(mod.mixed, { names: ['Dora'], me: false }, 'Alter Gast');
      h.onData(d.cid, { t: 'ping' }); h.drop(d.cid); await warte();
      gleich(mod.mixed, null, 'Dora ist gegangen');
      d.onData({ t: 'welcome', pid: d.pid, rid: h.state.rid }); await warte();
      gleich(d.mixed, { names: ['Die Moderation'], me: false }, 'Alte Moderation');
      return 'ohne Angabe heißt älter';
    });
    await schritt('Moderation ist alt: Sie und der Gast erfahren es', async () => {
      server = 'v3';
      const e = gast('Elif', 'v3');
      await rein(e);
      gleich([e.mixed, mod.mixed], [{ names: ['Die Moderation'], me: false }, { names: ['Elif'], me: true }], 'Moderation alt');
      server = null;
      const f = gast('Finn', 'v3');
      await rein(f);
      gleich([f.mixed, mod.mixed], [{ names: ['Die Moderation'], me: null }, { names: ['Elif', 'Finn'], me: null }], 'Server nicht erreichbar');
      return 'auch ohne Antwort vom Server';
    });
  } catch (e) {
    if (!(e instanceof Abbruch)) throw e;
  } finally {
    globalThis.fetch = altFetch;
    h.destroy();
    await advance(1000);
    for (const k of Object.values(speicher)) k.clear();
    clock.q.clear();
  }
}

/* ---------- Sicherheit: was andere Browser schicken ---------- */

async function sicherheit() {
  const FIES = `O'Neil <img src=x onerror="a()"> & {b}; \\`;
  const post = new Map();
  const line = () => ({ send: (cid, m) => post.set(cid, [...(post.get(cid) || []), m]), close() {}, destroy() {} });
  const neuerRaum = (kind) => new Host({ code: 'SICHER-1', title: FIES, modName: FIES, kind, transport: line() });
  let h = neuerRaum('retro');
  // Wie aus dem Netz: als JSON. Nur so entsteht „__proto__“ als eigener Schlüssel.
  const netz = async (cid, m) => { h.onData(cid, JSON.parse(typeof m === 'string' ? m : JSON.stringify(m))); await settle(); };
  const rein = (cid, m) => netz(cid, { t: 'join', secret: `geheim-${cid}`, ...m });
  const send = async (m) => { h.receive(h.modPid, m); await settle(); };
  const EIGEN = Object.getOwnPropertyNames(Object.prototype), bild = () => JSON.stringify([Object.getOwnPropertyNames(Object.prototype), Object.keys(Object), Object.keys(Object.prototype)]);
  const vorher = bild();
  const sauber = (was) => { ok(bild() === vorher, `${was} verändert Grundobjekte des Browsers`); };
  try {
    await schritt('Beitreten: Niemand ist unsichtbar im Raum', async () => {
      for (const [i, pid] of EIGEN.entries()) {
        await rein(`leer${i}`, { pid });
        gleich([post.get(`leer${i}`).at(-1).code, h.conns.get(`leer${i}`).pid], ['name', null], `Beitritt als „${pid}“ ohne Namen`);
      }
      await rein('g1', { pid: 'constructor', name: 'Robin' });
      const p = Object.values(h.state.people).find((x) => x.name === 'Robin');
      ok(p && p.pid !== 'constructor' && project(h.state, h.modPid, 0).people.some((x) => x.name === 'Robin'), 'Wer beitritt, fehlt in der Leute-Liste');
      gleich(Object.keys(h.state.people).length, 2, 'Leute im Raum');
      sauber('Ein Beitritt');
      return `${EIGEN.length} Kennungen`;
    });
    await schritt('Decknamen beim stillen Schreiben lassen sich nicht zuordnen', async () => {
      await rein('g2', { pid: 'bert1', name: 'Bert' });
      await rein('g3', { pid: 'cleo1', name: 'Cleo' });
      await send({ t: 'start', f: 'ssc' });
      await send({ t: 'goto', i: FLOWS.ssc.steps.findIndex((x) => x.focus) });
      await netz('g2', { t: 'cursor', x: 1, y: 1 });
      await netz('g2', { t: 'cursor', x: 2, y: 2 });
      const [a, b] = post.get('g3').filter((m) => m.t === 'cursor').map((m) => m.from);
      ok(a && a === b, 'Ein Zeiger bekommt im selben Schritt zwei Namen');
      const deck = h.alias('bert1', 'x');
      ok(deck !== neuerRaum('retro').alias('bert1', 'x'), 'Der Deckname folgt aus Kennung und Schritt');
      ok(!JSON.stringify(h.state).includes(a), 'Der Deckname steht im gespeicherten Raum');
      return 'gewürfelt';
    });
    await schritt('Fremde Kennungen in Nachrichten treffen nur Echtes', async () => {
      await send({ t: 'goto', i: FLOWS.ssc.steps.findIndex((x) => x.type === 'discuss') });
      const arten = ['note:move', 'note:edit', 'note:card', 'note:status', 'note:unstack', 'note:del', 'note:add', 'dot', 'drag', 'typing', 'act:add', 'act:edit', 'act:del', 'spot', 'lower', 'kick', 'mark'];
      for (const id of EIGEN) for (const t of arten) {
        const m = JSON.stringify({ t, id, onto: id, ref: id, pid: id, x: 5, y: 5, z: 1, d: 1, v: true, text: 'x' });
        await netz('g2', m);
        await send(JSON.parse(m)); // auch ohne die Prüfung an der Leitung
      }
      await netz('g2', '{"t":"note:add","id":"zettel01","x":10,"y":10,"text":"Echt","__proto__":{"x":5},"constructor":{"prototype":{"x":5}}}');
      ok(h.state.notes.zettel01?.text === 'Echt', 'Ein echter Zettel kommt nicht an');
      sauber('Eine Nachricht');
      h.destroy();
      h = neuerRaum('est');
      await rein('g2', { pid: 'bert1', name: 'Bert' });
      await send({ t: 'e:add', items: [{ title: 'Echt' }] });
      await send({ t: 'start', f: 'poker' });
      await send({ t: 'goto', i: FLOWS.poker.steps.findIndex((x) => x.type === 'poker') });
      for (const id of EIGEN) for (const t of ['e:edit', 'e:pick', 'e:park', 'e:hot', 'e:kind', 'e:note', 'e:unnote', 'e:brief', 'e:peek', 'e:dor', 'e:reopen', 'e:accept', 'e:del']) {
        const m = { t, id, k: id, c: id, v: 1, kind: 'epic', text: 'x', title: 'x' };
        await netz('g2', m);
        await send(m);
      }
      sauber('Eine Nachricht zu Items');
      gleich(Object.values(h.state.est.items).map((i) => [i.title, i.kind]), [['Echt', 'story']], 'Echtes Item');
      return `${EIGEN.length} Kennungen, 29 Nachrichten`;
    });
    await schritt('Gast: Ein fremder Raum schiebt kein HTML unter', async () => {
      const gast = new NetSession({ mode: 'local', code: 'SICHER-1', name: 'Gast' }), html = '"><iframe srcdoc="<script src=//example.org/x.js></script>">';
      const zeichen = /[<>"'`&;(){}]/;
      gast.onData(JSON.parse(`{"t":"state","now":0,"s":{"phase":"retro","log":[{"id":${JSON.stringify(html)},"k":"act"}],"__proto__":{"x":1},
        "actions":[{"id":${JSON.stringify(html)},"text":${JSON.stringify(html)}}],"notes":[{"id":"n1","x":${JSON.stringify(html)},"refs":[${JSON.stringify(html)}],"dots":{${JSON.stringify(html)}:1}}],
        "people":[{"pid":${JSON.stringify(html)},"name":"constructor","color":"red;background:url(//example.org)"}],"formatId":"constructor"}}`));
      const v = gast.last;
      for (const x of [v.log[0].id, v.actions[0].id, v.notes[0].x, v.notes[0].refs[0], v.people[0].pid, v.people[0].color]) ok(typeof x === 'string' && !zeichen.test(x), `Kommt durch: ${x}`);
      gleich([v.actions[0].text, v.people[0].name, v.formatId, Object.keys(v.notes[0].dots), Object.hasOwn(v, '__proto__')], [html, 'constructor', '', [], false], 'Freier Text bleibt, der Rest nicht');
      gast.onData(JSON.parse(`{"t":"welcome","pid":${JSON.stringify(html)},"rid":${JSON.stringify(html)}}`));
      ok(!zeichen.test(gast.pid + gast.rid), 'Kennung aus der Begrüßung');
      let fx = null; gast.on('fx', (m) => { fx = m; });
      gast.onData({ t: 'typing', id: html });
      ok(fx && !zeichen.test(fx.id), 'Kennung in einem flüchtigen Signal');
      for (const m of [null, 1, 'x', []]) gast.onData(m);
      return 'Kennungen, Farben, Schlüssel';
    });
    await schritt('Freier Text kommt unverändert an, auch mit Sonderzeichen', async () => {
      const it = Object.values(h.state.est.items)[0].id, text = FIES;
      await rein('g4', { pid: 'dora1', name: FIES });
      await send({ t: 'agent' });
      await rein('g5', { pid: 'robo1', name: `KI ${FIES}`.slice(0, 40), ki: h.state.people[h.modPid].ticket });
      await netz('g5', { t: 'ask', text, opts: [text.slice(0, 30), 'Nein'] });
      await send({ t: 'e:add', items: [{ title: text, key: text, type: text.slice(0, 30), desc: text, ac: text, sp: "'5'", status: '(neu)', prio: '<1>', parent: text }] });
      for (const pid of ['bert1', 'dora1']) { h.receive(pid, { t: 'e:note', id: it, text }); h.receive(pid, { t: 'chat', text }); }
      await settle();
      h.destroy();
      h = neuerRaum('retro');
      await rein('g4', { pid: 'dora1', name: FIES });
      await netz('g4', { t: 'vote', f: 'ssc' });
      await send({ t: 'reveal' });
      h.destroy();
      h = neuerRaum('est');
      await rein('g4', { pid: 'dora1', name: FIES });
      await send({ t: 'pick', f: 'story' });
      await send({ t: 'start', f: 'story' });
      await send({ t: 'goto', i: FLOWS.story.steps.findIndex((x) => x.type === 'write') });
      await send({ t: 'grid', do: 'name', what: 'cols', id: h.state.grid.cols[0].id, label: FIES });
      gleich(h.state.grid.cols[0].label, FIES, 'Name eines Schritts');
      h.destroy();
      h = neuerRaum('discover');
      await rein('g4', { pid: 'dora1', name: FIES });
      await send({ t: 'start', f: 'dd' });
      await send({ t: 'goto', i: FLOWS.dd.steps.findIndex((x) => x.type === 'discuss') });
      const zone = FLOWS.dd.steps.find((x) => x.type === 'discuss').zones?.[0] ?? FLOWS.dd.zones[0].id;
      await netz('g4', { t: 'note:add', id: 'zettel01', x: 10, y: 10, zone, az: zone, text, type: 'evidence', source: text });
      await netz('g4', { t: 'note:status', id: 'zettel01', s: 'supported' });
      await netz('g4', { t: 'brief:add', id: 'auftrag01', kind: 'research', goal: text, refs: ['zettel01'] });
      await send({ t: 'act:add', text, owner: text, due: text.slice(0, 40), ref: 'zettel01' });
      const v = project(h.state, 'dora1', 0);
      gleich([v.notes[0].text, v.notes[0].source, v.notes[0].statusBy, v.briefs[0].goal, v.actions[0].owner], [text, text, text.slice(0, 40), text, text.slice(0, 40)], 'Texte im Raum');
      return 'Namen, Zettel, Items, Aufträge, Actions';
    });
    await schritt('Alle Abläufe: Die Prüfung an der Leitung verändert nichts', async () => {
      gleich([...verloren], [], 'Felder mit freiem Text, die in safe.js fehlen');
      return 'jeder Stand, reihum für alle';
    });
  } catch (e) {
    if (!(e instanceof Abbruch)) throw e;
  } finally {
    h.destroy();
    for (const k of Object.values(speicher)) k.clear();
    await advance(1000);
    clock.q.clear();
  }
}

const LAEUFE = [
  ['Retro · Start, Stop, Continue', () => retro()],
  ['Entdecken · Double Diamond, mit Rücksprung', () => doubleDiamond()],
  ['Entdecken · Karten, Aufträge, Rückgabe', () => karten()],
  ['Entdecken · Proberaum', () => probeEntdecken()],
  ['Schätzen · Planning Poker · Fibonacci, Karten mit Namen', () => poker({ scale: 'fib', named: true })],
  ['Schätzen · Planning Poker · T-Shirt, anonym aufgedeckt', () => poker({ scale: 'tshirt', named: false })],
  ['Schätzen · Planning Poker · #NoEstimates, passt oder zu groß', () => poker({ scale: 'noest', named: true })],
  ['Schätzen · WSJF · mehrere Teams, klassische Skala', () => wsjf({ skala: 'safe' })],
  ['Schätzen · WSJF · mehrere Teams, einfache Skala', () => wsjf({ skala: 'simple' })],
  ['Schätzen · WSJF · eigener Export', () => wsjfEigene()],
  ['Schätzen · Aufwand-Nutzen-Matrix', () => matrix()],
  ['Planen · User Story Mapping', () => storyMap()],
  ['Ausrichten · Übergabe · Leitplanken, Steckbrief, Stufen 0–4 mit Einbahnstraße', () => uebergabe()],
  ['Ausrichten · Wert-Check · Belege 0–4, Wette, Lassen', () => wertcheck()],
  ['Pausen · feste Abläufe und pro Item', () => pausen()],
  ['Gast · KI mit eigener Rolle', () => kiGast()],
  ['Proberaum · mit eigenem Agenten', () => probeAgent()],
  ['KI · Schnittstelle in der Seite, Schätzen', () => schnittstelleSchaetzen()],
  ['KI · Schnittstelle in der Seite, Retro', () => schnittstelleRetro()],
  ['Entfernen · Leute aus dem Raum nehmen', () => entfernen()],
  ['Chat · Schätzen, mit Protokoll', () => chatSchaetzen()],
  ['Chat · Retro, stilles Schreiben', () => chatRetro()],
  ['Verbindung · Lücken, Nachsenden, Speichern', () => luecken()],
  ['Verbindung · Kleine Updates', () => updates()],
  ['Board · Tastatur', () => tastatur()],
  ['Verbindung · Versionsabgleich', () => staende()],
  ['Verbindung · TURN über Cloudflare', () => turnWorker()],
  ['Sicherheit · Nachrichten aus fremden Browsern', () => sicherheit()], // zuletzt: prüft auch, was in den Läufen davor verschickt wurde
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
