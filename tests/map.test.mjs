// The Map tab: how much room the picture gets, the project menu, the overlay and the keys of the tools.
import assert from "node:assert/strict";
import test, { after } from "node:test";
import { buildPage, openPage } from "./tools.mjs";

const dir = buildPage();
let page;
/** A blank project on the Map tab, step 3, with the panel shown. */
const fresh = async (width = 1360, height = 855) => {
  page ??= await openPage({ still: true, keepMaps: true, dir });
  await page.width(width, height);
  await page.eval("closePanels();if($('keysCard').open)$('keysCard').close();showPanel(true);createProject('blank').then(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)))).then(()=>{document.activeElement?.blur();draw()})");
};
after(() => page?.close());
const at = (x, y) => page.click("#stage", x, y);
const line = async () => { for (const p of [[600, 800], [800, 600], [1000, 400]]) await at(...p); };
const wood = () => page.eval("[m.groups.length,pen?.kind??null,pen?.p.length??0]");

test("the picture gets the room: under two slim bars, and nothing is cut off at any width", async () => {
  await fresh();
  const look = () => page.eval(`(()=>{const x=e=>e.getBoundingClientRect(),s=x(stage),
    out=[...document.querySelectorAll('header button,#draftBar button,#editBox .bar button,#editBox .bar label,aside button')].filter(e=>{const r=x(e);return r.width&&(r.left<0||r.right>innerWidth||e.scrollWidth>e.clientWidth+1)}).map(e=>e.id||e.textContent);
    return {top:s.top,area:s.width*s.height,panel:x(document.querySelector('aside')).width,bars:[$('draftBar').offsetHeight,document.querySelector('#editBox .bar').offsetHeight],out,over:document.documentElement.scrollWidth-innerWidth}})()`);
  // The widest the bar gets: with an earlier map to go back to.
  await page.eval("setStep(3);airBefore=air;showDraft()");
  await page.eval("$('draftText').textContent='Not applied yet';0");
  const wide = await look();
  assert.ok(wide.top <= 150, `the picture begins at ${wide.top}`);
  // 2.1 had 948 × 533 here.
  assert.ok(wide.area >= 1.2 * 948 * 533, `${wide.area}`);
  assert.equal(wide.panel, 292);
  for (const w of [1360, 1359, 1280, 1181, 1000, 760]) {
    await page.width(w);
    const l = await look();
    assert.deepEqual([l.out, l.over], [[], 0], `at ${w}`);
    if (w >= 1181) assert.ok(l.bars.every((h) => h <= 48), `one line each at ${w}: ${l.bars}`);
  }
  await page.width(1360);
  await page.eval("setEditing(false)");
  assert.equal(await page.eval("document.querySelector('aside').offsetWidth"), 380);
  assert.equal(await page.eval("document.querySelector('.steps').offsetWidth"), 0);
});

test("New, Open and Save As are in the project menu of every tab, Save stays outside", async () => {
  await fresh();
  const seen = () => page.eval("['projMenu','newPanel','openPanel'].map(id=>!$(id).hidden)");
  for (const tab of ["tabLive", "tabSeq", "edit"]) {
    await page.click("#" + tab, 5, 5);
    assert.deepEqual(await page.eval("['projNew','projOpen','projSave'].map(id=>$(id).offsetWidth>0)"), [false, false, true], tab);
    await page.click("#projBtn", 5, 5);
    assert.deepEqual(await seen(), [true, false, false], tab);
    await page.click("#projNew", 5, 5);
    assert.deepEqual(await seen(), [false, true, false], tab);
    await page.press("Escape");
    await page.click("#projBtn", 5, 5);
    await page.click("#projOpen", 5, 5);
    assert.deepEqual(await seen(), [false, false, true], tab);
    await page.click("#projBtn", 5, 5);
    await page.click("#projBtn", 5, 5);
    assert.deepEqual(await seen(), [false, false, false], tab);
  }
  // As the File menu of the Mac app does it.
  await page.eval("window.realSave=saveProject;saveProject=()=>{};$('projBtn').click();menuCommand('saveAs');saveProject=realSave;0");
  assert.deepEqual(await seen(), [false, false, false]);
  await page.eval("$('projNew').click()");
  assert.deepEqual(await seen(), [false, true, false]);
});

test("the overlay slider is there whenever the mask lies over the photo", async () => {
  await fresh();
  for (const step of [1, 2, 3, 5]) {
    for (const view of [0, 1, 2, 3]) {
      await page.eval(`setStep(${step});document.querySelectorAll('.chips[data-for=mode] button')[${view}].click();draw()`);
      assert.equal(await page.eval("$('opacity').offsetWidth>0"), view === 0, `step ${step}, view ${view}`);
    }
  }
  await page.eval("setStep(4);draw()");
  assert.equal(await page.eval("$('opacity').offsetWidth"), 0);
});

test("T, P, C and R take the tools, from another step too, and V keeps what is drawn", async () => {
  await fresh();
  await page.eval("setStep(2)");
  await page.press("KeyP");
  assert.deepEqual([await page.eval("stepNo"), ...(await wood())], [3, 0, "branch", 0]);
  await line();
  await page.press("KeyV");
  assert.deepEqual(await wood(), [1, null, 0]);
  await page.press("KeyT");
  await at(300, 300);
  // Too little for a trunk, so it goes; the branch key begins anew.
  await page.press("KeyP");
  assert.deepEqual(await wood(), [1, "branch", 0]);
  await line();
  await page.press("Escape");
  assert.deepEqual(await wood(), [1, null, 0]);
  await page.press("KeyR");
  assert.equal(await page.eval("rooting"), true);
  await page.press("KeyR");
  assert.equal(await page.eval("rooting"), false);
  await page.press("KeyR");
  await page.press("KeyV");
  assert.equal(await page.eval("rooting"), false);
  await page.press("KeyC");
  assert.deepEqual(await page.eval("[m.groups.length,m.groups.at(-1).cut]"), [2, true]);
});

test("a tool brings back the view that shows what it does", async () => {
  await fresh();
  await page.press("KeyP");
  await line();
  await page.press("Enter");
  for (const key of ["KeyC", "KeyR", "KeyT"]) {
    await page.eval("document.querySelectorAll('.chips[data-for=mode] button')[3].click()");
    await page.press(key);
    assert.equal(await page.eval("$('mode').selectedIndex"), 0, key);
    await page.press("Escape");
  }
});

test("a full mask takes no further cutout", async () => {
  await fresh();
  await page.eval("m.groups=Array.from({length:150},(_,i)=>({n:'B'+i,g:1,poly:false,p:[[900,500,9],[1000,400,5]]}));sync();0");
  await page.press("KeyC");
  assert.deepEqual(await page.eval("[m.groups.length,$('msg').textContent]"), [150, "The mask is full: it holds 150 contours."]);
});

test("F fits the picture, and B is Blackout while drawing", async () => {
  await fresh();
  await page.eval("zoom(3);draw()");
  assert.ok(await page.eval("view.k") > 2);
  await page.press("KeyF");
  assert.deepEqual(await page.eval("[view,strobeHold]"), [{ x: 0, y: 0, k: 1 }, false]);
  await page.press("KeyP");
  await line();
  await page.press("KeyB");
  assert.deepEqual([await page.eval("black"), ...(await wood())], [true, 0, "branch", 3]);
  await page.press("KeyB");
});

test("the letters stay out of names, panels, dialogs, shortcuts and drags, and work from a slider and a list", async () => {
  await fresh();
  const quiet = async (why) => { for (const k of ["KeyT", "KeyC", "KeyR", "KeyF"]) await page.press(k); assert.deepEqual([...(await wood()), await page.eval("rooting")], [0, null, 0, false], why); };
  await page.eval("$('projName').focus()");
  await quiet("a name");
  await page.eval("document.activeElement.blur();$('projBtn').click()");
  await quiet("the menu");
  await page.eval("closePanels();$('keysCard').showModal()");
  await quiet("the list of keys");
  await page.eval("$('keysCard').close();document.activeElement?.blur()");
  await page.press("KeyC", { meta: true });
  await page.press("KeyT", { shift: true });
  await page.down("KeyC", { repeat: true });
  await page.up("KeyC");
  assert.deepEqual(await wood(), [0, null, 0]);
  await page.press("KeyP");
  await line();
  await page.press("Enter");
  // In the middle of a drag a new contour would be dragged with the points of the old one.
  await page.eval("draw();stage.dispatchEvent(new PointerEvent('pointerdown',{bubbles:true,pointerId:1}));0");
  await page.press("KeyC");
  assert.equal((await wood())[0], 1);
  await page.eval("stage.dispatchEvent(new PointerEvent('pointerup',{bubbles:true,pointerId:1}));0");
  for (const id of ["opacity", "branch"]) {
    await page.eval(`$('${id}').focus()`);
    await page.press("KeyP");
    assert.equal((await wood())[1], "branch", id);
    await page.press("Escape");
  }
  assert.deepEqual(page.errors, []);
});

test("Tab hides the panel after a click on the picture, and otherwise moves on", async () => {
  await fresh();
  const shown = () => page.eval("document.querySelector('aside').offsetWidth>0");
  const reach = "['black','outProgram','applyMap','panelBtn'].every(id=>{const r=$(id).getBoundingClientRect();return r.width&&r.right<=innerWidth&&r.bottom<=innerHeight})";
  await page.press("Tab");
  assert.equal(await shown(), true, "nobody clicked the picture");
  await page.eval("stage.focus()");
  await page.press("Tab");
  assert.equal(await shown(), true, "the picture was reached with the keyboard");
  for (const [step, picture] of [[3, "#stage"], [4, "#gpu"]]) {
    await page.eval(`setStep(${step});draw()`);
    const before = await page.eval(`document.querySelector('${picture}').offsetWidth`);
    await page.click(picture, 20, 20);
    await page.press("Tab");
    assert.equal(await shown(), false, picture);
    assert.ok(await page.eval(`document.querySelector('${picture}').offsetWidth`) > before, picture);
    assert.equal(await page.eval(`document.querySelector('${picture}').getBoundingClientRect().bottom<=innerHeight`), true, picture);
    assert.equal(await page.eval(reach), true, picture);
    await page.press("Tab");
    assert.equal(await shown(), true, picture);
  }
  // Back from another program the picture still has the keys.
  await page.eval("setStep(3);draw()");
  await page.click("#stage", 20, 20);
  await page.eval("dispatchEvent(new Event('blur'));dispatchEvent(new Event('focus'));stage.dispatchEvent(new FocusEvent('focusin',{bubbles:true}));0");
  await page.press("Tab");
  assert.equal(await shown(), false, "after another program");
  await page.press("Tab");
  await page.eval("stage.dispatchEvent(new FocusEvent('focusin',{bubbles:true}));0");
  await page.press("Tab");
  assert.equal(await shown(), true, "the picture was reached with the keyboard later");
  await page.click("#panelBtn", 5, 5);
  assert.deepEqual([await shown(), await page.eval("$('panelTxt').textContent")], [false, "Show panel"]);
  // The other tabs keep their panel.
  await page.eval("setEditing(false)");
  assert.equal(await shown(), true);
});

test("the ? key opens and closes the list of keys in Map, and is only a character in a name", async () => {
  await fresh();
  const open = () => page.eval("$('keysCard').open");
  await page.press("Slash", { shift: true });
  assert.equal(await open(), true);
  await page.press("Slash", { shift: true });
  assert.equal(await open(), false);
  await page.eval("$('projName').focus()");
  await page.press("Slash", { shift: true });
  assert.equal(await open(), false);
  await page.eval("document.activeElement.blur()");
});
