// The frames the picture tests draw, by the names in Sources/frame.json.
import fs from "node:fs";
import path from "node:path";
import { ROOT, SOURCES, atlas } from "./tools.mjs";

/** { uniform: [its four fields] }, as frame.json names them. */
export const layout = Object.fromEntries(JSON.parse(fs.readFileSync(path.join(SOURCES, "frame.json"), "utf8")).uniforms.map((u) => [u.name, Object.keys(u.fields)]));
const uniforms = Object.fromEntries(Object.entries(layout).map(([u, fields]) => [u, fields.map((f) => `${u}.${f}`)]));
const slots = Object.values(uniforms).flat();

/** A frame as float32, from { "knobs.gain": 1, … }. Numbers not named are 0. */
export function pack(values) {
  const v = new Float32Array(slots.length);
  for (const [k, x] of Object.entries(values)) {
    const i = slots.indexOf(k);
    if (i < 0) throw new Error(`No ${k} in frame.json`);
    v[i] = x;
  }
  return v;
}
/** The same frame back as { name: number }. */
export const unpack = (v) => Object.fromEntries(slots.map((k, i) => [k, v[i]]));

const put = (uniform, ...v) => Object.fromEntries(v.map((x, i) => [uniforms[uniform][i], x]));
const file = (f) => ({ map: JSON.parse(fs.readFileSync(path.join(ROOT, f), "utf8")), file: f });

/** The masks. circles: false marks a made-up tree: no circles and no strike points of its own. */
export const fixtures = {
  "built-in": file("Sources/geometry.json"),
  exported: file("Mask-Export-1920x1080/TreeLive-mask.json"),
  short: { ...file("tests/fixtures/short.json"), circles: false },
  long: { ...file("tests/fixtures/long.json"), circles: false },
  forked: { ...file("tests/fixtures/forked.json"), circles: false },
};

// The frame the 2.0 harness drew, kept number for number. Its strike points are fixed: the
// real ones come from strikePoints() in fx.js, which needs the page.
const base = {
  ...put("knobs", 1.17, 0, 0.53), ...put("audio", 0.35, 0.24, 0.22), ...put("clockData", 9.18, 9.29, 0.74), "show.master": 1,
  "fx.floor": 1, ...put("fly", 7.3, 7.3), "parts.tree": 1, "parts.circles": 1,
  ...put("tgA", 449, 469, 1323, 213), ...put("tgB", 838, 443, 1550, 705), ...put("tgC", 172, 188, 639, 354), ...put("tgD", 278, 277, 1407, 874),
};
// Where 2.0 found the two crowns of the built-in mask; Mask-Export has the same ones.
const CROWNS = [[278.21696882551635, 374.7943240303043, 177.94906166403453, 166.58272422400935], [1406.7642974853516, 946.9244531977147, 220.960810546875, 125.7202080989407]];
const circles = (zones) => ({
  ...put("zoneA", ...zones[0]), ...put("zoneB", ...zones[1]),
  ...put("zoneC", 1560, 150, 108, 108), ...put("zoneD", 330, 820, 126, 126), ...put("zoneE", 900, 930, 81, 81),
});
const back = (id, over = {}) => ({ ...put("backA", id, 0.8, 7.3), ...put("backB", 1, 0.6, 36), ...put("backC", 0.33, 0.93, 0.82, 0.18), ...over });
const two = (n) => String(n).padStart(2, "0");
const all = (n, make) => Array.from({ length: n }, (_, i) => make(i));

/** Every scene and every background once, as the 2.0 harness drew them. */
export const scenes = all(24, (i) => [`scene-${two(i + 1)}`, { "show.scene": i }]);
export const backgrounds = all(17, (i) => [`background-${two(i + 1)}`, back(i + 1, i === 10 ? { "backA.gain": 1, "backA.time": 2.96 } : {})]);

// Turned by 45 degrees with the flight on, and one background fading into another.
const turned = all(17, (i) => [`background-${two(i + 1)}-turned`, back(i + 1, { "backD.angle": 0.125, "fly.currentOn": 1, ...(i === 10 ? { "backA.gain": 1, "backA.time": 2.96 } : {}) })]);
const change = [[1, 4, 20], [8, 2, 50], [5, 11, 80], [12, 2, 50], [3, 17, 20], [14, 15, 50]].map(([to, from, p]) => [`background-change-${two(from)}-${two(to)}-${p}`, back(to, { "backD.previous": from, "backD.mix": 1 - p / 100, "clk.back": 2.5, "fly.previous": 3.1 })]);

// A second moment, on a strong bass hit.
const loud = { ...put("audio", 0.95, 0.6, 0.5), ...put("clockData", 61.7, 40.04, 0.31) };
const bass = all(24, (i) => [`scene-${two(i + 1)}-bass`, { ...loud, "show.scene": i }]);

// Bolts are dark most of the time and land on branch tips. These moments show
// one, with the tips and path lengths the page finds on the built-in tree. The
// made-up trees leave them out (third item), and the scene then lights all wood.
const tips = {
  ...put("tgA", 171.9, 188, 1323.4, 212.8), ...put("tgB", 1615.6, 294.3, 638.6, 353.8), ...put("tgC", 951.7, 399.3, 638.6, 353.8), ...put("tgD", 278, 264, 1407, 863),
  ...put("drift2", 1663.9, 884.4, 1038.8, 630.1), "parts.tip5": 437.1, "parts.tip6": 630.1,
};
const bolts = [
  ["lightning-leader", { "show.scene": 23, "clockData.time": 61.55 }, tips],
  ["lightning-strike", { "show.scene": 23, "clockData.time": 61.8 }, tips],
  ["storm-strike", back(11, { "backA.gain": 1, "backA.time": 1.3, "backB.gap": 0 }), tips],
];

// From Kundalini to Acid 303.
const entry = ["fade", "fill", "grow", "flash"].flatMap((name, mode) => [15, 50, 85].map((p) => [`entry-${name}-${p}`, { "show.scene": 6, "knobs.previous": 3, "fx.entry": mode, "show.mix": 1 - p / 100 }]));
const impulse = [20, 50, 80].map((p) => [`impulse-${p}`, { "clockData.drop": 1 - p / 100 }]);
const strobe = [
  ["strobe-tree-white-lit", { ...put("fx", 0, 1, 1, 0), "audio.strobe": 1 }],
  ["strobe-circles-scene-colour-lit", { ...put("fx", 0, 1, 2, 0), "audio.strobe": 4 }],
  ["strobe-background-dark", { ...put("fx", 0, 0, 1, 0.2), "audio.strobe": 2 }],
  ["strobe-all-picture-dark", { ...put("fx", 0, 0, 0, 0.1), "audio.strobe": 7 }],
].map(([n, v]) => [n, { ...back(2), "show.scene": 3, ...v }]);

// Everything on, so that whatever escapes the switch shows.
const full = { ...back(2), ...put("fx", 0, 1, 1, 0), "audio.strobe": 7, "clockData.drop": 0.5, "backD.previous": 11, "backD.mix": 0.5 };
/** Blackout during every scene and every background, with the flash and without it: the flash covers the picture, which could hide a leak. */
export const blackouts = [["flash", {}], ["plain", put("fx", 0, 0, 0, 1)]].flatMap(([name, fx]) => all(24, (i) => [`blackout-${two(i + 1)}-${name}`, { ...full, ...fx, "show.scene": i, "backA.id": (i % 17) + 1, "show.master": 0 }]));
const switches = [["white-mask", { ...full, "show.white": 1 }], ["outline", { ...full, "show.white": 2 }]];

const everything = [...scenes, ...bass, ...backgrounds, ...turned, ...change, ...switches, ...bolts, ...entry, ...impulse, ...strobe];
// Scenes and moments that use the distance from the root.
const distance = ["scene-01", "scene-03", "scene-13", "scene-20", "lightning-strike", "entry-grow-50", "impulse-50"];

/** { name: frame } for a fixture; pick chooses the cases, all of them by default. */
export function frames(fixture, list) {
  const f = fixtures[fixture], zones = f.circles === false ? {} : circles(CROWNS);
  list ??= fixture === "built-in" ? everything : everything.filter(([n]) => distance.includes(n));
  return Object.fromEntries(list.map(([n, v, real]) => [n, pack({ ...base, "clk.reach": atlas(f.map).reach, ...zones, ...v, ...(f.circles === false ? {} : real) })]));
}
