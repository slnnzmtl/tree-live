// The .treelive file and the import of what 2.0 saved. Sources/project.js runs here
// without a page; the last tests hold it against the page itself.
//   fixtures/projects/blank.treelive, full.treelive   version 1, frozen: every later version must open them
//   fixtures/projects/items.treelive                  version 2, frozen: a queue with repeats and blocks of their own
//   fixtures/projects/backgrounds.treelive            version 3, frozen: optical backgrounds in the queue, in a pair and on a block
//   fixtures/projects/legacy-settings.json            written by the released 2.0 page, every value moved
//   fixtures/projects/legacy-mask.json                a made-up tree with crowns, a cutout and a periphery
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import test, { after } from "node:test";
import { ROOT, SOURCES, buildPage, openPage } from "./tools.mjs";

const P = new Function(["paths.js", "lists.js", "objects/table.js", "project.js"].map((f) => fs.readFileSync(path.join(SOURCES, f), "utf8")).join("\n") +
  ";return {newProject,upgradeProject,projectProblem,projectSettings,importLegacyMask,importLegacySettings,jpegSize}")();
const read = (f) => JSON.parse(fs.readFileSync(path.join(ROOT, "tests/fixtures/projects", f), "utf8"));
const blank1 = read("blank.treelive"), full1 = read("full.treelive"), blank = P.upgradeProject(blank1), items2 = read("items.treelive"), full = P.upgradeProject(items2), latest = read("backgrounds.treelive"), mask = read("legacy-mask.json"), settings = read("legacy-settings.json");
const clone = (x) => structuredClone(x);
// The backgrounds there were before version 3.
const FIRST = Array.from({ length: 11 }, (_, i) => i);
/** A copy with one place changed: change(full, "show.tree.span", 5). undefined takes the field out. */
function change(o, where, value) {
  const copy = clone(o), keys = where.split("."), last = keys.pop(), at = keys.reduce((x, k) => x[k], copy);
  if (value === undefined) delete at[last]; else at[last] = value;
  return JSON.parse(JSON.stringify(copy));
}
/** The settings of a file from before version 3, as they come out now: the new backgrounds with their first sliders, and “All” as a queue of the eleven of then. */
function grown(file) {
  const now = clone(file), { sets, auto } = now.back;
  sets.push(...P.projectSettings(P.newProject()).back.sets.slice(sets.length));
  for (const h of [auto, auto.man]) if (h.order === "all") Object.assign(h, { order: "set", route: FIRST });
  return now;
}
/** Every object field in a project, as paths. */
const paths = (o, at = "") => Object.entries(o ?? {}).flatMap(([k, v]) => {
  const here = at + k;
  return [...(Array.isArray(o) ? [] : [here]), ...(v && typeof v === "object" ? paths(v, here + ".") : [])];
});

const dir = buildPage();
let page;
const open = async () => (page ??= await openPage({ still: true, keepMaps: true, dir }));
after(() => page?.close());

test("a project of version 3 reads back exactly as it was written, one of version 1 with every block as long as its queue", () => {
  assert.deepEqual(P.upgradeProject(latest), latest);
  assert.deepEqual(P.importLegacySettings(P.projectSettings(latest), latest), latest);
  for (const old of [blank1, full1]) {
    const before = clone(old), now = P.upgradeProject(old), bare = clone(now);
    assert.deepEqual(old, before, "the file itself is left alone");
    for (const h of [bare.show.tree, bare.show.tree.manual, bare.show.background, bare.show.background.manual]) { assert.deepEqual(h.items, []); delete h.items; }
    const first = clone(old), { background } = first.show;
    background.sets.push(...now.show.background.sets.slice(11));
    for (const h of [background, background.manual]) if (h.order === "all") Object.assign(h, { order: "set", route: FIRST });
    assert.deepEqual(bare, { ...first, version: 3 });
    assert.deepEqual(P.upgradeProject(now), now);
  }
});

test("in a show from before the optical backgrounds, All goes on meaning the eleven of then", () => {
  const starts = P.newProject().show.background.sets.slice(11);
  assert.equal(starts.length, 6);
  const all = change(change(items2, "show.background.order", "all"), "show.background.manual.order", "bounce");
  const { background } = P.upgradeProject(all).show;
  assert.deepEqual([background.order, background.route, background.items], ["set", FIRST, []]);
  assert.deepEqual([background.manual.order, background.manual.route], ["bounce", items2.show.background.manual.route]);
  assert.deepEqual(background.sets, [...items2.show.background.sets, ...starts], "the new ones come with the sliders they start with");
  assert.deepEqual(P.upgradeProject(change(items2, "show.background.order", "contrast")).show.background.route, items2.show.background.route, "a queue is left alone");
  assert.match(P.projectProblem(change(items2, "show.background.sets", items2.show.background.sets.slice(0, 9))), /show.background.sets must be a list/);
  // The same for a settings file; one written with all seventeen keeps its All.
  const file = P.projectSettings(change(full, "show.background.order", "all"));
  assert.equal(P.importLegacySettings(file, blank).show.background.order, "all");
  file.back.sets.length = 11;
  const old = P.importLegacySettings(file, blank).show.background;
  assert.deepEqual([old.order, old.route, old.items], ["set", FIRST, []]);
  assert.deepEqual(P.newProject().show.background.order, "all");
});

test("blocks of a queue keep what they have of their own through the page's shape and back", () => {
  const s = P.projectSettings(full);
  assert.deepEqual([s.route, s.auto.own], [[3, 12, 103, 19], { 103: { len: 128, back: 6, shift: -30 }, 19: { len: 16 } }]);
  assert.deepEqual([s.back.auto.route, s.back.auto.own], [[4, 104, 1], { 104: { len: 256 } }]);
  assert.deepEqual(P.importLegacySettings(s, full), full);
});

test("a new project is valid, has no wood, and gets an id of its own", () => {
  const a = P.newProject("Oak"), b = P.newProject("Oak");
  assert.equal(P.projectProblem(a), "");
  assert.deepEqual([a.name, a.mask.groups, a.mask.root, a.photo, a.draft], ["Oak", [], null, null, null]);
  assert.notEqual(a.id, b.id);
  // The file of version 1 was as new then; only what “All” means has grown since.
  const { background } = a.show, all = { order: "all", route: Array.from({ length: 17 }, (_, i) => i) }, first = { order: "set", route: FIRST };
  for (const h of [background, background.manual]) { assert.deepEqual({ order: h.order, route: h.route }, all); Object.assign(h, first); }
  assert.deepEqual({ ...a, id: blank.id, name: blank.name }, blank);
});

test("a project without any one of its fields is refused, and the message names the field", () => {
  const all = paths(full).filter((p) => !p.endsWith(".cut"));
  assert.ok(all.length > 150, String(all.length));
  for (const p of all) {
    const problem = P.projectProblem(change(full, p));
    assert.ok(problem, `${p} may be left out`);
    if (!["format", "version"].includes(p)) assert.ok(problem.includes(p.replace(/\.(\d+)/g, "[$1]")), `${p}: ${problem}`);
  }
});

test("damaged values are refused, and the message names the place", () => {
  const long = Array(801).fill([0, 0]);
  for (const [where, ...values] of [
    ["id", "", "short", "../../etc/passwd", 12345678],
    ["name", "", "   ", "x".repeat(201), 5],
    ["output.width", 1280, "1920"],
    ["photo", "", "not base64!", "iVBORw0KGgo=", 7, `data:image/jpeg;base64,${full.photo}`],
    ["mask.zoom", 0, 5, "1", null],
    ["mask.root", [1], [1, 2, 3], ["1", 2], false],
    ["mask.width", [1, 1], [1, 1, 1, 1], [1, 1, -1]],
    ["mask.on", [1, 1, 1], [true, true]],
    ["mask.groups", null, {}, Array(151).fill(full.mask.groups[0])],
    ["mask.groups.0.g", 3, -1, "0"],
    ["mask.groups.0.poly", 1],
    ["mask.groups.0.p", [[0, 0], [1, 1]], [[0, 0, 1], [1, 1, 1], [2, 2, 2]], long],
    ["mask.groups.1.p", [[0, 0, 1]], [[0, 0], [1, 1]], [[0, 0, -1], [1, 1, 1]], [[0, 0, 1], [1e6, 1, 1]]],
    ["draft.mask.dx", 1e5],
    ["draft.circles.count", 7],
    ["draft.circles", null],
    ["circles.count", 7, 1.5, -1],
    ["circles.manual", Array(4).fill(null), Array(6).fill([1, 2, 3])],
    ["circles.manual.0", [1, 2, 3, 100], [1, 2, 600, 100]],
    ["show.scene", 24, -1, 1.5],
    ["show.sliders.tempo", 0, 261, "128"],
    ["show.tree.route", Array(65).fill(1), [24], [0.5], "all"],
    ["show.tree.items", [{ at: 9, span: null, background: null, shift: null }], [{ at: 0, span: 24, background: null, shift: null }], [{ at: 0, span: null, background: 17, shift: null }], [{ at: 0, span: null, background: null, shift: 200 }], [0, 0].map((at) => ({ at, span: 8, background: null, shift: null })), "all"],
    ["show.tree.order", "toString", "manual"],
    ["show.tree.motion", "sound"],
    ["show.tree.span", 0, 5, "64"],
    ["show.tree.profile", 18, -2],
    ["show.background.mode", 17],
    ["show.background.pairs", Array(23).fill(0), Array(24).fill(17)],
    ["show.background.shifts", Array(24).fill(181)],
    ["show.background.sets.2.gap", 121],
    ["show.background.fade", 3],
    ["show.accents.layer", "", "all"],
    ["show.parts.tree", 1],
  ]) for (const value of values) {
    const problem = P.projectProblem(change(full, where, value));
    assert.ok(problem.includes(where.replace(/\.(\d+)/g, "[$1]")), `${where} = ${JSON.stringify(value)?.slice(0, 60)}: ${problem || "accepted"}`);
  }
  for (const other of [null, [], "x", {}, mask, settings, { ...full, format: "other" }]) assert.equal(P.projectProblem(other), "This is not a Tree Live project.");
});

test("a photo larger than the output is refused", () => {
  const bytes = Buffer.from(full.photo, "base64"), at = bytes.findIndex((b, i) => b === 0xff && [0xc0, 0xc2].includes(bytes[i + 1]));
  assert.deepEqual(P.jpegSize(full.photo), [64, 36]);
  bytes.writeUInt16BE(1921, at + 7);
  assert.match(P.projectProblem({ ...full, photo: bytes.toString("base64") }), /photo must be null or a JPEG/);
  bytes.writeUInt16BE(1920, at + 7);
  assert.equal(P.projectProblem({ ...full, photo: bytes.toString("base64") }), "");
  // Cut off anywhere before its size, it is refused and the reading ends.
  for (let n = 0; n < at + 9; n++) assert.equal(P.jpegSize(bytes.subarray(0, n).toString("base64")), null);
});

test("a photo of more than 9 MB is refused, and the message gives that limit", () => {
  const padded = (bytes) => { const b = Buffer.alloc(bytes); Buffer.from(full.photo, "base64").copy(b); return { ...full, photo: b.toString("base64") }; };
  assert.equal(P.projectProblem(padded(9_000_000)), "");
  assert.match(P.projectProblem(padded(9_000_003)), /photo must be .* 9 MB/);
});

test("a mask file beyond the limits of a project is refused as a mask file", () => {
  assert.throws(() => P.importLegacyMask({ ...mask, dx: 8999.5, edge: [2, -1, 10, 14] }, blank), /^Error: This mask file is damaged: mask\.edge\[1\] must be/);
  assert.throws(() => P.importLegacySettings(change(settings, "orbs.manual.0", [1e5, 0, 50, 50]), blank), /^Error: This settings file is damaged: circles\.manual/);
});

test("a mask with endless lines is refused before anything has to draw it", () => {
  const far = (n) => Array.from({ length: n }, (_, i) => [i % 2 ? 9000 : -9000, i % 3 ? 9000 : -9000]);
  const contour = (p) => ({ n: "", g: 0, poly: true, p });
  const long = (n) => change(full, "mask.groups", [contour(far(n))]);
  assert.match(P.projectProblem(long(799)), /mask must hold lines of at most 500000 units/);
  assert.match(P.projectProblem({ ...full, draft: { mask: long(799).mask, circles: { count: 0, size: 100, manual: full.circles.manual } } }), /draft\.mask must hold lines/);
  assert.equal(P.projectProblem(long(15)), "");
  // A wide radius makes long outlines too.
  const wide = Array.from({ length: 700 }, (_, i) => [i % 20, i % 7, 9000]);
  assert.match(P.projectProblem(change(full, "mask.groups", [{ n: "", g: 1, poly: false, p: wide }])), /mask must hold lines/);
  // An old mask file is refused before its crowns are measured.
  assert.throws(() => P.importLegacyMask({ ...mask, groups: [{ ...contour(far(799)), g: 2 }] }, blank), /not a Tree Live mask file/);
  assert.throws(() => P.importLegacyMask({ ...mask, width: [1e9, 1, 1, 1], groups: [{ n: "", g: 0, poly: false, p: [[0, 0, 9], [9, 9, 9]] }] }, blank), /not a Tree Live mask file/);
});

test("a project from a newer version is refused in its own words", () => {
  assert.match(P.projectProblem({ ...full, version: 5, show: "something new" }), /newer version of Tree Live/);
  for (const version of [undefined, 0, 1.5, "1"]) assert.match(P.projectProblem({ ...full, version }), /version must be/);
});

test("unknown fields are left out, and a strobe that is on cannot get in", () => {
  const more = clone(full);
  more.extra = 1;
  more.mask.groups[0].colour = "red";
  more.show.accents.strobe = true;
  assert.deepEqual(P.upgradeProject(more), full);
  assert.equal(P.projectSettings(more).fx.strobe, false);
});

test("PROJECT-FORMAT.md names every field, and its example is a valid project", () => {
  const doc = fs.readFileSync(path.join(ROOT, "PROJECT-FORMAT.md"), "utf8");
  for (const name of new Set(paths(full).map((p) => p.split(".").pop()))) assert.ok(doc.includes("`" + name + "`"), name);
  assert.equal(P.projectProblem(JSON.parse(/```json\n([\s\S]*?)```/.exec(doc)[1])), "");
});

test("a 2.0 settings file comes back from a project with nothing lost", () => {
  const before = clone(blank), file = clone(settings);
  const project = P.importLegacySettings(file, before);
  assert.deepEqual(P.projectSettings(project), grown(settings));
  assert.equal(P.projectProblem(project), "");
  assert.deepEqual([before, file], [blank, settings], "the import changed what it was given");
  assert.deepEqual([project.id, project.name, project.mask], [blank.id, blank.name, blank.mask]);
});

test("a missing or damaged block of a settings file leaves that part of the project alone", () => {
  const mine = P.importLegacySettings(settings, blank);
  for (const [block, bad, part] of [
    ["back", { ...settings.back, mode: 99 }, (p) => p.show.background],
    ["fx", { ...settings.fx, rate: "3" }, (p) => p.show.accents],
    ["parts", { tree: 1 }, (p) => p.show.parts],
    ["orbs", { ...settings.orbs, count: 9 }, (p) => p.circles],
  ]) for (const value of [undefined, null, bad]) {
    const from = P.importLegacySettings(change(settings, block, value), blank);
    assert.deepEqual(part(from), part(blank), block);
    assert.deepEqual(from.show.tree, mine.show.tree, block);
  }
  assert.equal(P.importLegacySettings(change(settings, "vignette"), blank).show.sliders.vignette, 40);
  for (const bad of [null, {}, mask, full, change(settings, "scene", 24), change(settings, "values.tempo", "fast"), change(settings, "route", [1, 1])])
    assert.throws(() => P.importLegacySettings(bad, blank), /not a Tree Live settings file/);
});

test("settings from before the two lanes, the colour shifts and the six circles come in", () => {
  const old = clone(settings);
  delete old.auto;
  Object.assign(old.values, { auto: "0", motion: "light" });
  const { seq, mod, memo, shifts, ...auto } = old.back.auto;
  old.back.auto = { ...auto, armed: true, link: "manual" };
  old.back.sets = old.back.sets.slice(0, 10).map((s) => s.slice(0, 6));
  old.fx.layer = "tree";
  old.orbs = { count: 2, size: 100, manual: [[900, 200, 80], null, null, null] };
  const base = change(blank, "circles.manual.1", [1500, 500, 90, 90]);
  const { show, circles } = P.importLegacySettings(old, base);
  assert.deepEqual([show.tree.seq, show.tree.mod, show.tree.span, show.tree.motion], [false, true, 64, "breath"]);
  assert.deepEqual([show.background.seq, show.background.mod, show.background.link], [false, true, "queue"]);
  assert.deepEqual(show.background.shifts, Array(24).fill(0));
  assert.deepEqual([show.background.sets.length, show.background.sets[0].fly], [17, 100]);
  assert.equal(show.accents.layer, "to");
  assert.deepEqual(circles, { count: 4, size: 100, move: 40, shade: 0, manual: [null, [1500, 500, 90, 90], [900, 200, 80, 80], null, null, null] });
});

test("an old mask comes in without its periphery, and its crowns become the first two circles", () => {
  const before = clone(blank), file = clone(mask), project = P.importLegacyMask(file, before);
  assert.deepEqual([before, file], [blank, mask], "the import changed what it was given");
  assert.deepEqual(project.mask.groups.map((s) => [s.n, s.g]), [["Trunk", 0], ["Left", 1], ["Right", 1], ["Top", 1], ["Cutout 1", 2]]);
  assert.deepEqual(project.mask.groups[1].p, mask.groups[1].p);
  assert.deepEqual([project.mask.width, project.mask.edge, project.mask.on, project.mask.root], [[1.1, 0.8, 1.2], [2, 1.5, 8], [true, true, false], null]);
  assert.deepEqual([project.mask.dx, project.mask.dy, project.mask.zoom], [12, -7, 1.05]);
  assert.ok(project.circles.manual[0] && project.circles.manual[1]);
  assert.deepEqual([project.circles.count, project.circles.manual.slice(2)], [5, [null, null, null, null]]);
  assert.deepEqual(project.show, blank.show);
  assert.throws(() => P.importLegacyMask(settings, blank), /not a Tree Live mask file/);
});

test("a mask of three zones, without names, or of nothing but crowns comes in too", () => {
  const three = change(mask, "groups", mask.groups.filter((s) => s.g < 3).map(({ n, ...s }) => s));
  for (const k of ["on", "width", "edge"]) three[k].length = 3;
  assert.deepEqual(P.importLegacyMask(three, blank).mask.groups.map((s) => s.n), [1, 2, 3, 4, 5].map((i) => `Contour ${i}`));
  const crowns = P.importLegacyMask(change(mask, "groups", mask.groups.filter((s) => s.slot === 0)), { ...blank, circles: { ...blank.circles, count: 0 } });
  assert.deepEqual([crowns.mask.groups, crowns.circles.count, crowns.circles.manual[1]], [[], 1, null]);
});

test("every control of the page has the range and the choices a project is checked against", async () => {
  await open();
  const { lists, controls } = await page.eval(`(()=>{
    const sorted=l=>[...l].sort(),range=(id,r)=>[id,r],lists={},controls={};
    for(const [id,r] of [...Object.entries(ranges),...backIds.map((id,i)=>[id,backRanges[i]]),['vignette',[0,100]],['backDepth',[0,100]],['strobeDuty',[5,90]],['strobeDark',[0,100]],['orbSize',[50,150]],['orbMove',[0,100]],['orbShade',[0,100]]]){lists[id]=r;controls[id]=[+$(id).min,+$(id).max]}
    const c={...choices,sqLink:[...backChoices.link,'manual'],sqAuto:choices.auto,sqOrder:choices.order,sqSpan:backChoices.span,backMotion:backChoices.motion,backPeriod:backChoices.period,backFade:backChoices.fade,fxEntry:fxChoices.entry,strobeRate:fxChoices.rate,strobeColor:fxChoices.color};
    delete c.auto;delete c.order;for(const id in c){lists[id]=sorted(c[id]);controls[id]=sorted([...$(id).options].map(o=>o.value))}
    return {lists,controls}})()`);
  assert.deepEqual(controls, lists);
});

test("a new project holds the show the page starts with", async () => {
  const fresh = await openPage({ still: true, keepMaps: true, dir });
  try {
    const start = await fresh.eval("config()");
    const mine = P.newProject();
    assert.deepEqual(P.importLegacySettings(start, blank).show, mine.show);
    assert.equal(start.orbs.count, mine.circles.count);
    assert.equal(await fresh.eval("bassHit"), blank.show.tree.bassImpulse);
  } finally { fresh.close(); }
});

test("the page shows a project's settings exactly as the project has them", async () => {
  await open();
  await page.eval(`applyConfig(${JSON.stringify(P.projectSettings(full))})`);
  const { show, circles } = P.importLegacySettings(await page.eval("config()"), blank);
  assert.deepEqual({ show, circles }, { show: { ...full.show, tree: { ...full.show.tree, bassImpulse: false } }, circles: full.circles });
});

test("what the 2.0 page saved opens as the project Tripfoundation, looking as it did in 2.0", async () => {
  // Written by the released 2.0 page: its storage, and what it showed at the next start.
  for (const { name, storage, config, mask: shown, bassHit } of read("saved-by-2.0.json")) {
    const now = await openPage({ still: true, keepMaps: true, dir, storage });
    try {
      const got = await now.eval("({config:config(),mask:projectMask(m),bassHit,name:proj.name,photo:photoAt,left:Object.fromEntries(Object.entries(localStorage))})");
      // The names of the sample's own contours are English since 2.1.
      // Without its own mark, 2.0 also moved a cutout on the right down with the crown; that was a fault.
      const cutoutMoved = config.orbs.manual[1] && !storage["treelive2.nudge.crownB2"];
      const bare = (groups) => groups.filter((s) => s.g < 2 || !cutoutMoved).map(({ n, slot, cut, ...s }) => s);
      assert.deepEqual(got.config, storage["treelive2.back"] ? grown(config) : { ...config, back: P.projectSettings(P.newProject()).back }, name);
      assert.deepEqual(bare(got.mask.groups), bare(shown.groups), name);
      assert.deepEqual([got.mask.dx, got.mask.dy, got.mask.zoom, got.mask.width, got.mask.edge, got.mask.on], [shown.dx, shown.dy, shown.zoom, shown.width.slice(0, 3), shown.edge.slice(0, 3), shown.on.slice(0, 3)], name);
      assert.deepEqual([got.bassHit, got.name, got.photo], [bassHit, "Tripfoundation", "sample"], name);
      for (const k in storage) assert.equal(got.left[k], storage[k], `${name}: ${k} of 2.0 was changed`);
      assert.deepEqual(now.errors, []);
    } finally { now.close(); }
  }
});

test("banks of scenes are kept, a show without them has no field, and a damaged one is named", () => {
  const banks = [{ name: "Warm-up", scenes: [0, 7] }, { name: "Peak", scenes: [] }];
  assert.deepEqual(P.upgradeProject(change(full, "show.banks", banks)).show.banks, banks);
  assert.equal("banks" in P.upgradeProject(change(full, "show.banks", [])).show, false);
  assert.equal("banks" in P.upgradeProject(full).show, false);
  for (const [bad, where] of [[7, "show.banks"], [[{ name: "", scenes: [] }], "show.banks[0].name"], [[{ name: "A", scenes: [24] }], "show.banks[0].scenes[0]"], [[{ name: "A", scenes: [1, 1] }], "show.banks[0].scenes"], [Array(9).fill(banks[0]), "show.banks"]])
    assert.ok(P.projectProblem(change(full, "show.banks", bad)).includes(where), where);
});
