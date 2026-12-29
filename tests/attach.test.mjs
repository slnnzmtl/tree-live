// A new branch joins the wood it starts at: where its start goes, how thick it may be, and what the dot at the pointer says before.
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import test, { after } from "node:test";
import { buildPage, openPage, SOURCES } from "./tools.mjs";

const read = (f) => fs.readFileSync(path.join(SOURCES, f), "utf8");
const geometry = () => new Function(["paths.js", "map-geometry.js"].map(read).join("\n") + ";return {woodNear,branchStart,within,shapeOf,polygon}")();
const near = (a, b, by = 0.6) => assert.ok(Math.abs(a - b) <= by, `${a} is not ${b}`);
/** A trunk 100 wide and a limb 20 thick that leaves it to the right. */
const tree = (more = [], on = [true, true, true, true]) => ({ on, width: [1, 1, 1, 1], groups: [
  { n: "Limb", poly: false, g: 1, p: [[1000, 500, 10], [1200, 500, 10], [1400, 500, 10]] },
  { n: "Trunk", poly: true, g: 0, p: [[950, 300], [1050, 300], [1050, 600], [1050, 900], [950, 900], [950, 600]] },
  ...more,
] });

test("a start beside wood goes into it, one inside stays, and one far away is left alone", () => {
  const { branchStart, woodNear } = geometry(), m = tree();
  const beside = branchStart(m, [1300, 518], 12, 6, false);
  assert.equal(beside.i, 0);
  near(beside.p[0], 1300); near(beside.p[1], 504);
  near(branchStart(m, [1300, 518], 12, 40, false).p[1], 500);
  assert.deepEqual(branchStart(m, [1300, 507], 12, 6, false).p, [1300, 507]);
  const trunk = branchStart(m, [940, 700], 12, 16, false);
  assert.equal(trunk.i, 1);
  assert.ok(trunk.p[0] > 960 && trunk.p[0] < 972, `${trunk.p}`);
  const far = branchStart(m, [1300, 530], 12, 6, true);
  assert.deepEqual([far.p, far.i, far.cap], [[1300, 530], -1, Infinity]);
  assert.equal(woodNear(tree([], [true, false, true, true]), [1300, 500], 12), null, "hidden wood is no wood");
});

test("where wood overlaps the trunk is the parent, then the branch the start is deepest in", () => {
  const { woodNear } = geometry(), thin = { n: "Thin", poly: false, g: 1, p: [[1250, 400, 4], [1250, 600, 4]] };
  assert.equal(woodNear(tree(), [1020, 500], 12).i, 1);
  assert.equal(woodNear(tree([thin]), [1250, 500], 12).i, 0);
  assert.equal(woodNear(tree([{ n: "Cutout", poly: true, cut: true, g: 2, p: [[1280, 480], [1320, 480], [1320, 520], [1280, 520]] }]), [1300, 500], 12).i, 0);
});

test("Fit to parent allows 70% of the wood there, whatever the widths of the zones", () => {
  const { branchStart } = geometry(), m = tree();
  near(branchStart(m, [1300, 505], 12, 16, true).cap, 7, 0.01);
  near(branchStart(m, [960, 700], 12, 60, true).cap, 35, 3);
  m.width[1] = 1.5;
  near(branchStart(m, [1300, 505], 12, 16, true).cap, 7, 0.01);
  m.groups[0].p = m.groups[0].p.map(([x, y]) => [x, y, 1]);
  assert.equal(branchStart(m, [1300, 500], 12, 16, true).cap, 1, "never less than the thinnest branch");
});

test("the start is inside the wood all around every contour of the sample, and a changed point is seen at once", () => {
  const { branchStart, within, shapeOf } = geometry(), m = JSON.parse(read("geometry.json"));
  let tried = 0;
  for (const s of m.groups.filter((s) => s.g < 2)) shapeOf(s, m.width[s.g]).line.forEach(([x, y], i) => {
    if (i % 2) return;
    for (const [dx, dy] of [[6, 0], [-6, 0], [0, 6], [0, -6]]) {
      const from = branchStart(m, [x + dx, y + dy], 12, 16, true);
      assert.ok(from.i >= 0);
      assert.ok(within(from.p, shapeOf(m.groups[from.i], m.width[m.groups[from.i].g]).line), `${s.n} at ${x + dx}, ${y + dy}`);
      tried++;
    }
  });
  assert.ok(tried > 10000, `${tried}`);
  const t = tree();
  assert.equal(branchStart(t, [1300, 560], 12, 6, false).i, -1);
  for (const p of t.groups[0].p) p[1] += 60;
  assert.equal(branchStart(t, [1300, 560], 12, 6, false).i, 0);
});

const dir = buildPage();
let page;
after(() => page?.close());
/** The tree above on step 3 of Map, with the map computed. Places below are in output pixels. */
const fresh = async (groups = tree().groups) => {
  page ??= await openPage({ still: true, keepMaps: true, dir });
  await page.eval(`brush.start=16;brush.tip=5;Object.assign(again,{free:true,branch:false});if(typeof attach==='object')attach.fit=true;createProject('blank').then(()=>{m.groups=${JSON.stringify(groups)}.map(s=>({...s,p:s.p.map(([x,y,r])=>[...inv([x,y]),...(r?[r]:[])])}));sync();document.activeElement?.blur();draw()})`);
  await page.until("!working&&!jobs.draft&&!!draftMap");
};
const at = (x, y, alt = false) => page.eval(`(()=>{const b=stage.getBoundingClientRect();stage.dispatchEvent(new PointerEvent('pointermove',{bubbles:true,altKey:${alt},clientX:b.x+(${x}*view.k+view.x)*b.width/1920,clientY:b.y+(${y}*view.k+view.y)*b.height/1080}));draw();return 0})()`);
/** What the dot shows: its colour, and the place it is at, looked up where it was painted. */
const dot = () => page.eval(`(()=>{let seen=null;const real=drawStart;drawStart=(from,u)=>{real(from,u);const p=xy(from.p),q=[p[0]*view.k+view.x,p[1]*view.k+view.y].map(Math.round);seen={p,rgb:[...ctx.getImageData(...q,1,1).data].slice(0,3)}};draw();drawStart=real;return seen})()`);
const drawn = () => page.eval("(()=>{const s=m.groups.at(-1);return {n:m.groups.length,p:s.p.map(q=>[...xy(q),q[2]])}})()");
const loose = async () => { await page.eval("draw()"); await page.until("!working&&!jobs.draft"); return page.eval("brokenNow()"); };
const green = [93, 255, 143], amber = [255, 180, 84], white = [255, 255, 255];

test("a branch traced from beside the wood is connected with it, and the dot showed the same place before", async () => {
  await fresh();
  await page.press("KeyD");
  await at(1300, 516);
  const seen = await dot();
  assert.deepEqual(seen.rgb, green);
  await page.trace([[1300, 516], [1310, 560], [1330, 620], [1370, 700]]);
  const s = await drawn();
  assert.equal(s.n, 3);
  near(s.p[0][0], seen.p[0], 0.1); near(s.p[0][1], seen.p[1], 0.1);
  assert.ok(s.p[0][1] < 510, `${s.p[0]} is inside the limb`);
  assert.ok(s.p[0][2] < 16 && s.p.at(-1)[2] <= s.p[0][2], "thinner than set, and the tip no thicker than the start");
  assert.deepEqual(await loose(), []);
  assert.equal(await page.eval("projectProblem(snapshot())"), "");
  assert.deepEqual(page.errors, []);
});

test("far from wood the dot is amber and the branch hangs loose; on that branch it is amber too", async () => {
  await fresh();
  await page.press("KeyD");
  await at(1300, 640);
  assert.deepEqual((await dot()).rgb, amber);
  await page.trace([[1300, 640], [1400, 660], [1500, 700]]);
  const s = await drawn();
  near(s.p[0][0], 1300, 1.1); near(s.p[0][1], 640, 1.1);
  assert.equal(s.p[0][2], 16);
  assert.deepEqual(await loose(), [2]);
  await at(1400, 660);
  assert.deepEqual((await dot()).rgb, amber);
});

test("the first branch of a new project is no loose one", async () => {
  await fresh([]);
  await page.press("KeyD");
  await at(900, 700);
  assert.deepEqual((await dot()).rgb, green);
});

test("Option starts exactly at the pointer, as thick as set, and its key changes the dot without the mouse", async () => {
  await fresh();
  await page.press("KeyD");
  await at(1300, 516);
  const key = (type) => page.eval(`dispatchEvent(new KeyboardEvent('${type}',{key:'Alt',code:'AltLeft'}));0`);
  await key("keydown");
  assert.deepEqual((await dot()).rgb, white);
  await key("keyup");
  assert.deepEqual((await dot()).rgb, green);
  assert.deepEqual(await page.eval("(()=>{const f=startAt(inv([1300,516]),true);return [xy(f.p).map(Math.round),f.cap===Infinity]})()"), [[1300, 516], true]);
});

test("a start that moves into the wood leaves no hook or bend, whichever way a straight line goes", async () => {
  await fresh();
  // Every 30 degrees, from below the limb and from both sides of the trunk, thin and thick.
  const worst = await page.eval(`(()=>{const out=[];
   for(const start of [5,16,40])for(const fit of [true,false])for(const [x,y] of [[1250,518],[940,750],[1060,750]])for(let a=0;a<360;a+=30){
    brush.start=start;attach.fit=fit;const c=Math.cos(a*Math.PI/180),s=Math.sin(a*Math.PI/180);
    pen={kind:'free',p:[],from:startAt(inv([x,y]),false),raw:Array.from({length:41},(_,i)=>inv([x+5*i*c,y+5*i*s]))};
    if(pen.from.i<0)out.push([999,'not snapped',x,y]);
    const l=sample(penShape().p,false).map(xy);let most=0;for(let i=1;i<l.length;i++){const u=l[i][0]-l[i-1][0],v=l[i][1]-l[i-1][1];if(Math.hypot(u,v)>.05)most=Math.max(most,Math.acos(Math.max(-1,Math.min(1,(u*c+v*s)/Math.hypot(u,v))))*180/Math.PI)}
    out.push([most,start,fit,x,y,a,Math.hypot(l.at(-1)[0]-x-200*c,l.at(-1)[1]-y-200*s)])
   }pen=null;attach.fit=true;return out.sort((a,b)=>b[0]-a[0])})()`);
  assert.equal(worst.length, 216);
  assert.ok(worst[0][0] < 25, `turned by degrees, start, fit, x, y, way: ${worst[0]}`);
  assert.ok(worst.every((w) => w[6] < 0.1), "the tip stays where it was traced");
});

test("a hand that trembles at the press gets no bump where the branch starts", async () => {
  await fresh();
  // Straight lines of 200 px with a shake of up to one pixel of the screen, after n moves on the spot. Compared with the same line without snapping.
  const rows = await page.eval(`(()=>{const out=[];let seed=11;const shake=()=>((seed=seed*16807%2147483647)/2147483647-.5)*2*W/stage.clientWidth;
   for(const n of [0,6,12,20,30]){let bent=0,all=0;
    for(const start of [5,16,40])for(const [x,y] of [[1250,518],[940,750],[1060,750]])for(let a=0;a<360;a+=30)for(let again=0;again<3;again++){
     brush.start=start;const c=Math.cos(a*Math.PI/180),s=Math.sin(a*Math.PI/180);
     const raw=[[x,y],...Array.from({length:n},()=>[x+shake(),y+shake()]),...Array.from({length:40},(_,i)=>[x+5*(i+1)*c+shake(),y+5*(i+1)*s+shake()])].map(inv);
     const bend=from=>{pen={kind:'free',p:[],from,raw};const l=sample(penShape().p,false).map(xy);let most=0,i=0;for(let j=1;j<l.length;j++){const u=l[j][0]-l[i][0],v=l[j][1]-l[i][1],d=Math.hypot(u,v);if(d<4)continue;i=j;most=Math.max(most,Math.acos(Math.max(-1,Math.min(1,(u*c+v*s)/d)))*180/Math.PI)}return most};
     all++;if(bend(startAt(raw[0],false))>bend(startAt(raw[0],true))+45)bent++
    }out.push([n,bent,all])}pen=null;return out})()`);
  console.log("moves on the spot, bent, of:", JSON.stringify(rows));
  for (const [n, bent, all] of rows) assert.ok(bent <= all * 0.01, `${bent} of ${all} bent after ${n} moves on the spot`);
  // The same with the mouse.
  await page.press("KeyD");
  await page.trace([[1250, 518], ...Array.from({ length: 20 }, (_, i) => [1250 + (i % 2 ? 1.8 : -1.8), 518 + (i % 4 < 2 ? 1.8 : -1.8)]), ...Array.from({ length: 40 }, (_, i) => [1254 + 4 * i, 514 - 4 * i])]);
  const line = await page.eval("sample(m.groups.at(-1).p,false).map(xy)");
  assert.ok(Math.max(...line.map((p) => p[1])) < 508, "nothing of its middle comes out below the limb");
});

test("a long line that comes back to its start is kept", async () => {
  await fresh();
  await page.press("KeyD");
  await page.trace(Array.from({ length: 41 }, (_, i) => [1300 + 60 * Math.sin((i / 40) * 6.2), 578 - 60 * Math.cos((i / 40) * 6.2) - (i === 40 ? 6 : 0)]));
  assert.equal(await page.eval("m.groups.length"), 3);
});

test("the dot follows the view, stays for the next branch, and is amber at once on a branch that hangs loose", async () => {
  await fresh();
  await page.press("KeyD");
  await at(1300, 640);
  await page.eval("zoom(2,[960,540]);draw()");
  const press = await page.eval("inv([(pen.at[0]-view.x)/view.k,(pen.at[1]-view.y)/view.k])");
  assert.deepEqual((await dot()).p.map(Math.round), await page.eval(`xy(${JSON.stringify(press)}).map(Math.round)`));
  await page.eval("zoom(.01);window.realPump=pump;pump=()=>{};0");
  await page.trace([[1300, 640], [1400, 660], [1500, 700]]);
  const seen = await dot();
  assert.deepEqual(seen?.rgb, amber, "on the tip, before the map with the branch is computed");
  await page.eval("pump=realPump;pump()");
  assert.deepEqual(await loose(), [2]);
  assert.deepEqual((await dot()).rgb, amber);
});

test("a click beside the wood draws nothing, nor does a line that ends where the start goes", async () => {
  await fresh();
  await page.press("KeyD");
  const { p } = await page.eval("(()=>{const f=startAt(inv([1300,518]));return {p:xy(f.p)}})()");
  for (const line of [[[1300, 518], [1300, 519]], [[1300, 518], [1300, 512], p], [[1300, 520], [1300, 511], [1300, 508]]]) {
    await page.trace(line);
    assert.deepEqual(await page.eval("[m.groups.length,historyStack.length,pen.kind,!!pen.raw]"), [2, 0, "free", false]);
  }
});

test("the first click of the pen joins the wood too, a double-click there is one point, and Undo asks again", async () => {
  await fresh();
  await page.press("KeyP");
  await at(1300, 516);
  const seen = await dot(), px = async (x, y) => page.click("#stage", x, y);
  assert.deepEqual(seen.rgb, green);
  await px(1300, 516); await px(1300, 516);
  assert.equal(await page.eval("pen.p.length"), 1);
  await px(1340, 640);
  assert.deepEqual(await page.eval("[true,false,true].map(on=>{attach.fit=on;return Math.round(penShape().p[0][2])})"), [7, 16, 7], "the box also counts for a branch under way");
  await page.press("Enter");
  const s = await drawn();
  near(s.p[0][1], seen.p[1], 1.1);
  near(s.p[0][2], 7, 0.1);
  assert.deepEqual(await loose(), []);
  await page.press("KeyP");
  await px(1300, 516);
  await page.press("Backspace");
  await px(1300, 700); await px(1400, 700);
  await page.press("Enter");
  assert.equal((await drawn()).p[0][2], 16, "nothing is left of the first start");
});

test("Fit to parent can be turned off, and this Mac remembers it", async () => {
  await fresh();
  await page.press("KeyD");
  assert.equal(await page.eval("$('fitParent').checked"), true);
  await page.eval("$('fitParent').click();0");
  await page.trace([[1300, 502], [1310, 600], [1330, 700]]);
  assert.equal((await drawn()).p[0][2], 16);
  await page.reload();
  assert.equal(await page.eval("attach.fit"), false);
  await page.eval("attach.fit=true;keepBrush();0");
});

test("waiting for a start asks for no map, paints no mask, and takes less than a frame with 150 contours", async () => {
  await fresh([tree().groups[1], ...Array.from({ length: 148 }, (_, i) => ({ n: `B ${i}`, poly: false, g: 1, p: [0, 1, 2, 3, 4].map((j) => [1000 + 60 * j, 320 + 3.8 * i + 6 * j, 9 - j]) }))]);
  await page.press("KeyD");
  await at(1100, 500);
  const [asked, painted, each] = await page.eval(`(()=>{let asked=0,painted=0;const p=pump,r=render;pump=()=>{asked++;p()};render=(...a)=>{if(a[0]===mask)painted++;r(...a)};
   const t=performance.now();for(let i=0;i<40;i++)startAt(inv([1000+i*8,330+i*13]),false);const each=(performance.now()-t)/40;
   for(let i=0;i<10;i++){pen.at=[1000+i*30,500];draw()}pump=p;render=r;return [asked,painted,each]})()`);
  assert.deepEqual([asked, painted], [0, 0]);
  assert.ok(each < 8, `${each} ms`);
  console.log(`start found in ${each.toFixed(2)} ms`);
});
