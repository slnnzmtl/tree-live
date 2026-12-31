// The ten stories of the palm kit. A story has a beginning and an end, unlike the looks before it: a clock of its own that begins on a beat, roles for the crowns in it, and a pass of so many beats, after which it begins anew with other roles. Here is what happens when; tales.glsl draws it. Plain functions of what they are given, as in voice.js.
const TALE={nerve:24,sea:25,arms:26,silver:27,shift:28,rain:29,hunt:30,mind:31,gods:32,sign:33},TALE_FROM=24;
// The beats of one pass, by number from TALE_FROM; 0: it has no end, and stays until somebody leaves it.
const TALE_BEATS=[8,32,16,16,8,16,16,16,0,16],told=id=>id>=TALE_FROM,taleBeats=id=>TALE_BEATS[id-TALE_FROM]??0;
// The beat a map gets that the show has not seen yet.
const TALE_STILL=[2.75,6,1.75,10.9,1.9,5,9.6,9.7,9.2,8.7];
const taleWave=(a,b,c,d,t)=>ease(a,b,t)*(1-ease(c,d,t)),taleDice=(a,b)=>{const v=Math.sin(a*127.1+b*311.7+7.3)*43758.5453;return v-Math.floor(v)};
/** Runs the clocks of the stories that are seen, inside voiceStep. One begins on the next beat of the show, or on the one that was just now, and leans towards the beat like the other gestures; it never jumps. */
function taleStep(C,f,db){
 const V=C.voice,F=C.fx,hold=C.hold.light;V.passed=-1;
 for(const id of new Set([F.from,F.to]))if(told(id)){
  // It keeps its speed for as long as a pass lasts, whatever the tempo does.
  const slow=V.pace[id]??=V.slow,at=(f.at??V.beat)/slow,m=1/slow,step=db/slow,l=taleBeats(id);
  if(V.told[id]===undefined){V.told[id]=at-Math.ceil(at/m-.25)*m;if(!hold)V.tales++;V.nth[id]=V.tales;if(id===TALE.rain)Object.assign(V.rain,{back:-1,lost:0});continue}
  if(V.ended===id){if(id!==F.to)continue;V.ended=-1}
  const was=V.told[id];
  const off=((at-V.told[id]-step)%m+2.5*m)%m-.5*m;V.told[id]+=Math.max(.4*step,Math.min(1.8*step,step+off*(1-Math.exp(-db*.6))))
  if(l&&V.told[id]>=l&&Math.floor(V.told[id]/l)>Math.floor(was/l)){V.passed=id;V.pace[id]=V.slow;if(!hold)V.nth[id]++}
 }
 for(const id in V.told)if(+id!==F.from&&+id!==F.to){delete V.told[id];delete V.pace[id];delete V.nth[id];if(V.ended===+id)V.ended=-1}
 // Once in a break the rain runs back into the ribs, for two beats, and goes on from there.
 const c=V.told[TALE.rain],R=V.rain;if(c>=0){const b=c%16,pass=Math.floor(c/16);
  if(b>=9.8&&b<10&&(V.state==='break'||V.state==='build')&&V.beat-R.at>V.since.break){R.back=pass;R.at=V.beat}if(R.back===pass&&b>=12){R.back=-1;R.lost+=4}}
}
/** A story that is left at the end of a pass stays at its end while it goes, and does not begin anew. */
function taleEnd(V,id){const l=taleBeats(id),c=V.told[id];if(l&&c>=l&&c%l<.5){V.told[id]=Math.floor(c/l)*l-.001;V.ended=id}}
/** Where a story is: b, beats of this pass, below 0 while it waits for its beat; pass, how many came before; turn: whose turn it is, a number that goes up with every pass unless the light is held. */
function taleNow(V,id){const c=V.told[id]??TALE_STILL[id-TALE_FROM],l=taleBeats(id);return {b:l&&c>=0?c%l:c,pass:l&&c>=0?Math.floor(c/l):0,turn:V.nth[id]??0,c}}
/** Who plays in a turn: one leads, one answers, a third is there when the crew has one. */
function taleRoles(crew,turn){
 const {lead,reply}=voiceRoles(crew,turn),rest=crew.filter(o=>o!==lead&&o!==reply),third=rest.reduce((a,o)=>!a||voiceGap(o,reply)<voiceGap(a,reply)?o:a,null)??lead;return {lead,reply,third}
}
/** The ribs of an object that are long enough to be followed. */
const taleRibs=o=>{const most=Math.max(0,...o.ribs.map(r=>r.n));return o.ribs.filter(r=>r.n>=.3*most&&r.path)};
/** The rib whose tip is nearest to another object, or, without one, the k-th. not: one that is taken. */
function taleRib(o,to,k=0,not=null){
 const l=taleRibs(o).filter(r=>r!==not);if(!l.length)return taleRibs(o)[0]??null;
 if(!to||to===o)return l[(k*3+1)%l.length];return l.reduce((a,r)=>Math.hypot(r.tip[0]-to.x,r.tip[1]-to.y)<Math.hypot(a.tip[0]-to.x,a.tip[1]-to.y)?r:a)
}
/** A point on a rib, u from the middle to the tip, in pixels. Without a rib: beside the middle. */
function talePoint(o,rib,u){
 if(!rib)return [o.x+o.size*.8*u,o.y];const k=Math.max(0,Math.min(1,u))*8,i=Math.min(7,Math.floor(k)),[a,b]=[rib.path[i],rib.path[i+1]];return [a[0]+(b[0]-a[0])*(k-i),a[1]+(b[1]-a[1])*(k-i)]
}
/** The Hunt: where the dot is, on which rib, how bright, and who has caught it. Four ways of it: out on the crown that leads, in and out on the next, and in to the eye that catches it. Each begins with a hit. */
function taleHunt(C,crew){
 const V=C.voice,{b,turn}=taleNow(V,TALE.hunt),{lead,reply,third}=taleRoles(crew,turn),one=lead===reply;
 const a=taleRib(lead,reply,turn),c=taleRib(reply,lead,turn+1,one?a:null),d=taleRib(reply,third,turn+2,c),end=d?d.tip:[reply.x,reply.y],
  // Where a creature sits, the dot keeps to the outer half of the leaves, or it would run behind it.
  near=o=>C.nodes.some(n=>n.i===o.i&&n.sits)?.52:.12,e=taleRib(third,{x:end[0],y:end[1]},turn+3,one?d:null);
 const [o,rib,from,to,at,takes]=b<4?[lead,a,near(lead),1,0,3.8]:b<8?[reply,c,1,near(reply),4,3.8]:b<12?[reply,d,near(reply),1,8,3.4]:[third,e,1,.02,12,1],t=b-at,u=from+(to-from)*(b<12?ease(0,takes,t):Math.min(1,Math.max(0,t))**2);
 const [x,y]=talePoint(o,rib,u),on=b<0?0:b<12?ease(0,.1,t)*(1-ease(3.86,3.98,t)):ease(0,.1,t)*(1-ease(.94,1.02,t));
 return {b,o,rib,u,way:to>from?1:-1,x,y,on,land:Math.exp(-5*Math.max(0,t)),catcher:third,ring:b>=13?b-13:-1}
}
/** Collective Consciousness: how far a crown has come to the one point they all look at. k: its place from the left. They come one after the other and part from left to right. */
const taleJoin=(b,k,m)=>{const late=2*k/Math.max(4,m);return ease(late,5+late,b)*(1-ease(12.8+late,13.7+late,b))},taleBlink=b=>taleWave(11.72,11.93,12.05,12.5,b);
/** Sleeping Gods: who has an eye half open now, and how far. One at a time, every 8 to 16 bars, for two beats. */
function taleWaker(C,crew){
 const {c}=taleNow(C.voice,TALE.gods),n=Math.max(0,Math.floor(c/48)),t=c-48*n-4-taleDice(n,3)*16,k=Math.floor(taleDice(n,9)*crew.length);return {o:crew[k],open:.55*taleWave(0,.7,2,2.9,t),to:crew[(k+1)%crew.length]}
}
/**
 * What each object does in a story, eight numbers each: act (how much, the beat of the pass, two of the story's own) and more.
 *  hunt    act: 1, beat, where the dot is. more: the age of the ring, or how bright the dot is as −1 to 0; its rib + 1, how far out, halved, and a half more on the way in; how far the slit is open; 1 when a creature sits there
 *  mind    act: 1, beat, how bright the leaves breathe, how far the lids are shut. more: how far all are one; −; slit; sits
 *  sign    act: how much, beat, which signs, 0 for the one that writes, 1 for the echo, 2 for the rest. more: 1 with a trunk
 *  nerve   act: how much, a rib, how old its discharge is, another rib, half a beat later. more: where the two are around the middle, the rib of an echo, how old, where the two fork
 *  sea     act: how much, beat, how far bass gathers the dots, which leaves. more: how bright those are, how bright the water is
 *  arms    act: how much, beat of its bar, the first leaf, how far bass bends it. more: how bright the arms are, 1 on the crown that has them and less on the one that comes next, how bright the threads, beat
 *  silver  act: how much, beat, how far bass bends it, which leaves. more: how old the drop is, its rib, how far it has the broad ribbons, how bright the lines between them are
 *  shift   act: how much, how old. rain   act: how much, the clock of the drops, how many, 1 when they run back. gods   act: how much, beat, breath. more: −, −, slit, sits
 */
function taleBlock(id,C,stage){
 const out=new Float32Array(96),V=C.voice,put=(o,l)=>{if(o)out.set(l,8*o.i)},crew=voiceCrew(stage,C.solo);if(!crew.length)return out;
 const {b,pass,turn,c}=taleNow(V,id),{lead,reply,third}=taleRoles(crew,turn),on=b<0?0:1,rest=stage.filter(o=>!crew.includes(o)&&(o.ribs.length||o.stem)&&(C.solo<0||o.zone===C.solo)),all=[...crew,...rest],sits=o=>C.nodes.some(n=>n.i===o.i&&n.sits)?1:0,code=r=>r?r.w+1:0;
 const bass=ease(.45,.95,V.bass);
 if(id===TALE.hunt){
  const h=taleHunt(C,crew),eyes=ease(0,.8,b)*(1-ease(15,15.8,b));for(const o of all){const mine=o===h.o&&h.rib,open=h.catcher===o?1-taleWave(12.95,13.08,15,15.7,b):1;put(o,[1,b,h.x,h.y,h.ring>=0&&o===h.catcher?h.ring+.001:-h.on*(1+.8*h.land),mine?code(h.rib)+.499*Math.max(0,Math.min(1,h.u))+(h.way<0?.5:0):0,.16*Math.max(.09,open)*eyes,sits(o)])}
 }else if(id===TALE.mind){
  const blink=taleBlink(b),one=taleWave(6.6,8,12.6,13.4,b),dim=ease(0,1.4,b)*(1-ease(14.4,15.8,b)),breath=.5-.5*Math.cos(2*Math.PI*(b-6)/4);all.forEach((o,k)=>{const lone=.5+.5*Math.sin(2*Math.PI*c/(5+o.i%4)+1.9*o.i);put(o,[on*dim,b,canopyMix(.28*lone,.25+.75*breath,one)*(1-.92*blink),blink,one,0,.16*(1-blink),sits(o)])})
 }else if(id===TALE.sign){
  for(const o of all)put(o,o===lead?[on,b,turn,0,+o.stem]:o===reply?[.62*on,b-.5,turn,1,+o.stem]:[.36*on,b,turn,2,+o.stem])
 }else if(id===TALE.nerve){
  // Where the two strongest of the high tones were in the bar, the light forks.
  const forks=[...V.accents.length?V.accents:V.was].sort((p,q)=>p[0]-q[0]).map(([p])=>.28+.5*Math.min(1,p/4)),f=[forks[0]??.42,forks[1]??.68],pack=Math.floor(f[0]*64)+Math.min(.99,f[1]);
  const shot=(o,to,t,k)=>{const x=taleRib(o,to,k),y=taleRib(o,null,k+1,x);return [1,code(x),t,code(y),Math.floor(63*(x?.turn??0))+.98*(y?.turn??0)]},echo=(o,from,t)=>{const r=taleRib(o,from,turn+2);return [code(r),t]};
  const mine=new Map(all.map(o=>[o,{s:[0,0,b,0,0],e:[0,99]}]));if(b<4||reply!==lead)mine.get(lead).s=shot(lead,reply,b,turn);if(b>=4)mine.get(reply).s=shot(reply,third,b-4,turn+1);
  if(reply!==lead&&b<4)mine.get(reply).e=echo(reply,lead,b-2.1);if(third!==reply)if(b>=4&&third!==lead)mine.get(third).e=echo(third,reply,b-6.1);
  for(const [o,{s,e}] of mine)put(o,[(crew.includes(o)?1:.7)*on,s[1],s[2],s[3],s[4],e[0],e[1],pack])
 }else if(id===TALE.sea){
  const l=[lead,reply,third],much=taleWave(.4,4,27,31,b);for(const o of all){let a=0,leaf=0;l.forEach((q,n)=>{const u=((b-n*32/3)%32+32)%32,v=taleWave(0,2.2,8.2,10.5,u);if(q===o&&v>a){a=v;leaf=taleDice(turn*3+n,5)}});put(o,[on,c,bass*(1-V.sparse),leaf,a,much*(crew.includes(o)?1:.75)])}
 }else if(id===TALE.arms){
  const k=Math.floor(Math.max(0,b)/4),o=[lead,reply,third,reply][k],next=[reply,third,reply,lead][k],now=b%4,echo=next===o?0:.5*(1-ease(3.4,3.9,now));for(const q of all)put(q,[on,q===next&&echo?now-.5:now,Math.floor(taleDice(turn*4+k+7*(q!==o),7)*20),.7+.5*bass,q===o?1:q===next?echo:0,taleWave(.2,2,13.6,15.4,b)*(crew.includes(q)?1:.75),b])
 }else if(id===TALE.silver){
  const mid=third,edge=ease(0,.6,b)*(1-ease(15,15.8,b));for(const o of all)put(o,[edge*on,c,.5+.9*bass,(turn+o.i)%3,o===mid?b-8.5:-1,code(taleRib(mid,null,turn+1)),o===lead?1:o===reply?.55:o===mid?ease(7.6,8.4,b):0,o===lead||!crew.includes(o)?.7:.55])
 }else if(id===TALE.shift){for(const o of all){const late=o===lead?0:o===reply?2:o===third?2.5:1+1.5*taleDice(o.i,3),t=b-late;put(o,[t<0||t>5.2?0:(o===lead?1:crew.includes(o)?.8:.5)*on,t])}}
 else if(id===TALE.rain){
  const R=V.rain,back=R.back===pass&&b>=10?taleWave(10,10.1,11.9,12,b):0,m=c-R.lost-(R.back===pass&&b>=10?2*(b-10):0);
  for(const o of all)put(o,[(crew.includes(o)?1:.6)*on*ease(0,1,b)*(1-ease(14.8,15.8,b)),m,.5+.5*Math.min(1,C.fx.high*1.6),back])
 }else if(id===TALE.gods){
  const w=taleWaker(C,crew);for(const o of all)put(o,[(crew.includes(o)?1:.6)*on,c,.5+.5*Math.sin(2*Math.PI*c/[6.4,8,10.7,9.1,7.1][o.i%5]+o.i),0,0,0,o===w.o?.3*w.open:.004,sits(o)])
 }
 return out
}
// Where the creatures play a part. In the other stories they leave the leaves to the light, whatever “Cast” says, and come back after it.
const TALE_EYES=new Set([TALE.hunt,TALE.mind,TALE.gods]);
/** What a story asks of the creature on an object, as voiceEye: lids, light, where it looks, how golden. g: how far the story has come. */
function taleEye(C,n,id,g){
 // A focus by hand brings every creature back in full, for as long as it lasts.
 const f=C.focus?C.lock:0,dim=v=>canopyMix(1+(v-1)*g,1,f),none={lid:1,light:1,gaze:null,green:0,gold:0};if(!TALE_EYES.has(id))return {...none,light:dim(0)};
 const crew=C.stage?voiceCrew(C.stage,C.solo):[];if(!crew.length)return none;const {b}=taleNow(C.voice,id),mix=v=>1+(v-1)*g,x=n.anchor?.x??0,y=n.anchor?.y??0;
 if(id===TALE.hunt){const h=taleHunt(C,crew);const mine=h.catcher.i===n.i;if(b<0)return {...none,light:dim(.26)};return {...none,light:dim(mine?.26+.74*taleWave(11.4,12.5,14.8,15.8,b):.26),lid:mix(h.catcher.i===n.i?1-taleWave(12.95,13.08,15,15.7,b):1),gaze:h.ring>=0?[h.catcher.x,h.catcher.y]:[h.x,h.y]}}
 if(id===TALE.mind){
  const l=[...C.nodes].filter(q=>q.anchor).sort((p,q)=>p.anchor.x-q.anchor.x),k=Math.max(0,l.findIndex(q=>q.i===n.i)),j=taleJoin(b,k,l.length),way=n.i*2.4+1.3*Math.floor(Math.max(0,b)/3);
  return {...none,light:dim(.26+.60*j),gold:g*j,lid:mix(1-taleBlink(b)),gaze:[canopyMix(x+600*Math.cos(way),960,j),canopyMix(y-150+300*Math.sin(way),1100,j)]}
 }
 if(id===TALE.gods){const w=taleWaker(C,crew),me=w.o?.i===n.i;return {...none,lid:mix(me?Math.max(.02,w.open):.02),light:dim(me?.12+.8*w.open:.12),gaze:me?[w.to.x,w.to.y]:[x,y+400]}}
 return none
}
