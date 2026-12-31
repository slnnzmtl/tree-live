// The palm show as a layer of Tree Live, over the scenes and backgrounds and under the creature: the looks of palm/cues.js, led by the director of palm/mood.js, on the beat and the music engine this page has anyway.
// palmPower is the intensity of the project's table. It is of the show and not of the map, so it changes at once and is in no draft.
const PALM_LOOKS=[['sap','Sap',23],['helix','Double helix',62],['canopy','Canopy',87],['rest','Rest',120]];
// canopy: its settings, as the project has them. canopyNow: what it does at the moment.
let canopy=canopyShow0(),canopyNow=newCanopy();
// The creatures of the crowns, and what this frame draws of them.
let cast=newCast(),castNow=null;
let palmLook='auto',palmPower=70,palmLevel=0,director=newDirector(),palmEar=newPalmEar(),palmMood=null;
// What the frame of now shows, for the numbers the Mac app gets with it.
let palmWhite=0,palmStrobe=[0,0,0,1];
// Around palms there is no wall to light: there a background always goes on them.
const backInside=()=>!!back.inside||!!mapData?.grove;
/**
 * What the palms want to know of the music, in the words of mood.js: E goes from frame to frame; null while nothing is heard. high: the level of the high tones, 0 to 1.
 * release: beats since the last return that was certain. try, trying, tried: the same for a first kick nobody can be sure of, whether it still waits for more, and how much of it is seen. led: the state before it, which the looks keep until it is certain.
 */
function newPalmEar(){return {state:'ambient',led:'ambient',build:0,release:1e9,firm:0,try:1e9,trying:0,tried:0,tick:0,dull:0,confirmed:false,coming:0}}
function palmHear(E,music,high,db){
 E.release+=db;E.try+=db;E.confirmed=false;E.coming=music?Math.max(music.events.dropCandidate||music.candidate?1:0,E.state==='build'?music.tension:0):0;
 if(!music||music.state==='none'){E.state=E.led='ambient';E.build=E.trying=E.tried=E.tick=0;return null}
 const e=music.events,to=(v,w,k)=>v+(w-v)*(1-Math.exp(-db*k));
 // A first kick has a clock of its own, so one that was false takes nothing from the return after it.
 if(e.dropCandidate){E.try=0;E.trying=E.tried=1}if(e.dropConfirmed||e.falseDrop||music.state!=='drop')E.trying=0;
 // One wave for a return, however often it is confirmed.
 if(e.dropConfirmed&&E.release>8){E.release=0;E.confirmed=true}
 E.firm=E.release<8?1:0;E.tried=E.release<8?0:E.trying?1:to(E.tried,0,2);E.tick=Math.max(E.tick*Math.exp(-5*db),E.trying&&(music.kick>0||e.dropCandidate)?1:0);
 E.dull=to(E.dull,+(high<.08),.12);
 E.state=music.state==='groove'?'groove':music.state==='break'?music.tension>(E.state==='build'?.2:.4)?'build':'break':music.state==='drop'?E.trying||E.release<8?'return':'groove':'ambient';
 if(!E.trying)E.led=E.state;E.build=to(E.build,E.state==='build'?music.tension:0,1);return E
}
/** The mood as the looks get it: a return only once it is certain. */
const palmLed=M=>M&&{...M,state:M.led};
/** The wave of a return, for each palm how strong, and how far it is on its way. Certain, it is on all of them; a first kick shows on the first crown alone, at half the light. */
function palmWave(M,palms){
 if(!M)return {power:palms.map(()=>0),age:99};if(M.release<8)return {power:palms.map(p=>releaseOf(M,p.role,1)),age:M.release};
 const first=palms.findIndex(p=>p.role==='reveal'),one=first<0?palms.findIndex(p=>p.hub):first,light=M.try<8?.5*Math.exp(-.35*M.try)*M.tried:0;return {power:palms.map((_,i)=>i===one&&light>.002?light:0),age:M.try}
}
const palmHigh=()=>palmMood?levels[2]*(palmMood.state==='ambient'?.4:1):Math.exp(-5*(beat%1));
/** The crowns of the map that is out, and their creatures. */
function castSet(){
 const bound=boundOf(mapData);canopySeat(canopyNow,bound);if(!bound){if(cast.bound)cast=newCast();return}
 if(cast.bound!==bound&&(canopy.cast!=='off'||cast.actors.length))castSeat(cast,canopyNow,bound,mapData.grove.look,canopyNow.crew.length?creatureHolds(draftOut||!mapData.shown?projectMask(m):mapData.shown.mask,mapData):[])
}
/** One frame: db beats and dt seconds. It stands still in a pause, and holds its look while the output follows a draft. */
function palmFrame(db,dt){
 const on=+palmsUp();palmLevel+=(on-palmLevel)*Math.min(1,dt*4);if(Math.abs(on-palmLevel)<.004)palmLevel=on;
 if(!palmGrove())return;
 // A map that comes in a pause gets its crowns at once: they keep the light they had.
 castSet();if(paused)return;
 palmMood=palmHear(palmEar,sharp||native||demo?music:null,levels[2],db);
 direct(director,palmLed(palmMood),{kick:music.kick>0,dull:palmEar.dull>.8},db,palmLook!=='auto'||autoWaits());kitFrame(db);
 canopyStep(canopyNow,canopy,{db,dt,bpm:num('tempo'),kick:palmMood?director.kick:Math.exp(-5*(beat%1)),high:palmHigh(),energy:palmMood?director.energy:1,rest:director.layers.reduce((v,l)=>v+(cueLooks(l.at)[3]-v)*ease(0,1,l.g),0),quiet:!!palmMood&&(palmMood.led==='ambient'||palmMood.led==='break'),confirmed:palmEar.confirmed,coming:palmEar.coming,tick:palmEar.tick,push:drop,held:autoWaits(),at:beat,bass:palmMood?levels[0]:.5,heard:!!palmMood,mood:palmMood?palmMood.state:'',tension:palmMood?palmMood.build:0});
 if(canopy.cast==='off'&&!cast.actors.some(a=>a.opacity))return;
 canopyNow.shut=nye.run==='midnight'?nyeLids(nye.t):0;
 if(cast.bound)castStep(cast,canopyNow,canopy,dt,!!palmMood)
}
/** A look by hand comes up over the one that is there, in four beats. “Auto” goes on from where it is. */
function palmPick(look){
 const now=director.layers.at(-1),i=PALM_LOOKS.findIndex(([k])=>k===look);palmLook=look;
 if(i>=0){const at=PALM_LOOKS[i][2]+ROUND*(Math.floor(now.at/ROUND)%2);director.layers.push({at,end:at+16,g:0,takes:4});if(director.layers.length>3)director.layers.shift()}
}
const palmLookNow=()=>cueName(director.layers.at(-1).at);
/** What the gate and the palms of one map need for this frame, see palm.glsl and gate.glsl; null for a map without palms. table: whose roles count. white: the output is a test picture, which has no show. still: {director, canopy, show, beat} of a small picture, which is not for the output and has full light. */
function palmNumbers(map,table,white,strobe,still){
 const g=map?.grove;if(!g)return null;
 const a=new Float32Array(PALM_NUMBERS),aim=outMode==='align'&&draftSeen(),light=still?1:outLevel(white||aim);
 if(aim){a[PALM_AIM]=1;a[PALM_AIM+1]=light;const only=alignRows();if(only){a[PALM_AIM+2]=1;for(const n of only)if(n<192)a[PALM_AIM+4+Math.floor(n/24)]+=2**(n%24)}return a}
 const D=still?.director??director,at=still?.beat??beat,up=still?1:palmLevel;if(white||!up||!light)return a;
 const palms=g.palms.map((p,i)=>({...p,role:table?.palms.find(q=>q.id===g.ids[i])?.role??'far'})),s=directed(D,at,palms),kick=still?.4:palmMood?director.kick:Math.exp(-5*(beat%1)),c=cre.on&&!still?creLevel:0,wave=palmWave(still?null:palmMood,palms);
 // Behind a creature the palms step back, or it would drown in them.
 palms.forEach((p,i)=>{const q=s.palms[i];a.set([q.phrase%4096,q.wind,p.r,q.level*(1-.55*c)],i*4);a.set([wave.power[i],q.front,q.way,q.phase],48+i*4)});
 // The strobe takes the palms with the wood.
 const [bits,flash,,floor]=strobe,gate=bits&1?floor+(1-floor)*flash:1;
 a.set(s.looks,96);a.set([at%4096,kick,palmPower/100,up*light*gate],100);
 a.set([still?.3:palmHigh(),palmMood&&!still?palmMood.build:0,Math.min(99,wave.age),num('vignette')/100*.45],104);
 canopyNumbers(a,still?.canopy??canopyNow,boundOf(map),still?.show??canopy,up,1-.55*c);return a
}
/** The palm show of a project that comes in, as it was saved. A project of palms has it always on: its console has nothing else that lights. */
function palmOpen(o,c){canopy={...canopyShow0(),...c};if(canopy.queue)canopy.set='queue';delete canopy.queue;kitFile=null;if(cre.on)canopy.cast='off';canopyNow=newCanopy();cast=newCast();castNow=null;canopyPick(canopyNow,canopy.effect);canopyNow.fx.from=canopyNow.fx.to=canopy.effect;kitCue=-1;kitAt=kitPick=0;kitSeqAs='';palmLook='auto';palmLevel=0;director=newDirector();palmEar=newPalmEar();palmMood=null;if(o&&o.look!=='auto'){palmPick(o.look);director.layers=[{...director.layers.at(-1),g:1}]}}
// A project of palms has its show always on, also when a tree became one in Map.
const palmsUp=()=>!!air.table;
/** The creatures of the crowns for this frame, before anything else asks for plates. */
function castFrame(){const light=outLevel(palmWhite);castNow=palmWhite||outMode==='align'||!palmLevel||!light||!mapData?.grove||cast.bound!==boundOf(mapData)?null:castPack(cast,canopyNow,palmLevel,light,num('vignette')/100*.45)}
