// Der Raum-Rahmen: Kopfzeile mit Ablauf & Timer, Leute-Leiste, Regie (Moderation), Melden & Reaktionen.
// Darin wechseln die Ansichten: Lobby → Board → Actions → Abschluss.

import { icon, stageOrder, actWords } from '../formats.js';
import { restDue } from '../breaks.js';
import { flowOf, stepNow, isEst, kindOf, nounOf, fixedPick } from '../flows.js';
import { METHODS } from '../estimate.js';
import { stacks } from '../stacks.js';
import { gridStatus, gridReady } from '../grid.js';
import { isLoose } from '../cards.js';
import { esc, avatar, fmtTime, copyText } from '../util.js';
import { REACTIONS } from '../host.js';
import { toast, floatReaction, LOGO, aiTagBtn, aiRole, aiInfoText, aiBelow, personOf, kickBtn, markBtn, AI_NOTE } from './common.js';
import { agentInvite, agentDialog } from './agentui.js';
import { lobbyScreen } from './lobby.js';
import { boardScreen } from './board.js';
import { actionsScreen } from './actions.js';
import { closeScreen } from './close.js';
import { prepScreen } from './prep.js';
import { erulesScreen } from './erules.js';
import { pokerScreen } from './poker.js';
import { bucketScreen } from './bucket.js';
import { rankScreen } from './rank.js';
import { pauseScreen } from './pause.js';
import { ecloseScreen } from './eclose.js';
import { estStatus, estReady } from './estparts.js';
import { chatPanel, spotDialog } from './chat.js';
import { openNetCheck } from './netui.js';
import * as sound from './sound.js';
import { relayConfigured } from '../net.js';
import { APP_NAME } from '../config.js';

const SCREENS = {
  lobby: lobbyScreen, board: boardScreen, actions: actionsScreen, close: closeScreen,
  prep: prepScreen, erules: erulesScreen, poker: pokerScreen, bucket: bucketScreen, rank: rankScreen, pause: pauseScreen, eclose: ecloseScreen,
};

function screenOf(v) {
  const st = flowOf(v)?.steps[v.stepIdx];
  if (stepNow(v)?.type === 'break') return 'pause';
  if (isEst(v)) {
    if (v.phase === 'lobby') return 'prep';
    if (v.phase === 'ended' || st?.type === 'close') return 'eclose';
    return { intro: 'erules', poker: 'poker', bucket: 'bucket', rank: 'rank' }[st?.type] || 'erules';
  }
  if (v.phase === 'lobby') return 'lobby';
  if (v.phase === 'ended') return 'close';
  if (st?.type === 'actions') return 'actions';
  if (st?.type === 'close') return 'close';
  return 'board';
}
/** Wird eingestuft (Methoden mit Karten wie Übergabe und Wert-Check) statt geschätzt? */
const graded = (v) => !!METHODS[v?.est?.method]?.cards;

/** Retro: Ist der Schritt erledigt? Das Besprechen hängt an der Bühne, das weiß nur die Regie. */
function retroReady(v, st, parts, done) {
  switch (st.type) {
    case 'write': case 'vote': case 'close': return parts > 0 && done === parts;
    case 'actions': return v.actions.length > 0;
    default: return false; // Regeln: „Los geht’s“ steht groß daneben
  }
}

/** „Anna, Ben und Cem“ */
const listed = (names) => (names.length > 1 ? `${names.slice(0, -1).join(', ')} und ${names.at(-1)}` : names[0]);

export class RoomUI {
  constructor(root, session, opts) {
    this.root = root;
    this.s = session;
    this.opts = opts;
    this.v = null;
    this.key = null;
    this.screen = null;
    this.side = null; // offene Seitenleiste: 'chat', 'people' oder null
    this.regieMin = false;
    this.regieLow = true; // unten rechts: Spaltenköpfe bleiben frei, „Weiter“ sitzt immer an derselben Stelle
    this.sound = null; // Timer-Ton: null = Standard (Moderation an, Teilnehmende aus). Nur im Speicher, wie regieLow.
    this.sig = {};
    this.errs = {}; // Teil -> zuletzt gemeldeter Anzeige-Fehler
    this.lastRx = 0;

    // <main> umfasst den ganzen Raum: Chat und Regelkarte gehören zum Inhalt. Wer nur den Haupttext liest (Agenten), sieht sie so auch.
    root.innerHTML = `
    <main class="room">
      <header class="topbar">
        <div class="tb-left">
          <button class="tb-logo" data-leave title="Raum verlassen" aria-label="Raum verlassen">${LOGO}</button>
          <div class="tb-title"><span class="tb-room"></span><button class="tb-code" data-copy title="Einladungs-Link kopieren"></button><span class="tb-probe" hidden>erfundenes Team</span></div>
        </div>
        <ol class="rail"></ol>
        <div class="tb-right">
          <div class="tb-timer" hidden><span class="tt-ic">${icon('clock')}</span><span class="tt-v">0:00</span><button class="tt-snd" data-snd></button></div>
          <button class="tb-chat" data-side="chat" title="Chat">${icon('chat')}<span class="tc-n" hidden></span></button>
          <button class="tb-people" data-side="people" title="Leute im Raum" aria-label="Leute im Raum"></button>
        </div>
        <div class="timebar"><i></i></div>
      </header>
      <div class="screen"></div>
      <div class="dock"></div>
      <aside class="regie" hidden></aside>
      <aside class="drawer" aria-label="Chat und Leute">
        <header><div class="seg sm"><button data-tab-side="chat">${icon('chat')} Chat</button><button data-tab-side="people">${icon('users')} ${session.last?.archive ? 'Dabei waren' : 'Im Raum'}</button></div><button class="icon-btn" data-side="" aria-label="Schließen">${icon('x')}</button></header>
        <div class="drawer-body"></div>
      </aside>
      <div class="banner" hidden></div>
      <div class="netnotes" role="alert"></div>
    </main>`;

    const q = (s) => root.querySelector(s);
    this.el = {
      screen: q('.screen'), rail: q('.rail'), room: q('.tb-room'), code: q('.tb-code'), probe: q('.tb-probe'),
      timer: q('.tb-timer'), timerV: q('.tt-v'), snd: q('.tt-snd'), bar: q('.timebar i'), people: q('.tb-people'),
      dock: q('.dock'), regie: q('.regie'), drawer: q('.drawer'), drawerBody: q('.drawer-body'),
      chatBtn: q('.tb-chat'), chatN: q('.tc-n'), banner: q('.banner'), netnotes: q('.netnotes'),
    };
    this.tooLate = []; // eigene Texte, die nach einer Verbindungslücke nicht mehr angenommen wurden (nur Gäste)
    this.failed = []; // Namen, deren Verbindung gerade gescheitert ist (nur Moderation)

    this.ctx = {
      send: (m) => this.s.send(m),
      waiting: (seq) => !!this.s.pending?.(seq), // liegt noch im Ausgang, zum Beispiel ohne Verbindung
      view: () => this.v,
      inviteLink: opts.inviteLink, agentLink: opts.agentLink,
      isLocal: opts.mode === 'local',
      ui: this,
      offset: () => this.s.offset || 0, // Uhr der Moderation minus eigene
    };

    this.spot = spotDialog(this.ctx);
    this.chat = chatPanel(this.ctx, { onJump: (ref) => this.jump(ref), online: () => session.isHost || !this.offline, toast });
    this.el.drawer.appendChild(this.chat.el);

    this.onClick = (e) => this.click(e);
    this.onKey = (e) => this.key_(e);
    // Töne erlauben Browser erst nach einem Klick oder Tastendruck. Darum bei jedem davon freischalten, falls der Ton an ist.
    this.onGesture = () => { if (this.soundOn()) sound.unlock(); };
    root.addEventListener('click', this.onClick);
    window.addEventListener('keydown', this.onKey);
    for (const ev of ['pointerdown', 'click']) root.addEventListener(ev, this.onGesture, true);
    window.addEventListener('keydown', this.onGesture, true);

    session.on('state', (v) => this.update(v));
    session.on('fx', (m) => this.fx(m));
    session.on('status', (st, info) => this.status(st, info));
    session.on('late', (texts) => this.late(texts));
    session.on('mixed', (x) => this.mixed(x));
    if (session.mixed) this.mixed(session.mixed); // stand schon beim Beitreten fest
    this.tick = setInterval(() => this.guard('timer', () => this.renderTimer()), 250);
    if (session.last) this.update(session.last);
    if (session.host?.unsaved) this.status('unsaved');
  }

  destroy() {
    clearInterval(this.tick);
    sound.stop();
    this.spot.close();
    this.agentDlg?.close();
    this.screen?.destroy?.();
    this.root.removeEventListener('click', this.onClick);
    window.removeEventListener('keydown', this.onKey);
    for (const ev of ['pointerdown', 'click']) this.root.removeEventListener(ev, this.onGesture, true);
    window.removeEventListener('keydown', this.onGesture, true);
  }

  /* ---------- Zustand ---------- */

  update(v) {
    const prev = this.v;
    this.v = v;
    // Jeder Teil für sich: Stürzt eine Ansicht ab, laufen Kopfzeile, Regie und Timer trotzdem weiter.
    // Sonst bliebe die Leiste auf dem alten Schritt stehen, und die Moderation käme weder vor noch zurück.
    this.guard('screen', () => this.renderScreen(v, prev));
    this.guard('top', () => this.renderTop(v));
    this.guard('drawer', () => this.renderDrawer(v));
    this.guard('spot', () => this.spot.update(v));
    this.guard('agent', () => this.agentDlg?.update(v));
    this.guard('regie', () => this.renderRegie(v));
    this.guard('dock', () => this.renderDock(v));
    this.root.firstElementChild.classList.toggle('is-ai', !!v.isAi);
    this.guard('timer', () => this.renderTimer());

    if (prev && v.phase === 'retro' && prev.phase === 'retro' && prev.stepIdx !== v.stepIdx) this.stepMoved(prev.stepIdx);
    if (prev && v.timer.rang && v.timer.rang !== prev.timer.rang) {
      toast('Zeit! Stifte runter.');
      this.el.timer.classList.remove('ring'); void this.el.timer.offsetWidth; this.el.timer.classList.add('ring');
      if (this.soundOn()) this.guard('sound', () => sound.ringNow()); // nur falls der Countdown nicht schon klingelt
    }
    // Eine KI ist da: Alle erfahren es, egal ob der Chat offen ist. Dort und in der Leute-Liste steht es dauerhaft.
    if (prev) v.people.filter((p) => p.role === 'ai' && p.pid !== v.me && prev.people.find((x) => x.pid === p.pid)?.role !== 'ai')
      .forEach((p) => toast(`${p.name} ist als KI dabei.${p.by ? ` Dazugeholt von ${p.by}.` : ''}${p.as ? ` Rolle: ${p.as}.` : ''}`));
    if (v.isAi && !prev?.isAi) this.setSide('chat'); // dort steht ihre Regelkarte
    // Private Frage der eigenen KI: Läuft die Runde, steht der Hinweis in der Regie. Sonst meldet er sich kurz.
    const ask = !v.isAi && v.whisper?.ask;
    if (ask && ask.id !== this.askSeen) {
      this.askSeen = ask.id;
      if (this.side !== 'chat' && this.el.regie.hidden) toast(`${v.whisper.from} fragt dich etwas.`, '', { label: 'Ansehen', run: () => this.setSide('chat') });
    }
    if (prev && v.isMod) {
      v.people.filter((p) => p.hand && !prev.people.find((x) => x.pid === p.pid)?.hand)
        .forEach((p) => toast(`${p.name} möchte etwas sagen.`));
    }
    if (prev && v.phase === 'ended' && prev.phase !== 'ended' && !v.isMod) toast(`Die Moderation hat ${flowOf(v)?.run || kindOf(v.kind).run} beendet.`);
  }

  renderScreen(v, prev) {
    const key = screenOf(v);
    if (key !== this.key) {
      this.guard('screen', () => this.screen?.destroy?.()); // Scheitert das Aufräumen, kommt die neue Ansicht trotzdem.
      // Frischer Container: Die Ansichten hängen ihre Klick- und Zieh-Handler an ihn. Mit innerHTML = '' blieben
      // die Handler der alten Ansicht aktiv (z. B. öffnete „Details“ zusätzlich das Item-Fenster der Vorbereitung).
      const fresh = this.el.screen.cloneNode(false);
      this.el.screen.replaceWith(fresh);
      this.el.screen = fresh;
      this.el.screen.className = `screen screen-${key}`;
      this.el.screen.scrollTop = 0;
      // Schlüssel vorab setzen: Scheitert der Aufbau, bleibt die Fläche leer – ohne bei jedem neuen Zustand neu anzusetzen.
      this.key = key;
      this.screen = null;
      this.screen = SCREENS[key](this.el.screen, this.ctx);
    }
    this.screen?.update(v, prev);
  }

  // Fehler beim Zeichnen: einmal in die Konsole und einmal als Hinweis – nicht bei jedem neuen Zustand erneut.
  // Klappt der Teil wieder, wird ein späterer Fehler wieder gemeldet.
  guard(part, fn) {
    try {
      fn();
      delete this.errs[part];
    } catch (err) {
      const sig = `${this.key}|${err?.message}`;
      if (this.errs[part] === sig) return;
      const first = !Object.keys(this.errs).length; // Ein Defekt zieht oft Folgefehler nach sich: nur einmal melden.
      this.errs[part] = sig;
      console.error(`${APP_NAME}: Anzeige-Fehler (${part}, Ansicht ${this.key})`, err);
      if (first) toast(part === 'screen'
        ? (this.v?.isMod ? 'Diese Ansicht hat einen Fehler. Über die Regie kommst du weiter.' : 'Diese Ansicht hat einen Fehler. Neu laden hilft vielleicht.')
        : 'Anzeige-Fehler. Neu laden hilft meist.');
    }
  }

  fx(m) {
    if (m.t === 'net:fail') return this.netFail(m.name, m.relay);
    if (m.t === 'react') {
      const p = !m.anon && this.v?.people.find((x) => x.pid === m.from);
      floatReaction(m.e, p ? p.name : '');
      return;
    }
    this.guard('fx', () => this.screen?.fx?.(m));
  }

  status(st, info = {}) {
    this.offline = st !== 'online';
    if (st === 'closed' || st === 'other') this.chat.lock();
    const b = this.el.banner;
    let txt = {
      'host-left': 'Die Moderation hat den Raum verlassen. Wir warten, ob sie zurückkommt …',
      closed: this.v?.isAi ? 'Der Raum ist geschlossen. Dein Auftrag ist beendet.' : 'Der Raum ist geschlossen. Sichere das Ergebnis, bevor du den Tab schließt.',
      other: 'Dein Raum ist zu. Unter dem Code läuft inzwischen ein anderer.',
      unsaved: 'Der Raum lässt sich hier nicht speichern – Browser-Speicher voll oder gesperrt. Lass den Tab offen: Beim Schließen geht der aktuelle Stand verloren.',
    }[st] || '';
    let help = false, again = '';
    if (st === 'reconnecting') {
      const secs = info.since ? (Date.now() - info.since) / 1000 : 0;
      const why = info.err?.message;
      // Die Abstände wachsen (bis 1 Minute) – wer nicht warten will, drückt „Jetzt versuchen“.
      const later = info.delay >= 15000 ? ' Nächster Versuch in\u00a0' + (info.delay >= 50000 ? 'etwa einer\u00a0Minute.' : 'etwa\u00a0' + Math.round(info.delay / 1000) + '\u00a0s.') : ' Wir versuchen es weiter …';
      txt = why === 'notfound' || why === 'nohost' ? 'Der Raum ist gerade nicht erreichbar – hat die Moderation den Tab geschlossen?' + later
        : why === 'blocked' ? 'Keine Leitung zur Moderation. Netz gewechselt oder VPN an?' + later
        : why === 'signal' ? 'Der Vermittlungs-Server antwortet gerade nicht.' + later
        : secs > 20 ? 'Immer noch keine Verbindung.' + later
        : 'Verbindung weg. Neuer Versuch läuft …';
      if (!this.v?.isAi) txt += ' Was du schreibst, schicken wir nach.';
      help = secs > 20;
      again = help ? 'Jetzt versuchen' : '';
    } else if (st === 'gaveup') {
      txt = 'Seit 30 Minuten keine Verbindung. Wir versuchen es nicht mehr von selbst.';
      help = true;
      again = 'Neu verbinden';
    }
    b.hidden = !txt;
    b.innerHTML = txt ? `<span>${esc(txt)}</span>${again ? `<button class="link" data-reconnect>${again}</button>` : ''}${help ? '<button class="link" data-netcheck>Verbindung testen</button>' : ''}` : '';
  }

  /**
   * Hinweise, die stehen bleiben, bis jemand sie wegklickt. Je Anlass (key) einer, sie verdrängen sich nicht.
   * body: HTML. Leer = Hinweis weg.
   */
  note(key, title = '', body = '') {
    let el = this.el.netnotes.querySelector(`[data-note="${key}"]`);
    if (!body) { el?.remove(); return; }
    if (!el) {
      el = document.createElement('div');
      el.className = 'netnote';
      el.dataset.note = key;
      this.el.netnotes.appendChild(el);
    }
    el.innerHTML = `<div class="nn-t">${icon('flag')}<b>${esc(title)}</b>
        <button class="icon-btn" data-note-x="${key}" aria-label="Hinweis schließen">${icon('x')}</button></div>${body}`;
  }

  // Moderation: Jemand wollte rein, die Verbindung scheiterte (relay: auch über den Umweg).
  netFail(name, relay = false) {
    const n = name || 'Jemand';
    this.failed = [n, ...this.failed.filter((x) => x !== n)].slice(0, 4);
    this.note('fail', `${listed(this.failed)} ${this.failed.length > 1 ? 'kommen' : 'kommt'} nicht in den Raum.`, `
      <p>${relay ? 'Weder direkt noch über den Umweg-Server kam eine Verbindung zustande' : 'Die direkte Verbindung scheitert'} – meist blockiert ein Firmennetz, VPN oder Proxy. Tipp: VPN an- oder ausschalten, anderes WLAN oder Handy-Hotspot. Auf der Startseite gibt es einen Verbindungstest.</p>
      ${relayConfigured() ? '' : `<p class="muted">Dauerhaft hilft ein Umweg-Server (TURN). Er ist für ${APP_NAME} noch nicht eingerichtet – siehe docs/BETRIEB.md.</p>`}`);
  }

  // Gast: Text kam nach einer Lücke zu spät, der Schritt ist vorbei. Er bleibt hier stehen, zum Kopieren.
  late(texts) {
    this.tooLate = [...this.tooLate, ...texts].slice(-10);
    this.note('late', 'Das kam nicht mehr an.', `
      <p>Deine Verbindung war weg, die Runde ist inzwischen weiter. ${this.tooLate.length === 1 ? 'Dein Text steht' : 'Deine Texte stehen'} noch hier. Sag es der Runde oder schreib es in den Chat.</p>
      <ul class="nn-l">${this.tooLate.map((t) => `<li>${esc(t)}</li>`).join('')}</ul>
      <button class="btn sm" data-late-copy>${icon('copy')} Kopieren</button>`);
  }

  // Moderation und Gast haben verschiedene Stände von Pinnwandel geladen (stand.js). x: { names, me } oder null.
  mixed(x) {
    const key = x ? JSON.stringify(x) : '';
    if (key && key === this.mixSeen) return; // schon gezeigt, vielleicht schon weggeklickt
    this.mixSeen = key;
    if (!x) return this.note('mixed');
    const host = this.s.isHost, who = listed(x.names), many = x.names.length > 1;
    const keep = host ? 'Der Raum bleibt erhalten.' : 'Du kommst von selbst wieder in den Raum.';
    const reload = `<button class="btn sm" data-reload>${icon('reset')} Neu laden</button>`;
    if (x.me) this.note('mixed', 'Dein Tab ist nicht auf dem neuesten Stand.', `<p>Es gibt eine neue Version von ${APP_NAME}. Lade neu, wenn es gerade passt. ${keep}</p>${reload}`);
    else if (x.me === null) this.note('mixed', 'Ihr habt verschiedene Versionen geladen.', `<p>${esc(who)} und du. Manches kann haken. Lade neu, wenn es gerade passt. ${keep} Hilft das nicht, ${host ? `${many ? 'sollten die anderen' : 'sollte die andere Seite'} neu laden` : 'sollte die Moderation neu laden'}.</p>${reload}`);
    else if (host) this.note('mixed', `${who} ${many ? 'haben' : 'hat'} eine andere Version geladen.`, `<p>Manches kann haken. Bitte ${many ? 'sie' : 'die Person'}, die Seite neu zu laden. Danach geht es im selben Raum weiter.</p>`);
    else this.note('mixed', 'Die Moderation hat eine andere Version geladen.', '<p>Manches kann haken. Sag ihr kurz Bescheid: Seite neu laden genügt, der Raum bleibt erhalten.</p>');
  }

  /* ---------- Kopfzeile ---------- */

  renderTop(v) {
    if (this.el.room.textContent !== v.title) this.el.room.textContent = v.title;
    this.el.code.hidden = v.phase === 'ended' || !!v.practice; // niemand kommt mehr hinein – in den Proberaum nie
    this.el.probe.hidden = !v.practice;
    this.el.probe.closest('.room').classList.toggle('practice', !!v.practice);
    const code = `${esc(v.code)}${icon('copy')}`;
    if (this.sig.code !== code) { this.sig.code = code; this.el.code.innerHTML = code; }

    let rail = '';
    if (v.phase === 'retro') {
      const f = flowOf(v);
      rail = f.steps.map((s, i) => {
        const pause = s.type === 'break', d = Math.abs(i - v.stepIdx);
        const cls = [i < v.stepIdx ? 'done' : i === v.stepIdx ? 'now' : '', pause ? 'brk' : d > 3 ? 'far' : d > 1 ? 'mid' : ''].filter(Boolean).join(' '); // far, mid: bei langen Abläufen Punkte
        return `<li class="${cls}"${d ? '' : ' aria-current="step"'}>${v.isMod ? `<button data-goto="${i}" title="Zu „${esc(s.title)}“ springen" aria-label="Schritt ${i + 1}: ${esc(s.title)}">` : '<span class="rl">'}
          <span class="rn">${pause ? icon('coffee') : i < v.stepIdx ? icon('check') : i + 1}</span><span class="rt">${esc(s.title)}</span>${v.isMod ? '</button>' : '</span>'}</li>`;
      }).join('');
    } else {
      const label = v.phase === 'lobby' ? (isEst(v) ? (v.isMod ? 'Vorbereitung' : `Lobby · Gleich wird ${graded(v) ? 'eingestuft' : 'geschätzt'}`) : !fixedPick(v) ? 'Lobby · Format wählen' : v.isMod ? 'Vorbereitung' : 'Lobby') : v.archive ? 'Ergebnis' : 'Beendet';
      rail = `<li class="now solo"><span class="rl"><span class="rt">${label}</span></span></li>`;
    }
    if (this.sig.rail !== rail) { this.sig.rail = rail; this.el.rail.innerHTML = rail; }
    const steps = v.phase === 'retro' ? flowOf(v)?.steps.length || 0 : 0;
    this.el.rail.classList.toggle('long', steps > 6);
    this.el.rail.classList.toggle('xl', steps > 11);

    const on = v.people.filter((p) => p.online);
    const hands = v.people.filter((p) => p.hand && p.online).length;
    const ppl = `<span class="stack">${on.slice(0, 4).map((p) => avatar(p)).join('')}</span><span class="pc">${on.length}</span>${hands ? `<span class="hands">${icon('hand')}${hands}</span>` : ''}`;
    if (this.sig.ppl !== ppl) { this.sig.ppl = ppl; this.el.people.innerHTML = ppl; }
  }

  renderTimer() {
    const v = this.v;
    if (!v) return;
    const step = stepNow(v);
    const t = v.timer;
    const show = v.phase === 'retro' && t.dur > 0 && step?.type !== 'close';
    this.el.timer.hidden = !show;
    this.el.bar.parentElement.classList.toggle('on', show);
    if (!show) { sound.stop(); return; }
    const left = Math.max(0, t.running ? t.endsAt - (Date.now() + this.s.offset) : t.left);
    this.guard('sound', () => this.syncSound(t, left));
    const txt = fmtTime(left);
    if (this.el.timerV.textContent !== txt) this.el.timerV.textContent = txt;
    this.el.timer.classList.toggle('paused', !t.running && left > 0);
    this.el.timer.classList.toggle('warn', left > 0 && left <= 60000);
    this.el.timer.classList.toggle('over', left <= 0);
    this.el.bar.style.transform = `scaleX(${t.dur ? Math.min(1, left / t.dur) : 0})`;
    this.el.bar.parentElement.classList.toggle('warn', left <= 60000);
  }

  // Timer-Ton: Läuft der Timer, liegen Ticken und Klingeln schon auf der Audio-Uhr (endsAt als Schlüssel:
  // Pause oder mehr Zeit verschieben das Ende, dann wird neu gelegt). Ist die Zeit um, klingt es aus.
  soundOn() { return this.sound ?? !!this.v?.isMod; }

  syncSound(t, left) {
    const on = this.soundOn();
    const sig = `${on}`;
    if (this.sig.snd !== sig) {
      this.sig.snd = sig;
      this.el.snd.innerHTML = icon(on ? 'sound' : 'mute');
      this.el.snd.setAttribute('aria-pressed', String(on));
      const tip = on ? 'Ton am Ende ist an. Ausschalten' : 'Ton am Ende ist aus. Einschalten';
      this.el.snd.title = tip;
      this.el.snd.setAttribute('aria-label', tip);
    }
    if (!on) sound.stop();
    else if (t.running && left > 0) sound.countdown(t.endsAt, left);
    else if (left > 0) sound.stop();
    else sound.release();
  }

  // Schrittwechsel ohne Overlay: neuer Schritt füllt sich in der Leiste, der erledigte bekommt sein Häkchen.
  stepMoved(from) {
    const lis = this.el.rail.children;
    lis[from]?.classList.add('just');
    const now = this.el.rail.querySelector('li.now');
    if (!now) return;
    now.classList.remove('enter'); void now.offsetWidth; now.classList.add('enter');
  }

  /* ---------- Seitenleiste: Chat und Leute ---------- */

  setSide(side) {
    this.side = side || null;
    this.renderDrawer(this.v);
    if (this.side === 'chat') this.chat.open();
  }

  // Link im Chat: Steht die Stelle auf der aktuellen Ansicht, dort zeigen. Sonst in einem Fenster.
  // Den Schritt wechselt der Link nie, den bestimmt die Moderation.
  jump(ref) {
    if (ref.item || !this.screen?.show?.(ref)) return this.spot.show(ref, this.v);
    if (matchMedia('(max-width: 720px)').matches) this.setSide(null); // am Handy läge die Leiste darüber
  }

  renderDrawer(v) {
    this.el.drawer.classList.toggle('open', !!this.side);
    this.el.drawer.parentElement.classList.toggle('side-on', !!this.side);
    this.el.drawerBody.hidden = this.side === 'chat';
    this.chat.el.hidden = this.side !== 'chat';
    this.el.drawer.querySelectorAll('[data-tab-side]').forEach((b) => {
      b.classList.toggle('on', b.dataset.tabSide === this.side);
      b.setAttribute('aria-pressed', b.dataset.tabSide === this.side);
    });
    const n = this.chat.update(v, this.side === 'chat');
    this.el.chatN.hidden = !n;
    this.el.chatN.textContent = n > 9 ? '9+' : n;
    this.el.chatBtn.setAttribute('aria-label', n ? `Chat, ${n} neu` : 'Chat');
    const step = stepNow(v);
    const showDone = v.phase === 'retro' && (isEst(v)
      ? (step?.type === 'poker' && !step.noVote) || (step?.type === 'bucket' && step.mode === 'own') || step?.type === 'close'
      : ['write', 'vote', 'close'].includes(step?.type));
    const doneTxt = step?.type === 'poker' ? 'gewählt' : 'fertig';
    const hands = v.people.filter((p) => p.hand && p.online).sort((a, b) => a.hand - b.hand);
    const rows = aiBelow([...v.people].sort((a, b) => (b.role === 'mod') - (a.role === 'mod') || b.online - a.online));
    const html = `
      ${hands.length ? `<section class="dr-hands"><span class="eyebrow">${icon('hand')} Wortmeldungen</span><ol>${hands.map((p) => `
        <li>${avatar(p)}<span class="nm">${esc(p.name)}</span>${v.isMod ? `<button class="btn ghost sm" data-lower="${esc(p.pid)}">Dran gewesen</button>` : ''}</li>`).join('')}</ol></section>` : ''}
      <ul class="dr-list">${rows.map((p) => `
        <li class="${p.online ? '' : 'off'}${p.from ? ' of' : ''}">${avatar(p)}
          <span class="nm">${esc(p.name)}${p.pid === v.me ? ' <em>du</em>' : ''}${p.role === 'ai' ? ` ${aiTagBtn(p.pid)}` : ''}${aiRole(p)}</span>
          ${p.role === 'mod' ? '<span class="tag">Moderation</span>' : !p.online ? '<span class="tag">offline</span>'
            : p.role === 'ai' ? '' : p.watch && isEst(v) ? `<span class="tag">${icon('eye')} schaut zu</span>`
            : showDone && p.done ? `<span class="tag ok">${icon('check')} ${doneTxt}</span>` : showDone ? '<span class="tag">…</span>' : ''}
          ${p.hand && p.online ? `<span class="tag hand">${icon('hand')}</span>` : ''}${markBtn(v, p)}${kickBtn(v, p)}
        </li>`).join('')}</ul>
      ${v.people.some((p) => p.role === 'ai') ? `<p class="dr-foot">${icon('eye')} Eine KI ist im Raum. ${AI_NOTE}</p>` : ''}
      <p class="dr-foot">${icon('lock')} ${isEst(v)
        ? `${v.est?.named ? 'Karten bleiben verdeckt, bis alle aufdecken.' : 'Karten werden anonym aufgedeckt.'} ${v.names ? 'Notizen tragen Namen.' : 'Notizen sind anonym.'}`
        : v.names ? 'Nach dem Schreiben steht an jedem Zettel ein Name. Wer wie punktet, bleibt geheim.' : 'Zettel sind anonym. Niemand sieht, wer was geschrieben hat.'}</p>
      ${v.phase === 'ended' || v.practice ? '' : `<button class="dr-code" data-copy title="Einladungs-Link kopieren"><span>Code</span><b>${esc(v.code)}</b>${icon('copy')}</button>`}${v.isMod ? '' : agentInvite(v)}`; // Die Moderation lädt ihre KI vor dem Start ein, in der Einladungs-Box (lobby.js)
    if (this.sig.drawer !== html) { this.sig.drawer = html; this.el.drawerBody.innerHTML = html; }
  }

  /* ---------- Melden & Reagieren ---------- */

  renderDock(v) {
    // Lobby und Vorbereitung: Es gibt noch nichts zu bejubeln, und die Leiste läge auf den Einstellungen. Melden geht weiter.
    const early = v.phase === 'lobby';
    this.el.dock.hidden = !!v.archive || (early && v.isMod);
    const me = v.people.find((p) => p.pid === v.me);
    const up = !!me?.hand;
    const html = `
      ${v.isMod || v.phase === 'ended' ? '' : `<button class="dk-hand${up ? ' on' : ''}" data-hand aria-pressed="${up}" title="${up ? 'Hand senken' : 'Melden – du kommst auf die Redeliste'}">${icon('hand')}<span>${up ? 'Gemeldet' : 'Melden'}</span></button>${early || v.isAi ? '' : '<span class="dk-sep"></span>'}`}
      ${early || v.isAi ? '' : REACTIONS.map((e) => `<button class="dk-rx" data-rx="${e}" aria-label="Reaktion ${e}">${e}</button>`).join('')}`;
    if (this.sig.dock !== html) { this.sig.dock = html; this.el.dock.innerHTML = html; }
  }

  /* ---------- Regie (nur Moderation) ---------- */

  renderRegie(v) {
    const el = this.el.regie;
    const show = v.isMod && v.phase === 'retro';
    el.hidden = !show;
    el.closest('.room')?.classList.toggle('regie-on', show && !this.regieMin);
    if (!show) return;
    const f = flowOf(v);
    const i = v.stepIdx, st = stepNow(v), next = f.steps[i + 1];
    const parts = v.people.filter((p) => p.role === 'part' && p.online);
    const done = parts.filter((p) => p.done).length;
    const endLabel = `${nounOf(v)} beenden`;
    const extra = isEst(v) && st.type === 'bucket' && st.mode === 'own'
      ? `<div class="rg-row"><button data-rg="deal" class="rg-btn wide">${icon('cards')} Offene Karten neu verteilen</button></div>` : '';
    const due = isEst(v) && !!st.perItem && restDue(f, v.est);
    const rest = !st.perItem ? '' : `<div class="rg-row"><button data-rg="rest" class="rg-btn wide${due ? ' go' : ''}">${icon('coffee')} ${due ? 'Zeit für eine Pause' : 'Pause einlegen'}</button></div>`;
    // Die Statuszeile ist Beiwerk: Scheitert sie, bleiben Timer und Vor/Zurück trotzdem bedienbar.
    let status = '';
    const words = actWords(f);
    const loose = isEst(v) ? 0 : stacks(v.notes).filter((g) => isLoose(f, g.items)).length;
    this.guard('status', () => { status = isEst(v) ? estStatus(v, st) : {
      write: `${done}/${parts.length} fertig · ${v.notes.length} Zettel`,
      discuss: (f.grid && gridStatus(v, f, st)) || `${v.notes.length} Zettel auf dem Board${loose ? ` · ${loose} ohne Bezug` : ''}`,
      vote: `${done}/${parts.length} haben alle Punkte gesetzt`,
      actions: `${v.actions.length} ${v.actions.length === 1 ? words.one : words.many} · Ziel: ${words.goal}`,
      close: `${v.roti.count}/${parts.length} haben bewertet`,
      intro: `${parts.length} ${parts.length === 1 ? 'Person' : 'Leute'} im Raum`,
    }[st.type] || ''; });
    const order = st.type === 'discuss' && st.stage !== false ? stageOrder(v) : [];
    const si = order.findIndex((n) => n.id === v.spotlight);
    // Beim Besprechen ist erst „Bühne starten“ hell. „Weiter“ folgt, wenn der letzte Zettel dran war oder die Bühne wieder zu ist.
    if (this.stageStep !== i) { this.stageStep = i; this.staged = this.stageDone = false; }
    if (v.spotlight) this.staged = true;
    if (this.staged && (!v.spotlight || si === order.length - 1)) this.stageDone = true;
    // Hell ist nur der nächste sinnvolle Griff. „Weiter“ bleibt ruhig, bis der Schritt erledigt oder die Zeit um ist.
    // Klickbar ist es trotzdem, außer in Schritten pro Item: Dort erst, wenn alle Items durch sind. Der Ablauf in der Kopfzeile springt jederzeit.
    let ready = false, locked = false;
    this.guard('ready', () => {
      const timeUp = !st.perItem && st.type !== 'intro' && v.timer.dur > 0 && !v.timer.running && v.timer.left <= 0;
      ready = timeUp || (st.type === 'discuss' ? (f.grid ? gridReady(v, f, st) : null) ?? (this.stageDone || !order.length) : isEst(v) ? estReady(v, st) : retroReady(v, st, parts.length, done));
      locked = !!st.perItem && !ready;
    });
    const look = `rg-primary${ready ? '' : ' calm'}`;
    const lock = locked ? ' disabled title="Erst alle Items durchgehen. „Später“ und „Nicht bereit“ zählen mit."' : '';
    const forward = v.rest ? `<button class="${look}" data-rg="unrest">Weitermachen ${icon('arrow')}</button>` : next ? `<button class="${look}" data-rg="next"${lock}>Weiter: ${esc(next.title)} ${icon('arrow')}</button>` : `<button class="${look}" data-rg="end"${lock}>${endLabel}</button>`;
    const run = v.timer.running;
    const stage = st.type !== 'discuss' || st.stage === false ? '' : `
      <div class="rg-row rg-stage">
        <button data-rg="sprev" class="rg-btn" ${order.length ? '' : 'disabled'} aria-label="Vorheriger Zettel">${icon('chevl')}</button>
        <button data-rg="spot" class="rg-btn wide${v.spotlight ? ' on' : !this.staged && !ready && order.length ? ' go' : ''}" ${order.length ? '' : 'disabled'}>${icon('spot')} ${v.spotlight ? `Bühne ${si + 1}/${order.length}` : 'Bühne starten'}</button>
        <button data-rg="snext" class="rg-btn" ${order.length ? '' : 'disabled'} aria-label="Nächster Zettel">${icon('chevr')}</button>
      </div>`;

    const dock = `<button class="rg-x" data-rg="dock" title="${this.regieLow ? 'Oben andocken' : 'Unten andocken'}" aria-label="Regie ${this.regieLow ? 'oben' : 'unten'} andocken">${icon(this.regieLow ? 'dockt' : 'dockb')}</button>`;

    // Nur dass sie fragt, nicht was: Die Moderation teilt oft ihren Bildschirm.
    const ask = v.whisper?.ask ? `<button class="rg-ask" data-rg="ask">${icon('lock')}<span><b>${esc(v.whisper.from)}</b> fragt dich etwas</span>${icon('arrow')}</button>` : '';

    const html = this.regieMin ? `
      <div class="rg-head"><span class="rg-eye">Regie · ${i + 1}/${f.steps.length}</span><b class="rg-mini-t">${esc(st.title)}</b>
        ${dock}<button class="rg-x" data-rg="min" title="Aufklappen" aria-label="Regie aufklappen">${icon('max')}</button></div>
      ${ask}
      ${order.length && (v.spotlight || !this.staged) ? stage : ''}
      ${due ? rest : ''}
      <div class="rg-nav">${forward}</div>`
      : `
      <div class="rg-head"><span class="rg-eye">Regie · Schritt ${i + 1}/${f.steps.length}</span>
        ${dock}<button class="rg-x" data-rg="min" title="Einklappen" aria-label="Regie einklappen">${icon('min')}</button></div>
      <h4>${esc(st.title)}</h4>
      ${ask}
      ${v.practice?.say ? `<p class="rg-say"><b>Probier mal</b>${esc(v.practice.say)}</p>` : ''}
      <ul class="rg-cues">${[...(st.focus ? ['Fokus: Teilnehmende sehen nur ihre eigenen Texte.'] : []), ...(st.cue || [])].map((c) => `<li>${esc(c)}</li>`).join('')}</ul>
      ${status ? `<p class="rg-status"><i></i>${esc(status)}</p>` : ''}
      ${st.type !== 'close' ? `<div class="rg-row rg-timer">
        <button data-rg="toggle" class="rg-btn wide">${run ? `${icon('pause')} Anhalten` : `${icon('play')} ${v.timer.left < v.timer.dur && v.timer.left > 0 ? 'Weiter' : 'Start'}`}</button>
        <button data-rg="minus" class="rg-btn" title="1 Minute weniger">−1′</button>
        <button data-rg="plus" class="rg-btn" title="1 Minute mehr">+1′</button>
        <button data-rg="reset" class="rg-btn" title="Timer zurücksetzen" aria-label="Timer zurücksetzen">${icon('reset')}</button>
      </div>` : ''}
      ${stage}
      ${extra}
      ${rest}
      <div class="rg-nav">
        <button class="rg-ghost" data-rg="back" ${i === 0 || v.rest ? 'disabled' : ''} aria-label="Zurück">${icon('back')}</button>
        ${forward}
      </div>`;
    el.classList.toggle('min', this.regieMin);
    el.classList.toggle('low', this.regieLow);
    if (this.sig.regie !== html) { this.sig.regie = html; el.innerHTML = html; }
  }

  regie(cmd) {
    const v = this.v;
    const send = this.ctx.send;
    const order = stageOrder(v);
    const si = order.findIndex((n) => n.id === v.spotlight);
    switch (cmd) {
      case 'min':
        this.regieMin = !this.regieMin;
        this.renderRegie(v);
        break;
      case 'dock':
        this.regieLow = !this.regieLow;
        this.renderRegie(v);
        break;
      case 'ask': this.setSide('chat'); break;
      case 'next': send({ t: 'goto', i: v.stepIdx + 1 }); break;
      case 'back': send({ t: 'goto', i: v.stepIdx - 1 }); break;
      case 'end':
        if (confirm(`${nounOf(v)} beenden? Danach sehen alle nur noch Ergebnis und Export.\nWeitermachen geht noch, bis du den Raum schließt.`)) send({ t: 'end' });
        break;
      case 'rest': send({ t: 'rest', v: true }); break;
      case 'unrest': send({ t: 'rest', v: false }); break;
      case 'deal': send({ t: 'e:deal' }); toast('Offene Karten neu verteilt.'); break;
      case 'toggle': send({ t: 'timer', c: 'toggle' }); break;
      case 'plus': send({ t: 'timer', c: 'add', v: 60000 }); break;
      case 'minus': send({ t: 'timer', c: 'add', v: -60000 }); break;
      case 'reset': send({ t: 'timer', c: 'reset' }); break;
      case 'spot': send({ t: 'spot', id: v.spotlight ? null : order[0]?.id || null }); break;
      case 'snext': if (order.length) send({ t: 'spot', id: order[(si + 1) % order.length].id }); break;
      case 'sprev': if (order.length) send({ t: 'spot', id: order[(si - 1 + order.length) % order.length].id }); break;
      default: break;
    }
  }

  /* ---------- Eingaben ---------- */

  async click(e) {
    const b = e.target.closest('button');
    if (!b) return;
    if (b.hasAttribute('data-netcheck')) return openNetCheck();
    if (b.hasAttribute('data-reconnect')) return this.s.retryNow?.();
    if (b.dataset.noteX) {
      if (b.dataset.noteX === 'fail') this.failed = [];
      if (b.dataset.noteX === 'late') this.tooLate = [];
      this.note(b.dataset.noteX);
      return;
    }
    if (b.hasAttribute('data-reload')) { location.reload(); return; }
    if (b.hasAttribute('data-late-copy')) { copyText(this.tooLate.join('\n')).then((ok) => toast(ok ? 'Kopiert.' : 'Kopieren ging nicht. Markier den Text von Hand.')); return; }
    if (!this.v) return;
    if (b.hasAttribute('data-snd')) {
      this.sound = !this.soundOn();
      if (this.sound) sound.unlock();
      toast(this.sound ? 'Ton an: Die letzten 5 Sekunden ticken, dann klingelt es.' : 'Ton aus.');
      this.renderTimer();
      return;
    }
    if (b.dataset.rg) return this.regie(b.dataset.rg);
    if (b.dataset.goto) return this.ctx.send({ t: 'goto', i: +b.dataset.goto });
    if (b.dataset.rx) {
      const now = Date.now();
      if (now - (this.lastRx || 0) < 350) return;
      this.lastRx = now;
      floatReaction(b.dataset.rx, 'du');
      this.ctx.send({ t: 'react', e: b.dataset.rx });
      return;
    }
    if (b.hasAttribute('data-hand')) {
      const me = this.v.people.find((p) => p.pid === this.v.me);
      this.ctx.send({ t: 'hand', v: !me?.hand });
      if (!me?.hand) toast('Gemeldet. Die Moderation sieht dich.');
      return;
    }
    if (b.dataset.kick) {
      const p = this.v.people.find((x) => x.pid === b.dataset.kick);
      if (p && confirm(`${p.name} aus dem Raum entfernen?${this.v.people.some((x) => x.from === p.pid) ? ' Die eigene KI geht mit.' : ''}\nBeiträge bleiben stehen. Mit dem Einladungs-Link ist ein neuer Beitritt möglich.`)) this.ctx.send({ t: 'kick', pid: p.pid });
      return;
    }
    if (b.dataset.ai) { const p = personOf(this.v, b.dataset.ai); if (p) toast(aiInfoText(p)); return; }
    if (b.dataset.mark) {
      const p = this.v.people.find((x) => x.pid === b.dataset.mark);
      if (p && (p.marked || confirm(`${p.name} als KI kennzeichnen?\nAlle sehen das. Abstimmen und bewerten geht dann nicht mehr.`))) this.ctx.send({ t: 'mark', pid: p.pid, v: !p.marked });
      return;
    }
    if (b.dataset.lower) return this.ctx.send({ t: 'lower', pid: b.dataset.lower });
    if (b.dataset.side !== undefined) return this.setSide(b.dataset.side === this.side ? null : b.dataset.side);
    if (b.dataset.tabSide) return this.setSide(b.dataset.tabSide);
    if (b.hasAttribute('data-copy')) { if (await copyText(this.opts.inviteLink)) toast('Einladungs-Link kopiert.'); return; }
    if (b.hasAttribute('data-resume-room')) return this.ctx.send({ t: 'resume' });
    if (b.hasAttribute('data-agent')) return this.openForAgent(b);
    if (b.hasAttribute('data-real')) return this.opts.onReal?.();
    if (b.hasAttribute('data-leave')) this.opts.onLeave();
  }

  async openForAgent(b) {
    if (this.opening) return;
    this.opening = true;
    b.disabled = true;
    try {
      if (this.v.practice && !this.v.practice.open) await this.opts.onAgent(); // Proberaum: jetzt erst ins Netz
      this.agentDlg = agentDialog(this.v, this.ctx, () => { this.agentDlg = null; });
    } catch { toast('Der Proberaum ließ sich nicht öffnen. Prüf deine Verbindung und versuch es noch einmal.'); }
    this.opening = false;
    b.disabled = false;
  }

  key_(e) {
    if (!this.v?.isMod || e.target.closest?.('input, textarea')) return;
    if (e.metaKey || e.ctrlKey || e.altKey) return;
    const st = flowOf(this.v)?.steps[this.v.stepIdx];
    if (!isEst(this.v) && st?.type === 'discuss' && this.v.spotlight) {
      if (e.key === 'ArrowRight') { e.preventDefault(); this.regie('snext'); }
      if (e.key === 'ArrowLeft') { e.preventDefault(); this.regie('sprev'); }
    }
  }
}
