// What the page does with the music engine (music.js): brings it the levels, shows what it hears, and records traces of it for tuning.
let mus=newMusic(),music=musicTake(mus,0),sharp=null,sharpBins=null,sharpWave=null,hearAt=0;
const hearLog=[],HEAR_SPAN=15,TRACE_MOST=600;
let trace=null;
const round2=v=>Math.round(v*100)/100;
/** One measurement, at its own time in seconds. What the engine hears is rounded as it is written into a trace, so that a replay hears the same. */
function hear(db,amp,at,source){
 at=Math.round(at*1e4)/1e4;db=db.map(v=>round2(Math.max(-100,v)));amp=+amp.toPrecision(4);
 if(!musicHear(mus,{at,db,amp},num('tempo')))return;
 if(trace&&trace.source===source){
  const t=Math.round((at-trace.from)*1e4)/1e4,bpm=num('tempo');if(t<0)return;
  if(trace.tempo.at(-1)?.[1]!==bpm)trace.tempo.push([t,bpm]);
  trace.samples.push([t,...db,amp,Math.round(lastReal*1e4)/10]);if(t>=TRACE_MOST)traceStop()
 }
}
// Demo has no sound. These are the levels of a plain groove at the tempo that is set. They fall fast, and a frame may miss the top of a kick; but here they are known at any time, so the engine hears them 120 times a second at least, whatever the frames do.
let demoWas=null;
function hearDemo(at){
 const w=demoWas,on=w!==null&&at-w.at<.5&&beat>=w.beat&&beat-w.beat<2,from=on?w:{at,beat},n=on?Math.max(1,Math.ceil((at-from.at)*120-.01)):1;demoWas={at,beat};
 for(let i=1;i<=n;i++){const b=from.beat+(beat-from.beat)*i/n,p=b%1,h=2*b%1;hear([-52+34*Math.exp(-5*p),-60+34*Math.exp(-11*p),-78+26*Math.exp(-9*h)],.5,from.at+(at-from.at)*i/n,'demo')}
}
let lastReal=0;
/** Once a frame: takes what came since the last one. real: seconds since then. */
function soundFrame(real,now){
 lastReal=real;const at=hearAt=now/1000;
 if(sharp){
  sharp.getFloatFrequencyData(sharpBins);sharp.getFloatTimeDomainData(sharpWave);let amp=0;for(const v of sharpWave)amp=Math.max(amp,Math.abs(v));hear(bandLevels(sharpBins,ac.sampleRate),amp,at,'input')
 // In a pause the beat stands still, and Demo with it: that is no music, and so neither a break nor, when the show goes on, a drop. A real input plays on.
 }else if(demo&&!paused)hearDemo(at);
 // The app brings its levels by itself. When they stop, the music has not.
 if(mus.state!=='none'&&(!(sharp||native||demo)||at-mus.at>.5))musicLost(mus,at);
 music=musicTake(mus,at);
 const was=hearLog.at(-1)?.state,events=Object.keys(music.events).filter(k=>music.events[k]);
 hearLog.push({at,bass:mus.recent.at(-1)?.db[0]??-100,kick:music.kick,old:hearOld,state:music.state,events});hearOld=false;while(at-hearLog[0].at>HEAR_SPAN)hearLog.shift();
 if(trace){
  const t=Math.round((at-trace.from)*1000)/1000,s=trace.seen;
  if(music.kick)s.kicks.push([t,round2(music.kick)]);if(hearLog.at(-1).old)s.old.push(t);for(const e of events)s.events.push([t,e]);if(music.state!==(was??'none')||!s.states.length)s.states.push([t,music.state]);
  if(t-(s.levels.at(-1)?.[0]??-1)>=.25)s.levels.push([t,round2(music.energy),round2(music.confidence),round2(music.tension),Math.round(600/music.beat)/10])
 }
 if(uiNow&&!$('soundPane').hidden)hearShow(at)
}
/** The bass detector of the impulse and the strobe has fired. It is only written down, to be compared. */
let hearOld=false;
const hearNames={none:'No signal',ambient:'Ambient',groove:'Groove',break:'Break',drop:'Drop'},hearColors={none:'#2a3438',ambient:'#5f7076',groove:'#8fd24f',break:'#45bfae',drop:'#ffffff'},hearMarks={breakStart:'break',dropCandidate:'drop?',dropConfirmed:'drop',falseDrop:'false'};
let hearShown='';
function hearShow(at){
 const beats=music.stateBeats,say=hearNames[music.state]+(music.state==='none'||!Number.isFinite(beats)?'':' · '+Math.floor(beats)),pct=v=>Math.round(v*100);
 const key=[say,pct(music.energy),pct(music.confidence),trace&&Math.floor(at-trace.from)].join();
 if(key!==hearShown){
  hearShown=key;$('hearState').textContent=say;$('hearState').style.color=music.state==='none'?'':hearColors[music.state];
  $('hearEnergy').textContent=pct(music.energy)+'%';$('hearSure').textContent=pct(music.confidence)+'%';
  if(trace){const s=Math.floor(at-trace.from);$('traceSay').textContent=Math.floor(s/60)+':'+String(s%60).padStart(2,'0')+' · '+trace.marks.length+(trace.marks.length===1?' mark':' marks')}
 }
 if($('hearBox').open)hearDraw(at)
}
// The last seconds: bass as an area, what the engine took for kicks above it, what the bass detector fired on under it, and the states as a band at the foot.
function hearDraw(at){
 const c=$('hearView'),r=devicePixelRatio||1,W=c.clientWidth,H=c.clientHeight;if(!W)return;if(c.width!==Math.round(W*r)||c.height!==Math.round(H*r)){c.width=Math.round(W*r);c.height=Math.round(H*r)}
 const x=c.getContext('2d'),X=t=>W*(1-(at-t)/HEAR_SPAN);x.setTransform(r,0,0,r,0,0);x.clearRect(0,0,W,H);
 const top=14,foot=H-20,Y=v=>foot-(foot-top)*Math.min(1,Math.max(0,(v+70)/65));
 x.beginPath();x.moveTo(X(hearLog[0].at),foot);for(const l of hearLog)x.lineTo(X(l.at),Y(l.bass));x.lineTo(W,foot);x.closePath();x.fillStyle='#3d5a2b';x.fill();
 hearLog.forEach((l,i)=>{const a=X(l.at),b=X(hearLog[i+1]?.at??at);x.fillStyle=hearColors[l.state];x.fillRect(a,H-6,Math.max(1,b-a+.5),6)});
 x.font='10px ui-monospace,Menlo,monospace';
 for(const l of hearLog){
  const a=X(l.at);
  if(l.kick){x.fillStyle='#bdff57';x.fillRect(a-1,top-2,2,3+9*l.kick)}
  if(l.old){x.fillStyle='#ffb454';x.fillRect(a-1,foot+3,2,8)}
  for(const e of l.events){x.fillStyle='#e9efec';x.fillRect(a,0,1,H-6);const text=hearMarks[e],w=x.measureText(text).width;x.fillText(text,a+3+w>W?a-3-w:a+3,9)}
 }
}
function traceShow(){$('traceGo').textContent=trace?'Stop and save':'Record trace';$('traceGo').classList.toggle('active',!!trace);$('traceMarks').hidden=!trace;$('traceSay').textContent=trace?'0:00 · 0 marks':''}
function traceStart(){
 const source=sharp?'input':native?'app':demo?'demo':'';if(!source){say('Turn on the input first. A trace needs something to hear.');return}
 trace={from:Math.round(hearAt*1e4)/1e4,source,tempo:[],samples:[],marks:[],seen:{kicks:[],old:[],events:[],states:[],levels:[]}};traceShow();
 say('Recording the levels, not the sound. Mark what you hear with Z, X, V and E.')
}
/** A recorded trace as a file. Its samples are [seconds, bass, mid, high, highest sample, ms since the last frame of the show]. */
function traceFile(t){
 return JSON.stringify({format:'TreeLive-sound-trace',version:1,detector:{version:MUSIC_VERSION,config:MUSIC},source:t.source,columns:['seconds','bass dB','mid dB','high dB','amplitude','frame ms'],tempo:t.tempo,marks:t.marks,seen:t.seen,samples:t.samples})
}
function traceStop(){
 const t=trace;if(!t)return;trace=null;traceShow();
 if(t.samples.length<2){say('Nothing was heard, so there is no trace to save.');return}
 const d=new Date,two=v=>String(v).padStart(2,'0');download(new Blob([traceFile(t)],{type:'application/json'}),`Sound-trace-${d.getFullYear()}-${two(d.getMonth()+1)}-${two(d.getDate())}-${two(d.getHours())}${two(d.getMinutes())}.json`)
}
const traceKeys={KeyZ:'break',KeyX:'build',KeyV:'drop',KeyE:'false'};
function traceMark(what){if(!trace)return;trace.marks.push([Math.round((hearAt-trace.from)*100)/100,what]);const b=$('traceMarks').querySelector(`[data-mark=${what}]`);b.classList.add('active');setTimeout(()=>b.classList.remove('active'),250)}
/** Z, X, V and E set marks while a trace is recorded, and do nothing otherwise. */
function traceKey(e){const what=trace&&!e.shiftKey&&traceKeys[e.code];if(!what)return false;e.preventDefault();traceMark(what);return true}
$('traceGo').onclick=()=>{trace?traceStop():traceStart();$('traceGo').blur()};
for(const b of $('traceMarks').querySelectorAll('button'))b.onclick=()=>{traceMark(b.dataset.mark);b.blur()};
traceShow();
