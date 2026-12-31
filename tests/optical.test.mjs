// The optical backgrounds, 12 to 17: a build of tree.glsl of their own, in the Mac app and in the page.
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import test, { after } from "node:test";
import { fixtures, frames, pack, unpack } from "./cases.mjs";
import { SOURCES, buildPage, draw, openPage } from "./tools.mjs";

const NAMES = ["Petal Vault", "Nautilus", "Spore Tide", "Solar Fold", "Quill", "Twin Eclipse"];
const dir = buildPage(), tree = fixtures["built-in"].map;
let page;
const open = async () => (page ??= await openPage({ still: true, keepMaps: true, dir }));
after(() => page?.close());

const one = unpack(Object.values(frames("built-in", [["one", {}]]))[0]);
/** Optical background i over the built-in tree. */
const optical = (i, over = {}) => pack({ ...one, "backA.id": 12 + i, "backA.gain": 0.8, "backA.time": 17.3, "backB.scale": 1, "backB.gap": 0, "fly.current": 15.1, "fly.currentOn": 1, "backB.react": 0, ...over });
/** Mean difference of two pictures, 0 to 255. */
const apart = (a, b) => { let s = 0; for (let i = 0; i < a.length; i += 4) s += Math.abs(a[i] - b[i]) + Math.abs(a[i + 1] - b[i + 1]) + Math.abs(a[i + 2] - b[i + 2]); return s / (a.length * 0.75); };
const mean = (a) => apart(a, Buffer.alloc(a.length));

test("the page and the Mac app draw the same optical background from the same frame", async () => {
  const W = 480, H = 270;
  const shown = [...NAMES.map((_, i) => optical(i)), optical(3, { "backA.id": 2, "backD.previous": 15, "backD.mix": 0.5 })], native = draw(tree, shown, W).pictures;
  const p = await openPage({ still: true, keepMaps: true, shaders: true, dir });
  try {
    // As in creatures.test.mjs: only these frames are drawn, through the instanced call.
    await p.eval(`requestAnimationFrame=()=>0;WebGL2RenderingContext.prototype.drawArrays=function(mode,from,n){this.drawArraysInstanced(mode,from,n,1)};gpu.width=${W};gpu.height=${H};gl.viewport(0,0,${W},${H});
      gl.bindTexture(gl.TEXTURE_2D,texture);fillTexture(field(${JSON.stringify(tree)}));0`);
    for (const [i, frame] of shown.entries()) {
      const web = Buffer.from(await p.eval(`(()=>{vf.set(${JSON.stringify([...frame])});drawShow(vf);
        const b=new Uint8Array(${W * H * 4});gl.readPixels(0,0,${W},${H},gl.RGBA,gl.UNSIGNED_BYTE,b);let s='';for(let i=0;i<b.length;i+=32768)s+=String.fromCharCode(...b.subarray(i,i+32768));return btoa(s)})()`), "base64");
      assert.ok(mean(web) > 5, "something was drawn");
      let far = 0;
      for (let n = 0; n < web.length; n += 4) if (Math.max(...[0, 1, 2].map((c) => Math.abs(web[n + c] - native[i][n + c]))) > 24) far++;
      assert.ok(far / (W * H) < 0.01 && apart(web, native[i]) < 1, `${NAMES[i] ?? "a change"}: ${((100 * far) / (W * H)).toFixed(2)}% of pixels differ by more than 24, ${apart(web, native[i]).toFixed(2)} on average`);
    }
    assert.deepEqual(p.errors, []);
  } finally { p.close(); }
});

test("each optical background moves by its clock and its flight, and answers bass, mids, hue, scale, angle and the scene's colour", () => {
  const ways = {
    clock: { "backA.time": 18.1 }, flight: { "fly.current": 15.5 }, hue: { "backA.hue": 0.3 }, scale: { "backB.scale": 1.5 }, angle: { "backD.angle": 0.1 },
    bass: { "backB.react": 1, "audio.bass": 0.9, "audio.mid": 0 }, mids: { "backB.react": 1, "audio.mid": 1 }, highs: { "backB.react": 1, "audio.high": 1 }, follow: { "backB.follow": 1, "backC.r": 0.1, "backC.g": 0.9, "backC.b": 0.2 },
  };
  // The beat at its end and no sound, so that only the thing in question differs.
  const quiet = { "clockData.beat": 0.999, "audio.bass": 0, "audio.mid": 0, "audio.high": 0 };
  const keys = Object.keys(ways), step = keys.length + 2;
  const { pictures } = draw(tree, NAMES.flatMap((_, i) => [optical(i, quiet), optical(i, { ...quiet, "backB.react": 1 }), ...keys.map((k) => optical(i, { ...quiet, ...ways[k] }))]), 320);
  NAMES.forEach((name, i) => keys.forEach((k, n) => {
    // Quill is black and white: there is no colour to turn.
    if (name === "Quill" && k === "hue") return;
    // The two of plain lines have nothing for the highs.
    if (i > 3 && k === "highs") return;
    const from = pictures[i * step + (["bass", "mids", "highs"].includes(k) ? 1 : 0)], d = apart(from, pictures[i * step + 2 + n]);
    assert.ok(d > 0.8, `${name}, ${k}: ${d.toFixed(2)}`);
  }));
});

test("an optical background keeps clear of the wood, the gap and the cutouts, and is black at blackout", () => {
  const cut = structuredClone(tree);
  cut.groups.push({ g: 2, n: "Cutout", cut: true, poly: true, p: [[100, 1000], [600, 1000], [600, 1240], [100, 1240]] });
  const dark = { "parts.tree": 0, "parts.circles": 0 }, W = 640, H = 360;
  const [open_, closed] = [tree, cut].map((m) => draw(m, NAMES.map((_, i) => optical(i, dark)), W).pictures);
  const [gapped, black] = [{ ...dark, "backB.gap": 80 }, { "show.master": 0 }].map((o) => draw(tree, NAMES.map((_, i) => optical(i, o)), W).pictures);
  const at = (b, x, y) => { const n = ((H - 1 - y) * W + x) * 4; return b[n] + b[n + 1] + b[n + 2]; };
  NAMES.forEach((name, i) => {
    assert.equal(at(open_[i], 312, 215), 0, `${name} is drawn on the trunk`);
    // The cutout covers about (59…356, 292…517) of 1920 x 1080 times a third.
    let lit = 0, left = 0; for (let y = 300; y < 355; y += 5) for (let x = 40; x < 160; x += 5) { lit += at(open_[i], x, y); left += at(closed[i], x, y); }
    assert.ok(lit > 2000 && left === 0, `${name} in the cutout: ${left} of ${lit}`);
    assert.ok(mean(gapped[i]) < mean(open_[i]) * 0.97, `${name} leaves a gap`);
    assert.equal(mean(black[i]), 0, name);
  });
});

test("the optical backgrounds play as the others do: pads, keys, cue, All and the sliders they keep", async () => {
  const p = await open();
  await p.eval("applyBack({...backConfig(),on:true,mode:9,auto:{...backAuto0(),seq:true}});0");
  await p.press("BracketRight"); await p.press("BracketRight");
  assert.deepEqual(await p.eval("[back.on,back.mode,$('backNowName').textContent]"), [true, 11, "Petal Vault"]);
  // All: every one in its order, round to the first.
  assert.deepEqual(await p.eval("(()=>{const l=[];for(let i=0;i<7;i++){const n=backNext(true);l.push(n);backSelect(n)}return l})()"), [12, 13, 14, 15, 16, 0, 1]);
  await p.eval("backPads[15].click()");
  assert.deepEqual(await p.eval("[back.mode,+$('backGain').value,+$('backSpeed').value,+$('backFly').value]"), [15, 24, 48, 65]);
  await p.eval("$('backGain').value=70;$('backGain').oninput();backPads[1].click();backPads[15].click()");
  assert.equal(await p.eval("+$('backGain').value"), 70);
  // “Go” is enabled by the first frame after the background came on: wait for that, or a quick run clicks a disabled button.
  await p.until("!$('goBack').disabled");
  await p.eval("backPads[13].dispatchEvent(new MouseEvent('click',{altKey:true}));$('goBack').click()");
  assert.equal(await p.eval("back.mode"), 13);
  assert.deepEqual(await p.eval("(()=>{const o=snapshot();return [o.version,o.show.background.mode,o.show.background.sets.length,o.show.background.sets[15].gain]})()"), [3, 13, 17, 70]);
  await p.eval("seqEdit(d=>{d.link='queue';d.order='all'},'back');openSequence('back');0");
  assert.deepEqual(await p.eval("[document.querySelector('[data-layer=back]').textContent,$('sqBank').children.length,$('sqBackSay').textContent.slice(0,6)]"), ["Backgrounds · 17", 17, "all 17"]);
  assert.deepEqual(p.errors, []);
});

test("the shader of the optical backgrounds has names of its own", () => {
  const own = [...fs.readFileSync(path.join(SOURCES, "optical.glsl"), "utf8").matchAll(/^(?:const )?(?:float|vec2|vec3|mat2) (\w+)[(=]/gm)].map((m) => m[1]);
  assert.ok(own.length > 15 && own.every((n) => n.startsWith("psy")), own.join());
});
