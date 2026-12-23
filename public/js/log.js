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
  return (s.log || []).map(({ by, name, ...e }) => {
    if (e.k === 'chat' || e.k === 'ai') {
      const p = s.people[by];
      return { ...e, pid: by, by: p?.name || name || '?', mine: by === viewer, ...(p?.role === 'ai' ? { ai: true, ...(p.for ? { for: p.for } : {}) } : {}) };
    }
    return e.k === 'act' && by ? { ...e, mine: by === viewer, ...signed(s, by) } : e;
  });
}
