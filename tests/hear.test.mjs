// What Palm Live makes of the sound: synthetic music goes through the real ear, the mood and the director, 60 frames a second.
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import test from "node:test";
import { SOURCES } from "./tools.mjs";
import { RATE, moods, play, track } from "./music.mjs";

const K = new Function(["cues", "hear", "mood"].map((f) => fs.readFileSync(path.join(SOURCES, "palm", f + ".js"), "utf8")).join("\n")
  + ";return {hearBank,newEar,earHear,earOff,earFacts,clockStep,newMood,moodStep,newDirector,direct,directed,releaseOf,palmState}")();
const names = (log) => moods(log).map((m) => m[0]), at = (log, state) => moods(log).find((m) => m[0] === state)?.[1], returns = (log) => log.filter((l) => l.returned).length;
const bpm = (log, time) => log.find((l) => l.time >= time).bpm;
const near = (a, b, by, what) => assert.ok(Math.abs(a - b) <= by, `${what}: ${a}, not ${b}`);

test("steady kicks give their tempo and their beat, whatever tempo was set by hand", () => {
  for (const [tempo, hint, more] of [[150, 120, {}], [145, 120, { rolling: .3 }], [128, 174, {}], [174, 120, {}]]) {
    const t = track(40).room(.006); t.four(1, 40, tempo, more); const log = play(K, t.out, { tempo: hint, beat: .4 });
    assert.deepEqual(names(log), ["ambient", "groove"], `${tempo}`); assert.ok(at(log, "groove") < 8, `groove after ${at(log, "groove")} s`);
    near(bpm(log, 39), tempo, .5, "tempo"); assert.equal(returns(log), 0);
    // The clock of the show stands on the kick itself, not only on the ear's idea of it.
    for (const l of log.filter((l) => l.time > 20)) { const b = (l.time - 1) * tempo / 60; near(((l.beat - b) % 1 + 1.5) % 1, .5, .12, `beat at ${l.time}`); }
  }
});

test("the bass between the kicks hides them at no tempo, rolling, bright or on the offbeat", () => {
  for (const [name, more] of [["quiet", { rolling: .15 }], ["loud", { rolling: .4 }], ["bright", { saw: .3 }], ["offbeat", { offbeat: .4 }]]) for (const tempo of [122, 130, 138, 146, 150]) {
    const t = track(20).room(.006); t.four(1, 20, tempo, more); const log = play(K, t.out).filter((l) => l.time > 10), what = `${name} at ${tempo}`;
    assert.ok(log.every((l) => l.state === "groove") && log.filter((l) => l.sure > .5).length > .95 * log.length, what); near(log.at(-1).bpm, tempo, .6, what);
    near(log.filter((l) => l.kick).length, 10 * tempo / 60, 2, `kicks, ${what}`); for (const l of log) near((((l.time - 1) * tempo / 60 - l.beat) % 1 + 1.5) % 1, .5, .15, `beat, ${what}, ${l.time}`);
  }
});

test("the tempo set by hand decides between a tempo and its half", () => {
  const t = track(20).room(.004); t.four(1, 20, 174);
  near(bpm(play(K, t.out, { tempo: 174 }), 19), 174, .6, "by 174"); near(bpm(play(K, t.out, { tempo: 87 }), 19), 87, .4, "by 87");
});

test("a set that changes its tempo is followed, and the clock never runs backwards or jumps", () => {
  const t = track(70).room(.004); const a = t.four(1, 35, 124); t.four(a, 70, 138); const log = play(K, t.out);
  near(bpm(log, 30), 124, .5, "before"); near(bpm(log, 50), 138, .5, "after"); assert.deepEqual(names(log), ["ambient", "groove"]); assert.equal(returns(log), 0);
  log.slice(1).forEach((l, i) => { const d = l.beat - log[i].beat; assert.ok(d > 0 && d < 1.35 * 138 / 3600, `${d} at ${l.time}`); });
});

test("speech, the noise of a room and silence are no music", () => {
  for (const seed of [1, 2, 3, 4, 5]) {
    assert.deepEqual(names(play(K, track(45, seed).room(.004).speech(1, 45).out)), ["ambient"], `speech ${seed}`);
    assert.deepEqual(names(play(K, track(45, seed).room(.05).out)), ["ambient"], `room ${seed}`);
  }
  const still = play(K, track(20).out); assert.deepEqual(names(still), ["ambient"]); assert.ok(still.every((l) => !l.kick && l.D.kick === 0));
});

test("a break, a build and the return of the kick follow each other", () => {
  const P = 60 / 140, t = track(100).room(.004), a = t.four(1, 30, 140), back = a + 64 * P; t.pad(a, back).riser(a + 40 * P, back); t.four(back, 100, 140);
  const log = play(K, t.out); assert.deepEqual(names(log), ["ambient", "groove", "break", "build", "return", "groove"]);
  // Two to four beats without a kick are a break. The return is there with the first kick, and is sure of itself after some more.
  assert.ok(at(log, "break") - a < 4 * P, `${at(log, "break") - a}`); near(log.find((l) => l.returned).time, back, .08, "return"); assert.equal(returns(log), 1);
  const first = log.find((l) => l.returned), later = log.find((l) => l.time > back + 5 * P); assert.ok(!first.firm && later.firm);
  assert.ok(log.find((l) => l.time > back - .1).build > .3 && log.find((l) => l.time > a + 30 * P).build < .1);
});

test("slow frames and a page that hangs for a moment change nothing in what the music is", () => {
  const P = 60 / 138, t = track(75).room(.004), a = t.four(1, 30, 138, { rolling: .15 }), back = a + 48 * P; t.pad(a, back).riser(a + 28 * P, back); t.four(back, 75, 138);
  for (const more of [{ fps: 30 }, { fps: 7 }, { fps: 60, stall: [15.1, 1.4] }]) { const log = play(K, t.out, more); assert.deepEqual(names(log), ["ambient", "groove", "break", "build", "return", "groove"], `${JSON.stringify(more)} ${JSON.stringify(moods(log))}`); near(log.find((l) => l.returned).time, back, .2, "return"); }
});

test("a long breakdown still has its build and its return", () => {
  const P = 60 / 138, t = track(95).room(.004), a = t.four(1, 20, 138), back = a + 128 * P; t.pad(a, back).riser(back - 32 * P, back); t.four(back, 95, 138);
  const log = play(K, t.out); assert.deepEqual(names(log), ["ambient", "groove", "break", "build", "return", "groove"]); near(log.find((l) => l.returned).time, back, .08, "return");
});

test("kicks that are only turned down are still a groove, and coming back from that is no return", () => {
  for (const kicks of [.3, .15]) { const t = track(60).room(.004), a = t.four(1, 25, 130), b = t.four(a, 42, 130, { kicks }); t.four(b, 60, 130); const log = play(K, t.out); assert.equal(returns(log), 0); assert.ok(log.filter((l) => l.time > 29).every((l) => l.state === "groove"), `${kicks} ${JSON.stringify(moods(log))}`); }
});

test("a groove that goes on, and one with a bar left out, has no drop", () => {
  const P = 60 / 130, t = track(120).room(.004); let a = 1;
  for (let i = 0; i < 6; i++) { a = t.four(a, a + 28 * P, 130); t.pad(a, a + 4 * P); a += 4 * P; } t.four(a, 120, 130);
  assert.equal(returns(play(K, t.out)), 0);
});

test("a shout into a break is over again after a moment and never becomes a sure return", () => {
  for (const seed of [1, 2, 3]) {
    const P = 60 / 130, t = track(60, seed).room(.004), a = t.four(1, 30, 130); t.pad(a, 60).speech(a + 12 * P, a + 15 * P, .5); const log = play(K, t.out);
    assert.ok(log.every((l) => !l.firm), `firm, seed ${seed}`); assert.ok(returns(log) <= 1); assert.equal(log.find((l) => l.time > a + 24 * P).state, "break");
  }
});

test("one bang louder than everything does not make the ear deaf", () => {
  const t = track(40).room(.004); t.four(1, 40, 130, { kicks: .12 }); t.kick(20.1, .9); const log = play(K, t.out);
  assert.deepEqual(names(log), ["ambient", "groove"]); near(bpm(log, 30), 130, .5, "tempo");
});

test("when the music stops the show becomes quiet, and a quiet passage keeps the tempo", () => {
  const stop = track(60).room(.004); stop.four(1, 30, 130); const log = play(K, stop.out); assert.deepEqual(names(log), ["ambient", "groove", "break", "ambient"]);
  const P = 60 / 130, soft = track(60).room(.002), a = soft.four(1, 30, 130); soft.pad(a, a + 24 * P, .02); soft.four(a + 24 * P, 60, 130); const quiet = play(K, soft.out);
  near(bpm(quiet, a + 20 * P), 130, .5, "tempo in the passage"); assert.equal(quiet.at(-1).state, "groove");
});

test("an input that is pulled out leaves a quiet show that runs on, and music is found again afterwards", () => {
  const t = track(85).room(.004); t.four(1, 85, 130); const log = play(K, t.out, { unplug: [30, 55] });
  assert.deepEqual(names(log), ["ambient", "groove", "break", "ambient", "groove"]); assert.ok(at(log.filter((l) => l.time > 31), "ambient") < 41); assert.equal(returns(log), 0);
  const out = log.filter((l) => l.time > 45 && l.time < 54); near((out.at(-1).beat - out[0].beat) / (out.at(-1).time - out[0].time) * 60, 130, 1, "free-running tempo"); assert.ok(out.every((l) => l.D.kick < .01));
});

test("an input that comes back while the music plays is no return, however long it was away", () => {
  const t = track(50).room(.004); t.four(1, 50, 130); for (const away of [2, 4, 6, 9]) { const log = play(K, t.out, { unplug: [22, 22 + away] }); assert.equal(returns(log), 0, `${away} s`); assert.equal(log.at(-1).state, "groove"); }
});

test("nothing on the palms jumps, whatever the music does", () => {
  const palms = ["left", "right", "reveal", "echo", "far"].map((role, i) => ({ role, mid: 300 * i + 200 }));
  const P = 60 / 140, t = track(100).room(.004), a = t.four(1, 30, 140), back = a + 64 * P; t.pad(a, back).riser(a + 40 * P, back); t.four(back, 85, 140);
  const log = play(K, t.out, { unplug: [90, 95] }); let was = null, most = 0;
  for (const l of log) {
    const s = K.directed(l.D, l.beat, palms), now = [...s.looks, ...s.palms.map((p) => p.level)]; assert.ok(now.every((v) => v >= 0 && v <= 1.001), JSON.stringify(now));
    if (was) now.forEach((v, i) => (most = Math.max(most, Math.abs(v - was[i])))); was = now;
  }
  // The return may take a beat; a frame is a twenty-sixth of it.
  assert.ok(most < .12, `${most}`);
});

test("a steady groove changes its look every few bars, at a cut that is on the way for four beats", () => {
  const t = track(120).room(.004); t.four(1, 120, 140); const cuts = play(K, t.out).filter((l) => l.D.cut).map((l) => l.beat);
  assert.ok(cuts.length >= 6, `${cuts}`); cuts.slice(2).forEach((b, i) => assert.ok(b - cuts[i + 1] >= 7.9 && b - cuts[i + 1] <= 32.1, `${cuts}`));
});

test("without a microphone the director gives exactly the round of the cues", () => {
  const palms = [{ role: "left", mid: 300 }, { role: "far", mid: 1200 }], D = K.newDirector(); let beat = 0;
  for (let i = 0; i < 9000; i++) { beat += 1 / 30; K.direct(D, null, null, 1 / 30); if (i % 100 === 0) assert.deepEqual(K.directed(D, beat, palms), K.palmState(D.layers[0].at, beat, palms)); }
  near(D.layers[0].at, beat, 1e-6, "place"); assert.equal(D.layers.length, 1); assert.equal(D.energy, 1);
});
