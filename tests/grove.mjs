// A small palm project made of nothing but numbers, for the tests: two trunks, two crowns apart from each other, a leaf that hangs from the top, a pole that is cut out, and a trunk that is off.
const leaf = (x, y, a, l, w) => [[0, 0], [.3, w], [.75, w * .8], [1, 0], [.75, -w * .8], [.3, -w]].map(([u, v]) => [Math.round(x + (Math.cos(a) * u - Math.sin(a) * v) * l), Math.round(y + (Math.sin(a) * u + Math.cos(a) * v) * l)]);
const rib = (x, y, a, l) => [.05, .5, .95].map((u) => [Math.round(x + Math.cos(a) * u * l), Math.round(y + Math.sin(a) * u * l), 4]);
const stem = (x, top, low, h) => [[x - h, top], [x + h, top], [x + h, (top + low) / 2], [x + h, low], [x - h, low], [x - h, (top + low) / 2]];

export function groveMask() {
  const groups = [], ARMS = [-2.6, -1.8, -1.1, -.3, .6, 2.5];
  const add = (n, g, p, more = {}) => groups.push({ n, g, poly: g !== 1, p, ...more });
  add("West trunk", 0, stem(480, 560, 1200, 26));
  add("East trunk", 0, stem(1480, 640, 1200, 24));
  add("Far trunk", 0, stem(1900, 700, 1200, 16));
  for (const [name, x, y, l] of [["West", 480, 500, 360], ["East", 1480, 600, 330]]) ARMS.forEach((a, i) => {
    add(`${name} · leaf ${i + 1}`, 0, leaf(x, y, a, l, .16));
    add(`${name} · rib ${i + 1}`, 1, rib(x, y, a, l));
  });
  add("Hanging leaf", 0, leaf(1000, 60, Math.PI / 2, 330, .2));
  add("Hanging rib", 1, rib(1000, 60, Math.PI / 2, 330));
  add("Pole", 2, [[1590, 300], [1620, 300], [1620, 900], [1590, 900]], { cut: true });
  return { groups, width: [1, 1, 1], edge: [2, 1, 10], on: [true, true, true], dx: 0, dy: 0, zoom: 1, root: null };
}
export function groveTable(mask = groveMask()) {
  const id = (n) => (n === "West trunk" ? "w" : n === "East trunk" ? "e" : n === "Far trunk" ? "f" : n.startsWith("West") ? "wc" : n.startsWith("East") ? "ec" : "h");
  return {
    fit: { trunk: 3, leaf: 4, fade: 4 }, wind: "breeze", intensity: 65,
    palms: [["w", "West stem", null, "left"], ["e", "East stem", null, "right"], ["f", "Far stem", null, "far"], ["wc", "West", [480, 500], "reveal"], ["ec", "East", [1480, 600], "echo"], ["h", "Hanging", null, "far"]].map(([id, name, hub, role]) => ({ id, name, hub, role })),
    surfaces: mask.groups.filter((s) => s.g === 0).map((s, i) => ({ id: "s" + (i + 1), contour: s.n, kind: / trunk$/.test(s.n) ? "trunk" : "leaf", palm: id(s.n), on: s.n !== "Far trunk" })),
    guides: mask.groups.filter((s) => s.g === 1).map((s, i) => ({ id: "g" + (i + 1), line: s.n, palm: id(s.n) })),
  };
}
/** The grove as a project of this page; more goes over it. */
export const GROVE = `(()=>{const mask=${JSON.stringify(groveMask())};return {...newProject('Grove'),mask,player:${JSON.stringify(groveTable())}}})()`;
