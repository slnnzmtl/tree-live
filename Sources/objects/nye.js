// The New Year of the palms: a countdown, the year and fireworks, drawn over everything else and before the gate. Plain functions of what they are given; nothing here reads a clock, so a test can play them any night.
// Midnight follows the wall clock and never the beat. What a moment shows depends on that moment alone: a frame that was lost is not made up for, and nothing is played twice.
// What is in memory only: “armed” is never saved, so a page that was loaded again is disarmed.
const NYE_TARGET=Date.UTC(2026,11,31,18,30); // 1 January 2027, 00:00 in Asia/Kolkata (UTC+5:30, no summer time)
// In seconds from midnight. in: time freezes: what runs over the leaves slows down until rest, and stands for two seconds. red: the leaves of the countdown come up, before the 10. late: the page that first sees midnight this long after it does not begin. year: how long 2027 stays. show: from here the show comes back. end: all of it is over. volley: how long one by hand lasts.
// Two parts more, each off until somebody turns it on. night: the last two minutes begin; copper: the colours have gathered in it; strip: a rib goes out every so many seconds from there; gaze: the eyes begin to turn. wake: the first eye opens after midnight; long: all of it is over.
const NYE={in:-15,rest:-12,red:-10.6,first:-10,late:2,year:4,flanks:4.2,willow:12,show:19,end:25,volley:6.5,night:-120,copper:-60,strip:5,gaze:-30,wake:40,long:60};
/** armed: midnight may begin. played: it has, and does not again. missed: nobody was there for it. zero: the running clock at midnight. own: the running clock at the start of a rehearsal, which only the console ever shows. plain: fireworks only, without the numbers. intro, finale: with the last two minutes, with the second birth. since: when the last minute was asked for; soft: how far it has come up since then, for one that is turned on in the middle of it. t: the seconds of now, or null. */
const newNye=()=>({armed:false,played:false,missed:false,zero:null,own:null,plain:false,intro:false,finale:false,volleys:[],shots:0,run:'',t:null,last:null,since:null,soft:1});
// at: {wall, mono} in milliseconds: the clock of the day, which somebody may set, and one that only runs.
const nyeLeft=at=>(at.wall-NYE_TARGET)/1000;
/** Arms midnight; false when it has passed. */
function nyeArm(N,at){if(nyeLeft(at)>=0)return false;Object.assign(N,{armed:true,played:false,missed:false,zero:null,last:null,own:null,volleys:[],since:at.mono});return true}
const nyeDisarm=N=>nyeCancel(N);
/** The countdown from 10, or from an earlier second, and what follows, now, with a clock of its own. Not while midnight is armed: nothing may stand in its way. */
function nyeRehearse(N,at,from=NYE.first){if(N.armed)return false;N.own=at.mono-(from-NYE.first)*1000;N.since=null;return true}
/** One volley of fireworks by hand, without a date; not while midnight is armed or a rehearsal runs, which nobody but the console may see. The sides take turns. */
function nyeVolley(N,at){if(N.armed||N.own!==null)return false;N.volleys=[...N.volleys.slice(-1),{at:at.mono,n:N.shots++}];return true}
/** Stops at once whatever runs, and disarms. */
function nyeCancel(N){Object.assign(N,{armed:false,missed:false,zero:null,last:null,own:null,volleys:[],run:'',t:null})}
const nyeFrom=N=>N.intro?NYE.night:NYE.in,nyeTo=N=>N.finale?NYE.long:NYE.end;
/** Once a frame, also in a pause. */
function nyeStep(N,at){
 N.volleys=N.volleys.filter(v=>at.mono-v.at<NYE.volley*1000);N.run='';N.t=null;N.soft=N.since===null?1:nyeEase(0,2000,at.mono-N.since);
 if(N.armed){
  let t=nyeLeft(at);
  if(N.zero===null&&t>=0){
   // Midnight itself. It counts when the countdown was seen, or when this is at most a moment late.
   if(N.last!==null||t<=NYE.late){N.zero=at.mono-t*1000;N.played=true}
   // It is over and nothing waits any more, so fireworks by hand are free.
   else{N.missed=true;N.armed=false;return N}
  }
  if(N.zero!==null){
   // From here time only goes on: neither a clock that was set back nor a sleep plays anything again.
   t=N.last=Math.max(t,(at.mono-N.zero)/1000,N.last??0);if(t>=nyeTo(N)){N.armed=false;N.zero=null;return N}
  }else N.last=t>=NYE.in&&t<0?t:null;
  if(t>=nyeFrom(N)){N.run='midnight';N.t=t;N.own=null;return N}
 }
 if(N.own!==null){const t=NYE.first+(at.mono-N.own)/1000;if(t<nyeTo(N)){N.run='rehearsal';N.t=t}else N.own=null}
 return N
}
/** What is written at a moment: 10 to 1, then the year. */
const nyeText=t=>t===null||t<NYE.first||t>=NYE.year?'':t>=0?'2027':String(Math.ceil(-t));
const nyeEase=(a,b,x)=>{const u=Math.max(0,Math.min(1,(x-a)/(b-a)));return u*u*(3-2*u)};
/** A time for the console: 00:14:06. */
function nyeWord(s,hours=true){s=Math.max(0,s);const two=v=>String(Math.floor(v)).padStart(2,'0');return (hours?two(s/3600)+':':'')+two(s/60%60)+':'+two(s%60)}

// The digits, made of heavy bars with flat ends: [x, y, x, y] of their middles, across 0 to 1 and down 0 to 1 of the digit. The renderers get these bars and no font, and the search for a place measures the very same ones.
const NYE_BARS=(()=>{const T=[0,0,1,0],M=[0,.5,1,.5],B=[0,1,1,1],L=[0,0,0,1],R=[1,0,1,1],lt=[0,0,0,.5],lb=[0,.5,0,1],rt=[1,0,1,.5],rb=[1,.5,1,1];
 return [[T,B,L,R],[[.62,0,.62,1],[.45,.069,0,.2]],[T,rt,[1,.42,0,1],B],[T,[.3,.5,1,.5],B,R],[[0,0,0,.64],[0,.64,1,.64],[.8,0,.8,1]],[T,lt,M,rb,B],[T,L,M,rb,B],[T,[1,0,.28,1]],[T,M,B,L,R],[T,lt,M,R,B]]})();
const NYE_CELLS=4,NYE_STROKES=20,NYE_THICK=.215,NYE_WIDE=.7,NYE_GAP=.1;
const nyeAcross=text=>[...text].reduce((s,d)=>s+(d==='1'?.52:NYE_WIDE),0)+NYE_GAP*(text.length-1);
/** The bars of a text around a middle, h pixels tall. cells: the box of each digit, which cuts its bars off; strokes: five for each digit, [x, y, x, y], with none left out as four zeros. */
function nyeInk(text,x,y,h){
 const cells=[],strokes=[],s=h*NYE_THICK;let left=x-h*nyeAcross(text)/2;const top=y-h/2;
 for(const d of text){
  const w=h*(d==='1'?.52:NYE_WIDE),X=u=>left+s/2+u*(w-s),Y=v=>top+s/2+v*(h-s);cells.push([left,top,left+w,top+h]);
  for(let i=0;i<5;i++){const b=NYE_BARS[+d][i];strokes.push(b?[X(b[0]),Y(b[1]),X(b[2]),Y(b[3])]:[0,0,0,0])}
  left+=w+h*NYE_GAP
 }
 return {text,cells,strokes,half:s/2}
}
/** How far a point is outside of the ink, in pixels. The same as ink() in nye.glsl. */
function nyeAway(ink,x,y){
 let d=1e4;
 ink.cells.forEach(([l,t,r,b],c)=>{
  for(let i=5*c;i<5*c+5;i++){
   const [ax,ay,bx,by]=ink.strokes[i],len=Math.hypot(bx-ax,by-ay);if(len<.01)continue;const ex=(bx-ax)/len,ey=(by-ay)/len,px=x-(ax+bx)/2,py=y-(ay+by)/2;
   const bar=Math.max(Math.abs(px*ex+py*ey)-len/2-ink.half,Math.abs(py*ex-px*ey)-ink.half),cell=Math.max(l-x,x-r,t-y,y-b);d=Math.min(d,Math.max(bar,cell))
  }
 });
 return d
}
// Points of the bars of a text one pixel tall, on a grid, around its middle: x, y and the bar they are on.
const nyeDotsKept=new Map,nyeDots=(text,d=.0588)=>{const kept=nyeDotsKept.get(text+d);if(kept)return kept;const ink=nyeInk(text,0,0,1),w=nyeAcross(text)/2,o=[],one=ink.strokes.map((s,i)=>({cells:[ink.cells[Math.floor(i/5)]],strokes:Array(5).fill([0,0,0,0]).with(0,s),half:ink.half}));for(let y=-.5+d/2;y<.5;y+=d)for(let x=-w+d/2;x<w;x+=d){const bar=one.findIndex(k=>nyeAway(k,x,y)<=0);if(bar>=0)o.push([x,y,bar])}nyeDotsKept.set(text+d,o);return o};
/**
 * Where the numbers go: the largest place in the canopy whose light covers the bars of 10, 8 and 2027 themselves, not only the box around them.
 * Returns {digits: [x, y, h], year: [x, y, h], cover: for 1 to 10 and 2027 the share of its bars that is on lit leaves, least: the worst single bar, poor: whether they can hardly be read}, or null when no light is there. lights: for each surface whether it has light.
 */
function nyePlace(g,lights){
 const K=8,W=1920/K,H=1080/K,open=new Uint8Array(W*H);
 for(let y=0;y<H;y++)for(let x=0;x<W;x++){const i=(y*K+K/2)*1920+x*K+K/2,part=g.look[4*i]>>8;open[y*W+x]=g.permit[i]>127&&part&&(!lights||lights[part-1])&&g.info[8*((g.look[4*i]&255)-1)]!==0?1:0}
 const share=(dots,x,y,h)=>{
  const all=new Float32Array(20),in_=new Float32Array(20);let n=0;for(const [u,v,bar] of dots){const X=Math.floor((x+u*h)/K),Y=Math.floor((y+v*h)/K),is=X>=0&&X<W&&Y>=0&&Y<H?open[Y*W+X]:0;n+=is;in_[bar]+=is;all[bar]++}
  let least=1;all.forEach((v,i)=>{if(v>2)least=Math.min(least,in_[i]/v)});return [n/dots.length,least]
 };
 const ten=nyeDots('10'),eight=nyeDots('8'),year=nyeDots('2027');
 // A number is still read with a gap in a bar, and not with a bar that is gone. So each bar has to be there for the most part; then the larger one wins.
 const worth=(h,[c,least],hole)=>h*c**2*nyeEase(hole,hole+.4,least);
 const best=(sets,h,hole,ok)=>{let top=null;for(let y=h/2+12;y<=1068-h/2;y+=20)for(let x=60;x<1860;x+=20){if(!ok(x,y))continue;let v=1e9;for(const s of sets){v=Math.min(v,worth(h,share(s,x,y,h),hole));if(v<=(top?.[3]??0))break}if(v>(top?.[3]??0))top=[x,y,h,v]}return top};
 const top=(sets,from,to,hole,ok)=>{let t=null;for(let h=from;h>=to;h-=20){if(t&&h<=t[3])break;const v=best(sets,h,hole,(x,y)=>ok(x,y,h));if(v&&v[3]>(t?.[3]??0))t=v}return t};
 // The digits, one after the other, take the cleanest place. The year is one word, known by its shape, so one of its bars may have a larger gap; it takes the best place that still lies over that of the digits.
 const wide=nyeAcross('2027')/2,d=top([ten,eight],600,140,.55,(x,y,h)=>x-h*.7>12&&x+h*.7<1908);if(!d)return null;
 const q=top([year],440,80,.35,(x,y,h)=>x-h*wide>12&&x+h*wide<1908&&Math.abs(x-d[0])<h*wide+d[2]*.3&&Math.abs(y-d[1])<(h+d[2])*.4);
 // That search is coarse, and a large place may cut a corner off. Around it, by single pixels and with every digit there is, a place that is whole wins over one that is a little larger. A trunk behind the leaves carries the numbers too.
 const at=(x,y)=>{x=Math.floor(x);y=Math.floor(y);if(x<0||y<0||x>=1920||y>=1080)return 0;const i=1920*y+x,part=g.look[4*i]>>8;return g.permit[i]>127&&part&&(!lights||lights[part-1])?1:0};
 const measure=(dots,x,y,h,most=1e9)=>{const all=new Float32Array(20),off=new Float32Array(20);let n=0;for(const [u,v,bar] of dots){all[bar]++;if(!at(x+u*h,y+v*h)){off[bar]++;if(++n>most)return [0,0]}}let least=1;all.forEach((v,i)=>{if(v>2)least=Math.min(least,1-off[i]/v)});return [1-n/dots.length,least]};
 const near=(texts,p,ok)=>{
  const sets=texts.map(t=>nyeDots(t,.02)),of=(x,y,h,least=0)=>{let v=h;for(const s of sets){const [c,least_]=measure(s,x,y,h,s.length*(1-(least/h)**(1/12)));v=Math.min(v,h*c**12*least_**4);if(v<=least)break}return v};let top=[...p.slice(0,3),of(...p)];
  for(let k=0;k<=9;k++){const h=p[2]*(1-k*.02);if(h<=top[3])break;for(let j=-6;j<=6;j++)for(let i=-6;i<=6;i++){const x=p[0]+i*6,y=p[1]+j*6;if(ok(x,y,h)){const v=of(x,y,h,top[3]);if(v>top[3])top=[x,y,h,v]}}}
  return top.slice(0,3).map(Math.round)
 };
 const digits=near(['1','2','3','4','5','6','7','8','9','10'],d,(x,y,h)=>x-h*.7>12&&x+h*.7<1908&&y-h/2>6&&y+h/2<1074),word=q?near(['2027'],q,(x,y,h)=>x-h*wide>12&&x+h*wide<1908&&y-h/2>6&&y+h/2<1074):[d[0],d[1],d[2]*.4];
 const place={digits,year:word};
 place.cover={};place.least=1;for(const text of ['1','2','3','4','5','6','7','8','9','10','2027']){const [c,least]=measure(nyeDots(text,.02),...(text==='2027'?place.year:place.digits));place.cover[text]=c;place.least=Math.min(place.least,least)}
 place.poor=Math.min(...Object.values(place.cover))<.8||place.least<.45||place.digits[2]<120||place.year[2]<80;return place
}
/** Twelve ribs that show, for the last minute: from every crown the longest ones, and in the order they go out, from the edges of the picture to its middle. With fewer than twelve each is cut into pieces, of which the outer go first. [rib, piece] */
function nyeRibs(g,bound,row){
 const seen=new Uint32Array(255),sum=new Float64Array(255);
 for(let i=0;i<1920*1080;i+=3){if(g.permit[i]<128)continue;const w=(g.look[4*i]&255)-1,part=(g.look[4*i]>>8)-1;if(w<0||part<0||(bound.light[part]??-1)<0||Math.abs(g.look[4*i+2]-32768)>320)continue;seen[w]++;sum[w]+=i%1920}
 const ways=new Map(row.map(i=>[i,[]]));for(let w=0;w<255;w++)if(seen[w]>60&&g.info[8*w]>0&&g.info[8*w+2]>0)ways.get(g.info[8*w+1])?.push(w);
 for(const l of ways.values())l.sort((a,b)=>seen[b]-seen[a]);const l=[];for(let k=0;l.length<12&&[...ways.values()].some(q=>q[k]!==undefined);k++)for(const q of ways.values())if(q[k]!==undefined&&l.length<12)l.push(q[k]);
 l.sort((a,b)=>Math.abs(sum[b]/seen[b]-960)-Math.abs(sum[a]/seen[a]-960));const pieces=l.length?Math.ceil(12/l.length):1;
 return {strips:l.length?Array.from({length:12},(_,k)=>[l[k%l.length],pieces-1-Math.floor(k/l.length)]):[],pieces}
}
/** Who wakes after midnight, and when, in seconds: first a spirit, the one nearest to the crown the vein leads to, then the others by how far they are from it. [object, second] */
function nyeWake(bound,row,lead,at){
 const o=i=>bound.objects[i],from=row.includes(lead)?at(lead):960,near=row.filter(i=>o(i)?.anchor?.rig==='spirit').sort((a,b)=>!!o(a).small-!!o(b).small||Math.abs(at(a)-from)-Math.abs(at(b)-from)),one=near[0]??(row.includes(lead)?lead:row[0]);if(one===undefined)return [];
 return [one,...row.filter(i=>i!==one).sort((a,b)=>Math.abs(at(a)-at(one))-Math.abs(at(b)-at(one)))].map((i,k,l)=>[i,NYE.wake+k*Math.min(1.7,10/Math.max(1,l.length-1))])
}
/** Who takes part, from the map: the crowns from left to right, and up to three main trunks with the time each needs. A map without trunks burns down the lowest leaf of a crown instead. */
function nyeStage(g,bound){
 const leaf=new Set,far=new Map;
 for(let w=0;w<255;w++){const [kind,palm,len]=g.info.subarray(8*w,8*w+3);if(len<=0)break;if(kind===0)far.set(palm,Math.max(len,far.get(palm)??0));else leaf.add(palm)}
 // An object is there when some of its leaves take its light.
 const lit=new Set;bound.light.forEach((o,i)=>{if(o>=0&&g.lit[i]>0)lit.add(o)});
 // A crown whose leaves take their light from another palm shows it there: a palm that only gives light counts as well.
 bound.light.forEach((o,i)=>{if(o>=0&&g.lit[i]>0&&bound.surfaces?.[i]==='leaf')leaf.add(o)});
 const at=i=>g.palms[i].hub?g.palms[i].x:g.palms[i].mid,crowns=[...leaf].filter(i=>lit.has(i)&&g.palms[i]).sort((a,b)=>at(a)-at(b)),main=[...far].sort((a,b)=>b[1]-a[1]).slice(0,3).map(([i])=>i).sort((a,b)=>at(a)-at(b));
 const hubs=crowns.filter(i=>g.palms[i].hub),row=hubs.length?hubs:crowns,near=(l,m)=>[...l].sort((a,b)=>Math.abs(l.indexOf(a)-m)-Math.abs(l.indexOf(b)-m));
 // The vein that leads back into the show: up a trunk near the middle that carries a crown, and on in that crown. Without one it runs in the middle crown alone, which is no small one if there is another.
 const stem=near(main,(main.length-1)/2+.1).find(i=>row.includes(bound.leader[i]))??-1,big=row.filter(i=>!bound.objects[i]?.small),l=big.length?big:row,lead=stem<0?l[Math.floor(l.length/2)]??-1:bound.leader[stem];
 return {crowns,hubs:hubs.length?hubs:crowns,wake:nyeWake(bound,row,lead,at),trunks:main,fuses:(main.length?main:row.slice(0,3)).map((palm,i)=>({palm,leaf:!main.length,from:-3+i})),lead,stem}
}
/**
 * The fireworks of a moment, a list of {crown, age, power, core, side, seed, willow}. core: 0 gold, 1 pink, 2 turquoise. side: 0 the whole crown, -1 or 1 the leaves on one side of it.
 * They are read off a fixed list of launches; at most two a crown are drawn, the latest.
 */
function nyeShells(stage,t,volleys=[]){
 const o=[],l=stage.crowns,n=l.length,half=Math.ceil(n/2);
 const launch=(age,which,more)=>{const flank=which===0||n<2?l:which<0?l.slice(0,half):l.slice(half);flank.forEach((crown,i)=>{const a=age-(which===0?more.willow?.1:0:.17)*i;if(a>=0&&a<(more.willow?7:NYE.volley-1))o.push({crown,age:a,power:1,core:0,side:n<2?which:0,willow:false,...more,seed:(more.seed+3*i)%64})})};
 if(t!==null&&t>=0){
  launch(t,0,{seed:1});
  for(let k=0;k<6;k++)launch(t-NYE.flanks-1.35*k,k%2?1:-1,{core:1+(k+(k>>1))%2,seed:5+7*k});
  launch(t-NYE.willow,0,{willow:true,seed:47});launch(t-NYE.willow-1.7,-1,{willow:true,power:.8,seed:51});launch(t-NYE.willow-3.1,1,{willow:true,power:.8,seed:55})
 }
 for(const v of volleys)launch(v.age,v.n%2?1:-1,{core:v.n%3,seed:(11+5*v.n)%64});
 const seen=new Map;return o.sort((a,b)=>a.age-b.age).filter(s=>{const k=(seen.get(s.crown)??0)+1;seen.set(s.crown,k);return k<3})
}
// The numbers of a frame, from PALM_NYE on. head: how much of the show it covers, its light, its clock, the vignette. tone: the red of the leaves, the light of the numbers, how dense the tails are, half a bar in pixels. vein: the crown and the trunk that lead back into the show, how far, how bright.
// Then the boxes of the digits, their bars, two shells for each object, one fuse for each palm (how far, its light, 1 for a leaf, the glow of the bark). still, at the very end: how much of the frozen time, how far its drops have run, their glints.
const NYE_HEAD=PALM_NYE,NYE_TONE=NYE_HEAD+4,NYE_VEIN=NYE_HEAD+8,NYE_CELL=NYE_HEAD+12,NYE_STROKE=NYE_CELL+4*NYE_CELLS,NYE_SHELL=NYE_STROKE+4*NYE_STROKES,NYE_FUSE=NYE_SHELL+96,NYE_STILL=1036;
// Of the two parts more, all 0 without them. The ribs of the last minute: how much, how many are out, pieces of a rib; how far the spectrum is; each rib + 1 + 256 × piece. For each object how much of the show is back; how bright the spectrum is, the veins, the seconds of the spark that opens the first eye, and where.
const NYE_LATE=1040;
/** How far the colours of the show have gathered in copper. */
const nyeCopper=N=>!N.intro||N.t===null||N.t>=NYE.in+1?0:(N.soft??1)*Math.max(0,Math.min(1,(N.t-NYE.night)/(NYE.copper-NYE.night)));
/** The last minute: the ribs that are left. */
function nyeLast(a,t,stage,soft=1){
 const from=NYE.copper,on=soft*nyeEase(from-3,from-.5,t)*(1-nyeEase(NYE.red,NYE.first,t));if(on<=0)return;
 a.set([on,Math.max(0,(t-from)/NYE.strip),stage.pieces],NYE_LATE);stage.strips.forEach(([w,piece],k)=>{a[NYE_LATE+4+k]=w+1+256*piece})
}
/** The second birth: the spectrum, the spark, and the show that comes back crown by crown, from where its eye opened. Without creatures the veins are alone, and it comes back in all of them at once. */
function nyeBirth(a,t,stage,cast){
 if(t<=NYE.show)return;const end=NYE.long,first=stage.wake[0]?.[0]??-1;a[NYE_LATE+3]=Math.max(0,Math.min(1,(t-NYE.end)/(NYE.wake-NYE.end)));
 a.set([nyeEase(NYE.end-.6,NYE.end+.6,t)*(1-nyeEase(38.5,43,t)),nyeEase(35,NYE.wake,t)*(1-nyeEase(54,end-.2,t))*(cast?.6:1),cast?t-NYE.wake:-99,first],NYE_LATE+28);
 for(let i=0;i<12;i++){const w=stage.wake.find(([o])=>o===i)?.[1]??NYE.wake+8;a[NYE_LATE+16+i]=cast?.26*nyeEase(w,w+.9,t)+.74*nyeEase(w+.9,Math.min(end-.3,w+10),t):nyeEase(50,end-.3,t)}
}
/** Puts a moment into the numbers a. N: after nyeStep. place, stage: of the map. light: of the output. more: {mono, dense 0 to 1, rim, cast: whether creatures sit on the crowns}. False when there is nothing to show. */
function nyeNumbers(a,N,place,stage,light,{mono,dense=.5,rim=0,cast=true}){
 const t=N.t,volleys=N.volleys.map(v=>({n:v.n,age:(mono-v.at)/1000}));if(t===null&&!volleys.length||light<=0)return false;
 const by=volleys.reduce((m,v)=>Math.max(m,.82*nyeEase(0,.12,v.age)*(1-nyeEase(4,NYE.volley,v.age))),0);
 const cover=Math.max(by,t===null?0:nyeEase(NYE.in,NYE.in+.8,t)*(1-(N.finale?nyeEase(54,NYE.long,t):nyeEase(20,NYE.end,t)))),text=place&&!N.plain?nyeText(t):'';
 a.set([cover,light,t===null?(mono/1000)%512:t+16,rim],NYE_HEAD);
 // The way of the drops is that of something that brakes evenly for three seconds.
 if(t!==null&&t>=NYE.in&&t<NYE.first){const x=Math.min(NYE.rest-NYE.in,t-NYE.in);a.set([nyeEase(NYE.in,NYE.in+.8,t)*(1-nyeEase(NYE.red+.1,NYE.first,t)),x-x*x/(2*(NYE.rest-NYE.in)),nyeEase(NYE.rest-.7,NYE.rest,t)*(1-nyeEase(NYE.red,NYE.first,t))],NYE_STILL)}
 let ink=0;
 if(text){
  const [x,y,h]=text==='2027'?place.year:place.digits,I=nyeInk(text,x,y,h),into=t<0?t+Math.ceil(-t):t;
  // Each number comes at once and sinks a little; a short dark parts it from the next. No flash is faster than one a second.
  ink=t<0?(1-.22*nyeEase(.1,.85,into))*(1-nyeEase(.9,.98,into)):1-nyeEase(3.5,NYE.year,t);
  I.cells.forEach((c,i)=>a.set(c,NYE_CELL+4*i));I.strokes.forEach((s,i)=>a.set(s,NYE_STROKE+4*i));a[NYE_TONE+3]=I.half
 }
 const red=t===null?0:t<0?.62*nyeEase(NYE.red,NYE.first,t):.62-.36*nyeEase(0,1,t)-.2*nyeEase(4,12,t)-.06*nyeEase(12,18,t);
 a.set([Math.max(0,red),ink,dense],NYE_TONE);
 for(const [i,s] of nyeShells(stage,t,volleys).entries()){
  const at=NYE_SHELL+8*s.crown,slot=a[at+1]>0?4:0;a.set([s.age,s.power,s.core+4*s.willow,4*s.seed+s.side+1],at+slot)
 }
 if(t!==null){
  // The bark glows faintly from the first number on, then with the fireworks.
  const glow=t<0?.42*nyeEase(NYE.red,NYE.first,t):.95*Math.exp(-.5*t)+.3*(1-nyeEase(12,19,t));
  for(const p of stage.trunks)a.set([-1,0,0,glow],NYE_FUSE+4*p);
  // All fuses arrive at midnight, whatever time they had.
  for(const f of stage.fuses){const u=(t-f.from)/-f.from;if(u>=0&&t<.6)a.set([Math.min(1,u),1-nyeEase(0,.6,t),+f.leaf,f.leaf?0:glow],NYE_FUSE+4*f.palm)}
  if(t>=17&&stage.lead>=0)a.set([stage.lead,stage.stem,N.finale&&t>21?1.25+(t-21)*.05:(t-17)/3.2,nyeEase(17,18.5,t)*(1-(N.finale?nyeEase(26,31,t):nyeEase(22,NYE.end,t)))],NYE_VEIN);
  if(N.intro)nyeLast(a,t,stage,N.soft);if(N.finale)nyeBirth(a,t,stage,cast);a[PALM_EAR+6]=nyeCopper(N)
 }
 return true
}
/** What the creature of an object does with it: shut, how far its lids are closed; look, how far it has turned to the audience; wake, how far it is seen although its crown may be out. */
function nyeEye(N,stage,i){
 const {t}=N,late=N.finale&&t!==null&&t>=NYE.show,at=stage.wake.find(([o])=>o===i)?.[1]??NYE.wake+8,k=stage.hubs.indexOf(i),step=Math.min(2,10/Math.max(1,stage.hubs.length));
 return {shut:late?1-nyeEase(at,at+1.3,t):nyeLids(t),look:!N.intro||t===null||k<0?0:nyeEase(NYE.gaze+k*step,NYE.gaze+k*step+1.6,t)*+(t<NYE.year),wake:late?nyeEase(at-.4,at+.2,t)*(1-nyeEase(54,NYE.long,t)):0}
}
/** How far the lids of the creatures are closed: they go to sleep as time stands still and wake when the show comes back. */
const nyeLids=t=>t===null||t<NYE.in?0:nyeEase(NYE.in,NYE.in+.5,t)*(1-nyeEase(21,23.5,t));
