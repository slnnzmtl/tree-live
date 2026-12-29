import assert from "node:assert/strict";
import test, { after } from "node:test";
import { fixtures, layout } from "./cases.mjs";
import { buildPage, openPage } from "./tools.mjs";

// One page for the tests below, opened by the first that runs: a before() hook
// would open it even when --only matches nothing here, and after() would not close it.
const dir = buildPage();
let page;
const open = async () => (page ??= await openPage({ still: true, dir }));
after(() => page?.close());

test("the page starts, compiles the shader and draws", async () => {
  // The only page here that draws; it is closed again so that it does not hold up the others.
  const page = await openPage({ small: true, dir });
  try {
    assert.equal(await page.eval("$('warn').hidden"), true, await page.eval("$('warn').textContent"));
    assert.equal(await page.eval("names.length+'/'+backNames.length"), "24/11");
    assert.deepEqual(page.errors, []);
  } finally { page.close(); }
});

test("keys change the scene, the background and blackout", async () => {
  await open();
  await page.eval("select(0)");
  await page.press("ArrowRight");
  assert.equal(await page.eval("scene"), 1);
  await page.press("Digit3", { shift: true });
  assert.deepEqual(await page.eval("[back.on,back.mode]"), [true, 2]);
  await page.press("KeyB");
  assert.equal(await page.eval("black"), true);
  await page.press("KeyB");
  assert.equal(await page.eval("black"), false);
});

test("a settings file loads back as it was saved, with the strobe off", async () => {
  await open();
  await page.eval("select(16);setControl('tempo',128);back.on=true;backSelect(4);if(!fxs.strobe)$('strobe').click()");
  const saved = await page.eval("JSON.stringify(config())");
  await page.eval("select(2);setControl('tempo',90);backSelect(1)");
  await page.eval(`applyConfig(${saved})`);
  assert.deepEqual(JSON.parse(await page.eval("JSON.stringify(config())")), JSON.parse(saved));
  assert.equal(await page.eval("fxs.strobe"), false);
});

test("a settings file with missing or damaged accents still turns a running strobe off", async () => {
  await open();
  const left = await page.eval(`["missing","null","damaged","whole"].map(kind=>{
    const o=config();o.fx=kind==="whole"?o.fx:kind==="damaged"?{...o.fx,rate:"3"}:null;if(kind==="missing")delete o.fx;
    fxs.strobe=strobeHold=true;fxShow();applyConfig(o);
    return kind+":"+fxs.strobe+strobeHold+$("strobe").getAttribute("aria-pressed")})`);
  assert.deepEqual(left, ["missing", "null", "damaged", "whole"].map((kind) => kind + ":falsefalsefalse"));
});

test("one beat is singular", async () => {
  await open();
  const length = (v) => page.eval(`$('fade').value=${v};$('fade').oninput();[$('fadeO').textContent,(setControl('fade',${v}),0)||$('fadeO').textContent]`);
  assert.deepEqual(await length(1), ["1 beat", "1 beat"]);
  assert.deepEqual(await length(2), ["2 beats", "2 beats"]);
});

test("the page accepts every mask the picture tests use", async () => {
  await open();
  for (const [name, { map }] of Object.entries(fixtures)) assert.equal(await page.eval(`validMap(${JSON.stringify(map)})`), true, name);
});

test("in the Mac app every frame carries the numbers the renderer reads", async () => {
  const app = await openPage({ still: true, dir, native: true });
  try {
    await app.eval("$('syphon').click()");
    await app.until("sent.some(m=>m.kind==='atlas')&&sent.filter(m=>m.kind==='frame').length>2");
    const v = await app.eval("sent.findLast(m=>m.kind==='frame').v");
    assert.equal(v.length, Object.values(layout).flat().length);
    assert.ok(v.every(Number.isFinite), JSON.stringify(v));
    assert.deepEqual(app.errors, []);
  } finally { app.close(); }
});
