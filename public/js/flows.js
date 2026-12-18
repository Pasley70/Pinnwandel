// Ein Raum läuft entweder als Retro (FORMATS) oder als Schätzung (METHODS).
// Beide haben dieselbe Form: Schritte, Regeln, Regie-Stichworte. Die IDs sind verschieden.

import { FORMATS } from './formats.js';
import { METHODS } from './estimate.js';

export const FLOWS = { ...FORMATS, ...METHODS };
export const flowOf = (v) => FLOWS[v?.formatId] || null;
export const stepNow = (v) => (v?.phase === 'retro' ? flowOf(v)?.steps[v.stepIdx] || null : null);
export const isEst = (v) => v?.kind === 'est';
