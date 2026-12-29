// The timeline of the Sequence tab: what it draws is what will play, and one bar applies both layers.
import assert from "node:assert/strict";
import test, { after } from "node:test";
import { buildPage, openPage } from "./tools.mjs";

let page;
const open = async () => (page ??= await openPage({ still: true, keepMaps: true, dir: buildPage() }));
after(() => page?.close());
// Paused on scene 1 of 1 → 2 → 3, every 64 beats, 10.5 beats in; the background follows the tree.
async function fresh(more = "0") {
  await open();
  await page.eval(`(()=>{const o=projectSettings({...newProject('Set')});o.route=[0,1,2];o.values.order='set';o.values.auto='64';o.values.tempo='120';o.scene=0;o.auto.seq=true;o.back.on=true;o.back.auto={...o.back.auto,seq:true,link:'scene',route:[3,4],order:'set',span:32};applyConfig(o)})();
    if(!paused)$('pause').click();phrase=10.5;backPhrase=4.5;openSequence('tree');${more};seqDraw();seqShow();0`);
}
const blocks = (id) => page.eval(`[...$('${id}').querySelectorAll('.sqItem')].map(b=>[b.querySelector('b').textContent,b.parentNode.querySelector('.rule')?.textContent||'',b.querySelector('.q')?.textContent||'',b.classList.contains('ghost')])`);
const bankClick = (l, i) => page.eval(`openSequence('${l}');$('sqBank').children[${i}].click()`);
const diff = () => page.eval("seqDiff().map(x=>x.join(' '))");

test("the round that is drawn is the round that plays, in every order that is known ahead", async () => {
  await fresh();
  for (const order of ["set", "bounce", "contrast", "hue", "anchor", "skip"]) for (const n of [2, 3, 5, 6]) {
    const [drawn, played] = await page.eval(`(()=>{const d={profile:-1,route:[3,12,19,10,2,7].slice(0,${n}),order:'${order}',span:64};runTree(d);scene=d.route[0];const drawn=seqRound('tree',d),played=[item=scene];while(played.length<drawn.length){item=nextScene();played.push(item)}return [drawn,played]})()`);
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
  assert.deepEqual(await page.eval("[seqPer([64,64]),seqPer(Array(24).fill(64)),seqPer([...Array(20).fill(16),128]),seqPer(Array(5).fill(64),Array(11).fill(32)),seqPer(Array(12).fill(64),[128,128])]"), [128, 512, 256, 352, 768]);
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
  assert.match(await page.eval("$('seqText').textContent"), /No next change for the background: its layer is off/);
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
  assert.equal(await page.eval("seqShow();$('sqThen').textContent"), "At the next change Black Parasite ends as planned, and Medusa starts.");
  await page.eval("seqShow();$('seqNext').click();phrase=64;advance(0,0);0");
  assert.deepEqual(await page.eval("[scene,back.mode,seqDiff()]"), [19, 6, []]);
});

test("a chosen block sets the background and colour shift of its scene", async () => {
  await fresh();
  await page.eval("$('sqBackList').querySelectorAll('.sqItem')[1].click()");
  assert.deepEqual(await page.eval("[seqAt,seqLayer,$('sqItemPair').hidden]"), [1, "tree", false]);
  await page.eval("$('sqItemBack').selectedIndex=6;$('sqItemBack').onchange();$('sqItemShift').value=45;$('sqItemShift').oninput();$('sqItemShift').onchange()");
  assert.deepEqual(await page.eval("[seqNow('tree').own,seq.back.draft,$('sqItemName').textContent,treeOwn]"), [{ 1: { back: 6, shift: 45 } }, null, "The Watcher over Dots", {}]);
});

test("a pad dropped on a block goes in before it, a block dropped on another takes its place", async () => {
  await fresh();
  const drop = (g, to) => page.eval(`seqDrag=${JSON.stringify(g)};seqLand('tree',${to});seqNow('tree').route`);
  assert.deepEqual(await drop({ l: "tree", from: -1, x: 9 }, 1), [0, 9, 1, 2]);
  assert.deepEqual(await drop({ l: "tree", from: -1, x: 0 }, 4), [0, 9, 1, 2, 100]);
  assert.deepEqual(await drop({ l: "tree", from: 4, x: 0 }, 0), [100, 0, 9, 1, 2]);
  assert.deepEqual(await drop({ l: "tree", from: 0, x: 0 }, 5), [0, 9, 1, 2, 100]);
  assert.deepEqual(await drop({ l: "back", from: -1, x: 0 }, 0), [0, 9, 1, 2, 100]);
});

test("“Apply now” on both layers goes straight from the old look to the new one", async () => {
  await fresh("back.auto.fade=8;backLevel=1;seqEdit(d=>d.route=[7,8],'tree');seqEdit(d=>d.pairs[7]=(back.mode+5)%11,'back')");
  const was = await page.eval("back.mode");
  await page.eval("$('seqNow').click()");
  assert.deepEqual(await page.eval("[scene,back.mode===back.auto.pairs[7],backPrev]"), [7, true, was]);
});

test("what comes at the next change stays true while the show goes on", async () => {
  await fresh("seqEdit(d=>d.route=[0,1,2,9],'tree')");
  const then = () => page.eval("seqShow();$('sqThen').textContent");
  assert.equal(await then(), "At the next change Black Parasite ends as planned, and The Watcher starts.");
  await page.eval("phrase=64;advance(0,0);0");
  assert.equal(await then(), "At the next change The Watcher ends as planned, and Infection starts.");
  await page.eval("setCue('tree',8);0");
  assert.equal(await then(), "At the next change The Watcher ends as planned, and Void, the cued scene, starts.");
  await page.eval("setLanes(false,false);0");
  assert.match(await then(), /“Change” of the tree is off/);
});

test("a queue that is not in use makes no draft, and every draft has a change to show", async () => {
  await fresh("vals.order='all';0");
  await bankClick("tree", 5);
  await page.eval("$('sqOrder').value='all';$('sqOrder').onchange()");
  await bankClick("back", 5);
  await page.eval("$('sqLink').value='scene';$('sqLink').onchange()");
  assert.deepEqual(await page.eval("[seqDrafts(),$('tabSeq').classList.contains('dot')]"), [[], false]);
  await page.eval("seqEdit(d=>{d.link='queue';d.order='random';d.route=[1,2]},'back')");
  assert.equal((await diff())[0], "~ Background: with the tree → own count, every 32 beats, shuffle");
  // Any mix of edits: a draft and a list that is not empty go together.
  const odd = await page.eval(`(()=>{let n=1;const r=k=>(n=n*16807%2147483647)%k,bad=[];
    for(let i=0;i<400;i++){const l=r(2)?'tree':'back';seqEdit(d=>{const k=r(5);if(k===0)d.order=orderNames[r(8)];else if(k===1)d.span=[16,64][r(2)];else if(k===2)d.route=[0,1,2,3].filter(()=>r(2)).sort(()=>r(3)-1);else if(k===3&&d.link)d.link=['scene','queue','manual'][r(3)];else if(d.link)d.pairs[r(3)]=r(3)},l);
      if(!!seqDrafts().length!==!!seqDiff().length)bad.push([JSON.stringify(seqLayers[l].live()),JSON.stringify(seq[l].draft)]);if(!r(6)){seq.tree.draft=seq.back.draft=null}else if(!r(8))applyNow('tree','back')}return bad})()`);
  assert.deepEqual(odd, []);
});

test("a queue that is out of use for a moment is still there", async () => {
  await fresh("vals.order='all';0");
  const q = (l) => page.eval(`[seqNow('${l}').order,seqNow('${l}').route]`);
  const pick = (id, v) => page.eval(`$('${id}').value='${v}';$('${id}').onchange()`);
  for (const i of [3, 6, 8]) await bankClick("tree", i);
  await pick("sqOrder", "all");
  assert.deepEqual(await page.eval("seqDrafts()"), []);
  assert.match(await page.eval("seqShow();$('seqText').textContent"), /^This is what plays/);
  await pick("sqOrder", "set");
  assert.deepEqual(await q("tree"), ["set", [3, 6, 8]]);
  await page.eval("seqForget();0");
  for (const i of [7, 8]) await bankClick("back", i);
  await pick("sqLink", "scene");
  assert.deepEqual(await page.eval("seqDrafts()"), []);
  await pick("sqLink", "queue");
  assert.deepEqual((await q("back"))[1], [7, 8]);
  // The show comes to what the draft says by itself: nothing is left to apply.
  await page.eval("seqForget();0");
  await pick("sqLink", "manual");
  assert.deepEqual(await page.eval("seqDrafts()"), ["back"]);
  await page.eval("back.auto.seq=false;seqShow()");
  assert.match(await page.eval("$('seqText').textContent"), /^This is what plays/);
  assert.equal(await page.eval("$('seqNow').disabled"), true);
});

test("a queue out of use is no change, whatever else is edited or happens", async () => {
  // Beside a real change of the background, the words are about that one alone.
  await fresh("vals.order='all';0");
  for (const i of [3, 6, 8]) await bankClick("tree", i);
  await page.eval("$('sqOrder').value='all';$('sqOrder').onchange();seqEdit(d=>d.pairs[2]=(d.pairs[2]+1)%11,'back');setLanes(false,false);seqShow()");
  assert.deepEqual(await page.eval("[seqDrafts(),$('sqThen').textContent]"), [["back"], ""]);
  await fresh("runTree({...seqLayers.tree.live(),profile:-1,order:'contrast',route:[1,2,3]});seqEdit(d=>d.route=[1,3],'tree');seqEdit(d=>d.route=[1,3,2],'tree');seqEdit(d=>d.pairs[2]=(d.pairs[2]+1)%11,'back');seqShow()");
  assert.deepEqual(await page.eval("[seqDrafts(),$('sqThen').textContent]"), [["back"], ""]);
  // The show is changed elsewhere: the time strip, then a program.
  await fresh();
  await bankClick("back", 7);
  await page.eval("$('sqLink').value='scene';$('sqLink').onchange();seqShow();back.auto.seq=false;seqShow()");
  assert.deepEqual(await page.eval("[seqDrafts(),seqNow('back').link,seqNow('back').route]"), [[], "manual", [7]]);
  await fresh("vals.order='all';0");
  await bankClick("tree", 5);
  await page.eval("$('sqOrder').value='all';$('sqOrder').onchange();seqShow();runTree(seqProgram('tree',3));seqShow()");
  assert.deepEqual(await page.eval("[seqDrafts(),seq.tree.draft]"), [[], null]);
});

test("going back to the old queue while a new one waits is an edit, and stays", async () => {
  const change = () => page.eval("phrase=num('auto');advance(0,0);seqShow();0");
  await fresh("vals.order='all';0");
  for (const i of [6, 7]) await bankClick("tree", i);
  await page.eval("seqShow();$('seqNext').click();$('sqOrder').value='all';$('sqOrder').onchange();seqShow()");
  assert.match(await page.eval("$('seqText').textContent"), /Later edits are only in the draft\.$/);
  await change();
  assert.deepEqual(await page.eval("[vals.order,seqDrafts(),seqNow('tree').order]"), ["set", ["tree"], "all"]);
  assert.ok((await diff()).includes("~ Order: Queue → In order"));
  // Exactly what plays, by taking the new scene out again.
  await fresh("runTree({...seqLayers.tree.live(),profile:-1,order:'set',route:[1,2,3]});seqEdit(d=>d.route=[1,2,3,9],'tree');$('seqNext').click();seqEdit(d=>d.route=[1,2,3],'tree');seqShow()");
  await change();
  assert.deepEqual(await page.eval("[route,seqNow('tree').route,seqDrafts()]"), [[1, 2, 3, 9], [1, 2, 3], ["tree"]]);
  // Applied instead of what waits: the show stays as it is.
  await fresh("runTree({...seqLayers.tree.live(),profile:-1,order:'set',route:[1,2,3]});seqEdit(d=>d.route=[1,2,3,9],'tree');$('seqNext').click();seqEdit(d=>d.route=[1,2,3],'tree');seqShow();$('seqNext').click();seqShow()");
  await change();
  assert.deepEqual(await page.eval("[route,seqDrafts(),seq.tree.draft]"), [[1, 2, 3], [], null]);
  // The background, going back to the tree's changes.
  await fresh();
  await bankClick("back", 7);
  await page.eval("seqShow();$('seqNext').click();$('sqLink').value='scene';$('sqLink').onchange()");
  await change();
  assert.deepEqual(await page.eval("[back.auto.link,seqNow('back').link,seqDrafts()]"), ["queue", "scene", ["back"]]);
});

test("a pull of the colour shift belongs to the scene it began on", async () => {
  await fresh("seqEdit(d=>d.route=[1,8],'tree');seqAt=0;seqDraw()");
  await page.eval("(s=>{s.onpointerdown();s.value=90;s.oninput();seq.tree.draft.route=[8,1];seqDraw();s.value=90;s.onchange()})($('sqItemShift'))");
  assert.deepEqual(await page.eval("[seqNow('tree').own[1],seqNow('tree').own[8]||null]"), [{ shift: 90 }, null]);
});

test("a short round is repeated to the end of the long one, and says when both meet", async () => {
  await fresh("seqEdit(d=>{d.route=[0,1];d.span=256},'tree');seqEdit(d=>{d.link='queue';d.order='set';d.route=[1];d.span=16},'back')");
  assert.equal(await page.eval("$('sqBackList').querySelectorAll('.sqItem').length"), 32);
  await page.eval("seqEdit(d=>d.order='all','back');openSequence('back')");
  assert.match(await page.eval("$('sqHint').textContent"), /^The two rounds start together again/);
  // Blocks without a number still say something.
  await page.eval("seqEdit(d=>d.route=allScenes.slice(0,12),'tree');seqEdit(d=>d.order='random','back')");
  assert.deepEqual(await page.eval("[...$('sqBackList').querySelectorAll('.sqItem.tiny')].filter(b=>!b.innerText.trim()).length"), 0);
});

test("both lanes keep one scale, whatever their rows", async () => {
  for (const [t, b, span] of [[5, 11, 32], [12, 2, 128], [9, 3, 64]]) {
    await fresh(`seqEdit(d=>d.route=allScenes.slice(0,${t}),'tree');seqEdit(d=>{d.link='queue';d.order='set';d.route=backAll.slice(0,${b});d.span=${span}},'back')`);
    const [x, y] = await page.eval(`[$('sqList'),$('sqBackList')].map((l,i)=>l.querySelector('.sqItem').getBoundingClientRect().width/[64,${span}][i])`);
    assert.ok(Math.abs(x / y - 1) < 0.08, `${t} and ${b}: ${x} ${y}`);
  }
});

test("words under the lanes are about the lane that is chosen", async () => {
  await fresh("seqEdit(d=>{d.order='contrast';d.route=[]},'tree');seqEdit(d=>{d.link='queue';d.order='set';d.route=[1,2]},'back');openSequence('back')");
  assert.match(await page.eval("$('sqHint').textContent"), /^Drag blocks/);
  assert.equal(await page.eval("$('sqBackSay').textContent"), "every 32 beats, as queued");
  await page.eval("seqEdit(d=>d.order='hue','back')");
  assert.match(await page.eval("$('sqHint').textContent"), /^A round from Tunnel: Tunnel → Terrain\.$/);
});

test("the strip of the output follows “Back and forth” on its way back", async () => {
  await fresh("runTree({profile:-1,route:[0,1,2,3,4,5,6,7],order:'bounce',span:64});direction=-1;item=scene=5");
  assert.deepEqual(await page.eval("[...$('sqAirList').querySelectorAll('b')].map(b=>names.indexOf(b.textContent))"), [5, 4, 3, 2, 1]);
});

test("Sequence fits the window with every program, from 1181 px and 1280 × 720 on", async () => {
  await fresh();
  for (const [w, h] of [[1360, 855], [1280, 720], [1181, 800]]) {
    await page.width(w, h);
    for (const own of [false, true]) for (const lanes of [true, false]) {
      const over = await page.eval(`(()=>{seqForget();setLanes(${lanes},false);back.auto.seq=${lanes};const bad=[];
        for(let i=0;i<programs.length;i++){seq.tree.draft=seqProgram('tree',i);seq.back.draft=${own}?{...seqLayers.back.live(),link:'queue',order:'all',span:32}:null;seqDraw();seqShow();
          document.documentElement.style.setProperty('--top',$('top').offsetHeight+'px');
          const box=$('sqLanes');if(seqPlaces('tree',seqNow('tree')).length<=8&&innerHeight>=800&&box.scrollHeight>box.clientHeight+1)bad.push([programs[i][0],'lanes',box.scrollHeight]);
          if(document.documentElement.scrollHeight>innerHeight+1||document.documentElement.scrollWidth>innerWidth)bad.push([programs[i][0],document.documentElement.scrollHeight])}return bad})()`);
      assert.deepEqual(over, [], `${w}×${h}, own ${own}, lanes ${lanes}`);
    }
    assert.deepEqual(await page.eval("[...document.querySelectorAll('#sqBank b,#seqTools button')].filter(b=>b.getClientRects().length&&b.scrollWidth>b.clientWidth+1).map(b=>b.textContent)"), [], `${w}`);
  }
  assert.deepEqual(page.errors, []);
});
