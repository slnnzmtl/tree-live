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

test("the pads say what plays now and what comes next; Queue view shows the places in the queue and is off at first", async () => {
  await open();
  await page.eval("vals.order='all';setControl('auto',64);setLanes(true,false);select(4);phrase=50.5;if(!paused)$('pause').click();showNext()");
  const cues = (pads = "buttons") => page.eval(`${pads}.map(b=>b.querySelector('.cue')).flatMap((c,i)=>c.hidden?[]:[[i,c.textContent]])`);
  assert.deepEqual(await cues(), [[4, "NOW"], [5, "NEXT"]]);
  await page.eval("setLanes(false,false);showNext()");
  assert.deepEqual(await cues(), [[4, "NOW"]]);
  assert.deepEqual(await page.eval("[buttons,backPads].map(l=>l.map(b=>b.querySelector('kbd')?.textContent??'').join(' ').trim())"), ["1 2 3 4 5 6 7 8 9 0 − =", "⇧1 ⇧2 ⇧3 ⇧4 ⇧5 ⇧6 ⇧7 ⇧8 ⇧9 ⇧0"]);
  // The number of the scene is gone from the pad.
  assert.equal(await page.eval("buttons[12].innerText.trim()"), await page.eval("names[12]"));
  const places = () => page.eval("[buttons,backPads].map(l=>[l.flatMap((b,i)=>{const q=b.querySelector('.q');return q.hidden?[]:[[i,q.textContent]]}),l.filter(b=>b.classList.contains('outside')).length])");
  await page.eval("vals.order='set';route=[3,12];Object.assign(back.auto,{link:'queue',order:'set',route:[7]});displayAuto();backShow()");
  assert.deepEqual(await places(), [[[], 0], [[], 0]]);
  await page.eval("$('queueView').click()");
  assert.deepEqual(await places(), [[[[3, "1"], [12, "2"]], 22], [[[7, "1"]], 10]]);
  // A layer that goes by no queue has nothing outside of it.
  await page.eval("vals.order='all';back.auto.link='scene';displayAuto();backShow()");
  assert.deepEqual(await places(), [[[], 0], [[], 0]]);
  await page.eval("$('queueView').click();$('pause').click()");
});

test("each deck says what plays, what comes next and when, and what its two lanes do", async () => {
  await open();
  // Nothing moves on between setting a state and reading it.
  await page.eval("frame=()=>{};setEditing(false);for(const k of ['tree','orbs'])parts[k]=true;partsShow();vals.order='set';route=[4,12];setControl('auto',64);setControl('motion','tide');setControl('period',16);setLanes(true,true);select(4);phrase=48;Object.assign(back.auto,{seq:true,mod:false,link:'queue',order:'all',span:32});back.on=true;backSelect(2);backPhrase=8;if(!paused)$('pause').click();paused=false;0");
  const tree = () => page.eval("displayAuto(),showNext(),showFills(),['nowNum','current','nextWhen','nextName','tSeqSum','tModSay'].map(id=>$(id).textContent)");
  const ground = () => page.eval("backShow(),backShowNext(),showFills(),['backNum','backNowName','backNext','backNextName','bSeqSum','bModSay'].map(id=>$(id).textContent)");
  const [abyss, serpent] = await page.eval("[names[4],names[12]]");
  const [b2, b3, b5] = await page.eval("[backNames[2],backNames[3],backNames[5]]");
  assert.deepEqual(await tree(), ["NOW · 05", abyss, "NEXT · 16 BEATS", serpent, "64 beats · Queue", "Tide · 16"]);
  assert.deepEqual(await ground(), ["NOW · 03", b2, "NEXT · 24 BEATS", b3, "32 beats · All", "Off"]);
  assert.deepEqual(await page.eval("['tNextFill','bNextFill'].map(id=>$(id).style.width)"), ["75%", "25%"]);
  await page.eval("back.auto.link='scene';back.auto.pairs[12]=5;0");
  assert.deepEqual(await ground(), ["NOW · 03", b2, "NEXT · WITH THE TREE", b5, "With the tree", "Off"]);
  assert.equal(await page.eval("$('bNextFill').style.width"), "75%");
  await page.eval("paused=true");
  assert.equal((await tree())[2], "NEXT · PAUSED AT 16 BEATS");
  await page.eval("paused=false;route=[];0");
  assert.deepEqual((await tree()).slice(2, 4), ["NEXT", "Queue is empty"]);
  assert.equal(await page.eval("$('tNextFill').style.width"), "0%");
  await page.eval("vals.order='random';route=[4,12,13];bag=[];0");
  assert.equal((await tree())[3], "Random");
  await page.eval("outMode='white'");
  assert.equal((await tree())[3], "Waits for Program");
  assert.equal((await ground())[3], "Waits for Program");
  await page.eval("outMode='program';setLanes(false,false);backLanes(false,false)");
  assert.deepEqual((await tree()).slice(2), ["NEXT", "By hand", "Off: you change it", "Off"]);
  assert.deepEqual((await ground()).slice(2), ["NEXT", "By hand", "Off: you change it", "Off"]);
  // Switching the tree's lane alone changes what the background waits for: no redraw is asked for here.
  await page.eval("Object.assign(back.auto,{seq:true,link:'scene'});vals.order='random';bag=[];setLanes(true,false);backShow();backShowNext()");
  const follows = (seq) => page.eval(`setLanes(${seq},false);backShowNext();$('backNextName').textContent`);
  assert.deepEqual([await follows(true), await follows(false), await follows(true)], ["With the scene", "With your scene", "With the scene"]);
  await page.eval("backLanes(false,false);setLanes(false,false)");
  // A layer that is off says what comes back.
  await page.eval("$('treeOn').click();$('backOn').click();$('orbsOn').click();layerWords()");
  assert.deepEqual((await tree()).slice(0, 2), ["OFF · COMES BACK WITH 05", abyss]);
  assert.deepEqual([(await ground())[0], (await ground())[3]], ["OFF · COMES BACK WITH 03", "Layer is off"]);
  assert.deepEqual(await page.eval("['treeOn','orbsOn','backOn'].map(id=>$(id).title)"), ["Off. Comes back with " + abyss, "Off. Comes back with 5 circles", "Off. Comes back with " + b2]);
  await page.eval("$('treeOn').click();$('backOn').click();$('orbsOn').click();0");
  // The lanes are switches, and A turns both off and on again.
  await page.eval("$('tSeqPill').click();$('tModPill').click()");
  const lanes = () => page.eval("['tSeqPill','tModPill','arm'].map(id=>$(id).getAttribute('aria-checked'))");
  assert.deepEqual(await lanes(), ["true", "true", "true"]);
  await page.press("KeyA");
  assert.deepEqual(await lanes(), ["false", "false", "false"]);
  await page.press("KeyA");
  assert.deepEqual(await lanes(), ["true", "true", "true"]);
  page.close(); page = null;
});

// The page has seen how tall what sticks to its top is now.
const settle = (p) => p.until("getComputedStyle(document.documentElement).getPropertyValue('--top')===$('top').offsetHeight+'px'");

test("all pads and the controls for an emergency fit the window; the small one keeps the cue, time and Blackout in view", async () => {
  const p = await openPage({ still: true, dir });
  try {
    const low = (ids) => p.eval(`Math.max(...${JSON.stringify(ids)}.map(id=>$(id).getBoundingClientRect().bottom))`);
    const settled = () => settle(p);
    for (const [w, h] of [[1360, 855], [1280, 800]]) {
      await p.width(w, h);
      await settled();
      const at = await low(["backBank"]);
      assert.ok(await low(["backBank", "bank", "black", "pause", "hit"]) <= h, `${w}×${h}`);
      // With every layer off and the longest names the pads stay where they are.
      await p.eval("for(const id of ['treeOn','orbsOn'])$(id).click();back.on=false;select(7);layerWords();setLanes(true,true);setControl('auto',128);setControl('motion','step');back.auto.seq=back.auto.mod=true;displayAuto();backShow();summaries()");
      assert.equal(await low(["backBank"]), at, `layers off at ${w}`);
      assert.ok(await p.eval("[...document.querySelectorAll('.layerHead,.deck,.deckHead,.laneSw,.laneSw span,#timeBar,.phraseHead,.hits button')].every(h=>h.scrollWidth<=h.clientWidth+1)"), `the headers, decks and strip at ${w}`);
      assert.deepEqual(await p.eval("[...buttons,...backPads].map(b=>b.querySelector('b')).filter(b=>b.scrollWidth>b.clientWidth).map(b=>b.textContent)"), [], `the names on the pads at ${w}`);
      const deck = await p.eval("[$('gpu').getBoundingClientRect().bottom,$('backNow').getBoundingClientRect().bottom,$('bank').getBoundingClientRect().top]");
      assert.ok(Math.max(deck[0], deck[1]) < deck[2], `the decks end above the pads at ${w}`);
      // The line about a queue that waits takes its room from the pads.
      if (h === 855) { await p.eval("seqEdit(d=>{d.order='set';d.route=[1,2]},'tree');applyNext('tree');seqShow()"); await p.until("$('seqBar').offsetHeight>0"); await settled(); assert.ok(await low(["backBank"]) <= h, "with a queue that waits"); await p.eval("seqForget();seqShow()"); await settled(); }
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
    // Six pads in a row where eight are too narrow to read, and three in the narrowest window.
    for (const [w, n] of [[1181, 8], [1100, 6], [760, 3]]) {
      await p.width(w, 800);
      assert.deepEqual(await p.eval("['bank'].map(id=>getComputedStyle($(id)).gridTemplateColumns.split(' ').length)"), [n]);
      assert.deepEqual(await p.eval("[...buttons,...backPads].map(b=>b.querySelector('b')).filter(b=>b.scrollWidth>b.clientWidth).map(b=>b.textContent)"), [], `the names on the pads at ${w}`);
      assert.equal(await p.eval("document.documentElement.scrollWidth<=innerWidth"), true);
    }
    await p.width(760, 550);
    assert.ok(await low(["black", "current", "nextWhen", "hit", "strobe", "pause", "tap"]) <= 550);
  } finally { p.close(); }
});

test("every pad gets a still of its scene or background on this tree, and the output's picture is not touched", async () => {
  const p = await openPage({ dir });
  try {
    await p.eval("gpu.width=160;gpu.height=90;gl.viewport(0,0,160,90);gl.uniform2f(sizeAt,160,90);0");
    await p.until("stillNo===35&&!stillWait");
    const sums = "stillPads.map(c=>c.getImageData(0,0,192,108).data.reduce((s,v,i)=>i%4===3?s:s+v,0))";
    const before = await p.eval(sums);
    assert.ok(before.every((s) => s > 20000), "no still is black: " + before);
    assert.equal(new Set(before).size, 35);
    assert.deepEqual(await p.eval("[gl.getParameter(gl.FRAMEBUFFER_BINDING),[...gl.getParameter(gl.VIEWPORT)],gl.getError()]"), [null, [0, 0, 160, 90], 0]);
    // One frame with a still and one without leave the same picture on the output.
    const pictures = await p.eval(`(()=>{const shot=()=>{const a=new Uint8Array(160*90*4);gl.readPixels(0,0,160,90,gl.RGBA,gl.UNSIGNED_BYTE,a);return a.reduce((s,v)=>(s*31+v)%1e9,7)},was=paused;paused=true;const real=stills,at=performance.now();
      frame(at);const one=shot();stillNo=3;stillAt=0;stillWait=null;frame(at);const two=shot();paused=was;return [one,two,stillNo]})()`);
    assert.equal(pictures[0], pictures[1]);
    assert.equal(pictures[2], 4);
    // Another map: the stills are made again.
    await p.eval("m.groups.splice(5);sync();showDraft();applyMap();0");
    await p.until("mapData===air.map&&!hasDraft()&&stillMap===mapData&&stillNo===35&&!stillWait");
    const after = await p.eval(sums);
    assert.ok(after.every((s, i) => s !== before[i]));
    assert.deepEqual(p.errors, []);
  } finally { p.close(); }
});

test("the time strip stands under the header in Live and in Sequence, and its flag names the next scene, the beats and the seconds to it", async () => {
  await open();
  await page.eval("setEditing(false);applyConfig(config());vals.order='all';setControl('auto',64);setControl('tempo',120);setLanes(true,false);select(4);phrase=50.5;if(!paused)$('pause').click();0");
  const flag = async () => { await page.eval("frame(performance.now())"); return page.eval("$('routeInfo').textContent"); };
  const next = await page.eval("names[5]");
  assert.equal(await flag(), `Paused · ${next} in 14 beats`);
  assert.equal(await page.eval("$('pause').click();phrase=50.5;showNext();const running=$('routeInfo').textContent;$('pause').click();running"), `${next} in 14 beats · 7 s`);
  assert.equal(await page.eval("phrase=9,uiShown='',frame(performance.now()),$('beatNo').textContent"), "BEAT 10 / 64");
  // Ten beats of 64 on a ruler of 16 marks: two and a half.
  assert.deepEqual(await page.eval("phraseBars.slice(0,4).map(b=>b.style.getPropertyValue('--f'))"), ["100%", "100%", "50%", "0%"]);
  await page.eval("vals.order='set';route=[];displayAuto()");
  assert.equal(await flag(), "The queue is empty");
  await page.eval("setLanes(false,false)");
  assert.equal(await flag(), "You change the scene");
  assert.equal(await page.eval("setLanes(true,false);vals.order='all';outMode='white';showNext();const said=$('routeInfo').textContent;outMode='program';said"), "Waits for Program on the output");
  const seen = () => page.eval("(()=>{const r=$('timeBar').getBoundingClientRect(),h=document.querySelector('header').getBoundingClientRect();return r.height>0&&Math.abs(r.top-h.bottom)<1})()");
  assert.equal(await seen(), true);
  await page.eval("openSequence('tree')");
  assert.equal(await seen(), true);
  await page.eval("setEditing(true)");
  assert.equal(await seen(), false);
  await page.eval("setEditing(false);$('pause').click()");
});

test("the strobe has a button that keeps it on and one that works while held, and the header says on every tab that it is on", async () => {
  await open();
  await page.eval("setEditing(false);if(black)$('black').click();if(fxs.strobe)$('strobe').click()");
  const state = () => page.eval("[fxs.strobe,strobeHold,$('strobeChip').getClientRects().length>0]");
  assert.deepEqual(await state(), [false, false, false]);
  await settle(page);
  await page.click("#strobe", 5, 5);
  for (const tab of ["tabLive", "tabSeq", "edit"]) {
    await page.eval(`$('${tab}').click()`);
    assert.deepEqual(await state(), [true, false, true], tab);
    for (const w of [1181, 1231, 1280, 1360, 1461, 1600]) {
      await page.width(w, 855);
      assert.deepEqual(await page.eval("[document.documentElement.scrollWidth<=innerWidth,$('black').getBoundingClientRect().right<=innerWidth,[...document.querySelectorAll('header>*')].filter(e=>e.getClientRects().length&&e.id!=='nativeStatus').every((e,i,l)=>!i||e.getBoundingClientRect().left>=l[i-1].getBoundingClientRect().right-1)]"), [true, true, true], `${tab} at ${w}`);
    }
  }
  await page.width(1360, 855);
  // A fault of the output is still shown.
  assert.equal(await page.eval("$('nativeStatus').textContent='Frame error';const faultSeen=$('nativeStatus').getClientRects().length;$('nativeStatus').textContent='';faultSeen"), 1);
  await settle(page);
  // S belongs to the drawing in Map, so the chip itself turns the strobe off.
  await page.click("#strobeChip", 5, 5);
  assert.deepEqual(await state(), [false, false, false]);
  await page.eval("setEditing(false)");
  // Control-click is a right click on a Mac, and its menu may keep the release to itself.
  await page.eval("$('strobeF').dispatchEvent(new PointerEvent('pointerdown',{pointerId:1,bubbles:true,ctrlKey:true}))");
  assert.deepEqual(await state(), [false, false, false]);
  const at = "(()=>{const b=$('strobeF').getBoundingClientRect();return {pointerId:1,bubbles:true,clientX:b.x+5,clientY:b.y+5}})()";
  for (const end of ["$('strobeF').dispatchEvent(new PointerEvent('pointerup',at))", "$('strobeF').dispatchEvent(new PointerEvent('pointercancel',at))", "dispatchEvent(new Event('blur'))", "$('black').click()"]) {
    await page.eval(`{const at=${at};$('strobeF').dispatchEvent(new PointerEvent('pointerdown',at))}`);
    assert.deepEqual(await state(), [false, true, false], end);
    await page.eval(`{const at=${at};${end}}`);
    assert.deepEqual(await state(), [false, false, false], end);
  }
  assert.deepEqual(await page.eval("['strobe','strobeF'].map(id=>$(id).disabled)"), [true, true]);
  await page.eval("$('black').click()");
  assert.deepEqual(await page.eval("['strobe','strobeF'].map(id=>$(id).disabled)"), [false, false]);
});
