// Chat und Protokoll eines Raums: eine Liste der Reihe nach.
//   chat   Nachricht einer Person
//   act    kleine Zeile: jemand hat etwas beigetragen (what), mit Verweis auf die Stelle (ref)
//   topic  worum es gerade geht: Item beim Poker und beim Klären, Zettel auf der Bühne
//   ai     eine KI ist dazugekommen
//   step   neuer Schritt, end = beendet
// Einträge halten nur Verweise, keine Kopien von Texten. Die Oberfläche schlägt den Titel in ihrer eigenen Sicht nach:
// Was gelöscht oder noch verdeckt ist, steht darum auch hier nicht. Wie jemand gestimmt hat, kommt nie ins Protokoll.

export const CHAT_MAX = 500;
const LOG_MAX = 400;

/** Reaktionen auf eine Nachricht. Neue Reaktion = ein Eintrag hier. Eine pro Person und Nachricht, mit Namen, nur von Menschen. */
export const CHAT_REACTIONS = [
  { id: 'yes', e: '👍', name: 'Stimme ich zu' },
  { id: 'no', e: '👎', name: 'Sehe ich anders' },
  { id: 'unsure', e: '🤔', name: 'Bin unsicher' },
  { id: 'fun', e: '😂', name: 'Finde ich lustig' },
];

/** Reaktion setzen oder ersetzen, r = null nimmt sie zurück. Der Name steht dabei wie bei der Nachricht: Leute können gehen. */
export function react(s, id, pid, name, r) {
  const e = (s.log || []).find((x) => x.id === id && x.k === 'chat');
  if (!e || (r !== null && !CHAT_REACTIONS.some((x) => x.id === r))) return;
  const rest = (e.rx || []).filter((x) => x.pid !== pid);
  if (r) rest.push({ pid, name, r });
  if (rest.length) e.rx = rest; else delete e.rx;
}
/** Reaktionen für eine Person, je Art: wer, und ob sie selbst dabei ist. */
const projectRx = (s, rx, viewer) => CHAT_REACTIONS.map(({ id }) => ({ id, all: rx.filter((x) => x.r === id) })).filter((g) => g.all.length)
  .map(({ id, all }) => ({ id, by: all.map((x) => s.people[x.pid]?.name || x.name), ...(all.some((x) => x.pid === viewer) ? { mine: true } : {}) }));

/** Eintrag anhängen. Ist die Liste voll, gehen zuerst die kleinen Zeilen, dann erst alte Nachrichten. */
export function addLog(s, e) {
  const log = (s.log ??= []);
  const last = log[log.length - 1];
  // Wer durch Items blättert oder dasselbe Feld nochmal ändert, braucht dafür keine zweite Zeile.
  const same = last && last.k === e.k && (e.k === 'topic' || (e.what === 'brief' && last.what === 'brief' && last.by === e.by && last.ref.item === e.ref.item && last.ref.field === e.ref.field));
  if (same) log.pop();
  s.logTop = (s.logTop || 0) + 1;
  log.push({ id: s.logTop, at: Date.now(), ...e });
  if (log.length > LOG_MAX) {
    const small = log.findIndex((x) => x.k === 'act' || x.k === 'topic');
    log.splice(small >= 0 ? small : Math.max(0, log.findIndex((x) => x.k === 'chat')), 1); // Schritt-Linien bleiben
  }
}

/** Sicht einer Person. */
export function projectLog(s, viewer, signed) {
  return (s.log || []).map(({ by, name, rx, ...e }) => {
    if (e.k === 'chat' || e.k === 'ai') {
      const p = s.people[by];
      return { ...e, pid: by, by: p?.name || name || '?', mine: by === viewer, ...(p?.role === 'ai' ? { ai: true } : {}), ...(rx ? { rx: projectRx(s, rx, viewer) } : {}) };
    }
    return e.k === 'act' && by ? { ...e, mine: by === viewer, ...signed(s, by) } : e;
  });
}
