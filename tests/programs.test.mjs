// The browser of programs in Sequence: looking changes nothing, and what it says is what using a program does.
import assert from "node:assert/strict";
import test, { after } from "node:test";
import { buildPage, openPage } from "./tools.mjs";

let page;
const open = async () => (page ??= await openPage({ still: true, keepMaps: true, dir: buildPage() }));
after(() => page?.close());
async function fresh(more = "0") {
  await open();
  await page.eval(`applyConfig(projectSettings(newProject('Set')));if(!paused)$('pause').click();openSequence('tree');runTree(seqProgram('tree',1));${more};seqDraw();seqShow();0`);
}
const key = (code) => page.eval(`dispatchEvent(new KeyboardEvent('keydown',{code:'${code}',bubbles:true,cancelable:true}))`);
const look = (i) => page.eval(`$('sqPrograms').children[${i + 1}].click()`);
const facts = (id) => page.eval(`Object.fromEntries([...$('${id}').querySelectorAll('dt')].map(t=>[t.textContent,t.nextSibling.textContent]))`);
const goes = () => page.eval("[...$('sqLookDiff').children].map(x=>x.dataset.k+' '+x.textContent)");

test("looking at every program changes nothing, and Esc, Close and Cancel leave it so", async () => {
  await fresh("seqEdit(d=>d.route=[3,12,19],'tree')");
  const all = "JSON.stringify([snapshot().show,seq.tree.draft,seq.back.draft,seq.tree.past.length,scene,back.mode])";
  const was = await page.eval(all);
  await page.eval("$('sqProg').click()");
  assert.equal(await page.eval("$('sqDraft').getClientRects().length+$('sqItemCard').getClientRects().length"), 0);
  for (let i = -1; i < 18; i++) await look(i);
  for (const code of ["ArrowLeft", "ArrowUp", "ArrowRight", "ArrowDown", "Delete", "Backspace"]) await key(code);
  await key("Escape");
  assert.equal(await page.eval("$('sqBrowser').getClientRects().length"), 0);
  for (const id of ["sqProgClose", "sqLookCancel"]) await page.eval(`$('sqProg').click();$('sqPrograms').children[5].click();$('${id}').click()`);
  assert.equal(await page.eval(all), was);
  // Another tab closes it too.
  await page.eval("$('sqProg').click();setEditing(false);$('tabSeq').click()");
  assert.equal(await page.eval("seqSeen"), null);
});

test("the cards and the right side say what a program brings", async () => {
  await fresh("setControl('tempo',150)");
  await page.eval("$('sqProg').click()");
  const card = (i) => page.eval(`(b=>[...b.querySelectorAll('b,em,.progSum')].map(x=>x.textContent).concat([...b.querySelectorAll('i')].filter(x=>!x.hidden).map(x=>x.textContent)))($('sqPrograms').children[${i + 1}])`);
  assert.deepEqual(await card(1), ["Serpent", "1 min 42 s", "4 × 64 · Queue · Tide", "IN DRAFT"]);
  assert.deepEqual(await card(11), ["UV Riot", "32 s", "5 × 16 · Shuffle · Gate", "FLASHES"]);
  assert.equal(await page.eval("[...$('sqPrograms').querySelectorAll('.flashes')].filter(x=>!x.hidden).length"), 1);
  await look(7);
  assert.deepEqual(await facts("sqLookFacts"), { Queue: "5 scenes, a change every 16 beats", "A round": "80 beats · 32 s at 150 BPM", Order: "Shuffle", Motion: "Ratchet, cycle 16, depth 80%", Transition: "half a beat", Impulse: "every 16 beats" });
  await page.eval("$('sqBrowser').querySelector('[data-layer=back]').click()");
  assert.equal(await page.eval("$('sqPrograms').children.length"), 13);
  await look(5);
  assert.equal((await facts("sqLookFacts")).Queue, "the background goes with the tree");
  // What is said is what the show then has, for all of them.
  const bad = await page.eval(`(()=>{const bad=[];for(const l of ['tree','back'])for(let i=0;i<seqLayers[l].programs.length;i++){const m=progMotion(l,i);seqLayer=l;useProgram(l,i);applyNow(l);const a=back.auto,g=grabManual(),now=l==='tree'?{motion:g.motion,period:+g.period,depth:+g.depth,fade:+g.fade,punch:+g.punch}:{motion:a.motion,period:a.period,depth:a.depth,fade:a.fade};if(!sameSeq(m,now)||seqLayers[l].live().profile!==i)bad.push([l,i,m,now])}return bad})()`);
  assert.deepEqual(bad, []);
});

test("using a program replaces the draft's queue, says so before, and Undo brings it back", async () => {
  await fresh("setControl('tempo',150);seqEdit(d=>d.route=[3,12,19,10,2],'tree');seqEdit(d=>{d.span=32},'tree')");
  await page.eval("applyNext('tree');seqEdit(d=>d.span=64,'tree');$('sqProg').click();$('sqPrograms').children[8].click()");
  assert.deepEqual(await facts("sqLookStates"), { PLAYING: "Serpent · 4 scenes · 1 min 42 s", SCHEDULED: "Serpent · edited · 5 scenes · 1 min 04 s", DRAFT: "Serpent · edited · 5 scenes · 2 min 08 s", "LOOKING AT": "Peak Time · 5 scenes · 32 s" });
  const said = await goes();
  assert.equal(said[0], "− The change in the draft of the tree goes. Undo brings it back.");
  assert.equal(said[1], "~ The draft’s round: 2 min 08 s → 32 s");
  await page.eval("$('sqUse').click()");
  assert.deepEqual(await page.eval("[seqSeen,seqNow('tree').profile,seqNow('tree').route,seq.tree.pend.route.length,profile]"), [null, 7, [9, 6, 7, 2, 5], 5, 1]);
  await page.eval("$('sqUndo').click()");
  assert.deepEqual(await page.eval("[seqNow('tree').route,seqNow('tree').span]"), [[3, 12, 19, 10, 2], 64]);
  // The one that is in the draft as it comes cannot be used again; an edited one can.
  await fresh("$('sqProg').click()");
  assert.equal(await page.eval("$('sqUse').disabled"), true);
  await page.eval("$('sqProgClose').click();seqEdit(d=>d.route=[1,2],'tree');$('sqProg').click()");
  assert.equal(await page.eval("$('sqUse').disabled"), false);
  await page.eval("$('sqUse').click()");
  assert.deepEqual(await page.eval("seqNow('tree').route"), await page.eval("programs[1][7].map(x=>x-1)"));
});

test("the pairs of the scenes stay when the background takes a program", async () => {
  await fresh("seqEdit(d=>d.pairs[4]=(d.pairs[4]+1)%11,'back');openSequence('back');$('sqProg').click()");
  await look(0);
  assert.ok(!(await goes()).some((x) => x[0] === "−"));
  const was = await page.eval("seqNow('back').pairs");
  await page.eval("$('sqUse').click()");
  assert.deepEqual(await page.eval("seqNow('back').pairs"), was);
});

test("what the browser promises is what applying does, whatever is on air and in the draft", async () => {
  await fresh();
  // The small pictures on the cards say nothing here, and 800 rounds make thousands of them.
  const bad = await page.eval(`(()=>{const pictures=stillOn;stillOn=(c,i)=>{c.dataset.still=i};let n=5;const r=k=>(n=n*16807%2147483647)%k,bad=[],lanes=l=>l==='tree'?[tSeq,tMod]:[back.auto.seq,back.auto.mod];back.on=true;
    for(let t=0;t<800;t++){
      const l=r(2)?'tree':'back',L=seqLayers[l];seqForget();openSequence(l);
      // The show: a program or none, perhaps changed by hand, lanes on or off.
      seq[l].draft=seqProgram(l,r(5)-1);if(l==='back'&&seq[l].draft.link==='scene'&&r(2))seq[l].draft.link='queue';applyNow(l);
      if(r(2))setControl(l==='tree'?['depth','fade','punch'][r(3)]:'backDepth',l==='tree'?[5,4,64][r(3)]:5);
      // Sometimes a queue waits when the lanes are turned.
      if(r(2)){if(l==='tree')setLanes(true,true);else backLanes(true,true);useProgram(l,r(5)-1);applyNext(l)}
      if(l==='tree')setLanes(!!r(3),!!r(3));else backLanes(!!r(3),!!r(3));
      // The draft: nothing, another program, or a queue made by hand.
      if(r(3))useProgram(l,r(5)-1);if(r(2))seqEdit(d=>{d.order='set';d.route=[1,2,3];if(d.link)d.link='queue'},l);
      const i=r(5)-1;openPrograms();$('sqPrograms').children[i+1].click();const said=$('sqLookDiff').textContent,off=$('sqUse').disabled,m=progMotion(l,i),q=seqProgram(l,i),was=lanes(l);
      if(off){if(!sameQueue(seqNow(l),q)||seqNow(l).profile!==i)bad.push([t,l,i,'off, but the draft is another',seqNow(l)]);continue}
      $('sqUse').click();const has=seqDrafts().includes(l);if(has)applyNow(l);const now=lanes(l),want=['Change','Motion'].map((x,k)=>was[k]||said.includes('“'+x+'”'));
      if(!sameSeq(airMotion(l),m)||!sameQueue(L.live(),{...q,...(l==='back'&&!back.auto.seq?{link:'manual'}:{})})||!sameSeq(now,want))bad.push([t,l,i,said,was,now,airMotion(l),m,L.live(),q]);if(bad.length>3)break
    }stillOn=pictures;return bad})()`);
  assert.deepEqual(bad, []);
  // A queue waits, “Change” goes off, and the program on air is looked at.
  await fresh("setLanes(true,true);useProgram('tree',7);applyNext('tree');setLanes(false,true);openPrograms();$('sqPrograms').children[2].click()");
  assert.ok((await goes()).includes("~ Applying it turns on “Change” of the tree."));
  await page.eval("$('sqUse').click();seqShow();$('seqNow').click()");
  assert.deepEqual(await page.eval("[tSeq,profile]"), [true, 1]);
  // The ways the review found: a changed program on air behind another draft, and a queue of one's own.
  await fresh("setControl('depth',5);setControl('punch','64');useProgram('tree',7);useProgram('tree',1);applyNow('tree')");
  assert.deepEqual(await page.eval("[num('depth'),num('punch'),profile]"), [85, 16, 1]);
  await fresh("runTree({profile:-1,order:'all',span:64,route:allScenes.slice(),own:{}});seqEdit(d=>{d.order='set';d.route=[1,2,3]},'tree');$('sqProg').click()");
  assert.equal(await page.eval("$('sqUse').disabled"), false);
  await page.eval("$('sqUse').click()");
  assert.equal(await page.eval("seqNow('tree').order"), "all");
});

test("a card follows the show while the browser is open", async () => {
  await fresh("back.on=true;runBack({...seqLayers.back.live(),profile:-1,link:'scene'});openSequence('back');$('sqProg').click()");
  const words = () => page.eval("seqShow();$('sqPrograms').children[0].querySelector('.progPics').textContent");
  assert.equal(await words(), "Goes with the tree");
  await page.eval("$('run-manual').click();seqDraw()");
  assert.equal(await words(), "Changes only by hand");
  // A queue comes in, the tempo changes and a project is opened: no fault, and the words are of now.
  await page.eval("openSequence('tree');setLanes(true,true);seqEdit(d=>d.route=[4,5],'tree');applyNext('tree');phrase=treeSpan();advance(0,0);seqShow();setControl('tempo',75);seqShow()");
  assert.match(await page.eval("$('sqLookStates').textContent"), /^PLAYINGSerpent · edited · 2 scenes · 1 min 42 sSCHEDULEDNothing/);
  await page.eval("applyConfig(projectSettings(newProject('Other')));seqShow();0");
  assert.deepEqual(page.errors, []);
});

test("the browser fits the window, and every word of a card", async () => {
  await fresh();
  for (const [w, h] of [[1360, 855], [1280, 720], [1181, 800]]) {
    await page.width(w, h);
    for (const l of ["tree", "back"]) {
      await page.eval(`openSequence('${l}');if(seqSeen===null)$('sqProg').click();document.documentElement.style.setProperty('--top',$('top').offsetHeight+'px');0`);
      const n = await page.eval("$('sqPrograms').children.length");
      for (let i = 0; i < n; i++) {
        await look(i - 1);
        const r = await page.eval("[document.documentElement.scrollHeight-innerHeight,document.documentElement.scrollWidth-innerWidth,$('sqUse').getBoundingClientRect().bottom-innerHeight]");
        assert.ok(r[0] <= 1 && r[1] <= 0 && r[2] <= 0, `${w}×${h} ${l} ${i}: ${r}`);
      }
      assert.deepEqual(await page.eval("[...$('sqPrograms').querySelectorAll('b,.progSum,.progPics')].filter(x=>x.scrollWidth>x.clientWidth+1).map(x=>x.textContent)"), [], `${w} ${l}`);
    }
    // Every card shows all it has: its name, pictures inside it, and what it does.
    assert.deepEqual(await page.eval(`(()=>{setControl('tempo',40);seqEdit(d=>Object.assign(d,seqProgram('tree',11)),'tree');openSequence('tree');seqSeen=1;seqDraw();const bad=[...$('sqPrograms').children].filter(b=>{const r=b.getBoundingClientRect();return r.height<95||b.scrollHeight>b.clientHeight+1||[...b.querySelectorAll('canvas')].some(c=>{const n=b.querySelector('b');if(n.scrollWidth>n.clientWidth+1)return true;const q=c.getBoundingClientRect();return q.height<20||q.width<15||q.top<r.top||q.bottom>r.bottom})}).map(b=>b.textContent);
      return bad.concat([...$('sqLookPics').querySelectorAll('canvas')].filter(c=>{if(innerHeight<=820)return false;const q=c.getBoundingClientRect(),r=$('sqLooking').getBoundingClientRect();return q.height<30||q.top<r.top||q.bottom>r.bottom}).map(()=>'side'))})()`), [], `${w}`);
    await page.eval("seqForget();setControl('tempo',150);0");
    // The button that opens it, with the longest name, beside both counts.
    await page.eval("seqSeen=null;seqEdit(d=>{Object.assign(d,seqProgram('tree',15));d.route.pop()},'tree');seqEdit(d=>{d.link='queue';d.order='all'},'back');openSequence('tree')");
    assert.equal(await page.eval("$('sqProg').textContent"), "Program: Glitch Garden · edited");
    assert.ok(await page.eval("[...$('sqDraft').querySelector('.row').children].every(x=>x.getBoundingClientRect().right<=$('sqDraft').getBoundingClientRect().right-8&&x.offsetHeight<34)"), `${w}`);
    await page.eval("seqForget();0");
  }
  assert.deepEqual(page.errors, []);
});
