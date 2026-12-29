// Projects in the panel: new, open, save, the autosave, and what must never be lost.
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import test, { after } from "node:test";
import { ROOT, SOURCES, buildPage, openPage, tempDir } from "./tools.mjs";

const read = (f) => fs.readFileSync(path.join(ROOT, "tests/fixtures/projects", f), "utf8");
const full = JSON.parse(read("full.treelive"));
const dir = buildPage();
let page;
// A save dialog that always says yes and keeps what was written in window.files.
const DIALOG = "window.files=[];window.showSaveFilePicker=async()=>{const n=files.push('')-1;return {name:'test.treelive',createWritable:async()=>({write:async b=>{files[n]=await b.text()},close:async()=>{}})}};0";
const open = async () => {
  if (page) return;
  page = await openPage({ still: true, keepMaps: true, dir });
  await page.eval(DIALOG);
};
after(() => page?.close());

const state = () => page.eval("snapshot()");
const openFile = (o) => page.eval(`openText(${JSON.stringify(typeof o === "string" ? o : JSON.stringify(o))},'x.treelive').then(()=>'',e=>e.message)`);
// Page code that draws a branch.
const BRANCH = "penStart('branch');penAdd([900,500]);penAdd([1100,420]);penEnd();";
const create = (kind, name) => page.eval(`$('newName').value=${JSON.stringify(name)};createProject('${kind}')`);
const label = () => page.eval("$('projState').textContent");
// The editor draws its labels and buttons on the next animation frame, which may be
// seconds away here: this browser draws the show in software, and that comes first.
const drawn = () => page.eval("draw()");

test("the first start opens the sample as a project of its own", async () => {
  await open();
  assert.deepEqual(await page.eval("[proj.name,photoAt,$('projName').value,$('projState').textContent,savedProjects().length]"), ["Tripfoundation", "sample", "Tripfoundation", "Autosaved", 1]);
  assert.ok(await page.eval("m.groups.length>20&&photo.src.length>1e6"));
});

test("a new project is edited, saved, and opens again exactly as it was", async () => {
  await open();
  await create("blank", "Oak");
  await drawn();
  assert.deepEqual(await page.eval("[m.groups.length,photo.naturalWidth,editing,$('branchNo').textContent]"), [0, 0, true, "No wood drawn yet"]);
  await page.eval(BRANCH + BRANCH + "m.dx=25;sync();setEditing(false);select(7);setControl('tempo',131.5);seqEdit(d=>Object.assign(d,seqProgram('tree',4)),'tree');applyNow('tree');back.on=true;backSelect(3);orbs.shade=45;bassHit=true");
  await page.eval("saveProject()");
  const before = await state(), file = await page.eval("files.at(-1)");
  assert.equal(await label(), "Saved");
  await create("sample", "");
  assert.notDeepEqual((await state()).mask, before.mask);
  assert.equal(await openFile(file), "");
  assert.deepEqual(await state(), before);
  assert.equal(await label(), "Saved");
});

test("an edit shows as not in the file, taking it back shows Saved, and a new scene is no edit", async () => {
  await open();
  assert.equal(await openFile(full), "");
  assert.equal(await label(), "Saved");
  await page.eval("select(3);autosave()");
  assert.equal(await label(), "Saved");
  await page.eval("saveState();m.dx+=5;sync();autosave()");
  await drawn();
  assert.equal(await label(), "Autosaved");
  await page.eval("$('undo').click();autosave()");
  assert.equal(await label(), "Saved");
});

test("projects do not leak into each other, and each comes back after a new start", async () => {
  await open();
  await create("blank", "First");
  await page.eval(BRANCH + "setControl('tempo',101);orbs.count=1;route=[2,5];setControl('order','set');back.auto.pairs[0]=9;autosave()");
  const first = await state();
  await create("blank", "Second");
  const second = await state();
  assert.deepEqual([second.mask.groups, second.show.sliders.tempo, second.circles.count, second.show.background.pairs[0]], [[], 150, 5, 4]);
  await page.eval("setControl('tempo',77);tMod=true;autosave()");
  await page.reload();
  await page.eval(DIALOG);
  assert.deepEqual(await page.eval("[proj.name,num('tempo'),tMod]"), ["Second", 77, true]);
  await page.eval("listProjects();[...$('projList').children].find(d=>d.textContent.startsWith('First')).firstChild.click()");
  await page.until("proj.name==='First'");
  assert.deepEqual(await state(), first);
  assert.deepEqual(page.errors, []);
});

test("a file that is damaged, newer or something else changes nothing", async () => {
  await open();
  const before = await state();
  const count = await page.eval("localStorage.length");
  for (const [file, message] of [
    ["{", /“x.treelive” is not a Tree Live file/],
    ["null", /not a Tree Live file/],
    [{ hello: 1 }, /not a Tree Live file/],
    [{ ...full, circles: { ...full.circles, count: 9 } }, /circles\.count must be/],
    [{ ...full, version: 4 }, /newer version/],
    [{ version: 1, groups: [] }, /not a Tree Live mask file/],
    [{ version: "TreeLive-2" }, /not a Tree Live settings file/],
  ]) assert.match(await openFile(file), message);
  assert.deepEqual(await state(), before);
  assert.equal(await page.eval("localStorage.length"), count);
});

test("opening a project turns the strobe off", async () => {
  await open();
  await page.eval("if(!fxs.strobe)$('strobe').click()");
  await openFile(full);
  assert.equal(await page.eval("fxs.strobe"), false);
});

test("opening a file keeps newer edits of the same project that are in no file", async () => {
  await open();
  await openFile(full);
  await page.eval("setControl('tempo',99);autosave()");
  assert.equal(await openFile(full), "");
  assert.equal(await page.eval("num('tempo')"), full.show.sliders.tempo);
  const kept = await page.eval("savedProjects().filter(r=>r.project.name.endsWith(' · earlier')).map(r=>[r.project.show.sliders.tempo,r.photo,r.dirty,r.project.id!==proj.id])");
  assert.deepEqual(kept, [[99, "kept", true, true]]);
  assert.equal(await page.eval(`loadPhoto(savedProjects().find(r=>r.project.name.endsWith(' · earlier')).project.id)`), full.photo);
  await openFile(full);
  assert.equal(await page.eval("savedProjects().filter(r=>r.project.name.endsWith(' · earlier')).length"), 1);
});

test("a photo is fitted into the output, comes back after a new start, and goes into the file", async () => {
  await open();
  await page.eval(`(async()=>{const c=document.createElement('canvas');c.width=300;c.height=600;const x=c.getContext('2d');x.fillStyle='#f00';x.fillRect(0,0,300,600);
    $('newName').value='';await createProject('photo',new File([await new Promise(r=>c.toBlob(r))],'By the lake.png'))})()`);
  await page.until("photoAt==='kept'&&photo.complete&&photo.naturalWidth");
  const look = `(()=>{const c=make(),x=c.getContext('2d');x.drawImage(photo,0,0);return [proj.name,photo.naturalWidth,photo.naturalHeight,...[100,960].map(X=>x.getImageData(X,540,1,1).data[0]>200)]})()`;
  assert.deepEqual(await page.eval(look), ["By the lake", 1920, 1080, false, true]);
  await page.eval("autosave()");
  await page.reload();
  await page.eval(DIALOG);
  await page.eval("saveProject()");
  assert.deepEqual(await page.eval(look), ["By the lake", 1920, 1080, false, true]);
  assert.equal(await page.eval("files.at(-1).includes(proj.photo)&&projectProblem(JSON.parse(files.at(-1)))"), "");
  assert.match(await page.eval("createProject('photo',new File(['x'],'x.png')).catch(e=>e.message)"), /could not be read/);
  assert.equal(await page.eval("proj.name"), "By the lake");
});

test("a mask that went out of bounds never replaces the last good save", async () => {
  await open();
  await openFile(full);
  await page.until("photoAt==='kept'");
  const at = "localStorage.getItem(SAVED+proj.id)";
  const good = await page.eval(at);
  await page.eval("saveState();m.groups[0].p[0][0]=1e6;sync();autosave()");
  await drawn();
  assert.deepEqual([await label(), await page.eval(at)], ["Not saved", good]);
  await page.eval("$('undo').click();autosave()");
  assert.equal(await label(), "Saved");
});

test("a project whose latest edits are kept nowhere is not left, and nothing of it is lost", async () => {
  await open();
  await create("blank", "Work");
  // Storage is full.
  await page.eval("window.realSet=keep.set;keep.set=()=>{throw Error('full')};setControl('tempo',99);autosave();0");
  assert.equal(await label(), "Not saved");
  assert.match(await page.eval("createProject('blank').catch(e=>e.message)"), /“Work” stays open\. Autosave is not available/);
  assert.match(await openFile(full), /“Work” stays open/);
  for (const id of ["newBlank", "newSample"]) {
    assert.match(await page.eval(`(async()=>{$('msg').textContent='';$('projNew').click();$('${id}').click();await new Promise(r=>setTimeout(r,50));return $('msg').textContent})()`), /“Work” stays open/, id);
  }
  await page.eval("listProjects();[...$('projList').children].find(d=>!d.textContent.startsWith('Work')).firstChild.click()");
  assert.deepEqual(await page.eval("[proj.name,num('tempo')]"), ["Work", 99]);
  // Once everything is in a file, the project can be left.
  await page.eval("saveProject()");
  await create("blank", "Next");
  assert.equal(await page.eval("proj.name"), "Next");
  await page.eval("keep.set=realSet;0");
  // A project that was never touched holds nothing to lose.
  await page.eval("keep.set=()=>{throw Error('full')};0");
  await create("blank", "Untouched");
  await create("blank", "Bare");
  assert.equal(await page.eval("proj.name"), "Bare");
  await page.eval("keep.set=realSet;0");
  // The mask is out of bounds.
  await create("blank", "Bent");
  await page.eval(BRANCH + `setControl('tempo',88);m.groups[0].p[0][0]=1e6;0`);
  assert.match(await openFile(full), /“Bent” stays open.*out of bounds/);
  assert.equal(await page.eval("num('tempo')"), 88);
  // A good mask may take its place, and the circles stay as they are.
  await page.eval("orbs.count=2;orbs.shade=70;0");
  assert.equal(await openFile({ version: 1, ...JSON.parse(read("legacy-mask.json")), groups: [{ g: 1, poly: false, p: [[900, 500, 9], [1000, 400, 5]] }] }), "");
  assert.deepEqual(await page.eval("[orbs.count,orbs.shade,num('tempo'),projectProblem(snapshot())]"), [2, 70, 88, ""]);
});

test("a photo that is gone or cannot be kept is never called saved", async () => {
  await open();
  await openFile(full);
  await page.until("photoAt==='kept'");
  await page.eval("photoTable('readwrite',s=>s.delete(proj.id))");
  await page.reload();
  await page.eval(DIALOG);
  await page.eval("setControl('tempo',91);autosave();saveProject()");
  assert.equal(await label(), "Autosaved");
  assert.equal(await page.eval("JSON.parse(files.at(-1)).photo"), null);
  assert.match(await page.eval("$('msg').textContent"), /without its photo/);
  // No room in the database: only the file can hold the photo.
  await page.eval(`(async()=>{window.realPut=IDBObjectStore.prototype.put;IDBObjectStore.prototype.put=()=>{throw Error('full')};
    const c=document.createElement('canvas');c.width=c.height=64;await createProject('photo',new File([await new Promise(r=>c.toBlob(r))],'Beech.png'));await photoStored})()`);
  assert.equal(await label(), "Not saved");
  assert.match(await page.eval("createProject('blank').catch(e=>e.message)"), /“Beech” stays open.*photo/);
  await page.eval("saveProject()");
  assert.equal(await label(), "Saved");
  await page.eval("IDBObjectStore.prototype.put=realPut;createProject('blank')");
});

test("an edit by hand is kept at once, not at the next second", async () => {
  await open();
  await create("blank", "Quick");
  const seen = await page.eval(`new Promise(r=>{$('backOn').click();const on=back.on;setTimeout(()=>r([on,savedProject(proj.id).project.show.background.on]),30)})`);
  assert.equal(seen[1], seen[0]);
});

test("Auto of a new project does not remember the lanes of the last one", async () => {
  await open();
  await create("blank", "One");
  await page.eval("setLanes(true,false)");
  await page.press("KeyA");
  await create("blank", "Two");
  await page.eval("setEditing(false)");
  await page.press("KeyA");
  assert.deepEqual(await page.eval("[tSeq,tMod]"), [true, true]);
});

test("an autosave that cannot be read is left as it is, and the sample opens", async () => {
  await open();
  await openFile(full);
  const key = await page.eval("SAVED+proj.id");
  // As the page leaves, it saves once more; the damage comes after that.
  await page.eval("addEventListener('pagehide',()=>localStorage.setItem(SAVED+proj.id,'{broken'))");
  await page.reload();
  await page.eval(DIALOG);
  assert.deepEqual(await page.eval(`[proj.name,localStorage.getItem('${key}')]`), ["Tripfoundation", "{broken"]);
});

test("2.0 mask and settings files go into the open project, and Undo brings the mask back", async () => {
  await open();
  await create("blank", "Import");
  const id = await page.eval("proj.id");
  assert.equal(await openFile(read("legacy-mask.json")), "");
  assert.deepEqual(await page.eval("[proj.id,m.groups.length,m.groups.at(-1).n,!!orbs.manual[0]]"), [id, 5, "Cutout 1", true]);
  await drawn();
  await page.eval("$('undo').click()");
  assert.equal(await page.eval("m.groups.length"), 0);
  assert.equal(await openFile(read("legacy-settings.json")), "");
  assert.deepEqual(await page.eval("[proj.id,num('tempo'),scene]"), [id, 128.5, 18]);
});

test("the editor works without any wood, and Clear mask can be undone", async () => {
  await open();
  await create("blank", "Empty");
  await page.eval("for(const id of ['remove','branchPrev','branchNext','fit','undo'])$(id).click();stage.dispatchEvent(new MouseEvent('dblclick'));setStep(4);setStep(3);setStep(2);document.activeElement?.blur()");
  for (const key of ["ArrowLeft", "Delete"]) await page.press(key);
  await page.eval(BRANCH + "$('reset').click()");
  assert.deepEqual(await page.eval("[m.groups.length,$('reset').textContent]"), [0, "Clear mask"]);
  await drawn();
  await page.eval("$('undo').click()");
  assert.equal(await page.eval("m.groups.length"), 1);
  assert.deepEqual(page.errors, []);
});

test("in a name B is a letter; Blackout can be clicked while a panel is open", async () => {
  await open();
  await page.eval("setEditing(false);$('projNew').click()");
  assert.equal(await page.eval("document.activeElement.id"), "newName");
  for (const key of ["KeyB", "Digit5", "KeyS"]) await page.press(key);
  assert.deepEqual(await page.eval("[black,fxs.strobe]"), [false, false]);
  const hit = await page.eval("(()=>{const b=$('black').getBoundingClientRect();return document.elementFromPoint(b.x+b.width/2,b.y+b.height/2).id})()");
  assert.equal(hit, "black");
  await page.press("Escape");
  assert.equal(await page.eval("$('newPanel').hidden"), true);
  await page.press("KeyB");
  assert.equal(await page.eval("black"), true);
  await page.press("KeyB");
});

// A question of the browser stops the page, and with it the output.
const NO_QUESTIONS = "window.asked=0;for(const k of ['confirm','alert','prompt'])window[k]=()=>{asked++;return true};0";
test("removing a whole contour asks nothing, and Undo brings it back", async () => {
  await open();
  await create("blank", "Contours");
  await page.eval(NO_QUESTIONS + ";" + BRANCH + BRANCH + "pickPoint(m.groups[1],0);sync();$('remove').click()");
  assert.deepEqual(await page.eval("[asked,m.groups.length]"), [0, 1]);
  assert.match(await page.eval("$('msg').textContent"), /Undo/);
  await page.eval("draw();$('undo').click()");
  assert.deepEqual(await page.eval("[asked,m.groups.length]"), [0, 2]);
});

test("Delete held down takes the points of a contour, but never the contour or the next one", async () => {
  await open();
  await create("blank", "Held");
  await page.eval(BRANCH + "penStart('branch');for(let i=0;i<5;i++)penAdd([600+i*60,500]);penEnd();pickPoint(m.groups[1],0);sync();document.activeElement?.blur()");
  await page.down("Delete");
  for (let i = 0; i < 9; i++) await page.down("Delete", { repeat: true });
  await page.up("Delete");
  assert.deepEqual(await page.eval("m.groups.map(s=>s.p.length)"), [2, 2]);
  // The first press may take a contour that is down to its last points. The rest of the hold takes nothing else.
  await page.eval("penStart('branch');for(let i=0;i<5;i++)penAdd([600+i*60,300]);penEnd();pickPoint(m.groups[1],0);sync();document.activeElement?.blur()");
  await page.down("Delete");
  for (let i = 0; i < 9; i++) await page.down("Delete", { repeat: true });
  await page.up("Delete");
  assert.deepEqual(await page.eval("m.groups.map(s=>s.p.length)"), [2, 5]);
  // Enter held on the button counts once.
  await page.eval("pickPoint(m.groups[0],0);sync();draw();$('remove').focus()");
  await page.down("Enter");
  for (let i = 0; i < 9; i++) await page.down("Enter", { repeat: true });
  await page.up("Enter");
  assert.deepEqual(await page.eval("m.groups.map(s=>s.p.length)"), [5]);
});

test("a project is removed from this Mac by a second click on the same button, without a question", async () => {
  await open();
  await create("blank", "Old one");
  await create("blank", "New one");
  await page.eval(NO_QUESTIONS + ";$('projOpen').click()");
  const row = "[...document.querySelectorAll('#projList div')].find(d=>d.textContent.includes('Old one'))", there = "savedProjects().some(r=>r.project.name==='Old one')";
  // A real mouse, since the header takes the focus from a button that was clicked with one.
  await page.eval(`${row}.lastChild.id='oldOne';0`);
  const click = (count) => page.click("#oldOne", 20, 10, count);
  await click();
  assert.deepEqual(await page.eval(`[asked,${there},$('oldOne').textContent]`), [0, true, "Really remove?"]);
  // Moving away takes the first click back.
  await page.click("#openPanel h3", 5, 5);
  assert.equal(await page.eval("$('oldOne').textContent"), "Remove");
  // Neither a double-click nor a held key is a second thought.
  await click(2);
  assert.deepEqual(await page.eval(`[${there},$('oldOne').textContent]`), [true, "Really remove?"]);
  await page.click("#openPanel h3", 5, 5);
  await page.eval("$('oldOne').focus()");
  await page.down("Enter");
  for (let i = 0; i < 3; i++) await page.down("Enter", { repeat: true });
  await page.up("Enter");
  assert.deepEqual(await page.eval(`[${there},$('oldOne').textContent]`), [true, "Really remove?"]);
  await click();
  assert.deepEqual(await page.eval(`[asked,${there}]`), [0, false]);
  await page.press("Escape");
  await page.eval("setEditing(false)");
});

test("the full name of the project can be read in the header", async () => {
  await open();
  await page.eval("$('projName').value='Oak by the lake, second night';$('projName').onchange()");
  assert.match(await page.eval("$('projName').title"), /^Oak by the lake, second night/);
});

test("the sample file is the sample of the page, photo included", async () => {
  await open();
  const file = path.join(tempDir(), "Tripfoundation.treelive");
  execFileSync("node", [path.join(SOURCES, "sample.cjs"), file]);
  await create("sample", "");
  const sample = await state();
  assert.equal(await openFile(fs.readFileSync(file, "utf8")), "");
  assert.deepEqual({ ...(await state()), id: "" }, { ...sample, id: "" });
  assert.equal(await page.eval("photoAt"), "sample");
});

test("a project can be renamed, but not to nothing", async () => {
  await open();
  await page.eval("$('projName').value='  Birch ';$('projName').onchange()");
  assert.deepEqual(await page.eval("[proj.name,savedProject(proj.id).project.name,document.title]"), ["Birch", "Birch", "Birch · Tree Live"]);
  await page.eval("$('projName').value='  ';$('projName').onchange()");
  assert.equal(await page.eval("$('projName').value"), "Birch");
});

test("the header stays on one line with everything in reach, whatever the status says", async () => {
  const look = `(()=>{const h=document.querySelector('header'),s=document.querySelector('header .status').getBoundingClientRect(),x=e=>e.getBoundingClientRect();
    return [h.offsetHeight,Math.round(x($('black')).x),document.documentElement.scrollWidth<=innerWidth,x($('black')).right<=innerWidth,x($('mapStatus')).left>=s.left-1]})()`;
  for (const native of [false, true]) {
    const p = await openPage({ still: true, keepMaps: true, dir, native });
    try {
      for (const width of [1181, 1240, 1280, 1360]) {
        await p.width(width);
        await p.eval("$('mapStatus').textContent='Map ready';$('nativeStatus').textContent=''");
        const before = await p.eval(look), at = `${native ? "the Mac app" : "the browser"} at ${width}`;
        assert.deepEqual(before.slice(2), [true, true, true], at);
        assert.ok(await p.eval("$('fps').getBoundingClientRect().left>=document.querySelector('header .status').getBoundingClientRect().left-1"), `FPS in ${at}`);
        for (const [id, text] of [["mapStatus", "Map busy…"], ["fps", "60 FPS"], ["projState", "Not saved"], ["nativeStatus", "Syphon · Tree Live · 1920 × 1080"]]) {
          assert.deepEqual((await p.eval(`$('${id}').textContent='${text}';${look}`)).slice(0, 4), before.slice(0, 4), `${id} in ${at}`);
        }
        // The name gets the room that is left beside the longest texts of the output tag.
        assert.ok(await p.eval(`$('airTo').textContent='Disconnected';$('airWhat').textContent='Mask test';$('${native ? "syphon" : "screen"}').textContent='Reconnect';document.querySelector('.tabs').getBoundingClientRect().right+7<=$('air').getBoundingClientRect().left`), `the output tag in ${at}`);
        if (width >= 1280) assert.ok(await p.eval("$('projName').offsetWidth") >= Math.min(200, width - 1150), `the name in ${at}`);
        await p.eval("airShown='';showOutput()");
      }
    } finally { p.close(); }
  }
});

test("an error in a frame is told where it can be read", async () => {
  await open();
  await page.eval("window.realNext=showNext;showNext=()=>{throw Error('no beat')};safeFrame(performance.now());showNext=realNext;0");
  assert.equal(await page.eval("$('msg').textContent"), "Frame error: no beat");
  // In the header it can be read whole at any width, with nothing over it (it lets the pointer through, so for the question it takes it), until frames have been fine for five seconds.
  for (const width of [1181, 1360, 760]) {
    await page.width(width);
    assert.ok(await page.eval("(()=>{const e=$('nativeStatus'),b=e.getBoundingClientRect();e.style.pointerEvents='auto';const top=document.elementFromPoint(b.x+b.width/2,b.y+b.height/2);e.style.pointerEvents='';return e.textContent==='Frame error: no beat'&&e.scrollWidth<=e.clientWidth+1&&b.left>=0&&b.right<=innerWidth&&top===e})()"), `${width} px`);
  }
  await page.width(1360);
  await page.eval("errAt-=6000;0");
  await page.until("$('nativeStatus').textContent===''");
  page.errors.length = 0;
});

test("in the Mac app a project counts as saved only when the app says the file was written", async () => {
  const app = await openPage({ still: true, keepMaps: true, dir, native: true });
  try {
    await app.eval("saveProject()");
    await app.until("sent.some(m=>m.kind==='save')");
    const [name, project] = await app.eval("(()=>{const s=sent.find(m=>m.kind==='save');return [s.name,JSON.parse(new TextDecoder().decode(Uint8Array.from(atob(s.data),c=>c.charCodeAt(0))))]})()");
    assert.deepEqual([name, project.name, project.photo.length > 1e6], ["Tripfoundation.treelive", "Tripfoundation", true]);
    const label = () => app.eval("$('projState').textContent");
    await app.eval("exportState('The file could not be written',false,'Tripfoundation.treelive',saveNo)");
    assert.equal(await label(), "Autosaved");
    await app.eval("exportState('Saved',true,'mask_all.png')");
    assert.equal(await label(), "Autosaved");
    // The answer has to name the save it belongs to.
    await app.eval("saveProject()");
    await app.eval("exportState('Saved',true,'Tripfoundation.treelive',saveNo-1)");
    assert.equal(await label(), "Autosaved");
    await app.eval("exportState('Saved',true,'Tripfoundation.treelive',saveNo)");
    assert.equal(await label(), "Saved");
  } finally { app.close(); }
});

test("the Mac app is told what is open, whether its file is up to date, and which file it came from", async () => {
  const app = await openPage({ still: true, keepMaps: true, dir, native: true });
  const last = (kind) => app.eval(`sent.filter(m=>m.kind==='${kind}').at(-1)`);
  try {
    await app.until("sent.some(m=>m.kind==='ready')");
    // The sample of a first start, before any edit, is nothing to ask about.
    assert.deepEqual(await app.eval("quitState()"), { name: "Tripfoundation", dirty: false, fault: "" });
    // Nor at the second start, or once it is opened again from the list.
    await app.reload();
    assert.equal(await app.eval("quitState().dirty"), false);
    await app.eval("createProject('blank')");
    await app.reload();
    assert.deepEqual(await app.eval("[proj.name,quitState().dirty]"), ["Untitled", false]);
    await app.eval("listProjects();[...$('projList').querySelectorAll('button')].find(b=>b.textContent.startsWith('Tripfoundation')).click()");
    await app.until("proj.name==='Tripfoundation'");
    assert.equal(await app.eval("quitState().dirty"), false);
    await app.eval("m.dx+=3;sync();0");
    assert.equal(await app.eval("quitState().dirty"), true);
    await app.eval("m.dx-=3;sync();0");
    const text = JSON.stringify({ ...await app.eval("({...snapshot(),photo:null})"), id: "from-finder", name: "Garden" });
    const doc = { path: "/x/Garden.treelive", stamp: 12.5 };
    await app.eval(`openDocument(${JSON.stringify(text)},'Garden.treelive',${JSON.stringify(doc)})`);
    assert.deepEqual(await last("opened"), { kind: "opened", id: "from-finder", doc });
    assert.deepEqual(await last("project"), { kind: "project", id: "from-finder", name: "Garden", dirty: false });
    // An edit, and what the question before quitting is based on.
    await app.eval("m.groups.pop();sync();autosave()");
    assert.equal((await last("project")).dirty, true);
    assert.deepEqual(await app.eval("quitState()"), { name: "Garden", dirty: true, fault: "" });
    // Save writes into that file, Save As asks.
    for (const [command, as] of [["save", false], ["saveAs", true]]) {
      await app.eval("sent.length=0;0");
      await app.eval(`menuCommand('${command}')`);
      await app.until("sent.some(m=>m.kind==='save')");
      const { id, as: asks, own } = await last("save");
      assert.deepEqual([id, asks, own], ["from-finder", as, true]);
    }
    // Cancelled: nothing is said and nothing counts as saved.
    await app.eval("$('msg').textContent='';exportState('',false,'Garden.treelive',saveNo)");
    assert.deepEqual(await app.eval("[$('msg').textContent,$('projState').textContent]"), ["", "Autosaved"]);
  } finally { app.close(); }
});

test("what an older version kept on this Mac opens, is saved, and goes into its file before quitting", async () => {
  const app = await openPage({ still: true, keepMaps: true, dir, native: true });
  const full = JSON.parse(fs.readFileSync(new URL("./fixtures/projects/full.treelive", import.meta.url), "utf8"));
  assert.equal(full.version, 1);
  const kept = (id) => app.eval(`JSON.parse(localStorage.getItem('treelive.project.${id}'))`);
  // As 2.1 left it: the project that was open, and another one in the list.
  const put = (p, dirty) => `localStorage.setItem('treelive.project.${p.id}',JSON.stringify({time:1,photo:null,dirty:${dirty},fresh:false,project:${JSON.stringify({ ...p, photo: null })}}));`;
  try {
    await app.eval(`keep.set=()=>{};localStorage.clear();${put({ ...full, id: "open-one", name: "Open one" }, false)}${put({ ...full, id: "other-one", name: "Other one" }, true)}localStorage.setItem('treelive.current','open-one')`);
    await app.reload();
    assert.deepEqual(await app.eval("[proj.name,proj.version===PROJECT_VERSION,quitState()]"), ["Open one", true, { name: "Open one", dirty: false, fault: "" }]);
    // An edit is kept, and “Save and Quit” sends the whole project to its file.
    await app.eval("setControl('gain',111);sent.length=0;0");
    assert.deepEqual(await app.eval("quitState()"), { name: "Open one", dirty: true, fault: "" });
    assert.equal((await kept("open-one")).project.show.sliders.gain, 111);
    await app.eval("saveForQuit()");
    await app.until("sent.some(m=>m.kind==='save'||m.kind==='staying')");
    assert.deepEqual(await app.eval("sent.filter(m=>m.kind==='save'||m.kind==='staying').map(m=>[m.kind,m.id])"), [["save", "open-one"]]);
    // The other one, from the list.
    await app.eval("listProjects();[...$('projList').querySelectorAll('button')].find(b=>b.textContent.startsWith('Other one')).click()");
    await app.until("proj.name==='Other one'");
    await app.eval("setControl('gain',122);autosave()");
    assert.deepEqual([await app.eval("fault"), (await kept("other-one")).project.show.sliders.gain], ["", 122]);
    // Its file as 2.1 wrote it holds the same as what is kept here: no second copy “earlier” appears.
    await app.eval(`${put({ ...full, id: "third-one", name: "Third" }, true)}openText(${JSON.stringify(JSON.stringify({ ...full, id: "third-one", name: "Third", photo: null }))},'Third.treelive')`);
    await app.until("proj.name==='Third'");
    assert.deepEqual(await app.eval("savedProjects().map(r=>r.project.name).filter(n=>/earlier/.test(n))"), []);
    assert.deepEqual(app.errors, []);
  } finally { app.close(); }
});

test("opening a project's file keeps a save of it that cannot be read", async () => {
  const app = await openPage({ still: true, keepMaps: true, dir, native: true });
  const full = JSON.parse(fs.readFileSync(new URL("./fixtures/projects/full.treelive", import.meta.url), "utf8"));
  const file = JSON.stringify({ ...full, id: "show-one", name: "Show", photo: null });
  const copies = "Object.keys(localStorage).filter(k=>k.startsWith('treelive.unread.show-one.')).map(k=>localStorage.getItem(k))";
  try {
    // Of a newer version, and damaged. Its photo is kept with it.
    // The timer holds on to autosave itself, so it is the writing that is stopped until the reload.
    for (const raw of [JSON.stringify({ time: 1, photo: "kept", dirty: true, project: { ...full, version: 99, id: "show-one" } }), '{"time":1,"project":{"id":"sh']) {
      await app.eval(`keep.set=()=>{};localStorage.clear();localStorage.setItem('treelive.project.show-one',${JSON.stringify(raw)});localStorage.setItem('treelive.current','show-one');keepPhoto('show-one','cGhvdG8=')`);
      await app.reload();
      assert.match(await app.eval("$('msg').textContent"), /The unreadable save is left as it was/);
      await app.eval(`openText(${JSON.stringify(file)},'Show.treelive')`);
      assert.deepEqual(await app.eval("[proj.id,fault]"), ["show-one", ""]);
      assert.deepEqual(await app.eval(copies), [raw]);
      assert.match(await app.eval("$('msg').textContent"), /^Opened “Show”\. A save of it that this version cannot read is kept/);
      assert.equal(await app.eval("loadPhoto(Object.keys(localStorage).find(k=>k.startsWith('treelive.unread.')).slice(16))"), "cGhvdG8=");
      // Once is enough: the save is readable now.
      await app.eval(`openText(${JSON.stringify(file)},'Show.treelive')`);
      assert.equal(await app.eval(`${copies}.length`), 1);
    }
    // No room for both: the file stays closed and the save stays.
    await app.eval("keep.set=()=>{};localStorage.clear();localStorage.setItem('treelive.project.show-one','{')");
    await app.reload();
    const was = await app.eval("proj.id");
    await app.eval("{const set=keep.set;keep.set=(k,v)=>{if(k.startsWith('treelive.unread.'))throw Error('full');set(k,v)}};0");
    assert.match(await app.eval(`openText(${JSON.stringify(file)},'Show.treelive').then(()=>'opened',e=>e.message)`), /^Not opened: .* no room/);
    assert.deepEqual(await app.eval("[proj.id,localStorage.getItem('treelive.project.show-one')]"), [was, "{"]);
  } finally { app.close(); }
});

test("a file the Mac app cannot use changes nothing, and a save that cannot begin lets the app stay open", async () => {
  const app = await openPage({ still: true, keepMaps: true, dir, native: true });
  try {
    const id = await app.eval("proj.id");
    for (const text of ["null", "'{'", "'{}'"]) {
      await app.eval(`openDocument(${text},'x.treelive',{path:'/x',stamp:1})`);
      assert.equal(await app.eval("$('msg').textContent"), text === "null" ? "“x.treelive” could not be read." : "“x.treelive” is not a Tree Live file.");
    }
    assert.deepEqual(await app.eval("[proj.id,sent.some(m=>m.kind==='opened')]"), [id, false]);
    // A mask goes into the open project, which keeps its own file.
    await app.eval("openDocument(JSON.stringify({...m,version:1}),'mask.json',{path:'/m',stamp:1})");
    assert.deepEqual(await app.eval("[proj.id,sent.some(m=>m.kind==='opened')]"), [id, false]);
    await app.eval("m.groups[0].p[0][0]=1e6;sent.length=0;0");
    assert.match(await app.eval("quitState().fault"), /out of bounds/);
    await app.eval("saveForQuit()");
    assert.deepEqual(await app.eval("sent.filter(m=>m.kind==='save'||m.kind==='staying').map(m=>m.kind)"), ["staying"]);
    await app.eval("$('openFile').click()");
    assert.equal(await app.eval("sent.at(-1).kind"), "open");
  } finally { app.close(); }
});
