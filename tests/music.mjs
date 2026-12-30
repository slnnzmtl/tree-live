// Music for the tests of Palm Live, made sample by sample: kicks, a rolling bass, hats, pads, speech and the noise of a room.
export const RATE = 48000;
/** A track of so many seconds, silent. Each instrument adds to it. */
export function track(seconds, seed = 1) {
  const out = new Float32Array(Math.round(seconds * RATE)); let s = seed * 7919;
  const random = () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };
  const each = (from, to, f) => { for (let i = Math.max(0, Math.round(from * RATE)), n = Math.min(out.length, Math.round(to * RATE)), i0 = Math.round(from * RATE); i < n; i++) out[i] += f((i - i0) / RATE); };
  const t = {
    out, random,
    /** The noise of a room: more of it in the bass, as rooms have it. */
    room(level) { let low = 0; for (let i = 0; i < out.length; i++) { low += (random() * 2 - 1 - low) * .02; out[i] += level * (low * 4 + (random() * 2 - 1) * .35); } return t; },
    kick(at, gain = .6) { let ph = 0; each(at, at + .3, (x) => { ph += (48 + 110 * Math.exp(-x * 38)) / RATE; return gain * (Math.sin(2 * Math.PI * ph) * Math.exp(-x * 14) + .25 * (random() * 2 - 1) * Math.exp(-x * 350)) * Math.min(1, x * 900); }); return t; },
    bass(at, gain = .25, f = 55) { each(at, at + .11, (x) => gain * (Math.sin(2 * Math.PI * f * x) + .4 * Math.sin(4 * Math.PI * f * x)) * Math.min(1, x * 300) * Math.min(1, (.11 - x) * 90)); return t; },
    /** A brighter bass, with the harmonics of a saw under a closing filter, as in trance. */
    saw(at, gain = .25, f = 49, long = .09) { each(at, at + long, (x) => { let v = 0; for (let n = 1; n <= 24; n++) v += Math.sin(2 * Math.PI * f * n * x) / n / (1 + (n * f / (180 + 1400 * Math.exp(-x * 40))) ** 4); return gain * v * Math.min(1, x * 500) * Math.min(1, (long - x) * 90); }); return t; },
    hat(at, gain = .12) { let was = 0; each(at, at + .06, (x) => { const n = random() * 2 - 1, v = n - was; was = n; return gain * v * Math.exp(-x * 60); }); return t; },
    pad(from, to, gain = .06) { each(from, to, (x) => gain * Math.min(1, x * 2) * [220, 277, 330, 660, 880].reduce((a, f, i) => a + Math.sin(2 * Math.PI * f * x + i) / (1 + i * .4), 0)); return t; },
    /** Noise that swells, as before a drop. */
    riser(from, to, gain = .3) { let was = 0; each(from, to, (x) => { const n = random() * 2 - 1, v = n - was; was = n; return gain * v * (x / (to - from)) ** 2; }); return t; },
    /** Somebody talking close by: syllables of uneven length with a low voice. */
    speech(from, to, gain = .3) { for (let a = from; a < to;) { const n = .07 + random() * .22, f = 95 + random() * 60, g = gain * (.4 + random() * .6); each(a, Math.min(to, a + n), (x) => g * Math.sin(Math.PI * x / n) * (Math.sin(2 * Math.PI * f * x) + .7 * Math.sin(4 * Math.PI * f * x) + .5 * Math.sin(12 * Math.PI * f * x) + .15 * (random() * 2 - 1))); a += n + random() * random() * .5; } return t; },
    /** Four kicks to the bar with hats between them, from one time to another. Returns the time of the next beat. */
    four(from, to, bpm, { hats = true, rolling = 0, saw = 0, offbeat = 0, kicks = .6 } = {}) { const P = 60 / bpm; let a = from; for (let i = 0; a < to - .02; a = from + ++i * P) { if (kicks) t.kick(a, kicks); if (hats) t.hat(a + P / 2); if (saw) for (const k of [1, 2, 3]) t.saw(a + k * P / 4, saw); if (offbeat) t.bass(a + P / 2, offbeat, 65); if (rolling) for (const k of [1, 2, 3]) t.bass(a + k * P / 4, rolling); } return a; },
  };
  return t;
}
/** Plays a track to the ear, the mood and the director, 60 frames a second, as the page does, or fps of them; stall: at a time the page does nothing for so many seconds. A list of what was at every frame. unplug: from when to when no sound comes. */
export function play(K, samples, { tempo = 120, unplug = [Infinity, Infinity], beat = 0, fps = 60, stall = [Infinity, 0] } = {}) {
  const bank = K.hearBank(RATE), E = K.newEar(), M = K.newMood(), D = K.newDirector(), log = [], hops = bank(samples); let h = 0, b = beat, was = 0;
  for (let n = 1; n / fps <= samples.length / RATE; n++) {
    const time = n / fps, dt = time - was; if (time > stall[0] && time < stall[0] + stall[1]) continue; was = time; let kick = false, alive = true;
    for (; h < hops.length && hops[h].t <= time; h++) if (hops[h].t < unplug[0] || hops[h].t > unplug[1]) kick = K.earHear(E, hops[h], tempo) || kick;
    alive = time - E.t < 1.5;
    const c = K.clockStep(E, { time, dt, tempo, beat: b, alive }); b += c;
    const f = { ...K.earFacts(E, time, kick, alive), beat: b }; E.calm = K.moodStep(M, f, c, dt); K.direct(D, M, f, c);
    log.push({ time, beat: b, kick, state: M.state, returned: M.returned, firm: M.firm, build: M.build, sure: E.sure, level: E.level, loud: E.loud, hint: tempo, floor: E.floor, up: E.up, bpm: E.P ? 60 / E.P : 0, off: K.earOff(E, time, b), D: { layers: D.layers.map((l) => ({ ...l })), energy: D.energy, kick: D.kick, cut: D.cut } });
  }
  return log;
}
/** The moods in turn, each with the time it began. */
export const moods = (log) => log.filter((l, i) => !i || l.state !== log[i - 1].state).map((l) => [l.state, Math.round(l.time * 10) / 10]);
