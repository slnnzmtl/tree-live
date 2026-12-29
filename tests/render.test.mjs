// The renderer behind the Syphon output. These catch a shader that no longer
// compiles, a scene that went black and two scenes that became one. They don't
// judge looks: frames.test.mjs compares with the approved pictures, and
// .claude/factory/shots.mjs makes sheets to look at.
import assert from "node:assert/strict";
import crypto from "node:crypto";
import test from "node:test";
import { backgrounds, blackouts, fixtures, frames, scenes } from "./cases.mjs";
import { draw } from "./tools.mjs";

const light = (img) => { let n = 0; for (let i = 0; i < img.length; i += 4) if (img[i] + img[i + 1] + img[i + 2] > 60) n++; return n / (img.length / 4); };
const unique = (all) => new Set(all.map((b) => crypto.createHash("sha1").update(b).digest("hex"))).size;

for (const [what, count, list] of [["scene", 24, scenes], ["background", 17, backgrounds]]) {
  test(`every ${what} draws its own picture`, () => {
    const all = draw(fixtures["built-in"].map, Object.values(frames("built-in", list)), 640).pictures;
    assert.equal(all.length, count);
    all.forEach((img, i) => assert.ok(light(img) > 0.005, `${what} ${i + 1} is almost black: ${(light(img) * 100).toFixed(2)}% lit`));
    assert.equal(unique(all), count);
  });
}

test("blackout leaves no light in any scene or background", () => {
  const list = Object.entries(frames("built-in", blackouts));
  draw(fixtures["built-in"].map, list.map(([, f]) => f), 640).pictures.forEach((img, n) => {
    let most = 0;
    for (let i = 0; i < img.length; i += 4) most = Math.max(most, img[i], img[i + 1], img[i + 2]);
    assert.equal(most, 0, list[n][0]);
  });
});
