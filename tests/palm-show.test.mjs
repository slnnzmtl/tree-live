// The palm show in Live, what the Mac app gets of it, and the gate: outside of what the map allows there is no light, whatever is on.
import assert from "node:assert/strict";
import test, { after } from "node:test";
import { GROVE, groveMask, groveTable } from "./grove.mjs";
import { draw, groveAtlas, openPage, received } from "./tools.mjs";
import { measure, music } from "./sound.mjs";
import { engine } from "./replay.mjs";

let page;
after(() => page?.close());
async function fresh(more = "{}") {
  page ??= await openPage({ still: true, native: true });
  await page.eval(`requestAnimationFrame=()=>0;showProject(upgradeProject({...${GROVE},...${more}}),null,false);0`);
  await page.until("air.map&&!working&&!jobs.draft");
}
/** Steps the page by so many beats at 120 BPM, 60 frames a second, and lets a test look at every frame. */
const run = (beats, look = "0") => page.eval(`(()=>{const out=[];let t=last||1000;$('tempo').value=120;for(let i=0;i<${beats}*30;i++){t+=1000/60;frame(t);out.push(${look})}return out})()`);

test("a palm project opens with its show at hand and nothing turned on", async () => {
  await fresh();
  assert.deepEqual(await page.eval("[$('palmBar').hidden,palmOn,palmLevel,syphon,hasDraft(),outMode]"), [false, false, 0, false, false, "program"]);
  assert.equal(await page.eval("'grove' in snapshot().show"), false, "nothing new in the file");
  assert.match(await page.eval("setEditing(true);setStep(3);draw();$('stepHint').textContent"), /^Drag a part/, "Map speaks of palms, not of branches");
  await page.eval("setEditing(false);0");
  await page.eval("$('palmOnBtn').click();0");
  await run(3);
  assert.deepEqual(await page.eval("[palmLevel,snapshot().show.grove,hasDraft()]"), [1, { on: true, look: "auto" }, false]);
  await page.eval("$('palmPow').value=20;$('palmPow').oninput();0");
  assert.deepEqual(await page.eval("[palmPower,snapshot().player.intensity,hasDraft()]"), [20, 20, false], "the intensity is of the show, not of the map");
});

test("looks by hand hold, a cue waits for its 16 beats, and Auto goes on through all of them", async () => {
  await fresh();
  await page.eval("palmOn=true;$('palmL-canopy').click();0");
  assert.deepEqual([...new Set(await run(140, "palmLookNow()"))], ["Canopy"]);
  const beat = await page.eval("beat");
  await page.eval("$('palmL-helix').dispatchEvent(new MouseEvent('click',{altKey:true}));0");
  assert.equal(await page.eval("palmLook+palmCue"), "canopyhelix");
  const at = await run(17, "[beat,palmLook]"), first = at.find(([, l]) => l === "helix")[0];
  assert.ok(first > beat && first % 16 < .1, `${first}`);
  await page.eval("$('palmL-auto').click();0");
  assert.deepEqual(new Set(await run(150, "palmLookNow()")), new Set(["Sap", "Double helix", "Canopy", "Rest"]));
  await page.eval("$('palmHoldBtn').click();0");
  const held = await run(140, "palmLookNow()");
  assert.equal(new Set(held).size, 1);
  // Held, the light still moves.
  const fronts = await run(4, "[...palmNumbers(mapData,mapData.table,0,[0,0,0,1]).slice(48,52)][1]");
  assert.ok(new Set(fronts.map((v) => v.toFixed(3))).size > 50);
});

test("Manual, Motion and Auto of the console speak for the palms too, and Palms alone brings back what it took", async () => {
  await fresh();
  await page.eval("palmOn=true;$('run-auto').click();0");
  assert.deepEqual(await page.eval("[palmsRun(),runShown]"), [true, "auto"]);
  await page.eval("$('run-motion').click();0");
  assert.deepEqual(await page.eval("[palmsRun(),palmOn,runShown]"), [false, true, "motion"]);
  await page.eval("$('palmL-auto').click();showRun();0");
  assert.equal(await page.eval("runShown"), "custom");
  await page.eval("back.on=false;parts.tree=true;parts.orbs=true;$('palmAlone').click();0");
  assert.deepEqual(await page.eval("[parts.tree,parts.orbs,back.on]"), [false, false, false]);
  // Blackout says what comes back, and that is the palm show and not nothing.
  const dark = () => page.eval("(()=>{showLook();return $('darkName').textContent+' '+$('darkBack').textContent})()");
  await page.eval("$('black').click();0");
  assert.equal((await dark()).trim(), "the palm show");
  assert.ok(await page.eval("(()=>{lookAt=0;const d=lookDue(1e9),n=palmNumbers(mapData,mapData.table,0,[0,0,0,1],1);return d.palm&&palmsUp()&&!outLevel(0)&&!palmNumbers(mapData,mapData.table,0,[0,0,0,1])[PALM_LEVEL]})()"), "it is in the small picture, and the output stays black");
  await page.eval("$('palmAlone').click();0");
  assert.match(await dark(), /^the palm show over /);
  await page.eval("palmOn=false;0");
  assert.doesNotMatch(await dark(), /palm/);
  await page.eval("palmOn=true;$('black').click();0");
  assert.deepEqual(await page.eval("[parts.tree,parts.orbs,back.on]"), [true, true, false]);
});

test("the show follows the music the console hears: ambient, groove, break, build and one return, and moves on evenly through every kick", async () => {
  await fresh();
  const M = engine(), m = M.newMusic(), piece = music([{ beats: 8, pad: .3 }, { beats: 64, kick: .9, hats: .3, bass: "rolling" }, { beats: 16, pad: .4 }, { beats: 16, pad: .3, build: .5 }, { beats: 48, kick: .9, hats: .3, bass: "rolling" }], { bpm: 120 });
  const heard = measure(piece).map((s) => { M.musicHear(m, s, 120); const f = M.musicTake(m, s.at); return { ...f, stateBeats: Math.min(1e6, f.stateBeats), gap: Math.min(1e6, f.gap) }; });
  const all = await page.eval(`(()=>{palmOn=true;palmLevel=1;const list=${JSON.stringify(heard)},out=[];demo=true;beat=0;for(const h of list){beat+=1/30;music=h;levels=[.4,.3,.4];palmFrame(1/30,1/60);
    const n=palmNumbers(mapData,mapData.table,0,[0,0,0,1]);out.push({at:beat,state:palmEar.state,release:palmEar.release,front:n[49],kick:n[101],sum:[0,1,2,3,4,5].reduce((s,i)=>s+n[i*4+3],0),wave:n[48],layers:director.layers.length,wind:n[1]})}demo=false;return out})()`);
  const order = all.map((a) => a.state).filter((s, i, l) => s !== l[i - 1]);
  assert.equal(order.join(" ").match(/return/g)?.length, 1, order.join(" "));
  assert.match(order.join(" "), /^ambient( break| build)* groove.*(break|build).*return groove$/);
  const back = all.find((a) => a.state === "return").at;
  assert.ok(back > 103.9 && back < 107, `the kick came back at 104, the wave at ${back}`);
  // One wave: it starts once and only falls from there.
  const waves = all.filter((a, i) => i && a.wave > all[i - 1].wave + .2);
  assert.equal(waves.length, 1);
  // Movement: the front of a trunk goes up evenly and starts anew every 8 beats, never because of a kick. The palms as a whole never jump.
  const starts = all.filter((a, i) => i && a.front < all[i - 1].front - .01).map((a) => a.at);
  starts.slice(1).forEach((b, i) => assert.ok(b - starts[i] > 5 && Math.abs(b - starts[i]) < 11, `${starts[i]} ${b}`));
  all.slice(1).forEach((a, i) => assert.ok(Math.abs(a.sum - all[i].sum) < .3, `the light jumps at beat ${a.at}: ${all[i].sum} to ${a.sum}`));
  assert.ok(all.filter((a, i) => i && a.kick > all[i - 1].kick + .3).length > 60, "each kick is seen");
  assert.ok(all.filter((a) => a.at > 76 && a.at < 100).every((a) => a.kick < .3), "and none is made up in a break");
  // The input goes: the clock leads again, and nothing starts over.
  const lost = await page.eval("(()=>{const a=palmNumbers(mapData,mapData.table,0,[0,0,0,1]);demo=false;const out=[];for(let i=0;i<120;i++){beat+=1/30;palmFrame(1/30,1/60);const n=palmNumbers(mapData,mapData.table,0,[0,0,0,1]);out.push([n[101],n[49]-a[49]])}return [palmMood,palmWords(),Math.max(...out.map(o=>o[0])),Math.abs(out[0][1])]})()");
  assert.deepEqual(lost.slice(0, 2), [null, "BPM"]);
  assert.ok(lost[2] > .8 && lost[3] < .05, `${lost}`);
});

/** What the page sends the Mac app for one frame, after some setting up. */
const sent = async (setup) => {
  const m = await page.eval(`(()=>{${setup};sending=false;sent.length=0;frame((last||1000)+16);const m=sent.findLast(m=>m.kind==='frame');return m&&{v:[...m.v],plates:m.plates,palms:m.palms,venue:m.venue}})()`);
  const f = new Float32Array(m.v), nums = (b) => { const d = Buffer.from(b, "base64"); return new Float32Array(d.buffer.slice(d.byteOffset, d.byteOffset + d.length)); };
  if (m.plates) f.list = nums(m.plates); if (m.palms) f.palms = nums(m.palms); f.venue = m.venue; return f;
};
const map = groveAtlas(groveMask(), groveTable());

test("no layer lights a pixel the map does not allow, in the picture and through Syphon, and the soft edge is there once", async () => {
  await fresh();
  await page.eval("$('syphon').click();0");
  await page.until("syphon&&sent.some(m=>m.kind==='atlas'&&m.permit)");
  const atlas = await page.eval("(()=>{const m=sent.findLast(m=>m.kind==='atlas');return [m.no,m.venue,venue,!!(m.look&&m.info)]})()");
  assert.equal(atlas[1], atlas[2]); assert.ok(atlas[3]);
  await page.eval(`mapReady(${atlas[0]});0`);
  const full = "$('master').value=100;$('vignette').value=0;$('gain').value=175;parts.tree=parts.orbs=true;treeLevel=orbLevel=1;fxs.strobe=false;", names = [], list = [];
  const add = async (name, setup) => { names.push(name); list.push(await sent(setup)); };
  await add("palms alone", full + "parts.tree=parts.orbs=back.on=false;treeLevel=orbLevel=backLevel=0;palmOn=true;palmLevel=1;palmPick('helix');director.layers=director.layers.slice(-1);director.layers[0].g=1;beat=133.2");
  for (const [n, look] of [["sap", "sap"], ["canopy", "canopy"], ["rest", "rest"]]) await add(n, `palmPick('${look}');director.layers=director.layers.slice(-1);director.layers[0].g=1`);
  await add("scene, circles, bright background", full + "back.on=true;backLevel=1;back.mode=4;select(5)");
  await add("change of scene and background", "select(11);back.mode=9");
  await add("strobe", "fxs.strobe=true;fxs.rate='4'");
  await add("impulse", "fxs.strobe=false;drop=1");
  for (const k of ["weaver", "mantis", "serpent", "skull"]) await add("attack of " + k, `cre.on=true;cre.kind='${k}';cre.wood=false;creLevel=1;creatureCharge(beastie);for(let i=0;i<20;i++)creatureFrame(1/30,true);creatureFire(beastie);for(let i=0;i<9;i++)creatureFrame(1/30,true)`);
  await page.eval("cre.on=false;creLevel=0;setEditing(true);setStep(3);0");
  await add("white mask", "setOut('white')"); const white = names.length - 1;
  await add("outline", "setOut('outline')");
  await add("dim mask", "setOut('align')"); const dim = names.length - 1;
  await add("dim mask of one palm", "palmSolo='wc'");
  await add("blackout", "setEditing(false);$('black').click()"); const black = names.length - 1;
  await page.eval("$('black').click();$('syphon').click();0");
  const W = 1920, H = 1080, { pictures } = draw(map, list, W), { permit } = map.grove;
  pictures.forEach((p, i) => {
    let leak = 0, open = 0, lit = 0;
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const n = 4 * ((H - 1 - y) * W + x), v = p[n] + p[n + 1] + p[n + 2]; if (v && !permit[y * W + x]) leak++; if (p[n + 3] !== 255) open++; if (v > 20) lit++; }
    assert.equal(leak, 0, `${names[i]}: ${leak} pixels outside`); assert.equal(open, 0, `${names[i]} is opaque everywhere`);
    assert.ok(i === black ? lit === 0 : lit > 1500, `${names[i]}: ${lit} lit pixels`);
  });
  let off = 0, soft = 0;
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const n = 4 * ((H - 1 - y) * W + x), a = permit[y * W + x]; if (Math.abs(pictures[white][n] - a) > 1 || Math.abs(pictures[dim][n] - .24 * a) > 1) off++; if (a > 0 && a < 255) soft++; }
  assert.equal(off, 0, "white is the map itself, with its edge once"); assert.ok(soft > 2000);
  // Another scene in a map without palms is not touched by the numbers of one that had them.
  const got = received(map, list);
  got.forEach(([, wrong, open, leak], i) => assert.ok(wrong < 200 && !open && !leak, `${names[i]}: ${wrong} pixels are not as drawn, ${open} let through what is under them, ${leak} outside`));
  assert.deepEqual(page.errors, []);
});

test("every wind lights less the more it blows, and never outside of the calm", () => {
  const [calm, breeze, wind] = ["calm", "breeze", "wind"].map((w) => groveAtlas(groveMask(), { ...groveTable(), wind: w }).grove);
  assert.ok(calm.total > breeze.total && breeze.total > wind.total && wind.total > 0, `${calm.total} ${breeze.total} ${wind.total}`);
  for (const g of [breeze, wind]) assert.equal(g.permit.reduce((n, v, i) => n + (v > calm.permit[i]), 0), 0);
  // The pole is dark in all of them, the trunk that is off too, and so is the sky between the crowns.
  for (const g of [calm, breeze, wind]) for (const [x, y] of [[1605, 600], [1900, 1000], [1000, 700]]) assert.equal(g.permit[Math.round((y - 640) * .9375 + 540) * 1920 + Math.round((x - 1024) * .9375 + 960)], 0, `${x} ${y}`);
});
