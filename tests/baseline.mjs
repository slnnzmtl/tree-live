// The approved pictures: tests/baseline/<fixture>/<case>.png, and manifest.json
// with the hashes and the GPU that drew them.
import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { ROOT, atlas, draw } from "./tools.mjs";
import { fixtures, frames } from "./cases.mjs";
import { decodePng, encodePng } from "./png.mjs";

export const WIDTH = 480, HEIGHT = 270;
export const DIR = path.join(ROOT, "tests/baseline");
export const OUT = path.join(ROOT, "tests/out");
const MANIFEST = path.join(DIR, "manifest.json");
export const sha = (b) => crypto.createHash("sha256").update(b).digest("hex");
export const manifest = () => JSON.parse(fs.readFileSync(MANIFEST, "utf8"));
export const save = (m) => fs.writeFileSync(MANIFEST, JSON.stringify(m, null, 1) + "\n");
export const pngFile = (name) => path.join(DIR, `${name}.png`);

// On the GPU and driver of the baseline every pixel must be the same. Another
// GPU rounds differently, so there a picture may differ by this much. These
// numbers are a first guess: no second machine has run the tests yet.
export const TOLERANCE = { level: 8, share: 0.995, mean: 1 };

/** Bottom-up RGBA from the renderer to top-down RGB. */
function rgb(rgba) {
  const out = Buffer.alloc(WIDTH * HEIGHT * 3);
  for (let y = 0, o = 0; y < HEIGHT; y++) for (let x = 0, i = (HEIGHT - 1 - y) * WIDTH * 4; x < WIDTH; x++, i += 4) { out[o++] = rgba[i]; out[o++] = rgba[i + 1]; out[o++] = rgba[i + 2]; }
  return out;
}

const drawn = new Map();
/** Draw a fixture once: { gpu, pictures: { case: RGB } }. */
export function pictures(fixture) {
  if (!drawn.has(fixture)) {
    const f = frames(fixture), r = draw(fixtures[fixture].map, Object.values(f), WIDTH);
    drawn.set(fixture, { gpu: r.gpu, pictures: Object.fromEntries(Object.keys(f).map((n, i) => [n, rgb(r.pictures[i])])) });
  }
  return drawn.get(fixture);
}
export const atlasHash = (fixture) => sha(atlas(fixtures[fixture].map).buf);

/** How far two RGB pictures are apart, and whether the tolerance allows it. */
export function difference(a, b) {
  let within = 0, sum = 0, most = 0;
  for (let i = 0; i < a.length; i += 3) {
    const d = [0, 1, 2].map((k) => Math.abs(a[i + k] - b[i + k])), top = Math.max(...d);
    sum += d[0] + d[1] + d[2]; most = Math.max(most, top); if (top <= TOLERANCE.level) within++;
  }
  const share = within / (a.length / 3), mean = sum / a.length;
  return { share, mean, most, ok: share >= TOLERANCE.share && mean < TOLERANCE.mean };
}

/** Compare one picture with its baseline. Returns "" or what is wrong, and puts it in the report unless told not to. */
export function compare(name, picture, gpu, saved = manifest(), show = true) {
  if (!saved.frames[name]) return `${name} has no baseline. Look at the picture, then: node tests/update.mjs "${name}"`;
  if (sha(picture) === saved.frames[name]) return "";
  const { rgb: before } = decodePng(fs.readFileSync(pngFile(name))), d = difference(before, picture), same = gpu === saved.gpu;
  if (d.ok && !same) return "";
  if (show) report(name, before, picture);
  return `${name} changed${d.ok ? ", within rounding only" : ""}: ${((1 - d.share) * 100).toFixed(2)}% of pixels differ by more than ${TOLERANCE.level}, the most by ${d.most}, ${d.mean.toFixed(2)} on average` +
    `${same ? "" : ` (baseline from ${saved.gpu}, drawn on ${gpu})`}. See tests/out/report.html. If it was meant: node tests/update.mjs "${name}"`;
}

/** Before, now and difference (x 8) side by side; the page shows every failure of the run. */
function report(name, before, now) {
  const diff = Buffer.from(now.map((v, i) => Math.min(255, Math.abs(v - before[i]) * 8)));
  for (const [kind, data] of Object.entries({ before, now, diff })) {
    const file = path.join(OUT, `${name}.${kind}.png`);
    fs.mkdirSync(path.dirname(file), { recursive: true });
    fs.writeFileSync(file, encodePng(data, WIDTH, HEIGHT));
  }
  const failed = fs.readdirSync(OUT, { recursive: true }).filter((f) => f.endsWith(".now.png")).map((f) => f.slice(0, -8)).sort();
  fs.writeFileSync(path.join(OUT, "report.html"), `<!DOCTYPE html><meta charset="utf-8"><title>Changed pictures</title><style>body{background:#111;color:#ddd;font:14px system-ui}img{width:32%}</style><h1>Before, now, difference x 8</h1>${failed.map((f) => `<h2>${f}</h2>${["before", "now", "diff"].map((k) => `<img src="${f}.${k}.png">`).join(" ")}`).join("")}`);
}
