// Palms in Map: the outlines and the table that says what they are always change together, and nothing reaches the output before “Apply map”.
import assert from "node:assert/strict";
import test, { after } from "node:test";
import { GROVE } from "./grove.mjs";
import { openPage } from "./tools.mjs";

let page;
after(() => page?.close());
const IDLE = "!working&&!jobs.air&&!jobs.draft&&draftText===jobText(m,palms)";
// Mask coordinates as output pixels.
const at = (x, y) => [(x - 1024) * .9375 + 960, (y - 640) * .9375 + 540];
const both = () => page.eval("JSON.stringify([projectMask(m),palms])");
const applied = () => page.eval("JSON.stringify([air.mask,air.table])+air.map.grove.permit.reduce((n,v)=>(n*31+v)%1e9,7)");
// Every row means one contour, and every name is there once.
const whole = async () => assert.deepEqual(await page.eval("[tableFaults(projectMask(m),palms),m.groups.length-new Set(m.groups.map(s=>s.n)).size]"), [[], 0]);
async function fresh() {
  page ??= await openPage({ still: true });
  await page.eval(`showProject(upgradeProject(${GROVE}),null,false);setEditing(true);setStep(3);$('msg').textContent='';0`);
  await page.until("air.map&&" + IDLE);
}
const pick = (n) => page.eval(`pickWhole(m.groups.find(s=>s.n===${JSON.stringify(n)}));sync();0`);

test("a palm project opens applied, with its tools, and a tree keeps its own", async () => {
  await fresh();
  assert.deepEqual(await page.eval("[!!worker,hasDraft(),outMode,syphon,document.body.classList.contains('palms'),$('outAlign').hidden,getComputedStyle($('drawTrunk')).display==='none'||!$('drawTrunk').offsetParent,!!$('palmDrawLeaf').offsetParent]"), [true, false, "program", false, true, false, true, true]);
  await whole();
  await page.eval("showProject(newProject('Tree'),null,false);setEditing(true);setStep(3);0");
  assert.deepEqual(await page.eval("[palms,$('outAlign').hidden,!!$('drawTrunk').offsetParent,!!$('palmDrawLeaf').offsetParent,document.body.classList.contains('kit-palm')]"), [null, true, true, false, false]);
});

test("a leaf moves by hand in the draft only; Undo, Redo, Discard and Apply take the table along", async () => {
  await fresh();
  const was = await both(), out = await applied();
  const [x, y] = at(1000, 260);
  await page.click("#stage", x - 14, y, 1, [40, 10]);
  assert.equal(await page.eval("choose().n"), "Hanging leaf");
  const moved = await both();
  assert.notEqual(moved, was);
  await page.eval("palmEdit(()=>{palms.fit.leaf=9;palms.wind='wind'});0");
  await page.until(IDLE);
  assert.equal(await applied(), out, "the output keeps its map");
  await page.eval("$('undo').click();0");
  assert.equal(await both(), moved);
  await page.eval("$('undo').click();0");
  assert.equal(await both(), was);
  assert.equal(await page.eval("hasDraft()"), false);
  // The button is let go with the next frame that is drawn.
  await page.until("!$('redo').disabled");
  await page.eval("$('redo').click();$('redo').click();0");
  assert.deepEqual(await page.eval("[palms.fit.leaf,palms.wind,air.table.fit.leaf,air.table.wind]"), [9, "wind", 4, "breeze"]);
  await page.eval("showDraft();$('dropDraft').click();0");
  assert.equal(await both(), was);
  await page.until("!$('undo').disabled");
  await page.eval("$('undo').click();showDraft();$('applyMap').click();0");
  await page.until("!hasDraft()");
  assert.deepEqual(await page.eval("[air.table.fit.leaf,air.table.wind,mapData===air.map]"), [9, "wind", true]);
  await page.eval("$('takeBack').click();0");
  assert.equal(await applied(), out, "Previous map brings outlines, table and light back together");
});

test("rename, copy, split, join and remove keep every part with its palm", async () => {
  await fresh();
  const was = await both();
  await pick("West · leaf 1");
  await page.eval("palmRename(choose(),'Broken frond');0");
  assert.equal(await page.eval("rowFor(choose()).id+palmIdOf(choose())"), "s4wc");
  await whole();
  assert.equal(await page.eval("palmRename(choose(),'East · leaf 1');choose().n"), "Broken frond", "no second one of a name");
  await page.eval("$('palmCopy').click();0");
  assert.deepEqual(await page.eval("[choose().n,palmIdOf(choose()),rowFor(choose()).on]"), ["Broken frond 2", "wc", true]);
  await whole();
  await page.eval("pickSet(new Map(m.groups.filter(s=>/^Broken/.test(s.n)).map(s=>[s,everyPoint(s)])),m.groups[0],0);sync();$('palmJoin').click();0");
  assert.deepEqual(await page.eval("[m.groups.filter(s=>/^Broken/.test(s.n)).length,rowFor(choose()).kind,palmIdOf(choose())]"), [1, "leaf", "wc"]);
  await whole();
  await pick("West trunk");
  await page.eval("palmSplit(choose(),[[440,880],[480,880],[520,880]]);0");
  assert.deepEqual(await page.eval("m.groups.filter(s=>/^West trunk/.test(s.n)).map(s=>[s.n,rowFor(s).kind,palmIdOf(s)])"), [["West trunk", "trunk", "w"], ["West trunk 2", "trunk", "w"]]);
  await whole();
  await pick("West · rib 2");
  await page.press("Delete");
  assert.equal(await page.eval("palms.guides.some(r=>r.line==='West · rib 2')||m.groups.some(s=>s.n==='West · rib 2')"), false);
  await whole();
  while (await page.eval("historyStack.length")) { await page.eval("$('undo').click();0"); await whole(); }
  assert.equal(await both(), was);
});

test("a whole palm moves, turns and is copied with its centre and ribs, and what is locked stays", async () => {
  await fresh();
  await page.eval("palmWhole('wc');0");
  const place = "[palmById('wc').hub,m.groups.find(s=>s.n==='West · leaf 2').p[0],m.groups.find(s=>s.n==='West · rib 2').p[0],m.groups.find(s=>s.n==='East · leaf 2').p[0]].map(p=>p.slice(0,2))", was = await page.eval(place);
  const [x, y] = at(480, 500);
  const scale = await page.eval("stage.width/stage.getBoundingClientRect().width");
  await page.click("#stage", x + 100, y + 68, 1, [32, -16]);
  const now = await page.eval(place), d = [32 * scale / .9375, -16 * scale / .9375];
  now.forEach((p, i) => p.forEach((v, j) => assert.ok(Math.abs(v - was[i][j] - (i < 3 ? d[j] : 0)) < 1.5, `${i} ${v} ${was[i][j]}`)));
  assert.equal(await page.eval("picked.palm"), "wc");
  await page.press("ArrowRight");
  assert.ok((await page.eval(place))[0][0] > now[0][0]);
  await page.eval("$('undo').click();$('undo').click();0");
  assert.deepEqual(await page.eval(place), was);
  await page.eval("m.groups.find(s=>s.n==='West · leaf 2').lock=true;palmWhole('wc');palmTurn(1.2,.1);0");
  const turned = await page.eval(place);
  assert.deepEqual([turned[0], turned[1]], [was[0], was[1]], "the centre holds, and so does the locked leaf");
  assert.notDeepEqual(turned[2], was[2]);
  await page.eval("$('palmCopy').click();0");
  assert.deepEqual(await page.eval("[palms.palms.at(-1).name,partsIn(palms.palms.at(-1).id).length,!!palms.palms.at(-1).hub]"), ["West copy", 12, true]);
  await whole();
  await page.eval("palmRemove(palms.palms.at(-1).id);palmRemove('wc');0");
  assert.equal(await page.eval("!!palmById('wc')"), true, "a palm with a locked part is not removed");
});

test("a leaf drawn in one go joins the palm it lies at, gets ribs to look at, and a cutout darkens", async () => {
  await fresh();
  const n = await page.eval("m.groups.length");
  await page.press("KeyD");
  const arc = (cx, cy, rx, ry) => Array.from({ length: 41 }, (_, i) => at(cx + rx * Math.cos(i / 40 * 2 * Math.PI), cy + ry * Math.sin(i / 40 * 2 * Math.PI)));
  await page.trace(arc(1000, 760, 180, 60));
  assert.deepEqual(await page.eval("[m.groups.length>" + (n + 1) + ",palmKind(m.groups[" + n + "]),palmFresh.length>0,!$('palmFresh').hidden,palmTool.what]"), [true, "leaf", true, true, "leaf"]);
  await whole();
  await page.until(IDLE);
  assert.ok(await page.eval(`palmLit().get(rowFor(m.groups[${n}]).id)>2000`), "it is lit in the draft");
  await page.eval("$('palmDropRibs').click();0");
  assert.equal(await page.eval("m.groups.length"), n + 1);
  await page.until(IDLE);
  await page.eval("palmEdit(()=>{const l=m.groups.filter(ribFor);m.groups=m.groups.filter(s=>!l.includes(s));palmGone(l)});0");
  await page.until(IDLE);
  assert.match(await page.eval("palmWarnings().filter(w=>w.s?.n==='Hanging leaf').map(w=>w.text).join()"), /no rib is near it/);
  await page.eval("$('palmDrawLeaf').click();0");
  await page.press("KeyC");
  const lit = "draftMap.grove.permit[Math.round(" + at(480, 1000)[1] + ")*1920+Math.round(" + at(480, 1000)[0] + ")]";
  assert.ok(await page.eval(lit) > 0);
  await page.trace(arc(480, 1000, 60, 40));
  assert.equal(await page.eval("palmKind(m.groups.at(-1))"), "hole");
  await page.until(IDLE);
  assert.equal(await page.eval(lit), 0);
  await page.press("Escape");
  await page.eval("$('undo').click();0");
  await page.until(IDLE);
  assert.ok(await page.eval(lit) > 0);
});

test("the edge of a leaf is redrawn between two places on it", async () => {
  await fresh();
  await pick("Hanging leaf");
  await page.press("KeyE");
  const area = "palmKit.area(curveOf(m.groups.find(s=>s.n==='Hanging leaf')))", was = await page.eval(area);
  await page.trace([[1000 - 30, 190], [1000 - 130, 220], [1000 - 130, 300], [1000 - 40, 330]].flatMap(([x, y], i, l) => { const n = l[i + 1]; return n ? Array.from({ length: 8 }, (_, k) => at(x + (n[0] - x) * k / 8, y + (n[1] - y) * k / 8)) : [at(x, y)]; }));
  assert.ok(await page.eval(area) > was * 1.1, `${was} ${await page.eval(area)} ${await page.eval("$('msg').textContent")}`);
  await whole();
});

test("on and off is saved, Solo is not, and the dim mask shows what was asked for", async () => {
  await fresh();
  await page.eval("palmSwitch(palms.surfaces.filter(r=>r.palm==='ec'),false,'ec');0");
  assert.equal(await page.eval("palms.surfaces.filter(r=>r.palm==='ec'&&r.on).length"), 0);
  await page.eval("palmSwitch(palms.surfaces.filter(r=>r.palm==='ec'),true,'ec');0");
  await page.until(IDLE);
  await page.eval("setOut('align');palmSolo='w';0");
  assert.deepEqual(await page.eval("[outMode,alignRows(),JSON.stringify(snapshot()).includes('palmSolo')]"), ["align", [0], false]);
  await page.eval("palmSolo='';0");
  assert.equal(await page.eval("alignRows()"), null);
  await page.eval("palmAim='part';pickWhole(m.groups.find(s=>s.n==='West · leaf 3'));0");
  assert.deepEqual(await page.eval("alignRows().map(i=>palms.surfaces[i].contour)"), ["West · leaf 3"]);
  const a = await page.eval("[...palmNumbers(draftMap,palms,0,[0,0,0,1])].slice(PALM_AIM)");
  assert.deepEqual(a.slice(0, 4), [1, 1, 1, 0]);
  await page.eval("$('black').click();0");
  assert.equal(await page.eval("outMode+outLevel(1)"), "program0", "Blackout ends it");
  await page.eval("$('black').click();0");
});

test("rows that mean nothing or two things give no light, and are settled by hand", async () => {
  await fresh();
  await page.eval(`(()=>{const p=${GROVE};p.mask.groups.find(s=>s.n==='West · leaf 2').n='West · leaf 1';p.player.surfaces.push({id:'x1',contour:'Gone',kind:'leaf',palm:'wc',on:true});showProject(upgradeProject(p),null,false);setEditing(true);setStep(3)})();0`);
  await page.until("air.map&&" + IDLE);
  const lit = (n) => page.eval(`air.map.grove.lit[palms.surfaces.findIndex(r=>r.contour===${JSON.stringify(n)})]`);
  assert.deepEqual([await lit("West · leaf 1"), await lit("Gone"), await lit("West · leaf 2")], [0, 0, 0]);
  assert.ok(await lit("West · leaf 3") > 1000);
  const said = await page.eval("palmWarnings().map(w=>w.text).join('|')");
  assert.match(said, /2 contours are called/); assert.match(said, /“Gone” is not in the mask/);
  await page.eval("[...document.querySelectorAll('#palmFixList button')].filter(b=>b.textContent==='Forget').forEach(b=>b.click());0");
  await page.eval("[...document.querySelectorAll('#palmFixList button')].find(b=>b.textContent==='Rename copies').click();0");
  for (let i = 0; i < 3; i++) await page.eval("[...document.querySelectorAll('#palmFixList button')].find(b=>b.textContent==='Forget')?.click();0");
  await page.until(IDLE);
  await whole();
  assert.ok(await page.eval("palmLit().get('s4')>1000"), "the first one keeps the name and is lit");
});

test("a tree becomes palms only when asked, as a draft, and goes back", async () => {
  await fresh();
  await page.eval(`(()=>{const p=${GROVE};delete p.player;p.name='Palms.treelive';showProject(upgradeProject(p),null,false);setEditing(true);setStep(5)})();0`);
  await page.until("air.map&&" + IDLE);
  assert.deepEqual(await page.eval("[palms,!!air.map.grove]"), [null, false], "neither its name nor its shapes make it one");
  await page.eval("$('toPalms').click();0");
  await page.until(IDLE);
  assert.deepEqual(await page.eval("[!!draftMap.grove,air.table,!!air.map.grove,hasDraft(),palms.surfaces.length,palms.guides.length]"), [true, null, false, true, 16, 13]);
  assert.match(await page.eval("$('msg').textContent"), /In the draft these outlines are palms now/);
  await page.eval("$('undo').click();0");
  assert.deepEqual(await page.eval("[palms,hasDraft()]"), [null, false]);
  await page.until("!$('redo').disabled");
  await page.eval("$('redo').click();showDraft();$('applyMap').click();0");
  await page.until("!hasDraft()");
  assert.deepEqual(await page.eval("[!!air.map.grove,snapshot().player.surfaces.length]"), [true, 16]);
  await page.eval("setStep(5);$('toTree').click();0");
  await page.until(IDLE);
  await page.eval("showDraft();$('applyMap').click();0");
  await page.until("!hasDraft()");
  assert.deepEqual(await page.eval("['player' in snapshot(),!!air.map.grove,m.groups.length]"), [false, false, 30]);
});

test("a waiting draft is saved with its own table, and opens as it was", async () => {
  await fresh();
  await pick("Hanging leaf");
  await page.eval("palmRename(choose(),'Curtain');palmEdit(()=>{palms.fit.trunk=7;choose().p[0][0]+=20});0");
  const draft = await both(), out = await applied(), file = await page.eval("JSON.stringify(snapshot())");
  await page.eval(`openText(${JSON.stringify(file)},'Grove.treelive').then(()=>1)`);
  await page.until("air.map&&" + IDLE);
  assert.equal(await both(), draft); assert.equal(await applied(), out);
  // From a version that knows no palms: the draft comes without a table. Its outlines are not taken for the applied ones.
  await page.eval(`(()=>{const p=${file};delete p.draft.player;return openText(JSON.stringify(p),'Old.treelive').then(()=>1)})()`);
  await page.until("air.map&&" + IDLE);
  assert.equal(await applied(), out);
  assert.deepEqual(await page.eval("palms.surfaces.filter((r,i)=>r.on!==air.table.surfaces[i].on).map(r=>r.contour)"), ["Hanging leaf"]);
  assert.match(await page.eval("$('msg').textContent"), /older version/);
  assert.equal(page.errors.length, 0, page.errors.join("\n"));
});

test("nothing of another venue is seen while a project comes in, and a map that fails leaves the output as it is or black", async () => {
  await fresh();
  await page.eval("window.held=[];window.realPost=worker.postMessage.bind(worker);worker.postMessage=x=>{held.push(x)};window.answer=()=>accept(mapsOf(held.shift()));0");
  await page.eval(`showProject(upgradeProject({...${GROVE},id:projectId()}),null,false);0`);
  assert.deepEqual(await page.eval("[venueDark,outLevel(0),outLevel(1),air.map,outputState().what]"), [true, 0, 0, null, "Black · preparing"]);
  // To a tree and on to a third one while the first map is still being made: only the last one counts.
  await page.eval(`showProject(newProject('Tree'),null,false);showProject(upgradeProject({...${GROVE},id:projectId()}),null,false);window.last=epoch;0`);
  await page.eval("answer();0");
  assert.deepEqual(await page.eval("[venueDark,air.map]"), [true, null], "a late answer for another project is dropped");
  await page.eval("while(held.length)answer();0");
  assert.deepEqual(await page.eval("[venueDark,!!air.map.grove,outLevel(0)>0]"), [false, true, true]);
  const out = await applied();
  await page.eval("setEditing(true);setStep(3);palmEdit(()=>{palms.fit.leaf=12});queueField();held.length=0;accept({error:'out of memory'});0");
  assert.equal(await applied(), out);
  assert.match(await page.eval("$('msg').textContent"), /could not be made/);
  await page.eval(`showProject(upgradeProject({...${GROVE},id:projectId()}),null,false);held.length=0;accept({error:'broken'});0`);
  assert.deepEqual(await page.eval("[outLevel(0),outputState().what,$('mapStatus').textContent]"), [0, "Black · no map", "Map fault"]);
  // Many edits while one map is made: only the first and the last are computed.
  await page.eval(`showProject(upgradeProject({...${GROVE},id:projectId()}),null,false);while(held.length)answer();setEditing(true);setStep(3);0`);
  await page.eval("window.asked=0;worker.postMessage=x=>{asked++;held.push(x)};for(let i=5;i<25;i++){palms.fit.leaf=i;queueField()}0");
  await page.eval("while(held.length)answer();0");
  assert.deepEqual(await page.eval("[asked,JSON.parse(draftText).table.fit.leaf]"), [2, 24]);
  await page.eval("worker.postMessage=realPost;0");
});

test("the owners of a part go with it through rename, copy, split and join, and a join of different owners asks which to keep", async () => {
  await fresh();
  const own = () => page.eval("palms.surfaces.filter(r=>/^(Broken|West . leaf 1)/.test(r.contour)).map(r=>[r.light,r.creature,r.ribs])");
  await page.eval("palmEdit(()=>{Object.assign(palms.surfaces.find(r=>r.contour==='West · leaf 1'),{light:'ec',creature:'h',ribs:'own'})});0");
  assert.equal(await page.eval("hasDraft()"), true, "an owner waits in the draft like an outline");
  await pick("West · leaf 1");
  await page.eval("palmRename(choose(),'Broken frond');$('palmCopy').click();0");
  assert.deepEqual(await own(), [["ec", "h", "own"], ["ec", "h", "own"]]);
  const both2 = "pickSet(new Map(m.groups.filter(s=>/^Broken/.test(s.n)).map(s=>[s,everyPoint(s)])),m.groups[0],0);sync();$('palmJoin').click();0", ask = () => page.eval("[$('palmAsk').hidden,[...$('palmAskList').children].map(b=>b.textContent)]");
  await page.eval("palmEdit(()=>{palms.surfaces.find(r=>r.contour==='Broken frond 2').light='wc'});" + both2);
  assert.equal((await own()).length, 2, "nothing is joined before somebody chose");
  assert.deepEqual(await ask(), [false, ["Light of East, creature of Hanging, own ribs", "Light of West, creature of Hanging, own ribs", "Do not join"]]);
  await page.eval("$('palmAskList').lastChild.click();0");
  assert.deepEqual([(await own()).length, (await ask())[0]], [2, true]);
  await page.eval(both2 + ";$('palmAskList').children[1].click();0");
  assert.deepEqual([await own(), (await ask())[0]], [[["wc", "h", "own"]], true]);
  // The question goes with the selection it is about.
  await page.eval("$('undo').click();" + both2);
  await pick("East · leaf 1");
  assert.equal((await ask())[0], true);
  await page.eval("$('undo').click();" + both2);
  assert.deepEqual(await own(), [["ec", "h", "own"]]);
  const [x, y] = await page.eval("(c=>[c.reduce((s,p)=>s+p[0],0)/c.length,c.reduce((s,p)=>s+p[1],0)/c.length])(choose().p)");
  await page.eval(`palmSplit(choose(),[[${x},${y - 400}],[${x},${y}],[${x},${y + 400}]]);0`);
  assert.deepEqual(await own(), [["ec", "h", "own"], ["ec", "h", "own"]]);
  await page.eval("while(historyStack.length)$('undo').click();0");
});

test("a palm that is gone leaves its id to no other one, and its copy has the same bindings", async () => {
  await fresh();
  const r = await page.eval(`(()=>{const out=[];palmEdit(()=>{const p=addPalm('New');p.canopy={...canopy0(),rig:'spirit'};out.push(p.id);palms.surfaces[0].light=p.id});
    palmEdit(()=>{palms.palms.pop()});palmEdit(()=>{out.push(addPalm('Newer').id)});return out})()`);
  assert.notEqual(r[0], r[1]);
  await page.eval("while(historyStack.length)$('undo').click();palmEdit(()=>{palms.palms.find(p=>p.id==='wc').canopy={...canopy0(),rig:'watcher',zone:2}});palmWhole('wc');$('palmCopy').click();0");
  assert.deepEqual(await page.eval("palms.palms.filter(p=>p.canopy).map(p=>[p.name,p.canopy.rig,p.canopy.zone])"), [["West", "watcher", 2], ["West copy", "watcher", 2]]);
  await page.eval("while(historyStack.length)$('undo').click();0");
});

test("bindings make the file version 4, also when only the draft has them; a compatible copy goes without and leaves the project alone", async () => {
  await fresh();
  assert.equal(await page.eval("snapshot().version"), 3);
  await page.eval("palmEdit(()=>{palms.surfaces[0].light='ec'});0");
  assert.deepEqual(await page.eval("(p=>[p.version,!!p.draft,projectProblem(p),upgradeProject(p).draft.player.surfaces[0].light])(snapshot())"), [4, true, "", "ec"]);
  assert.deepEqual(await page.eval("(({project:p,left})=>[p.version,left,projectProblem(p),p.draft.player.surfaces[0].light??null,palms.surfaces[0].light])(compatibleCopy(snapshot()))"),
    [3, ["who lights and sits on which part"], "", null, "ec"]);
  await page.eval("while(historyStack.length)$('undo').click();0");
  assert.equal(await page.eval("snapshot().version"), 3);
});

const choose = (id, v) => page.eval(`$('${id}').value=${JSON.stringify(v)};$('${id}').onchange();0`);
const canopy = (id) => page.eval(`palmById('${id}').canopy??null`);
const drained = () => page.eval("while(historyStack.length)$('undo').click();0");

test("a palm gets its zone, light, creature and character in Map, in the draft only, and back at the start the project is as it was", async () => {
  await fresh();
  const was = await both(), out = await applied();
  await page.eval("palmWhole('wc');0");
  await choose("cvRig", "watcher"); await choose("cvZone", "2"); await choose("cvCharacter", "shy");
  assert.deepEqual(await canopy("wc"), { zone: 2, follow: null, centre: null, rig: "watcher", offset: [0, 0], scale: 80, small: false, phase: .35, delay: .65, gain: 100, character: "shy", blink: 180 });
  await page.until(IDLE);
  assert.equal(await applied(), out, "nothing of it is on the output");
  assert.deepEqual(await page.eval("[air.table.palms.some(p=>p.canopy),boundOf(draftMap).objects[3].zone,boundOf(draftMap).objects[3].anchor.blink,snapshot().version,projectProblem(snapshot())]"), [false, 2, 180, 4, ""]);
  // One slider is one step of Undo, from where it was taken.
  const steps = await page.eval("historyStack.length");
  await page.eval("$('cvDelay').onpointerdown({type:'pointerdown'});for(const v of [1,2,3]){$('cvDelay').value=v;$('cvDelay').oninput()}0");
  assert.deepEqual(await page.eval("[historyStack.length,palmById('wc').canopy.delay,palmById('wc').canopy.character]"), [steps + 1, 3, "shy"]);
  await page.eval("$('undo').click();0");
  assert.equal((await canopy("wc")).delay, .65);
  // Applied, it goes out; the earlier map brings it back.
  await page.until(IDLE);
  await page.eval("$('applyMap').click();0");
  await page.until("!hasDraft()&&mapData===air.map");
  assert.equal(await page.eval("boundOf(mapData).objects[3].anchor.rig"), "watcher");
  await page.eval("palmWhole('wc');0");
  await choose("cvRig", "none"); await choose("cvZone", ""); await choose("cvCharacter", "");
  assert.equal(await canopy("wc"), null, "nothing is left to write");
  assert.equal(await both(), was);
  await page.until("!$('dropDraft').disabled");
  await page.eval("$('dropDraft').click();0");
  assert.equal((await canopy("wc")).rig, "watcher");
});

test("a palm that follows another takes its followers along, and what names a palm that is gone can be cleared", async () => {
  await fresh();
  await page.eval("palmWhole('w');0");
  await choose("cvFollow", "wc");
  await page.eval("palmWhole('wc');0");
  assert.equal(await page.eval("[...$('cvFollow').options].find(o=>o.value==='w').disabled"), true, "nobody follows a follower");
  await choose("cvFollow", "ec");
  assert.deepEqual([(await canopy("wc")).follow, (await canopy("w")).follow], ["ec", "ec"]);
  assert.match(await page.eval("$('msg').textContent"), /West stem/);
  await page.until(IDLE);
  assert.deepEqual(await page.eval("palmUnbound()"), []);
  await page.eval("palmRemove('ec');0");
  await page.until(IDLE);
  await page.eval("palmWhole('wc');0");
  assert.deepEqual(await page.eval("[palmUnbound().map(w=>w.about),$('cvFault').hidden,$('cvFollow').selectedOptions[0].textContent]"), [["w", "wc"], false, "A palm that is not there"]);
  await page.eval("[...$('palmFixList').querySelectorAll('button')].filter(b=>b.textContent==='Clear')[0].click();0");
  assert.deepEqual([await canopy("w"), (await canopy("wc")).follow], [null, "ec"]);
  await drained();
});

test("a part takes the light and creature of another palm; its own ribs only show at once what would go dark", async () => {
  await fresh();
  const row = (n) => page.eval(`palms.surfaces.find(r=>r.contour===${JSON.stringify(n)})`), was = await both(), out = await applied();
  await pick("West · leaf 1");
  await choose("palmLightOf", "ec"); await choose("palmCastOf", "h");
  assert.deepEqual([(await row("West · leaf 1")).light, (await row("West · leaf 1")).creature], ["ec", "h"]);
  await choose("palmLightOf", ""); await choose("palmCastOf", "");
  assert.equal(await both(), was, "none of it is left in the file");
  // Two parts that differ show no choice, and one choice is for both.
  await choose("palmLightOf", "ec");
  await page.eval("pickSet(new Map(m.groups.filter(s=>/^West . leaf [12]$/.test(s.n)).map(s=>[s,everyPoint(s)])),m.groups.find(s=>s.n==='West · leaf 1'),0);sync();0");
  assert.equal(await page.eval("$('palmLightOf').selectedIndex"), -1);
  await choose("palmLightOf", "h");
  assert.deepEqual([(await row("West · leaf 1")).light, (await row("West · leaf 2")).light], ["h", "h"]);
  await drained();
  // The hanging leaf is given to the west crown: its own rib is no longer one of its palm.
  await pick("Hanging leaf");
  await page.eval("rowFor(choose()).palm='wc';sync();0");
  await page.until(IDLE);
  const lit = await page.eval("palmLit().get(rowFor(choose()).id)");
  assert.ok(lit > 2000);
  assert.equal(await page.eval("$('palmLost').hidden"), true);
  await page.eval("$('palmOwnRibs').click();0");
  await page.until(IDLE);
  assert.equal((await row("Hanging leaf")).ribs, "own");
  const [left, dark, marked, hidden, text] = await page.eval("[palmLit().get(rowFor(choose()).id),palmSeen.dark.get(rowFor(choose()).id),draftMap.grove.lost.length,$('palmLost').hidden,$('palmLost').textContent]");
  assert.deepEqual([left + dark, marked, hidden], [lit, dark, false], "every pixel that goes dark is counted and marked");
  assert.ok(dark > 1000, `${dark}`);
  assert.match(text, /% of it goes dark/);
  assert.equal(await applied(), out);
  await page.eval("showProject(newProject('Tree'),null,false);0");
});

test("In front and Behind say which leaf a shared place belongs to, and are off where they change nothing", async () => {
  await fresh();
  // A copy of a leaf lies on the first one but for 36 pixels, and is in front.
  await pick("West · leaf 1");
  await page.eval("$('palmCopy').click();0");
  await page.until(IDLE);
  const ids = await page.eval("[palms.surfaces.find(r=>r.contour==='West · leaf 1').id,rowFor(choose()).id]");
  const lit = () => page.eval(`${JSON.stringify(ids)}.map(i=>palmLit().get(i))`), [a, b] = await lit();
  assert.deepEqual(await page.eval("[$('palmFront').disabled,$('palmBack').disabled]"), [true, false]);
  await page.eval("$('palmBack').click();0");
  await page.until(IDLE);
  const [c, d] = await lit();
  assert.ok(c > a && d < b, `${[a, b, c, d]}`);
  assert.equal(c + d, a + b, "the light itself is where it was");
  assert.deepEqual(await page.eval("[$('palmFront').disabled,$('palmBack').disabled]"), [false, true]);
  await whole();
  await drained();
});

test("the creature is placed with a click, goes with its crown, and Suggest leaves alone what was set by hand", async () => {
  await fresh();
  await page.eval("palmWhole('wc');0");
  await choose("cvRig", "spirit");
  await page.eval("$('cvSeat').click();0");
  const [x, y] = at(500, 460);
  await page.click("#stage", x, y);
  const [ox, oy] = (await canopy("wc")).offset;
  assert.ok(Math.abs(ox - 20) < 2 && Math.abs(oy + 40) < 2, `${ox} ${oy}`);
  assert.equal(await page.eval("palmTool"), null);
  await page.eval("palmTurn(1,Math.PI/2);0");
  const turned = (await canopy("wc")).offset;
  assert.ok(Math.abs(turned[0] + oy) < .1 && Math.abs(turned[1] - ox) < .1, `${turned}`);
  await page.eval("$('undo').click();$('cvSeatBack').click();0");
  assert.deepEqual((await canopy("wc")).offset, [0, 0]);
  await page.until(IDLE);
  const mine = await canopy("wc");
  await page.eval("$('palmSuggest').click();0");
  assert.deepEqual(await canopy("wc"), mine);
  assert.deepEqual([(await canopy("ec")).rig, (await canopy("w")).follow, (await canopy("e")).follow], ["watcher", "wc", "ec"]);
  await page.until(IDLE);
  assert.deepEqual(await page.eval("palmUnbound()"), []);
  await page.eval("$('undo').click();0");
  assert.deepEqual([await canopy("ec"), await canopy("wc")], [null, mine], "one step of Undo");
  await drained();
});
