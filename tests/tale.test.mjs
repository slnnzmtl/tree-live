// The ten stories: they begin on the beat, play their passes and stop, at every tempo; what each does with its crowns; and that all of it is drawn and lights nothing past the gate, at the full size of the output too.
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import test from "node:test";
import { groveMask, groveTable } from "./grove.mjs";
import { SOURCES, draw, groveAtlas } from "./tools.mjs";

const read = (f) => fs.readFileSync(path.join(SOURCES, f), "utf8");
const S = new Function(["paths.js", "lists.js", "palm/cues.js", "objects/table.js", "palm/grove.js", "project.js", "objects/score.js", "objects/voice.js", "objects/tales.js", "objects/wow.js"].map(read).join("\n") +
  ";return {newCanopy,canopySeat,canopyStep,canopyNumbers,canopyPick,canopySolo,canopyFocus,canopyShow0,canopyEffects,canopySets,resolveObjects,suggestObjects,voiceBlock,voiceEye,taleHunt,taleNow,TALE,TALE_FROM,TALE_BEATS,TALE_STILL,taleBeats,PALM_NUMBERS}")();
const T = S.TALE, ids = Object.values(T), show = (over) => ({ ...S.canopyShow0(), ...over });
const mask = groveMask(), plain = groveTable(mask), base = groveAtlas(mask, plain), table = S.suggestObjects(mask, plain, base.grove), map = { ...base, table }, real = Object.defineProperty(S.resolveObjects(mask, table, base.grove), "g", { value: base.grove }), g = map.grove;
/** Plays music for so many beats at 60 frames a second, as in voice.test.mjs. */
function play(C, o, beats, bpm = 150, f = () => ({}), look = () => {}, dt = 1 / 60) {
  S.canopySeat(C, real); const db = bpm / 60 * dt, from = C.at ?? 0; let b = from;
  while (b < from + beats) { S.canopyStep(C, o, { db, dt, kick: Math.exp(-5 * (b % 1)), high: .2, energy: 1, rest: 0, quiet: false, confirmed: false, coming: 0, held: false, at: b, bass: .5, heard: true, mood: "groove", tension: 0, ...f(b, db) }); b += db; C.at = b; look(C, b); }
  return C;
}
const start = (id, at = 0) => { const C = S.newCanopy(); C.at = at; S.canopySeat(C, real); S.canopyPick(C, id); C.fx.from = C.fx.to = id; return C; };
const block = (C, id = C.fx.to) => { const a = S.voiceBlock(id, C, C.stage); return C.stage.map((o) => Array.from(a.slice(8 * o.i, 8 * o.i + 8))); };

test("a story begins on a beat of the show, also when it is chosen between two, never jumps, and takes twice as many beats from 172 BPM on", () => {
  for (const at of [0, .1, .4, .9, 7.63]) for (const bpm of [90, 124, 150, 174]) {
    const C = start(T.hunt, at), slow = bpm >= 172 ? 2 : 1; let last = null, first = null;
    play(C, show(), 40, bpm, undefined, (C, b) => {
      const c = C.voice.told[T.hunt]; if (last !== null) { const d = (c - last) * slow; assert.ok(d >= 0 && d <= 1.81 * bpm / 3600 + 1e-9, `${bpm}: ${d}`); } if (last !== null && last < 0 && c >= 0) first = b; last = c;
    });
    const off = ((C.at - bpm / 3600) / slow - last) % (1 / slow), near = Math.min(Math.abs(off), Math.abs(1 / slow - Math.abs(off)));
    assert.ok(near < .03, `${bpm} from ${at}: beside the beat by ${near}`); assert.ok(first === null || first - at <= 1.1, `waits ${first - at}`);
  }
});

test("each has its length; Auto lets one end before it changes, and leaves the one without an end when its bars are over", () => {
  assert.deepEqual(ids.map((id) => S.taleBeats(id) / 4), [2, 8, 4, 4, 2, 4, 4, 4, 0, 4]); assert.deepEqual(S.canopySets.tales, ids.filter((id) => id !== T.gods));
  const C = start(T.sea), o = show({ auto: true, set: "tales", bars: 32, effect: T.sea }), changes = []; C.fx.age = 0; let was = T.sea;
  play(C, o, 300, 150, undefined, (C, b) => { if (C.fx.target !== was) { const l = S.taleBeats(was), c = C.voice.told[was]; assert.ok(Math.abs(c / l - Math.round(c / l)) * l < .1, `${S.canopyEffects[was]} is cut at ${c}`); was = C.fx.target; changes.push([was, b]); } });
  assert.ok(changes.length >= 8 && changes.every(([id]) => id !== T.gods), JSON.stringify(changes)); changes.slice(1).forEach(([, b], i) => assert.ok(b - changes[i][1] < 33.2, `it creeps: ${b - changes[i][1]}`));
  // Twelve bars asked for, eight of them are a pass: it plays two.
  const D = start(T.sea), at = []; play(D, show({ auto: true, set: "tales", bars: 48 }), 70, 150, undefined, (C, b) => { if (C.fx.target !== T.sea && !at.length) at.push(b); }); assert.ok(at[0] > 63 && at[0] < 65.5, `${at}`);
  const G = start(T.gods); play(G, show({ auto: true, set: "tales", bars: 32 }), 34); assert.notEqual(G.fx.target, T.gods, "nothing is held up");
  const H = start(T.gods); play(H, show(), 400); assert.equal(H.fx.target, T.gods, "by hand it stays");
});

test("one that is left at its end does not begin anew while it goes", () => {
  const C = start(T.sign), o = show({ auto: true, set: "tales", bars: 32 }); let last = 0;
  play(C, o, 40, 150, undefined, (C) => { const c = C.voice.told[T.sign]; if (C.fx.target !== T.sign && c !== undefined) assert.ok(c >= last - 1e-9 || c > 31.9, `${c}`), assert.ok(c <= 32.05); last = c ?? last; }); assert.notEqual(C.fx.target, T.sign);
});

test("The Hunt: one dot on the ribs, every eye on it, a hit on each four, and the one that catches it shuts and lets go of a ring", () => {
  const C = start(T.hunt), crews = new Set(); let last = null, ring = 0;
  play(C, show(), 48, 150, undefined, (C) => {
    const { b } = S.taleNow(C.voice, T.hunt); if (b < 0) return; const crew = C.stage.filter((o) => o.crown), h = S.taleHunt(C, crew);
    if (h.on > .05 && h.rib) { const near = Math.min(...h.rib.path.map(([x, y]) => Math.hypot(x - h.x, y - h.y))); assert.ok(near < 90, `off the rib by ${near}`); }
    if (last && Math.floor(b / 4) === Math.floor(last.b / 4) && b > last.b && b < 12) assert.ok(Math.hypot(h.x - last.x, h.y - last.y) < 40, "it glides");
    for (const n of C.nodes.filter((n) => n.anchor)) { const e = S.voiceEye(C, n); if (b < 12) { assert.deepEqual(e.gaze, [h.x, h.y]); } if (b > 13.2 && b < 14.8) assert.equal(e.lid < .1, n.i === h.catcher.i, `${b}`); }
    if (b > 13.2 && b < 14.8) { const rings = block(C).filter((v) => v[4] > .0005); assert.equal(rings.length, 1); ring++; crews.add(h.catcher.i); } last = { ...h, b };
  });
  assert.ok(ring > 20); assert.ok(crews.size >= Math.min(2, C.stage.filter((o) => o.crown).length), "another one catches it the next time");
});

test("Collective Consciousness: they come to one point one after the other, blink once together, and part from left to right; Focus always wins", () => {
  const C = start(T.mind), all = C.crew, at = (b) => { play(C, show(), b - S.taleNow(C.voice, T.mind).b); return all.map((n) => S.voiceEye(C, n)); };
  const far = (l) => l.map((e) => Math.hypot(e.gaze[0] - 960, e.gaze[1] - 1100)), one = (play(C, show(), .1), far(at(1)));
  assert.ok(one.filter((v) => v > 300).length >= 2, `alone: ${one}`); assert.ok(far(at(9)).every((v) => v < 1), "all look at one point"); assert.ok(at(12).every((e) => e.lid < .1), "one blink"); assert.ok(at(12.7).every((e) => e.lid > .9));
  const part = far(at(13.55)); assert.ok(part[0] > part.at(-1), `the left goes first: ${part}`);
});

test("Sleeping Gods: one eye at a time, half open for two beats, every 8 to 16 bars", () => {
  const C = start(T.gods), opens = []; let was = false;
  play(C, show(), 400, 150, undefined, (C, b) => { const l = C.crew.map((n) => S.voiceEye(C, n).lid).filter((v) => v > .1); assert.ok(l.length <= 1 && l.every((v) => v <= .56)); if (l.length && !was) opens.push(b); was = l.length > 0; });
  assert.ok(opens.length >= 6, `${opens}`); opens.slice(1).forEach((b, i) => { const d = b - opens[i]; assert.ok(d >= 31 && d <= 65, `${d} beats`); });
});

test("the rain runs back once in a break, for two beats, and without a jump, also where a pass ends", () => {
  const C = start(T.rain); let last = null, back = 0, was = false;
  play(C, show(), 96, 150, (b) => ({ mood: b > 20 && b < 60 ? "break" : "groove" }), (C) => { const v = block(C)[C.stage.findIndex((o) => o.crown)]; if (last !== null) assert.ok(Math.abs(v[1] - last) < .1, `from ${last} to ${v[1]}`); const now = v[1] < last - 1e-6; if (now && !was) back++; was = now; last = v[1]; });
  assert.equal(back, 1);
});

test("a solo keeps every story in its zone, and with one crown, or none that is long enough, nothing fails", () => {
  for (const id of ids) {
    const C = start(id), z = C.nodes[C.crew[0].i].zone; S.canopySolo(C, z);
    play(C, show(), 7.5, 150, undefined, (C) => { block(C).forEach((v, i) => { assert.ok(v.every(Number.isFinite)); if (C.stage[i].zone !== z) assert.equal(v[0], 0, S.canopyEffects[id]); }); });
    const D = S.newCanopy(), bare = { objects: [{ id: "c", i: 0, zone: 1, phase: 0, delay: 0, gain: 1, small: false, centre: [960, 500, 300], anchor: null }], light: [], creature: [], faults: [] }; S.canopySeat(D, bare); S.canopyPick(D, id);
    for (let b = 0; b < 40; b += .05) S.canopyStep(D, show(), { db: .05, dt: .02, kick: 0, high: 0, energy: 1, rest: 0, quiet: false, confirmed: false, coming: 0, held: false, at: b, heard: false }); assert.ok(S.voiceBlock(id, D, D.stage).every(Number.isFinite));
  }
});

const frame = (C, o = show()) => { const a = new Float32Array(S.PALM_NUMBERS); real.objects.forEach((_, i) => { a.set([1, .5, 360, 1], 4 * i); a.set([0, .5, 1, i], 48 + 4 * i); }); a.set([C.beat, .4, .7, 1], 100); a.set([.3, 0, 99, 0], 104); S.canopyNumbers(a, C, real, o, 1); assert.ok(a.every(Number.isFinite)); return Object.assign(new Float32Array(140), { palms: a }); };
const light = (p, i) => p[4 * i] + p[4 * i + 1] + p[4 * i + 2];
test("at the full size of the output each story draws, keeps some of the stage dark, and lights not one pixel beside the map", () => {
  const W = 1920, H = 1080, list = ids.map((id, k) => { const C = start(id), o = show({ sway: 60, drift: 40 }); play(C, o, S.TALE_STILL[k]); return frame(C, o); }), { pictures } = draw(map, list, W);
  let may = 0; for (let i = 0; i < W * H; i++) may += g.permit[i] > 0;
  pictures.forEach((p, k) => { let lit = 0, out = 0; for (let i = 0; i < W * H; i++) { const v = light(p, i); if (!v) continue; if (!g.permit[(H - 1 - Math.floor(i / W)) * W + i % W]) out++; if (v > 24) lit++; } const name = S.canopyEffects[ids[k]]; assert.equal(out, 0, name); assert.ok(lit > 1500, `${name}: ${lit}`); assert.ok(lit < .8 * may, `${name} leaves no dark: ${lit} of ${may}`); });
});

test("Focus and an impulse light every crown in a story too, a drop or a bass impulse of the music does not, and a creature that is away leaves a slit of light", () => {
  const W = 640, H = 360, at = (i) => (3 * (H - 1 - Math.floor(i / W)) + 1) * 1920 + 3 * (i % W) + 1, C = start(T.nerve); play(C, show(), 1.2); const calm = frame(C); S.canopyFocus(C); play(C, show(), .7); const all = frame(C);
  const hand = start(T.nerve); play(hand, show(), 1.2, 150, (b) => ({ struck: b > 1.1 ? .8 : 0 })); const struck = frame(hand), drops = start(T.gods), still = start(T.gods); play(still, show(), 5); play(drops, show(), 5, 150, (b, db) => ({ push: b > 4.5 ? .8 : 0, confirmed: b > 4.5 && b <= 4.5 + db }));
  const D = start(T.gods); play(D, show(), 5); const slits = frame(D); for (const n of D.nodes) if (n.anchor) n.size = 1; const sits = frame(D), { pictures: [a, b, c, d] } = draw(map, [calm, all, slits, sits], W), [e, f, h] = draw(map, [struck, frame(drops), frame(still)], W).pictures;
  const by = (p) => { const l = real.objects.map(() => 0); for (let i = 0; i < W * H; i++) { const s = (g.look[4 * at(i)] >> 8) - 1; if (s >= 0 && real.light[s] >= 0 && light(p, i) > 90) l[real.light[s]]++; } return l; }, [x, y] = [by(a), by(b)], crowns = C.stage.filter((o) => o.crown).map((o) => o.i);
  assert.ok(crowns.some((i) => x[i] < 5), `one is dark: ${x}`); assert.ok(crowns.every((i) => y[i] > 60), `all have light: ${y}`); assert.ok(crowns.every((i) => by(e)[i] > 60), `struck: ${by(e)}`); assert.ok(by(f).every((n, i) => Math.abs(n - by(h)[i]) < 30), "the gods sleep on");
  const sum = (p) => { let n = 0; for (let i = 0; i < W * H; i++) n += light(p, i); return n; }; assert.ok(sum(c) > 1.1 * sum(d), "the slits are there without creatures only");
});

test("a story keeps its colours, whatever the drift says: together all crowns are gold", () => {
  const W = 480, H = 270, C = start(T.mind); play(C, show(), 9.8); const { pictures: [a, b] } = draw(map, [frame(C, show({ drift: 0 })), frame(C, show({ drift: 100 }))], W), at = (i) => (4 * (H - 1 - Math.floor(i / W)) + 1) * 1920 + 4 * (i % W) + 1;
  for (const p of [a, b]) for (const o of C.stage.filter((o) => o.crown)) { let r = 0, g_ = 0, l = 0; for (let i = 0; i < W * H; i++) { const s = (g.look[4 * at(i)] >> 8) - 1; if (s >= 0 && real.light[s] === o.i) { r += p[4 * i]; g_ += p[4 * i + 1]; l += p[4 * i + 2]; } } assert.ok(r > g_ && g_ > 1.25 * l, `${o.i}: ${[r, g_, l]}`); }
});

test("a change comes only where a pass ends, counted from when the story was chosen: Auto turned on late, fewer bars, another tempo, a wait, the same story again", () => {
  const leaves = (o, before, then, bpm = 150) => { const C = start(T.hunt); C.fx.age = 0; before(C, o); const from = C.at; then(C, o); let at = null, c = 0; play(C, o, 60, bpm, undefined, (C, b) => { if (at === null && C.fx.target !== T.hunt) { at = b - from; c = C.voice.told[T.hunt]; } }); assert.ok(at !== null, "it leaves"); assert.ok(Math.abs(c / 16 - Math.round(c / 16)) * 16 < .1, `cut at ${c}`); return at; };
  const auto = (over) => show({ auto: true, set: "tales", bars: 32, effect: T.hunt, ...over });
  assert.ok(leaves(show({ set: "tales", bars: 32 }), (C, o) => play(C, o, 40), (C, o) => { o.auto = true; C.fx.age = 0; }) > 31, "Auto on");
  leaves(auto({ bars: 64 }), (C, o) => play(C, o, 36), (C, o) => { o.bars = 32; });
  leaves(auto(), (C, o) => play(C, o, 22, 168), () => {}, 174);
  leaves(auto(), (C, o) => play(C, o, 69, 150, () => ({ held: true })), () => {});
  const again = leaves(auto(), (C, o) => play(C, o, 24), (C) => S.canopyPick(C, T.hunt)); assert.ok(again > 31 && again < 49, `anew: ${again}`);
});

test("a story ends dark, also the ones that would go on: rain, breathing, and the eyes of The Hunt", () => {
  const W = 480, H = 270, sum = (p) => { let n = 0; for (let i = 0; i < W * H; i++) if (light(p, i) > 24) n++; return n; }, all = ids.filter((id) => id !== T.gods);
  const at = (id, b) => { const C = start(id); play(C, show(), b); return frame(C); }, list = all.flatMap((id) => { const l = S.taleBeats(id); return [at(id, l - .04), ...[.2, .4, .6].map((u) => at(id, u * l))]; }), { pictures } = draw(map, list, W);
  all.forEach((id, k) => { const [end, ...mid] = pictures.slice(4 * k, 4 * k + 4).map(sum); assert.ok(end < .06 * Math.max(...mid), `${S.canopyEffects[id]}: ${end} of ${mid}`); });
});

test("held light keeps who leads in a story, as in the looks that are played by voices", () => {
  const C = start(T.hunt), o = show(), who = () => S.taleHunt(C, C.stage.filter((o) => o.crown)).catcher.i; play(C, o, 5); C.hold.light = true; const was = who(); play(C, o, 64, 150, undefined, () => assert.equal(who(), was)); C.hold.light = false; const seen = new Set(); play(C, o, 64, 150, undefined, () => seen.add(who())); assert.ok(seen.size > 1);
});

test("rain that goes keeps its clock when another story comes", () => {
  const C = start(T.rain), o = show(); play(C, o, 30, 150, (b) => ({ mood: b > 20 ? "break" : "groove" })); assert.equal(C.voice.rain.lost, 4); const crown = C.stage.findIndex((o) => o.crown); let last = block(C, T.rain)[crown][1]; S.canopyPick(C, T.hunt);
  play(C, o, 3, 150, () => ({ mood: "break" }), (C) => { if (C.voice.told[T.rain] === undefined) return; const v = block(C, T.rain)[crown][1]; assert.ok(Math.abs(v - last) < .2, `from ${last} to ${v}`); last = v; });
});

test("in The Hunt the eye that catches opens wide and bright just before, while the others stay dim, and a Focus lights them all", () => {
  const C = start(T.hunt), eyes = () => C.stage.filter((o) => o.crown).map((o) => ({ i: o.i, ...S.voiceEye(C, { i: o.i, anchor: { x: o.x, y: o.y } }) })); let most = 0, others = 0, seen = 0;
  play(C, show(), 30, 150, undefined, () => { const { b } = S.taleNow(C.voice, T.hunt); if (b < 12.5 || b > 12.9) return; seen++; const l = eyes(); most = Math.max(most, Math.max(...l.map((e) => e.light))); others = Math.max(others, l.map((e) => e.light).sort((x, y) => y - x)[1]); });
  assert.ok(seen && most > .95 && others < .3, `${most} ${others}`); S.canopyFocus(C); play(C, show(), 3); assert.ok(eyes().every((e) => e.light > .95));
});

test("the crown that leads is brighter than the ones that wait, which have some light in every story of the leaves, on the trunks too", () => {
  const W = 480, H = 270, at = (i) => (4 * (H - 1 - Math.floor(i / W)) + 1) * 1920 + 4 * (i % W) + 1, list = [[T.nerve, 2.2], [T.sea, 5.5], [T.arms, 1.6], [T.silver, 5], [T.sign, 9]], frames = [], crews = [];
  for (const [id, b] of list) { const C = start(id); play(C, show(), b + .02); frames.push(frame(C)); crews.push(C); }
  const { pictures } = draw(map, frames, W); list.forEach(([id], k) => {
    const C = crews[k], n = real.objects.map(() => [0, 0]); let stem = 0; for (let i = 0; i < W * H; i++) { const s = (g.look[4 * at(i)] >> 8) - 1, way = (g.look[4 * at(i)] & 255) - 1, o = s < 0 ? -1 : real.light[s], v = light(pictures[k], i); if (o < 0) continue; n[o][0] += v; n[o][1]++; if (way >= 0 && g.info[8 * way] === 0) stem += v; }
    const l = C.stage.filter((o) => o.crown).map((o) => n[o.i][0] / Math.max(1, n[o.i][1])).sort((x, y) => y - x), name = S.canopyEffects[id]; assert.ok(l[0] > 1.15 * l.at(-1), `${name}: one stands out: ${l}`); assert.ok(l.at(-1) > 1.5, `${name}: the rest are not black: ${l}`); assert.ok(stem > 0, `${name}: the trunks`);
  });
});
