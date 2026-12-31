// The looks that are played by voices: one crown leads, one answers, the others sleep. Here is who, and how far each is in what it does; effects.glsl draws it. Plain functions of what they are given, so a test can play them any music.
// Three measures of time: a kick squeezes what moves for half a beat, the bass makes it thicker over two, and a gesture takes eight. No sound starts a path anew, and there is no tempo of its own: the clock follows the beat of the show and never jumps.
const VOICE={siphon:16,wind:17,minds:18,temple:19,hole:20,dna:21,poly:22,own:23},VOICE_FROM=16;
// The numbers of a frame: two blocks, for the effect that goes and the one that comes, with eight for each object, see voiceBlock; then what is heard, and for each object the middle of its own crown and its size: in these looks no crown borrows the middle of another.
const PALM_VOICE=788,PALM_EAR=980,PALM_OWN=988;
/** g: the clock of the gestures; at 172 BPM and above it runs at half speed (slow 2). accents: the two strongest of the high tones between the beats of the bar that calls, [place in the bar, strength]. calm: the beats, counted at half speed while slow is 2. since: beats since a break, since a build began, since it was over and since the last return that is certain; after: what follows that return has the stage until the next phrase. lit: how much each object does, by effect, which rises within a quarter of a beat: no change of roles flashes. crack: how far the first kick has opened the one eye. */
const newVoice=()=>({g:null,beat:0,calm:0,slow:1,n:0,phrase:0,after:false,lit:{},squeeze:0,pressed:9,bass:.5,floor:0,high:0,accents:[],was:[],kick:0,tick:0,since:{break:99,build:99,over:99,sure:99},state:'',tension:0,crack:0,cracked:false,sparse:0,turn:0,way:1,spin:0,entered:{},holeAt:0,push:0,story:0,storyAt:0,near:1,told:{},pace:{},nth:{},passed:-1,tales:0,ended:-1,rain:{back:-1,lost:0,at:-1e9}});
const voiced=id=>id>=VOICE_FROM;
/** What the looks want to know of a map, once: for each object whether it has a crown and a trunk, and its ribs with their tips, in pixels. */
const voiceStages=new WeakMap;
function voiceStage(bound,g){const l=voiceStages.get(bound)??voiceLook(bound,g);voiceStages.set(bound,l);return l}
function voiceLook(bound,g){
 if(!g)return bound.objects.map(o=>({i:o.i,x:o.centre[0],y:o.centre[1],size:o.centre[2],zone:o.zone,small:o.small,crown:true,stem:false,ribs:[],low:-1}));
 const ways=new Map,{look,info,permit}=g;
 for(let y=2;y<1080;y+=5)for(let x=2;x<1920;x+=5){
  const i=1920*y+x;if(!permit[i])continue;const r=look[4*i],w=(r&255)-1,s=(r>>8)-1,o=bound.light[s]??-1;if(w<0||o<0)continue;
  const u=look[4*i+1]/65535*1.5-.25,k=w+256*o,q=ways.get(k)??{w,o,kind:info[8*w],turn:info[8*w+4],n:0,far:-1,tip:[x,y],at:Array.from({length:9},()=>[0,0,0])};q.n++;if(Math.abs(look[4*i+2]-32768)<288&&u>-.06&&u<1.06){const c=q.at[Math.round(8*u)];c[0]+=x;c[1]+=y;c[2]++}if(u>q.far){q.far=u;q.tip=[x,y]}ways.set(k,q)
 }
 // The way along each rib, nine points from its root to its tip; a point nobody saw lies between the ones beside it.
 for(const q of ways.values()){const has=q.at.map((c,i)=>c[2]?i:-1).filter(i=>i>=0);q.path=has.length<2?null:q.at.map((c,i)=>{if(c[2])return [c[0]/c[2],c[1]/c[2]];const a=has.filter(j=>j<i).at(-1)??has[0],b=has.find(j=>j>i&&j!==a)??has.at(-1),p=j=>[q.at[j][0]/q.at[j][2],q.at[j][1]/q.at[j][2]],k=a===b?0:Math.max(0,Math.min(1,(i-a)/(b-a)));return p(a).map((v,n)=>v+(p(b)[n]-v)*k)});delete q.at}
 return bound.objects.map(o=>{
  const l=[...ways.values()].filter(q=>q.o===o.i&&q.n>8),ribs=l.filter(q=>q.kind>=1),low=ribs.reduce((a,q)=>!a||q.tip[1]>a.tip[1]?q:a,null);
  const p=g.palms[o.i],hub=!!p?.hub;
  return {i:o.i,x:hub?p.x:o.centre[0],y:hub?p.y:o.centre[1],size:hub?Math.max(235,Math.min(485,p.r*.9)):o.centre[2],zone:o.zone,small:o.small,area:ribs.reduce((s,q)=>s+q.n,0),crown:hub&&ribs.length>1,stem:l.some(q=>q.kind===0),ribs,low:low?low.w:-1}
 })
}
const voiceGap=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
/** The crowns that may lead, from left to right: the ones of which enough is seen. One that the map calls small, or that the edge of the picture cuts off, only echoes. A solo keeps the roles inside its zone. */
function voiceCrew(stage,solo=-1){
 const all=stage.filter(o=>o.ribs.length||!stage.some(q=>q.ribs.length)).filter(o=>solo<0||o.zone===solo),crowns=all.filter(o=>o.crown),most=Math.max(0,...crowns.map(o=>o.area??1)),seen=crowns.filter(o=>o.area===undefined||o.area>=.3*most),main=seen.filter(o=>!o.small);
 return (main.length?main:seen.length?seen:all).sort((a,b)=>a.x-b.x)
}
/** Who leads in a phrase of eight beats and who answers. The side that leads changes every two phrases, and in time every crown has led. A crown that is alone answers itself. */
function voiceRoles(crew,n){
 const m=crew.length;n=(n%8192+8192)%8192;if(m<2)return {lead:crew[0],reply:crew[0],side:0};const side=Math.floor(n/2)%2,k=(Math.floor(n/4)*2+n%2)%(m-1),at=j=>crew[side?m-1-j:j];return {lead:at(k),reply:at(k+1),side}
}
/** Where a wind comes from: the angle from the tip of a crown that is nearest to the other one, through its middle. */
function voiceFacing(o,from){
 let tip=[from.x,from.y];if(o===from)tip=[o.x-1,o.y];else if(o.ribs.length){let best=1e9;for(const r of o.ribs){const d=Math.hypot(r.tip[0]-from.x,r.tip[1]-from.y);if(d<best){best=d;tip=r.tip}}}
 return Math.atan2(o.y-tip[1],o.x-tip[0]+1e-6)
}
/** One step, inside canopyStep. f as there, and: at (the beat of the show), bass, heard, mood ('' while nobody listens), tension, tick (a kick that nobody can be sure of yet: only what is local answers it). */
function voiceStep(C,show,f,db){
 const V=C.voice,bpm=f.bpm??(f.dt>0?db/f.dt*60:120),slow=V.slow===2?bpm<168?1:2:bpm>=172?2:1;V.slow=slow;V.beat+=db;V.calm+=db/slow;
 // The clock of the gestures leans towards the beat of the show, also when somebody taps the first beat anew: it is late for a while, and never jumps.
 const step=db/slow;if(V.g===null){V.g=(f.at??0)/slow;V.n=V.phrase=Math.floor(V.g/8)}else{const off=f.at===undefined?0:((f.at/slow-V.g)%8+12)%8-4;V.g+=Math.max(.4*step,Math.min(1.8*step,step+off*(1-Math.exp(-db*.6))))}
 // Held light keeps its roles, and lets go of them where a phrase begins.
 const n=Math.floor(V.g/8),fresh=n!==V.phrase;V.phrase=n;if(fresh&&!C.hold.light)V.n=n;const a=V.g-8*n;
 // A kick squeezes at once, in 35 ms, and lets go in half a beat. Only the edge of one does.
 if(f.kick>.5&&V.kick<=.5&&f.kick-V.kick>.2)V.pressed=0;else V.pressed+=db;V.kick=f.kick;const tried=(f.tick??0)>.5&&V.tick<=.5;V.tick=f.tick??0;
 const rise=.035*bpm/60;V.squeeze=V.pressed<rise?V.pressed/rise:1-ease(0,.55,V.pressed-rise);
 V.push=f.struck??0;V.bass=canopyGo(V.bass,f.bass??.5,db*.5);V.sparse=canopyGo(V.sparse,+!!f.quiet,db*.5);
 // The room has a level of its own; what stands out of it between two beats of the bar that calls is remembered, as two numbers and no sound.
 const h=f.heard?f.high:0,in8=a*slow%1;V.floor=canopyGo(V.floor,h,db*(h<V.floor?2:.12));const over=(h-V.floor)/(V.floor+.12),up=h-V.high>.06;V.high=canopyGo(V.high,h,db*9);
 if(a<V.near){V.was=V.accents;V.accents=[]}V.near=a;
 if(a<4&&up&&over>.6&&in8>.18&&in8<.86){
  const last=V.accents.find(q=>Math.abs(q[0]-a)<.2),s=Math.min(1,over/2);if(last){last[1]=Math.max(last[1],s)}
  else{V.accents.push([a,s]);if(V.accents.length>2)V.accents.splice(V.accents.reduce((m,q,i)=>q[1]<V.accents[m][1]?i:m,0),1)}
 }
 // A break drains the colour, a build closes the eye. The first kick opens one eye a little; it closes again unless the return is certain.
 const S=V.since,st=f.mood??'',low=st==='break'||st==='build';for(const k in S)S[k]=Math.min(9999,S[k]+db);
 if(low&&V.state!=='break'&&V.state!=='build'&&V.state!=='return'){S.break=0;V.cracked=false}if(st==='build'&&V.state!=='build')S.build=0;if(st!=='build'&&V.state==='build')S.over=0;if(st!=='')V.state=st;else V.state='';
 V.tension=canopyGo(V.tension,f.tension??0,db*.8);if(f.confirmed&&!C.hold.light){S.sure=0;V.after=true}else if(V.after&&fresh&&S.sure>=9&&C.fx.fade>=1){V.after=false;V.holeAt=V.calm}
 // What is left of a build that nothing followed has melted: the hole by hand begins anew.
 if(S.over>=3&&S.over-db<3)V.holeAt=V.calm;
 if((V.pressed===0||tried)&&f.heard&&(low||st==='return')&&S.break>2&&S.sure>8&&!V.cracked){V.cracked=true;V.crackAt=V.beat}
 const open=V.cracked?ease(0,.4,V.beat-V.crackAt)*(1-ease(1.5,4,V.beat-V.crackAt)):0;V.crack=open;if(V.cracked&&V.beat-V.crackAt>4)V.cracked=false;
 // Ribbons turn round after two bars, slowly and without a jump.
 V.way=canopyGo(V.way,Math.floor(n)%2?-1:1,db*1.4);V.turn+=db*V.way/slow;
 taleStep(C,f,db);
 const F=C.fx;for(const id of [F.from,F.to])if(voiced(id)&&V.entered[id]===undefined){V.entered[id]=V.beat;if(id===VOICE.hole)V.holeAt=V.calm}// The look under a surprise is still there, and goes on.
 for(const id in V.entered)if(+id!==F.from&&+id!==F.to&&+id!==F.target)delete V.entered[id];
 V.spin+=db*(.05+.12*ease(0,6,voiceHole(V)));
 const lit={};if(C.stage)for(const id of new Set([F.from,F.to]))if(voiced(id)){const raw=voiceBlock(id,C,C.stage),old=V.lit[id];lit[id]=old?old.map((v,i)=>i%2?canopyGo(v,raw[4*i],db*6):Math.min(raw[4*i],v+4*db)):raw.filter((_,i)=>i%4===0)}V.lit=lit;
}
/** How long the black hole has been closing. By hand it closes anew every sixteen beats; in a build it waits, for as long as the build does, and melts when nothing follows. */
const voiceShut=V=>V.state==='build'||V.since.over<3,voiceHole=V=>voiceShut(V)?V.since.build:(V.calm-V.holeAt)%16;
/**
 * What each object does in an effect, eight numbers each: act (how much, how far in beats, two of the effect's own) and more.
 *  siphon, wind  act: how much, age, the angle of the wind or the rib a drop begins on, kind (0 drop, 1 wind) + 2 × fan (0 all, 1 and 2 the halves) + 8 × first rib. more: age and strength of two accents
 *  minds         act: how much, beats of the break, tension, how amber. more: how far the slit is open, 1 when a creature sits there
 *  temple        act: how much, age, which way it turns, how far it has become one vein. more: first rib, how far the slit is open
 *  hole          act: how much, age, turn, 1 for the one that leads. more: beats since the return, or −1
 *  dna           act: how much, phase of the ribbons, way, age. poly  act: how much, phase of its ridge, colour, how far all are one. more: phase of the two others, 1 when it is alone
 *  own           act: how much, how green, how far the green has come in, angle to the next. more: 1 when it sends, slit
 */
function voiceBlock(id,C,stage){
 if(told(id))return taleBlock(id,C,stage);
 const out=new Float32Array(96),V=C.voice,put=(o,l)=>{if(o)out.set(l,8*o.i)},crew=voiceCrew(stage,C.solo);if(!crew.length||!voiced(id))return out;
 const {lead,reply,side}=voiceRoles(crew,V.n),a=V.g-8*Math.floor(V.g/8),alone=lead===reply,m=crew.length,soft=1-.35*V.sparse,others=stage.filter(o=>!crew.includes(o)&&(o.ribs.length||o.stem)&&(C.solo<0||o.zone===C.solo)),near=o=>crew.reduce((b,c)=>voiceGap(c,o)<voiceGap(b,o)?c:b),sure=V.since.sure,seen=C.focus?C.lock:0;
 // All together only for a return that is certain, for two beats, or while somebody asks for it.
 const all=Math.max(sure<4?ease(0,.3,sure)*(1-ease(2,3,sure)):0,.8*seen),base=o=>(V.n*5+o.i*3)%23;
 if(id===VOICE.siphon||id===VOICE.wind){
  const heard=(t,s,l=V.accents)=>{const q=l.flatMap(([p,v])=>t-p>=0?[t-p,v*s]:[9,0]);while(q.length<4)q.push(9,0);return q};
  if(id===VOICE.siphon){
   for(const o of crew)if(o!==lead&&o!==reply)put(o,[all*.7,2.2,-1,8*base(o),9,0,9,0]);
   // Alone it splits: one half of the leaves calls, the other answers.
   const call=o=>[soft,a,o.stem?-1:o.low,(alone?2:0)+8*base(o),...heard(a,1)],answer=(o,late=0,s=.5)=>[Math.max(s*soft*ease(3.8,4.2,a),all*.7),a-4-late,voiceFacing(o,alone?o:lead),1+(alone?4:0),...heard(a-4-late,.6)];
   if(alone)put(lead,a<4?call(lead):answer(lead));else{put(lead,call(lead));put(reply,answer(reply))}
   for(const o of others)if(near(o)===reply)put(o,a<4&&alone?[0]:answer(o,.6,.3))
  }else{
   // One front goes over all of the grove in eight beats, from the side that leads.
   const lit=[...crew,...others],x0=Math.min(...lit.map(o=>o.x-o.size)),x1=Math.max(...lit.map(o=>o.x+o.size)),w=x1-x0;
   for(const o of lit){const first=crew.includes(o),at=(side?x1-(o.x+o.size):o.x-o.size-x0)/w*7,t=a-at-(first?0:.6);put(o,[(first?.95:.4)*soft,Math.max(t,t<-4?t+8:t),voiceFacing(o,{x:side?1e4:-1e4,y:o.y,ribs:[]}),1,...heard(a-4,.6)])}
  }
 }else if(id===VOICE.minds){
  const age=Math.min(V.since.break,V.beat-(V.entered[id]??V.beat)),sits=o=>C.nodes.some(n=>n.i===o.i&&n.size>.2)?1:0;
  // One look leads for eight beats and hands on to the next. The others answer weakly, each at its own time.
  [...crew,...others].forEach((o,k)=>{const first=o===lead,late=.7+.45*k,open=first?.34*(1-.8*V.tension)+.5*V.crack:.10*(1-V.tension);put(o,[Math.max(first?1:crew.includes(o)?.34*ease(late,late+1.5,age):.2,.6*seen),age,V.tension,+first,open,sits(o),V.crack*first,0])})
 }else if(id===VOICE.temple){
  if(V.after){[...crew,...others].forEach(o=>{const k=Math.abs(crew.indexOf(crew.includes(o)?o:near(o))-crew.indexOf(lead)),late=k===0?0:k<m-1||m===2?.5:1,t=sure-late;put(o,[t<0?0:1,t,k%2?-1:1,ease(1.8-late,6-late,t),base(o),.4])})}
  // By hand one opens, the next answers half a beat later, and both close into a vein. Nothing here is a drop.
  else for(const o of [...crew,...others]){const k=o===lead?0:o===reply?.5:near(o)===reply&&!crew.includes(o)?1:-1;if(k<0){put(o,[.6*seen,3,1,0,base(o),.4]);continue}const t=a-k;put(o,[(k?.5:1)*soft*(1-ease(7,8,a)),t,k===.5?-1:1,ease(3.6,6.2,t),base(o),.4])}
 }else if(id===VOICE.hole){
  const age=voiceHole(V),shut=voiceShut(V),hand=shut?1-ease(0,3,V.state==='build'?0:V.since.over):1-ease(14,16,age),back=V.after?sure:-1;
  const at=crew[shut||back>=0?Math.floor(m/2):Math.floor((V.calm-V.holeAt)/16)%m];
  for(const o of [...crew,...others]){const k=crew.indexOf(crew.includes(o)?o:near(o)),d=Math.abs(k-crew.indexOf(at));put(o,back>=0?[d===0?1:.7,age,V.spin,+(o===at),Math.max(0,back-(d?1.4+.5*(d-1):0)),d,0,0]:[Math.max((o===at?1:.35*(1-ease(1,5,age)))*hand,.5*seen),age,V.spin,+(o===at),-1,d,0,0])}
 }else if(id===VOICE.dna){
  for(const o of [...crew,...others]){const k=o===lead?1:o===reply?.5:!crew.includes(o)&&near(o)===reply?.3:0;put(o,[Math.max(k*soft*(alone?1:ease(0,.8,a)*(1-ease(7.3,8,a))),all*.7),V.turn,V.way,a])}
 }else if(id===VOICE.poly){
  // Three, four and five beats. Only the clock of the whole show counts them, so nothing begins anew at a bar; after sixty beats they meet.
  const t=V.calm,p=k=>t/k%1,met=1-ease(.35,.75,t%60),many=crew.length;
  for(const o of [...crew,...others]){const c=crew.includes(o)?o:near(o),k=many===2?crew.indexOf(c)*2:many<2?1:Math.round(2*crew.indexOf(c)/(many-1));put(o,[(crew.includes(o)?1:.5)*soft,p(3+k),k,t<60&&t<1?0:met,p(3),p(4),p(5),+(many<2)])}
 }else if(id===VOICE.own){
  // One owner at a time. It looks at the next, whose leaf tip takes the colour, and half a beat later its eye.
  const step=6/Math.max(1,m-1),line=side?[...crew].reverse():crew,end=1-ease(7,8,a);
  line.forEach((o,k)=>{const got=k?step*k-.6:0,t=a-got,next=line[k+1]??line[k-1]??o,keep=k<m-1?1-.6*ease(step*(k+1),step*(k+1)+1,a):1,mine=ease(0,.9,t)*end*keep,sends=k<m-1&&a>=step*k-.1&&a<step*(k+1);put(o,[.5+.5*mine,mine,Math.min(t,9),Math.atan2(next.y-o.y,next.x-o.x+1e-6),+sends,.3,0,0])});
  for(const o of others)put(o,[.35,0,0,0,0,0,0,0])
 }
 return out
}
/** What the voices ask of the creature on an object: how far its lids are open, how bright it is, where it looks (null: where it wants), and how green it is. */
function voiceEye(C,n){
 const F=C.fx,id=F.to,V=C.voice,g=voiced(id)?ease(0,1,F.fade):0,none={lid:1,light:1,gaze:null,green:0};if(told(id))return taleEye(C,n,id,g);if(!g||id!==VOICE.minds&&id!==VOICE.own||!C.stage)return none;
 const crew=voiceCrew(C.stage,C.solo);if(!crew.length)return none;const {lead,reply,side}=voiceRoles(crew,V.n),a=V.g-8*Math.floor(V.g/8),me=crew.find(o=>o.i===n.i),mix=(v)=>1+(v-1)*g;
 if(id===VOICE.minds){const first=me===lead;return {lid:mix(first?Math.max(.16,.62*(1-.8*V.tension)+.5*V.crack):.34*(1-.6*V.tension)),light:mix(first?1:.4),gaze:!first?null:a>5.5?[960,1100]:a>3.5&&reply!==lead?[reply.x,reply.y]:null,green:0}}
 const line=side?[...crew].reverse():crew,k=line.indexOf(me),m=line.length,step=6/Math.max(1,m-1),got=k>0?step*k-.6:0,next=line[k+1]??line[k-1];
 return {lid:1,light:1,gaze:a>6.4||!next?[960,1100]:k>=0&&a>=step*k-.6?[next.x,next.y]:null,green:k<0?0:g*ease(.5,.9,a-got)*(1-ease(7,8,a))}
}
/** The numbers of the voices for a frame. A map the show has not seen yet gets the picture of a fourth beat. */
function voiceNumbers(a,C,bound){
 let D=C,stage=C.stage;if(C.bound!==bound||!stage){D={...C,voice:{...newVoice(),g:2.6,beat:4.6,calm:4.6},solo:-1,focus:null,nodes:[],stage:null};stage=voiceStage(bound,bound.g)}
 const V=D.voice,F=C.fx,of=id=>{const b=voiceBlock(id,D,stage),lit=D===C&&V.lit[id];if(lit)for(let i=0;i<12;i++){b[8*i]=lit[2*i];if(id===VOICE.minds)b[8*i+4]=lit[2*i+1]}return b};
 if(voiced(F.from))a.set(of(F.from),PALM_VOICE);if(voiced(F.to))a.set(F.to===F.from?a.subarray(PALM_VOICE,PALM_VOICE+96):of(F.to),PALM_VOICE+96);
 for(const o of stage)a.set([o.x,o.y,o.size,0],PALM_OWN+4*o.i);
 a.set([V.squeeze,.8+.45*Math.min(1,V.bass),V.beat%4096,V.sparse,V.accents.length,V.tension,0,Math.max(D.focus?D.lock:0,V.push)],PALM_EAR)
}
/** The effect that fits the music, for “With the music”: a groove has its looks in turn, a break and a build theirs, and only a return that is certain opens the temple. */
const VOICE_GROOVE=[16,21,16,22,17,16,23];
function voiceStory(C,show,f){
 const V=C.voice,F=C.fx,S=f.confirmed&&!C.hold.light?{...V.since,sure:0}:V.since,to=(n,takes)=>{if(F.target!==n){F.target=n;F.story=takes}};
 if(S.sure<7){to(F.target===VOICE.hole&&S.sure<6?VOICE.hole:VOICE.temple,.25);return}
 if(f.mood==='break'||f.mood==='build'||f.mood==='return'&&(F.target===VOICE.minds||F.target===VOICE.hole)){
  // Every other build falls into the black hole. The first kick back changes nothing here.
  if(f.mood==='build'&&S.build>2&&V.story%2===1&&F.target!==VOICE.hole)to(VOICE.hole,2);else if(F.target!==VOICE.hole||f.mood==='break')to(VOICE.minds,2);return
 }
 if(f.mood==='ambient'){to(VOICE.wind,4);return}
 if(!VOICE_GROOVE.includes(F.target)||F.age>=show.bars){V.story++;to(VOICE_GROOVE[V.story%VOICE_GROOVE.length],4);F.age=0}
}
