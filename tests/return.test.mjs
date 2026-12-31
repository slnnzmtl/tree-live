// The return of the kick on the palms: what a first kick may do, and what a return that is certain does. Beats and events only, no clock and no sound.
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import test from "node:test";
import { SOURCES } from "./tools.mjs";
import { measure, music } from "./sound.mjs";
import { engine } from "./replay.mjs";

const read = (f) => fs.readFileSync(path.join(SOURCES, f), "utf8"), own = read("palm-show.js").match(/function newPalmEar[\s\S]*?\nconst palmHigh/)[0].replace(/\nconst palmHigh$/, "");
const S = new Function(["palm/cues.js", "palm/mood.js"].map(read).join("\n") + own + ";return {newPalmEar,palmHear,palmWave,palmLed,releaseOf,newDirector,direct}")();
const DB = 1 / 30, roles = ["left", "right", "far", "reveal", "echo"], palms = roles.map((role) => ({ role, hub: true }));
/** The states and events of music.js for a groove, a break at 20, and then the given first kicks: [beat, the beat it is certain, or 0]. */
const score = (tries) => (b) => {
  const now = tries.findLast(([at]) => b >= at - 1e-6), on = (x) => Math.abs(b - x) < DB / 2, sure = now?.[1], end = now && !sure ? now[0] + 2.5 : Infinity;
  const state = b < 20 ? "groove" : !now || b >= end ? "break" : sure && b >= sure + 8 ? "groove" : "drop";
  return { state, tension: .3, candidate: now && b < end && !(sure && b >= sure) ? { at: now[0], hits: 0 } : null, kick: 0, events: { breakStart: on(20), dropCandidate: tries.some(([at]) => on(at)), dropConfirmed: tries.some(([, at]) => at && on(at)), falseDrop: !!now && !sure && on(end) } };
};
const play = (tries, until = 60) => { const E = S.newPalmEar(), f = score(tries), out = []; for (let i = 0; i < until / DB; i++) { const b = i * DB, M = S.palmHear(E, f(b), .3, DB); out.push({ b, state: E.state, led: S.palmLed(M)?.state, sure: E.confirmed, wave: S.palmWave(M, palms), age: E.release }); } return out; };
const near = (l, b) => l.reduce((a, c) => (Math.abs(c.b - b) < Math.abs(a.b - b) ? c : a));

test("a false drop at 32, real kicks from 37 and a certain return at 39: the return is full, on every palm, once", () => {
  const l = play([[32, 0], [37, 39]]), at = near(l, 39);
  assert.ok(at.sure); at.wave.power.forEach((p, i) => assert.ok(p > .98, `${roles[i]} has ${p}`)); assert.ok(at.wave.age < .05, `its way begins at ${at.wave.age}`);
  assert.equal(l.filter((q) => q.sure).length, 1); assert.equal(l.filter((q, i) => i && q.wave.power[0] > l[i - 1].wave.power[0] + .2).length, 1);
  const after = l.filter((q) => q.b >= 39 && q.b < 47); after.slice(1).forEach((q, i) => assert.ok(q.wave.power[3] <= after[i].wave.power[3] + 1e-9, "it only falls from there"));
  assert.equal(near(l, 44).state, "return"); assert.equal(near(l, 48).state, "groove"); assert.ok(near(l, 48).wave.power.every((p) => p === 0));
});
test("a first kick that is not certain shows on one crown alone, weaker, and moves neither the look nor the others", () => {
  for (const tries of [[[32, 0]], [[32, 0], [37, 39]]]) for (const q of play(tries).filter((q) => q.b > 31.9 && q.b < 38.9)) {
    assert.deepEqual(q.wave.power.map((p, i) => (p > 0 ? i : -1)).filter((i) => i >= 0 && i !== 3), [], `beat ${q.b}`); assert.ok(q.wave.power[3] <= .5); assert.ok(["break", "build"].includes(q.led), `the look follows ${q.led}`);
  }
  const l = play([[32, 0]]); assert.ok(near(l, 32.1).wave.power[3] > .3); assert.ok(near(l, 36.5).wave.power[3] < .05, "and sinks back"); assert.ok(!l.some((q) => q.sure));
  assert.equal(S.palmWave(S.palmHear(Object.assign(S.newPalmEar(), { try: 0, trying: 1, tried: 1 }), score([])(1), .3, DB), [{ role: "far", hub: false }, { role: "far", hub: true }]).power[0], 0, "without a first crown the first one with a middle shows it");
});
test("two certain returns close together are one; one after eight beats is a new one; without sound nothing is left waiting", () => {
  const E = S.newPalmEar(), step = (events, state = "drop") => S.palmHear(E, state && { state, tension: 0, candidate: null, events: { dropCandidate: false, dropConfirmed: false, ...events } }, .3, .5), seen = [];
  for (let i = 0; i < 40; i++) { step({ dropConfirmed: [0, 6, 20].includes(i) }); if (E.confirmed) seen.push(i); } assert.deepEqual(seen, [0, 20]);
  step({ dropCandidate: true }); assert.equal(S.palmHear(E, null, 0, .1), null); for (let i = 0; i < 12; i++) step({}, "groove"); assert.ok(S.palmWave(E, palms).power.every((p) => p === 0));
});
test("the real ear on made sound: a kick that is alone in a break, and then a groove, give one full return", () => {
  const M = engine(), m = M.newMusic(), piece = music([{ beats: 8, pad: .3 }, { beats: 48, kick: .9, hats: .3 }, { beats: 16, pad: .4 }, { beats: 1, kick: .9, pad: .4 }, { beats: 9, pad: .4 }, { beats: 32, kick: .9, hats: .3 }], { bpm: 120 }), E = S.newPalmEar(), out = [];
  measure(piece).forEach((s, i) => { M.musicHear(m, s, 120); const f = M.musicTake(m, s.at), e = S.palmHear(E, f, .3, 1 / 30); out.push({ b: i / 30, sure: E.confirmed, cand: f.events.dropCandidate, wave: S.palmWave(e, palms) }); });
  const sure = out.filter((q) => q.sure); assert.ok(out.filter((q) => q.cand && q.b > 60).length >= 2, "both first kicks are heard"); assert.equal(sure.length, 1); assert.ok(sure[0].wave.power.every((p) => p > .98)); assert.ok(sure[0].b > 82 && sure[0].b < 86, `${sure[0].b}`);
});
test("a first kick opens one eye and nothing else moves: no crown gets brighter, nothing is squeezed, and the look stays in its break", () => {
  const V = new Function(["paths.js", "lists.js", "palm/cues.js", "objects/table.js", "palm/grove.js", "project.js", "objects/score.js", "objects/voice.js", "objects/tales.js", "objects/wow.js"].map(read).join("\n") + "\n;return {newCanopy,canopyStep,canopyShow0}")();
  const go = (tries) => { const E = S.newPalmEar(), f = score(tries), C = V.newCanopy(), out = []; C.fx.from = C.fx.to = C.fx.target = 16;
    for (let i = 0; i < 38 / DB; i++) { const b = i * DB, M = S.palmHear(E, f(b), .3, DB); V.canopyStep(C, { ...V.canopyShow0(), effect: 16 }, { db: DB, dt: 1 / 60, bpm: 120, kick: 0, high: .2, energy: 1, rest: 0, quiet: M.led === "ambient" || M.led === "break", confirmed: E.confirmed, coming: 0, tick: E.tick, held: false, at: b, bass: .5, heard: true, mood: M.state, tension: M.build }); out.push([C.voice.sparse, C.voice.squeeze, C.score, C.voice.crack]); } return out; };
  const still = go([]), tried = go([[32, 0]]);
  tried.forEach((q, i) => { for (const k of [0, 1, 2]) assert.ok(Math.abs(q[k] - still[i][k]) < 1e-9, `value ${k} at beat ${i * DB}: ${q[k]} for ${still[i][k]}`); });
  assert.ok(Math.max(...tried.map((q) => q[3])) > .9 && !still.some((q) => q[3] > 0), "one eye opens"); assert.ok(tried.at(-1)[3] < .01, "and closes again");
});
