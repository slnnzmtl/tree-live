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
    // The tab that was open comes back; a list of open sections from before the tabs opens the first of them.
    await p.eval("heads.find(b=>b.dataset.pane==='soundPane').click()");
    await p.reload();
    assert.deepEqual(await p.eval("heads.map(b=>b.dataset.pane).filter(paneOpen)"), ["soundPane"]);
    await p.eval("localStorage.setItem('treelive2.panes','[\"gone\",\"fxPane\",\"outPane\"]')");
    await p.reload();
    assert.deepEqual(await p.eval("heads.map(b=>b.dataset.pane).filter(paneOpen)"), ["fxPane"]);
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

test("every slider of the right column is a bar that can be pressed anywhere, with its name and value inside", async () => {
  await open();
  // The bars are drawn on every other frame.
  await page.eval("setEditing(false);if(!paused)$('pause').click();setLanes(false,false);setControl('gain',35);setControl('hue',-90);frame(performance.now());frame(performance.now());showPane('backPane')");
  await settle(page);
  const sliders = await page.eval("[...document.querySelectorAll('#mixer input[type=range]')].map(s=>[s.id,!!s.closest('.sl')&&s.closest('.sl').querySelector('output')?.id===s.id+'O',!!s.getAttribute('aria-label')])");
  assert.equal(sliders.length, 22);
  for (const [id, bar, named] of sliders) assert.ok(bar && named, id);
  // The names and values that can be seen are not cut and the control covers its bar.
  assert.deepEqual(await page.eval("[...document.querySelectorAll('#mixer .sl')].filter(b=>b.getClientRects().length).filter(b=>{const r=b.getBoundingClientRect(),i=b.querySelector('input').getBoundingClientRect();return [b,b.querySelector('span')].some(e=>e.scrollWidth>e.clientWidth+1)||r.height<28||Math.abs(i.width-r.width)>3||Math.abs(i.height-r.height)>3}).map(b=>b.textContent)"), []);
  // The value fills the bar from its zero.
  const fill = (id) => page.eval(`(()=>{const b=$('${id}').closest('.sl'),r=b.getBoundingClientRect(),f=b.querySelector('.fill').getBoundingClientRect();return [(f.left-r.left)/r.width,(f.right-r.left)/r.width].map(v=>Math.round(v*100))})()`);
  assert.deepEqual([await fill("gain"), await fill("hue")], [[0, 20], [25, 50]]);
  // A press near the top edge, over the name, sets the value under the pointer.
  const at = await page.eval("(()=>{const r=$('gain').getBoundingClientRect();return [r.width*.6,3]})()");
  await page.click("#gain", ...at);
  assert.ok(Math.abs(await page.eval("num('gain')") - 105) <= 1, "gain " + await page.eval("num('gain')"));
  // A value set by a file or a program moves the bar too.
  await page.eval("setControl('gain',70);frame(performance.now());frame(performance.now())");
  assert.deepEqual(await fill("gain"), [0, 40]);
  await page.eval("setControl('gain',175);setControl('hue',0);$('pause').click()");
});

test("the dots on a bar are where Motion takes the value, and the white dot is where it is now", async () => {
  await open();
  await page.eval("setEditing(false);setLanes(false,false);if(!paused)$('pause').click();demo=false;0");
  // left and right end of each dotted piece, and the white dot, in percent of the bar.
  const seen = (id) => page.eval(`(()=>{summaries();if(typeof showNowDots==='function')showNowDots();const b=$('${id}').closest('.sl,.rng'),r=b.getBoundingClientRect(),at=x=>Math.round((x-r.left)/r.width*1000)/10,d=b.querySelector('.nowDot');
    return {on:!$('${id}Tag').hidden,bands:[...b.querySelectorAll('.band')].filter(e=>e.getClientRects().length).map(e=>{const q=e.getBoundingClientRect();return [at(q.left),at(q.right)]}),now:d?.getClientRects().length?at(d.getBoundingClientRect().left):null}})()`);
  const near = (a, b, what) => { assert.equal(a.length, b.length, what); a.flat().forEach((v, i) => assert.ok(Math.abs(v - b.flat()[i]) < 1, `${what}: ${JSON.stringify(a)}, expected ${JSON.stringify(b)}`)); };
  assert.deepEqual(await seen("gain"), { on: false, bands: [], now: null });
  // Breath moves brightness between .47 and .97 and speed between .32 and 1.16 at full depth, hue 22° each way.
  await page.eval("setControl('motion','breath');setControl('depth',50);setControl('gain',140);setControl('speed',100);setControl('hue',170);setLanes(false,true);displayAuto()");
  near((await seen("gain")).bands, [[80 * .735, 80 * .985]], "brightness");
  near((await seen("speed")).bands, [[50 * .66, 50 * 1.08]], "speed");
  // Colour runs round: past 180° it goes on from the other end.
  near((await seen("hue")).bands, [[(159 + 180) / 3.6, 100], [0, 1 / 3.6]], "hue");
  // Another shape at once, and speed beyond the end of the bar stops there.
  await page.eval("setControl('motion','reverse');setControl('depth',100);setControl('speed',200);displayAuto()");
  near((await seen("speed")).bands, [[0, 100]], "reverse");
  // The background's speed is moved half as far.
  await page.eval("Object.assign(back.auto,{mod:true,motion:'breath',depth:100});back.sets[back.mode][0]=100;back.sets[back.mode][1]=150;backShow()");
  near((await seen("backGain")).bands, [[66.7 * .47, 66.7 * .97]], "background brightness");
  await page.eval("showPane('backPane')");
  near((await seen("backSpeed")).bands, [[50 * .66, 50 * 1.08]], "background speed");
  // The white dot is the value the output gets, without what sound adds. It walks through the range and stays in it.
  const walk = await page.eval(`(()=>{setControl('gain',100);setControl('speed',100);setControl('hue',0);const out=[];
    for(const mode of motionNames){setControl('motion',mode);setControl('depth',100);back.auto.motion=mode;displayAuto();backShow();summaries();
      for(let i=0;i<40;i++){advance(0,.1);backAdvance(0,.1)}
      const go=[1e9,-1e9];let off=0,hue=0;
      for(let i=0;i<1200;i++){levels=[1,1,1];advance(.0667,.0333);backAdvance(.0667,.0333);showNowDots();
        const [lo,hi]=motionSpan('gain'),v=100*modGain;off=Math.max(off,lo-v,v-hi);go[0]=Math.min(go[0],v);go[1]=Math.max(go[1],v);
        for(const id of ['speed','hue','backGain','backSpeed','backHue']){const [a,b]=motionSpan(id),n=motionNow(id);off=Math.max(off,a-n,n-b)}}
      out.push([mode,+off.toFixed(2),go[1]-go[0]>5])}
    levels=[0,0,0];return out})()`);
  for (const [mode, off, moved] of walk) assert.ok(off < 1.5 && moved, `${mode} leaves its range by ${off}`);
  await page.eval("back.auto.motion='breath';setControl('motion','breath');setControl('gain',175);setLanes(false,true);displayAuto();0");
  const dot = await seen("gain");
  assert.ok(Math.abs(dot.now - Math.min(100, await page.eval("num('gain')*modGain/1.75"))) < 1.5, JSON.stringify(dot));
  // Off: only the value is left.
  await page.eval("setLanes(false,false);back.auto.mod=false;displayAuto();backShow()");
  assert.deepEqual(await seen("gain"), { on: false, bands: [], now: null });
  page.close(); page = null;
});

test("Details are tabs in one place: opening one moves nothing, and a long one scrolls inside", async () => {
  const p = await openPage({ still: true, dir });
  try {
    for (const [w, h] of [[1360, 855], [1280, 800]]) {
      await p.width(w, h);
      await settle(p);
      const places = () => p.eval("[...document.querySelectorAll('.hits,.quick,#details,#details [role=tab]')].map(e=>{const r=e.getBoundingClientRect();return [r.x,r.y,r.width,r.height].map(Math.round).join()})");
      await p.eval("showPane('treePane')");
      const first = await places();
      assert.equal(first.length, 8);
      for (const pane of ["treePane", "backPane", "fxPane", "soundPane", "outPane"]) {
        await p.eval(`heads.find(b=>b.dataset.pane==='${pane}').click()`);
        assert.deepEqual(await places(), first, `${pane} at ${w}`);
        assert.deepEqual(await p.eval("[heads.filter(b=>b.getAttribute('aria-selected')==='true').map(b=>b.dataset.pane),heads.map(b=>b.dataset.pane).filter(paneOpen)]"), [[pane], [pane]]);
        assert.ok(await p.eval("(()=>{const a=document.querySelector('aside'),d=$('details').getBoundingClientRect();return a.scrollHeight<=a.clientHeight+1&&d.bottom<=innerHeight})()"), `the column does not scroll at ${w}`);
        assert.ok(await p.eval(`(()=>{const e=$('${pane}');return e.scrollWidth<=e.clientWidth+1&&(e.scrollHeight<=e.clientHeight+1||getComputedStyle(e).overflowY==='auto')&&e.clientHeight>180})()`), `${pane} at ${w}`);
      }
      assert.ok(await p.eval("heads.every(b=>b.scrollWidth<=b.clientWidth+1)"), `the names of the tabs at ${w}`);
    }
    // A pad of one layer brings up that layer's tab in place of the other layer's, and leaves the others alone.
    await p.eval("showPane('backPane');padTree(3)");
    assert.equal(await p.eval("paneOpen('treePane')"), true);
    await p.eval("showPane('soundPane');padBack(3)");
    assert.equal(await p.eval("paneOpen('soundPane')"), true);
    // A dot on the tab whose layer moves by itself, and the summary as its title.
    await p.eval("setLanes(true,false);summaries()");
    assert.deepEqual(await p.eval("[heads[0].classList.contains('lit'),heads[2].classList.contains('lit'),/no program/.test(heads[0].title)]"), [true, false, true]);
    // Where the column lies under the pads its width does not follow the tab, and the bars keep their length.
    for (const w of [1181, 900, 822]) {
      await p.width(w, 800);
      await settle(p);
      const wide = await p.eval("heads.map(b=>{b.click();return Math.round(document.querySelector('.quick').getBoundingClientRect().width)})");
      assert.equal(new Set(wide).size, 1, `${w}: ${wide}`);
      assert.deepEqual(await p.eval("(()=>{showPane('treePane');return [...document.querySelectorAll('.chips[data-for=fxEntry] button')].filter(b=>b.scrollWidth>b.clientWidth).map(b=>b.textContent)})()"), [], `Scenes enter at ${w}`);
    }
    // A low window keeps a usable tab: the column scrolls.
    await p.width(1360, 600);
    await settle(p);
    assert.ok(await p.eval("$('treePane').clientHeight>180"));
    await p.width(760, 800);
    assert.equal(await p.eval("document.documentElement.scrollWidth<=innerWidth"), true);
  } finally { p.close(); }
});

test("a fault of the output does not take the clicks of the time strip", async () => {
  await open();
  await page.eval("setEditing(false);if(paused)$('pause').click();0");
  await settle(page);
  await page.eval("$('nativeStatus').textContent='Frame error: something long enough to lie over the whole of the pause button and the sound switch beside it';0");
  assert.ok(await page.eval("(()=>{const a=$('nativeStatus').getBoundingClientRect(),b=$('pause').getBoundingClientRect();return a.bottom>b.top+5&&a.left<b.right-5})()"), "it lies over Pause");
  await page.click("#pause", 60, 5);
  assert.equal(await page.eval("paused"), true);
  await page.eval("$('pause').click();$('nativeStatus').textContent=''");
});
