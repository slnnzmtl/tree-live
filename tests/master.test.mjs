// Master brightness: one level for the whole picture. It belongs to the room, so it stays on this computer and out of every file.
import assert from "node:assert/strict";
import test, { after } from "node:test";
import { blackouts, fixtures, frames, pack, unpack } from "./cases.mjs";
import { buildPage, draw, openPage } from "./tools.mjs";

const dir = buildPage();
let page;
const open = async () => (page ??= await openPage({ still: true, keepMaps: true, dir }));
after(() => page?.close());

const frame = "(()=>{let v;const real=sendFrame;sendFrame=x=>{v=x};frame(performance.now());sendFrame=real;return v})()";
const sent = (p) => p.eval(`${frame}[FRAME['show.master']]`);
const slide = (p, v) => p.eval(`$('master').value=${v};$('master').dispatchEvent(new Event('input',{bubbles:true}));$('master').dispatchEvent(new Event('change',{bubbles:true}));0`);
const close = (a, b) => assert.ok(Math.abs(a - b) < 1e-6, `${a} is not ${b}`);

test("master brightness dims every pixel alike, whatever is on", () => {
  // Everything at once, so bright that much of it is at the limit, which is where a level put in too early shows.
  const full = blackouts.map(([name, f]) => [name, { ...f, "show.master": 1, "knobs.gain": 1.75, "backA.gain": 1.5 }]);
  const list = Object.entries({ ...frames("built-in", full), ...frames("built-in") });
  const dimmed = (f, level) => pack({ ...unpack(f), "show.master": level });
  for (const level of [0.5, 0.1]) {
    const { pictures } = draw(fixtures["built-in"].map, list.flatMap(([, f]) => [f, dimmed(f, level)]), 320);
    list.forEach(([name], n) => {
      const bright = pictures[n * 2], dim = pictures[n * 2 + 1];
      let worst = 0;
      for (let i = 0; i < bright.length; i++) if (i % 4 < 3) worst = Math.max(worst, Math.abs(bright[i] * level - dim[i]));
      assert.ok(worst <= 1.01, `${name} at ${level}: off by ${worst.toFixed(1)} of 255`);
    });
  }
});

test("the master slider sets the level of the whole output, and a double-click brings back 100%", async () => {
  await open();
  assert.deepEqual(await page.eval("[$('master').value,$('masterO').textContent,document.querySelector('.quick input').id]"), ["100", "100%", "master"]);
  close(await sent(page), 1);
  await slide(page, 40);
  close(await sent(page), 0.4);
  assert.equal(await page.eval("$('masterO').textContent"), "40%");
  await slide(page, 0);
  assert.equal(await sent(page), 0);
  await page.eval("$('master').dispatchEvent(new MouseEvent('dblclick'))");
  close(await sent(page), 1);
  assert.equal(await page.eval("$('masterO').textContent"), "100%");
});

test("Blackout is black at any master level, and Restore brings that level back", async () => {
  await open();
  await slide(page, 30);
  await page.eval("$('black').click()");
  assert.equal(await sent(page), 0);
  // Moving it in the dark lights nothing.
  await slide(page, 60);
  assert.equal(await sent(page), 0);
  await page.eval("$('black').click()");
  close(await sent(page), 0.6);
  await slide(page, 100);
});

test("the white mask and the outline ignore the master level; the draft of the show follows it", async () => {
  await open();
  await slide(page, 20);
  try {
    await page.eval("setEditing(true);m.groups[0].p[0][0]+=5;sync();0");
    for (const [id, level] of [["outWhite", 1], ["outOutline", 1], ["outDraft", 0.2]]) {
      await page.eval(`$('${id}').click()`);
      await page.until("onDraft()");
      close(await sent(page), level);
    }
  } finally {
    await page.eval("$('outProgram').click();setEditing(false)");
    await slide(page, 100);
  }
});

test("the header says the master level on every tab while it is under 100%, and only then", async () => {
  await open();
  const says = () => page.eval("(showOutput(),$('airLevel').getClientRects().length?$('airLevel').textContent:'')");
  assert.equal(await says(), "");
  await slide(page, 40);
  for (const go of ["openSequence()", "setEditing(true)", "setEditing(false)"]) {
    await page.eval(go);
    assert.equal(await says(), "· 40%", go);
  }
  await slide(page, 0);
  assert.equal(await says(), "· 0%");
  // Where it has no effect it is not said.
  await page.eval("$('black').click()");
  assert.equal(await says(), "");
  await page.eval("$('black').click()");
  // Nothing in the header is pushed out of the window or onto something else.
  try {
    for (const w of [1181, 1230, 1280, 1360, 1461]) {
      await page.width(w);
      assert.deepEqual(await page.eval(`(()=>{showOutput();$('airTo').textContent='Disconnected';const e=[...document.querySelectorAll('header>*')].map(e=>e.getBoundingClientRect()).filter(r=>r.width);const out=[document.documentElement.scrollWidth<=innerWidth,e.every((r,i)=>!i||r.top>=e[i-1].bottom||r.left>=e[i-1].right-1)];airShown='';showOutput();return out})()`), [true, true], `at ${w}`);
    }
  } finally {
    await page.width(1360);
    await slide(page, 100);
  }
});

test("the next look and the stills stay bright when the master is down", async () => {
  await open();
  await slide(page, 0);
  assert.deepEqual(await page.eval("[lookFrame(nextPair())[FRAME['show.master']],lookFrame(darkPair())[FRAME['show.master']]]"), [1, 1]);
  await slide(page, 100);
});

test("the master slider is in reach in every layout of Live, and works where Preview puts it", async () => {
  const p = await openPage({ still: true, keepMaps: true, dir, storage: { "treelive2.layout": "preview" }, width: 1360 });
  try {
    await slide(p, 50);
    for (const [w, h] of [[1280, 720], [1440, 900]])
      for (const k of ["preview", "simple", "standard", "performance", "preview"]) {
        await p.width(w, h);
        await p.eval(`setLayout('${k}');fillBars();0`);
        const [inside, cut, fill, box] = await p.eval("(()=>{const l=$('master').closest('.sl'),r=l.getBoundingClientRect(),f=l.querySelector('.fill').getBoundingClientRect();return [r.width>60&&r.left>=0&&r.top>=0&&r.right<=innerWidth&&r.bottom<=innerHeight,[l,...l.querySelectorAll('span')].some(e=>e.scrollWidth>e.clientWidth+1&&e.getClientRects().length),Math.round(f.width/r.width*100),(b=>b.className||b.id)(l.parentElement.closest('section,#creAutoBox'))]})()");
        assert.deepEqual([inside, cut], [true, false], `${k} at ${w}×${h}`);
        assert.ok(Math.abs(fill - 50) <= 1, `filled to ${fill}`);
        assert.match(box, k === "preview" ? /hits/ : k === "simple" ? /creAutoBox/ : /quick/);
      }
  } finally { p.close(); }
});

test("the master level stays on this computer: it survives a reload, and no file holds it or changes it", async () => {
  const p = await openPage({ still: true, keepMaps: true, dir, storage: { "treelive2.master": "35" } });
  try {
    close(await sent(p), 0.35);
    assert.equal(await p.eval("$('master').value"), "35");
    const before = await p.eval("JSON.stringify([snapshot().show,config()])");
    await slide(p, 70);
    assert.equal(await p.eval("localStorage.getItem('treelive2.master')"), "70");
    assert.equal(await p.eval("JSON.stringify([snapshot().show,config()])"), before);
    await p.eval("applyConfig(config())");
    close(await sent(p), 0.7);
    await p.eval("applyConfig(projectSettings(newProject('Other')))");
    close(await sent(p), 0.7);
  } finally { p.close(); }
  // What is not a level is not taken.
  await open();
  assert.deepEqual(await page.eval("[null,'','abc','-5','400','NaN','12.5','0','100'].map(masterOf)"), [100, 100, 100, 100, 100, 100, 12.5, 0, 100]);
});

test("the Mac app is sent the same master level", async () => {
  const p = await openPage({ still: true, keepMaps: true, native: true, dir });
  try {
    await slide(p, 25);
    close(await sent(p), 0.25);
  } finally { p.close(); }
});

