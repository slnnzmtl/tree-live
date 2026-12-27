// A filtered run (check.mjs --only or --red) loads every file, also those where no test matches.
import assert from "node:assert/strict";
import { execFile } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import test from "node:test";
import { ROOT, tempDir } from "./tools.mjs";

test("a file in which no test matches the filter opens no browser and ends", async () => {
  const dir = tempDir(), browser = path.join(dir, "browser");
  // Stands in for Chromium: notes that it was started, and ends.
  fs.writeFileSync(browser, '#!/bin/sh\necho started >> "$STARTED"\nexit 1\n', { mode: 0o755 });
  const files = fs.readdirSync(path.join(ROOT, "tests")).filter((f) => f.endsWith(".test.mjs"));
  const wrong = await Promise.all(files.map((f) => new Promise((resolve) => {
    const started = path.join(dir, f), env = { ...process.env, CHROMIUM: browser, STARTED: started };
    delete env.NODE_TEST_CONTEXT;
    execFile(process.execPath, ["--test-name-pattern=^no test has this name$", path.join("tests", f)], { cwd: ROOT, env, timeout: 60_000 }, (error, out) => {
      // Node does not wait for a before() hook when no test runs, so after() has no page to close yet.
      if (fs.existsSync(started)) resolve(`${f} opened a browser: open the page in the first test that needs it, not in before()`);
      else resolve(error ? `${f} did not end well: ${error.killed ? "it hung" : out || error.message}` : null);
    });
  })));
  assert.deepEqual(wrong.filter(Boolean), []);
});
