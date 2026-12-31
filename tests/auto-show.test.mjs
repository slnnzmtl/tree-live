// The Simple layout, and what a creature on Auto does by itself: acts, acts on the bass, and changes of kind.
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import test, { after } from "node:test";
import { SOURCES, buildPage, openPage } from "./tools.mjs";

const dir = buildPage(); let page;
const P = new Function(["paths.js", "lists.js", "objects/table.js", "project.js"].map((f) => fs.readFileSync(path.join(SOURCES, f), "utf8")).join("\n") + ";return {newProject,upgradeProject,projectSettings,importLegacySettings,projectProblem,creatures0,creatureShow0}")();
after(() => page?.close());
/** go(beats): the show runs on by that many beats at 120 a minute, by hand. shots: the acts, each with its beat. */
const fresh = `window.nextFrame??=requestAnimationFrame.bind(window);requestAnimationFrame=()=>0;window.shots=[];if(!window.fire0){window.fire0=creatureFire;creatureFire=c=>{const r=fire0(c);if(r)shots.push(Math.round(beat*10)/10);return r}}
 window.castSeen=[];window.go=n=>{for(let i=0;i<Math.round(n*30);i++){if(!paused)beat+=1/30;const was=cre.kind;creatureFrame(1/60,!paused);if(cre.kind!==was)castSeen.push([Math.round(beat),cre.kind])}};
 if(black)$('black').click();if(paused)$('pause').click();demo=false;levels=[0,0,0];bassSlow=0;outMode='program';setEditing(false);setLayout('standard');applyCreatures({...creatures0(),on:true,mode:'auto'});beat=0;go(1);shots=[];0`;
/** The one frame that is still on its way comes first, and the timer for hidden windows is kept from taking over. */
const still = "new Promise(r=>nextFrame(()=>{rafAt=Infinity;r(0)}))";
const open = async () => { page ??= await openPage({ still: true, keepMaps: true, dir }); await page.until("!working&&!jobs.air&&!jobs.draft&&air.map&&creMap===air.map&&creHolds.length>0"); await page.eval(fresh); await page.eval(still); await page.eval(fresh); return page; };

test("the act and the change on Auto wait while the show is paused, in Blackout, on a draft, by hand or off", async () => {
  const p = await open();
  await p.eval("go(140)"); assert.deepEqual(await p.eval("shots"), [], "off: it never acts by itself");
  // One setting says when it acts, whichever page wrote it, and it acts once a time.
  await p.eval(`${fresh};creShowTo({acts:32,cast:0});go(100);0`); assert.deepEqual(await p.eval("[cre.acts,shots.length]"), ["32", 3]);
  await p.eval(`${fresh};creSet({acts:'32'});go(100);0`); assert.deepEqual(await p.eval("['auto' in cre,shots.length]"), [false, 3]);
  for (const [what, set] of Object.entries({ pause: "$('pause').click()", blackout: "$('black').click()", draft: "outMode='white'", manual: "creSet({mode:'manual'})", off: "creSwitch()" })) {
    await p.eval(`${fresh};creShowTo({acts:16,cast:32});go(12);${set};0`);
    if (what === "pause") await p.eval("go(1);beat+=40;go(1);0"); else await p.eval("go(60)");
    assert.deepEqual(await p.eval("[shots,castSeen,beastie.charging]"), [[], [], false], what);
  }
  assert.deepEqual(p.errors, []);
});

test("a change of when it acts goes into both settings, and the rest of the block stays", async () => {
  const p = await open();
  await p.eval("creShowTo({cast:64,kinds:['swarm','watcher']});0");
  for (const [acts, want] of [["32", [32, false]], ["bass", [0, true]], ["scene", [0, false]], ["8", [16, false]], ["never", [0, false]]]) assert.deepEqual(await p.eval(`creSet({acts:'${acts}'});[cre.acts,cre.auto.acts,cre.auto.bass,cre.auto.cast,cre.auto.kinds.length]`), [acts, ...want, 64, 2], acts);
  await p.eval("creSet({acts:'scene'});creShowTo({cast:32});0"); assert.equal(await p.eval("cre.acts"), "scene", "another change leaves it alone");
});

test("the creatures that take part follow each other every 64 beats, in their order or shuffled, and place and gaze stay", async () => {
  const p = await open();
  await p.eval("creShowTo({cast:64,kinds:['swarm','watcher','serpent']});go(262);0");
  assert.deepEqual(await p.eval("castSeen"), [[64, "serpent"], [128, "swarm"], [192, "watcher"], [256, "serpent"]]);
  await p.eval(`${fresh};creShowTo({cast:32,kinds:['swarm','watcher']});go(30.98);window.was=[beastie.body.slice(),beastie.target.slice()];go(.04);0`);
  assert.ok(await p.eval("cre.kind==='swarm'&&creGap(was[0],beastie.body)<8&&creGap(was[1],beastie.target)<30"));
  // After its own act, when both fall on one beat.
  await p.eval(`${fresh};creShowTo({cast:32,acts:32,kinds:['swarm','watcher']});go(40);0`); assert.deepEqual(await p.eval("[shots.length,cre.kind]"), [1, "swarm"]);
  // Shuffled: everyone once before anyone again.
  await p.eval(`${fresh};creShowTo({cast:32,order:'random',kinds:['swarm','watcher','serpent','kraken']});go(97);0`);
  assert.deepEqual((await p.eval("['watcher',...castSeen.map(k=>k[1])]")).sort(), ["kraken", "serpent", "swarm", "watcher"]);
  // One alone stays, and everyone takes part when no one is named.
  await p.eval(`${fresh};creShowTo({cast:32,kinds:['watcher']});go(70);0`); assert.deepEqual(await p.eval("castSeen"), []);
  await p.eval(`${fresh};creShowTo({cast:32});go(66);0`); assert.deepEqual(await p.eval("castSeen.map(k=>k[1])"), ["weaver", "serpent"]);
});

test("the buttons set the show, the last creature cannot be taken out, and a change of kind by the show is no edit", async () => {
  const p = await open(), press = (s) => p.eval(`document.querySelector('${s}').click();0`);
  await press("[data-show=\"cast:64\"]"); await press("[data-cre=\"acts:32\"]"); await press("[data-show=\"order:random\"]"); await press("#creCast [data-kind=weaver]");
  assert.deepEqual(await p.eval("[cre.auto.acts,cre.auto.cast,cre.auto.order,cre.auto.bass,cre.auto.kinds.includes('weaver'),cre.auto.kinds.length===creatureKinds.length-1]"), [32, 64, "random", false, false, true]);
  assert.deepEqual(await p.eval("['[data-show=\"cast:64\"]','[data-show=\"cast:0\"]','#creCast [data-kind=weaver]','#creCast [data-kind=kraken]'].map(s=>document.querySelector(s).getAttribute('aria-pressed'))"), ["true", "false", "false", "true"]);
  await press("#creCast [data-kind=weaver]"); assert.deepEqual(await p.eval("cre.auto.kinds"), []);
  await p.eval("creShowTo({kinds:['kraken']})"); await press("#creCast [data-kind=kraken]"); assert.deepEqual(await p.eval("cre.auto.kinds"), ["kraken"]);
  assert.equal(await p.eval("(()=>{const a=print(snapshot());cre.kind='kraken';const b=print(snapshot());creShowTo({cast:0});const c=print(snapshot());cre.kind='watcher';return [a===b,c===print(snapshot())].join()})()"), "true,false");
  await p.eval("creShowTo(creatureShow0())"); assert.equal(await p.eval("'auto' in cre"), false, "all off leaves no block");
});

test("a project keeps the auto show, one without it opens with everything off, and a damaged one is refused", () => {
  const p = P.newProject("A"), auto = { acts: 32, bass: true, cast: 128, order: "random", kinds: ["watcher", "a kind to come"] };
  p.show.creatures = { ...P.creatures0(), on: true }; assert.ok(!("auto" in P.upgradeProject(p).show.creatures));
  p.show.creatures.auto = P.creatureShow0(); assert.ok(!("auto" in P.upgradeProject(p).show.creatures), "off is not written");
  p.show.creatures.auto = auto; const on = P.upgradeProject(p); assert.deepEqual(on.show.creatures.auto, auto);
  const { acts, ...old } = p.show.creatures; assert.equal(P.upgradeProject({ ...p, show: { ...p.show, creatures: old } }).show.creatures.acts, "32", "a file with only the block says there when it acts"); assert.equal(on.show.creatures.acts, "never", "one with both keeps both");
  assert.deepEqual(P.importLegacySettings(P.projectSettings(on), P.newProject("B")).show.creatures.auto, auto, "through a settings file");
  for (const [k, v] of [["acts", 8], ["cast", 16], ["bass", 1], ["order", "all"], ["kinds", ["watcher", "watcher"]], ["kinds", [4]]]) { p.show.creatures.auto = { ...auto, [k]: v }; assert.match(P.projectProblem(p), new RegExp("show\\.creatures\\.auto\\." + k), k); }
});

test("Simple shows the picture, the creature row, the auto show and the backgrounds, whole at every size, and the rest of Live is a key away", async () => {
  const p = await open();
  await p.eval("back.on=true;backShow();0");
  for (const [w, h] of [[1280, 720], [1360, 855], [1440, 900], [1920, 1080], [1001, 720]]) {
    const at = `${w}×${h}`; await p.width(w, h); await p.eval("setLayout('simple');showLook();fillBars();0");
    await p.until("document.documentElement.style.getPropertyValue('--top')===$('top').offsetHeight+'px'");
    const seen = await p.eval("['#treeDeck','#treeLayer','.quick','#details','#nextLook','.hits','.monitor','#creBar','#backNow','#creAutoBox','#backLayer','#backInsideBar','#masterBar','#timeBar'].filter(s=>document.querySelector(s).getClientRects().length)");
    assert.deepEqual(seen, [".monitor", "#creBar", "#backNow", "#creAutoBox", "#backLayer", "#backInsideBar", "#masterBar", "#timeBar"], at);
    assert.deepEqual(await p.eval("[document.documentElement.scrollHeight<=innerHeight,document.documentElement.scrollWidth<=innerWidth]"), [true, true], at);
    const parts = await p.eval("['.monitor','#backNow','#creAutoBox','#backLayer','#monBar'].map(s=>{const r=document.querySelector(s).getBoundingClientRect();return [s,r.left,r.top,r.right,r.bottom]})");
    for (const [s, l, t, r, b] of parts) { assert.ok(l >= 0 && r <= w && b <= h && r - l > 60 && b - t > 24, `${s} ${at}`); for (const [s2, l2, t2, r2, b2] of parts) assert.ok(s === s2 || l >= r2 - .5 || l2 >= r - .5 || t >= b2 - .5 || t2 >= b - .5, `${s} on ${s2}, ${at}`); }
    assert.deepEqual(await p.eval("[...document.querySelectorAll('#creAutoBox button,#creAutoBox .opt>span,#backNow button,#backLayer .layerHead button')].filter(e=>e.getClientRects().length&&e.scrollWidth>e.clientWidth+1).map(e=>e.textContent)"), [], "cut, " + at);
    if (w > 1001) assert.ok(await p.eval("$('creAutoBox').scrollHeight<=$('creAutoBox').clientHeight+1"), "the auto show without scrolling, " + at);
    const size = await p.eval("document.querySelector('.monitor').offsetWidth"); await p.eval("creSwitch();creKind(3);creBarShown='';creBar();0"); assert.equal(await p.eval("document.querySelector('.monitor').offsetWidth"), size, "the picture keeps its size"); await p.eval("creSwitch();0");
  }
  // “More” of the menu brings the rest of the creature's settings here too.
  await p.width(1360, 855); await p.eval("$('creName').click();$('creMoreBtn').click();0"); assert.equal(await p.eval("$('creMenu').contains($('creBlk'))&&!$('creBlk').contains($('creAutoBox'))"), true); await p.press("Escape");
  await p.eval("$('backInsideBar').click()"); assert.deepEqual(await p.eval("[back.inside,$('backInside').getAttribute('aria-checked')]"), [true, "true"]); await p.eval("$('backInsideBar').click()");
  await p.press("KeyL"); assert.deepEqual(await p.eval("[layoutNow(),$('creBody').contains($('creAutoBox')),document.querySelector('.quick .look').contains($('masterBar'))]"), ["standard", true, true]);
  assert.deepEqual(p.errors, []);
});
