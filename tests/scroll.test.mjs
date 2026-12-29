// Zooming and moving the view in Map: pinching, two fingers on a trackpad, and the wheel of a mouse.
import assert from "node:assert/strict";
import test, { after } from "node:test";
import { buildPage, openPage } from "./tools.mjs";

const dir = buildPage();
let page;
after(() => page?.close());
const near = (got, want, by, what = "") => assert.ok(Math.abs(got - want) <= by, `${what} ${got}, wanted ${want}`);
/** Step 3 with one limb, the whole picture in view. fine: what the app says of the device; undefined is a browser, where nobody says. */
const fresh = async (fine) => {
  page ??= await openPage({ still: true, keepMaps: true, dir });
  await page.eval(`createProject('blank').then(()=>{setEditing(true);setStep(3);window.fineScroll=${fine};zoom(.01);m.groups=[{n:'Limb',poly:false,g:1,p:[[900,500,20],[1100,500,20],[1300,500,20]].map(([x,y,r])=>[...inv([x,y]),r])}];historyStack=[];sync();draw()})`);
};
/** Scroll over a place of the canvas, in its own pixels. Returns whether the page kept the event. */
const wheel = (dx, dy, { at = [960, 540], ctrl = false, meta = false } = {}) => page.eval(`(()=>{const b=stage.getBoundingClientRect(),e=new WheelEvent('wheel',{bubbles:true,cancelable:true,deltaX:${dx},deltaY:${dy},ctrlKey:${ctrl},metaKey:${meta},clientX:b.x+${at[0]}*b.width/1920,clientY:b.y+${at[1]}*b.height/1080});stage.dispatchEvent(e);draw();return e.defaultPrevented})()`);
/** What WebKit sends while two fingers pinch: the scale since they touched. */
const pinch = (scales, at = [960, 540]) => page.eval(`(()=>{const b=stage.getBoundingClientRect();const send=(type,scale)=>{const e=new Event(type,{bubbles:true,cancelable:true});Object.assign(e,{scale,clientX:b.x+${at[0]}*b.width/1920,clientY:b.y+${at[1]}*b.height/1080});stage.dispatchEvent(e);return e.defaultPrevented};
  const kept=[send('gesturestart',1),...${JSON.stringify(scales)}.map(s=>send('gesturechange',s)),send('gestureend',${scales.at(-1)})];draw();return kept.every(Boolean)})()`);
const view = () => page.eval("({...view})");
/** The place of the picture that lies under a place of the canvas. */
const under = (x, y) => page.eval(`[(${x}-view.x)/view.k,(${y}-view.y)/view.k]`);
const px = () => page.eval("1920/stage.clientWidth");

test("pinching zooms the view around the pointer, as far as the fingers go, from 100% to 900%", async () => {
  await fresh();
  const at = [1400, 300], place = await under(...at);
  assert.equal(await pinch([1.1, 1.6, 2], at), true, "the page keeps the gesture");
  near((await view()).k, 2, 1e-6);
  (await under(...at)).forEach((v, i) => near(v, place[i], 1e-6));
  await pinch([1.25, 1.5], at);
  near((await view()).k, 3, 1e-6, "a second one goes on from there:");
  // Past the end and back, the scale is again that of the fingers.
  await pinch([2, 6, 1.5], at);
  near((await view()).k, 4.5, 1e-6);
  await pinch([20]);
  assert.equal((await view()).k, 9);
  await pinch([0.01]);
  assert.deepEqual(await view(), { x: 0, y: 0, k: 1 });
  assert.equal(await page.eval("$('fit').textContent"), "100%");
});

test("two fingers on a trackpad move the view with them, and never off the picture", async () => {
  await fresh(true);
  assert.equal(await wheel(0, 50), true);
  assert.deepEqual(await view(), { x: 0, y: 0, k: 1 }, "nothing to move at 100%");
  await page.eval("zoom(3)");
  const was = await view(), u = await px();
  await wheel(30, -40);
  const now = await view();
  assert.equal(now.k, 3);
  near(now.x, was.x - 30 * u, 1e-6); near(now.y, was.y + 40 * u, 1e-6);
  await wheel(-9000, -9000);
  assert.deepEqual(await view(), { x: 0, y: 0, k: 3 });
  await wheel(9000, 9000);
  assert.deepEqual(await view(), { x: 1920 * -2, y: 1080 * -2, k: 3 });
  // Space + drag may have gone farther. From there it comes back, without a jump.
  await page.eval("view.x=200");
  await wheel(-10, 0);
  assert.equal((await view()).x, 200);
  await wheel(10, 0);
  near((await view()).x, 200 - 10 * u, 1e-6);
});

/** How far the picture is from filling the canvas, at worst of the two directions, in pixels of the canvas. */
const gap = ({ x, y, k }) => Math.max(0, x, y, 1920 * (1 - k) - x, 1080 * (1 - k) - y);

test("zooming out brings the picture back into place without leaving it or a jump, wherever the view was", async () => {
  for (const way of ["pinch", "ctrl"]) for (const corner of [[-9000, -9000], [9000, 9000]]) {
    await fresh(true);
    await page.eval("zoom(3)");
    await wheel(...corner);
    let last = await view();
    for (let i = 1; i <= 60 && last.k > 1; i++) {
      if (way === "pinch") await pinch([0.97]); else await wheel(0, 3, { ctrl: true });
      const now = await view();
      assert.ok(gap(now) < 1e-6, `${way}: ${JSON.stringify(now)}`);
      assert.ok(Math.hypot(now.x - last.x, now.y - last.y) < 200, `a jump from ${JSON.stringify(last)} to ${JSON.stringify(now)}`);
      last = now;
    }
    assert.deepEqual(last, { x: 0, y: 0, k: 1 });
  }
  // The same steps in and out end at 100% exactly.
  await fresh(true);
  for (const d of [-7, 7]) for (let i = 0; i < 20; i++) await wheel(0, d, { ctrl: true, at: d < 0 ? [300, 200] : [1500, 900] });
  assert.deepEqual(await view(), { x: 0, y: 0, k: 1 });
  // What Space + drag took off the picture comes back bit by bit.
  await page.eval("zoom(2);view.x=400;draw()");
  let last = await view();
  while (last.k > 1) {
    await pinch([0.95]);
    const now = await view();
    assert.ok(gap(now) <= gap(last) + 1e-6 && gap(last) - gap(now) < 80, `${JSON.stringify(last)} ${JSON.stringify(now)}`);
    last = now;
  }
  assert.deepEqual(last, { x: 0, y: 0, k: 1 });
});

test("a view that is dragged goes on from where a zoom has put it", async () => {
  await fresh(true);
  await page.eval("zoom(2)");
  await page.down("Space");
  await page.trace([[960, 540], [1000, 560]], { up: false });
  await pinch([2]);
  const was = await view();
  await page.eval(`(()=>{const b=stage.getBoundingClientRect(),[x,y]=hover.at;stage.dispatchEvent(new PointerEvent('pointermove',{bubbles:true,buttons:1,clientX:b.x+(x+10)*b.width/1920,clientY:b.y+y*b.height/1080}));return 0})()`);
  const now = await view();
  await page.letGo(); await page.up("Space");
  near(now.x - was.x, 10, 0.1); near(now.y - was.y, 0, 0.1);
});

test("the wheel of a mouse zooms step by step, and so does any scrolling where nobody knows the device", async () => {
  for (const fine of [false, undefined]) {
    await fresh(fine);
    await wheel(0, -40);
    near((await view()).k, 1.14, 1e-6, `${fine}:`);
    await wheel(0, -4);
    near((await view()).k, 1.14 ** 2, 1e-6);
    await wheel(0, 40);
    near((await view()).k, 1.14, 1e-6);
    await wheel(30, 0);
    near((await view()).k, 1.14, 1e-6, "sideways it does nothing:");
  }
});

test("with Cmd or Ctrl scrolling always zooms; that is also how a pinch comes in Chrome", async () => {
  for (const [fine, key] of [[true, { meta: true }], [true, { ctrl: true }], [undefined, { ctrl: true }], [false, { meta: true }]]) {
    await fresh(fine);
    const at = [600, 700], place = await under(...at);
    for (let i = 0; i < 5; i++) await wheel(0, -8, { ...key, at });
    const k = (await view()).k;
    assert.ok(k > 1.3 && k < 2.2, `${k}`);
    // A scroll has its place in whole pixels of the screen.
    (await under(...at)).forEach((v, i) => near(v, place[i], 2));
    await wheel(0, -4000, { ...key, at });
    assert.ok((await view()).k < k * 1.4, "one event is no jump");
  }
});

test("a drag, a box and a drawing go on where the pointer is when the view moves meanwhile", async () => {
  await fresh(true);
  await page.eval("zoom(2,[1100,500]);draw()");
  const limb = () => page.eval("m.groups[0].p.map(p=>xy(p).map(Math.round))"), was = await limb();
  await page.trace([[1000, 505], [1010, 520], [1020, 545]], { up: false });
  await wheel(40, 0);
  const u = await px();
  // The mouse has not moved on the screen, the picture has: the next movement of the hand brings the branch back under it.
  await page.eval(`(()=>{const b=stage.getBoundingClientRect(),[x,y]=hover.at;stage.dispatchEvent(new PointerEvent('pointermove',{bubbles:true,buttons:1,clientX:b.x+x*b.width/1920,clientY:b.y+y*b.height/1080}));return 0})()`);
  await page.letGo();
  const now = await limb();
  near(now[0][0] - was[0][0], 20 + 40 * u / 2, 2); near(now[0][1] - was[0][1], 40, 2);
  assert.equal(await page.eval("historyStack.length"), 1);
  await page.press("KeyP");
  await page.click("#stage", 600, 600);
  const first = await page.eval("xy(pen.p[0])");
  await wheel(25, 10);
  await pinch([1.3]);
  assert.deepEqual(await page.eval("xy(pen.p[0])"), first, "a placed point stays on its place of the photo");
  await page.press("Escape");
  assert.deepEqual(page.errors, []);
});
