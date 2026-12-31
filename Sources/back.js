// Background layer, run like the tree: a strip of pads, per-background sliders, and automation in two lanes, “Change” (seq) and “Motion” (mod).
const backColors='9a4dff 4d66ff 2fc9b8 ffa028 ff3d7a 51ffc1 6f7dff a8cfff 3dffa0 ff8a1e a8b8ff ff6f9c 14cfc0 8e3df0 ff5a35 e6e6ea dcf52a'.split(' ');
const backUnits={backHue:'°',backGap:' px',backRot:'°'};
const backHues=backColors.map(hueOf);
let back={on:false,mode:0,follow:false,snd:true,sets:backDefaults.map(s=>s.slice()),auto:backAuto0()};
// Which item of its queue the background is, as `item` for the tree, and how long that lasts.
let backItem=0;const backSpan=()=>{const a=back.auto;return a.order!=='all'&&a.route.includes(backItem)&&a.own?.[backItem]?.len||a.span};
let backLevel=0,backTime=0,backPrev=0,backFade=0,backDur=0,backPhrase=0,backPhase=0,backRate=1,backModGain=1,backModHue=0,backModTurn=0,backPace=1,backDir=1,backBag=[],backTurn=backAll.map(()=>0),backFlown=backAll.map(()=>0),backShown='',backBase=0,backOldOff=0,backOrd={left:[],at:0},backPairHue=0;
function backConfig(){return JSON.parse(JSON.stringify(back))}
function backRestart(){backPhase=backPhrase=0;backDir=1;backBag=[];backOrd={left:[],at:0}}
function applyBack(o){
 if(!validBack(backUpgrade(o)))return false;
 back=JSON.parse(JSON.stringify(o));backItem=itemFor(back.auto.route,-1,back.mode);backPrev=back.mode;backFade=backDur=0;backRestart();backShow();return true
}

const backPads=backNames.map((n,i)=>{
 const b=document.createElement('button');b.title=i<10?n+' · Shift+'+(i+1)%10:n;b.style.setProperty('--c','#'+backColors[i]);
 b.innerHTML=padInside(n,backColors[i],i<10?'⇧'+(i+1)%10:'');
 b.onclick=e=>{if(e.altKey)setCue('back',i);else padBack(i);b.blur()};$('backBank').append(b);return b
});
// The last pad: no background. It only turns the layer off, so what it plays next stays.
const backNone=document.createElement('button');backNone.id='backNone';backNone.title='No background · G';backNone.innerHTML='<span class="marks"><em class="cue">OFF</em></span><b>None</b>';
backNone.onclick=e=>{if(back.on&&!e.altKey)$('backOn').click();backNone.blur()};$('backBank').append(backNone);
function padBack(i){cueBack(i);swapPane('treePane','backPane')}
// A background chosen by hand; the layer comes on with it.
function cueBack(i){byHand('back',()=>{back.on=true;backSelect(i)})}
// The layer stays off when it is.
function stepBack(d){byHand('back',()=>backSelect(back.mode+d))}
const backTouch=()=>{if(back.auto.profile>=0)back.auto.dirty=true};
const backUsesQueue=()=>back.auto.link==='queue'&&back.auto.order!=='all';

function backShow(){
 if(back.on&&cue.back===back.mode)cue.back=-1;
 const a=back.auto,any=a.seq||a.mod,own=a.link==='queue';
 backIds.forEach((id,i)=>{$(id).value=back.sets[back.mode][i];$(id+'O').textContent=$(id).value+(backUnits[id]||'%');$(id).dataset.def=backDefaults[back.mode][i]});
 backPads.forEach((b,i)=>{b.classList.toggle('active',i===back.mode);b.setAttribute('aria-pressed',i===back.mode)});
 $('backBank').classList.toggle('off',!back.on);backNone.classList.toggle('active',!back.on);backNone.setAttribute('aria-pressed',!back.on);backNone.querySelector('.cue').hidden=back.on;
 sw('backOn',back.on);sw('backFollow',back.follow);sw('backInside',!!back.inside);sw('backInsideBar',!!back.inside);sw('bSnd',back.snd);sw('backArm',any);sw('bMod',a.mod);
 $('backNow').classList.toggle('off',!back.on);$('backNum').textContent=(back.on?'LIVE · ':'OFF · ')+two(back.mode+1);$('backNowName').textContent=backNames[back.mode];$('backBar').style.background=$('bNextFill').style.background='#'+backColors[back.mode];
 $('deckBackName').textContent=backNames[back.mode];
 sw('bSeqPill',a.seq);$('bSeqSum').textContent=!a.seq?'Off: you change it':!own?'With the tree':dol(backSpan())+' · '+(backUsesQueue()?'Queue':'All');
 for(const [id,key] of [['backMotion','motion'],['backPeriod','period'],['backFade','fade']])$(id).value=String(a[key]);
 sw('bModPill',a.mod);$('bModSay').textContent=a.mod?optText('backMotion')+' · '+a.period:'Off';
 $('bModSum').textContent=!a.mod?'off: the sliders stay put':a.profile<0?'moves speed, brightness, hue':backPrograms[a.profile][0]+(a.dirty?' · edited':'');
 $('bWave').setAttribute('d',wavePath(a.motion,a.depth));$('bWave').setAttribute('stroke',a.mod?'#bdff57':'#a9b5b9');
 $('backDepth').value=a.depth;$('backDepthO').textContent=a.depth+'%';
 padQueue(backPads,backUsesQueue()?a.route:null);
 backShown='';syncChips()
}
function backSelect(i,id){
 i=(i+backNames.length)%backNames.length;backItem=id??(i===back.mode&&sceneOf(backItem)===i?backItem:itemFor(back.auto.route,backItem,i));
 if(i!==back.mode){
  // Same care as for the scene clock: the shader's 32-bit numbers turn coarse after hours. A background coming on starts with its clock and its flight brought back to small values; the one being left keeps its own clock (backOldOff) until it has faded.
  const seen=backFade>0&&i===backPrev;
  if(seen&&backOldOff){backBase-=backOldOff;backOldOff=-backOldOff}
  else{backOldOff=0;if(backTime-backBase>=1024){const nb=backBase+Math.floor((backTime-backBase)/1024)*1024;backOldOff=nb-backBase;backBase=nb}}
  if(!seen)backFlown[i]%=1024;
  backPrev=back.mode;back.mode=i;backFade=backDur=back.on&&backLevel>0?+back.auto.fade:0
 }
 backPhrase=0;backShow()
}
// Called on every tree scene change: in “With the tree” the background follows the pair table.
// The colour shift of the pair on screen: only while the background follows the tree and shows that scene's own background.
const backPairShift=()=>{const a=back.auto;return a.seq&&back.on&&a.link==='scene'&&pairNow().back===back.mode?pairNow().shift:0};
// A cue takes the place of the pair, once; a background that is held stays.
function backFollowScene(){const a=back.auto,k=turning&&back.on&&cue.back>=0?cue.back:pairNow().back;if(a.seq&&a.link==='scene'&&!onHold.back&&k!==back.mode)backSelect(k)}
const backGrab=()=>{const a=back.auto;return {route:a.route.slice(),...(a.own?{own:copy(a.own)}:{}),order:a.order,link:a.link,span:a.span,motion:a.motion,period:a.period,fade:a.fade,depth:a.depth}};
// The next background in the queue. A peek (commit false) changes nothing the listener can see; p is a queue that waits, which starts afresh.
function backNext(commit,p){
 const a=p||back.auto,q=a.order==='all'?backAll:a.route,cur=q.includes(backItem)&&sceneOf(backItem)===back.mode?backItem:itemFor(q,-1,back.mode);
 if(!q.length)return cur;
 if(q.length===1)return q[0];
 const i=q.indexOf(cur);
 if(smartOrders.includes(a.order))return orderPick(a.order,q,cur,backHues,p?{left:[],at:0}:backOrd,commit);
 if(a.order==='random'){
  if(p)return;
  backBag=backBag.filter(x=>x!==cur&&q.includes(x));
  if(!backBag.length){
   backBag=q.filter(x=>x!==cur);
   for(let j=backBag.length-1;j>0;j--){const k=Math.floor(Math.random()*(j+1));[backBag[j],backBag[k]]=[backBag[k],backBag[j]]}
  }
  return commit?backBag.pop():backBag.at(-1)
 }
 if(a.order==='bounce'&&i>=0){let d=p?1:backDir;if(i===0)d=1;if(i===q.length-1)d=-1;if(commit)backDir=d;return q[i+d]}
 return q[(i+1)%q.length]
}
// How strongly the background answers sound and the beat: this background's “Strength”, or nothing while the switch is off.
const backReactNow=()=>back.snd?back.sets[back.mode][4]/100:0;
// What the shader gets this frame: the current preset's values, blended towards the previous one while a fade runs.
function backLive(){
 const t=backDur?backFade/backDur:0,w=t*t*(3-2*t),now=back.sets[back.mode],old=back.sets[backPrev],L=i=>now[i]+(old[i]-now[i])*w;
 const a=now[6]/360+backTurn[back.mode],b=old[6]/360+backTurn[backPrev],arc=((b-a+.5)%1+1)%1-.5;
 return {w,prev:w>0?backPrev+1:0,gain:L(0)/100*backModGain*stageNow.back.gain,speed:L(1)/100*backRate*stageNow.back.speed,hue:(L(2)+backModHue+backPairHue)/360,scale:L(3)/100*stageNow.back.scale,react:back.snd?L(4)/100:0,gap:L(5),angle:a+arc*w}
}
const backFlight=()=>[backFlown[back.mode],backFlown[backPrev],+(back.sets[back.mode][8]>0),+(back.sets[backPrev][8]>0)];
// A motion shape only leans on the background's pace: half as far as on the tree's and never backwards.
const leanBack=([r,g,h],d)=>[Math.max(.3,Math.min(2,1+(r-1)*d*.5)),1+(g-1)*d,h*d];
function backAdvance(db,dt){
 const a=back.auto,live=!autoWaits();
 backFade=Math.max(0,backFade-db);
 if(live){backPhase+=db;backPhrase+=db}
 if(live&&a.seq&&back.on&&a.link==='queue'&&!onHold.back&&backPhrase>=backSpan()){const rem=backPhrase%backSpan();seqBoundary('back');if(cue.back>=0)playBackCue();else if(a.seq&&a.link==='queue')backGoOn(backNext(true));else backFollowScene();backPhrase=rem}
 const p=backPhase/a.period,depth=a.mod?a.depth/100:0,s=1-Math.exp(-dt*15),k=backReactNow();
 const [r,g,h]=leanBack(pattern(a.motion,p%1,p),depth);
 // The pace is eased over about a third of a second, so a pattern in flight does not lurch.
 // Sound works apart from automation: bass nudges the pace, mids turn the hue; brightness follows the bass in the shader.
 // backPace and backModTurn are the pace and the hue without the sound, for the dots on the bars.
 const e=1-Math.exp(-dt*3);
 backRate+=(r*(1+.25*levels[0]*k)-backRate)*e;backPace+=(r-backPace)*e;backModGain+=(g-backModGain)*s;backModHue+=(h+50*levels[1]*k-backModHue)*s;backModTurn+=(h-backModTurn)*s;
 // The pair's colour shift comes in over the beats of the fade, the short way round the colour circle; with no fade it is there at once.
 const turn=((backPairShift()-backPairHue)%360+540)%360-180,fd=+a.fade;
 backPairHue=((backPairHue+turn*(fd>0?1-Math.exp(-db*3/fd):1))%360+540)%360-180;
 backTime+=dt*backLive().speed;
 // “Flight”: how far each background on screen has flown towards the viewer, at its own speed and flight sliders.
 for(const i of new Set([back.mode,backPrev]))backFlown[i]+=dt*back.sets[i][1]/100*back.sets[i][8]/100*backRate*stageNow.back.speed;
 // Each preset keeps its own spin angle, in turns; a spin of zero stands it upright again.
 for(const i of new Set([back.mode,backPrev])){const spin=back.sets[i][7];backTurn[i]=spin?((backTurn[i]+dt*spin/100*.05*backRate)%1+1)%1:0}
}
// The background after the next change, -1 for a random one, and the turn of its colour: when the tree goes to scene t, or without t at the background's own change. go: “Go” asks, which ends a hold. A queue that waits for that change comes in with it.
function backComes(t,go){
 const a=back.auto,own=t===undefined,p=own||go||backWithTree()?seq.back.pend:null,{link,pairs,shifts}=p||{...a,link:a.seq?a.link:'manual'},i=own?item:t,{back:pair,shift:turn}=pairOf(i,t===undefined?{[item]:itemOwn()}:(o=>o.order==='all'?{}:o.own)(seq.tree.pend||{order:vals.order,own:treeOwn}),pairs,shifts);
 if(!own&&onHold.back&&!go)return {back:back.mode,shift:0};
 if(cue.back>=0&&back.on&&(own||p||link==='scene'))return {back:cue.back,shift:link==='scene'&&pair===cue.back?turn:0};
 if(link==='scene')return {back:pair,shift:turn};
 return {back:link==='queue'&&(own||p)?sceneOf(backNext(false,p)??-1):back.mode,shift:0}
}
function backShowNext(){
 const a=back.auto,live=a.seq&&back.on&&!holding()&&!onHold.back,own=a.link==='queue',c=cue.back>=0,q=a.order==='all'?backAll:a.route;
 // -1 is a random one, -2 none.
 let nx=-2,left=0;
 if(live&&own&&(q.length||seq.back.pend||c)){nx=backComes().back;left=Math.max(1,Math.ceil(backSpan()-backPhrase%backSpan()))}
 else nx=goPeek('back');
 const key=[c,onHold.back,onHold.tree,back.on,back.mode,nx,left,a.seq,a.link,q.length,paused,holding(),tSeq].join();if(key===backShown)return;backShown=key;
 const waits=(a.seq||c)&&holding(),empty=nx===-2&&(own||!a.seq)&&!q.length;
 $('backNow').classList.toggle('cued',c);$('uncueBack').hidden=!c;$('goBack').disabled=goPeek('back')<-1;
 padCue(backPads,back.on?back.mode:-1,nx,cue.back);
 $('backNext').textContent=holding()||empty||!back.on&&!c?'NEXT':!live?onHold.back?'HELD · GO':c?'CUED · GO':'NEXT · GO':own?(paused?'PAUSED · ':c?'CUED · ':'NEXT · ')+dol(left).toUpperCase():(c?'CUED':'NEXT')+' · WITH THE TREE';
 $('backNextName').textContent=c&&!waits?backNames[cue.back]:!back.on?'Layer is off':empty?'Queue is empty':holding()?'Waits for Program':nx>=0?backNames[nx]:own||!a.seq?'Random':tSeq?'With the scene':'With your scene';
}

backIds.forEach((id,i)=>{
 const s=$(id);
 s.oninput=()=>{back.sets[back.mode][i]=num(id);$(id+'O').textContent=s.value+(backUnits[id]||'%')};
 s.onchange=()=>{s.blur()}
});
$('backDepth').oninput=()=>{back.auto.depth=num('backDepth');backTouch();backShow()};
$('backDepth').onchange=()=>{$('backDepth').blur()};
$('backDepth').dataset.def=60;
for(const id of [...backIds,'backDepth']){
 const s=$(id);s.title='Double-click to reset';
 s.ondblclick=()=>{s.value=s.dataset.def??s.defaultValue;s.oninput();s.onchange()}
}
for(const [id,key,numeric] of [['backMotion','motion'],['backPeriod','period',1],['backFade','fade',1]]){
 $(id).onchange=()=>{
  const a=back.auto;a[key]=numeric?+$(id).value:$(id).value;if(key!=='fade')backTouch();
  if(key!=='fade')backPhase=0;
  backShow();$(id).blur()
 }
}
function backLanes(seq,mod){
 const a=back.auto;
 if(seq!==a.seq){onHold.back=false;a.seq=seq;backPhrase=0;backDir=1;backBag=[];backOrd={left:[],at:0};if(seq)backFollowScene()}
 if(mod!==a.mod){a.mod=mod;backPhase=0}
 // The sheet in Sequence shows whether the background changes by itself.
 backShow();seqDraw()
}
$('bSeqPill').onclick=e=>{backLanes(!back.auto.seq,back.auto.mod);e.currentTarget.blur()};
$('bMod').onclick=$('bModPill').onclick=e=>{backLanes(back.auto.seq,!back.auto.mod);e.currentTarget.blur()};
// “Auto ⇧A”: both lanes off, and back to what was on before.
$('backArm').onclick=()=>{
 const a=back.auto;
 if(a.seq||a.mod){a.memo=[a.seq,a.mod];backLanes(false,false)}else backLanes(a.memo[0],a.memo[1]);
 $('backArm').blur()
};
$('bSnd').onclick=()=>{back.snd=!back.snd;backShow();$('bSnd').blur()};
// While the layer was off its count meant nothing: it comes back with the background the deck names, for its whole length.
$('backOn').onclick=()=>{back.on=!back.on;if(back.on)backPhrase=0;backShow();$('backOn').blur()};
$('backPrev').onclick=()=>{stepBack(-1);$('backPrev').blur()};$('backFwd').onclick=()=>{stepBack(1);$('backFwd').blur()};
$('backFollow').onclick=()=>{back.follow=!back.follow;backShow();$('backFollow').blur()};
// On the wood instead of around it. A show without it has no such field.
for(const id of ['backInside','backInsideBar'])$(id).onclick=()=>{if(back.inside)delete back.inside;else back.inside=true;backShow();$(id).blur()};
$('backReset').onclick=()=>{back.sets[back.mode]=backDefaults[back.mode].slice();backShow();$('backReset').blur()};
backShow();
