// WOW: one story by surprise, when it comes, how long it stays, and everything it has to give way to. Nothing here waits for real minutes.
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import test from "node:test";
import { SOURCES } from "./tools.mjs";

const read = (f) => fs.readFileSync(path.join(SOURCES, f), "utf8");
const S = new Function(["paths.js", "lists.js", "palm/cues.js", "objects/table.js", "palm/grove.js", "project.js", "objects/score.js", "objects/voice.js", "objects/tales.js", "objects/wow.js"].map(read).join("\n") +
  ";return {newCanopy,canopySeat,canopyStep,canopyPick,canopyShow0,canopySets,wowTurn,wowFit,WOW_CALLS,WOW_REST,TALE,taleBeats,VOICE}")();
const T = S.TALE, grove = { objects: [0, 1, 2].map((i) => ({ id: "c" + i, i, zone: i, phase: 0, delay: 0, gain: 1, small: false, centre: [320 + 640 * i, 500, 300], anchor: null })), light: [], creature: [], faults: [] };
const show = (over) => ({ ...S.canopyShow0(), auto: true, set: "both", bars: 128, ...over });
function play(C, o, beats, f = () => ({}), look = () => {}, bpm = 150) {
  const db = bpm / 3600, from = C.at ?? 0; let b = from; const till = from + beats;
  while (b < till) { S.canopyStep(C, o, { db, dt: 1 / 60, bpm, kick: Math.exp(-5 * (b % 1)), high: .1, energy: 1, rest: 0, quiet: false, confirmed: false, coming: 0, held: false, at: b, bass: .5, heard: true, mood: "groove", tension: 0, ...f(b, db) }); look(C, b); b += db; C.at = b; } return C;
}
const calm = { kick: 0, mood: "break", quiet: true };
/** A show that plays Deep Tide, with WOW on and its window open. */
function ready(over = {}) { const C = S.newCanopy(); C.at = 0; S.canopySeat(C, grove); S.canopyPick(C, 2); C.fx.from = C.fx.to = 2; C.wow.dice = () => .4; play(C, show(over), 20); S.wowTurn(C); C.wow.rest = .001; return C; }
const on = (C) => C.wow.id >= 0;

test("it is off until somebody turns it on, then quiet for 3 to 7 minutes, and a window without a moment closes again", () => {
  const C = S.newCanopy(); S.canopySeat(C, grove); play(C, show(), 40, () => calm); assert.ok(!C.wow.on && !on(C));
  S.wowTurn(C); assert.ok(C.wow.rest >= 180 && C.wow.rest <= 420); for (const [d, s] of [[0, 180], [1, 420]]) { const D = S.newCanopy(); D.wow.dice = () => d; S.wowTurn(D); assert.equal(D.wow.rest, s); }
  play(C, show(), 60, () => calm); assert.ok(!on(C), "quiet, whatever the music does");
  const D = ready(); let most = 0; play(D, show({ bars: 1e9 }), 160, undefined, (C) => { assert.ok(!on(C)); most = Math.max(most, C.wow.open); }); assert.ok(most > 59 && most <= 60); assert.ok(D.wow.open === 0 && D.wow.rest > 100, "skipped, and quiet anew");
});

test("whole passes between 5 and 15 seconds, by the tempo; what fits in no number of them is left out", () => {
  const f = (id, bpm) => { const o = S.wowFit(id, bpm, bpm >= 172 ? 2 : 1); return o && [o.passes, +o.seconds.toFixed(1)]; };
  assert.deepEqual([120, 150, 174].map((b) => f(T.shift, b)), [[2, 8], [2, 6.4], [1, 5.5]]); assert.deepEqual([120, 150, 174].map((b) => f(T.hunt, b)), [[1, 8], [1, 6.4], [1, 11]]); assert.deepEqual([120, 150, 174].map((b) => f(T.sea, b)), [null, [1, 12.8], null]);
  for (let b = 60; b <= 220; b++) for (const id of Object.values(S.WOW_CALLS).flat()) { const o = S.wowFit(id, b, b >= 172 ? 2 : 1); if (o) assert.ok(o.seconds >= 5 - 1e-6 && o.seconds <= 15 + 1e-6 && Number.isInteger(o.passes), `${id} at ${b}`); }
  assert.ok(!Object.values(S.WOW_CALLS).flat().includes(T.gods), "never Sleeping Gods"); assert.equal(S.wowFit(T.gods, 120, 1), null);
});

test("each moment calls its own: a break that begins, percussion that comes up, and a certain return, once it was seen in full", () => {
  const got = (C, f, n = 60) => { let id = -1, at = 0; play(C, show({ bars: 1e9 }), n, f, (C, b) => { if (id < 0 && on(C)) { id = C.wow.id; at = b; } }); return [id, at]; };
  const [a, at] = got(ready(), (b) => (b < 24 ? {} : calm)); assert.ok(S.WOW_CALLS.break.includes(a)); assert.ok(at % 4 > 3.1, "over the last beat of a bar");
  assert.ok(S.WOW_CALLS.groove.includes(got(ready(), (b) => ({ high: b < 30 ? .05 : .5 }))[0])); assert.equal(got(ready(), () => ({ high: .11 }))[0], -1, "steady percussion calls nothing"); { const D = ready(); D.wow.fast = D.wow.slow = 0; D.wow.heard = false; assert.equal(got(D, () => ({ high: .6 }))[0], -1, "nor does sound that begins"); }
  const [c, back] = got(ready(), (b, db) => ({ confirmed: b >= 30 && b < 30 + db })); assert.ok(S.WOW_CALLS.back.includes(c)); assert.ok(back >= 38, `the return has its eight beats: ${back}`);
  // Never the same twice: with the dice always alike.
  const C = ready(), l = []; for (let k = 0; k < 6; k++) { C.wow.rest = .001; C.voice.state = "groove"; const t = C.at; play(C, show({ bars: 1e9 }), 60, (b) => (b > t + 10 && b < t + 30 ? calm : {}), (C) => { if (on(C) && l.at(-1)?.[1] !== k) l.push([C.wow.id, k]); }); } assert.ok(l.length >= 5); l.slice(1).forEach(([id], i) => assert.notEqual(id, l[i][0]));
});

test("it lies over the look and leaves it alone: same effect, its own clock, and Auto has counted on", () => {
  const run = (wow) => { const C = ready(); if (!wow) S.wowTurn(C); const seen = [], len = []; play(C, show(), 70, (b) => (b > 24 && b < 44 ? calm : {}), (C, b) => { if (C.fx.to >= 24) len.push(b); seen.push(C.fx.target); }); return { C, seen, len }; }, a = run(true), b = run(false);
  assert.ok(a.len.length > 0 && b.len.length === 0); const secs = (a.len.at(-1) - a.len[0]) / 150 * 60; assert.ok(secs >= 5 && secs <= 15.5, `${secs} s`);
  assert.deepEqual(a.seen, b.seen); assert.equal(a.C.fx.to, b.C.fx.to); assert.ok(Math.abs(a.C.fx.time - b.C.fx.time) < 1e-9 && a.C.fx.age === b.C.fx.age); assert.ok(a.C.wow.rest > 100, "quiet begins anew");
  // A look that is played by voices goes on where it would be.
  const C = ready(); S.canopyPick(C, S.VOICE.hole); play(C, show(), 5); const at = C.voice.entered[S.VOICE.hole], hole = C.voice.holeAt; let was = false; play(C, show(), 45, (b) => (b > 28 && b < 40 ? calm : {}), (C) => { was ||= on(C); }); assert.ok(was); assert.deepEqual([C.fx.to, C.voice.entered[S.VOICE.hole], C.voice.holeAt], [S.VOICE.hole, at, hole]);
});

test("no story that would not end before the next change, or before the New Year", () => {
  const seen = (over, f) => { const C = ready(over); let n = 0; play(C, show(over), 24, (b) => ({ ...(b > 22 ? calm : {}), ...f }), () => { n += on(C); }); return n > 0; };
  assert.ok(seen({}, { left: 60 })); assert.ok(!seen({}, { left: 12 })); assert.ok(!seen({}, { until: 5 })); assert.ok(seen({}, { until: 60 }));
});

test("it says why it waits, and nothing starts then", () => {
  for (const [why, change, f] of [["Auto off", (C, o) => { o.auto = false; }], ["no audio", () => {}, { heard: false }], ["Solo", (C) => { C.solo = 1; C.soloAt = 1e9; }], ["Focus", (C) => { C.focus = [1, 1]; C.focusAt = 1e9; }], ["Hold", (C) => { C.hold.colour = true; }], ["draft", () => {}, { stop: "draft" }], ["New Year", () => {}, { fire: true }], ["a story", (C) => S.canopyPick(C, T.gods)]]) {
    const C = ready(), o = show(); change(C, o); play(C, o, 30, (b) => ({ ...(b > 22 ? calm : {}), ...f }), () => assert.ok(!on(C), why)); assert.equal(C.wow.why, why);
  }
});

/** A show in which a story of WOW has just begun, in a break that began at beat 24. */
const playing = (over) => { const C = ready(over); let go = true; while (go) play(C, show(over), .5, (b) => (b > 24 ? calm : {}), () => { if (C.at > 60) throw Error("nothing began"); if (on(C) && C.fx.fade >= 1) go = false; }); return C; };
test("a break that ends early: a false drop at 32 starts and stops nothing, the certain one at 39 ends the story at once", () => {
  const C = ready(), ids = []; C.wow.dice = () => .99; let t = 0;
  play(C, show(), 60, (b, db) => ({ ...(b < 24 ? {} : b < 32 ? calm : b < 33 ? { mood: "return", tick: 1, coming: 1 } : b < 39 ? calm : { mood: "return" }), confirmed: b >= 39 && b < 39 + db }), (C, b) => { ids.push([b, C.wow.id, C.fx.to, C.fx.fade]); });
  const from = ids.find((q) => q[1] >= 0); assert.equal(from[1], T.sea, "one that would play on until 60"); assert.ok(ids.filter((q) => q[0] > from[0] && q[0] < 39).every((q) => q[1] === T.sea), "the false one changes nothing");
  t = ids.find((q) => q[0] > 39 && q[2] === 2 && q[3] === 1)?.[0]; assert.ok(t - 39 < .6, `gone in ${t - 39} beats`); assert.ok(ids.filter((q) => q[0] > 39.6 && q[0] < 47).every((q) => q[2] === 2), "the return is seen in full");
});

test("without sound the pass that plays is the last one; the New Year ends it at once; a click goes back early", () => {
  const C = playing(), l = S.taleBeats(C.wow.id); play(C, show(), 40, () => ({ ...calm, heard: false, mood: "" }), (C) => { if (on(C)) assert.ok((C.voice.told[C.wow.id] ?? 0) <= l + .1); }); assert.ok(!on(C)); assert.equal(C.wow.why, "no audio"); assert.equal(C.fx.to, 2);
  const two = playing(); two.wow.passes = 3; play(two, show(), l + 1, () => ({ ...calm, heard: false, mood: "" })); assert.ok(!on(two), "not three of them");
  for (const end of [(C) => play(C, show(), 1, () => ({ ...calm, fire: true })), (C) => { S.wowTurn(C); play(C, show(), 1, () => calm); }]) { const D = playing(); end(D); assert.ok(!on(D) && D.wow.on); assert.deepEqual([D.fx.to, D.fx.fade], [2, 1]); }
  const E = playing(); S.wowTurn(E); S.wowTurn(E); play(E, show(), 1); assert.ok(!E.wow.on, "the click after that turns it off");
});

test("what somebody plays takes over directly, from the story and not by way of the look before; and a stop while it comes in turns round without a jump", () => {
  const C = playing(); S.canopyPick(C, 9); assert.ok(!on(C)); const l = []; play(C, show(), 3, undefined, (C) => l.push([C.fx.from, C.fx.to, C.fx.fade])); assert.ok(l.every(([a, b]) => b === 9 && (a >= 24 || a === 9))); assert.equal(C.fx.fade, 1);
  const D = ready(); let part = null; while (part === null) play(D, show(), .1, (b) => (b > 24 ? calm : {}), () => { if (on(D) && D.fx.fade > .3 && D.fx.fade < .6) part = D.fx.fade; }); const f = D.fx.fade; S.wowTurn(D); assert.ok(D.fx.to === 2 && Math.abs(D.fx.fade - (1 - f)) < 1e-9);
});

test("led by the music, the look under it still follows the music", () => {
  const C = ready({ set: "story" }), o = show({ set: "story" }); let seen = false; play(C, o, 50, (b) => (b > 24 && b < 48 ? calm : {}), (C) => { if (on(C) && b4(C)) seen = true; }); function b4(C) { return C.fx.target === S.VOICE.minds; } assert.ok(seen); assert.equal(C.wow.id, -1);
});

test("the treble of the music alone counts, not how the show weighs it; and a surprise that crosses 172 BPM keeps its length", () => {
  const C = ready(); C.wow.fast = C.wow.slow = .3; play(C, show({ bars: 1e9 }), 150, (b) => ({ high: b < 100 ? .12 : .3, treble: .3, mood: b < 100 ? "ambient" : "groove" }), () => assert.ok(!on(C)));
  const D = playing(); S.canopyPick(D, 2); play(D, show(), 5, undefined, undefined, 171); D.wow.id = T.sea; D.wow.passes = 1; let t = 0; play(D, show(), 20, undefined, undefined, 171); play(D, show(), 60, undefined, () => { if (on(D)) t++; }, 173); assert.ok(20 / 171 * 60 + t / 60 < 15, `${20 / 171 * 60 + t / 60} s`);
});

test("without a crown that has leaves nothing is begun, and it says so", () => {
  const C = ready(), bare = { ...grove, objects: grove.objects.map((o) => ({ ...o })) }; S.canopySeat(C, bare); C.stage = C.stage.map((o) => ({ ...o, crown: false, stem: true })); C.bound = grove; play(C, show(), 30, () => calm, () => assert.ok(!on(C))); assert.equal(C.wow.why, "no crowns");
});
