// check.mjs itself: what it says when a run takes too long.
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import test from "node:test";
import { ROOT, run, tempDir } from "./tools.mjs";

test("a run that takes too long is called cut off, not a failed test", () => {
  // A project of its own, with one test that ends and one that takes far longer than the limit. It ends in the end, so that nothing stays behind.
  const dir = tempDir(), factory = path.join(dir, ".claude/factory");
  fs.mkdirSync(factory, { recursive: true });
  fs.mkdirSync(path.join(dir, "tests"));
  for (const f of ["check.mjs", "reporter.mjs"]) fs.copyFileSync(path.join(ROOT, ".claude/factory", f), path.join(factory, f));
  fs.writeFileSync(path.join(dir, "tests/a.test.mjs"), 'import test from "node:test";test("ends",()=>{});');
  fs.writeFileSync(path.join(dir, "tests/b.test.mjs"), 'import test from "node:test";test("hangs",()=>new Promise((r)=>setTimeout(r,60000)));');
  run("git", ["init", "-q"], { cwd: dir });
  run("git", ["add", "."], { cwd: dir });
  run("git", ["-c", "user.name=test", "-c", "user.email=test@localhost", "-c", "commit.gpgsign=false", "commit", "-qm", "test"], { cwd: dir });
  const said = spawnSync(process.execPath, [path.join(factory, "check.mjs")], { cwd: dir, encoding: "utf8", timeout: 60_000, env: { ...process.env, TREELIVE_CHECK_LIMIT: "3" } });
  assert.equal(said.status, 1);
  assert.match(said.stdout, /CUT OFF after 3 s: not a result/);
  assert.match(said.stdout, /this says nothing about them/);
  assert.doesNotMatch(said.stdout, /^FAIL$|FAILED: the run/m);
  assert.ok(!fs.existsSync(path.join(dir, ".git/factory-tests")), "nothing is recorded");
});
