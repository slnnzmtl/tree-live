// The renderer behind the Syphon output: Blackout has to be black, whatever is on.
// That every scene and background draws, and draws its own picture, is seen in
// frames.test.mjs, which compares them with the approved pictures.
import assert from "node:assert/strict";
import test from "node:test";
import { blackouts, fixtures, frames } from "./cases.mjs";
import { draw } from "./tools.mjs";

test("blackout leaves no light in any scene or background", () => {
  const list = Object.entries(frames("built-in", blackouts));
  draw(fixtures["built-in"].map, list.map(([, f]) => f), 640).pictures.forEach((img, n) => {
    let most = 0;
    for (let i = 0; i < img.length; i += 4) most = Math.max(most, img[i], img[i + 1], img[i + 2]);
    assert.equal(most, 0, list[n][0]);
  });
});
