// Selecting in step 3 of Map: a click takes a whole branch, its points can then be moved, and nothing that is not selected and seen is changed.
import assert from "node:assert/strict";
import test, { after } from "node:test";
import { buildPage, openPage } from "./tools.mjs";

const dir = buildPage();
let page;
after(() => page?.close());
const near = (a, b, by = 1.5) => assert.ok(Math.abs(a - b) <= by, `${a} is not ${b}`);
const TREE = [
  { n: "Trunk", poly: true, g: 0, p: [[850, 300], [950, 300], [950, 900], [850, 900]] },
  { n: "Limb", poly: false, g: 1, p: [[900, 500, 20], [1100, 500, 20], [1300, 500, 20]] },
  { n: "Twig", poly: false, g: 1, p: [[1200, 505, 5], [1200, 400, 4], [1200, 300, 3]] },
  { n: "Cutout 1", poly: true, cut: true, g: 2, p: [[1400, 600], [1600, 600], [1600, 800], [1400, 800]] },
];
/** That tree on step 3, in pixels of the picture, with nothing selected and no steps to undo. */
const fresh = async () => {
  page ??= await openPage({ still: true, keepMaps: true, dir });
  await page.eval(`createProject('blank').then(()=>{m.groups=${JSON.stringify(TREE)}.map(s=>({...s,p:s.p.map(([x,y,r])=>[...inv([x,y]),...(r?[r]:[])])}));m.on=[true,true,true,true];historyStack=[];future=[];if(typeof pickNone==='function')pickNone();$('nodes').checked=true;$('mode').selectedIndex=0;sync();document.activeElement?.blur();draw()})`);
};
const click = async (x, y, count = 1, to) => { await page.click("#stage", x, y, count, to); await page.eval("draw()"); };
const picked = () => page.eval("[choose()?.n??null,pointNo()]");
const steps = () => page.eval("[historyStack.length,future.length]");
const points = (n) => page.eval(`m.groups.find(s=>s.n==='${n}')?.p.map(p=>xy(p).map(v=>Math.round(v)))??null`);
const line = () => page.eval("$('branchNo').textContent");
/** Every place of the wood and the settings of the mask, to see that nothing changed. */
const mask = () => page.eval("JSON.stringify(m)");

test("a click selects a whole branch and shows its points; beside the wood and with Escape nothing is selected", async () => {
  await fresh();
  assert.deepEqual([await picked(), await line(), await page.eval("$('remove').disabled")], [[null, -1], "No selection", true]);
  await click(1000, 510);
  assert.deepEqual([await picked(), await line(), await page.eval("[$('remove').textContent,$('branch').value,pointsShown()]")], [["Limb", -1], "Limb", ["Remove branch", "1", true]]);
  await click(1100, 500);
  assert.deepEqual([await picked(), await line(), await page.eval("$('remove').textContent")], [["Limb", 1], "Limb · point 2 of 3", "Remove point"]);
  await page.press("Escape");
  assert.deepEqual(await picked(), [null, -1]);
  await click(900, 700);
  assert.deepEqual([await picked(), await page.eval("$('remove').textContent")], [["Trunk", -1], "Remove trunk"]);
  await click(1700, 200);
  assert.deepEqual(await picked(), [null, -1]);
  assert.deepEqual(await steps(), [0, 0], "selecting is no step");
  assert.deepEqual(page.errors, []);
});

test("where contours overlap a click takes the thinnest, a thin twig also from beside it, and a cutout last", async () => {
  await fresh();
  for (const [x, y, name] of [[1200, 495, "Twig"], [1208, 350, "Twig"], [910, 500, "Limb"], [900, 600, "Trunk"], [1500, 700, "Cutout 1"], [1230, 350, null]]) {
    await click(x, y);
    assert.equal((await picked())[0], name, `at ${x}, ${y}`);
  }
});

test("every contour of the sample can be selected by a click, in the smallest window too", async () => {
  await page.eval("createProject('sample').then(()=>{setEditing(true);setStep(3);draw()})");
  for (const w of [900, 1040, 1360]) {
    await page.width(w);
    const missed = await page.eval(`m.groups.filter(s=>m.on[s.g]&&s.g<2).filter(s=>{const l=s.poly?null:sample(s.p,false);const tries=l||Array.from({length:400},(_,i)=>{const b=shapeOf(s,m.width[s.g]).box;return [b[0]+(i%20+.5)/20*(b[2]-b[0]),b[1]+((i/20|0)+.5)/20*(b[3]-b[1])]});return !tries.some(p=>contourAt(m,p,onScreen(6))===s)}).map(s=>s.n)`);
    assert.deepEqual(missed, [], `at ${w}`);
  }
  await page.width(1360);
});

test("only points of the selected contour that are shown can be dragged; otherwise the branch moves as it is", async () => {
  // The same drag on a point of the limb, with something else before it.
  for (const [before, shown, name] of [[[], true, "nothing was selected"], [[900, 700], true, "another contour was selected"], [[1000, 510], false, "Points is off"], [[1000, 510], true, null]]) {
    await fresh();
    if (before.length) await click(...before);
    if (!shown) await page.eval("$('nodes').click();0");
    await click(1100, 500, 1, [40, 40]);
    // The mouse moved by 40 pixels of the screen, which are more in the picture.
    const by = 40 * await page.eval("W/stage.clientWidth"), limb = await points("Limb");
    [[900, 500], [1100, 500], [1300, 500]].forEach(([x, y], i) => {
      const d = name || i === 1 ? by : 0;
      near(limb[i][0], x + d, 2); near(limb[i][1], y + d, 2);
    });
    assert.deepEqual([await picked(), await steps()], [["Limb", name ? -1 : 1], [1, 0]]);
  }
  await fresh();
  await click(1000, 510);
  // 6 pixels of the screen around a point, 8 around the selected one.
  const px = await page.eval("W/stage.clientWidth");
  await click(1100, 500 + 7 * px);
  assert.deepEqual(await picked(), ["Limb", -1]);
  await click(1100, 500 + 5 * px);
  assert.deepEqual(await picked(), ["Limb", 1]);
  await click(1100, 500 + 7 * px);
  assert.deepEqual(await picked(), ["Limb", 1]);
  await click(1100, 500, 1, [40, 40]);
  const [a, b, c] = await points("Limb");
  assert.deepEqual([a, c], [[900, 500], [1300, 500]]);
  near(b[0], 1100 + 40 * px, 2); near(b[1], 500 + 40 * px, 2);
  assert.deepEqual(await steps(), [1, 0]);
});

test("a click on a point, a drag that comes back and a touched slider are no steps, and Redo survives them", async () => {
  await fresh();
  await click(1000, 510);
  await click(1100, 500, 1, [40, 40]);
  await page.press("KeyZ", { meta: true });
  assert.deepEqual(await steps(), [0, 1]);
  await click(1100, 500);
  await click(1100, 500, 1, [1, 1]);
  await page.eval("for(const id of ['radius','width','dx']){$(id).onpointerdown();$(id).onkeydown({code:'ArrowLeft'})}");
  await page.trace([[1100, 500], [1200, 560], [1100, 500]]);
  assert.deepEqual(await steps(), [0, 1]);
  await page.eval("draw()");
  await page.press("KeyZ", { meta: true, shift: true });
  assert.deepEqual(await steps(), [1, 0]);
  // A slider is one step from the touch to the release.
  await page.eval("$('radius').onpointerdown();for(const v of [12,14,18]){$('radius').value=v;$('radius').oninput()}");
  assert.deepEqual([await steps(), await page.eval("choose().p[pointNo()][2]")], [[2, 0], 18]);
  await page.eval("draw()");
  await page.press("KeyZ", { meta: true });
  assert.equal(await page.eval("choose().p[pointNo()][2]"), 20);
});

test("Escape, Undo, another window, a cancelled pointer and leaving the step put a dragged point back, without a trace", async () => {
  for (const [how, run] of [["Escape", () => page.press("Escape")], ["undo", () => page.press("KeyZ", { meta: true })], ["blur", () => page.eval("dispatchEvent(new Event('blur'));0")], ["cancel", () => page.eval("stage.dispatchEvent(new PointerEvent('pointercancel',{bubbles:true}));0")], ["step", () => page.eval("setStep(2);setStep(3)")], ["tab", () => page.eval("setEditing(false);setEditing(true)")]]) {
    await fresh();
    await click(1000, 510);
    const was = await mask();
    await page.trace([[1100, 500], [1150, 560], [1200, 600]], { up: false });
    await page.eval("draw()");
    assert.notEqual(await mask(), was);
    await page.press("Delete");
    await run();
    assert.equal(await mask(), was, how);
    await page.letGo();
    assert.deepEqual([await mask(), await steps(), await picked()], [was, [0, 0], ["Limb", 1]], how);
  }
  assert.deepEqual(page.errors, []);
});

test("Undo and Redo bring the selection of their moment with them, and never one that is not there", async () => {
  await fresh();
  await click(1200, 350);
  await click(1200, 400, 1, [30, 0]);
  await page.press("Escape");
  await click(1000, 510);
  await page.press("Delete");
  assert.deepEqual([await points("Limb"), await picked()], [null, [null, -1]]);
  await page.press("KeyZ", { meta: true });
  assert.deepEqual([await picked(), await steps()], [["Limb", -1], [1, 1]]);
  await page.press("KeyZ", { meta: true });
  assert.deepEqual([await picked(), await points("Twig")], [["Twig", 1], [[1200, 505], [1200, 400], [1200, 300]]]);
  await page.eval("draw()");
  await page.press("KeyZ", { meta: true, shift: true });
  await page.eval("draw()");
  await page.press("KeyZ", { meta: true, shift: true });
  assert.deepEqual([await picked(), await page.eval("m.groups.length")], [[null, -1], 3]);
});

test("a new project, a cleared mask and Discard leave nothing selected that is gone", async () => {
  await fresh();
  await click(1000, 510);
  await click(1100, 500);
  await page.eval("dropDraft()");
  assert.deepEqual(await picked(), [null, -1]);
  await page.eval("draw();$('undo').click()");
  assert.deepEqual([await picked(), await page.eval("m.groups.includes(choose())")], [["Limb", 1], true]);
  await page.eval("$('reset').click()");
  assert.deepEqual([await picked(), await line()], [[null, -1], "No wood drawn yet"]);
  await fresh();
  await click(1000, 510);
  await page.eval("createProject('blank')");
  assert.deepEqual(await picked(), [null, -1]);
  for (const key of ["Delete", "ArrowLeft"]) await page.press(key);
  assert.deepEqual(await page.eval("[m.groups.length,historyStack.length]"), [0, 0]);
});

test("a hidden zone is not selected, clicked, listed or changed by a key", async () => {
  await fresh();
  await click(1000, 510);
  await page.eval("$('g1').click();0");
  assert.deepEqual(await picked(), [null, -1]);
  const was = await mask();
  await click(1200, 350);
  for (const key of ["Delete", "ArrowLeft"]) await page.press(key);
  assert.deepEqual([await mask(), await picked()], [was, [null, -1]]);
  assert.deepEqual(await page.eval("[...$('branch').options].map(o=>o.disabled)"), [false, true, true, false]);
  const names = [];
  for (let i = 0; i < 3; i++) names.push(await page.eval("$('branchNext').click();choose().n"));
  assert.deepEqual(names, ["Trunk", "Cutout 1", "Trunk"]);
});

test("contours change in step 3 only, and not in the view of the photo alone", async () => {
  await fresh();
  await click(1000, 510);
  const was = await mask();
  for (const where of ["setStep(2)", "setStep(5)", "setStep(3);$('mode').selectedIndex=3"]) {
    await page.eval(where + ";draw()");
    await click(1100, 500, 1, [40, 0]);
    await click(1050, 500, 2);
    for (const key of ["ArrowRight", "Delete"]) await page.press(key);
    await page.eval("$('remove').click()");
    assert.deepEqual([await mask(), await steps()], [was, [0, 0]], where);
  }
  // Blackout works all the while.
  await page.press("KeyB");
  assert.equal(await page.eval("black"), true);
  await page.press("KeyB");
});

test("Delete takes the point, or the whole branch and only that; the arrows move what is selected", async () => {
  await fresh();
  await click(1000, 510);
  await page.press("ArrowRight", { shift: true });
  assert.deepEqual([await points("Limb"), await steps()], [[[910, 500], [1110, 500], [1310, 500]], [1, 0]]);
  await click(1110, 500);
  await page.press("ArrowUp", { shift: true });
  assert.deepEqual(await points("Limb"), [[910, 500], [1110, 490], [1310, 500]]);
  await page.press("Delete");
  assert.deepEqual([await points("Limb"), await page.eval("$('remove').textContent")], [[[910, 500], [1310, 500]], "Remove branch"]);
  await page.press("Escape");
  await click(1200, 350);
  await page.down("Delete");
  for (let i = 0; i < 5; i++) await page.down("Delete", { repeat: true });
  await page.up("Delete");
  assert.deepEqual(await page.eval("m.groups.map(s=>s.n)"), ["Trunk", "Limb", "Cutout 1"]);
  assert.match(await page.eval("$('msg').textContent"), /“Twig” removed\. Undo/);
});

test("a double-click adds a point on the line of the selected branch, and none on a point or beside", async () => {
  await fresh();
  await click(1000, 500, 2);
  assert.deepEqual([(await points("Limb")).length, await picked(), await steps()], [3, ["Limb", -1], [0, 0]], "it was not selected before");
  await click(1000, 500, 2);
  assert.deepEqual([(await points("Limb")).length, await picked(), await steps()], [4, ["Limb", 1], [1, 0]]);
  await click(1000, 500, 2);
  await click(1700, 200, 2);
  assert.deepEqual([(await points("Limb")).length, await steps()], [4, [1, 0]]);
});

test("the width of a zone can be set with nothing selected: that of the branches", async () => {
  await fresh();
  assert.deepEqual(await page.eval("[$('zoneName').textContent,$('width').disabled,$('radius').disabled]"), ["Whole zone · Branches", false, true]);
  await page.eval("$('width').onpointerdown();$('width').value=120;$('width').oninput()");
  assert.deepEqual([await page.eval("m.width"), await steps()], [[1, 1.2, 1, 1], [1, 0]]);
});

test("the radius slider and the Remove button rest where contours cannot be changed", async () => {
  await fresh();
  await click(1000, 510);
  await click(1100, 500);
  const off = () => page.eval("draw();[$('radius').disabled,$('remove').disabled]");
  assert.deepEqual(await off(), [false, false]);
  const was = await mask();
  for (const [there, back] of [["$('mode').selectedIndex=3;$('mode').onchange()", "$('mode').selectedIndex=0;$('mode').onchange()"], ["$('setRoot').click()", "penCancel()"]]) {
    await page.eval(there + ";0");
    assert.deepEqual(await off(), [true, true], there);
    await page.eval("$('radius').onpointerdown();$('radius').value=3;$('radius').oninput()");
    assert.deepEqual([await mask(), await steps()], [was, [0, 0]], there);
    await page.eval(back + ";0");
    assert.deepEqual(await off(), [false, false], there);
  }
  await page.eval("setEditing(false);setEditing(true)");
  assert.deepEqual(await off(), [false, false]);
});

test("a drag of any point of the sample that comes back to its pixel is no step", async () => {
  await page.eval("createProject('sample').then(()=>{setEditing(true);setStep(3);future=[copy(m)];draw()})");
  const bad = await page.eval(`(()=>{let bad=0,all=0;const b=stage.getBoundingClientRect(),send=(type,x,y,buttons)=>stage.dispatchEvent(new PointerEvent(type,{bubbles:true,pointerId:1,button:type==='pointermove'?-1:0,buttons,clientX:x,clientY:y})),real=stage.setPointerCapture;stage.setPointerCapture=()=>{};
   for(const s of seen())s.p.forEach((v,i)=>{pickPoint(s,i);const [x,y]=xy(v),X=Math.round(b.x+x*b.width/1920),Y=Math.round(b.y+y*b.height/1080);if(Math.hypot(b.x+x*b.width/1920-X,b.y+y*b.height/1080-Y)>5)return;
    all++;send('pointerdown',X,Y,1);send('pointermove',X+37,Y+21,1);if(!drag?.moved)bad+=1000;send('pointermove',X,Y,1);send('pointerup',X,Y,0);if(historyStack.length){bad++;historyStack=[]}});
   stage.setPointerCapture=real;return [bad,all,future.length]})()`);
  assert.ok(bad[1] > 150, `${bad[1]} points`);
  assert.deepEqual([bad[0], bad[2]], [0, 1]);
});

test("Redo during a drag waits, and the drag is one step", async () => {
  await fresh();
  await click(1000, 510);
  await click(1100, 500, 1, [40, 40]);
  await page.press("KeyZ", { meta: true });
  await page.eval("draw()");
  await page.trace([[1300, 500], [1330, 560], [1350, 600]], { up: false });
  await page.eval("draw()");
  await page.press("KeyZ", { meta: true, shift: true });
  assert.deepEqual(await steps(), [0, 1]);
  await page.letGo();
  assert.deepEqual([await steps(), (await points("Limb"))[2]], [[1, 0], [1350, 600]]);
  await page.eval("draw()");
  await page.press("KeyZ", { meta: true });
  assert.deepEqual([(await points("Limb"))[2], await steps()], [[1300, 500], [0, 1]]);
});

test("a double-click on the line of the selected contour goes into it, beside its outline and under others too", async () => {
  const px = await page.eval("W/stage.clientWidth");
  for (const [name, at, places] of [
    ["Trunk", [900, 700], [[950, 700], [950 + 5 * px, 700], [950 - 5 * px, 700], [950, 500]]],
    ["Cutout 1", [1500, 700], [[1400, 700], [1400 - 4 * px, 700]]],
    ["Limb", [1000, 510], [[1200, 500]]],
  ]) for (const [x, y] of places) {
    await fresh();
    // The outline of a closed contour is a curve through its points: take the place on it.
    await click(...at);
    const [X, Y] = await page.eval(`(()=>{const s=choose(),l=sample(s.p,s.poly).map(xy),q=l.filter(p=>Math.abs(p[1]-${y})<3&&Math.abs(p[0]-${x})<40)[0];return s.poly?[q[0]+${x}-${name === "Trunk" ? 950 : 1400},${y}]:[${x},${y}]})()`);
    const n = (await points(name)).length;
    await click(X, Y, 2);
    assert.deepEqual([(await points(name)).length, (await picked())[0], await steps()], [n + 1, name, [1, 0]], `${name} at ${x}, ${y}`);
  }
});

test("with Points off a selected point becomes the whole branch, for the keys too", async () => {
  await fresh();
  await click(1000, 510);
  await click(1100, 500);
  await page.eval("$('nodes').click();$('nodes').blur()");
  assert.deepEqual(await picked(), ["Limb", -1]);
  await page.press("ArrowRight", { shift: true });
  assert.deepEqual(await points("Limb"), [[910, 500], [1110, 500], [1310, 500]]);
  await page.eval("$('nodes').click();draw()");
  await click(1110, 500);
  await page.press("ArrowUp", { shift: true });
  await page.eval("$('nodes').click();$('nodes').blur();draw()");
  await page.press("KeyZ", { meta: true });
  assert.deepEqual(await picked(), ["Limb", -1], "Undo brings no hidden point");
});

test("an arrow held across a click is a step of its own", async () => {
  await fresh();
  await click(1000, 510);
  await page.trace([[1100, 500], [1100, 500]], { up: false });
  await page.down("ArrowRight");
  await page.letGo();
  assert.deepEqual(await steps(), [0, 0]);
  for (let i = 0; i < 4; i++) await page.down("ArrowRight", { repeat: true });
  await page.up("ArrowRight");
  assert.deepEqual(await steps(), [1, 0]);
  await page.eval("draw()");
  await page.press("KeyZ", { meta: true });
  assert.deepEqual((await points("Limb"))[1], [1100, 500]);
});

test("a thin twig that lies on thick wood is taken from 6 pixels beside its middle too", async () => {
  await fresh();
  await page.eval("m.groups.push({n:'Thread',poly:false,g:1,p:[[...inv([870,650]),2],[...inv([870,800]),2]]});sync()");
  const px = await page.eval("W/stage.clientWidth");
  for (const [off, name] of [[0, "Thread"], [5, "Thread"], [8, "Trunk"]]) {
    await click(870 + off * px, 720);
    assert.equal((await picked())[0], name, `${off} pixels beside`);
  }
});

test("with Points off a double-click adds nothing, on a point or on the line", async () => {
  await fresh();
  await click(1000, 510);
  await page.eval("$('nodes').click();$('nodes').blur();draw()");
  const was = await mask();
  for (const x of [1100, 1000]) await click(x, 500, 2);
  assert.deepEqual([await mask(), await steps(), await picked()], [was, [0, 0], ["Limb", -1]]);
});

test("a slow double-click counts as this Mac says, not by a time of the page", async () => {
  await fresh();
  await click(1000, 510);
  // The presses come at once; for the page they are a second apart.
  await page.eval("window.realNow=performance.now.bind(performance);let n=0;stage.addEventListener('pointerdown',window.later=()=>{n+=1000},true);performance.now=()=>realNow()+n;0");
  await click(1200, 500, 2);
  await page.eval("delete performance.now;stage.removeEventListener('pointerdown',later,true);0");
  assert.deepEqual([(await points("Limb")).length, (await picked())[0], (await points("Twig")).length], [4, "Limb", 3]);
});

test("a double-click within reach of the selected point adds none beside it", async () => {
  await fresh();
  await click(1000, 510);
  await click(1100, 500);
  const px = await page.eval("W/stage.clientWidth");
  await click(1100 + 7 * px, 500, 2);
  assert.deepEqual([(await points("Limb")).length, await steps()], [3, [0, 0]]);
});

test("a double-click that sets the root is one step and adds no point", async () => {
  await fresh();
  await click(1000, 510);
  await page.press("KeyR");
  await click(1000, 500, 2);
  assert.deepEqual([(await points("Limb")).length, await steps(), await page.eval("!!m.root&&!rooting")], [3, [1, 0], true]);
});
