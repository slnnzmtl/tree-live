// The freehand tool of the Map tab: a branch is traced over the photo with the button held.
import assert from "node:assert/strict";
import test, { after } from "node:test";
import { buildPage, openPage } from "./tools.mjs";

const dir = buildPage();
let page;
/** A blank project on step 3 of Map, with the tools as they are on a Mac that never used them. */
const fresh = async () => {
  page ??= await openPage({ still: true, keepMaps: true, dir });
  await page.eval("if(typeof brush==='object'){brush.start=16;brush.tip=5;Object.assign(again,{free:true,branch:false})}createProject('blank').then(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)))).then(()=>{document.activeElement?.blur();draw()})");
};
after(() => page?.close());
const limb = Array.from({ length: 30 }, (_, i) => [500 + 25 * i, 700 - 260 * Math.sin((i / 29) * 1.5)]);
const state = () => page.eval("[m.groups.length,pen?.kind??null,!!pen?.raw,historyStack.length,future.length]");
const button = (id) => page.click(`#${id}`, 8, 8);

test("holding the button traces a branch: one contour, one undo step, thin at the tip, close to the hand", async () => {
  await fresh();
  await button("drawBranch");
  await page.trace(limb);
  assert.equal(await page.eval("m.groups.length"), 1, "one branch from one line");
  const [s] = await page.eval("m.groups.map(s=>({...s,p:s.p.map(q=>[...xy(q),q[2]]),line:sample(s.p,false).map(xy)}))");
  assert.deepEqual([s.n, s.g, s.poly, s.p[0][2], s.p.at(-1)[2]], ["Branch 1", 1, false, 16, 5]);
  assert.ok(s.p.length < 14, `${s.p.length} points`);
  for (const [x, y] of limb) {
    const d = Math.min(...s.line.map((q) => Math.hypot(q[0] - x, q[1] - y)));
    assert.ok(d < 6, `${d} from the hand at ${x}`);
  }
  assert.deepEqual(await state(), [1, "free", false, 1, 0]);
  assert.equal(await page.eval("projectProblem(snapshot())"), "");
  // The tool stays, so the next branch needs no button; Undo takes back branches and keeps the tool.
  await page.trace([[500, 300], [700, 300], [900, 250]]);
  assert.deepEqual([await state(), await page.eval("m.groups.indexOf(choose())")], [[2, "free", false, 2, 0], 1]);
  await page.press("KeyZ", { meta: true });
  assert.deepEqual(await state(), [1, "free", false, 1, 1]);
  await page.eval("draw()");
  await page.press("KeyZ", { meta: true, shift: true });
  assert.deepEqual(await state(), [2, "free", false, 2, 0]);
  await page.press("Escape");
  assert.deepEqual(await state(), [2, null, false, 2, 0]);
  assert.deepEqual(page.errors, []);
});

test("nothing reaches the mask or the map before the button is let go, and the mask is not painted again meanwhile", async () => {
  await fresh();
  await page.until("!working&&!jobs.draft");
  await page.press("KeyD");
  await page.eval("draw();window.asked=0;window.painted=0;window.realRender=render;render=(...a)=>{if(a[0]===mask)painted++;realRender(...a)};window.realPump=pump;pump=()=>{asked++;realPump()};0");
  await page.trace(limb, { up: false });
  await page.eval("draw()");
  assert.deepEqual([await state(), await page.eval("[asked,painted,pen.raw.length>20]")], [[0, "free", true, 0, 0], [0, 0, true]]);
  assert.ok(await page.eval("(()=>{const p=xy(pen.raw[12]),q=[p[0]*view.k+view.x,p[1]*view.k+view.y];return ctx.getImageData(...q.map(Math.round),1,1).data[1]>60})()"), "the brush is seen while tracing");
  await page.letGo();
  await page.eval("draw();render=realRender;pump=realPump;0");
  assert.equal((await state())[0], 1);
});

test("Escape, Undo, another window and leaving the step drop a line that is being traced, without a trace", async () => {
  await fresh();
  for (const [how, stays] of [["Escape", "free"], ["undo", "free"], ["blur", "free"], ["lost", "free"], ["cancel", "free"], ["step", null], ["tab", null]]) {
    await page.press("KeyD");
    await page.trace(limb, { up: false });
    await page.eval("draw()");
    if (how === "Escape") await page.press("Escape");
    if (how === "undo") await page.press("KeyZ", { meta: true });
    if (how === "blur") await page.eval("dispatchEvent(new Event('blur'));0");
    if (how === "lost") await page.eval("loseOutput('Syphon stopped answering.');lost='';0");
    if (how === "step") await page.eval("setStep(2);setStep(3)");
    if (how === "cancel") await page.eval("stage.dispatchEvent(new PointerEvent('pointercancel',{bubbles:true}));0");
    if (how === "tab") await page.eval("setEditing(false);setEditing(true)");
    await page.letGo();
    assert.deepEqual(await state(), [0, stays, false, 0, 0], how);
  }
  assert.deepEqual(page.errors, []);
});

test("a click alone draws nothing and says how it works; V and Escape end the tool", async () => {
  await fresh();
  for (const key of ["KeyV", "Escape"]) {
    await page.press("KeyD");
    await page.click("#stage", 600, 600);
    assert.deepEqual(await state(), [0, "free", false, 0, 0]);
    assert.match(await page.eval("$('msg').textContent"), /Hold the button/);
    await page.press(key);
    assert.deepEqual(await state(), [0, null, false, 0, 0], key);
  }
});

test("Keep drawing is on for tracing and off for the pen, can be changed for each, and is remembered with the thickness", async () => {
  await fresh();
  await button("drawBranch");
  assert.equal(await page.eval("$('again').checked"), true);
  await page.eval("$('again').click()");
  await page.trace(limb);
  assert.deepEqual(await state(), [1, null, false, 1, 0]);
  await button("drawPen");
  assert.equal(await page.eval("$('again').checked"), false);
  await page.eval("$('again').click();$('startR').value=30;$('startR').oninput();$('tipR').value=8;$('tipR').oninput()");
  for (const p of [[400, 300], [600, 320]]) await page.click("#stage", ...p);
  await page.press("Enter");
  assert.deepEqual([await state(), await page.eval("m.groups[1].p.map(p=>p[2])")], [[2, "branch", false, 2, 0], [30, 8]]);
  // The next one has no points yet, so Undo takes back the last.
  await page.press("KeyZ", { meta: true });
  assert.deepEqual(await state(), [1, "branch", false, 1, 1]);
  await page.eval("draw()");
  await page.press("KeyZ", { meta: true, shift: true });
  assert.deepEqual(await state(), [2, "branch", false, 2, 0], "and Redo brings it back");
  await page.reload();
  assert.deepEqual(await page.eval("[brush,again]"), [{ start: 30, tip: 8 }, { free: false, branch: true }]);
  await page.eval("localStorage.removeItem(BRUSH);setEditing(true)");
});

test("zoomed in, the branch lies where it was traced and follows more closely; Space pans; a full mask refuses", async () => {
  await fresh();
  await page.eval("zoom(4);draw()");
  await page.press("KeyD");
  const line = [[850, 560], [900, 520], [960, 530], [1050, 500]];
  await page.trace(line);
  const ends = await page.eval("[m.groups[0].p[0],m.groups[0].p.at(-1)].map(xy)");
  [line[0], line.at(-1)].forEach((p, i) => [0, 1].forEach((k) => assert.ok(Math.abs(ends[i][k] - p[k]) < 1, `${ends[i]}, wanted ${p}`)));
  const x = await page.eval("view.x");
  await page.down("Space");
  await page.trace(line);
  await page.up("Space");
  assert.equal((await state())[0], 1);
  assert.notEqual(await page.eval("view.x"), x);
  await page.eval("zoom(.01);m.groups=Array.from({length:150},(_,i)=>({n:'B'+i,g:1,poly:false,p:[[900,500,9],[1000,400,5]]}));sync();draw();$('msg').textContent='';0");
  await page.trace(limb);
  assert.deepEqual([(await state())[0], await page.eval("$('msg').textContent")], [150, "The mask is full: it holds 150 contours."]);
});

test("Backspace takes back a point, ends an empty pen or trunk, and never takes a finished branch", async () => {
  await fresh();
  for (const key of ["KeyT", "KeyP"]) {
    await page.press(key);
    await page.click("#stage", 600, 600);
    await page.press("Backspace");
    assert.equal((await state())[1], key === "KeyT" ? "trunk" : "branch");
    await page.press("Backspace");
    assert.equal((await state())[1], null, key);
  }
  await page.press("KeyD");
  await page.trace(limb);
  await page.press("Backspace");
  assert.deepEqual(await state(), [1, "free", false, 1, 0]);
});

test("a release the page did not hear of ends the line there", async () => {
  await fresh();
  await page.press("KeyD");
  await page.trace(limb, { up: false });
  await page.eval("stage.dispatchEvent(new PointerEvent('pointermove',{bubbles:true,clientX:30,clientY:400,buttons:0}));0");
  assert.deepEqual(await state(), [1, "free", false, 1, 0]);
  const [x, y] = await page.eval("xy(m.groups[0].p.at(-1))");
  assert.ok(Math.hypot(x - limb.at(-1)[0], y - limb.at(-1)[1]) < 3, `${x}, ${y}`);
  await page.letGo();
  assert.equal((await state())[0], 1);
});

test("the mask is painted again for every change of it or of the view, and for nothing else", async () => {
  await fresh();
  await page.press("KeyD");
  await page.trace(limb);
  await page.eval("draw();window.realRender=render;render=(...a)=>{if(a[0]===mask)painted++;realRender(...a)};0");
  const painted = (change) => page.eval(`window.painted=0;${change};draw();draw();painted`);
  for (const change of ["m.width[1]=1.2", "m.edge[1]=6", "m.on[1]=false", "m.on[1]=true", "m.dx=20", "m.groups[0].p[0][0]+=9", "$('mode').selectedIndex=2", "$('mode').selectedIndex=0", "mask.dispatchEvent(new Event('contextrestored'))"]) assert.equal(await painted(change), 1, change);
  assert.equal(await painted("zoom(2);$('opacity').value=30"), 0);
  await page.eval("render=realRender;0");
});
