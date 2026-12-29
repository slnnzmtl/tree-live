// The small pictures of the console: the stills on the pads, the next look and what Blackout hides. These pages draw,
// in software, so each takes a while; apart from live.test.mjs they do not hold up its other tests.
import assert from "node:assert/strict";
import test from "node:test";
import { buildPage, openPage } from "./tools.mjs";

const dir = buildPage();
/** Wait for small pictures of a page that draws. Each takes a few frames of the output, which nobody looks at then, so those are tiny meanwhile. */
const tiny = async (p, wait) => {
  const output = (w, h) => p.eval(`gpu.width=${w};gpu.height=${h};gl.viewport(0,0,${w},${h});gl.uniform2f(sizeAt,${w},${h});0`);
  await output(16, 9);
  await wait();
  // What was drawn for the console left the output its own size.
  assert.deepEqual(await p.eval("[...gl.getParameter(gl.VIEWPORT)]"), [0, 0, 16, 9]);
  assert.deepEqual(await p.eval("[...gl.getUniform(program,sizeAt)]"), [16, 9]);
  await output(160, 90);
};

test("every pad gets a still of its scene or background on this tree, and the output's picture is not touched", async () => {
  const p = await openPage({ small: true, dir });
  try {
    await tiny(p, () => p.until("stillNo===41&&!stillWait"));
    const sums = "stillPads.map(c=>c.getImageData(0,0,192,108).data.reduce((s,v,i)=>i%4===3?s:s+v,0))";
    const before = await p.eval(sums);
    assert.ok(before.every((s) => s > 20000), "no still is black: " + before);
    assert.equal(new Set(before).size, 41);
    assert.deepEqual(await p.eval("[gl.getParameter(gl.FRAMEBUFFER_BINDING),[...gl.getParameter(gl.VIEWPORT)],gl.getError()]"), [null, [0, 0, 160, 90], 0]);
    // One frame with a still and one without leave the same picture on the output.
    const pictures = await p.eval(`(()=>{const shot=()=>{const a=new Uint8Array(160*90*4);gl.readPixels(0,0,160,90,gl.RGBA,gl.UNSIGNED_BYTE,a);return a.reduce((s,v)=>(s*31+v)%1e9,7)},was=paused;paused=true;const real=stills,at=performance.now();
      frame(at);const one=shot();stillNo=3;stillAt=0;stillWait=null;frame(at);const two=shot();paused=was;return [one,two,stillNo]})()`);
    assert.equal(pictures[0], pictures[1]);
    assert.equal(pictures[2], 4);
    // Another map: the stills are made again.
    await p.eval("m.groups.splice(5);sync();showDraft();applyMap();0");
    await tiny(p, () => p.until("mapData===air.map&&!hasDraft()&&stillMap===mapData&&stillNo===41&&!stillWait"));
    const after = await p.eval(sums);
    assert.ok(after.every((s, i) => s !== before[i]));
    assert.deepEqual(p.errors, []);
  } finally { p.close(); }
});

test("the pictures of the next look and of Blackout are what the output will show, and never reach it", async () => {
  const p = await openPage({ small: true, dir });
  try {
    // The pads' stills are not what is tested here.
    await p.eval("{const real=stills;stills=n=>{stillNo=41;real(n)}}keepLook({fold:false,at:'br'});if(!paused)$('pause').click();back.on=true;Object.assign(back.auto,{seq:true,link:'scene'});setLanes(true,false);select(3);displayAuto();backShow();0");
    const ready = (k) => tiny(p, () => p.until(`looks.${k}.key&&looks.${k}.pair===JSON.stringify(${k === "next" ? "nextPair" : "darkPair"}())&&looks.${k}.key===lookFrame(${k === "next" ? "nextPair" : "darkPair"}()).join()&&!stillWait`));
    const sum = (k) => p.eval(`looks.${k}.ctx.getImageData(0,0,384,216).data.reduce((s,v,i)=>i%4===3?s:s+v,0)`);
    await ready("next");
    const first = await sum("next");
    assert.ok(first > 200000, "the next look is dark: " + first);
    // The numbers that make the look are those the output gets once the change is through, with no Motion and no sound.
    const same = await p.eval(`(()=>{// What is sent: the pads' stills are packed in the same frame.
      const now=()=>{let v;const real=sendFrame;sendFrame=x=>{v=x};frame(performance.now());sendFrame=real;return v};
      setControl('gain',120);setControl('hue',41);back.sets[back.auto.pairs[4]][0]=77;back.sets[back.auto.pairs[4]][2]=-20;setLanes(true,false);
      const look=lookFrame(nextPair());select(4);fade=0;backFade=0;backPairHue=backPairShift();treeLevel=orbLevel=backLevel=1;modGain=backModGain=1;modHue=backModHue=0;const out=now();
      return ['knobs.gain','knobs.hue','show.scene','show.master','backA.id','backA.gain','backA.hue','backB.scale','backB.gap','backB.follow','backC.r','backC.g','backC.b','backC.vignette','backD.shade','parts.tree','parts.circles','clk.reach'].map(n=>[n,look[FRAME[n]],out[FRAME[n]]]).filter(([,a,b])=>!(Math.abs(a-b)<1e-6))})()`);
    assert.deepEqual(same, []);
    // A slider of the background shows in it.
    await ready("next");
    const second = await sum("next");
    await p.eval("back.sets[nextPair().back][0]=5;0");
    await ready("next");
    assert.ok(await sum("next") < second, "the brightness of the background");
    // Drawing a look leaves the output's picture as it was, and Blackout stays black while the console shows a picture.
    const shots = await p.eval(`(()=>{const shot=()=>{const a=new Uint8Array(160*90*4);gl.readPixels(0,0,160,90,gl.RGBA,gl.UNSIGNED_BYTE,a);return a.reduce((s,v)=>(s*31+v)%1e9,7)},at=performance.now()+1000;
      lookAt=1e12;stillWait=null;frame(at);const one=shot();lookAt=0;looks.next.key='';frame(at);const drew=!!stillWait?.due,two=shot();lookAt=0;return [one===two,drew,[...gl.getParameter(gl.VIEWPORT)],gl.getError()]})()`);
    assert.deepEqual(shots, [true, true, [0, 0, 160, 90], 0]);
    await p.eval("$('black').click()");
    await ready("dark");
    assert.ok(await sum("dark") > 200000, "what comes back is dark");
    assert.equal(await p.eval("(()=>{frame(performance.now());const a=new Uint8Array(160*90*4);gl.readPixels(0,0,160,90,gl.RGBA,gl.UNSIGNED_BYTE,a);return a.reduce((s,v,i)=>i%4===3?s:s+v,0)})()"), 0);
    assert.deepEqual(p.errors, []);
  } finally { p.close(); }
});
