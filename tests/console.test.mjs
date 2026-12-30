// The console of 2.3: what the colours mean, where messages go, the pad “None”,
// Quick Mix with its own choice of sliders, the hand on a bar, and banks of scenes.
import assert from "node:assert/strict";
import test from "node:test";
import { buildPage, openPage } from "./tools.mjs";

const dir = buildPage();
const run = async (work) => {
  const p = await openPage({ still: true, keepMaps: true, dir });
  try { await work(p); assert.deepEqual(p.errors, []); } finally { p.close(); }
};
const nap = (ms) => new Promise((r) => setTimeout(r, ms));
/** Pointer events on a bar: at is a part of its width, or "number" for the middle of its value. */
const hand = (p, id, ...steps) => p.eval(`(()=>{const s=$('${id}'),r=s.getBoundingClientRect(),o=$('${id}O').getBoundingClientRect();s.setPointerCapture=()=>{};for(const [type,at,shift] of ${JSON.stringify(steps)})s.dispatchEvent(new PointerEvent('pointer'+type,{pointerId:3,bubbles:true,button:0,buttons:type==='up'?0:1,shiftKey:!!shift,clientX:at==='number'?o.left+o.width/2:r.left+1+(r.width-2)*at,clientY:r.top+4}));return num('${id}')})()`);

test("a message never lies on the pads or the picture in Live, and Map keeps its line", () => run(async (p) => {
  for (const [w, h] of [[1280, 720], [1440, 900]]) for (const k of ["standard", "performance", "preview", "simple"]) {
    await p.width(w, h);
    await p.eval(`setLayout('${k}');say('The map is on the output. '+'A long message goes on and on. '.repeat(3));0`);
    assert.deepEqual(await p.eval("(()=>{const m=$('msg').getBoundingClientRect(),hit=e=>{const r=e.getBoundingClientRect();return r.width&&m.left<r.right&&r.left<m.right&&m.top<r.bottom&&r.top<m.bottom};return [m.width>200,m.bottom<=innerHeight,[...document.querySelectorAll('.monitor,#bank button,#backBank button,.deck,.hits')].filter(hit).length]})()"), [true, true, 0], `${k} at ${w}`);
  }
  await p.eval("$('edit').click();say('Undo')");
  assert.equal(await p.eval("$('msg').parentNode.tagName"), "ARTICLE");
}));

test("Impulse can be read at rest, under the pointer and while it fires, and is lime only then", () => run(async (p) => {
  const look = () => p.eval("(()=>{const c=getComputedStyle($('hit')),l=x=>{const v=x.match(/[\\d.]+/g).slice(0,3).map(n=>{n/=255;return n<=.03928?n/12.92:((n+.055)/1.055)**2.4});return .2126*v[0]+.7152*v[1]+.0722*v[2]},a=l(c.color),b=l(c.backgroundColor);return [(Math.max(a,b)+.05)/(Math.min(a,b)+.05)>=4.5,c.backgroundColor]})()");
  const at = await p.eval("(()=>{const r=$('hit').getBoundingClientRect();return [r.width/2,r.height/2]})()");
  const lime = "rgb(189, 255, 87)", rest = await look();
  assert.ok(rest[0] && rest[1] !== lime);
  await p.click("#hit", ...at);
  const fired = await look();
  assert.deepEqual(fired, [true, lime]);
  // The pointer is still on it.
  await p.until("!$('hit').classList.contains('fired')&&!$('hit').getAnimations().length");
  const over = await look();
  assert.ok(over[0] && over[1] !== lime, over.join());
}));

test("amber is only for a cue: the strobe that is on is lime, what comes next is cyan", () => run(async (p) => {
  await p.eval("setLanes(true,false);$('strobe').click();setCue('back',5);0");
  await nap(250);
  const border = (sel) => p.eval(`getComputedStyle(document.querySelector('${sel}')).borderTopColor`);
  assert.deepEqual([await border("#strobe"), await border("#bank .next"), await border("#backBank .cued"), await border("#bank .active")], ["rgb(189, 255, 87)", "rgb(69, 218, 204)", "rgb(255, 180, 84)", "rgb(189, 255, 87)"]);
}));

test("the pad None turns the background off, and what the layer plays comes back", () => run(async (p) => {
  await p.eval("cueBack(4)");
  const at = () => p.eval("[back.on,back.mode,backNone.getAttribute('aria-pressed'),document.querySelectorAll('#backBank button').length]");
  assert.deepEqual(await at(), [true, 4, "false", 18]);
  await p.eval("backNone.click()");
  assert.deepEqual(await at(), [false, 4, "true", 18]);
  await p.eval("backNone.click()");
  assert.deepEqual(await at(), [false, 4, "true", 18], "a second press leaves it off");
  await p.eval("$('backOn').click()");
  assert.deepEqual(await at(), [true, 4, "false", 18]);
}));

test("sliders can be pinned to Quick Mix, moved and taken out, and the choice is remembered on this computer", () => run(async (p) => {
  const quick = () => p.eval("[...document.querySelectorAll('.quick input[type=range]')].map(s=>s.id)");
  const key = (id, k) => p.eval(`mixParts.get('${id}').${k}.click()`);
  const start = ["master", "gain", "backGain", "speed", "hue", "fade", "pulse"];
  assert.deepEqual(await quick(), start);
  assert.equal(await p.eval("document.querySelector('.mixKeys').getClientRects().length"), 0);
  const project = await p.eval("JSON.stringify(snapshot())");
  await p.eval("$('mixEdit').click();showPane('backPane')");
  await key("backScale", "pin"); await key("backScale", "up"); await key("fade", "pin");
  assert.deepEqual(await quick(), ["master", "gain", "backGain", "speed", "hue", "backScale", "pulse"]);
  assert.deepEqual(await p.eval("[$('backScale').closest('.sl').querySelector('span').textContent,$('fade').closest('.pane').id,document.querySelectorAll('#backScale,#fade').length]"), ["Background scale", "treePane", 2]);
  // The slider still works where it is, and nothing of this is in the project.
  await p.eval("$('fade').value=3;$('fade').dispatchEvent(new Event('input',{bubbles:true}));$('fade').value=2;$('fade').dispatchEvent(new Event('input',{bubbles:true}));0");
  assert.equal(await p.eval("JSON.stringify(snapshot())"), project);
  await p.reload();
  assert.deepEqual(await quick(), ["master", "gain", "backGain", "speed", "hue", "backScale", "pulse"]);
  await key("backScale", "pin");
  assert.deepEqual(await p.eval("[$('backScale').closest('.pane').id,$('backScale').closest('.sl').previousElementSibling.querySelector('input').id,$('backScale').closest('.sl').querySelector('span').textContent]"), ["backPane", "backHue", "Scale"]);
  // Everything pinned still fits the lowest window.
  await p.width(1280, 720);
  await p.eval("setMix([...mixBars.keys()]);0");
  assert.equal((await quick()).length, 29);
  assert.deepEqual(await p.eval("[$('details').getBoundingClientRect().bottom<=innerHeight,document.documentElement.scrollHeight<=innerHeight]"), [true, true]);
  await p.eval("$('mixReset').click()");
  assert.deepEqual(await quick(), start);
  for (const bad of ["7", "[\"gone\",\"hue\",\"hue\"]"]) { await p.eval(`localStorage.setItem('treelive2.mix',${JSON.stringify(bad)})`); await p.reload(); }
  assert.deepEqual(await quick(), ["master", "hue"]);
}));

test("a bar follows the hand; with Shift it moves a tenth as far, in steps of 0.1", () => run(async (p) => {
  assert.equal(await hand(p, "backGain", ["down", .4], ["up", .4]), 60);
  assert.equal(await hand(p, "backGain", ["down", .4], ["move", .6], ["up", .6]), 90);
  // Pressed with Shift the value does not jump to the pointer.
  const fine = await hand(p, "backGain", ["down", .2, true], ["move", .223, true], ["up", .223, true]);
  assert.ok(Math.abs(fine - 90.3) < .11, String(fine));
  assert.equal(await p.eval("$('backGainO').textContent"), fine + "%");
  assert.equal(await p.eval("snapshot().show.background.sets[back.mode].gain"), fine, "the project holds it");
  // Shift in the middle of a drag goes on from the value that is there.
  const mid = await hand(p, "gain", ["down", .4], ["move", .4, true], ["move", .5, true], ["up", .5, true]);
  assert.ok(Math.abs(mid - 71.8) < .2, String(mid));
  // Without Shift the sliders keep their own steps.
  assert.equal(await hand(p, "speed", ["down", .512], ["up", .512]), 100);
  await p.reload();
  assert.ok(Math.abs(await p.eval("num('gain')") - mid) < 1e-9, "after a reload");
}));

test("a click on the number opens it: Enter sets, Esc puts back, and Blackout still answers", () => run(async (p) => {
  const open = async (id = "gain") => { const was = await p.eval(`num('${id}')`); assert.equal(await hand(p, id, ["down", "number"], ["up", "number"]), was, "the click changes nothing"); };
  const type = (v, key) => p.eval(`(()=>{const f=document.querySelector('.typed');f.value='${v}';f.dispatchEvent(new KeyboardEvent('keydown',{key:'${key}',code:'${key}',bubbles:true,cancelable:true}));return [num('gain'),document.querySelectorAll('.typed').length,scene]})()`);
  const scene = await p.eval("scene");
  await open(); assert.deepEqual(await type("45.3", "Enter"), [45.3, 0, scene]);
  await open(); assert.deepEqual(await type("80", "Escape"), [45.3, 0, scene]);
  await open(); assert.deepEqual(await type("", "Enter"), [45.3, 0, scene]);
  await open(); assert.deepEqual(await type("900", "Enter"), [175, 0, scene]);
  await open(); await p.press("KeyB");
  assert.equal(await p.eval("black"), true);
  await p.eval("$('black').click()");
  // What the show sets while the field is open stays, when nothing was typed.
  await p.eval("setControl('gain',50);0"); await open();
  await p.eval("setControl('gain',70);0");
  assert.deepEqual(await p.eval("[typing.end(true),num('gain')][1]"), 70);
  // Every bar can be seen and pressed.
  assert.equal(await p.eval("sliderBars.filter(b=>b.s.hidden).length"), 0);
  // A second click within a double-click resets, as everywhere on the bar.
  await p.eval("setControl('gain',50);0"); await open();
  await p.eval("document.querySelector('.typed').dispatchEvent(new MouseEvent('dblclick',{bubbles:true}))");
  assert.deepEqual(await p.eval("[num('gain'),document.querySelectorAll('.typed').length]"), [175, 0]);
}));

test("editing a bank launches nothing; choosing one leaves its pads, and the project keeps it", () => run(async (p) => {
  const now = () => p.eval("[scene,cue.tree,phrase]"), banks = () => p.eval("snapshot().show.banks??null");
  await p.eval("if(!paused)$('pause').click();setLanes(false,false);select(4);0");
  const was = await now();
  assert.equal(await banks(), null);
  await p.eval("$('bankNew').click()");
  await p.eval("$('bankName').value='Peak';$('bankName').dispatchEvent(new Event('input',{bubbles:true}));$('bankName').blur();for(const i of [20,2,9])buttons[i].click();buttons[11].dispatchEvent(new MouseEvent('click',{altKey:true,bubbles:true}));buttons[9].click()");
  await p.press("Digit1");
  assert.deepEqual(await now(), was, "neither a click, nor Option-click, nor a key");
  assert.deepEqual(await banks(), [{ name: "Peak", scenes: [0, 2, 11, 20] }]);
  await p.eval("$('bankEdit').click()");
  const seen = () => p.eval("buttons.flatMap((b,i)=>b.getClientRects().length?[i]:[])");
  assert.deepEqual([await seen(), await now()], [[0, 2, 11, 20], was]);
  const place = () => p.eval("[$('bank').offsetHeight,$('backBank').getBoundingClientRect().top]");
  const kept = await place();
  await p.eval("buttons[20].click()");
  assert.equal((await now())[0], 20, "outside the edit a pad plays as ever");
  await p.press("Digit6");
  assert.equal((await now())[0], 5, "a key reaches scenes outside the bank");
  await p.eval("pickBank(-1)");
  assert.equal((await seen()).length, 24);
  assert.deepEqual(await place(), kept, "the console does not move");
  await p.eval("autosave()");
  await p.reload();
  assert.deepEqual(await banks(), [{ name: "Peak", scenes: [0, 2, 11, 20] }]);
  assert.equal(await p.eval("bankAt"), -1);
  // Removing asks once more, and the last bank takes the field with it.
  await p.eval("pickBank(0,true);$('bankDel').click()");
  assert.equal((await banks()).length, 1);
  await p.eval("$('bankDel').click()");
  assert.deepEqual([await banks(), (await seen()).length], [null, 24]);
}));

test("the head of the scenes fits with eight banks, also while one is edited", () => run(async (p) => {
  await p.eval("setBanks(Array.from({length:8},(_,i)=>({name:'A long name for bank '+i,scenes:[i]})));0");
  assert.equal(await p.eval("$('bankNew').disabled"), true);
  for (const [w, h] of [[1280, 720], [1440, 900], [1920, 1080]]) for (const k of ["standard", "performance"]) for (const edit of [false, true]) {
    await p.width(w, h);
    await p.eval(`setLayout('${k}');pickBank(7,${edit});0`);
    assert.deepEqual(await p.eval("(()=>{const h=document.querySelector('#treeLayer .layerHead'),r=h.getBoundingClientRect(),l=[...h.children].filter(e=>e.getClientRects().length).map(e=>e.getBoundingClientRect());return [l.every(e=>e.left>=r.left-1&&e.right<=r.right+1),l.every((a,i)=>!i||a.left>=l[i-1].right-1),document.documentElement.scrollHeight<=innerHeight]})()"), [true, true, true], `${k} at ${w}, ${edit}`);
  }
}));

test("a fine step of the master stays where it is set, on the output and after a restart", () => run(async (p) => {
  await hand(p, "master", ["down", .5], ["up", .5]);
  const fine = await hand(p, "master", ["down", .5, true], ["move", .53, true], ["up", .53, true]);
  assert.ok(Math.abs(fine - 50.3) < .11, String(fine));
  assert.deepEqual(await p.eval("[master,outLevel(false)]"), [fine, fine / 100]);
  await p.reload();
  assert.equal(await p.eval("master"), fine);
}));

test("a drag ends when the layout changes under it, and the sliders go on working", () => run(async (p) => {
  await p.eval("setLayout('performance');0");
  const begin = (id) => p.eval(`(()=>{const s=$('${id}'),r=s.getBoundingClientRect();s.setPointerCapture=()=>{};s.dispatchEvent(new PointerEvent('pointerdown',{pointerId:3,bubbles:true,button:0,clientX:r.left+1+(r.width-2)*.4,clientY:r.top+4}));return +s.value})()`);
  const rest = () => p.eval("(()=>{for(const t of ['pointermove','pointerup'])document.body.dispatchEvent(new PointerEvent(t,{pointerId:3,bubbles:true,clientX:700,clientY:300}));return slide})()");
  for (const id of ["gain", "master"]) {
    const v = await begin(id);
    await p.press("KeyL");
    // Master is still on the screen in Preview, but its bar is another one: the hand has to press it again.
    assert.equal(await rest(), null, id);
    assert.equal(await p.eval(`+$('${id}').value`), v, id);
    await p.eval("setLayout('performance');0");
  }
  assert.equal(await hand(p, "gain", ["down", .2], ["up", .2]), 35);
}));

test("a press on a bar sets it while Quick Mix is edited too, and Return stays with Go after a click on Pin", () => run(async (p) => {
  await p.eval("$('mixEdit').click();showPane('backPane')");
  assert.equal(await hand(p, "gain", ["down", .4], ["up", .4]), 70);
  assert.equal(await p.eval("document.querySelectorAll('.typed').length"), 0);
  const at = await p.eval("(()=>{const b=mixParts.get('backScale').pin;b.id='pinIt';const r=b.getBoundingClientRect();return [r.width/2,r.height/2]})()");
  await p.click("#pinIt", ...at);
  assert.deepEqual(await p.eval("[mix.includes('backScale'),document.activeElement===document.body]"), [true, true]);
}));

test("a number typed for one background never goes to the next", () => run(async (p) => {
  await p.eval("cueBack(3);showPane('backPane');0");
  await hand(p, "backSpeed", ["down", "number"], ["up", "number"]);
  await p.eval("document.querySelector('.typed').value='222';0");
  const was = await p.eval("JSON.stringify(back.sets)");
  await p.eval("cueBack(4);document.querySelector('.typed')?.dispatchEvent(new KeyboardEvent('keydown',{key:'Enter',bubbles:true,cancelable:true}));0");
  assert.equal(await p.eval("JSON.stringify(back.sets)"), was);
  await p.eval("fillBars()");
  assert.equal(await p.eval("document.querySelectorAll('.typed').length"), 0);
}));

test("leaving the pads ends the edit of a bank, and the number keys play again", () => run(async (p) => {
  for (const leave of ["setLayout('preview')", "$('edit').click()", "$('tabSeq').click()"]) {
    await p.eval("setLayout('performance');setBanks([{name:'A',scenes:[0]}]);pickBank(0,true);0");
    await p.eval(leave + ";0");
    assert.equal(await p.eval("bankEdit"), false, leave);
    await p.eval("$('tabLive').click()");
    await p.press("Digit4");
    assert.deepEqual(await p.eval("[scene,banksNow()[0].scenes]"), [3, [0]], leave);
    await p.eval("select(8);0");
  }
}));

test("Option-click on None does nothing: it cues nothing, so it must not turn the layer off", () => run(async (p) => {
  await p.eval("cueBack(2);backNone.dispatchEvent(new MouseEvent('click',{altKey:true,bubbles:true}))");
  assert.equal(await p.eval("back.on"), true);
}));

test("a fault on the picture is red, and the focused name of the project white", () => run(async (p) => {
  await p.eval("fail('WebGL');0");
  assert.equal(await p.eval("getComputedStyle($('warn')).color"), "rgb(255, 157, 146)");
  await p.eval("$('projName').focus();0"); await nap(400);
  assert.equal(await p.eval("getComputedStyle($('projName')).borderTopColor"), "rgb(233, 239, 236)");
}));

test("Blackout stays whole in the header with the strobe on, the room dimmed and the output lost", async () => {
  for (const native of [false, true]) {
    const p = await openPage({ still: true, keepMaps: true, dir, native });
    try {
      await p.eval("$('strobe').click();setMaster2=v=>{$('master').value=v;$('master').oninput();showOutput()};0".replace("setMaster2=", "window.setMaster2="));
      const cut = [];
      for (const w of [1181, 1230, 1280, 1360, 1460, 1461, 1512, 1600, 1700, 1701, 1760, 1920]) {
        await p.width(w, 855);
        for (const state of ["lost='';0", "lost='The window was closed.';0"]) for (const level of [100, 55, 99.9]) {
          await p.eval(state + `;setMaster2(${level});0`);
          if (!await p.eval("$('black').getBoundingClientRect().right<=innerWidth&&document.documentElement.scrollWidth<=innerWidth&&!$('strobeChip').hidden")) cut.push([native, w, state.length > 9, level].join());
        }
      }
      assert.deepEqual(cut, []);
      assert.deepEqual(p.errors, []);
    } finally { p.close(); }
  }
});

test("a drag on a slider of a background ends when the background changes, or when the button is up", () => run(async (p) => {
  await p.eval("cueBack(3);0");
  const send = (type, at, buttons) => p.eval(`(()=>{const s=$('backGain'),r=s.getBoundingClientRect();s.setPointerCapture=()=>{};s.dispatchEvent(new PointerEvent('pointer${type}',{pointerId:3,bubbles:true,button:0,buttons:${buttons},clientX:r.left+1+(r.width-2)*${at},clientY:r.top+4}));return [num('backGain'),!!slide]})()`);
  assert.deepEqual(await send("down", .4, 1), [60, true]);
  await p.eval("cueBack(4);0");
  const own = await p.eval("num('backGain')");
  assert.deepEqual(await send("move", .8, 1), [own, false]);
  await send("down", .4, 1);
  assert.deepEqual(await send("move", .8, 0), [60, false]);
}));
