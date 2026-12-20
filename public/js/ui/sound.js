// Timer-Ton wie bei einer Eieruhr: In den letzten 5 Sekunden tickt es, langsam lauter, dann klingelt es.
// Alles wird im Browser erzeugt (Web Audio), ohne Tondateien.
// Ticken und Klingeln liegen schon beim Start des Timers auf der Audio-Uhr. So kommen sie pünktlich,
// auch wenn der Tab im Hintergrund liegt und der Browser seine Timer bremst.
// Browser spielen Töne erst nach einem Klick oder Tastendruck ab: unlock() bei so einem Ereignis aufrufen.

const TICKS = 5;      // so viele Sekunden vor dem Ende beginnt das Ticken
const DRIFT = 0.25;   // Sekunden: weicht die Audio-Uhr mehr ab, wird neu gelegt (solange es noch nicht tickt)

let ctx = null;
let plan = null;      // { key, bus, end } – was gerade auf der Audio-Uhr liegt
let lastRing = -1e9;  // Audio-Zeit des zuletzt gelegten Klingelns

function audio() {
  if (ctx) return ctx;
  const AC = globalThis.AudioContext || globalThis.webkitAudioContext;
  if (!AC) return null;
  try { ctx = new AC(); } catch { ctx = null; }
  return ctx;
}

const ready = () => ctx?.state === 'running';

/** Bei einem Klick oder Tastendruck aufrufen: Erst dann darf der Browser Töne abspielen. */
export function unlock() {
  const c = audio();
  if (c && c.state !== 'running') c.resume().catch(() => {});
}

/** Countdown für einen laufenden Timer legen. key wechselt, sobald sich das Ende verschiebt (Pause, mehr Zeit).
 *  Mehrfach aufrufen ist gewollt: Gleicher key und gleiche Lage = nichts zu tun. */
export function countdown(key, msLeft) {
  if (!ready() || !(msLeft > 0)) { stop(); return; }
  const now = ctx.currentTime;
  const end = now + msLeft / 1000;
  if (plan?.key === key && (Math.abs(plan.end - end) < DRIFT || plan.end - now < TICKS + 0.5)) return;
  stop();
  const bus = ctx.createGain();
  bus.connect(ctx.destination);
  schedule(ctx, bus, end);
  plan = { key, bus, end };
  lastRing = end;
}

/** Alles Gelegte sofort verstummen lassen (Pause, Ton aus, Raum verlassen). */
export function stop() {
  if (!plan) return;
  try { plan.bus.disconnect(); } catch { /* schon getrennt */ }
  if (plan.end > (ctx?.currentTime ?? 0)) lastRing = -1e9; // das gelegte Klingeln kommt nicht mehr
  plan = null;
}

/** Zeit ist um: das Klingeln ausklingen lassen, aber nichts Neues mehr erwarten. */
export function release() { plan = null; }

/** Klingeln jetzt – außer es wurde gerade eben schon eins gelegt (z. B. am Ende des Countdowns). */
export function ringNow() {
  if (!ready() || Math.abs(ctx.currentTime - lastRing) < 2.5) return;
  stop();
  const bus = ctx.createGain();
  bus.connect(ctx.destination);
  ring(ctx, bus, ctx.currentTime + 0.02);
  lastRing = ctx.currentTime;
}

/** Ticken und Klingeln für ein Ende zur Audio-Zeit `end` legen. Nimmt jeden AudioContext,
 *  auch einen OfflineAudioContext (zum Prüfen ohne Lautsprecher). Schon Vergangenes fällt weg. */
export function schedule(c, dest, end) {
  const now = c.currentTime;
  for (let i = TICKS; i >= 1; i--) {
    const at = end - i;
    if (at < now) continue;
    tick(c, dest, at, 0.3 + 0.9 * ((TICKS - i) / (TICKS - 1)) ** 1.5, i % 2 === 0);
  }
  if (end >= now) ring(c, dest, end);
}

let noiseBuf = null;
function noise(c) {
  if (noiseBuf?.sampleRate === c.sampleRate) return noiseBuf;
  const len = Math.round(c.sampleRate * 0.06);
  noiseBuf = c.createBuffer(1, len, c.sampleRate);
  const d = noiseBuf.getChannelData(0);
  for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
  return noiseBuf;
}

// Ein Ticken: kurzes Klicken (gefiltertes Rauschen) plus ein heller, sehr kurzer Ton. Abwechselnd „tick“ und „tack“.
function tick(c, dest, at, vol, tack) {
  const out = c.createGain();
  out.gain.value = vol;
  out.connect(dest);

  const src = c.createBufferSource();
  src.buffer = noise(c);
  const bp = c.createBiquadFilter();
  bp.type = 'bandpass';
  bp.frequency.value = tack ? 2600 : 3400;
  bp.Q.value = 4;
  const g = c.createGain();
  env(g.gain, at, 0.9, 0.045);
  src.connect(bp).connect(g).connect(out);
  src.start(at);
  src.stop(at + 0.06);

  const o = c.createOscillator();
  o.type = 'triangle';
  o.frequency.value = tack ? 1500 : 1900;
  const og = c.createGain();
  env(og.gain, at, 0.22, 0.03);
  o.connect(og).connect(out);
  o.start(at);
  o.stop(at + 0.05);
}

// Klingeln wie bei einer Eieruhr: ein kleiner Glocken-Ton, vom Klöppel schnell hintereinander angeschlagen,
// die Schläge werden schwächer, dann klingt er aus.
function ring(c, dest, at) {
  const amp = c.createGain();
  amp.gain.setValueAtTime(0.0001, at);
  amp.connect(dest);
  const F = 1760;
  const parts = [[1, 1], [2.76, 0.35], [5.4, 0.12]]; // Teiltöne einer Glocke: Verhältnis, Lautstärke
  const STEP = 1 / 17, N = 24;
  const stopAt = at + N * STEP + 1.3;
  for (const [r, v] of parts) {
    const o = c.createOscillator();
    o.type = 'sine';
    o.frequency.value = F * r;
    const g = c.createGain();
    g.gain.value = v;
    o.connect(g).connect(amp);
    o.start(at);
    o.stop(stopAt);
  }
  let t = at;
  for (let i = 0; i < N; i++) {
    const peak = 0.3 * (1 - 0.45 * (i / N));
    amp.gain.setValueAtTime(peak, t);
    amp.gain.exponentialRampToValueAtTime(peak * 0.35, t + STEP * 0.9);
    t += STEP;
  }
  amp.gain.exponentialRampToValueAtTime(0.0001, t + 1.2);
}

// Hüllkurve: fast sofort laut, dann schnell leiser.
function env(p, at, peak, len) {
  p.setValueAtTime(0.0001, at);
  p.exponentialRampToValueAtTime(peak, at + 0.002);
  p.exponentialRampToValueAtTime(0.0001, at + len);
}
