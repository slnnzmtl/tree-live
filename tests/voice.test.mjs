// The looks that are played by voices: who leads and who answers, what a kick, the bass, a break and a return do, at every tempo, and that nothing of it is lit past the gate.
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import test from "node:test";
import { groveMask, groveTable } from "./grove.mjs";
import { SOURCES, draw, groveAtlas } from "./tools.mjs";

const read = (f) => fs.readFileSync(path.join(SOURCES, f), "utf8");
const S = new Function(["paths.js", "lists.js", "palm/cues.js", "objects/table.js", "palm/grove.js", "project.js", "objects/score.js", "objects/voice.js", "objects/tales.js", "objects/wow.js"].map(read).join("\n") +
  ";return {newCanopy,canopySeat,canopyStep,canopyNumbers,canopyPick,canopySolo,canopyShow0,canopyEffects,resolveObjects,suggestObjects,voiceBlock,voiceStage,voiceRoles,voiceCrew,voiceEye,VOICE,VOICE_FROM,PALM_NUMBERS,PALM_VOICE,PALM_EAR,PALM_OWN}")();
const V = S.VOICE;
/** So many crowns beside each other, each with a trunk, as bindings without a map. */
const grove = (n) => ({ objects: Array.from({ length: n }, (_, i) => ({ id: "c" + i, i, zone: Math.min(2, Math.floor(3 * i / n)), phase: 0, delay: 0, gain: 1, small: false, centre: [1920 * (i + .5) / n, 500, 300], anchor: null })), light: [], creature: [], faults: [] });
const show = (over) => ({ ...S.canopyShow0(), ...over });
/** Plays music for so many beats at 60 frames a second. f(beat, db) says what is heard; look sees every frame. */
function play(C, bound, o, beats, bpm, f = () => ({}), look = () => {}) {
  S.canopySeat(C, bound); const db = bpm / 3600, from = C.at ?? 0; let b = from;
  while (b < from + beats) { S.canopyStep(C, o, { db, dt: 1 / 60, kick: Math.exp(-5 * (b % 1)), high: 0, energy: 1, rest: 0, quiet: false, confirmed: false, coming: 0, held: false, at: b, bass: .5, heard: true, mood: "groove", tension: 0, ...f(b, db) }); look(C, b); b += db; }
  C.at = b; return C;
}
const start = (n, id) => { const C = S.newCanopy(), b = grove(n); S.canopySeat(C, b); S.canopyPick(C, id); C.fx.from = C.fx.to = id; return [C, b]; };
const block = (C, id = C.fx.to) => { const a = S.voiceBlock(id, C, C.stage); return C.stage.map((o) => Array.from(a.slice(8 * o.i, 8 * o.i + 8))); };
const powers = (C, id) => block(C, id).map((v) => v[0]);

test("one crown leads, one answers at about half its light, the others are dark; the side that leads changes and in time every crown has led", () => {
  for (const n of [1, 2, 3, 5]) for (const id of [V.siphon, V.dna]) {
    const [C, b] = start(n, id), led = new Set();
    play(C, b, show(), 128, 150, undefined, (C) => {
      const l = powers(C, id).sort((a, b) => b - a), p = powers(C, id); if (l[0] > .9) led.add(p.indexOf(l[0]));
      assert.ok((l[1] ?? 0) <= .551 && (l[2] ?? 0) === 0, `${n} crowns: ${l}`);
    });
    assert.equal(led.size, n, `${n} crowns, ${S.canopyEffects[id]}: ${[...led]}`);
  }
  const crew = grove(5).objects.map((o) => ({ ...o, x: o.centre[0], y: 500 })), sides = [0, 1, 2, 3, 4, 5].map((k) => S.voiceRoles(crew, k).side); assert.deepEqual(sides, [0, 0, 1, 1, 0, 0]);
});

test("the clock of the gestures follows the show at every tempo, never jumps, and takes two beats for one from 172 BPM on", () => {
  for (const bpm of [130, 150, 175, 200]) {
    const [C, b] = start(3, V.siphon); let last = -1e-9; const g = [];
    play(C, b, show(), 96, bpm, undefined, (C) => { const d = C.voice.g - last; assert.ok(d > 0 && d < 2 * bpm / 3600, `${bpm}: ${d}`); last = C.voice.g; g.push(last); });
    const slow = bpm > 170 ? 2 : 1; assert.ok(Math.abs((C.voice.g - C.at / slow + 804) % 8 - 4) < .06, `${bpm}: ${C.voice.g} at ${C.at}`);
    // Somebody taps the first beat anew: it leans there in a few beats, and no path is thrown back.
    play(C, b, show(), 24, bpm, (k) => ({ at: k + 1.5 }), (C) => { const d = C.voice.g - last; assert.ok(d > 0 && d < 4 * bpm / 3600, `${bpm}: ${d}`); last = C.voice.g; });
    assert.ok(Math.abs((C.voice.g - (C.at + 1.5) / slow + 804) % 8 - 4) < .15);
  }
});

test("a kick squeezes at once by the whole and lets go in half a beat; a rolling bass only makes it thicker and moves nothing", () => {
  for (const bpm of [130, 150, 175, 200]) {
    const [C, b] = start(3, V.siphon), at = {}; play(C, b, show(), 8, bpm); let top = 0;
    play(C, b, show(), 1, bpm, undefined, (C, k) => { const s = C.voice.squeeze, in_ = k % 1; top = Math.max(top, s); if (in_ > .68) at.end = Math.max(at.end ?? 0, s); if (s === top) at.top = in_; });
    assert.ok(top > .8 && at.top * 60 / bpm < .075 && at.end < .02, `${bpm}: ${JSON.stringify([top, at])}`);
  }
  const [A, a] = start(3, V.siphon), [B, b] = start(3, V.siphon); play(A, a, show(), 30, 150); play(B, b, show(), 30, 150, (k) => ({ bass: k % .25 < .12 ? 1 : .6 }));
  assert.deepEqual(block(A), block(B)); assert.ok(B.voice.bass > A.voice.bass + .1 && Math.abs(B.voice.bass - .8) < .1, String(B.voice.bass));
});

test("the two strongest accents between the beats of the first bar come back in the second, weaker and at the same distance; an empty bar leaves none", () => {
  const [C, b] = start(3, V.siphon), hits = { 1.5: .5, 2.25: .9, 3.5: .8 }, high = (k) => { let v = .1; for (const [t, s] of Object.entries(hits)) { const d = k % 8 - t; if (d >= 0) v = Math.max(v, s * Math.exp(-14 * d)); } return Math.max(v, .7 * Math.exp(-14 * (k % 1))); };
  play(C, b, show(), 24, 150, (k) => ({ high: high(k) }));
  play(C, b, show(), 4, 150, (k) => ({ high: high(k) })); const l = C.voice.accents.map((q) => q[0]).sort();
  assert.equal(l.length, 2); assert.ok(Math.abs(l[0] - 2.25) < .1 && Math.abs(l[1] - 3.5) < .1, String(l));
  const reply = () => block(C).find((v) => v[3] % 2 === 1); play(C, b, show(), 3.6, 150, () => ({ high: .1 })); const r = reply(); assert.ok(Math.abs(r[4] - r[6]) > 1.1 && Math.abs(r[4] - r[6]) < 1.4 && r[5] > 0 && r[5] < .601, String(r));
  play(C, b, show(), 8, 150, () => ({ high: .1 })); assert.equal(C.voice.accents.length, 0, "silence stays silence");
  play(C, b, show(), 8, 150, (k) => ({ heard: false, high: high(k) })); assert.equal(C.voice.accents.length, 0, "nobody listens");
});

const break_ = (more = {}) => () => ({ kick: 0, mood: "break", quiet: true, ...more }), clap = (t) => (k) => ({ kick: k >= t ? Math.exp(-5 * (k - t)) : 0, mood: "break", quiet: true });
test("in a break one eye leads; tension closes it; a lone clap opens one eye a little, and it sinks back without a burst", () => {
  const [C, b] = start(3, V.minds); play(C, b, show(), 16, 150); play(C, b, show(), 9, 150, break_()); const open = () => block(C).map((v) => v[4]), calm = open();
  assert.equal(block(C).filter((v) => v[3] === 1).length, 1); assert.ok(powers(C).filter((p) => p > .5).length === 1);
  const t = C.at; let peak = 0; const rest = []; play(C, b, show(), 6, 150, clap(t), (C) => { const v = block(C), lead = v.find((q) => q[3] === 1); peak = Math.max(peak, lead[4]); rest.push(...v.filter((q) => q[3] !== 1).map((q) => q[4])); assert.equal(C.lifted, 0); assert.ok(C.voice.since.sure > 20); });
  assert.ok(peak > Math.max(...calm) + .3, `${peak} of ${calm}`); assert.ok(Math.max(...rest) <= .101); assert.equal(C.voice.crack, 0);
  play(C, b, show(), 8, 150, () => ({ kick: 0, mood: "build", tension: 1 })); assert.ok(Math.max(...open()) < .12, String(open()));
});

test("only a return that is certain opens the temple: from one crown to the others within a beat, all together for two beats at most, then one vein", () => {
  for (const n of [1, 3, 5]) for (const bpm of [130, 200]) {
    const [C, b] = start(n, V.minds), o = show({ auto: true, set: "story", bars: 64 }); S.canopyStep; play(C, b, o, 20, bpm); play(C, b, o, 12, bpm, break_());
    assert.equal(C.fx.target, V.minds);
    play(C, b, o, 3, bpm, (k) => ({ mood: "return", heard: true })); assert.notEqual(C.fx.target, V.temple, "the first kicks prove nothing");
    const t = C.at; let all = 0, first = []; const db = bpm / 3600;
    play(C, b, o, 6.5, bpm, (k) => ({ mood: "return", confirmed: k === t }), (C, k) => { const v = block(C, V.temple), on = v.map((q) => q[0] > .5 && q[3] < .01); on.forEach((x, i) => { if (x) first[i] ??= k - t; }); if (on.every(Boolean)) all += db; assert.equal(C.fx.target, V.temple); });
    assert.ok(Math.max(...first) <= 1.1 && (n === 1 || Math.max(...first) > .4), String(first)); assert.ok(all > .5 && all <= 2.1, `${n} crowns: ${all} beats`);
    assert.ok(block(C, V.temple).every((q) => q[3] > .95)); play(C, b, o, 3, bpm); assert.ok(C.fx.target !== V.temple && C.fx.target >= V.siphon);
  }
});

test("with the music: no input, a lost one or noise never shows a return, and a build closes the black hole, which opens only when the return is certain", () => {
  const o = show({ auto: true, set: "story", bars: 32 }), [C, b] = start(3, V.siphon), seen = new Set();
  play(C, b, o, 300, 150, (k) => k < 100 ? { mood: "", heard: false } : k < 200 ? { mood: "ambient", quiet: true, kick: Math.random() } : { mood: "", heard: false }, (C) => { seen.add(C.fx.target); assert.ok(C.voice.since.sure > 50); });
  assert.ok(!seen.has(V.temple) && !seen.has(V.hole) && !seen.has(V.minds) && seen.size > 3, [...seen].join());
  C.voice.story = 1; play(C, b, o, 8, 150, break_()); play(C, b, o, 14, 150, () => ({ mood: "build", kick: 0, tension: .7 })); assert.equal(C.fx.target, V.hole);
  let v = block(C, V.hole); assert.ok(v.every((q) => q[4] === -1) && v.filter((q) => q[0] > .5).length === 1);
  const spin = C.voice.spin; play(C, b, o, 20, 150, () => ({ mood: "build", kick: 0, tension: .7 })); assert.ok(C.voice.spin > spin + 1 && block(C, V.hole).some((q) => q[0] > .5), "a long build keeps it turning");
  const t = C.at; play(C, b, o, 2, 150, (k) => ({ mood: "return", confirmed: k === t })); assert.equal(C.fx.target, V.hole); assert.ok(block(C, V.hole).every((q) => q[4] >= 0));
});

/** The numbers of a frame, as the renderers get them: how much each object does, in both effects of a cross-fade, by how far each has come in. */
const light = (C, b) => { const a = new Float32Array(S.PALM_NUMBERS); S.canopyNumbers(a, C, b, show(), 1); const w = [1 - a[122], a[122]]; return b.objects.map((o) => w[0] * (a[120] > 15 ? a[S.PALM_VOICE + 8 * o.i] : 0) + w[1] * (a[121] > 15 ? a[S.PALM_VOICE + 96 + 8 * o.i] : 0)); };
test("a show that begins at any beat, and a first beat tapped anew at any moment, never runs backwards, never races and never fails", () => {
  for (const n of [1, 2, 3, 4, 5, 7]) for (const bpm of [130, 174]) for (let from = 0; from < 16; from += .7) {
    const [C, b] = start(n, V.siphon); C.at = 100.3 + from; let last = null; const look = (C) => { if (last !== null) { const d = (C.voice.g - last) / (bpm / 3600 / C.voice.slow); assert.ok(d > .39 && d < 1.81, `${bpm} from ${from}: ${d}`); } last = C.voice.g; block(C); };
    play(C, b, show(), 6, bpm, undefined, look); const off = from; play(C, b, show(), 10, bpm, (k) => ({ at: k - C.at + off * .5 }), look);
  }
});
test("after a drop nothing flashes up again: by hand and with the music the light of the temple and of the black hole goes on evenly, and neither stays dark", () => {
  for (const id of [V.temple, V.hole, V.minds, V.own, V.siphon]) for (const auto of [false, true]) {
    const [C, b] = start(3, id), o = show({ auto, set: "story", bars: 64 }); play(C, b, o, 20.3, 150); play(C, b, o, 9, 150, break_()); play(C, b, o, 10, 150, () => ({ mood: "build", kick: 0, tension: .6 }));
    const t = C.at; let was = null, dark = 0, most = 0; const db = 150 / 3600;
    play(C, b, o, 60, 150, (k) => ({ mood: k < t + 8 ? "return" : "groove", confirmed: k >= t + 2 && k < t + 2 + db * .99 }), (C, k) => {
      const l = light(C, b); if (was) l.forEach((v, i) => assert.ok(v - was[i] < .3, `${S.canopyEffects[id]}${auto ? " in the story" : ""}, ${(k - t).toFixed(2)} beats after: ${was[i]} to ${v}`)); was = l;
      dark = Math.max(...l) < .02 ? dark + db : 0; most = Math.max(most, dark);
    });
    assert.ok(most < 2.1, `${S.canopyEffects[id]} ${auto}: dark for ${most}`);
  }
  const [C, b] = start(3, V.temple); play(C, b, show(), 20, 150); const t = C.at; play(C, b, show(), 8.8, 150, (k) => ({ confirmed: k === t })); const vein = () => block(C, V.temple)[1][3]; assert.ok(vein() > .95);
  S.canopyPick(C, 1); let low = 1; play(C, b, show(), 1.9, 150, undefined, () => { low = Math.min(low, vein()); }); assert.ok(low > .95, "it goes as the vein it was");
});
test("the black hole by hand has light whatever the music does; a build that ends without a return melts over three beats", () => {
  for (const mood of ["ambient", "break", "return", "groove", ""]) { const [C, b] = start(3, V.hole); let dark = 0; play(C, b, show(), 6, 150, break_()); play(C, b, show(), 40, 150, () => ({ mood, heard: !!mood }), (C) => { dark = Math.max(...light(C, b)) < .02 ? dark + 1 : 0; assert.ok(dark < 50, `${mood}: dark`); }); }
  const [C, b] = start(3, V.hole); play(C, b, show(), 12, 150, () => ({ mood: "build", kick: 0 })); const l = []; play(C, b, show(), 3, 150, () => ({ mood: "return" }), (C) => l.push(Math.max(...light(C, b)))); assert.ok(l[0] > .9 && l[35] < .7 && l[35] > .3 && l.every((v, i) => !i || v <= l[i - 1] + .01), String([l[0], l[35], l.at(-1)]));
});
test("light that is held stays where it is through a certain drop, and lets go at the next phrase", () => {
  for (const id of [V.siphon, V.dna, V.temple]) {
    const [C, b] = start(5, id), o = show({ auto: id === V.siphon, set: "story", bars: 128 }); play(C, b, o, 18, 150); C.hold.light = true; const t = C.at, n = C.voice.n;
    play(C, b, o, 7, 150, (k) => ({ confirmed: k === t, mood: "groove" }), (C) => { assert.notEqual(C.fx.target === V.temple && id !== V.temple, true); if (id !== V.temple) assert.ok(powers(C, id).filter((p) => p > 0).length <= 2); });
    assert.ok(C.voice.since.sure > 20); C.hold.light = false; play(C, b, o, .5, 150); assert.equal(C.voice.n, n); play(C, b, o, 8, 150); assert.notEqual(C.voice.n, n);
  }
});
test("at a fast tempo a high tone on the beat is no accent between beats, and the tempo that crosses 172 moves no phase", () => {
  const [C, b] = start(3, V.siphon); play(C, b, show(), 64, 180, (k) => ({ high: .1 + .8 * Math.exp(-14 * (k % 1)) }), (C) => assert.equal(C.voice.accents.length, 0));
  const [D, d] = start(3, V.poly); play(D, d, show(), 203, 170); const was = block(D).map((q) => q[1]); play(D, d, show(), .06, 173); block(D).forEach((q, i) => { const e = Math.abs(q[1] - was[i]); assert.ok(Math.min(e, 1 - e) < .05, `${was[i]} to ${q[1]}`); });
});

test("three, four and five beats meet after sixty, and no bar line, drop or break begins them anew", () => {
  const [C, b] = start(3, V.poly); let met = []; play(C, b, show(), 185, 160, (k) => ({ confirmed: Math.abs(k - 33) < .02 }), (C, k) => { if (block(C).every((q) => q[3] > .5)) met.push(k); });
  assert.ok(met.every((k) => { const d = k % 60; return d < .62 || d > 59.9; }) && new Set(met.map((k) => Math.round(k / 60))).size === 3, String(met));
  play(C, b, show(), 7, 160); const p = block(C).map((q) => q[1]); [3, 4, 5].forEach((k, i) => assert.ok(Math.abs(p[i] - C.voice.beat / k % 1) < 1e-4));
  const [D, d] = start(1, V.poly); play(D, d, show(), 5, 150); assert.equal(block(D)[0][7], 1, "alone it plays all three");
});

test("the green goes from owner to owner, and at the end all look down at the audience; a solo keeps the roles in its zone", () => {
  const [C, b] = start(3, V.own), when = [], down = []; play(C, b, show(), 8, 150, undefined, (C, k) => { block(C).forEach((q, i) => { if (q[1] > .5) when[i] ??= k; }); if (k > 6.6) down.push(...C.nodes.map((n) => S.voiceEye(C, n).gaze?.[1])); });
  assert.ok(when[0] < when[1] && when[1] < when[2], String(when)); assert.ok(down.every((y) => y === 1100));
  const [D, d] = start(5, V.siphon); S.canopySolo(D, 2); play(D, d, show(), 6, 150, undefined, (D) => powers(D).forEach((p, i) => assert.ok(D.stage[i].zone === 2 || p === 0)));
});

const mask = groveMask(), plain = groveTable(mask), base = groveAtlas(mask, plain), table = S.suggestObjects(mask, plain, base.grove), map = { ...base, table }, real = Object.defineProperty(S.resolveObjects(mask, table, base.grove), "g", { value: base.grove });
const W = 640, H = 360, lookAt = (i) => (3 * (H - 1 - Math.floor(i / W)) + 1) * 1920 + 3 * (i % W) + 1;
test("in the renderer of the app every one of them draws, moves, and lights nothing past the gate", () => {
  const list = [], names = [];
  for (let id = S.VOICE_FROM; id < S.canopyEffects.length; id++) for (const beats of [1.7, 2.9, 5.6]) {
    const C = S.newCanopy(); S.canopySeat(C, real); S.canopyPick(C, id); C.fx.from = C.fx.to = id; play(C, real, show({ sway: 60, drift: 40 }), beats, 150);
    const a = new Float32Array(S.PALM_NUMBERS); real.objects.forEach((_, i) => { a.set([1, .5, 360, 1], 4 * i); a.set([0, .5, 1, i], 48 + 4 * i); }); a.set([C.beat, .4, .7, 1], 100); a.set([.3, 0, 99, 0], 104); S.canopyNumbers(a, C, real, show(), 1);
    assert.ok(a.every(Number.isFinite)); list.push(Object.assign(new Float32Array(140), { palms: a })); names.push(`${S.canopyEffects[id]} at ${beats}`);
  }
  const { pictures } = draw(map, list, W);
  pictures.forEach((p, k) => {
    let lit = 0, out = 0; for (let i = 0; i < W * H; i++) { const v = p[4 * i] + p[4 * i + 1] + p[4 * i + 2]; if (v > 24) lit++; if (v && !map.grove.permit[lookAt(i)]) out++; }
    assert.equal(out, 0, names[k]); assert.ok(lit > 300, `${names[k]}: ${lit}`);
    if (k % 3) { let d = 0; const q = pictures[k - 1]; for (let i = 0; i < p.length; i += 4) d += Math.abs(p[i] - q[i]) + Math.abs(p[i + 1] - q[i + 1]) + Math.abs(p[i + 2] - q[i + 2]); assert.ok(d > 20000, `${names[k]} stands still: ${d}`); }
  });
});

test("a crown that the map calls small never leads, however much of it is seen; it answers beside the crown next to it", () => {
  const o = (i, x, small, area) => ({ i, x, y: 500, size: 300, zone: Math.floor(x / 640), small, area, crown: true, stem: false, ribs: [{ tip: [x, 200] }, { tip: [x, 800] }], low: -1 });
  const stage = [o(0, 180, true, 130), o(1, 520, false, 330), o(2, 860, false, 215), o(3, 1320, true, 90), o(4, 1600, false, 166)], ids = (solo) => S.voiceCrew(stage, solo).map((q) => q.i);
  assert.deepEqual(ids(-1), [1, 2, 4]); assert.deepEqual(ids(0), [1]); assert.deepEqual(ids(2), [4]);
  assert.deepEqual(S.voiceCrew(stage.map((q) => ({ ...q, small: true }))).map((q) => q.i), [0, 1, 2, 4], "where all are small the large ones lead");
  assert.deepEqual(S.voiceCrew([{ ...stage[1], area: 20 }, stage[2]]).map((q) => q.i), [2], "one that is hardly seen does not lead either");
});
