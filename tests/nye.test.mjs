// The New Year: midnight by the wall clock and once only, the rehearsal and the volleys apart from it, numbers that lie on leaves, and nothing past the gate in the app's renderer or in the page's.
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import test, { after } from "node:test";
import { GROVE, groveMask, groveTable } from "./grove.mjs";
import { SOURCES, draw, groveAtlas, openPage } from "./tools.mjs";

const S = new Function(["paths.js", "lists.js", "palm/cues.js", "objects/table.js", "palm/grove.js", "project.js", "objects/score.js", "objects/voice.js", "objects/tales.js", "objects/wow.js", "objects/nye.js"].map((f) => fs.readFileSync(path.join(SOURCES, f), "utf8")).join("\n") +
  ";return {nyeLids,NYE_STILL,newNye,nyeArm,nyeDisarm,nyeRehearse,nyeVolley,nyeCancel,nyeStep,nyeText,nyeWord,nyePlace,nyeStage,nyeShells,nyeNumbers,nyeInk,nyeAway,resolveObjects,NYE,NYE_TARGET,NYE_FUSE,NYE_SHELL,NYE_TONE,PALM_NYE,PALM_NUMBERS,PALM_HUB,PALM_LIGHT}")();
const at = (t, mono = t) => ({ wall: S.NYE_TARGET + t * 1000, mono: 5e6 + mono * 1000 });
/** Steps through the seconds and gives what each showed. */
const seen = (N, list) => list.map((t) => { const k = typeof t === "number" ? at(t) : at(...t); S.nyeStep(N, k); return N.t === null ? "" : S.nyeText(N.t) || (N.t < 0 ? "in" : "fire"); });
const range = (a, b, d) => Array.from({ length: Math.round((b - a) / d) }, (_, i) => a + i * d);

test("midnight is that of Kolkata", () => {
  assert.equal(new Date(S.NYE_TARGET).toISOString(), "2026-12-31T18:30:00.000Z");
  assert.equal(new Intl.DateTimeFormat("sv", { timeZone: "Asia/Kolkata", dateStyle: "short", timeStyle: "medium" }).format(S.NYE_TARGET), "2027-01-01 00:00:00");
});

test("disarmed nothing happens; armed it counts from 10 to 1, shows the year for four seconds, and is over", () => {
  assert.ok(seen(S.newNye(), range(-20, 40, .1)).every((v) => v === ""));
  const N = S.newNye(); assert.ok(S.nyeArm(N, at(-3600)));
  const l = seen(N, range(-20, 40, .05)), order = l.filter((v, i) => v && v !== l[i - 1]);
  assert.deepEqual(order, ["in", "10", "9", "8", "7", "6", "5", "4", "3", "2", "1", "2027", "fire"]);
  assert.ok(Math.abs(l.filter((v) => v === "2027").length - 80) <= 1 && Math.abs(l.filter((v) => v === "7").length - 20) <= 1);
  assert.deepEqual([N.armed, N.played, N.run], [false, true, ""]); assert.ok(!S.nyeArm(N, at(41)), "midnight is over");
});

test("frames that were lost, a sleep and a clock that was set never play it twice or make up for it", () => {
  const arm = () => { const N = S.newNye(); S.nyeArm(N, at(-600)); return N; };
  // The last frame is two seconds before midnight, the next one six after it.
  assert.deepEqual(seen(arm(), [-3, -2, 6, 6.1]), ["3", "2", "fire", "fire"]);
  // Asleep from before the countdown until well after: it does not begin then.
  let N = arm(); assert.deepEqual(seen(N, [-300, 9, 12]), ["", "", ""]); assert.ok(N.missed && !N.played && !N.armed); assert.ok(S.nyeVolley(N, at(13)), "fireworks by hand are free then");
  N = arm(); assert.deepEqual(seen(N, [-300, 1]), ["", "2027"]);
  // Asleep during the fireworks, with the running clock asleep as well: it is over.
  N = arm(); assert.deepEqual(seen(N, [-1, 1, [900, 1.1]]), ["1", "2027", ""]); assert.ok(!N.armed);
  // Set back by a minute after midnight: it goes on, and there is no second countdown.
  N = arm(); const back = seen(N, [-1.5, .5, ...range(1, 30, .5).map((t) => [t - 60, t])]); assert.equal(back[2], "2027"); assert.ok(!back.slice(2).some((v) => /^\d\d?$/.test(v)));
  assert.ok(seen(N, range(-20, 30, .5)).every((v) => v === ""), "also not when the same time comes again");
  // Set back during the countdown: it follows the clock, and counts down again.
  N = arm(); assert.deepEqual(seen(N, [-5.5, [-100, -5], [-9.5, 86]]), ["6", "", "10"]); assert.ok(N.armed);
});

test("a rehearsal and the volleys have clocks of their own, are locked while midnight is armed, and stop at once", () => {
  const N = S.newNye(); S.nyeRehearse(N, at(-500));
  assert.deepEqual(seen(N, [-499.5, -491, -489, -480]), ["10", "1", "2027", "fire"]); assert.ok(N.run === "rehearsal" && !N.armed);
  S.nyeCancel(N); assert.ok(N.t === null); assert.deepEqual(seen(N, [-479]), [""]);
  assert.ok(S.nyeVolley(N, at(-400))); S.nyeStep(N, at(-399)); assert.ok(N.t === null && N.volleys.length === 1); S.nyeStep(N, at(-390)); assert.equal(N.volleys.length, 0);
  // A new second of a cancelled rehearsal never comes, also when frames were lost in between.
  S.nyeRehearse(N, at(-300)); seen(N, [-298]); S.nyeCancel(N); assert.ok(seen(N, range(-297, -260, .5)).every((v) => v === ""));
  S.nyeRehearse(N, at(-200)); S.nyeVolley(N, at(-200)); S.nyeArm(N, at(-199)); assert.ok(N.own === null && !N.volleys.length, "arming clears the stage");
  assert.ok(!S.nyeRehearse(N, at(-190)) && !S.nyeVolley(N, at(-190))); assert.ok(seen(N, range(-189, -16, 1)).every((v) => v === ""));
  S.nyeCancel(N); assert.ok(!N.armed, "also while it only waits"); S.nyeRehearse(N, at(-190)); assert.ok(!S.nyeVolley(N, at(-190)), "nor to the audience in a rehearsal"); S.nyeArm(N, at(-189));
  seen(N, [-9]); assert.equal(N.run, "midnight"); S.nyeCancel(N); assert.ok(!N.armed); assert.ok(seen(N, range(-8, 5, .5)).every((v) => v === ""));
  assert.equal(S.nyeWord(846), "00:14:06"); assert.equal(S.nyeWord(8, false), "00:08");
});

const mask = groveMask(), table = groveTable(mask), map = groveAtlas(mask, table), g = map.grove, bound = S.resolveObjects(mask, table, g), place = S.nyePlace(g), stage = S.nyeStage(g, bound);
const lightAt = (x, y) => g.permit[Math.floor(y) * 1920 + Math.floor(x)] > 0;

test("the numbers lie on leaves: their bars, and not only the box around them", () => {
  for (const [text, [x, y, h]] of [["10", place.digits], ["8", place.digits], ["2027", place.year]]) {
    const ink = S.nyeInk(text, x, y, h); let n = 0, on = 0;
    for (let Y = y - h; Y < y + h; Y += 3) for (let X = x - 2 * h; X < x + 2 * h; X += 3) if (S.nyeAway(ink, X, Y) <= 0) { n++; on += lightAt(X, Y); }
    assert.ok(n > 500 && on / n > .85, `${text}: ${on / n}`); assert.ok(Math.abs(on / n - place.cover[text]) < .06, "the console tells the truth");
  }
  // Another map, another place: only the leaves of the east are lit.
  const lights = table.surfaces.map((r) => r.palm === "ec"), east = S.nyePlace(g, lights); assert.ok(east.digits[0] > 1100);
  assert.equal(S.nyePlace({ ...g, permit: new Uint8Array(g.permit.length) }), null);
});

test("a place that is a little smaller and whole wins over a larger one with nicks, for every digit and every single bar of it", () => {
  // One wide crown whose edge is cut into leaves: a digit as tall as it goes would lose its corners between them.
  const permit = new Uint8Array(1920 * 1080), look = new Uint16Array(4 * 1920 * 1080), info = g.info.slice(); info[0] = 1;
  for (let y = 0; y < 1080; y++) for (let x = 0; x < 1920; x++) { const dx = x - 700, dy = (y - 420) * 1.1, r = Math.hypot(dx, dy), a = Math.atan2(dy, dx); if (r < 300 + 70 * Math.cos(18 * a)) { const i = 1920 * y + x; permit[i] = 255; look[4 * i] = 1 + 256; } }
  const o = S.nyePlace({ permit, look, info }), ink = (text, [x, y, h], per) => { const k = S.nyeInk(text, x, y, h), one = per === undefined ? k : { ...k, strokes: k.strokes.map((s, i) => (i === per ? s : [0, 0, 0, 0])) }; let n = 0, on = 0; for (let Y = Math.floor(y - h / 2); Y < y + h / 2; Y += 2) for (let X = Math.floor(x - h); X < x + h; X += 2) if (S.nyeAway(one, X + .5, Y + .5) <= 0) { n++; on += permit[1920 * Y + X] > 0; } return n ? on / n : 1; };
  for (let d = 1; d <= 10; d++) { assert.ok(ink(String(d), o.digits) > .995, `${d}: ${ink(String(d), o.digits)}`); for (let b = 0; b < 5 * String(d).length; b++) assert.ok(ink(String(d), o.digits, b) > .985, `${d}, bar ${b}: ${ink(String(d), o.digits, b)}`); }
  assert.ok(ink("2027", o.year) > .99, String(ink("2027", o.year)));
  assert.ok(o.digits[2] > 300 && !o.poor, "and it is still large: " + o.digits);
});

/** Its numbers, as the page makes them. */
function numbers(t, { volleys = [], st = stage, b = bound, light = 1, pl = place } = {}) {
  const a = new Float32Array(S.PALM_NUMBERS); S.nyeNumbers(a, { ...S.newNye(), t, volleys }, pl, st, light, { mono: 0 });
  b.objects.forEach((o, i) => a.set([...o.centre, o.gain], S.PALM_HUB + 4 * i)); b.light.forEach((o, i) => { a[S.PALM_LIGHT + i] = o + 1; }); return a;
}

test("a map where the numbers cannot be read says so, and fireworks only leaves them out", () => {
  // One frond in two is out: the box is still full of leaves, the bars are not whole.
  const permit = g.permit.map((v, i) => (Math.floor(i % 1920 / 14) % 2 ? v : 0)), poor = S.nyePlace({ ...g, permit });
  assert.ok(!place.poor); assert.ok(!poor || poor.poor);
  const a = new Float32Array(S.PALM_NUMBERS); S.nyeNumbers(a, { ...S.newNye(), t: -7.5, plain: true }, place, stage, 1, { mono: 0 }); assert.ok(a[S.PALM_NYE] === 1 && a[S.NYE_TONE + 1] === 0 && a[S.NYE_TONE + 3] === 0);
});

test("the fuses need different times and all arrive at midnight; without a trunk leaves burn down instead", () => {
  assert.equal(stage.fuses.length, 2); const far = (t) => stage.fuses.map((f) => numbers(t)[S.NYE_FUSE + 4 * f.palm]);
  assert.deepEqual(far(-3.1), [-1, -1]); assert.ok(far(-2.5)[0] > 0 && far(-2.5)[1] === -1);
  assert.ok(far(-.01).every((v) => v > .99 && v < 1) && far(0).every((v) => v === 1));
  const bare = S.nyeStage({ ...g, info: g.info.map((v, i) => i % 8 === 0 && g.info[i + 2] ? 1 : v) }, bound); assert.ok(bare.fuses.length && bare.fuses.every((f) => f.leaf));
});

test("one crown or many: every launch has a place, two shells a crown at most, and one crown takes both of its sides in turn", () => {
  for (const n of [1, 3, 5, 9]) {
    const st = { crowns: Array.from({ length: n }, (_, i) => i) }, sides = new Set();
    for (const t of range(0, 25, .1)) { const l = S.nyeShells(st, t, []), by = {}; for (const s of l) { by[s.crown] = (by[s.crown] ?? 0) + 1; if (t > 6 && t < 11) sides.add(n === 1 ? s.side : s.crown); assert.ok(s.crown < n && s.seed < 64); } assert.ok(Object.values(by).every((v) => v <= 2)); }
    assert.equal(sides.size, n === 1 ? 2 : n);
  }
  // No flank follows the music, only the tails do.
  assert.deepEqual(S.nyeShells(stage, 7), S.nyeShells(stage, 7));
  for (const t of range(-11, 26, .13)) assert.ok(numbers(t).every(Number.isFinite));
});

test("time freezes before the 10: the drops only slow down, stand still for two seconds, and are gone with the first number", () => {
  const still = (t) => numbers(t).slice(S.NYE_STILL, S.NYE_STILL + 3), way = range(-15, -10.7, .1).map((t) => still(t)[1]), steps = way.slice(1).map((v, i) => v - way[i]);
  assert.ok(steps.every((v, i) => v >= -1e-6 && (i === 0 || v <= steps[i - 1] + 1e-6))); assert.ok(steps[0] > .09 && steps.at(-1) < 1e-6);
  assert.deepEqual([...still(-10)].map(Math.abs), [0, 0, 0]); assert.equal(still(-11)[0], 1); assert.ok(still(-14.95)[0] < .05, "it comes up"); assert.equal(S.nyeText(-12), "");
  assert.ok(S.nyeLids(-15) === 0 && S.nyeLids(-14) === 1 && S.nyeLids(5) === 1 && S.nyeLids(24) === 0);
  const N = S.newNye(); S.nyeRehearse(N, at(-100), S.NYE.in); S.nyeStep(N, at(-99)); assert.equal(N.t, -14);
});

const frame = (a) => Object.assign(new Float32Array(140), { palms: a });
// At a third of the size each pixel is read at the middle of one of the map, so no rounding decides it.
const W = 640, H = 360, lookAt = (i) => (3 * (H - 1 - Math.floor(i / W)) + 1) * 1920 + 3 * (i % W) + 1;
const light = (p, i) => p[4 * i] + p[4 * i + 1] + p[4 * i + 2];

test("at the full size of the output each number is whole, and not one pixel beside the map is lit", () => {
  const list = [["10", -9.5], ["8", -7.5], ["7", -6.5], ["1", -.5], ["2027", .5]], { pictures } = draw(map, list.map(([, t]) => frame(numbers(t))), 1920);
  pictures.forEach((p, k) => {
    const [text] = list[k], [x, y, h] = text === "2027" ? place.year : place.digits, ink = S.nyeInk(text, x, y, h); let out = 0, n = 0, dark = 0;
    for (let i = 0; i < 1920 * 1080; i++) { const X = i % 1920, Y = 1079 - Math.floor(i / 1920), on = g.permit[1920 * Y + X]; if (!on && light(p, i)) out++; if (Math.abs(X - x) < 2 * h && Math.abs(Y - y) < h && S.nyeAway(ink, X + .5, Y + .5) < -1.5) { n++; if (light(p, i) < 60) dark++; } }
    assert.equal(out, 0, text); assert.ok(n > 5000 && Math.abs(1 - dark / n - place.cover[text]) < .02, `${text}: ${1 - dark / n}, said ${place.cover[text]}`);
  });
  // The strokes of the 1 end inside each other.
  const one = S.nyeInk("1", 0, 0, 1), right = Math.max(one.strokes[0][0], one.strokes[0][2]) + one.half; for (let y = -.5; y < .5; y += .01) assert.ok(S.nyeAway(one, right + .004, y) > 0, "no spur at " + y);
});

test("in the renderer of the app nothing is lit past the gate, the numbers are the brightest thing, and no spark crosses them", () => {
  const times = [-13.5, -11, -9.5, -7.5, -.4, .5, 3, 6, 10, 13, 18, 22], list = [...times.map((t) => numbers(t)), numbers(null, { volleys: [{ at: -900, n: 0 }] }), numbers(-5, { light: 0 }), numbers(.5, { light: .5 })];
  const { pictures } = draw(map, list.map(frame), W), sum = (p) => { let s = 0; for (let i = 0; i < W * H; i++) s += light(p, i); return s; };
  pictures.forEach((p, k) => { for (let i = 0; i < W * H; i++) if (!g.permit[lookAt(i)] && light(p, i)) assert.fail(`picture ${k} is outside`); });
  pictures.slice(0, 13).forEach((p, k) => assert.ok(sum(p) > 20000, `${k}: ${sum(p)}`)); assert.equal(sum(pictures[13]), 0, "Blackout");
  assert.ok(sum(pictures[14]) < .6 * sum(pictures[5]) && sum(pictures[14]) > .4 * sum(pictures[5]), "Master");
  const [x, y, h] = place.year, ink = S.nyeInk("2027", x, y, h), p = pictures[5]; let on = 0, n = 0, by = 0, m = 0;
  for (let i = 0; i < W * H; i++) { const q = lookAt(i); if (g.permit[q] < 255) continue; const d = S.nyeAway(ink, q % 1920 + .5, Math.floor(q / 1920) + .5); if (d < -2) { on += light(p, i); n++; } else if (d > 2 && d < ink.half * .3) { by += light(p, i); m++; } }
  assert.ok(n > 50 && m > 10 && on / n > 300 && by / m < 40, `${on / n} on them, ${by / m} beside them`);
});

let page; after(() => page?.close());
test("the page: a draft on the output is not searched for the place of the numbers; the applied map answers for it", async () => {
  page = await openPage({ native: true, small: true });
  await page.eval(`showProject(upgradeProject(${GROVE}),null,false);0`); await page.until("mapData?.grove&&!$('nyeBar').hidden&&!mapNext&&!!air.map.nye");
  await page.eval("setEditing(true);setStep(3);setOut('draft');m.dx+=7;sync();0"); await page.until("draftOut&&mapData===draftMap&&mapData!==air.map&&!mapNext");
  await page.eval("nyeAs='';nyeShow();nyeBlocks();0");
  assert.equal(await page.eval("mapData.nye"), undefined, "nothing was looked for on the draft");
  assert.match(await page.eval("$('nyePlain').textContent"), /Numbers \d+%|No place/);
});
test("the page: the bar, a pause, Blackout, Master, a rehearsal for the console only, and nothing left of it after loading again", async () => {
  page = await openPage({ native: true, small: true });
  assert.equal(await page.eval("$('nyeBar').hidden"), true, "a tree has none");
  await page.eval(`showProject(upgradeProject(${GROVE}),null,false);0`); await page.until("mapData?.grove&&!$('nyeBar').hidden&&!mapNext");
  assert.deepEqual(await page.eval("[$('nyeName').textContent,$('nyeMain').textContent,$('nyeTry').textContent,$('nyeVol').textContent]"), ["NYE / OFF", "Arm midnight", "Rehearse 10s", "Fireworks"]);
  // The clock of the test, in seconds from midnight.
  await page.eval(`window.T=-60;Date.now=()=>NYE_TARGET+T*1000;performance.now=(f=>()=>window.T0===undefined?f():T0+T*1000)(performance.now.bind(performance));0`);
  await page.eval("canopySolo(canopyNow,0)"); await page.click("#nyeMain", 5, 5);
  assert.deepEqual(await page.eval("nyeShow(),[$('nyeName').textContent,$('nyeTime').textContent,$('nyeMain').textContent,$('nyeTry').textContent,$('nyeVol').textContent,$('nyeTry').disabled,$('nyeVol').disabled]"), ["NYE / ARMED", "T−00:01:00", "Disarm", "Test locked", "Clock ready", true, true]);
  assert.match(await page.eval("$('nyeStop').title"), /Solo/); assert.equal(await page.eval("canopyNow.solo"), 0, "said, and left as it is"); await page.eval("canopySolo(canopyNow,0)");
  const covers = (out) => page.eval(`(()=>{nyeStep(nye,nyeAt());return nyeInto(palmNumbers(mapData,mapData.table,0,[0,0,0,1]),${out})[PALM_NYE]})()`);
  assert.equal(await covers(true), 0);
  await page.eval("if(!paused)$('pause').click();T0=performance.now()+60000;T=-5;0"); assert.equal(await covers(true), 1, "a pause does not hold midnight");
  assert.deepEqual(await page.eval("nyeAs='',nyeShow(),[$('nyeName').textContent,$('nyeTime').textContent,$('nyeMain').textContent,$('nyeTry').textContent,$('nyeVol').textContent,autoWaits()]"), ["NYE / LIVE", "T−00:00:05", "Cancel cue", "Countdown", "Auto held", true]);
  // The gate in the page, at the picture the audience gets.
  const outside = await page.eval(`(()=>{const v=vf.slice(),w=gpu.width,h=gpu.height,k=1920/w;let bad=0,lit=0;const px=new Uint8Array(w*h*4);for(const t of [-5,.5,7,14]){T=t;nyeStep(nye,nyeAt());drawAll(mapData,nyeInto(palmNumbers(mapData,mapData.table,0,[0,0,0,1]),true));gl.readPixels(0,0,w,h,gl.RGBA,gl.UNSIGNED_BYTE,px);
    for(let i=0;i<w*h;i++){const x=i%w,y=h-1-Math.floor(i/w),s=px[4*i]+px[4*i+1]+px[4*i+2];let near=mapData.grove.permit[Math.floor((y+.5)*k)*1920+Math.floor((x+.5)*k)]||mapData.grove.permit[Math.floor((y+.5)*k-1)*1920+Math.floor((x+.5)*k)]||mapData.grove.permit[Math.floor((y+.5)*k)*1920+Math.floor((x+.5)*k-1)];if(s){lit++;if(!near)bad++}}}vf.set(v);return [bad,lit]})()`);
  assert.equal(outside[0], 0); assert.ok(outside[1] > 1500, String(outside));
  await page.eval("T=1;nyeStep(nye,nyeAt());0"); await page.press("KeyB"); assert.equal(await covers(true), 0, "Blackout"); assert.match(await page.eval("nyeAs='',nyeShow(),$('nyeStop').title"), /Blackout is on/); await page.press("KeyB"); assert.equal(await covers(true), 1);
  await page.eval("$('master').value=40;setMaster()"); assert.ok(Math.abs(await page.eval("nyeInto(palmNumbers(mapData,mapData.table,0,[0,0,0,1]),true)[PALM_NYE+1]") - .4) < 1e-6); await page.eval("$('master').value=0;setMaster()"); assert.equal(await covers(true), 0); await page.eval("$('master').value=100;setMaster()");
  await page.eval("outMode='align'"); assert.equal(await covers(true), 0, "the test pictures"); await page.eval("outMode='program'");
  await page.press("KeyP", { shift: true }); assert.deepEqual(await page.eval("[nye.run,nye.armed]"), ["", false]);
  await page.click("#nyeTry", 5, 5); await page.eval("T+=3;0"); assert.deepEqual([await covers(false), await covers(true)], [1, 0], "a rehearsal never reaches the output");
  assert.deepEqual(await page.eval("nyeAs='',nyeShow(),[$('nyeName').textContent,$('nyeTime').textContent,$('nyeMain').textContent,$('nyeTry').textContent,$('nyeVol').textContent,autoWaits()]"), ["NYE / REHEARSAL", "TEST 00:07", "Cancel test", "Preview only", "No output", false]);
  await page.click("#nyeMain", 5, 5); assert.deepEqual([await covers(false), await covers(true)], [0, 0]);
  await page.press("KeyP"); await page.eval("T+=1;0"); assert.ok(await covers(true) > .8, "a volley is for the audience"); await page.press("KeyP", { shift: true }); assert.equal(await covers(true), 0);
  // A double-click on “Cancel” stops and does not begin anew; ⇧P stops from Map too, and there the bar goes on.
  const two = () => page.eval("(()=>{const b=$('nyeMain');b.dispatchEvent(new MouseEvent('click',{detail:1}));b.dispatchEvent(new MouseEvent('click',{detail:2}));return [nye.armed,nye.run]})()");
  await page.eval("nyeRest=-1e9;T=-5;nyeArm(nye,nyeAt());nyeStep(nye,nyeAt());0"); assert.deepEqual(await two(), [false, ""]);
  await page.eval("nyeRest=-1e9;T=-60;nyeArm(nye,nyeAt());setEditing(true);T=-5;nyeStep(nye,nyeAt());nyeShow();0"); assert.equal(await page.eval("$('nyeName').textContent"), "NYE / LIVE");
  await page.press("KeyP", { shift: true }); assert.deepEqual(await page.eval("[nye.armed,nye.run]"), [false, ""]); await page.eval("setEditing(false);0");
  // A tree that is opened meanwhile knows nothing of it.
  await page.eval("nyeRest=-1e9;T=-5;nyeArm(nye,nyeAt());showProject(sampleProject(),'sample',false);0").catch(() => page.eval("showProject(newProject('A tree'),null,false);0")); await page.until("!air.table");
  await page.eval("nyeFrame(.02);0"); assert.deepEqual(await page.eval("[nye.armed,autoWaits()]"), [false, false]);
  await page.eval(`showProject(upgradeProject(${GROVE}),null,false);0`); await page.until("mapData?.grove&&!mapNext");
  // Armed, the project says nothing of it, and a page that was loaded again is disarmed.
  await page.eval("T=-600;nyeArm(nye,nyeAt());0"); assert.ok(!/nye|newYear/i.test(await page.eval("JSON.stringify(snapshot())")));
  await page.reload(); assert.equal(await page.eval("nye.armed"), false);
  assert.deepEqual(page.errors, []);
});

test("in a rehearsal the picture says that only the console shows it, the header what the audience gets, and both are right again at once", async () => {
  await page.eval("delete window.T0;0").catch(() => 0); await page.reload(); await page.eval(`showProject(upgradeProject(${GROVE}),null,false);0`); await page.until("mapData?.grove&&!mapNext&&palmLevel===1");
  await page.eval("syphon||$('syphon').click();0"); await page.until("syphon"); await page.until("(mapReady((sent.findLast((m)=>m.kind==='atlas')?.no)??mapData.no),!mapNext)");
  const said = () => page.eval("showOutput(),kitShow(performance.now()),[$('kitProg').textContent,$('kitTo').textContent,$('airTo').textContent+' '+$('airWhat').textContent]");
  // What the output is given while it goes on: the last frame that was sent.
  const sent = () => page.eval("(()=>{const m=sent.findLast((m)=>m.kind==='frame'),b=atob(m.palms),u=Uint8Array.from(b,(c)=>c.charCodeAt(0)),a=new Float32Array(u.buffer);return [a[PALM_NYE],a[PALM_NYE+1],a[PALM_LEVEL]>0]})()");
  const frames = () => page.until(`(window.n0??=sent.length,sent.length>n0+3)`).then(() => page.eval("delete window.n0"));
  const normal = ["PROGRAM", "SYPHON · 1920 × 1080", "Syphon Program"], test = ["REHEARSAL · PREVIEW ONLY", "OUTPUT GOES ON · ORIGINAL", "Syphon Program"];
  // The output takes the map in its own time; it says PREPARING until then.
  await page.until("(mapReady((sent.findLast((m)=>m.kind==='atlas')?.no)??mapData.no),showOutput(),!/PREPARING/.test($('kitProg').textContent))");
  await frames(); assert.deepEqual(await said(), normal);
  await page.click("#nyeTry", 5, 5); await page.until("nyeApart()"); await frames(); assert.deepEqual(await said(), test); assert.deepEqual(await sent(), [0, 0, true], "the output goes on with the show");
  assert.equal(await page.eval("nyeInto(palmNumbers(mapData,mapData.table,0,[0,0,0,1]),false)[PALM_NYE]"), 1, "and the console shows the numbers");
  await page.press("KeyB"); assert.deepEqual(await said(), ["BLACKOUT", "OUTPUT IS BLACK", "Syphon Blackout"]); await page.press("KeyB"); assert.deepEqual(await said(), test);
  // Cancel, twice: no frame later than the click.
  assert.deepEqual(await page.eval("(()=>{const b=$('nyeMain');b.dispatchEvent(new MouseEvent('click',{detail:1}));const one=$('kitProg').textContent;b.dispatchEvent(new MouseEvent('click',{detail:2}));return [one,$('kitProg').textContent,nye.run,nye.armed]})()"), ["PROGRAM", "PROGRAM", "", false]); assert.deepEqual(await said(), normal);
  await page.eval("nyeRest=-1e9;$('nyeTry').onclick();0"); await page.until("nyeApart()"); assert.deepEqual(await said(), test); await page.press("KeyP", { shift: true }); assert.equal(await page.eval("$('kitProg').textContent"), "PROGRAM");
  // In Map the small picture is the console's too, and says so.
  await page.eval("setEditing(true);nyeRest=-1e9;$('nyeTry').onclick();0"); await page.until("nyeApart()&&/Rehearsal/.test($('outNow').textContent)"); await page.press("KeyP", { shift: true }); await page.until("!nyeApart()&&$('outNow').textContent==='Output now'"); await page.eval("setEditing(false);0");
  // It runs out by itself.
  await page.eval("nyeRest=-1e9;$('nyeTry').onclick();0"); await page.until("nyeApart()"); await page.eval("nye.own-=3e5;0"); await page.until("!nyeApart()"); await page.until("$('kitProg').textContent==='PROGRAM'"); assert.deepEqual(await said(), normal);
  assert.deepEqual(page.errors, []);
});

test("the vein that leads back into the show climbs a trunk and goes on in the very crown that trunk carries, not in a small one between them", () => {
  // Six palms: two stems of the left crown, the crowns left, middle and right, and a small one behind, whose place in the row is the middle.
  const info = new Float32Array(8 * 255), ways = [[1, 0, 500], [1, 1, 620], [0, 2, 300], [0, 3, 300], [0, 4, 200], [0, 5, 300], [1, 5, 480]];
  ways.forEach((w, i) => info.set(w, 8 * i)); const stems = new Set([0, 1, 6]); for (let i = 0; i < ways.length; i++) info[8 * i] = stems.has(i) ? 0 : 1;
  const p = (x, hub = null, r = 0) => ({ x, y: 500, mid: x, hub, r }), g = { info, lit: ways.map(() => 9), palms: [p(220), p(400), p(520, [1, 1], 440), p(860, [1, 1], 400), p(1320, [1, 1], 200), p(1600, [1, 1], 400)] };
  const bound = (leader) => ({ light: ways.map(([, q]) => leader[q]), surfaces: ways.map((_, i) => (stems.has(i) ? "trunk" : "leaf")), leader, objects: g.palms.map((_, i) => ({ i, small: i === 4 })) });
  const tied = S.nyeStage(g, bound([2, 2, 2, 3, 4, 5])); assert.deepEqual([tied.lead, tied.stem], [2, 1]);
  const loose = S.nyeStage(g, bound([0, 1, 2, 3, 4, 5])); assert.deepEqual([loose.lead, loose.stem], [5, 5], "a trunk that nobody tied to a crown leads nowhere");
  assert.equal(S.resolveObjects(mask, { ...table, palms: table.palms.map((q) => (q.id === "w" ? { ...q, canopy: { zone: 0, follow: "wc", centre: null, rig: "none", offset: [0, 0], scale: 100, small: false, phase: 0, delay: 0, gain: 100 } } : q)) }, map.grove).leader[0], 3);
  const a = new Float32Array(S.PALM_NUMBERS); S.nyeNumbers(a, { ...S.newNye(), t: 20 }, null, tied, 1, { mono: 0 }); assert.deepEqual([...a.slice(S.PALM_NYE + 8, S.PALM_NYE + 10)], [2, 1]);
});
