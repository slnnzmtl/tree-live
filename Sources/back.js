// Background layer, run like the tree: a strip of pads, per-background sliders, and automation in two lanes, “Change” (seq) and “Motion” (mod).
const BACK='treelive2.back',backNames=['Grid','Tunnel','Terrain','Hive','Lasers','Matrix','Dots','Warp','Aurora','Rays','Storm'];
const backColors='9a4dff 4d66ff 2fc9b8 ffa028 ff3d7a 51ffc1 6f7dff a8cfff 3dffa0 ff8a1e a8b8ff'.split(' ');
const backIds=['backGain','backSpeed','backHue','backScale','backReact','backGap','backRot','backSpin','backFly'],backUnits={backHue:'°',backGap:' px',backRot:'°'};
// The last value is “Flight”: the three perspective grids and the warp fly at their old pace at 100, the flat patterns get a gentle approach.
const backDefaults=[[40,100,0,100,70,36,0,0,100],[45,100,0,100,80,36,0,0,100],[45,100,0,100,80,36,0,0,100],[45,100,0,100,80,30,0,0,60],[45,100,0,100,70,30,0,0,50],[45,100,0,100,90,30,0,0,50],[50,100,0,100,70,30,0,0,60],[60,100,0,100,70,24,0,0,100],[40,100,0,100,60,36,0,0,50],[35,100,0,100,70,40,0,0,70],[100,100,0,100,60,0,0,0,0]];
const backAll=backNames.map((_,i)=>i);
// Which background goes with which tree scene in “With the tree”, and how far that background's colour is turned for the pair, in degrees.
// Picked against the scene's colour: the background sits about half the colour circle away from the tree, and no background serves more than three scenes.
const backPairs0=[4,2,8,0,3,1,7,5,9,8,5,6,4,3,0,9,1,3,6,8,2,9,7,10];
const backShifts0=[0,0,-60,60,30,-40,90,-80,-60,30,0,30,-50,-60,-40,30,90,0,40,0,-40,60,-30,100];
// The table before pairs carried a colour shift, picked to match the scene's colour. A save that still has it untouched moves to the new one.
const backPairsOld=[1,7,3,8,1,9,0,5,6,9,4,3,3,8,9,6,6,7,6,8,4,0,9,10];
const backHues=backColors.map(hueOf);
// name, motion, cycle, depth, change mode, change every, fade, queue (1-based), order, description
const backPrograms=[
 ['Grid Run','step',8,70,'queue',32,2,[1,2,5,6],'set','A stepped rhythm. Grid → Tunnel → Lasers → Matrix every 32 beats.'],
 ['Deep Space','breath',64,60,'queue',128,8,[8,9,7],'bounce','Slow breathing. Warp → Aurora → Dots and back, with a long transition.'],
 ['Hive Pulse','heart',4,80,'queue',64,2,[4,6,7],'set','Heart: a double beat every bar. Hive → Matrix → Dots.'],
 ['Tide','tide',32,65,'queue',64,4,[3,1,10],'set','Two waves of brightness and colour. Terrain → Grid → Rays.'],
 ['Riot','build',16,85,'queue',16,1,[1,2,3,4,5,6,7,8,9,10],'random','Builds to the end of the cycle, with all the backgrounds shuffled fast.'],
 ['Shadow','drift',64,55,'scene',32,4,[],'set','The background follows the tree scene by the pair table, with its colour shift, and drifts slowly.'],
 ['Laser Rain','ratchet',16,90,'queue',16,1,[5,6,10],'set','Ratchet: flashes speed up towards the change. Lasers → Matrix → Rays.'],
 ['Acid Wash','acid',16,95,'queue',32,1,[3,9,5,1],'contrast','A 303 line on the background brightness, each next background in the opposite colour.'],
 ['Warp Drive','spiral',32,85,'queue',64,4,[8,2,7],'bounce','The flight speeds up towards the end of the cycle. Warp → Tunnel → Dots and back.'],
 ['Storm Front','drop',8,100,'queue',32,0,[11,5,10],'random','A flash on the first beat, then darkness. Storm, Lasers and Rays shuffled, no transition.'],
 ['Strobe Hex','gate',8,90,'queue',16,0,[4,1,6],'set','One beat lit, one beat dark, no transition. It flashes: take care with sensitive audiences.'],
 ['Antidote','pump',4,80,'scene',32,2,[],'set','The background follows the tree scene by the pair table and ducks on every beat.']
];
// What “No program” goes back to. Out of the box, every background in order.
const backMan0=()=>({route:backAll.slice(),order:'all',link:'queue',span:32,motion:'breath',period:32,fade:2,depth:60});
const backAuto0=()=>({seq:false,mod:false,memo:[true,true],link:'queue',span:32,order:'all',motion:'breath',period:32,depth:60,fade:2,route:backAll.slice(),pairs:backPairs0.slice(),shifts:backShifts0.slice(),profile:-1,dirty:false,man:backMan0()});
let back={on:false,mode:0,follow:false,snd:true,sets:backDefaults.map(s=>s.slice()),auto:backAuto0()};
let backLevel=0,backTime=0,backPrev=0,backFade=0,backDur=0,backPhrase=0,backPhase=0,backRate=1,backModGain=1,backModHue=0,backDir=1,backBag=[],backTurn=backAll.map(()=>0),backFlown=backAll.map(()=>0),backShown='',bQEdit=false,backBase=0,backOldOff=0,backOrd={left:[],at:0},backPairHue=0;
const backHas=(id,v)=>[...$(id).options].some(o=>o.value===String(v));
// Older saves have six values a preset, no automation block, or one “armed” switch with a “Manual” change mode: all are brought to the current shape.
function backUpgrade(o){
 try{
  // A save made before a background was added gets that background's defaults; one made before a slider was added gets that slider's default.
  while(o.sets.length<backDefaults.length)o.sets.push(backDefaults[o.sets.length].slice());
  o.sets.forEach((s,i)=>{while(s.length<backIds.length)s.push(s.length<8?0:backDefaults[i][s.length])});
  if(typeof o.snd!=='boolean')o.snd=true;
  const a=o.auto&&typeof o.auto==='object'&&!Array.isArray(o.auto)?{...o.auto}:{};
  if('armed' in a){a.seq=!!a.armed&&a.link!=='manual';a.mod=!!a.armed;delete a.armed}
  if(a.link==='manual')a.link='queue';
  if(a.motion==='sound')a.motion='breath';
  // A save from before pairs carried a colour shift: an untouched table gives way to the new pairs, one changed by hand is kept as it is, with no shift.
  if(!Array.isArray(a.shifts)){if(Array.isArray(a.pairs)&&a.pairs.length===backPairsOld.length&&a.pairs.every((x,i)=>x===backPairsOld[i]))delete a.pairs;else a.shifts=names.map(()=>0)}
  o.auto={...backAuto0(),...a};
  // One pair a tree scene, whatever number of scenes the save was made with.
  if(Array.isArray(o.auto.pairs)){o.auto.pairs=o.auto.pairs.slice(0,names.length);while(o.auto.pairs.length<names.length)o.auto.pairs.push(backPairs0[o.auto.pairs.length])}
  if(Array.isArray(o.auto.shifts)){o.auto.shifts=o.auto.shifts.slice(0,names.length);while(o.auto.shifts.length<names.length)o.auto.shifts.push(0)}
  if(!validBackMan(o.auto.man))o.auto.man=backMan0();
  if(!Array.isArray(o.auto.memo)||o.auto.memo.length!==2)o.auto.memo=[true,true];
 }catch{}
 return o
}
const backInts=(l,max)=>Array.isArray(l)&&l.every(x=>Number.isInteger(x)&&x>=0&&x<max);
function validBackMan(s){
 try{return backInts(s.route,backNames.length)&&new Set(s.route).size===s.route.length&&backHas('backLink',s.link)&&backHas('backSpan',s.span)&&backHas('backOrder',s.order)&&backHas('backMotion',s.motion)&&backHas('backPeriod',s.period)&&backHas('backFade',s.fade)&&Number.isFinite(s.depth)&&s.depth>=0&&s.depth<=100}catch{return false}
}
function validBack(o){
 try{
  const a=o.auto;
  return typeof o.on==='boolean'&&typeof o.follow==='boolean'&&typeof o.snd==='boolean'&&Number.isInteger(o.mode)&&o.mode>=0&&o.mode<backDefaults.length&&Array.isArray(o.sets)&&o.sets.length===backDefaults.length&&o.sets.every(s=>Array.isArray(s)&&s.length===backIds.length&&s.every((v,i)=>Number.isFinite(v)&&v>=+$(backIds[i]).min&&v<=+$(backIds[i]).max))&&
   typeof a.seq==='boolean'&&typeof a.mod==='boolean'&&typeof a.dirty==='boolean'&&a.memo.every(x=>typeof x==='boolean')&&validBackMan(a)&&validBackMan(a.man)&&
   backInts(a.pairs,backNames.length)&&a.pairs.length===names.length&&Array.isArray(a.shifts)&&a.shifts.length===names.length&&a.shifts.every(x=>Number.isFinite(x)&&x>=-180&&x<=180)&&Number.isInteger(a.profile)&&a.profile>=-1&&a.profile<backPrograms.length
 }catch{return false}
}
function backConfig(){return JSON.parse(JSON.stringify(back))}
function backStore(){try{localStorage.setItem(BACK,JSON.stringify(back))}catch{}}
function backRestart(){backPhase=backPhrase=0;backDir=1;backBag=[];backOrd={left:[],at:0}}
function applyBack(o){
 if(!validBack(backUpgrade(o)))return false;
 back=JSON.parse(JSON.stringify(o));backPrev=back.mode;backFade=backDur=0;bQEdit=false;backRestart();backStore();backShow();return true
}
try{let o=JSON.parse(localStorage.getItem(BACK));if(o&&validBack(backUpgrade(o))){back=o;backPrev=back.mode}}catch{}

const backPads=backNames.map((n,i)=>{
 const b=document.createElement('button');b.title=i<10?n+' · Shift+'+(i+1)%10:n;b.style.setProperty('--c','#'+backColors[i]);
 b.innerHTML='<i class="bar" style="background:#'+backColors[i]+'"></i><span class="txt"><b>'+n+'</b><span class="num"></span></span><i class="q" hidden></i>';
 b.onclick=()=>{padBack(i);b.blur()};$('backBank').append(b);return b
});
const backKey=i=>i<10?'⇧'+(i+1)%10:'click';
// A pad either picks the background or, while the queue is being edited, adds it to the queue and takes it out.
function padBack(i){
 const a=back.auto;
 if(bQEdit){a.route=a.route.includes(i)?a.route.filter(x=>x!==i):[...a.route,i];backTouch();backRestart();backStore();backShow();return}
 back.on=true;backSelect(i);swapPane('treePane','backPane')
}
const backProgramKeys=[button('backPrograms','No program',()=>backLeave()),...backPrograms.map((p,i)=>button('backPrograms',p[0],()=>back.auto.profile===i?backLeave():backPreset(i)))];
// One row a tree scene: its background and how far that background's colour is turned while the pair is on screen.
const backPairKeys=names.map((n,i)=>{
 const l=document.createElement('div'),t=document.createElement('span'),s=document.createElement('select'),h=document.createElement('input');
 t.textContent=two(i+1)+' '+n;s.setAttribute('aria-label','Background for scene '+n);s.append(...backNames.map(x=>new Option(x)));
 s.onchange=()=>{back.auto.pairs[i]=s.selectedIndex;backTouch();backStore();if(i===scene)backFollowScene(i);backShow();s.blur()};
 h.type='number';h.min=-180;h.max=180;h.step=5;h.title='Colour shift of the background in this pair, from −180° to 180°';h.setAttribute('aria-label','Background colour shift for scene '+n+', degrees');
 h.onchange=()=>{back.auto.shifts[i]=Math.max(-180,Math.min(180,Math.round(+h.value||0)));backTouch();backStore();backShow();h.blur()};
 l.append(t,s,h);$('backPairs').append(l);return [s,h]
});
$('backPairsReset').onclick=()=>{const a=back.auto;a.pairs=backPairs0.slice();a.shifts=backShifts0.slice();backTouch();backFollowScene(scene);backStore();backShow();$('backPairsReset').blur()};
const backTouch=()=>{if(back.auto.profile>=0)back.auto.dirty=true};
const backUsesQueue=()=>back.auto.link==='queue'&&back.auto.order!=='all';

function backShow(){
 const a=back.auto,any=a.seq||a.mod,own=a.link==='queue';
 backIds.forEach((id,i)=>{$(id).value=back.sets[back.mode][i];$(id+'O').textContent=$(id).value+(backUnits[id]||'%');$(id).dataset.def=backDefaults[back.mode][i]});
 backPads.forEach((b,i)=>{b.classList.toggle('active',i===back.mode);b.setAttribute('aria-pressed',i===back.mode)});
 $('backBank').classList.toggle('off',!back.on);$('backBank').classList.toggle('picking',bQEdit);
 sw('backOn',back.on);sw('backFollow',back.follow);sw('bSnd',back.snd);sw('backArm',any);sw('bSeq',a.seq);sw('bMod',a.mod);
 $('backNow').classList.toggle('off',!back.on);$('backNum').textContent=two(back.mode+1);$('backNowName').textContent=backNames[back.mode];$('backBar').style.background='#'+backColors[back.mode];
 $('deckBackName').textContent=backNames[back.mode];
 active('bSeqPill',a.seq);$('bSeqPill').textContent='Change · '+(a.seq?(own?'every '+a.span:'with the tree'):'manual');$('bSeqPill').setAttribute('aria-pressed',a.seq);
 for(const [id,key] of [['backLink','link'],['backSpan','span'],['backOrder','order'],['backMotion','motion'],['backPeriod','period'],['backFade','fade']])$(id).value=String(a[key]);
 active('bModPill',a.mod);$('bModPill').textContent='Motion · '+(a.mod?optText('backMotion'):'off');$('bModPill').setAttribute('aria-pressed',a.mod);
 backProgramKeys.forEach((b,i)=>{b.classList.toggle('active',a.profile===i-1);b.setAttribute('aria-pressed',a.profile===i-1)});
 $('bProgState').textContent=!any?'off':a.profile<0?'no program':backPrograms[a.profile][0]+(a.dirty?' · edited':'');
 $('backExplain').textContent=any&&!back.on?'The background layer is off. Turn it on with the “On · G” switch above the backgrounds.':a.profile>=0?backPrograms[a.profile][9]:'Your own queue and settings. By default, every background in order.';
 $('bSeqSum').textContent=a.seq?(own?'every '+dol(a.span)+' · '+optText('backOrder').toLowerCase()+(backUsesQueue()?', '+a.route.length+(a.route.length===1?' background':' backgrounds'):''):'with the tree scene, by pairs'):'manual: pads and keys';
 $('bModSum').textContent=a.mod?optText('backMotion')+' · cycle '+a.period+' · depth '+a.depth+'%':'off: the sliders stay put';
 $('bWave').setAttribute('d',wavePath(a.motion,a.depth));$('bWave').setAttribute('stroke',a.mod?'#bdff57':'#a9b5b9');
 $('backDepth').value=a.depth;$('backDepthO').textContent=a.depth+'%';
 $('backSpanRow').hidden=$('backOrderRow').hidden=!own;$('backPairsBox').hidden=own;
 $('bQRow').hidden=!(backUsesQueue()||bQEdit);$('bQBanner').hidden=!bQEdit;
 active('bQEdit',bQEdit);$('bQEdit').textContent=bQEdit?'Done':'Edit on pads';$('bQEdit').setAttribute('aria-pressed',bQEdit);
 $('backSetStatus').textContent=a.route.length?a.route.map(i=>backNames[i]).join(' → '):'The queue is empty';
 const showQ=bQEdit||(a.seq&&back.on&&backUsesQueue());
 backPads.forEach((b,i)=>{const q=b.querySelector('.q'),n=a.route.indexOf(i);q.hidden=!showQ||n<0;q.textContent=n+1});
 backPairKeys.forEach(([s,h],i)=>{s.selectedIndex=a.pairs[i];h.value=a.shifts[i]});
 backShown='';syncChips()
}
function backSelect(i){
 i=(i+backNames.length)%backNames.length;
 if(i!==back.mode){
  // Same care as for the scene clock: the shader's 32-bit numbers turn coarse after hours. A background coming on starts with its clock and its flight brought back to small values; the one being left keeps its own clock (backOldOff) until it has faded.
  const seen=backFade>0&&i===backPrev;
  if(seen&&backOldOff){backBase-=backOldOff;backOldOff=-backOldOff}
  else{backOldOff=0;if(backTime-backBase>=1024){const nb=backBase+Math.floor((backTime-backBase)/1024)*1024;backOldOff=nb-backBase;backBase=nb}}
  if(!seen)backFlown[i]%=1024;
  backPrev=back.mode;back.mode=i;backFade=backDur=back.on&&backLevel>0?+back.auto.fade:0
 }
 backPhrase=0;backStore();backShow()
}
// Called on every tree scene change: in “With the tree” the background follows the pair table.
// The colour shift of the pair on screen: only while the background follows the tree and shows that scene's own background.
const backPairShift=()=>{const a=back.auto;return a.seq&&back.on&&a.link==='scene'&&a.pairs[scene]===back.mode?a.shifts[scene]:0};
function backFollowScene(i){const a=back.auto;if(a.seq&&a.link==='scene'&&a.pairs[i]!==back.mode)backSelect(a.pairs[i])}
const backGrab=()=>{const a=back.auto;return {route:a.route.slice(),order:a.order,link:a.link,span:a.span,motion:a.motion,period:a.period,fade:a.fade,depth:a.depth}};
function backPreset(i){
 const [,motion,period,depth,link,span,fade,list,order]=backPrograms[i],a=back.auto;
 if(a.profile<0)a.man=backGrab();
 Object.assign(a,{seq:true,mod:true,profile:i,dirty:false,motion,period,depth,link,span,fade,order});if(list.length)a.route=list.map(x=>x-1);
 bQEdit=false;back.on=true;backRestart();
 if(link==='scene')backSelect(a.pairs[scene]);else backSelect(a.route[0])
}
// Leaving a program does not stop automation: the queue and settings chosen by hand come back, the lanes stay as they are.
function backLeave(){
 const a=back.auto;if(a.profile<0)return;
 Object.assign(a,{profile:-1,dirty:false},JSON.parse(JSON.stringify(a.man)));
 bQEdit=false;backRestart();backFollowScene(scene);backStore();backShow()
}
// The next background in the queue. A peek (commit false) changes nothing the listener can see.
function backNext(commit){
 const a=back.auto,q=a.order==='all'?backAll:a.route,cur=back.mode;
 if(!q.length)return cur;
 if(q.length===1)return q[0];
 const i=q.indexOf(cur);
 if(smartOrders.includes(a.order))return orderPick(a.order,q,cur,backHues,backOrd,commit);
 if(a.order==='random'){
  backBag=backBag.filter(x=>x!==cur&&q.includes(x));
  if(!backBag.length){
   backBag=q.filter(x=>x!==cur);
   for(let j=backBag.length-1;j>0;j--){const k=Math.floor(Math.random()*(j+1));[backBag[j],backBag[k]]=[backBag[k],backBag[j]]}
  }
  return commit?backBag.pop():backBag.at(-1)
 }
 if(a.order==='bounce'&&i>=0){let d=backDir;if(i===0)d=1;if(i===q.length-1)d=-1;if(commit)backDir=d;return q[i+d]}
 return q[(i+1)%q.length]
}
// How strongly the background answers sound and the beat: this background's “Strength”, or nothing while the switch is off.
const backReactNow=()=>back.snd?back.sets[back.mode][4]/100:0;
// What the shader gets this frame: the current preset's values, blended towards the previous one while a fade runs.
function backLive(){
 const t=backDur?backFade/backDur:0,w=t*t*(3-2*t),now=back.sets[back.mode],old=back.sets[backPrev],L=i=>now[i]+(old[i]-now[i])*w;
 const a=now[6]/360+backTurn[back.mode],b=old[6]/360+backTurn[backPrev],arc=((b-a+.5)%1+1)%1-.5;
 return {w,prev:w>0?backPrev+1:0,gain:L(0)/100*backModGain,speed:L(1)/100*backRate,hue:(L(2)+backModHue+backPairHue)/360,scale:L(3)/100,react:back.snd?L(4)/100:0,gap:L(5),angle:a+arc*w}
}
const backFlight=()=>[backFlown[back.mode],backFlown[backPrev],+(back.sets[back.mode][8]>0),+(back.sets[backPrev][8]>0)];
function backAdvance(db,dt){
 const a=back.auto,live=!editing&&!white;
 backFade=Math.max(0,backFade-db);
 if(live){backPhase+=db;backPhrase+=db}
 if(live&&a.seq&&back.on&&a.link==='queue'&&backPhrase>=a.span){const rem=backPhrase%a.span;backSelect(backNext(true));backPhrase=rem}
 const p=backPhase/a.period,depth=a.mod?a.depth/100:0,s=1-Math.exp(-dt*15),k=backReactNow();
 const [r,g,h]=pattern(a.motion,p%1,p);
 // A motion shape only leans on the background's pace: half as far as on the tree's, never backwards, and eased over about a third of a second, so a pattern in flight does not lurch or run in reverse.
 // Sound works apart from automation: bass nudges the pace, mids turn the hue; brightness follows the bass in the shader.
 const pace=Math.max(.3,Math.min(2,1+(r-1)*depth*.5))*(1+.25*levels[0]*k);
 backRate+=(pace-backRate)*(1-Math.exp(-dt*3));backModGain+=(1+(g-1)*depth-backModGain)*s;backModHue+=(h*depth+50*levels[1]*k-backModHue)*s;
 // The pair's colour shift comes in over the beats of the fade, the short way round the colour circle; with no fade it is there at once.
 const turn=((backPairShift()-backPairHue)%360+540)%360-180,fd=+a.fade;
 backPairHue=((backPairHue+turn*(fd>0?1-Math.exp(-db*3/fd):1))%360+540)%360-180;
 backTime+=dt*backLive().speed;
 // “Flight”: how far each background on screen has flown towards the viewer, at its own speed and flight sliders.
 for(const i of new Set([back.mode,backPrev]))backFlown[i]+=dt*back.sets[i][1]/100*back.sets[i][8]/100*backRate;
 // Each preset keeps its own spin angle, in turns; a spin of zero stands it upright again.
 for(const i of new Set([back.mode,backPrev])){const spin=back.sets[i][7];backTurn[i]=spin?((backTurn[i]+dt*spin/100*.05*backRate)%1+1)%1:0}
}
function backShowNext(){
 const a=back.auto,live=a.seq&&back.on&&!editing&&!white,own=a.link==='queue',q=a.order==='all'?backAll:a.route;
 // -1 is a random one, -2 none.
 let nx=-2,left=0;
 if(live&&own&&q.length){nx=backNext(false)??-1;left=Math.max(1,Math.ceil(a.span-backPhrase%a.span))}
 else if(live&&!own){const t=treeNext();nx=t>=0?a.pairs[t]:-2}
 const key=[back.on,back.mode,nx,left,a.seq,a.link,q.length].join();if(key===backShown)return;backShown=key;
 backPads.forEach((b,i)=>{const nextUp=i===nx&&i!==back.mode;b.classList.toggle('next',nextUp);b.querySelector('.num').textContent=nextUp?'next':backKey(i)});
 $('backNext').textContent=!back.on?'Layer off · G':!a.seq?'You change the background':!own?(nx>=0?'next: '+backNames[nx]+' · with the scene':'Changes with the tree scene'):!q.length?'The queue is empty: add backgrounds':(nx<0?'next: random':'next: '+backNames[nx])+' · in '+left+' '+beatsWord(left)
}

backIds.forEach((id,i)=>{
 const s=$(id);
 s.oninput=()=>{back.sets[back.mode][i]=num(id);$(id+'O').textContent=s.value+(backUnits[id]||'%')};
 s.onchange=()=>{backStore();s.blur()}
});
$('backDepth').oninput=()=>{back.auto.depth=num('backDepth');backTouch();backShow()};
$('backDepth').onchange=()=>{backStore();$('backDepth').blur()};
$('backDepth').dataset.def=60;
for(const id of [...backIds,'backDepth']){
 const s=$(id);s.title='Double-click to reset';
 s.ondblclick=()=>{s.value=s.dataset.def??s.defaultValue;s.oninput();s.onchange()}
}
for(const [id,key,numeric] of [['backLink','link'],['backSpan','span',1],['backOrder','order'],['backMotion','motion'],['backPeriod','period',1],['backFade','fade',1]]){
 $(id).onchange=()=>{
  const a=back.auto;a[key]=numeric?+$(id).value:$(id).value;if(key!=='fade')backTouch();
  if(key==='motion'||key==='period')backPhase=0;else if(key!=='fade'){backPhrase=0;backDir=1;backBag=[];backOrd={left:[],at:0}}
  if(a.link==='scene')backFollowScene(scene);
  backStore();backShow();$(id).blur()
 }
}
function backLanes(seq,mod){
 const a=back.auto;
 if(seq!==a.seq){a.seq=seq;backPhrase=0;backDir=1;backBag=[];backOrd={left:[],at:0};if(seq)backFollowScene(scene)}
 if(mod!==a.mod){a.mod=mod;backPhase=0}
 backStore();backShow()
}
$('bSeq').onclick=$('bSeqPill').onclick=e=>{backLanes(!back.auto.seq,back.auto.mod);e.currentTarget.blur()};
$('bMod').onclick=$('bModPill').onclick=e=>{backLanes(back.auto.seq,!back.auto.mod);e.currentTarget.blur()};
// “Auto ⇧A”: both lanes off, and back to what was on before.
$('backArm').onclick=()=>{
 const a=back.auto;
 if(a.seq||a.mod){a.memo=[a.seq,a.mod];bQEdit=false;backLanes(false,false)}else backLanes(a.memo[0],a.memo[1]);
 $('backArm').blur()
};
$('bSnd').onclick=()=>{back.snd=!back.snd;backStore();backShow();$('bSnd').blur()};
$('backOn').onclick=()=>{back.on=!back.on;backStore();backShow();$('backOn').blur()};
$('backPrev').onclick=()=>{backSelect(back.mode-1);$('backPrev').blur()};$('backFwd').onclick=()=>{backSelect(back.mode+1);$('backFwd').blur()};
$('backFollow').onclick=()=>{back.follow=!back.follow;backStore();backShow();$('backFollow').blur()};
$('backReset').onclick=()=>{back.sets[back.mode]=backDefaults[back.mode].slice();backStore();backShow();$('backReset').blur()};
$('backClear').onclick=()=>{back.auto.route=[];backTouch();backRestart();backStore();backShow()};
$('backAllSet').onclick=()=>{back.auto.route=backAll.slice();backTouch();backRestart();backStore();backShow()};
$('bQEdit').onclick=()=>{editQueue('back',!bQEdit);$('bQEdit').blur()};$('bQDone').onclick=()=>editQueue('back',false);
$('bSetup').onclick=()=>{showPane('backPane',true);openLane('bSeq',true);$('bSetup').blur()};
backShow();
