// frame.json names the numbers of a frame. The page and the app read that from
// the generated files; the shader still lists the uniforms by hand. What live.js
// puts in each slot is checked in vectors.test.mjs, against baseline/frame-vectors.json.
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import test from "node:test";
import { SOURCES, run, tempDir } from "./tools.mjs";

const read = (f) => fs.readFileSync(path.join(SOURCES, f), "utf8");
const names = JSON.parse(read("frame.json")).uniforms.map((u) => u.name);

test("the generated frame files match frame.json", () => {
  const out = tempDir();
  run(process.execPath, ["gen-frame.cjs", out], { cwd: SOURCES });
  for (const f of ["frame.gen.hpp", "frame.gen.js"])
    assert.ok(fs.readFileSync(path.join(out, f), "utf8") === read(f), `${f} is out of date. Run: (cd Sources && node gen-frame.cjs)`);
});

test("the shader lists the uniforms of frame.json in its order", () => {
  const lines = [...read("tree.glsl").matchAll(/uniform vec4 ([^;]+);/g)];
  assert.equal(lines.length, 1, "tree.glsl declares vec4 uniforms in one line");
  assert.deepEqual(lines[0][1].split(",").map((s) => s.trim()), names);
});

test("the creature's shader reads uniforms of the frame only", () => {
  const own = /uniform vec4 ([^;]+);/.exec(read("creature.glsl"))[1].split(",");
  assert.deepEqual(own.filter((n) => !names.includes(n)), []);
  assert.deepEqual(names.filter((n) => n.startsWith("cre") && !own.includes(n)), []);
});

test("the page and the app take the names and the size from the generated files", () => {
  for (const f of ["live.js", "render.hpp", "main.mm"]) {
    const text = read(f);
    assert.ok(text.includes("FRAME_SIZE") || text.includes("UNIFORM_COUNT"), `${f} does not use the generated files`);
    assert.doesNotMatch(text, new RegExp(`\\b${names.length * 4}\\b|\\[${names.length}\\]|["']${names[0]}["']`), `${f} writes the layout by hand`);
  }
});
