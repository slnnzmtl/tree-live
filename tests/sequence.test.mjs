// The Sequence tab: a queue is edited as a copy, and gets into the show only when it is applied.
import assert from "node:assert/strict";
import test, { after } from "node:test";
import { buildPage, openPage } from "./tools.mjs";

let page;
const open = async () => (page ??= await openPage({ still: true, keepMaps: true, dir: buildPage() }));
after(() => page?.close());

// Paused, on scene 1, with a queue 1 → 2 → 3 every 64 beats, 10.5 beats in. The background counts for itself.
const show = "JSON.stringify([scene,back.mode,phrase,backPhrase,seqLayers.tree.live(),seqLayers.back.live()])";
async function fresh() {
  await open();
  await page.eval(`(()=>{const o=projectSettings({...newProject('Set')});o.route=[0,1,2];o.values.order='set';o.values.auto='64';o.scene=0;o.auto.seq=true;o.back.on=true;o.back.auto={...o.back.auto,seq:true,route:[3,4],order:'set',span:32};applyConfig(o)})();
    if(!paused)$('pause').click();phrase=10.5;backPhrase=4.5;openSequence('tree')`);
}
const bank = (i) => page.eval(`$('sqBank').children[${i}].click()`);
const queue = (l = "tree") => page.eval(`seqNow('${l}').route`);
// Moves the show on by hand, in beats.
const beats = (n) => page.eval(`advance(${n},0);phrase+=0;backAdvance(${n},0);0`);

test("editing, reordering, undoing and discarding a queue leave the show and both countdowns alone", async () => {
  await fresh();
  const was = await page.eval(show);
  await bank(8);
  await page.eval("seqAt=0;seqDrop()");
  assert.deepEqual(await queue(), [1, 2, 8]);
  await page.eval("seqAt=2;seqDraw();$('sqEarlier').click()");
  assert.deepEqual(await queue(), [1, 8, 2]);
  await page.eval("seqMove(0,2)");
  assert.deepEqual(await queue(), [8, 2, 1]);
  await page.eval("$('sqUndo').click();$('sqUndo').click()");
  assert.deepEqual(await queue(), [1, 2, 8]);
  await page.eval("$('sqRedo').click()");
  assert.deepEqual(await queue(), [1, 8, 2]);
  await page.eval("openPrograms();$('sqPrograms').children[3].click();$('sqUse').click();$('sqAuto').value='16';$('sqAuto').onchange();$('sqOrder').value='random';$('sqOrder').onchange()");
  assert.equal(await page.eval(show), was);
  await page.eval("openSequence('back');$('sqLink').value='scene';$('sqLink').onchange()");
  await page.eval("seqPairs[0][0].selectedIndex=7;seqPairs[0][0].onchange()");
  await bank(9);
  assert.deepEqual(await queue("back"), [9]);
  assert.equal(await page.eval(show), was);
  assert.equal(await page.eval("$('tabSeq').classList.contains('dot')"), true);
  for (const l of ["tree", "back"]) await page.eval(`openSequence('${l}');seqShow();$('seqDiscard').click()`);
  assert.equal(await page.eval(show), was);
  assert.deepEqual(await page.eval("[seq.tree.draft,seq.back.draft]"), [null, null]);
  await page.eval("$('sqUndo').click()");
  assert.deepEqual(await queue("back"), [9]);
});

test("a queue applied at the next change comes in once, at that change, and the banner counts down in Live", async () => {
  await fresh();
  await page.eval("seqEdit(d=>d.route=[7,8]);seqShow();$('seqNext').click();setEditing(false);seqShow()");
  assert.deepEqual(await page.eval("[$('seqBar').hidden,$('seqText').textContent]"), [false, "The new tree queue comes in at the next change, in 54 beats."]);
  await beats(1);
  await page.eval("phrase=63;0");
  await beats(0);
  assert.deepEqual(await page.eval("[scene,route]"), [0, [0, 1, 2]]);
  await page.eval("phrase=64.25;0");
  await beats(0);
  assert.deepEqual(await page.eval("[scene,route,phrase,seq.tree.pend,seq.tree.draft]"), [7, [7, 8], 0.25, null, null]);
  assert.equal(await page.eval("seqShow(),$('seqBar').hidden"), true);
  await page.eval("phrase=64;0");
  await beats(0);
  assert.equal(await page.eval("scene"), 8);
});

test("edits after “Apply at next change” stay in the draft; it can be cancelled", async () => {
  await fresh();
  await page.eval("seqEdit(d=>d.route=[7,8]);applyNext();seqEdit(d=>d.route=[5])");
  await page.eval("phrase=64;0");
  await beats(0);
  assert.deepEqual(await page.eval("[scene,route,seq.tree.draft.route]"), [7, [7, 8], [5]]);
  await page.eval("applyNext();seqShow();$('seqCancel').click();phrase=64;0");
  await beats(0);
  assert.deepEqual(await page.eval("[scene,route,seq.tree.draft.route]"), [8, [7, 8], [5]]);
});

test("a choice by hand leaves a queue that waits alone: it comes in at the next change", async () => {
  for (const cue of ["buttons[5].click()", "$('next').click()", "shortcut({code:'Digit6',key:'6',preventDefault(){}})"]) {
    await fresh();
    await page.eval(`seqEdit(d=>d.route=[7,8]);applyNext();setEditing(false);${cue}`);
    assert.deepEqual(await page.eval("[seq.tree.pend?.route,route,phrase]"), [[7, 8], [0, 1, 2], 0], cue);
    await page.eval("phrase=64;0");
    await beats(0);
    assert.deepEqual(await page.eval("[route,scene,seq.tree.pend]"), [[7, 8], 7, null], cue);
  }
  for (const cue of ["backPads[6].click()", "$('backFwd').click()", "shortcut({code:'Digit7',key:'&',shiftKey:true,preventDefault(){}})", "shortcut({code:'BracketRight',key:']',preventDefault(){}})"]) {
    await fresh();
    await page.eval(`seqEdit(d=>d.route=[1,2],'back');applyNext('back');setEditing(false);${cue}`);
    assert.deepEqual(await page.eval("[seq.back.pend?.route,back.auto.route]"), [[1, 2], [3, 4]], cue);
    await page.eval("backPhrase=32;0");
    await beats(0);
    // “]” went to 1 already, so there the queue goes on with 2.
    assert.deepEqual(await page.eval("[back.auto.route,back.mode]"), [[1, 2], cue.includes("backFwd") || cue.includes("Bracket") ? 2 : 1], cue);
  }
});

test("the switch in the time strip keeps the background's sheet true, and its queue comes back whole", async () => {
  await fresh();
  const sheet = () => page.eval("[seqPlaces('back',seqNow('back')).length,$('sqLink').value,$('sqBackList').querySelectorAll('.sqItem:not(.ghost)').length,/only by hand/.test($('sqHint').textContent)]");
  await page.eval("openSequence('back');$('run-auto').click()");
  assert.deepEqual(await sheet(), [2, "queue", 2, false]);
  await page.eval("$('run-manual').click()");
  assert.deepEqual(await sheet(), [0, "manual", 0, true]);
  await page.eval("$('run-auto').click()");
  assert.deepEqual(await sheet(), [2, "queue", 2, false]);
  // Another background, or one that is in the queue: nothing of it is lost.
  for (const [i, want] of [[8, [3, 4, 8]], [4, [3, 4]]]) {
    await page.eval("$('run-motion').click()");
    await bank(i);
    assert.deepEqual([await queue("back"), await page.eval("seqNow('back').link")], [want, "queue"]);
    await page.eval("seqShow();$('seqDiscard').click();$('run-auto').click()");
  }
  assert.deepEqual(await queue("back"), [3, 4]);
});

test("the background's queue comes in at the background's own change, or with the scene while it follows the tree", async () => {
  await fresh();
  await page.eval("seqEdit(d=>d.route=[1,2],'back');applyNext('back');phrase=64;0");
  await beats(0);
  assert.deepEqual(await page.eval("back.auto.route"), [3, 4], "the scene changed, not the background");
  await page.eval("backPhrase=32;0");
  await beats(0);
  assert.deepEqual(await page.eval("[back.auto.route,back.mode,backPhrase]"), [[1, 2], 1, 0]);
  // To the pairs, at its own change.
  await page.eval("seqEdit(d=>{d.link='scene';d.pairs[scene]=6},'back');applyNext('back');backPhrase=32;0");
  await beats(0);
  assert.deepEqual(await page.eval("[back.auto.link,back.mode]"), ["scene", 6]);
  // And back to a queue, now with the scene.
  await page.eval("seqEdit(d=>{d.link='queue';d.route=[9]},'back');applyNext('back');backPhrase=99;0");
  await page.eval("phrase=1;0");
  await beats(0);
  assert.equal(await page.eval("back.auto.link"), "scene");
  await page.eval("phrase=64;0");
  await beats(0);
  assert.deepEqual(await page.eval("[back.auto.link,back.mode]"), ["queue", 9]);
});

test("“Apply now” keeps a scene that is in the queue, and leaves for the first one otherwise", async () => {
  await fresh();
  await page.eval("seqEdit(d=>{d.route=[4,0];d.span=8});seqShow();$('seqNow').click()");
  assert.deepEqual(await page.eval("[scene,route,phrase]"), [0, [4, 0], 2.5]);
  await page.eval("seqEdit(d=>d.route=[4,5]);applyNow()");
  assert.deepEqual(await page.eval("[scene,route]"), [4, [4, 5]]);
  // An empty queue cannot be applied.
  await page.eval("$('sqClear').click();seqShow()");
  assert.deepEqual(await page.eval("[$('seqNow').disabled,$('seqNext').disabled]"), [true, true]);
  // With nothing that changes by itself there is no next change; applying turns it on.
  await page.eval("seqStep('past','future');setLanes(false,false);seqEdit(d=>d.route=[4,9]);seqShow()");
  assert.deepEqual(await page.eval("[$('seqNow').disabled,$('seqNext').disabled]"), [false, true]);
  await page.eval("$('seqNow').click()");
  assert.deepEqual(await page.eval("[tSeq,route]"), [true, [4, 9]]);
});

test("a program brings its queue, motion and transition; “No program” brings back what was set by hand", async () => {
  await fresh();
  const was = await page.eval("grabManual()");
  await page.eval("openPrograms();$('sqPrograms').children[5].click();$('sqUse').click();applyNow()");
  assert.deepEqual(await page.eval("[profile,tMod,$('motion').value,num('depth'),num('fade'),num('punch'),route.map(x=>x+1),num('auto'),tDirty]"),
    await page.eval("(p=>[4,true,p[1],p[3],p[5],p[6],p[7],p[4],false])(programs[4])"));
  await page.eval("seqEdit(d=>d.route.reverse());applyNow()");
  assert.deepEqual(await page.eval("[profile,tDirty]"), [4, true]);
  await page.eval("openPrograms();$('sqPrograms').children[0].click();$('sqUse').click();applyNow()");
  assert.deepEqual(await page.eval("grabManual()"), was);
  await page.eval("openSequence('back');openPrograms();$('sqPrograms').children[2].click();$('sqUse').click();applyNow()");
  assert.deepEqual(await page.eval("[back.auto.profile,back.auto.mod,back.auto.motion]"), await page.eval("[1,true,backPrograms[1][1]]"));
  assert.equal(await page.eval("projectProblem(snapshot())"), "");
});

test("the keys of Sequence never launch a scene, and the ones for the moment still work", async () => {
  await fresh();
  const was = await page.eval("[scene,back.mode]");
  for (const k of ["Digit5", "ArrowRight", "BracketRight", "KeyA", "KeyG", "KeyQ"]) await page.press(k);
  await page.press("Digit5", { shift: true });
  assert.deepEqual(await page.eval("[scene,back.mode]"), was);
  assert.deepEqual(await page.eval("[tSeq,back.on,parts.tree,seqAt]"), [true, true, true, 0]);
  await page.press("ArrowRight", { shift: true });
  assert.deepEqual(await queue(), [1, 0, 2]);
  await page.press("KeyZ", { meta: true });
  assert.deepEqual(await queue(), [0, 1, 2]);
  await page.press("Delete");
  assert.equal((await queue()).length, 2);
  await page.press("KeyB");
  assert.equal(await page.eval("black"), true);
  await page.press("KeyB");
  await page.press("KeyD");
  assert.ok(await page.eval("drop") > 0);
  assert.deepEqual(page.errors, []);
});

test("a background whose auto was switched off is left alone by the tree's change", async () => {
  for (const off of ["$('bSeqPill').click()", "$('backArm').click()", "$('backOn').click()"]) {
    await fresh();
    await page.eval(`back.auto.link='scene';seqEdit(d=>{d.link='queue';d.route=[1,2]},'back');applyNext('back');setEditing(false);${off};phrase=64;0`);
    const was = await page.eval("[back.auto.seq,back.auto.link]");
    await beats(0);
    assert.deepEqual(await page.eval("[back.auto.seq,back.auto.link]"), was, off);
    assert.ok(await page.eval("!!seq.back.pend"), off);
  }
});

test("when a waiting queue comes in, the tab shows what plays now", async () => {
  await fresh();
  await page.eval("seqEdit(d=>d.route=[7,8]);applyNext();phrase=64;0");
  await beats(0);
  assert.equal(await page.eval("$('tabSeq').classList.contains('dot')"), false);
  await page.eval("seqEdit(d=>d.route=[4,5]);applyNext();seqShow();$('seqDiscard').click();phrase=64;0");
  await beats(0);
  assert.deepEqual(await page.eval("[...$('sqList').querySelectorAll('.sqItem')].map(b=>b.querySelector('b').textContent)"), await page.eval("[names[4],names[5]]"));
});

test("two queues that wait are counted each by its own change", async () => {
  await fresh();
  await page.eval("seqEdit(d=>d.route=[7],'tree');seqEdit(d=>d.route=[1],'back');applyNext('tree');applyNext('back');setEditing(false);seqShow()");
  assert.equal(await page.eval("$('seqText').textContent"), "The new tree queue comes in at the next change, in 54 beats. The new background queue comes in at the next change, in 28 beats.");
  await page.eval("setLanes(false,false);seqShow()");
  assert.equal(await page.eval("$('seqText').textContent"), "The new tree queue waits for “Go”: “Change” is off. The new background queue comes in at the next change, in 28 beats.");
});

test("a click on a pad that is in no queue always starts one with it", async () => {
  await fresh();
  await page.eval("seqEdit(d=>d.order='all')");
  await bank(1);
  assert.deepEqual(await queue(), [1]);
  await page.eval("openSequence('back');openPrograms();$('sqPrograms').children[6].click();$('sqUse').click()");
  await bank(4);
  assert.ok((await queue("back")).includes(4));
});

test("choosing an edited program again brings it back as it was", async () => {
  await fresh();
  await page.eval("openPrograms();$('sqPrograms').children[5].click();$('sqUse').click();applyNow();$('depth').value=1;$('depth').dispatchEvent(new Event('input'));seqDraw()");
  assert.equal(await page.eval("tDirty"), true);
  await page.eval("openPrograms();$('sqPrograms').children[5].click();$('sqUse').click();seqShow();$('seqNow').click()");
  assert.deepEqual(await page.eval("[profile,tDirty,num('depth'),seq.tree.draft]"), await page.eval("[4,false,programs[4][3],null]"));
});

test("a queue edit never touches the motion set by hand, whenever that was", async () => {
  // Tree: the depth is changed while the queue waits; then the lane is off and a later draft is applied.
  await fresh();
  await page.eval("openPrograms();$('sqPrograms').children[5].click();$('sqUse').click();applyNow();seqEdit(d=>d.route=[7,8]);applyNext();$('depth').value=10;$('depth').dispatchEvent(new Event('input'));setLanes(true,false);phase=20;phrase=num('auto')");
  await beats(0);
  assert.deepEqual(await page.eval("[route,num('depth'),tMod,phase]"), [[7, 8], 10, false, 20]);
  await page.eval("seqEdit(d=>d.route=[7,8,9]);applyNow()");
  assert.deepEqual(await page.eval("[route,num('depth'),tMod,phase]"), [[7, 8, 9], 10, false, 20]);
  // Motion changed by hand is no draft of the queue.
  await page.eval("seqEdit(d=>d.route=[1]);$('depth').value=30;$('depth').dispatchEvent(new Event('input'));$('sqUndo').click()");
  assert.equal(await page.eval("seq.tree.draft"), null);
  // A program chosen again is applied once; what is edited after it does not bring its motion back again.
  await page.eval("openPrograms();$('sqPrograms').children[5].click();$('sqUse').click();applyNext();seqEdit(d=>d.route=[3,4]);phrase=num('auto')");
  await beats(0);
  assert.equal(await page.eval("num('depth')"), await page.eval("programs[4][3]"));
  await page.eval("$('depth').value=20;$('depth').dispatchEvent(new Event('input'));applyNow()");
  assert.deepEqual(await page.eval("[route,num('depth')]"), [[3, 4], 20]);
  // Background.
  await page.eval("openSequence('back');openPrograms();$('sqPrograms').children[1].click();$('sqUse').click();applyNow();seqEdit(d=>{d.link='queue';d.route=[1,2];d.order='set'});applyNext();$('backDepth').value=5;$('backDepth').dispatchEvent(new Event('input'));back.on=true;0");
  await page.eval("if(seqWithTree())phrase=num('auto');else backPhrase=back.auto.span");
  await beats(0);
  assert.deepEqual(await page.eval("[back.auto.route,back.auto.depth]"), [[1, 2], 5]);
});

test("a program chosen again as a later draft keeps that choice while an earlier queue comes in", async () => {
  await fresh();
  await page.eval("openPrograms();$('sqPrograms').children[5].click();$('sqUse').click();applyNow();seqEdit(d=>d.route=[7,8]);applyNext();setControl('depth',10);tDirty=true;seqDraw();openPrograms();$('sqPrograms').children[5].click();$('sqUse').click();phrase=num('auto')");
  await beats(0);
  assert.equal(await page.eval("num('depth')"), 10);
  await page.eval("applyNow()");
  assert.equal(await page.eval("num('depth')"), await page.eval("programs[4][3]"));
});

/** Two queues that wait, with later edits, and Map open on step 3. */
const waiting = async (back = true) => {
  await fresh();
  await page.eval(`seqEdit(d=>d.route=[7,8]);applyNext('tree');${back ? "openSequence('back');seqEdit(d=>d.route=[1,2]);applyNext('back');seqEdit(d=>d.route=[1,2,5]);openSequence('tree');seqEdit(d=>d.route=[7,8,9]);" : ""}setEditing(true);setStep(3);seqShow();0`);
};
const barNow = () => page.eval("(seqShow(),[$('seqBar').hidden,$('seqText').textContent,['seqGo','seqCancel','seqClose'].filter(id=>$(id).offsetWidth>0)])");

test("the picture in Map stays where it is while waiting queues count down and come in", async () => {
  await open();
  try {
    for (const w of [760, 900, 1000, 1180, 1360]) for (const both of [true, false]) {
      await page.width(w);
      await waiting(both);
      const top = () => page.eval("seqShow(),Math.round(stage.getBoundingClientRect().y)");
      const was = await top(), tops = [];
      for (const b of [54, 63.5]) { await page.eval(`phrase=${b};0`); tops.push(await top()); }
      // The longest the bar gets.
      await page.eval("setOut('draft')");
      if (both) assert.match((await barNow())[1], /Program\. The new background queue waits until the output is back on Program\. Later edits/);
      tops.push(await top());
      await page.eval("setOut('program');phrase=64.25;0");
      await beats(0);
      assert.equal(await page.eval("scene"), 7, "the queue came in");
      tops.push(await top());
      await page.eval("backPhrase=32.25;0");
      await beats(0);
      if (both) assert.equal(await page.eval("back.mode"), 1, "the background's too");
      tops.push(await top());
      assert.deepEqual(tops, [was, was, was, was, was], `at ${w}, ${both ? "both" : "one"}`);
    }
  } finally {
    await page.width(1360);
  }
});

test("in Map the bar says what came in, and goes with Close or on leaving Map", async () => {
  await waiting(false);
  assert.deepEqual(await barNow(), [false, "The new tree queue comes in at the next change, in 54 beats.", ["seqGo", "seqCancel"]]);
  const comeIn = async () => { await page.eval("phrase=64.25;0"); await beats(0); };
  await comeIn();
  assert.deepEqual(await barNow(), [false, "The new tree queue plays now.", ["seqGo", "seqClose"]]);
  await page.eval("$('seqClose').click()");
  assert.equal((await barNow())[0], true);
  await waiting(false);
  await comeIn();
  await page.eval("setEditing(false);seqShow();setEditing(true)");
  assert.equal((await barNow())[0], true, "it is not there when Map opens again");
  // One of two: the other still waits and can be called off, and that closes the bar.
  await waiting();
  await comeIn();
  const [, text, buttons] = await barNow();
  assert.match(text, /^The new tree queue plays now\. The new background queue comes in at the next change/);
  assert.deepEqual(buttons, ["seqGo", "seqCancel"]);
  await page.eval("$('seqCancel').click()");
  assert.deepEqual([(await barNow())[0], await page.eval("[seq.tree.pend,seq.back.pend]")], [true, [null, null]]);
  // Called off before anything came in, and another project.
  await waiting(false);
  await page.eval("$('seqCancel').click()");
  assert.equal((await barNow())[0], true);
  await waiting(false);
  await comeIn();
  await page.eval("createProject('sample')");
  assert.equal((await barNow())[0], true);
  assert.deepEqual(page.errors, []);
});

test("Open Sequence in Map opens the queue the bar speaks of, and later edits are named after it came in too", async () => {
  const come = { tree: "phrase=64.25;0", back: "backPhrase=32.25;0" };
  for (const [first, then, layer] of [[["tree"], [], "tree"], [["back"], [], "back"], [["tree", "back"], [], "tree"], [["tree"], ["back"], "back"], [["back"], ["tree"], "tree"], [[], ["tree", "back"], "tree"]]) {
    await fresh();
    for (const l of [...first, ...then]) await page.eval(`openSequence('${l}');seqEdit(d=>d.route=[1,2]);applyNext('${l}');seqEdit(d=>d.route=[1,2,5])`);
    await page.eval("setEditing(true);seqShow();0");
    for (const l of first) { await page.eval(come[l]); await beats(0); }
    const said = (await barNow())[1];
    assert.match(said, /Later edits are only in the draft\.$/, `${first} in, ${then} waiting`);
    await page.eval("$('seqGo').click()");
    assert.equal(await page.eval("seqLayer"), layer, `${first} in, ${then} waiting: ${said}`);
  }
});
