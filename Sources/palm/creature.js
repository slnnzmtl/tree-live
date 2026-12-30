// The creature over the palms: one of the kinds of Tree Live, inside the same gate as everything else. It walks on what may be lit and nowhere else. Its settings are those of the project (show.creatures), so both pages know the same creature.
let cre=creatures0(),beastie=newCreature(7),creHolds=[],creRoutes=[],creLevel=0,creSwap=1,creShown='watcher',creHand=null,creWas=null,creDue=false,creBag=[],creActed=0,creCame=0;
const creNames={...Object.fromEntries(creatureKinds.map(k=>[k,k[0].toUpperCase()+k.slice(1)])),fox:'Flying Fox',crab:'Coconut Crab',spirit:'Palm Spirit'},creShowing=()=>cre.auto??creatureShow0(),creCastOf=()=>{const l=creShowing().kinds.filter(k=>creatureKinds.includes(k));return l.length?l:creatureKinds};
const creatureLevel=()=>creHolds.length?creEase(creLevel)*creEase(creSwap):0;
// A project came in. A kind this version does not know leaves the creature off.
function creatureOpen(){
 cre={...creatures0(),...proj.show.creatures};if(!creatureKinds.includes(cre.kind)){cre.kind='watcher';cre.on=false;say('This project’s creature needs a newer version. It is off.')}
 creShown=cre.kind;creLevel=0;creSwap=1;creHolds=creRoutes=[];creHand=creWas=null;beastie=newCreature(7)
}
/** A change by hand. A project that leaves the creature as the program starts it does without the field. */
function creSet(o){
 if('mode' in o){creatureDrop();beastie.auto={state:'still',left:.6,goal:null,want:null}}
 Object.assign(cre,o);if(cre.auto&&JSON.stringify(cre.auto)===JSON.stringify(creatureShow0()))delete cre.auto;putCreatures(proj.show,{...cre});creatureTell();changed()
}
const creShowTo=o=>creSet({auto:{...creShowing(),...o}});
// Another mask on the output: every limb steps to a new hold from where it is.
function creatureMap(){creHolds=creatureHolds(groveAir.mask,groveAir.map);creRoutes=creatureRoutes(groveAir.mask,groveAir.map);creatureReseat(beastie)}
function creatureDrop(){creHand=null;creWas=null;creDue=false;creatureCalm(beastie)}
// Half a charge, let go at once.
function creatureAct(){if(!cre.on||!playing()||!beastie.body||beastie.attack)return;creActed=palmBeat;creatureCharge(beastie);beastie.charge=.6;creatureFire(beastie)}
function creNextKind(){
 const list=creCastOf();if(creShowing().order==='set')return list[(list.indexOf(cre.kind)+1)%list.length];
 creBag=creBag.filter(k=>list.includes(k)&&k!==cre.kind);if(!creBag.length)creBag=list.filter(k=>k!==cre.kind).map(k=>[Math.random(),k]).sort((a,b)=>a[0]-b[0]).map(x=>x[1]);return creBag.pop()??cre.kind
}
function creatureFrame(dt){
 const show=cre.on&&creHolds.length>0;creLevel=creClamp(creLevel+(show?dt:-dt)/.6,0,1);if(!creLevel){creatureRest(beastie);creWas=null;return}
 // By itself it acts and changes on the beat. With music it waits for a reason: the act for a kick of the groove or a return, another creature for a change of the look.
 if(show&&cre.mode==='auto'&&micOn){
  const A=creShowing();creActed=Math.min(creActed,palmBeat);creCame=Math.min(creCame,palmBeat);
  if(A.acts&&(mood.returned||facts?.kick&&mood.state==='groove'&&palmBeat-creActed>=A.acts))creatureAct();
  if(A.cast&&palmBeat-creCame>=A.cast&&director.cut)creDue=true;creWas=null
 }else if(show&&cre.mode==='auto'){
  const A=creShowing(),over=n=>n>0&&creWas!==null&&Math.floor(palmBeat/n)>Math.floor(creWas/n);if(over(A.acts))creatureAct();if(over(A.cast))creDue=true;creWas=palmBeat
 }else creWas=null;
 if(show&&cre.mode==='auto'){
  if(creDue&&!beastie.attack){creDue=false;creCame=palmBeat;const kind=creNextKind();if(kind!==cre.kind){cre.kind=kind;creatureTell()}}
 }
 // Another kind takes the place of this one: the anatomy changes in the dark, the place, the size and the gaze stay.
 if(creShown!==cre.kind){creSwap-=dt/.3;if(creSwap<=0){creSwap=0;creShown=cre.kind;creatureLetGo(beastie)}}else creSwap=Math.min(1,creSwap+dt/.3);
 if(creHand)beastie.target=creHand.slice();
 stepCreature(beastie,dt||CRE_STEP,{kind:creShown,mode:cre.mode,surface:'wood',size:cre.size,speed:cre.speed,holds:creHolds,dir:[0,0],goal:creHand,gaze:[0,0]})
}
// Lit from the looks of the palms: green in sap, blue in the helix, amber in the canopy.
const creTints=[[.2,1,.55],[.25,.55,1],[1,.55,.2],[.4,.8,.9]];
function creatureDraw(looks,kick,detail=0){
 if(!creatureLevel())return;
 // It steps back with the grove when the music does.
 const gain=cre.gain/100*(micOn?Math.min(1,director.energy+.1):1);vf.fill(0);const n={...creaturePose(beastie,{kind:creShown,level:creatureLevel(),gain,wood:true,routes:creRoutes,sound:[.45*kick,.5*detail]}),show:[0,0,0,1],backC:[...[0,1,2].map(k=>creTints.reduce((a,t,i)=>a+t[k]*looks[i],0)),0]};
 FRAME_NAMES.forEach((name,i)=>{if(n[name])vf.set(n[name],i*4)});drawCreature()
}

const creButton=(text,title,run)=>{const b=document.createElement('button');b.textContent=text;b.title=title;b.onclick=()=>{b.blur();run()};return b};
for(const k of creatureKinds){
 const b=creButton(creNames[k],creNames[k]+' now',()=>creSet({on:true,kind:k}));b.dataset.kind=k;$('creKinds').append(b);
 const c=creButton(creNames[k],creNames[k]+' takes its turn',()=>{const l=creCastOf(),next=creatureKinds.filter(x=>x===k?!l.includes(x):l.includes(x));if(next.length)creShowTo({kinds:next.length===creatureKinds.length?[]:next})});c.dataset.cast=k;$('creCast').append(c)
}
for(const [box,key,list] of [['creActs','acts',creatureActs],['creCasts','cast',creatureCasts]])for(const n of list){const b=creButton(n?String(n):'Off',n?'Every '+n+' beats':'Never',()=>creShowTo({[key]:n}));b.dataset.every=key+n;$(box).append(b)}
$('creOn').onclick=()=>{$('creOn').blur();creSet({on:!cre.on})};$('creAuto').onclick=()=>{$('creAuto').blur();creSet({mode:cre.mode==='auto'?'manual':'auto'})};$('creAct').onclick=()=>{$('creAct').blur();creatureAct()};
for(const [id,key] of [['creSize','size'],['creSpeed','speed'],['creGain','gain']]){[$(id).min,$(id).max]=creatureRanges[key];$(id).oninput=()=>creSet({[key]:+$(id).value});$(id).onchange=()=>$(id).blur()}
function creatureTell(){
 const A=creShowing();sw('creOn',cre.on);$('creBody').hidden=!cre.on;sw('creAuto',cre.mode==='auto');$('creAct').disabled=!playing();
 for(const b of $('creKinds').children)active(b,b.dataset.kind===cre.kind);for(const b of $('creCast').children)active(b,creCastOf().includes(b.dataset.cast));
 for(const b of document.querySelectorAll('[data-every]'))active(b,b.dataset.every==='acts'+A.acts||b.dataset.every==='cast'+A.cast);$('castBox').hidden=!A.cast;
 for(const [id,key] of [['creSize','size'],['creSpeed','speed'],['creGain','gain']]){$(id).value=cre[key];$(id+'O').textContent=cre[key]+'%'}
 const drag=playing()&&cre.on&&cre.mode==='manual';gpu.style.cursor=drag?'grab':'';$('stageHint').hidden=editing||!drag&&playing();$('stageHint').textContent=drag?'Drag the creature over the palms':'Black until you press Start'
}
// By hand it goes where the pointer pulls it, and looks there.
const creAt=e=>{const b=gpu.getBoundingClientRect();return [creClamp((e.clientX-b.left)/b.width*W,0,W),creClamp((e.clientY-b.top)/b.height*H,0,H)]};
gpu.onpointerdown=e=>{if(!playing()||!cre.on||cre.mode!=='manual'||e.button)return;gpu.setPointerCapture(e.pointerId);creHand=creAt(e)};
gpu.onpointermove=e=>{if(creHand)creHand=creAt(e)};gpu.onpointerup=gpu.onpointercancel=()=>{creHand=null};
