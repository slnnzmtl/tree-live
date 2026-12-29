// Several points at once in step 3 of Map: adding and taking out with Shift, a box, all of them, and moving and removing them together.
import assert from "node:assert/strict";
import test, { after } from "node:test";
import { buildPage, openPage } from "./tools.mjs";

const dir = buildPage();
let page;
after(() => page?.close());
const TREE = [
  { n: "Trunk", poly: true, g: 0, p: [[850, 300], [950, 300], [950, 900], [850, 900]] },
  { n: "Limb", poly: false, g: 1, p: [[900, 500, 20], [1100, 500, 20], [1300, 500, 20]] },
  { n: "Twig", poly: false, g: 1, p: [[1200, 505, 5], [1200, 400, 4], [1200, 300, 3]] },
  { n: "Cutout 1", poly: true, cut: true, g: 2, p: [[1400, 600], [1600, 600], [1600, 800], [1400, 800]] },
];
const fresh = async () => {
  page ??= await openPage({ still: true, keepMaps: true, dir });
  await page.eval(`createProject('blank').then(()=>{zoom(.01);m.groups=${JSON.stringify(TREE)}.map(s=>({...s,p:s.p.map(([x,y,r])=>[...inv([x,y]),...(r?[r]:[])])}));m.on=[true,true,true,true];m.root=null;historyStack=[];future=[];pickNone();$('nodes').checked=true;$('mode').selectedIndex=0;sync();document.activeElement?.blur();draw()})`);
};
/** Press at a, move through the other places, let go; places in pixels of the picture. up: false holds the button. */
const go = async (places, { shift = false, up = true } = {}) => { await page.trace(places, { shift, up }); await page.eval("draw()"); };
const click = (x, y, shift = false) => go([[x, y]], { shift });
const letGo = async () => { await page.letGo(); await page.eval("draw()"); };
/** The selected points, by contour, and the one the panel speaks of. */
const picks = () => page.eval("Object.fromEntries([...picked.all].map(([s,l])=>[s.n,[...l].sort()]))");
const main = () => page.eval("[choose()?.n??null,pointNo()]");
const steps = () => page.eval("[historyStack.length,future.length]");
const places = () => page.eval("Object.fromEntries(m.groups.map(s=>[s.n,s.p.map(p=>xy(p).map(Math.round))]))");
const line = () => page.eval("[$('branchNo').textContent,$('remove').textContent]");
/** By how much each point has moved from its place in was. */
const by = (was, now) => Object.fromEntries(Object.entries(now).map(([n, p]) => [n, p.map(([x, y], i) => [x - was[n][i][0], y - was[n][i][1]].join())]).filter(([, l]) => l.some((v) => v !== "0,0")));
const undo = () => page.press("KeyZ", { meta: true });

test("Shift+click adds points and takes them out, of several branches; a plain click means one alone", async () => {
  await fresh();
  await click(1000, 510);
  await click(1100, 500, true);
  assert.deepEqual([await picks(), await line()], [{ Limb: [1] }, ["Limb · point 2 of 3", "Remove point"]]);
  await click(1300, 500, true);
  assert.deepEqual([await picks(), await line()], [{ Limb: [1, 2] }, ["Limb · 2 of 3 points", "Remove 2 points"]]);
  assert.equal(await page.eval("$('radius').disabled"), false);
  await click(1200, 350, true);
  assert.deepEqual([await picks(), await line()], [{ Limb: [1, 2], Twig: [0, 1, 2] }, ["5 points · 2 branches", "Remove 5 points"]]);
  await click(1200, 400, true);
  assert.deepEqual(await picks(), { Limb: [1, 2], Twig: [0, 2] });
  await click(1200, 350, true);
  await click(1200, 350, true);
  assert.deepEqual(await picks(), { Limb: [1, 2] }, "a branch with all of its points goes out whole");
  await click(1100, 500);
  assert.deepEqual([await picks(), await main()], [{ Limb: [1] }, ["Limb", 1]]);
  await click(1100, 500, true);
  assert.deepEqual([await picks(), await main()], [{}, ["Limb", -1]], "without its last point the branch stays selected");
  await click(900, 700, true);
  assert.deepEqual(await line(), ["7 points · 2 contours", "Remove 7 points"]);
  assert.deepEqual(await steps(), [0, 0], "selecting is no step");
  await click(1750, 200, true);
  assert.equal((await line())[0], "7 points · 2 contours", "Shift beside the wood changes nothing");
  await click(1750, 200);
  assert.deepEqual([await picks(), await main()], [{}, [null, -1]]);
  assert.deepEqual(page.errors, []);
});

test("a drag beside the wood selects the points in the box, also zoomed and moved; with Shift it adds, from the wood too", async () => {
  await fresh();
  await go([[1050, 250], [1250, 420], [1350, 540]]);
  assert.deepEqual(await picks(), { Limb: [1, 2], Twig: [0, 1, 2] });
  await go([[1700, 850], [1550, 750]]);
  assert.deepEqual(await picks(), { "Cutout 1": [2] }, "backwards, and only the box");
  await go([[1000, 560], [1150, 450]], { shift: true });
  assert.deepEqual(await picks(), { "Cutout 1": [2], Limb: [1] });
  await go([[1250, 510], [1350, 480]], { shift: true });
  assert.deepEqual(await picks(), { "Cutout 1": [2], Limb: [1, 2] }, "from the branch itself");
  await go([[1700, 150], [1750, 200]], { shift: true });
  assert.deepEqual(await picks(), { "Cutout 1": [2], Limb: [1, 2] }, "an empty one adds nothing");
  await go([[1700, 150], [1750, 200]]);
  assert.deepEqual(await main(), [null, -1]);
  // What is hidden is not taken.
  await page.eval("m.on[2]=false;sync();zoom(2,[1300,560]);view.x+=60;view.y-=40;draw()");
  await go([[1050, 370], [1250, 460], [1350, 540]]);
  assert.deepEqual(await picks(), { Limb: [1, 2], Twig: [0, 1] });
  await page.eval("m.on[2]=true;zoom(.01)");
  assert.deepEqual(await steps(), [0, 0]);
});

test("Escape, another window and Undo drop a box and leave the selection as it was", async () => {
  await fresh();
  await click(1000, 510);
  await click(1100, 500);
  for (const drop of [() => page.press("Escape"), () => page.eval("dispatchEvent(new Event('blur'));0"), undo, () => page.eval("stage.dispatchEvent(new PointerEvent('pointercancel',{bubbles:true}));0")]) {
    await go([[1050, 250], [1350, 540]], { up: false });
    assert.equal(await page.eval("!!drag"), true);
    await drop();
    await letGo();
    assert.deepEqual([await picks(), await steps(), await page.eval("drag")], [{ Limb: [1] }, [0, 0], null]);
  }
});

test("a drag of one of the selected points moves all of them, as one step; a click selects that one alone", async () => {
  await fresh();
  await go([[1050, 250], [1350, 540]]);
  const was = await places();
  await go([[1200, 400], [1230, 420], [1260, 440]]);
  const now = await places();
  const [d] = Object.values(by(was, now).Twig);
  assert.deepEqual(by(was, now), { Limb: ["0,0", d, d], Twig: [d, d, d] });
  assert.ok(Math.hypot(...d.split(",").map(Number).map((v, i) => v - [60, 40][i])) < 3, d);
  assert.deepEqual([await picks(), await steps()], [{ Limb: [1, 2], Twig: [0, 1, 2] }, [1, 0]]);
  await undo();
  assert.deepEqual([await places(), await picks(), await steps()], [was, { Limb: [1, 2], Twig: [0, 1, 2] }, [0, 1]]);
  await page.eval("draw()");
  await page.press("KeyZ", { meta: true, shift: true });
  assert.deepEqual([await places(), await picks()], [now, { Limb: [1, 2], Twig: [0, 1, 2] }]);
  await page.eval("draw()");
  await undo();
  await page.eval("draw()");
  // Dropped, everything is back.
  await go([[1200, 400], [1300, 440]], { up: false });
  await page.press("Escape");
  await letGo();
  assert.deepEqual([await places(), await picks()], [was, { Limb: [1, 2], Twig: [0, 1, 2] }]);
  await click(1200, 400);
  assert.deepEqual([await places(), await picks()], [was, { Twig: [1] }]);
});

test("a point that is not selected moves alone, with Shift it joins the others and moves with them", async () => {
  await fresh();
  await click(1000, 510);
  await click(1100, 500);
  await click(1300, 500, true);
  let was = await places();
  await go([[900, 500], [920, 540]], { shift: true });
  let now = by(was, await places());
  assert.deepEqual([Object.keys(now), new Set(now.Limb).size, await picks()], [["Limb"], 1, { Limb: [0, 1, 2] }]);
  await undo(); await page.eval("draw()");
  assert.deepEqual(await places(), was);
  await click(1100, 500);
  await click(1300, 500, true);
  was = await places();
  await go([[900, 500], [920, 540]]);
  now = by(was, await places());
  assert.deepEqual([now.Limb.slice(1), await picks()], [["0,0", "0,0"], { Limb: [0] }]);
});

test("a drag that is dropped gives back the whole selection from before the press", async () => {
  await fresh();
  await go([[1050, 250], [1350, 540]]);
  const was = await places(), had = await picks(), panel = await main();
  const drops = [() => page.press("Escape"), undo, () => page.eval("dispatchEvent(new Event('blur'));0"), () => page.eval("stage.dispatchEvent(new PointerEvent('pointercancel',{bubbles:true}));0")];
  for (const drop of drops) for (const [from, shift] of [[[900, 500], false], [[900, 500], true], [[900, 700], false], [[1000, 510], false]]) {
    await go([from, [from[0] + 40, from[1] + 60]], { shift, up: false });
    assert.notDeepEqual(await places(), was);
    await drop();
    await letGo();
    assert.deepEqual([await places(), await picks(), await main(), await steps()], [was, had, panel, [0, 0]], `from ${from}, Shift ${shift}`);
  }
});

test("a double-click adds a point on the line of any branch with selected points, and Redo waits for a box to end", async () => {
  await fresh();
  await go([[1050, 250], [1350, 540]]);
  for (const [n, x, y] of [["Limb", 1000, 500], ["Twig", 1200, 350]]) {
    const count = (await places())[n].length;
    await page.click("#stage", x, y, 2);
    await page.eval("draw()");
    assert.deepEqual([(await places())[n].length, await main()], [count + 1, [n, n === "Limb" ? 1 : 2]]);
    await undo(); await page.eval("draw()");
    await page.press("Escape");
    await go([[1050, 250], [1350, 540]]);
  }
  const was = await places();
  await go([[1050, 250], [1350, 540]], { up: false });
  await page.press("KeyZ", { meta: true, shift: true });
  assert.deepEqual(await places(), was);
  await letGo();
  await page.press("KeyZ", { meta: true, shift: true });
  assert.equal((await places()).Twig.length, was.Twig.length + 1);
});

test("the handle of the box moves the points, wherever the view is, and never lies outside of it", async () => {
  await fresh();
  await go([[1050, 250], [1350, 540]]);
  for (const look of ["zoom(.01)", "zoom(3,[1200,300])", "zoom(.01);zoom(4,[1200,480])", "zoom(.01);zoom(9,[1200,400])"]) {
    await page.eval(look + ";draw()");
    const at = await page.eval("pickBox().at"), [x, y] = await page.eval(`[${at[0]}*view.k+view.x,${at[1]}*view.k+view.y]`);
    assert.ok(x > 0 && x < 1920 && y > 0 && y < 1080, `${look}: ${x}, ${y}`);
    const was = await places(), far = await page.eval("onView(30)");
    await go([at, [at[0] + far, at[1] + far]]);
    const now = by(was, await places());
    assert.deepEqual([Object.keys(now), new Set([...now.Limb.slice(1), ...now.Twig]).size, now.Limb[0]], [["Limb", "Twig"], 1, "0,0"], look);
    await undo(); await page.eval("draw()");
    assert.deepEqual(await places(), was);
  }
  await page.eval("zoom(.01);draw()");
  await click(...await page.eval("pickBox().at"));
  assert.deepEqual([await picks(), await steps()], [{ Limb: [1, 2], Twig: [0, 1, 2] }, [0, 1]], "a click on it changes nothing");
  await page.eval("$('nodes').click()");
  assert.deepEqual([await page.eval("pickBox()"), await picks()], [null, {}]);
  await go([[1050, 250], [1350, 540]]);
  assert.deepEqual(await main(), [null, -1], "without points there is no box");
});

test("the arrow keys move all of them as one step, and a root goes along only with all of its wood", async () => {
  await fresh();
  await go([[1050, 250], [1350, 540]]);
  await page.eval("m.root=inv([1200,320]);sync()");
  const was = await places(), root = () => page.eval("xy(m.root).map(Math.round)");
  await page.down("ArrowRight", { shift: true });
  await page.down("ArrowRight", { shift: true, repeat: true });
  await page.up("ArrowRight");
  assert.deepEqual([by(was, await places()), await steps(), await root()], [{ Limb: ["0,0", "20,0", "20,0"], Twig: ["20,0", "20,0", "20,0"] }, [1, 0], [1220, 320]]);
  await click(1220, 300);
  await click(1220, 400, true);
  await page.press("ArrowDown", { shift: true });
  assert.deepEqual([await steps(), await root()], [[2, 0], [1220, 320]]);
});

test("Delete removes points of several contours at once, a contour with too few left whole, and Undo brings all back", async () => {
  await fresh();
  await go([[1050, 350], [1350, 540]]);
  assert.deepEqual(await picks(), { Limb: [1, 2], Twig: [0, 1] });
  await click(1100, 500, true);
  await click(1500, 700, true);
  await click(1400, 600, true);
  assert.deepEqual(await picks(), { Limb: [2], Twig: [0, 1], "Cutout 1": [1, 2, 3] });
  const was = await places(), had = await picks();
  await page.down("Backspace");
  for (let i = 0; i < 3; i++) await page.down("Backspace", { repeat: true });
  await page.up("Backspace");
  assert.deepEqual([await places(), await steps()], [{ Trunk: was.Trunk, Limb: was.Limb.slice(0, 2) }, [1, 0]], "held down, the key takes no more");
  assert.match(await page.eval("$('msg').textContent"), /^6 points removed, and 2 contours with them\. Undo/);
  assert.equal(await page.eval("projectProblem(snapshot())"), "");
  await page.eval("draw()");
  await undo();
  assert.deepEqual([await places(), await picks()], [was, had]);
  await page.eval("$('remove').click()");
  assert.deepEqual(Object.keys(await places()), ["Trunk", "Limb"]);
});

test("Cmd+A selects all points of the branch or of everything shown, and stays out of fields and other steps", async () => {
  await fresh();
  await page.eval("m.on[0]=false;sync()");
  await page.press("KeyA", { meta: true });
  assert.deepEqual(await picks(), { Limb: [0, 1, 2], Twig: [0, 1, 2], "Cutout 1": [0, 1, 2, 3] });
  await page.press("Escape");
  await click(1000, 510);
  await page.press("KeyA", { meta: true });
  assert.deepEqual(await picks(), { Limb: [0, 1, 2] });
  await page.press("Escape");
  // The field for the tempo keeps the key, and selects its own text.
  assert.equal(await page.eval("(()=>{const e=new KeyboardEvent('keydown',{key:'a',code:'KeyA',metaKey:true,bubbles:true,cancelable:true});$('tempo').dispatchEvent(e);return e.defaultPrevented})()"), false);
  assert.deepEqual(await picks(), {});
  await page.eval("setStep(2)");
  await page.press("KeyA", { meta: true });
  assert.deepEqual(await picks(), {});
  await page.eval("setStep(3)");
});

test("a selection of several points forgets what is hidden or gone, and selecting asks for no map and changes no output", async () => {
  await fresh();
  await page.until("!working&&!jobs.draft&&!!draftMap");
  const text = await page.eval("JSON.stringify(m)");
  await page.press("KeyA", { meta: true });
  assert.equal(await page.eval("JSON.stringify(m)"), text);
  assert.equal(await page.eval("!working&&!jobs.draft"), true);
  await page.eval("$('g2').click()");
  assert.deepEqual(Object.keys(await picks()), ["Trunk", "Limb", "Twig"]);
  await page.eval("m.groups[2].p.length=2;sync()");
  assert.deepEqual((await picks()).Twig, [0, 1]);
  await page.eval("m.groups.splice(1,1);sync()");
  assert.deepEqual(Object.keys(await picks()), ["Trunk", "Twig"]);
  await page.eval("$('nodes').click()");
  assert.deepEqual([await picks(), (await main())[1]], [{}, -1]);
  assert.deepEqual(page.errors, []);
});
