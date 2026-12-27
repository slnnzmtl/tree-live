// From a line traced by hand to the points of a branch: the drawn curve has to follow the hand.
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import test from "node:test";
import { SOURCES } from "./tools.mjs";

const read = (f) => fs.readFileSync(path.join(SOURCES, f), "utf8");
const load = () => new Function(["paths.js", "map-draw.js"].map(read).join("\n") + ";return {sample,fitStroke}")();
const TOL = 3;

/** A line traced along f(t), t from 0 to 1, with a shake of up to `shake` that is the same on every run. */
const trace = (f, n = 160, shake = 0) => {
  let seed = 7;
  const random = () => ((seed = (seed * 16807) % 2147483647) / 2147483647 - 0.5) * 2 * shake;
  return Array.from({ length: n + 1 }, (_, i) => f(i / n).map((v) => v + (i && i < n ? random() : 0)));
};
const toLine = (p, a, b) => {
  const dx = b[0] - a[0], dy = b[1] - a[1], t = Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / (dx * dx + dy * dy || 1)));
  return Math.hypot(p[0] - a[0] - dx * t, p[1] - a[1] - dy * t);
};
const farthest = (from, to) => Math.max(...from.map((p) => Math.min(...to.slice(1).map((b, i) => toLine(p, to[i], b)))));
/** The largest distance between two lines, looked at from both. */
const apart = (a, b) => Math.max(farthest(a, b), farthest(b, a));

const shapes = {
  "a straight line": (t) => [100 + 800 * t, 200 + 300 * t],
  "an arc": (t) => [500 + 300 * Math.cos(Math.PI * t), 500 - 300 * Math.sin(Math.PI * t)],
  "an S": (t) => [200 + 700 * t, 500 + 120 * Math.sin(2 * Math.PI * t)],
  "a sharp corner": (t) => (t < 0.5 ? [100 + 800 * t, 700] : [500, 700 - 800 * (t - 0.5)]),
  "a long limb with a small hook": (t) => (t < 0.9 ? [100 + 1000 * t, 400] : [1000 + 40 * Math.sin((t - 0.9) * 10 * Math.PI), 400 - 40 * (1 - Math.cos((t - 0.9) * 10 * Math.PI))]),
};

for (const [name, f] of Object.entries(shapes)) {
  test(`the drawn curve follows ${name}`, () => {
    const { sample, fitStroke } = load();
    const raw = trace(f), p = fitStroke(raw, TOL, 16, 5);
    // The tolerance, and a little for the steadying itself.
    const off = apart(sample(p, false), raw);
    assert.ok(off <= TOL + 1, `${off.toFixed(2)} apart with ${p.length} points`);
    assert.ok(p.length <= 20, `${p.length} points are too many to edit`);
    [[p[0], raw[0]], [p.at(-1), raw.at(-1)]].forEach(([a, b]) => [0, 1].forEach((k) => assert.ok(Math.abs(a[k] - b[k]) <= 0.01, "the ends stay")));
  });
  test(`the shake of the hand is taken out of ${name}`, () => {
    const { sample, fitStroke } = load();
    const p = fitStroke(trace(f, 160, 3), TOL, 16, 5), off = apart(sample(p, false), trace(f));
    assert.ok(off <= TOL + 2, `${off.toFixed(2)} from the line that was meant`);
    assert.ok(p.length <= 24, `${p.length} points are too many to edit`);
  });
}

test("a straight stroke is two points, and the thickness runs from start to tip by length", () => {
  const { fitStroke } = load();
  assert.deepEqual(fitStroke(trace(shapes["a straight line"]), TOL, 16, 5), [[100, 200, 16], [900, 500, 5]]);
  const p = fitStroke(trace(shapes["an arc"]), TOL, 16, 5);
  assert.deepEqual([p[0][2], p.at(-1)[2]], [16, 5]);
  // On this arc the length is the angle.
  for (const [x, y, r] of p) {
    const t = 1 - Math.atan2(500 - y, x - 500) / Math.PI, want = 16 - 11 * (1 - t);
    assert.ok(Math.abs(r - want) < 0.3, `${r} at ${t.toFixed(2)}, wanted ${want.toFixed(2)}`);
  }
});

test("odd strokes: none, a point held still, there and back, and a scribble too long for one branch", () => {
  const { fitStroke } = load();
  assert.equal(fitStroke([[5, 5]], TOL, 16, 5), null);
  assert.equal(fitStroke([[5, 5], [5, 5], [5, 5]], TOL, 16, 5), null);
  assert.equal(fitStroke([[5, 5], [5.5, 5]], TOL, 16, 5).length, 2);
  const back = fitStroke([[0, 0], [300, 0], [0, 0]], TOL, 16, 5);
  assert.ok(back.some((p) => p[0] > 295) && back.flat().every(Number.isFinite), "the far end is kept");
  const wild = trace((t) => [500 + 400 * Math.sin(900 * t), 500 + 400 * Math.cos(1300 * t)], 6000);
  const p = fitStroke(wild, TOL, 16, 5);
  assert.ok(p.length <= 300 && p.flat().every(Number.isFinite), `${p.length}`);
});
