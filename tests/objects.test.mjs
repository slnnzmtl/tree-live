// Who lights, moves and sits on which part of a palm project: read, resolved and suggested, on a made-up grove.
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import test from "node:test";
import { groveMask, groveTable } from "./grove.mjs";
import { SOURCES } from "./tools.mjs";

const O = new Function(["paths.js", "lists.js", "objects/table.js", "palm/grove.js", "project.js"].map((f) => fs.readFileSync(path.join(SOURCES, f), "utf8")).join("\n") +
  ";return {canopy0,canopyShow0,resolveObjects,suggestObjects,canopyWith,ownWith,canopyCharacters,grove,newProject,upgradeProject,projectProblem,compatibleCopy}")();
const mask = groveMask(), g = O.grove(mask, groveTable(mask), 0);
const table = (over = {}) => { const t = groveTable(mask); for (const [id, more] of Object.entries(over)) { const p = t.palms.find((p) => p.id === id); if (p) p.canopy = { ...O.canopy0(), ...more }; else Object.assign(t.surfaces.find((r) => r.contour === id), more); } return t; };
const project = (t, canopy) => { const p = { ...O.newProject("Grove"), mask, player: t }; if (canopy) p.show.canopy = { ...O.canopyShow0(), ...canopy }; return p; };

test("a table without bindings: every part has the light and the creature of its own palm, and there is no creature", () => {
  const t = table(), r = O.resolveObjects(mask, t, g), own = t.surfaces.map((s) => g.ids.indexOf(s.palm));
  assert.deepEqual([r.light, r.creature, r.faults], [own, own, []]);
  assert.deepEqual(r.objects.map((o) => o.anchor), t.palms.map(() => null));
  // The far trunk is off: it gives no light, so its place says nothing.
  assert.deepEqual(r.objects.filter((o) => o.id !== "f").map((o) => o.zone), [0, 2, 0, 2, 1]);
});

test("a palm takes the light of the one it follows, a part that of another, and the creature is apart from both", () => {
  const t = table({ w: { follow: "wc" }, "West · leaf 1": { light: "ec" }, "West · leaf 2": { creature: "h" }, "East · leaf 1": { light: "w" } }), r = O.resolveObjects(mask, t, g);
  const at = (l, n) => g.ids[l[t.surfaces.findIndex((s) => s.contour === n)]];
  assert.deepEqual([at(r.light, "West trunk"), at(r.light, "West · leaf 1"), at(r.light, "West · leaf 2"), at(r.light, "East · leaf 1")], ["wc", "ec", "wc", "wc"], "the light of a follower is that of whom it follows");
  assert.deepEqual([at(r.creature, "West · leaf 1"), at(r.creature, "West · leaf 2")], ["ec", "h"]);
  assert.deepEqual(r.objects[0].centre, r.objects[3].centre, "and so is the middle of its effect");
  assert.deepEqual(r.faults, []);
});

test("what cannot be resolved is named, and nothing else takes its place", () => {
  const t = table({ w: { follow: "wc" }, e: { follow: "w" }, h: { rig: "watcher" }, wc: { rig: "spirit", offset: [2000, 0] }, ec: { rig: "watcher", centre: "gone" }, "West · leaf 1": { light: "gone" } });
  const r = O.resolveObjects(mask, t, g);
  assert.deepEqual(r.faults.map((f) => f.id).sort(), ["e", "ec", "h", "s4", "wc"]);
  assert.deepEqual(r.objects.map((o) => o.anchor && o.id), [null, null, null, null, "ec", null]);
  assert.equal(g.ids[r.light[t.surfaces.findIndex((s) => s.contour === "West · leaf 1")]], "wc");
});

test("a suggestion seats the crowns, gives the trunks to the nearest one, and leaves the table alone", () => {
  const t = groveTable(mask), before = structuredClone(t), s = O.suggestObjects(mask, t, g), of = (id) => s.palms.find((p) => p.id === id).canopy;
  assert.deepEqual(t, before);
  assert.deepEqual([of("wc").rig, of("ec").rig, of("h").rig, of("w").rig], ["watcher", "watcher", "none", "none"]);
  assert.deepEqual([of("w").follow, of("e").follow, of("h").follow], ["wc", "ec", null]);
  const r = O.resolveObjects(mask, s, g);
  assert.deepEqual(r.faults, []);
  assert.deepEqual(r.objects.filter((o) => o.anchor).map((o) => o.id), ["wc", "ec"]);
  assert.deepEqual(O.upgradeProject(project(s)).player, s, "it can be saved");
});

test("version 4 only with bindings, 3 with settings of the show, and a damaged binding is named", () => {
  assert.equal(O.upgradeProject(project(table())).version, 3);
  const shown = O.upgradeProject(project(table(), { effect: 7, mode: "chase" }));
  assert.deepEqual([shown.version, shown.show.canopy.effect], [3, 7]);
  assert.equal(O.upgradeProject(project(table(), {})).show.canopy, undefined);
  const four = O.upgradeProject(project(table({ wc: { rig: "watcher" } }), { effect: 7 }));
  assert.equal(four.version, 4);
  assert.deepEqual(O.upgradeProject(four), four);
  assert.equal(O.upgradeProject({ ...project(table()), draft: { mask, circles: { count: 0, size: 100, manual: new Array(6).fill(null) }, player: table({ "West · leaf 1": { ribs: "own" } }) } }).version, 4);
  const copy = O.compatibleCopy(four);
  assert.deepEqual([copy.project.version, copy.left.length, O.projectProblem(copy.project), four.player.palms[3].canopy.rig], [3, 2, "", "watcher"]);
  assert.match(O.projectProblem(project(table({ wc: { rig: "dragon" } }))), /player\.palms\[3\]\.canopy\.rig must be one of/);
  assert.match(O.projectProblem(project(table({ "West · leaf 1": { ribs: "all" } }))), /player\.surfaces\[\d+\]\.ribs must be one of/);
  assert.match(O.projectProblem(project(table(), { effect: 16 })), /show\.canopy\.effect must be/);
});

test("a crown that takes the light of another keeps its own creature, and what is missing is told by name", () => {
  const t = table({ wc: { rig: "watcher" }, ec: { rig: "spirit", follow: "wc" } }), r = O.resolveObjects(mask, t, g), i = (id) => g.ids.indexOf(id);
  const of = (id) => t.surfaces.flatMap((s, n) => (s.palm === id && s.kind === "leaf" ? [[r.light[n], r.creature[n]]] : []));
  assert.ok(of("ec").length && of("ec").every(([l, c]) => l === i("wc") && c === i("ec")), `${of("ec")}`);
  // The same when the light is bound on the leaves; a trunk goes with the crown that lights it.
  const l = table({ wc: { rig: "watcher" }, ec: { rig: "spirit" } }); for (const s of l.surfaces) if (s.palm === "ec") s.light = "wc";
  const q = O.resolveObjects(mask, l, g); l.surfaces.forEach((s, n) => { if (s.palm === "ec") assert.deepEqual([q.light[n], q.creature[n]], [i("wc"), i(s.kind === "leaf" ? "ec" : "wc")], s.contour); });
  const lost = table({ ec: { follow: "gone" } }), bare = { ...lost, palms: lost.palms.map(({ name, ...p }) => p) };
  assert.match(O.resolveObjects(mask, bare, g, lost.palms).faults[0].text, new RegExp(`“${lost.palms.find((p) => p.id === "ec").name}”`));
});

test("settings are written in one order and only when there are any; a character and its blinking are read again, a wrong one is named", () => {
  assert.equal(O.canopyWith(undefined, {}), undefined);
  assert.equal(O.canopyWith({ ...O.canopy0(), zone: 1, blink: 50 }, { zone: null, blink: 100 }), undefined);
  const a = O.canopyWith(O.canopyWith(undefined, { blink: 50 }), { character: "shy", zone: 1 }), b = O.canopyWith(O.canopyWith(undefined, { zone: 1, character: "shy" }), { blink: 50 });
  assert.equal(JSON.stringify(a), JSON.stringify(b));
  assert.equal(JSON.stringify(O.upgradeProject(project(table({ wc: a }))).player.palms[3].canopy), JSON.stringify(a), "as the file has it");
  assert.deepEqual(Object.keys(O.canopyWith(undefined, { zone: 1 })), Object.keys(O.canopy0()), "a file without them stays as it was");
  for (const [c, v] of Object.entries(O.canopyCharacters)) assert.equal(O.projectProblem(project(table({ wc: { character: c, ...v } }))), "");
  assert.match(O.projectProblem(project(table({ wc: { character: "grumpy" } }))), /canopy\.character must be one of/);
  assert.match(O.projectProblem(project(table({ wc: { blink: 0 } }))), /canopy\.blink must be/);
  const r = { id: "s1", ribs: "own" }; O.ownWith(r, { light: "a" });
  assert.equal(JSON.stringify(r), '{"id":"s1","light":"a","ribs":"own"}');
  O.ownWith(r, { light: undefined, ribs: undefined });
  assert.deepEqual(r, { id: "s1" });
});

test("only its own ribs: what goes dark is counted by part, and without the setting there is none", () => {
  assert.deepEqual([g.lost.length, g.dark.some(Boolean)], [0, false]);
  const t = table({ "West · leaf 1": { palm: "ec", ribs: "own" } }), h = O.grove(mask, t, 0), i = t.surfaces.findIndex((r) => r.contour === "West · leaf 1");
  const free = O.grove(mask, table({ "West · leaf 1": { palm: "ec" } }), 0);
  assert.ok(h.dark[i] > 0 && h.lost.length === h.dark[i] && h.lit[i] + h.dark[i] === free.lit[i], `${h.lit[i]} ${h.dark[i]} ${free.lit[i]}`);
  assert.ok([...h.lost].every((n) => !h.permit[n] && free.permit[n]));
});
