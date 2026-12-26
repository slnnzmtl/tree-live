// The renderer behind the Syphon output. These catch a shader that no longer
// compiles, a scene that went black and two scenes that became one. They don't
// judge looks: for that, open the sheets from .claude/factory/shots.mjs.
import assert from "node:assert/strict";
import crypto from "node:crypto";
import test from "node:test";
import { render } from "./tools.mjs";

const light = (img) => { let n = 0; for (let i = 0; i < img.length; i += 4) if (img[i] + img[i + 1] + img[i + 2] > 60) n++; return n / (img.length / 4); };
const unique = (all) => new Set(all.map((b) => crypto.createHash("sha1").update(b).digest("hex"))).size;

for (const [what, count, args] of [["scene", 24, []], ["background", 11, ["back"]]]) {
  test(`every ${what} draws its own picture`, () => {
    const all = render(640, ...args);
    assert.equal(all.length, count);
    all.forEach((img, i) => assert.ok(light(img) > 0.005, `${what} ${i + 1} is almost black: ${(light(img) * 100).toFixed(2)}% lit`));
    assert.equal(unique(all), count);
  });
}
