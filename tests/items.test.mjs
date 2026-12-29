// Blocks of a queue with a length, a background and a colour shift of their own, and scenes that come more than once.
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import test, { after } from "node:test";
import { ROOT, buildPage, openPage } from "./tools.mjs";

let page;
const open = async () => (page ??= await openPage({ still: true, keepMaps: true, dir: buildPage() }));
after(() => page?.close());
// Scene 1, then 2 for 16 beats over Dots at +20°, then 1 again for 128 beats, then 3; the queue's length is 64.
async function fresh(more = "0") {
  await open();
  await page.eval(`(()=>{const p=newProject('Set');Object.assign(p.show.tree,{seq:true,order:'set',span:64,route:[0,1,0,2],items:[{at:1,span:16,background:6,shift:20},{at:2,span:128,background:null,shift:null}]});
    Object.assign(p.show.background,{on:true,seq:true,link:'scene',span:32,order:'set',route:[3,4,3],items:[{at:1,span:128}]});applyConfig(projectSettings(p))})();
    if(!paused)$('pause').click();openSequence('tree');${more};seqDraw();seqShow();0`);
}
/** Goes on by n beats as the show does, and says what plays. */
const go = (n) => page.eval(`phrase+=${n};backPhrase+=${n};advance(0,0);backAdvance(0,0);showNext();[scene,item,treeSpan(),back.mode,Math.round(phrase)]`);

test("every block plays as long as it lasts, with its own look, and a scene that repeats goes on from its place", async () => {
  await fresh();
  const pair = (i) => page.eval(`backPairs0[${i}]`);
  assert.deepEqual(await go(63), [0, 0, 64, await pair(0), 63]);
  assert.deepEqual(await go(1), [1, 1, 16, 6, 0]);
  assert.equal(await page.eval("backPairShift()"), 20);
  assert.match(await page.eval("$('nextWhen').textContent"), /16 BEATS/);
  assert.deepEqual(await go(16), [0, 100, 128, await pair(0), 0]);
  assert.deepEqual(await go(100), [0, 100, 128, await pair(0), 100]);
  assert.deepEqual(await go(28), [2, 2, 64, await pair(2), 0]);
  assert.deepEqual(await go(64), [0, 0, 64, await pair(0), 0]);
});

test("a background block of its own count lasts as long as it says", async () => {
  await fresh("back.auto.link='queue';backGoOn(3);0");
  const at = async (n) => (await go(n), page.eval("[back.mode,backItem,backSpan()]"));
  assert.deepEqual(await at(32), [4, 4, 128]);
  assert.deepEqual(await at(127), [4, 4, 128]);
  assert.deepEqual(await at(1), [3, 103, 32]);
  assert.deepEqual(await at(32), [3, 3, 32]);
});

test("a scene played by hand or cued is its next block", async () => {
  await fresh();
  await go(64);
  await page.eval("cueTree(0);0");
  assert.deepEqual(await go(0), [0, 100, 128, 4, 0]);
  await fresh("setCue('tree',2);0");
  assert.deepEqual((await go(64)).slice(0, 3), [2, 2, 64]);
  // At a change the new queue comes in first; the cue is a block of it, and the queue goes on from there.
  await fresh("seqEdit(d=>{d.route=[5,19,10];d.own={19:{len:32,back:6,shift:20}}},'tree');applyNext('tree');setCue('tree',19);0");
  assert.deepEqual(await go(64), [19, 19, 32, 6, 0]);
  assert.deepEqual((await go(32)).slice(0, 2), [10, 10]);
  // A scene that is in no queue lasts as long as the queue says.
  await page.eval("cueTree(8);0");
  assert.deepEqual((await go(0)).slice(0, 3), [8, 8, 64]);
});

test("what is drawn is what plays, whatever the blocks", async () => {
  await fresh();
  const bad = await page.eval(`(()=>{let n=7;const r=k=>(n=n*16807%2147483647)%k,bad=[];
    for(let t=0;t<150;t++){
      seqForget();seqEdit(d=>{d.order=['set','bounce','anchor','skip','contrast','hue'][r(6)];d.span=[16,64][r(2)];d.route=[];d.own={};for(let i=2+r(6);i--;){const id=newItem(d.route,r(4));d.route.push(id);if(r(2))d.own[id]={len:[8,32,128][r(3)],...(r(2)?{back:r(11),shift:r(90)}:{})}}},'tree');
      const d=seqNow('tree');applyNow('tree');select(sceneOf(d.route[0]),d.route[0]);
      const items=seqItems('tree',d),round=seqRound('tree',d);let beats=0;
      for(const [k,id] of round.entries()){
        const it=items.find(x=>x.id===id),want=pairOf(id,d.own,back.auto.pairs,back.auto.shifts);
        if(item!==id||scene!==it.x||treeSpan()!==it.len||back.mode!==want.back||backPairShift()!==want.shift||(['set'].includes(d.order)&&it.at!==beats)){bad.push([d,k,item,treeSpan()]);break}
        const next=goItem('tree'),look=nextPair();beats+=it.len;phrase=treeSpan();advance(0,0);
        if(next!==item||look.back!==back.mode){bad.push(['next',d,k,next,item]);break}
      }
      if(beats!==roundBeats('tree',d))bad.push(['round',d])}
    return bad})()`);
  assert.deepEqual(bad.slice(0, 2), []);
});

test("a scene clicked with “keep” goes on inside its own block", async () => {
  await fresh("afterClick='keep';0");
  await go(40);
  await page.eval("cueTree(1);0");
  assert.deepEqual((await go(0.01)).slice(0, 3), [1, 1, 16]);
  assert.equal(await page.eval("Math.round(phrase)"), 8);
  assert.deepEqual((await go(8)).slice(0, 2), [0, 100]);
  await fresh("afterClick='keep';back.auto.link='queue';back.auto.own={4:{len:16}};backGoOn(3);backPhrase=20;byHand('back',()=>backSelect(4));backAdvance(.01,0)");
  assert.deepEqual(await page.eval("[back.mode,Math.round(backPhrase)]"), [4, 4]);
  await page.eval("afterClick='again';0");
});

test("“In order” goes on from the scene, whichever block that was", async () => {
  const start = "Object.assign(back.auto,{link:'scene'});runTree({profile:-1,order:'set',span:64,route:[5,1,105,2],own:{105:{back:6,shift:20}}});select(5,105)";
  await fresh(`${start};setControl('order','all')`);
  assert.equal(await page.eval("sceneOf(peekNext())"), 6);
  assert.equal((await go(64))[0], 6);
  for (const how of ["applyNow('tree')", "applyNext('tree')"]) {
    await fresh(`${start};seqEdit(d=>d.order='all','tree');${how}`);
    assert.equal(await page.eval("sceneOf(goItem('tree'))"), 6);
    assert.equal((await go(64))[0], 6);
  }
});

test("the strip of the output counts on from the scene also when a block of a queue is still on", async () => {
  await fresh("runTree({profile:-1,order:'set',span:64,route:[5,1,105,2],own:{}});select(5,105);setControl('order','all')");
  assert.deepEqual(await page.eval("seqAir();[...$('sqAirList').querySelectorAll('b')].map(b=>names.indexOf(b.textContent))"), [5, 6, 7, 8, 9]);
  // While one queue waits, the words about a later draft say so.
  await fresh("seqEdit(d=>d.route=[0,7],'tree');applyNext('tree');seqEdit(d=>d.route=[0,8],'tree')");
  assert.match(await page.eval("$('sqThen').textContent"), /^If you apply this instead: At the next change/);
});

test("what is announced is what comes, with cues, waiting queues and blocks of their own", async () => {
  await fresh();
  const bad = await page.eval(`(()=>{let n=11;const r=k=>(n=n*16807%2147483647)%k,bad=[],turn=k=>{phrase=treeSpan();advance(0,0)};
    seqForget();
    for(let t=0;t<1500;t++){
      const a=r(9);
      if(a<3)seqEdit(d=>{d.order=['set','bounce','anchor','skip','contrast','hue','all'][r(7)];if(r(2)){d.route=[];d.own={};for(let i=1+r(6);i--;){const id=newItem(d.route,r(5));d.route.push(id);if(r(2))d.own[id]={len:[8,32,128][r(3)],...(r(2)?{back:r(11),shift:r(90)}:{})}}}},'tree');
      else if(a===3)applyNow('tree');else if(a<6)applyNext('tree');else if(a===6)setCue('tree',r(6));else if(a===7&&cue.tree<0)cueTree(r(6));
      if(!seq.tree.pend&&usesQueue()&&!route.length)continue;
      const next=goItem('tree'),look=nextPair(),p=seq.tree.pend,len=p?lenOf(p,next):usesQueue()&&treeOwn[next]?.len||num('auto');turn();
      if(sceneOf(next)!==scene||look.back!==back.mode||(look.shift||0)!==backPairShift()||len!==treeSpan()||$('tSeqSum').textContent.split(' ')[0]!==String(treeSpan())){bad.push([t,vals.order,route.slice(),next,item,look,back.mode,len,treeSpan(),$('tSeqSum').textContent]);if(bad.length>3)break}
    }
    seqForget();return bad})()`);
  assert.deepEqual(bad, []);
});

test("the list of changes names only what will be heard and seen", async () => {
  await fresh("seqEdit(d=>{d.own[0]={len:32,back:9};d.order='all'},'tree')");
  const list = await page.eval("seqDiff().map(x=>x[1])");
  assert.ok(!list.some((x) => /lasts 64 beats, not 64|Black Parasite over Rays/.test(x)), list.join("; "));
  // Set, put back and set again in another order is no change.
  await fresh("runTree({profile:-1,order:'set',span:64,route:[0,1],own:{1:{len:16,back:6,shift:20}}});seqAt=1;seqDraw()");
  await page.eval("$('sqLenOwn').click();[...$('sqLens').children].find(b=>b.textContent==='16').click()");
  assert.deepEqual(await page.eval("[seqDrafts(),seq.tree.draft]"), [[], null]);
  // Nor is a length of its own that is the queue's.
  await fresh("runTree({profile:-1,order:'set',span:16,route:[0,1],own:{1:{len:16}}});seqEdit(d=>d.own={},'tree')");
  assert.deepEqual(await page.eval("[seqDrafts(),seqDiff()]"), [[], []]);
});

test("blocks are repeated, set and put back in the draft only", async () => {
  await fresh("seqAt=1;0");
  const show = await page.eval("JSON.stringify([route,treeOwn])");
  await page.eval("$('sqTwice').click()");
  assert.deepEqual(await page.eval("[seqNow('tree').route,seqNow('tree').own[101],seqAt]"), [[0, 1, 101, 100, 2], { len: 16, back: 6, shift: 20 }, 2]);
  await page.eval("$('sqLenOwn').click();$('sqBackOwn').click();$('sqShiftOwn').click()");
  assert.equal(await page.eval("seqNow('tree').own[101]"), undefined);
  await page.eval("[...$('sqLens').children].find(b=>b.textContent==='256').click()");
  assert.deepEqual(await page.eval("seqNow('tree').own[101]"), { len: 256 });
  // The length of the queue is no length of its own.
  await page.eval("[...$('sqLens').children].find(b=>b.textContent==='64').click()");
  assert.equal(await page.eval("seqNow('tree').own[101]"), undefined);
  await page.eval("$('sqBank').children[1].click();$('sqRemove').click()");
  assert.deepEqual(await page.eval("seqDiff().map(x=>x.join(' '))"), ["+ The Watcher after The Watcher", "= A round: 1 min 49 s → 2 min 14 s"]);
  assert.equal(await page.eval("JSON.stringify([route,treeOwn])"), show);
  await page.eval("$('sqUndo').click();$('sqUndo').click();0");
  await page.eval("seqEdit(d=>{d.route=allScenes.concat(allScenes,allScenes).map((x,i)=>x+100*Math.floor(i/24)).slice(0,64)},'tree');$('sqBank').children[1].click()");
  assert.equal(await page.eval("seqNow('tree').route.length"), 64);
});

test("the list has every block, and sets its beats", async () => {
  await fresh();
  await page.eval("$('sqAsList').click()");
  assert.deepEqual(await page.eval("[...$('sqTable').children].map(r=>[r.querySelector('b').textContent,r.querySelector('select').value,r.children[2].textContent])"),
    [["Black Parasite", "64", "1 · 0:00"], ["The Watcher", "16", "65 · 0:25"], ["Black Parasite", "128", "81 · 0:32"], ["Infection", "64", "209 · 1:23"]]);
  await page.eval("(s=>{s.value='32';s.onchange()})($('sqTable').children[3].querySelector('select'))");
  assert.deepEqual(await page.eval("seqNow('tree').own[2]"), { len: 32 });
  await page.eval("$('sqAsLine').click()");
  assert.equal(await page.eval("$('sqTable').hidden"), true);
});

test("a project keeps its blocks, and one of version 1 plays as it did", async () => {
  await fresh();
  const shape = "(p=>[p.version,p.show.tree.route,p.show.tree.items,p.show.background.items])(snapshot())";
  const was = await page.eval(shape);
  assert.deepEqual(was, [3, [0, 1, 0, 2], [{ at: 1, span: 16, background: 6, shift: 20 }, { at: 2, span: 128, background: null, shift: null }], [{ at: 1, span: 128 }]]);
  await page.eval("applyConfig(projectSettings(upgradeProject(JSON.parse(JSON.stringify(snapshot())))));0");
  assert.deepEqual(await page.eval(shape), was);
  const old = fs.readFileSync(path.join(ROOT, "tests/fixtures/projects/full.treelive"), "utf8");
  await page.eval(`applyConfig(projectSettings(upgradeProject(${old})));0`);
  assert.deepEqual(await page.eval("[route,treeOwn,treeSpan()===num('auto')]"), [JSON.parse(old).show.tree.route, {}, true]);
  // “No program” brings the blocks set by hand back too.
  await fresh("seqEdit(d=>Object.assign(d,seqProgram('tree',3)),'tree');applyNow('tree')");
  assert.deepEqual(await page.eval("treeOwn"), {});
  await page.eval("seqEdit(d=>Object.assign(d,seqProgram('tree',-1)),'tree');applyNow('tree')");
  assert.deepEqual(await page.eval("[route,treeOwn]"), [[0, 1, 100, 2], { 1: { len: 16, back: 6, shift: 20 }, 100: { len: 128 } }]);
  assert.deepEqual(page.errors, []);
});
