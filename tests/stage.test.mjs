// “Stage response”: how the tree and the background answer the music and the creature together. Sources/stage.js.
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { SOURCES, openPage } from "./tools.mjs";

const pure = fs.readFileSync(path.join(SOURCES, "stage.js"), "utf8").split("// The page's side.")[0];
const X = new Function(pure + ";return {newStage,stageStep}")();
const quiet = { breakStart: false, dropCandidate: false, dropConfirmed: false, falseDrop: false };
const music = (o = {}) => ({ state: "groove", stateBeats: 40, tension: 0, kickEnvelope: 0, events: quiet, ...o });
/** Runs it for so many seconds. */
const run = (s, seconds, o, fps = 60) => { for (let i = 0; i < Math.round(seconds * fps); i++) X.stageStep(s, { music: music(), amount: 1, act: 0, dt: 1 / fps, ...o }); return s; };
const near = (a, b, d, what) => assert.ok(Math.abs(a - b) <= d, `${what ?? ""} ${a} is not ${b}`);
const still = { tree: { gain: 1, pace: 1 }, back: { gain: 1, speed: 1, scale: 1 } }, of = (s) => ({ tree: s.tree, back: s.back });

test("at 0% nothing changes, whatever the music and the creature do", () => {
  const s = X.newStage(); run(s, 2, { amount: 0, act: 1, music: music({ state: "break", tension: 1, kickEnvelope: 1, events: { ...quiet, dropCandidate: true } }) });
  assert.deepEqual(of(s), still); assert.equal(s.strike, false); assert.deepEqual(of(run(X.newStage(), 2)), still, "nor at 100% while nothing happens");
});

test("each event of the music moves the tree and the background, each in its own way, and passes", () => {
  const s = X.newStage();
  run(s, .1, { music: music({ kickEnvelope: 1 }) }); near(s.tree.gain, 1.22, .001, "a kick lights the tree"); near(s.back.gain, .8, .001, "and darkens the background"); assert.equal(s.back.scale, 1);
  run(s, .1); assert.deepEqual(of(s), still);
  // A break sinks over 8 beats.
  run(s, 2, { music: music({ state: "break", stateBeats: 2 }) }); const early = { ...s.back }; run(s, 3, { music: music({ state: "break", stateBeats: 8 }) });
  assert.ok(early.speed > s.back.speed + .2 && early.speed < 1); near(s.back.speed, .45, .01); near(s.back.gain, .65, .01); near(s.tree.pace, .5, .01); assert.equal(s.tree.gain, 1);
  run(s, 3, { music: music({ state: "break", stateBeats: 12, tension: 1 }) }); near(s.tree.gain, 1.35, .01, "tension lights the tree"); near(s.back.scale, .86, .01, "and draws the background together");
  // The first kick after it.
  X.stageStep(s, { music: music({ state: "break", stateBeats: 16, tension: 1, events: { ...quiet, dropCandidate: true } }), amount: 1, act: 0, dt: 1 / 60 }); assert.equal(s.strike, true); let top = 0, last = s.back.scale, jump = 0;
  for (let i = 0; i < 30; i++) { run(s, 1 / 60); assert.equal(s.strike, false); top = Math.max(top, s.back.scale); jump = Math.max(jump, Math.abs(s.back.scale - last)); last = s.back.scale; }
  assert.ok(top > 1.15, `it is thrown outward ${top}`); assert.ok(jump < .12, `but does not jump ${jump}`); run(s, 4); assert.deepEqual(of(s), still);
});

test("the act of the creature darkens the background by 40 to 60% and leaves the tree, also without music", () => {
  for (const m of [music(), null]) { const s = run(X.newStage(), 1, { music: m, act: 1 }); near(s.back.gain, .4, .01); assert.deepEqual(s.tree, still.tree); near(run(s, .1, { act: 1 }).back.speed, 1, 0); run(s, 3, { music: m }); assert.deepEqual(of(s), still); }
});

test("a layer that does not react to sound keeps out of it, half the slider is half the way, and frames do not matter", () => {
  const loud = { music: music({ state: "break", tension: 1, kickEnvelope: 1 }) };
  assert.deepEqual(run(X.newStage(), 2, { ...loud, tree: false }).tree, still.tree); assert.deepEqual(run(X.newStage(), 2, { ...loud, back: false }).back, still.back);
  // The dark behind a creature that acts is no answer to sound, so the switch of the background does not take it away.
  const acting = run(X.newStage(), 1, { ...loud, act: 1, back: false }); near(acting.back.gain, .4, .01); assert.deepEqual([acting.back.speed, acting.back.scale], [1, 1]);
  const first = { music: music({ state: "break", events: { ...quiet, dropCandidate: true } }) }; assert.equal(run(X.newStage(), 1 / 60, { ...first, tree: false }).strike, false, "no impulse either"); assert.equal(run(X.newStage(), 1 / 60, { ...first, back: false }).strike, true);
  near(run(X.newStage(), 6, { amount: .5, music: music({ state: "break" }) }).tree.pace, .75, .01);
  const a = run(X.newStage(), .5, loud, 30), b = run(X.newStage(), .5, loud, 60); for (const k of ["gain", "speed", "scale"]) near(a.back[k], b.back[k], .005, k);
});

test("on the page it reaches the frame, is saved, and an older file opens without it", async () => {
  const p = await openPage({ still: true });
  try {
    // The stills on the pads pack frames too; only that of the show carries the creature.
    await p.eval("soundFrame=()=>{};safeFrame=()=>{};if(!back.on)$('backOn')?.click();back.on=true;window.at=performance.now();window.sent=null;{const was=packFrame;packFrame=v=>{if(v.creA)sent=v;return was(v)}};window.go=(n,o={})=>{for(let i=0;i<n;i++){music={...music,state:'groove',stateBeats:9,tension:0,kickEnvelope:0,events:{},...o};at+=1000/60;frame(at)}return {tree:sent.knobs.gain,back:sent.backA.gain,scale:sent.backB.scale,drop:sent.clockData.drop}};demo=true;demoLevels=null;tSeq=tMod=false;back.auto.seq=back.auto.mod=false;fade=backFade=0;go(240);0");
    const rest = await p.eval("go(1)"), kick = await p.eval("go(3,{kickEnvelope:1})"); near(kick.tree, rest.tree, 1e-9, "at 0% a kick does nothing");
    await p.eval("setStage(100);0"); const hit = await p.eval("go(3,{kickEnvelope:1})"); near(hit.tree / rest.tree, 1.22, .02); near(hit.back / rest.back, .8, .03);
    const dark = await p.eval("go(600,{state:'break'})"); near(dark.back / rest.back, .65, .03); assert.equal(dark.drop, 0);
    const drop = await p.eval("go(1,{events:{dropCandidate:true}})"); assert.ok(drop.drop > .9); await p.eval("go(200);0");
    await p.eval("creSet({on:true});go(60);creatureCharge(beastie);go(200);0"); const act = await p.eval("go(1)"); assert.ok(act.back / rest.back < .6 && act.back / rest.back > .35, String(act.back / rest.back)); near(act.tree, rest.tree, .02);
    // Saved with the project and the settings, and only when it is used.
    assert.equal(await p.eval("snapshot().show.stage"), 100); assert.equal(await p.eval("config().stage"), 100); assert.equal(await p.eval("projectProblem(snapshot())"), "");
    assert.match(await p.eval("{const p=snapshot();p.show.stage=101;projectProblem(p)}"), /show\.stage/);
    await p.eval("{const o=config();setStage(0);applyConfig(o);}0"); assert.equal(await p.eval("$('stageRespO').textContent"), "100%");
    await p.eval("{const o=config();delete o.stage;applyConfig(o);}0"); assert.equal(await p.eval("num('stageResp')"), 0); assert.equal(await p.eval("'stage' in snapshot().show||'stage' in config()"), false);
    assert.deepEqual(p.errors ?? [], []);
  } finally { p.close(); }
});
