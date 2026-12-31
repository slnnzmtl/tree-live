// Tree automation: two lanes that work separately, “Change” (tSeq) and “Motion” (tMod). A program fills both; sound reaction is its own switch.
// The ten shapes added to the first six. Each gives one level from 0 to 1; x is the place in the cycle, c the number of the cycle (“Glitch” draws a new line every cycle).
const frac=v=>v-Math.floor(v),noise=i=>frac(Math.sin(i*127.1+3.7)*43758.5453);
const acidLine=[.15,.9,.15,.5,1,.2,.7,.3,.15,1,.5,.15,.8,.2,1,.6],acidSlide=[0,0,1,0,0,1,0,0,0,0,1,0,0,1,0,0];
const shapes={
 pump:x=>1-Math.exp(-5*frac(x*4)),
 drop:x=>Math.exp(-4.5*x),
 gate:x=>+(frac(x*4)<.5),
 heart:x=>Math.min(1,Math.exp(-(((x-.12)/.045)**2))+.72*Math.exp(-(((x-.3)/.045)**2))),
 bounce:x=>Math.abs(Math.sin(5*Math.PI*x))*(1-.85*x),
 ratchet:x=>1-frac(frac(x*4)*2**Math.min(3,Math.floor(x*4))),
 acid:x=>{const i=Math.floor(x*16)%16,a=acidLine[i];return acidSlide[i]?a+(acidLine[(i+1)%16]-a)*frac(x*16):a},
 glitch:(x,c)=>noise(c*16+Math.floor(x*16)%16),
 spiral:x=>.5+.5*Math.sin(Math.PI*2*(1.5*x+3*x*x))*(.3+.7*x),
 triplet:x=>Math.abs(Math.sin(3*Math.PI*x))**.7
};
// What a level does to the picture: speed at 0 and how much it gains by 1, the same for brightness, then the hue swing in degrees and where it starts.
const shapeMix={pump:[.2,1.5,.45,.65,30,-15],drop:[.25,1.9,.5,.7,80,-20],gate:[.1,1.7,.25,.9,40,-20],heart:[.5,1.5,.6,.6,35,0],bounce:[.3,1.7,.55,.6,60,-20],ratchet:[.3,1.6,.55,.6,50,-25],acid:[.15,1.7,.55,.6,120,-60],glitch:[.1,1.8,.5,.65,140,-70],spiral:[.2,1.6,.7,.45,120,-60],triplet:[.35,1.4,.6,.55,45,-20]};
// “Contrast” and “Colour wheel” go by the colour of the pad: its hue in degrees, and how far apart two hues are.
const hueOf=hex=>{const [r,g,b]=[0,2,4].map(i=>parseInt(hex.slice(i,i+2),16)),mx=Math.max(r,g,b),d=mx-Math.min(r,g,b);return d?((mx===r?(g-b)/d:mx===g?(b-r)/d+2:(r-g)/d+4)*60+360)%360:0};
const hueGap=(a,b)=>{const d=Math.abs(a-b)%360;return d>180?360-d:d};
const treeHues=palette.map(hueOf);
// The four orders added to the first four, for a queue q of two or more. st keeps what “Contrast” has not shown yet in this round (left) and what it showed before the current one (was), and the place “Anchor” went to last (at); a peek (commit false) leaves st alone.
function orderPick(order,q,cur,hues,st,commit){
 const i=q.indexOf(cur),n=q.length,hue=x=>hues[sceneOf(x)];
 if(order==='skip')return i<0?q[0]:i+2<n?q[i+2]:q[i%2?0:1];
 if(order==='hue'){const s=q.slice().sort((a,b)=>hue(a)-hue(b)||a-b);return s[(s.indexOf(cur)+1)%n]}
 if(order==='anchor'){
  if(i<0)return q[0];
  if(i>0){if(commit)st.at=i;return q[0]}
  return q[st.at%(n-1)+1]
 }
 let left=st.left.filter(x=>x!==cur&&q.includes(x));if(!left.length)left=q.filter(x=>x!==cur);
 // A new round does not open with the scene that was on just before this one, when there is another to go to.
 const pool=left.length>1?left.filter(x=>x!==st.was):left,pick=pool.reduce((m,x)=>hueGap(hue(x),hue(cur))>hueGap(hue(m),hue(cur))?x:m);
 if(commit){st.left=left.filter(x=>x!==pick);st.was=cur}
 return pick
}
let tSeq=false,tMod=false,tMemo=[true,true],tDirty=false,tMan=manual0(),tSnd=true;
let phase=0,modGain=1,modHue=0,modTurn=0,rate=1,route=allScenes.slice(),treeOwn={},item=0,profile=-1,direction=1,bag=[],ord={left:[],at:0};
function button(parent,text,click){
 const b=document.createElement('button');b.textContent=text;b.onclick=click;$(parent).append(b);return b
}
// “1 beat”, “32 beats”.
/* Function declarations, because live.js uses them before this line runs. */function beatsWord(n){return +n===1?'beat':'beats'}function dol(n){return n+' '+beatsWord(n)}
const optText=id=>$(id).selectedOptions[0]?.textContent||'';
// The small curve on the “Motion” row: one cycle of the chosen shape, taller with more depth.
function wavePath(mode,depth){
 const P=Math.PI*2,f={breath:t=>Math.sin(P*t),tide:t=>Math.sin(P*t+Math.sin(P*t)),reverse:t=>1-4*Math.abs(t-.5),step:t=>Math.floor(t*4)/1.5-1,build:t=>2*t-1,drift:t=>.6*Math.sin(P*t)+.4*Math.sin(P*2.7*t+1)}[mode]||(shapes[mode]?t=>2*shapes[mode](t,0)-1:()=>0);
 const amp=8*(.3+.7*depth/100);let d='';
 for(let i=0;i<=128;i++)d+=(i?'L':'M')+i/2+' '+(10-f(Math.min(i/128,.999))*amp).toFixed(1);
 return d
}
function resetRoute(){
 direction=1;bag=[];ord={left:[],at:0};phrase=0;displayAuto()
}
const usesQueue=()=>vals.order!=='all';
// Which item a scene chosen by hand or cued is: the next one with it after the place the queue is at, or just the scene when it is in no queue.
function itemFor(q,at,s){const from=q.indexOf(at),n=q.length;for(let k=1;k<=n;k++){const id=q[(from+k+n)%n];if(id%100===s)return id}return s}
// What the item that plays has of its own, and how long it lasts.
const itemOwn=()=>usesQueue()&&route.includes(item)&&treeOwn[item]||{},treeSpan=()=>itemOwn().len||num('auto')||64;
// The background of an item and the turn of its colour: its own, or those of its scene.
const pairOf=(id,o,pairs,shifts)=>({back:o?.[id]?.back??pairs[id%100],shift:o?.[id]?.shift??shifts[id%100]});
const pairNow=()=>pairOf(item,{[item]:itemOwn()},back.auto.pairs,back.auto.shifts);
// “Queue view”: the pads of a layer that goes by a queue show their place in it, the others step back.
let queueView=false;
function padQueue(pads,queue){
 pads.forEach((b,i)=>{const q=b.querySelector('.q'),n=queue?queue.findIndex(x=>x%100===i):-1;q.hidden=!queueView||n<0;q.textContent=n+1;b.classList.toggle('outside',queueView&&!!queue&&n<0)})
}
$('queueView').onclick=()=>{queueView=!queueView;sw('queueView',queueView);document.body.classList.toggle('queueView',queueView);displayAuto();backShow();$('queueView').blur()};
// LIVE on the pad that plays, NEXT on the one that comes by itself.
// A cue is amber, also while something keeps it waiting.
function padCue(pads,now,next,cued){pads.forEach((b,i)=>{const c=b.querySelector('.cue'),q=i===cued,up=i===next&&i!==now;b.classList.toggle('next',up&&!q);b.classList.toggle('cued',q);c.hidden=i!==now&&!up&&!q;c.textContent=q?'CUED':i===now?'LIVE':up?'NEXT':''})}
function seqSum(){$('tSeqSum').textContent=tSeq?dol(treeSpan())+' · '+(usesQueue()?'Queue':'All'):'Off: you change it'}
function displayAuto(){
 const any=tSeq||tMod,span=num('auto');
 sw('arm',any);sw('tMod',tMod);sw('tSnd',tSnd);
 sw('tSeqPill',tSeq);seqSum();
 sw('tModPill',tMod);$('tModSay').textContent=tMod?optText('motion')+' · '+num('period'):'Off';
 $('tModSum').textContent=!tMod?'off: the sliders stay put':profile<0?'moves speed, brightness, hue':programs[profile][0]+(tDirty?' · edited':'');
 $('tWave').setAttribute('d',wavePath(vals.motion,num('depth')));$('tWave').setAttribute('stroke',tMod?'#bdff57':'#a9b5b9');
 $('depthO').textContent=num('depth')+'%';
 padQueue(buttons,usesQueue()?route:null);
 shown='';syncChips()
}
function setControl(id,v){const s=$(id);if(s){s.value=String(v);v=s.value}vals[id]=valOf(id,v);if(id==='fade')$('fadeO').textContent=dol(v)}
const ownPart=()=>Object.keys(treeOwn).length?{own:copy(treeOwn)}:{};
const grabManual=()=>({route:route.slice(),...ownPart(),order:vals.order,auto:vals.auto,motion:vals.motion,period:vals.period,punch:vals.punch,depth:num('depth'),fade:num('fade')});
function putSettings(s){for(const k of ['motion','period','depth','auto','fade','punch','order'])setControl(k,s[k]);route=s.route.slice();treeOwn=copy(s.own||{})}
const touch=()=>{if(profile>=0)tDirty=true};
function setLanes(seq,mod){
 if(seq!==tSeq){onHold.tree=false;tSeq=seq;phrase=0;direction=1;bag=[];ord={left:[],at:0}}
 if(mod!==tMod){tMod=mod;phase=0}
 displayAuto()
}
$('tSeqPill').onclick=e=>{setLanes(!tSeq,tMod);e.currentTarget.blur()};
$('tMod').onclick=$('tModPill').onclick=e=>{setLanes(tSeq,!tMod);e.currentTarget.blur()};
// “Auto A”: both lanes off, and back to what was on before.
$('arm').onclick=()=>{
 if(tSeq||tMod){tMemo=[tSeq,tMod];setLanes(false,false)}else setLanes(tMemo[0],tMemo[1]);
 $('arm').blur()
};
$('tSnd').onclick=()=>{tSnd=!tSnd;displayAuto();$('tSnd').blur()};
// “Manual / Motion / Auto” in the time strip: one switch for the lanes of both layers. Any other mix of them is “Custom”. It never turns the background layer on or off, and a layer that is off has no say in what the switch shows.
const runModes={manual:[false,false],motion:[false,true],auto:[true,true]};
let runShown='';
function setRun(k){
 const [seq,mod]=runModes[k],a=back.auto;
 // “A” brings back what ran before.
 if(k==='manual'){if(tSeq||tMod)tMemo=[tSeq,tMod];if(a.seq||a.mod)a.memo=[a.seq,a.mod]}
 letGo('tree');letGo('back');setLanes(seq,mod);backLanes(seq,mod);palmRun(k==='auto');showRun()
}
function showRun(){
 const a=back.auto,now=Object.keys(runModes).find(k=>{const [seq,mod]=runModes[k];return seq===tSeq&&mod===tMod&&(!back.on||seq===a.seq&&mod===a.mod)&&(!palmsUp()||(k==='auto')===palmsRun())})||'custom';
 if(now===runShown)return;runShown=now;
 for(const k in runModes){const b=$('run-'+k);active(b.id,k===now);b.setAttribute('aria-pressed',k===now)}
 $('runSay').textContent=now==='custom'?'CUSTOM':'RUN';$('runSay').classList.toggle('custom',now==='custom');$('runSay').title=now==='custom'?'The layers run differently: see “Change” and “Motion” on the decks':''
}
for(const k in runModes)$('run-'+k).onclick=()=>{$('run-'+k).blur();setRun(k)};
// “After a click”: what the counts do when a scene or a background is chosen by hand. Remembered on this computer, not in the project.
let afterClick='again';
try{const k=localStorage.getItem('treelive2.afterClick');if(['keep','hold'].includes(k))afterClick=k}catch{}
$('afterClick').value=afterClick;
$('afterClick').onchange=()=>{afterClick=$('afterClick').value;if(afterClick!=='hold'){letGo('tree');letGo('back')}try{localStorage.setItem('treelive2.afterClick',afterClick)}catch{}};
// A choice by hand. A queue that waits for the next change goes on waiting. The count of a layer that was off means nothing, so that one starts again.
function byHand(l,run){
 const at=phrase,backAt=back.on?backPhrase:0;onHold[l]=false;run();
 // Only what would change by itself has to be held.
 if(afterClick==='hold')onHold[l]=l==='tree'?tSeq:back.on&&back.auto.seq;
 // A block that is shorter than what has passed goes on from where that falls in it.
 if(afterClick==='keep'){phrase=at%treeSpan();backPhrase=backAt%backSpan()}
}
// A pad picks the scene.
function padTree(i){cueTree(i);swapPane('backPane','treePane')}
// A scene chosen by hand.
function cueTree(i){byHand('tree',()=>select(i))}
$('depth').oninput=()=>{touch();displayAuto()};
for(const id of ['motion','period'])$(id).onchange=()=>{touch();phase=0;displayAuto();$(id).blur()};
$('punch').onchange=()=>{displayAuto();$('punch').blur()};
// A new round of “Shuffle”.
function fillBag(){
 bag=route.filter(x=>x!==item);
 for(let j=bag.length-1;j>0;j--){let k=Math.floor(Math.random()*(j+1));[bag[j],bag[k]]=[bag[k],bag[j]]}
}
function nextScene(){
 const order=vals.order,q=order==='all'?allScenes:route;
 if(!q.length)return item;
 if(q.length===1)return q[0];
 // “In order” knows only scenes, not the blocks of a queue.
 const i=q.indexOf(order==='all'?sceneOf(item):item);
 if(smartOrders.includes(order))return orderPick(order,q,item,treeHues,ord,true);
 if(order==='random'){
  if(!bag.length)fillBag();
  if(bag.at(-1)===item)bag.pop();return bag.pop()??q[(i+1)%q.length]
 }
 if(order==='bounce'&&i>=0){
  if(i===0)direction=1;if(i===q.length-1)direction=-1;
  return q[i+direction]
 }
 return q[(i+1)%q.length]
}
// A queue that waits for this change comes in first and starts afresh, see seqBoundary.
function peekNext(p=seq.tree.pend){
 const order=p?p.order:vals.order,q=order==='all'?allScenes:p?p.route:route;
 const at=order==='all'?sceneOf(item):p&&!q.includes(item)?itemFor(q,-1,scene):item;
 if(!q.length)return at;
 if(q.length===1)return q[0];
 const i=q.indexOf(at);
 if(smartOrders.includes(order))return orderPick(order,q,at,treeHues,p?{left:[],at:0}:ord,false);
 if(order==='random'){if(p)return -1;const n=bag.at(-1)===item?bag.at(-2):bag.at(-1);return n??-1}
 if(order==='bounce'&&i>=0){let d=p?1:direction;if(i===0)d=1;if(i===q.length-1)d=-1;return q[i+d]}
 return q[(i+1)%q.length]
}
// The scene the tree goes to next on its own, -1 for a random one, -2 when it does not change by itself.
function treeNext(){
 const list=seq.tree.pend||!usesQueue()?allScenes:route;
 return !tSeq||holding()||onHold.tree?-2:cue.tree>=0?cue.tree:list.length?sceneOf(peekNext()):-2
}
let shown='';
function showNext(){
 showRun();
 const span=treeSpan(),c=cue.tree>=0,go=goPeek('tree'),nx=treeNext(),auto=nx>-2,left=auto?Math.max(1,Math.ceil(span-phrase%span)):0;
 const secs=auto?Math.ceil((span-phrase%span)*60/num('tempo')):0,empty=go===-2&&!holding()&&usesQueue()&&!route.length;
 const tag=orbEdit&&!onDraft()?'DRAFT · NOT THE OUTPUT':black?'BLACKOUT':holding()?{draft:'DRAFT ON THE OUTPUT',outline:'OUTLINE',white:'WHITE MASK',align:'DIM MASK'}[outMode]:paused?'PAUSED':'OUTPUT · 1920 × 1080';
 const key=[scene,nx,go,c,onHold.tree,left,tSeq,route.length,tag,secs,paused,parts.tree].join();if(key===shown)return;shown=key;
 $('nowNum').textContent=(parts.tree?'LIVE · ':'OFF · ')+two(scene+1);$('nowBar').style.background=$('tNextFill').style.background='#'+palette[scene];$('treeDeck').classList.toggle('off',!parts.tree);
 $('nextWhen').textContent=go===-2?'NEXT':!auto?onHold.tree?'HELD · GO':c?'CUED · GO':'NEXT · GO':(paused?'PAUSED · ':c?'CUED · ':'NEXT · ')+dol(left).toUpperCase();
 $('treeDeck').classList.toggle('cued',c);$('uncueTree').hidden=!c;$('goTree').disabled=go===-2;
 $('nextName').textContent=empty?'Queue is empty':go===-2?'Waits for Program':go<0?'Random':names[go];
 $('routeInfo').textContent=auto?(paused?'Paused · ':'')+(nx<0?'A random scene':names[nx])+' in '+dol(left)+(paused?'':' · '+secs+' s'):!tSeq?'You change the scene':onHold.tree?'Held until “Go”':empty?'The queue is empty':'Waits for Program on the output';
 $('timeBar').classList.toggle('planned',auto);$('timeBar').style.setProperty('--c',nx<0?'#a9b5b9':'#'+palette[nx]);
 padCue(buttons,scene,go,cue.tree);
 $('outTag').textContent=tag
}
// How far each layer is on its way to the next change.
const fills={};
function fillTo(id,part){const w=(part*100).toFixed(1);if(w!==fills[id]){fills[id]=w;$(id).style.width=w+'%'}}
function showFills(){
 const a=back.auto,own=a.link==='queue',tree=treeNext()>-2?phrase%treeSpan()/treeSpan():0,live=a.seq&&back.on&&!holding()&&!onHold.back;
 fillTo('tNextFill',tree);fillTo('bNextFill',!live?0:!own?tree:a.order==='all'||a.route.length?backPhrase%backSpan()/backSpan():0)
}
function pattern(mode,x,p){
 let a=x*Math.PI*2,w=Math.sin(a),y=Math.cos(a),k;
 switch(mode){
 case 'breath':return [.74-.42*y,.72-.25*y,22*w];
 case 'tide':return [1+.65*w+.22*Math.sin(2*a),.9+.21*w,72*y];
 case 'reverse':return [.25+1.55*y,.89+.16*Math.abs(y),38*w];
 case 'step':k=[1,.2,.5,.2,.85,.4,.2,.7,1,.3,.6,.1,.8,.1,.5,.7][Math.floor(x*16)%16];return [.15+1.65*k,.58+.55*k,90*k-45];
 case 'build':return [.38+1.85*x*x,.7+.42*x,100*x*x-30];
 case 'drift':return [.63+.26*w+.22*Math.sin(p*2.3),.8+.18*Math.cos(p*3.57),99*Math.sin(p*1.6)+29*y];
 default:if(shapes[mode]){const k=shapes[mode](x,Math.floor(p)),m=shapeMix[mode];return [m[0]+m[1]*k,m[2]+m[3]*k,m[4]*k+m[5]]}return [1,1,0]
 }
}
// How strongly the tree answers sound and the beat: the “Strength” slider, or nothing while the switch is off.
const treeReact=()=>tSnd?num('pulse')/100:0;
// What a shape's speed, brightness and hue come to at this depth.
const leanTree=([r,g,h],d)=>[1+(r-1)*d,1+(g-1)*d,h*d];
let progShown='';
function advance(db,dt,dbc=db){
 const live=!autoWaits();
 let before=phase;if(live)phase+=db;
 const span=treeSpan();
 if(live&&tSeq&&!onHold.tree&&span&&phrase>=span){const rem=phrase%span;turnTree();phrase=rem}
 // A program that has just come in brings its own impulse and cycle, from their start.
 const hit=num('punch'),cycle=num('period')||32;if(phase<before)before=phase;
 if(live&&hit&&Math.floor(before/hit)!==Math.floor(phase/hit))drop=1;
 const p=phase/cycle,x=p%1,depth=tMod?num('depth')/100:0,k=treeReact();
 const [r,g,h]=leanTree(pattern(vals.motion,x,p),depth),s=1-Math.exp(-dt*15);
 // Sound works apart from automation: mids turn the hue here, bass pushes the scene clock below, and the picture's brightness follows the levels in the shader.
 // modTurn is the hue without the sound, for the dot on the bar.
 rate+=(r-rate)*s;modGain+=(g-modGain)*s;modHue+=(h+60*levels[1]*k-modHue)*s;modTurn+=(h-modTurn)*s;
 tm+=dbc*num('speed')/100*rate*(1+1.2*levels[0]*k)*stageNow.tree.pace;drift+=dt*.2*rate*num('speed')/100*stageNow.tree.pace;
 if(uiNow){const w=(tMod?x*100:0).toFixed(1);if(w!==progShown){progShown=w;$('progress').style.width=w+'%'}}
}
function config(){
 let values={};for(let id of Object.keys({...ranges,...choices}))values[id]=String(vals[id]);
 return {version:'TreeLive-2',values,vignette:num('vignette'),route:route.slice(),scene,auto:{seq:tSeq,mod:tMod,profile,dirty:tDirty,manual:tMan,sound:tSnd,...ownPart()},back:backConfig(),fx:fxConfig(),orbs:orbConfig(),parts:{...parts},...(creSaved()?{creatures:creSaved()}:{}),...(num('stageResp')?{stage:num('stageResp')}:{})}
}
function applyConfig(o){
 const s=readSettings(o),v=s.values;dropCues();
 for(let k of Object.keys({...ranges,...choices})){setControl(k,v[k]);if(k!=='depth')$(k)?.oninput?.()}
 if(Number.isFinite(o.vignette)){setControl('vignette',Math.max(0,Math.min(100,o.vignette)));$('vignette').oninput()}
 if(o.back)applyBack(o.back);
 // The strobe goes off with every loaded file, whatever its accents hold.
 fxs.strobe=strobeHold=false;fxShow();
 if(o.fx)applyFx(o.fx);
 if(o.orbs)applyOrbs(o.orbs);if(o.parts)applyParts(o.parts);if(validCreatures(o.creatures))applyCreatures(creaturesShape(o.creatures,'creatures'));setStage(validStage(o.stage)?o.stage:0);
 tSeq=s.seq;tMod=s.mod;tMemo=[true,true];profile=s.profile;tDirty=s.dirty;tMan=s.manual;
 if(typeof s.sound==='boolean')tSnd=s.sound;
 route=o.route.slice();treeOwn=s.own;item=-1;phase=0;resetRoute();select(o.scene);displayAuto();seqForget()
}
// The file holds the show, so its circles are those on the output, not the ones of a draft.
$('saveSet').onclick=()=>{const o=config();o.creatures={...cre};o.stage=num('stageResp');Object.assign(o.orbs,copy(air.circles));download(new Blob([JSON.stringify(o)],{type:'application/json'}),'Tree-Automation.json')};
$('readSet').onchange=e=>openInput(e.target);
resetRoute();
