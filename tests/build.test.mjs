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

test("a build with a wrong include marker stops and says which", () => {
  const dir = copySources(), css = path.join(dir, "live.css"), before = read(css), out = tempDir();
  for (const [marker, message] of [
    ["/*include:missing.css*/", /live\.css: there is no missing\.css/],
    ["/*include:fx.js*//*include:fx.js*/", /fx\.js is included twice/],
    ["/*include:fx.js as text*/", /live\.css: cannot read/],
    ["/*include:fx.js", /marker was left/],
  ]) {
    fs.writeFileSync(css, before + marker + "\n");
    assert.throws(() => run(process.execPath, ["build.cjs", out], { cwd: dir }), message);
    assert.deepEqual(fs.readdirSync(out), []);
  }
});

test("the version is the same in the app, the README and the page", () => {
  const version = plist("CFBundleShortVersionString");
  assert.equal(/TREE LIVE\s+(\S+)/.exec(read(ROOT, "README.txt"))[1], version);
  assert.equal(/TREE LIVE (\d+)/.exec(read(ROOT, "Tree-Live.html"))[1], version.split(".")[0]);
});

test("nothing is packaged when the checks fail", () => {
  const dir = copySources(), out = path.join(tempDir(), "dist");
  fs.writeFileSync(path.join(dir, "check.sh"), "echo checked; exit 1\n");
  const env = { ...process.env };
  delete env.SKIP_CHECK;
  assert.throws(() => run("bash", ["package.sh", out], { cwd: dir, env }), /Not packaged: the checks failed/);
  assert.ok(!fs.existsSync(out));
});

test("the Mac app builds, is signed, and finds Syphon", () => {
  const out = tempDir();
  const log = run("bash", ["package.sh", out], { cwd: copySources(), env: { ...process.env, SKIP_CHECK: "1" } });
  assert.match(log, /OK: SyphonOpenGLServer|OK: Syphon/);
  for (const f of ["tree.glsl", "Tree-Live.html"]) assert.ok(fs.existsSync(path.join(out, "TreeLive.app/Contents/Resources", f)), f);
});
