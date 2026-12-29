// Moving a whole branch in step 3 of Map: its twigs come along, Option leaves them, and what is outlined before is what moves.
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import test, { after } from "node:test";
import { buildPage, openPage, SOURCES } from "./tools.mjs";

const read = (f) => fs.readFileSync(path.join(SOURCES, f), "utf8");
const { familyOf, parentsOf } = new Function(["paths.js", "map-geometry.js"].map(read).join("\n") + ";return {familyOf:typeof familyOf==='function'?familyOf:()=>[],parentsOf:typeof parentsOf==='function'?parentsOf:()=>[]}")();
const mask = (groups, on = [true, true, true, true]) => ({ on, width: [1, 1, 1, 1], groups });
const branch = (n, ...p) => ({ n, poly: false, g: 1, p });
const TRUNK = { n: "Trunk", poly: true, g: 0, p: [[850, 300], [950, 300], [950, 900], [850, 900]] };
const LIMB = branch("Limb", [900, 500, 20], [1100, 500, 20], [1300, 500, 20]);
const TWIG = branch("Twig", [1200, 505, 5], [1200, 400, 4], [1200, 300, 3]);
const LEAF = branch("Leaf", [1200, 350, 2], [1260, 320, 2]);
const FREE = branch("Free", [1500, 200, 8], [1700, 200, 8]);
const CUT = { n: "Cutout 1", poly: true, cut: true, g: 2, p: [[1400, 600], [1600, 600], [1600, 800], [1400, 800]] };
const TREE = [TRUNK, LIMB, TWIG, LEAF, FREE, CUT];
const names = (m, n) => familyOf(m, m.groups.find((s) => s.n === n)).map((s) => s.n);

test("a branch grows from the wood its first point is in: the trunk first, then the branch it is deepest in", () => {
  const m = mask(TREE);
  assert.deepEqual(parentsOf(m), [-1, 0, 1, 2, -1, -1]);
  assert.deepEqual([names(m, "Limb"), names(m, "Trunk"), names(m, "Leaf"), names(m, "Cutout 1")], [["Limb", "Twig", "Leaf"], ["Trunk", "Limb", "Twig", "Leaf"], ["Leaf"], ["Cutout 1"]]);
  // In the trunk and in the limb: the trunk. In two branches: the deeper one, whatever their order.
  assert.deepEqual(parentsOf(mask([LIMB, branch("A", [930, 500, 5], [930, 200, 5]), TRUNK])), [2, 2, -1]);
  const thin = branch("Thin", [1100, 495, 8], [1300, 495, 8]);
  for (const l of [[LIMB, thin], [thin, LIMB]]) {
    const all = mask([...l, branch("B", [1200, 499, 3], [1200, 600, 3])]);
    assert.equal(all.groups[parentsOf(all)[2]].n, "Limb");
  }
  // A hidden zone holds nothing and comes along with nothing.
  assert.deepEqual(parentsOf(mask(TREE, [false, true, true, true])), [-1, -1, 1, 2, -1, -1]);
  assert.deepEqual(names(mask(TREE, [true, false, true, true]), "Trunk"), ["Trunk"]);
});

test("branches that begin in each other are parent and child once, never a circle", () => {
  const a = branch("A", [100, 100, 20], [300, 100, 20]), b = branch("B", [120, 100, 20], [120, 300, 20]), c = branch("C", [110, 105, 20], [10, 300, 20]);
  for (const groups of [[a, b], [b, a], [a, b, c], [c, b, a]]) {
    const m = mask(groups);
    for (const s of groups) {
      const all = familyOf(m, s);
      assert.equal(new Set(all).size, all.length);
    }
    assert.equal(parentsOf(m).filter((u) => u < 0).length, 1, "one of them holds the others");
  }
});

test("the families of the sample", () => {
  const m = JSON.parse(read("geometry.json"));
  assert.equal(names(m, "Left main branch").length, 5);
  assert.equal(names(m, "Top of the trunk").length, 9);
  assert.ok(!names(m, "Top of the trunk").includes("Right main branch"));
});

const dir = buildPage();
let page;
after(() => page?.close());
const fresh = async (groups = TREE) => {
  page ??= await openPage({ still: true, keepMaps: true, dir });
  await page.eval(`createProject('blank').then(()=>{m.groups=${JSON.stringify(groups)}.map(s=>({...s,p:s.p.map(([x,y,r])=>[...inv([x,y]),...(r?[r]:[])])}));m.on=[true,true,true,true];m.root=null;historyStack=[];future=[];pickNone();$('nodes').checked=true;$('mode').selectedIndex=0;sync();document.activeElement?.blur();draw()})`);
  await page.until("!working&&!jobs.draft&&!!draftMap");
};
/** Where every contour begins, in whole pixels of the picture. */
const at = () => page.eval("Object.fromEntries(m.groups.map(s=>[s.n,xy(s.p[0]).map(Math.round)]))");
const steps = () => page.eval("[historyStack.length,future.length]");
const text = () => page.eval("JSON.stringify(m)");
/** Press at a, drag to b with or without Option, let go. The events are made in the page, as the test browser's own mouse has no Option. */
const drag = (a, b, { alt = false, up = true } = {}) => page.eval(`(()=>{const b=stage.getBoundingClientRect(),real=stage.setPointerCapture;stage.setPointerCapture=()=>{};
  const send=(type,[x,y],buttons)=>stage.dispatchEvent(new PointerEvent(type,{bubbles:true,button:type==='pointermove'?-1:0,buttons,altKey:${alt},clientX:b.x+(x*view.k+view.x)*b.width/1920,clientY:b.y+(y*view.k+view.y)*b.height/1080}));
  const [a,z]=${JSON.stringify([a, b])};send('pointermove',a,0);send('pointerdown',a,1);send('pointermove',[(a[0]+z[0])/2,(a[1]+z[1])/2],1);send('pointermove',z,1);window.release=()=>send('pointerup',z,0);${up ? "release();" : ""}stage.setPointerCapture=real;draw();return 0})()`);
const over = (x, y, alt = false) => page.eval(`(()=>{const b=stage.getBoundingClientRect();stage.dispatchEvent(new PointerEvent('pointermove',{bubbles:true,altKey:${alt},clientX:b.x+(${x}*view.k+view.x)*b.width/1920,clientY:b.y+(${y}*view.k+view.y)*b.height/1080}));draw();return [$('stepHint').textContent,stage.style.cursor]})()`);
const moved = (was, now) => Object.keys(was).filter((n) => String(was[n]) !== String(now[n]));

test("a branch dragged by its body moves with its twigs, as one step, selected or not before", async () => {
  await fresh();
  const was = await at();
  await drag([1000, 508], [1060, 548]);
  const now = await at();
  assert.deepEqual(moved(was, now), ["Limb", "Twig", "Leaf"]);
  for (const n of ["Limb", "Twig", "Leaf"]) assert.deepEqual([now[n][0] - was[n][0], now[n][1] - was[n][1]], [60, 40], n);
  assert.deepEqual([await steps(), await page.eval("[choose().n,pointNo()]")], [[1, 0], ["Limb", -1]]);
  await page.press("KeyZ", { meta: true });
  assert.deepEqual([await at(), await steps(), await page.eval("choose().n")], [was, [0, 1], "Limb"]);
  await page.eval("draw()");
  await page.press("KeyZ", { meta: true, shift: true });
  assert.deepEqual(await at(), now);
  assert.equal(await page.eval("projectProblem(snapshot())"), "");
  assert.deepEqual(page.errors, []);
});

test("Option when pressing moves the branch alone, and letting go of it during the drag changes nothing", async () => {
  await fresh();
  const was = await at();
  await drag([1000, 508], [1060, 548], { alt: true });
  assert.deepEqual(moved(was, await at()), ["Limb"]);
  await fresh();
  await drag([1000, 508], [1060, 548], { alt: true, up: false });
  await page.eval("dispatchEvent(new KeyboardEvent('keyup',{key:'Alt',code:'AltLeft'}));release()");
  assert.deepEqual(moved(was, await at()), ["Limb"]);
});

test("the trunk takes the whole tree, a cutout and a loose branch only themselves", async () => {
  await fresh();
  const was = await at();
  await drag([900, 700], [920, 720]);
  assert.deepEqual(moved(was, await at()), ["Trunk", "Limb", "Twig", "Leaf"]);
  await fresh();
  await drag([1500, 700], [1520, 720]);
  assert.deepEqual(moved(was, await at()), ["Cutout 1"]);
  await fresh();
  await drag([1600, 200], [1620, 260]);
  assert.deepEqual(moved(was, await at()), ["Free"]);
});

test("who comes along is settled at the press: a branch does not pick up others on its way", async () => {
  await fresh([TRUNK, LIMB, FREE]);
  const was = await at();
  // The limb stops over the start of the free branch, where it would hold it, and goes on.
  await drag([1000, 508], [1450, 208], { up: false });
  assert.equal(await page.eval("familyOf(m,m.groups[1]).length"), 2, "there it holds the free branch");
  await page.eval("(()=>{const b=stage.getBoundingClientRect();stage.dispatchEvent(new PointerEvent('pointermove',{bubbles:true,button:-1,buttons:1,clientX:b.x+1450*b.width/1920,clientY:b.y+408*b.height/1080}));release()})()");
  const now = await at();
  assert.deepEqual([now.Free, now.Limb], [was.Free, [1350, 400]]);
});

test("the outline can be seen in every view, on wood and on black", async () => {
  await fresh();
  for (const mode of [0, 1, 2]) {
    await page.eval(`$('mode').selectedIndex=${mode};hover=null;draw()`);
    // A strip across the edge of the limb and one across that of its twig, with and without the pointer.
    const strips = () => page.eval("[[1050,505,1,25],[1185,430,14,1]].map(r=>[...ctx.getImageData(...r).data])");
    const was = await strips();
    await over(1000, 508);
    // A colour that was nowhere in the strip: more of the same white would not be seen.
    const px = (d) => Array.from({ length: d.length / 4 }, (_, i) => d.slice(4 * i, 4 * i + 3));
    (await strips()).forEach((d, n) => {
      const most = Math.max(...px(d).map((c) => Math.min(...px(was[n]).map((o) => o.reduce((a, v, i) => a + Math.abs(v - c[i]), 0)))));
      assert.ok(most > 120, `view ${mode}, ${n ? "twig" : "limb"}: ${most}`);
    });
  }
  await page.eval("$('mode').selectedIndex=0;sync()");
});

test("the line under the picture keeps its height when the pointer comes over a branch", async () => {
  const tall = () => page.eval("$('stepHint').parentElement.getBoundingClientRect().height");
  try {
    for (const w of [900, 1000, 1100, 1360]) {
      await page.width(w);
      await fresh();
      await over(1700, 900);
      const was = await tall();
      await over(1000, 508);
      assert.equal(await tall(), was, `at ${w}`);
    }
  } finally {
    await page.width(1360);
  }
});

test("a root that was set on moved wood goes along, one elsewhere stays, and Undo brings it back", async () => {
  await fresh();
  await page.eval("m.root=inv([1050,500]);sync()");
  const root = () => page.eval("xy(m.root).map(Math.round)");
  await drag([1000, 508], [1060, 548]);
  assert.deepEqual(await root(), [1110, 540]);
  await page.press("KeyZ", { meta: true });
  assert.deepEqual(await root(), [1050, 500]);
  await drag([1200, 420], [1250, 420]);
  assert.deepEqual(await root(), [1050, 500], "the twig has no root on it");
});

test("a drag given up, or back at its start, leaves everything as it was", async () => {
  for (const [how, run] of [["Escape", () => page.press("Escape")], ["undo", () => page.press("KeyZ", { meta: true })], ["blur", () => page.eval("dispatchEvent(new Event('blur'));0")], ["the output is lost", () => page.eval("loseOutput('Syphon stopped answering.');lost='';0")], ["cancel", () => page.eval("stage.dispatchEvent(new PointerEvent('pointercancel',{bubbles:true}));0")], ["step", () => page.eval("setStep(2);setStep(3)")]]) {
    await fresh();
    await page.eval("m.root=inv([1050,500]);sync();draw()");
    const was = await text();
    await drag([1000, 508], [1060, 548], { up: false });
    assert.notEqual(await text(), was);
    await run();
    assert.equal(await text(), was, how);
    await page.eval("release()");
    assert.deepEqual([await text(), await steps()], [was, [0, 0]], how);
  }
  await fresh();
  const was = await text();
  await page.trace([[1000, 508], [1060, 548], [1000, 508]]);
  await drag([1000, 508], [1001, 509]);
  assert.deepEqual([await text(), await steps()], [was, [0, 0]]);
});

test("what is outlined under the pointer is what moves, and the line below says how many are attached", async () => {
  await fresh();
  const asked = await page.eval("(()=>{window.asked=window.painted=0;const p=pump,r=render;window.unspy=()=>{pump=p;render=r};pump=()=>{asked++;p()};render=(...a)=>{if(a[0]===mask)painted++;r(...a)};return 0})()");
  assert.equal(asked, 0);
  assert.deepEqual(await over(1000, 508), ["Limb · 2 attached. Drag to move them together; hold ⌥ to move it alone.", "grab"]);
  // The outline is painted where nothing was.
  const lit = (x, y) => page.eval(`(()=>{const d=ctx.getImageData(${x},${y}-3,1,7).data;let n=0;for(let i=0;i<28;i+=4)if(d[i+2]>150&&d[i+1]>130)n++;return n>0})()`);
  assert.deepEqual([await lit(1050, 520), await lit(1600, 208)], [true, false]);
  await page.eval("dispatchEvent(new KeyboardEvent('keydown',{key:'Alt',code:'AltLeft'}));draw()");
  assert.equal(await page.eval("$('stepHint').textContent"), "Limb · moves alone; 2 attached stay.");
  await page.eval("dispatchEvent(new KeyboardEvent('keyup',{key:'Alt',code:'AltLeft'}));draw()");
  assert.deepEqual(await over(1600, 200), ["Free · drag to move it.", "grab"]);
  assert.deepEqual((await over(1700, 900))[1], "default");
  assert.deepEqual([await steps(), await page.eval("choose()"), await page.eval("unspy();[asked,painted]")], [[0, 0], null, [0, 0]], "looking changes nothing");
  await drag([1000, 508], [1000, 508]);
  assert.equal((await over(1100, 500))[1], "pointer");
  await page.press("KeyD");
  await page.eval("draw()");
  assert.equal(await page.eval("stage.style.cursor"), "");
  await page.press("Escape");
});

test("with Points off (M) branches are still moved, and no point is", async () => {
  await fresh();
  const was = await at(), nodes = () => page.eval("$('nodes').checked");
  await page.press("KeyM");
  assert.equal(await nodes(), false);
  await drag([1100, 500], [1160, 540]);
  assert.deepEqual(moved(was, await at()), ["Limb", "Twig", "Leaf"]);
  assert.equal(await page.eval("pointNo()"), -1);
  await page.press("KeyM");
  assert.equal(await nodes(), true);
  // From a drawing tool or another step it leads to moving.
  await page.press("KeyD");
  await page.press("KeyM");
  assert.deepEqual([await nodes(), await page.eval("pen")], [false, null]);
  await page.eval("setStep(2)");
  await page.press("KeyM");
  assert.deepEqual([await nodes(), await page.eval("stepNo")], [false, 3]);
});

test("the arrows move the branch with its twigs, with Option alone; held down it is one step", async () => {
  await fresh();
  const was = await at();
  await drag([1000, 508], [1000, 508]);
  await page.down("ArrowRight");
  for (let i = 0; i < 9; i++) await page.down("ArrowRight", { repeat: true });
  await page.up("ArrowRight");
  let now = await at();
  assert.deepEqual([moved(was, now), now.Twig[0] - was.Twig[0], await steps()], [["Limb", "Twig", "Leaf"], 10, [1, 0]]);
  await page.eval("draw()");
  await page.press("KeyZ", { meta: true });
  assert.deepEqual(await at(), was);
  await page.eval("dispatchEvent(new KeyboardEvent('keydown',{key:'ArrowDown',code:'ArrowDown',altKey:true,shiftKey:true}));dispatchEvent(new KeyboardEvent('keyup',{key:'ArrowDown',code:'ArrowDown'}));0");
  now = await at();
  assert.deepEqual([moved(was, now), now.Limb[1] - was.Limb[1]], [["Limb"], 10]);
});

test("a branch can be dragged again and again by any place, near its tip too; its points come with a click", async () => {
  await fresh();
  const limb = () => page.eval("m.groups[1].p.map(p=>xy(p).map(Math.round))"), shown = () => page.eval("pointsShown()");
  const by = (x, y) => [[900, 500], [1100, 500], [1300, 500]].map((p) => [p[0] + x, p[1] + y]);
  // The last point of the limb, three times.
  await drag([1300, 500], [1340, 520]);
  assert.deepEqual([await limb(), await shown()], [by(40, 20), false]);
  await drag([1340, 520], [1360, 560]);
  assert.deepEqual([await limb(), await shown()], [by(60, 60), false]);
  // Undo keeps it that way, and so do the arrow keys and a drag that is given up.
  await page.press("KeyZ", { meta: true });
  assert.deepEqual([await limb(), await shown()], [by(40, 20), false]);
  await page.press("ArrowRight");
  await drag([1341, 520], [1400, 600], { up: false });
  await page.press("Escape");
  await page.eval("release()");
  assert.deepEqual([await limb(), await shown()], [by(41, 20), false]);
  await drag([1341, 520], [1301, 500]);
  assert.deepEqual(await limb(), by(1, 0));
  // A click brings the points; now the same drag takes one, and a drag of the body leaves them there.
  await drag([1301, 500], [1301, 500]);
  assert.deepEqual([await shown(), await page.eval("[choose().n,pointNo()]")], [true, ["Limb", -1]]);
  await drag([1301, 500], [1330, 540]);
  assert.deepEqual(await limb(), [...by(1, 0).slice(0, 2), [1330, 540]]);
  await page.press("KeyZ", { meta: true });
  await drag([1000, 508], [1020, 508]);
  assert.equal(await shown(), true);
  assert.deepEqual(page.errors, []);
});

test("every branch of the sample moves by a second drag near its tip", async () => {
  await fresh();
  await page.eval("createProject('sample').then(()=>{setEditing(true);setStep(3);draw()})");
  const stuck = await page.eval(`(()=>{const b=stage.getBoundingClientRect(),real=stage.setPointerCapture;stage.setPointerCapture=()=>{};const bad=[];let all=0;
    const send=(type,[x,y],buttons)=>stage.dispatchEvent(new PointerEvent(type,{bubbles:true,button:type==='pointermove'?-1:0,buttons,clientX:b.x+x*b.width/1920,clientY:b.y+y*b.height/1080}));
    for(const s of seen().filter(s=>s.g===1&&!s.poly))for(const part of [.93,1]){pickNone();
      const place=()=>{const l=sample(s.p,false);return xy(l[Math.min(l.length-1,Math.floor(l.length*part))])};
      if(hitAt(place())?.s!==s)continue;all++;
      for(const d of [30,-30]){const was=xy(s.p[0])[0],[x,y]=place();send('pointerdown',[x,y],1);send('pointermove',[x+d,y],1);send('pointerup',[x+d,y],0);if(Math.abs(xy(s.p[0])[0]-was-d)>1)bad.push(s.n+' '+part+' '+d)}}
    stage.setPointerCapture=real;return [all,bad]})()`);
  assert.ok(stuck[0] > 40, `${stuck[0]} places`);
  assert.deepEqual(stuck[1], []);
});

test("Points switched on, or M, shows the points of a branch that was dragged; its line is there before", async () => {
  await fresh();
  // Across the middle line of the limb, in all three views: white beside dark, on a photo, on white wood and on black.
  const lines = () => page.eval("[0,1,2].map(v=>{$('mode').selectedIndex=v;hover=null;draw();const d=ctx.getImageData(1040,500,1,16).data;let hi=0,lo=255;for(let i=0;i<64;i+=4){hi=Math.max(hi,Math.min(d[i],d[i+1],d[i+2]));lo=Math.min(lo,Math.max(d[i],d[i+1],d[i+2]))}$('mode').selectedIndex=0;return hi>200&&lo<60})");
  assert.deepEqual(await lines(), [false, false, false]);
  await drag([1000, 508], [1000, 516]);
  assert.deepEqual([await lines(), await page.eval("pointsShown()")], [[true, true, true], false]);
  await page.press("KeyM");
  await page.press("KeyM");
  assert.deepEqual([await lines(), await page.eval("pointsShown()")], [[true, true, true], true]);
});

test("a branch that was dragged shows its points when it is chosen in the list, also by its own row", async () => {
  await fresh();
  const row = async (i) => {
    const [x, y] = await page.eval(`(()=>{const l=$('branch');l.scrollIntoView();l.scrollTop=0;const r=l.options[${i}].getBoundingClientRect(),b=l.getBoundingClientRect();return [r.x+30-b.x,r.y+r.height/2-b.y]})()`);
    await page.click("#branch", x, y);
  };
  const now = () => page.eval("[choose().n,pointNo(),pointsShown()]");
  await drag([1000, 508], [1020, 508]);
  assert.deepEqual(await now(), ["Limb", -1, false]);
  await row(1);
  assert.deepEqual(await now(), ["Limb", -1, true]);
  // A point that is selected stays so.
  await page.eval("pickPoint(m.groups[1],2);sync()");
  await row(1);
  assert.deepEqual(await now(), ["Limb", 2, true]);
  for (const [a, b, name] of [[[900, 700], [930, 700], "Trunk"], [[1500, 700], [1530, 700], "Cutout 1"]]) {
    await drag(a, b);
    assert.deepEqual(await now(), [name, -1, false]);
    await page.press("KeyZ", { meta: true });
    await page.eval("draw()");
    await page.press("KeyZ", { meta: true, shift: true });
    assert.deepEqual(await now(), [name, -1, false], "after Undo and Redo");
  }
  await row(2);
  assert.deepEqual(await now(), ["Twig", -1, true]);
  await page.eval("scrollTo(0,0)");
});

test("a point deleted, or another branch chosen, while an arrow is held does not mix up what moves", async () => {
  await fresh();
  await drag([1000, 508], [1000, 508]);
  await drag([1100, 500], [1100, 500]);
  await page.down("ArrowRight");
  await page.press("Delete");
  await page.down("ArrowRight", { repeat: true });
  await page.up("ArrowRight");
  const limb = await page.eval("choose().p.map(p=>xy(p).map(Math.round))");
  assert.deepEqual([limb.length, limb[0][1], limb[1][1], limb[1][0]], [2, 500, 500, 1301]);
  await fresh();
  const was = await at();
  await drag([1600, 200], [1600, 200]);
  await page.down("ArrowRight");
  await page.eval("$('branch').value=2;$('branch').onchange({target:$('branch')})");
  await page.down("ArrowRight", { repeat: true });
  await page.up("ArrowRight");
  const now = await at();
  assert.deepEqual([now.Free[0] - was.Free[0], now.Twig[0] - was.Twig[0], await steps()], [1, 1, [2, 0]]);
});

test("a double-click adds a point only to the contour that was selected before, and none after a drag", async () => {
  await fresh();
  const count = () => page.eval("m.groups[1].p.length");
  await page.click("#stage", 1000, 500, 2);
  assert.deepEqual([await count(), await page.eval("choose().n")], [3, "Limb"]);
  await page.click("#stage", 1000, 500, 2);
  assert.equal(await count(), 4);
  // A click, and at once a press that drags: the system calls that a double-click too.
  await fresh();
  await drag([1000, 508], [1000, 508]);
  await page.eval("stage.dispatchEvent(new MouseEvent('mousedown',{detail:1}))");
  await drag([1000, 508], [1060, 548]);
  await page.eval("(()=>{const b=stage.getBoundingClientRect();stage.dispatchEvent(new MouseEvent('dblclick',{bubbles:true,clientX:b.x+1060*b.width/1920,clientY:b.y+540*b.height/1080}))})()");
  assert.deepEqual([await count(), await steps()], [3, [1, 0]]);
});

test("the program on the output stays, and hovering stays quick with 150 contours", async () => {
  await fresh([TRUNK, ...Array.from({ length: 149 }, (_, i) => branch(`B ${i}`, ...[0, 1, 2, 3, 4].map((j) => [900 + 60 * j, 320 + 3.8 * i + 6 * j, 9 - j])))]);
  const program = await page.eval("JSON.stringify(air.mask)");
  const each = await page.eval(`(()=>{let most=0;draw();for(let i=0;i<40;i++){const p=[1000+i*5,330+i*13],t=performance.now();hover={at:p,alt:false};draw();if(i)most=Math.max(most,performance.now()-t)}return most})()`);
  assert.ok(each < 50, `${each} ms: a whole picture drawn in software, on a Mac that may be busy`);
  await drag([1000, 500], [1030, 520]);
  assert.equal(await page.eval("JSON.stringify(air.mask)"), program);
});
