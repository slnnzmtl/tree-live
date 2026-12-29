// What the audience gets: the state shown for it, Blackout, lost connections, and the keys of both windows.
import assert from "node:assert/strict";
import test, { after } from "node:test";
import { buildPage, openPage } from "./tools.mjs";

const dir = buildPage();
const pages = {};
const open = async (native) => {
  const page = pages[native] ??= await openPage({ still: true, keepMaps: true, dir, native });
  // The show stands still unless a test moves it on.
  await page.eval("if(black)$('black').click();if(paused)$('pause').click();setEditing(false);stopAudio();0");
  return page;
};
after(() => { for (const p of Object.values(pages)) p.close(); });
const state = (page) => page.eval("showNext(),showOutput(),[$('airTo').textContent,$('airWhat').textContent,$('airPlay').textContent]");

test("destination, content and playback are three separate things", async () => {
  const page = await open(false);
  assert.deepEqual(await state(page), ["Preview only", "Program", "Running"]);
  await page.eval("tSeq=true;route=[0,1,2];resetRoute();setControl('auto',64);0");
  await page.eval("phrase=60.5;0");
  assert.match((await state(page))[2], /^Next in [34] beats$/);
  await page.press("Space");
  assert.deepEqual(await state(page), ["Preview only", "Program", "Paused"]);
  await page.press("Space");
  await page.eval("setEditing(true);$('outWhite').click()");
  assert.deepEqual(await state(page), ["Preview only", "White mask", "Scenes wait"]);
  await page.eval("$('black').click()");
  assert.equal((await state(page))[1], "Blackout");
  await page.eval("$('black').click();tSeq=false;0");
});

test("Blackout ends the white mask and the strobe, and lifting it brings back the program alone", async () => {
  const page = await open(false);
  await page.eval("setEditing(true);$('outWhite').click();$('strobe').click();strobeHold=true;0");
  assert.deepEqual(await page.eval("[outMode,fxs.strobe]"), ["white", true]);
  const before = await page.eval("beat");
  await page.eval("$('black').click()");
  assert.deepEqual(await page.eval("[black,outMode,fxs.strobe,strobeHold,$('outWhite').disabled]"), [true, "program", false, false, true]);
  await page.eval("$('outWhite').click();$('strobe').click();setEditing(false)");
  await page.press("KeyS");
  await page.down("KeyF");
  assert.deepEqual(await page.eval("[outMode,fxs.strobe,strobeHold]"), ["program", false, false], "no white mask and no strobe while the output is dark");
  await page.up("KeyF");
  // The show keeps its time.
  await page.until(`beat>${before}+.5`);
  await page.eval("$('black').click()");
  assert.deepEqual(await page.eval("[black,outMode,fxs.strobe,strobeHold,$('strobe').disabled]"), [false, "program", false, false, false]);
});

test("Blackout stays in reach in every workspace, at every width, however far the page is scrolled", async () => {
  for (const native of [false, true]) {
    const page = await open(native);
    for (const [width, editing] of [[760, false], [760, true], [1000, true], [1181, false], [1360, true], [1700, false]]) {
      await page.width(width);
      await page.eval(`setEditing(${editing});scrollTo(0,9999)`);
      const hit = "(()=>{const b=$('black').getBoundingClientRect();return document.elementFromPoint(b.x+b.width/2,b.y+b.height/2)?.id})()";
      assert.equal(await page.eval(hit), "black", `${native ? "app" : "browser"}, ${width} px, ${editing ? "Map" : "Live"}`);
    }
    await page.width(1360);
    await page.eval("scrollTo(0,0)");
  }
});

test("a closed projector window is noticed, and Reconnect opens it again", async () => {
  const page = await open(false);
  await page.eval(`window.realOpen=open;window.made=[];open=()=>{const f=document.createElement('iframe');f.hidden=true;document.body.append(f);
    const w={document:f.contentDocument,closed:false,close(){this.closed=true}};made.push(w);return w};$('screen').click()`);
  assert.equal((await state(page))[0], "Projector");
  await page.eval("made[0].closed=true;0");
  assert.equal((await state(page))[0], "Disconnected");
  assert.deepEqual(await page.eval("[$('screen').textContent,$('msg').textContent]"), ["Reconnect", "The projector window was closed. Press Reconnect."]);
  await page.eval("$('screen').click()");
  assert.deepEqual([(await state(page))[0], await page.eval("$('screen').textContent")], ["Projector", "Projector ↗"]);
  // A reload of that window leaves it empty.
  await page.eval("made[1].onkeydown({code:'KeyF',key:'f',target:made[1].document.body,preventDefault(){}});0");
  assert.equal(await page.eval("strobeHold"), true);
  await page.eval("made[1].document.body.replaceChildren();0");
  assert.equal((await state(page))[0], "Disconnected");
  // F was held in it: its release is never heard of.
  assert.equal(await page.eval("strobeHold"), false);
  await page.eval("open=realOpen;0");
});

test("the projector window has the keys of the workspace that is open", async () => {
  const page = await open(false);
  await page.eval(`window.realOpen=open;open=()=>{const f=document.createElement('iframe');f.hidden=true;document.body.append(f);return window.pop={document:f.contentDocument,closed:false,close(){}}};$('screen').click();open=realOpen;select(0);
    window.hit=(code,key=code,type='onkeydown')=>pop[type]({code,key,target:pop.document.body,preventDefault(){}});0`);
  await page.eval("hit('ArrowRight')");
  assert.equal(await page.eval("scene"), 1);
  await page.eval("hit('Space',' ')");
  assert.equal(await page.eval("paused"), true);
  await page.eval("hit('Space',' ');hit('Space',' ','onkeyup');hit('KeyF','f')");
  assert.deepEqual(await page.eval("[paused,space,strobeHold]"), [false, false, true]);
  await page.eval("pop.onblur()");
  assert.equal(await page.eval("strobeHold"), false);
  // In Map the same keys move the chosen point and hold the hand.
  const x = "m.groups[0].p[0][0]";
  await page.eval("setEditing(true);pickPoint(m.groups[0],0);sync()");
  const from = await page.eval(x);
  await page.eval("hit('ArrowRight')");
  assert.ok((await page.eval(x)) > from);
  await page.eval("hit('Space',' ')");
  assert.deepEqual(await page.eval("[scene,paused,space]"), [1, false, true]);
  await page.eval("hit('Space',' ','onkeyup');hit('KeyB','b')");
  assert.deepEqual(await page.eval("[space,black]"), [false, true]);
  await page.eval("hit('KeyB','b');$('undo').click();projection=null;0");
});

test("Syphon that stops by itself is a lost output; the one that is switched off is not", async () => {
  const page = await open(true);
  const to = async () => (await state(page))[0];
  await page.eval("$('syphon').click()");
  await page.until("syphon");
  assert.equal(await to(), "Syphon");
  // The app reports a fault.
  await page.eval("syphonState(false,'Syphon error')");
  assert.deepEqual([await to(), await page.eval("$('syphon').textContent")], ["Disconnected", "Reconnect"]);
  await page.eval("sent.length=0;$('syphon').click()");
  assert.equal(await page.eval("sent.find(m=>m.kind==='start'||m.kind==='stop').kind"), "start");
  await page.until("syphon&&!lost");
  // It says nothing at all any more: eight frames without an answer.
  await page.eval("window.realAck=frameAck;frameAck=()=>{};0");
  await page.until("lost");
  assert.equal(await to(), "Disconnected");
  assert.equal(await page.eval("$('msg').textContent"), "Syphon stopped answering. Press Reconnect.");
  // It is tried on, and one answer is enough.
  await page.eval("frameAck=realAck;0");
  await page.until("!lost");
  assert.equal(await to(), "Syphon");
  await page.eval("sent.length=0;$('syphon').click();syphonState(false,'Syphon is off')");
  assert.equal(await to(), "Preview only");
  assert.deepEqual(page.errors, []);
});

test("Blackout survives a page that is loaded again, as after a crash", async () => {
  const page = await openPage({ still: true, keepMaps: true, dir, native: true });
  try {
    await page.eval("$('black').click()");
    await page.reload();
    assert.deepEqual(await page.eval("[black,$('black').textContent,$('strobe').disabled]"), [true, "Restore · B", true]);
    assert.match(await page.eval("$('msg').textContent"), /Blackout is still on/);
    await page.eval("$('black').click()");
    await page.reload();
    assert.equal(await page.eval("black"), false);
  } finally { page.close(); }
});

test("a map the app cannot read is told, and the output stays connected", async () => {
  const page = await open(true);
  await page.eval("syphonState(true,'');mapRefused()");
  assert.equal((await state(page))[0], "Syphon");
  assert.match(await page.eval("$('msg').textContent"), /last good map/);
  await page.eval("syphon=false;0");
});
