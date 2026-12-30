// Music made of numbers, for the tests of Sources/music.js: real waveforms of kicks, bass and hats,
// through the transform and the three bands of the app. No recording is needed, and nothing is random.
export const RATE = 44100;
const N = 2048, TAU = Math.PI * 2;
const windowed = Float64Array.from({ length: N }, (_, i) => .42 - .5 * Math.cos(TAU * i / N) + .08 * Math.cos(2 * TAU * i / N));
const seeded = (a) => () => { a = a + 0x6d2b79f5 >>> 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 2147483648 - 1; };

function transform(re, im) {
  for (let i = 1, j = 0; i < N; i++) { let bit = N >> 1; for (; j & bit; bit >>= 1) j ^= bit; j ^= bit; if (i < j) { [re[i], re[j]] = [re[j], re[i]]; [im[i], im[j]] = [im[j], im[i]]; } }
  for (let len = 2; len <= N; len <<= 1) {
    const a = -TAU / len, wr = Math.cos(a), wi = Math.sin(a);
    for (let i = 0; i < N; i += len) { let cr = 1, ci = 0; for (let k = 0; k < len / 2; k++) { const p = i + k, q = p + len / 2, xr = re[q] * cr - im[q] * ci, xi = re[q] * ci + im[q] * cr; re[q] = re[p] - xr; im[q] = im[p] - xi; re[p] += xr; im[p] += xi; const nr = cr * wr - ci * wi; ci = cr * wi + ci * wr; cr = nr; } }
  }
}
/** The levels at a moment, as fft() in live.js and the Mac app take them: the loudest line of each band, in dB, and the highest sample. */
export function levelsAt(wave, second) {
  const end = Math.round(second * RATE), re = new Float64Array(N), im = new Float64Array(N); let amp = 0;
  for (let i = 0; i < N; i++) { const v = wave[end - N + i] ?? 0; re[i] = v * windowed[i]; amp = Math.max(amp, Math.abs(v)); }
  transform(re, im);
  const db = [[35, 160], [160, 2200], [2200, 12000]].map(([lo, hi]) => { let m = 0; for (let i = Math.ceil(lo * N / RATE); i < hi * N / RATE; i++) m = Math.max(m, re[i] * re[i] + im[i] * im[i]); return m > 0 ? Math.max(-100, 10 * Math.log10(m) - 20 * Math.log10(N)) : -100; });
  return { db, amp };
}

/**
 * A piece of music. parts: [{ beats, bpm?, kick?, tail?, bass?, hats?, pad?, acid?, build?, clip?, every? }, ...]
 *   kick   level, 0 for none; tail: how long it rings, seconds; every: only every so many beats; skip: beats of this part without one
 *   bass   "rolling" (three sixteenths between the kicks), "sixteenths" (all four), "offbeat", "drone", "syncopated"; bassLevel
 *   hats   level of hats on the offbeat and quieter sixteenths; pad, acid: levels; build: a roll that gets denser and brighter
 *   snare  level of a snare on every other beat, on all with roll
 *   clip   how hard the sum is driven into its limit: loud, compressed music
 * Returns { wave, kicks: [seconds], marks: [[second, part index]], seconds }.
 */
export function music(parts, { bpm = 150, clip = 1, seed = 1 } = {}) {
  const total = parts.reduce((s, p) => s + p.beats * 60 / (p.bpm ?? bpm), 0), wave = new Float32Array(Math.ceil((total + .5) * RATE)), rnd = seeded(seed), kicks = [], marks = [];
  const add = (at, seconds, f) => { const a = Math.round(at * RATE), n = Math.round(seconds * RATE); for (let i = 0; i < n && a + i < wave.length; i++) if (a + i >= 0) wave[a + i] += f(i / RATE); };
  const kick = (at, level, tail) => { let ph = 0; add(at, tail * 4, (t) => { ph += TAU * (48 + 190 * Math.exp(-t / .018)) / RATE; return level * (Math.sin(ph) * Math.exp(-t / tail) + .35 * rnd() * Math.exp(-t / .004)) * Math.min(1, t / .001); }); };
  // A saw, softened, that opens and closes like a note of psytrance.
  const note = (at, len, level, hz, bright = 6) => add(at, len, (t) => { let v = 0; for (let h = 1; h <= bright; h++) v += Math.sin(TAU * hz * h * t) / h; return level * .6 * v * Math.min(1, t / .003) * Math.exp(-t / (len * .7)) * Math.min(1, (len - t) / .005); });
  const noise = (at, len, level) => { let old = 0; add(at, len * 3, (t) => { const v = rnd(), high = v - old; old = v; return level * .5 * high * Math.exp(-t / len); }); };
  let at = .3;
  parts.forEach((p, index) => {
    const b = 60 / (p.bpm ?? bpm), low = p.bassLevel ?? .5, line = [55, 55, 65.4, 55, 49, 55, 73.4, 65.4]; marks.push([at, index]);
    for (let i = 0; i < p.beats; i++) {
      const t = at + i * b, hz = line[i % 8];
      if (p.kick && !(p.skip ?? []).includes(i) && i % (p.every ?? 1) === 0) { kick(t, p.kick, p.tail ?? .1); kicks.push(t); }
      const s = b / 4;
      if (p.bass === "rolling") for (const k of [1, 2, 3]) note(t + k * s, s * .92, low, hz);
      if (p.bass === "sixteenths") for (const k of [0, 1, 2, 3]) note(t + k * s, s * .92, low, hz);
      if (p.bass === "offbeat") note(t + 2 * s, s * 1.7, low, hz);
      if (p.bass === "syncopated") for (const k of i % 2 ? [1, 3] : [0, 3]) note(t + k * s, s * 1.2, low, hz);
      if (p.hats) { noise(t + 2 * s, .03, p.hats); for (const k of [1, 3]) noise(t + k * s, .012, p.hats * .4); if (i % 2) noise(t, .05, p.hats * .9); }
      // A snare: a body in the mids and noise above it, on every other beat, or on all of them.
      if (p.snare && (p.roll || i % 2)) { add(t, .3, (x) => p.snare * .7 * Math.sin(TAU * 190 * x) * Math.exp(-x / .05)); noise(t, .07, p.snare); }
      if (p.acid) for (const k of [0, 1, 2, 3]) note(t + k * s, s * .8, p.acid, 220 * [1, 1.5, 1, 1.19][(i * 3 + k) % 4], 9);
      if (p.build) { const u = i / p.beats, n = u < .5 ? 2 : u < .8 ? 4 : 8; for (let k = 0; k < n; k++) noise(t + k * b / n, .02 + .02 * u, p.build * (.15 + .85 * u)); }
    }
    const len = p.beats * b;
    if (p.bass === "drone") add(at, len, (t) => low * .6 * Math.sin(TAU * 52 * t) * Math.min(1, t / .1) * Math.min(1, (len - t) / .02));
    if (p.pad) add(at, len, (t) => p.pad * .25 * (Math.sin(TAU * 220 * t) + Math.sin(TAU * 277 * t + Math.sin(t)) + .5 * Math.sin(TAU * 660 * t)) * Math.min(1, t / .2) * Math.min(1, (len - t) / .05));
    at += len;
  });
  for (let i = 0; i < wave.length; i++) wave[i] = Math.tanh(clip * wave[i]) * .8;
  return { wave, kicks, marks, seconds: at };
}
/** The measurements of a piece: at so many a second, or at the given moments. */
export function measure({ wave, seconds }, { rate = 60, times } = {}) {
  times ??= Array.from({ length: Math.floor(seconds * rate) }, (_, i) => (i + 1) / rate);
  return times.map((at) => ({ at, ...levelsAt(wave, at) }));
}
