// The one test of which number live.js puts in which slot of a frame.
import assert from "node:assert/strict";
import fs from "node:fs";
import test from "node:test";
import { FILE, capture } from "./vectors.mjs";

test("the page packs the same frame as before for the same state", async () => {
  assert.deepEqual(await capture(), JSON.parse(fs.readFileSync(FILE, "utf8")), "If it was meant: node tests/update.mjs frame-vectors");
});
