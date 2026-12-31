// A background drawn on the wood instead of around it, and the palm project that is made for it. Drawn by the page, so these need no Mac.
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import test from "node:test";
import { fixtures, frames, pack, unpack } from "./cases.mjs";
import { ROOT, SOURCES, atlas, buildPage, openPage } from "./tools.mjs";

const dir = buildPage(), W = 480, H = 270;
const mask = JSON.parse(fs.readFileSync(path.join(ROOT, "tests/fixtures/palms.json"), "utf8"));
const P = new Function(["paths.js", "lists.js", "objects/table.js", "project.js"].map((f) => fs.readFileSync(path.join(SOURCES, f), "utf8")).join("\n") + ";return {newProject,upgradeProject,projectSettings,importLegacySettings,projectProblem}")();
const project = () => JSON.parse(fs.readFileSync(path.join(ROOT, "Palms/Palms.treelive"), "utf8"));

/** Pictures of frames over a mask as the page draws them, bottom row first. */
async function drawn(map, list) {
  const p = await openPage({ still: true, keepMaps: true, shaders: true, dir });
  try {
    // As in optical.test.mjs: only these frames are drawn, through the instanced call.
    await p.eval(`requestAnimationFrame=()=>0;WebGL2RenderingContext.prototype.drawArrays=function(mode,from,n){this.drawArraysInstanced(mode,from,n,1)};gpu.width=${W};gpu.height=${H};gl.viewport(0,0,${W},${H});
      gl.bindTexture(gl.TEXTURE_2D,texture);fillTexture(field(${JSON.stringify(map)}));0`);
    const out = [];
    for (const f of list) out.push(Buffer.from(await p.eval(`(()=>{vf.set(${JSON.stringify([...f])});drawShow(vf);
      const b=new Uint8Array(${W * H * 4});gl.readPixels(0,0,${W},${H},gl.RGBA,gl.UNSIGNED_BYTE,b);let s='';for(let i=0;i<b.length;i+=32768)s+=String.fromCharCode(...b.subarray(i,i+32768));return btoa(s)})()`), "base64"));
    assert.deepEqual(p.errors, []);
    return out;
  } finally { p.close(); }
}

test("on the wood every background lights the wood and nothing beside it, in a change and in a flash too, and no cutout", async () => {
  const cut = structuredClone(fixtures["built-in"].map);
  cut.groups.push({ g: 2, n: "Cutout", cut: true, poly: true, p: [[900, 900], [1150, 900], [1150, 1100], [900, 1100]] });
  const one = unpack(Object.values(frames("built-in", [["one", { "parts.tree": 0, "parts.circles": 0, "backA.gain": 1, "backA.time": 17.3, "backB.scale": 1, "backB.gap": 60, "clk.inside": 1 }]]))[0]);
  // The storm at a strike, with a tip of this tree under it.
  const list = Array.from({ length: 17 }, (_, i) => pack({ ...one, "backA.id": i + 1, ...(i === 10 ? { "backA.time": 2.96 } : {}) }));
  list.push(pack({ ...one, "backA.id": 2, "backD.previous": 15, "backD.mix": .5 }), pack({ ...one, "backA.id": 2, "audio.strobe": 2, "fx.flash": 1, "fx.color": 1 }));
  const map = atlas(cut).buf, clear = [], solid = [], hole = [];
  // Places a few pixels from any edge, so that the size of the picture does not matter.
  for (let y = 4; y < H - 4; y += 2) for (let x = 4; x < W - 4; x += 2) {
    let lo = 255, hi = 0, holes = 255; for (const dy of [-8, 0, 8]) for (const dx of [-8, 0, 8]) { const n = 4 * ((y * 4 + 2 + dy) * 1920 + x * 4 + 2 + dx); lo = Math.min(lo, map[n]); hi = Math.max(hi, map[n]); holes = Math.min(holes, map[n + 1]); }
    const at = ((H - 1 - y) * W + x) * 4; if (hi === 0) clear.push(at); else if (holes === 255) hole.push(at); else if (lo === 255 && map[4 * ((y * 4 + 2) * 1920 + x * 4 + 2) + 1] === 0) solid.push(at);
  }
  assert.ok(clear.length > 1000 && solid.length > 100 && hole.length > 10, [clear.length, solid.length, hole.length].join());
  (await drawn(cut, list)).forEach((b, i) => {
    const sum = (l) => l.reduce((s, n) => s + b[n] + b[n + 1] + b[n + 2], 0);
    assert.equal(sum(clear), 0, `picture ${i + 1} beside the wood`);
    assert.equal(sum(hole), 0, `picture ${i + 1} in the cutout`);
    // The storm is a line in the sky: mostly dark on a tree.
    if (i !== 10) assert.ok(sum(solid) / solid.length > 4, `picture ${i + 1} on the wood: ${(sum(solid) / solid.length).toFixed(1)}`);
  });
});

test("a project keeps “On the wood”, and one without it, or from before it, opens with the background around the tree", () => {
  const p = P.newProject("A"); assert.ok(!("inside" in P.upgradeProject(p).show.background));
  p.show.background.inside = false; assert.ok(!("inside" in P.upgradeProject(p).show.background), "off is not written");
  p.show.background.inside = true; const on = P.upgradeProject(p); assert.equal(on.show.background.inside, true);
  assert.equal(P.importLegacySettings(P.projectSettings(on), P.newProject("B")).show.background.inside, true, "through a settings file");
  assert.ok(!("inside" in P.importLegacySettings(P.projectSettings(P.newProject("C")), on).show.background), "a settings file without it takes it away");
  p.show.background.inside = 1; assert.match(P.projectProblem(p), /show\.background\.inside/);
});

test("the palm project opens, holds the fixture's mask, and its wood fills the palms in one piece per part", () => {
  const p = P.upgradeProject(project()), { buf } = atlas(mask);
  assert.deepEqual(p.mask, P.upgradeProject({ ...p, mask }).mask);
  assert.ok(p.photo && p.show.background.on && p.show.background.inside && p.show.creatures.on);
  assert.ok(p.mask.groups.some((s) => s.poly) && p.mask.groups.some((s) => !s.poly), "outlines for the light, lines for the ways of the creatures");
  const at = (x, y) => buf[4 * (y * 1920 + x)];
  for (const [x, y, what] of [[295, 600, "left trunk"], [1492, 600, "right trunk"], [560, 300, "a frond"], [1160, 520, "another"]]) assert.equal(at(x, y), 255, what);
  for (const [x, y] of [[900, 250], [500, 1000], [1300, 380], [390, 300]]) assert.equal(at(x, y), 0, `sky at ${x}, ${y}`);
});

test("the switch in the Background tab puts the background on the wood, and the frame, the stills and the project say so", async () => {
  const p = await openPage({ still: true, keepMaps: true, dir });
  try {
    await p.eval("window.given=null;const pack=packFrame;packFrame=u=>(given=u,pack(u));0");
    const sent = "(frame(performance.now()),given.clk.inside)";
    await p.eval("requestAnimationFrame=()=>0;stills=()=>{};0");
    assert.equal(await p.eval(sent), 0);
    await p.eval("$('backInside').click()");
    assert.deepEqual(await p.eval(`[${sent},$('backInside').getAttribute('aria-checked'),snapshot().show.background.inside,(lookFrame({scene:0,back:2,shift:0}),given.clk.inside),(stillFrame(names.length+2),given.clk.inside)]`), [1, "true", true, 1, 1]);
    await p.eval("$('backInside').click()");
    assert.deepEqual(await p.eval(`[${sent},'inside' in snapshot().show.background]`), [0, false]);
    assert.deepEqual(p.errors, []);
  } finally { p.close(); }
});
