// The show as approved: the map of every fixture byte for byte, and the pictures
// of cases.mjs against tests/baseline. After a change that was meant to be
// seen, look at tests/out/report.html and run tests/update.mjs.
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import test from "node:test";
import { DIR, HEIGHT, OUT, WIDTH, atlasHash, compare, difference, manifest, pictures, pngFile, sha } from "./baseline.mjs";
import { fixtures, frames } from "./cases.mjs";
import { text, trees } from "./fixtures/make.mjs";
import { decodePng, encodePng } from "./png.mjs";
import { ROOT } from "./tools.mjs";

fs.rmSync(OUT, { recursive: true, force: true });
const saved = manifest();

for (const fixture of Object.keys(fixtures)) {
  test(`map: ${fixture}`, () => assert.equal(atlasHash(fixture), saved.atlas[fixture], `The map of ${fixture} changed. If it was meant: node tests/update.mjs "${fixture}"`));
  for (const name of Object.keys(frames(fixture)))
    test(`picture: ${fixture}/${name}`, () => {
      const { gpu, pictures: all } = pictures(fixture);
      const wrong = compare(`${fixture}/${name}`, all[name], gpu, saved);
      assert.ok(!wrong, wrong);
    });
}

test("the baseline folder holds the pictures of the manifest and no others", () => {
  const files = fs.readdirSync(DIR, { recursive: true }).filter((f) => f.endsWith(".png")).map((f) => f.slice(0, -4)).sort();
  assert.deepEqual(files, Object.keys(saved.frames).sort());
  assert.deepEqual(files, Object.keys(fixtures).flatMap((f) => Object.keys(frames(f)).map((n) => `${f}/${n}`)).sort());
  for (const f of files) assert.equal(sha(decodePng(fs.readFileSync(pngFile(f))).rgb), saved.frames[f], f);
});

test("the made-up trees are what make.mjs writes", () => {
  for (const [name, tree] of Object.entries(trees)) assert.equal(fs.readFileSync(path.join(ROOT, "tests/fixtures", `${name}.json`), "utf8"), text(tree), name);
});

test("the comparison allows rounding on another GPU and nothing on the same one", () => {
  const name = "built-in/scene-01", { rgb } = decodePng(fs.readFileSync(pngFile(name)));
  assert.ok(decodePng(encodePng(rgb, WIDTH, HEIGHT)).rgb.equals(rgb));
  const nudged = Buffer.from(rgb);
  nudged[0] ^= 1;
  const spoilt = Buffer.from(rgb).fill(255, 0, rgb.length / 50);
  assert.equal(difference(rgb, nudged).ok, true);
  assert.equal(difference(rgb, spoilt).ok, false);
  assert.equal(compare(name, nudged, "another GPU", saved, false), "");
  assert.match(compare(name, nudged, saved.gpu, saved, false), /changed, within rounding only/);
  assert.match(compare(name, spoilt, "another GPU", saved, false), /changed: /);
});
