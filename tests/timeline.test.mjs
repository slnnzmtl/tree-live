// The timeline of the Sequence tab: what it draws is what will play, and one bar applies both layers.
import assert from "node:assert/strict";
import test, { after } from "node:test";
import { buildPage, openPage } from "./tools.mjs";

let page;
const open = async () => (page ??= await openPage({ still: true, dir: buildPage() }));
after(() => page?.close());
// Paused on scene 1 of 1 → 2 → 3, every 64 beats, 10.5 beats in; the background follows the tree.
async function fresh(more = "0") {
  await open();
  await page.eval(`(()=>{const o=projectSettings({...newProject('Set')});o.route=[0,1,2];o.values.order='set';o.values.auto='64';o.values.tempo='120';o.scene=0;o.auto.seq=true;o.back.on=true;o.back.auto={...o.back.auto,seq:true,link:'scene',route:[3,4],order:'set',span:32};applyConfig(o)})();
    if(!paused)$('pause').click();phrase=10.5;backPhrase=4.5;openSequence('tree');${more};seqDraw();seqShow();0`);
}
const blocks = (id) => page.eval(`[...$('${id}').querySelectorAll('.sqItem')].map(b=>[b.querySelector('b').textContent,b.parentNode.querySelector('.rule')?.textContent||'',b.querySelector('.q')?.textContent||'',b.classList.contains('ghost')])`);
const diff = () => page.eval("seqDiff().map(x=>x.join(' '))");

test("the round that is drawn is the round that plays, in every order that is known ahead", async () => {
  await fresh();
  for (const order of ["set", "bounce", "contrast", "hue", "anchor", "skip"]) for (const n of [2, 3, 5, 6]) {
    const [drawn, played] = await page.eval(`(()=>{const d={profile:-1,route:[3,12,19,10,2,7].slice(0,${n}),order:'${order}',span:64};runTree(d);scene=d.route[0];const drawn=seqRound('tree',d),played=[scene];while(played.length<drawn.length){scene=nextScene();played.push(scene)}return [drawn,played]})()`);
    assert.deepEqual(drawn, played, `${order} ${n}`);
  }
});

test("blocks carry their place, beat and time, and are as wide as they last", async () => {
  await fresh();
  assert.deepEqual(await blocks("sqList"), [["Black Parasite", "1 0:00", "1", false], ["The Watcher", "65 0:32", "2", false], ["Infection", "129 1:04", "3", false]]);
  assert.equal(await page.eval("$('sqCount').textContent"), "3 scenes · 192 beats · 1 min 36 s");
  // The pairs lie under their scenes.
  assert.deepEqual(await page.eval("[...$('sqBackList').querySelectorAll('.sqItem b')].map(b=>b.textContent)"), await page.eval("[0,1,2].map(i=>backNames[back.auto.pairs[i]])"));
  // On its own count both lanes have one scale, and the shorter round starts again, faded.
  await page.eval("seqEdit(d=>{d.link='queue';d.route=[3,4];d.order='set';d.span=128},'back');0");
  const width = await page.eval("[$('sqList'),$('sqBackList')].map(l=>l.querySelector('.sqItem').getBoundingClientRect().width)");
  assert.ok(Math.abs(width[1] - 2 * width[0]) < 8, String(width));
  assert.deepEqual((await blocks("sqList")).map((x) => x[3]), [false, false, false, true]);
  assert.equal(await page.eval("$('sqHint').textContent"), "The two rounds start together again after 768 beats, 6 min 24 s.");
  // A new tempo moves the times.
  await page.eval("setControl('tempo',60);seqShow()");
  assert.equal((await blocks("sqList"))[1][1], "65 1:04");
});

test("a long queue wraps into rows that end where the next block does not fit", async () => {
  await fresh("seqEdit(d=>d.route=allScenes.slice())");
  assert.deepEqual(await page.eval("[...$('sqList').children].map(r=>r.querySelectorAll('.sqItem').length)"), [8, 8, 8]);
  assert.equal(await page.eval("$('sqList').querySelector('small').textContent"), await page.eval("backNames[back.auto.pairs[0]]"));
  assert.deepEqual(await page.eval("seqRows([64,128,16,64].map(len=>({len})),200).map(r=>r.map(x=>x.len))"), [[64, 128], [16, 64]]);
  assert.deepEqual(await page.eval("[seqPer([64,64]),seqPer(Array(24).fill(64)),seqPer([...Array(20).fill(16),128])]"), [128, 512, 256]);
});

test("one bar discards, applies and undoes both layers", async () => {
  await fresh();
  await page.eval("seqEdit(d=>d.route=[7,8],'tree');seqEdit(d=>d.pairs[7]=9,'back');seqEdit(d=>d.span=32,'tree');0");
  await page.eval("$('sqUndo').click()");
  assert.deepEqual(await page.eval("[seqNow('tree').span,seqNow('back').pairs[7]]"), [64, 9]);
  await page.eval("$('sqUndo').click()");
  assert.deepEqual(await page.eval("[seqNow('tree').route,seq.back.draft]"), [[7, 8], null]);
  await page.eval("$('sqRedo').click();$('sqRedo').click()");
  assert.deepEqual(await page.eval("[seqNow('tree').span,seqNow('back').pairs[7],$('sqRedo').disabled]"), [32, 9, true]);
  await page.eval("seqShow();$('seqDiscard').click()");
  assert.deepEqual(await page.eval("[seq.tree.draft,seq.back.draft,scene]"), [null, null, 0]);
  await page.eval("$('sqUndo').click();$('sqUndo').click();seqShow()");
  assert.match(await page.eval("$('seqNext').textContent"), /^Apply at next change · 54 beats$/);
  await page.eval("$('seqNext').click();phrase=64;advance(0,0);0");
  assert.deepEqual(await page.eval("[scene,back.mode,num('auto'),seq.tree.pend,seq.back.pend]"), [7, 9, 32, null, null]);
});

test("a layer without a next change keeps its draft, and the bar says so", async () => {
  await fresh("back.on=false;seqEdit(d=>d.route=[7,8],'tree');seqEdit(d=>d.pairs[7]=9,'back')");
  assert.match(await page.eval("$('seqText').textContent"), /The background layer is off/);
  await page.eval("$('seqNext').click();seqShow()");
  assert.deepEqual(await page.eval("[!!seq.tree.pend,!!seq.back.pend,!!seq.back.draft]"), [true, false, true]);
  await page.eval("$('seqCancel').click();seqShow();$('seqNow').click()");
  assert.deepEqual(await page.eval("[route,back.auto.pairs[7],seqDrafts()]"), [[7, 8], 9, []]);
  await fresh("seqEdit(d=>d.route=[],'tree');seqEdit(d=>d.pairs[7]=9,'back')");
  assert.deepEqual(await page.eval("[$('seqNow').disabled,$('seqNext').disabled]"), [true, true]);
});

test("the list says what applying changes, and the show does that", async () => {
  await fresh();
  assert.deepEqual(await diff(), []);
  await page.eval("seqEdit(d=>{d.route=[0,19,2];d.span=32},'tree');seqEdit(d=>{d.pairs[19]=6;d.shifts[19]=20},'back')");
  assert.deepEqual(await diff(), ["~ Every 64 → 32 beats", "+ Medusa after Black Parasite", "− The Watcher goes", "= A round: 1 min 36 s → 48 s", "~ Medusa over Dots at +20°"]);
  assert.equal(await page.eval("$('sqThen').textContent"), "At the next change Black Parasite ends as planned, and Medusa starts.");
  await page.eval("seqShow();$('seqNext').click();phrase=64;advance(0,0);0");
  assert.deepEqual(await page.eval("[scene,back.mode,seqDiff()]"), [19, 6, []]);
});

test("a chosen block sets the background and colour shift of its scene", async () => {
  await fresh();
  await page.eval("$('sqBackList').querySelectorAll('.sqItem')[1].click()");
  assert.deepEqual(await page.eval("[seqAt,seqLayer,$('sqItemPair').hidden]"), [1, "tree", false]);
  await page.eval("$('sqItemBack').selectedIndex=6;$('sqItemBack').onchange();$('sqItemShift').value=45;$('sqItemShift').oninput();$('sqItemShift').onchange()");
  assert.deepEqual(await page.eval("[seqNow('back').pairs[1],seqNow('back').shifts[1],$('sqItemName').textContent,back.auto.pairs[1]===6]"), [6, 45, "The Watcher over Dots", false]);
});

test("a pad dropped on a block goes in before it, a block dropped on another takes its place", async () => {
  await fresh();
  const drop = (g, to) => page.eval(`seqDrag=${JSON.stringify(g)};seqLand('tree',${to});seqNow('tree').route`);
  assert.deepEqual(await drop({ l: "tree", from: -1, x: 9 }, 1), [0, 9, 1, 2]);
  assert.deepEqual(await drop({ l: "tree", from: -1, x: 0 }, 4), [9, 1, 2, 0]);
  assert.deepEqual(await drop({ l: "tree", from: 3, x: 0 }, 0), [0, 9, 1, 2]);
  assert.deepEqual(await drop({ l: "tree", from: 0, x: 0 }, 4), [9, 1, 2, 0]);
  assert.deepEqual(await drop({ l: "back", from: -1, x: 0 }, 0), [9, 1, 2, 0]);
});

test("Sequence fits the window with a program, from 1181 px and 1280 × 720 on", async () => {
  await fresh();
  for (const [w, h] of [[1360, 855], [1280, 720], [1181, 800]]) {
    await page.width(w, h);
    for (const set of ["seqForget();seqEdit(d=>Object.assign(d,seqProgram('tree',9)),'tree')", "seqEdit(d=>{d.link='queue';d.order='set';d.route=[8,9,7];d.span=128},'back')"]) {
      await page.eval(`${set};seqShow();frame(performance.now());0`);
      await page.until("document.documentElement.scrollHeight<=innerHeight+1");
      assert.deepEqual(await page.eval("[document.documentElement.scrollWidth<=innerWidth,[...document.querySelectorAll('#seqBox .sqItem b,#sqBank b,#seqTools button')].filter(b=>b.getClientRects().length&&b.scrollWidth>b.clientWidth+1).map(b=>b.textContent)]"), [true, []], `${w}×${h}`);
    }
  }
  assert.deepEqual(page.errors, []);
});
