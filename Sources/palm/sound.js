// The microphone, and what the show makes of it. The sound stays in this page and is not kept: only the numbers of hear.js leave the audio thread. That it listens, and to which input, belongs to the computer and not to the project.
// mic is the open input. ear, mood and director are the three steps from sound to light; the show asks them and nothing else.
let micOn=false,mic=null,micRun=0,micBusy=false,micFault='',micDenied=false,micNext=0,ear=newEar(),mood=newMood(),director=newDirector(),earLag=Infinity,earSeen=-1e9,earFrame=0,earLate=[0,Infinity],micWoken=0,micTried=0,earKick=false,facts=null,soundText='';
const MIC='palmlive.mic';let micWant={id:'',label:''};try{micWant={...micWant,...JSON.parse(keep.get(MIC+'.input'))}}catch{}
const micAlive=()=>!!mic&&performance.now()-earSeen<1500,earTime=()=>earLag<Infinity?performance.now()/1000-earLag:ear.t,cueNow=()=>director.layers.at(-1).at;
// Hops come in small heaps; the one that waited least tells how late the sound is.
// Its clock stands still while the sound does, after a pause or on another output: when for a second every hop came later than the lag says, the lag is a new one.
function earTake(hops){for(const h of hops){const now=performance.now(),lag=now/1000-h.t;if(lag<earLag+.04)earLate=[now,Infinity];earLate[1]=Math.min(earLate[1],lag);earLag=Math.min(earLag+1e-5,lag);if(now-earLate[0]>1000){earLag=earLate[1];earLate=[now,Infinity]}earSeen=now;if(earHear(ear,h,tempo()))earKick=true}}

const micAsk=id=>navigator.mediaDevices.getUserMedia({video:false,audio:{echoCancellation:false,autoGainControl:false,noiseSuppression:false,...(id?{deviceId:{exact:id}}:{})}}),micList=async()=>(await navigator.mediaDevices.enumerateDevices()).filter(d=>d.kind==='audioinput'),letGo=s=>s?.getTracks().forEach(t=>t.stop());
/** The input that was chosen, and no other in its place. A browser may give it another id after a restart; its name stays. */
async function micStream(){
 if(!micWant.id)return micAsk('');
 try{return await micAsk(micWant.id)}catch(e){if(!/^(OverconstrainedError|NotFoundError)$/.test(e.name))throw e}
 // Names are only given to a page that has had a microphone: then, and only then, one is opened for them.
 if(!(await micList()).some(d=>d.label))letGo(await micAsk(''));const d=(await micList()).find(d=>d.label&&d.label===micWant.label);if(!d)throw Error('“'+(micWant.label||'The chosen input')+'” is not connected.');
 micWant.id=d.deviceId;return micAsk(d.deviceId)
}
/** The inputs there are, and the chosen one also when it is not there, so that another can be taken. */
async function micOffer(){
 let list=[];try{list=(await micList()).filter(d=>d.deviceId&&d.deviceId!=='default')}catch{}
 const S=$('micDevice');S.replaceChildren(new Option('The system’s input'+(mic&&!micWant.id&&mic.track.label?': '+mic.track.label:''),''),...list.map((d,i)=>new Option(d.label||'Input '+(i+1),d.deviceId)));
 if(micWant.id&&!list.some(d=>d.deviceId===micWant.id))S.add(new Option((micWant.label||'The chosen input')+' (not connected)',micWant.id));S.value=micWant.id
}
function micShut(){const m=mic;mic=null;if(!m)return;letGo(m.stream);m.ctx.onstatechange=null;m.ctx.close().catch(()=>{})}
async function micOpen(){
 const run=++micRun;micShut();micBusy=true;micFault='';soundTell();let stream,ctx;
 try{
  if(!navigator.mediaDevices?.getUserMedia)throw Error('This browser gives the page no microphone. Open it in Chrome.');
  stream=await micStream();if(run!==micRun)return letGo(stream);
  ctx=new AudioContext({latencyHint:'interactive'});const from=ctx.createMediaStreamSource(stream),out=ctx.createGain();out.gain.value=0;out.connect(ctx.destination);let pull=null;
  try{
   // A page opened from the disk may not load a module from a blob, only from an address that holds the text itself.
   const code=hearBank+';registerProcessor("ear",class extends AudioWorkletProcessor{constructor(){super();this.bank=hearBank(sampleRate);this.none=new Float32Array(128)}process([input]){let s=input[0]??this.none;if(input.length>1){s=new Float32Array(s.length);for(const c of input)for(let i=0;i<s.length;i++)s[i]+=c[i]/input.length}const hops=this.bank(s);if(hops.length)this.port.postMessage(hops);return true}})';
   await ctx.audioWorklet.addModule('data:text/javascript;charset=utf-8,'+encodeURIComponent(code));const node=new AudioWorkletNode(ctx,'ear',{numberOfInputs:1,numberOfOutputs:1});node.port.onmessage=e=>{if(run===micRun)earTake(e.data)};from.connect(node);node.connect(out)
  }catch{
   // Without an audio thread the page takes the newest samples itself, with every frame. What a very slow frame has missed counts as time that went by.
   const an=ctx.createAnalyser(),bank=hearBank(ctx.sampleRate),all=new Float32Array(an.fftSize=32768);let at=ctx.currentTime,missed=0;from.connect(an);an.connect(out);
   pull=()=>{const due=Math.round((ctx.currentTime-at)*ctx.sampleRate),n=Math.min(all.length,due);if(n<256)return;at+=due/ctx.sampleRate;missed+=(due-n)/ctx.sampleRate;an.getFloatTimeDomainData(all);earTake(bank(all.subarray(all.length-n)).map(h=>({...h,t:h.t+missed})))}
  }
  if(run!==micRun){letGo(stream);return ctx.close()}
  const track=stream.getAudioTracks()[0];track.onended=()=>{if(run===micRun){micShut();micFault='The microphone was disconnected.';soundTell()}};
  // A new input counts its time from zero. The tempo that was heard last goes on.
  ear={...newEar(),P:ear.P};earLag=Infinity;earSeen=performance.now();mic={stream,ctx,track,pull};ctx.onstatechange=soundTell;micWake();micDenied=false;
 }catch(e){
  if(run!==micRun)return;letGo(stream);ctx?.close().catch(()=>{});micDenied=e.name==='NotAllowedError';
  micFault=micDenied?'No access to the microphone. Allow it beside the address of the page and in the system’s privacy settings, then switch this off and on.':e.name==='NotFoundError'?'There is no microphone.':e.name==='NotReadableError'?'The microphone is in use or does not answer.':e.message
 }finally{if(run===micRun)await micOffer();if(run===micRun){micBusy=false;micNext=performance.now()+5000;soundTell()}}
}
const micWake=()=>{if(mic&&mic.ctx.state!=='running')mic.ctx.resume().catch(()=>{})};addEventListener('pointerdown',micWake);
function micSet(on){
 if(on===micOn)return;micOn=on;try{on?keep.set(MIC,'1'):localStorage.removeItem(MIC)}catch{}
 if(on){mood=newMood();micOpen()}else{micRun++;micBusy=false;micFault='';micShut();
  // The show goes on at the tempo it had.
  if(ear.P)setTempo(60/ear.P);ear=newEar();facts=null}
 showAll()
}
$('micBtn').onclick=()=>{$('micBtn').blur();micSet(!micOn)};
$('micDevice').onchange=()=>{const o=$('micDevice').selectedOptions[0];micWant={id:o.value,label:o.value?o.text.replace(/ \(not connected\)$/,''):''};try{keep.set(MIC+'.input',JSON.stringify(micWant))}catch{}$('micDevice').blur();if(micOn)micOpen()};
navigator.mediaDevices?.addEventListener?.('devicechange',()=>{if(!micOn||micBusy)return;if(mic)micOffer();else if(!micDenied)micOpen()});
addEventListener('pagehide',micShut);

/** One frame of listening: how many beats went by, what the music does now, and with it what the show does. */
function soundFrame(dt,running){
 // While the page itself hangs, no sound can arrive: that says nothing about the input.
 const now=performance.now();if(now-earFrame>300)earSeen=Math.min(now,earSeen+now-earFrame);earFrame=now;mic?.pull?.();
 if(!micOn){const db=dt*tempo()/60;if(running){palmBeat+=db;direct(director,null,null,db,palmHold)}return}
 if(!mic&&!micBusy&&!micDenied&&performance.now()>micNext)micOpen();
 // Once somebody has clicked in the page, a sound that was put to sleep may be woken without a hand; one that does not wake is opened anew.
 if(!mic||mic.ctx.state==='running')micWoken=now;else if(navigator.userActivation?.hasBeenActive!==false){if(now-micTried>1000){micTried=now;micWake()}if(now-micWoken>8000){micShut();micFault='The microphone fell asleep.';micNext=now+1000}}
 // An input that stopped sending without a word is opened anew.
 if(mic&&mic.ctx.state==='running'&&performance.now()-earSeen>4000){micShut();micFault='The microphone stopped sending.';micNext=performance.now()+1000}
 const alive=micAlive(),time=earTime(),db=clockStep(ear,{time,dt,tempo:tempo(),beat:palmBeat,alive});
 facts=earFacts(ear,time,earKick,alive);earKick=false;ear.calm=moodStep(mood,facts,db,dt);
 if(running){palmBeat+=db;direct(director,mood,facts,db,palmHold)}
}
/** What the light needs to know: the kick, the detail of the high tones, the tension, and the wave of a return. Without a microphone the clock gives the kick. */
function musicNow(){
 if(!micOn){const kick=Math.exp(-5*(palmBeat%1));return {kick,detail:kick,build:0,release:99}}
 return {kick:director.kick,detail:ear.detail*(mood.state==='ambient'?.4:1),build:mood.build,release:Math.min(99,mood.release)}
}
// A show begins on the beat, if there is one.
function soundStart(){const off=micOn&&ear.sure>.5?earOff(ear,earTime(),0):0;palmBeat=off<0?off+1:off;director=newDirector()}
const heardBpm=()=>ear.P?(60/ear.P).toFixed(1)+' BPM':'';
/** The state of the sound in words, for the card and the list under “Output”. */
function soundWords(){
 if(!micOn)return 'Off. The show follows the BPM';if(micFault)return micFault+(micDenied?'':' Trying again.')+' The show goes on quietly';if(!mic)return 'Waiting for the microphone…';
 if(mic.ctx.state!=='running')return 'Click in this window: the browser starts sound only then';if(!micAlive())return 'The microphone sends nothing';
 if(ear.silent>2)return 'Only silence. Check the input and its access in the system’s privacy settings';if(ear.peak>.98)return 'Too loud: turn the level of this input down';
 return MOODS[mood.state]+(ear.sure>.5?' · '+heardBpm():mood.state==='ambient'?' · listening for a steady kick':ear.P?' · '+heardBpm()+', by the clock':'')
}
function soundTell(){
 sw('micBtn',micOn);$('soundBody').hidden=!micOn;const text=soundWords();if(text!==soundText){soundText=text;$('soundSay').textContent=text}
 $('soundSay').classList.toggle('bad',micOn&&(!!micFault||!!mic&&!micAlive()));
 $('levelO').textContent=micAlive()?Math.round(ear.level)+' dB · room '+Math.round(ear.floor)+' dB':'–'
}
// The lamp and the bar follow every frame, the words four times a second.
function soundLamp(){if(!micOn||editing)return;const on=micAlive();$('levelBar').style.width=on?hearClamp((ear.level+70)/70)*100+'%':'0';$('kickLamp').style.opacity=on?Math.max(.12,1-(earTime()-ear.last)*5):.12}
