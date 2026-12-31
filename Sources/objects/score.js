// The choreography of the canopy show: which effect, which crown has light, and when. Plain functions of what they are given, so that a test can play them any music. Objects come from resolveObjects in table.js.
// Who wins, from the top: Blackout and the test pictures (they never come here), a solo by hand, the focus, a drop, the score that runs by itself.
// The numbers of a frame: from 0 the palms and the looks of palm.glsl, from PALM_FX the effect, the sound and the movement, then PALM_DIM (1: crowns are dimmed), and by object and by surface what kits.glsl and gate.glsl want; from PALM_NYE the New Year, see nye.js; from PALM_VOICE the voices, see voice.js.
const PALM_LEVEL=103,PALM_AIM=108,PALM_FX=120,PALM_DIM=132,PALM_HUB=136,PALM_LIFE=184,PALM_LIGHT=232,PALM_SEAT=384,PALM_NYE=536,PALM_NUMBERS=1072;
/** What the show remembers from frame to frame. beat: beats it has run. score, colour: the clocks of the light and of the colours, which can be held. drop: the beat of the last drop that was confirmed. hint: 0 to 1, a drop may be coming. */
const newCanopy=()=>({fx:{from:0,to:0,target:0,hand:0,fade:1,takes:2,age:0,time:0,kick:0,high:0,energy:.72},beat:0,score:0,colour:0,drop:-100,lifted:0,hint:0,solo:-1,soloAt:-99,focus:null,focusAt:-99,hold:{light:false,colour:false,cast:false},bound:null,nodes:[],crew:[],voice:newVoice(),wow:newWow(),stage:null});
const canopyGo=(a,b,d)=>a+(b-a)*(1-Math.exp(-d)),canopyMix=(a,b,u)=>a+(b-a)*u;
/** The objects of a map take the place of those before; one that was there keeps its light. */
function canopySeat(C,bound){
 if(C.bound===bound)return;C.bound=bound;const old=new Map(C.nodes.map(n=>[n.id,n]));
 C.nodes=(bound?.objects??[]).map(o=>({...o,level:old.get(o.id)?.level??1,burst:0,size:0,rank:-1}));
 C.stage=bound?voiceStage(bound,bound.g):null;
 C.crew=C.nodes.filter(n=>n.anchor).sort((a,b)=>a.anchor.x-b.anchor.x);C.crew.forEach((n,i)=>{n.rank=i})
}
// The bits are the zones: 1 left, 2 middle, 4 right. Two beats each.
const canopyTurns=[7,7,1,1,2,2,4,4,6,3,4,1,5,2,5,7,4,4,2,2,1,1,3,6,5,2,5,2,1,4,7,7];
/** The light of a zone at a beat of the score: sixteen bars that pass it on, trade sides, breathe together, meet and open. */
function canopyScore(zone,t,mode){
 if(mode==='steady')return 1;const q=(t%64+64)%64;
 if(mode==='tide')return .06+.94*Math.pow(.5+.5*Math.cos(2*Math.PI*(q/16-zone*.27)),1.65);
 const i=Math.floor(q/2),on=k=>canopyTurns[k&31]&(1<<zone)?1:0;return canopyMix(on(i-1),on(i),ease(0,1.18,q%2))
}
/** How much of it is dark: 0 leaves every crown lit, 70 is the score as it is written, 100 cuts deeper, and the crowns are out for longer. */
function canopyDark(v,dark){const d=dark/100;if(d<=.7)return canopyMix(1,v,d/.7);const cut=(d-.7)/.3*.5;return Math.max(0,(v-cut)/(1-cut))}
/** fx.hand: for so many beats the music takes nothing away that somebody chose. The effect somebody chose. It stays, and comes in within two beats, soon: with Auto too, or four when another change had just begun. */
function canopyPick(C,n){if(C.wow.id>=0){C.wow.last=C.wow.id;C.wow.id=-1;if(C.wow.on)wowRest(C.wow)}C.fx.target=n;C.fx.soon=n!==C.fx.to;C.fx.age=0;C.fx.takes=Math.min(2,C.fx.takes)}
/** A zone alone for eight beats; the same again ends it. */
function canopySolo(C,zone){C.solo=C.solo===zone?-1:zone;C.soloAt=C.beat;C.focus=null}
function canopyFocus(C,at=[960,1030]){C.focus=at;C.focusAt=C.beat;C.solo=-1}
/** Whether the look that was chosen has had its beats. A story is let to its end first: true for the one frame in which a pass of it ends. One without an end is not waited for. */
function fxOver(C,beats){const id=C.fx.target;return taleBeats(id)?C.voice.passed===id&&C.fx.age>=beats-1:C.fx.age>=beats}
/** How many beats it still has, by the same rule. */
function fxLeft(C,beats){
 const F=C.fx,V=C.voice,l=taleBeats(F.target);if(!l)return beats-F.age;
 const slow=V.pace[F.target]??V.slow,c=V.told[F.target]??-.5,next=(c<0?l-c:l-c%l)*slow;return next+Math.max(0,Math.ceil((beats-1-F.age-next)/(l*slow)))*l*slow
}
/** One step. show: the block canopy of the project. f: db beats, dt seconds, kick, high, energy, rest, heard, quiet (a break, or nothing steady), confirmed (a drop is certain, for one frame), coming (0 to 1), push (an impulse, 1 and going down; struck: one by hand), held (the show waits). */
function canopyStep(C,show,f){
 const F=C.fx,db=Math.min(.5,Math.max(0,f.db));C.beat+=db;F.time+=db*show.rate;if(!C.hold.colour)C.colour+=db;
 if(!C.hold.light)C.score+=db*(f.quiet?.5:1);
 if(show.auto)F.age+=db;wowStep(C,show,f,db);const story=show.auto&&!f.held&&show.set==='story'&&!(F.hand>0)&&(!taleBeats(F.target)||fxOver(C,show.bars));F.hand=show.auto?Math.max(0,(F.hand??0)-db):0;if(story)voiceStory(C,show,f);
 if(show.auto&&!f.held&&canopySets[show.set].length&&show.set!=='story'&&fxOver(C,show.bars)){const l=canopySets[show.set];F.target=l[(l.indexOf(F.target)+1)%l.length];F.age=0}
 // A surprise lies over the look somebody chose, or Auto did.
 const want=C.wow.id>=0?C.wow.id:F.target;if(F.fade>=1&&F.to!==want){F.from=F.to;F.to=want;F.fade=0;F.takes=F.back||(told(want)?1:F.soon||told(F.from)?2:story?F.story??4:show.auto?8:2);F.soon=false;F.back=0;taleEnd(C.voice,F.from)}
 F.fade=Math.min(1,F.fade+db/F.takes);if(F.fade===1)F.from=F.to;
 F.kick=canopyGo(F.kick,f.kick,db*(f.kick>F.kick?10:3));F.high=canopyGo(F.high,f.high,db*5);F.energy=canopyGo(F.energy,f.energy*(1-.55*f.rest),db*1.1);
 C.hint=canopyGo(C.hint,f.coming,db*2);
 // Only a drop that is certain meets all crowns, and the score begins anew with it.
 if(f.confirmed&&C.beat-C.drop>8){C.drop=C.beat;if(!C.hold.light)C.score=0}
 if(C.solo>=0&&C.beat-C.soloAt>=8)C.solo=-1;if(C.focus&&C.beat-C.focusAt>=8)C.focus=null;
 const drop=C.beat-C.drop,seen=C.beat-C.focusAt,lock=C.focus?1-ease(6.5,8,seen):1-ease(2,5,drop),focus=C.focus?lock:0;
 // Held, the light takes no notice of a drop; a focus by hand is a wish of its own.
 if(!C.hold.light)C.lifted=1-ease(3,7,drop);const lift=Math.max(focus,C.lifted);
 C.lock=lock;voiceStep(C,show,f,db);const own=canopyMix(+voiced(F.from),+voiced(F.to),F.fade),q=C.score%64,crew=C.crew,pass=show.mode==='chase'&&crew.length>1?ease(31,33,q)*(1-ease(46,48,q)):0;
 for(const n of C.nodes){
  let v=n.rank>=0&&show.mode==='tide'?canopyScore(n.rank*2/Math.max(1,crew.length-1),C.score,'tide'):canopyScore(n.zone,C.score-n.delay,show.mode);
  // In the third part the light goes from crown to crown, over all of them.
  if(pass&&n.rank>=0)v=canopyMix(v,1-ease(.23,1.05,Math.abs((q-33)/13*(crew.length-1)-n.rank)),pass);
  // The looks that are played by voices have their own dark.
  v=canopyMix(canopyDark(v,show.dark),1,Math.max(lift,own));if(C.solo>=0)v=+(C.solo===n.zone);
  n.level=canopyGo(n.level,v,db*(C.solo>=0?5:7));if(Math.abs(n.level-v)<.003)n.level=v;
  n.burst=Math.max(f.push??0,1-ease(.25,3.5,Math.max(0,Math.min(drop,seen)-n.delay-n.zone*.18)))
 }
}
/** Its numbers for a frame, from PALM_FX on in a: see palm-show.js for the places. up: how far the palm show has come up, 0 to 1; dim: how much a creature over all of them takes. */
function canopyNumbers(a,C,bound,show,up,dim=1){
 const F=C.fx;a.set([F.from,F.to,ease(0,1,F.fade),F.time%1024,F.kick,F.high,F.energy*dim,1,show.sway/100,show.drift/100,C.beat%512,C.colour%512],PALM_FX);
 bound.objects.forEach((o,i)=>{const n=C.bound===bound?C.nodes[i]:null,level=n?1+(n.level-1)*up:1;if(level<1)a[PALM_DIM]=1;a.set([...o.centre,o.gain],PALM_HUB+4*i);a.set([o.phase,n?n.size:0,n?n.burst:0,level],PALM_LIFE+4*i)});
 bound.light.forEach((o,i)=>{a[PALM_LIGHT+i]=o+1});bound.creature.forEach((o,i)=>{a[PALM_SEAT+i]=o+1});voiceNumbers(a,C,bound)
}
