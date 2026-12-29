// The creature over the tree. Sources/creature-sim.js runs here without a page, the pictures come from
// the native renderer, and the hand on it (keys, pointer, buttons) is tried in the page.
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import test, { after } from "node:test";
import { fixtures, frames, pack, unpack } from "./cases.mjs";
import { ROOT, SOURCES, atlas, buildPage, draw, openPage } from "./tools.mjs";

const load = (files, names) => new Function(files.map((f) => fs.readFileSync(path.join(SOURCES, f), "utf8")).join("\n") + `;return {${names}}`)();
const S = load(["paths.js", "creature-sim.js"], "creatureHolds,creatureHome,newCreature,stepCreature,creatureCharge,creatureFire,creatureCalm,creatureLetGo,creatureReseat,creaturePoints,creatureAt");
const P = load(["paths.js", "lists.js", "project.js"], "newProject,projectProblem,projectSettings,importLegacySettings,upgradeProject,creatures0");
const KINDS = ["watcher", "weaver", "serpent"];
const tree = fixtures["built-in"].map, holds = S.creatureHolds(tree, atlas(tree));
const how = (o = {}) => ({ kind: "watcher", mode: "manual", surface: "stage", size: 100, speed: 100, holds, dir: [0, 0], goal: null, gaze: [0, 0], ...o });
const run = (c, seconds, o, fps = 60, each) => { for (let i = 0; i < Math.round(seconds * fps); i++) { S.stepCreature(c, 1 / fps, o); each?.(i / fps); } };
const near = (a, b, by, say) => a.forEach((v, i) => assert.ok(Math.abs(v - b[i]) <= by, `${say ?? ""} ${a} against ${b}`));

test("every hold of a creature lies on the wood of the applied map", () => {
  for (const [name, { map }] of Object.entries(fixtures)) {
    const { buf } = atlas(map), found = S.creatureHolds(map, atlas(map));
    assert.ok(found.length > 30, name);
    for (const [x, y] of found) { const i = 4 * (x + y * 1920); assert.ok(buf[i] >= 100 && buf[i + 1] <= 40, `${name} ${x},${y}`); }
  }
  // Another zoom, a hidden group, a cutout over a branch: the map says where wood is.
  const small = { ...structuredClone(tree), zoom: tree.zoom * .7 }, bare = { ...structuredClone(tree), on: [true, false, true] };
  for (const m of [small, bare]) { const { buf } = atlas(m); for (const [x, y] of S.creatureHolds(m, atlas(m))) assert.ok(buf[4 * (x + y * 1920)] >= 100); }
  const none = { ...structuredClone(tree), groups: [] };
  assert.deepEqual(S.creatureHolds(none, atlas(none)), []);
});

test("the same hand moves a creature the same way at 30 and at 60 frames a second", () => {
  for (const kind of KINDS) {
    const go = (fps) => {
      const c = S.newCreature(3), o = how({ kind });
      run(c, 1, Object.assign(o, { dir: [1, -1] }), fps); run(c, 1, Object.assign(o, { dir: [0, 0] }), fps);
      S.creatureCharge(c); run(c, .5, o, fps); S.creatureFire(c); run(c, .5, o, fps);
      return [...S.creatureAt(c), ...S.creaturePoints(c, kind).flat()];
    };
    near(go(30), go(60), 1, kind);
  }
});

test("the keys cross the middle 80% of the stage in two to three seconds, and a diagonal is no faster", () => {
  const c = S.newCreature(1), o = how({ dir: [-1, 0] });
  run(c, 4, o);
  let from, to; run(c, 5, Object.assign(o, { dir: [1, 0] }), 60, (t) => { if (c.body[0] > 192) from ??= t; if (c.body[0] > 1728) to ??= t; });
  assert.ok(to - from > 2 && to - from < 3, `${to - from} s`);
  const d = S.newCreature(1); run(d, .5, how({ dir: [1, 1] }));
  assert.ok(Math.hypot(...d.vel) < 625, String(d.vel));
});

test("a locked gaze stays on its point while the body goes through it", () => {
  for (const kind of KINDS) {
    const c = S.newCreature(1), o = how({ kind });
    c.target = [960, 540]; run(c, 3, Object.assign(o, { goal: [400, 540] }));
    assert.ok(c.look[0] > .9, "looks right, at the point");
    run(c, 3, Object.assign(o, { goal: [1500, 540] }), 60, () => assert.ok([...c.look, ...c.center, c.heading].every(Number.isFinite)));
    assert.deepEqual(c.target, [960, 540]); assert.ok(c.look[0] < -.9, "looks back at it");
  }
});

test("a lunge starts at once, peaks within 160 ms and comes back within 700 ms; the Weaver stays where it lands", () => {
  for (const kind of KINDS) {
    const c = S.newCreature(1), o = how({ kind }); c.target = [1800, 540]; run(c, 1.5, o);
    const start = S.creatureAt(c)[0]; S.creatureCharge(c); run(c, 1, o); assert.equal(c.charge, 1);
    const drawn = S.creatureAt(c)[0]; assert.ok(drawn < start - 40, "draws back");
    assert.equal(S.creatureFire(c), true); assert.equal(S.creatureFire(c), false, "one charge, one lunge");
    c.target = [100, 540];
    let most = -Infinity, at = 0; const xs = []; run(c, .75, o, 60, (t) => { const x = S.creatureAt(c)[0]; xs.push(x); if (x > most + 1) { most = x; at = t + 1 / 60; } });
    assert.ok(xs[0] > drawn, "the first frame moves"); assert.ok(at >= .09 && at <= .17, `${kind} peak at ${at}`); assert.ok(most > start + 200, "towards where it looked when let go");
    if (kind === "weaver") assert.ok(xs.at(-1) > start + 200); else near([xs.at(-1)], [start], 12, kind);
  }
  const c = S.newCreature(1), o = how(); run(c, 1, o); S.creatureCharge(c); run(c, .03, o); S.creatureFire(c); let far = 0; run(c, .2, o, 60, () => { far = Math.max(far, Math.hypot(...c.push)); });
  assert.ok(far > 90, "a short press shows too");
});

test("a planted limb keeps its place, and no more than a few step at once", () => {
  for (const [kind, limbs, air] of [["watcher", 7, 2], ["weaver", 8, 3]]) {
    const c = S.newCreature(2), o = how({ kind }); run(c, 1, o); let was = c.grips.map((g) => ({ p: [...g.p], planted: g.to && g.t === 1, to: g.to })), steps = 0;
    assert.equal(was.length, limbs);
    run(c, 4, Object.assign(o, { dir: [1, 0] }), 120, () => {
      const now = c.grips.map((g) => ({ p: [...g.p], planted: g.to && g.t === 1, to: g.to }));
      now.forEach((g, i) => { if (g.planted && was[i].planted && g.to === was[i].to) assert.deepEqual(g.p, was[i].p); if (was[i].planted && !g.planted) steps++; });
      assert.ok(c.grips.filter((g) => g.to && g.t < 1).length <= air, kind); was = now;
    });
    assert.ok(steps > 5, `${kind} walked: ${steps}`);
    // Another map: nothing of the old holds is left after one step.
    const moved = holds.map(([x, y, w]) => [x + 7, y, w]); const pose = c.grips.map((g) => [...g.p]); S.creatureReseat(c);
    for (let i = 0; i < 240; i++) { S.stepCreature(c, 1 / 60, how({ kind, holds: moved })); for (const [k, g] of c.grips.entries()) { if (g.to) assert.ok(moved.includes(g.to)); assert.ok(Math.hypot(g.p[0] - pose[k][0], g.p[1] - pose[k][1]) < 90, `${kind} steps to its new hold`); pose[k] = [...g.p]; } }
    assert.ok(c.grips.some((g) => g.to));
  }
});

test("a limb that is in the air when another map comes takes hold on it like the rest", () => {
  const moved = holds.map(([x, y, w]) => [x + 7, y, w]);
  for (const kind of ["watcher", "weaver"]) {
    let caught = 0;
    for (let k = 0; k < 20; k++) {
      const c = S.newCreature(2); run(c, .7 + k / 30, how({ kind, dir: [1, 0] }));
      if (c.grips.some((g) => g.to && g.t < 1)) caught++;
      S.creatureReseat(c); run(c, 4, how({ kind, holds: moved }));
      // As one that has always been there: none is left in the air, and as many hold on.
      const fresh = S.newCreature(2); run(fresh, .1, how({ kind })); fresh.body = [...c.body]; fresh.center = [...c.center]; S.creatureLetGo(fresh); run(fresh, 4, how({ kind, holds: moved }));
      assert.ok(c.grips.every((g) => g.t === 1), `${kind} ${k}: a limb stays in the air`);
      assert.equal(c.grips.filter((g) => g.to).length, fresh.grips.filter((g) => g.to).length, `${kind} ${k}`);
    }
    assert.ok(caught > 10, `${kind}: ${caught} of 20 had a limb in the air`);
  }
});

test("whatever cuts a charge or a lunge off, the creature does not jump, and another kind does not go on with it", () => {
  // The farthest a lunge itself goes in one frame of 1/60 s is about 55 px; a cut-off one has to stay well under it.
  const kinds = KINDS.flatMap((a) => KINDS.filter((b) => b !== a).map((b) => [a, b]));
  const cut = (kind, wait, end, next = kind) => {
    const c = S.newCreature(1); c.target = [1800, 540]; run(c, 1, how({ kind })); const start = S.creatureAt(c);
    S.creatureCharge(c); run(c, 1, how({ kind })); if (wait !== null) { S.creatureFire(c); run(c, wait, how({ kind })); }
    let was = S.creatureAt(c); const from = was, say = `${kind} ${wait} ${next}`; end(c);
    run(c, 1.5, how({ kind: next }), 60, () => { const at = S.creatureAt(c); assert.ok(Math.hypot(at[0] - was[0], at[1] - was[1]) < 36, `${say}: ${was} to ${at}`); assert.ok(at[0] < Math.max(from[0], start[0]) + 62, `${say} goes no farther than out of what was left of the charge`); was = at; });
  };
  for (const kind of KINDS) { cut(kind, null, S.creatureCalm); if (kind !== "weaver") for (const wait of [.05, .13, .3]) cut(kind, wait, (c) => { S.creatureCharge(c); S.creatureCalm(c); }); }
  for (const [a, b] of kinds) for (const wait of [null, .05, .13, .3]) cut(a, wait, (c) => { S.creatureCalm(c); S.creatureLetGo(c); }, b);
});

test("the serpent follows its head: links keep their length and its bends their limit", () => {
  const c = S.newCreature(1), o = how({ kind: "serpent" });
  run(c, 6, o, 60, (t) => {
    o.dir = [[1, 0], [0, 1], [-1, 0], [0, -1]][Math.floor(t * 2) % 4]; let last;
    for (let i = 1; i < c.spine.length; i++) {
      const [p, q] = [c.spine[i - 1], c.spine[i]], a = Math.atan2(q[1] - p[1], q[0] - p[0]); near([Math.hypot(q[0] - p[0], q[1] - p[1])], [16.2], .01);
      if (last !== undefined) assert.ok(Math.abs(Math.atan2(Math.sin(a - last), Math.cos(a - last))) < .196); last = a;
    }
  });
  assert.equal(S.creaturePoints(c, "serpent").length, 16);
});

test("by itself a creature goes about, looks around and never lunges; the same seed lives the same life", () => {
  for (const kind of KINDS) {
    const life = () => { const c = S.newCreature(5), seen = new Set; let way = 0, was; run(c, 40, how({ kind, mode: "auto" }), 60, () => { seen.add(c.auto.state); assert.equal(c.attack, null); assert.equal(c.charge, 0); const at = S.creatureAt(c); if (was) way += Math.hypot(at[0] - was[0], at[1] - was[1]); was = at; }); return [way, was, [...seen].sort()]; };
    const a = life(); assert.ok(a[0] > 800, kind); assert.deepEqual(a[2], ["look", "move", "recover", "still"]); assert.deepEqual(a, life());
  }
  const c = S.newCreature(5); run(c, 1, how()); const at = S.creatureAt(c); run(c, 20, how()); near(S.creatureAt(c), at, 1, "in Manual it stays");
});

test("on the wood alone the body sits on a hold and does not flutter between two", () => {
  const c = S.newCreature(1), o = how({ surface: "wood", goal: [1500, 300] }); run(c, 3, o); const seat = c.seat; let changes = 0, was = seat;
  assert.ok(holds.includes(seat)); near(c.center, seat, 2);
  run(c, 2, o, 60, (t) => { o.goal = [1500 + 6 * Math.sin(t * 40), 300]; if (c.seat !== was) { changes++; was = c.seat; } }); assert.ok(changes <= 1, String(changes));
});

// A frame with a creature in a pose of its own.
const posed = (kind, over = {}, scene = { "show.scene": 7 }) => {
  const c = S.newCreature(1); c.target = [1500, 300]; run(c, 1.5, how({ kind })); const [x, y] = S.creatureAt(c), v = unpack(frames("built-in", [["x", scene]]).x);
  Object.assign(v, { "creA.kind": KINDS.indexOf(kind) + 1, "creA.level": 1, "creA.x": x, "creA.y": y, "creB.scale": 1, "creB.heading": c.heading, "creB.gazeX": c.look[0], "creB.gazeY": c.look[1], "creC.lid": 1, "creC.phase": c.phase, "creD.gain": 1 });
  S.creaturePoints(c, kind).forEach(([a, b], i) => { v[`creP${(i >> 1) + 1}.x${i % 2 + 1}`] = a; v[`creP${(i >> 1) + 1}.y${i % 2 + 1}`] = b; });
  return pack({ ...v, ...over });
};
const plain = (scene = { "show.scene": 7 }) => frames("built-in", [["x", scene]]).x;
const W = 960, H = 540, map = atlas(tree).buf;
/** Per pixel, bottom row first as the renderer reads it: is there wood without a cutout anywhere under it? */
const woody = (n) => { const x = (n % W) * 2, y = (H - 1 - Math.floor(n / W)) * 2; for (let dy = -2; dy < 4; dy++) for (let dx = -2; dx < 4; dx++) { const i = 4 * (Math.min(1919, Math.max(0, x + dx)) + Math.min(1079, Math.max(0, y + dy)) * 1920); if (map[i] && map[i + 1] < 255) return true; } return false; };
const changed = (a, b) => { const out = []; for (let n = 0; n < W * H; n++) if (a[4 * n] !== b[4 * n] || a[4 * n + 1] !== b[4 * n + 1] || a[4 * n + 2] !== b[4 * n + 2]) out.push(n); return out; };

test("each creature shows in the gaps between branches on the stage, and on the wood alone nowhere else", () => {
  const list = [plain(), ...KINDS.flatMap((k) => [posed(k), posed(k, { "creC.wood": 1 })])], [off, ...on] = draw(tree, list, W).pictures;
  KINDS.forEach((k, i) => {
    const stage = changed(off, on[2 * i]), wood = changed(off, on[2 * i + 1]);
    assert.ok(stage.filter((n) => !woody(n)).length > 8000, `${k} in the gaps`); assert.ok(wood.length > 1500, `${k} on the wood`);
    assert.deepEqual(wood.filter((n) => !woody(n)), [], `${k} off the wood`);
  });
});

test("with a creature on, Blackout is black, and the white mask and the outline are as without it", () => {
  const cases = [{ "show.master": 0 }, { "show.white": 1 }, { "show.white": 2 }], list = cases.flatMap((o) => KINDS.map((k) => posed(k, o))), bare = cases.map((o) => plain({ "show.scene": 7, ...o }));
  const all = draw(tree, [...bare, ...list], W).pictures; list.forEach((_, i) => assert.deepEqual(changed(all[Math.floor(i / 3)], all[3 + i]), [], `${Object.keys(cases[Math.floor(i / 3)])} ${KINDS[i % 3]}`));
  for (let i = 0; i < all[0].length; i += 4) if (all[0][i] + all[0][i + 1] + all[0][i + 2]) assert.fail("light in Blackout");
});

test("the master dims a creature with the rest, and the impulse and the strobe leave it alone", () => {
  // Wood, circles and background off: what is left is the creature.
  const dark = { "show.scene": 7, "parts.tree": 0, "parts.circles": 0 }, light = (img) => { let n = 0; for (let i = 0; i < img.length; i += 4) n += img[i] + img[i + 1] + img[i + 2]; return n; };
  const [whole, half, struck, flashed] = draw(tree, [posed("watcher", {}, dark), posed("watcher", { "show.master": .5 }, dark), posed("watcher", { "clockData.drop": .5 }, dark), posed("watcher", { "audio.strobe": 7, "fx.floor": 0 }, dark)], W).pictures;
  assert.ok(light(whole) > 1e6); assert.ok(Math.abs(light(half) / light(whole) - .5) < .03, String(light(half) / light(whole)));
  assert.deepEqual(changed(whole, struck), []); assert.deepEqual(changed(whole, flashed), []);
});

test("a project keeps its creature, and a file without one or with a damaged one is told apart", () => {
  const p = P.newProject("x"), mine = { on: true, kind: "serpent", mode: "auto", surface: "wood", size: 120, speed: 80, gain: 60, sound: false };
  assert.equal(P.projectProblem(p), ""); assert.equal("creatures" in p.show, false); assert.equal("creatures" in P.projectSettings(p), false);
  p.show.creatures = mine; assert.equal(P.projectProblem(p), ""); assert.deepEqual(P.upgradeProject(p).show.creatures, mine); assert.deepEqual(P.projectSettings(p).creatures, mine);
  p.show.creatures = P.creatures0(); assert.equal("creatures" in P.upgradeProject(p).show, false, "as it starts is no field");
  for (const [key, v] of [["size", 49], ["speed", 201], ["gain", "9"], ["mode", "wild"], ["surface", 1], ["kind", " "], ["kind", 3], ["on", 1], ["sound", null]]) { p.show.creatures = { ...mine, [key]: v }; assert.match(P.projectProblem(p) ?? "", new RegExp(`creatures.${key}`), `${key} ${v}`); }
  p.show.creatures = { ...mine, kind: "kraken" }; assert.equal(P.projectProblem(p), "", "one of a newer version opens");
  for (const f of ["blank.treelive", "full.treelive", "items.treelive"]) assert.equal("creatures" in P.upgradeProject(JSON.parse(fs.readFileSync(path.join(ROOT, "tests/fixtures/projects", f), "utf8"))).show, false, f);
});

const dir = buildPage();

test("the page and the Mac app draw the same creature from the same frame", async () => {
  // This browser draws in software and slowly: the show itself stays undrawn, and only these frames are, through the instanced call that still leaves alone.
  const p = await openPage({ still: true, dir }), list = KINDS.map((k) => posed(k)), native = draw(tree, list, W).pictures;
  try {
    await p.eval(`requestAnimationFrame=()=>0;WebGL2RenderingContext.prototype.drawArrays=function(mode,from,n){this.drawArraysInstanced(mode,from,n,1)};gpu.width=${W};gpu.height=${H};gl.viewport(0,0,${W},${H});gl.useProgram(creatureProgram);gl.uniform2f(gl.getUniformLocation(creatureProgram,'resolution'),${W},${H});
      gl.useProgram(program);gl.uniform2f(sizeAt,${W},${H});gl.bindTexture(gl.TEXTURE_2D,texture);fillTexture(field(${JSON.stringify(tree)}));0`);
    for (const [i, frame] of list.entries()) {
      const web = Buffer.from(await p.eval(`(()=>{vf.set(${JSON.stringify([...frame])});uniforms.forEach((u,i)=>gl.uniform4fv(u,vf,i*4,4));gl.drawArrays(gl.TRIANGLES,0,3);drawCreature();
        const b=new Uint8Array(${W * H * 4});gl.readPixels(0,0,${W},${H},gl.RGBA,gl.UNSIGNED_BYTE,b);let s='';for(let i=0;i<b.length;i+=32768)s+=String.fromCharCode(...b.subarray(i,i+32768));return btoa(s)})()`), "base64");
      assert.ok(web.some((v, n) => n % 4 < 3 && v > 60), "something was drawn");
      let far = 0, sum = 0;
      for (let n = 0; n < web.length; n += 4) { const d = Math.max(...[0, 1, 2].map((c) => Math.abs(web[n + c] - native[i][n + c]))); sum += d; if (d > 24) far++; }
      assert.ok(far / (W * H) < .01 && sum / (W * H) < 1, `${KINDS[i]}: ${(100 * far / (W * H)).toFixed(2)}% of pixels differ by more than 24, ${(sum / (W * H)).toFixed(2)} on average`);
    }
    assert.deepEqual(p.errors, []);
  } finally { p.close(); }
});

let page;
// Both maps are computed, the one on the output and the draft, and the creature has the holds of the first.
const SETTLED = "!working&&!jobs.air&&!jobs.draft&&draftMap&&air.map&&creMap===air.map&&creHolds.length>0";
const open = async () => { page ??= await openPage({ still: true, dir }); await page.width(1440, 900); await page.until(SETTLED); return page; };
after(() => page?.close());
/** The show without its own clock, so that a test says when time passes: go(seconds). It waits for the one frame that was still on its way, and keeps the timer for hidden windows from taking over. */
const fresh = `window.nextFrame??=requestAnimationFrame.bind(window);requestAnimationFrame=()=>0;window.go=(s)=>{for(let i=0;i<Math.round(s*60);i++)creatureFrame(1/60,!paused)};window.shots=0;if(!window.fire0){window.fire0=creatureFire;creatureFire=c=>{const r=fire0(c);if(r)shots++;return r}}
 creMenu(false);if(black)$('black').click();if(paused)$('pause').click();setEditing(false);setLayout('standard');applyCreatures({...creatures0(),on:true});go(1);new Promise(r=>nextFrame(()=>{rafAt=Infinity;r(0)}))`;

test("the keys of the creature lead it, by their place on the keyboard, and only where they should", async () => {
  const p = await open(); await p.eval(fresh);
  const x = "Math.round(beastie.body[0])", was = await p.eval(x);
  await p.down("KeyK"); await p.eval("go(.5)"); await p.up("KeyK"); await p.eval("go(.5)"); const right = await p.eval(x); assert.ok(right > was + 150, `${was} ${right}`);
  await p.eval("go(1)"); assert.equal(await p.eval(x), right, "let go, it stands");
  await p.press("KeyC"); assert.equal(await p.eval("cre.on"), false); await p.press("KeyC"); assert.equal(await p.eval("cre.on"), true); await p.eval("go(1)");
  await p.press("Period"); assert.equal(await p.eval("cre.kind"), "weaver"); await p.press("Comma"); await p.press("Comma"); assert.equal(await p.eval("cre.kind"), "serpent"); assert.equal(await p.eval(x), right);
  await p.press("KeyM"); assert.equal(await p.eval("cre.mode"), "auto"); await p.eval("go(3)"); const auto = await p.eval(x); await p.press("KeyJ"); assert.equal(await p.eval("cre.mode"), "manual"); assert.ok(Math.abs(await p.eval(x) - auto) < 2, "no jump");
  await p.eval("go(.5);beastie.target=[900,500];0"); await p.down("KeyK", { shift: true }); await p.eval("go(.2)"); await p.up("KeyK"); assert.equal(await p.eval("creLocked&&beastie.target[0]>1000"), true, "Shift moves the gaze and locks it");
  await p.press("KeyR"); assert.equal(await p.eval("creLocked"), false); await p.eval("go(6)"); assert.ok(await p.eval("creGap(beastie.body,creatureHome(creHolds))<6"), "home");
  // Not in a field, a dialog, with a command key, in Map or in Sequence.
  const now = () => p.eval("JSON.stringify([cre,creHeld.size,creBy])"), before = await now();
  await p.press("KeyC", { meta: true }); await p.eval("$('keysCard').showModal()"); await p.press("KeyC"); await p.eval("$('keysCard').close();setEditing(true)"); await p.press("KeyC"); await p.press("KeyM"); await p.eval("setEditing(false);openSequence()"); await p.press("KeyC"); await p.eval("setEditing(false)");
  assert.equal(await now(), before); assert.deepEqual(p.errors, []);
});

test("one hold and one release is one lunge; whatever takes the hand away ends the charge without one", async () => {
  const p = await open(); await p.eval(fresh);
  await p.down("KeyI"); for (let i = 0; i < 30; i++) await p.down("KeyI", { repeat: true }); await p.eval("go(1)"); assert.equal(await p.eval("beastie.charge"), 1); await p.up("KeyI"); await p.up("KeyI"); assert.equal(await p.eval("shots"), 1);
  for (const [what, end] of Object.entries({ blur: "window.dispatchEvent(new Event('blur'))", pause: "$('pause').click()", blackout: "$('black').click()", map: "setEditing(true);go(.1)", sequence: "openSequence();go(.1)", layout: "setLayout('performance')", off: "creSwitch()", kind: "creKind(1)", auto: "creMode()", project: "applyCreatures({...creatures0(),on:true})", "applied map": "creMap=null;go(.1)" })) {
    await p.eval(fresh); await p.down("KeyI"); await p.eval("go(.5)"); assert.ok(await p.eval("beastie.charge>.5"), what); await p.eval(end + ";0"); await p.up("KeyI");
    assert.deepEqual(await p.eval("[shots,beastie.charge,creBy,creHeld.size]"), [0, 0, null, 0], what);
  }
  assert.equal(await p.eval("applyCreatures({...creatures0(),on:true}),creWind('key'),creLoose('key'),beastie.charging"), false, "let go before its first step");
  // The button and the right button of the mouse; one never lets go what the other holds.
  await p.eval(fresh); const send = (type, on, o) => `$('${on}').dispatchEvent(new PointerEvent('${type}',{bubbles:true,cancelable:true,pointerId:7,...${JSON.stringify(o ?? {})}}))`;
  await p.eval(`${send("pointerdown", "creActMenu", { button: 0 })};go(.3);0`); await p.press("KeyI"); assert.equal(await p.eval("shots"), 0); await p.eval(`${send("pointerup", "creActMenu")};0`); assert.equal(await p.eval("shots"), 1);
  // A real press, as the browser sends its own menu to whatever holds the pointer.
  const [x, y] = await p.eval("(()=>{window.menus=[];addEventListener('contextmenu',e=>menus.push(e.defaultPrevented));const r=gpu.getBoundingClientRect();return [r.left+60,r.top+60]})()");
  await p.right("mousePressed", x, y); await p.eval("go(.3)"); assert.ok(await p.eval("beastie.charge>.2")); await p.right("mouseReleased", x, y); assert.deepEqual(await p.eval("[shots,menus]"), [2, [true]]);
  await p.eval("creMode();0"); await p.right("mousePressed", x, y); await p.right("mouseReleased", x, y); assert.deepEqual(await p.eval("[shots,menus]"), [2, [true, false]], "without a charge the menu is the browser's");
  // Letting go of a letter while Cmd is down goes unheard.
  await p.eval(fresh); await p.down("KeyK"); await p.eval("dispatchEvent(new KeyboardEvent('keydown',{code:'MetaLeft',key:'Meta',metaKey:true}));0"); assert.equal(await p.eval("creHeld.size"), 0);
});

test("the pointer on the output picture leads the gaze and pulls the body, at any size of the picture", async () => {
  const p = await open(); await p.eval(fresh); const box = () => p.eval("(()=>{const r=gpu.getBoundingClientRect();return [r.left,r.top,r.width,r.height]})()");
  const send = (type, x, y, o = {}) => p.eval(`$('gpu').dispatchEvent(new PointerEvent('${type}',{bubbles:true,pointerId:1,clientX:${x},clientY:${y},...${JSON.stringify(o)}}));0`);
  for (const k of ["standard", "performance", "preview"]) {
    await p.eval(`setLayout('${k}');creFit();0`); const [l, t, w, h] = await box(); await send("pointermove", l + w * .75, t + h * .25); near(await p.eval("beastie.target"), [1440, 270], 3, k);
  }
  const [l, t, w, h] = await box(); await p.press("KeyY"); await send("pointermove", l + w * .1, t + h * .1); near(await p.eval("beastie.target"), [1440, 270], 3, "locked");
  await send("pointerdown", l + w * .3, t + h * .5, { button: 0 }); await p.eval("go(3)"); near(await p.eval("beastie.body"), [576, 540], 12, "pulled"); near(await p.eval("beastie.target"), [1440, 270], 3, "still locked");
  await send("pointerup", l, t); await p.eval("go(1)"); assert.equal(await p.eval("creDrag"), null);
  // A press that closes the menu does not move it.
  await p.eval("$('creName').click();0"); await send("pointerdown", l + w * .9, t + h * .5, { button: 0 }); assert.deepEqual(await p.eval("[creFold,creDrag]"), [false, null]);
});

test("nothing of the hand is saved: only the settings change the project", async () => {
  const p = await open(); await p.eval(fresh); const kept = await p.eval("JSON.stringify(config())");
  await p.eval("creHeld.set('KeyK',false);go(20);creHeld.clear();creHeld.set('KeyJ',true);go(20);creLock(true);creWind('key');go(1);0"); assert.equal(await p.eval("JSON.stringify(config())"), kept); await p.eval("creDrop();0");
  assert.equal(await p.eval("applyCreatures(undefined),'creatures' in config()"), false);
  const back = await p.eval("applyCreatures({...creatures0(),on:true,kind:'weaver',size:140}),(()=>{const o=config();applyCreatures();applyConfig(o);return cre})()"); assert.deepEqual([back.on, back.kind, back.size], [true, "weaver", 140]);
  assert.deepEqual(await p.eval("applyConfig({...config(),creatures:{...cre,size:999}}),[cre.kind,cre.size]"), ["weaver", 140], "a damaged block leaves it");
  assert.deepEqual(await p.eval("applyCreatures({...creatures0(),on:true,kind:'kraken'}),[cre.on,cre.kind,$('msg').textContent.includes('kraken')]"), [false, "watcher", true]);
  // The message about the file does not hide the one about the creature.
  const odd = "{...creatures0(),on:true,kind:'kraken'}";
  assert.match(await p.eval(`openText(JSON.stringify({...config(),creatures:${odd}}),'a.json').then(()=>$('msg').textContent)`), /^Settings loaded into .*kraken/);
  assert.match(await p.eval(`(()=>{const o=newProject('Odd');o.show.creatures=${odd};return openText(JSON.stringify(o),'a.treelive').then(()=>$('msg').textContent)})()`), /^Opened “Odd”.*kraken/);
  assert.equal(await p.eval("cre.on"), false);
  // Back to the tree of the other tests.
  await p.eval("showProject(sampleProject(),'sample',true);0"); await p.until(`(creatureFrame(0,false),${SETTLED})`);
});

test("the numbers of the creature are 0 while none shows, and its pose survives a scene, a pause and a draft on the output", async () => {
  const p = await open(); await p.eval(fresh); const sum = "Object.values(creatureNumbers(false)).flat().reduce((n,v)=>n+Math.abs(v),0)", pose = "JSON.stringify([beastie.body,beastie.target,beastie.grips,beastie.phase])";
  assert.ok(await p.eval(sum) > 1000); assert.equal(await p.eval("Object.values(creatureNumbers(true)).flat().every(v=>v===0)"), true, "a draft on the output");
  const was = await p.eval(pose); await p.eval("$('pause').click();go(5);select(5);0"); assert.equal(await p.eval(pose), was); await p.eval("$('pause').click();outMode='white';go(5);0"); assert.equal(await p.eval(pose), was); await p.eval("outMode='program';0");
  await p.eval("creSwitch();go(.1)"); const fading = await p.eval("creatureNumbers(false).creA[1]"); assert.ok(fading > 0 && fading < 1); await p.eval("go(.3)"); assert.equal(await p.eval(sum), 0);
  await p.eval("creHolds=[];creSwitch();go(1)"); assert.equal(await p.eval("cre.on"), false); assert.match(await p.eval("$('msg').textContent"), /Apply a map with wood first/); await p.eval("creMap=null;go(.1)");
  // Taken away in the middle of a lunge, it comes back at rest.
  await p.eval("applyCreatures({...creatures0(),on:true});go(1);beastie.target=[1900,540];creWind('key');go(1);creLoose('key');go(.1);creSwitch();go(1);creSwitch();go(.1)"); assert.deepEqual(await p.eval("[beastie.attack,Math.hypot(...beastie.push)<1]"), [null, true]);
  // Sound changes its light and never its way.
  assert.deepEqual(await p.eval("(()=>{const at=(s,l)=>{applyCreatures({...creatures0(),on:true,sound:s});demo=true;levels=l;go(1);const n=creatureNumbers(false);return [n.creA.join(),n.creD.slice(1,3)]},a=at(true,[.9,.8,.7]),b=at(true,[0,0,0]),c=at(false,[.9,.8,.7]);demo=false;return [a[0]===b[0]&&b[0]===c[0],a[1][0]>.5&&a[1][1]>.5,c[1]]})()"), [true, true, [0, 0]]);
});

test("the row and the menu of the creature fit in every layout, and the picture keeps its size", async () => {
  const p = await open(); await p.eval(fresh);
  for (const [w, h] of [[1280, 720], [1440, 900], [1920, 1080], [1001, 700], [1000, 700]]) for (const k of ["standard", "performance", "preview"]) {
    const at = `${k} at ${w}×${h}`; await p.width(w, h); await p.until(`document.body.classList.contains('lay-'+layoutNow())&&layoutRoom.matches===${w > 1000}&&$('monBar').clientWidth>100`); await p.eval(`setLayout('${k}');applyCreatures();go(.1);0`); const size = "(()=>{const r=document.querySelector('.monitor').getBoundingClientRect();return [r.width,r.height].join()})()", before = await p.eval(size);
    for (const set of ["{on:true}", "{on:true,kind:'serpent'}", "{on:true,mode:'auto'}"]) {
      await p.eval(`applyCreatures({...creatures0(),...${set}});go(.5);creBarShown='';creBar();0`); assert.equal(await p.eval(size), before, at);
      const bad = await p.eval("(()=>{const b=$('monBar').getBoundingClientRect(),l=[...$('creBar').children,$('outTag'),$('layoutPick')].filter(e=>e.getClientRects().length).map(e=>[e.id,e.getBoundingClientRect(),e]);return l.flatMap(([id,r,e],i)=>[...(r.left<b.left-1||r.right>b.right+1||(e.tagName==='BUTTON'&&e.scrollWidth>e.clientWidth+1)?[id+' cut']:[]),...l.slice(i+1).filter(([,q])=>r.left<q.right-.5&&q.left<r.right-.5).map(([o])=>id+' on '+o)])})()"); assert.deepEqual(bad, [], `${at} ${set}`);
      assert.ok(await p.eval("['creOn','creName'].every(id=>$(id).getClientRects().length)"), at);
    }
    await p.eval("$('creName').click();0"); if (k === "preview" && w > 1000) await p.eval("$('creMoreBtn').click();0");
    const m = await p.eval("(()=>{const r=$('creMenu').getBoundingClientRect(),b=$('black').getBoundingClientRect();return {in:r.left>=0&&r.top>=0&&r.right<=innerWidth&&r.bottom<=innerHeight,w:r.width,clear:r.top>=b.bottom||r.left>=b.right||r.right<=b.left,h:r.height,wide:$('creMenu').scrollWidth<=$('creMenu').clientWidth+1}})()"); assert.ok(m.in && m.clear && m.wide && m.w >= 300 && m.w <= 340 && m.h > 100, `${at} ${JSON.stringify(m)}`);
    await p.press("Escape"); assert.equal(await p.eval("$('creMenu').hidden&&$('fxPane').contains($('creBlk'))"), true, at);
  }
  await p.width(1440, 900); assert.deepEqual(p.errors, []);
});
