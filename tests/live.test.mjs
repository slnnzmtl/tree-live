// The Live tab: what the show runs on, the stills on the pads, and what stays in reach in a small window.
import assert from "node:assert/strict";
import test, { after } from "node:test";
import { buildPage, openPage } from "./tools.mjs";

const dir = buildPage();
let page;
const open = async () => (page ??= await openPage({ still: true, dir }));
after(() => page?.close());

test("a tempo that is half typed never reaches the show, the file or the project", async () => {
  await open();
  await page.eval("setControl('tempo',128);$('tempo').focus();$('tempo').select();0");
  await page.press("Digit9");
  // The browser types the digit only with text; what counts is the field and its event.
  for (const typed of ["", "9", "999"]) {
    await page.eval(`$('tempo').value='${typed}';$('tempo').dispatchEvent(new Event('input',{bubbles:true}))`);
    assert.deepEqual(await page.eval("[num('tempo'),config().values.tempo,snapshot().show.sliders.tempo]"), [128, "128", 128], typed);
  }
  await page.eval("$('tempo').value='90';$('tempo').dispatchEvent(new Event('input',{bubbles:true}))");
  assert.equal(await page.eval("num('tempo')"), 90);
  const leave = (v) => page.eval(`$('tempo').value='${v}';$('tempo').dispatchEvent(new Event('change',{bubbles:true}));[num('tempo'),$('tempo').value]`);
  assert.deepEqual(await leave(""), [90, "90"]);
  for (const v of ["1", "15", "999"]) assert.deepEqual(await leave(v), [90, "90"], v);
  await page.eval("$('bpmDown').click()");
  assert.deepEqual(await page.eval("[num('tempo'),$('tempo').value]"), [89, "89"]);
});

test("a slider, a double-click, a chip and a settings file all set the same value the show runs on", async () => {
  await open();
  await page.eval("$('gain').value=80;$('gain').dispatchEvent(new Event('input',{bubbles:true}))");
  assert.equal(await page.eval("vals.gain"), 80);
  await page.eval("$('gain').dispatchEvent(new Event('dblclick'))");
  assert.deepEqual(await page.eval("[vals.gain,$('gainO').textContent]"), [175, "175%"]);
  await page.eval("[...document.querySelector('.chips[data-for=motion]').children].find(b=>b.textContent==='Pump').click()");
  assert.equal(await page.eval("config().values.motion"), "pump");
  await page.eval("(()=>{const o=config();o.values.gain='60';o.values.auto='16';o.values.order='random';o.vignette=15;applyConfig(o)})()");
  assert.deepEqual(await page.eval("[num('gain'),+$('gain').value,$('gainO').textContent,num('auto'),vals.order,num('vignette'),$('vignetteO').textContent]"), [60, 60, "60%", 16, "random", 15, "15%"]);
});

test("the pads say what plays now and what comes next, and a layer that is off says what comes back", async () => {
  await open();
  await page.eval("vals.order='all';setControl('auto',64);setLanes(true,false);select(4);phrase=50.5;if(!paused)$('pause').click();showNext()");
  const cues = () => page.eval("buttons.map(b=>b.querySelector('.cue')).flatMap((c,i)=>c.hidden?[]:[[i,c.textContent]])");
  assert.deepEqual(await cues(), [[4, "NOW"], [5, "NEXT · 14"]]);
  await page.eval("setLanes(false,false);showNext()");
  assert.deepEqual(await cues(), [[4, "NOW"]]);
  const words = () => page.eval("layerWords(),['treeOnTxt','orbsOnTxt','backOnTxt'].map(id=>$(id).textContent)");
  await page.eval("back.on=true;backSelect(4);$('treeOn').click();$('orbsOn').click();$('backOn').click()");
  assert.deepEqual(await words(), ["Off → " + await page.eval("names[4]"), "Off → 5", "Off → " + await page.eval("backNames[4]")]);
  await page.eval("$('treeOn').click();$('orbsOn').click();$('backOn').click()");
  assert.deepEqual(await words(), ["On", "On", "On"]);
});

test("all pads and the controls for an emergency fit the window; the small one keeps the cue, time and Blackout in view", async () => {
  const p = await openPage({ still: true, dir });
  try {
    const low = (ids) => p.eval(`Math.max(...${JSON.stringify(ids)}.map(id=>$(id).getBoundingClientRect().bottom))`);
    for (const [w, h] of [[1360, 855], [1280, 800]]) {
      await p.width(w, h);
      const at = await low(["backBank"]);
      assert.ok(await low(["backBank", "bank", "black", "pause", "hit"]) <= h, `${w}×${h}`);
      // With every layer off and the longest names the pads stay where they are.
      await p.eval("for(const id of ['treeOn','orbsOn'])$(id).click();back.on=false;select(7);layerWords();setLanes(true,true);setControl('auto',128);setControl('motion','step');back.auto.seq=back.auto.mod=true;displayAuto();backShow();summaries()");
      assert.equal(await low(["backBank"]), at, `layers off at ${w}`);
      assert.ok(await p.eval("[...document.querySelectorAll('.layerHead')].every(h=>h.scrollWidth<=h.clientWidth+1)"), `the layer headers at ${w}`);
      assert.equal(await p.eval("document.querySelectorAll('.quick .autoTag:not([hidden])').length"), 4);
      assert.ok(await p.eval("[...document.querySelectorAll('.quick label')].every(l=>l.scrollWidth<=l.clientWidth+1)"), `the labels of Quick Mix at ${w}`);
      await p.eval("for(const id of ['treeOn','orbsOn'])$(id).click();setLanes(false,false)");
      assert.equal(await p.eval("document.documentElement.scrollWidth<=innerWidth"), true);
    }
    // A window this small starts with the details closed.
    await p.reload();
    assert.equal(await p.eval("$('details').hidden"), true);
    await p.eval("$('detailsBtn').click()");
    await p.reload();
    assert.equal(await p.eval("$('details').hidden"), false);
    // So are the sections in it.
    await p.eval("for(const id of ['fxPane','soundPane'])if(!paneOpen(id))heads.find(b=>b.dataset.pane===id).click()");
    await p.reload();
    assert.deepEqual(await p.eval("heads.map(b=>b.dataset.pane).filter(paneOpen)"), ["fxPane", "soundPane"]);
    await p.width(760, 550);
    assert.ok(await low(["black", "current", "nextWhen", "hit", "strobe", "pause", "tap"]) <= 550);
  } finally { p.close(); }
});

test("every pad gets a still of its scene on this tree, and the output's picture is not touched", async () => {
  const p = await openPage({ dir });
  try {
    await p.eval("gpu.width=160;gpu.height=90;gl.viewport(0,0,160,90);gl.uniform2f(sizeAt,160,90);0");
    await p.until("stillNo===24&&!stillWait");
    const sums = "stillPads.map(c=>c.getImageData(0,0,192,108).data.reduce((s,v,i)=>i%4===3?s:s+v,0))";
    const before = await p.eval(sums);
    assert.ok(before.every((s) => s > 20000), "no still is black: " + before);
    assert.equal(new Set(before).size, 24);
    assert.deepEqual(await p.eval("[gl.getParameter(gl.FRAMEBUFFER_BINDING),[...gl.getParameter(gl.VIEWPORT)],gl.getError()]"), [null, [0, 0, 160, 90], 0]);
    // One frame with a still and one without leave the same picture on the output.
    const pictures = await p.eval(`(()=>{const shot=()=>{const a=new Uint8Array(160*90*4);gl.readPixels(0,0,160,90,gl.RGBA,gl.UNSIGNED_BYTE,a);return a.reduce((s,v)=>(s*31+v)%1e9,7)},was=paused;paused=true;const real=stills,at=performance.now();
      frame(at);const one=shot();stillNo=3;stillAt=0;stillWait=null;frame(at);const two=shot();paused=was;return [one,two,stillNo]})()`);
    assert.equal(pictures[0], pictures[1]);
    assert.equal(pictures[2], 4);
    // Another map: the stills are made again.
    await p.eval("m.groups.splice(5);sync();showDraft();applyMap();0");
    await p.until("mapData===air.map&&!hasDraft()&&stillMap===mapData&&stillNo===24&&!stillWait");
    const after = await p.eval(sums);
    assert.ok(after.every((s, i) => s !== before[i]));
    assert.deepEqual(p.errors, []);
  } finally { p.close(); }
});
