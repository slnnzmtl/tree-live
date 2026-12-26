// Key sequences as 2.0 handles them. Tests that say "today" pin down behaviour
// that is known to be wrong and due to change: rewrite them with the fix.
import assert from "node:assert/strict";
import test, { after } from "node:test";
import { openPage } from "./tools.mjs";

let page;
const open = async () => {
  page ??= await openPage();
  await page.eval("document.activeElement?.blur();editQueue('tree',false);if(black)$('black').click();strobeHold=false;select(0)");
};
after(() => page?.close());

test("today B does nothing while the BPM field has focus, and works again after it", async () => {
  await open();
  await page.eval("$('tempo').focus()");
  assert.equal(await page.eval("document.activeElement.id"), "tempo");
  await page.press("KeyB");
  assert.equal(await page.eval("black"), false);
  await page.eval("$('tempo').blur()");
  await page.press("KeyB");
  assert.equal(await page.eval("black"), true);
});

test("today B does nothing while a list has focus", async () => {
  await open();
  await page.eval("showPane('soundPane',true);$('device').focus()");
  assert.equal(await page.eval("document.activeElement.id"), "device");
  await page.press("KeyB");
  assert.equal(await page.eval("black"), false);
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

test("today, while the queue is edited, a digit still plays its scene and a pad restarts the phrase", async () => {
  await open();
  await page.eval("editQueue('tree',true)");
  await page.press("Digit5");
  assert.equal(await page.eval("scene"), 4);
  const [scene, phrase, inQueue] = await page.eval("(()=>{phrase=9;const had=route.includes(7);padTree(7);const r=[scene,phrase,route.includes(7)!==had];padTree(7);return r})()");
  assert.deepEqual([scene, phrase, inQueue], [4, 0, true]);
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
