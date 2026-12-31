// The creatures of the crowns: one on each, each by itself, and none ever on the crown of another.
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import test, { after } from "node:test";
import { GROVE, groveMask, groveTable } from "./grove.mjs";
import { SOURCES, draw, groveAtlas, openPage } from "./tools.mjs";

const read = (f) => fs.readFileSync(path.join(SOURCES, f), "utf8");
const S = new Function(["paths.js", "lists.js", "palm/cues.js", "objects/table.js", "palm/grove.js", "project.js", "frame.gen.js", "creature-sim.js", "creature-mesh.js", "creature-art.js", "creature-draw.js", "objects/score.js", "objects/voice.js", "objects/tales.js", "objects/wow.js", "objects/cast.js"].map(read).join("\n") +
  ";return {TALE,taleNow,canopyPick,newCanopy,canopySeat,canopyStep,canopySolo,canopyFocus,canopyNumbers,canopyShow0,newCast,castSeat,castStep,castPack,creatureHolds,resolveObjects,suggestObjects,PALM_NUMBERS,PALM_SEAT,FRAME_SIZE,CAST_HEAD}")();
const mask = groveMask(), plain = groveTable(mask), base = groveAtlas(mask, plain), g = base.grove, table = S.suggestObjects(mask, plain, g);
table.palms.find((p) => p.id === "ec").canopy.rig = "spirit";
const map = { ...base, table }, bound = S.resolveObjects(mask, table, g), holds = S.creatureHolds(mask, map);
const show = (over) => ({ ...S.canopyShow0(), mode: "steady", cast: "all", ...over });
function start() { const C = S.newCanopy(), K = S.newCast(); S.canopySeat(C, bound); S.castSeat(K, C, bound, g.look, holds); return { C, K }; }
function run({ C, K }, o, beats, f = {}, look = () => {}) {
  for (let i = 0; i < beats * 24; i++) { S.canopyStep(C, o, { db: 1 / 24, dt: 1 / 60, kick: 0, high: 0, energy: 1, rest: 0, quiet: false, confirmed: false, coming: 0, held: false, ...(typeof f === "function" ? f(i) : f) }); S.castStep(K, C, o, 1 / 60, false); look(i); }
}
const by = (K, id) => K.actors.find((a) => a.id === id);

test("two crowns, two creatures: their own blinks, gazes and grips, and every grip on the own crown", () => {
  const s = start(); assert.deepEqual(s.K.actors.map((a) => [a.id, a.kind]), [["wc", "watcher"], ["ec", "spirit"]]);
  for (const a of s.K.actors) { assert.ok(a.holds.length > 3); for (const [x, y] of a.holds) assert.equal(bound.creature[(g.look[4 * (x + 1920 * y)] >> 8) - 1], a.i); }
  let apart = 0, lids = 0, n = 0; const shut = [0, 0], home = new Set(s.K.actors.map((a) => a.holds.map(String)).flat());
  run(s, show(), 160, {}, () => { const [a, b] = s.K.actors; n++; apart += Math.hypot(a.aim[0] - b.aim[0], a.aim[1] - b.aim[1]) > .2; lids += Math.abs(a.c.lid - b.c.lid) > .4; s.K.actors.forEach((q, i) => { shut[i] += q.c.lid < .2; assert.ok(Math.hypot(q.c.body[0] - s.C.nodes[q.i].anchor.x, q.c.body[1] - s.C.nodes[q.i].anchor.y) < 40, "it stays on its crown"); }); });
  assert.ok(apart / n > .4 && lids > 5 && shut.every((v) => v > 3), `${apart / n} ${lids} ${shut}`); assert.ok(home.size > 8);
});

test("a focus and a drop that is certain bring all eyes to one place, one that may come does not", () => {
  const s = start(); run(s, show(), 9); S.canopyFocus(s.C, [960, 200]); run(s, show(), 3);
  const miss = () => s.K.actors.map((a) => { const { x, y } = s.C.nodes[a.i].anchor, [tx, ty] = s.C.focus || [960, 1100], r = Math.max(120, Math.hypot(tx - x, ty - y)); return Math.hypot(a.aim[0] - (tx - x) / r * .96, a.aim[1] - (ty - y) / r * .92); });
  assert.ok(miss().every((v) => v < .05), `${miss()}`);
  run(s, show(), 12); run(s, show(), 3, { coming: 1 }); assert.ok(miss().some((v) => v > .1));
  run(s, show(), 2, (i) => ({ confirmed: i === 0 })); assert.ok(miss().every((v) => v < .06), `${miss()}`);
});

test("at the New Year they turn to the audience, sleep, and are seen when they wake, also on a crown that is out", () => {
  const s = start(), o = show({ mode: "chase", dark: 100 }); run(s, o, 40); const night = (e) => { s.C.night = () => ({ shut: 0, look: 0, wake: 0, ...e }); };
  night({ look: 1 }); run(s, o, 8); for (const a of s.K.actors) { const { x, y } = s.C.nodes[a.i].anchor, r = Math.max(120, Math.hypot(960 - x, 1100 - y)); assert.ok(Math.hypot(a.aim[0] - (960 - x) / r * .96, a.aim[1] - (1100 - y) / r * .92) < .05); }
  night({ shut: 1 }); run(s, o, 2); assert.ok(s.K.actors.every((a) => a.c.lid === 0));
  night({ wake: 1 }); let least = 9, open = 0; run(s, o, 32, {}, (i) => { if (i > 60) { least = Math.min(least, S.castPack(s.K, s.C, 1, 1, 0)?.[0] ?? 0); open = Math.max(open, s.K.actors[0].c.lid); } }); assert.equal(least, 2); assert.ok(open > .8);
  s.C.night = null; let few = 9; run(s, o, 64, {}, () => { few = Math.min(few, S.castPack(s.K, s.C, 1, 1, 0)?.[0] ?? 0); }); assert.ok(few < 2, "afterwards the dark is the show's again");
});

test("held they keep their gaze and go on breathing; off they leave, and on a crown that is out there is none", () => {
  const s = start(); run(s, show(), 8); s.C.hold.cast = true; const aim = s.K.actors.map((a) => [...a.aim]), y = by(s.K, "wc").c.body[1];
  run(s, show(), 20); assert.deepEqual(s.K.actors.map((a) => a.aim), aim); assert.notEqual(by(s.K, "wc").c.body[1], y); s.C.hold.cast = false;
  assert.equal(S.castPack(s.K, s.C, 1, 1, 0)[0], 2);
  S.canopySolo(s.C, 2); run(s, show(), 4); assert.equal(S.castPack(s.K, s.C, 1, 1, 0)[0], 1);
  run(s, show({ cast: "off" }), 12); assert.equal(S.castPack(s.K, s.C, 1, 1, 0), null);
  assert.equal(S.castPack(start().K, start().C, 1, 0, 0), null, "nor while the output is black");
});

/** A frame of the show with its creatures, for the native renderer. */
function frame({ C, K }, o, withCast = true) {
  const a = new Float32Array(S.PALM_NUMBERS); bound.objects.forEach((_, i) => { a.set([1, .5, 360, 1], 4 * i); a.set([0, .5, 1, i], 48 + 4 * i); });
  a.set([0, 0, 1, 0], 96); a.set([33, .4, .7, 1], 100); a.set([.3, 0, 99, 0], 104); S.canopyNumbers(a, C, bound, o, 1);
  return Object.assign(new Float32Array(S.FRAME_SIZE), { palms: a, ...(withCast ? { cast: S.castPack(K, C, 1, 1, 0) } : {}) });
}
const W = 960, H = 540;
const spots = (a, b) => { const out = []; for (let i = 0; i < W * H; i++) if ([0, 1, 2].some((k) => Math.abs(a[4 * i + k] - b[4 * i + k]) > 2)) { const x = i % W * 2 + 1, y = (H - 1 - (i / W | 0)) * 2 + 1; out.push(y * 1920 + x); } return out; };

test("each is drawn on its own crown and nowhere else, whole, and leaves nothing behind for the next frame", () => {
  const s = start(); run(s, show(), 40); const o = show(), f = frame(s, o), none = frame(s, o, false);
  const one = (n) => { const d = f.cast; let at = 1; for (let i = 0; i < n; i++) at += S.CAST_HEAD + S.FRAME_SIZE + d[at + 3]; const len = S.CAST_HEAD + S.FRAME_SIZE + d[at + 3]; return Object.assign(f.slice(), { palms: f.palms, cast: Float32Array.of(1, ...d.subarray(at, at + len)) }); };
  const wide = Object.assign(f.slice(), { palms: f.palms, cast: f.cast.slice() }); { let at = 1; for (let i = 0; i < 2; i++) { wide.cast[at + 2] = 4000; at += S.CAST_HEAD + S.FRAME_SIZE + wide.cast[at + 3]; } }
  const cut = Object.assign(f.slice(), { palms: f.palms, cast: f.cast.slice(0, -3) }), bad = Object.assign(f.slice(), { palms: f.palms, cast: f.cast.map((v, i) => (i === 40 ? NaN : v)) });
  const [without, all, west, east, open, again, short, broken] = draw(map, [none, f, one(0), one(1), wide, none, cut, bad], W).pictures;
  for (const [p, a] of [[west, s.K.actors[0]], [east, s.K.actors[1]]]) { const l = spots(p, without); assert.ok(l.length > 1500, `${a.id}: ${l.length}`); assert.equal(l.filter((i) => bound.creature[(g.look[4 * i] >> 8) - 1] !== a.i).length, 0, a.id); }
  assert.ok(spots(all, without).length > spots(west, without).length);
  assert.equal(spots(open, all).length, 0, "the box cuts nothing off");
  for (const p of [again, short, broken]) assert.ok(p.equals(without), "a list that does not add up draws none, and no state stays");
});

let page;
after(() => page?.close());
test("in the page: the creatures come with W, go with the frame, make way for the large one, and look where the picture is clicked; both renderers draw the same", async () => {
  page = await openPage({ still: true, keepMaps: true, shaders: true, native: true });
  await page.eval(`requestAnimationFrame=()=>0;window.bindings=${JSON.stringify(table)};showProject(upgradeProject({...${GROVE},player:bindings}),null,false);0`);
  await page.until("air.map&&mapData===air.map&&!working");
  const steps = (beats, out = "0") => page.eval(`(()=>{let t=last||1000;$('tempo').value=120;for(let i=0;i<${beats}*30;i++){t+=1000/60;frame(t)}return ${out}})()`);
  await page.eval("$('syphon').click();0"); await page.until("syphon"); await steps(2);
  assert.equal(await page.eval("snapshot().version"), 4);
  await page.press("KeyW"); assert.deepEqual(await steps(4, "[castNow&&castNow[0],canopy.cast]"), [2, "all"]);
  assert.ok(await page.eval("(()=>{sending=false;sent.length=0;frame(last+16);return !!sent.find(m=>m.kind==='frame'&&m.cast)})()"));
  await page.click("#gpu", 300, 200); assert.equal(await page.eval("!!canopyNow.focus&&!creDrag"), true);
  // The same frame in both renderers.
  await page.eval("canopyNow.focus=null;canopy.effect=8;canopyPick(canopyNow,8);canopy.sway=100;canopy.drift=75;canopy.mode='tide';back.on=false;parts.tree=parts.orbs=false;0"); await steps(9);
  // The test browser leaves plain draws undone; these two are made through the instanced call, small, because it draws in software.
  await page.eval(`WebGL2RenderingContext.prototype.drawArrays=function(mode,from,n){this.drawArraysInstanced(mode,from,n,1)};gpu.width=480;gpu.height=270;gl.viewport(0,0,480,270);gl.useProgram(creatureProgram);gl.uniform2f(gl.getUniformLocation(creatureProgram,'resolution'),480,270);gl.useProgram(program);gl.uniform2f(sizeAt,480,270);0`);
  const got = await page.eval(`(()=>{sending=false;sent.length=0;frame(last+16);const m=sent.findLast(m=>m.kind==='frame');vf.set(m.v);drawAll(mapData,palmNumbers(mapData,mapData.table,palmWhite,palmStrobe));const w=gpu.width,h=gpu.height,p=new Uint8Array(w*h*4);gl.readPixels(0,0,w,h,gl.RGBA,gl.UNSIGNED_BYTE,p);let s='';for(let i=0;i<p.length;i+=32768)s+=String.fromCharCode(...p.subarray(i,i+32768));return {w,h,v:[...m.v],palms:m.palms,cast:m.cast,picture:btoa(s),error:gl.getError()}})()`);
  const nums = (b) => { const d = Buffer.from(b, "base64"); return new Float32Array(d.buffer.slice(d.byteOffset, d.byteOffset + d.length)); };
  assert.equal(got.error, 0); const v = new Float32Array(got.v), palms = nums(got.palms), cast = nums(got.cast), here = [Buffer.from(got.picture, "base64")];
  // And every effect alone, on leaves that move: the two have to work out the same movement and the same sparks.
  const alone = [...Array(16).keys()].map((e) => { const p = palms.slice(); p[120] = p[121] = e; return p; });
  for (const p of alone) here.push(Buffer.from(await page.eval(`(()=>{castNow=null;vf.set(${JSON.stringify([...v])});drawAll(mapData,new Float32Array(${JSON.stringify([...p])}));const p=new Uint8Array(480*270*4);gl.readPixels(0,0,480,270,gl.RGBA,gl.UNSIGNED_BYTE,p);let s='';for(let i=0;i<p.length;i+=32768)s+=String.fromCharCode(...p.subarray(i,i+32768));return btoa(s)})()`), "base64"));
  const far = draw(map, [Object.assign(v.slice(), { palms, cast }), ...alone.map((p) => Object.assign(v.slice(), { palms: p }))], got.w).pictures;
  far.forEach((f, n) => {
    let off = 0, lit = 0; for (let i = 0; i < f.length; i += 4) { if (f[i] + f[i + 1] + f[i + 2] > 30) lit++; if ([0, 1, 2].some((k) => Math.abs(f[i + k] - here[n][i + k]) > 12)) off++; }
    assert.ok(lit > 2000 && off / lit < .08, `${n ? "effect " + (n - 1) : "with creatures"}: ${off} of ${lit} pixels differ`);
  });
  await page.press("KeyC"); assert.deepEqual(await page.eval("[cre.on,canopy.cast]"), [true, "off"]);
  await page.press("KeyW"); assert.deepEqual(await page.eval("[cre.on,canopy.cast]"), [false, "all"]);
  // A settings file with the large one, and a project that somehow holds both.
  await page.eval("applyCreatures({...creatures0(),on:true});0"); assert.deepEqual(await page.eval("[cre.on,canopy.cast]"), [true, "off"]);
  await page.eval("palmOpen({on:true,look:'auto'},{...canopyShow0(),cast:'all'});0"); assert.deepEqual(await page.eval("[cre.on,canopy.cast]"), [true, "off"]);
  assert.deepEqual(page.errors, []);
});

test("a creature blinks as often as its palm says, and as ever when it says nothing", () => {
  const count = (blink) => {
    const t = structuredClone(table), p = t.palms.find((p) => p.id === "wc"); if (blink) p.canopy.blink = blink;
    const b = S.resolveObjects(mask, t, g), s = { C: S.newCanopy(), K: S.newCast() }; S.canopySeat(s.C, b); S.castSeat(s.K, s.C, b, g.look, holds);
    let n = 0, was = by(s.K, "wc").c.blinkAt; run(s, show(), 300, {}, () => { const { blinkAt } = by(s.K, "wc").c; n += blinkAt !== was; was = blinkAt; }); return n;
  };
  const [plain, usual, often, seldom] = [count(), count(100), count(300), count(25)];
  assert.equal(plain, usual); assert.ok(seldom > 0 && seldom * 2.5 < usual && usual * 2 < often, `${[plain, usual, often, seldom]}`);
});

test("in a story without eyes of its own the creatures go, and come back with the next effect or by Focus; where eyes act they are dim until it is their turn", () => {
  const T = S.TALE, step = (C, K, o, beats) => { for (let i = 0; i < beats * 24; i++) { C.at = (C.at ?? 0) + 1 / 24; S.canopyStep(C, o, { db: 1 / 24, dt: 1 / 60, kick: .5, high: .2, energy: 1, rest: 0, quiet: false, confirmed: false, coming: 0, held: false, at: C.at, bass: .5, heard: true, mood: "groove", tension: 0 }); S.castStep(K, C, o, 1 / 60, true); } return K.actors.map((a) => a.opacity); };
  const begin = (id) => { const C = S.newCanopy(), K = S.newCast(), o = { ...S.canopyShow0(), cast: "all" }; S.canopySeat(C, bound); S.castSeat(K, C, bound, g.look, holds); S.canopyPick(C, 6); step(C, K, o, 8); S.canopyPick(C, id); return [C, K, o]; };
  for (const id of [T.nerve, T.sea, T.arms, T.silver, T.shift, T.rain, T.sign]) {
    const [C, K, o] = begin(id), early = step(C, K, o, .5), gone = step(C, K, o, 7.5); assert.ok(early.every((v) => v > .3), `${id} smoothly: ${early}`); assert.ok(gone.every((v) => v < .02), `${id}: ${gone}`); assert.equal(o.cast, "all");
    S.canopyFocus(C); assert.ok(step(C, K, o, 6).every((v) => v > .6), `${id} by Focus`); assert.ok(step(C, K, o, 14).every((v) => v < .05), `${id} after it`);
    S.canopyPick(C, 6); assert.ok(step(C, K, o, 8).every((v) => v > .95), `${id} back`);
  }
  const [C, K, o] = begin(T.hunt); let wait = 0; for (let i = 0; i < 40 * 8; i++) { const l = step(C, K, o, 1 / 8), { b } = S.taleNow(C.voice, T.hunt); if (C.fx.fade < 1 || C.beat < 14) continue; if (b > 4 && b < 11.5) wait = Math.max(wait, ...l); } assert.ok(wait < .36, `they wait: ${wait}`);
  const [D, L, p] = begin(T.gods); assert.ok(step(D, L, p, 12).every((v) => v < .3), "the gods"); const [E, M, q] = begin(T.mind); let gold = 0; for (let i = 0; i < 160; i++) { step(E, M, q, 1 / 8); gold = Math.max(gold, ...M.actors.map((a) => a.tint ?? 0)); } assert.ok(gold > .7, `gold: ${gold}`);
});
