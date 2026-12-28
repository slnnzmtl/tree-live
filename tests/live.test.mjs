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
  assert.deepEqual(await cues(), [[4, "NOW"], [5, "NEXT"]], "by hand: what Go plays");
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
  assert.equal((await tree())[2], "PAUSED · 16 BEATS");
  await page.eval("paused=false;route=[];0");
  assert.deepEqual((await tree()).slice(2, 4), ["NEXT", "Queue is empty"]);
  assert.equal(await page.eval("$('tNextFill').style.width"), "0%");
  await page.eval("vals.order='random';route=[4,12,13];bag=[];0");
  assert.equal((await tree())[3], "Random");
  await page.eval("outMode='white'");
  assert.equal((await tree())[3], "Waits for Program");
  assert.equal((await ground())[3], "Waits for Program");
  await page.eval("outMode='program';setLanes(false,false);backLanes(false,false)");
  assert.deepEqual((await tree()).slice(2), ["NEXT · GO", "Random", "Off: you change it", "Off"]);
  assert.deepEqual((await ground()).slice(2), ["NEXT · GO", b3, "Off: you change it", "Off"]);
  // Switching the tree's lane alone changes what the background waits for: no redraw is asked for here.
  await page.eval("Object.assign(back.auto,{seq:true,link:'scene'});vals.order='random';bag=[];setLanes(true,false);backShow();backShowNext()");
  const follows = (seq) => page.eval(`setLanes(${seq},false);backShowNext();$('backNextName').textContent`);
  assert.deepEqual([await follows(true), await follows(false), await follows(true)], ["With the scene", "With your scene", "With the scene"]);
  await page.eval("backLanes(false,false);setLanes(false,false)");
  // A layer that is off says what comes back.
  await page.eval("$('treeOn').click();$('backOn').click();$('orbsOn').click();layerWords()");
  assert.deepEqual((await tree()).slice(0, 2), ["OFF · 05", abyss]);
  assert.deepEqual([(await ground())[0], (await ground())[3]], ["OFF · 03", "Layer is off"]);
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
      // The strip still says the longest name and the beats to it.
      assert.deepEqual(await p.eval("$('timeBar').classList.add('planned');$('beatNo').textContent='BEAT 256 / 256';$('routeInfo').textContent='Paused · Black Parasite in 256 beats';['timeBar','routeInfo'].filter(id=>$(id).scrollWidth>$(id).clientWidth)"), [], `the time strip at ${w}`);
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

test("the next look names the scene and the background that come next and the beats to them, and says why there is none", async () => {
  await open();
  await page.eval("setEditing(false);if(black)$('black').click();if(!paused)$('pause').click();keepLook({fold:false,at:'br'});vals.order='all';setControl('auto',64);setLanes(true,false);select(4);phrase=50.5;back.on=true;Object.assign(back.auto,{seq:true,link:'scene'});displayAuto();backShow();0");
  const card = () => page.eval("(()=>{showLook();const c=$('nextLook');return [c.getClientRects().length>0,$('lookWhen').textContent,$('lookName').textContent,$('lookBack').textContent,$('nextStill').getClientRects().length>0]})()");
  const [abyss, pair, own] = await page.eval("[names[5],backNames[back.auto.pairs[5]],backNames[back.mode]]");
  assert.deepEqual(await card(), [true, "PAUSED · 14 BEATS", abyss, "over " + pair, true]);
  await page.eval("paused=false");
  assert.equal((await card())[1], "NEXT · 14 BEATS");
  await page.eval("paused=true");
  // On its own count, or by hand, the background that plays now.
  await page.eval("back.auto.link='queue'");
  assert.equal((await card())[3], "over " + own);
  await page.eval("back.auto.link='scene';back.auto.seq=false");
  assert.equal((await card())[3], "over " + own);
  await page.eval("back.on=false");
  assert.equal((await card())[3], "");
  await page.eval("back.on=true;setLanes(false,false)");
  assert.deepEqual(await card(), [true, "NEXT · GO", abyss, "over " + own, true]);
  await page.eval("setLanes(true,false);vals.order='set';route=[]");
  assert.deepEqual(await card(), [true, "NEXT", "The queue is empty", "", false]);
  // With nothing to fold, N changes nothing.
  await page.press("KeyN");
  assert.equal(await page.eval("lookKept.fold"), false);
  await page.eval("vals.order='random';route=[1,2,3];bag=[]");
  assert.deepEqual(await card(), [true, "NEXT", "A random scene", "", false]);
  await page.eval("vals.order='all';outMode='white'");
  assert.deepEqual(await card(), [true, "NEXT", "Waits for Program", "", false]);
  await page.eval("outMode='program';displayAuto();showLook();$('pause').click()");
});

test("the next look folds with N, goes round the corners, and is found again as it was left", async () => {
  const p = await openPage({ still: true, dir });
  try {
    await p.eval("$('pause').click();back.on=true;Object.assign(back.auto,{seq:true,link:'scene'});setLanes(true,false);showLook();0");
    const inside = () => p.eval("(()=>{showLook();$('outTag').textContent='DRAFT · NOT THE OUTPUT';const m=document.querySelector('.monitor').getBoundingClientRect(),r=$('nextLook').getBoundingClientRect(),t=$('outTag').getBoundingClientRect(),b=$('lookMove').getBoundingClientRect();return r.width>0&&b.right<=r.right&&b.left>=r.left&&r.left>=m.left&&r.right<=m.right&&r.top>=m.top&&r.bottom<=m.bottom&&(r.top>=t.bottom||r.left>=t.right)})()");
    for (const w of [1360, 1280, 1181, 1110, 1050, 1000, 960, 930, 920, 850, 821, 820, 760]) {
      await p.width(w, 855);
      if (w <= 920) assert.ok(await p.eval("document.querySelector('.monitor').offsetWidth") > (w > 820 ? 400 : w - 60), `the picture at ${w}`);
      const seen = new Set();
      for (let i = 0; i < 4; i++) {
        assert.ok(await inside(), `corner ${i} at ${w}`);
        seen.add(await p.eval("lookKept.at"));
        await p.eval("$('lookMove').click()");
      }
      assert.equal(seen.size, 4);
    }
    await p.width(1360, 855);
    // No pair of names is cut.
    assert.deepEqual(await p.eval("(()=>{const cut=[],real=nextPair;for(let s=0;s<names.length;s++)for(let b=0;b<backNames.length;b++){nextPair=()=>({scene:s,back:b,shift:0});showLook();const e=document.querySelector('.lookNames');if(e.scrollWidth>e.clientWidth)cut.push(e.textContent)}nextPair=real;showLook();return cut})()"), []);
    const open = () => p.eval("[$('nextStill').getClientRects().length>0,$('lookFold').getAttribute('aria-expanded'),lookKept.at]");
    await p.eval("$('lookMove').click()");
    assert.deepEqual(await open(), [true, "true", "bl"]);
    await p.press("KeyN");
    assert.deepEqual(await open(), [false, "false", "bl"]);
    assert.ok(await inside());
    // In Map's step Circles the picture fills a narrow window too.
    await p.width(900, 855);
    assert.ok(await p.eval("(()=>{setEditing(true);const had=document.body.classList.contains('orbstep');document.body.classList.add('orbstep');const w=document.querySelector('.monitor').offsetWidth;document.body.classList.toggle('orbstep',had);setEditing(false);return w})()") > 800);
    await p.width(1360, 855);
    await p.reload();
    await p.until("lookShown");
    assert.deepEqual(await open(), [false, "false", "bl"]);
    await p.press("KeyN");
    assert.equal((await open())[1], "true");
    // Damaged notes do no harm, and N in Map and Sequence, or in a name, is no key of the look.
    await p.eval("setEditing(true);0");
    await p.press("KeyN");
    assert.equal(await p.eval("$('nextLook').getClientRects().length"), 0);
    await p.eval("setEditing(false);openSequence('tree')");
    await p.press("KeyN");
    await p.eval("sequencing=false;showSpace();$('projName').focus()");
    await p.press("KeyN");
    assert.equal((await open())[1], "true");
    await p.eval("localStorage.setItem('treelive2.look','{\"at\":\"middle\",\"fold\":7}')");
    await p.reload();
    await p.until("lookShown");
    assert.deepEqual((await open()).slice(1), ["true", "br"]);
    assert.deepEqual(p.errors, []);
  } finally { p.close(); }
});

test("during Blackout the console says so and shows what Restore brings back, while the output gets black", async () => {
  await open();
  await page.eval("setEditing(false);if(black)$('black').click();if(paused)$('pause').click();back.on=true;applyParts({tree:true,orbs:true});select(7);if(!fxs.strobe)$('strobe').click();0");
  const card = () => page.eval("(()=>{showLook();const see=id=>$(id).getClientRects().length>0;return [see('darkCard'),see('nextLook'),$('darkName').textContent,$('darkBack').textContent,see('darkStrobe')]})()");
  const [scene, ground] = await page.eval("[names[7],backNames[back.mode]]");
  assert.equal((await card())[0], false);
  await page.eval("$('black').click()");
  assert.deepEqual(await card(), [true, false, scene, "over " + ground, true]);
  assert.match(await page.eval("$('darkSay').textContent"), /The output is black\. The show runs on\./);
  // It follows the show, which runs on in the dark, and the layers.
  await page.eval("select(8);back.on=false");
  assert.deepEqual((await card()).slice(2, 4), [await page.eval("names[8]"), ""]);
  await page.eval("applyParts({tree:false,orbs:true})");
  assert.equal((await card())[2], "the circles");
  await page.eval("applyParts({tree:false,orbs:false})");
  assert.equal((await card())[2], "nothing: every layer is off");
  // The card stays inside the picture, also in a small window.
  await page.eval("applyParts({tree:true,orbs:true});back.on=true;0");
  for (const [w, h] of [[1360, 855], [1181, 700], [1110, 855], [1050, 855], [1000, 700], [960, 855], [930, 855], [920, 855], [821, 855], [760, 700]]) {
    await page.width(w, h);
    assert.ok(await page.eval("(()=>{showLook();const m=document.querySelector('.monitor').getBoundingClientRect(),seen=[...$('darkCard').children].filter(e=>e.getClientRects().length);return seen.includes($('darkStrobe'))&&!$('outTag').getClientRects().length&&seen.every(e=>{const r=e.getBoundingClientRect();return r.top>=m.top&&r.bottom<=m.bottom&&r.left>=m.left&&r.right<=m.right})})()"), `${w}×${h}`);
  }
  await page.width(1360, 855);
  // Without a strobe there is nothing to say about it.
  await page.eval("$('black').click();$('black').click()");
  assert.equal((await card())[4], false);
  await page.eval("$('black').click()");
  assert.deepEqual((await card()).slice(0, 2), [false, true]);
});

test("the pictures of the next look and of Blackout are what the output will show, and never reach it", async () => {
  const p = await openPage({ dir });
  try {
    // The pads' stills are not what is tested here.
    await p.eval("{const real=stills;stills=n=>{stillNo=35;real(n)}}gpu.width=160;gpu.height=90;gl.viewport(0,0,160,90);gl.uniform2f(sizeAt,160,90);keepLook({fold:false,at:'br'});if(!paused)$('pause').click();back.on=true;Object.assign(back.auto,{seq:true,link:'scene'});setLanes(true,false);select(3);displayAuto();backShow();0");
    const ready = (k) => p.until(`looks.${k}.key&&looks.${k}.pair===JSON.stringify(${k === "next" ? "nextPair" : "darkPair"}())&&looks.${k}.key===lookFrame(${k === "next" ? "nextPair" : "darkPair"}()).join()&&!stillWait`);
    const sum = (k) => p.eval(`looks.${k}.ctx.getImageData(0,0,384,216).data.reduce((s,v,i)=>i%4===3?s:s+v,0)`);
    await ready("next");
    const first = await sum("next");
    assert.ok(first > 200000, "the next look is dark: " + first);
    // The numbers that make the look are those the output gets once the change is through, with no Motion and no sound.
    const same = await p.eval(`(()=>{// What is sent: the pads' stills are packed in the same frame.
      const now=()=>{let v;const real=sendFrame;sendFrame=x=>{v=x};frame(performance.now());sendFrame=real;return v};
      setControl('gain',120);setControl('hue',35);back.sets[back.auto.pairs[4]][0]=77;back.sets[back.auto.pairs[4]][2]=-20;setLanes(true,false);
      const look=lookFrame(nextPair());select(4);fade=0;backFade=0;backPairHue=backPairShift();treeLevel=orbLevel=backLevel=1;modGain=backModGain=1;modHue=backModHue=0;const out=now();
      return ['knobs.gain','knobs.hue','show.scene','show.master','backA.id','backA.gain','backA.hue','backB.scale','backB.gap','backB.follow','backC.r','backC.g','backC.b','backC.vignette','backD.shade','parts.tree','parts.circles','clk.reach'].map(n=>[n,look[FRAME[n]],out[FRAME[n]]]).filter(([,a,b])=>!(Math.abs(a-b)<1e-6))})()`);
    assert.deepEqual(same, []);
    // A slider of the background shows in it.
    await ready("next");
    const second = await sum("next");
    await p.eval("back.sets[nextPair().back][0]=5;0");
    await ready("next");
    assert.ok(await sum("next") < second, "the brightness of the background");
    // Drawing a look leaves the output's picture as it was, and Blackout stays black while the console shows a picture.
    const shots = await p.eval(`(()=>{const shot=()=>{const a=new Uint8Array(160*90*4);gl.readPixels(0,0,160,90,gl.RGBA,gl.UNSIGNED_BYTE,a);return a.reduce((s,v)=>(s*31+v)%1e9,7)},at=performance.now()+1000;
      lookAt=1e12;stillWait=null;frame(at);const one=shot();lookAt=0;looks.next.key='';frame(at);const drew=!!stillWait?.due,two=shot();lookAt=0;return [one===two,drew,[...gl.getParameter(gl.VIEWPORT)],gl.getError()]})()`);
    assert.deepEqual(shots, [true, true, [0, 0, 160, 90], 0]);
    await p.eval("$('black').click()");
    await ready("dark");
    assert.ok(await sum("dark") > 200000, "what comes back is dark");
    assert.equal(await p.eval("(()=>{frame(performance.now());const a=new Uint8Array(160*90*4);gl.readPixels(0,0,160,90,gl.RGBA,gl.UNSIGNED_BYTE,a);return a.reduce((s,v,i)=>i%4===3?s:s+v,0)})()"), 0);
    assert.deepEqual(p.errors, []);
  } finally { p.close(); }
});

test("NEXT and the next look go by a queue that waits for this change, and it is what then plays", async () => {
  const p = await openPage({ still: true, dir });
  try {
    const run = (tree, ground) => p.eval(`(()=>{frame=()=>{};seqForget();back.on=true;Object.assign(back.auto,{seq:true,link:'scene'});vals.order='all';setControl('auto',8);setLanes(false,false);setLanes(true,false);select(4);backFollowScene(4);phrase=2;
      ${tree ? `seqEdit(d=>{Object.assign(d,${tree})},'tree');applyNext('tree');` : ""}${ground ? `seqEdit(d=>{Object.assign(d,${ground})},'back');applyNext('back');` : ""}
      showNext();backShowNext();showLook();const pair=nextPair(),said=[$('nextName').textContent,$('backNextName').textContent,$('lookName').textContent,$('lookBack').textContent];
      phrase=8.01;advance(.01,.01);return {said,pair,played:[names[scene],backNames[back.mode]],now:{scene,back:back.mode,shift:backPairShift()}}})()`);
    for (const [tree, ground] of [
      ["", ""],
      ["{order:'set',route:[10,12]}", ""],
      ["{order:'bounce',route:[3,4,9]}", ""],
      ["{order:'skip',route:[1,4,6,8]}", ""],
      ["", "{pairs:back.auto.pairs.map(()=>7),shifts:back.auto.shifts.map(()=>25)}"],
      ["", "{link:'queue',order:'set',route:[9,2]}"],
      ["{order:'set',route:[10,12]}", "{link:'queue',order:'skip',route:[9,2,3]}"],
      ["{order:'set',route:[10,12]}", "{link:'manual'}"],
    ]) {
      const { said, pair, played, now } = await run(tree, ground);
      assert.deepEqual(said, [played[0], played[1], played[0], "over " + played[1]], tree + ground);
      assert.deepEqual(pair, now, tree + ground);
    }
    const random = await run("{order:'random',route:[1,2,3]}", "");
    assert.deepEqual([random.said[0], random.said[2]], ["Random", "A random scene"]);
    assert.equal((await run("", "{link:'queue',order:'random',route:[1,2,3]}")).said[3], "over a random background");
    // The background's own count.
    const own = await p.eval("(()=>{seqForget();Object.assign(back.auto,{seq:true,link:'queue',order:'set',route:[],span:8});backSelect(1);backPhrase=2;seqEdit(d=>{Object.assign(d,{order:'set',route:[5,6]})},'back');applyNext('back');backShowNext();const said=$('backNextName').textContent;phrase=0;backPhrase=8.01;backAdvance(.01,.01);return [said,backNames[back.mode]]})()");
    assert.equal(own[0], own[1]);
  } finally { p.close(); }
});

test("each layout of Live fits the window from 1280 × 720 on, with nothing cut or covered", async () => {
  const p = await openPage({ still: true, dir });
  try {
    await p.eval("back.on=true;Object.assign(back.auto,{seq:true,link:'scene'});select(7);setLanes(true,true);displayAuto();backShow();0");
    const picture = {};
    for (const [w, h] of [[1280, 720], [1360, 759], [1360, 760], [1360, 855], [1440, 900], [1920, 1080], [1181, 800]])
      for (const k of ["standard", "performance", "preview"]) {
        const at = `${k} at ${w}×${h}`;
        await p.width(w, h);
        await p.eval(`setLayout('${k}');showNext();backShowNext();showLook();0`);
        await p.until("document.documentElement.style.getPropertyValue('--top')===$('top').offsetHeight+'px'");
        assert.deepEqual(await p.eval("[document.documentElement.scrollHeight<=innerHeight,document.documentElement.scrollWidth<=innerWidth]"), [true, true], at);
        // The parts of the console do not lie on one another, and stay inside the window.
        const parts = await p.eval("['.monitor','#treeDeck','#backNow','#treeLayer','#backLayer','.hits','.quick','#details'].map(s=>[s,document.querySelector(s)]).filter(([,e])=>e.getClientRects().length).map(([s,e])=>{const r=e.getBoundingClientRect();return [s,r.left,r.top,r.right,r.bottom]})");
        for (const [s, l, t, r, b] of parts) {
          assert.ok(l >= 0 && r <= w && b <= h && r - l > 60 && b - t > 30, `${s} ${at}`);
          for (const [s2, l2, t2, r2, b2] of parts) assert.ok(s === s2 || l >= r2 || l2 >= r || t >= b2 || t2 >= b, `${s} on ${s2}, ${at}`);
        }
        assert.deepEqual(parts.map((x) => x[0]).sort(), k === "preview" ? [".hits", ".monitor", "#backNow", "#treeDeck"].sort() : [".monitor", "#treeDeck", "#backNow", "#treeLayer", "#backLayer", ".hits", ".quick", "#details"].sort(), at);
        assert.ok(await p.eval("[...document.querySelectorAll('.hits button,.deck button,.laneSw span,#layoutPick,#layoutPick button,.quick label,.deck,.hits,#backBank,#bank')].every(e=>e.scrollWidth<=e.clientWidth+1&&e.scrollHeight<=e.clientHeight+1)"), "cut, " + at);
        assert.ok(await p.eval("[...document.querySelectorAll('#bank button,#backBank button')].every(b=>!b.getClientRects().length||b.offsetHeight>=34)"), "pads, " + at);
        // The words of the decks at their longest: each in its own place, none cut.
        assert.deepEqual(await p.eval("(()=>{const say={nowNum:'OFF · 24',nextWhen:'PAUSED · 128 BEATS',backNum:'OFF · 11',backNext:'NEXT · WITH THE TREE'},was={},out=[];for(const k in say){was[k]=$(k).textContent;$(k).textContent=say[k]}for(const k in say)if($(k).scrollWidth>$(k).clientWidth)out.push(k);for(const d of document.querySelectorAll('.deck')){const r=[...d.querySelectorAll('.deckRow>div,.deckHead button')].filter(e=>e.getClientRects().length).map(e=>e.getBoundingClientRect());r.forEach((a,i)=>r.forEach((b,j)=>{if(i<j&&a.left<b.right-.5&&b.left<a.right-.5&&a.top<b.bottom&&b.top<a.bottom)out.push(d.id+i+j)}))}for(const k in was)$(k).textContent=was[k];return out})()"), [], "deck words, " + at);
        // On the picture: the tag with its longest text, the layouts and the next look in each corner, open and folded.
        const clash = await p.eval("(()=>{const box=e=>e.getBoundingClientRect(),hit=(a,b)=>a.width&&b.width&&a.left<b.right&&b.left<a.right&&a.top<b.bottom&&b.top<a.bottom,out=[],was={...lookKept};$('outTag').textContent='DRAFT · NOT THE OUTPUT';if(hit(box($('outTag')),box($('layoutPick'))))out.push('tag');for(const at of CORNERS)for(const fold of [false,true]){keepLook({at,[foldOf()]:fold});for(const id of ['outTag','layoutPick','hit'])if(hit(box($('nextLook')),box($(id))))out.push(at+fold+id);const m=box($('nextLook').parentNode),r=box($('nextLook'));if(r.left<m.left||r.right>m.right+1||r.top<m.top||r.bottom>m.bottom)out.push('out '+at+fold)}keepLook(was);return out})()");
        assert.deepEqual(clash, [], at);
        // During Blackout the card is clear of the layouts too.
        await p.eval("if(!fxs.strobe)$('strobe').click();$('black').click();showLook()");
        assert.ok(await p.eval("(()=>{const m=document.querySelector('.monitor').getBoundingClientRect(),l=$('layoutPick').getBoundingClientRect();return [...$('darkCard').children].filter(e=>e.getClientRects().length).every(e=>{const r=e.getBoundingClientRect();return r.top>=m.top&&r.bottom<=m.bottom&&(r.top>=l.bottom||r.right<=l.left)})})()"), "Blackout, " + at);
        await p.eval("$('black').click()");
        picture[at] = await p.eval("document.querySelector('.monitor').offsetWidth");
      }
    for (const size of ["1280×720", "1360×855", "1920×1080"]) assert.ok(picture["performance at " + size] > picture["standard at " + size] * 1.3 && picture["preview at " + size] > picture["performance at " + size] * 1.3, size);
    // Lower than that the page scrolls, and no part is squashed.
    for (const k of ["performance", "preview"]) {
      await p.width(1280, 560);
      await p.eval(`setLayout('${k}');showLook();0`);
      assert.ok(await p.eval("document.querySelector('.monitor').offsetHeight>=215&&[...document.querySelectorAll('.hits,.hits>button,.deck,#backBank button')].every(e=>!e.getClientRects().length||e.scrollHeight<=e.clientHeight+1&&e.offsetHeight>=30)"), `${k} in a low window`);
    }
    // The warning about flashes stays in a low window; the shapes of Motion are a menu there, and it works.
    await p.width(1280, 720);
    await p.eval("setLayout('standard');showPane('fxPane')");
    assert.ok(await p.eval("[...document.querySelectorAll('#fxPane .note')].some(n=>n.getClientRects().length&&/epilepsy/.test(n.textContent))"));
    await p.eval("showPane('treePane')");
    assert.deepEqual(await p.eval("[$('motion').getClientRects().length>0,document.querySelector('.chips[data-for=motion]').getClientRects().length]"), [true, 0]);
    await p.eval("$('motion').value='pump';$('motion').dispatchEvent(new Event('input',{bubbles:true}));$('motion').dispatchEvent(new Event('change',{bubbles:true}))");
    assert.equal(await p.eval("vals.motion"), "pump");
    assert.deepEqual(p.errors, []);
  } finally { p.close(); }
});

test("a strobe held with the mouse ends with the release, also when the layout changes meanwhile", async () => {
  const p = await openPage({ still: true, dir });
  try {
    for (const [from, to] of [["standard", "performance"], ["performance", "preview"], ["preview", "standard"]]) {
      await p.eval(`setLayout('${from}');strobeHold=false`);
      const down = await p.eval(`(()=>{$('strobeF').dispatchEvent(new PointerEvent('pointerdown',{pointerId:7,bubbles:true}));return strobeHold})()`);
      assert.equal(down, true);
      // As WebKit does it: the button is gone from under the pointer, and something else hears the release.
      assert.equal(await p.eval(`(()=>{setLayout('${to}');document.body.dispatchEvent(new PointerEvent('pointerup',{pointerId:7,bubbles:true}));return strobeHold})()`), false, from + " to " + to);
    }
    // Another finger does not end it, and neither does a key let go elsewhere end F.
    assert.equal(await p.eval("(()=>{$('strobeF').dispatchEvent(new PointerEvent('pointerdown',{pointerId:7,bubbles:true}));document.body.dispatchEvent(new PointerEvent('pointerup',{pointerId:8,bubbles:true}));return strobeHold})()"), true);
    assert.deepEqual(p.errors, []);
  } finally { p.close(); }
});

test("L goes through the layouts, the choice is remembered, and Details open over the column in Performance", async () => {
  const p = await openPage({ still: true, dir });
  try {
    const now = () => p.eval("[layoutNow(),...LAYOUTS.filter(k=>$('lay-'+k).getAttribute('aria-pressed')==='true')]");
    const pane = () => p.eval("[...document.querySelectorAll('.pane')].filter(x=>x.getClientRects().length).map(x=>x.id)");
    assert.deepEqual(await now(), ["standard", "standard"]);
    await p.eval("setLanes(true,false);showLook();0");
    const before = await p.eval("[[...$('mixer').children].map(e=>e.className+e.id),[...document.querySelector('article').children].map(e=>e.id),[...document.querySelector('.stageRow').children].map(e=>e.className)]");
    await p.press("KeyL");
    assert.deepEqual(await now(), ["performance", "performance"]);
    // Details are closed, open over the column by a tab, and close with Esc or their button.
    assert.deepEqual(await pane(), []);
    await p.eval("$('backPaneTab').click()");
    assert.deepEqual(await pane(), ["backPane"]);
    await p.press("Escape");
    assert.deepEqual(await pane(), []);
    await p.eval("$('fxPaneTab').click();$('detClose').click()");
    assert.deepEqual(await pane(), []);
    // The next look is folded here and open in the others; N counts for this layout alone.
    assert.deepEqual(await p.eval("[lookKept.fold,folded()]"), [false, true]);
    await p.press("KeyN");
    assert.deepEqual(await p.eval("[lookKept.fold,folded()]"), [false, false]);
    await p.press("KeyL");
    assert.deepEqual(await now(), ["preview", "preview"]);
    // Every key works on what is not shown.
    await p.press("Digit3");
    await p.press("Digit4", { shift: true });
    await p.press("ArrowRight");
    assert.deepEqual(await p.eval("[scene,back.mode]"), [3, 3]);
    await p.press("KeyA");
    assert.equal(await p.eval("tSeq||tMod"), false);
    await p.reload();
    assert.deepEqual(await now(), ["preview", "preview"]);
    // Map, Sequence and a narrow window have their own order; coming back brings the layout back.
    await p.eval("$('edit').click()");
    assert.equal((await now())[0], "standard");
    assert.equal(await p.eval("$('layoutPick').getClientRects().length"), 0);
    await p.press("KeyL");
    await p.eval("$('tabSeq').click()");
    await p.press("KeyL");
    assert.equal((await now())[0], "standard");
    assert.ok(await p.eval("$('seqTools').getClientRects().length>0"));
    await p.eval("$('tabLive').click()");
    assert.equal((await now())[0], "preview");
    await p.width(1100, 855);
    await p.until("layoutNow()==='standard'");
    await p.press("KeyL");
    await p.width(1360, 855);
    await p.until("layoutNow()==='preview'");
    await p.press("KeyL");
    assert.deepEqual(await p.eval("[[...$('mixer').children].map(e=>e.className+e.id),[...document.querySelector('article').children].map(e=>e.id),[...document.querySelector('.stageRow').children].map(e=>e.className)]"), before);
    await p.eval("localStorage.setItem('treelive2.layout','round')");
    await p.reload();
    assert.deepEqual(await now(), ["standard", "standard"]);
    assert.deepEqual(p.errors, []);
  } finally { p.close(); }
});

test("Manual, Motion and Auto set the lanes of both layers, and any other mix is CUSTOM", async () => {
  await open();
  await page.eval("setEditing(false);if(!paused)$('pause').click();back.on=true;back.auto.link='queue';setLanes(false,false);backLanes(false,false);0");
  const lanes = () => page.eval("[tSeq,tMod,back.auto.seq,back.auto.mod]");
  const shown = () => page.eval("(()=>{frame(performance.now());return [$('runSay').textContent,[...document.querySelectorAll('#runMode [aria-pressed=true]')].map(b=>b.textContent).join()]})()");
  assert.deepEqual(await shown(), ["AUTO", "Manual"]);
  for (const [k, say, want] of [["motion", "Motion", [false, true, false, true]], ["auto", "Auto", [true, true, true, true]], ["manual", "Manual", [false, false, false, false]]]) {
    await page.eval(`$('run-${k}').click()`);
    assert.deepEqual([await lanes(), await shown()], [want, ["AUTO", say]]);
  }
  // One lane apart from the rest, with its own switch.
  await page.eval("$('run-auto').click();$('bModPill').click()");
  assert.deepEqual(await shown(), ["CUSTOM", ""]);
  // A brings back what ran before Manual.
  await page.eval("$('run-manual').click();$('arm').click();$('backArm').click()");
  assert.deepEqual(await lanes(), [true, true, true, false]);
  // The switch leaves the background layer off, and a layer that is off has no say.
  await page.eval("$('backOn').click()");
  assert.deepEqual(await shown(), ["AUTO", "Auto"]);
  await page.eval("$('run-motion').click()");
  assert.deepEqual([await page.eval("back.on"), await shown()], [false, ["AUTO", "Motion"]]);
  // Choosing what already runs does not touch the count.
  assert.equal(await page.eval("$('run-auto').click();phrase=20;$('run-auto').click();phrase"), 20);
  await page.eval("$('run-manual').click();$('pause').click()");
});

test("after a click the count starts again, or is kept for both layers, and the choice is remembered", async () => {
  const p = await openPage({ still: true, dir });
  try {
    const count = (act) => p.eval(`(()=>{if(!paused)$('pause').click();back.on=true;Object.assign(back.auto,{seq:true,link:'queue',span:32});setLanes(true,true);select(3);phrase=40;backPhrase=20;${act};return [phrase,backPhrase]})()`);
    const tree = ["buttons[7].click()", "$('next').click()", "shortcut({code:'Digit6',key:'6',preventDefault(){}})"], back = ["backPads[4].click()", "$('backFwd').click()", "shortcut({code:'BracketLeft',key:'[',preventDefault(){}})"];
    assert.equal(await p.eval("$('afterClick').selectedOptions[0].textContent"), "Start again");
    for (const act of tree) assert.deepEqual(await count(act), [0, 20], act);
    for (const act of back) assert.deepEqual(await count(act), [40, 0], act);
    // A press in the page: it leaves no list with the focus, where the keys of the show would do nothing.
    const chips = () => p.eval("[...document.querySelectorAll('#afterBox button')].map(b=>[b.textContent,b.classList.contains('active')])");
    assert.deepEqual(await chips(), [["Start again", true], ["Keep the count", false], ["Hold", false]]);
    const pick = async (v) => { await p.eval(`document.querySelectorAll('#afterBox button')[${v === "keep" ? 1 : 0}].click()`); assert.equal(await p.eval("document.activeElement===document.body"), true); };
    await pick("keep");
    for (const act of [...tree, ...back]) assert.deepEqual(await count(act), [40, 20], act);
    // The change comes when it was due, and the queue goes on from the chosen scene.
    assert.deepEqual(await p.eval("(()=>{vals.order='all';setControl('auto',64);select(3);phrase=63.5;buttons[7].click();const was=scene;advance(0,0);const still=scene;phrase=64.25;advance(0,0);return [was,still,scene,phrase]})()"), [7, 7, 8, 0.25]);
    // A background that was off has no count to keep.
    assert.equal(await p.eval("back.on=false;backPhrase=500;backPads[2].click();backPhrase"), 0);
    // It belongs to this computer, not to the show.
    assert.equal(await p.eval("JSON.stringify(config()).includes('afterClick')"), false);
    await p.reload();
    assert.deepEqual(await chips(), [["Start again", false], ["Keep the count", true], ["Hold", false]]);
    assert.deepEqual(await count("buttons[7].click()"), [40, 20]);
    await pick("again");
    assert.deepEqual(await count("buttons[7].click()"), [0, 20]);
    assert.deepEqual(p.errors, []);
  } finally { p.close(); }
});
