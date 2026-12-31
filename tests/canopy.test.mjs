// The canopy show: which crown has light and when, the effects on any kind of object, and that nothing of it reaches past the gate.
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import test, { after } from "node:test";
import { GROVE, groveMask, groveTable } from "./grove.mjs";
import { SOURCES, draw, groveAtlas, openPage } from "./tools.mjs";

const read = (f) => fs.readFileSync(path.join(SOURCES, f), "utf8");
const S = new Function(["paths.js", "lists.js", "palm/cues.js", "objects/table.js", "palm/grove.js", "project.js", "objects/score.js", "objects/voice.js", "objects/tales.js", "objects/wow.js"].map(read).join("\n") +
  ";return {newCanopy,canopySeat,canopyStep,canopyScore,canopyDark,canopyPick,canopySolo,canopyFocus,canopyNumbers,canopyShow0,canopyEffects,canopySets,resolveObjects,suggestObjects,PALM_NUMBERS,PALM_LEVEL,PALM_LIFE,PALM_DIM,PALM_LIGHT}")();
const mask = groveMask(), plain = groveTable(mask), base = groveAtlas(mask, plain), table = S.suggestObjects(mask, plain, base.grove);
const map = { ...base, table }, bound = S.resolveObjects(mask, table, base.grove);
// What the page hands on with it: the stories follow the ribs of the map, and are mostly dark.
Object.defineProperty(bound, "g", { value: base.grove });
const least = (e, n) => (S.canopyEffects.indexOf("Neural Network") <= e ? n / 5 : n);
const quiet = { kick: 0, high: 0, energy: 1, rest: 0, heard: false, quiet: false, confirmed: false, coming: 0, held: false };
const show = (over) => ({ ...S.canopyShow0(), mode: "chase", ...over });
/** The show for so many beats; look sees every frame. */
function run(C, o, beats, bpm = 150, f = {}, look = () => {}) {
  S.canopySeat(C, bound); const db = bpm / 3600;
  for (let i = 0; i < beats / db; i++) { S.canopyStep(C, o, { ...quiet, db, dt: 1 / 60, ...(typeof f === "function" ? f(i) : f) }); look(C, i * db); }
}
const crowns = (C) => C.crew.map((n) => n.level);

test("in 128 beats every crown goes fully dark and fully bright, at every tempo; steady and no darkness leave them lit", () => {
  for (const bpm of [130, 150, 175, 200]) for (const mode of ["chase", "tide"]) {
    const low = [9, 9], top = [0, 0], C = S.newCanopy();
    run(C, show({ mode, dark: mode === "tide" ? 80 : 70 }), 128, bpm, {}, () => crowns(C).forEach((v, i) => { low[i] = Math.min(low[i], v); top[i] = Math.max(top[i], v); }));
    assert.ok(low.every((v) => v < .02) && top.every((v) => v > .95), `${bpm} ${mode}: ${low} ${top}`);
  }
  for (const o of [{ mode: "steady" }, { dark: 0 }]) { const C = S.newCanopy(); run(C, show(o), 64, 150, {}, () => assert.deepEqual(crowns(C), [1, 1])); }
});

test("more darkness is never brighter and leaves the crowns out for longer", () => {
  const share = [30, 70, 100].map((dark) => { let sum = 0, out = 0, n = 0; const C = S.newCanopy(); run(C, show({ mode: "tide", dark }), 64, 150, {}, () => crowns(C).forEach((v) => { sum += v; out += v < .02; n++; })); return [sum / n, out / n]; });
  assert.ok(share[0][0] > share[1][0] && share[1][0] > share[2][0], JSON.stringify(share));
  assert.ok(share[2][1] > share[1][1] + .05, JSON.stringify(share));
  for (let v = 0; v <= 1; v += .1) assert.ok(Math.abs(S.canopyDark(v, 70) - v) < 1e-9, "70 is the score as it is written");
});

test("a solo wins over the focus and a drop, ends after 8 beats or at once, and the focus lights all crowns", () => {
  const C = S.newCanopy(); run(C, show(), 11);
  S.canopyFocus(C); run(C, show(), 2); assert.ok(crowns(C).every((v) => v > .97));
  S.canopySolo(C, 2); run(C, show(), 3, 150, (i) => ({ confirmed: i === 0 }));
  assert.deepEqual([C.focus, ...crowns(C)], [null, 0, 1]);
  run(C, show(), 5.1); assert.equal(C.solo, -1);
  S.canopySolo(C, 0); S.canopySolo(C, 0); assert.equal(C.solo, -1);
});

test("a drop that may come changes no light; one that is certain meets all crowns and begins the score anew", () => {
  const plainRun = S.newCanopy(), hoped = S.newCanopy(), sure = S.newCanopy(), l = [[], [], []];
  run(plainRun, show(), 40, 150, {}, () => l[0].push(...crowns(plainRun)));
  run(hoped, show(), 40, 150, { coming: 1 }, () => l[1].push(...crowns(hoped)));
  assert.deepEqual(l[1], l[0]); assert.ok(hoped.hint > .9);
  run(sure, show(), 21); run(sure, show(), 2, 150, (i) => ({ confirmed: i === 0 }));
  assert.ok(crowns(sure).every((v) => v > .97) && sure.score < 2.1 && sure.nodes.every((n) => n.burst > 0));
});

test("effect, light and colour are held apart from each other", () => {
  const o = show({ auto: true, bars: 32, effect: 7 }), C = S.newCanopy(); S.canopyPick(C, 7); run(C, o, 70);
  assert.deepEqual(C.fx.target, S.canopySets.rave[2], "after 64 beats the third");
  C.hold.light = true; run(C, o, 3); const held = crowns(C), colour = C.colour; run(C, o, 40);
  assert.deepEqual(crowns(C), held); assert.ok(C.colour > colour && C.fx.target !== S.canopySets.rave[2]);
  C.hold = { light: false, colour: true, cast: false }; const still = C.colour, t = C.fx.time; run(C, o, 10);
  assert.ok(C.colour === still && C.fx.time > t && C.score > 0);
  const one = show({ effect: 3 }); S.canopyPick(C, 3); run(C, one, 300); assert.equal(C.fx.target, 3, "without Auto it stays");
});

/** The numbers of a frame, as palmNumbers in the page makes them, with the palms all alike. */
function numbers(o, C = S.newCanopy(), b = bound, up = 1) {
  const a = new Float32Array(S.PALM_NUMBERS); b.objects.forEach((_, i) => { a.set([1, .5, 360, 1], 4 * i); a.set([0, .5, 1, i], 48 + 4 * i); });
  a.set([0, 1, 0, 0], 96); a.set([33.3, .4, .7, up], 100); a.set([.3, 0, 99, 0], 104); S.canopyNumbers(a, C, b, o, up); return a;
}
const frame = (palms) => Object.assign(new Float32Array(140), { palms });
const at = (effect, more = {}) => { const C = S.newCanopy(); Object.assign(C.fx, { from: effect, to: effect, time: 21.3, kick: .3, high: .3 }); C.beat = 17.2; C.colour = 5; return Object.assign(C, more); };
const W = 480, H = 270, scale = 1920 / W;
const lit = (p) => { let n = 0; for (let i = 0; i < W * H; i++) if (p[4 * i] + p[4 * i + 1] + p[4 * i + 2] > 24) n++; return n; };
const lookAt = (i) => { const x = i % W, y = H - 1 - (i / W | 0); return Math.floor((y + .5) * scale) * 1920 + Math.floor((x + .5) * scale); };

test("every effect draws, no two alike, moving leaves or not, and none past the gate", () => {
  const o = show({ sway: 140, drift: 100 }), list = S.canopyEffects.map((_, i) => frame(numbers(o, at(i)))), { pictures } = draw(map, list, W);
  pictures.forEach((p, e) => {
    assert.ok(lit(p) > least(e, 1500), `${S.canopyEffects[e]}: ${lit(p)}`);
    for (let i = 0; i < W * H; i++) if (!map.grove.permit[lookAt(i)] && p[4 * i] + p[4 * i + 1] + p[4 * i + 2]) assert.fail(`${S.canopyEffects[e]} is outside`);
    for (let k = 0; k < e; k++) { let d = 0; for (let i = 0; i < p.length; i += 40) d += Math.abs(p[i] - pictures[k][i]); assert.ok(d / (p.length / 40) > .4, `${S.canopyEffects[e]} is ${S.canopyEffects[k]}`); }
  });
});

test("a crown that is out is black under every effect and scene, the others are as they were", () => {
  const C = at(7); S.canopySeat(C, bound); const all = frame(numbers(show(), C));
  const west = bound.objects.findIndex((n) => n.id === "wc"); C.nodes[west].level = 0;
  const dark = frame(numbers(show(), C)); assert.equal(dark.palms[S.PALM_DIM], 1);
  const [a, b] = draw(map, [all, dark], W).pictures, g = map.grove; let left = 0, off = 0, seen = 0;
  for (let i = 0; i < W * H; i++) { const p = lookAt(i), s = (g.look[4 * p] >> 8) - 1; if (!g.permit[p] || s < 0) continue; const v = b[4 * i] + b[4 * i + 1] + b[4 * i + 2]; if (bound.light[s] === west) left += v; else { seen++; if ([0, 1, 2].some((k) => Math.abs(a[4 * i + k] - b[4 * i + k]) > 1)) off++; } }
  assert.equal(left, 0); assert.ok(seen > 1000 && off === 0, `${off} of ${seen}`);
});

test("the effects know no kit: they draw on a mandala that has no palm in it, and their file names none", () => {
  const look = new Uint16Array(1920 * 1080 * 4), permit = new Uint8Array(1920 * 1080), info = new Float32Array(2048);
  // Twelve petals and a ring around a middle: kind 2 is a stiff part that nothing bends.
  for (let y = 0; y < 1080; y++) for (let x = 0; x < 1920; x++) { const dx = x - 960, dy = y - 540, r = Math.hypot(dx, dy), t = (Math.atan2(dy, dx) / Math.PI / 2 + 1) % 1 * 12, w = Math.floor(t); if (r < 60 || r > 480 || Math.abs(t - w - .5) > .4) continue; const i = y * 1920 + x; permit[i] = 255; look.set([(w + 1) | 256, Math.round(((r - 60) / 420 + .25) / 1.5 * 65535), Math.round((t - w - .5) * r * .52 * 32) + 32768, 640], 4 * i); }
  for (let w = 0; w < 12; w++) info.set([2, 0, 420, 90, w / 11, 12, 60, w / 12 * 6.28], 8 * w);
  const one = { objects: [{ id: "m", i: 0, zone: 1, phase: 0, delay: 0, gain: 1, small: false, centre: [960, 540, 400], anchor: null }], light: [0], creature: [0], faults: [] };
  const mandala = { ...map, grove: { ...map.grove, permit, look, info } }; Object.defineProperty(one, "g", { value: { ...mandala.grove, palms: [{ x: 960, y: 540, r: 480, hub: true }] } });
  const list = S.canopyEffects.map((_, i) => frame(numbers(show(), at(i), one)));
  draw(mandala, list, W).pictures.forEach((p, e) => assert.ok(lit(p) > least(e, 2000), `${S.canopyEffects[e]}: ${lit(p)}`));
  const code = read("objects/effects.glsl").replace(/\/\/.*/g, "");
  assert.doesNotMatch(code, /palm|frond|crown|tree|info|look|life/i);
});

test("held, the light stays through a drop; a focus by hand still brings everybody", () => {
  const C = S.newCanopy(), o = show({ mode: "chase" }); run(C, o, 9); C.hold.light = true; run(C, o, 4); const held = crowns(C);
  run(C, o, 3, 150, (i) => ({ confirmed: i === 0 })); assert.deepEqual(crowns(C), held);
  S.canopyFocus(C); run(C, o, 3); assert.ok(crowns(C).every((v) => v > .95));
});

let page;
after(() => page?.close());
async function fresh() {
  page ??= await openPage({ still: true, native: true });
  await page.eval(`requestAnimationFrame=()=>0;showProject(upgradeProject(${GROVE}),null,false);0`);
  await page.until("air.map&&mapData===air.map&&!working&&!jobs.draft");
}
const steps = (beats, out = "0") => page.eval(`(()=>{let t=last||1000;$('tempo').value=120;for(let i=0;i<${beats}*30;i++){t+=1000/60;frame(t)}canopyShow();return ${out}})()`);

test("the bar and the keys: effect, solo and focus by hand, and nothing of it while a draft is on the output or a trace records", async () => {
  await fresh();
  assert.equal(await steps(3, "$('kitPanel').hidden"), false);
  assert.equal(await page.eval("snapshot().show.canopy===undefined"), true, "as it starts nothing is written");
  await page.eval("kitPads[4+9].click();$('cnM-chase').click();0");
  assert.deepEqual(await steps(3, "[canopyNow.fx.to,snapshot().show.canopy.effect,snapshot().show.canopy.mode,snapshot().version]"), [9, 9, "chase", 3]);
  await page.press("KeyX"); assert.equal(await page.eval("canopyNow.solo"), 1);
  await page.press("KeyO"); assert.deepEqual(await page.eval("[canopyNow.solo,!!canopyNow.focus]"), [-1, true]);
  await page.press("KeyW"); assert.equal(await page.eval("canopy.cast"), "all");
  await page.press("KeyW"); assert.equal(await page.eval("canopy.cast"), "off");
  await page.eval("setEditing(true);0"); await page.press("KeyZ"); assert.equal(await page.eval("canopyNow.solo"), -1);
  await page.eval("setEditing(false);proj.keep=1;showProject(upgradeProject(snapshot()),null,false);0");
  assert.deepEqual(await page.eval("[canopy.effect,canopy.mode,canopyNow.fx.to]"), [9, "chase", 9], "it comes back with the project");
});

test("the test pictures and Blackout know no crowns, and the program sends their light with the frame", async () => {
  await fresh();
  await page.eval("canopy.mode='chase';0");
  const send = (js) => page.eval(`(()=>{${js};const a=palmNumbers(mapData,mapData.table,palmWhite,palmStrobe);return [a[PALM_DIM],a[PALM_LEVEL]>0]})()`);
  await steps(3); await page.eval("canopySolo(canopyNow,0);0"); await steps(3);
  assert.deepEqual(await send(""), [1, true]);
  await page.eval("setEditing(true);setOut('white');0"); await steps(1);
  assert.deepEqual(await send(""), [0, false]);
  await page.eval("setOut('program');setEditing(false);$('black').click();0"); await steps(1);
  assert.deepEqual(await send(""), [0, false]);
  await page.eval("$('black').click();0");
  assert.deepEqual(page.errors, []);
});

test("the keys do nothing behind a dialog, a map that comes in a pause keeps the light, and a lost binding is told in Live and in Map", async () => {
  await fresh(); await steps(3);
  await page.eval("canopy.cast='off';$('keysCard').showModal();0"); await page.press("KeyW"); await page.press("KeyZ");
  assert.deepEqual(await page.eval("[canopy.cast,canopyNow.solo]"), ["off", -1]); await page.eval("$('keysCard').close();0");
  await page.eval("canopyZone(0);0"); await steps(3);
  const levels = "[0,1,2,3,4,5].map(i=>{const n=palmNumbers(mapData,mapData.table,0,[0,0,0,1]);return Math.round(n[PALM_LIFE+4*i+3]*100)})", was = await page.eval(levels);
  assert.ok(was.includes(0) && was.includes(100), `${was}`);
  await page.eval("if(!paused)$('pause').click();setEditing(true);setStep(3);palmEdit(()=>{palms.fit.leaf=9;palms.palms.find(p=>p.id==='ec').canopy={...canopy0(),follow:'gone'}});queueField();0");
  await page.until("!working&&!jobs.air&&!jobs.draft&&draftText===jobText(m,palms)");
  assert.match(await page.eval("palmPanel(true),$('palmFixList').textContent"), /follows a palm that is not there/);
  await page.eval("showDraft();$('applyMap').click();0"); await page.until("mapData===air.map&&mapData.table.fit.leaf===9");
  await page.eval("setEditing(false);frame(last+16);canopyShow();0"); assert.deepEqual(await page.eval(levels), was);
  assert.match(await page.eval("$('kitFault').hidden?'':$('kitFault').title"), /“(?!undefined)[^”]+” follows a palm that is not there/);
  await page.eval("if(paused)$('pause').click();0"); assert.deepEqual(page.errors, []);
});
