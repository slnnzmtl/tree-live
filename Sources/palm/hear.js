// What the microphone hears, as numbers: six bands ten times in a tenth of a second, and out of them the kicks, the tempo and how sure it is. No sound is kept, only the last seconds of these numbers.
/** Turns samples into hops of 512: the strength of each band, the highest sample, and the time of the hop in seconds of sound. It runs in the audio thread as text, so it may use nothing from outside. */
function hearBank(rate){
 const HOP=512,edges=[35,90,160,600,2200,6000,Math.min(12000,rate*.45)],band=(lo,hi)=>[filter(lo,true),filter(hi,false)],sum=new Float64Array(6);let n=0,count=0,peak=0;
 // A second-order filter: what is above f, or what is below it.
 function filter(f,high){const w=2*Math.PI*f/rate,c=Math.cos(w),a=Math.sin(w)*Math.SQRT1_2,d=1+a,b=high?(1+c)/2:(1-c)/2;return {b0:b/d,b1:(high?-2:2)*b/d,a1:-2*c/d,a2:(1-a)/d,x1:0,x2:0,y1:0,y2:0}}
 const bands=Array.from({length:6},(_,i)=>band(edges[i],edges[i+1]));
 return samples=>{
  const hops=[];
  for(let k=0;k<samples.length;k++){
   const s=samples[k]||0;if(s>peak)peak=s;else if(-s>peak)peak=-s;
   for(let i=0;i<6;i++){let v=s;for(const f of bands[i]){const y=f.b0*(v+f.x2)+f.b1*f.x1-f.a1*f.y1-f.a2*f.y2;f.x2=f.x1;f.x1=v;f.y2=f.y1;f.y1=Math.abs(y)<1e-15?0:y;v=y}sum[i]+=v*v}
   count++;if(++n===HOP){hops.push({t:count/rate,b:Array.from(sum,v=>Math.sqrt(v/HOP)),peak});sum.fill(0);n=0;peak=0}
  }
  return hops
 }
}

const hearDb=v=>20*Math.log10(Math.max(1e-6,v)),hearClamp=(v,a=0,b=1)=>Math.max(a,Math.min(b,v)),hearWrap=v=>v-Math.round(v);
// size: how hard a kick hits here; hard: how hard they did while there was a beat. hits: every knock of the last seconds, with its height; the kicks are the high ones among them. last: the last kick.
// P: seconds of a beat, once it was heard well; at: the time of one beat; sure: 0 to 1; run: how many of the last eight beats had their kick.
const newEar=()=>({t:0,bass:[],size:0,hard:0,hits:[],last:-9,floor:-60,level:-120,loud:-120,up:-100,high:-100,highSlow:-100,detail:0,peak:0,silent:0,P:0,at:0,sure:0,run:0,agreed:0,estAt:0,calm:false});
/** One hop. Says whether a kick is in it. hint: the tempo set by hand, for music that leaves it open. calm: the kicks are known to be away, so how hard they hit is remembered longer. */
function earHear(E,h,hint=120){
 const dt=Math.max(.001,Math.min(.1,h.t-E.t)),[b0,b1,b2,b3,b4,b5]=h.b,high=Math.hypot(b4,b5),soft=(a,b,s)=>a+(b-a)*(1-Math.exp(-dt/s));E.t=h.t;
 const all=hearDb(Math.hypot(b0,b1,b2,b3,high));E.level=soft(E.level,all,.4);E.floor+=all<E.floor?(all-E.floor)*.05:dt*.7;E.peak=Math.max(h.peak,E.peak*Math.exp(-dt/1.5));E.silent=h.peak>1e-6?0:E.silent+dt;
 E.up=soft(E.up,10*Math.log10(1e-8+.02*(b2*b2+b3*b3)+high*high),.5);
 // Detail: how far the high tones stand out from what they were a moment ago.
 const hi=hearDb(high);E.high=soft(E.high,hi,.012);E.highSlow=soft(E.highSlow,hi,.6);E.detail=Math.max(E.detail*Math.exp(-dt*9),hi>-75?hearClamp((E.high-E.highSlow-2)/9):0);
 // A kick is known by its knock, not by its depth: down there the bass is as loud as it is, and a laptop hears little of either.
 const knock=Math.hypot(.4*b0,b1,.7*b2),low=Math.min(...E.bass,knock),rise=knock-low;E.bass.push(knock);if(E.bass.length>5)E.bass.shift();
 E.size=Math.max(E.size*.5**(dt/(E.calm?16:4)),(E.calm?.6:.15)*E.hard);E.hard*=.5**(dt/90);
 let hit=E.hits.at(-1),kick=false;
 // Two do not begin within 90 ms, but a kick right behind the note of a bass does.
 if(rise>E.size*.2&&rise>low*.3&&rise>4e-4&&(!(h.t-hit?.t<.09)||h.t-hit.t>.05&&knock>hit.v*1.25)){hit={t:h.t,v:0,kick:false};E.hits.push(hit);while(E.hits[0].t<h.t-9||E.hits.length>90)E.hits.shift()}
 // It takes some hops to its full height. A kick is as loud as the kicks here are; where the beat is known, one on the beat may be lower, and one beside it has to be as loud.
 if(hit&&h.t-hit.t<.05&&knock>hit.v){
  hit.v=knock;const known=E.sure>.5,near=known&&Math.abs(hearWrap((hit.t-E.at)/E.P))<.13;
  if(!hit.kick&&hit.t-E.last>.2&&knock>E.size*(near?.55:known?.85:.75)){hit.kick=kick=true;E.last=hit.t}
  // One bang louder than the music must not make the ear deaf for the kicks after it.
  E.size=Math.max(E.size,E.hits.length>5?Math.min(knock,E.size*1.15):knock)
 }
 if(h.t-E.estAt>.25){E.estAt=h.t;earTempo(E,hint);if(E.calm)earSofter(E)}
 if(E.run>=6&&h.t-E.last<1){E.loud=E.loud<-119?E.level:soft(E.loud,E.level,4);E.hard=Math.max(E.hard,E.size)}
 return kick
}
/** Kicks that seem to be away may only have been turned down: four in a row on the beat, all about as loud. Then that is how hard they hit now. */
function earSofter(E){
 if(!E.P)return;const n=Math.floor((E.t-.06-E.at)/E.P),v=[0,1,2,3].map(k=>Math.max(0,...E.hits.filter(q=>Math.abs(q.t-E.at-(n-k)*E.P)<.05).map(q=>q.v))),lo=Math.min(...v),hi=Math.max(...v);
 if(lo>.2*E.hard&&lo>.65*hi)E.size=E.hard=hi
}
/** The beat of the last eight seconds: of all lengths and places a beat could have, the one where most beats have a loud hit and most of the loud hits are on a beat. */
function earTempo(E,hint=120){
 // Loud ones count for much more than the notes of a bass between them; old ones for less.
 const now=E.t,known=E.P,l=E.hits.filter(q=>q.t>now-8&&q.t<now-.05).map(q=>({t:q.t,s:Math.min(1.2,q.v/(E.size||1))**4,w:Math.exp((q.t-now)/5)})),all=l.reduce((a,q)=>a+q.s*q.w,0);
 E.sure=E.run=0;if(l.length<5||!all){E.agreed=0;return}
 const first=l[0].t,wide=.018;
 // How well a beat every P seconds with one at t0 fits: full is how much of a kick its beats have, held how much of the hits is on them.
 const fit=(P,t0)=>{const beats=new Map();let on=0;for(const q of l){const x=(q.t-t0)/P,n=Math.round(x),d=(x-n)*P/wide;if(d*d>9)continue;const g=q.s*Math.exp(-.5*d*d);on+=g*q.w;beats.set(n,Math.max(beats.get(n)??0,g))}
  let sum=0,W=0;for(let n=Math.ceil((first-.03-t0)/P);t0+n*P<now-.08;n++){const w=Math.exp((t0+n*P-now)/5);W+=w;sum+=w*Math.min(1,beats.get(n)??0)}return {full:W?sum/W:0,held:on/all}};
 let best=null;
 for(let P=.295;P<1.02;P*=1.003){
  let x=0,y=0;for(const q of l){const a=(now-q.t)/P*2*Math.PI;x+=q.w*q.s*Math.cos(a);y+=q.w*q.s*Math.sin(a)}
  const mid=now-Math.atan2(y,x)/(2*Math.PI)*P,away=Math.abs(Math.log2(P*hint/60)),like=(known&&Math.abs(P/known-1)<.03?1.2:1)/(1+.1*away);
  for(let k=0;k<4;k++){
   // The place is moved into the middle of the hits around it.
   let t0=mid+k*P/4,sw=0,sd=0;for(const q of l){const x=(q.t-t0)/P,d=(x-Math.round(x))*P;if(Math.abs(d)<.12*P){sw+=q.w*q.s;sd+=q.w*q.s*d}}// It cannot be better than what lies near it.
   if(sw/all*like<(best?.good??0)*.98)continue;if(sw)t0+=sd/sw;
   const f=fit(P,t0),good=f.full*f.held*like;if(good>(best?.good??0))best={P,t0,good}
  }
 }
 if(!best){E.agreed=0;return}
 // A straight line through the hits, counted in beats, gives the length to a thousandth.
 let {P,t0}=best;
 // The hand may say that every second kick is a beat: then it is the louder one.
 if(Math.abs(P*hint/30-1)<.04&&2*P<1.02){const b=fit(2*P,t0+P);if(b.held>fit(2*P,t0).held)t0+=P;P*=2}
 for(let k=0;k<3;k++){let sw=0,sn=0,st=0,nn=0,nt=0;for(const q of l){const n=Math.round((q.t-t0)/P),d=q.t-t0-n*P,w=q.w*q.s;if(Math.abs(d)>.05)continue;sw+=w;sn+=w*n;st+=w*(q.t-t0);nn+=w*n*n;nt+=w*n*(q.t-t0)}const D=sw*nn-sn*sn;if(D>1e-9){const p=(sw*nt-sn*st)/D;if(Math.abs(p/P-1)<.02){t0+=(st-p*sn)/sw;P=p}}}
 const f=fit(P,t0),seen=new Set(l.filter(q=>q.s>.1&&q.t>now-8.3*P&&Math.abs(hearWrap((q.t-t0)/P))*P<.05).map(q=>Math.round((q.t-t0)/P)));
 E.fit=f;E.run=Math.min(8,seen.size);E.sure=hearClamp((f.full-.4)/.3)*hearClamp((f.held-.3)/.2)*hearClamp(E.run/6);E.agreed=E.sure>.7?E.agreed+1:0;
 // Another tempo than the one that is known has to be heard for a second before it counts.
 if(E.sure>.55&&(known&&Math.abs(P/known-1)<.03||E.agreed>=4)){E.P=P;E.at=t0}else E.sure=Math.min(E.sure,.5)
}
/** How far the clock of the show is from the heard beat at this time of the sound, in beats, -.5 to .5. */
const earOff=(E,time,beat)=>E.P?hearWrap((time-E.at)/E.P-beat):0;
/** What the ear knows at this time of the sound, for moodStep. alive: the input still sends. Then the last kick is as old as the sound that has come, not as the frame: a page that stutters has missed no kick. */
function earFacts(E,time,kick,alive=true){
 return {kick,alive,miss:((alive?E.t:time)-E.last)/(E.P||.5),sure:alive?E.sure:0,run:alive?E.run:0,signal:alive&&E.level>Math.max(-66,E.loud-18),up:alive?E.up:-100,dull:E.highSlow<E.level-34}
}
/** The beats that pass in dt seconds. The clock runs at the last tempo that was heard well, else at the one set by hand, and slides onto the heard beat over some beats, never backwards. */
function clockStep(E,{time,dt,tempo,beat,alive=true}){
 const db=dt/(E.P||60/tempo),off=alive&&E.sure>.5?earOff(E,time,beat+db):0;return db+hearClamp(off*Math.min(1,db/3),-.3*db,.3*db)
}
