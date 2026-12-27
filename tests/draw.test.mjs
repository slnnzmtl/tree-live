// Drawing a tree by hand: trunk, branches, the root, and what undo and the keys do.
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import test, { after } from "node:test";
import { ROOT, atlas, buildPage, openPage } from "./tools.mjs";

const dir = buildPage();
let page;
const open = async () => {
  if (page) return;
  page = await openPage({ still: true, dir });
};
after(() => page?.close());
const fresh = async () => {
  await open();
  // A click goes to what was last painted, so wait until the editor has been.
  await page.eval("createProject('blank').then(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)))).then(()=>draw())");
};
const at = (x, y, count) => page.click("#stage", x, y, count);
const press = (id) => page.eval(`$('${id}').click();draw()`);
const groups = () => page.eval("m.groups.map(({n,g,poly,p})=>({n,g,poly,p:p.map(q=>[...xy(q),...q.slice(2)].map(v=>Math.round(v)))}))");
const near = (got, want, by, what) => assert.ok(Math.abs(got - want) <= by, `${what}: ${got}, wanted ${want}`);
/** The points in output pixels, up to the size of a screen pixel. */
const points = (got, want) => {
  assert.equal(got.length, want.length);
  got.forEach((p, i) => [0, 1].forEach((k) => near(p[k], want[i][k], 3, `point ${i}`)));
};
const drawTrunk = async () => {
  await press("drawTrunk");
  for (const p of [[900, 1000], [920, 700], [1000, 700], [1020, 1000]]) await at(...p);
  await page.press("Enter");
};

test("a trunk and branches are drawn by clicking, and only finished ones reach the mask", async () => {
  await fresh();
  await press("drawTrunk");
  const trunk = [[900, 1000], [920, 700], [1000, 700], [1020, 1000]];
  for (const p of trunk) await at(...p);
  assert.equal(await page.eval("m.groups.length"), 0);
  // The first point closes it.
  await at(...trunk[0]);
  await press("drawBranch");
  const branch = [[960, 720], [1150, 560], [1400, 480]];
  for (const p of branch) await at(...p);
  await page.press("Enter");
  await press("drawBranch");
  await at(960, 760);
  await at(700, 500, 2);
  const [a, b, c] = await groups();
  assert.deepEqual([a.n, a.g, a.poly, b.n, b.g, b.poly, c.n], ["Trunk", 0, true, "Branch 1", 1, false, "Branch 2"]);
  points(a.p, trunk);
  points(b.p, branch);
  points(c.p, [[960, 760], [700, 500]]);
  assert.ok(b.p[0][2] > b.p[1][2] && b.p[1][2] > b.p[2][2] && b.p[2][2] >= 1, "a branch gets thinner towards the tip");
  assert.equal(await page.eval("projectProblem(snapshot())"), "");
  assert.deepEqual(page.errors, []);
});

test("while drawing, Undo takes back one point; afterwards it takes back the contour, and Redo returns it", async () => {
  await fresh();
  await press("drawBranch");
  await page.eval("$('radius').value=30;$('radius').oninput()");
  for (const p of [[500, 500], [600, 500], [600, 900]]) await at(...p);
  await press("undo");
  await at(800, 520);
  await page.press("Enter");
  points((await groups())[0].p, [[500, 500], [600, 500], [800, 520]]);
  assert.equal((await groups())[0].p[0][2], 30);
  await press("undo");
  assert.equal(await page.eval("m.groups.length"), 0);
  await press("redo");
  assert.equal(await page.eval("m.groups.length"), 1);
});

const slider = () => page.eval("(()=>{const b=$('radius').getBoundingClientRect();return [b.width*.4,b.height/2]})()").then(([x, y]) => page.click("#radius", x, y));
const button = (id) => page.click(`#${id}`, 8, 8);
const three = async () => { for (const p of [[400, 400], [500, 450], [600, 500]]) await at(...p); };

test("with the thickness slider in focus, Enter finishes, Cmd+Z undoes once, and Space pans", async () => {
  await fresh();
  await button("drawBranch");
  await three();
  await slider();
  assert.equal(await page.eval("document.activeElement.id"), "radius");
  await page.press("ArrowRight");
  const view = await page.eval("$('plus').click(),view.x");
  await slider();
  await page.down("Space");
  await page.click("#stage", 900, 500, 1, [60, 0]);
  await page.up("Space");
  assert.deepEqual(await page.eval("[pen.p.length,historyStack.length]"), [3, 0]);
  assert.ok((await page.eval("view.x")) > view + 50, "the view moved");
  await slider();
  await page.press("Enter");
  assert.deepEqual(await page.eval("[m.groups.length,historyStack.length]"), [1, 1]);
  await page.press("KeyZ", { meta: true });
  assert.equal(await page.eval("m.groups.length"), 0);
});

test("Enter after the Undo button finishes the drawing", async () => {
  await fresh();
  await button("drawBranch");
  await three();
  await at(800, 700);
  await page.eval("draw()");
  await button("undo");
  await page.press("Enter");
  assert.deepEqual(await page.eval("[m.groups.length,m.groups[0]?.p.length,pen]"), [1, 3, null]);
});

test("a double-click on the first point of a trunk only closes it", async () => {
  await fresh();
  await button("drawTrunk");
  for (const p of [[400, 400], [600, 400], [600, 700], [400, 700]]) await at(...p);
  await at(400, 400, 2);
  assert.deepEqual(await page.eval("[m.groups.length,m.groups[0].p.length,historyStack.length,pen]"), [1, 4, 1, null]);
});

test("a full mask refuses a new drawing before it is begun", async () => {
  await fresh();
  await page.eval("m.groups=Array.from({length:150},(_,i)=>({n:'B'+i,g:1,poly:false,p:[[900,500,9],[1000,400,5]]}));sync();$('msg').textContent='';0");
  await button("drawBranch");
  assert.deepEqual(await page.eval("[pen,$('msg').textContent]"), [null, "The mask is full: it holds 150 contours."]);
});

test("Escape for a panel of the header leaves the drawing alone, and B blacks out while drawing", async () => {
  await fresh();
  await button("drawBranch");
  await three();
  await button("projBtn");
  await button("projNew");
  await page.press("Escape");
  assert.deepEqual(await page.eval("[$('newPanel').hidden,pen?.p.length]"), [true, 3]);
  await page.press("KeyB");
  assert.equal(await page.eval("black"), true);
  await page.press("KeyB");
  await page.press("Escape");
  assert.equal(await page.eval("pen"), null);
});

test("Enter after a click on Blackout finishes the drawing and leaves the output dark", async () => {
  await fresh();
  await button("drawBranch");
  await three();
  await button("black");
  await page.press("Enter");
  assert.deepEqual(await page.eval("[black,m.groups.length,pen]"), [true, 1, null]);
  await page.press("KeyB");
  assert.equal(await page.eval("black"), false);
});

test("Escape and Enter in the Keys dialog leave the drawing alone", async () => {
  await fresh();
  await button("drawBranch");
  await three();
  for (const key of ["Escape", "Enter"]) {
    await button("keysBtn");
    assert.equal(await page.eval("$('keysCard').open"), true);
    await page.press(key);
    assert.deepEqual(await page.eval("[m.groups.length,pen?.p.length]"), [0, 3], key);
    await page.eval("$('keysCard').close()");
  }
});

test("holding Escape closes only the dialog, and Enter afterwards finishes the drawing", async () => {
  await fresh();
  await button("drawBranch");
  await three();
  for (const [open, shown] of [["keysBtn", "$('keysCard').open"], ["projBtn", "!$('projMenu').hidden"]]) {
    await button(open);
    assert.equal(await page.eval(shown), true);
    await page.down("Escape");
    await page.down("Escape", { repeat: true });
    await page.up("Escape");
    assert.deepEqual(await page.eval(`[${shown},pen?.p.length]`), [false, 3], open);
  }
  await button("keysBtn");
  await page.press("Escape");
  await page.press("Enter");
  assert.deepEqual(await page.eval("[$('keysCard').open,m.groups.length,pen]"), [false, 1, null]);
});

test("a new drawing may begin where the last trunk was closed", async () => {
  await fresh();
  // In one go, as fast as nobody clicks.
  assert.equal(await page.eval("penClosed={at:performance.now(),p:[400,400]};penStart('branch');sameClick([400,400])"), false);
  await page.press("Escape");
});

test("leaving the step also ends Set root", async () => {
  await fresh();
  await drawTrunk();
  await button("setRoot");
  await page.eval("setStep(2);setStep(3)");
  assert.deepEqual(await page.eval("[rooting,$('setRoot').classList.contains('active')]"), [false, false]);
});

test("Escape leaves no trace; too few points make no contour; leaving the step keeps a usable one", async () => {
  await fresh();
  await press("drawTrunk");
  await at(500, 500);
  await at(600, 500);
  await page.press("Enter");
  assert.deepEqual(await page.eval("[m.groups.length,!!pen,$('msg').textContent]"), [0, true, "A trunk needs at least three points."]);
  await page.press("Escape");
  assert.deepEqual(await page.eval("[m.groups.length,pen,historyStack.length]"), [0, null, 0]);
  await press("drawBranch");
  await at(500, 500);
  await press("step2");
  assert.deepEqual(await page.eval("[m.groups.length,pen]"), [0, null]);
  await press("step3");
  await press("drawBranch");
  await at(500, 500);
  await at(700, 500);
  await page.eval("setEditing(false)");
  assert.deepEqual(await page.eval("[m.groups.length,pen]"), [1, null]);
});

test("a drawing left open stays with its project and does not get into the next one", async () => {
  await fresh();
  await press("drawBranch");
  await at(500, 500);
  await at(700, 500);
  const id = await page.eval("proj.id");
  await fresh();
  assert.deepEqual(await page.eval("[m.groups.length,pen]"), [0, null]);
  // Nobody applied it, so it is kept as the draft of that project.
  assert.deepEqual(await page.eval(`(p=>[p.mask.groups.length,p.draft.mask.groups.length])(savedProject('${id}').project)`), [0, 1]);
});

test("the root is set on the wood only, is saved, can be undone, and distance starts there", async () => {
  await fresh();
  await drawTrunk();
  const start = async () => {
    const map = await page.eval("projectMask(m)"), { buf } = atlas({ version: 1, ...map, width: [...map.width, 1], edge: [...map.edge, 14], on: [...map.on, false] });
    let best = [1e9];
    for (let y = 0; y < 540; y++) for (let x = 0; x < 960; x++) {
      const k = 4 * (1920 * 1080 + x + y * 1920);
      if (buf[k + 2] && buf[k] * 256 + buf[k + 1] < best[0]) best = [buf[k] * 256 + buf[k + 1], x * 2, y * 2];
    }
    return best;
  };
  const [, , low] = await start();
  assert.ok(low > 950, `without a root, distance starts at the base, not at ${low}`);
  await press("setRoot");
  await at(300, 300);
  assert.equal(await page.eval("m.root??null"), null);
  assert.match(await page.eval("$('msg').textContent"), /not on the wood/);
  await at(960, 760);
  const [, x, y] = await start();
  near(x, 960, 4, "root x");
  near(y, 760, 4, "root y");
  assert.equal(await page.eval("projectProblem(snapshot())"), "");
  assert.deepEqual(await page.eval("[snapshot().draft.mask.root,rooting]"), [await page.eval("m.root"), false]);
  await press("undo");
  assert.equal(await page.eval("m.root??null"), null);
});

test("another photo keeps the mask, and counts as an edit until the project is saved", async () => {
  await open();
  const full = fs.readFileSync(path.join(ROOT, "tests/fixtures/projects/full.treelive"), "utf8");
  await page.eval(`openText(${JSON.stringify(full)},'x.treelive')`);
  await page.until("photoAt==='kept'");
  const before = await page.eval("[JSON.stringify(m),proj.photo]");
  await page.eval(`(async()=>{const c=document.createElement('canvas');c.width=400;c.height=200;c.getContext('2d').fillRect(0,0,400,200);
    const f=new File([await new Promise(r=>c.toBlob(r))],'x.png');await $('photoFile').onchange({target:{files:[f],value:''}})})()`);
  await page.until("photoAt==='kept'");
  const now = await page.eval("[JSON.stringify(m),proj.photo,$('projState').textContent,$('photoWord').textContent]");
  assert.equal(now[0], before[0]);
  assert.notEqual(now[1], before[1]);
  assert.deepEqual(now.slice(2), ["Autosaved", "Replace the photo…"]);
  assert.equal(await page.eval("loadPhoto(proj.id)"), now[1]);
});
