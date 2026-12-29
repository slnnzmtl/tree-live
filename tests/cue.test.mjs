// The next change: a cue, “Go”, and a scene that is held until “Go”.
import assert from "node:assert/strict";
import test, { after } from "node:test";
import { buildPage, openPage } from "./tools.mjs";

let page;
after(() => page?.close());
// Stopped, both lanes of the tree on, scene 3 of a queue 3 → 7 → 9, 10 of 64 beats in. The background: a queue 1 → 2, 5 of 32 beats in.
async function fresh(more = "") {
  page ??= await openPage({ still: true, keepMaps: true, dir: buildPage() });
  await page.eval(`frame=()=>{};paused=true;outMode='program';afterClick='again';seqForget();vals.order='set';route=[3,7,9];setControl('auto',64);setLanes(false,false);backLanes(false,false);
    back.on=true;Object.assign(back.auto,{link:'queue',order:'set',route:[1,2],span:32});select(3);backSelect(1);setLanes(true,true);backLanes(true,true);phrase=10;backPhrase=5;${more};0`);
}
const now = () => page.eval("[scene,back.mode]");
const cues = () => page.eval("[cue.tree,cue.back]");
const beat = () => page.eval("phrase=64.25;advance(0,0);[scene,phrase]");
const alt = (pads, i) => page.eval(`${pads}[${i}].dispatchEvent(new MouseEvent('click',{altKey:true,bubbles:true}))`);
const deck = (l) => page.eval(l === "tree" ? "showNext(),[$('nextWhen').textContent,$('nextName').textContent,$('treeDeck').classList.contains('cued'),$('uncueTree').hidden,$('goTree').disabled]" : "backShowNext(),[$('backNext').textContent,$('backNextName').textContent,$('backNow').classList.contains('cued'),$('uncueBack').hidden,$('goBack').disabled]");

test("a cued scene plays at the next change, once, and the queue goes on from its place", async () => {
  await fresh();
  const names = await page.eval("names");
  await alt("buttons", 9);
  assert.deepEqual([await now(), await cues(), await page.eval("phrase")], [[3, 1], [9, -1], 10], "nothing plays yet");
  assert.deepEqual(await deck("tree"), ["PAUSED · 54 BEATS", names[9], true, false, false]);
  assert.deepEqual(await page.eval("[buttons[9].querySelector('.cue').textContent,buttons[7].querySelector('.cue').hidden]"), ["CUED", true]);
  assert.deepEqual(await beat(), [9, 0.25]);
  assert.deepEqual(await cues(), [-1, -1]);
  assert.deepEqual(await beat(), [3, 0.25], "after 9 the queue starts again");
  // A scene outside of the queue: then the queue from its start.
  await alt("buttons", 20);
  assert.equal((await beat())[0], 20);
  assert.equal((await beat())[0], 3);
});

test("a cue is taken back by the same click, by × and by playing it, and stays when another scene is chosen", async () => {
  await fresh();
  await alt("buttons", 9);
  await alt("buttons", 9);
  assert.deepEqual(await cues(), [-1, -1]);
  await alt("buttons", 9);
  await alt("backPads", 6);
  await page.eval("$('uncueTree').click();$('uncueBack').click()");
  assert.deepEqual(await cues(), [-1, -1]);
  await alt("buttons", 3);
  assert.deepEqual(await cues(), [-1, -1], "the scene that plays is not the next one");
  await alt("buttons", 9);
  await page.eval("buttons[5].click()");
  assert.deepEqual([await now(), await cues()], [[5, 1], [9, -1]]);
  await page.eval("buttons[9].click()");
  assert.deepEqual([await now(), await cues()], [[9, 1], [-1, -1]]);
  // It is not part of the show that is saved, and a loaded one drops it.
  await alt("buttons", 5);
  assert.equal(await page.eval("JSON.stringify(config()).includes('cue')"), false);
  await page.eval("applyConfig(config())");
  assert.deepEqual(await cues(), [-1, -1]);
});

test("Go makes the next change now, by the buttons and by Return, and what the deck said is what plays", async () => {
  await fresh();
  await page.press("Enter");
  assert.deepEqual([await now(), await page.eval("[phrase,backPhrase]")], [[7, 1], [0, 5]]);
  await page.eval("shortcut({code:'Enter',shiftKey:true,preventDefault(){}})");
  assert.deepEqual([await now(), await page.eval("backPhrase")], [[7, 2], 0]);
  await page.eval("showNext();backShowNext();$('goTree').click();$('goBack').click()");
  assert.deepEqual(await now(), [9, 1]);
  for (const setup of ["", "vals.order='bounce'", "vals.order='skip'", "vals.order='hue'", "vals.order='anchor'", "setLanes(false,false);backLanes(false,false)", "back.auto.link='scene'", "back.auto.link='scene';setLanes(false,false)", "setCue('tree',12);setCue('back',8)", "seqEdit(d=>{d.route=[11,12]},'tree');applyNext('tree')", "seqEdit(d=>{d.route=[4,5]},'back');applyNext('back')", "back.auto.link='scene';seqEdit(d=>{d.link='queue';d.route=[4,5]},'back');applyNext('back')"]) {
    await fresh(setup);
    const lanes = await page.eval("[tSeq,back.auto.seq]");
    const said = [(await deck("tree"))[1], (await deck("back"))[1]];
    await page.eval("goBack()");
    const ground = await page.eval("backNames[back.mode]");
    await page.eval("goTree()");
    assert.deepEqual([await page.eval("names[scene]"), ground], said, setup);
    assert.deepEqual(await page.eval("[tSeq,back.auto.seq]"), lanes, "the lanes stay, " + setup);
  }
  // By hand, a queue that waits comes in with Go, and Change stays off.
  await fresh("seqEdit(d=>{d.route=[11,12]},'tree');applyNext('tree');setLanes(false,false)");
  await page.eval("goTree()");
  assert.deepEqual(await page.eval("[scene,route,tSeq,tMod,seq.tree.pend]"), [11, [11, 12], false, false, null]);
});

test("Go has nothing to do with an empty queue, a layer that is off, or a draft of the map on the output", async () => {
  await fresh("route=[];back.on=false");
  assert.deepEqual([(await deck("tree")).slice(1), (await deck("back")).slice(1)], [["Queue is empty", false, true, true], ["Layer is off", false, true, true]]);
  await page.eval("goTree();goBack()");
  assert.deepEqual([await now(), await page.eval("back.on")], [[3, 1], false]);
  // A cue is something to go to, and brings the layer on.
  await alt("buttons", 9);
  await alt("backPads", 6);
  assert.deepEqual([(await deck("tree"))[4], (await deck("back")).slice(0, 2)], [false, ["CUED · GO", await page.eval("backNames[6]")]]);
  await page.eval("goTree();goBack()");
  assert.deepEqual([await now(), await page.eval("back.on")], [[9, 6], true]);
  await fresh("outMode='white'");
  await alt("buttons", 9);
  assert.equal((await deck("tree"))[4], true);
  await page.eval("goTree();goBack();phrase=99;backPhrase=99;advance(0,0);backAdvance(0,0)");
  assert.deepEqual([await now(), await cues()], [[3, 1], [9, -1]]);
});

test("a queue that waits comes in first, then the cue plays, and the new queue goes on from its place", async () => {
  await fresh("seqEdit(d=>{d.route=[11,12,13]},'tree');applyNext('tree');setCue('tree',12)");
  assert.equal((await deck("tree"))[1], await page.eval("names[12]"));
  assert.equal((await beat())[0], 12);
  assert.deepEqual(await page.eval("route"), [11, 12, 13]);
  assert.equal((await beat())[0], 13);
});

test("a cued background plays at its own change, or with the scene in place of the pair", async () => {
  await fresh();
  await alt("backPads", 6);
  await beat();
  assert.deepEqual(await now(), [7, 1], "the scene's change is not the background's");
  await page.eval("backPhrase=32.5;backAdvance(0,0)");
  assert.deepEqual([await now(), await page.eval("backPhrase")], [[7, 6], 0.5]);
  await fresh("back.auto.link='scene';back.auto.pairs[7]=4;back.auto.pairs[9]=5;setCue('back',6)");
  const pair = await page.eval("nextPair()");
  assert.deepEqual([pair.scene, pair.back], [7, 6]);
  await beat();
  // One change, so the transition starts from the background that was on.
  assert.deepEqual([await now(), await page.eval("backPrev")], [[7, 6], 1]);
  await beat();
  assert.deepEqual(await now(), [9, 5]);
});

test("with Hold a choice by hand stays until Go, and the count starts again there", async () => {
  await fresh("afterClick='hold'");
  await page.eval("buttons[7].click()");
  assert.deepEqual((await deck("tree")).slice(0, 2), ["HELD · GO", await page.eval("names[9]")]);
  await page.eval("phrase=500;advance(0,0)");
  assert.equal(await page.eval("scene"), 7);
  await page.press("Enter");
  assert.deepEqual(await page.eval("[scene,phrase,onHold.tree]"), [9, 0, false]);
  assert.equal((await beat())[0], 3);
  // The background holds for itself, also against the scene it follows.
  await fresh("afterClick='hold';back.auto.link='scene';back.auto.pairs[7]=4;back.auto.pairs[9]=5");
  await page.eval("backPads[8].click()");
  await beat();
  assert.deepEqual(await now(), [7, 8]);
  await page.eval("goBack()");
  assert.deepEqual([await now(), await page.eval("onHold.back")], [[7, 5], false]);
  // Auto, another setting or a queue applied at once end it too, without a jump.
  for (const end of ["$('run-auto').click()", "document.querySelectorAll('#afterBox button')[0].click()", "seqEdit(d=>{d.route=[7,9,2]},'tree');applyNow('tree')"]) {
    await fresh("afterClick='hold'");
    await page.eval("buttons[7].click();phrase=500;0");
    await page.eval(end);
    await page.eval("advance(0,0)");
    assert.deepEqual(await page.eval("[scene,phrase,onHold.tree]"), [7, 0, false], end);
  }
  // Nothing to hold when nothing changes by itself.
  await fresh("afterClick='hold';setLanes(false,false)");
  await page.eval("buttons[7].click()");
  assert.equal(await page.eval("onHold.tree"), false);
});

test("what the background deck names is what plays with the scene, also when new pairs or another link wait", async () => {
  const follow = "back.auto.link='scene';back.auto.pairs[3]=1;back.auto.pairs[7]=4;back.auto.pairs[9]=5";
  const wait = (d) => `;seqEdit(d=>{${d}},'back');applyNext('back')`;
  for (const [setup, want] of [
    [wait("d.pairs[3]=5;d.pairs[7]=8"), 8],
    [wait("d.link='queue';d.order='set';d.route=[9,10]"), 9],
    [wait("d.link='manual'"), 1],
    [wait("d.link='manual'") + ";setCue('back',6)", 6],
    [wait("d.pairs[7]=8") + ";setLanes(false,false)", 8],
    [";vals.order='random';route=[3,7];bag=[7]", 4],
  ]) for (const by of ["phrase=64;advance(0,0)", "goTree()", "goBack()"]) {
    await fresh(follow + setup);
    if (by.startsWith("phrase") && !(await page.eval("tSeq"))) continue;
    const said = (await deck("back"))[1];
    await page.eval(by);
    assert.deepEqual([await page.eval("back.mode"), said, await page.eval("cue.back")], [want, await page.eval(`backNames[${want}]`), -1], setup + " " + by);
  }
  // A round of the tree that is not drawn yet is drawn for it.
  await fresh(follow + ";vals.order='random';route=[3,7];bag=[]");
  assert.deepEqual((await deck("back")).slice(1), ["With the scene", false, true, false]);
  await page.eval("goBack()");
  assert.deepEqual([await now(), (await deck("tree"))[1]], [[3, 4], await page.eval("names[7]")]);
});

test("only a change uses up a cued background: not Auto, a click on a scene, or turning the layer on", async () => {
  await fresh("setLanes(false,false);backLanes(false,false);back.auto.link='scene';back.auto.pairs[3]=1;back.auto.pairs[5]=2;setCue('tree',12);setCue('back',8)");
  await page.eval("$('run-auto').click()");
  assert.deepEqual([await now(), await cues()], [[3, 1], [12, 8]]);
  await page.eval("buttons[5].click()");
  assert.deepEqual([await now(), await cues()], [[5, 2], [12, 8]]);
  await beat();
  assert.deepEqual([await now(), await cues()], [[12, 8], [-1, -1]]);
  // The background that comes back with the layer is not the next one any more.
  await fresh("back.auto.link='scene';back.auto.pairs[7]=4;back.on=false;setCue('back',1);$('backOn').click()");
  assert.deepEqual(await cues(), [-1, -1]);
  await beat();
  assert.deepEqual(await now(), [7, 4]);
});

test("a background layer that was off comes back with what its deck says, and its count starts again", async () => {
  // On its own count, off for longer than a background lasts.
  const off = (first = "0") => `back.auto.link='queue';back.auto.span=32;back.auto.route=[1,2,3];setLanes(false,false);backLanes(true,false);backSelect(1);${first};$('backOn').click();for(let i=0;i<9;i++)backAdvance(4.5,.25)`;
  await fresh(off());
  await page.eval("$('backOn').click();backAdvance(.1,.02)");
  assert.deepEqual(await page.eval("[back.on,back.mode,backFade]"), [true, 1, 0]);
  await page.eval("backAdvance(31,.25)");
  assert.equal(await page.eval("back.mode"), 1);
  await page.eval("backAdvance(1,.25)");
  assert.equal(await page.eval("back.mode"), 2);
  // A cue and a queue that wait are not used up by turning the layer on.
  await fresh(off("seqEdit(d=>d.route=[5,6],'back');applyNext('back');setCue('back',8)"));
  await page.eval("$('backOn').click();backAdvance(.1,.02)");
  assert.deepEqual(await page.eval("[back.mode,cue.back,!!seq.back.pend]"), [1, 8, true]);
});

test("Go in Manual turns on no lane, whatever comes in with it", async () => {
  await fresh("openSequence('back');openPrograms();$('sqPrograms').children[3].click();$('sqUse').click();seqEdit(d=>d.link='manual','back');applyNext('back');setEditing(false);$('run-manual').click();goBack()");
  assert.deepEqual(await page.eval("[tSeq,tMod,back.auto.seq,back.auto.mod,seq.back.pend]"), [false, false, false, false, null]);
});

test("a cue for the scene that was due keeps the order's round, and a file that is refused keeps the cue", async () => {
  const round = async (order, cueAt) => { await fresh(`vals.order='${order}';route=[3,7,9,11]`); const out = []; for (let i = 0; i < 6; i++) { if (i === cueAt) await page.eval("setCue('tree',peekNext())"); out.push((await beat())[0]); } return out; };
  for (const order of ["anchor", "bounce", "contrast", "skip"]) assert.deepEqual(await round(order, 1), await round(order, -1), order);
  await fresh("setCue('tree',9)");
  await page.eval("try{applyConfig({version:'TreeLive-2'})}catch{}");
  assert.deepEqual(await cues(), [9, -1]);
});

test("Go with “By hand” waiting leaves the background, also when the tree's next scene is not known", async () => {
  await fresh("back.auto.link='scene';back.auto.pairs[3]=5;seqEdit(d=>{d.order='random';d.route=[7,9]},'tree');applyNext('tree');seqEdit(d=>d.link='manual','back');applyNext('back')");
  await page.eval("goBack()");
  assert.deepEqual([await now(), await page.eval("[back.auto.seq,seq.back.pend]")], [[3, 1], [false, null]]);
  // With Change off, “Go” is what a waiting queue waits for, and the line says so.
  await fresh("seqEdit(d=>d.route=[7],'tree');applyNext('tree');setLanes(false,false)");
  assert.equal(await page.eval("seqWaits('tree')"), "The new tree queue waits for “Go”: “Change” is off.");
});
