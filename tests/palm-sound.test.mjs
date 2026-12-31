// Palm Live listens: a microphone that is a made-up one, everything after it as in the show.
import assert from "node:assert/strict";
import test, { after } from "node:test";
import { buildPage, openPage } from "./tools.mjs";
import { RATE, track } from "./music.mjs";

const dir = buildPage(), pages = [];
after(() => pages.forEach((p) => p.close()));
/** A page whose microphone plays kicks at 130 BPM, or whatever window.level makes of them. window.asked: what the page asked for. */
const open = async (more = {}) => {
  const page = await openPage({ still: true, dir, file: "Palm-Live.html", ready: "window.ready", ...more }); pages.push(page);
  const until = page.until; page.until = (what) => until(what, 30_000);
  await page.until("groveAir&&!groveAsked&&groveAir.key===groveKey()");
  const P = 60 / 130, t = track(16 * P); t.four(0, 16 * P, 130); const b64 = Buffer.from(Int16Array.from(t.out, (v) => Math.max(-1, Math.min(1, v)) * 32767).buffer).toString("base64");
  await page.eval(`window.asked=[];window.fault=null;window.named='Mixer';window.inputs=[{kind:'audioinput',deviceId:'a',label:'Laptop'},{kind:'audioinput',deviceId:'b',label:'Mixer'}];
    const M=navigator.mediaDevices;M.enumerateDevices=async()=>inputs;
    M.getUserMedia=async want=>{asked.push(want);if(fault)throw new DOMException(fault,fault);const id=want.audio.deviceId?.exact;if(id&&!inputs.some(d=>d.deviceId===id))throw new DOMException('gone','OverconstrainedError');
      const c=window.source=new AudioContext({sampleRate:${RATE}}),raw=Uint8Array.from(atob("${b64}"),v=>v.charCodeAt(0)),pcm=new Int16Array(raw.buffer),b=c.createBuffer(1,pcm.length,${RATE});b.copyToChannel(Float32Array.from(pcm,v=>v/32767),0);
      const s=c.createBufferSource(),g=window.level=c.createGain(),to=c.createMediaStreamDestination();s.buffer=b;s.loop=true;s.connect(g);g.connect(to);s.start();c.resume();window.given=to.stream;return to.stream};0`);
  return page;
};
const listen = async (p) => { await p.eval("$('micBtn').scrollIntoView();0"); await p.click("#micBtn", 20, 10); };

test("the page hears the music on its audio thread, runs at its tempo and stands on its beat; off, it goes on at that tempo by the clock", async () => {
  const p = await open(); assert.deepEqual(await p.eval("[asked.length,$('soundBody').hidden,soundWords()]"), [0, true, "Off. The show follows the BPM"]);
  await listen(p); await p.until("mood.state==='groove'&&ear.sure>.9");
  const a = await p.eval("asked[0].audio"); assert.deepEqual(a, { echoCancellation: false, autoGainControl: false, noiseSuppression: false });
  assert.ok(await p.eval("mic&&!mic.pull"), "the audio thread, not the fallback"); await p.until("Math.abs(60/ear.P-130)<.3");
  await p.eval("setPlay('show');0"); await p.until("palmBeat>8&&director.mood==='groove'");
  assert.ok(Math.abs(await p.eval("earOff(ear,earTime(),palmBeat)")) < .12); assert.match(await p.eval("$('soundSay').textContent"), /^Groove · 1(29|30)\.\d BPM$/); assert.match(await p.eval("$('health').textContent"), /MusicGroove/);
  // A page that hangs for three seconds has missed nothing.
  await p.eval("(()=>{window.seen=new Set;const f=moodStep;moodStep=(...a)=>{const r=f(...a);seen.add(mood.state);return r};const t=performance.now();while(performance.now()-t<3000);})()"); await p.eval("new Promise(r=>setTimeout(r,2500))"); assert.deepEqual(await p.eval("[[...seen],micAlive()]"), [["groove"], true]);
  // A few seconds without the kick are a break, and the kick is a return only after a long groove.
  await p.eval("level.gain.value=.02;0"); await p.until("mood.state==='break'"); assert.ok(await p.eval("playing()&&!darkReason()"));
  const beat = await p.eval("palmBeat"); await listen(p); assert.deepEqual(await p.eval("[micOn,mic,tempo(),given.getTracks()[0].readyState]"), [false, null, 130, "ended"]); await p.until(`palmBeat>${beat}+4`); assert.equal(await p.eval("director.layers.length"), 1);
  assert.deepEqual(p.errors, []);
});

test("opened from the disk, as people do, it hears on the audio thread too", async () => {
  const p = await open({ asFile: true }); assert.equal(await p.eval("location.protocol"), "file:"); await listen(p); await p.until("mic&&micAlive()"); assert.ok(await p.eval("!mic.pull")); await p.until("mood.state==='groove'"); assert.deepEqual(p.errors, []);
});

test("an input that is pulled out leaves the show running and is opened again when it is back, and no other takes its place", async () => {
  const p = await open(); await listen(p); await p.until("micAlive()&&$('micDevice').length===3");
  await p.eval("$('micDevice').value='b';$('micDevice').onchange();0"); await p.until("asked.at(-1).audio.deviceId?.exact==='b'&&mic&&!micBusy&&micAlive()");
  await p.eval("setPlay('show');inputs.pop();mic.track.stop();mic.track.onended();0"); assert.match(await p.eval("$('soundSay').textContent"), /disconnected.*goes on quietly/);
  const n = await p.eval("asked.length"); await p.eval("micNext=0;0"); await p.until(`asked.length>${n}&&!micBusy`);
  assert.match(await p.eval("soundWords()"), /“Mixer” is not connected/); assert.equal(await p.eval("mic"), null); assert.ok(await p.eval("playing()&&!darkReason()"));
  // It comes back with another id: the browser gives new ones now and then.
  await p.eval("inputs.push({kind:'audioinput',deviceId:'c',label:'Mixer'});navigator.mediaDevices.dispatchEvent(new Event('devicechange'));0"); await p.until("mic&&!micBusy&&micAlive()"); assert.equal(await p.eval("asked.at(-1).audio.deviceId.exact"), "c");
  assert.deepEqual(p.errors, []);
});

test("without access it says so, asks no second time by itself, and the show runs", async () => {
  const p = await open(); await p.eval("fault='NotAllowedError';0"); await listen(p); await p.until("micFault"); assert.match(await p.eval("$('soundSay').textContent"), /^No access to the microphone/);
  await p.eval("setPlay('show');micNext=0;0"); const beat = await p.eval("palmBeat"); await p.until(`palmBeat>${beat}+3`); assert.equal(await p.eval("asked.length"), 1); assert.equal(await p.eval("mood.state"), "ambient");
  await p.eval("fault='NotReadableError';0"); await listen(p); await listen(p); await p.until("/in use/.test(micFault)"); await p.eval("fault=null;micNext=0;0"); await p.until("mic&&!micFault"); assert.deepEqual(p.errors, []);
});

test("where there is no audio thread the page takes the samples itself and hears the same", async () => {
  const p = await open(); await p.eval("AudioWorklet.prototype.addModule=()=>Promise.reject(Error('none'));0"); await listen(p); await p.until("mood.state==='groove'");
  assert.ok(await p.eval("!!mic.pull")); assert.ok(Math.abs(await p.eval("60/ear.P") - 130) < 1.5); assert.deepEqual(p.errors, []);
});

test("that it listens is kept on this computer and not in the project", async () => {
  const p = await open(); const was = await p.eval("JSON.stringify(proj)"); await listen(p); await p.until("micAlive()"); assert.equal(await p.eval("localStorage.getItem('palmlive.mic')"), "1"); assert.equal(await p.eval("JSON.stringify(proj)"), was);
  await p.reload(); await p.until("window.ready"); assert.ok(await p.eval("micOn&&!$('soundBody').hidden")); await p.eval("$('micBtn').click()"); assert.equal(await p.eval("localStorage.getItem('palmlive.mic')"), null);
});

test("with music a creature acts for a kick of the groove or a return, never in a break or on an unsure beat", async () => {
  const p = await open(); await p.eval("requestAnimationFrame=()=>0;creSet({on:true,mode:'auto',kind:'gecko'});play='show';micOn=true;0");
  const acts = await p.eval(`(()=>{const real=creatureAct;let n=0;creatureAct=()=>{n++;creActed=palmBeat};creHolds=creHolds.length?creHolds:[[500,500,0]];const A=creShowing(),out={acts:A.acts};
    for(const state of ['ambient','break','build','groove']){n=0;creActed=palmBeat=0;mood.state=state;mood.returned=false;for(let i=0;i<65*8;i++){palmBeat+=1/8;facts={kick:i%8===0};creatureFrame(1/60)}out[state]=n}
    n=0;creActed=palmBeat;mood.state='return';mood.returned=true;facts={kick:true};creatureFrame(1/60);mood.returned=false;creatureFrame(1/60);out.return=n;creatureAct=real;return out})()`);
  assert.ok(acts.acts > 0, JSON.stringify(acts)); assert.deepEqual([acts.ambient, acts.break, acts.build, acts.groove, acts.return], [0, 0, 0, Math.floor(64 / acts.acts), 1], JSON.stringify(acts));
});

test("after the sound stood still the show finds the real kick again, and a sound that fell asleep is woken without a hand", async () => {
  const p = await open(); await listen(p); await p.until("mood.state==='groove'&&ear.sure>.9"); const lag = await p.eval("earLag");
  await p.eval("(async()=>{const c=mic.ctx,wake=c.resume.bind(c);c.resume=async()=>{};await c.suspend();await new Promise(r=>setTimeout(r,900));c.resume=wake})()"); await p.until("mic.ctx.state==='running'"); await p.eval("new Promise(r=>setTimeout(r,2500))");
  const now = await p.eval("[earLag,performance.now()/1000-ear.t]"); assert.ok(now[0] > lag + .5, `${lag} ${now}`); assert.ok(Math.abs(now[0] - now[1]) < .15, `${now}`); assert.deepEqual(p.errors, []);
});

test("another input can be taken when the chosen one is not there, and none is opened in its place meanwhile", async () => {
  const p = await open({ storage: { "palmlive.mic.input": JSON.stringify({ id: "gone", label: "Sound card" }) } }); await listen(p); await p.until("micFault&&!micBusy");
  assert.deepEqual(await p.eval("[...$('micDevice').options].map(o=>o.text)"), ["The system’s input", "Laptop", "Mixer", "Sound card (not connected)"]); assert.equal(await p.eval("$('micDevice').value"), "gone"); assert.equal(await p.eval("asked.filter(a=>!a.audio.deviceId).length"), 0);
  // Set by hand, the tempo counts while nothing is heard.
  await p.eval("ear.P=.4;ear.sure=1;setTempo(90);0"); assert.equal(await p.eval("ear.P"), 0);
  await p.eval("$('micDevice').value='b';$('micDevice').onchange();0"); await p.until("mic&&!micBusy&&micAlive()"); assert.deepEqual(await p.eval("[micWant,$('micDevice').options.length]"), [{ id: "b", label: "Mixer" }, 3]);
  await p.eval("inputs.push({kind:'audioinput',deviceId:'d',label:'New'});navigator.mediaDevices.dispatchEvent(new Event('devicechange'));0"); await p.until("$('micDevice').options.length===4"); assert.deepEqual(p.errors, []);
});
