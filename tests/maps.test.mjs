// No frame is made of two maps: a map carries the table it was made from, every frame names its map, and page and output change together.
import assert from "node:assert/strict";
import path from "node:path";
import test, { after } from "node:test";
import { GROVE, groveMask, groveTable } from "./grove.mjs";
import { ROOT, SOURCES, groveAtlas, openPage, run, tempDir } from "./tools.mjs";

let page;
after(() => page?.close());
const IDLE = "!working&&!jobs.air&&!jobs.draft&&draftText===jobText(m,palms)";
async function fresh() {
  page ??= await openPage({ still: true, native: true });
  // The numbers of the maps that went out, in a list of their own: the bridge keeps the last 200 messages, and frames push the maps out of it within seconds.
  await page.eval("if(!window.mapLog){window.mapLog=[];window.mapNos=()=>mapLog;const t=webkit.messageHandlers.tree,real=t.postMessage;t.postMessage=m=>{if(m.kind==='atlas')mapLog.push(m.no);return real.call(t,m)}}0");
  await page.eval(`window.slow=false;if(black)$('black').click();showProject(upgradeProject(${GROVE}),null,false);setEditing(true);setStep(3);0`);
  await page.until("air.map&&" + IDLE);
  if (!(await page.eval("syphon"))) await page.eval("$('syphon').click();0");
  await page.until("syphon&&!mapNext&&mapData===air.map&&!venueDark");
  // It is packed first, and goes out a moment later.
  await page.until("mapLog.includes(mapData.no)");
  // From here on this test answers for the app.
  await page.eval("window.slow=true;window.answered=mapData.no;sent.length=0;window.oneFrame=()=>{sending=false;sent=sent.filter(m=>m.kind==='atlas');frame((last||1000)+16);return sent.findLast(m=>m.kind==='frame')};mapLog.length=0;0");
}
const change = async (n) => {
  await page.eval(`palmEdit(()=>{palms.fit.leaf=${n};palms.palms.find(p=>p.id==='wc').role='${n % 2 ? "far" : "left"}'});0`);
  await page.until(IDLE);
  await page.eval("showDraft();$('applyMap').click();0");
  await page.until("!hasDraft()");
};

test("the app draws a frame only on the map it was made for, and the latest map wins", () => {
  const exe = path.join(tempDir(), "maps");
  run("clang++", ["-std=c++17", `-I${SOURCES}`, path.join(ROOT, "tests/maps.cpp"), "-o", exe]);
  assert.equal(run(exe, []), "");
});

test("until the app has a new map, page and frames stay with the one before, and its table", async () => {
  await fresh();
  const was = await page.eval("mapData.no");
  await change(9);
  await page.until("mapNos().length===1");
  assert.deepEqual(await page.eval("(f=>[f.map,f.v[FRAME['show.master']]>0,mapData===air.map,mapData.table.fit.leaf,air.table.fit.leaf])(oneFrame())"), [was, true, false, 4, 9]);
  await page.eval("mapReady(mapNos()[0]);0");
  assert.deepEqual(await page.eval("(f=>[f.map===mapNos()[0],mapData===air.map,mapData.table.fit.leaf,mapData.table.palms[3].role])(oneFrame())"), [true, true, 9, "far"]);
  assert.equal(await page.eval("mapsOf===mapsOf&&JSON.stringify(mapData.table)===JSON.stringify(tableShape(air.table))"), true);
});

test("Apply after Apply: every map that arrives is newer than the one shown, the last one stays, and Previous map comes with a new number", async () => {
  await fresh();
  // One after the other: a map that is replaced while it is still being packed is not sent at all.
  for (const [i, n] of [5, 6, 7].entries()) { await change(n); await page.until(`mapNos().length===${i + 1}`); }
  const [a, b, c] = await page.eval("mapNos()");
  assert.ok(a < b && b < c);
  await page.eval(`mapReady(${b});0`);
  assert.deepEqual(await page.eval("[mapData.no,mapData.table.fit.leaf,oneFrame().map]"), [b, 6, b]);
  await page.eval(`mapReady(${a});0`);
  assert.equal(await page.eval("oneFrame().map"), b, "a late answer takes nothing back");
  await page.eval(`mapReady(${c});0`);
  assert.deepEqual(await page.eval("[oneFrame().map,mapData===air.map,mapNext]"), [c, true, null]);
  await page.eval("showDraft();$('takeBack').click();0");
  await page.until("mapNos().length===4");
  const d = await page.eval("mapNos()[3]");
  assert.ok(d > c);
  await page.eval(`mapReady(${d});0`);
  assert.deepEqual(await page.eval("[oneFrame().map,mapData.table.fit.leaf]"), [d, 6]);
});

test("a refused map changes nothing, Blackout does not wait, and another project is black until its map is there", async () => {
  await fresh();
  const was = await page.eval("mapData.no");
  await change(8);
  await page.until("mapNos().length===1");
  await page.eval("mapRefused(mapNos()[0]);0");
  assert.deepEqual(await page.eval("[oneFrame().map,mapNext,mapData.table.fit.leaf]"), [was, null, 4]);
  await change(12);
  await page.until("mapNos().length===2");
  assert.equal(await page.eval("$('black').click(),oneFrame().v[FRAME['show.master']]"), 0);
  await page.eval("$('black').click();mapReady(mapNos()[1]);0");
  assert.ok(await page.eval("oneFrame().v[FRAME['show.master']]>0&&mapData===air.map"));
  await page.eval(`showProject(upgradeProject(${GROVE}),null,false);0`);
  await page.until("mapNos().length===3");
  assert.deepEqual(await page.eval("[oneFrame().v[FRAME['show.master']],venueDark]"), [0, true]);
  await page.eval("mapReady(mapNos()[2]);0");
  assert.ok(await page.eval("oneFrame().v[FRAME['show.master']]>0&&!venueDark"));
  assert.deepEqual(page.errors, []);
});

test("with a refused map the circles, the grips and the test picture stay those of the map that is out", async () => {
  await fresh(); await page.eval("oneFrame();0");
  const seen = "(f=>[f.map,JSON.stringify(airCircles().list),creMap===mapData,creHolds.length,f.v[FRAME['show.white']]])(oneFrame())", was = await page.eval(seen);
  await page.eval("orbs.manual[0]=[300,300,90,90];orbs.count=1;placeOrbs();palmEdit(()=>{palms.fit.leaf=8});0"); await page.until(IDLE);
  await page.eval("showDraft();$('applyMap').click();0"); await page.until("!hasDraft()&&mapNos().length===1");
  assert.deepEqual(await page.eval(seen), was, "while it waits"); await page.eval("mapRefused(mapNos()[0]);0"); assert.deepEqual(await page.eval(seen), was, "and when it was refused");
  // A draft goes out as the white mask: not before its own map is there.
  await page.eval("palmEdit(()=>{palms.fit.leaf=11});0"); await page.until(IDLE); await page.eval("setOut('white');0"); await page.until("mapNos().length===2");
  assert.deepEqual(await page.eval(seen), was, "while the draft waits");
  await page.eval("mapReady(mapNos()[1]);0"); assert.equal(await page.eval("oneFrame().v[FRAME['show.white']]"), 1);
  await page.eval("setOut('program');0"); assert.deepEqual(page.errors, []);
});

test("when Syphon goes, the page shows the applied map at once, and after a reload the numbers go on above the old ones", async () => {
  await fresh();
  await change(10);
  await page.until("mapNos().length===1");
  const no = await page.eval("mapNos()[0]");
  await page.eval("syphonState(false,'gone');0");
  assert.equal(await page.eval("mapData===air.map&&!mapNext"), true);
  await page.reload();
  assert.ok(await page.eval(`farNo>${no}-9`));
});

test("a surface with ribs of its own keeps its light and follows no other palm", () => {
  const mask = groveMask(), leaf = mask.groups.find((s) => s.n === "West · leaf 5"), rib = mask.groups.find((s) => s.n === "West · rib 5");
  const table = groveTable(mask);
  // A palm in the same place whose only rib lies beside that of the west one: never the nearest in the middle of the leaf.
  mask.groups.push({ n: "Side rib", g: 1, poly: false, p: rib.p.map(([x, y, w]) => [x - 60, y + 75, w]) });
  table.palms.push({ id: "x", name: "Side", hub: null, role: "far" }); table.guides.push({ id: "gx", line: "Side rib", palm: "x" });
  const row = table.surfaces.find((r) => r.contour === leaf.n); row.palm = "x";
  const of = (t) => { const { grove: g } = groveAtlas(mask, t), n = t.surfaces.indexOf(t.surfaces.find((r) => r.contour === leaf.n)) + 1, by = {}; for (let i = 0; i < g.permit.length; i++) if (g.permit[i] && g.look[4 * i] >> 8 === n) { const id = g.ids[g.info[((g.look[4 * i] & 255) - 1) * 8 + 1]]; by[id] = (by[id] ?? 0) + 1; } return { by, total: g.total }; };
  const near = of(table), own = of({ ...table, surfaces: table.surfaces.map((r) => (r === row ? { ...r, ribs: "own" } : r)) });
  assert.ok(near.by.wc > 1000, "by itself it follows the nearest rib");
  assert.deepEqual(Object.keys(own.by), ["x"]);
  assert.deepEqual([own.by.x, own.total], [near.by.wc + (near.by.x ?? 0), near.total], "not one pixel is lost");
});
