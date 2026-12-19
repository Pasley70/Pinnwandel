// Verbindung sichtbar machen: Etappen beim Beitreten, verständliche Fehler mit Tipps, Verbindungstest.
// Ziel: Niemand sitzt vor einer stummen Sanduhr. Wer nicht reinkommt, erfährt wo es hakt und was hilft.

import { icon } from '../formats.js';
import { esc, copyText } from '../util.js';
import { loadPeer, stunServers, turnServers, relayConfigured } from '../net.js';
import { PEER_OPTIONS, APP_NAME } from '../config.js';
import { modal } from './estparts.js';
import { toast } from './common.js';

/* ---------- Etappen ---------- */

const STEP_TEXT = {
  lib: 'Verbindungs-Bibliothek laden',
  signal: 'Vermittlungs-Server erreichen',
  room: 'Raum finden',
  direct: 'Direkte Leitung zur Moderation aufbauen',
  relay: 'Plan B: über den Umweg-Server (TURN)',
  join: 'Platz nehmen',
};
export const HOST_STEP_TEXT = { lib: STEP_TEXT.lib, signal: 'Raum beim Vermittlungs-Server anmelden' };
// Plan B erscheint nur, wenn ein Umweg-Server eingerichtet ist – und wird übersprungen, wenn es direkt klappt.
export const JOIN_STEPS = (local) => (local ? ['room', 'join'] : ['lib', 'signal', 'room', 'direct', ...(relayConfigured() ? ['relay'] : []), 'join']);
export const HOST_STEPS = (local) => (local ? ['signal'] : ['lib', 'signal']);

const signalHost = () => PEER_OPTIONS.host || '0.peerjs.com';

/* ---------- Fehler: was ist passiert, was hilft? ---------- */

const TIPS = {
  net: 'Anderes Netz probieren: VPN an- oder ausschalten, Gäste-WLAN oder Handy-Hotspot.',
  browser: 'Anderen Browser probieren (Chrome, Edge oder Firefox, aktuelle Version).',
  test: 'Verbindungstest machen und das Ergebnis der Moderation oder der IT schicken.',
  retry: 'Kurz warten und nochmal versuchen.',
};

/** Fehler beim Beitreten → { title, text, tips }. e.message = Code, e.stage = Etappe,
 *  e.relay = Umweg: 'none' nicht eingerichtet · 'nocreds' Zugangsdaten nicht bekommen · 'tried' versucht. */
export function joinError(e) {
  const code = e?.message || 'network';
  switch (code) {
    case 'lib': return {
      title: 'Die Verbindungs-Bibliothek lädt nicht.',
      text: `${APP_NAME} lädt dafür PeerJS – zuerst vom eigenen Server, sonst von unpkg.com oder jsdelivr.net. Keine der Quellen hat geantwortet.`,
      tips: [TIPS.retry, TIPS.net, 'Admin: Liegt js/vendor/peerjs.min.js auf dem Server? (README: „Verbindung im Firmennetz“)'] };
    case 'signal': return {
      title: 'Der Vermittlungs-Server ist nicht erreichbar.',
      text: `Über ihn finden sich die Browser (${signalHost()}). Firmen-Proxys sperren solche Verbindungen manchmal.`,
      tips: [TIPS.retry, TIPS.net, TIPS.test] };
    case 'notfound': return {
      title: 'Raum nicht gefunden.',
      text: 'Code vertippt – oder ist die Moderation noch nicht da? Den Raum gibt es nur, solange ihr Browser-Tab offen ist.',
      tips: ['Code prüfen. Groß- und Kleinschreibung ist egal.', 'Die Moderation fragen, ob der Raum offen ist.'] };
    case 'nohost': return {
      title: 'Der Raum antwortet nicht.',
      text: 'Die Vermittlung kennt den Raum, aber der Browser der Moderation meldet sich nicht. Vielleicht schläft ihr Laptop oder der Tab ist eingefroren.',
      tips: [`Die Moderation bitten, ihren ${APP_NAME}-Tab nach vorne zu holen.`, TIPS.retry] };
    case 'blocked': return {
      title: e?.relay === 'tried' ? 'Keine Leitung möglich – auch nicht über den Umweg.' : 'Keine direkte Leitung möglich.',
      text: `Raum gefunden – aber zwischen dir und der Moderation kommt keine Verbindung zustande. Meist blockiert ein Firmennetz, VPN oder Proxy solche Direktverbindungen (WebRTC). ${{
        tried: 'Auch über den Umweg-Server (TURN) kam keine Verbindung zustande.',
        nocreds: 'Den Umweg-Server (TURN) konnten wir nicht erreichen.',
      }[e?.relay] || 'Ein Umweg-Server (TURN) für solche Fälle ist nicht eingerichtet.'}`,
      tips: [TIPS.net, TIPS.browser, e?.relay === 'none' || !e?.relay ? 'Dauerhaft hilft ein TURN-Server über Port 443. Den richtet der Admin ein (docs/BETRIEB.md).' : TIPS.test] };
    case 'webrtc': return {
      title: 'Dein Browser erlaubt keine Direktverbindungen.',
      text: 'WebRTC ist abgeschaltet – durch eine Firmen-Richtlinie oder eine Erweiterung (z. B. ein Datenschutz-Add-on).',
      tips: [TIPS.browser, 'Erweiterungen für diese Seite pausieren.'] };
    case 'taken': return { title: 'Den Code gibt es gerade schon.', text: 'Würfel einen neuen Code.', tips: [] };
    case 'open': return {
      title: 'Dieser Raum ist schon offen.',
      text: 'Vermutlich in einem anderen Tab oder Browser. Dort weitermachen – oder den anderen Tab schließen und nochmal versuchen.',
      tips: [] };
    case 'ended': return { title: 'Dieser Raum ist beendet.', text: 'Neu hinein kommt niemand mehr. Die Moderation kann dir das Ergebnis schicken.', tips: [] };
    case 'full': return { title: 'Der Raum ist voll.', text: 'Mehr Plätze gibt es nicht. Sprich mit der Moderation.', tips: [] };
    case 'timeout': return {
      title: 'Keine Antwort vom Raum.',
      text: 'Die Leitung stand, aber der Raum hat dich nicht hereingelassen.',
      tips: [TIPS.retry] };
    default: return {
      title: 'Die Verbindung ist abgebrochen.',
      text: e?.stage ? `Beim Schritt „${STEP_TEXT[e.stage] || e.stage}“.` : '',
      tips: [TIPS.retry, TIPS.test] };
  }
}

/* ---------- Bildschirm „Verbinde …“ ---------- */

/**
 * Lade-Bildschirm mit Etappen. phase(k) rückt vor, fail(err) zeigt, wo es hakte – mit Tipps und Knöpfen.
 * on: { cancel, retry, back }
 */
export function connectScreen(root, { title, sub = '', steps, labels = STEP_TEXT, on = {} }) {
  root.innerHTML = `
  <div class="loading conn" role="status" aria-live="polite">
    <div class="loader"><i></i><i></i><i></i></div>
    <p class="loading-t">${esc(title)}</p>
    ${sub ? `<p class="loading-s">${esc(sub)}</p>` : ''}
    <ol class="conn-steps">${steps.map((k) => `<li data-k="${k}"><span class="cs-ic"></span><span class="cs-l">${esc(labels[k] || k)}</span><em class="cs-t"></em></li>`).join('')}</ol>
    <p class="conn-slow" hidden></p>
    <div class="conn-fail" hidden></div>
    <button class="btn ghost sm conn-cancel" type="button">Abbrechen</button>
  </div>`;
  const q = (s) => root.querySelector(s);
  let cur = null, since = Date.now(), dead = false;
  const seen = new Set(), warned = new Set();
  const li = (k) => root.querySelector(`.conn-steps li[data-k="${k}"]`);
  // Erledigt, übersprungen (Plan B nicht nötig) oder mit Warnung (direkt ging nicht, Plan B lief).
  const past = (s) => (!seen.has(s) ? 'skip' : warned.has(s) ? 'warn' : 'done');
  const tick = setInterval(() => {
    if (dead || !cur) return;
    const s = Math.floor((Date.now() - since) / 1000);
    const el = li(cur)?.querySelector('.cs-t');
    if (el) el.textContent = s >= 2 ? `${s} s` : '';
    const slow = q('.conn-slow');
    slow.hidden = s < 6;
    if (s >= 6) {
      slow.textContent = cur === 'direct'
        ? (steps.includes('relay') ? 'Dauert länger als üblich. Klappt der direkte Weg nicht, nehmen wir gleich den Umweg.' : 'Dauert länger als üblich. Im Firmennetz oder mit VPN kann das so bleiben – wir warten noch etwas.')
        : cur === 'relay' ? 'Der direkte Weg ist zu. Über den Umweg dauert es etwas länger …'
        : 'Dauert länger als üblich …';
    }
  }, 500);
  q('.conn-cancel').addEventListener('click', () => on.cancel?.());

  function phase(k) {
    if (dead || !li(k)) return;
    const idx = steps.indexOf(k);
    seen.add(k);
    if (k === 'relay') warned.add('direct');
    steps.forEach((s, i) => {
      const el = li(s);
      el.className = i < idx ? past(s) : i === idx ? 'now' : '';
      if (i !== idx) el.querySelector('.cs-t').textContent = '';
    });
    cur = k; since = Date.now();
    q('.conn-slow').hidden = true;
  }

  function fail(e) {
    dead = true; clearInterval(tick);
    const info = joinError(e);
    const stage = e?.stage && li(e.stage) ? e.stage : cur;
    if (stage) {
      const idx = steps.indexOf(stage);
      steps.forEach((s, i) => { li(s).className = i < idx ? past(s) : i === idx ? 'bad' : 'skip'; });
    }
    q('.loader').hidden = true;
    q('.conn-slow').hidden = true;
    q('.conn-cancel').hidden = true;
    q('.loading-t').textContent = info.title;
    q('.loading-s')?.remove();
    const box = q('.conn-fail');
    box.hidden = false;
    box.innerHTML = `
      ${info.text ? `<p>${esc(info.text)}</p>` : ''}
      ${info.tips.length ? `<ul class="conn-tips">${info.tips.map((t) => `<li>${esc(t)}</li>`).join('')}</ul>` : ''}
      <div class="conn-btns">
        ${on.retry ? `<button class="btn primary" data-a="retry">${icon('reset')} Nochmal versuchen</button>` : ''}
        <button class="btn" data-a="check">${icon('spark')} Verbindung testen</button>
        <button class="btn ghost" data-a="back">${icon('back')} Zurück</button>
      </div>`;
    box.addEventListener('click', (ev) => {
      const a = ev.target.closest('[data-a]')?.dataset.a;
      if (a === 'retry') on.retry?.();
      else if (a === 'back') on.back?.();
      else if (a === 'check') openNetCheck();
    });
    box.querySelector('[data-a]')?.focus();
  }

  return { phase, fail, destroy: () => { dead = true; clearInterval(tick); } };
}

/* ---------- Verbindungstest ---------- */

// ICE-Kandidaten sammeln: srflx = öffentliche Adresse (STUN klappt), relay = Umweg-Server (TURN klappt).
async function gather(servers, policy, ms = 8000) {
  const pc = new RTCPeerConnection({ iceServers: servers, iceTransportPolicy: policy });
  const found = [], errs = [];
  pc.onicecandidate = (e) => { if (e.candidate) found.push({ type: e.candidate.type, proto: e.candidate.protocol, relay: e.candidate.relayProtocol || '' }); };
  pc.onicecandidateerror = (e) => errs.push(`${e.url || ''} ${e.errorCode || ''} ${e.errorText || ''}`.trim());
  pc.createDataChannel('check');
  await pc.setLocalDescription(await pc.createOffer());
  await new Promise((res) => {
    const t0 = Date.now();
    const iv = setInterval(() => { if (pc.iceGatheringState === 'complete' || Date.now() - t0 > ms) { clearInterval(iv); res(); } }, 150);
  });
  pc.close();
  return { found, errs: [...new Set(errs)] };
}

const CHECKS = [
  ['webrtc', 'Browser kann Direktverbindungen (WebRTC)'],
  ['lib', 'Verbindungs-Bibliothek lädt'],
  ['signal', 'Vermittlungs-Server erreichbar'],
  ['stun', 'Direkter Weg nach draußen (STUN)'],
  ['turn', 'Umweg-Server (TURN)'],
];

/** Verbindungstest im Modal. Prüft nacheinander, was ein Beitritt braucht, und sagt, was das heißt. */
export function openNetCheck() {
  let alive = true;
  const dlg = modal({ title: 'Verbindungstest', onClose: () => { alive = false; } });
  dlg.body.innerHTML = `
    <div class="nc">
      <p class="muted">Prüft, ob dieser Browser in diesem Netz an einem Raum teilnehmen kann. Dauert bis zu 30 Sekunden. Es werden keine Inhalte übertragen.</p>
      <ol class="conn-steps nc-list">${CHECKS.map(([k, l]) => `<li data-k="${k}"><span class="cs-ic"></span><span class="cs-l">${esc(l)}<small></small></span></li>`).join('')}</ol>
      <div class="nc-res" hidden></div>
      <div class="conn-btns nc-btns" hidden>
        <button class="btn" data-a="copy">${icon('copy')} Ergebnis kopieren</button>
        <button class="btn ghost" data-a="again">${icon('reset')} Nochmal</button>
      </div>
    </div>`;
  const q = (s) => dlg.body.querySelector(s);
  const log = [];
  const set = (k, st, note = '') => {
    const el = dlg.body.querySelector(`li[data-k="${k}"]`);
    if (!el) return;
    el.className = st;
    el.querySelector('small').textContent = note;
    if (st !== 'now') log.push(`${st === 'done' ? 'OK  ' : st === 'warn' ? 'WARN' : st === 'bad' ? 'FAIL' : 'SKIP'} ${CHECKS.find((c) => c[0] === k)[1]}${note ? ' – ' + note : ''}`);
  };
  dlg.body.addEventListener('click', async (e) => {
    const a = e.target.closest('[data-a]')?.dataset.a;
    if (a === 'copy') { await copyText(report()); toast('Ergebnis kopiert.'); }
    else if (a === 'again') { dlg.close(); openNetCheck(); }
  });
  let verdict = null;
  function report() {
    return [`${APP_NAME} · Verbindungstest · ${new Date().toLocaleString('de-DE')}`, ...log, '', `Ergebnis: ${verdict?.t || '–'}`, `Vermittlung: ${signalHost()} · TURN eingetragen: ${turnSet ? 'ja' : 'nein'}`, `Browser: ${navigator.userAgent}`].join('\n');
  }

  let turnSet = false;
  (async () => {
    const r = {};
    // 1. WebRTC überhaupt da?
    set('webrtc', 'now');
    r.webrtc = typeof RTCPeerConnection === 'function';
    set('webrtc', r.webrtc ? 'done' : 'bad', r.webrtc ? '' : 'abgeschaltet – Richtlinie oder Erweiterung');
    // 2. Bibliothek
    let Peer = null;
    if (alive) {
      set('lib', 'now');
      try { Peer = await loadPeer(); set('lib', 'done'); r.lib = true; } catch { set('lib', 'bad', 'weder eigener Server noch unpkg.com oder jsdelivr.net erreichbar'); r.lib = false; }
    }
    turnSet = relayConfigured();
    // 3. Vermittlung
    if (alive && Peer && r.webrtc) {
      set('signal', 'now');
      const t0 = Date.now();
      r.signal = await new Promise((res) => {
        let p;
        const end = (ok, note) => { clearTimeout(timer); try { p?.destroy(); } catch { /* egal */ } res({ ok, note }); };
        const timer = setTimeout(() => end(false, 'keine Antwort nach 10 s'), 10000);
        try {
          p = new Peer({ debug: 0, ...PEER_OPTIONS, config: { iceServers: stunServers() } });
          p.on('open', () => end(true, `${signalHost()} · ${Date.now() - t0} ms`));
          p.on('error', (e) => end(false, `${signalHost()} · ${e.type}`));
        } catch (e) { end(false, e.message); }
      });
      set('signal', r.signal.ok ? 'done' : 'bad', r.signal.note);
    } else if (alive) set('signal', 'skip');
    // 4. STUN
    const stunList = stunServers();
    if (alive && r.webrtc) {
      set('stun', 'now');
      const g = await gather(stunList, 'all', 6000);
      r.stun = g.found.some((c) => c.type === 'srflx');
      set('stun', r.stun ? 'done' : 'bad', r.stun ? 'öffentliche Adresse gefunden' : 'keine Antwort – UDP nach draußen ist vermutlich gesperrt');
    }
    // 5. TURN – Zugangsdaten erst hier holen
    if (alive && r.webrtc) set('turn', 'now');
    const turnList = alive && r.webrtc && turnSet ? await turnServers() : [];
    if (alive && r.webrtc) {
      if (!turnSet) { set('turn', 'warn', 'nicht eingerichtet'); r.turn = null; }
      else if (!turnList.length) { set('turn', 'bad', 'Zugangsdaten nicht abrufbar'); r.turn = false; }
      else {
        set('turn', 'now');
        const g = await gather(turnList, 'relay', 10000);
        const relays = g.found.filter((c) => c.type === 'relay');
        r.turn = relays.length > 0;
        const via = [...new Set(relays.map((c) => c.relay || c.proto))].join(', ');
        set('turn', r.turn ? 'done' : 'bad', r.turn ? `erreichbar${via ? ' über ' + via : ''}` : (g.errs[0] || 'keine Antwort'));
      }
    }
    if (!alive) return;
    verdict = !r.webrtc ? { k: 'bad', t: 'So klappt es nicht: Der Browser blockiert WebRTC. Anderen Browser probieren oder Erweiterung pausieren.' }
      : r.lib === false ? { k: 'bad', t: 'So klappt es nicht: Die Bibliothek lädt nicht – anderes Netz probieren oder Admin fragen.' }
      : !r.signal?.ok ? { k: 'bad', t: 'So klappt es nicht: Der Vermittlungs-Server ist gesperrt. Anderes Netz probieren oder Admin fragen.' }
      : r.turn ? { k: 'ok', t: r.stun ? 'Sollte klappen – zur Not über den Umweg-Server.' : 'Sollte klappen: Direkt geht hier nichts, aber der Umweg-Server springt ein.' }
      : r.stun && r.turn === null ? { k: 'warn', t: 'Klappt meistens. Sitzt die Moderation oder du hinter einer strengen Firmen-Firewall, fehlt aber der Umweg-Server (TURN).' }
      : r.stun ? { k: 'warn', t: 'Direkt klappt es meistens. Der Umweg-Server (TURN) ist aber nicht erreichbar.' }
      : { k: 'bad', t: `Von hier klappt es vermutlich nicht: Dein Netz lässt keine direkten Verbindungen zu${r.turn === null ? ', und es gibt keinen Umweg-Server' : ', und der Umweg-Server antwortet nicht'}. Probier ein anderes Netz (Hotspot) oder gib das Ergebnis an die IT.` };
    const res = q('.nc-res');
    res.hidden = false;
    res.className = `nc-res ${verdict.k}`;
    res.innerHTML = `${icon(verdict.k === 'ok' ? 'check' : 'flag')}<p>${esc(verdict.t)}</p>`;
    q('.nc-btns').hidden = false;
  })();
}
