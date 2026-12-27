// The map being edited and the one on the output: what the audience gets while somebody works on the mask.
import assert from "node:assert/strict";
import test, { after } from "node:test";
import { buildPage, openPage } from "./tools.mjs";

let page;
const open = async () => (page ??= await openPage({ still: true, dir: buildPage(), native: true }));
after(() => page?.close());

const IDLE = "!working&&!jobs.air&&!jobs.draft&&draftText===JSON.stringify(m)";
// A sum over the wood of a map, so that two maps can be told apart.
const SUM = "(x=>{let s=0;for(let i=0;i<x.buf.length;i+=4001)s=(s*31+x.buf[i])%1e9;return s})";
const out = () => page.eval(`[${SUM}(mapData),airCircles(),strikes]`);
const BRANCH = "saveState();m.groups.push({n:'Late',g:1,poly:false,p:[[1000,900,40],[300,300,30]]});sync();0";
const bar = () => page.eval("showDraft(),[$('draftBar').dataset.state,$('draftBar').hidden,$('applyMap').disabled]");
async function fresh() {
  await open();
  await page.eval("if(black)$('black').click();if(white)$('test').click();untouched=print(snapshot());createProject('sample')");
  await page.until(IDLE);
  await page.eval("setEditing(true);setStep(3);$('msg').textContent='';0");
}

test("edits of the wood and the circles stay off the output until they are applied, and go out together", async () => {
  await fresh();
  const was = await out();
  assert.deepEqual(await bar(), ["same", false, true]);
  await page.eval(BRANCH);
  await page.eval("orbs.manual[0]=[300,300,90,90];orbs.count=2;placeOrbs();orbShow();0");
  await page.until(IDLE);
  assert.deepEqual(await out(), was);
  assert.deepEqual(await bar(), ["draft", false, false]);
  // The bar says so in Live as well.
  await page.eval("setEditing(false)");
  assert.deepEqual((await bar()).slice(0, 2), ["draft", false]);
  await page.eval("$('draftGo').click();$('applyMap').click()");
  const now = await out();
  assert.notEqual(now[0], was[0]);
  assert.deepEqual(now[1].list[0], [300, 300, 90, 90]);
  assert.equal(await page.eval(`${SUM}(mapData)===${SUM}(draftMap)`), true);
  assert.equal((await bar())[0], "same");
  // One step back for the output; the edits are still there.
  await page.eval("$('takeBack').click()");
  assert.deepEqual(await out(), was);
  assert.equal(await page.eval("m.groups.at(-1).n"), "Late");
  assert.equal((await bar())[0], "draft");
});

test("Discard leaves the output untouched, and Undo brings the edits back", async () => {
  await fresh();
  const was = await out(), wood = await page.eval("maskText(m)"), oval = await page.eval("orbs.manual[1]");
  await page.eval(BRANCH);
  await page.eval("orbs.manual[1]=[400,200,70,70];placeOrbs();orbShow();showDraft();$('dropDraft').click()");
  assert.equal(await page.eval("maskText(m)"), wood);
  assert.deepEqual(await page.eval("orbs.manual[1]"), oval);
  await page.until(IDLE);
  assert.deepEqual(await out(), was);
  await page.eval("draw();$('undo').click()");
  assert.deepEqual(await page.eval("[m.groups.at(-1).n,orbs.manual[1]]"), ["Late", [400, 200, 70, 70]]);
  await page.eval("draw();$('redo').click()");
  assert.deepEqual([await page.eval("maskText(m)"), await page.eval("orbs.manual[1]")], [wood, oval]);
  await page.until(IDLE);
  assert.deepEqual(await out(), was);
});

test("“Hold to test” shows the draft only while it is held", async () => {
  await fresh();
  const was = await out();
  await page.eval(BRANCH);
  await page.until(IDLE);
  const down = "$('holdTest').dispatchEvent(new PointerEvent('pointerdown',{button:0,pointerId:1}));0";
  const ends = {
    release: "$('holdTest').dispatchEvent(new PointerEvent('pointerup',{bubbles:true}))",
    Escape: "dispatchEvent(new KeyboardEvent('keydown',{code:'Escape',key:'Escape'}))",
    "another window": "dispatchEvent(new Event('blur'))",
    Blackout: "$('black').click();$('black').click()",
    "leaving Map": "setEditing(false);setEditing(true)",
  };
  for (const [name, end] of Object.entries(ends)) {
    await page.eval(down);
    assert.deepEqual(await page.eval(`[testing,${SUM}(mapData)===${SUM}(draftMap),outputState().what]`), [true, true, "Map draft"], name);
    await page.eval(end + ";0");
    assert.equal(await page.eval("testing"), false, name);
    assert.deepEqual(await out(), was, name);
  }
  // From the keyboard, with real keys.
  await page.eval("$('holdTest').focus();0");
  await page.down("Space");
  assert.equal(await page.eval("testing"), true);
  await page.up("Space");
  assert.deepEqual(await page.eval("[testing,space]"), [false, false]);
  await page.eval("$('black').click();0");
  await page.eval(down);
  assert.equal(await page.eval("testing"), false, "not in Blackout");
});

test("the show runs on while Map is open, and waits only while the output follows the edits", async () => {
  await fresh();
  await page.eval("tSeq=true;route=[0,1,2];resetRoute();setControl('auto',64);phrase=3;0");
  await page.until("phrase>3.5");
  assert.match(await page.eval("outputState().play"), /^Next in/);
  await page.eval("$('followOn').click()");
  const at = await page.eval("phrase"), beat = await page.eval("beat");
  assert.equal(await page.eval("outputState().play"), "Changes wait");
  await page.until(`beat>${beat}+1`);
  assert.equal(await page.eval("phrase"), at);
  await page.eval("setEditing(false)");
  await page.until(`phrase>${at}`);
  await page.eval("tSeq=false;0");
});

test("in Setup the output follows every edit, in every view it says so, and it stays when Setup ends", async () => {
  await fresh();
  const was = await out();
  await page.eval("$('followOn').click()");
  await page.eval(BRANCH);
  await page.eval("orbs.manual[0]=[300,300,90,90];placeOrbs();orbShow();0");
  await page.until(IDLE);
  assert.equal(await page.eval(`${SUM}(mapData)===${SUM}(draftMap)`), true);
  const now = await out();
  assert.notEqual(now[0], was[0]);
  assert.deepEqual(now[1].list[0], [300, 300, 90, 90]);
  await page.eval("setEditing(false)");
  assert.deepEqual((await bar()).slice(0, 2), ["follow", false]);
  await page.eval("$('followOff').click()");
  assert.deepEqual((await bar()).slice(0, 2), ["same", true]);
  assert.deepEqual(await out(), now);
  await page.eval("setEditing(true);$('takeBack').click()");
  assert.deepEqual(await out(), was);
});

test("a late map never replaces a newer one or that of another project, and Apply sends only what was there when it was pressed", async () => {
  await fresh();
  // The worker's answers are held back and handed over by hand.
  await page.eval("window.held=[];window.realPost=worker.postMessage.bind(worker);worker.postMessage=x=>{held.push(x)};window.answer=()=>accept(field(held.shift().m));0");
  const was = await out();
  await page.eval(BRANCH + ";draw()");
  await page.eval("showDraft();$('applyMap').click()");
  assert.deepEqual(await out(), was, "nothing goes out before its map is ready");
  assert.equal((await bar())[2], true);
  await page.eval("m.groups.at(-1).p[1][0]=500;sync();draw();answer()");
  assert.deepEqual(await out(), was, "the first answer is not the newest edit");
  await page.eval("answer()");
  assert.deepEqual(await out(), was);
  assert.match(await page.eval("$('msg').textContent"), /^Not applied: the map changed again/);
  await page.eval("showDraft();$('applyMap').click()");
  assert.equal(await page.eval(`JSON.stringify(air.mask)===maskText(m)&&${SUM}(mapData)===${SUM}(field(JSON.parse(JSON.stringify(m))))`), true);
  // Another project opens while an answer is on its way: that answer is dropped.
  await page.eval("m.dx=80;sync();draw();0");
  assert.equal(await page.eval("held.length"), 1);
  const before = await out();
  await page.eval("showProject(newProject('Bare'),null,true)");
  await page.eval("answer()");
  assert.deepEqual((await out())[0], before[0]);
  assert.equal(await page.eval("draftMap"), null);
  await page.eval("while(held.length)answer();worker.postMessage=realPost;0");
  assert.equal(await page.eval(`${SUM}(mapData)===${SUM}(field(JSON.parse(JSON.stringify(m))))`), true);
  await page.until(IDLE);
});

test("a draft is saved with the project apart from the map on the output, and comes back as a draft", async () => {
  await fresh();
  const was = await out();
  await page.eval(BRANCH);
  await page.eval("orbs.manual[2]=[500,250,60,80];placeOrbs();orbShow();0");
  await page.until(IDLE);
  const saved = await page.eval("snapshot()");
  assert.equal(saved.mask.groups.some((s) => s.n === "Late"), false);
  assert.equal(saved.draft.mask.groups.at(-1).n, "Late");
  assert.deepEqual([saved.circles.manual[2], saved.draft.circles.manual[2]], [null, [500, 250, 60, 80]]);
  assert.equal(await page.eval("projectProblem(snapshot())"), "");
  await page.eval("autosave()");
  await page.reload();
  await page.until(IDLE);
  assert.deepEqual(await out(), was);
  assert.deepEqual(await page.eval("snapshot()"), saved);
  assert.equal((await bar())[0], "draft");
  // Without a draft there is none in the file.
  await page.eval("setEditing(true);showDraft();$('applyMap').click()");
  assert.equal(await page.eval("snapshot().draft"), null);
});

test("a settings file changes the circles on the output and leaves a draft of them alone", async () => {
  await fresh();
  const file = await page.eval("(()=>{const o=config();o.orbs.manual[0]=[200,200,50,50];o.orbs.shade=33;return JSON.stringify(o)})()");
  await page.eval("orbs.manual[0]=[600,300,70,70];placeOrbs();orbShow();0");
  await page.eval(`openText(${JSON.stringify(file)},'s.json')`);
  assert.deepEqual(await page.eval("[air.circles.manual[0],airCircles().list[0],orbs.manual[0],orbs.shade]"), [[200, 200, 50, 50], [200, 200, 50, 50], [600, 300, 70, 70], 33]);
  assert.deepEqual(page.errors, []);
});

test("the draft reaches the output only by “Hold”, never by a key pressed after it or by an old settings file", async () => {
  await fresh();
  await page.eval(BRANCH);
  await page.until(IDLE);
  await page.eval("showDraft()");
  await page.click("#holdTest", 20, 8);
  for (const key of ["Space", "Enter"]) {
    await page.down(key);
    assert.deepEqual(await page.eval("[testing,mapData===draftMap]"), [false, false], key);
    await page.up(key);
  }
  // A file from before the six circles takes over the two on the output, not the ones of the draft.
  const was = await page.eval("airCircles().list.slice(0,2)");
  await page.eval("orbs.manual[0]=[600,300,70,70];placeOrbs();orbShow();0");
  await page.eval("(()=>{const o=config();delete o.orbs.six;o.orbs.count=3;o.orbs.manual=[null,null,null,null];return openText(JSON.stringify(o),'old.json')})()");
  assert.deepEqual(await page.eval("airCircles().list.slice(0,2)"), was);
  assert.deepEqual(await page.eval("orbs.manual[0]"), [600, 300, 70, 70]);
  assert.equal((await bar())[0], "draft");
});

test("a mask out of bounds never becomes the one on the output, so saving goes on after Undo", async () => {
  await fresh();
  await page.eval("$('followOn').click()");
  const was = await page.eval("JSON.stringify(air.mask)");
  await page.eval("saveState();m.groups[1].p[0][0]=20000;sync();0");
  await page.until(IDLE);
  assert.equal(await page.eval("JSON.stringify(air.mask)"), was);
  await page.eval("$('followOff').click();draw();$('undo').click()");
  await page.until(IDLE);
  await page.eval("m.dx=33;sync();autosave()");
  assert.deepEqual(await page.eval("[blocked,JSON.parse(keep.get(SAVED+proj.id)).project.draft.mask.dx]"), ["", 33]);
  await page.until(IDLE);
  assert.equal(await page.eval("JSON.stringify(air.mask)"), was);
});

test("leaving Setup at once puts nothing on the output that was not there", async () => {
  await fresh();
  await page.eval("window.held=[];window.realPost=worker.postMessage.bind(worker);worker.postMessage=x=>{held.push(x)};window.answer=()=>accept(field(held.shift().m));0");
  await page.eval("m.dx=50;sync();draw();answer();m.dx=70;sync();draw();0");
  const seen = await page.eval("$('followOn').click(),[air.mask.dx,mapData===draftMap]");
  assert.deepEqual(seen, [50, true], "Setup shows the latest computed edit at once");
  await page.eval("$('followOff').click()");
  assert.equal(await page.eval("air.mask.dx"), 50);
  await page.eval("while(held.length)answer();worker.postMessage=realPost;0");
  assert.deepEqual(await page.eval("[air.mask.dx,m.dx]"), [50, 70]);
});

test("a map with a cutout is applied whole, and leaves no draft behind", async () => {
  await fresh();
  await page.eval("saveState();m.groups.push({n:'Leaves',g:2,poly:true,p:[[100,100],[300,100],[200,300]]});sync();0");
  await page.until(IDLE);
  await page.eval("showDraft();$('applyMap').click()");
  assert.equal((await bar())[0], "same");
  assert.equal(await page.eval("snapshot().draft"), null);
  // The same when Setup ends; a circle moved there stays, even with a mask out of bounds.
  await page.eval("$('followOn').click();saveState();m.groups.at(-1).p[0][0]=120;sync();0");
  await page.until(IDLE);
  await page.eval("$('followOff').click()");
  assert.equal((await bar())[0], "same");
  await page.eval("$('followOn').click();orbs.manual[0]=[600,300,70,70];placeOrbs();orbShow();m.groups[1].p[0][0]=20000;sync();0");
  await page.until(IDLE);
  await page.eval("$('followOff').click()");
  assert.deepEqual(await page.eval("airCircles().list[0]"), [600, 300, 70, 70]);
});
