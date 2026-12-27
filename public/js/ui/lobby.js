// Lobby: Wer ist da? Welches Format? Geheime Wahl, gemeinsames Aufdecken.
// Hat die Rubrik nur ein Format, gibt es nichts zu wählen: Die Moderation startet direkt.

import { FORMATS, formatsOf, icon, levelDots } from '../formats.js';
import { KINDS, KIND_ORDER, kindOf } from '../flows.js';
import { esc, avatar, copyText } from '../util.js';
import { toast, aiTagBtn, kickBtn, agentInvite } from './common.js';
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
      <div class="fcards"></div>
      <div class="lobby-bar"></div>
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
    else if (b.dataset.roomKind) ctx.send({ t: 'kind', k: b.dataset.roomKind });
  });

  function cards(v, prev) {
    const tally = v.votes.tally, ids = formatsOf(v.kind), solo = ids.length === 1;
    let winners = [];
    let total = 0;
    if (tally) {
      const max = Math.max(...ids.map((id) => tally[id].length));
      winners = max > 0 ? ids.filter((id) => tally[id].length === max) : [];
      total = ids.reduce((a, id) => a + tally[id].length, 0);
    }
    const s = JSON.stringify([v.kind, v.isMod, v.isAi, v.votes.mine, tally]);
    if (s === sig.cards) return;
    sig.cards = s;
    const box = q('.fcards');
    if (!sig.intro) { sig.intro = true; box.classList.add('intro'); setTimeout(() => box.classList.remove('intro'), 1200); }
    box.classList.toggle('revealed', !!tally);
    box.classList.toggle('flip', !!tally && !prev?.votes?.tally);
    box.classList.toggle('solo', solo);
    box.innerHTML = ids.map((id, i) => {
      const f = FORMATS[id];
      const mine = v.votes.mine === id;
      const n = tally ? tally[id].length : 0;
      const win = winners.length === 1 && winners[0] === id;
      const tie = winners.length > 1 && winners.includes(id);
      const inner = `
        <span class="fc-top">${levelDots(f)}<span class="fc-min">≈ ${f.minutes} min</span></span>
        <span class="fc-art">${f.art}</span>
        <span class="fc-name">${esc(f.name)}</span>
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
        ${(tally || solo) && (!v.practice || v.practice.flow === id) ? `<button class="btn ${primary ? 'primary' : ''} fc-start" data-start="${id}">${solo ? 'Starten' : 'Damit starten'} ${icon('arrow')}</button>` : ''}</div>`;
    }).join('');
  }

  function bar(v) {
    const parts = v.people.filter((p) => p.role === 'part' && p.online);
    const pips = `<span class="pips">${parts.map((p) => `<i class="${p.voted ? 'on' : ''}" title="${esc(p.name)}"></i>`).join('')}</span>`;
    const prog = `<span class="prog">${pips}<span>${v.votes.count} von ${v.votes.of} ${v.votes.of === 1 ? 'hat' : 'haben'} gewählt</span></span>`;
    let html;
    if (formatsOf(v.kind).length === 1) html = v.isMod
      ? `<span class="bar-msg">${parts.length ? `${parts.length} ${parts.length === 1 ? 'Person ist' : 'Leute sind'} da. Starte, wenn alle so weit sind.` : 'Noch niemand da.'}</span>`
      : `<span class="bar-msg">${icon('clock')} Gleich geht’s los. Die Moderation startet.</span>`;
    else if (v.isMod) {
      const all = v.votes.of > 0 && v.votes.count >= v.votes.of;
      if (v.revealed) html = `<span class="bar-msg">Ihr habt gewählt. Du startest.</span><span class="grow"></span><button class="btn ghost" data-revote>${icon('reset')} Nochmal wählen</button>`;
      else if (!parts.length) html = `<span class="bar-msg muted">Noch niemand da. ${v.practice ? 'Dein Team kommt gleich.' : 'Teile den Code.'}</span><span class="grow"></span>${v.practice ? '' : '<button class="btn ghost" data-reveal>Ohne Abstimmung wählen</button>'}`;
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
      q('.lb-eye').textContent = sw ? 'Vorbereitung' : `Lobby · ${kindOf(v.kind).lobby}`;
      q('.lobby-title').textContent = v.title;
      q('.lobby-sub').textContent = formatsOf(v.kind).length === 1 ? (v.practice ? 'Dein Team kommt dazu. Dann los.' : v.isMod ? 'Teile den Code. Dann los.' : 'Schön, dass du da bist.') : v.isMod
        ? (v.revealed ? 'Das Team hat gewählt. Du entscheidest.' : v.practice ? 'Das Team wählt ein Format.' : 'Teile den Code. Das Team wählt ein Format.')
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

/** Umschalter zwischen den Rubriken (nur Moderation, nur in der Lobby). */
export const kindSwitch = (kind) => `<div class="seg kind-sw" role="group" aria-label="Was machen wir?">${KIND_ORDER.map((id) =>
  `<button data-room-kind="${id}" class="${id === kind ? 'on' : ''}" aria-pressed="${id === kind}">${icon(KINDS[id].icon)}<span class="ks-name">${KINDS[id].name}</span><span class="ks-sub">${KINDS[id].sub}</span></button>`).join('')}</div>`;

/** „Im Raum“: Wer ist da? tag(p, v) liefert den Zusatz rechts. */
export function whoRenderer(q, tag = () => '') {
  const known = new Set();
  let sig = '';
  return (v) => {
    const ppl = v.people.filter((p) => p.online || p.role === 'part');
    const html = ppl.map((p) => `
      <li class="${known.has(p.pid) ? '' : 'pop'}${p.online ? '' : ' off'}">
        ${avatar(p)}<span class="nm">${esc(p.name)}${p.pid === v.me ? ' <em>du</em>' : ''}</span>
        ${p.role === 'mod' ? '<span class="tag">Moderation</span>' : !p.online ? '<span class="tag">offline</span>' : p.role === 'ai' ? aiTagBtn(p.pid) : tag(p, v)}${kickBtn(v, p)}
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

/** Einladung mit Code und Link (nur Moderation). Im Proberaum steht hier stattdessen, was zu probieren ist. */
export function inviteRenderer(q, ctx) {
  let done = false, say = null;
  const box = q('.invite');
  box.addEventListener('click', async (e) => {
    const b = e.target.closest('button');
    if (!b) return;
    if (b.hasAttribute('data-copy-link')) { if (await copyText(ctx.inviteLink)) toast('Link kopiert. Ab in den Chat damit.'); }
    else if (b.hasAttribute('data-copy-code')) { if (await copyText(ctx.view().code)) toast('Code kopiert.'); }
  });
  return (v) => {
    if (!v.isMod || done) return;
    if (v.practice) {
      const now = v.practice.say + agentInvite(v, ctx.agentLink);
      if (say === now) return;
      say = now;
      box.hidden = false;
      box.innerHTML = `
        <span class="eyebrow">${icon('spark')} Probier mal</span>
        <p class="inv-say" aria-live="polite">${esc(v.practice.say)}</p>
        <p class="inv-valid">${icon('users')}<span>Dein Team ist erfunden. In echt stehen hier Code und Link zum Einladen.</span></p>
        ${agentInvite(v, ctx.agentLink)}`;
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
      ${ctx.isLocal ? '<p class="inv-note">Nur in diesem Browser: Der Link klappt nur in weiteren Tabs hier.</p>' : ''}`;
  };
}
