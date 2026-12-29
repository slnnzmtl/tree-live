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
  await page.eval("if(black)$('black').click();setOut('program');untouched=print(snapshot());createProject('sample')");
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

test("Draft, Outline and White mask show the draft as it is edited, and Program always brings back the applied map", async () => {
  await fresh();
  const was = await out(), applied = await page.eval("JSON.stringify([air.mask,air.circles,air.list])");
  const sent = "outputState().what";
  for (const [id, name, white] of [["outDraft", "Draft", 0], ["outWhite", "White mask", 1], ["outOutline", "Outline", 2]]) {
    await page.eval(`$('${id}').click();${BRANCH}`);
    await page.eval("orbs.manual[0]=[300,300,90,90];placeOrbs();orbShow();0");
    await page.until(IDLE);
    assert.deepEqual(await page.eval(`[${SUM}(mapData)===${SUM}(draftMap),${sent},onDraft(),airCircles().list[0]]`), [true, name, true, [300, 300, 90, 90]]);
    assert.notEqual((await out())[0], was[0], name);
    assert.deepEqual(await bar(), ["follow", false, false], name);
    assert.equal(await page.eval("window.given=null,window.realSend??=sendFrame,sendFrame=v=>{given=v},frame(performance.now()),sendFrame=realSend,given[FRAME['show.white']]"), white, name);
    await page.eval("$('outProgram').click()");
    assert.deepEqual(await out(), was, name);
    assert.equal(await page.eval("JSON.stringify([air.mask,air.circles,air.list])"), applied, "the applied map is not touched");
  }
  assert.equal((await bar())[0], "draft");
});

test("Blackout and leaving Map put the output back on Program, and it cannot leave Program while dark", async () => {
  await fresh();
  const was = await out();
  await page.eval(BRANCH);
  await page.until(IDLE);
  for (const id of ["outDraft", "outOutline", "outWhite"]) {
    for (const [name, end] of Object.entries({ Blackout: "$('black').click()", Live: "setEditing(false)", Sequence: "openSequence()" })) {
      await page.eval(`setEditing(true);$('${id}').click()`);
      assert.notEqual(await page.eval("outMode"), "program");
      await page.eval(end);
      assert.equal(await page.eval("outMode"), "program", `${id}, ${name}`);
      assert.deepEqual(await out(), was, `${id}, ${name}`);
      if (name === "Blackout") {
        await page.eval(`$('${id}').click();setOut('white')`);
        assert.deepEqual(await page.eval(`[outMode,$('${id}').disabled,$('outProgram').disabled]`), ["program", true, false]);
        await page.eval("$('black').click()");
        assert.deepEqual(await page.eval(`[outMode,$('${id}').disabled]`), ["program", false]);
      }
    }
  }
  await page.eval("setOut('white')");
  assert.equal(await page.eval("outMode"), "program", "only Map has the selector");
});

test("the show runs on while the output is on Program, and waits in the other three", async () => {
  await fresh();
  await page.eval("tSeq=true;route=[0,1,2];resetRoute();setControl('auto',64);phrase=3;0");
  await page.until("phrase>3.5");
  assert.match(await page.eval("outputState().play"), /^Next in/);
  for (const id of ["outDraft", "outOutline", "outWhite"]) {
    await page.eval(`$('${id}').click()`);
    const at = await page.eval("phrase"), beat = await page.eval("beat");
    assert.equal(await page.eval("outputState().play"), "Scenes wait");
    await page.until(`beat>${beat}+1`);
    assert.equal(await page.eval("phrase"), at, id);
    await page.eval("$('outProgram').click()");
    await page.until(`phrase>${at}`);
  }
  await page.eval("tSeq=false;0");
});

test("Apply in any mode keeps the mode, and Previous map brings the earlier one back", async () => {
  await fresh();
  const was = await out();
  await page.eval(`$('outWhite').click();${BRANCH}`);
  await page.until(IDLE);
  await page.eval("showDraft();$('applyMap').click()");
  assert.deepEqual(await page.eval("[outMode,hasDraft(),JSON.stringify(air.mask)===maskText(m)]"), ["white", false, true]);
  await page.eval("$('takeBack').click()");
  assert.deepEqual(await page.eval(`[outMode,hasDraft(),${SUM}(mapData)===${SUM}(draftMap)]`), ["white", true, true]);
  await page.eval("$('outProgram').click()");
  assert.deepEqual(await out(), was);
});

test("a new project starts on Draft, keeps the last picture until its map is ready, and its last step applies the map", async () => {
  await fresh();
  await page.eval("window.held=[];window.realPost=worker.postMessage.bind(worker);worker.postMessage=x=>{held.push(x)};window.answer=()=>accept(field(held.shift().m));0");
  const was = await out();
  await page.eval("showProject(newProject('Bare'),null,true,false,true);setEditing(true);setStep(5)");
  assert.deepEqual(await page.eval("[outMode,onDraft()]"), ["draft", false]);
  assert.equal((await out())[0], was[0]);
  assert.match(await page.eval("showDraft(),$('draftText').textContent"), /^Computing/);
  await page.eval("while(held.length)answer();0");
  assert.equal(await page.eval("onDraft()"), true);
  await page.eval("showDraft()");
  assert.equal(await page.eval("$('doneMask').textContent"), "Done, back to Live");
  await page.eval(BRANCH + ";draw();showDraft()");
  assert.equal(await page.eval("$('doneMask').textContent"), "Apply map and go to Live");
  await page.eval("$('doneMask').click()");
  assert.deepEqual(await page.eval("[editing,outMode]"), [true, "draft"], "Map stays open until the map is ready");
  await page.eval("while(held.length)answer();worker.postMessage=realPost;0");
  assert.deepEqual(await page.eval(`[editing,outMode,hasDraft(),${SUM}(mapData)===${SUM}(draftMap)]`), [false, "program", false, true]);
});

test("a project created during Blackout starts on Program, so lifting it never lights the draft", async () => {
  await fresh();
  await page.eval("$('black').click();showProject(newProject('Dark'),null,true,false,true);setEditing(true);setStep(3)");
  await page.eval(BRANCH);
  await page.until(IDLE);
  assert.equal(await page.eval("outMode"), "program");
  await page.eval("$('black').click()");
  assert.deepEqual(await page.eval("[outputState().what,mapData===air.map,hasDraft()]"), ["Program", true, true]);
});

test("going elsewhere while the last step applies does not pull the operator back to Live", async () => {
  await fresh();
  await page.eval("window.held=[];window.realPost=worker.postMessage.bind(worker);worker.postMessage=x=>{held.push(x)};window.answer=()=>accept(field(held.shift().m));0");
  await page.eval(BRANCH + ";draw();showDraft();$('doneMask').click();openSequence()");
  await page.eval("while(held.length)answer();worker.postMessage=realPost;0");
  assert.deepEqual(await page.eval("[sequencing,hasDraft()]"), [true, false]);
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

test("a saved settings file holds the circles on the output, so loading it never applies a draft", async () => {
  await fresh();
  const was = await page.eval("JSON.stringify(air.circles)");
  await page.eval("saveState(true);orbs.count=2;placeOrbs();orbShow();setEditing(false)");
  await page.until(IDLE);
  const file = await page.eval("(async()=>{const real=download;let got;download=b=>{got=b};try{$('saveSet').click()}finally{download=real}return got.text()})()");
  await page.eval(`openText(${JSON.stringify(file)},'s.json')`);
  assert.equal(await page.eval("JSON.stringify(air.circles)"), was);
  assert.deepEqual(await page.eval("[orbs.count,hasDraft()]"), [2, true]);
});

test("an old settings file takes over the circles on the output, not the ones of the draft", async () => {
  await fresh();
  const was = await page.eval("airCircles().list.slice(0,2)");
  await page.eval("orbs.manual[0]=[600,300,70,70];placeOrbs();orbShow();0");
  await page.eval("(()=>{const o=config();delete o.orbs.six;o.orbs.count=3;o.orbs.manual=[null,null,null,null];return openText(JSON.stringify(o),'old.json')})()");
  assert.deepEqual(await page.eval("airCircles().list.slice(0,2)"), was);
  assert.deepEqual(await page.eval("orbs.manual[0]"), [600, 300, 70, 70]);
  assert.equal((await bar())[0], "draft");
});

test("a mask out of bounds never becomes the one on the output, so saving goes on after Undo", async () => {
  await fresh();
  await page.eval("$('outDraft').click()");
  const was = await page.eval("JSON.stringify(air.mask)");
  await page.eval("saveState();m.groups[1].p[0][0]=20000;sync();0");
  await page.until(IDLE);
  assert.equal(await page.eval("JSON.stringify(air.mask)"), was);
  await page.eval("$('applyMap').click();draw();$('undo').click()");
  await page.until(IDLE);
  await page.eval("m.dx=33;sync();autosave()");
  assert.deepEqual(await page.eval("[blocked,JSON.parse(keep.get(SAVED+proj.id)).project.draft.mask.dx]"), ["", 33]);
  await page.until(IDLE);
  assert.equal(await page.eval("JSON.stringify(air.mask)"), was);
});

test("a map with a cutout is applied whole, and leaves no draft behind", async () => {
  await fresh();
  await page.eval("saveState();m.groups.push({n:'Leaves',g:2,poly:true,p:[[100,100],[300,100],[200,300]]});sync();0");
  await page.until(IDLE);
  await page.eval("showDraft();$('applyMap').click()");
  assert.equal((await bar())[0], "same");
  assert.equal(await page.eval("snapshot().draft"), null);
});

test("the picture stays where it is while a map is edited, computed, applied and dropped, at any width", async () => {
  // The same two maps at every width: each is computed once.
  const page = await openPage({ still: true, keepMaps: true, dir: buildPage(), native: true });
  try {
    for (const w of [760, 900, 960, 1000, 1040, 1100, 1180, 1181, 1200, 1360]) {
      await page.width(w);
      const top = () => page.eval("showDraft(),Math.round(stage.getBoundingClientRect().y)");
      const tops = {};
      await page.eval("airBefore=null;createProject('sample')");
      await page.until(IDLE);
      await page.eval("setEditing(true);setStep(3);0");
      tops["nothing changed"] = await top();
      // In one go, so that the map cannot be there already.
      tops["being computed"] = await page.eval(`${BRANCH};showDraft();Math.round(stage.getBoundingClientRect().y)`);
      await page.until(IDLE);
      tops.edited = await top();
      await page.eval("$('outDraft').click()");
      tops["draft on the output"] = await top();
      await page.eval("$('outProgram').click();$('applyMap').click()");
      await page.until("!wantApply&&!hasDraft()");
      tops["applied, with an earlier map to go back to"] = await top();
      await page.eval(BRANCH);
      await page.until(IDLE);
      tops["edited again"] = await top();
      await page.eval("$('dropDraft').click()");
      tops.dropped = await top();
      const was = tops["nothing changed"];
      assert.deepEqual(tops, Object.fromEntries(Object.keys(tops).map((k) => [k, was])), `at ${w}`);
    }
  } finally { page.close(); }
});

test("the bar of a waiting queue keeps its one line in Map, where the bar of the map has two", async () => {
  await fresh();
  try {
    for (const w of [900, 1180]) {
      await page.width(w);
      const tall = await page.eval("(()=>{const b=$('seqBar'),was=b.hidden;b.hidden=false;const h=['seqBar','draftBar'].map(id=>$(id).offsetHeight);b.hidden=was;return h})()");
      assert.ok(tall[0] > 30 && tall[0] <= 48, `the queue's bar is ${tall[0]} high at ${w}`);
      assert.ok(tall[1] > 60, `the map's bar is ${tall[1]} high at ${w}`);
    }
  } finally {
    await page.width(1360);
  }
});
