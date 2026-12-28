#!/usr/bin/env node
// Run this checkout's checks, from anywhere inside it.
//
//   check.mjs                  every test in tests/, about 20 seconds. On a clean
//                              commit it records the result, which pr.sh requires,
//                              and prints it as Markdown for the pull request.
//   check.mjs --only "<name>"  just the tests whose name matches this pattern
//   check.mjs --red "<name>"   prove tests are red without the change: runs them on
//                              origin/main's code with this checkout's tests, then here
//
// Exit code 0 means the checks passed (for --red: red before, green now).
import { execFileSync, spawnSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(HERE, "../..");
const git = (...args) => execFileSync("git", args, { cwd: ROOT, encoding: "utf8" }).trim();
const [mode, pattern, extra] = process.argv.slice(2);
if (mode && (!["--only", "--red"].includes(mode) || !pattern || extra)) { console.error('usage: check.mjs [--only "<name>" | --red "<name>"]'); process.exit(2); }

function runTests(root, name) {
  const files = fs.readdirSync(path.join(root, "tests")).filter((f) => f.endsWith(".test.mjs")).map((f) => path.join("tests", f));
  let cmd = [process.execPath, "--test", `--test-reporter=${path.join(HERE, "reporter.mjs")}`, ...(name ? [`--test-name-pattern=${name}`] : []), ...files];
  // A show may be running on this Mac: then give way to it.
  if (spawnSync("pgrep", ["-f", "TreeLive.app/Contents|Resolume Arena.*/Contents/MacOS"]).status === 0) cmd = ["taskpolicy", "-b", ...cmd];
  const env = { ...process.env };
  delete env.NODE_TEST_CONTEXT;
  const done = spawnSync(cmd[0], cmd.slice(1), { cwd: root, env, encoding: "utf8", maxBuffer: 1 << 28, timeout: 180_000 });
  const tests = done.stdout.split("\n").filter((l) => l.startsWith("{")).map((l) => JSON.parse(l));
  const bad = tests.filter((t) => !t.ok);
  // Nothing here takes longer than seconds, so the timeout above means a hang.
  // Node exits non-zero for things that are no test's failure, such as a hook.
  if (done.status !== 0 && !bad.length) bad.push({ name: "test run", error: done.error?.message || done.stderr || `exit ${done.status}` });
  return { ran: tests.filter((t) => !t.file).length, bad, skipped: tests.filter((t) => t.skipped) };
}
const show = (r) => { for (const t of r.bad) console.log(`\nFAILED: ${t.name}\n${t.error.slice(0, 2500)}`); };
const reason = (t) => t.error.split("\n").slice(0, 3).join(" ").slice(0, 300);

function full() {
  const state = () => git("rev-parse", "HEAD") + (git("status", "--porcelain") ? " dirty" : "");
  const before = state(), started = Date.now(), commit = before.split(" ")[0];
  const r = runTests(ROOT);
  show(r);
  // A skipped test exits 0, so it has to be caught here.
  if (r.skipped.length) console.log(`\nEvery test has to run. Skipped or todo: ${r.skipped.map((t) => t.name).join("; ")}`);
  const lines = [
    `- Commit \`${commit.slice(0, 10)}\` on macOS ${execFileSync("sw_vers", ["-productVersion"], { encoding: "utf8" }).trim()}, Node ${process.versions.node}, ${Math.round((Date.now() - started) / 1000)} s`,
    `- Tests: ${r.ran} ran, ${r.ran - r.bad.filter((t) => !t.file).length} passed`,
  ];
  console.log(`\n${lines.join("\n")}\n`);
  if (r.bad.length || r.skipped.length || !r.ran) { console.log("FAIL"); return 1; }
  // Read again after the run: an edit made during it must not count as tested.
  if (before.endsWith("dirty") || state() !== before) { console.log("PASS, not recorded: there were uncommitted changes. Commit and run again."); return 0; }
  const records = path.join(git("rev-parse", "--path-format=absolute", "--git-common-dir"), "factory-tests");
  fs.mkdirSync(records, { recursive: true });
  fs.writeFileSync(path.join(records, commit), lines.join("\n") + "\n");
  console.log("PASS. Recorded.");
  return 0;
}

function only() {
  const r = runTests(ROOT, pattern);
  show(r);
  const verdict = r.bad.length ? "FAIL" : r.ran > r.skipped.length ? "PASS" : "NOTHING RAN";
  console.log(`\n${verdict}: ${r.ran} ran${r.skipped.length ? `, ${r.skipped.length} skipped` : ""}`);
  return verdict === "PASS" ? 0 : 1;
}

function red() {
  const temp = fs.mkdtempSync(path.join(os.tmpdir(), "treelive-red-")), base = path.join(temp, "main");
  let old;
  git("worktree", "add", "--quiet", "--detach", base, "origin/main");
  try {
    fs.rmSync(path.join(base, "tests"), { recursive: true, force: true });
    fs.cpSync(path.join(ROOT, "tests"), path.join(base, "tests"), { recursive: true });
    old = runTests(base, pattern);
  } finally { git("worktree", "remove", "--force", base); fs.rmSync(temp, { recursive: true, force: true }); }
  console.log(`On origin/main ${git("rev-parse", "--short", "origin/main")}, with this checkout's tests: ${old.ran} ran, ${old.bad.length} red`);
  for (const t of old.bad) {
    console.log(`- ${t.name}: ${reason(t)}`);
    if (!/AssertionError/.test(t.error)) console.log("  (an error, not a failed assertion: is this the fault, or only a missing name?)");
  }
  // Every test named has to be red, or the green ones prove nothing.
  const allRed = old.ran > 0 && old.bad.length >= old.ran;
  if (!allRed) console.log("NOT RED: some or all of these pass without the change.");
  const now = runTests(ROOT, pattern);
  show(now);
  const green = !now.bad.length && now.ran > 0 && !now.skipped.length;
  console.log(`Here: ${green ? "green" : "NOT GREEN"} (${now.ran} ran)`);
  return allRed && green ? 0 : 1;
}

process.exit(mode === "--only" ? only() : mode === "--red" ? red() : full());
