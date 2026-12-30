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
// size: how hard a kick hits here. hits: every start of a low tone in the last seconds, with its height; the kicks are the high ones among them. last: the last kick.
// P: seconds of a beat, once it was heard well; at: the time of one beat; sure: 0 to 1; run: how many of the last eight beats had their kick.
const newEar=()=>({t:0,bass:[],size:0,hits:[],last:-9,floor:-60,level:-120,loud:-120,up:-100,high:-100,highSlow:-100,detail:0,peak:0,silent:0,P:0,at:0,sure:0,run:0,agreed:0,estAt:0,calm:false});
/** One hop. Says whether a kick is in it. hint: the tempo set by hand, for music that leaves it open. calm: the kicks are known to be away, so how hard they hit is remembered. */
function earHear(E,h,hint=120){
 const dt=Math.max(.001,Math.min(.1,h.t-E.t)),[b0,b1,b2,b3,b4,b5]=h.b,bass=Math.hypot(b0,b1),high=Math.hypot(b4,b5),soft=(a,b,s)=>a+(b-a)*(1-Math.exp(-dt/s));E.t=h.t;
 const all=hearDb(Math.hypot(bass,b2,b3,high));E.level=soft(E.level,all,.4);E.floor+=all<E.floor?(all-E.floor)*.05:dt*.7;E.peak=Math.max(h.peak,E.peak*Math.exp(-dt/1.5));E.silent=h.peak>1e-6?0:E.silent+dt;
 E.up=soft(E.up,10*Math.log10(1e-8+.02*(b2*b2+b3*b3)+high*high),.5);
 // Detail: how far the high tones stand out from what they were a moment ago.
 const hi=hearDb(high);E.high=soft(E.high,hi,.012);E.highSlow=soft(E.highSlow,hi,.6);E.detail=Math.max(E.detail*Math.exp(-dt*9),hi>-75?hearClamp((E.high-E.highSlow-2)/9):0);
 // A hit is a steep rise of the bass, well out of the bass that is always there.
 const low=Math.min(...E.bass,bass),rise=bass-low;E.bass.push(bass);if(E.bass.length>5)E.bass.shift();
 if(!E.calm)E.size*=.5**(dt/4);
 let hit=E.hits.at(-1),kick=false;
 if(rise>E.size*.2&&rise>low*.3&&rise>4e-4&&!(h.t-hit?.t<.09)){hit={t:h.t,v:0,kick:false};E.hits.push(hit);while(E.hits[0].t<h.t-9||E.hits.length>90)E.hits.shift()}
 // It takes some hops to its full height. A kick is as loud as the kicks here are, louder than the notes of a bass between them; where the beat is known, one on the beat may be lower.
 if(hit&&h.t-hit.t<.05&&bass>hit.v){
  hit.v=bass;const near=E.sure>.5&&Math.abs(hearWrap((hit.t-E.at)/E.P))<.13;
  if(!hit.kick&&hit.t-E.last>.2&&bass>E.size*(near?.5:.75)){hit.kick=kick=true;E.last=hit.t}
  // One bang louder than the music must not make the ear deaf for the kicks after it.
  E.size=Math.max(E.size,E.hits.length>5?Math.min(bass,E.size*1.15):bass)
 }
 if(h.t-E.estAt>.25){E.estAt=h.t;earTempo(E,hint)}
 if(E.run>=6&&h.t-E.last<1)E.loud=E.loud<-119?E.level:soft(E.loud,E.level,4);
 return kick
}
/** The beat of the last seconds. First the grid on which all the hits lie: for a step of the right length they all fall at the same place in it. Then which of its steps carry the kick. */
function earTempo(E,hint=120){
 const now=E.t,l=E.hits.filter(q=>q.t>now-8),w=l.map(q=>Math.exp((q.t-now)/4)*Math.min(1,q.v/(E.size||1))),W=w.reduce((a,b)=>a+b,0),known=E.P;
 const agree=T=>{let x=0,y=0;l.forEach((q,i)=>{const a=(now-q.t)/T*2*Math.PI;x+=w[i]*Math.cos(a);y+=w[i]*Math.sin(a)});return [Math.hypot(x,y)/W,Math.atan2(y,x)]};
 E.sure=E.run=0;if(l.length<5){E.agreed=0;return}
 const tries=[];for(let T=.1;T<=1.001;T*=1.003)tries.push([T,agree(T)[0]]);
 // Half of the right step fits as well as the right one, so the longest of the good ones counts.
 const best=Math.max(...tries.map(q=>q[1]));let j=tries.findLastIndex(q=>q[1]>best*.94);while(j>0&&tries[j-1][1]>=tries[j][1])j--;let T=tries[j][0];
 // A straight line through the hits, counted in steps, gives the length to a thousandth.
 for(let k=0;k<3;k++){const t0=now-agree(T)[1]/(2*Math.PI)*T;let sw=0,sn=0,st=0,nn=0,nt=0;l.forEach((q,i)=>{const n=Math.round((q.t-t0)/T);if(Math.abs((q.t-t0)/T-n)>.25)return;sw+=w[i];sn+=w[i]*n;st+=w[i]*(q.t-t0);nn+=w[i]*n*n;nt+=w[i]*n*(q.t-t0)});const d=sw*nn-sn*sn;if(d>1e-9){const q=(sw*nt-sn*st)/d;if(Math.abs(q/T-1)<.05)T=q}}
 const [R,turn]=agree(T),t0=now-turn/(2*Math.PI)*T,steps=Math.floor(8/T),height=new Float64Array(steps+1);
 l.forEach(q=>{const x=(q.t-t0)/T,n=-Math.round(x);if(n>=0&&n<=steps&&Math.abs(x+n)<.25)height[n]=Math.max(height[n],q.v)});
 // Every so many steps a beat: the kick stands out from the steps between, and what is missing counts as nothing. Steps before the first hit and after the last do not count. Where nothing stands out, every step is a beat, unless the tempo set by hand says otherwise.
 const first=l[0].t-.5*T,end=Math.min(now-.06,l.at(-1).t+.5*T);let beat=null;
 for(const m of [1,2,3,4,6,8]){
  if(m*T<.295||m*T>1.02)continue;
  const sums=Array.from({length:m},()=>[0,0,0,0]);height.forEach((v,n)=>{const t=t0-n*T;if(t>end||t<first)return;const g=Math.exp(-n*T/4),s=sums[n%m];s[0]+=g*v;s[1]+=g;if(v)s[2]+=g;s[3]++});
  if(sums.some(s=>!s[1]))continue;const mean=sums.map(s=>s[0]/s[1]),c=mean.indexOf(Math.max(...mean)),rest=mean.filter((_,i)=>i!==c),out=m===1?1:mean[c]/Math.max(1e-9,rest.reduce((a,b)=>a+b,0)/(m-1)),away=Math.abs(Math.log2(m*T*hint/60)),stay=known&&Math.abs(m*T/known-1)<.04;
  const good=sums[c][2]/sums[c][1]>.6?(m===1||out>1.3&&sums.every(s=>s[3]>2)?Math.min(out,4):.8)*(stay?1.15:1)*(away<.04?1.3:1)/(1+.05*away):0;if(good>(beat?.good??0))beat={m,c,good}
 }
 if(!beat){E.agreed=0;return}
 const P=beat.m*T,at=t0-beat.c*T,seen=new Set(l.filter(q=>q.t>now-8.3*P&&Math.abs(hearWrap((q.t-at)/P))<.13).map(q=>Math.round((q.t-at)/P)));
 E.run=Math.min(8,seen.size);E.sure=hearClamp((R-.62)/.28)*hearClamp(E.run/6);E.agreed=E.sure>.7?E.agreed+1:0;
 // Another tempo than the one that is known has to be heard for a second before it counts.
 if(E.sure>.55&&(known&&Math.abs(P/known-1)<.03||E.agreed>=4)){E.P=P;E.at=at}else E.sure=Math.min(E.sure,.5)
}
/** How far the clock of the show is from the heard beat at this time of the sound, in beats, -.5 to .5. */
const earOff=(E,time,beat)=>E.P?hearWrap((time-E.at)/E.P-beat):0;
/** What the ear knows at this time of the sound, for moodStep. alive: the input still sends. Then the last kick is as old as the sound that has come, not as the frame: a page that stutters has missed no kick. */
function earFacts(E,time,kick,alive=true){
 return {kick,miss:((alive?E.t:time)-E.last)/(E.P||.5),sure:alive?E.sure:0,run:alive?E.run:0,signal:alive&&E.level>Math.max(-66,E.loud-18),up:alive?E.up:-100,dull:E.highSlow<E.level-34}
}
/** The beats that pass in dt seconds. The clock runs at the last tempo that was heard well, else at the one set by hand, and slides onto the heard beat over some beats, never backwards. */
function clockStep(E,{time,dt,tempo,beat,alive=true}){
 const db=dt/(E.P||60/tempo),off=alive&&E.sure>.5?earOff(E,time,beat+db):0;return db+hearClamp(off*Math.min(1,db/3),-.3*db,.3*db)
}
