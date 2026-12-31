// What the music does: its kicks, how sure they are, and the state it is in. Pure, like creature-sim.js: it knows neither the page nor the frame, so a recorded trace gives the same answer every time (tests/replay.mjs).
// It hears measurements: three band levels in dB, before the meters scale and smooth them, each with its own time in seconds. Between two of them any time may pass.
const MUSIC_VERSION=1;
const MUSIC={
 // A rise is taken against the lowest level of the last .05 s, and only what lies within so many dB of the loudest the band has lately been counts: a hat that comes out of silence is no kick. The bass tells least: a note of a loud line rises as much as a kick, and under a long kick it hardly falls. A kick falls through the mids, a note of the bass does not, so they count most; but there is no kick without some bass: it rises or, in music driven to its limit, dips for a moment.
 back:.05,reach:12,low:.6,mid:1.2,high:.1,least:5,bass:.7,
 // The bass moves at least this share of what it does with the usual kick: a snare over a held bass does not move it.
 same:.22,
 // How fast that loudest level sinks, in dB a second: before there is a groove, and after.
 sink:2.5,sinkSlow:.5,
 // An onset is a kick from this share of the usual kick on; more where the beat does not expect one, less where it does.
 fresh:.6,on:.42,near:.8,off:1.25,
 // Two kicks are at least this many beats apart, half of it when the second is much the stronger. The beat may be this far off the tempo that is set.
 apart:.55,drift:.08,
 // Where in the beat the kick falls is voted on by the rises of so many beats, the older the less; another place takes over when it has this many times the votes.
 vote:8,fade:4,turn:1.3,
 // Shares of sureness, 0 to 1: for a rhythm, and for a drop.
 rhythm:.6,sure:.72,
 // The bass has gone when it is this much under that of the groove: 9 dB is 35% in amplitude.
 gone:9,
 // Under this level there is no music, in dB.
 floor:-72,
 // In beats: a break after so many missing, sooner when the bass went too, and later by as many as slow frames may have hidden, up to so many; what a drop needs before it; how long it lasts.
 missing:3.3,missingBare:2.3,hidden:5,before:4,again:2,confirm:3.4,drop:16,forget:128
};
const musClamp=(v,lo=0,hi=1)=>Math.min(hi,Math.max(lo,v)),musEvents=()=>({breakStart:false,dropCandidate:false,dropConfirmed:false,falseDrop:false});
function newMusic(){
 return {at:null,recent:[],period:.4,tempo:0,mark:null,last:null,hits:0,missed:0,confidence:0,ref:14,tops:null,swing:0,peak:0,peakSwing:0,peakUntil:0,peakAt:0,rises:[],hid:null,hidden:0,isKick:false,armed:true,
  state:'none',since:0,grooved:false,base:null,candidate:null,barred:false,quiet:0,zero:0,
  short:null,top:null,energy:0,highs:null,highsSlow:null,busy:0,busySlow:0,tension:0,envelope:0,kick:0,events:musEvents()}
}
const musBeats=(m,since,now)=>since===null?Infinity:(now-since)/m.period;
function musState(m,state,at){if(m.state===state)return;m.state=state;m.since=at}
/** No input, or nothing on it: the rhythm is forgotten, and nothing that comes after it is a drop. */
function musicLost(m,at){musState(m,'none',at);m.recent=[];m.rises=[];m.peakUntil=0;m.isKick=false;m.armed=true;m.mark=m.last=m.base=m.candidate=m.hid=null;m.hits=m.missed=m.hidden=0;m.confidence=m.energy=m.tension=0;m.grooved=false;m.short=m.highs=m.highsSlow=m.tops=null;m.ref=14;m.swing=0}
/** How far a moment is from the nearest expected kick, in beats, -.5 to .5; null while none is expected. */
function musOff(m,at){if(m.mark===null)return null;const p=(at-m.mark)/m.period;return p-Math.round(p)}
/**
 * Hears one measurement. at: its time in seconds; db: bass, mid, high; amp: the highest sample; tempo: the BPM that is set.
 * One with a time that was heard already says nothing new and is passed over.
 */
function musicHear(m,{at,db,amp=1},tempo){
 if(m.at!==null&&at<=m.at)return false;
 const dt=m.at===null?1/60:at-m.at;m.at=at;
 if(tempo!==m.tempo){m.tempo=tempo;m.period=60/tempo}
 // A hole in the sound is no break of the music.
 if(dt>.5)musicLost(m,at);
 const loud=Math.max(...db),beat=m.period;m.quiet=loud<MUSIC.floor?m.quiet+dt:0;m.zero=amp===0?m.zero+dt:0;
 if(m.zero>2*beat||m.quiet>Math.max(2,4*beat)){if(m.state!=='none')musicLost(m,at);m.recent=[{at,db}];return true}
 if(m.state==='none')musState(m,'ambient',at);
 const near=tau=>1-Math.exp(-dt/tau);
 // Levels: the present one against the loudest of the last half minute.
 m.short=m.short===null?loud:m.short+(loud-m.short)*near(.35);m.top=m.top===null||m.short>m.top?m.short:m.top+(m.short-m.top)*near(30);m.energy=musClamp(1+(m.short-m.top)/18);
 // The rise.
 const low=[0,1,2].map(i=>m.recent.reduce((v,r)=>Math.min(v,r.db[i]),db[i]));
 const tops=m.tops||db;m.tops=db.map((v,i)=>Math.max(v,MUSIC.floor,m.tops?m.tops[i]-(m.grooved?MUSIC.sinkSlow:MUSIC.sink)*dt:-100));
 const up=db.map((v,i)=>Math.min(24,Math.max(0,v-Math.max(low[i],tops[i]-MUSIC.reach)))),dip=db[0]>tops[0]-6?m.recent.reduce((v,r)=>Math.max(v,r.db[0]-db[0]),0):0,moved=Math.max(up[0],dip),swing=moved>Math.max(MUSIC.bass,m.swing*MUSIC.same),rise=MUSIC.low*up[0]+MUSIC.mid*up[1]+MUSIC.high*up[2];
 m.recent.push({at,db});while(m.recent.length>1&&at-m.recent[0].at>MUSIC.back)m.recent.shift();
 if(rise<m.ref*.3)m.armed=true;
 if(at<m.peakUntil){m.peak=Math.max(m.peak,rise);m.peakSwing=Math.max(m.peakSwing,moved)}else if(m.peakUntil){m.peakUntil=0;if(m.isKick){m.ref+=(m.peak-m.ref)*.18;m.swing+=(m.peakSwing-m.swing)*.15}m.rises.push([m.peakAt,m.peak]);musVote(m,at)}
 // Expected kicks that did not come.
 while(m.mark!==null&&at>m.mark+1.3*m.period){m.mark+=m.period;m.missed++;if(m.hid===null||m.hid<m.mark-1.5*m.period)m.confidence*=.84;if(m.missed>8)m.hits=0}
 const off=musOff(m,at),known=m.confidence>.4&&off!==null,gap=musBeats(m,m.last,at);
 const share=!known?MUSIC.fresh:Math.abs(off)<.14?MUSIC.on:Math.abs(off)<.28?MUSIC.near:MUSIC.off;
 const open=m.armed||at<m.peakUntil&&!m.isKick,is=open&&swing&&rise>Math.max(MUSIC.least,m.ref*share)&&gap>=(rise>1.3*m.ref?MUSIC.apart/2:MUSIC.apart);
 // A kick needs two or three measurements to rise, so a stroke that began weakly may still become one.
 if(is){m.isKick=true;m.hidden=0}
 // The click of a kick in the mids and highs lasts some 20 ms. In a frame that took longer it can fall between two measurements, and only the bass shows that something was there. That is not enough to call it a kick: a note of the bass would pass for one. But it is no missing kick either.
 else if(dt>.019&&known&&Math.abs(off)<.14&&swing&&gap>.5&&(m.hid===null||at-m.hid>.5*m.period)){m.hid=at;m.hidden=Math.min(MUSIC.hidden,m.hidden+1)}
 if(m.armed&&swing&&(rise>MUSIC.least||is)){m.armed=false;m.peak=rise;m.peakSwing=moved;m.peakAt=at;m.peakUntil=at+.07;m.isKick=is}
 if(is){
  musKick(m,at,db,off,gap,musClamp(.35+.65*rise/(m.ref||1),.35,1))
 }
 // The usual kick is forgotten slowly, so that a rolling bass alone does not become one.
 m.ref=Math.max(8,m.ref*Math.exp(-dt/((m.grooved?96:24)*m.period)));
 musMove(m,at,db,dt,near);return true
}
/**
 * Where in the beat the kick falls, and how long the beat is, are found together: the grid that the strongest rises of late lie on best.
 * So a first guess that was a note of the bass is put right, and a tempo that is a little off, or moves, is followed.
 */
function musVote(m,at){
 while(m.rises.length&&at-m.rises[0][0]>MUSIC.vote*m.period)m.rises.shift();
 if(m.mark===null||m.rises.length<5)return;
 const set=60/m.tempo,votes=(t,b)=>m.rises.reduce((s,[u,v])=>{const d=(u-t)/b,off=Math.abs(d-Math.round(d));return off<.12?s+v*v*(1-off/.12)*Math.exp((u-at)/(MUSIC.fade*m.period)):s},0);
 const top=Math.max(...m.rises.map(r=>r[1])),from=m.rises.filter(r=>r[1]>.7*top).slice(-4);
 let best=null,most=0;
 // The tempo that is set is taken when others are no better.
 for(const [u] of from)for(let i=0;i<=2*MUSIC.drift/.005;i++){const step=(i%2?1:-1)*Math.ceil(i/2)*.005,b=set*(1+step),v=votes(u,b)*(1-Math.abs(step)*.5);if(v>most*1.001){most=v;best=[u,b]}}
 if(!best)return;
 const [u,b]=best,mark=u+Math.floor((at-u)/b+.5)*b,d=(mark-m.mark)/b,off=Math.abs(d-Math.round(d));
 if(off<.2){m.period+=(b-m.period)*.5;if(m.mark<=at&&Math.abs(mark-m.mark)<.5*b)m.mark+=(Math.min(mark,at)-m.mark)*.5}
 else if(most>votes(m.mark,m.period)*MUSIC.turn){m.period=b;m.mark=mark>at?mark-b:mark;m.hits=Math.min(m.hits,2);
  // In a groove the kicks count from the new place. In a break the last kick stays when it was: the bass that rolls on turns the grid as well, and the kick that comes back would seem to have been away for a beat only.
  if(m.last!==null&&(m.state==='groove'||m.state==='drop'))m.last=Math.max(m.last,m.mark)}
}
function musKick(m,at,db,off,gap,strength){
 const away=m.state==='break'||m.state==='ambient'&&m.grooved,strong=m.base===null||db[0]>m.base-7;
 m.kick=Math.max(m.kick,strength);m.envelope=Math.max(m.envelope,strength);
 if(away&&strong&&!m.barred&&gap>=(m.candidate===false?MUSIC.again:MUSIC.before)){
  // The first kick after a break: at once a candidate, and the beat counts from it.
  m.events.dropCandidate=true;m.candidate={at,hits:0};m.mark=at;m.last=at;m.missed=0;musState(m,'drop',at);return
 }
 const good=off!==null&&Math.abs(off)<.22;
 if(good){m.mark+=Math.round((at-m.mark)/m.period)*m.period;m.mark+=(at-m.mark)*.5;m.confidence+=(1-Math.abs(off)*1.6-m.confidence)*.2;m.hits++;m.missed=0}
 else if(m.mark===null||m.confidence<.45){m.mark=at;m.hits=m.mark===null?0:Math.floor(m.hits/2);m.confidence*=.7}
 else m.confidence*=.93;
 if(m.candidate&&good)m.candidate.hits++;
 m.last=at
}
/** The states, and what grows while the kick is away. */
function musMove(m,at,db,dt,near){
 const gap=musBeats(m,m.last,at),beats=musBeats(m,m.since,at);
 if(m.state==='groove'||m.state==='drop')m.base=m.base===null?db[0]:Math.max(m.base+(db[0]-m.base)*near(8*m.period),-60);
 const bare=m.base!==null&&db[0]<m.base-MUSIC.gone;
 if(m.state==='ambient'||m.state==='break'){
  // A groove that came in softly.
  if(m.confidence>=MUSIC.rhythm&&m.hits>=8&&m.missed===0){musState(m,'groove',at);m.grooved=true;m.barred=false;m.candidate=null}
  else if(m.state==='break'&&beats>MUSIC.forget)musState(m,'ambient',at)
 }else if(m.state==='groove'){
  if(gap>m.hidden+(bare?MUSIC.missingBare:MUSIC.missing)){m.events.breakStart=true;m.candidate=null;m.hits=0;musState(m,'break',at)}
 }else if(m.state==='drop'){
  const c=m.candidate;
  if(c&&c.hits>=2){m.events.dropConfirmed=true;m.candidate=null;m.confidence=Math.max(m.confidence,MUSIC.sure);m.hits=Math.max(m.hits,8)}
  else if(c&&musBeats(m,c.at,at)>MUSIC.confirm){m.events.falseDrop=true;m.candidate=false;m.hits=0;musState(m,'break',at)}
  else if(!c&&gap>m.hidden+(bare?MUSIC.missingBare:MUSIC.missing)){m.events.breakStart=true;m.candidate=null;m.hits=0;musState(m,'break',at)}
  else if(!c&&beats>MUSIC.drop)musState(m,'groove',at)
 }
 // Tension: highs that climb and strokes that come thicker, while the kick is away.
 const high=Math.max(db[2],MUSIC.floor);m.highs=m.highs===null?high:m.highs+(high-m.highs)*near(1);m.highsSlow=m.highsSlow===null?high:m.highsSlow+(high-m.highsSlow)*near(7);
 const want=gap>2?musClamp((m.highs-m.highsSlow)/7):0;m.tension+=(want-m.tension)*near(want>m.tension?.6:.25)
}
/** What came since the last call, for one frame of the show: a kick and an event are handed out once. now: the time of the frame. */
function musicTake(m,now){
 const beats=v=>Number.isFinite(v)?Math.max(0,v):Infinity,on=m.state!=='none';
 const out={state:m.state,stateBeats:beats(musBeats(m,m.since,now)),energy:m.energy,tension:m.tension,confidence:m.confidence,gap:beats(musBeats(m,m.last,now)),
  kick:m.kick,kickEnvelope:m.last===null||!on?0:m.envelope*Math.exp(-Math.max(0,now-m.last)/.12),kickPhase:m.mark===null||!on?0:(((now-m.mark)/m.period)%1+1)%1,beat:m.period,events:m.events};
 m.kick=0;m.envelope=m.last===null?0:out.kick||m.envelope;m.events=musEvents();return out
}
