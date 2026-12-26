import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import test from "node:test";
import { ROOT, SOURCES, buildPage, copySources, run, tempDir } from "./tools.mjs";

const read = (...p) => fs.readFileSync(path.join(...p), "utf8");
const plist = (key) => new RegExp(`<key>${key}</key><string>(.*?)</string>`).exec(read(SOURCES, "Info.plist"))[1];

test("the committed Tree-Live.html is what Sources builds", () => {
  const same = read(buildPage(), "Tree-Live.html") === read(ROOT, "Tree-Live.html");
  assert.ok(same, "Tree-Live.html is out of date. Run: (cd Sources && node build.cjs ..)");
});

test("the version is the same in the app, the README and the page", () => {
  const version = plist("CFBundleShortVersionString");
  assert.equal(/TREE LIVE\s+(\S+)/.exec(read(ROOT, "README.txt"))[1], version);
  assert.equal(/TREE LIVE (\d+)/.exec(read(ROOT, "Tree-Live.html"))[1], version.split(".")[0]);
});

test("the Mac app builds, is signed, and finds Syphon", () => {
  const out = tempDir();
  const log = run("bash", ["package.sh", out], { cwd: copySources() });
  assert.match(log, /OK: SyphonOpenGLServer|OK: Syphon/);
  for (const f of ["tree.glsl", "Tree-Live.html"]) assert.ok(fs.existsSync(path.join(out, "TreeLive.app/Contents/Resources", f)), f);
});
