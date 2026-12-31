// The page's side of the New Year, see nye.js: the clocks, the bar in Live, the key, and who gets to see a rehearsal. For a project of palms only.
// Nothing of it is saved: it is disarmed whenever the page is loaded.
const nye=newNye(),nyeAt=()=>({wall:Date.now(),mono:performance.now()});let nyeAs='',nyeSound=false,nyeDense=.5;
/** Where the numbers go on a map and who takes part, found once for each map. */
const nyeOf=map=>map?.grove?map.nye??={place:nyePlace(map.grove,boundOf(map).light.map(o=>o>=0)),stage:(s=>({...s,...nyeRibs(map.grove,boundOf(map),s.hubs)}))(nyeStage(map.grove,boundOf(map)))}:null;
/** The map the console speaks of. A draft on the output shows no New Year, and while the mask is dragged there is a new one every moment: finding the place of the numbers on each would hold the frames up, so the applied map answers. */
const nyeMap=()=>draftOut&&air.map?.grove?air.map:mapData;
/** Before anything is drawn, also in a pause: midnight does not wait. */
function nyeFrame(dt){
 // Another project without palms has no New Year, and must not find itself in one.
 if(!air.table&&(nye.armed||nye.run||nye.volleys.length)){if(nye.armed)say('Midnight is disarmed: this project has no palms.');nyeCancel(nye)}
 nyeStep(nye,nyeAt());const to=nyeSound&&(sharp||native||demo)?Math.min(1,.25+.6*levels[2]+.35*levels[0]):.5;nyeDense+=(to-nyeDense)*(1-Math.exp(-dt*4));
 // What midnight does with the creatures and the background, in a pause too. They are on the output, so a rehearsal and a draft leave them alone.
 const live=nye.run==='midnight'&&!holding(),at=live&&nyeOf(mapData)?.stage;canopyNow.night=at?i=>nyeEye(nye,at,i):null;canopyNow.copper=at?nyeCopper(nye):0;
 if(uiNow)nyeShow()
}
/** Whether the console now shows a rehearsal, which never reaches an output. */
const nyeApart=()=>nye.run==='rehearsal';
/** While midnight runs, from the frozen time on, nothing changes by itself; the clocks of the show go on, and it comes back as it is by then. */
const autoWaits=()=>holding()||nye.run==='midnight'&&nye.t>=NYE.in&&!!mapData?.grove;
/** The New Year in the numbers of a frame, or the numbers as they were. out: they are for the output. Blackout, Master, the test pictures and a draft on the output come first: then it draws nothing. */
function nyeInto(a,out=false){
 if(!a||a[PALM_AIM]>.5||palmWhite||holding()||nye.run===''&&!nye.volleys.length)return a;
 const light=outLevel(0),map=mapData,own=out&&nyeApart()?{...nye,t:null}:nye;if(!light||own.t===null&&!own.volleys.length)return a;
 const {place,stage}=nyeOf(map),bound=boundOf(map);
 if(!nyeNumbers(a,own,place,stage,light,{mono:performance.now(),dense:nyeDense,rim:num('vignette')/100*.45,cast:canopy.cast!=='off'}))return a;
 bound.objects.forEach((o,i)=>a.set([...o.centre,o.gain],PALM_HUB+4*i));bound.light.forEach((o,i)=>{a[PALM_LIGHT+i]=o+1});
 // What is covered need not be drawn.
 if(a[PALM_NYE]>=1&&!(own.finale&&own.t>=NYE.wake))a[PALM_LEVEL]=a[PALM_DIM]=0;return a
}
/** What would keep midnight from the audience, or meets it, as a list of words. */
function nyeBlocks(){
 const o=[],N=canopyNow;if(black)o.push('Blackout is on');if(holding())o.push('the output shows '+outputState().what.toLowerCase());if(venueDark)o.push('the map is not on the output');if(!master)o.push('Master is at 0');
 if(outputState().to==='Preview only')o.push('no output is running');else if(lost)o.push('the output is lost');
 if(N.solo>=0)o.push('a side is on Solo: midnight covers it');if(N.focus)o.push('Focus is on: midnight covers it');if(Object.values(N.hold).some(v=>v))o.push('Hold is on: it stays on after midnight');
 const p=nyeOf(nyeMap())?.place;if(!nyeOf(nyeMap())?.stage.crowns.length)o.push('no crown on this map has light: there is no place for fireworks');if(!nye.plain&&(!p||p.poor))o.push('the numbers can hardly be read on this map: choose “Fireworks only”');return o
}
const nyePhase=(t,N)=>t<NYE.in?'Last minute':t<NYE.first?'Time Freeze':t<0?'Countdown':t<NYE.willow?'Fireworks':t<NYE.show?'Gold Willow':N.finale&&t>=NYE.end?'Second birth':'Back to the show';
/** The section of the console. Its first button is the one thing to do in each state; the other two say what is locked. */
function nyeShow(){
 const on=!!air.table&&!!mapData?.grove;if(!on){if(nyeAs!=='off'){nyeAs='off';$('nyeBar').hidden=true}return}
 const left=-nyeLeft(nyeAt()),t=nye.t,p=nyeOf(nyeMap()).place,stop=nyeBlocks(),shots=nye.volleys.length>0,past=(n,h)=>n<0?'T−'+nyeWord(Math.ceil(-n),h):'+'+nyeWord(n,false);
 const state=nye.run==='midnight'?'live':nye.run||(nye.missed?'missed':nye.armed?'armed':'off');
 const [name,time,first,second,third]={off:[nye.played?'DONE':left>0?'OFF':'PAST',left>0?past(-left):'—','Arm midnight',shots?'Stop':'Rehearse 10s','Fireworks'],rehearsal:['REHEARSAL','TEST '+(t<0?nyeWord(Math.ceil(-t),false):past(t)),'Cancel test','Preview only','No output'],
  armed:['ARMED',past(-left),'Disarm','Test locked','Clock ready'],live:['LIVE',t===null?'':t<0?past(t):(nyeText(t)&&!nye.plain?nyeText(t)+' ':'')+past(t),'Cancel cue',t===null?'':nyePhase(t,nye),t!==null&&t<NYE.in?'Auto goes on':'Auto held'],missed:['MISSED','It did not run','Clear','Test locked','Asleep or late']}[state];
 const key=[state,name,time,second,stop.join(),nyeSound,nye.plain,nye.intro,nye.finale,!p,left>0].join('|');if(key===nyeAs)return;nyeAs=key;$('nyeBar').hidden=false;$('nyeBar').dataset.state=state;
 $('nyeName').textContent='NYE / '+name;$('nyeTime').textContent=time;$('nyeMain').textContent=first;$('nyeTry').textContent=second;$('nyeVol').textContent=third;
 $('nyeMain').disabled=state==='off'&&left<=0;$('nyeTry').disabled=$('nyeVol').disabled=state!=='off';
 $('nyeStop').hidden=!stop.length;$('nyeStop').textContent='⚠ '+stop.length;$('nyeStop').title=stop.length?'Before midnight: '+stop.join('; ')+'.':'';
 const b=$('nyePlain');b.textContent=nye.plain?'Fireworks only':p?'Numbers '+Math.round(Math.min(...Object.values(p.cover))*100)+'%':'No place';b.classList.toggle('poor',!nye.plain&&(!p||p.poor));b.setAttribute('aria-pressed',nye.plain);
 b.title=(p?'On lit leaves: '+Object.entries(p.cover).map(([k,v])=>k+' '+Math.round(v*100)+'%').join(', ')+'. ':'')+'Click for '+(nye.plain?'the numbers and the year':'fireworks only, without numbers');sw('nyeSnd',nyeSound);sw('nyeIntro',nye.intro);sw('nyeLong',nye.finale);$('nyeIntro').disabled=$('nyeLong').disabled=nye.run!==''
}
function nyeShoot(){if(!air.table||!mapData?.grove)return;if(!nyeVolley(nye,nyeAt()))say(nye.armed?'Midnight is armed: fireworks by hand are locked until it is disarmed.':'A rehearsal runs: fireworks by hand are locked until it ends.');nyeShow()}
// The second half of a double-click on “Cancel” must not start anything: for a second after a stop the same button only rests.
let nyeRest=-1e9;const nyeAgain=e=>e?.detail>1||performance.now()-nyeRest<1000;
const nyeEnd=()=>{nyeRest=performance.now();nyeCancel(nye);nyeShow();kitShow()};
$('nyeMain').onclick=e=>{
 $('nyeMain').blur();if(nye.run||nye.armed||nye.missed)nyeEnd();else if(nyeAgain(e))return;
 else if(!nyeArm(nye,nyeAt()))say('Midnight has passed on this computer’s clock.');
 // Solo, Hold and Focus are somebody’s wish: it is said, and they stay.
 else{const l=nyeBlocks();if(l.length)say('Armed. '+l[0][0].toUpperCase()+l[0].slice(1)+(l.length>1?', and '+(l.length-1)+' more: see ⚠':'')+'.')}
 nyeShow()
};
$('nyeTry').onclick=e=>{$('nyeTry').blur();if(nye.volleys.length)nyeEnd();else if(!(e?.detail>1))nyeRehearse(nye,nyeAt(),e?.altKey?nyeFrom(nye):NYE.first);nyeShow()};
$('nyeVol').onclick=()=>{$('nyeVol').blur();nyeShoot()};$('nyePlain').onclick=()=>{$('nyePlain').blur();nye.plain=!nye.plain;nyeShow()};
$('nyeSnd').onclick=()=>{$('nyeSnd').blur();nyeSound=!nyeSound;nyeShow()};
$('nyeIntro').onclick=()=>{$('nyeIntro').blur();nye.intro=!nye.intro;nye.since=nyeAt().mono;nyeShow()};$('nyeLong').onclick=()=>{$('nyeLong').blur();nye.finale=!nye.finale;nyeShow()};
/** ⇧P stops everything and disarms, from every tab, list and open card, as Blackout does. True when it was that. */
function nyeStopKey(e){if(e.code!=='KeyP'||!e.shiftKey||!air.table||e.ctrlKey||e.metaKey||e.altKey||e.target?.type==='text'||e.target?.isContentEditable||!(nye.armed||nye.run||nye.missed||nye.volleys.length))return false;e.preventDefault();const was=nye.armed;nyeEnd();if(was)say('Midnight is disarmed.');return true}
/** The key of Live: P a volley. */
function nyeKey(e){if(e.code!=='KeyP'||e.shiftKey||!air.table||editing||document.querySelector('dialog[open]')||e.target?.isContentEditable)return false;e.preventDefault();nyeShoot();return true}
