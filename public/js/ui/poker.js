// Planning Poker (und Reife-Check ohne Karten): links die Item-Liste, in der Mitte das Item,
// darunter der Tisch mit den verdeckten Karten, unten die eigene Hand.

import { icon } from '../formats.js';
import { esc, avatar, field } from '../util.js';
import { METHODS, deckOf, pokerStats, VERDICT, EXTRAS } from '../estimate.js';
import { itemPanel, itemById, keyTag, matBadge, STATE_LABEL, specialHints, short } from './estparts.js';
import { toast, confetti } from './common.js';

export function pokerScreen(el, ctx) {
  el.innerHTML = `
  <main class="pk">
    <aside class="panel pk-queue">
      <div class="panel-head"><h2>Items</h2><span class="muted pk-prog"></span></div>
      <ol class="pk-list"></ol>
      <form class="pk-add" autocomplete="off" hidden><input ${field('title')} maxlength="200" placeholder="+ Item hinzufügen"></form>
    </aside>
    <section class="pk-main">
      <div class="pk-scroll">
        <div class="pk-top"><span class="eyebrow pk-step"></span><span class="pk-round"></span><span class="grow"></span><label class="pk-watch" hidden><input type="checkbox"> Ich schätze nicht mit</label></div>
        <article class="card pk-item"></article>
        <div class="pk-empty" hidden></div>
        <section class="pk-table"></section>
        <div class="pk-mod"></div>
      </div>
      <div class="deck" role="radiogroup" aria-label="Deine Karte"></div>
    </section>
  </main>`;

  const q = (s) => el.querySelector(s);
  const panel = itemPanel(ctx, { canDor: (v) => v.isMod || v.phase === 'retro' });
  q('.pk-item').appendChild(panel.el);
  const sig = {};
  let v = null, step = null, lastCur = null, lastRevealed = false, pendingVote, pendingSeq = 0;

  el.addEventListener('click', (e) => {
    const b = e.target.closest('button');
    if (!b || !v) return;
    if (b.dataset.card !== undefined) {
      const val = b.dataset.card;
      const next = (pendingVote !== undefined ? pendingVote : v.est.voting.mine) === val ? null : val;
      pendingVote = next; pendingSeq = ctx.send({ t: 'e:vote', v: next });
      renderDeck();
    } else if (b.dataset.pick && v.isMod) ctx.send({ t: 'e:pick', id: b.dataset.pick });
    else if (b.dataset.pk) mod(b.dataset.pk, b.dataset.v);
  });
  q('.pk-watch input').addEventListener('change', (e) => ctx.send({ t: 'e:watch', v: e.target.checked }));
  q('.pk-add').addEventListener('submit', (e) => {
    e.preventDefault();
    const t = e.target.title.value.trim();
    if (!t) return;
    ctx.send({ t: 'e:add', items: [{ title: t }] });
    e.target.reset();
  });

  function mod(cmd, val) {
    const cur = v.est.current;
    switch (cmd) {
      case 'reveal': ctx.send({ t: 'e:reveal' }); break;
      case 'revote': ctx.send({ t: 'e:revote' }); break;
      case 'accept': ctx.send({ t: 'e:accept', id: cur, v: val }); toast(step.noVote ? 'Geprüft. Nächstes Item.' : `${val} übernommen.`); break;
      case 'later': ctx.send({ t: 'e:park', id: cur, why: 'later' }); toast('Zurückgestellt. Kommt später wieder.'); break;
      case 'notready': ctx.send({ t: 'e:park', id: cur, why: 'notready' }); toast('Als „nicht bereit“ markiert.'); break;
      case 'reopen': ctx.send({ t: 'e:reopen', id: val }); break;
      default: break;
    }
  }

  function renderQueue() {
    const e = v.est;
    const html = e.items.map((it) => {
      const now = it.id === e.current;
      const right = it.state === 'done' && it.est ? `<b class="q-est">${esc(it.est)}</b>`
        : it.state === 'done' ? `<span class="q-st ok">${icon('check')}</span>`
        : it.state !== 'open' ? `<span class="q-st ${it.state}">${STATE_LABEL[it.state]}</span>` : '';
      const inner = `<span class="q-k">${keyTag(it) || '<span class="ikey">–</span>'}${matBadge(it, e.dor, true)}</span><span class="q-t">${esc(short(it.title, 90))}</span>${right}`;
      return `<li class="q-item st-${it.state}${now ? ' now' : ''}">${v.isMod
        ? `<button data-pick="${it.id}" title="${now ? 'Ist gerade dran' : 'Dieses Item jetzt schätzen'}">${inner}</button>${it.state !== 'open' ? `<button class="q-re" data-pk="reopen" data-v="${it.id}" title="Wieder öffnen" aria-label="Wieder öffnen">${icon('reset')}</button>` : ''}`
        : `<span class="q-ro">${inner}</span>`}</li>`;
    }).join('') || '<li class="empty">Noch keine Items.</li>';
    if (sig.q !== html) {
      sig.q = html;
      const list = q('.pk-list');
      list.innerHTML = html;
      list.querySelector('.now')?.scrollIntoView({ block: 'nearest' });
    }
    // Zurückgestellte zählen nicht als erledigt – sie kommen noch einmal dran.
    const done = e.items.filter((i) => i.state === 'done').length;
    q('.pk-prog').textContent = `${done}/${e.items.length}`;
    q('.pk-add').hidden = !v.isMod;
  }

  function renderTable(it) {
    const e = v.est, vt = e.voting;
    if (step.noVote || !it) { q('.pk-table').innerHTML = ''; sig.t = ''; return; }
    const stats = e.revealed ? pokerStats(vt.cards || [], e) : null;
    const outl = new Set(stats?.outliers || []);
    const seats = vt.seats.map((p, i) => {
      const face = e.revealed && e.named && p.v != null;
      const cls = `seat${p.voted ? ' voted' : ''}${face ? ' face' : ''}${face && outl.has(p.v) ? ' out' : ''}`;
      return `<div class="${cls}" style="--i:${i}">
        <div class="pcard">${face ? `<span>${esc(p.v)}</span>` : p.voted ? '<span class="back"></span>' : ''}</div>
        ${avatar(p, 'sm')}<span class="seat-n">${esc(p.pid === v.me ? 'du' : p.name)}</span>
        ${face && outl.has(p.v) ? '<span class="seat-tag">erklärt</span>' : ''}</div>`;
    }).join('') || '<p class="muted">Niemand schätzt gerade mit. Leute einladen – oder „Moderation schätzt mit“ in der Vorbereitung.</p>';
    const anon = e.revealed && !e.named ? `<div class="anon-cards">${(vt.cards || []).map((c, i) => `<div class="pcard face${outl.has(c) ? ' out' : ''}" style="--i:${i}"><span>${esc(c)}</span></div>`).join('')}</div>` : '';
    let res = '';
    if (stats) {
      const vd = VERDICT[stats.verdict];
      const dist = Object.entries(stats.count).map(([k, c]) => `<span class="dist-b" title="${c}× ${esc(k)}"><b>${c}×</b><i style="--h:${Math.round((c / Math.max(...Object.values(stats.count))) * 100)}%"></i><em>${esc(k)}</em></span>`).join('');
      res = `<div class="pk-res v-${stats.verdict}">
        <div class="pkr-main"><span class="pkr-t">${esc(vd.t)}</span>${stats.n ? `<span class="pkr-range">${stats.lo === stats.hi ? esc(stats.lo) : `${esc(stats.lo)} – ${esc(stats.hi)}`}</span>` : ''}
          ${stats.suggest ? `<span class="pkr-sug">Vorschlag <b>${esc(stats.suggest)}</b></span>` : ''}</div>
        <p class="pkr-s">${esc(vd.s)}</p>
        ${dist ? `<div class="dist">${dist}</div>` : ''}
        ${specialHints(stats).map((h) => `<p class="pkr-x">${h}</p>`).join('')}
      </div>`;
    }
    const html = `<div class="seats">${seats}</div>${anon}${res}`;
    if (sig.t !== html) {
      sig.t = html;
      const t = q('.pk-table');
      t.innerHTML = html;
      t.classList.toggle('revealed', e.revealed);
      t.classList.toggle('flip', e.revealed && !lastRevealed);
    }
    if (e.revealed && !lastRevealed && stats?.verdict === 'same' && stats.n > 1) setTimeout(() => confetti(q('.pk-res')), 350);
  }

  function renderMod(it) {
    const e = v.est, vt = e.voting;
    let html = '';
    if (!it) html = '';
    else if (!v.isMod) {
      html = step.noVote ? '<p class="pk-say">Gemeinsam die Kriterien durchgehen. Abhaken darf jede:r.</p>'
        : e.revealed ? '<p class="pk-say">Aufgedeckt. Wer weit weg liegt, erzählt zuerst.</p>'
        : !vt.canVote ? `<p class="pk-say">${icon('eye')} Du schaust zu.</p>`
        : vt.mine ? `<p class="pk-say ok">${icon('check')} Gewählt. Geheim, bis die Moderation aufdeckt.</p>`
        : '<p class="pk-say">Wähl unten eine Karte. Niemand sieht sie vor dem Aufdecken.</p>';
    } else if (step.noVote) {
      html = `<div class="pk-bar">
        <button class="btn primary" data-pk="accept">${icon('check')} Geprüft, weiter</button>
        <button class="btn" data-pk="notready">${icon('flag')} Nicht bereit</button>
        <button class="btn ghost" data-pk="later">Später</button></div>`;
    } else if (!e.revealed) {
      const all = vt.of > 0 && vt.count >= vt.of;
      html = `<div class="pk-bar">
        <button class="btn primary big${all ? ' pulse' : ''}" data-pk="reveal" ${vt.count ? '' : 'disabled'}>${icon('cards')} ${all ? 'Alle haben gewählt – aufdecken' : `Aufdecken · ${vt.count}/${vt.of}`}</button>
        <span class="grow"></span>
        <button class="btn ghost" data-pk="notready" title="Item erfüllt die DoR nicht">${icon('flag')} Nicht bereit</button>
        <button class="btn ghost" data-pk="later">${icon('skip')} Später</button></div>`;
    } else {
      const st = pokerStats(vt.cards || [], e);
      const deck = deckOf(e).filter((x) => x !== '☕' && x !== '?');
      const more = e.items.some((i) => i.state === 'open' && i.id !== e.current); // Der Klick springt gleich weiter
      html = `<div class="pk-bar col">
        <div class="pk-accept"><span class="pa-l line">${more ? 'Übernehmen und nächstes Item schätzen:' : 'Übernehmen:'}</span>${deck.map((x) => `<button class="vchip${x === st.suggest ? ' propose' : ''}" data-pk="accept" data-v="${esc(x)}" title="${x === st.suggest ? 'Vorschlag: ' : ''}${x === '∞' ? 'Zu groß – als „∞“ festhalten' : `${esc(x)} übernehmen`}">${esc(x)}</button>`).join('')}</div>
        <div class="pk-bar">
          <button class="btn" data-pk="revote">${icon('reset')} Runde wiederholen</button>
          ${e.round >= 3 ? '<span class="pk-warn">Runde 3: Höheren Wert nehmen oder zurückstellen.</span>' : ''}
          <span class="grow"></span>
          <button class="btn ghost" data-pk="notready">${icon('flag')} Nicht bereit</button>
          <button class="btn ghost" data-pk="later">${icon('skip')} Später</button></div></div>`;
    }
    if (sig.m !== html) { sig.m = html; q('.pk-mod').innerHTML = html; }
  }

  function renderDeck() {
    const e = v.est, vt = e.voting;
    const show = !step.noVote && !!e.current && vt.canVote && !e.revealed;
    const d = q('.deck');
    d.hidden = !show;
    if (!show) { sig.d = ''; return; }
    if (pendingVote !== undefined && v.ack >= pendingSeq) pendingVote = undefined;
    const mine = pendingVote !== undefined ? pendingVote : vt.mine;
    const cards = deckOf(e);
    // Hand nur neu bauen, wenn sich das Blatt ändert – sonst fliegen die Karten bei jeder Wahl neu herein.
    const key = cards.join('|');
    if (sig.d !== key) {
      sig.d = key;
      d.innerHTML = cards.map((x, i) => {
        const ex = Object.values(EXTRAS).find((y) => y.v === x);
        return `<button class="hcard${ex ? ' extra' : ''}" style="--i:${i}" data-card="${esc(x)}" role="radio" aria-checked="false" title="${ex ? esc(ex.long) : esc(x)}">${x === '☕' ? icon('coffee') : `<span>${esc(x)}</span>`}</button>`;
      }).join('');
    }
    d.querySelectorAll('.hcard').forEach((b) => {
      const on = b.dataset.card === mine;
      b.classList.toggle('on', on);
      b.setAttribute('aria-checked', String(on));
    });
  }

  return {
    update(nv) {
      v = nv;
      step = METHODS[v.formatId].steps[v.stepIdx];
      const e = v.est;
      const it = itemById(v, e.current);
      if (e.current !== lastCur) { pendingVote = undefined; q('.pk-scroll').scrollTop = 0; }
      const n = e.items.length, idx = it ? e.items.indexOf(it) + 1 : 0;
      q('.pk-step').textContent = `${v.stepIdx + 1}/${METHODS[v.formatId].steps.length} · ${step.title}${it ? ` · Item ${idx}/${n}` : ''}`;
      q('.pk-round').textContent = it && !step.noVote ? `Runde ${e.round}` : '';
      q('.pk-round').hidden = !(it && !step.noVote);
      const w = q('.pk-watch');
      w.hidden = v.isMod || step.noVote;
      const me = v.people.find((p) => p.pid === v.me);
      w.querySelector('input').checked = !!me?.watch;

      q('.pk-item').hidden = !it;
      const empty = q('.pk-empty');
      empty.hidden = !!it;
      if (!it) {
        const left = e.items.filter((i) => i.state === 'open').length;
        const msg = !e.items.length ? `<h2>Noch keine Items.</h2><p>${v.isMod ? 'Links unten eins hinzufügen.' : 'Die Moderation fügt gleich welche hinzu.'}</p>`
          : !left ? (() => {
            const back = e.items.filter((i) => i.state !== 'done').length;
            const h = back ? `Alles durch – ${back} zurückgestellt.` : step.noVote ? 'Alles geprüft.' : 'Alles geschätzt.';
            const p = !v.isMod ? 'Gleich geht’s zum Abschluss.'
              : back ? `Zurückgestellte links mit ${icon('reset')} wieder öffnen – oder weiter zum Abschluss. Sie landen dort als offen.` : 'Weiter zum Abschluss.';
            return `<h2>${h}</h2><p>${p}</p>`;
          })()
          : `<h2>Kurze Pause.</h2><p>${v.isMod ? 'Links ein Item wählen.' : 'Die Moderation wählt das nächste Item.'}</p>`;
        if (sig.empty !== msg) { sig.empty = msg; empty.innerHTML = msg; }
      }
      // Reife-Check: Reiter „Reife“ zuerst. Poker: erst die Beschreibung.
      if (it && it.id !== panel.id) { panel.update(it, v); panel.setTab(step.noVote ? 'dor' : 'text'); }
      else panel.update(it, v);

      renderQueue();
      renderTable(it);
      renderMod(it);
      renderDeck();
      lastCur = e.current;
      lastRevealed = e.revealed;
    },
  };
}
