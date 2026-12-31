// Lobby: Wer ist da? Welches Format? Geheime Wahl, gemeinsames Aufdecken.
// Die Moderation legt ein Format fest oder lässt das Team abstimmen (v.pick). Bei nur einem Format gibt es nichts zu wählen.

import { FORMATS, TEAM_PICK, icon, levelDots } from '../formats.js';
import { FLOWS, KINDS, KIND_ORDER, kindOf, idsOf, estKind, fixedPick } from '../flows.js';
import { esc, avatar, copyText } from '../util.js';
import { toast, aiTagBtn, aiRole, aiBelow, kickBtn } from './common.js';
import { agentInvite } from './agentui.js';
import { howButton, openAbout } from './about.js';

export function lobbyScreen(el, ctx) {
  el.innerHTML = `
  <div class="lobby">
    <div class="lobby-main">
      <header class="lobby-head">
        <span class="eyebrow lb-eye"></span>
        <h1 class="lobby-title"></h1>
        <div class="kind-slot"></div>
        <p class="lobby-sub"></p>
      </header>
      <div class="lb-cards"></div>
      <div class="lobby-bar pr-bar"></div>
    </div>
    <aside class="lobby-side">
      <section class="card invite" hidden></section>
      <section class="card who">
        <h3>Im Raum <span class="who-cnt"></span></h3>
        <ul class="who-list"></ul>
        <p class="who-empty" hidden>Noch leer hier. Die anderen holen sicher noch Kaffee.</p>
      </section>
    </aside>
  </div>`;

  const q = (s) => el.querySelector(s);
  const sig = {};
  const who = whoRenderer(q, (p, v) => (p.voted && !v.revealed ? `<span class="tag ok">${icon('check')} gewählt</span>` : ''));
  const invite = inviteRenderer(q, ctx);

  el.addEventListener('click', async (e) => {
    const b = e.target.closest('button');
    if (!b) return;
    const v = ctx.view();
    if (b.dataset.vote && !v.isMod && !v.revealed) {
      ctx.send({ t: 'vote', f: b.dataset.vote });
      if (v.votes.mine !== b.dataset.vote) b.classList.add('chosen', 'tap');
    }
    else if (b.dataset.how) openAbout(b.dataset.how);
    else if (b.dataset.start) ctx.send({ t: 'start', f: b.dataset.start });
    else if (b.hasAttribute('data-reveal')) ctx.send({ t: 'reveal' });
    else if (b.hasAttribute('data-revote')) ctx.send({ t: 'revote' });
    else if (b.dataset.method !== undefined) { const f = b.dataset.method || null; if (idsOf(v.kind).length > 1 && f !== fixedPick(v) && dropVotes(v)) ctx.send(pickMsg(f)); }
    else if (b.dataset.roomKind && b.dataset.roomKind !== v.kind && dropVotes(v)) ctx.send({ t: 'kind', k: b.dataset.roomKind });
  });

  /** Ein Wechsel verwirft Stimmen. Erst fragen, wenn es welche gibt. */
  const dropVotes = (v) => !v.votes.count || confirm(`${v.votes.count === 1 ? 'Eine Person hat' : `${v.votes.count} Leute haben`} schon abgestimmt. Wechseln und die Stimmen verwerfen?`);

  function cards(v, prev) {
    const tally = v.votes.tally, ids = idsOf(v.kind), fixed = fixedPick(v), solo = !!fixed;
    let winners = [];
    let total = 0;
    if (tally) {
      const max = Math.max(...ids.map((id) => tally[id].length));
      winners = max > 0 ? ids.filter((id) => tally[id].length === max) : [];
      total = ids.reduce((a, id) => a + tally[id].length, 0);
    }
    const s = JSON.stringify([v.kind, v.pick, v.isMod, v.isAi, v.votes.mine, tally]);
    if (s === sig.cards) return;
    sig.cards = s;
    const box = q('.lb-cards'), pickable = v.isMod && !tally; // Moderation: Karten wie bei den Methoden. Nach dem Aufdecken das Ergebnis.
    const had = box.contains(document.activeElement) ? document.activeElement.dataset.method : undefined;
    box.classList.toggle('mcards', pickable);
    box.classList.toggle('fcards', !pickable);
    if (!sig.intro && prev?.kind === v.kind) { sig.intro = true; setTimeout(() => showChosen(box)); } // aus der Vorbereitung mit Items: dieselben Karten, ohne Auftritt
    if (!sig.intro) { sig.intro = true; box.classList.add('intro'); setTimeout(() => box.classList.remove('intro'), 1200); }
    box.classList.toggle('revealed', !!tally);
    box.classList.toggle('flip', !!tally && !prev?.votes?.tally);
    box.classList.toggle('solo', solo && !pickable);
    if (pickable) {
      box.innerHTML = methodCards(ids, { on: fixed, off: (id) => !!v.practice && id !== fixed, team: ids.length > 1 && !estKind(v.kind), soon: v.practice ? [] : kindOf(v.kind).soon });
      if (had !== undefined) box.querySelector(`[data-method="${had}"]`)?.focus({ preventScroll: true });
      return;
    }
    box.innerHTML = (solo ? [fixed] : ids).map((id, i) => {
      const f = FORMATS[id];
      const mine = v.votes.mine === id;
      const n = tally ? tally[id].length : 0;
      const win = winners.length === 1 && winners[0] === id;
      const tie = winners.length > 1 && winners.includes(id);
      const inner = `
        <span class="fc-top">${levelDots(f)}<span class="fc-min">≈ ${f.minutes} min</span></span>
        <span class="fc-art">${f.art}</span>
        <span class="fc-name">${cardName(f.name)}</span>
        <span class="fc-tag">${esc(f.tagline)}</span>
        ${tally ? `<span class="fc-res">
            <span class="fc-num"><b>${n}</b> ${n === 1 ? 'Stimme' : 'Stimmen'}${win ? ' <em>Favorit</em>' : tie ? ' <em>Gleichstand</em>' : ''}</span>
            <span class="fc-bar"><i style="--w:${total ? Math.round((n / total) * 100) : 0}%"></i></span>
          </span>` : ''}
        ${mine ? `<span class="fc-badge">${icon('check')} Deine Wahl</span>` : ''}`;
      const cls = `fcard${mine ? ' chosen' : ''}${win ? ' win' : ''}`;
      if (!v.isMod && solo) return `<div class="${cls}" style="--i:${i}">${inner}</div>`;
      if (!v.isMod) {
        return `<button class="${cls}" style="--i:${i}" data-vote="${id}" ${tally || v.isAi ? 'disabled' : ''} aria-pressed="${mine}">${inner}</button>`;
      }
      const primary = win || (winners.length !== 1 && i === 0);
      return `<div class="${cls} mod" style="--i:${i}">${inner}
        ${howButton(id)}
        ${(!v.practice || v.practice.flow === id) ? `<button class="btn ${primary ? 'primary' : ''} fc-start" data-start="${id}">Damit starten ${icon('arrow')}</button>` : ''}</div>`;
    }).join('');
  }

  function bar(v) {
    const parts = v.people.filter((p) => p.role === 'part' && p.online);
    const pips = `<span class="pips">${parts.map((p) => `<i class="${p.voted ? 'on' : ''}" title="${esc(p.name)}"></i>`).join('')}</span>`;
    const prog = `<span class="prog">${pips}<span>${v.votes.count} von ${v.votes.of} ${v.votes.of === 1 ? 'hat' : 'haben'} gewählt</span></span>`;
    const fixed = fixedPick(v);
    q('.lobby-bar').classList.toggle('stick', v.isMod);
    let html;
    if (fixed) html = v.isMod
      ? `<span class="bar-msg"><b>${esc(FORMATS[fixed].name)}</b></span><span class="bar-msg">${parts.length ? `${parts.length} ${parts.length === 1 ? 'Person ist' : 'Leute sind'} da.` : 'Noch niemand da. Teile den Code.'}</span><span class="grow"></span>
        <button class="btn primary" data-start="${fixed}">Starten ${icon('arrow')}</button>`
      : `<span class="bar-msg">${icon('clock')} Gleich geht’s los. Die Moderation startet.</span>`;
    else if (v.isMod) {
      const all = v.votes.of > 0 && v.votes.count >= v.votes.of;
      if (v.revealed) html = `<span class="bar-msg">Ihr habt gewählt. Du startest.</span><span class="grow"></span><button class="btn ghost" data-revote>${icon('reset')} Nochmal wählen</button>`;
      else if (!parts.length) html = `<span class="bar-msg muted">Noch niemand da. ${v.practice ? 'Dein Team kommt gleich.' : 'Teile den Code. Oder leg selbst ein Format fest.'}</span>`;
      else html = `${prog}<span class="grow"></span>${all ? '' : '<button class="btn ghost" data-reveal>Trotzdem aufdecken</button>'}
        <button class="btn primary" data-reveal ${all ? '' : 'disabled'}>${all ? `Ergebnis zeigen ${icon('arrow')}` : `Warte auf ${v.votes.of - v.votes.count} …`}</button>`;
    } else if (v.revealed) {
      html = `<span class="bar-msg">${icon('clock')} Ergebnis ist da. Die Moderation startet gleich.</span>`;
    } else if (v.votes.mine) {
      html = `${prog}<span class="grow"></span><span class="bar-msg ok">${icon('check')} Gewählt. Geheim, bis alle so weit sind.</span>`;
    } else {
      html = `${prog}<span class="grow"></span><span class="bar-msg">Deine Wahl sieht niemand – bis alle gewählt haben.</span>`;
    }
    if (html !== sig.bar) { sig.bar = html; q('.lobby-bar').innerHTML = html; }
  }

  return {
    update(v, prev) {
      const sw = v.isMod && !v.practice; // Die Moderation sieht die Rubrik im Umschalter, alle anderen lesen sie hier
      q('.lb-eye').textContent = sw ? 'Vorbereitung' : `Lobby · ${kindOf(v.kind).lobby || kindOf(v.kind).name}`;
      q('.lobby-title').textContent = v.title;
      q('.lobby-sub').textContent = fixedPick(v) ? (v.practice ? 'Dein Team kommt dazu. Dann los.' : v.isMod ? `${estKind(v.kind) ? 'Methode wählen, Code teilen' : idsOf(v.kind).length > 1 ? 'Format wählen, Code teilen' : 'Teile den Code'}. Dann los.` : 'Schön, dass du da bist.') : v.isMod
        ? (v.revealed ? 'Das Team hat gewählt. Du entscheidest.' : v.practice ? 'Das Team wählt ein Format.' : 'Format wählen, Code teilen. Dann los.')
        : v.isAi ? 'Das Team wählt ein Format.' : (v.revealed ? 'Das Ergebnis ist da.' : 'Welches Format heute? Wähl eine Karte.');
      cards(v, prev);
      bar(v);
      who(v);
      invite(v);
      const ks = sw ? kindSwitch(v.kind) : '';
      if (sig.ks !== ks) { sig.ks = ks; q('.kind-slot').innerHTML = ks; }
    },
  };
}

/* ---------- Teile, die auch die Vorbereitung beim Schätzen nutzt ---------- */

/** Karte gewählt: Formate laufen auf dem Board (pick), Methoden mit Items (e:cfg). Danach wechselt die Ansicht von selbst. */
export const pickMsg = (id) => (!id || FORMATS[id] ? { t: 'pick', f: id } : { t: 'e:cfg', method: id });

/** Die Ansicht wurde beim Wählen getauscht: Die gewählte Karte behält Fokus und bleibt im Blick. */
export function showChosen(box) {
  const c = box.querySelector('.mcard.chosen');
  c?.focus({ preventScroll: true });
  c?.scrollIntoView({ block: 'center' });
}

/** Umschalter zwischen den Rubriken (nur Moderation, nur in der Lobby). */
export const kindSwitch = (kind) => `<div class="seg kind-sw" role="group" aria-label="Was machen wir?">${KIND_ORDER.map((id) =>
  `<button data-room-kind="${id}" class="${id === kind ? 'on' : ''}" aria-pressed="${id === kind}">${icon(KINDS[id].icon)}<span class="ks-name">${KINDS[id].name}</span><span class="ks-sub">${esc(KINDS[id].claim)}</span></button>`).join('')}</div>`;

/** Name auf einer schmalen Karte: darf nach dem Bindestrich umbrechen. Safari tut das vor Umlauten nicht von selbst. */
const cardName = (s) => esc(s).replaceAll('-', '-<wbr>');

/** Karten zum Auswählen (nur Moderation), gleich für alle Rubriken. team: dazu „Team wählt selbst“, on = null heißt: das ist gewählt. soon: Namen, die noch folgen. */
export function methodCards(ids, { on, off = () => false, team = false, soon = [] }) {
  const card = (id, m, top, i) => {
    const sel = (on || '') === id, no = id && off(id);
    return `<div class="mc" style="--i:${i}"><button class="fcard mcard${sel ? ' chosen' : ''}${no ? ' off' : ''}" data-method="${id}" aria-pressed="${sel}" ${no ? 'disabled title="Nicht im Proberaum"' : ''}>
      <span class="fc-top">${top}</span>
      <span class="fc-art">${m.art}</span>
      <span class="fc-name">${cardName(m.name)}${m.beta || m.fresh ? ` <span class="fc-new">${m.beta ? 'Beta' : 'Neu'}</span>` : ''}${m.also ? `<small>oder ${esc(m.alias)}</small>` : ''}</span>
      <span class="fc-tag">${esc(m.tagline)}</span>
      ${sel ? `<span class="fc-badge">${icon('check')} Gewählt</span>` : ''}
    </button>${id ? howButton(id) : ''}</div>`;
  };
  return (team ? card('', TEAM_PICK, `<span class="lvl">${icon('users')}</span><span class="fc-min">Abstimmung</span>`, 0) : '')
    + ids.map((id, i) => card(id, FLOWS[id], `${levelDots(FLOWS[id])}<span class="fc-min">${FLOWS[id].minutes ? `≈ ${FLOWS[id].minutes} min` : esc(FLOWS[id].scope)}</span>`, i + (team ? 1 : 0))).join('')
    + soon.map((name, k) => `<div class="mc mc-soon" style="--i:${ids.length + k}"><b>${cardName(name)}</b><span>folgt</span></div>`).join('');
}

/** „Im Raum“: Wer ist da? tag(p, v) liefert den Zusatz rechts. */
export function whoRenderer(q, tag = () => '') {
  const known = new Set();
  let sig = '';
  return (v) => {
    const ppl = aiBelow(v.people.filter((p) => p.online || p.role === 'part'));
    const html = ppl.map((p) => `
      <li class="${known.has(p.pid) ? '' : 'pop'}${p.online ? '' : ' off'}${p.from ? ' of' : ''}">
        ${avatar(p)}<span class="nm">${esc(p.name)}${p.pid === v.me ? ' <em>du</em>' : ''}${p.role === 'ai' ? ` ${aiTagBtn(p.pid)}` : ''}${aiRole(p)}</span>
        ${p.role === 'mod' ? '<span class="tag">Moderation</span>' : !p.online ? '<span class="tag">offline</span>' : p.role === 'ai' ? '' : tag(p, v)}${kickBtn(v, p)}
      </li>`).join('');
    if (html !== sig) {
      sig = html;
      q('.who-list').innerHTML = html;
      ppl.forEach((p) => known.add(p.pid));
    }
    const n = ppl.filter((p) => p.role === 'part' && p.online).length;
    q('.who-cnt').textContent = n ? `· ${n}` : '';
    q('.who-empty').hidden = n > 0;
  };
}

/** Einladung mit Code und Link, darunter die eigene KI (nur Moderation). Im Proberaum steht hier stattdessen, was zu probieren ist. */
export function inviteRenderer(q, ctx) {
  let done = false, say = null, ai = null;
  const aiSlot = (v) => { const now = agentInvite(v); if (ai !== now) { ai = now; q('.inv-ai').innerHTML = now; } };
  const box = q('.invite');
  box.addEventListener('click', async (e) => {
    const b = e.target.closest('button');
    if (!b) return;
    if (b.hasAttribute('data-copy-link')) { if (await copyText(ctx.inviteLink)) toast('Link kopiert. Ab in den Chat damit.'); }
    else if (b.hasAttribute('data-copy-code')) { if (await copyText(ctx.view().code)) toast('Code kopiert.'); }
  });
  return (v) => {
    if (!v.isMod) return;
    if (done) return aiSlot(v);
    if (v.practice) {
      const now = v.practice.say + agentInvite(v);
      if (say === now) return;
      say = now;
      box.hidden = false;
      box.innerHTML = `
        <span class="eyebrow">${icon('spark')} Probier mal</span>
        <p class="inv-say" aria-live="polite">${esc(v.practice.say)}</p>
        <p class="inv-valid">${icon('users')}<span>Dein Team ist erfunden. In echt stehen hier Code und Link zum Einladen.</span></p>
        ${agentInvite(v)}`;
      return;
    }
    done = true;
    box.hidden = false;
    box.innerHTML = `
      <span class="eyebrow">Einladung</span>
      <button class="inv-code" data-copy-code title="Code kopieren">${esc(v.code)}</button>
      <p class="inv-hint">Code teilen – oder gleich den Link.</p>
      <button class="btn primary" data-copy-link>${icon('copy')} Link kopieren</button>
      <p class="inv-link">${esc(ctx.inviteLink)}</p>
      <p class="inv-valid">${icon('clock')}<span>Gilt, solange dein Tab offen ist. Nach einer Pause geht es mit demselben Code weiter.</span></p>
      ${ctx.isLocal ? '<p class="inv-note">Nur in diesem Browser: Der Link klappt nur in weiteren Tabs hier.</p>' : ''}
      <div class="inv-ai"></div>`;
    aiSlot(v);
  };
}
