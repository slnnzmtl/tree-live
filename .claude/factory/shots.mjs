#!/usr/bin/env node
// Take pictures of this checkout to look at.
//
//   shots.mjs <out-dir>               scenes.jpg (24) and backgrounds.jpg (17) from the
//                                     native renderer, numbered from the top left, and
//                                     console.png, the control page
//   shots.mjs <out-dir> <driver.mjs>  the control page only: runs the driver's
//                                     export default async (page, shot) => {…}
//                                     page is tests/tools.mjs openPage(); shot("name") saves name.png
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";
import { backgrounds, fixtures, frames, scenes } from "../../tests/cases.mjs";
import { draw, openPage } from "../../tests/tools.mjs";

const [out, driver] = process.argv.slice(2);
if (!out) { console.error("usage: shots.mjs <out-dir> [driver.mjs]"); process.exit(2); }
fs.mkdirSync(out, { recursive: true });
const saved = (f) => (console.log(path.resolve(out, f)), path.resolve(out, f));

if (!driver) {
  for (const [name, rows, list] of [["scenes.jpg", 6, scenes], ["backgrounds.jpg", 5, backgrounds]]) {
    execFileSync("ffmpeg", ["-v", "error", "-y", "-f", "rawvideo", "-s", "640x360", "-pix_fmt", "rgba", "-i", "-",
      "-vf", `vflip,scale=480:270,tile=4x${rows}`, "-frames:v", "1", "-q:v", "2", saved(name)], { input: Buffer.concat(draw(fixtures["built-in"].map, Object.values(frames("built-in", list)), 640).pictures) });
  }
}
const page = await openPage();
try {
  const shot = (name) => page.shot(saved(`${name}.png`));
  if (driver) await (await import(pathToFileURL(path.resolve(driver)))).default(page, shot);
  else await shot("console");
  if (page.errors.length) { console.log(`The page logged errors:\n${page.errors.join("\n")}`); process.exitCode = 1; }
} finally { page.close(); }
