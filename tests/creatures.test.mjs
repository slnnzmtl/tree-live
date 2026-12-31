// The creature over the tree. Sources/creature-sim.js runs here without a page, the pictures come from
// the native renderer, and the hand on it (keys, pointer, buttons) is tried in the page.
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import test, { after } from "node:test";
import { fixtures, frames, pack, unpack } from "./cases.mjs";
import { ROOT, SOURCES, atlas, buildPage, creatureShapes, draw, openPage, received } from "./tools.mjs";

const X = creatureShapes();

const load = (files, names) => new Function(files.map((f) => fs.readFileSync(path.join(SOURCES, f), "utf8")).join("\n") + `;return {${names}}`)();
const S = load(["paths.js", "creature-sim.js"], "creatureHolds,creatureHome,newCreature,stepCreature,creatureCharge,creatureFire,creatureCalm,creatureRest,creatureLetGo,creatureReseat,creaturePoints,creatureAt,creatureSeated,creLimbs,creActsOf,creJolt,creMoment,creaturePeak,CRE_STRIKE,CRE_TAP");
const P = load(["paths.js", "lists.js", "objects/table.js", "project.js"], "newProject,projectProblem,projectSettings,importLegacySettings,upgradeProject,creatures0,creatureKinds");
const KINDS = P.creatureKinds, PLATED = KINDS.filter((k) => k !== "watcher");
// Those that go forward with their act, some way or all of it; the others act where they are.
const LUNGE = KINDS.filter((k) => S.creActsOf[k].push > .15);
const tree = fixtures["built-in"].map, holds = S.creatureHolds(tree, atlas(tree)), routes = X.creatureRoutes(tree, atlas(tree)), list = X.creatureList(X.mesh);
const plates = (c, kind, ways = routes) => X.creatureArt.draw(list, kind, c, ways);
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
      return [...S.creatureAt(c), ...c.grips.flatMap((g) => g.p), ...c.spine.flat(), ...c.belly, ...c.aim];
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

test("a body that goes forward starts at once, is farthest within 160 ms and back within 700 ms; the Weaver stays where it lands", () => {
  assert.deepEqual(LUNGE, ["watcher", "weaver", "serpent", "centipede", "mantis", "mermaid"]);
  for (const kind of LUNGE) {
    const c = S.newCreature(1), o = how({ kind }), part = S.creActsOf[kind].push; c.target = [1800, 540]; run(c, 1.5, o);
    const start = S.creatureAt(c)[0]; S.creatureCharge(c); run(c, 1, o); assert.equal(c.charge, 1);
    const drawn = S.creatureAt(c)[0]; assert.ok(drawn < start - 40 * part, "draws back");
    assert.equal(S.creatureFire(c), true); assert.equal(S.creatureFire(c), false, "one charge, one lunge");
    c.target = [100, 540];
    let most = -Infinity, at = 0; const xs = []; run(c, .75, o, 60, (t) => { const x = S.creatureAt(c)[0]; xs.push(x); if (x > most + part) { most = x; at = t + 1 / 60; } });
    assert.ok(xs[0] > drawn, "the first frame moves"); assert.ok(at >= .09 && at <= .17, `${kind} peak at ${at}`); assert.ok(most > start + 200 * part, "towards where it looked when let go");
    if (kind === "weaver") assert.ok(xs.at(-1) > start + 200 * part); else near([xs.at(-1)], [start], 12, kind);
  }
  const c = S.newCreature(1), o = how(); run(c, 1, o); S.creatureCharge(c); run(c, .03, o); S.creatureFire(c); let far = 0; run(c, .2, o, 60, () => { far = Math.max(far, Math.hypot(...c.push)); });
  assert.ok(far > 90 * S.creActsOf.watcher.push, "a short press shows too");
});

test("a planted limb keeps its place, and no more than a few step at once", () => {
  for (const [kind, limbs, air] of [["watcher", 7, 2], ["weaver", 8, 3], ["mantis", 4, 1], ["kraken", 7, 2], ["scorpion", 8, 3], ["wraith", 2, 1]]) {
    const c = S.newCreature(2), o = how({ kind }); run(c, 1, o); let was = c.grips.map((g) => ({ p: [...g.p], planted: g.to && g.t === 1, to: g.to })), steps = 0;
    assert.equal(was.length, limbs);
    run(c, 4, Object.assign(o, { dir: [1, 0] }), 120, () => {
      const now = c.grips.map((g) => ({ p: [...g.p], planted: g.to && g.t === 1, to: g.to }));
      now.forEach((g, i) => { if (g.planted && was[i].planted && g.to === was[i].to) assert.deepEqual(g.p, was[i].p); if (was[i].planted && !g.planted) steps++; });
      assert.ok(c.grips.filter((g) => g.to && g.t < 1).length <= air, kind); was = now;
    });
    assert.ok(steps > (limbs > 4 ? 5 : 2), `${kind} walked: ${steps}`);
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
  const first = ["serpent", "centipede", "weaver"], kinds = first.flatMap((a) => first.filter((b) => b !== a).map((b) => [a, b]));
  const cut = (kind, wait, end, next = kind) => {
    const c = S.newCreature(1); c.target = [1800, 540]; run(c, 1, how({ kind })); const start = S.creatureAt(c);
    S.creatureCharge(c); run(c, 1, how({ kind })); if (wait !== null) { S.creatureFire(c); run(c, wait, how({ kind })); }
    let was = S.creatureAt(c); const from = was, say = `${kind} ${wait} ${next}`; end(c);
    run(c, 1.5, how({ kind: next }), 60, () => { const at = S.creatureAt(c); assert.ok(Math.hypot(at[0] - was[0], at[1] - was[1]) < 36, `${say}: ${was} to ${at}`); assert.ok(at[0] < Math.max(from[0], start[0]) + 62, `${say} goes no farther than out of what was left of the charge`); was = at; });
  };
  for (const kind of LUNGE) { cut(kind, null, S.creatureCalm); if (kind !== "weaver") for (const wait of [.05, .13, .3]) cut(kind, wait, (c) => { S.creatureCharge(c); S.creatureCalm(c); }); }
  for (const [a, b] of kinds) for (const wait of [null, .05, .13, .3]) cut(a, wait, (c) => { S.creatureCalm(c); S.creatureLetGo(c); }, b);
});

for (const kind of ["serpent", "centipede"]) test(`the ${kind} follows its head: links keep their length and its bends their limit`, () => {
  const c = S.newCreature(1), o = how({ kind });
  run(c, 6, o, 60, (t) => {
    o.dir = [[1, 0], [0, 1], [-1, 0], [0, -1]][Math.floor(t * 2) % 4]; let last;
    for (let i = 1; i < c.spine.length; i++) {
      const [p, q] = [c.spine[i - 1], c.spine[i]], a = Math.atan2(q[1] - p[1], q[0] - p[0]); near([Math.hypot(q[0] - p[0], q[1] - p[1])], [16.2], .01);
      if (last !== undefined) assert.ok(Math.abs(Math.atan2(Math.sin(a - last), Math.cos(a - last))) < .196); last = a;
    }
  });
  assert.ok(S.creatureSeated(c, kind));
});

test("a strike is a quick lunge and one ring over the wood, for every kind, and leaves an act that still runs alone", () => {
  for (const kind of KINDS) {
    const c = S.newCreature(1), o = how({ kind }); c.target = [1800, 540]; run(c, 1.5, o); const start = S.creatureAt(c)[0];
    S.creatureCharge(c); run(c, .1, o); assert.equal(S.creatureFire(c, { strike: true }), true); let most = 0, at = 0, rings = 0;
    run(c, .6, o, 60, (t) => { const x = S.creatureAt(c)[0] - start; if (x > most + 1) { most = x; at = t + 1 / 60; } rings = Math.max(rings, c.rings.length); });
    assert.ok(most > 40 && at >= .09 && at <= .17, `${kind}: ${most} at ${at}`); assert.equal(rings, 1, kind); assert.equal(c.waves.length, 0, `${kind} fills nothing`); assert.equal(c.attack, null, kind); near([S.creatureAt(c)[0]], [start], 12, `${kind} is back`);
    run(c, 1, o); assert.equal(c.rings.length, 0); assert.ok(c.hit < .001 && c.effort < .001, kind);
    // Over an act: that one runs to its end. And many of them never take the place of the body.
    S.creatureCharge(c); run(c, 1, o); S.creatureFire(c); run(c, .4, o); const wave = c.waves[0]; for (let i = 0; i < 12; i++) { S.creatureCharge(c); run(c, .03, o); S.creatureFire(c, { strike: true }); run(c, .1, o); assert.ok(c.rings.length <= 4); assert.ok(plates(c, kind).every(Number.isFinite)); if (i < 6) assert.ok(c.waves[0] === wave && !wave.over, kind); }
  }
});

test("an act that waits for its moment stays drawn back, is strongest when it should be, and can be taken back", () => {
  for (const kind of KINDS) for (const strike of [false, true]) for (const charge of [.1, .5, 1]) {
    const c = S.newCreature(1), o = how({ kind }); run(c, 1, o); S.creatureCharge(c); run(c, charge * .75, o); const full = c.charge, due = .3 + S.creaturePeak(kind, full, strike), was = c.peaks; S.creatureFire(c, { strike, delay: .3 }); assert.equal(S.creatureFire(c), false, "one charge, one act");
    let at = null, most = 0, top = 0; run(c, due + .3, o, 120, (t) => { if (t < .28) { assert.equal(c.charge, full); assert.equal(c.attack, null); } if (c.peaks > was) at ??= t + 1 / 120; if (c.hit > most) { most = c.hit; top = t + 1 / 120; } });
    assert.ok(Math.abs(at - due) < .02 && Math.abs(top - due) < .03, `${kind} ${strike} ${charge}: ${at}, strongest ${top}, due ${due}`); assert.equal(c.peaks, was + 1);
  }
  const c = S.newCreature(1), o = how(); run(c, 1, o); S.creatureCharge(c); run(c, .5, o); S.creatureFire(c, { delay: .3 }); S.creatureCalm(c); run(c, 1, o); assert.deepEqual([c.peaks, c.attack, c.waves.length], [0, null, 0]);
  // A new hold takes the charge over.
  S.creatureCharge(c); run(c, .3, o); S.creatureFire(c, { delay: .3 }); S.creatureCharge(c); run(c, .6, o); assert.equal(c.peaks, 0); assert.equal(c.charge, 1);
  // A tap that follows a tap which still waits is a tap of its own: two short ones never add up to a hold, and so to an act.
  for (const kind of KINDS) { const d = S.newCreature(1), k = how({ kind }); run(d, 1, k); S.creatureCharge(d); run(d, .15, k); assert.ok(d.charge < S.CRE_TAP); S.creatureFire(d, { strike: true, delay: .4 }); run(d, .1, k); const at = S.creatureAt(d); S.creatureCharge(d); S.stepCreature(d, 1 / 120, k); assert.ok(Math.hypot(S.creatureAt(d)[0] - at[0], S.creatureAt(d)[1] - at[1]) < 3, `${kind} jumps`); run(d, .15, k); assert.ok(d.charge < S.CRE_TAP, `${kind}: the second tap counts as a hold of ${d.charge}`); assert.equal(S.creatureFire(d, { strike: true }), true); run(d, .2, k); assert.ok(d.attack?.strike, kind); }
});

test("the acts that used to end at once are still seen at two thirds of their time", () => {
  for (const kind of ["watcher", "centipede", "mantis", "scorpion"]) {
    const c = S.newCreature(1), o = how({ kind }); c.target = [1400, 330]; run(c, 1, o); S.creatureCharge(c); run(c, 1, o); S.creatureFire(c); run(c, S.creActsOf[kind].span * .67, o);
    const now = plates(c, kind).length; run(c, 2, o); assert.ok(now > plates(c, kind).length + 16 * 60, kind);
    if (kind === "watcher" || kind === "mantis") { S.creatureCharge(c); run(c, 1, o); S.creatureFire(c); run(c, S.creActsOf[kind].span * .67, o); const e = X.creatureArt.extra(kind, c, false, true); assert.ok((kind === "watcher" ? e.creP8[0] : e.creP1[2]) > .85, `${kind} ${JSON.stringify(e)}`); }
  }
});

test("each act is strongest at its own moment, is over in time, and leaves the creature as it was", () => {
  const at0 = { watcher: .28, weaver: .3, serpent: .28, centipede: .26, mantis: .28, kraken: .63, skull: .65, scorpion: .33, parasite: .7, leviathan: .64, wraith: .77, swarm: .53, santa: .58, mermaid: .61, leshiy: .76, gecko: .29, fox: .72, crab: .3, spirit: .75 };
  for (const kind of KINDS) {
    const act = S.creActsOf[kind], c = S.newCreature(1), o = how({ kind }); c.target = [1500, 400]; run(c, 1.5, o); S.creatureCharge(c); run(c, 1, o); S.creatureFire(c);
    let most = 0, at = 0, rang = 0; run(c, act.span + .2, o, 120, (t) => { if (c.hit > most) { most = c.hit; at = t + 1 / 120; } if (c.waves.length) rang = t; });
    assert.ok(most > .98 && Math.abs(at - at0[kind]) < .03, `${kind} ${most} at ${at} s`); assert.equal(c.attack, null, kind); assert.ok(rang > act.span - .05, kind); assert.deepEqual(c.waves, []);
    run(c, 1, o); assert.ok(c.hit < .001 && c.hit2 < .001 && c.shrink < .001 && c.effort < .001, kind);
    if (S.creActsOf[kind].flies) near(kind === "fox" ? c.body : S.creatureAt(c), [1500, 400], 3, "it gathers where it looked"); else if (kind !== "weaver") { const still = S.newCreature(1); still.target = [1500, 400]; run(still, 1.5, o); near(S.creatureAt(c), S.creatureAt(still), 3, kind); }
  }
});

test("an act that is cut off runs out softly: a mouth that fills the picture does not vanish from one frame to the next", () => {
  for (const kind of PLATED) for (const wait of [.1, .3, .7]) {
    const c = S.newCreature(1), o = how({ kind }); run(c, 1, o); S.creatureCharge(c); run(c, 1, o); S.creatureFire(c); run(c, wait, o); S.creatureCharge(c); let was = [c.hit, c.hit2, c.shrink, c.effort];
    run(c, .6, o, 60, () => { const now = [c.hit, c.hit2, c.shrink, c.effort]; now.forEach((v, i) => assert.ok(Math.abs(v - was[i]) < (i === 3 ? .45 : .19), `${kind} after ${wait} s: ${was} to ${now}`)); was = now; });
  }
});

test("the plates are whole triangles: they cover what their outline covers, and no outline crosses itself", () => {
  const G = load(["paths.js", "creature-sim.js", "creature-mesh.js"], "creOutlines,creTriangles"), src = fs.readFileSync(path.join(SOURCES, "creature-art.js"), "utf8"), found = src.match(/'M-?\d[^']*Z'/g); assert.ok(found.length > 90, String(found.length));
  for (const p of found) for (const { points: q, closed } of G.creOutlines(p.slice(1, -1))) {
    assert.ok(closed, p); const cross = (a, b, c) => (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]); let whole = 0; for (let i = 0; i < q.length; i++) whole += q[i][0] * q[(i + 1) % q.length][1] - q[(i + 1) % q.length][0] * q[i][1];
    const t = G.creTriangles(q); let sum = 0; for (let i = 0; i < t.length; i += 3) sum += Math.abs(cross(q[t[i]], q[t[i + 1]], q[t[i + 2]])); assert.ok(Math.abs(sum - Math.abs(whole)) < .01 * Math.abs(whole) + .5, `${p}: ${sum} for ${whole}`);
  }
  const { mesh } = X; assert.ok(mesh.data.every(Number.isFinite)); assert.equal(mesh.data.length % 4, 0); assert.ok(mesh.data[1] < 1 << 20); assert.throws(() => mesh.paint("#123456"), /ink/);
});

test("in any pose the list of plates is sound and fits: every size, no wood in reach, an empty mask, the peak of an act", () => {
  const out = new Uint32Array(1 << 18);
  for (const kind of KINDS) for (const [size, far, ways] of [[50, holds, routes], [165, holds, routes], [100, holds.slice(0, 1), []]]) {
    const c = S.newCreature(4), o = how({ kind, size, holds: far, dir: [1, .5] }); run(c, 1, o); S.creatureCharge(c); run(c, .9, o); S.creatureFire(c);
    run(c, 1.6, o, 30, () => { const l = plates(c, kind, ways), n = l.length / 16; assert.ok(n > (kind === "watcher" ? 0 : 3) && n < 1500 && n < l.buffer.byteLength / 64 && l.every(Number.isFinite), `${kind} ${size}: ${n}`); let corners = 0; for (let i = 0; i < n; i++) { const [, many] = X.mesh.table[l[16 * i]]; corners += many; assert.ok(l[16 * i + 1] > 0 && l[16 * i + 1] <= 1); } assert.equal(X.creatureCorners(X.mesh.table, l, out), corners, "nothing is cut"); });
  }
});

const partsOf = (l, name) => { const k = X.mesh.index[name], out = []; for (let i = 0; i < l.length; i += 16) if (l[i] === k) out.push([l[i + 8], l[i + 9]]); return out; };
test("a mask with as many branches as the format takes leaves every creature whole", () => {
  const ways = Array.from({ length: 150 }, (_, i) => Array.from({ length: 12 }, (_, j) => [100 + (i % 15) * 120 + j * 4, 60 + Math.floor(i / 15) * 60 + j * 34])), out = new Uint32Array(1 << 18);
  const last = { weaver: "weaverBrow", serpent: "serpentEye", centipede: "centipedeCrest", mantis: "mantisFace", kraken: "krakenFace", skull: "skullMark", leviathan: "leviathanThroat", wraith: "wraithFace", parasite: "parasiteMouth", scorpion: "scorpionEye", santa: "santaBrim", mermaid: "mermaidHead", leshiy: "leshiyNose", gecko: "geckoHead", fox: "foxHead", crab: "crabFace", spirit: "spiritLids" };
  for (const kind of KINDS) for (const size of [100, 165]) {
    const c = S.newCreature(4), o = how({ kind, size }); run(c, 1, o); let most = 0;
    for (let k = 0; k < 3; k++) { S.creatureCharge(c); run(c, .8, o); S.creatureFire(c); run(c, .9, o, 30, () => { const l = plates(c, kind, ways), n = l.length / 16; most = Math.max(most, n); assert.ok(n < 4096, `${kind} ${n}`); if (last[kind]) assert.ok(partsOf(l, last[kind]).length, `${kind} has its body`); let corners = 0; for (let i = 0; i < n; i++) corners += X.mesh.table[l[16 * i]][1]; assert.ok(corners <= out.length, `${kind} ${corners}`); }); }
    assert.ok(kind !== "parasite" || most > 1500, String(most));
  }
});

test("a gaze that goes through the body turns nothing over: roots and arms move on from where they are", () => {
  // How far the things of a kind are from the nearest of the frame before: 14 steps through the middle in eight directions.
  for (const [kind, name, most] of [["parasite", "node", 5], ["kraken", "cup", 5]]) for (let way = 0; way < 8; way++) {
    const c = S.newCreature(2), o = how({ kind }); c.target = [960, 540]; run(c, 1, o); const [x, y] = S.creatureAt(c), a = way * Math.PI / 8; let was = null;
    for (let i = -7; i <= 7; i++) {
      c.aim = [x + i * 6 * Math.cos(a) + .1, y + i * 6 * Math.sin(a) + .1]; const now = partsOf(plates(c, kind), name);
      if (was) { const [more, less] = now.length > was.length ? [now, was] : [was, now], gone = more.filter((p) => !less.some((q) => Math.hypot(p[0] - q[0], p[1] - q[1]) < 45)).length; assert.ok(gone <= most, `${kind}, way ${way}: ${gone} jumped in one step`); }
      was = now;
    }
  }
});

test("an act does not end the ring of the one before", () => {
  for (const kind of KINDS) {
    const c = S.newCreature(1), o = how({ kind }); run(c, 1, o); S.creatureCharge(c); run(c, .4, o); S.creatureFire(c); run(c, .6, o); const [first] = c.waves; assert.ok(first);
    S.creatureCharge(c); run(c, .1, o); S.creatureFire(c); run(c, .1, o); assert.equal(c.waves.length, 2, kind); assert.equal(c.waves[0], first); run(c, 2, o); assert.deepEqual(c.waves, []);
    for (let i = 0; i < 40; i++) { S.creatureCharge(c); run(c, .03, o); S.creatureFire(c); run(c, .03, o); assert.ok(c.waves.length <= 8); }
  }
});

test("acts sent out one after the other never take the place of the body, on a mask with many branches either", () => {
  const ways = Array.from({ length: 150 }, (_, i) => Array.from({ length: 12 }, (_, j) => [100 + (i % 15) * 120 + j * 4, 60 + Math.floor(i / 15) * 60 + j * 34])), out = new Uint32Array(1 << 18);
  for (const [kind, name] of [["weaver", "weaverBrow"], ["serpent", "serpentEye"], ["centipede", "centipedeCrest"], ["mantis", "mantisFace"], ["kraken", "krakenFace"], ["skull", "skullMark"], ["scorpion", "scorpionEye"], ["parasite", "parasiteMouth"], ["leviathan", "leviathanThroat"], ["wraith", "wraithFace"], ["santa", "santaBrim"], ["mermaid", "bubble"], ["leshiy", "leshiySlitLids"], ["gecko", "geckoHead"], ["fox", "foxHead"], ["crab", "crabFace"], ["spirit", "spiritLids"]]) for (const branches of [routes, ways]) for (const wait of [.1, .02]) {
    const c = S.newCreature(4), o = how({ kind }); run(c, 1, o); let most = 0, body;
    for (let k = 0; k < 24; k++) {
      S.creatureCharge(c); run(c, wait, o); S.creatureFire(c); run(c, wait, o); const l = plates(c, kind, branches), n = l.length / 16, there = partsOf(l, name).length; body ??= there; most = Math.max(most, n);
      assert.ok(there > 0 && there >= body * .9, `${kind}: ${there} of ${body}`); assert.ok(n < 4096, `${kind} ${n}`); let corners = 0; for (let i = 0; i < n; i++) corners += X.mesh.table[l[16 * i]][1]; assert.ok(corners <= out.length, `${kind} ${corners}`);
    }
    assert.ok(c.waves.length && most > body + 100, `${kind} ${most}`);
  }
});

test("the light of the Leshiy runs along every branch from the end nearer to the gaze", () => {
  const c = S.newCreature(1), o = how({ kind: "leshiy" }); c.target = [1500, 300]; run(c, 1.5, o); S.creatureCharge(c); run(c, .9, o); S.creatureFire(c); const ways = [[[1500, 300], [1500, 400], [1500, 500], [1500, 600]], [[300, 900], [300, 800], [300, 700], [300, 600]]];
  const strip = X.mesh.index.strip6, ends = () => { const l = plates(c, "leshiy", ways), pts = []; for (let i = 0; i < l.length; i += 16) if (l[i] === strip && l[i + 1] > .3) pts.push([l[i + 10], l[i + 11]]); return pts; };
  run(c, .74, o); const early = ends().filter((p) => p[0] === 1500 || Math.abs(p[0] - 1500) < 1), far = ends().filter((p) => Math.abs(p[0] - 300) < 1);
  assert.ok(early.length && Math.max(...early.map((p) => p[1])) < 520 && Math.min(...early.map((p) => p[1])) < 420, "from the top of the near branch"); assert.ok(!far.length || Math.max(...far.map((p) => p[1])) < 760, "the far one lights up from the end nearer to the gaze");
  run(c, .6, o); assert.ok(ends().some((p) => Math.abs(p[1] - 600) < 30), "to its end"); run(c, 1.3, o); assert.equal(ends().length, 0, "and it goes out");
});

test("the eyes of the Leshiy and of the Palm Spirit stay inside their lids wherever it looks", () => {
  const { mesh } = X, head = (() => { let h = 4 + 2 * mesh.table.length; while (h % 4) h++; return h; })(), triangles = (name) => { const [from, n] = mesh.table[mesh.index[name]], v = (i) => [mesh.data[head + 8 * (from + i)], mesh.data[head + 8 * (from + i) + 1]]; return Array.from({ length: n / 3 }, (_, i) => [v(3 * i), v(3 * i + 1), v(3 * i + 2)]); };
  const inside = (p, list) => list.some(([a, b, c]) => { const s = [[a, b], [b, c], [c, a]].map(([q, r]) => (r[0] - q[0]) * (p[1] - q[1]) - (r[1] - q[1]) * (p[0] - q[0])); return s.every((v) => v >= -1e-3) || s.every((v) => v <= 1e-3); });
  for (const [opening, lids, r, at] of [["leshiySocket", "leshiyLids", 28.2, ([x, y]) => [25 * x, 5 * y]], ["leshiySlit", "leshiySlitLids", 61, ([x, y]) => [-15 * y, 14 * x]], ["spiritEye", "spiritLids", 35, ([x, y]) => [24 * x, 13 * y]]]) {
    const all = [...triangles(opening), ...triangles(lids)];
    for (let k = 0; k <= 16; k++) { const look = k ? [Math.cos(k * Math.PI / 8), Math.sin(k * Math.PI / 8)] : [0, 0], [x, y] = at(look); for (let i = 0; i < 90; i++) for (const f of [1, .9]) { const a = i * Math.PI / 45, p = [x + f * r * Math.cos(a), y + f * r * Math.sin(a)]; assert.ok(inside(p, all), `${opening}: ${p.map(Math.round)} shows when it looks to ${look}`); } }
  }
});

test("the fireworks go off and the waves lean where it looked when let go, not where it is", () => {
  for (const [kind, name, wait, many, x, y] of [["santa", "spark0", .8, 50, 1300, 500], ["mermaid", "breaker", 1, 2, 1004.6, 1120]]) {
    const c = S.newCreature(1), o = how({ kind }); c.target = [1300, 500]; run(c, 1.5, o); S.creatureCharge(c); run(c, .9, o); S.creatureFire(c); c.target = [300, 900]; run(c, wait, o);
    const at = partsOf(plates(c, kind), name); assert.ok(at.length >= many, `${kind} ${at.length}`); near([0, 1].map((k) => at.reduce((s, p) => s + p[k], 0) / at.length), [x, y], 25, kind);
  }
});

test("the Leshiy wakes: the eye on the forehead opens with the charge, its lids lie over every iris, and the mask comes after the gaze", () => {
  const c = S.newCreature(1), o = how({ kind: "leshiy" }), names = Object.fromEntries(Object.entries(X.mesh.index).map(([k, v]) => [v, k])); c.target = [1700, 540]; run(c, 2, o);
  const seen = () => { const l = plates(c, "leshiy"), out = []; for (let i = 0; i < l.length; i += 16) out.push({ name: names[l[i]], x: l[i + 8], open: Math.hypot(l[i + 6], l[i + 7]) / Math.hypot(l[i + 4], l[i + 5]) }); return out; };
  const slit = () => seen().find((t) => t.name === "leshiySlit").open; assert.ok(slit() < .05, "shut"); S.creatureCharge(c); run(c, 1, o); assert.ok(slit() > .9, "open"); S.creatureCalm(c); run(c, 1, o); assert.ok(slit() < .05, "shut again");
  const order = seen().map((t) => t.name).filter((n) => /Iris|Lids/.test(n)); assert.deepEqual(order, ["leshiyIris", "leshiyLids", "leshiyIris", "leshiyLids", "leshiyIris", "leshiySlitLids"]);
  const mask = () => seen().find((t) => t.name === "leshiyFace").x - S.creatureAt(c)[0], right = mask(); c.target = [200, 540]; run(c, .1, o); const soon = mask(); run(c, 2, o); const left = mask();
  assert.ok(right > 25 && left < -25 && soon > 5 && soon < right, `${right} ${soon} ${left}`);
});

// Something of each act that shows through the middle of it.
const BIG = { watcher: "watcherSheet", weaver: "weaverSheet", serpent: "serpentSheet", centipede: "centipedeSheet", mantis: "shardcdff30", kraken: "krakenSheet", skull: "gate", scorpion: "scorpionSheet", parasite: "bloodFlower", leviathan: "leviathanSheet", wraith: "wraithSheet", swarm: "swarmSheet", santa: "year2", mermaid: "breaker", leshiy: "leaf", gecko: "geckoSheet", fox: "foxSheet", crab: "crabSheet", spirit: "spiritSheet" };
const loudest = (l, name) => { const k = X.mesh.index[name]; let most = 0; for (let i = 0; i < l.length; i += 16) if (l[i] === k) most = Math.max(most, l[i + 1]); return most; };

test("the big acts last longer the more they were charged, run on under the next charge, and give way to the next act without a jump", () => {
  for (const kind in BIG) {
    // The blades of the Mantis come in a flash and are the first to go.
    const name = BIG[kind], shows = kind === "mantis" ? .25 : .7, span = S.creActsOf[kind].span, o = how({ kind }), sent = (charge) => { const c = S.newCreature(1); run(c, 1, o); S.creatureCharge(c); run(c, charge, o); S.creatureFire(c); return c; };
    const lasts = (c) => { let t = 0; run(c, 4, o, 120, (at) => { if (c.waves.length) t = at; }); return t; };
    assert.ok(Math.abs(lasts(sent(1)) - span) < .05, kind); assert.ok(Math.abs(lasts(sent(.05)) - span * .6) < .08, kind);
    const c = sent(1); run(c, span * .5, o); const mid = loudest(plates(c, kind), name); assert.ok(mid > shows, `${kind} ${mid}`);
    S.creatureCharge(c); run(c, .15, o); assert.ok(loudest(plates(c, kind), name) > shows, `${kind} goes on under the charge`); assert.equal(c.waves.length, 1);
    S.creatureFire(c); let was = loudest(plates(c, kind), name); run(c, .5, o, 60, () => { const now = loudest(plates(c, kind), name); assert.ok(was - now < .2 && (kind === "mantis" || now - was < .2), `${kind} jumps from ${was} to ${now}`); was = now; }); assert.equal(c.waves.length, 1, kind);
  }
});

test("a charge draws light in from the branches and marks where it will go; let go or taken back, it fades", () => {
  for (const kind in BIG) for (const end of ["creatureFire", "creatureCalm"]) {
    const c = S.newCreature(1), o = how({ kind }), light = () => { const l = plates(c, kind), k = X.mesh.index[kind + "Light"]; let first = null, n = 0; for (let i = 0; i < l.length; i += 16) if (l[i] === k) { first ??= [l[i + 8], l[i + 9]]; n++; } return { first, n }; };
    c.target = [1300, 400]; run(c, 1.5, o); assert.equal(light().n, 0, "none at rest"); S.creatureCharge(c); run(c, .8, o); const on = light(); near(on.first, [1300, 400], 3, kind); assert.ok(on.n > 10, kind);
    S[end](c); run(c, 1 / 60, o); assert.ok(c.cue > .6, "not cut off"); run(c, .6, o); assert.equal(c.cue < .01, true); if (end === "creatureCalm") assert.equal(light().n, 0);
    // A map without branches: the mark alone.
    S.creatureCharge(c); run(c, .5, o); assert.ok(plates(c, kind, []).every(Number.isFinite)); S.creatureFire(c); run(c, 1, o); assert.ok(plates(c, kind, []).every(Number.isFinite));
  }
});

test("Santa makes way for the year and comes back, and stays in the picture wherever he stood", () => {
  for (const y of [200, 540, 960]) {
    const c = S.newCreature(1), o = how({ kind: "santa" }); run(c, .1, o); c.body = [960, y]; run(c, 1.5, o); const face = () => { const l = plates(c, "santa"), k = X.mesh.index.santaFace; for (let i = 0; i < l.length; i += 16) if (l[i] === k) return { y: l[i + 9], s: Math.hypot(l[i + 4], l[i + 5]) }; };
    const rest = face(); S.creatureCharge(c); run(c, 1, o); S.creatureFire(c); run(c, 1.4, o); const small = face(); assert.ok(Math.abs(small.s / rest.s - .61) < .03, `${small.s} of ${rest.s}`); assert.ok(small.y < 1000 && small.y > rest.y - 20, `${y}: ${small.y}`);
    let was = small; run(c, 2, o, 60, () => { const now = face(); assert.ok(Math.abs(now.s - was.s) < .06 && Math.abs(now.y - was.y) < 30, "no jump"); was = now; }); assert.ok(Math.abs(was.s - rest.s) < .02);
  }
});

test("a list keeps places for what comes later, and never holds more corners than the renderers take", () => {
  const l = X.creatureList(X.mesh); l.keep(100, 9000); assert.equal(l.room(3996), true); assert.equal(l.room(3997), false); assert.equal(l.room(1, (1 << 18) - 9000), true); assert.equal(l.room(1, (1 << 18) - 8999), false);
  l.keep(0, 0); for (let i = 0; i < 200; i++) l.part("leshiyIris"); const t = l.taken(); let corners = 0; for (let i = 0; i < t.length; i += 16) corners += X.mesh.table[t[i]][1]; assert.ok(corners <= 1 << 18 && corners > 250000); l.fade(.5, () => l.part("flake")); assert.equal(l.taken().at(-15), .5);
  l.clear(); assert.equal(l.room(4096, 1 << 18), true);
});

test("each big act has its light on the wood behind the creature and its rain, drops or sparks before it", () => {
  for (const [kind, body, front] of [["serpent", "serpentEye", "pip"], ["kraken", "krakenFace", "spray"], ["skull", "skullMark", "soul"], ["wraith", "wraithFace", "shard98efff"], ["santa", "santaFace", "crystal"], ["mermaid", "mermaidBody", "drop"], ["leshiy", "leshiyFace", "glint"], ["gecko", "geckoBody", "pip"], ["fox", "foxHead", "fruitBat"], ["crab", "crabFace", "shard98efff"], ["spirit", "spiritEye", "strip1"]]) {
    const c = S.newCreature(1), o = how({ kind }), order = () => { const l = plates(c, kind), at = (name) => { const k = X.mesh.index[name], out = []; for (let i = 0; i < l.length; i += 16) if (l[i] === k) out.push(i / 16); return out; }; return { body: at(body)[0], front: at(front), sheet: kind === "leshiy" ? null : at(kind + "Sheet"), l }; };
    run(c, 1, o); const rest = order(), before = rest.front.filter((i) => i > rest.body).length; S.creatureCharge(c); run(c, 1, o); S.creatureFire(c); run(c, S.creActsOf[kind].span * .5, o);
    const now = order(); assert.ok(now.front.filter((i) => i > now.body).length > before + 10, `${kind} before it`);
    if (now.sheet) { assert.equal(now.sheet.length, 1); assert.ok(now.sheet[0] < now.body); assert.equal(now.l[now.sheet[0] * 16 + 3], 1, "on the wood only"); }
  }
});

test("on a mask with very many branches the Leshiy lights all of them, and none goes dark and lights up again", () => {
  for (const [many, each] of [[90, 12], [150, 12], [300, 12]]) {
    const ways = Array.from({ length: many }, (_, i) => Array.from({ length: each }, (_, j) => [60 + (i % 30) * 60 + j * .01, 30 + Math.floor(i / 30) * 100 + j * 8])), c = S.newCreature(1), o = how({ kind: "leshiy" }), strip = X.mesh.index.strip6, seen = Array(many).fill(0), was = Array(many).fill(false);
    run(c, 1, o); S.creatureCharge(c); run(c, 1, o); S.creatureFire(c);
    run(c, 2.3, o, 30, () => { const l = plates(c, "leshiy", ways), on = Array(many).fill(false); for (let i = 0; i < l.length; i += 16) if (l[i] === strip) on[Math.round((l[i + 4] - 60) / 60) + 30 * Math.floor((l[i + 5] - 25) / 100)] = true; on.forEach((v, i) => { if (v && !was[i]) seen[i]++; was[i] = v; }); });
    assert.deepEqual(seen, Array(many).fill(1), `${many} branches`);
  }
});

test("out of sight or as another kind it keeps nothing of a charge", () => {
  for (const end of ["creatureRest", "creatureLetGo"]) { const c = S.newCreature(1), o = how({ kind: "santa" }); run(c, 1, o); S.creatureCharge(c); run(c, 1, o); assert.ok(c.cue > .9); S.creatureCalm(c); S[end](c); assert.equal(c.cue, 0, end); }
});

test("the hands of the Wraith are drawn on their holds while they are planted", () => {
  const c = S.newCreature(2), o = how({ kind: "wraith" }); run(c, 2, o); run(c, 3, Object.assign(o, { dir: [1, 0] }), 60, () => {
    const [left, right] = partsOf(plates(c, "wraith"), "wraithPalm"); near([...left, ...right], [...c.grips[0].p, ...c.grips[1].p], 1.5);
  });
});

test("the star of the Swarm has seven points, never six", () => {
  const c = S.newCreature(1), o = how({ kind: "swarm" }); let seen = 0;
  run(c, 17, o, 60, () => {
    const turn = c.clock * .24 % 4; if (turn < 2 || turn > 2.7) return; c.aim = [9000, 9000]; const [x, y] = S.creatureAt(c), l = plates(c, "swarm"), all = [], kinds = [0, 1, 2, 3, 4].map((i) => X.mesh.index["insect" + i]);
    for (let i = 0; i < l.length; i += 16) if (kinds.includes(l[i])) all.push([l[i + 8] - x, l[i + 9] - y]); assert.equal(all.length, 720);
    const tips = all.slice(0, 540).filter(([a, b]) => Math.hypot(a, b) > 250).map(([a, b]) => Math.atan2(b, a)), fold = (m) => Math.hypot(tips.reduce((s, a) => s + Math.cos(m * a), 0), tips.reduce((s, a) => s + Math.sin(m * a), 0)) / tips.length;
    assert.ok(fold(7) > .5 && fold(6) < .25, `${fold(7)} ${fold(6)}`); seen++;
  });
  assert.ok(seen > 20);
});

test("the Gecko runs head first on feet that stay where they are planted, and hangs head down when it rests", () => {
  const c = S.newCreature(3), o = how({ kind: "gecko", dir: [1, 0] }); let steps = 0, slid = 0, was = null;
  run(c, 2, o, 120, () => { const now = c.grips.map((g) => [...g.p, g.t === 1 && !!g.to]); if (was) now.forEach(([x, y, planted], i) => { if (planted && was[i][2]) slid = Math.max(slid, Math.hypot(x - was[i][0], y - was[i][1])); else if (planted) steps++; }); was = now; });
  assert.equal(slid, 0); assert.ok(steps > 6, String(steps)); assert.ok(Math.abs(c.heading) < .2, `it heads right: ${c.heading}`);
  run(c, 5, Object.assign(o, { dir: [0, 0] })); assert.ok(Math.abs(c.heading - Math.PI / 2) < .05, `head down: ${c.heading}`);
  // The tail keeps its links and bends only so far.
  run(c, 4, o, 60, (t) => { o.dir = [[1, 0], [0, 1], [-1, 0], [0, -1]][Math.floor(t * 2) % 4]; let last; for (let i = 1; i < c.spine.length; i++) { const [p, q] = [c.spine[i - 1], c.spine[i]], a = Math.atan2(q[1] - p[1], q[0] - p[0]); near([Math.hypot(q[0] - p[0], q[1] - p[1])], [13.5], .01); if (last !== undefined) assert.ok(Math.abs(Math.atan2(Math.sin(a - last), Math.cos(a - last))) < .271); last = a; } });
});

test("the tongue of the Gecko reaches the point it looked at when let go, and is gone at the end", () => {
  const c = S.newCreature(1), o = how({ kind: "gecko" }), tip = () => partsOf(plates(c, "gecko"), "geckoTip")[0]; c.target = [1400, 400]; run(c, 1.5, o); assert.equal(tip(), undefined);
  S.creatureCharge(c); run(c, 1, o); S.creatureFire(c); c.target = [300, 900]; run(c, .5, o); near(tip(), [1400, 400], 4); run(c, 1.4, o); assert.equal(tip(), undefined);
});

test("the Flying Fox opens its wings in the air and ends every glide on a hold, on the stage too", () => {
  const c = S.newCreature(5), o = how({ kind: "fox", mode: "auto" }); let landed = 0, was = "still";
  run(c, 60, o, 60, () => { if (c.auto.state === "move" && c.auto.left < 4.3 && c.auto.left > 4) assert.ok(c.open > .6, `open in the air: ${c.open}`); if (was === "still" && c.auto.state === "look") { landed++; assert.ok(c.open < .05, `folded: ${c.open}`); assert.ok(holds.includes(c.seat)); near(c.center, c.seat, 2, "it hangs from its hold"); } was = c.auto.state; });
  assert.ok(landed > 5, String(landed));
  // Left anywhere by a hand, it finds the nearest hold; its act takes it to one too.
  run(c, 1.5, Object.assign(o, { mode: "manual", goal: [1500, 300] })); run(c, 2, Object.assign(o, { goal: null })); near(c.center, c.seat, 2); c.target = [500, 400]; S.creatureCharge(c); run(c, 1, o); S.creatureFire(c); run(c, 4, o); near(c.center, c.seat, 2); assert.ok(c.open < .05);
});

test("the cracks of the Coconut Crab run along the fronds, from the end nearer to the blow, and go out", () => {
  const c = S.newCreature(1), o = how({ kind: "crab" }); c.target = [1500, 300]; run(c, 1.5, o); S.creatureCharge(c); run(c, .9, o); S.creatureFire(c);
  const ways = [[[1500, 300], [1500, 400], [1500, 500], [1500, 600]], [[300, 900], [300, 800], [300, 700], [300, 600]]], line = X.mesh.index.strip1, wide = (l, i) => l[i + 12];
  // The broad light under a crack: lines as wide as nothing else of it, near one of the two ways.
  const cracks = () => { const without = new Set(near2(plates(c, "crab", []))); return near2(plates(c, "crab", ways)).filter((p) => !without.has(p)).map((p) => p.split(",").map(Number)); };
  const near2 = (l) => { const out = []; for (let i = 0; i < l.length; i += 16) if (l[i] === line && Math.abs(wide(l, i) - 10.5) < 1.2) out.push(`${l[i + 10]},${l[i + 11]}`); return out; };
  run(c, .34, o); const early = cracks(); assert.ok(early.length > 0, "it begins at the near one"); for (const [x, y] of early) assert.ok(Math.abs(x - 1500) < 14 && y > 290 && y < 610 || Math.abs(x - 300) < 14, `${x},${y}`);
  run(c, .5, o); const all = cracks(); assert.ok(all.some(([x, y]) => Math.abs(x - 1500) < 14 && y > 580) && all.some(([x]) => Math.abs(x - 300) < 14), "along both"); run(c, 1.3, o); assert.equal(cracks().length, 0);
});

test("the claw of the Coconut Crab that is nearer to the point strikes towards it, and the other stays up", () => {
  for (const side of [-1, 1]) {
    const c = S.newCreature(1), o = how({ kind: "crab" }), hands = () => partsOf(plates(c, "crab"), "crabHand"), [x, y] = [960, 540]; run(c, .1, o); c.target = [c.center[0] + side * 400, c.center[1] + 40]; run(c, 1.5, o); const rest = hands(), to = c.target.slice();
    S.creatureCharge(c); run(c, 1, o); S.creatureFire(c); run(c, .32, o); const now = hands(), k = side < 0 ? 0 : 1, far = (p) => Math.hypot(p[0] - to[0], p[1] - to[1]); assert.ok(far(now[k]) < 60, `${side}: ${far(now[k])}`); assert.ok(Math.hypot(now[1 - k][0] - rest[1 - k][0], now[1 - k][1] - rest[1 - k][1]) < 90, "the other"); void [x, y];
  }
});

test("the Palm Spirit never slides from palm to palm: it goes out in one place and comes up in the other", () => {
  const c = S.newCreature(4), o = how({ kind: "spirit", mode: "auto" }); let was = null, jumps = 0, veil = 1; run(c, 1, o);
  run(c, 60, o, 60, () => { const d = was ? Math.hypot(c.center[0] - was[0], c.center[1] - was[1]) : 0; if (d > 40) { jumps++; assert.ok(veil < .1 || c.veil < .1, `it jumped at ${veil}`); } assert.ok(Math.abs(c.veil - veil) < .08, "no blink"); was = c.center.slice(); veil = c.veil; });
  assert.ok(jumps >= 3, String(jumps)); run(c, 3, Object.assign(o, { mode: "manual" })); assert.equal(c.veil, 1, "at rest it is all there");
});

test("the four of the palms never stand still: lights run down the Gecko, and the eyes on the wings, the wheel of the Crab and the rings of the Palm Spirit turn", () => {
  const items = (l, ...names) => { const ks = names.map((n) => X.mesh.index[n]), out = []; assert.ok(ks.every((k) => k !== undefined), names.join()); for (let i = 0; i < l.length; i += 16) if (ks.includes(l[i])) out.push({ alpha: l[i + 1], turn: Math.atan2(l[i + 5], l[i + 4]), at: [l[i + 8], l[i + 9]] }); return out; };
  const rest = (kind, o = {}) => { const c = S.newCreature(2), h = how({ kind, ...o }); c.target = [1300, 420]; run(c, 3, h); return [c, h]; }, turned = (a, b) => Math.atan2(Math.sin(b - a), Math.cos(b - a)), far = (p, q) => Math.hypot(p[0] - q[0], p[1] - q[1]);
  // The Gecko: the brightest mark on its back is farther from the head with every step, until the next one starts at the head.
  { const [c, h] = rest("gecko"); let was = null, on = 0, back = 0; run(c, 2, h, 60, () => { const l = plates(c, "gecko"), head = items(l, "geckoHead")[0].at, marks = items(l, "geckoMark0", "geckoMark1", "geckoMark2"); assert.ok(marks.length >= 6, String(marks.length)); const d = far(marks.reduce((a, b) => b.alpha > a.alpha ? b : a).at, head); if (was !== null) { if (d > was + 1) on++; else if (d < was - 1) back++; } was = d; }); assert.ok(on >= 6 && back >= 1 && back <= on / 3, `${on} on, ${back} back`); }
  // The Flying Fox: the eye on each wing turns while it glides, and the one it wraps itself in while it hangs.
  { const [c, h] = rest("fox"), spot = () => items(plates(c, "fox"), "foxSpot"); assert.ok(c.open < .05); const a = spot(); assert.equal(a.length, 1, "one eye as it hangs"); run(c, .1, h); assert.ok(Math.abs(turned(a[0].turn, spot()[0].turn)) > .05);
    h.goal = [1500, 300]; run(c, .5, h); const b = spot(); assert.equal(b.length, 2, "one on each wing"); assert.ok(items(plates(c, "fox"), "foxEcho").length >= 2, "the wings echo"); }
  // The Coconut Crab: the wheel on its back turns one way and its middle the other.
  { const [c, h] = rest("crab"), at = () => { const l = plates(c, "crab"); return [items(l, "crabWheel")[0].turn, items(l, "crabCore")[0].turn]; }, a = at(); run(c, .1, h); const b = at(), [wheel, core] = [0, 1].map((i) => turned(a[i], b[i])); assert.ok(Math.abs(wheel) > .01 && Math.abs(core) > .05 && wheel * core < 0, `${wheel} ${core}`); }
  // The Palm Spirit: its iris turns, and of its rings of fronds the outer and the next go round opposite ways.
  { const [c, h] = rest("spirit"), at = () => { const l = plates(c, "spirit"), eye = items(l, "spiritEye")[0].at, rings = new Map(); for (const f of items(l, "spiritFrond", "spiritDark")) { const d = Math.round(far(f.at, eye) / 6); if (!rings.has(d)) rings.set(d, Math.atan2(f.at[1] - eye[1], f.at[0] - eye[0])); } return [items(l, "spiritIris")[0].turn, ...[...rings].sort((p, q) => q[0] - p[0]).map((r) => r[1])]; };
    const a = at(); run(c, .1, h); const b = at(); assert.ok(a.length >= 3, "two rings at least"); const [iris, outer, next] = [0, 1, 2].map((i) => turned(a[i], b[i])); assert.ok(Math.abs(iris) > .05, "the iris"); assert.ok(outer * next < 0 && Math.abs(outer) > .005 && Math.abs(next) > .005, `${outer} ${next}`); }
});

test("by itself a creature goes about, looks around and never lunges; the same seed lives the same life", () => {
  // One of each way to go about: on arms, on legs, on its belly, in the air.
  for (const kind of ["watcher", "weaver", "serpent", "skull", "gecko", "fox", "crab", "spirit"]) {
    const life = () => { const c = S.newCreature(5), seen = new Set; let way = 0, was; run(c, 40, how({ kind, mode: "auto" }), 60, () => { seen.add(c.auto.state); assert.equal(c.attack, null); assert.equal(c.charge, 0); const at = S.creatureAt(c); if (was) way += Math.hypot(at[0] - was[0], at[1] - was[1]); was = at; }); return [way, was, [...seen].sort()]; };
    const a = life(); assert.ok(a[0] > 800, kind); assert.deepEqual(a[2], ["look", "move", "recover", "still"]); assert.deepEqual(a, life());
  }
  const c = S.newCreature(5); run(c, 1, how()); const at = S.creatureAt(c); run(c, 20, how()); near(S.creatureAt(c), at, 1, "in Manual it stays");
});

test("Prowl and Hunt set out on the beat, look at the circles and are on the move more than Calm", () => {
  const sights = [[300, 200], [1600, 800], [1500, 250]], tempo = 128, share = {};
  for (const kind of ["watcher", "serpent", "skull"]) for (const mood of ["calm", "prowl", "hunt"]) {
    const life = (fps) => {
      const c = S.newCreature(5), o = how({ kind, mode: "auto", mood, sights, tempo, beat: 0 }), starts = []; let was, moved = 0, n = 0, seen = 0;
      for (let i = 0; i < 60 * fps; i++) { o.beat += tempo / 60 / fps; S.stepCreature(c, 1 / fps, o); n++; if (c.auto.state === "move") { moved++; if (was !== "move") starts.push(o.beat); } was = c.auto.state; if (sights.some((s) => Math.hypot(s[0] - c.target[0], s[1] - c.target[1]) < 25)) seen++; assert.equal(c.attack, null); assert.equal(c.charge, 0); }
      return { starts, share: moved / n, seen: seen / n, at: S.creatureAt(c) };
    };
    const a = life(60); share[mood] = a.share; if (mood === "calm") continue;
    const every = mood === "hunt" ? 2 : 4; assert.ok(a.starts.length > 10, kind); for (const b of a.starts) assert.ok((b + 1e-6) % every < .06, `${kind} ${mood} sets out at ${b}`); assert.ok(a.seen > .1, `${kind} ${mood} ${a.seen}`);
    near(life(30).at, a.at, 3, `${kind} ${mood} at 30 frames a second`);
    if (mood === "hunt") assert.ok(share.calm < share.prowl && share.prowl < share.hunt, `${kind} ${JSON.stringify(share)}`);
  }
  // The beat is set back or jumps: it goes on.
  const c = S.newCreature(5), o = how({ mode: "auto", mood: "prowl", tempo, beat: 500 }); run(c, 1, o); o.beat = 0; let gone = false; run(c, 6, o, 60, () => { o.beat += tempo / 3600; gone ||= c.auto.state === "move"; }); assert.ok(gone);
});

test("a strike on every bar takes nothing from the walks of Prowl and Hunt, whatever beat it falls on", () => {
  for (const kind of ["watcher", "serpent", "weaver"]) for (const mood of ["prowl", "hunt"]) {
    const walk = (fps, on) => {
      const c = S.newCreature(5), o = how({ kind, mode: "auto", mood, tempo: 150, beat: 0 }); let way = 0, was, next = on ?? Infinity;
      for (let i = 0; i < 25.6 * fps; i++) { o.beat += 2.5 / fps; if (c.body && o.beat >= next) { next += 4; S.creatureCharge(c); assert.ok(S.creatureFire(c, { strike: true })); } S.stepCreature(c, 1 / fps, o); if (was) way += Math.hypot(c.body[0] - was[0], c.body[1] - was[1]); was = c.body; }
      return way;
    };
    for (const fps of [30, 60]) { const alone = walk(fps); assert.ok(alone > 4000, `${kind} ${mood} ${alone}`); for (const on of [0, 1, 2, 3]) assert.ok(Math.abs(walk(fps, on) - alone) < 1, `${kind} ${mood} at ${fps}, strikes on beat ${on}: ${walk(fps, on)} of ${alone}`); }
  }
});

test("on the wood alone the body sits on a hold and does not flutter between two", () => {
  const c = S.newCreature(1), o = how({ surface: "wood", goal: [1500, 300] }); run(c, 3, o); const seat = c.seat; let changes = 0, was = seat;
  assert.ok(holds.includes(seat)); near(c.center, seat, 2);
  run(c, 2, o, 60, (t) => { o.goal = [1500 + 6 * Math.sin(t * 40), 300]; if (c.seat !== was) { changes++; was = c.seat; } }); assert.ok(changes <= 1, String(changes));
});

// What a kick does. after: how many frames of 1/60 s ago it came; null for the same moment without one.
const felt = { response: 1, pulse: .4, beat: 1, tempo: 150 };
const kicked = (c, kind, after, o = {}) => { for (let i = 0; i <= 12; i++) S.stepCreature(c, 1 / 60, how({ kind, ...felt, ...o, kick: i === 12 - after ? 1 : 0 })); return c; };
/** The places of the things on a list: where a part is, or the four points of a ribbon. By part and by how many of it came before. */
const placesOf = (things) => { const out = new Map(), seen = {}; for (let i = 0; i < things.length; i += 16) { const v = things.subarray(i, i + 16), n = seen[v[0]] = (seen[v[0]] ?? 0) + 1; out.set(`${v[0]}:${n}`, v[2] < 0 ? [[v[8], v[9]]] : [4, 6, 8, 10].map((k) => [v[k], v[k + 1]])); } return out; };

test("a kick is felt once, the same at 30 and at 60 frames, however long a frame was", () => {
  for (const kind of KINDS) {
    const go = (fps) => { const c = S.newCreature(3), o = how({ kind, ...felt, beat: 0 }), out = []; for (let i = 0; i < 2 * fps; i++) { o.beat += 2.5 / fps; S.stepCreature(c, 1 / fps, { ...o, kick: i % (.4 * fps) === 0 ? 1 : 0 }); if ((i + 1) % (fps / 10) === 0) out.push(...c.jolt, ...c.sway, ...c.lead); } assert.equal(c.kicks, 5); return out; };
    near(go(30), go(60), 1e-6, kind);
    const c = S.newCreature(3); S.stepCreature(c, .25, how({ kind, ...felt, kick: 1 })); assert.equal(c.kicks, 1);
  }
});

test("a kick strikes within 60 ms, 120 for the heaviest, and is over before the next at any tempo; many never add up", () => {
  for (const kind of KINDS) for (const bpm of [130, 150, 170, 190, 200]) {
    const c = S.newCreature(1), o = how({ kind, ...felt, pulse: 60 / bpm, tempo: bpm }), line = []; S.stepCreature(c, 1 / 60, o);
    for (let i = 0; i < 60; i++) { S.stepCreature(c, 1 / 120, { ...o, kick: i === 0 ? 1 : 0 }); line.push(S.creJolt(c)); }
    const top = Math.max(...line), at = (line.indexOf(top) + 1) / 120, beat = Math.round(7200 / bpm);
    assert.ok(top > .65 && top < 1.1, `${kind} ${bpm}: ${top}`); assert.ok(at <= (kind === "leshiy" ? .13 : .1), `${kind} ${bpm}: ${at}`); assert.ok(Math.abs(line[Math.min(59, beat - 1)]) < .2, `${kind} ${bpm}: ${line[beat - 1]} left at the next`);
    let most = 0; for (let i = 0; i < 60 * (bpm === 190 ? 60 : 4); i++) { o.beat += bpm / 3600; S.stepCreature(c, 1 / 60, { ...o, kick: i % Math.round(3600 / bpm) === 0 ? 1 : 0 }); most = Math.max(most, Math.abs(S.creJolt(c)), Math.abs(S.creJolt(c, 0, true))); }
    assert.ok(most < 1.3, `${kind} ${bpm}: ${most}`);
  }
});

test("sound never moves a creature through the picture nor a planted limb: only its body against them, while it walks, charges and acts too", () => {
  for (const kind of KINDS) {
    const go = (loud) => {
      const c = S.newCreature(5), o = how({ kind, mode: "auto", mood: "prowl", tempo: 150, beat: 0 }), out = [];
      for (let i = 0; i < 400; i++) { o.beat += 2.5 / 60; if (i === 200) S.creatureCharge(c); if (i === 250) S.creatureFire(c); S.stepCreature(c, 1 / 60, loud ? { ...o, kick: i % 24 === 0 ? 1 : 0, pulse: .4, response: loud } : o); if (i % 24 === 4) out.push({ still: JSON.stringify([c.body, c.center, c.push, c.grips, c.spine, c.target, c.attack]), list: plates(c, kind).slice(), extra: JSON.stringify(X.creatureArt.extra(kind, c, false, true)) }); }
      return out;
    };
    const quiet = go(0), loud = go(1), none = go(1e-9);
    loud.forEach((l, i) => { assert.equal(l.still, quiet[i].still, kind); if (kind === "watcher") assert.notEqual(l.extra, quiet[i].extra); else assert.notDeepEqual(l.list, quiet[i].list, `${kind} at ${i}`); });
    if (S.creLimbs[kind] && kind !== "watcher") { /* The end of a limb is drawn on its hold. */ const c = S.newCreature(2); run(c, 2, how({ kind })); kicked(c, kind, 3); const l = plates(c, kind), ends = [...placesOf(l).values()].flat(); for (let i = 0; i < l.length; i += 16) if (l[i + 2] < 0) ends.push([l[i + 8] + 100 * l[i + 4], l[i + 9] + 100 * l[i + 5]]); for (const g of c.grips) if (g.to && g.t === 1) assert.ok(ends.some((p) => Math.hypot(p[0] - g.p[0], p[1] - g.p[1]) < 3), kind); }
    assert.ok(none.length);
  }
});

test("without a response it is drawn as before, and another kind or the layer off ends a kick", () => {
  for (const kind of KINDS) {
    const a = S.newCreature(4), b = S.newCreature(4), o = how({ kind }); run(a, 1, o); run(b, 1, o);
    for (let i = 0; i < 20; i++) { S.stepCreature(a, 1 / 60, o); S.stepCreature(b, 1 / 60, { ...o, kick: i % 5 ? 0 : 1, pulse: .4, response: 0 }); }
    assert.deepEqual(plates(b, kind).slice(), plates(a, kind).slice(), kind); assert.deepEqual(X.creatureArt.extra(kind, b, false, true), X.creatureArt.extra(kind, a, false, true)); assert.deepEqual(X.creatureArt.creatureThrown(b, kind), S.creatureAt(b));
  }
  for (const end of [S.creatureLetGo, S.creatureRest]) { const c = kicked(S.newCreature(4), "skull", 2); assert.ok(S.creJolt(c) > .3); end(c); assert.equal(S.creJolt(c), 0); assert.deepEqual(c.jolt, [0, 0]); }
});

test("the kick runs through the body: what is far from the middle feels it later, and no two are alike", () => {
  const c = kicked(S.newCreature(1), "watcher", 2), v = X.creatureArt.extra("watcher", c, false, false);
  assert.ok(v.creP8[1] > .5 && v.creP7[1] < .05, "the pupil first"); const d = kicked(S.newCreature(1), "watcher", 9), w = X.creatureArt.extra("watcher", d, false, false); assert.ok(w.creP7[2] > w.creP8[1] && w.creP7[2] > .3, "then the limbs");
  const leads = new Set, sides = [], e = S.newCreature(1), o = how({ kind: "weaver", ...felt });
  for (let i = 0; i < 16 * 24; i++) { S.stepCreature(e, 1 / 60, { ...o, kick: i % 24 === 0 ? 1 : 0 }); if (i % 24 === 3) { leads.add(e.led); sides.push(Math.sign(S.creJolt(e, 0, true))); } }
  assert.equal(leads.size, 8); sides.forEach((s, i) => assert.equal(s, i % 2 ? -1 : 1));
});

test("the body takes the first kick of a bar, the kick that ends a break and a drop, and keeps still on all others", () => {
  const take = (c, beat, o = {}) => S.creMoment(c, { kick: .7, beat, ...o });
  // A kick on every beat, wherever the clock of the show stands against the music, is one a bar; so is a bass line that is heard on every half beat as well.
  for (const off of [0, .3, .5, .7, .8]) { const c = S.newCreature(1), at = []; for (let b = 0; b < 64; b++) if (take(c, b + off)) at.push(b); assert.equal(at.length, 16, `the clock ${off} beats off`); at.forEach((b, i) => i && assert.equal(b - at[i - 1], 4)); }
  { const c = S.newCreature(1); let n = 0; for (let b = 0; b < 128; b++) if (take(c, b / 2)) n++; assert.equal(n, 16); }
  // It is as strong as it was heard. From a quarter of a beat before the bar line to three quarters after it, and what is not heard is not taken.
  const c = S.newCreature(1); assert.equal(take(c, 8, { kick: .45 }), .45); assert.equal(take(c, 8.4), 0, "a second in the same bar");
  for (const [beat, taken] of [[11.7, false], [11.76, true], [16.74, true], [20.76, false], [22, false], [24, true]]) assert.equal(take(S.newCreature(1), beat) > 0, taken, `at ${beat}`);
  assert.equal(take(c, 12, { kick: 0 }), 0); assert.equal(take(c, 12.3), .7, "a bar whose first beat had no kick");
  // The kick that ends a break, and a drop: wherever in the bar, and stronger than any bar. A bar that begins within two beats after it goes without, the next one does not.
  for (const what of ["back", "drop"]) {
    const d = S.newCreature(1); assert.equal(take(d, 4), .7); assert.ok(take(d, 7, { [what]: true }) > 1.25, what); assert.equal(take(d, 8), 0, "the bar after it"); assert.equal(take(d, 8.5), 0); assert.equal(take(d, 12), .7);
    // Two beats are far enough, by the hundredth of a beat too: the kick comes back on a bar line, the drop is sure two beats later, and the next bar is taken.
    const g = S.newCreature(1); assert.ok(take(g, 4.02, { back: true }) > 1.25); assert.ok(take(g, 6.03, { [what]: true }) > 1.25); assert.equal(take(g, 8.01), .7); assert.equal(take(g, 12), .7);
    const e = S.newCreature(1); assert.ok(take(e, 5.5, { [what]: true, kick: 0 }) > 1, "without a kick in that frame"); assert.equal(take(e, 8), .7, "two and a half beats after");
  }
  // “Beat 1” sets the clock back: it goes on from there. Out of sight or as another kind it starts anew.
  const f = S.newCreature(1); assert.equal(take(f, 20), .7); assert.ok(take(f, 30.5, { back: true }) > 1); assert.equal(take(f, 0), .7); assert.equal(take(f, 4), .7);
  for (let b = 5; b < 32; b++) take(f, b); assert.equal(take(f, 32), .7, "a drop from before “Beat 1” takes no bar after it");
  for (const end of [S.creatureRest, S.creatureLetGo]) { const g = S.newCreature(1); take(g, 8); end(g); assert.equal(take(g, 8.2), .7); }
  // The first of sixteen beats is stronger, also when its kick is heard a little early.
  const top = (beat, kick = 1, seed = 1) => { const k = S.newCreature(seed), o = how({ kind: "skull", ...felt, beat }); S.stepCreature(k, 1 / 60, o); let most = 0; for (let i = 0; i < 30; i++) { S.stepCreature(k, 1 / 120, { ...o, kick: i ? 0 : kick }); most = Math.max(most, S.creJolt(k)); } return most; };
  assert.ok(top(31.8) > 1.08 * top(27.8), `${top(31.8)} against ${top(27.8)}`); assert.ok(top(32.1) > 1.08 * top(28.1));
  // A break that ends and a drop are stronger than the strongest bar, whatever the creature.
  const event = take(S.newCreature(1), 21.5, { back: true }); for (let seed = 1; seed < 9; seed++) assert.ok(top(21.5, event, seed) > 1.01 * top(31.8, 1, seed), `seed ${seed}: ${top(21.5, event, seed)} against ${top(31.8, 1, seed)}`);
});

// A frame with a creature in a pose of its own.
/** act: how far its act has gone, 0 to 1; without it the creature is at rest. */
const posed = (kind, over = {}, scene = { "show.scene": 7 }, act = null, after = null) => {
  const c = S.newCreature(1); c.target = [1500, 300]; run(c, 1.5, how({ kind })); if (after !== null) kicked(c, kind, after); if (act !== null) { S.creatureCharge(c); run(c, 1, how({ kind })); S.creatureFire(c); run(c, act * S.creActsOf[kind].span, how({ kind })); } const [x, y] = X.creatureArt.creatureThrown(c, kind), v = unpack(frames("built-in", [["x", scene]]).x);
  Object.assign(v, { "creA.kind": KINDS.indexOf(kind) + 1, "creA.level": 1, "creA.x": x, "creA.y": y, "creB.scale": 1, "creB.heading": c.heading, "creB.gazeX": c.look[0], "creB.gazeY": c.look[1], "creC.lid": 1, "creC.phase": c.phase, "creD.gain": 1 });
  S.creaturePoints(c, kind).forEach(([a, b], i) => { v[`creP${(i >> 1) + 1}.x${i % 2 + 1}`] = a; v[`creP${(i >> 1) + 1}.y${i % 2 + 1}`] = b; });
  const l = plates(c, kind).slice(); for (const [name, a] of Object.entries(X.creatureArt.extra(kind, c, !!over["creC.wood"], l.length > 0))) ["x1", "y1", "x2", "y2"].forEach((f, i) => { v[`${name}.${f}`] = a[i]; });
  const frame = pack({ ...v, ...over }); if (l.length) frame.list = l;
  return frame;
};
const plain = (scene = { "show.scene": 7 }) => frames("built-in", [["x", scene]]).x;
const W = 960, H = 540, map = atlas(tree).buf;
/** Per pixel, bottom row first as the renderer reads it: is there wood without a cutout anywhere under it? */
const known = new Map(), woody = (n) => { if (!known.has(n)) known.set(n, onWood(n)); return known.get(n); };
const onWood = (n) => { const x = (n % W) * 2, y = (H - 1 - Math.floor(n / W)) * 2; for (let dy = -2; dy < 4; dy++) for (let dx = -2; dx < 4; dx++) { const i = 4 * (Math.min(1919, Math.max(0, x + dx)) + Math.min(1079, Math.max(0, y + dy)) * 1920); if (map[i] && map[i + 1] < 255) return true; } return false; };
const changed = (a, b) => { const out = []; for (let n = 0; n < W * H; n++) if (a[4 * n] !== b[4 * n] || a[4 * n + 1] !== b[4 * n + 1] || a[4 * n + 2] !== b[4 * n + 2]) out.push(n); return out; };

test("each creature shows in the gaps between branches on the stage, and on the wood alone nowhere else", () => {
  const all = [plain(), ...KINDS.flatMap((k) => [posed(k), posed(k, { "creC.wood": 1 })])], [off, ...on] = draw(tree, all, W).pictures;
  KINDS.forEach((k, i) => {
    const stage = changed(off, on[2 * i]), wood = changed(off, on[2 * i + 1]);
    assert.ok(stage.filter((n) => !woody(n)).length > 8000, `${k} in the gaps`); assert.ok(wood.length > 1500, `${k} on the wood`);
    assert.deepEqual(wood.filter((n) => !woody(n)), [], `${k} off the wood`);
  });
});

test("with a creature on, Blackout is black, and the white mask and the outline are as without it", () => {
  const cases = [{ "show.master": 0 }, { "show.white": 1 }, { "show.white": 2 }], dimmed = cases.flatMap((o) => KINDS.map((k) => posed(k, o))), bare = cases.map((o) => plain({ "show.scene": 7, ...o }));
  const all = draw(tree, [...bare, ...dimmed], W).pictures; dimmed.forEach((_, i) => assert.deepEqual(changed(all[Math.floor(i / KINDS.length)], all[3 + i]), [], `${Object.keys(cases[Math.floor(i / KINDS.length)])} ${KINDS[i % KINDS.length]}`));
  for (let i = 0; i < all[0].length; i += 4) if (all[0][i] + all[0][i + 1] + all[0][i + 2]) assert.fail("light in Blackout");
});

test("the bass lights every creature, and one that belongs to a crown is not drawn where there is none", () => {
  const all = draw(tree, KINDS.flatMap((k) => [posed(k), posed(k, { "creD.glow": 1 }), posed(k, { "creD.owner": 1 })]).concat([posed(KINDS[0], { "creA.kind": 0 })]), W).pictures;
  KINDS.forEach((k, i) => { assert.ok(changed(all[3 * i], all[3 * i + 1]).length, `${k}: bass`); assert.ok(changed(all[3 * i], all[3 * i + 2]).length, `${k}: drawn without its crown`); assert.deepEqual(changed(all[3 * KINDS.length], all[3 * i + 2]), [], `${k}: something of it is left`); });
});

test("a kick is seen from afar: each creature moves by what its body can, and much of its light changes place", () => {
  const dark = { "show.scene": 7, "parts.tree": 0, "parts.circles": 0 }, times = [3, 6, 9];
  for (const kind of PLATED) {
    let most = 0, many = 0; for (const t of times) { const [a, b] = [null, t].map((after) => { const c = S.newCreature(1); c.target = [1500, 300]; run(c, 1.5, how({ kind })); return placesOf(plates(kicked(c, kind, after ?? 99), kind)); }); const far = [...a].flatMap(([k, p]) => b.has(k) ? [Math.max(...p.map((q, i) => Math.hypot(q[0] - b.get(k)[i][0], q[1] - b.get(k)[i][1])))] : []); most = Math.max(most, ...far); many = Math.max(many, far.filter((d) => d > 15).length / far.length); }
    assert.ok(most > 40, `${kind}: its farthest part moves ${most} px`); assert.ok(many > .25, `${kind}: ${many} of its parts move more than 15 px`);
  }
  const all = draw(tree, KINDS.flatMap((k) => [null, ...times].map((t) => posed(k, {}, dark, null, t ?? 99))), W).pictures;
  KINDS.forEach((kind, i) => { const rest = all[4 * i]; let best = 0; for (const j of [1, 2, 3]) { let lit = 0, moved = 0; const now = all[4 * i + j]; for (let n = 0; n < rest.length; n += 4) { const a = Math.max(rest[n], rest[n + 1], rest[n + 2]), b = Math.max(now[n], now[n + 1], now[n + 2]); if (a > 24) lit++; if (Math.max(Math.abs(rest[n] - now[n]), Math.abs(rest[n + 1] - now[n + 1]), Math.abs(rest[n + 2] - now[n + 2])) > 40) moved++; } best = Math.max(best, moved / lit); } assert.ok(best > .25, `${kind}: ${best} of its light changes by more than 40 of 255`); });
});

test("the master dims a creature with the rest, and the impulse and the strobe leave it alone", () => {
  // Wood, circles and background off: what is left is the creature.
  const dark = { "show.scene": 7, "parts.tree": 0, "parts.circles": 0 }, light = (img) => { let n = 0; for (let i = 0; i < img.length; i += 4) n += img[i] + img[i + 1] + img[i + 2]; return n; };
  for (const kind of ["watcher", "skull"]) {
  const [whole, half, struck, flashed] = draw(tree, [posed(kind, {}, dark), posed(kind, { "show.master": .5 }, dark), posed(kind, { "clockData.drop": .5 }, dark), posed(kind, { "audio.strobe": 7, "fx.floor": 0 }, dark)], W).pictures;
  assert.ok(light(whole) > 1e6); assert.ok(Math.abs(light(half) / light(whole) - .5) < .03, String(light(half) / light(whole)));
  assert.deepEqual(changed(whole, struck), []); assert.deepEqual(changed(whole, flashed), []);
  }
});

test("a turn of its hue changes the colours of a creature, not its shape or the picture around it", () => {
  // Every kind, and the Mantis while it cuts. Wood, circles and background off: what is left is the creature. The scene is grey, as the tint it gives is not turned.
  const dark = { "show.scene": 7, "parts.tree": 0, "parts.circles": 0, "backC.r": .7, "backC.g": .7, "backC.b": .7 }, cases = [...KINDS.map((k) => [k, null]), ["mantis", .45]];
  const all = draw(tree, cases.flatMap(([k, act]) => [0, 1 / 3, -1 / 3].map((h) => posed(k, { "creD.hue": h }, dark, act))), W).pictures;
  const sums = (img) => { const s = [0, 0, 0]; for (let i = 0; i < img.length; i += 4) for (let j = 0; j < 3; j++) s[j] += img[i + j]; return s; };
  cases.forEach(([k], i) => {
    const [own, on, back] = all.slice(3 * i, 3 * i + 3), [r, g, b] = sums(own), most = Math.max(r, g, b);
    // A third of a turn hands red to green, green to blue and blue to red, but for light too bright to show.
    sums(on).forEach((v, j) => assert.ok(Math.abs(v - [b, r, g][j]) < .1 * most, `${k}: ${sums(on)} from ${[r, g, b]}`)); sums(back).forEach((v, j) => assert.ok(Math.abs(v - [g, b, r][j]) < .1 * most, `${k}: ${sums(back)} from ${[r, g, b]}`));
    let out = 0; for (let n = 0; n < own.length; n += 4) if (own[n] + own[n + 1] + own[n + 2] === 0 && on[n] + on[n + 1] + on[n + 2] > 6) out++; assert.ok(out < 40, `${k}: ${out} pixels light up`);
  });
});

test("a project keeps its creature, and a file without one or with a damaged one is told apart", () => {
  const p = P.newProject("x"), mine = { on: true, kind: "serpent", mode: "auto", surface: "wood", size: 120, speed: 80, gain: 60, sound: false, color: "match", hue: -40, onBeat: true, hitsTree: true, mood: "hunt", acts: "16", response: 60 };
  assert.equal(P.projectProblem(p), ""); assert.equal("creatures" in p.show, false); assert.equal("creatures" in P.projectSettings(p), false);
  p.show.creatures = mine; assert.equal(P.projectProblem(p), ""); assert.deepEqual(P.upgradeProject(p).show.creatures, mine); assert.deepEqual(P.projectSettings(p).creatures, mine);
  p.show.creatures = P.creatures0(); assert.equal("creatures" in P.upgradeProject(p).show, false, "as it starts is no field");
  for (const [key, v] of [["size", 49], ["speed", 201], ["gain", "9"], ["mode", "wild"], ["surface", 1], ["kind", " "], ["kind", 3], ["on", 1], ["sound", null], ["color", "red"], ["hue", 181], ["onBeat", 1], ["hitsTree", "yes"], ["mood", "angry"], ["acts", 8], ["response", 151]]) { p.show.creatures = { ...mine, [key]: v }; assert.match(P.projectProblem(p) ?? "", new RegExp(`creatures.${key}`), `${key} ${v}`); }
  // A file from before these fields came: the creature as it was then.
  const { color, hue, onBeat, hitsTree, mood, acts, response, ...older } = mine; p.show.creatures = older; assert.equal(P.projectProblem(p), ""); assert.deepEqual(P.upgradeProject(p).show.creatures, { ...older, color: "own", hue: 0, onBeat: false, hitsTree: false, mood: "calm", acts: "never", response: 0 });
  p.show.creatures = { ...mine, kind: "unicorn" }; assert.equal(P.projectProblem(p), "", "one of a newer version opens");
  for (const f of ["blank.treelive", "full.treelive", "items.treelive"]) assert.equal("creatures" in P.upgradeProject(JSON.parse(fs.readFileSync(path.join(ROOT, "tests/fixtures/projects", f), "utf8"))).show, false, f);
});

const dir = buildPage();

test("every picture reaches a receiver of the Syphon output in its turn, with its creature", () => {
  const refused = posed("weaver", {}, { "show.scene": 11 }); delete refused.list;
  const got = received(tree, [plain(), ...KINDS.map((k) => posed(k)), plain({ "show.scene": 3 }), plain({ "show.scene": 9 }), refused, posed("skull"), plain({ "show.scene": 3 })]);
  assert.equal(got.length, KINDS.length + 6);
  got.forEach(([, wrong], i) => assert.ok(wrong < 200, `picture ${i}: ${wrong} pixels are not as drawn`));
  KINDS.forEach((k, i) => assert.ok(got[i + 1][0] > 20_000, `${k} is not in the picture that arrives: ${got[i + 1][0]} pixels`));
});

test("the Mantis cuts the finished picture into four pieces and moves them apart, on the stage only", () => {
  const cut = posed("mantis", {}, undefined, .45), v = unpack(cut), at = [v["creP1.x1"], v["creP1.y1"]], gape = v["creP1.x2"]; assert.ok(gape > .9 && v["creP1.y2"] === 1);
  const bare = (over) => { const f = pack({ ...v, ...over }); f.list = cut.list.slice(0, 16); f.list[1] = 0; return f; };
  const [off, on, wood, black] = draw(tree, [plain(), bare({}), posed("mantis", { "creC.wood": 1 }, undefined, .45), bare({ "creD.gain": 0 })], W).pictures, px = (p, x, y) => { const n = 4 * ((H - 1 - Math.round(y / 2)) * W + Math.round(x / 2)); return [p[n], p[n + 1], p[n + 2]]; };
  // In the gap it is the green of the blade; each piece is the picture from before, moved out along its own way.
  const gap = px(on, at[0] + 300, at[1] + 300 * Math.tan(.56)); assert.ok(gap[1] > gap[0] && gap[1] > gap[2] + 20, String(gap)); assert.deepEqual(px(black, at[0] + 300, at[1] + 300 * Math.tan(.56)), [0, 0, 0]);
  let same = 0, all = 0; for (const [way, step] of [[[1, 0], 213], [[-1, 0], 213], [[0, 1], 120], [[0, -1], 120]]) for (let i = 1; i < 400; i++) { const far = i * 2, x = at[0] + way[0] * far, y = at[1] + way[1] * far, to = [x + way[0] * step * gape, y + way[1] * step * gape]; if (to[0] < 2 || to[0] > 1916 || to[1] < 2 || to[1] > 1076 || far < 12) continue; all++; const a = px(off, x, y), c = px(on, ...to); if (a.every((n, k) => Math.abs(n - c[k]) < 26)) same++; }
  assert.ok(all > 600 && same / all > .93, `${same} of ${all}`);
  assert.deepEqual(changed(off, wood).filter((n) => !woody(n)), [], "on the wood alone the picture stays whole");
  // It opens and closes without a jump, also when the next act comes.
  const c = S.newCreature(1), o = how({ kind: "mantis" }); run(c, 1, o); S.creatureCharge(c); run(c, 1, o); S.creatureFire(c); let was = 0; const follow = (s) => run(c, s, o, 60, () => { const now = X.creatureArt.extra("mantis", c, false, true).creP1?.[2] ?? 0; assert.ok(Math.abs(now - was) < .12, `${was} to ${now}`); was = now; });
  follow(.7); assert.ok(was > .9); assert.deepEqual(X.creatureArt.extra("mantis", c, true, true), {}, "not on the wood alone"); S.creatureCharge(c); follow(.05); S.creatureFire(c); follow(3); assert.equal(was, 0); assert.deepEqual(X.creatureArt.extra("mantis", c, false, true), {});
  // The next act looks elsewhere: the cut slides there, its pieces never snap over.
  for (const wait of [.5, .75, .95]) {
    c.target = [1700, 250]; run(c, 1.5, o); S.creatureCharge(c); run(c, 1, o); S.creatureFire(c); run(c, wait, o); S.creatureCharge(c); c.target = [250, 850]; run(c, .1, o); S.creatureFire(c); let from = X.creatureArt.extra("mantis", c, false, true).creP1, moved = 0; assert.ok(from);
    run(c, 1, o, 60, () => { const now = X.creatureArt.extra("mantis", c, false, true).creP1; if (now && from) { const by = Math.hypot(now[0] - from[0], now[1] - from[1]); moved += by; assert.ok(by * Math.min(now[2], from[2]) < 60, `${wait}: ${from} to ${now}`); } from = now; }); assert.ok(moved > 500 || !from, String(moved)); run(c, 2, o);
  }
});

test("the ghosts of the Serpent keep their scales while the next act takes over", () => {
  const c = S.newCreature(1), o = how({ kind: "serpent", size: 165 }), scales = () => { const l = plates(c, "serpent"); let n = 0; for (let k = 0; k < 6; k++) n += partsOf(l, "ghostScales" + k).length; return n; };
  run(c, 1, o); S.creatureCharge(c); run(c, 1, o); S.creatureFire(c); run(c, .8, o); assert.equal(scales(), 124); S.creatureCharge(c); run(c, .1, o); S.creatureFire(c); run(c, 1 / 60, o); assert.ok(scales() >= 124); run(c, .1, o); assert.equal(scales(), 248);
});

test("the eye of the Watcher grows with its act and lies over the light, and at rest it has no list", () => {
  const rest = posed("watcher"), act = posed("watcher", {}, undefined, .4), v = unpack(act); assert.equal(rest.list, undefined); assert.ok(act.list.length > 16 * 100); assert.ok(v["creP8.x1"] > .95 && v["creP8.x2"] === 1); assert.equal(unpack(rest)["creP8.x2"], 0);
  const bare = pack({ ...v, "creP8.x2": 0 }), pics = draw(tree, [act, bare], W).pictures, far = (n) => Math.hypot((n % W) * 2 - v["creA.x"], (H - 1 - Math.floor(n / W)) * 2 - v["creA.y"]), other = changed(...pics);
  assert.ok(other.length > 20000); assert.deepEqual(other.filter((n) => far(n) < 165), [], "nothing lies over the eye");
});

test("the page and the Mac app draw the same creature from the same frame", async () => {
  const W = 480, H = 270;
  // This browser draws in software and slowly: the show itself stays undrawn, and only these frames are, through the instanced call that still leaves alone.
  const shown = [...KINDS.map((k) => posed(k)), ...KINDS.map((k) => posed(k, {}, undefined, .4))], native = draw(tree, shown, W).pictures;
  const p = await openPage({ still: true, keepMaps: true, shaders: true, dir });
  try {
    await p.eval(`requestAnimationFrame=()=>0;WebGL2RenderingContext.prototype.drawArrays=function(mode,from,n){this.drawArraysInstanced(mode,from,n,1)};gpu.width=${W};gpu.height=${H};gl.viewport(0,0,${W},${H});gl.useProgram(creatureProgram);gl.uniform2f(gl.getUniformLocation(creatureProgram,'resolution'),${W},${H});
      gl.useProgram(program);gl.uniform2f(sizeAt,${W},${H});gl.bindTexture(gl.TEXTURE_2D,texture);fillTexture(field(${JSON.stringify(tree)}));0`);
    for (const [i, frame] of shown.entries()) {
      const web = Buffer.from(await p.eval(`(()=>{vf.set(${JSON.stringify([...frame])});uniforms.forEach((u,i)=>gl.uniform4fv(u,vf,i*4,4));gl.drawArrays(gl.TRIANGLES,0,3);drawCreature(new Float32Array(${JSON.stringify([...(frame.list ?? [])])}));
        const b=new Uint8Array(${W * H * 4});gl.readPixels(0,0,${W},${H},gl.RGBA,gl.UNSIGNED_BYTE,b);let s='';for(let i=0;i<b.length;i+=32768)s+=String.fromCharCode(...b.subarray(i,i+32768));return btoa(s)})()`), "base64");
      assert.ok(web.some((v, n) => n % 4 < 3 && v > 60), "something was drawn");
      // An act has hundreds of fine edges, which the two smooth in their own way: there the means of blocks of 4 x 4 pixels are compared.
      if (i >= KINDS.length) {
        let most = 0, sum = 0; for (let y = 0; y + 4 <= H; y += 4) for (let x = 0; x < W; x += 4) for (let k = 0; k < 3; k++) { let d = 0; for (let n = 0; n < 16; n++) { const at = 4 * ((y + (n >> 2)) * W + x + n % 4) + k; d += web[at] - native[i][at]; } d = Math.abs(d / 16); sum += d; most = Math.max(most, d); }
        sum /= W * H / 16 * 3; assert.ok(most < 24 && sum < .6, `the act of the ${KINDS[i - KINDS.length]}: a block is off by ${most.toFixed(1)}, ${sum.toFixed(2)} on average`); continue;
      }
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
const open = async () => { page ??= await openPage({ still: true, keepMaps: true, dir }); await page.width(1440, 900); await page.until(SETTLED); return page; };
after(() => page?.close());
/** The show without its own clock, so that a test says when time passes: go(seconds). It waits for the one frame that was still on its way, and keeps the timer for hidden windows from taking over. */
const fresh = `window.nextFrame??=requestAnimationFrame.bind(window);requestAnimationFrame=()=>0;window.go=(s)=>{for(let i=0;i<Math.round(s*60);i++)creatureFrame(1/60,!paused)};window.shots=0;if(!window.fire0){window.fire0=creatureFire;creatureFire=(c,o)=>{const r=fire0(c,o);if(r)shots++;return r}}
 creMenu(false);if(black)$('black').click();if(paused)$('pause').click();setEditing(false);setLayout('standard');applyCreatures({...creatures0(),on:true});go(1);new Promise(r=>nextFrame(()=>{rafAt=Infinity;r(0)}))`;

test("the keys of the creature lead it, by their place on the keyboard, and only where they should", async () => {
  const p = await open(); await p.eval(fresh);
  const x = "Math.round(beastie.body[0])", was = await p.eval(x);
  await p.down("KeyK"); await p.eval("go(.5)"); await p.up("KeyK"); await p.eval("go(.5)"); const right = await p.eval(x); assert.ok(right > was + 150, `${was} ${right}`);
  await p.eval("go(1)"); assert.equal(await p.eval(x), right, "let go, it stands");
  await p.press("KeyC"); assert.equal(await p.eval("cre.on"), false); await p.press("KeyC"); assert.equal(await p.eval("cre.on"), true); await p.eval("go(1)");
  await p.press("Period"); assert.equal(await p.eval("cre.kind"), "weaver"); await p.press("Comma"); await p.press("Comma"); assert.equal(await p.eval("cre.kind"), KINDS.at(-1)); assert.equal(await p.eval(x), right);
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

test("a tap strikes and a hold acts; either can land on the beat and hit the tree", async () => {
  const p = await open(); await p.eval(fresh);
  const press = async (hold) => { await p.down("KeyI"); await p.eval(`go(${hold});0`); await p.up("KeyI"); };
  await press(.1); assert.deepEqual(await p.eval("[beastie.attack.strike,beastie.waves.length]"), [true, 0]); await p.eval("go(1);0");
  await press(.3); await p.eval("go(.1);0"); assert.deepEqual(await p.eval("[beastie.attack.strike,beastie.waves.length]"), [false, 1]); await p.eval("go(3);0");
  // The two switches; the beat of the page stands still here, so it is moved along with the creature.
  await p.eval("window.kept=[vals.tempo,beat,drop];setControl('tempo',120);drop=0;window.on=(s)=>{let at=null;for(let i=0;i<Math.round(s*120);i++){creatureFrame(1/120,true);beat+=1/60;if(drop===1&&at===null)at=beat}return at};0");
  await press(.3); assert.equal(await p.eval("on(2)"), null, "off, the tree is left alone");
  await p.eval("$('creBeat').click();$('creHits').click();0"); assert.deepEqual(await p.eval("[cre.onBeat,cre.hitsTree,$('creBeat').getAttribute('aria-checked')]"), [true, true, "true"]);
  for (const hold of [.05, .1, .4, .9]) for (const from of [8, 8.2, 8.55, 8.9]) {
    await p.eval(`go(3);beat=${from};drop=0;0`); await press(hold); const at = await p.eval("on(2.5)"); assert.ok(at !== null && Math.abs(at - Math.round(at)) < .1, `${hold} from ${from}: ${at}`); assert.ok(at - from < 1.1 + 2 * await p.eval("creaturePeak(cre.kind,1,false)"), "for less than a beat");
  }
  // Whatever takes the hand away takes one that waits, too.
  await p.eval("go(3);beat=8.5;drop=0;0"); await press(.1); assert.equal(await p.eval("!!beastie.release"), true); await p.eval("$('black').click();go(.1);$('black').click();0"); assert.equal(await p.eval("on(1)"), null);
  await p.eval("setControl('tempo',kept[0]);beat=kept[1];drop=kept[2];0"); assert.deepEqual(p.errors, []);
});

test("in Auto it acts when it is told to: on the beat, with the scene or on the bass, and otherwise never", async () => {
  const p = await open(); await p.eval(fresh);
  await p.eval("window.kept=[vals.tempo,beat,drop,scene];window.on=(s)=>{const peaks=[];let was=beastie.peaks;for(let i=0;i<Math.round(s*60);i++){beat+=num('tempo')/3600;creatureFrame(1/60,!paused);if(beastie.peaks!==was){was=beastie.peaks;peaks.push(beat)}}return peaks};0");
  const set = (o) => p.eval(`applyCreatures({...creatures0(),on:true,mode:'auto',...${JSON.stringify(o)}});go(1);0`);
  await set({}); assert.deepEqual(await p.eval("on(20)"), [], "never, as at the start");
  for (const tempo of [80, 128, 200]) for (const kind of ["watcher", "wraith"]) {
    await p.eval(`setControl('tempo',${tempo});beat=1;0`); await set({ kind, acts: "8" }); await p.eval("beat=1;0"); const peaks = await p.eval(`on(${33 * 60 / tempo})`);
    assert.equal(peaks.length, 4, `${kind} at ${tempo}: ${peaks}`); peaks.forEach((b, i) => assert.ok(Math.abs(b - 8 * (i + 1)) < .1, `${kind} at ${tempo}: ${peaks}`)); assert.equal(await p.eval("beastie.waves.every(w=>w.power===1)"), true, "fully charged");
  }
  // A pause, a draft of the hand and another setting end the charge without an act.
  for (const end of ["$('pause').click()", "creMode()", "creSet({acts:'never'})", "creSet({kind:'skull'})"]) {
    await p.eval("setControl('tempo',120);0"); await set({ acts: "8" }); await p.eval("beat=5.9;on(.5);0"); assert.ok(await p.eval("beastie.charging&&beastie.charge>.2"), end);
    await p.eval(`${end};0`); assert.deepEqual(await p.eval("[on(.6),beastie.charging]"), [[], false], end); await p.eval("if(paused)$('pause').click();0");
  }
  // “Beat 1” in the middle of a charge.
  await set({ acts: "8" }); await p.eval("beat=5.9;on(.5);beat=0;0"); const later = await p.eval("on(4.5)"); assert.equal(later.length, 1); assert.ok(Math.abs(later[0] - 8) < .1);
  await set({ acts: "scene" }); await p.eval("select(scene);0"); assert.deepEqual(await p.eval("on(1)"), []); await p.eval("select((scene+1)%24);0"); assert.deepEqual(await p.eval("[beastie.attack.strike,beastie.attack.charge,on(1).length]"), [false, 1, 1]);
  await p.eval("creMode();select((scene+1)%24);0"); assert.deepEqual(await p.eval("on(1)"), [], "not in Manual");
  await set({ acts: "bass" }); assert.deepEqual(await p.eval("(()=>{demo=true;levels=[0,0,0];bassSlow=0;hitWait=0;drop=0;beat=4.9;let n=0,f=fire0;const was=beastie.peaks;for(let i=0;i<60*8;i++){beat+=1/30;fft(1/60);creatureFrame(1/60,true)}demo=false;return [beastie.peaks-was,drop,beastie.waves.length]})()"), [4, 0, 0], "a strike once a bar, and the impulse stays off");
  await p.eval("select(kept[3]);setControl('tempo',kept[0]);beat=kept[1];drop=kept[2];0"); assert.deepEqual(p.errors, []);
});

test("the pointer on the output picture leads the gaze and pulls the body, at any size of the picture", async () => {
  const p = await open(); await p.eval(fresh); const box = () => p.eval("(()=>{const r=gpu.getBoundingClientRect();return [r.left,r.top,r.width,r.height]})()");
  const send = (type, x, y, o = {}) => p.eval(`$('gpu').dispatchEvent(new PointerEvent('${type}',{bubbles:true,pointerId:1,clientX:${x},clientY:${y},...${JSON.stringify(o)}}));0`);
  for (const k of ["standard", "performance", "preview", "simple"]) {
    await p.eval(`setLayout('${k}');creFit();0`); const [l, t, w, h] = await box(); await send("pointermove", l + w * .75, t + h * .25); near(await p.eval("beastie.target"), [1440, 270], 3, k);
  }
  const [l, t, w, h] = await box(); await p.press("KeyY"); await send("pointermove", l + w * .1, t + h * .1); near(await p.eval("beastie.target"), [1440, 270], 3, "locked");
  await send("pointerdown", l + w * .3, t + h * .5, { button: 0 }); await p.eval("go(3)"); near(await p.eval("beastie.body"), [576, 540], 12, "pulled"); near(await p.eval("beastie.target"), [1440, 270], 3, "still locked");
  await send("pointerup", l, t); await p.eval("go(1)"); assert.equal(await p.eval("creDrag"), null);
  // A press that closes the menu does not move it.
  await p.eval("$('creName').click();0"); await send("pointerdown", l + w * .9, t + h * .5, { button: 0 }); assert.deepEqual(await p.eval("[creFold,creDrag]"), [false, null]);
});

test("a creature takes its own colours, those of the scene or the opposite, and follows a change of scene over its transition", async () => {
  const p = await open(); await p.eval(fresh); const shows = (o) => p.eval(`(()=>{Object.assign(cre,${JSON.stringify(o)});const t=creatureNumbers(false).creD[3]*360;return ((creatureHues[creShown]+t)%360+360)%360})()`);
  const close = (a, b, say) => { const d = Math.abs(a - b) % 360; assert.ok(Math.min(d, 360 - d) < .01, `${say}: ${a}, not ${b}`); };
  await p.eval("window.kept=[scene,previous,fade,duration,modTurn,vals.hue];modTurn=0;setControl('hue',0);0");
  for (const kind of ["kraken", "mantis"]) for (const at of [6, 9]) {
    await p.eval(`applyCreatures({...creatures0(),on:true,kind:'${kind}'});scene=previous=${at};fade=duration=0;go(1);0`); const hue = await p.eval(`treeHues[${at}]`), own = await p.eval(`creatureHues['${kind}']`);
    assert.equal(await p.eval("creatureNumbers(false).creD[3]"), 0, "as it was drawn"); close(await shows({ hue: 50 }), own + 50, "the slider"); close(await shows({ color: "match", hue: 0 }), hue, kind); close(await shows({ color: "contrast" }), hue + 180, kind); close(await shows({ color: "match", hue: -20 }), hue - 20, "both");
    await p.eval("setControl('hue',30);0"); close(await shows({ hue: 0 }), hue + 30, "Tree hue"); await p.eval("setControl('hue',0);0");
    // Over the transition from one scene to another, without a jump at either end.
    await p.eval(`previous=scene;scene=1;duration=2;fade=2;0`); close(await shows({}), hue, "still there"); await p.eval("fade=0;0"); close(await shows({}), await p.eval("treeHues[1]"), "arrived");
  }
  await p.eval("[scene,previous,fade,duration,modTurn]=kept;setControl('hue',kept[5]);0");
  // The buttons, in the menu and under Accents, and the slider.
  await p.eval("document.querySelector('#creMenu [data-cre=\"color:contrast\"]').click();$('creHue').value=-60;$('creHue').oninput();0"); assert.deepEqual(await p.eval("[cre.color,cre.hue,$('creHueO').textContent,[...document.querySelectorAll('[data-cre=\"color:contrast\"]')].map(b=>b.getAttribute('aria-pressed'))]"), ["contrast", -60, "-60°", ["true", "true"]]);
  assert.deepEqual(p.errors, []);
});

test("the page moves the body on the big moments only: the first kick of a bar, the kick that ends a break and a drop", async () => {
  const p = await openPage({ still: true }); // Its own page: time and sound are set by hand.
  try {
    // step: so many frames at 150 BPM, 24 a beat; kicks, back, drop: the frames on which a kick is heard, a break ends and a drop is sure. at: the beat it starts on, with the body at rest.
    await p.eval("soundFrame=()=>{};safeFrame=()=>{};creSet({on:true,kind:'skull',mode:'manual'});paused=false;setControl('tempo',150);window.step=(n,kicks=[],back=-1,drop=-1)=>{let most=0;for(let i=0;i<n;i++){music={...music,state:'groove',beat:.4,kick:kicks.includes(i)?1:0,events:{...music.events,dropCandidate:i===back,dropConfirmed:i===drop}};beat+=num('tempo')/3600;creatureFrame(1/60,true);most=Math.max(most,Math.abs(creJolt(beastie)))}return most};window.at=b=>{beat=b;creFelt();Object.assign(beastie,creStill());beastie.kicks=0};step(60);0");
    // Without an input: on the first beat of each bar, counted from “Beat 1”, and on no other.
    await p.eval("at(8.5);0"); assert.ok(await p.eval("step(192)") > .4); assert.equal(await p.eval("beastie.kicks"), 2);
    await p.eval("at(8.5);0"); assert.equal(await p.eval("step(72)"), 0);
    // After it was away, or behind a draft, it does not take the beats that went by meanwhile for one that has just come.
    await p.eval("at(4.5);beat=8.6;0"); assert.equal(await p.eval("step(8)"), 0, "back in the picture just after a bar line");
    // With one, only what is heard counts, and of that the first kick at a bar line: from a quarter of a beat before it to three quarters after.
    await p.eval("demo=true;at(16.5);0"); assert.equal(await p.eval("step(192)"), 0);
    await p.eval("at(16.6);0"); assert.equal(await p.eval("step(60,[3,27,51])"), 0, "kicks in the middle of a bar");
    await p.eval("at(19.5);0"); assert.ok(await p.eval("step(192,[0,12,36,60,84,108,132,156,180])") > .6); assert.equal(await p.eval("beastie.kicks"), 2, "a kick on every beat for two bars");
    for (const [from, taken] of [[19.7, 1], [20.5, 1], [20.6, 0], [19.5, 0]]) { await p.eval(`at(${from});0`); await p.eval("step(30,[3])"); assert.equal(await p.eval("beastie.kicks"), taken, `a kick heard just after beat ${from}`); }
    // The kick that ends a break, and a drop: at once, wherever in the bar, and stronger than a bar. A bar that begins within two beats after one goes without.
    await p.eval("at(19.8);0"); const bar = await p.eval("step(20,[3])");
    for (const [back, drop] of [[3, -1], [-1, 3]]) { await p.eval("at(22.5);0"); const most = await p.eval(`step(20,[3],${back},${drop})`); assert.ok(most > bar * 1.1, `${most} against ${bar}`); assert.equal(await p.eval("beastie.kicks"), 1); await p.eval("step(60,[16]);0"); assert.equal(await p.eval("beastie.kicks"), 1, "the bar after it"); await p.eval("step(96,[52]);0"); assert.equal(await p.eval("beastie.kicks"), 2, "the bar after that"); }
    // It never moves the creature through the picture.
    const body = await p.eval("[...beastie.body]"); await p.eval("at(27.8);step(60,[3,27]);0"); assert.equal(await p.eval("beastie.kicks"), 1); assert.deepEqual(await p.eval("[...beastie.body]"), body);
    // Mids and highs light it, and move nothing of its body: no end of a limb trembles. A creature of its own, so that both poses come from the same life.
    await p.eval("window.pose=(kind,loud)=>{levels[1]=levels[2]=loud;beat=9.5;creFelt();const c=newCreature(3);for(let i=0;i<90;i++)stepCreature(c,1/60,{kind,mode:'manual',surface:'stage',size:100,speed:100,holds:creHolds,dir:[0,0],goal:null,gaze:[0,0],beat,tempo:150,...creFelt()});const out=[...creatureArt.draw(creList??=creatureList(creatureMesh()),kind,c,creRoutes)];levels[1]=levels[2]=0;return out};0");
    for (const kind of KINDS.filter((k) => k !== "watcher")) { const [quiet, loud] = await p.eval(`[pose('${kind}',0),pose('${kind}',.9)]`); assert.ok(quiet.length > 0); assert.deepEqual(loud, quiet, `the ${kind} trembles with the mids and highs`); }
    // Nor do they reach the picture any other way: every number of its frame is as in silence.
    const [still, noisy] = await p.eval("(()=>{const v=()=>JSON.stringify(creatureNumbers(false));levels[1]=levels[2]=0;const a=v();levels[1]=levels[2]=.9;const b=v();levels[1]=levels[2]=0;return [a,b]})()"); assert.ok(JSON.parse(still).creA[1] > 0, "it shows"); assert.equal(noisy, still, "the frame changes with the mids and highs");
    // “Audio reactive” and the slider switch it off; the slider also sets how much.
    await p.eval("creSet({sound:false});at(31.8);0"); assert.equal(await p.eval("step(20,[3])"), 0); await p.eval("creSet({sound:true,response:0});at(35.8);0"); assert.equal(await p.eval("step(20,[3])"), 0);
    await p.eval("$('creResp').value=50;$('creResp').oninput();at(39.8);0"); const half = await p.eval("step(20,[3])"); await p.eval("$('creResp').value=150;$('creResp').oninput();at(43.8);0"); const more = await p.eval("step(20,[3])"); assert.ok(half > .2 && more > 2.5 * half && more < 3.5 * half, `${half} ${more}`); assert.equal(await p.eval("$('creRespO').textContent"), "150%");
    // A new show starts with it; a file from before gets none, and looks as it did.
    assert.equal(await p.eval("creatures0().response"), 100); assert.equal(await p.eval("{const old={...creatures0(),on:true};delete old.response;creaturesShape(old,'x').response}"), 0);
    assert.deepEqual(p.errors ?? [], []);
  } finally { p.close(); }
});

test("nothing of the hand is saved: only the settings change the project", async () => {
  const p = await open(); await p.eval(fresh); const kept = await p.eval("JSON.stringify(config())");
  await p.eval("creHeld.set('KeyK',false);go(20);creHeld.clear();creHeld.set('KeyJ',true);go(20);creLock(true);creWind('key');go(1);0"); assert.equal(await p.eval("JSON.stringify(config())"), kept); await p.eval("creDrop();0");
  assert.equal(await p.eval("applyCreatures(undefined),'creatures' in config()"), false);
  const back = await p.eval("applyCreatures({...creatures0(),on:true,kind:'weaver',size:140}),(()=>{const o=config();applyCreatures();applyConfig(o);return cre})()"); assert.deepEqual([back.on, back.kind, back.size], [true, "weaver", 140]);
  assert.deepEqual(await p.eval("applyConfig({...config(),creatures:{...cre,size:999}}),[cre.kind,cre.size]"), ["weaver", 140], "a damaged block leaves it");
  assert.deepEqual(await p.eval("applyCreatures({...creatures0(),on:true,kind:'unicorn'}),[cre.on,cre.kind,$('msg').textContent.includes('unicorn')]"), [false, "watcher", true]);
  // The message about the file does not hide the one about the creature.
  const odd = "{...creatures0(),on:true,kind:'unicorn'}";
  assert.match(await p.eval(`openText(JSON.stringify({...config(),creatures:${odd}}),'a.json').then(()=>$('msg').textContent)`), /^Settings loaded into .*unicorn/);
  assert.match(await p.eval(`(()=>{const o=newProject('Odd');o.show.creatures=${odd};return openText(JSON.stringify(o),'a.treelive').then(()=>$('msg').textContent)})()`), /^Opened “Odd”.*unicorn/);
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
  // Sound changes its light and never its way: the bass alone, the number after it stays 0.
  assert.deepEqual(await p.eval("(()=>{const at=(s,l)=>{applyCreatures({...creatures0(),on:true,sound:s});demo=true;levels=l;go(1);const n=creatureNumbers(false);return [n.creA.join(),n.creD.slice(1,3)]},a=at(true,[.9,.8,.7]),b=at(true,[0,0,0]),c=at(false,[.9,.8,.7]);demo=false;return [a[0]===b[0]&&b[0]===c[0],a[1][0]>.5&&a[1][1]===0,c[1]]})()"), [true, true, [0, 0]]);
});

test("the app gets the shapes before its first map, and with each frame the plates of the creature, or none", async () => {
  const p = await openPage({ still: true, keepMaps: true, dir, native: true });
  try {
    await p.until("creHolds.length>0"); await p.eval("$('syphon').click();0"); await p.until("sent.some(m=>m.kind==='atlas')&&sent.some(m=>m.kind==='frame')");
    assert.equal(await p.eval("sent.findIndex(m=>m.kind==='shapes')<sent.findIndex(m=>m.kind==='atlas')"), true);
    const got = Buffer.from(await p.eval("sent.find(m=>m.kind==='shapes').data"), "base64"), own = X.mesh.data, there = new Float32Array(got.buffer.slice(got.byteOffset, got.byteOffset + got.length)); assert.equal(there.length, own.length); assert.ok(own.every((v, i) => Math.abs(v - there[i]) < .001), "the shapes of the page are those of the tests");
    const last = async (o) => { await p.eval(`applyCreatures({...creatures0(),${o}});sent.length=0;0`); await p.until(o.includes("on:true") ? "creLevel===1" : "!creLevel"); await p.eval("sent.length=0;0"); await p.until("sent.some(m=>m.kind==='frame')"); return p.eval("(()=>{const m=sent.findLast(m=>m.kind==='frame');return [m.v.length,m.v[FRAME['creA.kind']],m.plates?atob(m.plates).length%64===0&&atob(m.plates).length>640:null]})()"); };
    assert.deepEqual(await last("on:true,kind:'skull'"), [140, 7, true]); assert.deepEqual(await last("on:true,kind:'watcher'"), [140, 1, null]); // The act of the Watcher is on a list, and the frame says so.
    await p.eval("creWind('key');0"); await p.until("beastie.charge>.5"); await p.eval("sent.length=0;creLoose('key');0"); await p.until("sent.some(m=>m.kind==='frame'&&m.plates&&m.v[FRAME['creP8.x2']]===1)"); assert.equal(await p.eval("sent.every(m=>m.kind!=='frame'||!!m.plates===(m.v[FRAME['creP8.x2']]===1))"), true);
    assert.deepEqual(await last("on:false,kind:'skull'"), [140, 0, null]); assert.deepEqual(p.errors, []);
  } finally { p.close(); }
});

test("the row and the menu of the creature fit in every layout, and the picture keeps its size", async () => {
  const p = await open(); await p.eval(fresh);
  for (const [w, h] of [[1280, 720], [1440, 900], [1920, 1080], [1001, 700], [1000, 700]]) for (const k of ["standard", "performance", "preview", "simple"]) {
    const at = `${k} at ${w}×${h}`; await p.width(w, h); await p.until(`document.body.classList.contains('lay-'+layoutNow())&&layoutRoom.matches===${w > 1000}&&$('monBar').clientWidth>100`); await p.eval(`setLayout('${k}');applyCreatures();go(.1);0`); const size = "(()=>{const r=document.querySelector('.monitor').getBoundingClientRect();return [r.width,r.height].join()})()", before = await p.eval(size);
    for (const set of ["{on:true}", "{on:true,kind:'centipede'}", "{on:true,kind:'leviathan'}", "{on:true,mode:'auto'}"]) {
      await p.eval(`applyCreatures({...creatures0(),...${set}});go(.5);creBarShown='';creBar();0`); assert.equal(await p.eval(size), before, at);
      const bad = await p.eval("(()=>{const b=$('monBar').getBoundingClientRect(),l=[...$('creBar').children,$('outTag'),$('layoutPick')].filter(e=>e.getClientRects().length).map(e=>[e.id,e.getBoundingClientRect(),e]);return l.flatMap(([id,r,e],i)=>[...(r.left<b.left-1||r.right>b.right+1||(e.tagName==='BUTTON'&&e.scrollWidth>e.clientWidth+1)?[id+' cut']:[]),...l.slice(i+1).filter(([,q])=>r.left<q.right-.5&&q.left<r.right-.5).map(([o])=>id+' on '+o)])})()"); assert.deepEqual(bad, [], `${at} ${set}`);
      assert.ok(await p.eval("['creOn','creName'].every(id=>$(id).getClientRects().length)"), at);
    }
    await p.eval("$('creName').click();0"); if (["preview", "simple"].includes(k) && w > 1000) await p.eval("$('creMoreBtn').click();0");
    const m = await p.eval("(()=>{const r=$('creMenu').getBoundingClientRect(),b=$('black').getBoundingClientRect();return {in:r.left>=0&&r.top>=0&&r.right<=innerWidth&&r.bottom<=innerHeight,w:r.width,clear:r.top>=b.bottom||r.left>=b.right||r.right<=b.left,h:r.height,all:$('creMenu').scrollHeight<=$('creMenu').clientHeight+1,wide:$('creMenu').scrollWidth<=$('creMenu').clientWidth+1}})()"); assert.ok(m.in && m.clear && m.wide && (m.all || w <= 1001 || ['preview','simple'].includes(k)) && m.w >= 300 && m.w <= 340 && m.h > 100, `${at} ${JSON.stringify(m)}`);
    await p.press("Escape"); assert.equal(await p.eval("$('creMenu').hidden&&$('fxPane').contains($('creBlk'))"), true, at);
  }
  await p.width(1440, 900); assert.deepEqual(p.errors, []);
});
