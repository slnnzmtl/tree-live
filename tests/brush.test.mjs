// Thickness while drawing, the ring at the pointer, and placing and moving points of a drawing that is still open.
import assert from "node:assert/strict";
import test, { after } from "node:test";
import { buildPage, openPage } from "./tools.mjs";

const dir = buildPage();
let page;
after(() => page?.close());
const near = (got, want, by, what = "") => assert.ok(Math.abs(got - want) <= by, `${what} ${got}, wanted ${want}`);
/** A blank project with a level limb 20 px thick at y 500, or none, and nothing remembered of an earlier test. */
const fresh = async (wood = true) => {
  page ||= await openPage({ still: true, keepMaps: true, dir });
  await page.eval(`brush.start=16;brush.tip=5;Object.assign(again,{free:true,branch:false});attach.fit=true;createProject('blank').then(()=>{setEditing(true);m.groups=${wood}?[{n:'Limb',poly:false,g:1,p:[[1100,500,10],[1300,500,10],[1500,500,10]].map(([x,y,r])=>[...inv([x,y]),r])}]:[];sync();document.activeElement?.blur();draw()})`);
  await page.until("!working&&!jobs.draft&&!!draftMap");
};
const at = async (x, y) => { await page.click("#stage", x, y); };
/** Move the pointer without a button. */
const hover = (x, y, shift = false) => page.eval(`(()=>{const b=stage.getBoundingClientRect();stage.dispatchEvent(new PointerEvent('pointermove',{bubbles:true,shiftKey:${shift},clientX:b.x+(${x}*view.k+view.x)*b.width/1920,clientY:b.y+(${y}*view.k+view.y)*b.height/1080}));draw();return 0})()`);
/** The points of the open drawing, in output pixels. */
const open = () => page.eval("pen?pen.p.map(xy):null");
const same = (got, want, by = 1.5) => {
  assert.equal(got?.length, want.length, JSON.stringify(got));
  got.forEach((p, i) => [0, 1].forEach((k) => near(p[k], want[i][k], by, `point ${i}:`)));
};
const brush = () => page.eval("[brush.start,brush.tip]");
const lit = () => page.eval("[0,1,2].map(i=>$('brush'+i).classList.contains('active'))");

test("1, 2 and 3 and their buttons set the thickness of a new branch, light up, and are remembered", async () => {
  await fresh(false);
  await page.press("KeyD");
  assert.deepEqual(await lit(), [false, true, false]);
  for (const [key, want, on] of [["Digit1", [28, 12], 0], ["Digit3", [7, 2], 2], ["Digit2", [16, 5], 1]]) {
    await page.press(key);
    assert.deepEqual(await brush(), want);
    assert.deepEqual(await lit(), [0, 1, 2].map((i) => i === on));
  }
  await page.eval("$('brush0').click()");
  assert.deepEqual(await page.eval("[$('startR').value,$('tipR').value,document.activeElement===$('brush0')]"), ["28", "12", false]);
  await page.trace([[400, 300], [500, 320], [700, 300]]);
  assert.deepEqual(await page.eval("(p=>[p[0][2],p.at(-1)[2]])(m.groups.at(-1).p)"), [28, 12]);
  assert.deepEqual(await page.eval("(({start,tip})=>[start,tip])(JSON.parse(localStorage.getItem(BRUSH)))"), [28, 12]);
  await page.eval("$('startR').value=30;$('startR').oninput()");
  assert.deepEqual(await lit(), [false, false, false]);
});

test("the brackets make a branch thinner or thicker within the limits, also under way, and leave the background alone", async () => {
  await fresh(false);
  const back = await page.eval("JSON.stringify([back.mode,back.on,scene])");
  await page.press("KeyP");
  await at(400, 300); await at(600, 300);
  const shape = () => page.eval("penShape().p.map(p=>p[2])");
  const was = await shape();
  await page.press("BracketRight");
  const more = await shape();
  assert.ok(more[0] > was[0] && more[1] > was[1], `${more} after ${was}`);
  await page.press("BracketLeft"); await page.press("BracketLeft");
  const less = await shape();
  assert.ok(less[0] < was[0] && less[1] < was[1], `${less} after ${was}`);
  for (let i = 0; i < 40; i++) await page.down("BracketRight", { repeat: i > 0 });
  assert.deepEqual(await brush(), [70, 70]);
  for (let i = 0; i < 50; i++) await page.down("BracketLeft", { repeat: true });
  await page.up("BracketLeft");
  assert.deepEqual(await brush(), [1, 1]);
  await page.press("BracketRight");
  assert.deepEqual(await brush(), [1.5, 1.5], "it gets thicker again from the thinnest");
  await page.press("Digit3", { shift: true });
  assert.deepEqual(await brush(), [7, 2], "also with Shift held for a straight line");
  await page.eval("setBrush(1.5,1.5)");
  await page.press("Escape");
  await page.press("BracketRight"); await page.press("Digit1");
  assert.deepEqual(await brush(), [1.5, 1.5], "only while a branch is drawn");
  await page.press("KeyT");
  await page.press("Digit1");
  assert.deepEqual(await brush(), [1.5, 1.5], "a trunk has no thickness");
  assert.equal(await page.eval("JSON.stringify([back.mode,back.on,scene])"), back);
});

test("the ring is as thick as the branch will start, on wood, beside it and with a wider zone", async () => {
  await fresh();
  await page.press("KeyD");
  // The ring is the widest circle that is painted around the dot.
  const ring = () => page.eval("(()=>{let r=0;const real=ctx.arc;ctx.arc=function(x,y,n,...a){r=Math.max(r,n);return real.call(this,x,y,n,...a)};draw();delete ctx.arc;return r})()");
  await page.press("Digit1");
  for (const [x, y, width] of [[500, 800, 1], [500, 800, 1.5], [1300, 500, 1], [1300, 500, 1.5]]) {
    await page.eval(`m.width[1]=${width};sync()`);
    await hover(x, y);
    const seen = await ring();
    await page.trace([[x, y], [x, y + 60], [x + 10, y + 180]]);
    // Half the distance between the two edges of the new branch at its start.
    const half = await page.eval("(()=>{const q=polygon(m.groups.at(-1),m.width[1]);return dist(xy(q[0]),xy(q.at(-1)))/2})()");
    near(seen, half, 0.6, `at ${x}, ${y}, width ${width}:`);
    await page.eval("$('undo').click()");
  }
  await page.eval("m.width[1]=1;sync()");
  await hover(500, 800);
  // White and dark can be told from any photo.
  assert.ok(await ring() > 25);
});

test("holding the button moves the new point until it is let go; a hand that trembles does not", async () => {
  await fresh(false);
  await page.press("KeyP");
  await at(400, 300);
  await page.trace([[600, 300], [640, 360], [700, 400]], { up: false });
  same(await open(), [[400, 300], [700, 400]]);
  await page.letGo();
  await hover(900, 700);
  same(await open(), [[400, 300], [700, 400]]);
  await page.trace([[900, 420], [902, 421]]);
  same(await open(), [[400, 300], [700, 400], [900, 420]], 1);
  await page.press("Enter");
  assert.equal(await page.eval("m.groups.at(-1).p.length"), 3);
  await page.press("KeyT");
  for (const p of [[900, 900], [950, 700]]) await at(...p);
  await page.trace([[1000, 700], [1050, 760]]);
  same(await open(), [[900, 900], [950, 700], [1050, 760]]);
  await page.press("Escape");
});

test("a placed point can be dragged while the drawing is open, and Esc, Undo and another window put it back", async () => {
  await fresh(false);
  await page.press("KeyP");
  const points = [[400, 300], [600, 300], [800, 300]];
  for (const p of points) await at(...p);
  await page.trace([[600, 300], [610, 340], [620, 400]]);
  points[1] = [620, 400];
  same(await open(), points);
  await at(620, 400);
  same(await open(), points);
  for (const drop of [() => page.press("Escape"), () => page.press("KeyZ", { meta: true }), () => page.eval("dispatchEvent(new Event('blur'));0")]) {
    await page.trace([[620, 400], [700, 500]], { up: false });
    same(await open(), [points[0], [700, 500], points[2]]);
    await drop();
    same(await open(), points);
    await page.letGo();
    same(await open(), points);
    // One that was only just placed goes, and no more than that.
    await page.trace([[900, 600], [950, 650]], { up: false });
    assert.equal((await open()).length, 4);
    await drop();
    same(await open(), points);
    await page.letGo();
  }
  assert.equal(await page.eval("m.groups.length+historyStack.length"), 0);
  await page.press("Enter");
  assert.equal(await page.eval("m.groups[0].p.length"), 3);
});

test("the first point of a branch follows the wood while it is dragged, and goes back to its start", async () => {
  await fresh();
  await page.press("KeyP");
  await at(1300, 516);
  await at(1340, 640);
  const start = (await open())[0], cap = await page.eval("pen.from.cap");
  assert.ok(start[1] < 510);
  await page.trace([[start[0], start[1]], [1250, 700]], { up: false });
  same([(await open())[0]], [[1250, 700]]);
  assert.equal(await page.eval("pen.from.cap===Infinity"), true, "away from wood it is as thick as set");
  await page.press("Escape");
  same(await open(), [start, [1340, 640]], 0.1);
  assert.equal(await page.eval("pen.from.cap"), cap);
  await page.letGo();
  await page.trace([[start[0], start[1]], [1400, 516]]);
  const moved = (await open())[0];
  near(moved[0], 1400, 3);
  assert.ok(moved[1] < 510, `${moved} is inside the limb`);
  // Zoomed in, the place that was pressed is far from the wood. The point moves from where it is seen all the same.
  await page.press("Escape");
  await page.press("KeyP");
  await at(1300, 516); await at(1340, 640);
  const u = await page.eval("zoom(3,[1300,510]);draw();1920/stage.clientWidth/view.k");
  const from = (await open())[0];
  await page.trace([from, [from[0] + 4 * u, from[1]]]);
  same([(await open())[0]], [[from[0] + 4 * u, from[1]]]);
  assert.equal(await page.eval("holds(pen.from)"), true);
  // With Option it is exactly at the pointer, also beside the wood; a cancelled pointer puts it back.
  const held = (await open())[0], to = [1300, 530];
  await page.trace([held, [1300, 525]], { up: false });
  await page.eval(`(()=>{const b=stage.getBoundingClientRect();stage.dispatchEvent(new PointerEvent('pointermove',{bubbles:true,altKey:true,buttons:1,clientX:b.x+(${to[0]}*view.k+view.x)*b.width/1920,clientY:b.y+(${to[1]}*view.k+view.y)*b.height/1080}));return 0})()`);
  same([(await open())[0]], [to]);
  await page.eval("stage.dispatchEvent(new PointerEvent('pointercancel',{bubbles:true}));0");
  same([(await open())[0]], [held], 0.1);
  await page.letGo();
  await page.press("Escape");
  await page.eval("zoom(.01);draw()");
});

test("Shift keeps a segment to steps of 45 degrees, in the preview and in the point", async () => {
  await fresh(false);
  await page.press("KeyP");
  await at(600, 500);
  const turn = ([a, b]) => (Math.atan2(b[1] - a[1], b[0] - a[0]) * 180) / Math.PI;
  for (const [to, want] of [[[800, 530], 0], [[770, 640], 45], [[590, 700], 90], [[430, 350], -135]]) {
    await hover(...to, true);
    const seen = await page.eval("(()=>{const real=penShape;let p;penShape=q=>{p=q||p;return real(q)};draw();penShape=real;return p.map(v=>xy(v))})()");
    near(turn(seen), want, 0.1, "preview:");
    await page.trace([to], { shift: true });
    const p = await open();
    near(turn(p), want, 0.1, "point:");
    same(p, seen, 1.5);
    await page.press("Backspace");
  }
  // Held, and without Shift the same place is free.
  await page.trace([[700, 560], [800, 530]], { shift: true });
  near(turn(await open()), 0, 0.1);
  await page.press("Backspace");
  await at(800, 530);
  same(await open(), [[600, 500], [800, 530]]);
  await page.press("Escape");
});

test("points may lie close together; only a click on the last one adds none, nor does a double-click", async () => {
  await fresh(false);
  await page.press("KeyP");
  // Steps in pixels of the screen.
  const u = await page.eval("1920/stage.clientWidth");
  await at(400, 300); await at(600, 300);
  await at(600 + 2 * u, 300);
  assert.equal((await open()).length, 2);
  await at(600 + 4.2 * u, 300);
  assert.equal((await open()).length, 3);
  await page.click("#stage", 800, 300, 2);
  assert.equal(await page.eval("pen"), null);
  assert.equal(await page.eval("m.groups[0].p.length"), 4);
  // The hand slips by four pixels between the two clicks.
  await page.press("KeyP");
  await at(400, 600); await at(600, 600); await at(600 + 4.2 * u, 600);
  await page.eval("stage.dispatchEvent(new MouseEvent('dblclick',{bubbles:true}));0");
  assert.equal(await page.eval("m.groups[1].p.length"), 2);
  assert.deepEqual(page.errors, []);
});
