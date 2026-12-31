// Palm Live: the light stays inside the approved palms, whatever is drawn, and the projector is black whenever something is not right. And its mask editor and creature.
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import test, { after } from "node:test";
import { ROOT, SOURCES, atlas, buildPage, openPage } from "./tools.mjs";

const W = 1920, H = 1080, N = W * H;
const P = new Function(["paths.js", "lists.js", "palm/grove.js", "objects/table.js", "project.js"].map((f) => fs.readFileSync(path.join(SOURCES, f), "utf8")).join("\n") + ";return {grove,groveTable,playerFor,upgradeProject,projectProblem,newProject,windSway}")();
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

test("a project keeps its palms, and one without them has no such field", () => {
  assert.ok(!("player" in P.upgradeProject(P.newProject("A"))));
  assert.deepEqual(P.upgradeProject(structuredClone(base)).player, table);
  for (const [change, where] of [[(p) => (p.fit.leaf = 0), "player.fit.leaf"], [(p) => (p.surfaces[3].palm = "nope"), "player.surfaces[3].palm"], [(p) => (p.guides[1].id = p.guides[0].id), "player.guides"], [(p) => (p.wind = "storm"), "player.wind"]]) {
    const p = structuredClone(base); change(p.player); assert.ok(P.projectProblem(p).includes(where), P.projectProblem(p));
  }
});

// The minute.
const C = new Function(fs.readFileSync(path.join(SOURCES, "palm/cues.js"), "utf8") + ";return {CUES,ROUND,cueLooks,cueName,palmState}")();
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

// The page.
const dir = buildPage(); let page;
const run = async () => {
  if (page) return page;
  page = await openPage({ still: true, shaders: true, dir, file: "Palm-Live.html", ready: "window.ready" });
  // Nothing here takes longer than a few seconds.
  const until = page.until; page.until = (what) => until(what, 30_000);
  await stand(); return page;
};
const settled = "groveAir&&!groveAsked&&groveAir.key===groveKey()";
/** The page with the palms it comes with, stopped and black. */
const open = async () => { const p = await run(); await p.eval("(play='setup',black&&$('black').click(),editing&&setEditing(false),openProject(JSON.parse(PALMS)),creSet({on:false}),$('msg').textContent='',0)"); await p.until(settled); return p; };
// Frames are drawn only when a test asks for one. light() is the sum of what is lit where nothing may be, what is lit at all, and the brightest value.
const stand = () => page.eval(`window.drawn=frame;safeFrame=()=>{};WebGL2RenderingContext.prototype.drawArrays=function(mode,from,n){this.drawArraysInstanced(mode,from,n,1)};
  window.light=(permit=groveAir?.permit)=>{drawn(performance.now());const b=new Uint8Array(${N * 4});gl.readPixels(0,0,${W},${H},gl.RGBA,gl.UNSIGNED_BYTE,b);let out=0,lit=0,top=0,full=0,sum=0;
    for(let y=0;y<${H};y++)for(let x=0;x<${W};x++){const i=4*((${H}-1-y)*${W}+x),v=Math.max(b[i],b[i+1],b[i+2]),p=permit?permit[y*${W}+x]:0;sum+=v;if(v){lit++;if(!p)out++;if(v>top)top=v}else if(p===255)full++;if(b[i+3]!==255)out++}
    return {out,lit,top,full,sum}};window.realDraw=showDraw;window.white=()=>{showDraw=()=>{gl.clearColor(1,1,1,1);gl.clear(gl.COLOR_BUFFER_BIT)}};0`);
after(() => page?.close());

test("black before Start, and a full white picture reaches exactly the allowed pixels", async () => {
  const p = await open();
  assert.deepEqual(await p.eval("[light().lit,darkReason()]"), [0, "Not started"]);
  await p.eval("white();setPlay('show');0");
  const white = await p.eval("light()"); assert.equal(white.out, 0); assert.equal(white.full, 0, "no allowed pixel is left dark"); assert.equal(white.top, 255); assert.ok(white.lit > .4 * N);
  await p.eval("showDraw=realDraw;0");
});

test("Blackout wins, and a picture of another size, a failed map and no map are black or stay on the last good map", async () => {
  const p = await open(); await p.eval("white();setPlay('show');0");
  await p.eval("$('black').click()"); assert.equal((await p.eval("light()")).lit, 0); await p.eval("$('black').click()"); assert.ok((await p.eval("light()")).lit > 0);
  await p.eval("gpu.width=1280;0"); assert.match(await p.eval("darkReason()"), /not 1920/); assert.equal((await p.eval("light()")).lit, 0); await p.eval("gpu.width=1920;gl.viewport(0,0,1920,1080);0");
  // A new map is computed while the old one stays; when that fails the old one is still there.
  await p.eval("window.good=groveAir;window.realGrove=grove;window.realWorker=Worker;Worker=class{constructor(){throw Error('none')}};grove=()=>{throw Error('broken')};proj.player.wind='wind';groveAsk();0");
  await p.until("groveFault"); assert.deepEqual(await p.eval("[groveAir===good,light(good.permit).out]"), [true, 0]);
  await p.eval("groveAir=null;0"); assert.equal((await p.eval("light(new Uint8Array(1920*1080))")).lit, 0);
  await p.eval("grove=realGrove;Worker=realWorker;groveAsk();0"); await p.until(settled);
  const l = await p.eval("light()"); assert.equal(l.out, 0); assert.ok(l.lit > 0); await p.eval("showDraw=realDraw;0");
});

test("while the show runs, B always works and nothing opens or edits", async () => {
  const p = await open(); await p.eval("setPlay('show');0");
  const now = "JSON.stringify([play,editing,proj])", was = await p.eval(now);
  for (const code of ["KeyS", "KeyF", "KeyL", "ArrowRight", "Digit3", "Space", "Enter", "KeyM", "Delete"]) await p.press(code);
  await p.eval("$('tabMask').click();$('openBtn').click();setEditing(true);$('palmsBtn').click();0"); assert.equal(await p.eval(now), was);
  assert.match(await p.eval("openText('{}','x').then(()=>'',e=>e.message)"), /Press Stop/);
  await p.press("KeyB"); assert.equal(await p.eval("black"), true); await p.press("KeyB"); assert.equal(await p.eval("black"), false);
});

test("the projector needs an approved alignment for this display and this map, is never stretched, and goes black without new frames", async () => {
  const p = await open();
  await p.eval(`window.realOpen=window.open;window.open=()=>{const f=document.createElement('iframe');f.style='border:0;position:fixed;left:0;top:0;width:1920px;height:1080px;opacity:0;pointer-events:none';document.body.append(f);window.beam=f;
    Object.defineProperty(f.contentWindow,'screen',{value:window.rig={width:1920,height:1080,left:1440,top:0},configurable:true});return f.contentWindow};$('screen').click();white()`);
  const say = "[darkReason(),light().lit>0]";
  await p.eval("setPlay('show');0"); assert.equal(await p.eval("play"), "setup"); assert.match(await p.eval("$('msg').textContent"), /not approved/);
  await p.eval("$('tabMask').click();$('approve').click();$('tabShow').click();setPlay('show');0"); assert.deepEqual(await p.eval(say), ["", true]);
  // What the window holds is what the gate let through, dot for dot.
  assert.equal(await p.eval("(()=>{const a=light();const d=screenCtx.getImageData(0,0,1920,1080).data;let out=0,lit=0;for(let i=0;i<1920*1080;i++){const v=d[4*i]|d[4*i+1]|d[4*i+2];if(v){lit++;if(!groveAir.permit[i])out++}}return out===0&&lit===a.lit})()"), true);
  assert.deepEqual(await p.eval("[screenCtx.canvas.style.width,screenCtx.canvas.style.height]"), ["1920px", "1080px"]);
  await p.until("projection.shown>0"); await p.until("projection.dark===true"); assert.equal(await p.eval("screenCtx.canvas.style.visibility"), "hidden");
  await p.eval("drawn(performance.now());0"); await p.until("(drawn(performance.now()),projection.dark===false)");
  // Another size of the display, a window that is not full screen, another place.
  for (const [change, back, why] of [["rig.width=1280;rig.height=720", "rig.width=1920;rig.height=1080", /Set it to 1920 × 1080/], ["beam.style.width='900px'", "beam.style.width='1920px'", /not full screen/], ["rig.left=0", "rig.left=1440", /display changed/i]]) {
    await p.eval(change + ";0"); const [reason, lit] = await p.eval(say); assert.match(reason, why); assert.equal(lit, false); await p.eval(back + ";0"); assert.deepEqual(await p.eval(say), ["", true]);
  }
  // A window that covers the display, with a bar of the browser over the page: still black, and the words name the bar. One that does not cover it is only not full screen.
  await p.eval("window.outer=1080;Object.defineProperty(projection,'outerHeight',{get:()=>outer,configurable:true});Object.defineProperty(projection,'outerWidth',{value:1920,configurable:true});beam.style.height='1040px';0");
  const bar = "The browser's bar is in the way. Double-click the projector picture";
  assert.deepEqual(await p.eval(say), [bar, false]);
  await p.eval("setPlay('setup');setPlay('show');0"); assert.deepEqual(await p.eval("[play,$('msg').textContent]"), ["setup", `Not started. ${bar}.`]);
  await p.eval("outer=1056;0"); assert.equal(await p.eval("screenFault()"), "The projector window is not full screen");
  await p.eval("beam.style.height='1080px';setPlay('show');0"); assert.deepEqual(await p.eval(say), ["", true]);
  // On the screen of this page, which is no projector: move the window, do not change the display. With one display only there is nowhere to move it.
  await p.eval("window.rigWas={...rig};Object.assign(rig,{width:1710,height:1112,left:0,top:0});window.mine={width:1710,height:1112,left:0,top:0,isExtended:true};Object.defineProperty(window,'screen',{value:mine,configurable:true});0");
  assert.deepEqual(await p.eval(say), ["The projector window is on this screen. Move it to the projector", false]);
  await p.eval("mine.isExtended=false;0"); assert.match(await p.eval("screenFault()"), /is 1710 × 1112. Set it to 1920 × 1080/);
  await p.eval("mine.isExtended=true;rig.left=1710;0"); assert.match(await p.eval("screenFault()"), /is 1710 × 1112. Set it to 1920 × 1080/);
  await p.eval("delete window.screen;Object.assign(rig,rigWas);0"); assert.deepEqual(await p.eval(say), ["", true]);
  // A projector window that was loaded again is white and empty: it is black and guarded again with the next frame, and the show goes on.
  await p.eval("window.oldDoc=projection.document;projection.location.reload();0"); await p.until("projection.document!==oldDoc&&projection.document.readyState==='complete'");
  await p.eval("Object.defineProperty(projection,'screen',{value:rig,configurable:true});showOutput();drawn(performance.now());0");
  assert.deepEqual(await p.eval("[lost,projection.document.body.style.backgroundColor,typeof projection.fresh,screenCtx.canvas.isConnected]"), ["", "black", "function", true]); assert.deepEqual(await p.eval(say), ["", true]);
  // Neither window can be loaded again by a key.
  assert.deepEqual(await p.eval("[window,projection].map(w=>['F5','KeyR'].map(code=>{const e=new w.KeyboardEvent('keydown',{code,metaKey:code==='KeyR',cancelable:true,bubbles:true});w.document.body.dispatchEvent(e);return e.defaultPrevented}).join()).join()"), "true,true,true,true");
  // The wind may change in the show, and a palm its name; the outlines may not without a new look.
  await p.eval("document.querySelector('[data-wind=breeze]').click()"); await p.until(settled); assert.deepEqual(await p.eval(say), ["", true]);
  await p.eval("setPlay('setup');setEditing(true);change(()=>{proj.player.palms[0].name='Renamed'});0"); await p.until(settled); assert.equal(await p.eval("approvalFault()"), "");
  await p.eval("change(()=>{proj.mask.dx=12});$('msg').textContent='';$('approve').click();0"); assert.match(await p.eval("$('msg').textContent"), /Not approved. The map is not ready/);
  await p.until(settled); assert.match(await p.eval("approvalFault()"), /map changed/i); await p.eval("setPlay('show');0"); assert.equal(await p.eval("play"), "setup");
  await p.eval("setEditing(true);$('black').click();$('approve').click();0"); assert.match(await p.eval("$('msg').textContent"), /Not approved. Blackout/); await p.eval("$('black').click();$('approve').click();0"); assert.equal(await p.eval("approvalFault()"), "");
  // Closing the window is told, and nothing else stops.
  await p.eval("beam.remove();projection=null;window.open=realOpen;showDraw=realDraw;setEditing(false);0"); assert.deepEqual(p.errors, []);
});

test("every look of the minute stays inside at the highest intensity, and lights the palms it is for", async () => {
  const p = await open(); await p.eval("proj.player.intensity=100;proj.show.sliders.tempo=0;setPlay('show');0");
  // Also in the changes from one look to the next.
  for (const t of [2.5, 13.5, 30, 45, 70, 80, 95, 110, 119, 126]) { const l = await p.eval(`(palmBeat=director.layers.at(-1).at=${t},light())`); assert.equal(l.out, 0, `beat ${t}`); assert.ok(l.lit > 5000 && l.top > 40, `beat ${t}: ${l.lit}, ${l.top}`); }
  // Held, the look stays and the movement goes on.
  await p.eval("proj.show.sliders.tempo=120;palmHold=true;palmBeat=director.layers.at(-1).at=50;0"); await p.eval("light(),new Promise(r=>setTimeout(r,300)).then(()=>light())"); assert.deepEqual(await p.eval("[cueNow(),palmBeat>50]"), [50, true]);
  assert.deepEqual(p.errors, []);
});

test("every mood stays inside at the highest intensity, a break is darker than a groove, and the return goes up the palms as a wave", async () => {
  const p = await open(); await p.eval("setPlay('show');micOn=true;proj.player.intensity=100;window.realFrame=soundFrame;soundFrame=()=>{};0");
  const see = (state, at, more = {}) => p.eval(`(()=>{Object.assign(mood,{state:'${state}',build:0,release:99,firm:true},${JSON.stringify(more)});ear.detail=1;palmBeat=${at};director={...newDirector(),energy:ENERGY['${state}'],kick:1,layers:[{at:${at},end:${at}+20,g:1,takes:4}]};return light()})()`);
  const seen = {}; try {
    for (const [name, ...ask] of [["groove", "groove", 50], ["canopy", "groove", 96], ["break", "break", 119], ["low", "build", 90, { build: 0 }], ["build", "build", 90, { build: 1 }], ["none", "return", 50], ["first", "return", 50, { release: .3, firm: false }], ["wave", "return", 50, { release: 1.4 }], ["gone", "return", 50, { release: 9 }]]) { seen[name] = await see(...ask); assert.equal(seen[name].out, 0, name); assert.ok(seen[name].lit > 0, name); }
  } finally { await p.eval("soundFrame=realFrame;micOn=false;mood=newMood();director=newDirector();0"); }
  const sum = (k) => seen[k].sum, all = JSON.stringify(seen); assert.ok(sum("break") < .6 * sum("groove"), all); assert.ok(sum("build") > 1.15 * sum("low"), all);
  assert.ok(sum("first") > sum("none") && sum("wave") > 1.1 * sum("none"), all); assert.equal(sum("gone"), sum("none"), all);
});

test("every creature at its largest and brightest, at rest and in its act, lights palms and nothing else", async () => {
  const p = await open(); await p.eval("creSet({on:true,mode:'auto',size:creatureRanges.size[1],gain:creatureRanges.gain[1]});proj.show.sliders.tempo=0;setPlay('show');palmBeat=director.layers.at(-1).at=120;creLevel=1;0");
  const bare = await p.eval("(cre.on=false,creLevel=0,light().sum)"); await p.eval("cre.on=true;creLevel=1;0");
  const kinds = await p.eval("creatureKinds");
  for (const kind of kinds) {
    await p.eval(`cre.kind=creShown='${kind}';creSwap=1;creatureLetGo(beastie);for(let i=0;i<20;i++)creatureFrame(.05);0`);
    const rest = await p.eval("light()"); assert.equal(rest.out, 0, kind);
    await p.eval("creatureAct();for(let i=0;i<6;i++)creatureFrame(.05);0"); const act = await p.eval("light()"); assert.equal(act.out, 0, `${kind} in its act`);
    assert.ok(Math.max(rest.sum, act.sum) > bare * .45 + 4e5, `${kind} shows: ${rest.sum}, ${act.sum}, ${bare}`);
    // Its feet and its body are on what may be lit.
    assert.equal(await p.eval("creHolds.every(([x,y])=>groveAir.permit[y*1920+x]>0)"), true);
  }
  assert.deepEqual(p.errors, []);
});

test("a creature acts and changes on the beat, goes where a hand pulls it, and is kept with the project", async () => {
  const p = await open();
  await p.eval("creSet({on:true,kind:'gecko',mode:'auto'});creShowTo({acts:16,cast:32,kinds:['gecko','fox']});proj.show.sliders.tempo=0;setPlay('show');palmBeat=1;window.to=b=>{palmBeat=b;creatureFrame(.05);return [!!beastie.attack,cre.kind]};to(1);0");
  assert.deepEqual(await p.eval("[to(15.9),to(16.1)]"), [[false, "gecko"], [true, "gecko"]]);
  await p.eval("for(let i=0;i<60;i++)creatureFrame(.05);to(31.9);to(32.1);0"); await p.eval("for(let i=0;i<60;i++)creatureFrame(.05);0"); assert.deepEqual(await p.eval("[cre.kind,creShown]"), ["fox", "fox"]);
  // Who is on by turns is no change of the project.
  assert.equal(await p.eval("proj.show.creatures.kind"), "gecko");
  await p.eval("creSet({mode:'manual',kind:'gecko'});for(let i=0;i<40;i++)creatureFrame(.05);window.from=beastie.center.slice();0");
  for (const x of [400, 1500]) { await p.eval(`creHand=[${x},400];for(let i=0;i<120;i++)creatureFrame(.05);0`); assert.ok(Math.abs(await p.eval("beastie.center[0]") - x) < 160, `${x}: ${await p.eval("beastie.center[0]")}`); }
  await p.eval("setPlay('setup');setTempo(120);0"); const kept = P.upgradeProject(JSON.parse(await p.eval("JSON.stringify(proj)"))); assert.equal(kept.show.creatures.mode, "manual"); assert.deepEqual(kept.show.creatures.auto.kinds, ["gecko", "fox"]);
});

// The mask by hand. ends(): places of the output as the mouse sees them.
const edit = async () => { const p = await open(); await p.eval("$('tabMask').click()"); return p; };
const mouse = (p, points) => p.eval(`(()=>{const b=draw.getBoundingClientRect(),l=${JSON.stringify(points)}.map(([x,y])=>[b.x+(x*view.k+view.x)*b.width/1920,b.y+(y*view.k+view.y)*b.height/1080]),go=(t,[x,y])=>draw.dispatchEvent(new PointerEvent(t,{clientX:x,clientY:y,button:0,pointerId:1,bubbles:true}));
  go('pointerdown',l[0]);for(const q of l.slice(1))go('pointermove',q);go('pointerup',l.at(-1));return 0})()`);
const circle = (x, y, r, n = 40, from = 0, to = 2 * Math.PI) => Array.from({ length: n + 1 }, (_, i) => [x + r * Math.cos(from + (to - from) * i / n), y + r * Math.sin(from + (to - from) * i / n)]);
const allowed = (p, x, y) => p.eval(`groveAir.permit[${y}*1920+${x}]`);

test("the mask is lit dimly while it is edited, one selected part alone, and a part that is off goes dark", async () => {
  const p = await edit(); assert.equal(await p.eval("play"), "align"); const all = await p.eval("light()"); assert.equal(all.out, 0); assert.ok(all.top > 40 && all.top < 80);
  await mouse(p, [[295, 700]]); assert.deepEqual(await p.eval("sel.map(s=>s.n)"), ["Front trunk left"]); const one = await p.eval("light()"); assert.equal(one.out, 0); assert.ok(one.lit > 0 && one.lit < all.lit / 5);
  await p.eval("$('partOn').click()"); await p.until(settled); assert.equal((await p.eval("light()")).lit, 0); assert.equal(await allowed(p, 295, 700), 0);
  await p.eval("undo()"); await p.until(settled); assert.ok(await allowed(p, 295, 700) > 200);
  await p.eval("$('dimOn').click()"); assert.equal((await p.eval("light()")).lit, 0); await p.eval("$('dimOn').click();$('tabShow').click()"); assert.deepEqual(await p.eval("[play,light().lit]"), ["setup", 0]);
});

test("an outline drawn in the sky gives light there once, a cutout takes it away, and Undo and Redo go through every step", async () => {
  const p = await edit(), before = await p.eval("stateNow()"); assert.equal(await allowed(p, 1290, 350), 0);
  await p.eval("setTool('leaf')"); await mouse(p, circle(1290, 350, 60)); await p.until(settled);
  assert.ok(await allowed(p, 1290, 350) > 200); assert.equal(await allowed(p, 1290, 270), 0); assert.equal(await p.eval("tool"), "select"); assert.equal(await p.eval("rowOf(sel[0]).kind"), "leaf");
  await p.eval("select([]);setTool('hole')"); await mouse(p, circle(1290, 350, 25)); await p.until(settled); assert.equal(await allowed(p, 1290, 350), 0); assert.ok(await allowed(p, 1290, 389) > 0);
  // By single clicks, closed on the first point.
  await p.eval("setTool('trunk')"); for (const q of [[420, 1000], [450, 1000], [450, 1060], [420, 1060], [420, 1000]]) await mouse(p, [q]); assert.equal(await p.eval("rowOf(sel[0]).kind+sel[0].p.length"), "trunk4");
  assert.equal((await p.eval("light()")).out, 0);
  await p.eval("undo();undo();undo()"); assert.equal(await p.eval("stateNow()"), before); await p.until(settled); assert.equal(await allowed(p, 1290, 350), 0);
  await p.eval("redo()"); await p.until(settled); assert.ok(await allowed(p, 1290, 350) > 200);
});

test("a crown drawn as one outline far from every rib is lit all over", async () => {
  const p = await run(); await p.eval(`openProject(newProject('New'));0`); await p.until(settled); assert.deepEqual(await p.eval("[groveAir.total,light().lit]"), [0, 0]);
  await p.eval("setPlay('show')"); assert.equal(await p.eval("play"), "setup"); assert.match(await p.eval("$('msg').textContent"), /No part/);
  await p.eval("setEditing(true);setTool('leaf')"); await mouse(p, circle(960, 500, 380, 90)); await p.until(settled);
  const bare = await p.eval("(()=>{let n=0,all=0;for(let y=0;y<1080;y++)for(let x=0;x<1920;x++)if(Math.hypot(x-960,y-500)<360){all++;if(!groveAir.permit[y*1920+x])n++}return n/all})()"); assert.ok(bare < .01, `${bare} stays dark`);
  assert.equal(await p.eval("proj.player.palms[0].role"), "reveal"); assert.ok(await p.eval("proj.player.guides.length>=8&&!!proj.player.palms[0].hub"));
  // A long frond gets its rib along its length.
  await p.eval("select([]);setTool('leaf')"); await mouse(p, [[1500, 200], [1880, 180], [1890, 260], [1510, 290], [1501, 201]].flatMap(([x, y], i, l) => { const q = l[i + 1]; return q ? Array.from({ length: 12 }, (_, k) => [x + (q[0] - x) * k / 12, y + (q[1] - y) * k / 12]) : [[x, y]]; })); await p.until(settled); assert.ok(await allowed(p, 1700, 235) > 200);
  assert.equal((await p.eval("light()")).out, 0); assert.deepEqual(p.errors, []);
});

test("parts, points and edges move by hand, and what a file cannot hold is taken back", async () => {
  const p = await edit(); await p.eval("select([]);setTool('leaf')"); await mouse(p, circle(480, 860, 80)); await p.until(settled);
  // Dragged by its inside it moves as it is.
  await p.eval("window.was=JSON.stringify(sel[0].p)"); await mouse(p, [[480, 860], [490, 860], [480, 900]]); const moved = await p.eval("(JSON.parse(was).map((q,i)=>[sel[0].p[i][0]-q[0],sel[0].p[i][1]-q[1]]))");
  for (const [x, y] of moved) assert.ok(Math.abs(x) < .1 && Math.abs(y - 40 / .9375) < .1, `${x}, ${y}`);
  // One point, alone; and a new one where the edge is taken between two.
  const at = await p.eval("toOut(sel[0].p[3])"), n = await p.eval("sel[0].p.length"); await mouse(p, [at, [at[0] + 10, at[1]], [at[0] + 30, at[1] + 20]]); const now = await p.eval("toOut(sel[0].p[3])"); assert.ok(Math.hypot(now[0] - at[0] - 30, now[1] - at[1] - 20) < .5);
  assert.equal(await p.eval("spot"), 3); await p.press("Delete"); assert.equal(await p.eval("sel[0].p.length"), n - 1);
  const between = await p.eval("(()=>{const l=ring(sel[0]).filter(q=>q[2]>5&&q[2]<6),q=l[l.length>>1];return toOut(q)})()"); await mouse(p, [between]); assert.equal(await p.eval("sel[0].p.length"), n);
  // An edge traced anew: a bay in the right side, the rest stays.
  await p.eval("select([]);setTool('leaf')"); await mouse(p, circle(480, 860, 80)); await p.eval("setTool('edge')"); await mouse(p, [[540, 806], [500, 830], [490, 860], [500, 890], [540, 914]].flatMap(([x, y], i, l) => { const q = l[i + 1]; return q ? Array.from({ length: 8 }, (_, k) => [x + (q[0] - x) * k / 8, y + (q[1] - y) * k / 8]) : [[x, y]]; }));
  assert.deepEqual(await p.eval("[[530,860],[440,860],[475,860],[480,800]].map(q=>within(sel[0],toMask(q)))"), [false, true, true, true]);
  // Arrow keys: one dot of the output, and one step of Undo for a run of them.
  const x = await p.eval("toOut(sel[0].p[0])[0]"), steps = await p.eval("undoList.length"); for (let i = 0; i < 3; i++) await p.press("ArrowRight"); assert.ok(Math.abs(await p.eval("toOut(sel[0].p[0])[0]") - x - 3) < .1); assert.equal(await p.eval("undoList.length"), steps + 1);
  await p.eval("window.was=stateNow();change(()=>{sel[0].p[0]=[1e6,0]});0"); assert.equal(await p.eval("stateNow()===was"), true); assert.match(await p.eval("$('msg').textContent"), /Taken back/);
  // A drag that the window loses goes back.
  await p.eval("setTool('select');select([groups().find(s=>s.n==='Front trunk left')]);window.was=stateNow();(()=>{const b=draw.getBoundingClientRect(),go=(t,x,y)=>draw.dispatchEvent(new PointerEvent(t,{clientX:b.x+x*b.width/1920,clientY:b.y+y*b.height/1080,button:0,pointerId:1}));go('pointerdown',295,700);go('pointermove',350,700);window.during=stateNow()!==was;onblur()})()"); assert.deepEqual(await p.eval("[during,stateNow()===was]"), [true, true]);
  assert.deepEqual(p.errors, []);
});

test("joined parts light what they lit apart, a palm moves as a whole, and names stay unique", async () => {
  const p = await edit(); await p.eval("setTool('leaf')"); await mouse(p, circle(440, 860, 70)); await p.eval("setTool('leaf')"); await mouse(p, circle(520, 860, 70)); await p.until(settled);
  await p.eval("window.was=groveAir.permit.slice();select(groups().slice(-9).filter(s=>rowOf(s)?.kind==='leaf'&&within(s,toMask([480,860]))));0"); assert.equal(await p.eval("sel.length"), 2); await p.eval("$('joinBtn').click()"); assert.equal(await p.eval("sel.length"), 1); await p.until(settled);
  assert.ok(await p.eval("(()=>{let n=0;for(let i=0;i<was.length;i++)if((was[i]>0)!==(groveAir.permit[i]>0))n++;return n})()") < 1500);
  await p.eval("$('nameIn').value='Front trunk left';$('nameIn').onchange()"); assert.match(await p.eval("$('msg').textContent"), /has this name/); await p.eval("$('nameIn').value='Mine';$('nameIn').onchange()"); assert.equal(await p.eval("rowOf(sel[0]).contour"), "Mine");
  await p.eval("select([groups().find(s=>s.n==='Middle · leaves')]);$('allOfPalm').click();window.hub=palmShown().hub.slice();window.tip=guideOf(sel.find(s=>!s.poly))&&sel.find(s=>!s.poly).p[0].slice();0"); await p.press("ArrowDown", { shift: true });
  assert.deepEqual(await p.eval("[palmShown().hub[1]-hub[1],sel.find(s=>!s.poly).p[0][1]-tip[1]].map(v=>Math.round(v*9.375))"), [100, 100]);
});

test("what Tree Live leaves in a file is lit where the editor shows it, and as it shows it", async () => {
  const p = await open();
  // Zone width, a zone that is off, a row of a contour that is gone, a line with a width.
  await p.eval(`window.wide=JSON.parse(PALMS);wide.mask.width=[1.3,1,1.2];wide.mask.on=[false,true,true];wide.player.surfaces.push({id:'old',contour:'Crown · leaves',kind:'leaf',palm:wide.player.palms[0].id,on:true});openProject(wide);setEditing(true);0`); await p.until(settled);
  assert.deepEqual(await p.eval("proj.mask.width"), [1, 1, 1]); assert.equal(await p.eval("play"), "align", "the mask is open and its dim light is on");
  const out = await p.eval("(()=>{const c=make(W,H).getContext('2d'),k=step();c.setTransform(k,0,0,k,960+proj.mask.dx-1024*k,540+proj.mask.dy-640*k);c.lineWidth=3/k;for(const s of groups())if(s.g===0){c.fill(shape(s).path,'evenodd');c.stroke(shape(s).path)}const d=c.getImageData(0,0,W,H).data;let out=0,lit=0;for(let i=0;i<W*H;i++)if(groveAir.permit[i]){lit++;if(!d[4*i+3])out++}return {out,lit}})()"); assert.equal(out.out, 0); assert.ok(out.lit > 1e6);
  // A new part does not take the name of the old row, so its switch is its light.
  await p.eval("table().palms[0].name='Crown';setTool('leaf')"); await p.eval("select([groups().find(s=>palmOf(s)===table().palms[0].id&&s.g===0)])"); await mouse(p, circle(1290, 350, 60)); await p.until(settled); assert.notEqual(await p.eval("sel[0].n"), "Crown · leaves"); assert.ok(await allowed(p, 1290, 350) > 0);
  await p.eval("$('partOn').click()"); await p.until(settled); assert.equal(await allowed(p, 1290, 350), 0);
  // Two rows for one part in the file: the first one counts.
  await p.eval("change(()=>{table().surfaces.push({...rowOf(sel[0]),id:'twice',on:true})})"); await p.until(settled); assert.equal(await allowed(p, 1290, 350), 0);
  // A line with a width is a part like the others.
  await p.eval("setEditing(false);window.line=newProject('Line');line.mask.groups=[{n:'Trunk',g:0,poly:false,p:[[900,200,40],[900,700,40],[900,1100,40]]}];openProject(line);setEditing(true);0"); await p.until(settled); await mouse(p, [[844, 540]]); assert.equal(await p.eval("sel[0]?.n"), "Trunk"); assert.ok(await allowed(p, 844, 540) > 0);
  assert.deepEqual(p.errors, []);
});

test("a filled contour without ribs is lit when it is switched on, and a part that stays dark says why", async () => {
  const p = await open(); await p.eval("window.bare=newProject('Bare');bare.mask.groups=[{n:'Leaf',g:0,poly:true,p:[[400,300],[1500,300],[1500,900],[400,900]]}];openProject(bare);setEditing(true);select([groups()[0]]);if(!rowOf(sel[0])){$('palmIn').value='new';$('palmIn').onchange()}else if(!rowOf(sel[0]).on)$('partOn').click();0"); await p.until(settled);
  assert.ok(await p.eval("groveAir.total") > 2e5); assert.equal(await p.eval("$('darkHint').hidden"), true);
  await p.eval("$('fitLeaf').value=60;$('fitLeaf').onchange();setTool('leaf')"); await mouse(p, circle(1750, 200, 40)); await p.until(settled); assert.match(await p.eval("$('darkHint').hidden?'':$('darkHint').textContent"), /no light/);
  assert.deepEqual(p.errors, []);
});

test("the editor keeps every step and leaves nothing half done", async () => {
  const p = await edit(); await p.eval("select([groups().find(s=>s.n==='Front trunk left')]);window.was=stateNow();0");
  // A move after Undo is a step of its own.
  await p.press("ArrowRight"); await p.eval("undo()"); await p.press("ArrowRight"); assert.deepEqual(await p.eval("[undoList.length,redoList.length]"), [1, 0]); await p.eval("undo()"); assert.equal(await p.eval("stateNow()===was"), true);
  // Text that is being typed stays when the map comes.
  await p.eval("change(()=>{proj.mask.dx=3});$('nameIn').focus();$('nameIn').value='Half a na';0"); await p.until(settled); assert.equal(await p.eval("$('nameIn').value"), "Half a na"); await p.eval("$('nameIn').value=sel[0].n;$('nameIn').blur()");
  // Leaves out of a trunk with a cutout selected beside it.
  await p.eval("select([groups().find(s=>s.n==='Front trunk left'),groups().find(s=>s.g===2)]);$('kindIn').value='leaf';$('kindIn').onchange();0"); await p.until(settled); assert.equal(await p.eval("rowOf(groups().find(s=>s.n==='Front trunk left')).kind"), "leaf"); await p.eval("undo()");
  // No thirteenth palm, and the part stays where it was.
  await p.eval("change(()=>{while(table().palms.length<PALMS_MAX){const q=addPalm('More');table().surfaces.push({id:freeId(table().surfaces,'s'),contour:'gone '+q.id,kind:'leaf',palm:q.id,on:false})}});select([groups().find(s=>s.n==='Front trunk left')]);window.of=palmOf(sel[0]);$('palmIn').value='new';$('palmIn').onchange();0"); assert.equal(await p.eval("palmOf(sel[0])===of&&table().palms.length===PALMS_MAX"), true); assert.match(await p.eval("$('msg').textContent"), /the most there can be/);
  assert.deepEqual(p.errors, []);
});

test("parts around another one are not joined, and parts larger than the picture are joined whole", async () => {
  const p = await open(); const ring = (from, to) => JSON.stringify([...circle(1024, 640, 300, 30, from, to), ...circle(1024, 640, 200, 30, to, from)]);
  await p.eval(`window.two=newProject('Ring');two.mask.groups=[{n:'A',g:0,poly:true,p:${ring(-1.7, 1.7)}},{n:'B',g:0,poly:true,p:${ring(1.4, 4.9)}},{n:'T',g:0,poly:true,p:[[1000,500],[1050,500],[1050,780],[1000,780]]}];openProject(two);setEditing(true);table().palms=[{id:'p1',name:'P',hub:null,role:'far'}];table().surfaces=['A','B','T'].map((n,i)=>({id:'s'+(i+1),contour:n,kind:n==='T'?'trunk':'leaf',palm:'p1',on:true}));select(groups().slice(0,2));$('joinBtn').click();0`);
  assert.equal(await p.eval("groups().length"), 3); assert.match(await p.eval("$('msg').textContent"), /Not joined: “T”/);
  await p.eval("select([groups()[2]]);drop();select(groups().slice(0,2));$('joinBtn').click();0"); assert.deepEqual(await p.eval("groups().map(s=>s.g)"), [0, 2]);
  await p.eval("undo();change(()=>{proj.mask.zoom=4;groups()[0].p=[[0,0],[1500,0],[1500,90],[0,90]];groups()[1].p=[[1400,0],[2900,0],[2900,90],[1400,90]]});select(groups().slice(0,2));window.ends=[shape(sel[0]).box[0],shape(sel[1]).box[2]];$('joinBtn').click();0");
  assert.equal(await p.eval("groups().filter(s=>s.g===0).length"), 1); assert.ok(await p.eval("Math.abs(shape(groups()[0]).box[0]-ends[0])<4&&Math.abs(shape(groups()[0]).box[2]-ends[1])<4")); assert.deepEqual(p.errors, []);
});

test("only Stop ends the show, Blackout is not lifted by the space bar, and a creature from a newer version does not stop it", async () => {
  const p = await open(); await p.eval("setPlay('show');$('tabShow').click()"); assert.equal(await p.eval("play"), "show");
  await p.eval("$('black').focus();$('black').click()"); assert.equal(await p.eval("document.activeElement===$('black')"), false); await p.eval("$('black').click()");
  await p.eval("creSet({on:true,mode:'auto'});proj.show.creatures.auto={...creatureShow0(),cast:32,kinds:['watcher','dragon']};cre.auto=proj.show.creatures.auto;proj.show.sliders.tempo=0;palmBeat=31;creWas=31;palmBeat=33;creatureFrame(.05);for(let i=0;i<60;i++)creatureFrame(.05);0"); assert.equal(await p.eval("cre.kind"), "watcher"); assert.ok((await p.eval("light()")).lit > 0);
  // B in a list is Blackout, in a name it is a letter. The mask is not edited from the projector window.
  await p.eval("setPlay('setup');setTempo(120);setEditing(true);select([groups().find(s=>s.n==='Front trunk left')]);window.key=(id,code,w)=>keyDown.call(w??window,{code,target:$(id),preventDefault(){}});key('roleIn','KeyB')"); assert.equal(await p.eval("black"), true); await p.eval("key('roleIn','KeyB');key('nameIn','KeyB')"); assert.equal(await p.eval("black"), false);
  await p.eval("projection=document.createElement('iframe');window.n=groups().length;key('stage','Delete',projection);key('stage','Space',projection);projection=null;0"); assert.deepEqual(await p.eval("[groups().length===n,space]"), [true, false]);
  assert.deepEqual(p.errors, []);
});

test("a kept project that cannot be opened is put aside and not written over", async () => {
  const p = await open(); await p.eval("keepNow().then(()=>store('readwrite',s=>{s.delete('aside');return s.put({project:'{\"format\":\"newer\"}',filed:''},'project')})).then(()=>0)"); await p.reload(); await stand(); await p.until(settled);
  assert.equal(await p.eval("proj.name"), "Palms"); assert.match(await p.eval("$('msg').textContent"), /put aside/);
  await p.eval("changed();keepNow().then(()=>keepNow()).then(()=>0)"); assert.deepEqual(await p.eval("store('readonly',s=>s.get('aside'))"), ['{"format":"newer"}']); assert.equal(await p.eval("$('asideBtn').hidden"), false); assert.match(await p.eval("store('readonly',s=>s.get('project')).then(k=>k.project)"), /treelive/);
  await p.eval("store('readwrite',s=>s.delete('aside')).then(()=>0)"); assert.deepEqual(p.errors, []);
});

test("a mask and its photo are there after a reload, black and stopped, with Blackout still on, and a saved file opens in Tree Live's reader", async () => {
  const p = await edit(); await p.eval("change(()=>{proj.mask.dx=33;proj.name='Night'});$('black').click();0"); await p.eval("keepNow().then(()=>0)"); await p.reload(); await stand(); await p.until(settled);
  assert.deepEqual(await p.eval("[proj.name,proj.mask.dx,!!proj.photo,editing,play,black,unsaved(),light().lit]"), ["Night", 33, true, false, "setup", true, true, 0]);
  const o = P.upgradeProject(JSON.parse(await p.eval("JSON.stringify(proj)"))); assert.deepEqual(o.show.sliders, base.show.sliders); assert.equal(o.show.background.inside, true);
  await p.eval("$('black').click();0"); assert.deepEqual(await p.eval("[darkReason(),light().lit]"), ["Not started", 0]); assert.deepEqual(p.errors, []);
});

