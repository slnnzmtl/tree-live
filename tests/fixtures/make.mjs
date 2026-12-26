// Three made-up trees, for what one real tree cannot show: animation that runs
// from the root to the tips on short and long paths. Written in output pixels
// and stored in the mask's own coordinates.
//   node tests/fixtures/make.mjs [out-dir]
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const r1 = (v) => Math.round(v * 10) / 10;
const at = ([x, y, r]) => [r1((x - 960) / 0.9375 + 1024), r1((y - 540) / 0.9375 + 640), ...(r === undefined ? [] : [r1(r / 0.9375)])];
const trunk = (...p) => ({ g: 0, n: "Trunk", poly: true, p: p.map(at) });
const branch = (n, ...p) => ({ g: 1, n, poly: false, p: p.map(at) });
const mask = (...groups) => ({ version: 1, groups, width: [1, 1, 1, 1], edge: [2, 1, 10, 14], on: [true, true, true, true], dx: 0, dy: 0, zoom: 1 });

export const trees = {
  // Every tip within about 400 px of the root.
  short: mask(
    trunk([915, 1000], [1005, 1000], [990, 900], [985, 800], [935, 800], [930, 900]),
    branch("Left", [950, 830, 20], [890, 770, 15], [830, 740, 9], [790, 700, 5]),
    branch("Right", [970, 830, 20], [1030, 760, 15], [1090, 735, 9], [1140, 690, 5]),
    branch("Top", [960, 820, 22], [955, 740, 16], [970, 670, 10], [960, 610, 5]),
  ),
  // One limb that crosses the frame and comes back: over 3000 px to its tip.
  long: mask(
    trunk([180, 1040], [290, 1040], [270, 940], [265, 840], [205, 840], [200, 940]),
    branch("Limb", [235, 870, 28], [300, 760, 27], [600, 720, 25], [1000, 740, 23], [1400, 710, 21], [1690, 620, 19], [1720, 480, 17], [1560, 390, 15], [1200, 400, 13], [800, 380, 11], [420, 400, 9], [240, 300, 8], [300, 170, 7], [640, 130, 5]),
    branch("Low twig", [600, 720, 12], [700, 830, 9], [830, 880, 5]),
    branch("High twig", [1200, 400, 9], [1290, 260, 7], [1410, 180, 4]),
  ),
  // A fork, two limbs that cross without meeting in the real tree, and one
  // piece of wood that touches nothing.
  forked: mask(
    trunk([900, 1050], [1020, 1050], [1000, 930], [1000, 800], [920, 800], [920, 930]),
    branch("Fork left", [945, 830, 30], [860, 690, 26], [700, 560, 20], [500, 470, 14], [330, 330, 6]),
    branch("Fork right", [975, 830, 30], [1060, 690, 26], [1230, 570, 20], [1430, 470, 14], [1600, 320, 6]),
    branch("Crossing, from the left", [860, 690, 16], [930, 520, 14], [1060, 360, 11], [1200, 200, 5]),
    branch("Crossing, from the right", [1060, 690, 16], [1010, 520, 14], [880, 350, 11], [740, 190, 5]),
    branch("Loose piece", [1480, 760, 12], [1600, 720, 13], [1740, 740, 8]),
  ),
};
export const text = (tree) => JSON.stringify(tree, null, 1).replace(/\[\s+([-\d.]+),\s+([-\d.]+)(?:,\s+([-\d.]+))?(?:,\s+([-\d.]+))?\s+\]/g, (_, ...v) => `[${v.slice(0, 4).filter((x) => x !== undefined).join(",")}]`) + "\n";

const here = fileURLToPath(import.meta.url);
if (process.argv[1] && path.resolve(process.argv[1]) === here)
  for (const [name, tree] of Object.entries(trees)) fs.writeFileSync(path.join(process.argv[2] || path.dirname(here), `${name}.json`), text(tree));
