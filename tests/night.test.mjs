// What may come before and after midnight: the last two minutes and the second birth. Each is off until somebody turns it on, and off nothing of the New Year is any different.
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import test, { after } from "node:test";
import { GROVE, groveMask, groveTable } from "./grove.mjs";
import { SOURCES, draw, groveAtlas, openPage } from "./tools.mjs";

const S = new Function(["paths.js", "lists.js", "palm/cues.js", "objects/table.js", "palm/grove.js", "project.js", "objects/score.js", "objects/voice.js", "objects/tales.js", "objects/wow.js", "objects/nye.js"].map((f) => fs.readFileSync(path.join(SOURCES, f), "utf8")).join("\n") +
  ";return {newNye,nyeArm,nyeRehearse,nyeCancel,nyeStep,nyeText,nyePlace,nyeStage,nyeRibs,nyeNumbers,nyeEye,nyeCopper,resolveObjects,suggestObjects,NYE,NYE_TARGET,NYE_LATE,PALM_NYE,PALM_EAR,PALM_NUMBERS,PALM_HUB,PALM_LIGHT}")();
const at = (t, mono = t) => ({ wall: S.NYE_TARGET + t * 1000, mono: 5e6 + mono * 1000 });
const range = (a, b, d) => Array.from({ length: Math.round((b - a) / d) }, (_, i) => a + i * d);
const mask = groveMask(), plain = groveTable(mask), map = groveAtlas(mask, plain), g = map.grove, table = S.suggestObjects(mask, plain, g); table.palms.find((p) => p.id === "ec").canopy.rig = "spirit";
const bound = S.resolveObjects(mask, table, g), place = S.nyePlace(g), staged = (G) => { const s = S.nyeStage(G, bound); return { ...s, ...S.nyeRibs(G, bound, s.hubs) }; }, stage = staged(g);
/** Its numbers, as the page makes them. */
function numbers(t, more = {}, { cast = true, light = 1, st = stage } = {}) {
  const a = new Float32Array(S.PALM_NUMBERS); S.nyeNumbers(a, { ...S.newNye(), t, ...more }, place, st, light, { mono: 0, cast });
  bound.objects.forEach((o, i) => a.set([...o.centre, o.gain], S.PALM_HUB + 4 * i)); bound.light.forEach((o, i) => { a[S.PALM_LIGHT + i] = o + 1; }); return a;
}
const states = (N, list) => list.map((t) => { S.nyeStep(N, Array.isArray(t) ? at(...t) : at(t)); return N.run; });

test("off, midnight begins at 23:59:45 and ends 25 seconds after it, and no number of a frame knows of more", () => {
  const N = S.newNye(); assert.deepEqual([N.intro, N.finale], [false, false]); S.nyeArm(N, at(-300));
  assert.deepEqual(states(N, [-119, -16, -14.9, 24.9, 25.1]), ["", "", "midnight", "midnight", ""]);
  for (const t of range(-15, 25, .31)) { const a = numbers(t); assert.ok(a.slice(S.NYE_LATE).every((v) => v === 0) && a[S.PALM_EAR + 6] === 0, `at ${t}`); }
  for (const t of range(-14.9, 25, .7)) { const e = S.nyeEye({ ...S.newNye(), t }, stage, 0); assert.deepEqual([e.look, e.wake], [0, 0]); }
});

test("each part is turned on by itself, stays chosen when midnight is cancelled, and never plays twice or makes up for what was missed", () => {
  let N = S.newNye(); N.intro = true; S.nyeArm(N, at(-300)); assert.deepEqual(states(N, [-121, -119.9, -16, -2, 24.9, 25.1]), ["", "midnight", "midnight", "midnight", "midnight", ""]);
  N = S.newNye(); N.finale = true; S.nyeArm(N, at(-300)); assert.deepEqual(states(N, [-119, -14, 26, 59.9, 60.1]), ["", "midnight", "midnight", "midnight", ""]); assert.ok(!N.armed && N.played);
  assert.ok(states(N, range(-130, 70, .5)).every((v) => v === ""), "not when the same time comes again");
  // Only the last two minutes were seen, then the computer slept: the countdown was missed, so nothing begins.
  N = S.newNye(); N.intro = N.finale = true; S.nyeArm(N, at(-300)); assert.deepEqual(states(N, [-100, [30, -99]]), ["midnight", ""]); assert.ok(N.missed);
  // The clock set back in the finale plays nothing again; a sleep in it ends it.
  N = S.newNye(); N.intro = N.finale = true; S.nyeArm(N, at(-300)); states(N, [-1, 1, 30]); states(N, [[-90, 31]]); assert.ok(N.t > 30.9 && N.t < 31.1); assert.deepEqual(states(N, [[400, 400]]), [""]); assert.ok(!N.armed);
  N = S.newNye(); N.intro = N.finale = true; S.nyeArm(N, at(-300)); states(N, [-100]); S.nyeCancel(N); assert.deepEqual([N.armed, N.run, N.t, N.intro, N.finale], [false, "", null, true, true]);
  S.nyeRehearse(N, at(-900), S.NYE.night); states(N, [-899]); assert.deepEqual([N.run, N.t], ["rehearsal", -119]); assert.deepEqual(states(N, [-900 + 179]), ["rehearsal"]); assert.deepEqual(states(N, [-900 + 181]), [""]);
});

test("the last minute: copper comes evenly in the minute before 23:59, twelve ribs go out one every five seconds, and three are left when time freezes", () => {
  const N = { intro: true }, copper = range(-120, -58, 2).map((t) => S.nyeCopper({ ...N, t })); assert.equal(copper[0], 0); assert.equal(copper.at(-1), 1); assert.ok(copper.every((v, i) => !i || v >= copper[i - 1] && v - copper[i - 1] < .06));
  assert.equal(S.nyeCopper({ ...N, t: -20 }), 1); assert.equal(S.nyeCopper({ ...N, t: 1 }), 0); assert.equal(S.nyeCopper({ intro: false, t: -20 }), 0);
  assert.equal(stage.strips.length, 12); assert.equal(new Set(stage.strips.map(String)).size, 12);
  const left = (t) => { const [amount, gone] = numbers(t, N).slice(S.NYE_LATE); return amount > .5 ? 12 - Math.floor(gone + 1e-3) : 0; };
  assert.deepEqual([-59, -54, -49, -34, -15].map(left), [12, 11, 10, 7, 3]); assert.equal(left(-9.9), 0); assert.equal(left(-70), 0);
  assert.ok(range(-120, -15.01, .5).every((t) => numbers(t, N)[S.PALM_NYE] === 0 && S.nyeText(t) === ""), "the show goes on, and there is no second clock");
  // Fewer ribs than twelve are cut into pieces; none at all is no fault.
  const some = new Set(stage.strips.slice(0, 5).map(([w]) => w)), few = staged({ ...g, info: g.info.map((v, i) => (i % 8 === 2 && g.info[i - 2] > 0 && !some.has(i >> 3) ? 0 : v)) }); assert.equal(few.strips.length, 12); assert.equal(few.pieces, 3); assert.ok(numbers(-40, N, { st: few }).every(Number.isFinite));
  assert.ok(numbers(-40, N, { st: { ...stage, strips: [] } }).every(Number.isFinite));
});

test("turned on or armed in the middle of it, it comes up within two seconds", () => {
  const N = S.newNye(); N.intro = true; S.nyeArm(N, at(-50)); const l = range(-50, -47, .1).map((t) => { S.nyeStep(N, at(t)); return [S.nyeCopper(N), numbers(t, N)[S.NYE_LATE]]; });
  for (const k of [0, 1]) { assert.ok(l[0][k] < .02); assert.ok(l.every((v, i) => !i || v[k] - l[i - 1][k] < .1)); assert.ok(l.at(-1)[k] > .99); }
});

test("from 23:59:30 the eyes turn to the dance floor one after the other, all of them before time freezes", () => {
  const look = (t) => stage.hubs.map((i) => S.nyeEye({ ...S.newNye(), intro: true, t }, stage, i).look);
  assert.ok(look(-30.1).every((v) => v === 0)); assert.ok(look(-15).every((v) => v === 1)); const first = stage.hubs.map((i) => range(-31, -14, .05).find((t) => S.nyeEye({ ...S.newNye(), intro: true, t }, stage, i).look > .5));
  assert.equal(new Set(first).size, first.length); assert.deepEqual(first, [...first].sort((a, b) => a - b));
});

test("the second birth: the spectrum goes from the edges to the middle in fifteen seconds, one eye opens at 00:00:40, the neighbours later, and at 00:01 the show is back", () => {
  const F = { finale: true }, spectrum = (t) => numbers(t, F)[S.NYE_LATE + 3];
  assert.ok(range(-120, -15.01, .5).every((t) => numbers(t, { intro: true })[1036] === 0), "nothing is frozen yet"); assert.ok(spectrum(25) <= .001 && spectrum(40) >= .999); const way = range(25, 40, .5).map(spectrum); assert.ok(way.every((v, i) => !i || v > way[i - 1]));
  const shut = (t, i) => S.nyeEye({ ...S.newNye(), finale: true, t }, stage, i).shut, [one, ...rest] = stage.wake.map(([i]) => i); assert.ok(rest.length);
  assert.equal(bound.objects[one].anchor?.rig, "spirit"); assert.equal(shut(39.9, one), 1); assert.ok(shut(41.5, one) < .05); assert.ok(rest.every((i) => shut(41, i) === 1)); assert.ok([one, ...rest].every((i) => shut(55, i) === 0));
  assert.ok(range(25, 40, .5).every((t) => numbers(t, F)[S.PALM_NYE] === 1)); const back = (t) => bound.objects.map((_, i) => numbers(t, F)[S.NYE_LATE + 16 + i]);
  assert.ok(back(40).every((v) => v === 0)); assert.ok(back(41)[one] > .2, "its eye is seen as it opens"); assert.ok(back(45)[one] > .3 && rest.every((i) => back(45)[i] < back(45)[one])); assert.ok(back(59.99).every((v) => v > .999)); assert.ok(numbers(59.99, F)[S.PALM_NYE] < .001);
  // Without creatures no eye and no spark: veins alone, and the show comes back over them.
  const bare = numbers(44, F, { cast: false }); assert.ok(bare[S.NYE_LATE + 29] > .9); assert.ok(bare[S.NYE_LATE + 30] < -50); assert.ok(bound.objects.every((_, i) => numbers(48, F, { cast: false })[S.NYE_LATE + 16 + i] === 0));
  for (const t of range(-121, 61, .37)) assert.ok(numbers(t, { intro: true, finale: true }).every(Number.isFinite));
});

const frame = (a) => Object.assign(new Float32Array(140), { palms: a });
const W = 640, H = 360, lookAt = (i) => (3 * (H - 1 - Math.floor(i / W)) + 1) * 1920 + 3 * (i % W) + 1, light = (p, i) => p[4 * i] + p[4 * i + 1] + p[4 * i + 2];

test("in the renderer of the app nothing of it is lit past the gate, Blackout and Master win, nothing jumps, and the spectrum starts at the edges", () => {
  const both = { intro: true, finale: true }, times = [-58, -40, -13, 27, 31, 36, 39.9, 42, 47, 52], list = [...times.map((t) => numbers(t, both)), numbers(31, both, { light: 0 }), numbers(31, both, { light: .5 }), numbers(46, both, { cast: false })];
  const near = range(23, 61, .25), { pictures } = draw(map, [...list, ...near.map((t) => numbers(Math.min(t, 59.999), both))].map(frame), W), sum = (p) => { let s = 0; for (let i = 0; i < W * H; i++) s += light(p, i); return s; };
  pictures.forEach((p, k) => { for (let i = 0; i < W * H; i++) if (!g.permit[lookAt(i)] && light(p, i)) assert.fail(`picture ${k} is outside`); });
  pictures.slice(0, 10).forEach((p, k) => assert.ok(sum(p) > (k === 3 ? 1000 : 8000), `${times[k]}: ${sum(p)}`)); assert.equal(sum(pictures[10]), 0); assert.ok(sum(pictures[11]) < .65 * sum(pictures[4])); assert.ok(sum(pictures[12]) > 5000);
  const lit = (p) => { let n = 0; for (let i = 0; i < W * H; i++) n += light(p, i) > 60; return n; }, most = Math.max(...pictures.slice(13).map(lit)); near.forEach((t, i) => assert.ok(t > 41 || lit(pictures[13 + i]) > .015 * most, `dark at ${t}: ${lit(pictures[13 + i])} of ${most}`));
  const middle = (p) => { let s = 0, m = 0; for (let i = 0; i < W * H; i++) { const v = light(p, i); s += v; m += v * Math.abs(i % W - W / 2); } return m / s; }; assert.ok(middle(pictures[3]) > middle(pictures[5]) + 15, "edges first");
  const l = pictures.slice(13).map(sum), top = Math.max(...l); l.slice(1).forEach((v, i) => assert.ok(Math.abs(v - l[i]) < .3 * top, `a jump at ${near[i]}: ${l[i]} to ${v}, of ${top}`));
});

let page; after(() => page?.close());
test("the page: two switches in Settings that nothing saves, Auto goes on until time freezes, and a rehearsal of all of it stays off the output", async () => {
  page = await openPage({ native: true, small: true }); await page.eval(`showProject(upgradeProject(${GROVE}),null,false);0`); await page.until("mapData?.grove&&!$('nyeBar').hidden&&!mapNext");
  await page.eval(`window.T=-300;Date.now=()=>NYE_TARGET+T*1000;window.T0=performance.now();performance.now=()=>T0+(T+300)*1000;kitDrawer(true);0`);
  const on = (id) => page.eval(`$('${id}').getAttribute('aria-checked')`); assert.deepEqual([await on("nyeIntro"), await on("nyeLong")], ["false", "false"]);
  await page.eval("$('nyeIntro').click();$('nyeLong').click();0"); assert.deepEqual([await on("nyeIntro"), await on("nyeLong"), await page.eval("nye.intro&&nye.finale")], ["true", "true", true]);
  assert.ok(!/nye|intro|finale/i.test(await page.eval("JSON.stringify(snapshot())")));
  const word = () => page.eval("nyeAs='',nyeShow(),[$('nyeName').textContent,$('nyeTry').textContent,$('nyeVol').textContent,autoWaits(),$('nyeIntro').disabled]"), go = (t) => page.eval(`T=${t};nyeStep(nye,nyeAt());0`);
  const shows = (out) => page.eval(`(()=>{nyeStep(nye,nyeAt());return nyeInto(palmNumbers(mapData,mapData.table,0,[0,0,0,1]),${out}).slice(NYE_LATE).some(v=>v)})()`);
  await page.eval("nyeArm(nye,nyeAt());0"); await go(-50); assert.deepEqual(await word(), ["NYE / LIVE", "Last minute", "Auto goes on", false, true]); assert.equal(await shows(true), true);
  await go(-12); assert.deepEqual((await word()).slice(1, 4), ["Time Freeze", "Auto held", true]); await go(1); await go(33); assert.deepEqual((await word()).slice(1, 4), ["Second birth", "Auto held", true]); assert.equal(await shows(true), true);
  await page.eval("$('black').click();0"); assert.equal(await shows(true), false, "Blackout"); await page.eval("$('black').click();0");
  await page.press("KeyP", { shift: true }); assert.deepEqual(await page.eval("[nye.run,nye.armed,nye.intro]"), ["", false, true]); assert.equal(await shows(true), false);
  await page.eval("T=-900;nyeRest=-1e9;$('nyeTry').dispatchEvent(new MouseEvent('click',{altKey:true,bubbles:true}));T+=70;0"); assert.deepEqual([await shows(false), await shows(true), await page.eval("nye.run")], [true, false, "rehearsal"]);
  // The preview is drawn on every other frame, so the last one is drawn twice.
  // The background goes with the colours and comes back, whatever the cast does, in a pause, and never while a draft is on the output.
  const step = (t) => page.eval(`(()=>{while(T<${t}){T=Math.min(${t},T+.1);frame(performance.now())}frame(performance.now())})()`), back_ = () => page.eval("vf[FRAME['backA.gain']]");
  await page.eval("nyeEnd();requestAnimationFrame=()=>0;last=0;back.on=true;kitPads[14].click();canopyCast('all');T=-1200;0"); await step(-1195); const full = await back_(); assert.ok(full > .1);
  const arm = (t) => page.eval(`nyeRest=-1e9;nye.played=false;T=${t};last=0;nyeArm(nye,nyeAt());0`);
  await arm(-125); await step(-40); assert.equal(await back_(), 0); await page.eval("canopyCast('off');0"); await step(62); assert.ok(Math.abs(await back_() - full) < 1e-3, "back after midnight");
  await arm(-125); await step(-40); assert.equal(await back_(), 0, "without creatures too");
  await page.eval("outMode='align';0"); await step(-39.5); assert.equal(await page.eval("canopyNow.copper"), 0, "a draft"); await page.eval("outMode='program';0"); await step(-39);
  await page.eval("$('pause').click();0"); await step(-38); await page.press("KeyP", { shift: true }); await step(-37.8); assert.deepEqual(await page.eval("[canopyNow.copper,canopyNow.night]"), [0, null]); const now = await back_(); assert.ok(Math.abs(now - full) < 1e-3, `Cancel in a pause: ${now} for ${full}`); await page.eval("$('pause').click();0");
  await page.reload(); assert.deepEqual(await page.eval("[nye.intro,nye.finale]"), [false, false]); assert.deepEqual(page.errors, []);
});
