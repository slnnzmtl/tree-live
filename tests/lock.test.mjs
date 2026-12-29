// Locked contours in step 3 of Map, and the thickness of several points or a whole branch.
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

const locked = () => page.eval("m.groups.filter(s=>s.lock).map(s=>s.n)");
const lock = (...names) => page.eval(`m.groups.forEach(s=>{if(${JSON.stringify(names)}.includes(s.n))s.lock=true});sync();draw()`);
const wood = () => page.eval("JSON.stringify(m)");
const radii = (n) => page.eval(`m.groups.find(s=>s.n===${JSON.stringify(n)}).p.map(p=>+p[2].toFixed(2))`);
/** Takes the slider and moves it through these values. */
const slide = (...values) => page.eval(`(()=>{const a=$('radius');a.dispatchEvent(new PointerEvent('pointerdown'));for(const v of ${JSON.stringify(values)}){a.value=v;a.dispatchEvent(new Event('input'))}return a.disabled})()`);

test("L and the button lock what is selected and unlock it, one step each", async () => {
  await fresh();
  await page.press("KeyL");
  assert.deepEqual([await locked(), await steps()], [[], [0, 0]], "with nothing selected");
  await click(1000, 510);
  await page.press("KeyL");
  assert.deepEqual([await locked(), (await line())[0], await steps()], [["Limb"], "Limb · locked", [1, 0]]);
  assert.deepEqual(await page.eval("[$('lockWord').textContent,$('remove').disabled,$('radius').disabled,$('lock').disabled,$('branch').options[1].text]"), ["Unlock", true, true, false, "Limb · locked"]);
  await page.eval("draw()"); await undo();
  assert.deepEqual(await locked(), []);
  await page.eval("draw()"); await page.press("KeyZ", { meta: true, shift: true });
  assert.deepEqual(await locked(), ["Limb"]);
  await page.eval("$('lock').click()");
  assert.deepEqual([await locked(), await page.eval("$('lockWord').textContent")], [[], "Lock"]);
  await click(1300, 500); await click(1200, 350, true);
  await page.press("KeyL");
  assert.deepEqual(await locked(), ["Limb", "Twig"], "all that have selected points");
  assert.deepEqual(await picks(), {});
  assert.deepEqual(page.errors, []);
});

test("no way of editing changes a locked contour, and a click still selects it", async () => {
  await fresh();
  await lock("Limb", "Cutout 1");
  const was = await wood();
  for (const drag of [[[1000, 500], [1000, 600]], [[1500, 700], [1600, 750]], [[1300, 500], [1350, 560]]]) await go(drag);
  await click(1000, 510);
  assert.deepEqual(await main(), ["Limb", -1]);
  for (const key of ["ArrowRight", "ArrowUp", "Delete", "Backspace"]) await page.press(key);
  await page.eval("$('remove').onclick()");
  await slide(60);
  await page.trace([[1000, 500]]); await page.trace([[1000, 500]]);
  await page.eval("stage.dispatchEvent(new MouseEvent('dblclick',{bubbles:true}))");
  await click(1000, 510, true);
  assert.deepEqual([await wood(), await steps(), await picks()], [was, [0, 0], {}]);
  // Neither a box nor Cmd+A takes its points.
  await go([[1050, 250], [1700, 850]]);
  assert.deepEqual(await picks(), { Twig: [0, 1, 2] });
  await click(1750, 200);
  await page.press("KeyA", { meta: true });
  assert.deepEqual(await picks(), { Trunk: [0, 1, 2, 3], Twig: [0, 1, 2] });
  // With points off it is selected and stays too.
  await click(1750, 200);
  await page.eval("$('nodes').checked=false;sync()");
  await go([[1000, 500], [1000, 600]]);
  assert.deepEqual([await wood(), await main()], [was, ["Limb", -1]]);
  assert.deepEqual(page.errors, []);
});

test("a branch moves without its locked twig, and without what grows from that", async () => {
  await fresh();
  await lock("Limb");
  const was = await places();
  await go([[900, 700], [900, 740]]);
  assert.deepEqual(Object.keys(by(was, await places())), ["Trunk"]);
  await undo();
  await page.eval("delete m.groups[1].lock;m.groups[2].lock=true;sync();draw()");
  await go([[1000, 500], [1000, 530]]);
  assert.deepEqual(Object.keys(by(was, await places())), ["Limb"]);
});

test("a lock is kept in the project and changes nothing on the output", async () => {
  await fresh();
  await page.until("drafted()"); await page.eval("applyMap()"); await page.until("!hasDraft()&&!wantApply");
  const before = await page.eval("JSON.stringify(air.mask)+latest");
  await click(1000, 510);
  await page.press("KeyL");
  assert.equal(await page.eval("hasDraft()"), false, "no draft from a lock");
  assert.equal(await page.eval("queueField();JSON.stringify(air.mask)+latest"), before, "and no new map");
  const read = "(p=>[p.mask.groups.map(s=>s.lock),p.draft&&p.draft.mask.groups.map(s=>s.lock)])";
  assert.deepEqual(await page.eval(`${read}(upgradeProject(JSON.parse(JSON.stringify(snapshot()))))`), [[null, true, null, null], null]);
  await page.eval("showProject(upgradeProject(JSON.parse(JSON.stringify(snapshot()))),null,false);setEditing(true);setStep(3)");
  assert.deepEqual([await locked(), await page.eval("hasDraft()")], [["Limb"], false]);
  // With a draft both masks have it, and it is still there after “Discard”.
  await page.eval("m.groups[2].p[2][0]+=5;sync()");
  assert.deepEqual(await page.eval(`${read}(snapshot())`), [[null, true, null, null], [null, true, null, null]]);
  await page.eval("dropDraft()");
  assert.deepEqual(await locked(), ["Limb"]);
  // Only true is a lock; a file without the mark gets none.
  assert.deepEqual(await page.eval("(()=>{const p=JSON.parse(JSON.stringify(snapshot()));p.mask.groups[0].lock='yes';p.mask.groups[1].lock=false;return upgradeProject(p).mask.groups.map(s=>'lock' in s)})()"), [false, false, false, false]);
  assert.deepEqual(page.errors, []);
});

test("the slider changes several points by the same amount and a branch in proportion, as one step", async () => {
  await fresh();
  await page.eval("m.groups[1].p.forEach((p,i)=>p[2]=[20,12,4][i]);sync();draw()");
  await click(1000, 510);
  assert.deepEqual(await page.eval("[$('radiusWord').textContent,+$('radius').value,$('radius').disabled]"), ["Thickness of the branch", 20, false]);
  await slide(25, 30);
  assert.deepEqual([await radii("Limb"), await steps()], [[30, 18, 6], [1, 0]]);
  await slide(1, 30);
  assert.deepEqual(await radii("Limb"), [30, 18, 6], "to the end and back keeps the taper");
  await slide(70);
  assert.deepEqual(await radii("Limb"), [70, 42, 14]);
  await page.eval("draw()"); await undo();
  assert.deepEqual(await radii("Limb"), [30, 18, 6]);
  await page.eval("m.groups[1].p.forEach((p,i)=>p[2]=[20,12,4][i]);m.groups[2].p.forEach((p,i)=>p[2]=[5,4,3][i]);sync();draw()");
  await click(1100, 500); await click(1200, 350, true);
  assert.equal(await page.eval("$('radiusWord').textContent"), "Radius of 4 points");
  const shown = await page.eval("+$('radius').value");
  await slide(shown + 6);
  assert.deepEqual([await radii("Limb"), await radii("Twig")], [[20, 18, 4], [11, 10, 9]]);
  await slide(1);
  for (const n of ["Limb", "Twig"]) assert.ok((await radii(n)).every((r) => r >= 1 && r <= 70));
  // Outlines have no radius.
  await click(1500, 700);
  assert.equal(await page.eval("$('radius').disabled"), true);
  assert.deepEqual(page.errors, []);
});

test("“Discard draft” leaves cutouts and their locks as they are", async () => {
  await fresh();
  await lock("Limb", "Cutout 1");
  await page.until("drafted()"); await page.eval("applyMap()"); await page.until("!hasDraft()&&!wantApply");
  await page.eval("m.groups[0].p[0][0]+=5;sync()");
  assert.equal(await page.eval("hasDraft()"), true);
  await page.eval("dropDraft()");
  assert.deepEqual([await page.eval("hasDraft()"), await page.eval("snapshot().mask.groups.map(s=>s.n)"), await locked()], [false, ["Trunk", "Limb", "Twig", "Cutout 1"], ["Limb", "Cutout 1"]]);
  // The applied map remembers them too, also when nothing is left of the draft.
  await page.eval("m={...m,groups:[]};sync();dropDraft()");
  assert.deepEqual([await page.eval("m.groups.length"), await locked()], [4, ["Limb", "Cutout 1"]]);
});

test("L again unlocks all that L has locked, with their points selected as before; a held L does it once", async () => {
  await fresh();
  await click(1300, 500); await click(1200, 350, true);
  const was = await picks();
  await page.press("KeyL");
  assert.deepEqual([await locked(), (await line())[0]], [["Limb", "Twig"], "2 branches · locked"]);
  await page.press("KeyL");
  assert.deepEqual([await locked(), await picks()], [[], was]);
  await page.down("KeyL"); await page.down("KeyL", { repeat: true }); await page.up("KeyL");
  assert.deepEqual(await locked(), ["Limb", "Twig"]);
  await click(1200, 350);
  assert.equal((await line())[0], "Twig · locked");
  await page.press("KeyL");
  assert.deepEqual(await locked(), ["Limb"], "a click means one again");
  await page.eval(`hover={at:[1000,500],alt:false};draw()`);
  assert.match(await page.eval("[...document.querySelectorAll('span,div,output')].map(e=>e.children.length?'':e.textContent).join('|')"), /Limb · locked\. Click it and press L/);
});
