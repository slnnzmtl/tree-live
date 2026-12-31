import test, { after } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync, existsSync } from "node:fs";
import { measure, music } from "./sound.mjs";
import { engine, replay, compare } from "./replay.mjs";
import { openPage } from "./tools.mjs";

// The music engine on generated music: waveforms through the real transform and bands (tests/sound.mjs).
const M = engine(), g = { kick: .9, hats: .3 }, B = 60 / 150;
const heard = new Map();
function hear(parts, options = {}, tempo = options.bpm ?? 150) {
  const key = JSON.stringify([parts, options, tempo]);
  if (!heard.has(key)) { const piece = music(parts, options); heard.set(key, { piece, ...replay(measure(piece), tempo) }); }
  return heard.get(key);
}
const names = (r) => r.events.map(([, name]) => name);
/** Pairs each kick with the first report up to .12 s after it. */
function paired({ piece, kicks }) {
  const left = kicks.map(([at]) => at); let hit = 0;
  for (const k of piece.kicks) { const i = left.findIndex((at) => at > k - .03 && at < k + .12); if (i >= 0) { left.splice(i, 1); hit++; } }
  return { hit, extra: left.length, all: piece.kicks.length };
}
const clean = (name, parts, options, tempo, misses = 0) => { const r = hear(parts, options, tempo), p = paired(r); assert.ok(p.hit >= p.all - misses && p.extra === 0, `${name}: ${p.hit} of ${p.all} kicks, ${p.extra} that are none`); return r; };

test("every kick is heard once, and no note of a bass line is taken for one", () => {
  clean("rolling bass", [{ beats: 48, ...g, bass: "rolling" }]);
  clean("rolling bass as loud as the kick", [{ beats: 48, ...g, bass: "rolling", bassLevel: .9 }], { clip: 2.5 });
  clean("bass on every sixteenth", [{ beats: 48, ...g, bass: "sixteenths", bassLevel: .6 }], { clip: 2 });
  clean("offbeat bass", [{ beats: 48, ...g, bass: "offbeat", bassLevel: .8 }]);
  clean("syncopated bass", [{ beats: 48, ...g, bass: "syncopated", bassLevel: .7 }], { bpm: 138 }, 138, 1);
  clean("with a snare", [{ beats: 48, ...g, bass: "rolling", snare: .5 }]);
  clean("quiet", [{ beats: 32, kick: .028, hats: .009, bass: "rolling", bassLevel: .016 }]);
});

test("music driven into its limit still has kicks", () => {
  const acid = clean("acidcore", [{ beats: 48, kick: 1.4, tail: .22, hats: .3, acid: .35 }], { bpm: 170, clip: 4 }, 170, 1);
  clean("tekno", [{ beats: 64, kick: 1.6, tail: .16, hats: .5, bass: "sixteenths", bassLevel: .35 }], { bpm: 180, clip: 5 }, 180, 1);
  clean("long tails at 190", [{ beats: 64, kick: 1.4, tail: .2, hats: .3, bass: "offbeat" }], { bpm: 190, clip: 3 }, 190, 5);
  // The piece is what the test says: its bass hardly moves.
  const bass = measure(acid.piece).filter((s) => s.at > 2 && s.at < 16).map((s) => s.db[0]);
  assert.ok(Math.max(...bass) - Math.min(...bass) < 7);
});

test("a groove is known within 10 beats, and one kick is heard from the first on", () => {
  const r = hear([{ beats: 48, ...g, bass: "rolling" }]);
  assert.ok(r.kicks[0][0] - r.piece.kicks[0] < .08); assert.deepEqual(r.states.map((s) => s[1]), ["ambient", "groove"]);
  assert.ok((r.states[1][0] - r.piece.kicks[0]) / B < 10);
  for (const [, strength] of r.kicks) assert.ok(strength > .3 && strength <= 1);
});

test("a break is the kick that stays away, whatever the bass does", () => {
  const after = { beats: 24, ...g, bass: "rolling" }, before = { beats: 32, ...g, bass: "rolling" };
  for (const [name, part] of Object.entries({
    "nothing but pads": { pad: .4 }, "the bass rolls on": { bass: "rolling", hats: .3 }, "the bass rolls on under a snare": { bass: "rolling", snare: .5, hats: .3 },
    "a held bass": { bass: "drone", pad: .3 }, "a held bass under a roll of snares": { bass: "drone", snare: .6, roll: true, build: .4 },
  })) {
    const r = hear([before, { beats: 16, ...part }, after]);
    assert.deepEqual(names(r), ["breakStart", "dropCandidate", "dropConfirmed"], name);
    const [start, candidate, confirmed] = r.events.map(([at]) => at), back = r.piece.marks[2][0], away = r.piece.marks[1][0] - B;
    assert.ok((start - away) / B > 1.9 && (start - away) / B < 4, `${name}: ${(start - away) / B} beats after the last kick`);
    assert.ok(candidate - back > 0 && candidate - back < .08, `${name}: ${candidate - back} s after the drop`);
    assert.ok((confirmed - back) / B < 2.3, name);
  }
  // Kicks alone, one or two missing, and music that never had a kick are no break.
  assert.deepEqual(names(hear([before, { beats: 16, kick: .9 }, after])), []);
  assert.deepEqual(names(hear([{ beats: 48, ...g, bass: "rolling", skip: [24, 33, 34] }])), []);
  const none = hear([{ beats: 64, pad: .6, bass: "drone", hats: .2 }]); assert.deepEqual(names(none), []); assert.deepEqual(none.states.map((s) => s[1]), ["ambient"]);
});

test("one kick that comes back alone is a false drop, and the real one is still found, once", () => {
  const r = hear([{ beats: 32, ...g, bass: "rolling" }, { beats: 12, pad: .4 }, { beats: 1, kick: .9 }, { beats: 11, pad: .4 }, { beats: 48, ...g, bass: "rolling" }]);
  assert.deepEqual(names(r), ["breakStart", "dropCandidate", "falseDrop", "dropCandidate", "dropConfirmed"]);
  assert.deepEqual(r.states.map((s) => s[1]), ["ambient", "groove", "break", "drop", "break", "drop", "groove"]);
});

test("the beat follows the music: a tempo that is set wrong, one that moves, and a bass that came first", () => {
  for (const [bpm, set] of [[150, 154.5], [150, 145.5], [150, 141]]) { const r = clean(`${bpm} set as ${set}`, [{ beats: 48, bpm, ...g, bass: "rolling" }], {}, set); assert.ok(Math.abs(60 / r.end.period - bpm) < 1, `${60 / r.end.period}`); }
  const r = clean("from 145 to 155", [{ beats: 32, bpm: 145, ...g, bass: "rolling" }, { beats: 40, bpm: 155, ...g, bass: "rolling" }], {}, 145);
  assert.deepEqual(names(r), []); assert.ok(Math.abs(60 / r.end.period - 155) < 1);
  const at = r.piece.marks[1][0] + 8 * 60 / 155; assert.ok(Math.abs(60 / r.lines.find((l) => l[0] > at)[4] - 155) < 2.5);
  // Bass on the offbeat alone is all the beat there is. Once the kick comes, it is the kick within 8 beats, and that is no break.
  const late = hear([{ beats: 16, hats: .3, bass: "offbeat", bassLevel: .8 }, { beats: 48, ...g, bass: "offbeat", bassLevel: .8 }]), from = late.piece.kicks[8];
  assert.deepEqual(names(late), []); assert.equal(late.kicks.filter(([t]) => t > from - .03).length, 40);
});

test("where three bands cannot tell the kick, it says that it is not sure", () => {
  const r = hear([{ beats: 48, ...g, bass: "rolling", acid: .8 }], { clip: 2 });
  assert.ok(r.end.confidence < .4); assert.deepEqual(r.states.map((s) => s[1]), ["ambient"]); assert.deepEqual(names(r), []);
});

test("a stall, uneven times and measurements that are repeated change nothing", () => {
  const parts = [{ beats: 32, ...g, bass: "rolling" }, { beats: 16, pad: .4 }, { beats: 24, ...g, bass: "rolling" }], piece = music(parts), whole = hear(parts);
  // .2 s without a measurement: the kick in it is lost, and no other comes in its place.
  const [k] = piece.kicks.slice(20), stalled = replay(measure(piece).filter((s) => s.at < k - .05 || s.at > k + .15), 150);
  assert.deepEqual(stalled.events.map((e) => e[1]), names(whole)); assert.ok(stalled.kicks.length >= whole.kicks.length - 1 && stalled.kicks.length <= whole.kicks.length);
  assert.ok(stalled.kicks.filter(([at]) => at > k - .05 && at < k + .3).length <= 1);
  // The Mac app: about 80 a second, never quite in time, and the frames in between see the last one again.
  const times = []; for (let t = .01, i = 0; t < piece.seconds; i++) { times.push(t); t += .0125 + .006 * Math.sin(i * 2.4) * Math.sin(i * .7); }
  const uneven = measure(piece, { times }), twice = uneven.flatMap((s) => [s, { ...s }]);
  const a = replay(uneven, 150), b = replay(twice, 150);
  assert.deepEqual(b.kicks, a.kicks); assert.deepEqual(b.events, a.events); assert.deepEqual(a.events.map((e) => e[1]), names(whole));
  assert.equal(paired({ piece, kicks: a.kicks }).extra, 0); assert.equal(paired({ piece, kicks: a.kicks }).hit, piece.kicks.length);
  // At 30 a second as well.
  assert.deepEqual(replay(measure(piece, { rate: 30 }), 150).events.map((e) => e[1]), names(whole));
});

test("frames that take twice as long bring no break, no drop and no kick that is none", () => {
  // A show under load: one frame in ten or in four takes 33 ms, and each comes up to 1.5 ms early or late. The click of a kick lasts 20 ms, so it can fall between two measurements: that kick is lost, and nothing else comes of it.
  const random = (a) => () => { a = a + 0x6d2b79f5 >>> 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
  for (const [name, bpm, more, options] of [["kick and hats", 128, {}], ["offbeat bass", 143, { bass: "offbeat", bassLevel: .8 }], ["rolling bass as loud as the kick", 150, { bass: "rolling", bassLevel: .9 }, { clip: 2.5 }], ["bass on every sixteenth", 150, { bass: "sixteenths", bassLevel: .6 }, { clip: 2 }], ["syncopated bass", 138, { bass: "syncopated", bassLevel: .7 }]]) {
    const piece = music([{ beats: 300, bpm, ...g, ...more }], { bpm, ...options });
    for (const [share, least] of [[.1, .9], [.25, .75]]) for (const seed of [2, 7, 9]) {
      const r = random(seed * 9176 + 13), times = []; for (let t = .02 + r() / 60; t < piece.seconds; t += r() < share ? 2 / 60 : 1 / 60) times.push(t + (r() - .5) * .003);
      const o = replay(measure(piece, { times }), bpm), p = paired({ piece, kicks: o.kicks }), run = `${name}, ${share * 100}% of the frames, run ${seed}`;
      assert.deepEqual(o.events.map((e) => [Math.round(e[0]), e[1]]), [], run); assert.ok(p.hit >= p.all * least && p.extra <= p.all * .02, `${run}: ${p.hit} of ${p.all} kicks, ${p.extra} that are none`);
    }
  }
});

test("the kick that comes back is a drop while the bass rolls on through the break, wherever the measurements fall, and with slow frames", () => {
  for (const [name, bpm, x] of [["rolling", 150, { bass: "rolling" }], ["a quieter one", 140, { bass: "rolling", bassLevel: .5 }], ["offbeat", 143, { bass: "offbeat", bassLevel: .5 }]]) {
    const piece = music([{ beats: 32, bpm, ...g, ...x }, { beats: 16, bpm, ...x, hats: .3 }, { beats: 24, bpm, ...g, ...x }], { bpm }), back = piece.marks[2][0];
    for (let phase = 0; phase < 8; phase++) {
      const r = replay(measure(piece, { times: Array.from({ length: Math.floor(piece.seconds * 60) - 1 }, (_, i) => (i + 1 + phase / 8) / 60) }), bpm);
      assert.deepEqual(r.events.map((e) => e[1]), ["breakStart", "dropCandidate", "dropConfirmed"], `${name}, ${phase}/8 of a frame`); assert.ok(r.events[1][0] - back > 0 && r.events[1][0] - back < .08, `${name}, ${phase}/8: ${r.events[1][0] - back}`);
    }
  }
  // A break is still told as soon, although a slow frame may hide a kick.
  const piece = music([{ beats: 32, ...g, bass: "rolling" }, { beats: 16, bass: "rolling", hats: .3 }, { beats: 24, ...g, bass: "rolling" }]), times = []; for (let t = .01, i = 0; t < piece.seconds; i++) { times.push(t); t += i % 9 === 4 ? 2 / 60 : 1 / 60; }
  const r = replay(measure(piece, { times }), 150), late = (r.events[0][0] - piece.marks[1][0]) / B + 1; assert.deepEqual(r.events.map((e) => e[1]), ["breakStart", "dropCandidate", "dropConfirmed"]); assert.ok(late < 4.2, `${late} beats after the last kick`);
});

test("an input that is lost and comes back is no break and no drop", () => {
  const piece = music([{ beats: 72, ...g, bass: "rolling" }]), all = measure(piece);
  for (const [name, change] of Object.entries({
    "no measurements": (s) => s.at < 12 || s.at > 18 ? s : null, "silence": (s) => s.at < 12 || s.at > 18 ? s : { at: s.at, db: [-100, -100, -100], amp: 0 }, "the noise of a loose plug": (s) => s.at < 12 || s.at > 18 ? s : { at: s.at, db: [-84, -90, -95], amp: .0002 },
  })) {
    const r = replay(all.map(change).filter(Boolean), 150);
    assert.ok(!names(r).some((n) => n.startsWith("drop")), `${name}: ${names(r)}`); assert.ok(r.states.some((s) => s[1] === "none") || name === "no measurements"); assert.equal(r.states.at(-1)[1], "groove", name);
  }
});

test("the first kick of an input is heard, wherever in a kick the one before it stopped", () => {
  const all = measure(music([{ beats: 16, ...g, bass: "rolling" }])), first = replay(all, 150).kicks[0][0];
  for (let stop = 300; stop < 330; stop++) {
    const m = M.newMusic(); for (const s of all.slice(0, stop)) M.musicHear(m, s, 150);
    // The next one comes 15 s later: a hole like that is a lost input.
    M.musicTake(m, all[stop].at); let heard = null;
    for (const s of all) { M.musicHear(m, { ...s, at: s.at + 20 }, 150); if (M.musicTake(m, s.at + 20).kick) { heard = s.at; break; } }
    assert.equal(heard, first, `stopped at ${all[stop].at.toFixed(2)} s`);
  }
});

test("a kick and an event are handed out once, and tension grows with a build-up only", () => {
  const m = M.newMusic(), [s] = [{ at: 0, db: [-60, -60, -80] }]; M.musicHear(m, s, 150);
  for (let i = 1; i < 20; i++) M.musicHear(m, { at: i / 60, db: [-60, -60, -80] }, 150);
  M.musicHear(m, { at: .4, db: [-20, -25, -50] }, 150); assert.ok(M.musicTake(m, .4).kick > 0); assert.equal(M.musicTake(m, .41).kick, 0);
  const parts = [{ beats: 32, ...g, bass: "rolling" }, { beats: 16, pad: .4 }, { beats: 16, pad: .4, build: .6 }, { beats: 16, ...g, bass: "rolling" }], r = hear(parts), most = (a, b) => Math.max(...r.lines.filter((l) => l[0] > r.piece.marks[a][0] + 1 && l[0] < (r.piece.marks[b]?.[0] ?? 99)).map((l) => l[3]));
  assert.ok(most(0, 1) < .05, `${most(0, 1)}`); assert.ok(most(2, 3) > .5, `${most(2, 3)}`); assert.ok(most(3) < .3, `${most(3)}`);
});

test("a replay is compared with what was marked by hand", () => {
  const marks = [[10, "break"], [20.4, "drop"], [40, "drop"], [44, "false"]], events = [[10.8, "breakStart"], [20, "dropCandidate"], [20.8, "dropConfirmed"], [30, "breakStart"], [43.5, "dropCandidate"]];
  assert.deepEqual(compare(events, marks), { break: { marked: 1, found: 1, missed: [], extra: [30], late: .8 }, drop: { marked: 2, found: 1, missed: [40], extra: [43.5], late: -.4 }, denied: [43.5] });
});

let page;
after(() => page?.close());
// The loop of the page is kept away from the engine: here the time is that of the piece.
const open = async () => { if (!page) { page = await openPage({ native: true, still: true }); await page.eval("window.hearFrame=soundFrame;soundFrame=()=>{};0"); } };
/** The page hears a piece from the app: every measurement when it comes, and a frame after each. first: what is done after so many seconds. */
async function play(piece, doing = {}) {
  await open();
  const all = measure(piece).map((s) => [s.at, ...s.db, s.amp]);
  await page.eval(`{const all=${JSON.stringify(all)},doing=${JSON.stringify(Object.entries(doing).map(([t, what]) => [+t, what]).sort((a, b) => a[0] - b[0]))},t0=Math.max(hearAt,mus.at??0)+1;
    audioState(true,'Test',[],'');download=(blob,name)=>{window.traced=[name,blob]};hearFrame(1/60,t0*1000);
    for(const [at,a,b,c,amp] of all){while(doing.length&&doing[0][0]<=at)new Function(doing.shift()[1])();native.at=performance.now();hear([a,b,c],amp,t0+at,'app');hearFrame(1/60,(t0+at)*1000)}}0`);
}

test("the Sound tab says what is heard, and an input that is off is no music", async () => {
  const say = () => page.eval("hearShow(hearAt);['hearState','hearEnergy','hearSure'].map(id=>$(id).textContent)");
  await play(music([{ beats: 24, ...g, bass: "rolling" }]));
  const [state, energy, sure] = await say(); assert.match(state, /^Groove · 1\d$/); assert.ok(parseInt(energy) > 50 && parseInt(sure) > 80, `${energy} ${sure}`);
  // The old detector is still there for what it does; this one moves the creature and the stage, which have tests of their own.
  await page.eval("stopAudio();hearFrame(1/60,hearAt*1000+20);0"); assert.deepEqual(await say(), ["No signal", "0%", "0%"]);
});

test("Demo that stands still in a pause is no break, and no drop when the show goes on", async () => {
  await open();
  // 15 s of Demo at 150 BPM, 6 s of pause in which the beat stands still, and 6 s more.
  const [before, events, after] = await page.eval(`(()=>{stopAudio();if(!demo)$('demo').click();setControl('tempo',150);const out=[],was=paused;let t=Math.max(hearAt,mus.at??0)+1;
    const run=(seconds,still)=>{paused=still;for(let i=0;i<seconds*60;i++){t+=1/60;if(!still)beat+=150/3600;hearFrame(1/60,t*1000);for(const k in music.events)if(music.events[k])out.push(k)}};
    run(15,false);const before=music.state;run(6,true);run(6,false);const after=music.state;paused=was;if(demo)$('demo').click();return [before,out,after]})()`);
  assert.equal(before, "groove"); assert.deepEqual(events, []); assert.equal(after, "groove");
});

test("Demo is heard kick for kick, however slow the frames are", async () => {
  await open();
  // Two minutes each. Every frame that takes two is 33 ms, in which the levels of Demo have long passed the top of a kick.
  for (const [bpm, share] of [[133, .1], [150, .25], [174, .25], [128, .5], [150, 1]]) {
    const [kicks, beats, events] = await page.eval(`(()=>{stopAudio();if(!demo)$('demo').click();setControl('tempo',${bpm});let seed=${bpm * 31 + 5},t=Math.max(hearAt,mus.at??0)+1,kicks=0,from=0;const events=[],was=paused;paused=false;const random=()=>(seed=seed*16807%2147483647)/2147483647;
      const run=(seconds)=>{for(const end=t+seconds;t<end;){const dt=(random()<${share}?2:1)/60;t+=dt;beat+=${bpm}/60*dt;hearFrame(dt,t*1000);if(music.kick)kicks++;for(const k in music.events)if(music.events[k])events.push(k)}};
      run(10);kicks=0;from=beat;run(120);const beats=beat-from;paused=was;if(demo)$('demo').click();return [kicks,beats,events]})()`);
    assert.deepEqual(events, [], `${bpm} BPM, ${share * 100}% of the frames slow`); assert.ok(Math.abs(kicks - beats) <= 1.5, `${bpm} BPM, ${share * 100}%: ${kicks} kicks in ${beats} beats`);
  }
});

test("a trace holds what was heard and marked, and its replay finds the same", async () => {
  const piece = music([{ beats: 24, ...g, bass: "rolling" }, { beats: 8, pad: .4 }, { beats: 16, ...g, bass: "rolling" }]), [, away, back] = piece.marks.map((m) => m[0]);
  await play(piece, { 0: "$('traceGo').click()", [away + 1]: "$('traceMarks').querySelector('[data-mark=break]').click()", [back + .3]: "dispatchEvent(new KeyboardEvent('keydown',{code:'KeyV',key:'v',bubbles:true}))", [back + 1]: "$('tempo').value='151';$('tempo').dispatchEvent(new Event('input',{bubbles:true}))" });
  assert.equal(await page.eval("$('traceMarks').hidden"), false); await page.eval("$('traceGo').click();0");
  const [name, text] = await page.eval("window.traced[1].text().then(t=>[window.traced[0],t])"), trace = JSON.parse(text);
  assert.match(name, /^Sound-trace-\d{4}(-\d\d){2}-\d{4}\.json$/); assert.equal(trace.format, "TreeLive-sound-trace"); assert.equal(trace.source, "app"); assert.deepEqual(trace.detector.config, M.MUSIC);
  assert.deepEqual(trace.marks.map((m) => m[1]), ["break", "drop"]); assert.deepEqual(trace.tempo.map((t) => t[1]).slice(-1), [151]); assert.equal(trace.samples[0].length, trace.columns.length);
  const r = replay(trace); assert.equal(r.kicks.length, trace.seen.kicks.length); r.kicks.forEach(([at], i) => assert.ok(Math.abs(at - trace.seen.kicks[i][0]) < .002)); assert.deepEqual(r.events.map((e) => e[1]), trace.seen.events.map((e) => e[1]));
  const c = compare(r.events, trace.marks); assert.deepEqual([c.break.found, c.drop.found, c.drop.extra], [1, 1, []]);
  // Without a recording the keys of the marks do nothing, and without an input there is nothing to record.
  assert.equal(await page.eval("dispatchEvent(new KeyboardEvent('keydown',{code:'KeyV',key:'v',bubbles:true}));trace"), null);
  await page.eval("stopAudio();$('traceGo').click();0"); assert.equal(await page.eval("trace"), null); assert.match(await page.eval("$('msg').textContent"), /Turn on the input/);
  // Turning the input off ends a recording and saves it.
  await play(piece, { 0: "window.traced=null;$('traceGo').click()", 5: "traceStop()" }); assert.ok(await page.eval("window.traced[1].size") > 1000);
});

// Traces of real sets, recorded with “Record trace” and marked by hand, are put into tests/fixtures/sound. There may be none.
const at = new URL("fixtures/sound/", import.meta.url), traces = existsSync(at) ? readdirSync(at).filter((f) => f.endsWith(".json")) : [];
for (const file of traces) test(`the trace ${file}: what was marked is found`, () => {
  const trace = JSON.parse(readFileSync(new URL(file, at))), r = compare(replay(trace).events, trace.marks);
  for (const kind of ["break", "drop"]) assert.ok(r[kind].missed.length <= r[kind].marked * .2 && r[kind].extra.length <= Math.max(1, r[kind].marked * .25), `${kind}: ${JSON.stringify(r[kind])}`);
});
