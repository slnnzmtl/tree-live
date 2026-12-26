// frame.json names the numbers of a frame. The app still lists the uniforms by
// hand in three places, so these hold them to it. What live.js puts in each
// slot is checked in vectors.test.mjs, against baseline/frame-vectors.json.
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import test from "node:test";
import { SOURCES, run, tempDir } from "./tools.mjs";

const read = (f) => fs.readFileSync(path.join(SOURCES, f), "utf8");
const names = JSON.parse(read("frame.json")).uniforms.map((u) => u.name);
const find = (file, pattern) => {
  const m = pattern.exec(read(file));
  assert.ok(m, `${file}: ${pattern} is not there any more; update this test`);
  return m[1];
};
const quoted = (text) => [...text.matchAll(/["'](\w+)["']/g)].map((m) => m[1]);

test("the generated frame files match frame.json", () => {
  const out = tempDir();
  run(process.execPath, ["gen-frame.cjs", out], { cwd: SOURCES });
  for (const f of ["frame.gen.hpp", "frame.gen.js"])
    assert.ok(fs.readFileSync(path.join(out, f), "utf8") === read(f), `${f} is out of date. Run: (cd Sources && node gen-frame.cjs)`);
});

test("the shader, the page and the native renderer list the uniforms of frame.json in its order", () => {
  assert.deepEqual(find("tree.glsl", /uniform vec4 ([^;]+);/).split(",").map((s) => s.trim()), names, "tree.glsl");
  assert.equal(read("tree.glsl").match(/uniform vec4/g).length, 1, "tree.glsl declares vec4 uniforms in one line");
  assert.deepEqual(quoted(find("render.hpp", /names\[\d+\]=\{([^}]+)\}/)), names, "render.hpp");
  assert.deepEqual(quoted(find("live.js", /uniforms=\[([^\]]+)\]\.map\(loc\)/)), names, "live.js");
});

test("every hand-written frame size agrees with frame.json", () => {
  const size = names.length * 4;
  assert.equal(+find("live.js", /vf=new Float32Array\((\d+)\)/), size, "live.js");
  assert.equal(+find("main.mm", /count\]==(\d+)/), size, "main.mm: the length it accepts");
  assert.equal(+find("main.mm", /float v\[(\d+)\]/), size, "main.mm: its copy");
  assert.equal(+find("render.hpp", /names\[(\d+)\]/), names.length, "render.hpp");
});
