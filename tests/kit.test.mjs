// The console of the palm kit: a project of palms has palm effects and nothing of a tree, wherever one looks, and a project of a tree has none of it.
import assert from "node:assert/strict";
import test, { after } from "node:test";
import { GROVE } from "./grove.mjs";
import { openPage } from "./tools.mjs";

const IDLE = "!working&&!jobs.air&&!jobs.draft&&draftText===jobText(m,palms)";
let page;
after(() => page?.close());
async function fresh(more = "{}") {
  page ??= await openPage({ still: true });
  await page.eval(`requestAnimationFrame=()=>0;if(paused)$('pause').click();if(editing||sequencing)setEditing(false);if(black)$('black').click();showProject(upgradeProject({...${GROVE},...${more}}),null,false);0`);
  await page.until("air.map&&mapData?.grove&&!working&&!jobs.draft");
}
/** At least so many beats, 60 frames a second; look is asked after every frame. */
const run = (beats, look = "0") => page.eval(`(()=>{const out=[];let t=last||1000;$('tempo').value=120;for(const end=beat+${beats};beat<end;){if(out.length>${beats}*60+60)throw Error('the beat stands still at '+beat+(paused?', paused':''));t+=1000/60;frame(t);out.push(${look})}return out})()`);
const live = () => page.eval("kitNames[kitLive()]"), changes = (l) => l.filter((v, i) => v !== l[i - 1]);

test("the bank: twenty effects in 5 by 4, eight that give the crowns roles beside them, and no scene of the tree", async () => {
  await fresh();
  const names = await page.eval("kitPads.map(b=>b.querySelector('b').textContent)");
  assert.deepEqual(names, ["Original", "Sap", "Double helix", "Canopy", "Rest", "Acid Scales", "Deep Tide", "Cinders", "Twin Snakes", "Prism Fan", "Eclipse", "Spectrum", "Shockwave", "Voltage", "Lotus", "Crystal", "Vortex", "Op Spiral", "Oil Slick", "Third Eye", "Acid Siphon", "Ghost Wind", "Five Minds", "Folding Temple", "Black Hole", "DNA Revolution", "Polyrhythm", "Possession", "Neural Network", "Bioluminescence", "Electric Tentacles", "Liquid Mercury", "Dimensional Shift", "Chromatic Rain", "The Hunt", "Collective Consciousness", "Sleeping Gods", "Alien Language"]);
  assert.deepEqual(await page.eval("[$('kitPadsA').children.length,$('kitPadsB').children.length,$('kitTales').children.length]"), [20, 8, 10]);
  const seen = await page.eval("[...document.querySelectorAll('button,span,b,small,label')].filter(e=>e.getClientRects().length&&!e.children.length).map(e=>e.textContent.trim())"), scenes = await page.eval("names");
  // Vortex is an effect of the palms too.
  assert.deepEqual(scenes.filter((n) => seen.includes(n) && !names.includes(n)), []); assert.ok(!seen.some((t) => /\btree\b(?! live)|circles/i.test(t)), seen.filter((t) => /tree|circles/i.test(t)).join());
  const words = (js) => page.eval(`(()=>{${js};const o=[];for(const e of document.querySelectorAll('body *')){if(!e.getClientRects().length)continue;const own=[...e.childNodes].filter(n=>n.nodeType===3).map(n=>n.data).join(' ');for(const t of [own,e.title])if(t&&/\\btree\\b(?! live)(?!live)|\\bscene|circle|\\bwood|palm show/i.test(t))o.push(t)}return o})()`);
  await run(1);
  for (const [at, js] of [["Live", ""], ...["backPane", "fxPane", "soundPane", "outPane"].map((p) => [p, `kitDrawer(true);showPane('${p}');summaries()`]), ["Keys", "kitDrawer(false);$('keysCard').showModal()"], ["Sequence", "$('keysCard').close();openSequence()"], ["back in Live", "setEditing(false)"]]) assert.deepEqual(await words(js), [], at);
  for (const id of ["treeDeck", "treeLayer", "nextLook", "layoutPick", "runMode"]) assert.equal(await page.eval(`$('${id}')?.getClientRects().length??0`), 0, id);
});

test("whatever the file, a click, a key or Auto says, the frame has no light of the tree and its circles", async () => {
  await fresh();
  await page.eval("window.sentParts=[];if(!window.realPack){window.realPack=packFrame;packFrame=u=>{sentParts.push([treeLevel,orbLevel,u.parts?.tree??0,u.parts?.circles??0]);return realPack(u)}}parts.tree=parts.orbs=true;tSeq=true;const o={...route};0").catch(() => page.eval("window.sentParts=[];parts.tree=parts.orbs=true;tSeq=true;0"));
  const scene = await page.eval("scene");
  for (const key of ["KeyQ", "KeyN", "KeyL", "Digit1", "Digit5", "ArrowRight", "ArrowLeft", "Enter", "KeyA", "KeyG"]) { await page.press(key); await run(1); }
  await run(140);
  assert.ok(await page.eval("treeLevel===0&&orbLevel===0"), "no light of a tree");
  assert.ok(await page.eval("sentParts.every(p=>!p[0]&&!p[1])"));
  assert.equal(await page.eval("scene"), scene, "and no scene of it takes its turn"); assert.equal(await page.eval("cue.tree"), -1); assert.equal(await page.eval("treeNext()"), -2);
});

test("keys: 1 to = play the first twelve, arrows go one on, Return goes to the next, and A turns Auto on and off", async () => {
  await fresh();
  for (const [key, n] of [["Digit1", 0], ["Digit5", 4], ["Digit9", 8], ["Digit0", 9]]) { await page.press(key); await run(1); assert.equal(await page.eval("kitLive()"), n, key); }
  await page.eval("for(const k of ['-','='])dispatchEvent(new KeyboardEvent('keydown',{key:k,code:k==='-'?'Minus':'Equal',bubbles:true}));0"); assert.equal(await live(), "Spectrum");
  await page.press("ArrowRight"); assert.equal(await live(), "Shockwave"); await page.press("ArrowLeft"); await page.press("ArrowLeft"); assert.equal(await live(), "Eclipse");
  await page.press("Enter"); assert.equal(await live(), "Spectrum", "Return is Go");
  await page.press("KeyA"); assert.equal(await page.eval("canopy.auto"), true); await page.press("KeyA"); assert.equal(await page.eval("canopy.auto"), false);
});

test("a cue waits for Go, or for the next change of Auto, once, and can be taken back; a click keeps Auto and counts anew", async () => {
  await fresh(); await page.eval("kitPads[7].click();0"); await run(2);
  const cue = (n) => page.eval(`kitPads[${n}].dispatchEvent(new MouseEvent('click',{altKey:true}));0`);
  await cue(12); await run(80); assert.equal(await live(), "Cinders", "without Auto it waits"); assert.equal(await page.eval("kitPads[12].querySelector('.cue').textContent"), "CUED");
  await page.eval("$('kitUncue').click();0"); assert.equal(await page.eval("kitCue"), -1); await cue(12); await page.eval("$('kitGo').click();0"); assert.deepEqual([await live(), await page.eval("kitCue")], ["Shockwave", -1]);
  await page.eval("canopy.set='rave';canopy.bars=32;$('cnAuto').click();0"); await run(20); await cue(8);
  const at = await run(30, "kitNames[kitLive()]"), first = at.indexOf("Twin Snakes"); assert.ok(first > 0, changes(at).join()); assert.deepEqual(changes(at), [at[0], "Twin Snakes"]);
  await run(4); await page.eval("kitPads[14].click();0"); assert.equal(await page.eval("canopy.auto"), true);
  const next = await run(50, "[kitNames[kitLive()],beat]"), stays = next.find(([n]) => n !== "Lotus")[1] - next[0][1]; assert.ok(stays > 31 && stays < 33, `the count began anew: ${stays} beats`);
  assert.ok(await page.eval("canopySets.rave.includes(kitLive()-4)"), "and Auto goes on in its set");
});

test("the sequence plays its steps for their bars, with side, focus and cast, waits for nothing of the tree, and is saved", async () => {
  await fresh();
  await page.eval("openSequence();0");
  await page.eval("for(const n of [6,14,25])$('kitSeqPads').children[n].click();$('kitSteps').children[0].click();$('kitStepBars').children[0].click();$('kitStepSolo').children[1].click();$('kitSteps').children[1].click();$('kitStepBars').children[1].click();$('kitStepFocus').click();$('kitStepCast').children[3].click();0");
  assert.deepEqual(await page.eval("snapshot().show.canopy.steps"), [{ effect: 2, look: "auto", bars: 2, solo: 0, focus: false, cast: null }, { effect: 10, look: "auto", bars: 4, solo: null, focus: true, cast: "off" }, { effect: 21, look: "auto", bars: 8, solo: null, focus: false, cast: null }]);
  await page.eval("$('kitSteps').children[0].click();$('kitSeqPlay').click();0");
  const seen = await run(58, "[kitNames[kitLive()],canopyNow.solo,!!canopyNow.focus,canopy.cast,beat]"), names = seen.map((s) => s[0]), begins = seen.filter((s, i) => s[0] !== seen[i - 1]?.[0]).map((s) => s[4]), times = begins.slice(1).map((b, i) => b - begins[i]);
  assert.deepEqual(changes(names), ["Deep Tide", "Lotus", "DNA Revolution", "Deep Tide"]); assert.ok(times.length === 3 && [8, 16, 32].every((n, i) => Math.abs(times[i] - n) < .1), `${times}`);
  assert.equal(seen[20][1], 0); assert.ok(seen.find((s) => s[0] === "Lotus")[2]); assert.ok(seen.filter((s) => s[0] === "Lotus").every((s) => s[3] === "off"));
  const file = await page.eval("JSON.stringify(snapshot())"); await page.eval(`showProject(upgradeProject(${file}),null,false);0`);
  assert.deepEqual(await page.eval("[canopy.steps.length,canopy.set,canopy.auto]"), [3, "queue", true]); assert.equal(await page.eval("JSON.stringify(snapshot().show.canopy)"), JSON.stringify(JSON.parse(file).show.canopy));
  const bad = (s) => page.eval(`(()=>{const p=${file};p.show.canopy.steps=${s};try{upgradeProject(p);return false}catch{return true}})()`);
  for (const s of ["[]", "[{effect:2}]", "[{effect:99,look:'auto',bars:2,solo:null,focus:false,cast:null}]", "[{effect:2,look:'auto',bars:3,solo:null,focus:false,cast:null}]"]) assert.ok(await bad(s), s);
  await page.eval("setEditing(false);0");
});

test("a tree that becomes palms in Map has the console and its light as soon as the map is applied", async () => {
  await fresh(); await page.eval(`(()=>{const p=${GROVE};delete p.player;p.version=3;p.show.parts={tree:true,circles:true};showProject(upgradeProject(p),null,false)})();0`); await page.until("air.map&&!air.map.grove&&!air.table&&!hasDraft()&&" + IDLE); await run(3);
  await page.eval("setEditing(true);setStep(3);$('toPalms').click();queueField();0"); await page.until("palms&&hasDraft()&&" + IDLE); await page.eval("showDraft();$('applyMap').click();0"); await page.until("air.table&&mapData===air.map&&!hasDraft()", 30000); await page.eval("setEditing(false);0"); await run(4);
  assert.deepEqual(await page.eval("[kitOn(),palmsUp(),palmLevel,treeLevel,orbLevel,document.body.classList.contains('kit-palm')]"), [true, true, 1, 0, 0, true]);
});

test("what somebody plays comes in within two beats, with Auto too, and a cue is seen for its bars, also when the music chooses", async () => {
  await fresh(); await page.eval("canopy.set='rave';canopy.auto=true;0"); await run(1);
  const comes = async (js, n, most) => { await page.eval(js + ";0"); const l = await run(most, "[beat,canopyNow.fx.to,canopyNow.fx.fade]"), at = l.find((q) => q[1] === n && q[2] === 1); return at ? at[0] - l[0][0] : 99; };
  assert.ok(await comes("kitPads[14].click()", 10, 6) < 2.2); await run(9); assert.ok(await comes("kitAsk(24);kitGo()", 20, 6) < 2.2);
  // What plays already takes nothing from the next change of Auto: that one still takes its eight beats.
  await page.eval("canopy.set='rave';canopy.bars=8;kitPlay(kitLive());0"); const l = await run(48, "[canopyNow.fx.fade,canopyNow.fx.takes]"); assert.equal(l.find((q) => q[0] < 1)?.[1], 8);
  await page.eval("canopy.set='story';canopy.bars=32;kitPads[9].click();0"); await run(20); await page.eval("kitAsk(8);0");
  const seen = await run(50, "[beat,kitLive()]"), first = seen.find((q) => q[1] === 8), end = seen.find((q) => q[0] > first?.[0] && q[1] !== 8); assert.ok(first, "the cue is played"); assert.ok(!end || end[0] - first[0] > 31, "and stays its bars");
});

test("steps: taking out the one that plays goes on with the next, the same side again stays alone, and none at all says so", async () => {
  await fresh(); const step = (effect, more = {}) => ({ effect, look: "auto", bars: 2, solo: null, focus: false, cast: null, ...more });
  const set = (l, bars = 32) => page.eval(`canopy.steps=${JSON.stringify(l)};canopy.set='queue';canopy.bars=${bars};canopy.auto=true;canopyNow.solo=-1;kitTake(0);0`), order = async (n) => changes(await run(n, "canopyNow.fx.target"));
  await set([2, 3, 4, 5].map((n) => step(n))); await run(10); assert.equal(await page.eval("canopyNow.fx.target"), 3);
  await page.eval("openSequence();kitPick=kitAt;kitDrop();0"); assert.equal(await page.eval("canopyNow.fx.target===canopy.steps[kitAt].effect"), true, "what is marked is what plays"); assert.deepEqual(await order(20), [4, 5, 2]);
  await set([step(6, { solo: 1 }), step(7, { solo: 1 })]); const alone = await run(40, "canopyNow.solo"); assert.ok(alone.every((z) => z === 1), "alone all the way");
  await page.eval("setEditing(false);delete canopy.steps;kitShow();0"); await run(2); assert.equal(await page.eval("$('kitWhen').textContent"), "NO STEPS YET"); assert.equal(await page.eval("canopyNow.fx.target"), 7);
  // Behind the list of keys nothing is taken out.
  await set([2, 3].map((n) => step(n))); await page.eval("openSequence();$('keysCard').showModal();0"); await page.press("Delete"); assert.equal(await page.eval("canopy.steps.length"), 2); await page.eval("$('keysCard').close();setEditing(false);0");
});

test("a sequence that runs changes nothing in the file, and one that is chosen is read by the version before it", async () => {
  await fresh(); await page.eval("canopy.steps=[{effect:2,look:'auto',bars:2,solo:null,focus:false,cast:'trio'},{effect:0,look:'sap',bars:2,solo:null,focus:false,cast:'off'}];canopy.set='queue';canopy.auto=true;kitTake(0);0"); await run(1);
  const file = await page.eval("JSON.stringify(snapshot().show)"); await run(20); assert.equal(await page.eval("JSON.stringify(snapshot().show)"), file);
  const saved = JSON.parse(file).canopy; assert.notEqual(saved.set, "queue"); assert.equal(saved.queue, true); assert.equal(await page.eval("snapshot().version"), 3);
  await page.eval("canopyCast('all');0"); await run(9); assert.equal(await page.eval("snapshot().show.canopy.cast"), "all", "a choice by hand is kept");
});

test("keys of a tree do nothing here, with Shift neither, and leave the file and the layout alone; ⇧A is still the background's", async () => {
  await fresh(); const state = "JSON.stringify([scene,parts,layoutKept,lookKept,snapshot().show])", was = await page.eval(state);
  for (const key of ["KeyQ", "KeyL", "KeyN"]) await page.press(key);
  for (const key of ["ArrowRight", "ArrowLeft", "KeyQ", "KeyL", "KeyN"]) await page.press(key, { shift: true }); await run(1);
  assert.equal(await page.eval(state), was);
  const auto = await page.eval("$('backArm').getAttribute('aria-checked')"); await page.press("KeyA", { shift: true }); await run(1); assert.notEqual(await page.eval("$('backArm').getAttribute('aria-checked')"), auto); await page.press("KeyA", { shift: true });
});

test("the output opens from every tab, with Pause in it", async () => {
  await fresh(); for (const js of ["0", "openSequence()", "setEditing(true)"]) { await page.eval(js + ";kitOutOpen(false);0"); await page.click("#air", 60, 15); assert.ok(await page.eval("['screen','pause'].every(id=>$(id).getClientRects().length)"), js); await page.click("#air", 60, 15); assert.ok(await page.eval("$('kitOut').hidden")); }
  await page.eval("setEditing(false);0");
});

for (const [w, h, mon] of [[1440, 900, 830], [1280, 800, 695]]) test(`everything of Live is on one screen of ${w} by ${h}, and nothing is cut off`, async () => {
  await fresh(); await page.width(w, h); await page.eval("$('projName').value='Beach stage, the long night, second version';$('kitFault').hidden=false;$('kitFault').textContent='⚠ 12';$('kitFault').title='';canopyAs='';canopyShow=()=>{};cre.on=false;kitPlay(24);kitAsk(25);canopyZone(1);0"); await run(2);
  const cut = await page.eval(`(()=>{const o=[];for(const e of document.querySelectorAll('#kitHeader *,#kitPanel *,#kitCue *,#kitBank *')){if(!e.getClientRects().length||['CANVAS','I','INPUT','OPTION','SELECT'].includes(e.tagName))continue;const r=e.getBoundingClientRect();if(r.right>innerWidth+.5||r.bottom>innerHeight+.5||r.left<0||r.top<0||e.scrollWidth>e.clientWidth+1&&e.clientWidth&&!e.children.length)o.push([e.id||e.className||e.tagName,e.textContent.slice(0,24),e.scrollWidth,e.clientWidth,Math.round(r.right),Math.round(r.bottom)].join('|'))}return o})()`);
  assert.deepEqual(cut, []); assert.deepEqual(await page.eval("[document.documentElement.scrollHeight<=innerHeight,document.documentElement.scrollWidth<=innerWidth]"), [true, true]);
  const box = (s) => page.eval(`(()=>{const r=document.querySelector(${JSON.stringify(s)}).getBoundingClientRect();return [r.width,r.height,r.top,r.left].map(Math.round)})()`);
  const [mw, mh] = await box(".monitor"); assert.ok(Math.abs(mw - mon) < 14 && Math.abs(mw / mh - 16 / 9) < .02, `the picture is ${mw} by ${mh}`); assert.ok(Math.abs((await box("#kitHeader"))[1] - 52) <= 1);
  const pads = await page.eval("kitPads.map(b=>{const r=b.getBoundingClientRect();return [Math.round(r.left),Math.round(r.top)]})"); assert.equal(new Set(pads.slice(0, 20).map((q) => q[0])).size, 5); assert.equal(new Set(pads.slice(0, 28).map((q) => q[1])).size, 4); assert.equal(new Set(pads.slice(20, 28).map((q) => q[0])).size, 2);
  for (const id of ["black", "cnFocus", "nyeMain", "nyeTry", "nyeVol", "kitGo", "cnAuto", "strobe", "strobeF", "hit", "cnZ-0", "cnZ-2", "cn-dark"]) assert.ok(await page.eval(`(()=>{const e=$('${id}'),r=e.getBoundingClientRect(),t=document.elementFromPoint(r.left+r.width/2,r.top+r.height/2);return e.contains(t)||t.contains(e)&&e.disabled})()`), `${id} can be clicked`);
});

test("a project of a tree gets its own console back, part for part, and the palms theirs", async () => {
  await page.eval("showProject(newProject('A tree'),null,false);showPane('treePane');0"); await page.until("!air.table&&!working"); await fresh(); await run(1); await page.width(1360);
  const order = "[...document.querySelectorAll('header>*,#timeBar>*,.hits>*,#monBar>*,#mixer>*')].map(e=>e.id||e.className||e.tagName)";
  // What is pinned to Quick Mix is in Settings meanwhile.
  const tree = await openPage({ still: true }); const before = await tree.eval(order), pane = await tree.eval("heads.find(b=>!$(b.dataset.pane).hidden).dataset.pane"), file = await tree.eval("JSON.stringify(snapshot())"); tree.close();
  await page.eval(`showProject(upgradeProject(${file}),null,false);0`); await page.until("air.map&&!air.table&&!working&&!jobs.draft"); await run(3);
  assert.deepEqual(await page.eval(order), before); assert.equal(await page.eval("heads.find(b=>!$(b.dataset.pane).hidden).dataset.pane"), pane); assert.match(await page.eval("localStorage.getItem('treelive2.panes')"), /treePane/); assert.equal(await page.eval("document.body.className.includes('kit')"), false);
  assert.ok(await page.eval("$('treeDeck').getClientRects().length>0&&treeLevel>0")); await page.press("Digit2"); await run(1); assert.equal(await page.eval("scene"), 1);
  assert.equal(await page.eval("'grove' in snapshot().show||'canopy' in snapshot().show"), false);
  await page.eval("setMix([...mix,'backScale']);0"); const quick = "[...document.querySelectorAll('.quick .look input[type=range]')].map(e=>e.id).join()", pinned = await page.eval(quick); assert.match(pinned, /backScale/);
  await fresh(); await run(2); assert.equal(await page.eval("document.body.classList.contains('kit-palm')&&treeLevel===0"), true); await page.eval("kitDrawer(true);showPane('backPane');0");
  assert.ok(await page.eval("$('backScale').getClientRects().length&&$('backGain').getClientRects().length"), "pinned sliders can be reached");
  await page.eval(`showProject(upgradeProject(${file}),null,false);0`); await page.until("air.map&&!air.table&&!working&&!jobs.draft"); await run(1); assert.equal(await page.eval(quick), pinned); await page.eval("$('mixReset').click();0");
  assert.deepEqual(page.errors, []);
});
