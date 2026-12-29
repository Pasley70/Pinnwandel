// Welcher Stand von Pinnwandel läuft in diesem Tab, und passt er zu dem am anderen Ende?
// Ein Tab behält den Stand, mit dem er geladen wurde. Wird inzwischen ein neuer ausgespielt, treffen im Raum zwei Stände
// aufeinander. Beim Beitritt nennen beide Seiten ihren (v in join und welcome). Sind sie verschieden, gibt es einen Hinweis,
// aber keine Sperre: Meist geht es trotzdem. Wer neu laden muss, zeigt die config.json auf dem Server.

import { BUILD } from './config.js';

const text = (v) => (typeof v === 'string' ? v.slice(0, 60) : '');

/** Stand dieses Tabs, zum Beispiel „v1.2.3“. Leer, wenn niemand ihn kennt (keine config.json, gebaut ohne Git). */
export const STAND = BUILD.version === 'ohne-git' ? '' : text(BUILD.version);

/**
 * Verschiedene Stände? theirs: v aus der Nachricht.
 * Fehlt es ganz, ist die Seite älter als dieser Abgleich. Ist eine Angabe leer, weiß es niemand: Dann kein Hinweis.
 */
export const differs = (theirs, mine) => (theirs === undefined ? true : !!text(theirs) && !!mine && text(theirs) !== mine);

/** Liegt auf dem Server ein anderer Stand als in diesem Tab? true, false oder null (nicht zu klären). */
export async function outdated(mine) {
  try {
    const r = await fetch('config.json', { cache: 'no-store', signal: AbortSignal.timeout(5000) });
    const now = r.ok ? text((await r.json())?.build?.version) : '';
    return now && mine ? now !== mine : null;
  } catch { return null; }
}
