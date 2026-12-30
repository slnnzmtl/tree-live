// The palm player: the light stays inside the approved palms, whatever is drawn, and the projector is black whenever something is not right.
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import test, { after } from "node:test";
import { ROOT, SOURCES, atlas, buildPage, openPage } from "./tools.mjs";

const W = 1920, H = 1080, N = W * H;
const P = new Function(["paths.js", "lists.js", "grove.js", "project.js"].map((f) => fs.readFileSync(path.join(SOURCES, f), "utf8")).join("\n") + ";return {grove,groveTable,playerFor,upgradeProject,projectProblem,newProject,windSway}")();
const palms = () => P.upgradeProject(JSON.parse(fs.readFileSync(path.join(ROOT, "Palms/Palms.treelive"), "utf8")));
const base = palms(), mask = base.mask, table = base.player;
/** Where the outlines alone, without lines and without a soft edge, are more than nothing. */
const outlines = (m) => { const { buf } = atlas({ ...m, groups: m.groups.filter((s) => s.g === 2 || s.poly), edge: [0, 0, 0] }), out = new Uint8Array(N); for (let i = 0; i < N; i++) out[i] = buf[4 * i] > 0 && buf[4 * i + 1] < 255 ? 1 : 0; return out; };
const calm = P.grove(mask, table, 0);

test("the light stays inside the outlines and off the cutouts and the four borders, in every wind", () => {
  const cut = structuredClone(mask); cut.groups.push({ n: "Hole", g: 2, cut: true, poly: true, p: [[560, 430], [700, 430], [700, 600], [560, 600]] });
  // A line across the whole sky must not light a single pixel of it.
  cut.groups.push({ n: "Stray", g: 1, poly: false, p: [[60, 1100, 20], [1000, 300, 20], [1990, 120, 20]] });
  const t = structuredClone(table); t.guides.push({ id: "stray", line: "Stray", palm: t.palms[0].id });
  const inside = outlines(cut); let before = Infinity;
  for (const [wind, sway] of Object.entries(P.windSway)) {
    const { permit, look, total } = P.grove(cut, t, sway); let out = 0, edge = 0, lost = 0, lit = 0;
    for (let i = 0; i < N; i++) if (permit[i]) { lit++; if (!inside[i]) out++; const x = i % W, y = (i / W) | 0; if (!x || !y || x === W - 1 || y === H - 1) edge++; if (!look[4 * i]) lost++; }
    assert.deepEqual([out, edge, lost], [0, 0, 0], wind); assert.equal(lit, total);
    // Swaying at the tips takes light away and never gives any.
    assert.ok(total < before && total > .3 * N, `${wind} ${total}`); before = total;
  }
});

test("a trunk keeps 4 px and a leaf 10 px from the edge, and the soft edge lies inside of that", () => {
  const inside = outlines(mask); let trunk = 0, leaf = 0;
  const near = (x, y, r) => { for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) if (dx * dx + dy * dy <= r * r) { const a = x + dx, b = y + dy; if (a < 0 || b < 0 || a >= W || b >= H || !inside[b * W + a]) return true; } return false; };
  for (let i = 7; i < N; i += 211) {
    if (!calm.permit[i]) continue;
    const part = table.surfaces[(calm.look[4 * i] >> 8) - 1], x = i % W, y = (i / W) | 0;
    if (part.kind === "trunk") { trunk++; assert.ok(!near(x, y, 3), `trunk at ${x}, ${y}`); } else { leaf++; assert.ok(!near(x, y, 9), `leaf at ${x}, ${y}`); }
  }
  assert.ok(trunk > 100 && leaf > 1000, [trunk, leaf].join());
  assert.ok(calm.permit.some((v) => v > 0 && v < 128) && calm.permit.some((v) => v === 255));
});

test("a part that is off, that is not in the mask, or whose name is there twice gets no light", () => {
  const at = table.surfaces.findIndex((s) => s.contour === "Front trunk left"), lit = (m, t) => P.grove(m, t, 0).lit[at];
  assert.ok(calm.lit[at] > 30000);
  const off = structuredClone(table); off.surfaces[at].on = false; assert.equal(lit(mask, off), 0);
  const gone = structuredClone(table); gone.surfaces[at].contour = "Nobody"; const g = P.grove(mask, gone, 0); assert.equal(g.lit[at], 0); assert.deepEqual(g.missing, [table.surfaces[at].id]);
  const twice = structuredClone(mask); twice.groups.push(structuredClone(twice.groups.find((s) => s.n === "Front trunk left"))); assert.equal(lit(twice, table), 0);
});

test("scale and shift are applied once", () => {
  const moved = P.grove({ ...mask, dx: mask.dx + 32, dy: mask.dy + 16 }, table, 0).permit; let same = 0, all = 0;
  for (let y = 40; y < H - 60; y += 3) for (let x = 40; x < W - 60; x += 3) { all++; if (Math.abs(calm.permit[y * W + x] - moved[(y + 16) * W + x + 32]) < 3) same++; }
  // Only where the edge of the picture cuts a palm does anything differ.
  assert.ok(same / all > .985, `${same} of ${all}`);
});

test("trunks run from the ground up, leaves from the crown out", () => {
  const at = (x, y) => { const i = 4 * (y * W + x); return { way: calm.look[i] & 255, along: calm.look[i + 1] / 65535 * 1.5 - .25, side: (calm.look[i + 2] - 32768) / 32 }; };
  assert.ok(at(296, 1000).along < .1 && at(290, 60).along > .9); assert.equal(at(296, 1000).way, at(290, 60).way);
  assert.ok(at(280, 600).side < -8 && at(312, 600).side > 8);
  // Along one rib of the middle crown: near the hub, half way, at the tip.
  const l = [[715, 290], [790, 165], [880, 97]].map(([x, y]) => at(x, y)); assert.equal(new Set(l.map((q) => q.way)).size, 1); assert.ok(l[0].along < l[1].along && l[1].along < l[2].along, JSON.stringify(l));
});

test("any contour name makes a table that can be saved", () => {
  const m = structuredClone(mask); m.groups.filter((s) => s.poly).slice(0, 3).forEach((s, i) => (s.n = [" · leaf", " · ", "Trunk"][i])); const p = structuredClone(base); p.mask = m; p.player = P.playerFor(m);
  assert.equal(P.projectProblem(p) || "", "");
});

test("a project keeps its palm player, and one without it has no such field", () => {
  assert.ok(!("player" in P.upgradeProject(P.newProject("A"))));
  assert.deepEqual(P.upgradeProject(structuredClone(base)).player, table); assert.equal(table.on, false, "the file waits for a person to turn it on");
  for (const [change, where] of [[(p) => (p.fit.leaf = 0), "player.fit.leaf"], [(p) => (p.surfaces[3].palm = "nope"), "player.surfaces[3].palm"], [(p) => (p.guides[1].id = p.guides[0].id), "player.guides"], [(p) => (p.wind = "storm"), "player.wind"]]) {
    const p = structuredClone(base); change(p.player); assert.ok(P.projectProblem(p).includes(where), P.projectProblem(p));
  }
});

// The page.
const dir = buildPage(); let page;
const open = async () => {
  if (page) return page;
  page = await openPage({ still: true, shaders: true, keepMaps: true, dir });
  // Nothing here takes longer than a few seconds.
  const until = page.until; page.until = (what) => until(what, 30_000);
  await stand(); await page.eval(`openText(${JSON.stringify(JSON.stringify(base))},'Palms.treelive').then(()=>0)`);
  await page.until("proj.player&&air.map&&mapData===air.map&&!working"); await page.eval("setPlayer(true);0"); await page.until("groveAir");
  return page;
};
// Frames are drawn only when a test asks for one. light() is the sum of what is lit where nothing may be, what is lit at all, and the brightest value.
const stand = () => page.eval(`window.drawn=frame;safeFrame=()=>{};WebGL2RenderingContext.prototype.drawArrays=function(mode,from,n){this.drawArraysInstanced(mode,from,n,1)};
  window.light=(permit=groveAir?.permit)=>{drawn(performance.now());const b=new Uint8Array(${N * 4});gl.readPixels(0,0,${W},${H},gl.RGBA,gl.UNSIGNED_BYTE,b);let out=0,lit=0,top=0,full=0;
    for(let y=0;y<${H};y++)for(let x=0;x<${W};x++){const i=4*((${H}-1-y)*${W}+x),v=Math.max(b[i],b[i+1],b[i+2]),p=permit?permit[y*${W}+x]:0;if(v){lit++;if(!p)out++;if(v>top)top=v}else if(p===255)full++;if(b[i+3]!==255)out++}
    return {out,lit,top,full}};0`);
after(() => page?.close());

test("black before Start, and a full white picture reaches exactly the allowed pixels", async () => {
  const p = await open();
  assert.deepEqual(await p.eval("[light().lit,darkReason()]"), [0, "Not started"]);
  await p.eval("setPlay('show');palmSource='show';window.realShow=showDraw;showDraw=()=>{gl.clearColor(1,1,1,1);gl.clear(gl.COLOR_BUFFER_BIT)};setMaster();0");
  const white = await p.eval("light()"); assert.equal(white.out, 0); assert.equal(white.full, 0, "no allowed pixel is left dark"); assert.equal(white.top, 255); assert.ok(white.lit > .4 * N);
  await p.eval("showDraw=realShow;0");
});

test("Tree Live’s own show with its creature at full gain, circles, strobe and a background around the wood stays inside too", async () => {
  const p = await open();
  await p.eval("$('gain').value=175;take('gain');back.on=true;back.inside=false;backLevel=1;back.sets[back.mode][0]=100;orbs.count=6;fxs.strobe=true;creSet({on:true,kind:'fox',surface:'stage',gain:creatureRanges.gain[1],size:creatureRanges.size[1]});0");
  for (const act of [0, 1]) {
    await p.eval(`if(${act}){creWind('test');for(let i=0;i<30;i++)creatureFrame(.05,true);creLoose('test')}for(let i=0;i<20;i++){advance(.1,.05,.1);creatureFrame(.05,true)}0`);
    const l = await p.eval("light()"); assert.equal(l.out, 0, `act ${act}`); assert.ok(l.lit > 50000, `act ${act}: ${l.lit}`);
  }
  await p.eval("fxs.strobe=false;creSet({on:false});0");
});

test("Blackout wins, and a picture of another size, a failed map and no map are black or stay on the last good map", async () => {
  const p = await open();
  await p.eval("$('black').click()"); assert.equal((await p.eval("light()")).lit, 0); await p.eval("$('black').click()"); assert.ok((await p.eval("light()")).lit > 0);
  await p.eval("gpu.width=1280;0"); assert.match(await p.eval("darkReason()"), /not 1920/); assert.equal((await p.eval("light()")).lit, 0); await p.eval("gpu.width=1920;gl.viewport(0,0,1920,1080);0");
  // A new map is computed while the old one stays; when that fails the old one is still there.
  await p.eval("window.good=groveAir;window.realGrove=grove;window.realWorker=Worker;Worker=class{constructor(){throw Error('none')}};grove=()=>{throw Error('broken')};proj.player.wind='wind';showAir();0");
  await p.until("groveFault"); assert.deepEqual(await p.eval("[groveAir===good,light(good.permit).out]"), [true, 0]);
  await p.eval("groveAir=null;0"); assert.equal((await p.eval("light(new Uint8Array(1920*1080))")).lit, 0);
  await p.eval("grove=realGrove;Worker=realWorker;showAir();0"); await p.until("groveAir");
  const l = await p.eval("light()"); assert.equal(l.out, 0); assert.ok(l.lit > 0);
  // The map of the light and the map of the wood change together.
  assert.deepEqual(await p.eval("(m.dx+=40,sync(),window.old=[mapData,groveAir],applyMap(),0)"), 0);
  await p.until("air.map!==old[0]"); assert.deepEqual(await p.eval("[mapData===old[0],groveAir===old[1]]"), [true, true]);
  await p.until("mapData!==old[0]"); assert.equal(await p.eval("groveAir!==old[1]&&groveAir.map===mapData"), true); assert.equal((await p.eval("light()")).out, 0);
});

test("while the show runs, B is the only key and nothing opens, edits or closes it", async () => {
  const p = await open(); await p.eval("if(play!=='show')setPlay('show');0");
  const now = "JSON.stringify([scene,back.on,back.mode,cre.on,fxs.strobe,strobeHold,editing,sequencing,paused,treeLevel,parts,proj.id,outMode,play])", was = await p.eval(now);
  for (const code of ["KeyS", "KeyF", "KeyC", "KeyG", "KeyQ", "KeyL", "ArrowRight", "Digit3", "Space", "KeyD", "Enter", "KeyM", "KeyA"]) await p.press(code);
  await p.eval("setEditing(true);openSequence();setOut('white');setPlayer(false);0"); assert.equal(await p.eval(now), was);
  assert.match(await p.eval("openText('{}','x').then(()=>'',e=>e.message)"), /Press Stop/); assert.match(await p.eval("leave().then(()=>'',e=>e.message)"), /Press Stop/);
  await p.press("KeyB"); assert.equal(await p.eval("black"), true); await p.press("KeyB"); assert.equal(await p.eval("black"), false);
  assert.equal(await p.eval("[...document.querySelectorAll('button')].filter(b=>b.checkVisibility()).map(b=>b.id||b.dataset.wind).sort().join()"), "black,breeze,calm,palmHold,palmStart,screen,wind");
});

test("aligning shows one part, dim and inside its outline; a part that is switched off goes dark", async () => {
  const p = await open(); await p.eval("setPlay('align');0"); const all = await p.eval("light()"); assert.equal(all.out, 0); assert.ok(all.top > 40 && all.top < 80);
  await p.eval("stepPart(1);0"); const one = await p.eval("light()"); assert.equal(one.out, 0); assert.ok(one.lit > 0 && one.lit < all.lit / 5); assert.equal(one.lit <= await p.eval("groveAir.lit[0]"), true);
  await p.eval("window.old=groveAir;$('palmPart').click()"); await p.until("groveAir!==old"); assert.equal((await p.eval("light()")).lit, 0);
  await p.eval("old=groveAir;$('palmPart').click()"); await p.until("groveAir!==old"); await p.eval("setPlay('setup');0");
});

test("the projector needs an approved alignment for this display and this map, is never stretched, and goes black without new frames", async () => {
  const p = await open();
  await p.eval(`window.realOpen=window.open;window.open=()=>{const f=document.createElement('iframe');f.style='border:0;position:fixed;left:0;top:0;width:1920px;height:1080px;opacity:0;pointer-events:none';document.body.append(f);window.beam=f;
    Object.defineProperty(f.contentWindow,'screen',{value:window.rig={width:1920,height:1080,left:1440,top:0},configurable:true});return f.contentWindow};$('screen').click()`);
  await p.eval("palmSource='show';showDraw=()=>{gl.clearColor(1,1,1,1);gl.clear(gl.COLOR_BUFFER_BIT)};0");
  const say = "[darkReason(),light().lit>0]";
  await p.eval("setPlay('show');0"); assert.equal(await p.eval("play"), "setup"); assert.match(await p.eval("$('msg').textContent"), /not approved/);
  await p.eval("setPlay('align');$('palmApprove').click();setPlay('show');0"); assert.deepEqual(await p.eval(say), ["", true]);
  // What the window holds is what the gate let through, dot for dot.
  assert.equal(await p.eval("(()=>{const a=light();const d=screenCtx.getImageData(0,0,1920,1080).data;let out=0,lit=0;for(let i=0;i<1920*1080;i++){const v=d[4*i]|d[4*i+1]|d[4*i+2];if(v){lit++;if(!groveAir.permit[i])out++}}return out===0&&lit===a.lit})()"), true);
  assert.deepEqual(await p.eval("[screenCtx.canvas.style.width,screenCtx.canvas.style.height]"), ["1920px", "1080px"]);
  await p.until("projection.shown>0"); await p.until("projection.dark===true"); assert.equal(await p.eval("screenCtx.canvas.style.visibility"), "hidden");
  await p.eval("drawn(performance.now());0"); await p.until("(drawn(performance.now()),projection.dark===false)");
  // Another size of the display, a window that is not full screen, another place.
  for (const [change, back, why] of [["rig.width=1280;rig.height=720", "rig.width=1920;rig.height=1080", /Set it to 1920 × 1080/], ["rig.width=2560;rig.height=1440", "rig.width=1920;rig.height=1080", /Set it to 1920 × 1080/], ["beam.style.width='900px'", "beam.style.width='1920px'", /not full screen/], ["rig.left=0", "rig.left=1440", /display changed/i]]) {
    await p.eval(change + ";0"); const [reason, lit] = await p.eval(say); assert.match(reason, why); assert.equal(lit, false); await p.eval(back + ";0"); assert.deepEqual(await p.eval(say), ["", true]);
  }
  // A projector window that was loaded again is white and empty: it is black and guarded again with the next frame, and the show goes on.
  await p.eval("window.oldDoc=projection.document;projection.location.reload();0"); await p.until("projection.document!==oldDoc&&projection.document.readyState==='complete'");
  await p.eval("Object.defineProperty(projection,'screen',{value:rig,configurable:true});showOutput();drawn(performance.now());0");
  assert.deepEqual(await p.eval("[lost,projection.document.body.style.backgroundColor,typeof projection.fresh,screenCtx.canvas.isConnected]"), ["", "black", "function", true]); assert.deepEqual(await p.eval(say), ["", true]);
  // Neither window can be loaded again by a key.
  assert.deepEqual(await p.eval("[window,projection].map(w=>['F5','KeyR'].map(code=>{const e=new w.KeyboardEvent('keydown',{code,metaKey:code==='KeyR',cancelable:true,bubbles:true});w.document.body.dispatchEvent(e);return e.defaultPrevented}).join()).join()"), "true,true,true,true");
  // The wind may change in the show; the outlines may not without a new look.
  await p.eval("window.old=groveAir;document.querySelector('[data-wind=breeze]').click()"); await p.until("groveAir!==old"); assert.deepEqual(await p.eval(say), ["", true]);
  await p.eval("setPlay('setup');old=groveAir;groveEdit(q=>q.fit.leaf=14);0"); await p.until("groveAir!==old"); assert.match(await p.eval("approvalFault()"), /map changed/i);
  // What is approved is the map on the output. One that is still being made, or failed, cannot be approved or started, and neither can a black picture.
  await p.eval("setPlay('align');$('palmApprove').click();0"); assert.equal(await p.eval("approvalFault()"), "");
  await p.eval("old=groveAir;groveEdit(q=>q.fit.leaf=20);$('msg').textContent='';$('palmApprove').click();0"); assert.match(await p.eval("$('msg').textContent"), /Not approved. The map is not ready/); assert.equal(await p.eval("(setPlay('show'),play)"), "align");
  await p.until("groveAir!==old"); assert.match(await p.eval("approvalFault()"), /map changed/i);
  await p.eval("$('black').click();$('palmApprove').click();0"); assert.match(await p.eval("$('msg').textContent"), /Not approved. Blackout/); await p.eval("$('black').click();$('palmApprove').click();0"); assert.equal(await p.eval("approvalFault()"), "");
  // Closing the player leaves the projector dark: what comes next has no gate.
  await p.eval("setPlayer(false);0"); assert.deepEqual(await p.eval("[black,screenCtx.canvas.style.objectFit,'fresh' in projection]"), [true, "contain", false]);
  await p.eval("$('black').click();setPlayer(true);window.open=realOpen;0"); await p.until("groveAir"); assert.deepEqual(p.errors, []);
});

test("a project whose player is on opens on the player, also from Sequence, and a graphics card that refuses is asked once", async () => {
  const p = await open(); await p.eval("setPlayer(false);if(black)$('black').click();openSequence();0"); assert.equal(await p.eval("sequencing"), true);
  await p.eval(`(async()=>{const q=${JSON.stringify(base)};q.player.on=true;await openText(JSON.stringify(q),'P')})().then(()=>0)`); assert.deepEqual(await p.eval("[sequencing,editing,playerOn(),play]"), [false, false, true, "setup"]);
  await p.until("groveAir&&mapData===air.map&&!working");
  const tries = await p.eval(`(()=>{let n=0,made=0;const real=gl.checkFramebufferStatus,tex=gl.createTexture;gl.checkFramebufferStatus=()=>{n++;return 0};gl.createTexture=function(){made++;return tex.call(gl)};rigGL=null;for(let i=0;i<5;i++)try{drawn(performance.now())}catch{}gl.checkFramebufferStatus=real;gl.createTexture=tex;rigGL=rigFault=null;return [n,made]})()`);
  assert.deepEqual(tries, [1, 1]); await p.eval("drawn(performance.now());0");
});

test("after a reload the player is there, black and stopped, and Blackout is still on", async () => {
  const p = await open(); await p.eval("$('black').click();autosave();0"); assert.equal(await p.eval("fault"), ""); await p.reload(); await stand(); await p.until("groveAir");
  assert.deepEqual(await p.eval("[playerOn(),play,black,light().lit]"), [true, "setup", true, 0]);
  await p.eval("$('black').click();0"); assert.deepEqual(await p.eval("[darkReason(),light().lit]"), ["Not started", 0]);
});

// The minute.
const C = new Function(fs.readFileSync(path.join(SOURCES, "cues.js"), "utf8") + ";return {CUES,ROUND,cueLooks,cueName,palmState}")();
const grove = calm.palms.map((p, i) => ({ ...p, role: calm.roles[i] })), at = (t) => C.palmState(t, t, grove), palm = (t, role) => at(t).palms[grove.findIndex((p) => p.role === role)];

test("the minute goes from sap to helix to canopy to rest, and no look or palm jumps, also where the round starts again", () => {
  assert.deepEqual([10, 50, 90, 120, 130].map(C.cueName), ["Sap", "Double helix", "Canopy", "Rest", "Sap"]);
  let was = at(0);
  for (let t = 1 / 32; t < 2 * C.ROUND + 8; t += 1 / 32) {
    const now = at(t); if (t > 4) assert.ok(Math.abs(now.looks.reduce((a, b) => a + b) - 1) < 1e-9 && now.looks.every((v) => v > -1e-9), `looks at ${t}`);
    now.palms.forEach((p, i) => assert.ok(Math.abs(p.level - was.palms[i].level) < .04, `palm ${i} at beat ${t}: ${was.palms[i].level} to ${p.level}`)); was = now;
  }
  assert.ok(at(0).looks.every((v) => v === 0), "it comes up out of black");
});

test("the left trunk leads, the right one answers half a beat later, then the crowns take over one after the other; the next round leads from the right", () => {
  // The beat at which a front is half way up.
  const half = (role, from) => { for (let t = from; ; t += 1 / 64) if (palm(t, role).front >= .5 && palm(t, role).front < .6) return t; };
  const [l, r, m, e] = ["left", "right", "reveal", "echo"].map((k) => half(k, 8)); assert.ok(Math.abs(r - l - .5) < .04 && m > r && e > m, [l, r, m, e].join());
  assert.ok(half("right", C.ROUND + 8) < half("left", C.ROUND + 8));
  assert.ok(palm(2, "left").level > palm(2, "reveal").level && palm(78, "reveal").level > palm(78, "left").level && palm(94, "echo").level > palm(94, "reveal").level);
  assert.equal(palm(50, "reveal").way, -palm(50, "echo").way);
});

test("every look of the minute stays inside at the highest intensity, and lights the palms it is for", async () => {
  const p = await open(); await p.eval("if(black)$('black').click();palmSource='palm';proj.player.intensity=100;setPlay('show');0"); await p.until("groveAir");
  // Also in the changes from one look to the next.
  for (const t of [2.5, 13.5, 30, 45, 70, 80, 95, 110, 119, 126]) { const l = await p.eval(`(paused=true,palmBeat=palmCue=${t},light())`); assert.equal(l.out, 0, `beat ${t}`); assert.ok(l.lit > 5000 && l.top > 40, `beat ${t}: ${l.lit}, ${l.top}`); }
  // Held, the look stays and the movement goes on.
  await p.eval("paused=false;palmHold=true;palmBeat=palmCue=50;$('msg').textContent='';0"); await p.eval("light(),new Promise(r=>setTimeout(r,300)).then(()=>light())"); assert.deepEqual(await p.eval("[palmCue,palmBeat>50]"), [50, true]);
  assert.deepEqual(p.errors, []);
});
