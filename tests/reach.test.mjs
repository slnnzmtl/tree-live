// The longest connected way along the wood, and what the impulse, Grow and the editor make of it.
import assert from "node:assert/strict";
import test from "node:test";
import { fixtures, frames } from "./cases.mjs";
import { atlas, buildPage, draw, openPage } from "./tools.mjs";

const tree = (groups, over = {}) => ({ version: 1, groups, width: [1, 1, 1, 1], edge: [0, 0, 0, 0], on: [true, true, true, true], dx: 0, dy: 0, zoom: 1 / 0.9375, ...over });
const trunk = { g: 0, poly: true, n: "Trunk", p: [[1000, 1100], [1048, 1100], [1048, 900], [1000, 900]] };
const straight = { g: 1, poly: false, n: "Up", p: [[1024, 950, 12], [1024, 700, 12], [1024, 300, 12]] };
const loose = { g: 1, poly: false, n: "Loose", p: [[300, 300, 12], [500, 300, 12]] };

test("the reach of a straight tree is its length, and a loose branch is listed and not counted", () => {
  const { reach } = atlas(tree([trunk, straight]));
  assert.ok(Math.abs(reach - 800) < 40, `${reach}, wanted about 800`);
  const with1 = atlas(tree([trunk, straight, loose]));
  assert.deepEqual([with1.broken, Math.round(with1.reach)], [[2], Math.round(reach)]);
  assert.deepEqual(atlas(tree([trunk, straight])).broken, []);
  // From the middle, the longer half counts.
  const mid = atlas(tree([trunk, straight], { root: [1024, 500] })).reach;
  assert.ok(Math.abs(mid - 600) < 40, `${mid}, wanted about 600`);
});

test("no wood, wood out of the frame and hidden wood have no reach and nothing broken", () => {
  assert.deepEqual([atlas(tree([])).reach, atlas(tree([])).broken], [0, []]);
  assert.deepEqual(atlas(tree([trunk, { ...loose, p: [[5000, 300, 12], [5200, 300, 12]] }])).broken, []);
  assert.deepEqual(atlas(tree([trunk, loose], { on: [true, false, true, true] })).broken, []);
});

test("cutouts are never called broken", () => {
  assert.deepEqual(atlas(tree([trunk, { g: 2, cut: true, poly: true, n: "Cutout", p: [[300, 300], [400, 300], [400, 400]] }])).broken, []);
});

/** Calls see(offset in the picture) for the wood whose share of the reach lies between two values. */
const wood = (map, from, to, see) => {
  const { buf, reach } = atlas(map);
  let n = 0;
  for (let y = 0; y < 540; y++) for (let x = 0; x < 960; x++) {
    const k = 4 * (1920 * 1080 + x + y * 1920), s = (buf[k] * 256 + buf[k + 1]) / 16 / reach;
    if (buf[k + 2] < 4 || s < from || s > to) continue;
    see(4 * (x + (539 - y) * 960));
    n++;
  }
  assert.ok(n > 5, `${n} cells between ${from} and ${to}`);
  return n;
};
const light = (map, p, from, to) => {
  let sum = 0;
  const n = wood(map, from, to, (i) => { sum += p[i] + p[i + 1] + p[i + 2]; });
  return sum / n;
};
/** The share of that wood that looks more like one picture than like the other. */
const like = (map, p, one, other, from, to) => {
  let sum = 0;
  const off = (q, i) => Math.abs(p[i] - q[i]) + Math.abs(p[i + 1] - q[i + 1]) + Math.abs(p[i + 2] - q[i + 2]);
  const n = wood(map, from, to, (i) => { sum += off(one, i) < off(other, i); });
  return sum / n;
};
const quiet = { "show.scene": 0, "knobs.react": 0, "audio.bass": 0, "audio.mid": 0, "audio.high": 0, "parts.circles": 0 };

for (const name of ["short", "long", "forked", "built-in"]) {
  test(`the impulse is bright at the farthest tips, and Grow gets there last: ${name}`, () => {
    const { map } = fixtures[name];
    const f = frames(name, [
      ["rest", quiet],
      ...[0.9, 0.5, 0.12, 0.08].map((d) => [`d${d}`, { ...quiet, "clockData.drop": d }]),
      // Growing from scene 4: at 0.8 the front is two thirds of the way out, and its glow does not touch the tips yet.
      ["old", { ...quiet, "show.scene": 3 }],
      ...[0.5, 0.8].map((p) => [`g${p}`, { ...quiet, "fx.entry": 2, "show.mix": 1 - p, "knobs.previous": 3 }]),
    ]);
    const [rest, early, , late, last, old, half, most] = draw(map, Object.values(f), 960).pictures;
    const gain = (p, a, b) => light(map, p, a, b) / light(map, rest, a, b);
    assert.ok(Math.max(gain(late, 0.9, 1), gain(last, 0.9, 1)) > 1.35, `at the tips: ${gain(late, 0.9, 1)}, ${gain(last, 0.9, 1)}`);
    assert.ok(gain(early, 0, 0.2) > gain(early, 0.8, 1) + 0.3, "it starts at the root");
    const grown = (p, a, b) => like(map, p, rest, old, a, b);
    const far = [grown(half, 0, 0.3), 1 - grown(half, 0.5, 1), grown(most, 0.4, 0.6), 1 - grown(most, 0.95, 1)];
    assert.ok(Math.min(...far) > 0.9, `new near the root and old beyond it at one half; new past the middle and old at the tips later: ${far}`);
  });
}

test("loose wood and circles beyond the farthest tip light together with the tips, however thin or soft", () => {
  const far = (r, over) => tree([trunk, { ...straight, p: [[1024, 950, 12], [1024, 700, 12]] }, { ...loose, p: [[300, 300, r], [500, 300, r]] }], over);
  const cases = { firm: far(12), thin: far(4, { edge: [0, 4, 0, 0] }), soft: far(12, { edge: [0, 12, 0, 0] }) };
  for (const [name, map] of Object.entries(cases)) {
    const drops = [0, 0.12, 0.08, 0.05];
    const f = frames("short", drops.map((d) => [`l${d}`, { ...quiet, "clockData.drop": d }]));
    const [rest, ...peak] = draw(map, Object.values(f), 960).pictures;
    // Around the loose branch, soft rim included.
    const { sx, sy } = (([x, y]) => ({ sx: (x - 1024) + 960, sy: (y - 640) + 540 }))([400, 300]);
    const sum = (p) => { let s = 0; for (let y = sy - 14; y <= sy + 14; y += 2) for (let x = sx - 80; x <= sx + 80; x += 2) { const i = 4 * ((x >> 1) + (539 - (y >> 1)) * 960); s += p[i] + p[i + 1] + p[i + 2]; } return s; };
    const gain = Math.max(...peak.map(sum)) / sum(rest);
    assert.ok(gain > 1.6, `${name}: ${gain}`);
  }
  // A circle of a small tree, beyond its tips: everything right of the tree, where there is no wood.
  const o = { "show.scene": 0, "knobs.react": 0, "parts.circles": 1, "zoneA.x": 1500, "zoneA.y": 540, "zoneA.rx": 120, "zoneA.ry": 120 };
  const f = frames("short", [0, 0.12, 0.08, 0.05].map((d) => [`c${d}`, { ...o, "clockData.drop": d }]));
  const all = draw(cases.firm, Object.values(f), 960).pictures.map((p) => { let s = 0; for (let y = 0; y < 540; y++) for (let x = 650; x < 850; x++) { const i = 4 * (x + y * 960); s += p[i] + p[i + 1] + p[i + 2]; } return s; });
  const gain = Math.max(...all.slice(1)) / all[0]; assert.ok(gain > 3, `circle: ${gain}`);
});

test("the page sends the reach, and the editor marks loose contours and steps through them", async () => {
  const page = await openPage({ still: true, dir: buildPage() });
  try {
      assert.ok(Math.abs((await page.eval("mapData.reach")) - atlas(fixtures["built-in"].map).reach) < 1);
    assert.equal(await page.eval("m.groups.filter((s,i)=>draftMap.broken.includes(i)).length"), 5);
    await page.eval("setEditing(true);setStep(3);pickWhole(m.groups[0]);draw()");
    assert.deepEqual(await page.eval("[$('brokenCard').hidden,$('brokenNo').textContent]"), [false, "5 contours are not connected to the root"]);
    const seen = await page.eval("draftMap.broken.concat(0).map(()=>{$('brokenNext').click();return m.groups.indexOf(choose())})"), all = await page.eval("draftMap.broken");
    assert.deepEqual(seen, [...all, all[0]]);
    await page.eval("$('brokenPrev').click()");
    assert.equal(await page.eval("m.groups.indexOf(choose())"), all.at(-1));
    await page.eval("m.groups=m.groups.filter((s,i)=>!draftMap.broken.includes(i));sync();draw()");
    await page.until("draftMap.broken.length===0");
    await page.eval("draw()");
    assert.equal(await page.eval("$('brokenCard').hidden"), true);
    assert.deepEqual(page.errors, []);
  } finally { page.close(); }
});
