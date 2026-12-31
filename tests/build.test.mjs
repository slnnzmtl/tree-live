import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import test from "node:test";
import { ROOT, SOURCES, buildPage, copySources, run, tempDir } from "./tools.mjs";

const read = (...p) => fs.readFileSync(path.join(...p), "utf8");
const plist = (key) => new RegExp(`<key>${key}</key><string>(.*?)</string>`).exec(read(SOURCES, "Info.plist"))[1];

test("the committed pages are what Sources builds", () => {
  const built = buildPage();
  for (const page of ["Tree-Live.html", "Palm-Live.html"]) assert.ok(read(built, page) === read(ROOT, page), `${page} is out of date. Run: (cd Sources && node build.cjs ..)`);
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
  fs.writeFileSync(css, before);
  fs.writeFileSync(path.join(dir, "extra.css"), "");
  // A lost or misspelt marker would only be a comment in the page.
  for (const [file, marker, instead, message] of [
    ["page.template.html", "/*include:live.css*/", "", /no include marker for live\.css/],
    ["page.template.html", "/*include:paths.js*/", "/*inlcude:paths.js*/", /no include marker for paths\.js/],
    ["live.js", "/*include:orbs.js*/", "/* include:orbs.js*/", /no include marker for orbs\.js/],
    ["page.template.html", "/*include:live.css*/", "/*include:live.css*//*include:extra.css*/", /extra\.css is included but not listed/],
  ]) {
    const f = path.join(dir, file), text = read(f);
    assert.ok(text.includes(marker), marker);
    fs.writeFileSync(f, text.replace(marker, instead));
    assert.throws(() => run(process.execPath, ["build.cjs", out], { cwd: dir }), message);
    assert.deepEqual(fs.readdirSync(out), []);
    fs.writeFileSync(f, text);
  }
  run(process.execPath, ["build.cjs", out], { cwd: dir });
});

test("the page and the app speak English only", () => {
  const built = buildPage(), texts = { "Tree-Live.html": read(built, "Tree-Live.html"), "Palm-Live.html": read(built, "Palm-Live.html"), ...Object.fromEntries(["main.mm", "Info.plist"].map((f) => [f, read(SOURCES, f)])) };
  for (const [name, text] of Object.entries(texts)) assert.equal(/.{0,40}[\u0400-\u04ff].{0,40}/.exec(text)?.[0], undefined, name);
  assert.match(texts["Tree-Live.html"], /<html lang="en">/);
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
  for (const f of ["tree.glsl", "optical.glsl", "creature.glsl", "creature-parts.glsl", "palm.glsl", "gate.glsl", "effects.glsl", "tales.glsl", "kits.glsl", "nye.glsl", "Tree-Live.html"]) assert.ok(fs.existsSync(path.join(out, "TreeLive.app/Contents/Resources", f)), f);
  assert.equal(JSON.parse(fs.readFileSync(path.join(out, "Tripfoundation.treelive"), "utf8")).format, "treelive");
});

test("a test build has its own name, settings and Syphon output, and leaves the files to the installed app", () => {
  const out = tempDir();
  run("bash", ["package.sh", out], { cwd: copySources(), env: { ...process.env, SKIP_CHECK: "1", TEST_NAME: "Tree Live Trial" } });
  const json = JSON.parse(execFileSync("plutil", ["-convert", "json", "-o", "-", path.join(out, "Tree Live Trial.app/Contents/Info.plist")]));
  assert.deepEqual([json.CFBundleName, json.CFBundleIdentifier, json.CFBundleDocumentTypes, json.UTExportedTypeDeclarations], ["Tree Live Trial", "com.raptom.tripfoundation.treelive.test.TreeLiveTrial", undefined, undefined]);
  assert.ok(!fs.existsSync(path.join(out, "TreeLive.app")));
});

test("the Mac app is registered for .treelive files, and asks for the microphone only", () => {
  const json = JSON.parse(execFileSync("plutil", ["-convert", "json", "-o", "-", path.join(SOURCES, "Info.plist")]));
  const [type] = json.UTExportedTypeDeclarations;
  assert.deepEqual(type.UTTypeTagSpecification["public.filename-extension"], ["treelive"]);
  assert.deepEqual(Object.keys(json).filter((k) => k.endsWith("UsageDescription")), ["NSMicrophoneUsageDescription"]);
  assert.deepEqual(json.CFBundleDocumentTypes.map((d) => [d.LSItemContentTypes, d.CFBundleTypeRole]), [[[type.UTTypeIdentifier], "Editor"]]);
});

test("the Mac app writes into a project's own file only while nothing else has touched it", () => {
  const dir = copySources(), files = tempDir();
  run("bash", ["compile.sh"], { cwd: dir });
  assert.deepEqual(run(path.join(dir, "TreeLive"), ["--filetest", files]).trim().split("\n"), [
    "new | A none:ask | B none:ask",
    "A saved | A one.txt:in place | B none:ask",
    // A copy without the photo, or an exported mask, is not the project's file.
    "A exported | A one.txt:in place | B none:ask",
    "changed by another program | A one.txt:ask | B none:ask",
    "A saved again | A one.txt:in place | B none:ask",
    "B saved over it | A none:ask | B one.txt:in place",
    "B could not be written | A none:ask | B one.txt:in place",
    "B sent nothing | A none:ask | B one.txt:in place",
    "b1",
    "deleted | A none:ask | B one.txt:ask",
  ]);
});
