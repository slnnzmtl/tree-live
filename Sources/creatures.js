// The creature in Live: its settings (cre, saved with the show), what a hand is doing right now (creHeld, creDrag, creBy; never saved) and its pose (beastie, in creature-sim.js). One step a frame; the preview, the stills and the next look never move it.
let cre=creatures0(),beastie=newCreature(7),creLocked=false,creMap=null,creHolds=[],creRoutes=[],creLevel=0,creSwap=1,creShown=cre.kind;
// creHeld: the keys that are down, true for those that move the gaze. creBy: what holds the charge. creDrag: the pointer on the picture and what it does.
const creHeld=new Map,creMoves={KeyH:[-1,0],KeyK:[1,0],KeyU:[0,-1],KeyJ:[0,1]},creNames={...Object.fromEntries(creatureKinds.map(k=>[k,k[0].toUpperCase()+k.slice(1)])),fox:'Flying Fox',crab:'Coconut Crab',spirit:'Palm Spirit'},creActs={watcher:'Stare',weaver:'Web',serpent:'Coil',centipede:'Rift',mantis:'Cut',kraken:'Maelstrom',skull:'Gate',scorpion:'Lightning',parasite:'Bloom',leviathan:'Eclipse',wraith:'Procession',swarm:'Moth',santa:'Midnight',mermaid:'Tsunami',leshiy:'Awaken',gecko:'Tongue',fox:'Dusk',crab:'Crack',spirit:'Monsoon'};
// The shapes of the plated kinds, made when the first of the two renderers asks for them; creThings is what this frame does with them, empty while none shows, and for the Watcher outside of its act.
let creMesh=null,creList=null,creThings=new Float32Array(0);
const creatureMesh=()=>creMesh??=creatureParts(creatureArt.parts,creatureArt.inks);
let creWord='',creBy=null,creDrag=null,creFold=false,creMore=false,creBarShown='',creSwallow=null;
const NO_WOOD='Apply a map with wood first.';
const creInLive=()=>!editing&&!sequencing,creManual=()=>cre.mode==='manual';
// A hand reaches the creature only while it is on the output and moving.
const creCan=()=>cre.on&&creManual()&&creHolds.length>0&&creInLive()&&!paused&&!black&&!onDraft();

function creDefault(){return JSON.stringify(cre)===JSON.stringify(creatures0())}
/** For the project and its autosave: nothing while everything is as the program starts it. */
const creSaved=()=>creDefault()?undefined:{...cre};
/** Takes a checked block. Without one the layer is off and as new, so nothing of the last project stays. A kind this version does not know leaves it off, and says so. */
function applyCreatures(o){
 creDrop();creWord='';const known=!o||creatureKinds.includes(o.kind);cre={...creatures0(),...o};
 if(!known){cre.kind=creatures0().kind;cre.on=false;creWord='The creature “'+o.kind+'” needs a newer Tree Live. The layer is off.';say(creWord)}
 creLocked=false;creLevel=0;creShown=cre.kind;creSwap=1;beastie=newCreature(7);creShow();return known
}
/** That warning once more, for the message that says what was opened: it would hide it otherwise. */
function creNews(){const w=creWord;creWord='';return w&&' '+w}
// Ends everything a hand has begun, without a lunge. Its place and its gaze stay.
function creDrop(){creHeld.clear();creBy=creDrag=null;creatureCalm(beastie)}
function creSet(o){
 if('mode' in o&&o.mode!==cre.mode){creDrop();creatureLetGoPlan()}
 if('kind' in o&&o.kind!==cre.kind)creDrop();
 if(o.on===false)creDrop();
 Object.assign(cre,o);creShow()
}
// Auto begins by standing still where it is, and the hand takes over there too.
function creatureLetGoPlan(){beastie.auto={state:'still',left:.6,goal:null,want:null};beastie.homing=false}
function creSwitch(){
 if(!cre.on&&!air.map)return say('The map is still being computed.');
 if(!cre.on&&creMap===air.map&&!creHolds.length)return say(NO_WOOD);
 creSet({on:!cre.on})
}
const creMode=()=>creSet({mode:creManual()?'auto':'manual'});
const creKind=d=>creSet({kind:creatureKinds[(creatureKinds.indexOf(cre.kind)+d+creatureKinds.length)%creatureKinds.length]});
function creLock(on=!creLocked){if(!creCan())return;creLocked=on;creShow()}
function creCenter(){if(!creCan())return;creDrop();creLocked=false;beastie.homing=true;creShow()}
// One source holds a charge; another one neither takes it over nor lets it go.
function creWind(by){if(!creCan()||creBy)return false;creBy=by;creatureCharge(beastie);return true}
function creLoose(by){if(creBy!==by)return;creBy=null;if(!creCan()||!creatureFire(beastie))creatureCalm(beastie)}

// The keys of the creature, by their place on the keyboard. True when the key was one of them.
function creKey(e){
 const on=()=>{e.preventDefault();return true},move=creMoves[e.code];
 if(e.code==='ShiftLeft'||e.code==='ShiftRight'){for(const k of creHeld.keys())creHeld.set(k,true);if(creHeld.size&&!creLocked)creLock(true);return false}
 if(!move&&!['KeyC','KeyM','KeyY','KeyI','KeyR','Comma','Period'].includes(e.code)||e.shiftKey&&!move)return false;
 if(!creInLive()||bankEdit||document.body.classList.contains('mixing')||e.target?.isContentEditable||document.querySelector('dialog[open]'))return true;
 if(e.code==='KeyC')creSwitch();else if(e.code==='KeyM')creMode();else if(e.code==='Comma')creKind(-1);else if(e.code==='Period')creKind(1);
 else if(e.code==='KeyY')creLock();else if(e.code==='KeyR')creCenter();else if(e.code==='KeyI')creWind('key');
 else{
  // A move by hand takes over from Auto where the creature is.
  if(!creManual()&&cre.on)creSet({mode:'manual'});
  if(creCan()){creHeld.set(e.code,e.shiftKey);if(e.shiftKey&&!creLocked)creLock(true)}
 }
 return on()
}
function creKeyUp(e){creHeld.delete(e.code);if(e.code==='KeyI')creLoose('key');if(e.code.startsWith('Shift')&&!e.shiftKey)for(const k of creHeld.keys())creHeld.set(k,false)}

// The hand on the picture. A place on it is a place on the output, whatever the size, the margins or the screen.
const creStage=document.querySelector('.monitor');
function crePoint(e){const r=gpu.getBoundingClientRect(),k=Math.min(r.width/1920,r.height/1080)||1;return [creClamp(960+(e.clientX-r.left-r.width/2)/k,0,1920),creClamp(540+(e.clientY-r.top-r.height/2)/k,0,1080)]}
creStage.addEventListener('pointerdown',e=>{
 if(e.target!==gpu||e.ctrlKey||![0,2].includes(e.button)||creDrag)return;
 if(e.button===2){if(creWind('pointer')){creDrag={id:e.pointerId,act:true};creSwallow=e.pointerId}else return}
 else{
  if(!cre.on||!creInLive()||paused||black||!creHolds.length||onDraft())return;
  if(!creManual())creSet({mode:'manual'});
  creDrag={id:e.pointerId,to:crePoint(e)};if(!creLocked)beastie.target=crePoint(e)
 }
 try{creStage.setPointerCapture(e.pointerId)}catch{}
});
creStage.addEventListener('pointermove',e=>{
 if(!creCan())return;const mine=creDrag?.id===e.pointerId;
 if(mine&&creDrag.to)creDrag.to=crePoint(e);
 if(!creLocked&&(mine||e.target===gpu&&!creDrag))beastie.target=crePoint(e)
});
addEventListener('pointerup',e=>{if(creDrag?.id!==e.pointerId)return;const act=creDrag.act;creDrag=null;if(act)creLoose('pointer')},true);
for(const k of ['pointercancel','lostpointercapture'])addEventListener(k,e=>{if(creDrag?.id===e.pointerId)creDrop();else if(creBy===e.pointerId)creDrop()},true);
// Only the press that charged keeps the menu of the browser away. The picture's frame holds the pointer by then, so the event comes to it and not to the picture.
addEventListener('contextmenu',e=>{if(creSwallow===null)return;creSwallow=null;if(creStage.contains(e.target))e.preventDefault()});
creStage.addEventListener('wheel',e=>{if(!e.shiftKey||e.target!==gpu||!creCan())return;e.preventDefault();creSize(cre.size-Math.sign(e.deltaY||e.deltaX)*5)},{passive:false});
document.addEventListener('visibilitychange',()=>{if(document.hidden)creDrop()});

// The buttons. After a click Return belongs to “Go” again; the keyboard keeps its place.
const creHit=(b,run)=>{b.onclick=e=>{run();if(e.detail)b.blur()}};
for(const b of document.querySelectorAll('.creAct')){
 b.onpointerdown=e=>{if(e.button||e.ctrlKey)return;if(creWind(e.pointerId))try{b.setPointerCapture(e.pointerId)}catch{}};
 // Return on the button is a short press.
 b.onclick=e=>{if(!e.detail&&creWind('press'))creLoose('press');if(e.detail)b.blur()}
}
addEventListener('pointerup',e=>creLoose(e.pointerId),true);
creHit($('creOn'),creSwitch);creHit($('creMode'),creMode);creHit($('creLock'),()=>creLock());creHit($('creMenuLock'),()=>creLock());creHit($('creCenter'),creCenter);creHit($('creMenuOn'),creSwitch);
creHit($('creSnd'),()=>creSet({sound:!cre.sound}));
for(const b of document.querySelectorAll('[data-cre]')){const [key,v]=b.dataset.cre.split(':');creHit(b,()=>creSet({[key]:v}))}

// Size, speed and brightness. The menu has a second slider for the size, on the same value.
const creSliders={creSize:'size',creSpeed:'speed',creGain:'gain',creMenuSize:'size'};
function creSize(v){creSet({size:creClamp(Math.round(v*10)/10,...creatureRanges.size)})}
for(const id in creSliders){
 const s=$(id),key=creSliders[id];s.title='Double-click to reset';
 s.oninput=()=>{cre[key]=+s.value;creShow()};s.onchange=()=>s.blur();s.ondblclick=()=>{s.value=s.defaultValue;s.oninput();s.onchange()}
}

function creShow(){
 for(const id in creSliders){const v=String(cre[creSliders[id]]);if($(id).value!==v)$(id).value=v;$(id+'O').textContent=v+'%'}
 for(const b of document.querySelectorAll('[data-cre]')){const [key,v]=b.dataset.cre.split(':'),on=cre[key]===v;b.classList.toggle('active',on);b.setAttribute('aria-pressed',on)}
 sw('creSnd',cre.sound);creShowSet();creBarShown='';creBar()
}
/** Called once a frame too: the row says what is true now. */
function creBar(){
 const wood=creHolds.length>0,ready=creCan(),key=[cre.on,cre.kind,cre.mode,creLocked,wood,ready,creFold,creInLive()].join();
 $('creBar').style.setProperty('--w',Math.round(beastie.charge*100)+'%');$('creMenu').style.setProperty('--w',Math.round(beastie.charge*100)+'%');
 const dot=$('creDot'),mark=creLocked&&ready;dot.hidden=!mark;if(mark){dot.style.left=beastie.target[0]/19.2+'%';dot.style.top=beastie.target[1]/10.8+'%'}
 $('creCharge').hidden=!(beastie.charge>0);$('creCharge').firstChild.style.width=beastie.charge*100+'%';
 if(key===creBarShown)return;creBarShown=key;
 const on=cre.on&&wood,name=creNames[cre.kind],act=creActs[cre.kind];
 for(const id of ['creOn','creMenuOn']){$(id).firstChild.data=cre.on?'On ':'Off ';active(id,cre.on);$(id).setAttribute('aria-pressed',cre.on);$(id).title=wood?'Turn the creature on or off · C':NO_WOOD}
 $('creName').firstChild.data=on?name+' ▾':'Creatures ▾';$('creName').title=wood?'Creature: '+name:NO_WOOD;
 $('creMode').firstChild.data=creManual()?'Manual ':'Auto ';$('creMode').title=(creManual()?'You lead the creature':'The creature moves by itself')+' · M';
 for(const id of ['creLock','creMenuLock']){$(id).firstChild.data=creLocked?'Locked ':'Lock ';active(id,creLocked);$(id).setAttribute('aria-pressed',creLocked);$(id).title='Keep the gaze on its point · Y'}
 for(const b of document.querySelectorAll('.creAct')){b.querySelector('span').firstChild.data=act+' ';b.title='Hold to charge, let go: '+act.toLowerCase()+' · I'}
 $('creMode').hidden=!on;$('creLock').hidden=$('creActBar').hidden=!on||!creManual();
 for(const id of ['creMenuLock','creActMenu','creCenter'])$(id).disabled=!ready;
 $('creHint').textContent=!wood?NO_WOOD:!creManual()?'Drag the picture, or press H J K U, to take over.':!cre.on?'Press C to bring it in.':'Point to look, drag to move, H J K U move it, Shift with them moves the gaze.';
 document.body.classList.toggle('creHand',ready);creFit()
}
// The row under the picture. What it has no room for goes, the least needed first: the name of the output, the lock and the lunge, then the mode; those are in the menu. At last only the layout that is on is named, and a click on it goes to the next.
function creFit(){
 const bar=$('monBar');if(!bar.clientWidth)return;
 const steps=['noTag','noActs','noKeys','noMode','small','tiny','lean'];
 for(let i=0;i<=steps.length;i++){
  bar.className=steps.slice(0,i).join(' ');
  const own=[...bar.children].filter(e=>e.id!=='msg'&&e.getClientRects().length),need=own.reduce((n,e)=>n+(e.id==='outTag'?e.scrollWidth:e.offsetWidth)+8,-8);if(need<=bar.clientWidth)break
 }
 creStage.title=bar.classList.contains('noTag')?$('outTag').textContent:''
}
new ResizeObserver(()=>{creFit();if(creFold)crePlace()}).observe($('monBar'));

// The menu: beside its button, in the window, and never over the header with Blackout.
function crePlace(){
 const m=$('creMenu'),b=$('creName').getBoundingClientRect(),top=(window.layoutRoom?.matches===false?$('black').getBoundingClientRect().bottom:Math.max($('black').getBoundingClientRect().bottom,document.querySelector('header').getBoundingClientRect().bottom))+6;
 m.style.maxHeight='';const h=m.scrollHeight+2,below=innerHeight-b.bottom-12,above=b.top-6-top,down=h<=below||below>=above;
 m.style.maxHeight=Math.max(120,down?below:above)+'px';m.style.left=Math.max(8,Math.min(b.left,innerWidth-m.offsetWidth-8))+'px';
 m.style.top=(down?b.bottom+6:Math.max(top,b.top-6-Math.min(h,above)))+'px'
}
// In Preview and in Simple the side column is away, so the rest of the settings comes into the menu. It is moved, never copied.
const creBlock=$('creBlk'),creBlockAt=document.createComment('creatures');creBlock.before(creBlockAt);
const creBare=()=>['preview','simple'].includes(layoutNow());
function creMoreShow(on){
 creMore=on&&creFold&&creBare();const put=creMore?$('creMoreBox'):null;
 if(put){if(creBlock.parentNode!==put)put.append(creBlock)}else if(creBlockAt.nextSibling!==creBlock)creBlockAt.after(creBlock);
 $('creMoreBtn').setAttribute('aria-expanded',creMore);$('creMoreBtn').textContent=creMore?'Less':'More'
}
function creMenu(on,back=false){
 if(on===creFold)return;creFold=on;$('creMenu').hidden=!on;$('creName').setAttribute('aria-expanded',on);creMoreShow(false);
 if(on){creShow();fillBars();crePlace()}else if(back)$('creName').focus()
}
$('creName').onclick=e=>{creMenu(!creFold);if(e.detail)$('creName').blur();else if(creFold)$('creMenu').querySelector('button').focus()};
$('creMoreBtn').onclick=e=>{
 if(creBare()){creMoreShow(!creMore);fillBars();crePlace()}
 else{creMenu(false);showPane('fxPane');$('creFoldBtn').setAttribute('aria-expanded',true);$('creBody').hidden=false;creBlock.scrollIntoView({block:'nearest'})}
 if(e.detail)$('creMoreBtn').blur()
};
$('creFoldBtn').onclick=e=>{const on=$('creBody').hidden;$('creBody').hidden=!on;$('creFoldBtn').setAttribute('aria-expanded',on);if(e.detail)$('creFoldBtn').blur()};
// A press outside closes the menu. On the picture it does only that.
addEventListener('pointerdown',e=>{if(!creFold||$('creMenu').contains(e.target)||$('creName').contains(e.target))return;creMenu(false);if(creStage.contains(e.target)&&e.target===gpu)e.stopPropagation()},true);
addEventListener('keydown',e=>{if(e.code==='Escape'&&creFold&&!typing){e.preventDefault();e.stopPropagation();creMenu(false,$('creMenu').contains(document.activeElement)||document.activeElement===$('creName'))}},true);

// The auto show: what the creature does by itself on Auto. It runs only while the creature is on the output and moving, and every count is the beat of the show, so “Beat 1” starts it again.
const CRE_HALF=.375,CRE_APART=8;
// creSince: the beats since the last act.
let creWas=null,creSince=Infinity,creLast=0,creDue=false,creBag=[];
const creShowing=()=>cre.auto??creatureShow0(),creCastOf=()=>{const l=creShowing().kinds.filter(k=>creatureKinds.includes(k));return l.length?creatureKinds.filter(k=>l.includes(k)):creatureKinds};
function creShowTo(o){
 const a={...creShowing(),...o};if(JSON.stringify(a)===JSON.stringify(creatureShow0()))delete cre.auto;else cre.auto=a;
 creBag=[];creDue=false;creShow()
}
/** Who comes next: down the list, or from a shuffled bag in which everyone is once. */
function creNextKind(){
 const list=creCastOf();if(creShowing().order==='set')return list[(list.indexOf(cre.kind)+1)%list.length];
 creBag=creBag.filter(k=>list.includes(k)&&k!==cre.kind);
 if(!creBag.length){creBag=list.filter(k=>k!==cre.kind);for(let i=creBag.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[creBag[i],creBag[j]]=[creBag[j],creBag[i]]}}
 return creBag.pop()??cre.kind
}
function creatureShow(moving){
 creSince+=Math.max(0,beat-creLast);creLast=beat;
 const A=cre.auto,calm=()=>{if(creBy==='show'){creBy=null;creatureCalm(beastie)}};
 if(!A||!moving||!cre.on||creManual()||!creHolds.length||black||onDraft()){calm();creWas=null;creDue=false;return}
 const was=creWas;creWas=beat;if(was===null)return;
 if(beat<was){creDue=false;return calm()}
 const over=n=>n>0&&Math.floor(beat/n)>Math.floor(was/n),left=A.acts?A.acts-beat%A.acts:Infinity,act=()=>{creBy=null;if(creatureFire(beastie))creSince=0;else creatureCalm(beastie)};
 // Half a charge, drawn up in time to be let go on the beat.
 if(over(A.acts)&&creBy==='show')act();
 else if(left<=CRE_HALF*num('tempo')/60){if(!creBy){creBy='show';creatureCharge(beastie)}}
 else{
  calm();
  // A bass hit keeps clear of the act that is about to come.
  if(A.bass&&bassNow()&&!creBy&&!creDue&&creSince>=CRE_APART&&left>=CRE_APART/2){creatureCharge(beastie);beastie.charge=.5;act()}
 }
 // The next one comes when the act of this one is over.
 if(over(A.cast))creDue=true;
 if(creDue&&!beastie.attack&&!beastie.charging){creDue=false;const kind=creNextKind();if(kind!==cre.kind)creSet({kind})}
}
for(const k of creatureKinds){const b=document.createElement('button');b.dataset.kind=k;b.textContent=creNames[k];b.title=creNames[k]+' takes part when creatures change';$('creCast').append(b);creHit(b,()=>{const l=creCastOf(),next=l.includes(k)?l.filter(x=>x!==k):creatureKinds.filter(x=>x===k||l.includes(x));if(next.length)creShowTo({kinds:next.length===creatureKinds.length?[]:next})})}
for(const b of document.querySelectorAll('[data-show]')){const [key,v]=b.dataset.show.split(':');creHit(b,()=>creShowTo({[key]:key==='order'?v:+v}))}
creHit($('creBass'),()=>creShowTo({bass:!creShowing().bass}));
function creShowSet(){
 const A=creShowing(),cast=creCastOf(),press=(b,on)=>{b.classList.toggle('active',on);b.setAttribute('aria-pressed',on)};
 for(const b of document.querySelectorAll('[data-show]')){const [key,v]=b.dataset.show.split(':');press(b,String(A[key])===v)}
 for(const b of $('creCast').children)press(b,cast.includes(b.dataset.kind));
 sw('creBass',A.bass);$('creAutoSay').textContent=!cre.on?'the creature is off · C':creManual()?'waits for Auto · M':'on Auto'
}

/** One step of the show. moving is false while the show is paused: then nothing of it moves, and only the layer can still be switched. */
function creatureFrame(dt,moving){
 // The holds change with the applied map and in one go. A draft on the output touches neither them nor the pose.
 if(air.map&&air.map!==creMap){creMap=air.map;creHolds=creatureHolds(air.mask,creMap);creRoutes=creatureRoutes(air.mask,creMap);creDrop();creatureReseat(beastie)}
 if((creHeld.size||creBy&&creBy!=='show'||creDrag||beastie.homing)&&!creCan())creDrop();
 creatureShow(moving);
 const show=cre.on&&creHolds.length>0;creLevel=creClamp(creLevel+(show?dt:-dt)/.25,0,1);if(!creLevel)creatureRest(beastie);
 // Another kind takes the place of this one: the anatomy changes in the dark, the place, the size and the gaze stay.
 if(creShown!==cre.kind){creSwap=creLevel>0?creSwap-dt/.12:0;if(creSwap<=0){creSwap=0;creShown=cre.kind;creatureLetGo(beastie)}}else creSwap=Math.min(1,creSwap+dt/.12);
 // Paused, it takes only the one step that seats it, or it would not show at all after C, another kind or another map.
 if((moving||!creatureSeated(beastie,creShown))&&creLevel>0&&!onDraft()){
  const dir=[0,0],gaze=[0,0];for(const [k,look] of creHeld){const to=look?gaze:dir,m=creMoves[k];to[0]+=m[0];to[1]+=m[1]}
  stepCreature(beastie,moving?dt:CRE_STEP,{kind:creShown,mode:cre.mode,surface:cre.surface,size:cre.size,speed:cre.speed,holds:creHolds,dir,goal:creDrag?.to||null,gaze})
 }
 creBar()
}
/** Its numbers for the frame: all 0 while nothing of it shows. The list of its plates goes into creThings. */
function creatureNumbers(clean){
 const none=[0,0,0,0],out={creA:none,creB:none,creC:none,creD:none};for(let i=1;i<9;i++)out['creP'+i]=none;creThings=creThings.subarray(0,0);
 const level=creEase(creLevel)*creEase(creSwap),c=beastie;if(clean||level<=0||!c.body||!creHolds.length)return out;
 if(!creatureSeated(c,creShown))return out;
 const at=creatureAt(c),pts=creaturePoints(c,creShown),fed=stream||native||demo,tick=.4*Math.exp(-4*(beat%1));
 out.creA=[creatureKinds.indexOf(creShown)+1,level,...at];out.creB=[c.scale,c.heading,...c.look];out.creC=[c.effort,c.lid,+(cre.surface==='wood'),c.phase];
 // Sound lights it and stirs it. Where it goes and when it lunges is never in it.
 out.creD=[cre.gain/100,!cre.sound?0:fed?levels[0]:tick,!cre.sound||!fed?0:(levels[1]+levels[2])/2,0];
 for(let i=0;i<8;i++)out['creP'+(i+1)]=[...pts[i*2],...pts[i*2+1]];
 creThings=creatureArt.draw(creList??=creatureList(creatureMesh()),creShown,c,creRoutes);return Object.assign(out,creatureArt.extra(creShown,c,cre.surface==='wood',creThings.length>0))
}
creShow();
