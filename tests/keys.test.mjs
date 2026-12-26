// Key sequences. Tests that say "today" pin down behaviour
// that is known to be wrong and due to change: rewrite them with the fix.
import assert from "node:assert/strict";
import test, { after } from "node:test";
import { openPage } from "./tools.mjs";

let page;
const open = async () => {
  page ??= await openPage({ still: true });
  await page.eval("document.activeElement?.blur();editQueue('tree',false);if(black)$('black').click();strobeHold=false;select(0)");
};
after(() => page?.close());

test("B switches blackout while the BPM field has focus, and leaves the field alone", async () => {
  await open();
  const tempo = await page.eval("$('tempo').focus();$('tempo').value");
  assert.equal(await page.eval("document.activeElement.id"), "tempo");
  await page.press("KeyB");
  assert.equal(await page.eval("black"), true);
  await page.press("KeyB");
  assert.equal(await page.eval("black"), false);
  assert.deepEqual(await page.eval("[$('tempo').value,document.activeElement.id]"), [tempo, "tempo"]);
});

test("B switches blackout while a list has focus", async () => {
  await open();
  await page.eval("showPane('soundPane',true);$('device').focus()");
  assert.equal(await page.eval("document.activeElement.id"), "device");
  await page.press("KeyB");
  assert.equal(await page.eval("black"), true);
});

test("the other keys leave the show alone while the BPM field has focus", async () => {
  await open();
  await page.eval("$('tempo').focus()");
  await page.press("Digit5");
  await page.press("KeyS");
  assert.deepEqual(await page.eval("[scene,fxs.strobe]"), [0, false]);
});

test("holding B down switches blackout once", async () => {
  await open();
  await page.down("KeyB");
  await page.eval("dispatchEvent(new KeyboardEvent('keydown',{code:'KeyB',key:'b',repeat:true}))");
  assert.equal(await page.eval("black"), true);
  await page.up("KeyB");
  assert.equal(await page.eval("black"), true);
});

test("F holds the strobe, and letting go or leaving the window ends it", async () => {
  await open();
  await page.down("KeyF");
  assert.equal(await page.eval("strobeHold"), true);
  await page.up("KeyF");
  assert.equal(await page.eval("strobeHold"), false);
  await page.down("KeyF");
  assert.equal(await page.eval("strobeHold"), true);
  await page.eval("dispatchEvent(new Event('blur'))");
  assert.equal(await page.eval("strobeHold"), false);
  await page.up("KeyF");
  assert.equal(await page.eval("fxs.strobe"), false);
});

test("while the scene queue is edited, a digit works like its pad and the scene stays", async () => {
  await open();
  await page.eval("editQueue('tree',true)");
  const had = await page.eval("route.includes(4)");
  await page.press("Digit5");
  assert.deepEqual(await page.eval("[scene,route.includes(4)]"), [0, !had]);
  await page.press("Digit5");
  assert.deepEqual(await page.eval("[scene,route.includes(4)]"), [0, had]);
  await page.eval("editQueue('tree',false)");
  await page.press("Digit5");
  assert.deepEqual(await page.eval("[scene,route.includes(4)]"), [4, had]);
});

test("while the background queue is edited, Shift and a digit works like its pad and the background stays", async () => {
  await open();
  const [mode, on, had] = await page.eval("editQueue('back',true);[back.mode,back.on,back.auto.route.includes(6)]");
  assert.notEqual(mode, 6);
  await page.press("Digit7", { shift: true });
  assert.deepEqual(await page.eval("[back.mode,back.on,back.auto.route.includes(6)]"), [mode, on, !had]);
  await page.press("Digit7", { shift: true });
  await page.eval("editQueue('back',false)");
  await page.press("Digit7", { shift: true });
  assert.deepEqual(await page.eval("[back.mode,back.on,back.auto.route.includes(6)]"), [6, true, had]);
});

test("today a pad pressed while the queue is edited restarts the phrase", async () => {
  await open();
  assert.equal(await page.eval("(()=>{editQueue('tree',true);phrase=9;padTree(7);const r=phrase;padTree(7);return r})()"), 0);
});

test("in the mask editor digits and arrows leave the scene alone, and B still works", async () => {
  await open();
  await page.eval("setEditing(true);document.activeElement?.blur()");
  try {
    await page.press("Digit5");
    await page.press("ArrowRight");
    assert.equal(await page.eval("scene"), 0);
    await page.press("KeyB");
    assert.equal(await page.eval("black"), true);
  } finally { await page.eval("setEditing(false)"); }
});
