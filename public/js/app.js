// Einstieg: Startseite, Raum erstellen (Host), Raum betreten (Gast), Wiederaufnahme nach Reload.
// Ein Raum ist eine Retro oder eine Schätzung (kind) – Ablauf, Netz und Wiederaufnahme sind gleich.

import { Host, project } from './host.js';
import { NetSession, LocalSession, ArchiveSession } from './session.js';
import { loadHosted, sealRoom, keptUntil, holdRoom, isRoomOpen, sweepRooms, loadMe, saveMe, clearMe, KEEP_DAYS } from './rooms.js';
import { openHost, getMode } from './net.js';
import { normCode, genCode, sleep } from './util.js';
import { renderLanding } from './ui/landing.js';
import { RoomUI } from './ui/room.js';
import { connectScreen, JOIN_STEPS, HOST_STEPS, HOST_STEP_TEXT } from './ui/netui.js';
import { loadDor } from './dor.js';
import { openPractice, PRACTICE } from './practice.js';
import { toast } from './ui/common.js';
import { fixSafariScrollbars } from './ui/scrollbars.js';
import { APP_NAME } from './config.js';

const root = document.getElementById('app');
let mode = getMode();
let current = null; // { session, host, ui, release, practice }
// Definition of Ready laden (eigene, dor.md vom Server oder Standard). Neue Schätz-Räume übernehmen sie.
const dorReady = loadDor().catch(() => null);
document.title = APP_NAME;
fixSafariScrollbars(); // vor der ersten Ansicht, sonst wechselt der Balken sichtbar
try { sweepRooms(); } catch { /* Speicher gesperrt – dann gibt es auch nichts aufzuräumen */ }

function setUrl(params = {}) {
  const p = new URLSearchParams();
  for (const [k, val] of Object.entries(params)) if (val) p.set(k, val);
  if (mode === 'local') p.set('net', 'local');
  const qs = p.toString();
  history.replaceState(null, '', location.pathname + (qs ? `?${qs}` : ''));
}

function inviteLink(code) {
  const u = new URL(location.pathname, location.origin);
  u.searchParams.set('join', code);
  if (mode === 'local') u.searchParams.set('net', 'local');
  return u.toString();
}

// Fehler beim Verbinden erklärt der Verbindungs-Bildschirm (ui/netui.js) – mit Etappe und Tipps.
const NAME_ERR = 'Bitte gib deinen Namen ein.';
const KICKED = 'Die Moderation hat dich aus dem Raum entfernt.';

function landing(opts = {}) {
  teardown();
  setUrl(opts.prefill?.code ? { join: opts.prefill.code } : {});
  renderLanding(root, {
    ...opts,
    mode,
    onMode: (m) => { mode = m; setUrl(); },
    onCreate: (d) => startHost(d),
    onJoin: (d) => join(d),
    onPractice: (id) => startPractice(id),
    onResume: async (code) => {
      if (await isRoomOpen(code)) toast('Dieser Raum ist schon in einem anderen Tab offen.');
      else openSaved(code);
    },
  });
}

/** Gespeicherten Raum öffnen: offene zum Weitermachen, beendete nur als Ergebnis – ohne Netz, niemand kann hinein. */
function openSaved(code) {
  const st = loadHosted(code);
  if (!st) { landing({ error: 'Dieser Raum ist nicht mehr gespeichert.' }); return; }
  if (st.phase !== 'ended') { startHost({ code: st.code, title: st.title }, st); return; }
  teardown();
  sealRoom(st);
  const view = { ...project(st, st.modPid, 0), archive: { until: keptUntil(st) } };
  enter(new ArchiveSession(view), st.code, null, true);
}

function teardown() {
  if (!current) return;
  const c = current;
  current = null;
  document.title = APP_NAME;
  c.ui?.destroy();
  c.session?.close();
  c.host?.destroy();
  c.release?.();
}

async function startHost({ code, title, name, kind }, restore = null) {
  code = normCode(code);
  let gone = false;
  const back = () => { gone = true; scr.destroy(); landing(); };
  const local = mode === 'local';
  const scr = connectScreen(root, {
    title: restore ? 'Raum wird wiederhergestellt …' : 'Raum wird geöffnet …', sub: 'Stühle im Kreis aufstellen.',
    steps: HOST_STEPS(local), labels: local ? { signal: 'Raum in diesem Browser öffnen' } : HOST_STEP_TEXT,
    on: { cancel: back, back, retry: () => { scr.destroy(); startHost({ code, title, name, kind }, restore); } },
  });
  await dorReady;
  let transport = null;
  const tries = restore ? 8 : 1;
  for (let i = 0; i < tries && !transport; i++) {
    try {
      transport = await openHost(mode, code, { onPhase: (k) => scr.phase(k) });
    } catch (e) {
      if (gone) return;
      if (e.message === 'taken' && i < tries - 1) { await sleep(2500); continue; }
      // Neuer Raum mit vergebenem Code: zurück aufs Formular, dort ist schon ein neuer gewürfelt.
      if (e.message === 'taken' && !restore) { scr.destroy(); landing({ error: 'Den Code gibt es gerade schon. Jetzt steht ein neuer bereit, öffne den Raum einfach noch einmal.' }); return; }
      if (e.message === 'taken') e.message = 'open';
      scr.fail(e);
      return;
    }
  }
  if (gone) { transport.destroy(); return; }
  scr.destroy();
  const host = new Host({ code, title, modName: name, kind, transport, restore });
  enter(new LocalSession(host), code, host);
}

/** auto: nach Neuladen von selbst – dann nur in denselben Raum, nicht in einen neuen mit gleichem Code. */
async function join({ code, name, ai: asAi = false, agentOf = '', auto = false }, retried = false) {
  code = normCode(code);
  const me = loadMe(mode, code);
  const ai = asAi || (auto && !!me?.ai);
  const saved = !!me?.ai === ai ? me : null; // Mensch und KI teilen sich keine Zugangsdaten
  if (!name && !saved?.name) { landing({ prefill: { code, ai }, error: NAME_ERR }); return; }
  const nm = name || saved.name;
  agentOf = agentOf || saved?.agentOf || '';
  const session = new NetSession({ mode, code, name: nm, pid: saved?.pid, secret: saved?.secret, rid: saved?.rid, ai, agentOf });
  const ctl = new AbortController();
  let gone = false;
  const back = () => { gone = true; ctl.abort(); session.close(); scr.destroy(); landing({ prefill: { code, name: nm, ai, agentOf } }); };
  // Etappen sichtbar: Bibliothek → Vermittlung → Raum → Direktverbindung → Platz nehmen.
  const scr = connectScreen(root, {
    title: `Verbinde mit ${code} …`, sub: 'Brieftauben werden gesattelt.', steps: JOIN_STEPS(mode === 'local'),
    on: { cancel: back, back, retry: () => { scr.destroy(); join({ code, name: nm, ai, agentOf }); } },
  });
  try {
    await session.connect({ onPhase: (k) => scr.phase(k), signal: ctl.signal });
  } catch (e) {
    session.close();
    if (gone) return;
    if (e.message === 'other' && auto) {
      scr.destroy(); clearMe(mode, code);
      landing({ prefill: { code, name: nm }, error: 'Unter diesem Code läuft inzwischen ein anderer Raum. Frag die Moderation nach dem aktuellen Code.' });
      return;
    }
    if (e.message === 'kicked' && auto) { scr.destroy(); clearMe(mode, code); landing({ error: ai ? `${KICKED} Dein Auftrag ist beendet.` : KICKED }); return; }
    // Code selbst eingegeben, aber die Zugangsdaten stammen aus einem früheren Raum: als neue Person hinein.
    if (['auth', 'other', 'kicked'].includes(e.message) && !retried) { scr.destroy(); clearMe(mode, code); join({ code, name: nm, ai, agentOf }, true); return; }
    if (e.message === 'agents') { scr.destroy(); landing({ prefill: { code, name: nm, ai: true }, error: 'Das ist ein Proberaum. Von außen kommen hier nur KI-Agenten hinein.' }); return; }
    if (e.message === 'for') { scr.destroy(); landing({ prefill: { code, name: nm, ai }, error: 'Bitte gib an, für wen du hier bist.' }); return; }
    if (e.message === 'name') { scr.destroy(); landing({ prefill: { code, ai }, error: NAME_ERR }); return; }
    scr.fail(e);
    return;
  }
  if (gone) { session.close(); return; }
  scr.destroy();
  saveMe(mode, code, { pid: session.pid, secret: session.secret, name: session.name, rid: session.rid, ai, ...(agentOf ? { agentOf } : {}) });
  enter(session, code, null);
  // Entfernt: Zugangsdaten weg, sonst käme der Browser beim nächsten Laden wieder mit ihnen an.
  session.on('status', (st) => { if (st === 'kicked') { clearMe(mode, code); landing({ error: ai ? `${KICKED} Dein Auftrag ist beendet.` : KICKED }); } });
}

function enter(session, code, host, archive = false) {
  current = { session, host, release: host ? holdRoom(code) : null };
  setUrl(host || archive ? { host: code } : { room: code });
  current.ui = new RoomUI(root, session, { mode, inviteLink: inviteLink(code), onLeave: leave });
}

/** Proberaum: üben mit erfundenem Team. Nichts davon wird gespeichert. Ins Netz geht es nur, wenn jemand den eigenen Agenten dazuholt. */
async function startPractice(id) {
  await dorReady;
  teardown();
  const p = openPractice(id);
  current = { session: p.session, host: p.host, release: p.stop, practice: true };
  setUrl({ practice: id });
  // Öffnet den Raum für Agenten und liefert den Link. Wirft wie openHost, wenn die Vermittlung nicht erreichbar ist.
  const onAgent = async () => {
    for (let i = 0; ; i++) {
      const code = genCode();
      try { p.admit(await openHost(mode, code), code); return inviteLink(code); } catch (e) { if (e.message !== 'taken' || i > 2) throw e; }
    }
  };
  current.ui = new RoomUI(root, p.session, { mode: 'practice', onLeave: leave, onAgent, onReal: () => landing({ prefill: { kind: PRACTICE[id].kind } }) });
}

function leave() {
  if (!current) return;
  if (current.practice) { landing(); return; } // nichts zu verlieren
  const { host, session } = current;
  const ended = session.last?.phase === 'ended';
  let msg = '';
  if (host?.unsaved) msg = 'Raum schließen? Der aktuelle Stand ließ sich in diesem Browser nicht speichern und geht verloren.';
  else if (host && ended) msg = `Raum schließen? Danach kommt niemand mehr hinein, und weitermachen geht nicht mehr.\nDas Ergebnis bleibt ${KEEP_DAYS} Tage in diesem Browser. Die Namen an den Beiträgen bleiben, wer wie gepunktet oder bewertet hat, nicht.`;
  else if (host) msg = `Raum schließen? Alle Verbindungen werden getrennt.\nDer Stand bleibt ${KEEP_DAYS} Tage in diesem Browser. Weiter geht es auf der Startseite, mit demselben Code.`;
  else if (ended && !session.isHost) msg = 'Raum verlassen? Das Ergebnis siehst du danach nicht mehr. Schon gesichert?';
  else if (!session.isHost) msg = 'Raum verlassen? Mit dem Code kommst du zurück, solange der Raum offen ist.';
  if (session.last?.isAi) msg = ''; // Browser von Agenten beantworten Rückfragen oft von selbst mit „Abbrechen“
  if (msg && !confirm(msg)) return;
  landing();
}

window.addEventListener('beforeunload', (e) => {
  if (current?.host && !current.practice && (current.host.state.phase === 'retro' || current.host.unsaved)) { e.preventDefault(); e.returnValue = ''; } // läuft gerade
});
window.addEventListener('pagehide', () => current?.host?.suspend());

// Start
const params = new URLSearchParams(location.search);
const h = normCode(params.get('host'));
const r = normCode(params.get('room'));
const j = normCode(params.get('join'));
const p = params.get('practice');
if (h) {
  openSaved(h);
} else if (p && Object.hasOwn(PRACTICE, p)) {
  startPractice(p); // auch als Link, z. B. aus der Doku: ?practice=retro
} else if (r) {
  const me = loadMe(mode, r);
  if (me?.name) join({ code: r, name: me.name, auto: true });
  else landing({ prefill: { code: r } });
} else {
  landing({ prefill: { code: j } }); // ein Link für alle, Menschen und Agenten
}
