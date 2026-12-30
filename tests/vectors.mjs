// What live.js puts into a frame, in states where no clock or sound decides.
// Every number that can be set gets its own value, so two that change places show.
import assert from "node:assert/strict";
import path from "node:path";
import { layout, unpack } from "./cases.mjs";
import { ROOT, openPage } from "./tools.mjs";

export const FILE = path.join(ROOT, "tests/baseline/frame-vectors.json");

const states = {
  start: "",
  // Between two scenes and two backgrounds, everything on.
  busy: `
    set({gain:137,hue:40,pulse:64,vignette:35});scene=6;previous=3;duration=8;fade=2;
    levels=[.61,.42,.23];tmBase=1000;tm=1012.5;tmOldOff=4000;beat=4096*2+17.05;drift=5.37;drop=.45;modGain=.9;modHue=12;
    back.on=true;back.follow=true;back.mode=3;backPrev=1;backDur=4;backFade=1;backLevel=.8;backTime=333.25;backBase=300;backOldOff=2000;
    back.sets[3]=[45,100,25,120,80,30,15,0,60];back.sets[1]=[60,100,-35,90,55,44,-20,0,0];
    backModGain=1.1;backModHue=7;backPairHue=-9;backTurn[3]=.21;backTurn[1]=.34;backFlown[3]=12.5;backFlown[1]=8.25;
    fxs={...fxs,entry:'grow',strobe:true,rate:'2',duty:25,dark:70,color:'tint',layer:'tb'};orbs.move=50;orbs.shade=35;
    parts={tree:true,orbs:true};treeLevel=.75;orbLevel=.55`,
  // Storm, the strobe on the circles and dark, wood off, sound reaction off.
  storm: `
    scene=23;previous=23;beat=5.4;tm=20;back.on=true;back.mode=10;backPrev=10;backLevel=1;backTime=1.3;back.snd=false;tSnd=false;
    fxs={...fxs,entry:'flash',strobe:true,rate:'1',duty:20,dark:100,color:'white',layer:'o'};parts={tree:false,orbs:true};treeLevel=0;orbLevel=1`,
  blackout: "black=true",
  "white mask": "outMode='white';draftOut=true",
};

// Runs before each state: the page as it starts, with every clock and level at 0.
const reset = `
  paused=true;black=false;outMode='program';draftOut=false;scene=previous=0;fade=duration=0;tm=tmBase=tmOldOff=beat=drift=drop=0;levels=[0,0,0];modGain=1;modHue=0;tSnd=true;
  back=JSON.parse(START.back);fxs=JSON.parse(START.fxs);orbs=JSON.parse(START.orbs);parts=JSON.parse(START.parts);for(const k in START.controls)setControl(k,START.controls[k]);
  backPrev=0;backFade=backDur=backLevel=backTime=backBase=backOldOff=backModHue=backPairHue=0;backModGain=1;backTurn.fill(0);backFlown.fill(0);
  strobeHold=false;treeLevel=orbLevel=1`;

/** { state: { "knobs.gain": 1.37, … } } from the page posing as the Mac app. */
export async function capture() {
  const out = {}, page = await openPage({ native: true, still: true });
  try {
    await page.eval("$('syphon').click()");
    await page.until("syphon&&!working&&!jobs.air&&!jobs.draft&&orbs.six&&mapData");
    await page.eval(`window.START={back:JSON.stringify(back),fxs:JSON.stringify(fxs),orbs:JSON.stringify(orbs),parts:JSON.stringify(parts),
      controls:Object.fromEntries(['gain','hue','pulse','vignette'].map(k=>[k,$(k).value]))};0`);
    // The first frame packed is the output's; a still for a pad may follow it.
    // What frame() names, to be held against frame.json: a misspelt name would leave a 0.
    await page.eval("window.given=null;const pack=packFrame;packFrame=u=>(given??=u,pack(u));0");
    for (const [name, code] of Object.entries(states)) {
      // In one go, so that no other frame comes between.
      const [v, given] = await page.eval(`(()=>{const set=o=>{for(const k in o)setControl(k,o[k])};${reset};${code};
        sending=false;given=null;last=performance.now();frame(last);return [sent.at(-1).v,Object.fromEntries(Object.entries(given).map(([k,x])=>[k,Array.isArray(x)?x.length:Object.keys(x)]))]})()`);
      assert.deepEqual(given, Object.fromEntries(Object.entries(layout).map(([k, f]) => [k, typeof given[k] === "number" ? 4 : f])), "the names frame() gives to packFrame");
      // Seven digits: what a float32 keeps.
      out[name] = Object.fromEntries(Object.entries(unpack(v)).map(([k, x]) => [k, +(+x).toPrecision(7)]));
      if (v.length !== Object.keys(out[name]).length) throw new Error(`a frame of ${v.length} numbers`);
    }
    if (page.errors.length) throw new Error(page.errors.join("\n"));
  } finally { page.close(); }
  return out;
}
