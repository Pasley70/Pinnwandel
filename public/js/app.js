// Einstieg: Startseite, Raum erstellen (Host), Raum betreten (Gast), Wiederaufnahme nach Reload.
// Ein Raum ist eine Retro oder eine Schätzung (kind) – Ablauf, Netz und Wiederaufnahme sind gleich.

import { Host, loadHosted } from './host.js';
import { NetSession, LocalSession } from './session.js';
import { openHost, getMode } from './net.js';
import { normCode, sleep } from './util.js';
import { renderLanding } from './ui/landing.js';
import { RoomUI } from './ui/room.js';
import { connectScreen, JOIN_STEPS, HOST_STEPS, HOST_STEP_TEXT } from './ui/netui.js';
import { loadDor } from './dor.js';
import { APP_NAME, NS } from './config.js';

const root = document.getElementById('app');
let mode = getMode();
let current = null; // { session, host, ui }
// Definition of Ready laden (eigene, dor.md vom Server oder Standard). Neue Schätz-Räume übernehmen sie.
const dorReady = loadDor().catch(() => null);
document.title = APP_NAME;

// Wer bin ich in diesem Raum? Im Demo-Modus teilen sich alle Tabs einen Browser – dort pro Tab merken.
const ME = `${NS}:me:`;
const meStore = () => (mode === 'local' ? sessionStorage : localStorage);
const loadMe = (code) => { try { return JSON.parse(meStore().getItem(ME + code)); } catch { return null; } };
const saveMe = (code, me) => { try { meStore().setItem(ME + code, JSON.stringify(me)); } catch { /* egal */ } };
const clearMe = (code) => meStore().removeItem(ME + code);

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

function landing(opts = {}) {
  teardown();
  setUrl(opts.prefill?.code ? { join: opts.prefill.code } : {});
  renderLanding(root, {
    ...opts,
    mode,
    onMode: (m) => { mode = m; setUrl(); },
    onCreate: (d) => startHost(d),
    onJoin: (d) => join(d),
    onResume: (code) => {
      const st = loadHosted(code);
      if (st) startHost({ code: st.code, title: st.title }, st);
      else landing({ error: 'Dieser Raum ist nicht mehr gespeichert.' });
    },
  });
}

function teardown() {
  if (!current) return;
  const c = current;
  current = null;
  c.ui?.destroy();
  c.session?.close();
  c.host?.destroy();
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
      // Neuer Raum mit vergebenem Code: zurück aufs Formular, dort lässt sich neu würfeln.
      if (e.message === 'taken' && !restore) { scr.destroy(); landing({ error: 'Den Code gibt es gerade schon. Würfel einen neuen.' }); return; }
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

async function join({ code, name }, retried = false) {
  code = normCode(code);
  const saved = loadMe(code);
  if (!name && !saved?.name) { landing({ prefill: { code }, error: NAME_ERR }); return; }
  const nm = name || saved.name;
  const session = new NetSession({ mode, code, name: nm, pid: saved?.pid, secret: saved?.secret });
  const ctl = new AbortController();
  let gone = false;
  const back = () => { gone = true; ctl.abort(); session.close(); scr.destroy(); landing({ prefill: { code, name: nm } }); };
  // Etappen sichtbar: Bibliothek → Vermittlung → Raum → Direktverbindung → Platz nehmen.
  const scr = connectScreen(root, {
    title: `Verbinde mit ${code} …`, sub: 'Brieftauben werden gesattelt.', steps: JOIN_STEPS(mode === 'local'),
    on: { cancel: back, back, retry: () => { scr.destroy(); join({ code, name: nm }); } },
  });
  try {
    await session.connect({ onPhase: (k) => scr.phase(k), signal: ctl.signal });
  } catch (e) {
    session.close();
    if (gone) return;
    if (e.message === 'auth' && !retried) { scr.destroy(); clearMe(code); join({ code, name: nm }, true); return; }
    if (e.message === 'name') { scr.destroy(); landing({ prefill: { code }, error: NAME_ERR }); return; }
    scr.fail(e);
    return;
  }
  if (gone) { session.close(); return; }
  scr.destroy();
  saveMe(code, { pid: session.pid, secret: session.secret, name: session.name });
  enter(session, code, null);
}

function enter(session, code, host) {
  current = { session, host };
  setUrl(host ? { host: code } : { room: code });
  current.ui = new RoomUI(root, session, { mode, inviteLink: inviteLink(code), onLeave: leave });
}

function leave() {
  if (!current) return;
  const msg = current.host
    ? 'Raum schließen? Alle Verbindungen werden getrennt.\nDu kannst ihn auf der Startseite wieder öffnen.'
    : 'Raum verlassen? Du kannst mit dem Code jederzeit zurück.';
  if (!confirm(msg)) return;
  landing();
}

window.addEventListener('beforeunload', (e) => {
  if (current?.host && current.host.state.phase === 'retro') { e.preventDefault(); e.returnValue = ''; } // läuft gerade
});
window.addEventListener('pagehide', () => current?.host?.suspend());

// Start
const params = new URLSearchParams(location.search);
const h = normCode(params.get('host'));
const r = normCode(params.get('room'));
const j = normCode(params.get('join'));
if (h) {
  const st = loadHosted(h);
  if (st) startHost({ code: st.code, title: st.title }, st);
  else landing({ error: 'Dieser Raum ist nicht mehr gespeichert.' });
} else if (r) {
  const me = loadMe(r);
  if (me?.name) join({ code: r, name: me.name });
  else landing({ prefill: { code: r } });
} else {
  landing({ prefill: { code: j } });
}
