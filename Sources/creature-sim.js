// The creature over the tree: where it is, where it looks and what it holds, in output pixels. Pure, like map-geometry.js: nothing here knows the page or the frame.
// Everything runs in steps of 1/120 s on the show clock, so the same hand makes the same motion at 30 and at 60 frames a second.
const CRE_STEP=1/120,CRE_TAU=Math.PI*2,CRE_HOME=[960,540],CRE_LINKS=80,CRE_LINK=16.2;
// Limbs by kind: the angle each reaches for, how far, how many may be in the air at once, and how long a step takes. The serpent has none: its spine follows the head.
const creLimbs={
 watcher:{at:Array.from({length:7},(_,i)=>-1.39+i*CRE_TAU/7),reach:470,lifted:2,step:.31,arc:70},
 weaver:{at:[-2.08,-2.68,2.98,2.35,-1.06,-.46,.16,.79],reach:430,lifted:3,step:.17,arc:78},
 mantis:{at:[2.98,2.35,.16,.79],reach:390,lifted:1,step:.17,arc:78},
 kraken:{at:Array.from({length:7},(_,i)=>-1.39+i*CRE_TAU/7),reach:455,lifted:2,step:.31,arc:70},
 scorpion:{at:[-2.08,-2.68,2.98,2.35,-1.06,-.46,.16,.79],reach:362,lifted:3,step:.17,arc:78},
 wraith:{at:[-1.39+5*CRE_TAU/7,-1.39+CRE_TAU/7],reach:455,lifted:1,step:.31,arc:70},
 // Four feet that turn with the body: front, front, hind, hind.
 gecko:{at:[-.72,.72,-2.42,2.42],reach:205,lifted:2,step:.13,arc:34,turns:true},
 crab:{at:[-2.3,-2.78,3.02,2.52,-.84,-.36,.12,.62],reach:330,lifted:2,step:.36,arc:46}
};
const creSpined={serpent:true,centipede:true};
// The Gecko has a tail that follows its hips; the Flying Fox hangs from a hold whenever it is not in the air.
const creTailed={gecko:{links:22,link:13.5,root:96,bend:.27}},creHangs={fox:true};
// The Palm Spirit does not walk: it goes out where it is and comes up where it is wanted, when that is farther than this.
const creFades={spirit:90},CRE_VEIL=.03;
// What letting go does, by kind. push: how much of the way of a lunge the body goes. span: how long the act takes after a full charge, in seconds; after a short one it is quicker. peak: where in it the body is strongest. tap: how much of the act's own pose a strike takes, for those that would grow over the picture. What it does to the picture is a wave: it runs on when the next charge begins, and gives way to the next act.
const creActsOf={
 watcher:{push:.19,span:1.86,peak:.15},weaver:{push:.49,span:2,peak:.15},serpent:{push:1,span:1.84,peak:.15},centipede:{push:1,span:1.72,peak:.15},
 mantis:{push:.28,span:1.67,peak:.17,second:.26},kraken:{push:.07,span:2.18,peak:.29},skull:{push:0,span:2.16,peak:.3},scorpion:{push:.08,span:1.83,peak:.18},
 parasite:{push:0,span:2.18,peak:.32,shrink:true},leviathan:{push:0,span:2.13,peak:.3,turn:true,tap:.16},wraith:{push:0,span:2.26,peak:.34},swarm:{push:0,span:2.19,peak:.24,flies:true},
 santa:{push:0,span:2.65,peak:.22,turn:true},mermaid:{push:.16,span:2.18,peak:.28},leshiy:{push:0,span:2.45,peak:.31},
 gecko:{push:.1,span:1.8,peak:.16},fox:{push:0,span:2.4,peak:.3,flies:true},
 crab:{push:.12,span:1.9,peak:.16},spirit:{push:0,span:2.5,peak:.3}
};
// A charge let go within this share is a tap: 0.18 s of the 0.75 s it takes to be full. It is a strike: every kind lunges, and a ring of light runs over the wood, but nothing fills the picture, so it can come on every beat.
const CRE_TAP=.24,CRE_STRIKE={span:.56,peak:.13,ring:.8};
/** Seconds from letting go until an act is strongest, after a charge of 0 to 1. */
const creaturePeak=(kind,charge,strike)=>strike?CRE_STRIKE.peak:creActsOf[kind].span*(.58+.42*charge)*creActsOf[kind].peak;
// What a kick does to the body, by kind. loose: how elastic it is, as the damping of its spring: the less, the further it swings back. heavy: how slow it is against the others. side: how much of the kick throws it to one side.
const creBuilds={
 watcher:{loose:.42,heavy:1,side:.5},weaver:{loose:.5,heavy:.72,side:.8},serpent:{loose:.4,heavy:1,side:1},centipede:{loose:.46,heavy:.9,side:.7},mantis:{loose:.78,heavy:.62,side:1},
 kraken:{loose:.38,heavy:1.12,side:.6},skull:{loose:.72,heavy:1.05,side:.35},scorpion:{loose:.5,heavy:.88,side:.7},parasite:{loose:.55,heavy:1,side:.4},leviathan:{loose:.68,heavy:1.1,side:.3},
 wraith:{loose:.3,heavy:.95,side:.7},swarm:{loose:.48,heavy:.85,side:.5},santa:{loose:.52,heavy:1,side:.6},mermaid:{loose:.4,heavy:1.05,side:1},leshiy:{loose:.82,heavy:1.2,side:.4},
 gecko:{loose:.4,heavy:.9,side:.7},fox:{loose:.42,heavy:.85,side:.8},crab:{loose:.25,heavy:1.15,side:.6},spirit:{loose:.6,heavy:.9,side:.7}
};
// How long what a kick did is kept, in steps: a part far from the middle feels it later.
const CRE_FELT=54;
const creBurst=(t,peak)=>t>=1?0:creEase(t<peak?t/peak:(1-t)/(1-peak));
const creClamp=(v,lo,hi)=>Math.min(hi,Math.max(lo,v)),creEase=t=>t*t*(3-2*t),creGap=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1]);
const creUnit=(x,y)=>{const l=Math.hypot(x,y);return l>1e-6?[x/l,y/l]:[0,0]},creTurn=a=>Math.atan2(Math.sin(a),Math.cos(a));
const creInside=(p,edge=60)=>[creClamp(p[0],edge,1920-edge),creClamp(p[1],edge,1080-edge)];
/** Numbers from a seed, 0 to 1: the same creature lives the same life. */
function creRandom(seed){let a=seed>>>0;return ()=>{a=a+0x6d2b79f5>>>0;let t=Math.imul(a^a>>>15,1|a);t=t+Math.imul(t^t>>>7,61|t)^t;return ((t^t>>>14)>>>0)/4294967296}}
/**
 * The places a limb can hold, as [x, y, half the thickness of the wood there], read once from a mask and its computed map.
 * The map decides: zoom, shift, hidden groups, islands and cutouts are all in it. Middle lines come first, so that holds lie on the axis of a branch.
 */
function creatureHolds(mask,map){
 const W=1920,H=1080,b=map.buf,k=mask.zoom*.9375,out=[],seen=new Set;
 const put=(x,y,thin,grain)=>{
  x=Math.round(x);y=Math.round(y);if(x<24||y<24||x>W-25||y>H-25)return;
  const i=4*(x+y*W),half=b[4*(W*H+(x>>1)+(y>>1)*W)+2]/3;if(b[i]<100||b[i+1]>40||half<thin)return;
  const key=Math.floor(x/grain)+':'+Math.floor(y/grain);if(seen.has(key))return;seen.add(key);out.push([x,y,half])
 };
 for(const s of mask.groups)if(s.g<2&&!s.poly&&mask.on[s.g])for(const [x,y] of sample(s.p,false))put((x-1024)*k+960+mask.dx,(y-640)*k+540+mask.dy,0,16);
 for(let y=24;y<H-24;y+=16)for(let x=24;x<W-24;x+=16)put(x,y,12,16);
 // A tree of nothing but thin outlines still has something to hold.
 if(out.length<8)for(let y=24;y<H-24;y+=4)for(let x=24;x<W-24;x+=4)put(x,y,0,12);
 return out
}
/** The branches of the mask as lines in output pixels, broken where the map has no wood: the ways of the Parasite's roots and of the Swarm. */
function creatureRoutes(mask,map){
 const k=mask.zoom*.9375,out=[],wood=([x,y])=>{x=Math.round(x);y=Math.round(y);if(x<0||y<0||x>1919||y>1079)return false;const i=4*(x+y*1920);return map.buf[i]>=100&&map.buf[i+1]<=40};
 for(const s of mask.groups)if(s.g<2&&!s.poly&&mask.on[s.g]){
  let line=[],from=null;const end=()=>{if(line.length>2)out.push(line);line=[];from=null};
  for(const [x,y] of sample(s.p,false)){const p=[(x-1024)*k+960+mask.dx,(y-640)*k+540+mask.dy];if(!wood(p)){end();continue}if(!from||creGap(p,from)>=34){line.push(p);from=p}}end()
 }
 return out
}
// The wide hold nearest to the middle of the picture: the first seat, and where Center goes.
function creatureHome(holds){
 let best=null,least=Infinity;for(const h of holds){const c=creGap(h,CRE_HOME)-4*Math.min(h[2],60);if(c<least){least=c;best=h}}
 return best?creInside(best):CRE_HOME.slice()
}
// At rest. jolt and sway: how far the springs of the body are out, and how fast they go; felt, swayed: where they were in the last steps; lead: how strongly each limb takes the kick; response: how much of it shows; barAt, tookAt: the bar whose kick it took last, and the beat of the last break that ended or drop; heardAt: where the show was when it last listened.
const creStill=()=>({jolt:[0,0],sway:[0,0],felt:[],swayed:[],lead:Array(8).fill(1),kicks:0,response:0,barAt:null,tookAt:null,heardAt:null});
function newCreature(seed=1){
 return {seed,rand:creRandom(seed),body:null,center:[0,0],vel:[0,0],target:[1220,448],look:[0,0],scale:0,grips:[],spine:[],belly:[0,0],bellyVel:[0,0],heading:-.35,phase:0,clock:0,tick:0,
  charge:0,charging:false,attack:null,homing:false,seat:null,blinkAt:2,lid:1,push:[0,0],slack:[0,0],slackT:0,slackIn:.25,effort:0,hit:0,hit2:0,shrink:0,turn:0,nod:[0,0],waves:[],rings:[],release:null,peaks:0,...creStill(),went:0,cue:0,cueAt:null,pull:0,aim:null,side:1,open:0,veil:1,auto:{state:'still',left:1,goal:null,want:null}}
}
// push is how far a charge or a lunge has it out of its place. Whatever cuts one of them off leaves the rest of the way in slack, which runs out softly: it never snaps back.
const creSlack=(c,time=.25)=>{c.slack=c.push.slice();c.slackT=0;c.slackIn=time};
/** Another map: every limb lets go, one in the middle of a step too, and steps to a new hold from where it is. The rest of the body stays. */
function creatureReseat(c){for(const g of c.grips){g.to=null;g.t=1}c.seat=null;c.auto={state:'still',left:.6,goal:null,want:null}}
/** Another kind: another anatomy in the same place. It does not go on with the lunge of the one before. */
function creatureLetGo(c){creatureReseat(c);c.grips=[];c.spine=[];c.hit=c.hit2=c.shrink=c.effort=c.cue=c.went=0;c.waves=[];c.rings=[];Object.assign(c,creStill());if(c.attack){c.attack=null;creSlack(c)}}
/** Out of sight: a lunge that was cut off does not go on when it comes back. */
function creatureRest(c){c.attack=null;c.hit=c.hit2=c.shrink=c.cue=c.went=0;c.waves=[];c.rings=[];c.push=[0,0];c.slack=[0,0];c.vel=[0,0];Object.assign(c,creStill())}
/** Ends what a hand had begun, without firing. */
function creatureCalm(c){if(c.charging)creSlack(c);c.charging=false;c.charge=0;c.release=null;c.homing=false}
/** A new hold takes over a charge that waits for its beat. After a tap that waits it begins anew: two taps are no hold, and never the act. */
function creatureCharge(c){const tap=c.release?.strike;c.release=null;if(c.charging){if(tap){creSlack(c);c.charge=0}return}creSlack(c);c.charging=true;c.charge=0;c.attack=null;c.homing=false}
/** Lets the charge go: one lunge towards where it looks at that moment. strike: a tap and not the act. delay: it stays drawn back for so many seconds first, so that the act can be strongest on a beat. */
function creatureFire(c,{strike=false,delay=0}={}){
 if(!c.charging||!c.body||c.release)return false;
 if(delay>0)c.release={left:delay,strike};else creatureGo(c,strike);
 return true
}
function creatureGo(c,strike){
 let dir=creUnit(c.target[0]-c.body[0],c.target[1]-c.body[1]);if(!dir[0]&&!dir[1])dir=[Math.cos(c.heading),Math.sin(c.heading)];
 c.attack={t:0,dir,power:.42+.58*c.charge,charge:c.charge,span:0,went:0,point:c.target.slice(),from:c.body.slice(),strike,struck:false};creSlack(c,.12);c.charging=false;c.charge=0;c.release=null
}
/**
 * Goes on by dt seconds. how: {kind, mode, surface, size, speed, holds, dir:[x,y] of the held keys, goal: where a drag pulls to or null, gaze:[x,y] of the held keys,
 *  kick: how strong a kick is that the body takes in this step, 0 for none, see creMoment(); pulse: seconds a beat; response: how much of it shows, 0 to 1.5}
 */
function stepCreature(c,dt,how){
 if(!how.holds.length)return;
 const n=Math.max(1,Math.min(60,Math.round(dt/CRE_STEP))),h=dt/n;
 if(!c.body){c.body=creatureHome(how.holds);c.center=c.body.slice();c.vel=[0,0];c.belly=c.body.slice();c.bellyVel=[0,0]}
 if(!c.scale)c.scale=how.size/100;
 // how.beat is where the show is at the end of all steps; a beat that falls on a step counts for it, however the sum was rounded.
 if(how.kick>0)creKick(c,how);c.response=how.response||0;
 for(let i=0;i<n;i++)creStep(c,h,how,how.beat===undefined?c.clock*2:how.beat-(n-1-i)*h*how.tempo/60+1e-6)
}
/**
 * Which kicks the body takes: the big moments only, so that it stands still between them and does not twitch with every beat. Gives how strong one is, 0 for none.
 * The first kick heard at a bar line, from a quarter of a beat before it to three quarters after, one a bar. The kick that ends a break, and a drop: at once, wherever in the bar, and stronger than any bar; a bar that begins less than a beat and a half after one goes without.
 * So a drop on a bar line is that kick, the one two beats later that makes it sure, and the bars from the next on.
 * kick: how strong a kick is that was heard now, 0 for none; beat: where the show is, a bar is four beats from “Beat 1”; back: this kick ends a break; drop: a drop is sure now.
 */
function creMoment(c,{kick=0,beat=0,back=false,drop=false}){
 // “Beat 1” has set the clock back: what it took before says nothing about the bars from here.
 if(c.heardAt!==null&&beat<c.heardAt-.5)c.barAt=c.tookAt=null;c.heardAt=beat;
 if(back||drop){c.tookAt=beat;return 1.4}
 const bar=Math.floor((beat+.25)/4);if(!(kick>0)||beat+.25-4*bar>=1||bar===c.barAt)return 0;
 c.barAt=bar;return c.tookAt!==null&&beat-c.tookAt<1.5?0:kick
}
/** Seconds until the body has taken a kick: most of a beat, so that at any tempo it is ready for the next. */
const creRecovery=(pulse=.4)=>creClamp(pulse*.82,.18,.38);
const creSpring=(kind,pulse)=>{const {loose,heavy}=creBuilds[kind],w=3/(creRecovery(pulse)*heavy*loose);return {loose,w}};
/**
 * A kick, once: it gives both springs a push. The moment is always the same, but no two are quite alike: the side changes each time, another limb takes the most, and the first of sixteen beats is stronger.
 * It moves the body against its feet and never through the picture: c.body does not know of it.
 */
function creKick(c,{kind,kick,pulse,beat=0}){
 const {loose,w}=creSpring(kind,pulse),n=c.kicks++,vary=.5+.5*Math.sin(n*2.4+c.seed),q=Math.sqrt(1-loose*loose),push=kick*(Math.floor(beat+.25)%16===0?1.25:.92+.12*vary)*w*Math.exp(loose/q*Math.acos(loose));
 // What is still under way is kept, but it does not add up without end.
 c.jolt[1]=Math.min(1.35*push,Math.max(0,c.jolt[1])*.35+push);c.sway[1]=creClamp(c.sway[1]*.35+(n%2?-1:1)*push*(.75+.25*vary),-1.35*push,1.35*push);
 const most=(n*3+Math.floor(n/8))%8;c.led=most
}
/** How far the body is thrown by the kick that came so many seconds ago, about -.4 to 1.3 times the response; 0 at rest. across: to the side, with a sign. */
function creJolt(c,ago=0,across=false){
 const line=across?c.swayed:c.felt;if(!c.response||!line.length)return 0;
 const x=Math.min(line.length-1,ago/CRE_STEP),i=Math.floor(x),a=line[line.length-1-i],b=line[Math.max(0,line.length-2-i)];return (a+(b-a)*(x-i))*c.response
}
function creFeel(c,h,kind,pulse){
 const {loose,w}=creSpring(kind,pulse);
 for(const [s,line] of [[c.jolt,c.felt],[c.sway,c.swayed]]){
  s[1]-=(w*w*s[0]+2*loose*w*s[1])*h;s[0]+=s[1]*h;if(Math.abs(s[0])<1e-4&&Math.abs(s[1])<1e-3)s[0]=s[1]=0;
  // Softly held within its reach.
  line.push(1.3*Math.tanh(s[0]/1.3));if(line.length>CRE_FELT)line.shift()
 }
 const near=1-Math.exp(-h/.03);for(let i=0;i<8;i++)c.lead[i]+=((i===c.led?1.5:.82)-c.lead[i])*near
}
function creStep(c,h,how,beat){
 const {kind,holds}=how,pace=how.speed/100,auto=how.mode==='auto',near=(tau)=>1-Math.exp(-h/tau);
 creFeel(c,h,kind,how.pulse);
 c.clock+=h;c.phase=(c.phase+h/20)%1;c.scale+=(how.size/100-c.scale)*near(.11);
 // The lids: a blink every few seconds.
 const since=c.clock-c.blinkAt;if(since>.2){c.blinkAt=c.clock+2.4+4*c.rand();c.lid=1}else c.lid=since<0?1:Math.abs(Math.cos(Math.PI*since/.2));
 if(auto)creAuto(c,h,how,beat);
 // What the body wants: the keys, a hand or its own plan. Speed and the change of speed are limited, whatever asks.
 let want=[0,0];const V=620*pace,towards=(p,top)=>{const x=p[0]-c.body[0],y=p[1]-c.body[1],l=Math.hypot(x,y),u=creUnit(x,y),v=Math.min(top,l*7);return [u[0]*v,u[1]*v]};
 if(auto){if(c.auto.goal)want=towards(c.auto.goal,V*(creMoods[how.mood]?.pace??.5))}
 else if(how.dir[0]||how.dir[1]){const u=creUnit(...how.dir);want=[u[0]*V,u[1]*V];c.homing=false}
 else if(how.goal){want=towards(how.goal,V*1.9);c.homing=false}
 else if(c.homing){const home=creatureHome(holds);want=towards(home,V);if(creGap(home,c.body)<3)c.homing=false}
 let ax=(want[0]-c.vel[0])*near(.06),ay=(want[1]-c.vel[1])*near(.06);const a=Math.hypot(ax,ay),most=9000*Math.max(.3,pace)*h;if(a>most){ax*=most/a;ay*=most/a}
 c.vel=[c.vel[0]+ax,c.vel[1]+ay];c.body=creInside([c.body[0]+c.vel[0]*h,c.body[1]+c.vel[1]*h]);
 if(!auto&&(how.gaze[0]||how.gaze[1])){const u=creUnit(...how.gaze);c.target=[creClamp(c.target[0]+u[0]*900*h,0,1920),creClamp(c.target[1]+u[1]*900*h,0,1080)]}
 // Charging draws back; the lunge starts on the first step, is at its farthest after 0.13 s and back after another 0.43 s. The weaver stays where it lands.
 let out=0,dir=c.look;
 const act=creActsOf[kind];let hit=0,hit2=0,small=0,effort=0;
 if(c.release&&(c.release.left-=h)<=0)creatureGo(c,c.release.strike);
 if(c.charging){if(!c.release)c.charge=Math.min(1,c.charge+h/.75);out=-60*c.charge*act.push;effort=c.charge}
 else if(c.attack?.strike){
  const A=c.attack;A.t+=h;dir=A.dir;const up=creEase(creClamp(A.t/CRE_STRIKE.peak,0,1)),back=creEase(creClamp((A.t-CRE_STRIKE.peak)/.43,0,1));
  // Those whose act keeps them in place lunge here too.
  out=Math.max(.45,act.push)*200*up*(1-back);hit=(act.tap??.5)*up*(1-back);if(act.second)hit2=.5*creBurst(A.t/CRE_STRIKE.span,.4);effort=.5*(1-back);c.went*=1-near(.04);
  if(!A.struck&&A.t>=CRE_STRIKE.peak-1e-9){A.struck=true;c.peaks++;if(c.rings.length>3)c.rings.shift();c.rings.push({t:0,at:A.point})}
  if(A.t>=CRE_STRIKE.span)c.attack=null
 }
 else if(c.attack){
  const A=c.attack;if(!A.span){A.span=act.span*(.58+.42*A.charge);A.power=.62+.38*A.charge}
  A.t+=h;dir=A.dir;const up=creEase(creClamp(A.t/.13,0,1)),back=creEase(creClamp((A.t-.13)/.43,0,1)),far=A.power*act.push*(kind==='serpent'?330:270),t=Math.min(1,A.t/A.span);if(!A.struck&&t>=act.peak){A.struck=true;c.peaks++}
  if(kind==='weaver'){
   const go=(up-A.went)*far*c.scale;A.went=up;
   const was=c.body;c.body=creInside([was[0]+dir[0]*go,was[1]+dir[1]*go]);c.center=[c.center[0]+c.body[0]-was[0],c.center[1]+c.body[1]-was[1]]
  }else out=far*up*(1-back);
  hit=A.power*creBurst(t,act.peak);if(act.second)hit2=A.power*creBurst(t,act.second);if(act.shrink)small=A.power*Math.sin(Math.PI*creClamp((t-.49)/.51,0,1));
  effort=A.power*(1-t);c.went+=(t-c.went)*near(.04);if(act.turn)c.turn=(c.turn+h/A.span*CRE_TAU)%CRE_TAU;
  // The Swarm gathers again where it looked.
  if(act.flies){const go=creEase(creClamp((t-.23)/.55,0,1)),to=creInside(A.point);c.body=[A.from[0]+(to[0]-A.from[0])*go,A.from[1]+(to[1]-A.from[1])*go];c.vel=[0,0]}
  if(!A.rang){A.rang=true;for(const w of c.waves)w.over=true;if(c.waves.length>7)c.waves.shift();c.waves.push({t:0,span:A.span,at:A.point,from:A.from,dir:A.dir,power:A.power,over:false,gone:0})}
  if(t>=1&&A.t>=.56)c.attack=null
 }
 // What an act does to the picture runs to its end; when the next one comes, the older fades.
 for(let i=c.waves.length-1;i>=0;i--){const w=c.waves[i];w.t+=h;if(w.over)w.gone+=h/.3;if(w.t>=w.span||w.gone>=1)c.waves.splice(i,1)}
 for(const r of c.rings)r.t+=h;if(c.rings[0]?.t>=CRE_STRIKE.ring)c.rings.shift();
 // What a charge draws in from the branches, and the mark where it will go; both fade when it ends.
 c.pull=(c.pull+h*(.56+.31*c.charge))%1;c.cue=Math.max(c.charging?c.charge:0,c.cue*(1-near(.07)));if(c.charging||!c.cueAt)c.cueAt=c.target.slice();
 // Cut off, an act runs out within a moment instead of stopping: some of them fill the picture. The two oldest kinds draw their effort at once.
 const out1=near(.09),ease=(was,to)=>to>was?to:was+(to-was)*out1;c.hit=Math.max(hit,c.hit+(0-c.hit)*out1);c.hit2=Math.max(hit2,c.hit2*(1-out1));c.shrink=ease(c.shrink,small);
 if(c.charging||c.attack)c.effort=kind==='watcher'?effort:c.effort+(effort-c.effort)*near(.03);else c.effort*=1-near(.08);
 // Where a tail, an arm or the insects point: the gaze, and during the act the place it is meant for.
 const point=c.attack?c.attack.point:c.target;c.aim??=point.slice();c.aim=[c.aim[0]+(point[0]-c.aim[0])*near(.05),c.aim[1]+(point[1]-c.aim[1])*near(.05)];c.side+=(Math.tanh(c.look[0]*4)-c.side)*near(.17);
 // On the wood alone the body sits on a branch. It changes to another only when that one is clearly nearer, so it does not flutter between two.
 // Something that hangs does so too, wherever it is drawn, once it is no longer in the air.
 const air=c.attack&&act.flies||Math.hypot(...c.vel)>45*Math.max(.3,pace);c.open+=((air?1:0)-c.open)*near(air?.13:.3);
 let aim=c.body;
 if(how.surface==='wood'||creHangs[kind]&&!air){
  const cost=p=>creGap(p,c.body)-1.2*Math.min(p[2],70);let best=null,least=Infinity;for(const p of holds){const v=cost(p);if(v<least){least=v;best=p}}
  if(!c.seat||least<cost(c.seat)-36)c.seat=best;
  const off=creGap(c.seat,c.body);if(off>220)c.body=[c.seat[0]+(c.body[0]-c.seat[0])*220/off,c.seat[1]+(c.body[1]-c.seat[1])*220/off];
  aim=c.seat
 }else c.seat=null;
 // The eye is quicker than the body it sits in.
 const m=near(.12),fades=creFades[kind];
 if(fades){
  // On its way it stays where it was until it is out, and it comes up again only where it stops.
  const gone=c.veil===CRE_VEIL;if(gone)c.center=aim.slice(0,2);
  c.veil=creGap(aim,c.center)>fades||air&&c.veil<1?Math.max(CRE_VEIL,c.veil-h/.4):Math.min(1,c.veil+h/.6)
 }else c.veil=1;
 if(!fades||!air&&creGap(aim,c.center)<=fades)c.center=[c.center[0]+(aim[0]-c.center[0])*m,c.center[1]+(aim[1]-c.center[1])*m];
 c.slackT+=h;const rest=1-creEase(Math.min(1,c.slackT/c.slackIn));c.push=[dir[0]*out*c.scale+c.slack[0]*rest,dir[1]*out*c.scale+c.slack[1]*rest];
 const gx=c.target[0]-c.center[0]-c.push[0],gy=c.target[1]-c.center[1]-c.push[1],g=Math.hypot(gx,gy),u=creUnit(gx,gy),r=Math.min(1,g/175),e=near(.055);
 c.look=[c.look[0]+(u[0]*r-c.look[0])*e,c.look[1]+(u[1]*r-c.look[1])*e];
 // A heavy head comes after the gaze.
 const slow=near(.24);c.nod=[c.nod[0]+(c.look[0]-c.nod[0])*slow,c.nod[1]+(c.look[1]-c.nod[1])*slow];
 // A body on feet that turn with it goes head first, and hangs head down when it rests.
 if(creLimbs[kind]?.turns){const v=Math.hypot(...c.vel),to=c.attack?Math.atan2(c.attack.dir[1],c.attack.dir[0]):v>40?Math.atan2(c.vel[1],c.vel[0]):Math.PI/2,most=(c.attack?3:v>40?6:.9)*h;c.heading=creTurn(c.heading+creClamp(creTurn(to-c.heading),-most,most))}
 if(creLimbs[kind])creFeet(c,h,kind,holds);else if(creSpined[kind])creSpine(c,h);
 if(creTailed[kind])creTail(c,creTailed[kind]);
 // The abdomen of the weaver hangs behind on a spring.
 const at=creatureAt(c);for(const k of [0,1]){c.bellyVel[k]+=((at[k]+(k?-104*c.scale:0)-c.belly[k])*160-c.bellyVel[k]*17)*h;c.belly[k]+=c.bellyVel[k]*h}
 // A pounce does not tear it off.
 const seat=[at[0],at[1]-104*c.scale],trail=creGap(c.belly,seat),most1=52*c.scale;if(trail>most1)c.belly=[seat[0]+(c.belly[0]-seat[0])*most1/trail,seat[1]+(c.belly[1]-seat[1])*most1/trail];
}
/** Where the body is drawn: with the lunge. */
const creatureAt=c=>creInside([c.center[0]+c.push[0],c.center[1]+c.push[1]],40);
// How it goes about in Auto. Calm takes its time and knows no beat. The others have quicker eyes, set out on every so many beats, at a share of the full pace, and look at the circles.
const creMoods={calm:null,prowl:{every:4,pace:.75},hunt:{every:2,pace:1.1}};
// By itself: look at a hold, go there, stay, look around. When it acts is not decided here; while it charges or acts it stands still and looks at one thing. A strike is over in a moment, so it walks on.
function creAuto(c,h,{holds,mood,sights=[]},beat){
 const A=c.auto,pick=()=>{
  // A few tries for a wide hold that is neither here nor across the picture.
  let best=null,most=-Infinity;for(let i=0;i<14;i++){const p=holds[Math.floor(c.rand()*holds.length)],d=creGap(p,c.body),v=Math.min(p[2],50)-(d<170?170-d:d>720?(d-720)*.5:0)+40*c.rand();if(v>most){most=v;best=p}}
  return creInside(best,150)
 };
 const M=creMoods[mood],ease=()=>{if(A.want){const m=1-Math.exp(-h/(M?.12:.22));c.target=[c.target[0]+(A.want[0]-c.target[0])*m,c.target[1]+(A.want[1]-c.target[1])*m]}};
 const sight=()=>sights.length&&c.rand()<.7?sights[Math.floor(c.rand()*sights.length)].slice(0,2):[200+1520*c.rand(),130+820*c.rand()];
 if(c.charging||c.attack&&!c.attack.strike){if(!A.busy){A.busy=true;A.go=null;if(c.charging)A.want=sight()}A.goal=null;A.state='still';A.left=.8;ease();return}
 A.busy=false;
 if(M){
  // It looks where it will go one beat ahead, sets out on the beat, and looks around on its way. After a jump of the beat it counts anew.
  if(A.state==='move'){A.left-=h;if(A.left<4.6&&A.next){A.next=null;A.want=sight()}if(A.left<=0||creGap(c.body,A.goal)<26){A.state='still';A.goal=null;A.go=null}}
  else{
   if(A.go==null||Math.abs(A.go-beat)>2*M.every+1){A.go=Math.ceil((beat+.5)/M.every)*M.every;if(A.state!=='look')A.state='still'}
   if(A.state!=='look'&&beat>=A.go-1){A.state='look';A.next=pick();A.want=A.next}
   if(beat>=A.go){A.state='move';A.goal=A.next;A.left=5}
  }
  ease();return
 }
 A.left-=h;
 if(A.left<=0){
  if(A.state==='still'){A.state='look';A.goal=null;A.next=pick();A.want=A.next;A.left=.5+.7*c.rand()}
  else if(A.state==='look'){A.state='move';A.goal=A.next;A.left=5}
  else if(A.state==='move'){A.state='recover';A.goal=null;A.left=.5}
  else{A.state='still';A.left=1.2+3*c.rand();A.want=[200+1520*c.rand(),130+820*c.rand()]}
 }
 if(A.state==='move'&&creGap(c.body,A.goal)<26)A.left=0;
 ease()
}
// A planted limb does not slide: its end moves only while it is lifted. The most stretched ones step first, never all at once. One with no hold in reach is tucked under the body.
function creFeet(c,h,kind,holds){
 const L=creLimbs[kind],s=c.scale,at=creatureAt(c),far=L.reach*1.42*s,want=[],search=c.tick++%4===0||!c.grips.length;let up=0;
 // Holds are looked for thirty times a second: a limb decides no faster than that.
 const taken=(p,i)=>c.grips.some((g,j)=>j!==i&&g.to&&creGap(g.to,p)<55*s);
 L.at.forEach((a0,i)=>{
  const a=L.turns?a0+c.heading:a0;
  const ux=Math.cos(a),uy=Math.sin(a),reach=L.reach*s,mark=[c.center[0]+ux*reach+c.vel[0]*.12,c.center[1]+uy*reach+c.vel[1]*.12];
  const cost=p=>creGap(p,mark)+.5*Math.abs(creGap(p,c.center)-reach);
  let best=null,least=Infinity;if(search&&!(c.grips[i]?.t<1))for(const p of holds){if(Math.abs(p[0]-mark[0])>reach||Math.abs(p[1]-mark[1])>reach)continue;const v=cost(p);if(v<least&&creGap(p,c.center)<far&&!taken(p,i)){least=v;best=p}}
  const tuck=[at[0]+ux*150*s,at[1]+uy*150*s];
  let g=c.grips[i];if(!g)g=c.grips[i]={to:best,from:null,p:(best||tuck).slice(0,2),t:1,lift:0};
  if(g.to&&g.t<1){
   g.t=Math.min(1,g.t+h/L.step);const e=creEase(g.t);g.lift=Math.sin(Math.PI*g.t);up+=g.t<1;
   g.p=g.t===1?g.to.slice(0,2):[g.from[0]+(g.to[0]-g.from[0])*e-ux*g.lift*L.arc*s,g.from[1]+(g.to[1]-g.from[1])*e-uy*g.lift*L.arc*s-(kind==='weaver'?g.lift*60*s:0)];return
  }
  if(g.to&&creGap(g.to,c.center)>far)g.to=null;
  if(!g.to){const m=1-Math.exp(-h/.13);g.p=[g.p[0]+(tuck[0]-g.p[0])*m,g.p[1]+(tuck[1]-g.p[1])*m];g.lift=0;if(best)want.push({i,best,loss:1e4+c.rand()});return}
  if(best&&best!==g.to){const loss=cost(g.to)-least;if(loss>90*s)want.push({i,best,loss})}
 });
 want.sort((a,b)=>b.loss-a.loss);
 for(const {i,best} of want){if(up>=L.lifted)break;if(taken(best,i))continue;const g=c.grips[i];g.from=g.p.slice();g.to=best;g.t=0;up++}
}
// The spine goes where the head went, link by link, and never bends sharper than its scales allow.
function creSpine(c,h){
 const at=creatureAt(c),link=CRE_LINK*c.scale,S=c.spine;
 if(!S.length)for(let i=0;i<=CRE_LINKS;i++){const u=i/CRE_LINKS;S.push([at[0]-845*u*c.scale,at[1]+(190*Math.sin(1.62*CRE_TAU*u)-40*u)*c.scale])}
 S[0]=at;
 const fast=Math.hypot(...c.vel),lead=c.attack?c.attack.dir:fast>85?c.vel:c.look,turn=lead[0]||lead[1]?creTurn(Math.atan2(lead[1],lead[0])-c.heading):0;
 c.heading=creTurn(c.heading+creClamp(turn,-h*5,h*5));
 let a=c.heading+Math.PI;
 for(let i=1;i<S.length;i++){const p=S[i-1],q=S[i];a+=creClamp(creTurn(Math.atan2(q[1]-p[1],q[0]-p[0])-a),-.195,.195);S[i]=[p[0]+Math.cos(a)*link,p[1]+Math.sin(a)*link]}
}
// A tail: links behind the hips, each drawn after the one before it, that bend only so far.
function creTail(c,{links,link,root,bend}){
 const at=creatureAt(c),s=c.scale,S=c.spine,back=c.heading+Math.PI,x=Math.cos(back),y=Math.sin(back),hip=[at[0]+x*root*s,at[1]+y*root*s];
 if(!S.length)for(let i=0;i<=links;i++)S.push([hip[0]+x*link*i*s,hip[1]+y*link*i*s]);
 S[0]=hip;let a=back;
 for(let i=1;i<S.length;i++){const p=S[i-1],q=S[i],free=creGap(p,q)>1e-6?creTurn(Math.atan2(q[1]-p[1],q[0]-p[0])-a):0;a+=creClamp(free,-bend,bend);S[i]=[p[0]+Math.cos(a)*link*s,p[1]+Math.sin(a)*link*s]}
}
/** Has it the limbs or the spine its kind needs? */
const creatureSeated=(c,kind)=>!!c.body&&(creLimbs[kind]?c.grips.length>0:!creSpined[kind]||c.spine.length>0);
/** Sixteen points for the shader of the Watcher: the ends of its limbs. The other kinds go as a list of parts. */
function creaturePoints(c,kind){
 const out=kind==='watcher'?c.grips.map(g=>g.p):[];
 while(out.length<16)out.push([0,0]);return out.slice(0,16)
}
