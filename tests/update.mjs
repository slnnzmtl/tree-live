#!/usr/bin/env node
// Approve the pictures and maps as they are now. Look at tests/out/report.html first.
//   node tests/update.mjs              everything
//   node tests/update.mjs "<fixture/case>"  that picture and no other
//   node tests/update.mjs "<pattern>"  the pictures whose fixture/case matches, and
//                                      the maps of the fixtures whose name does
//   node tests/update.mjs frame-vectors  what live.js sends for the states of vectors.mjs
import fs from "node:fs";
import path from "node:path";
import { DIR, HEIGHT, WIDTH, atlasHash, manifest, pictures, pngFile, save, sha } from "./baseline.mjs";
import { fixtures, frames } from "./cases.mjs";
import { encodePng } from "./png.mjs";
import { FILE as VECTORS, capture } from "./vectors.mjs";

const arg = process.argv[2] ?? "";
const [, fixtureOf, caseOf] = /^([^/]+)\/(.+)$/.exec(arg) ?? [];
const exact = fixtures[fixtureOf] && Object.hasOwn(frames(fixtureOf), caseOf);
const wanted = exact ? { test: (name) => name === arg } : new RegExp(arg);
const old = fs.existsSync(path.join(DIR, "manifest.json")) ? manifest() : { gpu: "", atlas: {}, frames: {} };
const next = { gpu: old.gpu, atlas: {}, frames: {} };
const log = (what, name, before, now) => { if (before !== now) console.log(`${before ? "changed" : "new"}  ${what} ${name}`); };
for (const fixture of Object.keys(fixtures)) {
  const hash = wanted.test(fixture) ? atlasHash(fixture) : old.atlas[fixture];
  if (hash) next.atlas[fixture] = hash;
  log("map", fixture, old.atlas[fixture], hash);
  const { gpu, pictures: all } = pictures(fixture);
  // One GPU string stands for all pictures, so a new GPU has to redraw them all.
  if (process.argv[2] && old.gpu && gpu !== old.gpu) { console.error(`The baselines come from ${old.gpu}, this is ${gpu}. Update everything, without a pattern.`); process.exit(1); }
  next.gpu = gpu;
  for (const [c, rgb] of Object.entries(all)) {
    const name = `${fixture}/${c}`;
    if (!wanted.test(name)) { if (old.frames[name]) next.frames[name] = old.frames[name]; continue; }
    next.frames[name] = sha(rgb);
    log("picture", name, old.frames[name], next.frames[name]);
    if (old.frames[name] === next.frames[name] && fs.existsSync(pngFile(name))) continue;
    fs.mkdirSync(path.dirname(pngFile(name)), { recursive: true });
    fs.writeFileSync(pngFile(name), encodePng(rgb, WIDTH, HEIGHT));
  }
}
for (const name of Object.keys(old.frames)) if (!next.frames[name]) { fs.rmSync(pngFile(name), { force: true }); console.log(`removed  picture ${name}`); }
save(next);
console.log(`${Object.keys(next.frames).length} pictures, ${Object.keys(next.atlas).length} maps, ${next.gpu}`);
if (wanted.test("frame-vectors")) {
  const text = JSON.stringify(await capture(), null, 1) + "\n";
  log("file", "frame-vectors", fs.existsSync(VECTORS) ? fs.readFileSync(VECTORS, "utf8") : undefined, text);
  fs.writeFileSync(VECTORS, text);
}
