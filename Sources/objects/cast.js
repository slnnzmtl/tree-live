// The creatures of the crowns: one on each object that has a place for it, with a clock, blinks and grips of its own. They look around each by itself, exchange a glance with a neighbour, and all look at one place when the show meets. Plain functions; what a creature is and how it moves is in creature-sim.js.
/** actors: by the crown they sit on. */
const newCast=()=>({bound:null,actors:[]});
const CAST_COLOURS=[[.18,1,.77],[.87,.26,1],[.24,.63,1]],CAST_GREEN=[.5,1,.02],eyeLight=(C,n)=>voiceEye(C,n).light,CAST_SIZES={small:39,watcher:63,spirit:68};
/** The crowns of a map get their creatures; one that sat there before stays the same. holds: what creatureHolds gives for the map; each keeps to what is its own. */
function castSeat(K,C,bound,look,holds){
 if(K.bound===bound)return;K.bound=bound;const old=new Map(K.actors.map(a=>[a.id+a.kind,a]));
 K.actors=C.crew.map(n=>{
  const {rig:kind,x,y}=n.anchor;let a=old.get(n.id+kind);
  if(!a){const c=newCreature(813+n.i*79);c.body=[x,y];c.center=[x,y];c.belly=[x,y];c.clock=n.i*.73;c.phase=n.i*.17%1;c.blinkAt=c.clock+1.4+n.i*1.11%3;a={id:n.id,kind,c,opacity:0,attention:0,aim:[0,.68]}}
  else creatureReseat(a.c);
  a.i=n.i;a.holds=holds.filter(([hx,hy])=>Math.hypot(hx-x,hy-y)<=380&&bound.creature[(look[4*(hx+1920*hy)]>>8)-1]===n.i);if(!a.holds.length)a.holds=[[x,y,12]];
  return a
 })
}
// Where each looks by itself, across the stage, a bar at a time.
const castPlaces=[.49,.12,.76,.91,.28,.66,.43,.14,.87,.57,.07,.31,.68,.93,.45,.52];
// They go and come more slowly where a story begins or ends.
const castSlow=C=>told(C.fx.to)||told(C.fx.from)&&C.fx.fade<1;
/** One step, after canopyStep. C: the state of the show. heard: the kick is one that is heard. */
function castStep(K,C,show,dt,heard){
 const b=C.beat,crew=C.crew;
 for(const a of K.actors){
  const n=C.nodes[a.i],{x,y}=n.anchor,c=a.c,z=n.zone,on=show.cast==='all'||show.cast==='trio'&&!n.small;
  a.wake=on*(C.night?.(n.i).wake??0);a.opacity=canopyGo(a.opacity,Math.max(a.wake,on*eyeLight(C,n)),dt*(castSlow(C)?3:5));n.sits=a.opacity>.08;if(!on&&a.opacity<.001){a.opacity=n.size=0;continue}
  const t=b-n.delay-z*.29,eye=voiceEye(C,n),bar=Math.floor((t+128)/4),phrase=(bar%16+16)%16;let tx=1920*castPlaces[((bar+a.i*3)%16+16)%16],ty=1000+120*Math.cos(a.i+t*.44);
  if(phrase===6||phrase===7||phrase===13){const to=crew.find(q=>q.zone===(z===1?phrase===7?2:0:1)&&!q.small);if(to){tx=to.anchor.x;ty=to.anchor.y}}
  if(phrase>=14){tx=960+720*Math.sin((t%64-56)*.47);ty=1060}
  if(eye.gaze)[tx,ty]=eye.gaze;a.green=eye.green;a.tint=canopyGo(a.tint??0,eye.gold??0,dt*5);const night=C.night?.(n.i);if(night?.look){tx=canopyMix(tx,960,night.look);ty=canopyMix(ty,1100,night.look)}
  // The small ones and those further right are a moment late.
  const lag=.08*z+.18*n.small,together=C.lock*ease(lag,lag+.34,C.focus?b-C.focusAt:b-C.drop),[fx,fy]=C.focus||[960,1100];tx=canopyMix(tx,fx,together);ty=canopyMix(ty,fy,together);
  const dx=tx-x,dy=ty-y,r=Math.max(120,Math.hypot(dx,dy));
  // Held, they keep their gaze, but a focus by hand is a wish of its own.
  if(!C.hold.cast||C.focus){a.aim[0]=canopyGo(a.aim[0],dx/r*.96,dt*10);a.aim[1]=canopyGo(a.aim[1],dy/r*.92,dt*10)}
  c.target=[x+175*a.aim[0],y+175*a.aim[1]];a.attention=canopyGo(a.attention,Math.max(together,.48*n.burst,C.solo===z?.76:0,.3*C.hint),dt*6);
  const breath=Math.sin(t*.78+a.i),pulse=heard?Math.min(1,C.fx.kick):.5+.5*Math.cos(2*Math.PI*b),size=(n.small?CAST_SIZES.small:CAST_SIZES[a.kind])*n.anchor.scale*show.size/100;
  c.body=[x+6*c.nod[0],y+4*breath+6*c.nod[1]+2*pulse];
  const {blinkAt}=c;stepCreature(c,dt,{kind:a.kind,mode:'manual',surface:'stage',size:size*(1+.045*breath+.105*a.attention),speed:100,holds:a.holds,dir:[0,0],goal:null,gaze:[0,0]});
  // A blink that was just set for later comes sooner or later, by the character of the palm.
  if(c.blinkAt!==blinkAt)c.blinkAt=c.clock+(c.blinkAt-c.clock)*100/(n.anchor.blink??100);
  c.effort=.61*a.attention+.1*pulse;c.hit=.29*a.attention+.09*pulse;c.lid*=canopyMix((.75+.25*ease(.05,.88,n.level))*eye.lid,1,a.wake)*(1-(night?.shut??0));n.size=a.opacity*c.scale
 }
}
// A frame of the cast for both renderers, one list of numbers: how many, then for each its place and how far it reaches (x, y, radius in pixels of the output), the length of its list of plates, the numbers of its frame, and that list.
const CAST_HEAD=4;
/** up: how far the palm show has come up; light: the level of the output; rim: the vignette. A crown that is out has no creature. */
function castPack(K,C,up,light,rim){
 const parts=[];let count=0;
 for(const a of K.actors){
  const n=C.nodes[a.i],level=Math.max(a.wake??0,1+(n.level-1)*up);if(a.opacity*up<.001||level*light<=0||count>=12)continue;
  const pose=creaturePose(a.c,{kind:a.kind,level:a.opacity*up*.98,gain:1.18*Math.min(1,.38+.76*C.fx.energy),wood:false,routes:[],sound:[C.fx.kick*.4,0]});if(!pose.creA[0])continue;
  const v=new Float32Array(FRAME_SIZE),list=creThings;pose.show=[a.tint??0,0,0,light*level];pose.backC=[...CAST_COLOURS[n.zone].map((v,k)=>canopyMix(canopyMix(v,CAST_GREEN[k],a.green??0),[1,.46,.12][k],C.copper??0)),rim];pose.creD[2]=a.i+1;if(a.kind==='watcher')pose.creP8=[.43*a.attention,...pose.creP8.slice(1)];
  FRAME_NAMES.forEach((name,i)=>{if(pose[name])v.set(pose[name],i*4)});
  // The list is a part of a buffer that the next creature writes into, so it is copied here.
  parts.push([n.anchor.x,n.anchor.y,Math.ceil((a.kind==='watcher'?675:410)*a.c.scale+24),list.length],v,list.slice());count++
 }
 if(!count)return null;const out=new Float32Array(1+parts.reduce((s,p)=>s+p.length,0));out[0]=count;let at=1;for(const p of parts){out.set(p,at);at+=p.length}return out
}
