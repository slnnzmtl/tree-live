// The stories in the console: their tab, their keys, what a pad, the arrows and Exit do, the bar that is counted, WOW in the cue strip, Auto, Sequence, and what the file says.
import assert from "node:assert/strict";
import test, { after } from "node:test";
import { GROVE } from "./grove.mjs";
import { openPage } from "./tools.mjs";

let page;
after(() => page?.close());
async function fresh(more = "{}") {
  page ??= await openPage({ still: true });
  await page.eval(`requestAnimationFrame=()=>0;for(const d of document.querySelectorAll('dialog[open]'))d.close();if(paused)$('pause').click();if(editing||sequencing)setEditing(false);if(black)$('black').click();showProject(upgradeProject({...${GROVE},...${more}}),null,false);kitTabs('palm');0`);
  await page.until("air.map&&mapData?.grove&&!working&&!jobs.draft");
}
/** At least so many beats at 120 BPM, 60 frames a second; look is asked after every frame. */
const run = (beats, look = "0") => page.eval(`(()=>{const out=[];let t=last||1000;$('tempo').value=vals.tempo=120;for(const end=beat+${beats};beat<end;){if(out.length>${beats}*60+60)throw Error('the beat stands still at '+beat);t+=1000/60;frame(t);out.push(${look})}return out})()`);
const live = () => page.eval("kitNames[kitLive()]"), text = (id) => page.eval(`$('${id}').textContent.replace(/\\s+/g,' ').trim()`), shown = (id) => page.eval(`$('${id}').getClientRects().length>0`);
const alt = (n) => page.press("Digit" + n, { alt: true });
/** A story by surprise plays, as if the music had called it. */
const surprise = (id, passes = 1) => page.eval(`Object.assign(canopyNow.wow,{on:true,id:${id},passes:${passes}});0`);

test("⌥1 to ⌥0 play the ten stories within two beats, in Live only: not in Map, not in Sequence, not behind a dialog, not in a field", async () => {
  await fresh(); const names = await page.eval("kitNames.slice(28)"); assert.equal(names.length, 10);
  for (const [i, k] of [1, 2, 3, 4, 5, 6, 7, 8, 9, 0].entries()) { await alt(k); await run(1); assert.equal(await live(), names[i]); }
  await run(4); await alt(7); const at = await run(4, "[beat,canopyNow.fx.to,canopyNow.fx.fade]"), there = at.find((q) => q[1] === 30 && q[2] === 1); assert.ok(there[0] - at[0][0] < 2.2);
  await page.eval("kitPads[2].click();0"); await run(1);
  await page.eval("openSequence();0"); await alt(1); await run(1); assert.equal(await live(), "Double helix", "Sequence"); await page.eval("setEditing(false);setEditing(true);0"); await alt(1); await run(1); assert.equal(await live(), "Double helix", "Map");
  await page.eval("setEditing(false);$('keysCard').showModal();0"); await alt(1); await run(1); assert.equal(await live(), "Double helix", "dialog"); await page.eval("$('keysCard').close();$('projName').focus();0"); await alt(1); await run(1); assert.equal(await live(), "Double helix", "text"); await page.eval("document.activeElement.blur();0");
  await page.press("Digit1"); await run(1); assert.equal(await live(), "Original", "the digits alone are the palm effects");
});

test("the arrows stay in the bank that plays, and never come to Sleeping Gods; nor does what is next", async () => {
  await fresh(); await alt(1); await run(1); const l = [];
  for (let i = 0; i < 9; i++) { await page.press("ArrowRight"); l.push(await live()); } assert.deepEqual(l, ["Bioluminescence", "Electric Tentacles", "Liquid Mercury", "Dimensional Shift", "Chromatic Rain", "The Hunt", "Collective Consciousness", "Alien Language", "Neural Network"]);
  await page.press("ArrowLeft"); assert.equal(await live(), "Alien Language"); await page.press("Enter"); assert.equal(await live(), "Neural Network");
  await page.eval("kitPlay(27);0"); await page.press("ArrowRight"); assert.equal(await live(), "Original"); await page.press("ArrowLeft"); assert.equal(await live(), "Possession");
});

test("Sleeping Gods is played by hand: Exit goes back to what was there before, and Auto and a sequence go on in their time", async () => {
  await fresh(); await page.eval("kitPlay(9);0"); await run(3); assert.equal(await shown("kitExit"), false); await alt(9); await run(1); assert.ok(await shown("kitExit")); assert.match(await page.eval("$('kitExit').title"), /Prism Fan/); await run(80); assert.equal(await live(), "Sleeping Gods"); assert.equal(await shown("kitBar"), false, "it has no end to count to");
  await page.eval("$('kitExit').click();0"); await run(1); assert.equal(await live(), "Prism Fan"); assert.equal(await shown("kitExit"), false);
  for (const set of ["both", "tales", "story"]) { await page.eval(`canopy.set='${set}';canopy.bars=8;canopy.auto=true;kitPlay(36);0`); const l = await run(80, "kitLive()"); assert.ok(l.at(-1) !== 36, set); assert.ok(l.slice(l.findIndex((n) => n !== 36)).every((n) => n !== 36)); }
  const step = (effect) => ({ effect, look: "auto", bars: 2, solo: null, focus: false, cast: null }); await page.eval(`canopy.steps=${JSON.stringify([step(2), step(3)])};canopy.set='queue';kitTake(0);kitPlay(36);0`); const s = await run(20, "kitLive()"); assert.ok(s.includes(6) && s.includes(7) && s.at(-1) !== 36);
  await page.eval("openSequence();0"); assert.ok(!(await page.eval("[...document.querySelectorAll('#kitSeqPads button')].map(b=>b.textContent.trim())")).some((n) => /Sleeping/.test(n)), "nor can it be a step");
});

test("a step with a story is played to its end, however short the step is, and the next begins then", async () => {
  await fresh(); const step = (effect, bars) => ({ effect, look: "auto", bars, solo: null, focus: false, cast: null });
  await page.eval(`canopy.steps=${JSON.stringify([step(30, 2), step(2, 4)])};canopy.set='queue';canopy.auto=true;kitTake(0);0`);
  const l = await run(24, "[beat,canopyNow.fx.target,canopyNow.voice.told[30]??-9]"), end = l.find((q) => q[1] === 2), before = l.filter((q) => q[1] === 30); assert.ok(end[0] - l[0][0] > 15 && end[0] - l[0][0] < 18, `after ${end[0] - l[0][0]}`); assert.ok(before.at(-1)[2] > 15.8);
  assert.equal(await page.eval("JSON.stringify(snapshot().show.canopy.steps.map(s=>[s.effect,s.tale]))"), "[[0,30],[2,null]]");
});

test("the same story in two steps, or in the only one, plays each to its end, and its side or Focus ends in time", async () => {
  const step = (effect, bars, more = {}) => ({ effect, look: "auto", bars, solo: null, focus: false, cast: null, ...more }), take = async (steps, beats, look) => { await fresh(); await run(1); await page.eval(`canopy.steps=${JSON.stringify(steps)};canopy.set='queue';canopy.auto=true;kitTake(0);0`); return run(beats, `[beat,${look}]`); };
  const lengths = (l) => { const at = l.filter((q, i) => !i || JSON.stringify(q.slice(1)) !== JSON.stringify(l[i - 1].slice(1))).map((q) => q[0]); return at.slice(1).map((v, i) => v - at[i]); };
  const a = lengths(await take([step(30, 4), step(30, 4, { solo: 0 }), step(3, 4)], 60, "kitAt")); assert.equal(a.length, 3); assert.ok(a.every((n) => n > 14.9 && n < 17.2), a.join());
  const b = lengths(await take([step(30, 4, { cast: "all" }), step(30, 4, { cast: "off" })], 40, "canopy.cast")); assert.equal(b.length, 2, `${b.length} changes`);
  for (const [more, look] of [[{ focus: true }, "!!canopyNow.focus"], [{ solo: 0 }, "canopyNow.solo===0"]]) { const l = (await take([step(30, 4, more)], 40, look)).slice(2), on = l.filter((q) => q[1]).length / l.length; assert.ok(on > .3 && on < .7, `${look}: ${on}`); }
});

test("a cue that is given while a surprise plays waits for it, also when the music leads; and Blackout begins none", async () => {
  await fresh(); await page.eval("canopy.set='story';canopy.bars=32;canopy.auto=true;canopyNow.fx.age=50;0"); await run(1); await page.eval("canopyNow.fx.age=200;0"); await surprise(31); await run(3); await page.eval("kitAsk(12);0"); await run(1); assert.deepEqual(await page.eval("[canopyNow.wow.id,kitCue]"), [31, 12]); await run(16); assert.deepEqual(await page.eval("[canopyNow.wow.id,kitCue]"), [-1, 12]); await page.press("Enter"); await run(1); assert.deepEqual([await live(), await page.eval("kitCue")], ["Shockwave", -1]);
  await page.eval("canopyNow.wow.on=true;$('black').click();0"); await run(1); assert.match(await page.eval("kitWowSay().stop"), /Blackout/); await page.eval("$('black').click();0");
});

test("the corner of the picture counts the bars of a story, and is empty for an effect", async () => {
  await fresh(); await page.eval("kitPlay(4);0"); await run(3); assert.equal(await shown("kitBar"), false); await alt(7); await run(1); await run(2.5); const got = []; for (let i = 0; i < 4; i++) { got.push(await page.eval("$('kitBar').querySelector('b').textContent")); await run(4); } assert.equal(new Set(got).size, 4, got.join()); assert.ok(got.every((t) => /^BAR [1-4] \/ 4$/.test(t)), got.join());
});

test("an impulse by hand lights the crowns in a story, the one of the bass does not", async () => {
  await fresh(); await alt(9); await run(3); const light = () => run(.2, "canopyNumbersOf()").then((l) => l.at(-1)); await page.eval("window.canopyNumbersOf=()=>{const a=new Float32Array(PALM_NUMBERS);voiceNumbers(a,canopyNow,boundOf(mapData),1);return a[PALM_EAR+7]};0");
  assert.equal(await light(), 0); await page.eval("drop=1;0"); assert.equal(await light(), 0); await page.press("KeyD"); assert.ok(await light() > .8); await run(3); assert.equal(await light(), 0);
});

test("a surprise is marked WOW and says what comes back; the cue is kept, Go plays it once, and a pad takes over directly", async () => {
  await fresh(); await page.eval("canopy.set='rave';canopy.bars=128;canopy.auto=true;kitPlay(6);0"); await run(20); await page.eval("kitAsk(12);0"); const time = await page.eval("canopyNow.fx.age"); await surprise(31); await run(3);
  assert.deepEqual([await text("kitLiveTag"), await text("kitLiveName"), await text("kitBackName"), await text("kitNextTag"), await text("kitNextName")], ["WOW", "Collective Consciousness", "Deep Tide", "CUED", "Shockwave"]); assert.ok(await shown("kitBackTo")); assert.match(await text("kitWow"), /bar 1 \/ 4/);
  assert.deepEqual(await page.eval("[kitPads.findIndex(b=>b.dataset.state==='wow'||/WOW/.test(b.querySelector('.cue').textContent)),kitPads.findIndex(b=>/BACK TO/.test(b.querySelector('.cue').textContent))]"), [35, 6]); assert.equal(await page.eval("$('kitTabTales').classList.contains('lit')"), true);
  await run(16); assert.equal(await page.eval("canopyNow.wow.id"), -1); assert.deepEqual([await live(), await page.eval("canopyNow.fx.to"), await page.eval("kitCue")], ["Deep Tide", 2, 12]); assert.ok(Math.abs(await page.eval("canopyNow.fx.age") - time - 19) < .3, "its bars were counted on");
  await surprise(25); await run(4); await page.press("Enter"); await run(2.2); assert.deepEqual([await live(), await page.eval("canopyNow.fx.to"), await page.eval("canopyNow.wow.id"), await page.eval("kitCue")], ["Shockwave", 8, -1, -1]);
  await page.eval("kitAsk(9);0"); await surprise(25); await run(4); await page.eval("kitPads[14].click();0"); const l = await run(3, "canopyNow.fx.to"); assert.ok(l.every((n) => n === 10), "not by way of what was there before"); assert.equal(await page.eval("kitCue"), 9, "the cue is still there");
  await surprise(25); await run(4); await page.eval("$('kitWow').click();0"); await run(1); assert.deepEqual([await page.eval("canopyNow.fx.to"), await page.eval("canopyNow.wow.on")], [10, true], "a click goes back early"); await page.eval("$('kitWow').click();0"); assert.equal(await text("kitWow"), "WOW off");
});

test("WOW is off in every project that is opened and is in no file, and says what it waits for", async () => {
  await fresh(); await run(1); const file = await page.eval("JSON.stringify(snapshot())"); assert.equal(await text("kitWow"), "WOW off"); await page.eval("$('kitWow').click();canopy.auto=false;0"); await run(1); assert.equal(await text("kitWow"), "WOW waits: Auto off");
  assert.equal(await page.eval("JSON.stringify(snapshot())"), file); await page.eval("canopy.auto=true;0"); await run(1); assert.equal(await text("kitWow"), "WOW waits: no audio");
  await surprise(31); await run(2); await page.eval("$('nyeTry').click();0"); await run(1.5); assert.deepEqual(await page.eval("[canopyNow.wow.id,canopyNow.fx.to>=24]"), [-1, false], "the New Year goes first"); assert.equal(await text("kitWow"), "WOW waits: New Year"); await page.eval("$('nyeTry').click();0");
  await surprise(31); await run(2); await page.eval("if(!black)$('black').click();0"); await run(1); assert.equal(await page.eval("black"), true); await page.eval("$('black').click();0"); await fresh(); await run(1); assert.equal(await text("kitWow"), "WOW off");
});

test("a story that is saved comes back, every field an older version knows holds what it knows, and a wrong one is refused", async () => {
  await fresh(); await alt(8); await page.eval("canopy.set='tales';0"); await run(2); const show = JSON.parse(await page.eval("JSON.stringify(snapshot().show.canopy)")); assert.deepEqual([show.effect, show.tale, show.set, show.tales], [0, 31, "story", true]);
  const file = await page.eval("JSON.stringify(snapshot())"); await fresh(); await page.eval(`showProject(upgradeProject(${file}),null,false);0`); await page.until("air.map&&mapData?.grove&&!working&&!jobs.draft"); await run(1); assert.deepEqual([await live(), await page.eval("canopy.set")], ["Collective Consciousness", "tales"]);
  for (const bad of ["{tale:23}", "{tale:34}", "{tales:1}", "{steps:[{effect:0,look:'auto',bars:2,solo:null,focus:false,cast:null,tale:32}]}"]) assert.equal(await page.eval(`(()=>{const p=JSON.parse(${JSON.stringify(file)});Object.assign(p.show.canopy,${bad});try{upgradeProject(p);return 'taken'}catch{return 'refused'}})()`), "refused", bad);
});

for (const [w, h] of [[1440, 900], [1280, 800]]) test(`Stories, WOW and Sequence fit on a screen of ${w} by ${h}`, async () => {
  await fresh(); await page.width(w, h); await page.eval("kitTabs('tales');canopy.cast='off';canopy.auto=true;kitPlay(6);kitAsk(35);0"); await run(3); await surprise(31); await run(3);
  const cut = () => page.eval(`(()=>{const o=[];for(const e of document.querySelectorAll('#kitHeader *,#kitPanel *,#kitCue *,#kitBank *,#kitSeqPads *')){if(!e.getClientRects().length||['CANVAS','I','INPUT','OPTION','SELECT','path','circle','svg'].includes(e.tagName))continue;const r=e.getBoundingClientRect();if(r.right>innerWidth+.5||r.bottom>innerHeight+.5||r.left<0||r.top<0||e.scrollWidth>e.clientWidth+1&&e.clientWidth&&!e.children.length&&getComputedStyle(e).textOverflow!=='ellipsis')o.push([e.id||e.className||e.tagName,e.textContent.slice(0,24),e.scrollWidth,e.clientWidth].join('|'))}return o})()`);
  assert.deepEqual(await cut(), []); const pads = await page.eval("kitPads.slice(28).map(b=>{const r=b.getBoundingClientRect();return [Math.round(r.left),Math.round(r.top)]})"); assert.deepEqual([new Set(pads.map((q) => q[0])).size, new Set(pads.map((q) => q[1])).size], [5, 2]); assert.deepEqual(await page.eval("[$('kitPads').getClientRects().length,document.documentElement.scrollHeight<=innerHeight,document.documentElement.scrollWidth<=innerWidth]"), [0, true, true]);
  for (const id of ["kitWow", "kitGo", "cnAuto", "kitTabPalm", "kitTabTales", "kitTabBack"]) assert.ok(await page.eval(`(()=>{const e=$('${id}'),r=e.getBoundingClientRect(),t=document.elementFromPoint(r.left+r.width/2,r.top+r.height/2);return e.contains(t)})()`), id);
  await page.eval("openSequence();0"); await run(1); await page.until("parseInt(getComputedStyle(document.documentElement).getPropertyValue('--top'))===$('top').offsetHeight"); assert.deepEqual(await cut(), []); assert.equal(await page.eval("document.documentElement.scrollHeight<=innerHeight"), true); await page.width(1360);
});
