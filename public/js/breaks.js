// Pausen: frühestens nach 45–60 Minuten Arbeit und nur, wenn danach noch ein größerer Teil kommt. Der Fluss geht vor.
//   Feste Abläufe: eigener Schritt (STEP_BREAK) in den steps, nur dort, wo ein Abschnitt endet. Was zusammengehört, bleibt zusammen.
//   Schritte pro Item: Die Dauer hängt an der Zahl der Items. Dort erinnert die Regie, und die Moderation legt die Pause ein (s.rest).

export const BREAK_MIN = 10;
const EVERY = 50, TAIL = 20; // Minuten: so lange am Stück, und so viel muss danach noch übrig sein

const CUE = ['Uhrzeit laut sagen: Wann geht es weiter?', 'Aufstehen, lüften, etwas trinken.', 'Früher zurück? „Weiter“ geht jederzeit.'];
export const STEP_BREAK = (x = {}) => ({ key: 'break', type: 'break', title: 'Pause', min: BREAK_MIN, hint: 'Aufstehen, lüften, etwas trinken.', cue: CUE, ...x });
/** So sieht der Raum aus, solange eine Pause zwischen zwei Items läuft. */
export const REST = STEP_BREAK({ key: 'rest', cue: [CUE[0], CUE[1], 'Früher zurück? „Weitermachen“ geht jederzeit.'] });

/** Dauer und Pausen bei Methoden pro Item: { min, breaks, every, tail }, every und tail in Items. null = feste Dauer oder noch keine Items. */
export function itemPlan(flow, est) {
  const n = est?.items.length;
  if (!n || !flow?.steps.some((s) => s.perItem)) return null;
  const per = (s) => est.timebox || s.min;
  const work = flow.steps.reduce((a, s) => a + (s.perItem ? n * per(s) : s.min), 0);
  const one = per(flow.steps.find((s) => s.perItem)), every = Math.max(1, Math.round(EVERY / one)), tail = Math.max(1, Math.ceil(TAIL / one));
  const breaks = Math.max(0, Math.floor((n - tail) / every));
  return { breaks, min: Math.ceil((work + breaks * BREAK_MIN) / 5) * 5, every, tail };
}
/** Ist zwischen zwei Items jetzt eine Pause dran? Kurz vor Schluss lohnt sie sich nicht mehr. */
export function restDue(flow, est) {
  const plan = itemPlan(flow, est);
  if (!plan?.breaks) return false;
  const done = est.items.filter((i) => i.state !== 'open').length;
  return done - (est.restAt || 0) >= plan.every && est.items.length - done >= plan.tail;
}

/** Räume von vor den Pausen: Schrittnummern zeigen noch auf den Ablauf ohne Pausen. Einmal umrechnen. */
export function addBreaks(s, flow) {
  if (flow) s.stepIdx = Math.min(s.stepIdx, flow.steps.length - 1); // Ablauf ist inzwischen kürzer
  if (s.breaks) return s;
  s.breaks = true;
  if (!flow) return s;
  const at = flow.steps.flatMap((x, i) => (x.type === 'break' ? [] : [i]));
  s.stepIdx = at[s.stepIdx] ?? s.stepIdx;
  for (const e of s.log || []) if (e.k === 'step') e.i = at[e.i] ?? e.i;
  return s;
}
