// The palm show as a layer of Tree Live, over the scenes and backgrounds and under the creature: the looks of palm/cues.js, led by the director of palm/mood.js, on the beat and the music engine this page has anyway.
// palmPower is the intensity of the project's table. It is of the show and not of the map, so it changes at once and is in no draft.
const PALM_LOOKS=[['sap','Sap',23],['helix','Double helix',62],['canopy','Canopy',87],['rest','Rest',120]];
// canopy: its settings, as the project has them. canopyNow: what it does at the moment.
let canopy=canopyShow0(),canopyNow=newCanopy();
// The creatures of the crowns, and what this frame draws of them.
let cast=newCast(),castNow=null;
let palmOn=false,palmLook='auto',palmHold=false,palmPower=70,palmLevel=0,director=newDirector(),palmEar=newPalmEar(),palmMood=null;
// What the frame of now shows, for the numbers the Mac app gets with it.
let palmWhite=0,palmStrobe=[0,0,0,1];
// Around palms there is no wall to light: there a background always goes on them.
const backInside=()=>!!back.inside||!!mapData?.grove;
/** What the director wants to know of the music, in the words of mood.js: E goes from frame to frame; null while nothing is heard. high: the level of the high tones, 0 to 1. */
function newPalmEar(){return {state:'ambient',build:0,release:1e9,firm:0,sure:false,dull:0,confirmed:false,coming:0}}
function palmHear(E,music,high,db){
 E.release+=db;E.confirmed=!!music?.events.dropConfirmed;E.coming=music?Math.max(music.events.dropCandidate||music.candidate?1:0,E.state==='build'?music.tension:0):0;if(!music||music.state==='none'){E.state='ambient';E.build=0;return null}
 const e=music.events,to=(v,w,k)=>v+(w-v)*(1-Math.exp(-db*k));
 // One wave for a return, however many kicks follow it.
 if(e.dropCandidate&&E.release>8){E.release=0;E.firm=0;E.sure=false}if(e.dropConfirmed)E.sure=true;
 E.firm=to(E.firm,+E.sure,2);E.dull=to(E.dull,+(high<.08),.12);
 E.state=music.state==='groove'?'groove':music.state==='break'?music.tension>(E.state==='build'?.2:.4)?'build':'break':music.state==='drop'?E.release<8?'return':'groove':'ambient';
 E.build=to(E.build,E.state==='build'?music.tension:0,1);return E
}
const palmHigh=()=>palmMood?levels[2]*(palmMood.state==='ambient'?.4:1):Math.exp(-5*(beat%1));
/** The crowns of the map that is out, and their creatures. */
function castSet(){
 const bound=boundOf(mapData);canopySeat(canopyNow,bound);if(!bound){if(cast.bound)cast=newCast();return}
 if(cast.bound!==bound&&(canopy.cast!=='off'||cast.actors.length))castSeat(cast,canopyNow,bound,mapData.grove.look,canopyNow.crew.length?creatureHolds(draftOut||!mapData.shown?projectMask(m):mapData.shown.mask,mapData):[])
}
/** One frame: db beats and dt seconds. It stands still in a pause, and holds its look while the output follows a draft. */
function palmFrame(db,dt){
 palmLevel+=(+palmOn-palmLevel)*Math.min(1,dt*4);if(Math.abs(palmOn-palmLevel)<.004)palmLevel=+palmOn;
 if(!palmGrove())return;
 // A map that comes in a pause gets its crowns at once: they keep the light they had.
 castSet();if(paused)return;
 // A cued look comes in with the next 16 beats.
 if(palmCue&&!autoWaits()&&Math.floor(beat/16)!==Math.floor((beat-db)/16)){const k=palmCue;palmCue='';palmPick(k)}
 palmMood=palmHear(palmEar,sharp||native||demo?music:null,levels[2],db);
 direct(director,palmMood,{kick:music.kick>0,dull:palmEar.dull>.8},db,palmHold||palmLook!=='auto'||autoWaits());
 canopyStep(canopyNow,canopy,{db,dt,bpm:num('tempo'),kick:palmMood?director.kick:Math.exp(-5*(beat%1)),high:palmHigh(),energy:palmMood?director.energy:1,rest:director.layers.reduce((v,l)=>v+(cueLooks(l.at)[3]-v)*ease(0,1,l.g),0),quiet:!!palmMood&&(palmMood.state==='ambient'||palmMood.state==='break'),confirmed:palmEar.confirmed,coming:palmEar.coming,held:autoWaits(),at:beat,bass:palmMood?levels[0]:.5,heard:!!palmMood,mood:palmMood?palmMood.state:'',tension:palmMood?palmMood.build:0});
 if(canopy.cast==='off'&&!cast.actors.some(a=>a.opacity))return;
 canopyNow.shut=nye.run==='midnight'?nyeLids(nye.t):0;
 if(cast.bound)castStep(cast,canopyNow,canopy,dt,!!palmMood)
}
/** A look by hand comes up over the one that is there, in four beats. “Auto” goes on from where it is. */
function palmPick(look){
 const now=director.layers.at(-1),i=PALM_LOOKS.findIndex(([k])=>k===look);palmLook=look;palmHold=false;
 if(i>=0){const at=PALM_LOOKS[i][2]+ROUND*(Math.floor(now.at/ROUND)%2);director.layers.push({at,end:at+16,g:0,takes:4});if(director.layers.length>3)director.layers.shift()}
 palmShow()
}
const palmLookNow=()=>cueName(director.layers.at(-1).at),palmWords=()=>palmMood?MOODS[palmMood.state]:'BPM';
/** What the gate and the palms of one map need for this frame, see palm.glsl and gate.glsl; null for a map without palms. table: whose roles count. white: the output is a test picture, which has no show. level: how bright, when it is not for the output. */
function palmNumbers(map,table,white,strobe,level){
 const g=map?.grove;if(!g)return null;
 const a=new Float32Array(PALM_NUMBERS),aim=outMode==='align'&&draftSeen(),light=level??outLevel(white||aim);
 if(aim){a[PALM_AIM]=1;a[PALM_AIM+1]=light;const only=alignRows();if(only){a[PALM_AIM+2]=1;for(const n of only)if(n<192)a[PALM_AIM+4+Math.floor(n/24)]+=2**(n%24)}return a}
 if(white||!palmLevel||!light)return a;
 const palms=g.palms.map((p,i)=>({...p,role:table?.palms.find(q=>q.id===g.ids[i])?.role??'far'})),s=directed(director,beat,palms),kick=palmMood?director.kick:Math.exp(-5*(beat%1)),c=cre.on?creLevel:0;
 // Behind a creature the palms step back, or it would drown in them.
 palms.forEach((p,i)=>{const q=s.palms[i];a.set([q.phrase%4096,q.wind,p.r,q.level*(1-.55*c)],i*4);a.set([palmMood?releaseOf(palmMood,p.role,palmMood.firm):0,q.front,q.way,q.phase],48+i*4)});
 // The strobe takes the palms with the wood.
 const [bits,flash,,floor]=strobe,gate=bits&1?floor+(1-floor)*flash:1;
 a.set(s.looks,96);a.set([beat%4096,kick,palmPower/100,palmLevel*light*gate],100);
 a.set([palmHigh(),palmMood?palmMood.build:0,Math.min(99,palmMood?palmMood.release:99),num('vignette')/100*.45],104);
 // A small picture of a look shows the look, and not what the crowns do at the moment.
 const bound=boundOf(map),small=level!==undefined;canopyNumbers(a,small?newCanopy():canopyNow,bound,small?canopyShow0():canopy,palmLevel,1-.55*c);return a
}
/** The palm layer of a project that comes in: as it was saved, and off when nothing was. */
function palmOpen(o,c){canopy={...canopyShow0(),...c};if(cre.on)canopy.cast='off';canopyNow=newCanopy();cast=newCast();castNow=null;canopyPick(canopyNow,canopy.effect);canopyNow.fx.from=canopyNow.fx.to=canopy.effect;palmCue='';palmRest=null;palmOn=!!o?.on;palmLook='auto';palmHold=false;palmLevel=0;director=newDirector();palmEar=newPalmEar();palmMood=null;if(o&&o.look!=='auto'){palmPick(o.look);director.layers=[{...director.layers.at(-1),g:1}]}}
// The bar of the palm show, in Live, for a project of palms. palmCue: a look that waits for the next 16 beats. palmRest: what “Palms alone” turned off.
let palmCue='',palmRest=null,palmBarAs='',palmBarAt=0;
const palmsUp=()=>!!air.table&&palmOn,palmsRun=()=>palmLook==='auto'&&!palmHold;
// “Auto” of the time strip lets the looks go on by themselves, “Manual” and “Motion” hold the one that is there. It never turns the palm show on or off.
function palmRun(auto){if(!air.table)return;palmCue='';palmHold=!auto;if(auto)palmLook='auto';palmShow()}
function palmShow(now){
 if(now){if(now-palmBarAt<120)return;palmBarAt=now}
 const on=!!air.table,left=16-beat%16,l=director.layers.at(-1),words=!on?'':!palmOn?'Off':holding()?'Waits while the output shows the draft':venueDark?'Waits for the map':(palmCue?cueWord(palmCue)+' in '+Math.ceil(left)+' beats · ':'')+(director.layers.length>1?'→ ':'')+palmLookNow()+(palmsRun()?' · '+palmWords():palmHold?' · held':''),key=[on,palmOn,palmLook,palmHold,palmPower,palmCue,!!palmRest,words].join();
 canopyShow();
 if(key===palmBarAs)return;palmBarAs=key;$('palmBar').hidden=!on;if(!on)return;
 $('palmBar').classList.toggle('off',!palmOn);sw('palmOnBtn',palmOn);sw('palmHoldBtn',palmHold);for(const k of ['auto',...PALM_LOOKS.map(([k])=>k)]){const b=$('palmL-'+k);active(b.id,palmLook===k);b.setAttribute('aria-pressed',palmLook===k);b.classList.toggle('cued',palmCue===k)}
 if(document.activeElement!==$('palmPow'))$('palmPow').value=palmPower;$('palmPowO').textContent=Math.round(palmPower)+'%';$('palmSay').textContent=words;active('palmAlone',!!palmRest);$('palmAlone').setAttribute('aria-pressed',!!palmRest)
}
/** The creatures of the crowns for this frame, before anything else asks for plates. */
function castFrame(){const light=outLevel(palmWhite);castNow=palmWhite||outMode==='align'||!palmLevel||!light||!mapData?.grove||cast.bound!==boundOf(mapData)?null:castPack(cast,canopyNow,palmLevel,light,num('vignette')/100*.45)}
const cueWord=k=>PALM_LOOKS.find(([q])=>q===k)?.[1]??'Auto';
$('palmOnBtn').onclick=()=>{$('palmOnBtn').blur();palmOn=!palmOn;palmShow()};
$('palmHoldBtn').onclick=()=>{$('palmHoldBtn').blur();palmHold=!palmHold;palmShow()};
for(const k of ['auto',...PALM_LOOKS.map(([k])=>k)])$('palmL-'+k).onclick=e=>{$('palmL-'+k).blur();if(e.altKey)palmCue=palmCue===k?'':k;else{palmCue='';palmPick(k)}palmShow()};
$('palmPow').oninput=()=>{palmPower=+$('palmPow').value;palmShow()};$('palmPow').onchange=()=>$('palmPow').blur();
// Only this button turns the other layers off, and it brings back what was on.
$('palmAlone').onclick=()=>{
 $('palmAlone').blur();const all=[['treeOn',()=>parts.tree],['orbsOn',()=>parts.orbs],['backOn',()=>back.on]];
 if(palmRest){for(const [id,is] of all)if(palmRest.includes(id)&&!is())$(id).click();palmRest=null}
 else{palmRest=all.filter(([,is])=>is()).map(([id])=>id);for(const id of palmRest)$(id).click();palmOn=true}
 palmShow()
};
