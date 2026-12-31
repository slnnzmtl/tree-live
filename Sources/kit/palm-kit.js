// The console of the palm kit. The kit of a project decides what Live is: a project of palms has palm effects and nothing of the tree, on no pad, in no cue, on no key and in no picture. A project of a tree never comes here.
const kitOn=()=>!!air.table;
// The pads, in the order of the bank: the looks of the palms with no effect over them, then the effects. New ones only at the end.
const KIT_LOOKS=['Original',...PALM_LOOKS.map(([,n])=>n)],kitNames=[...KIT_LOOKS,...canopyEffects.slice(1)],KIT_KEYS='1234567890−=',KIT_TALES=28,KIT_GODS=TALE.gods+4,KIT_LIME=[.741,1,.341];
const kitFamily=n=>n<5?'#8ef04a':n<11?'#2fd0ff':n<20?'#c77dff':n<KIT_TALES||n>33?'#ffb454':'#2fd0ff',kitPad=(effect,look=palmLook)=>effect?effect+4:look==='auto'?0:1+PALM_LOOKS.findIndex(([k])=>k===look);
const kitLive=()=>kitPad(canopyNow.fx.target);
// The pad beside one, in its own bank. From one story to the next, but never into the one without an end: that is chosen by hand.
const kitBeside=(n,d)=>{const [from,many]=n<KIT_TALES?[0,KIT_TALES]:[KIT_TALES,kitNames.length-KIT_TALES],at=from+(n-from+d+many)%many;return at===KIT_GODS?kitBeside(at,d):at};
// The one that was chosen to be the next, -1 for none; nothing of it is saved.
// kitBefore: what Exit of Sleeping Gods goes back to.
let kitBarAs='',kitCue=-1,kitBefore=0,kitAt=0,kitTab='palm',kitWas=null,kitAs='',kitPadAs='',kitUiAt=0,kitZoneAs='',kitZoneMap=null;
// What the file holds while a sequence runs: the effect, look and cast that somebody chose last, not those of its steps. null: what is there.
let kitFile=null;
/** Plays a pad: it comes in within two beats. Auto goes on, and its count begins anew. own: somebody chose it, not a step. */
function kitPlay(n,own=true){
 if(own)kitFile=null;
 const F=canopyNow.fx;if(n===KIT_GODS&&kitLive()!==n)kitBefore=kitLive();if(n<5){const k=n?PALM_LOOKS[n-1][0]:'auto';if(k!==palmLook)palmPick(k)}
 const e=n<5?0:n-4;canopyPick(canopyNow,e);canopy.effect=e;F.hand=canopy.auto?canopy.bars:0;if(kitCue===n)kitCue=-1;kitShow()
}
/** What the next change plays: the cue, or what Auto takes next, or the pad after this one. */
function kitNext(){
 if(kitCue>=0)return kitCue;const at=canopyNow.fx.target;if(!canopy.auto)return kitBeside(kitLive(),1);
 const q=kitSteps();if(q.length)return stepPad(q[(kitAt+1)%q.length]);if(canopy.set==='queue')return kitBeside(kitLive(),1);
 if(canopy.set==='story')return VOICE_GROOVE[(canopyNow.voice.story+1)%VOICE_GROOVE.length]+4;const l=canopySets[canopy.set];return kitPad(l[(l.indexOf(at)+1)%l.length])
}
// Led by the music, a break or a return changes the look before its bars are over.
const kitSteps=()=>canopy.set==='queue'?canopy.steps??[]:[],kitBeats=()=>kitSteps()[kitAt]?kitSteps()[kitAt].bars*4:canopy.bars;
const kitWaits=()=>canopy.auto&&canopy.set==='story'&&!(canopyNow.fx.hand>0)&&!kitTold()&&['break','build','return','ambient'].includes(palmMood?.state)&&kitCue<0;
// A story that Auto or a step plays is let to its end: how many beats the look that was chosen has, and how many are gone. kitTold: it is a story with an end.
const kitTold=()=>taleBeats(canopyNow.fx.target)>0,kitSpan=()=>[canopyNow.fx.age+fxLeft(canopyNow,kitBeats()),canopyNow.fx.age];
const kitOver=db=>kitTold()?fxOver(canopyNow,kitBeats()):canopyNow.fx.age+db>=kitBeats();
const kitLeft=()=>{const [all,gone]=kitSpan();return canopy.auto?Math.max(1,Math.ceil(all-gone)):0};
/** The story that is seen: its number, the bar of it that plays and how many it has; null for any other look, and for the one that has no end. */
function kitTale(){
 const N=canopyNow,id=N.wow.id>=0?N.wow.id:N.fx.target,l=taleBeats(id);if(!l||N.fx.to!==id)return null;
 const all=l/4*(N.wow.id>=0?N.wow.passes:1);return {id,all,bar:1+Math.min(all-1,Math.floor(Math.max(0,N.voice.told[id]??0)/4)%all)}
}
/** What WOW wants to know of the page: see wowStep. */
function kitWowSay(){
 const fire=!!nye.run||nye.volleys.length>0,bare=canopy.set==='queue'&&!kitSteps().length,[all,gone]=kitSpan();
 return {fire,stop:fire?'New Year':holding()?'draft':black?'Blackout':nye.armed&&nyeLeft(nyeAt())>nyeFrom(nye)-10?'New Year':'',until:nye.armed?nyeFrom(nye)-nyeLeft(nyeAt()):1e9,left:kitWaits()||bare?1e9:all-gone}
}
function kitGo(){if(holding())return;if(kitCue<0&&canopy.auto&&kitSteps().length){kitTake(kitAt+1);return}const n=kitNext(),story=canopy.set==='story'&&kitCue<0&&canopy.auto;kitCue=-1;if(story)canopyNow.voice.story++;kitPlay(n)}
const kitStep=d=>{if(!holding())kitPlay(kitBeside(kitLive(),d))},kitAsk=n=>{kitCue=kitCue===n||n===kitLive()?-1:n;kitShow()};
/** Before the show takes its step: a cue comes in where Auto would have changed. */
function kitFrame(db){
 // What lies over the look for a moment is let to its end; a cue comes in then.
 if(canopyNow.wow.id>=0)return;
 if(canopy.auto&&kitSteps().length&&kitCue<0&&!autoWaits()&&kitOver(db)){kitTake(kitAt+1);return}
 if(kitCue>=0&&canopy.auto&&!autoWaits()&&kitOver(db)){const n=kitCue;kitCue=-1;kitPlay(n)}}
function kitAuto(){
 canopy.auto=!canopy.auto;const F=canopyNow.fx,l=canopySets[canopy.set];F.hand=0;F.age=0;if(canopy.auto&&kitSteps().length)kitTake(kitAt);else if(canopy.auto&&l.length&&!l.includes(F.target))canopyPick(canopyNow,l[0]);if(!canopy.auto){canopy.effect=F.target;kitFile=null}kitShow()
}
/** The keys of Live. True when it was one of them, or one that means something in a project of a tree only. */
function kitKey(e){
 if(!kitOn())return false;const i='1234567890-='.indexOf(e.key);
 // Those of a tree do nothing, with Shift neither; the rest of Shift is the background's.
 if(['KeyQ','KeyN','KeyL'].includes(e.code)||e.shiftKey&&(e.code.startsWith('Arrow')||i>=0&&!e.code.startsWith('Digit'))){e.preventDefault();return true}
 if(e.shiftKey)return false;
 if(e.code==='ArrowLeft'||e.code==='ArrowRight')kitStep(e.code==='ArrowLeft'?-1:1);else if(e.code==='KeyA')kitAuto();else if(i>=0){if(!holding())kitPlay(i)}
 else return false;e.preventDefault();return true
}
/** ⌥1 to ⌥0 play the ten stories in Live, whichever bank is open. True when it was one of them. By the place of the key, for ⌥ types another letter with it. */
function kitTaleKey(e){
 const i=/^Digit(\d)$/.exec(e.code);if(!i||!e.altKey||e.shiftKey||e.ctrlKey||e.metaKey||!kitOn()||editing||sequencing||bankEdit||document.querySelector('dialog[open]')||e.target?.isContentEditable||['INPUT','SELECT','TEXTAREA'].includes(e.target?.tagName)&&e.target.type!=='range')return false;
 e.preventDefault();if(!e.repeat&&!holding())kitPlay(KIT_TALES+(+i[1]+9)%10);return true
}
// The pads. A story says how long it is, and an eye that it plays with the creatures.
const KIT_EYE='<svg class="kitEye" viewBox="0 0 18 12" aria-hidden="true"><path d="M1 6Q9-3 17 6Q9 15 1 6Z" fill="none" stroke="currentColor" stroke-width="1.5"/><circle cx="9" cy="6" r="2.4" fill="currentColor"/></svg>',kitTalePad=(name,i)=>{const id=i-4,l=taleBeats(id);return {key:'⌥'+'1234567890'[i-KIT_TALES],long:l?l/4+' BARS':'BY HAND',eye:[TALE.hunt,TALE.mind,TALE.gods].includes(id)}};
const kitPads=kitNames.map((name,i)=>{
 const b=document.createElement('button');b.style.setProperty('--c',kitFamily(i));const T=i<KIT_TALES?null:kitTalePad(name,i);b.title=name+(T?' · '+T.key:KIT_KEYS[i]?' · '+KIT_KEYS[i]:'')+'. '+(T?.eye?'Plays with the creatures of the crowns; with Cast off, slits of light. ':'')+'⌥ click: the next one';b.innerHTML='<canvas width="192" height="108" aria-hidden="true"></canvas>'+(T?'<span class="taleSay"><b></b><span class="mono">'+T.long+(T.eye?KIT_EYE:'')+'</span><kbd>'+T.key+'</kbd></span>':'<b></b>')+'<span class="cue"></span>'+(KIT_KEYS[i]?'<kbd>'+KIT_KEYS[i]+'</kbd>':'');b.querySelector('b').textContent=name;
 b.onclick=e=>{b.blur();if(e.altKey)kitAsk(i);else if(!holding())kitPlay(i)};$(i<20?'kitPadsA':i<KIT_TALES?'kitPadsB':'kitTales').append(b);return b
});
// The moment of each effect that its small picture shows, in beats, and what the music does then.
const KIT_MOMENT={0:3,16:2.6,17:3,18:6,19:3,20:5,21:3.4,22:7,23:4.4};
/** The numbers of a small picture of one pad: the look as it is with every crown lit, whatever the show does now. */
function kitStill(n){
 const bound=boundOf(mapData),C=newCanopy(),e=n<5?0:n-4,show={...canopyShow0(),mode:'steady',effect:e},db=1/12,until=told(e)?TALE_STILL[e-TALE_FROM]:KIT_MOMENT[e]??8.4;canopySeat(C,bound);C.fx.from=C.fx.to=C.fx.target=e;
 for(let b=0;b<until;b+=db)canopyStep(C,show,{db,dt:1/30,kick:Math.exp(-5*(b%1)),high:.2,energy:1,rest:0,quiet:false,confirmed:e===19&&b<db,coming:0,held:false,at:b,bass:.5,heard:e>17&&e<20,mood:e===18?'break':e===19?'return':'',tension:0});
 const at=n>0&&n<5?PALM_LOOKS[n-1][2]:40,D={...newDirector(),layers:[{at,end:at+16,g:1,takes:4}]};return palmNumbers(mapData,mapData.table,0,[0,0,0,1],{director:D,canopy:C,show,beat:until})
}
/** The numbers of the picture that Blackout hides. */
const kitDark=()=>kitStill(kitLive());
// The zones: a picture of the palms in each, how much light they have, and how long they stay alone.
const kitZones=CANOPY_ZONES.map((name,z)=>{
 const b=document.createElement('button');b.id='cnZ-'+z;b.title=name+' alone for 8 beats. The same again ends it';b.innerHTML=`<span class="zoneHead">${name}<kbd>${'ZXV'[z]}</kbd></span><span class="zonePic" aria-hidden="true"><canvas width="240" height="135"></canvas><canvas width="240" height="135"></canvas></span><span class="zoneLv"><b></b><span class="kitBar"><i></i></span></span><span class="mono zoneNote"></span><span class="kitBar"><i></i></span>`;
 b.onclick=()=>{b.blur();canopyZone(z)};$('kitZones').append(b);const q=s=>b.querySelector(s);return {b,all:b.querySelectorAll('canvas')[0],own:b.querySelectorAll('canvas')[1],lv:q('.zoneLv b'),bar:q('.zoneLv i'),note:q('.zoneNote'),time:q('.zoneNote+.kitBar i')}
});
function kitZonePics(){
 if(kitZoneMap===mapData)return;kitZoneMap=mapData;const g=mapData?.grove,bound=boundOf(mapData);if(!g||!bound)return;
 kitZones.forEach(({all,own},z)=>{
  for(const [c,mine,ink] of [[all,false,[58,72,77]],[own,true,[189,255,87]]]){
   const img=new ImageData(240,135);for(let y=0;y<135;y++)for(let x=0;x<240;x++){const i=1920*(8*y+4)+8*x+4,s=(g.look[4*i]>>8)-1,o=g.permit[i]?bound.light[s]??-1:-1;if(o<0||mine&&bound.objects[o]?.zone!==z)continue;img.data.set([...ink,255],4*(240*y+x))}
   c.getContext('2d').putImageData(img,0,0)
  }
 })
}
/** How much light the crowns of a zone have, 0 to 1. A look that is played by voices has its own dark. */
function kitLevels(){
 const N=canopyNow,F=N.fx,b=voiced(F.to)&&N.stage?voiceBlock(F.to,N,N.stage):null,l=[0,0,0];
 for(const n of N.nodes){const v=n.level*(b&&N.stage[n.i]?Math.max(0,Math.min(1,b[8*n.i])):1);l[n.zone]=Math.max(l[n.zone],v)}return l
}
/** What the picture on the console is, and apart from it what the audience gets: a rehearsal is only seen here, and Blackout comes before it. Every frame, so that it is never wrong for a moment. */
function kitLabel(s=outputState()){
 const test=nyeApart()&&s.what==='Program',name=test?'REHEARSAL · PREVIEW ONLY':s.what.toUpperCase(),to=s.what==='Blackout'?'OUTPUT IS BLACK':!test?s.to.toUpperCase()+' · 1920 × 1080':s.to==='Preview only'?'NO OUTPUT RUNS':lost?'OUTPUT IS LOST':'OUTPUT GOES ON · '+kitNames[kitLive()].toUpperCase();
 if($('kitProg').textContent!==name){$('kitProg').textContent=name;$('kitProg').classList.toggle('hold',name!=='PROGRAM')}if($('kitTo').textContent!==to)$('kitTo').textContent=to;
 // Which bar of a story plays; not over a rehearsal or Blackout, which hide it.
 const t=name==='PROGRAM'&&canopyNow.solo<0?kitTale():null,bar=t?t.bar+'/'+t.all:'';if(kitBarAs!==bar){kitBarAs=bar;$('kitBar').hidden=!t;if(t){$('kitBar').querySelector('b').textContent='BAR '+t.bar+' / '+t.all;kitSegs($('kitBar').querySelector('span'),t)}}
}
const kitSegs=(box,t)=>box.replaceChildren(...Array.from({length:t.all},(_,i)=>{const s=document.createElement('i');s.classList.toggle('on',i<t.bar);return s}));
/** The button of WOW: off, on, listening, the bar it plays, or why it waits. It keeps its width. */
function kitWowText(){const W=canopyNow.wow,t=W.id>=0?kitTale():null;return W.id>=0?t?'bar '+t.bar+' / '+t.all:'comes':!W.on?'off':W.why?'waits: '+W.why:W.rest>0?'on':'listens'}
/** Draws what has changed; now: the time of the frame, for what changes with every beat. */
function kitShow(now){
 const on=kitOn();if(on!==(kitWas??false))showLayout();if(on&&sequencing)kitSeqShow();if(!on||editing||sequencing)return;kitLabel();if(now){if(now-kitUiAt<90)return;kitUiAt=now}
 const N=canopyNow,F=N.fx,live=kitLive(),wait=kitWaits(),next=kitNext(),left=kitLeft(),stop=holding(),cued=kitCue>=0,bare=canopy.auto&&canopy.set==='queue'&&!kitSteps().length&&!cued,count=stop?'WAITS FOR PROGRAM':bare?'NO STEPS YET':cued&&!canopy.auto?'CUED · GO':!canopy.auto?'GO OR A CLICK':wait?'WITH THE MUSIC':(paused?'PAUSED · ':'IN ')+left+(left===1?' BEAT':' BEATS');
 const wow=N.wow.id>=0,tale=wow?kitTale():null,seen=wow?N.wow.id+4:live,say=kitWowText(),key=[live,next,wait,cued,count,canopy.auto,canopy.bars,canopy.set,kitAt,seen,say,canopy.cast==='off',kitTab].join();
 if(key!==kitAs){
  kitAs=key;$('kitLiveName').textContent=kitNames[seen];$('kitLiveTag').textContent=wow?'WOW':'LIVE';$('kitCue').classList.toggle('wow',wow);$('kitBackName').textContent=wow?kitNames[live]:'';$('kitExit').hidden=wow||live!==KIT_GODS;$('kitExit').title='Back to '+kitNames[kitBefore];if(tale){$('kitWowBar').querySelector('.mono').textContent='BAR '+tale.bar+' / '+tale.all;kitSegs($('kitWowBar').querySelector('.segs'),tale)}
  $('kitWow').querySelector('.mono').textContent=say;$('kitWow').classList.toggle('on',N.wow.on||wow);$('kitWow').setAttribute('aria-pressed',N.wow.on);
  $('kitTabTales').classList.toggle('lit',seen>=KIT_TALES&&kitTab!=='tales');$('kitTabPalm').classList.toggle('lit',seen<KIT_TALES&&kitTab==='tales');$('kitCastSay').textContent=canopy.cast==='off'?'CAST OFF · SLITS OF LIGHT':'WITH CAST';$('kitNextName').textContent=wait?'The music decides':kitNames[next];$('kitNextTag').textContent=cued?'CUED':'NEXT';$('kitWhen').textContent=count;$('kitUncue').hidden=!cued;$('kitGo').disabled=stop;$('kitInspect').textContent='INSPECTOR · '+kitNames[seen].toUpperCase();
  const c=$('kitNextStill').getContext('2d');c.clearRect(0,0,192,108);if(!wait)c.drawImage(kitPads[next].querySelector('canvas'),0,0);
  kitPads.forEach((b,i)=>{const a=i===seen,x=i===next&&!wait&&!a,under=wow&&i===live&&!a;b.classList.toggle('active',a);b.classList.toggle('next',x);b.classList.toggle('under',under);b.setAttribute('aria-pressed',a);b.querySelector('.cue').textContent=a?wow?'WOW':'LIVE':under?'BACK TO':x?cued?'CUED':'NEXT':''});
  active('cnAuto',canopy.auto);$('cnAuto').setAttribute('aria-pressed',canopy.auto);for(const n of canopyBars){active('cnB-'+n,canopy.bars===n);$('cnB-'+n).setAttribute('aria-pressed',canopy.bars===n)}$('cnSet').value=canopy.set;for(const n of canopyBars)$('cnB-'+n).disabled=kitSteps().length>0;
 }
 $('kitWhenBar').style.width=(canopy.auto&&!wait&&!stop&&!bare?(([all,gone])=>Math.min(100,100*gone/all))(kitSpan()):0).toFixed(1)+'%';
 kitZonePics();const l=kitLevels(),solo=N.solo,rest=Math.max(1,Math.ceil(8-(N.beat-N.soloAt))),zone=JSON.stringify([l.map(v=>Math.round(v*100)),solo,rest,stop]);
 if(zone!==kitZoneAs){
  kitZoneAs=zone;kitZones.forEach((o,z)=>{const v=Math.round(l[z]*100),a=solo===z;o.b.classList.toggle('up',v>50);o.b.classList.toggle('active',a);o.b.setAttribute('aria-pressed',a);o.b.disabled=stop;o.lv.textContent=v;o.bar.style.width=v+'%';o.own.style.opacity=.3+.7*l[z];o.note.textContent=a?'SOLO · '+rest+(rest===1?' BEAT LEFT':' BEATS LEFT'):solo>=0?'WAITS':'TAP · SOLO 8 BEATS';if(a)o.time.style.width=rest/8*100+'%'});
  $('kitSoloTag').hidden=solo<0;$('kitSoloTag').textContent=solo<0?'':'SOLO '+CANOPY_ZONES[solo].toUpperCase()+' · '+rest+(rest===1?' BEAT LEFT':' BEATS LEFT')
 }
 const pad=[back.on,back.mode,cre.on,cre.kind].join();
 if(pad!==kitPadAs){kitPadAs=pad;$('kitBackSay').textContent=backNames.length+' · '+(back.on?'on':'off')}
}
// A small picture that has come: the cue strip shows the same one.
function kitStillDone(n){kitAs='';for(const c of document.querySelectorAll('#kitSeq canvas[data-n="'+n+'"]'))kitCopy(c);if(n===kitNext())kitShow()}
function kitTabs(k){kitTab=k;kitAs='';const b=k==='back',t=k==='tales';$('kitPads').hidden=k!=='palm';$('kitTales').hidden=!t;$('kitBack').hidden=!b;$('kitLegend').hidden=b;$('kitLegend').classList.toggle('tales',t);$('kitBackTools').hidden=!b;$('kitSetBox').hidden=b;for(const [id,on] of [['kitTabPalm',!b&&!t],['kitTabTales',t],['kitTabBack',b]]){active(id,on);$(id).setAttribute('aria-selected',on)}}
$('kitTabPalm').onclick=()=>{$('kitTabPalm').blur();kitTabs('palm');kitShow()};$('kitTabTales').onclick=()=>{$('kitTabTales').blur();kitTabs('tales');kitShow()};$('kitTabBack').onclick=()=>{$('kitTabBack').blur();kitTabs('back')};kitTabs('palm');$('kitCount').textContent=KIT_TALES;$('kitTaleCount').textContent=kitNames.length-KIT_TALES;
$('kitWow').onclick=()=>{$('kitWow').blur();wowTurn(canopyNow);kitShow()};$('kitExit').onclick=()=>{$('kitExit').blur();if(!holding())kitPlay(kitBefore)};
$('kitGo').onclick=()=>{$('kitGo').blur();kitGo()};$('kitUncue').onclick=()=>{kitCue=-1;kitShow()};
$('cnAuto').onclick=()=>{$('cnAuto').blur();kitAuto()};for(const n of canopyBars)$('cnB-'+n).onclick=()=>{$('cnB-'+n).blur();canopy.bars=n;kitShow()};
$('cnSet').onchange=e=>{canopy.set=e.target.value;if(kitFile)canopy.cast=kitFile.cast;kitFile=null;const l=canopySets[canopy.set];canopyNow.fx.hand=0;canopyNow.fx.age=0;if(canopy.auto&&kitSteps().length)kitTake(0);else if(canopy.auto&&l.length&&!l.includes(canopyNow.fx.target))canopyPick(canopyNow,l[0]);e.target.blur();kitShow()};
const kitDrawer=on=>{document.body.classList.toggle('kit-more',on);active('kitMore',on);$('kitMore').setAttribute('aria-expanded',on);if(on){if(!$('treePane').hidden||!heads.some(b=>!$(b.dataset.pane).hidden))showPane('fxPane');fillBars()}};
$('kitMore').onclick=()=>{$('kitMore').blur();kitDrawer(!document.body.classList.contains('kit-more'))};
const kitOutOpen=on=>{$('kitOut').hidden=!on;$('air').setAttribute('aria-expanded',on)};
addEventListener('pointerdown',e=>{if(!kitOn())return;if($('air').contains(e.target)){kitOutOpen($('kitOut').hidden);return}if(!$('kitOut').hidden&&!$('kitOut').contains(e.target))kitOutOpen(false)},true);
addEventListener('keydown',e=>{if(e.code==='Escape'&&kitOn()&&!document.querySelector('dialog[open]')){kitOutOpen(false);if(!editing&&!sequencing)kitDrawer(false)}});
$('beatNo').addEventListener('click',()=>{if(kitOn())$('resetBeat').click()});
// What the shared parts of the page say in this kit: a selector, the text, the title. '' leaves one as it is.
const KIT_WORDS=[['#gapWord','Gap around the palms',''],['#gapBox','','A dark margin between the palms and the background'],['#backGap','','A dark margin between the palms and the background. Double-click to reset'],['#creBlk>.blkHead>.note','one over all the crowns · C',''],['[data-cre="mood:prowl"]','','Sets out every 4 beats, on the beat'],['[data-cre="surface:wood"]','Palms only','On the lit parts of the applied map and nowhere else'],['#backInside','On the palms, not around them','The background lights the palms of the map, and nothing beside them. The gap does not count then'],['#hitNote','light from the middle of every crown · D',''],['#bassNote','From bass: at most once a bar, needs the sound input or “Demo”.',''],['#flashWord','','“Tint” flashes in the colour of the kit. “Picture” flashes the palms themselves, without a fill'],['#stageNote','The background answers the music: a kick, a break, the tension before a drop, the drop, and the act of the creature. An experiment, off at 0%.',''],['#fileNote','Effects, sequence, backgrounds, accents and tempo in one file. The mask is saved separately. The strobe is always off after loading.',''],['#step1','','Photo of the palms'],['#step5 b','4',''],['#step5','','On the palms']];
let kitSaid=null;
function kitWords(on){
 if(!on){for(const [el,node,text,title] of kitSaid??[]){if(node)node.data=text;if(title===null)el.removeAttribute('title');else el.title=title}kitSaid=null;return}
 kitSaid??=KIT_WORDS.map(([q,text,title])=>{const el=document.querySelector(q),node=[...el.childNodes].find(n=>n.nodeType===3&&n.data.trim()),was=[el,node,node?.data,el.getAttribute('title')];if(text)node.data=text;if(title)el.title=title;return was})
}
/** Puts the parts of the page where this kit has them, and back. Only what is somewhere else is moved; the picture of the output never is. */
const kitHomes=new Map;let kitPane='';
function kitMove(id,box,before=null){
 const el=typeof id==='string'?$(id):id;if(!kitHomes.has(el)){const c=document.createComment('kit');el.before(c);kitHomes.set(el,c)}
 if(el.parentNode!==box||before&&el.nextElementSibling!==before)box.insertBefore(el,before)
}
function kitBack(){for(const [el,c] of kitHomes)if(c.nextSibling!==el)c.after(el);kitHomes.forEach(c=>c.remove());kitHomes.clear()}
function kitLayout(){
 const on=kitOn(),live=on&&!editing&&!sequencing,body=document.body.classList,first=on&&!kitWas,open=heads.find(b=>!$(b.dataset.pane).hidden)?.dataset.pane;kitWas=on;body.toggle('kit-palm',on);body.toggle('kit-live',live);
 for(const id of ['kitPanel','kitCue','kitBank'])$(id).hidden=!live;
 if(!on){if(kitHomes.size){kitBack();kitWords(false);if(kitPane)showPane(kitPane);kitPane='';sumKey='';kitDrawer(false);kitOutOpen(false);$('beatNo').title='';const l=$('strobeTargets').children;l[0].textContent='Tree';l[1].hidden=false;$('hit').title='A wave from the trunk to the branches'}return}
 const H=$('kitHeader'),flash=$('strobeTargets').children;
 if(first){
  kitPane=open??'';kitTabs('palm');kitWords(true);sumKey='';flash[0].textContent='Palms';flash[1].hidden=true;$('hit').title='A burst of light from the middle of every crown';
  for(const el of [document.querySelector('header>strong'),document.querySelector('.proj'),$('kitBadge'),document.querySelector('.tabs'),document.querySelector('.bpm'),document.querySelector('.tempoKeys'),document.querySelector('.phraseBox'),$('soundChip'),$('air'),$('masterBar'),$('black')]){kitMove(el,H);H.append(el)}
  for(const id of ['projSave','keysBtn'])kitMove(id,$('projMenu'));for(const id of ['syphon','screen','pause'])kitMove(id,$('kitOut'));
  kitMove(document.querySelector('.hits'),$('kitHits'),$('kitMore'));kitMove('creBar',$('kitCrew'));kitMove('backBank',$('kitBack'));kitMove('backOn',$('kitBackTools'));kitMove($('backGain').closest('.sl'),document.querySelector('#backPane .look'),document.querySelector('#backPane .look').firstElementChild);
  // Quick Mix is not in this kit: what was pinned to it is at its own place in Settings.
  for(const {el,place} of mixParts.values())if(place&&el.closest('.quick'))kitMove(el,place.parentNode,place);
  $('beatNo').title='Click on the first beat of the music: the phrase begins there';if(!$('treePane').hidden)showPane('fxPane')
 }
 if(live){if($('msg').parentNode!==$('gpu').parentNode)$('gpu').parentNode.append($('msg'))}else document.querySelector('article').append($('msg'));
 // In the other tabs the New Year stays in sight.
 if(live)kitMove('nyeBar',$('kitPanel'),$('kitHits'));else kitMove('nyeBar',$('top'),$('draftBar'));
 if(!live){kitDrawer(false);kitOutOpen(false)}kitAs=kitZoneAs=kitPadAs='';canopyAs=''
}

// The sequence of the palm kit: steps one after the other, each an effect with its bars, and what it does with the crowns. It is saved with the project, and a change counts at once for what is still to come. kitPick: the step that is being edited.
let kitPick=0,kitSeqAs='';
const stepPad=q=>kitPad(q.effect,q.look),padStep=n=>n<5?{effect:0,look:n?PALM_LOOKS[n-1][0]:'auto'}:{effect:n-4,look:'auto'};
const kitCopy=c=>{const x=c.getContext('2d');x.clearRect(0,0,192,108);x.drawImage(kitPads[+c.dataset.n].querySelector('canvas'),0,0)};
/** Plays step i of the sequence; after the last comes the first. */
function kitTake(i){
 const l=kitSteps(),q=l[i%l.length];if(!q)return;kitFile??={effect:canopy.effect,look:palmLook,cast:canopy.cast};const cast=kitFile.cast;kitAt=i%l.length;kitPlay(stepPad(q),false);
 if(q.cast&&q.cast!==canopy.cast){canopyCast(q.cast);kitFile.cast=cast}
 // The side of the step before may end in this very frame.
 if(q.solo!==null){canopyNow.solo=-1;canopySolo(canopyNow,q.solo)}if(q.focus)canopyFocus(canopyNow)
}
function kitEdit(f){const l=canopy.steps??[];f(l);if(l.length)canopy.steps=l;else delete canopy.steps;kitPick=Math.max(0,Math.min(kitPick,l.length-1));kitAt=Math.max(0,Math.min(kitAt,l.length-1));kitSeqAs='';kitSeqShow()}
const kitChoice=(box,list,set)=>{for(const [name,v] of list){const b=document.createElement('button');b.textContent=name;b.dataset.v=String(v);b.onclick=()=>{b.blur();kitEdit(l=>{if(l[kitPick]){l[kitPick][set]=v;if(set==='solo'&&v!==null)l[kitPick].focus=false}})};$(box).append(b)}};
kitChoice('kitStepBars',kitStepBars.map(n=>[n,n]),'bars');kitChoice('kitStepSolo',[['None',null],...CANOPY_ZONES.map((n,z)=>[n,z])],'solo');kitChoice('kitStepCast',[['As it is',null],['All','all'],['Main trio','trio'],['Off','off']],'cast');
kitNames.forEach((name,i)=>{if(i===KIT_GODS)return;const b=document.createElement('button');b.style.setProperty('--c',kitFamily(i));b.innerHTML='<canvas width="192" height="108" data-n="'+i+'" aria-hidden="true"></canvas><span></span>';b.querySelector('span').textContent=name;b.onclick=e=>{b.blur();if(!e.altKey&&(canopy.steps?.length??0)>=64)return say('A sequence has 64 steps at most.');kitEdit(l=>{if(e.altKey){if(l[kitPick])Object.assign(l[kitPick],padStep(i))}else{const at=l.length?kitPick+1:0;l.splice(at,0,{...padStep(i),bars:8,solo:null,focus:false,cast:null});if(kitAt>=at&&l.length>1)kitAt++;kitPick=at}})};$('kitSeqPads').append(b)});
function kitSwap(d){kitEdit(l=>{const j=kitPick+d;if(!l[j]||!l[kitPick])return;[l[j],l[kitPick]]=[l[kitPick],l[j]];if(kitAt===j)kitAt=kitPick;else if(kitAt===kitPick)kitAt=j;kitPick=j})}
/** Takes the chosen step out. When it is the one that plays, the next begins. */
function kitDrop(){const i=kitPick,ran=canopy.auto&&i===kitAt&&kitSteps().length>0;kitEdit(l=>{if(!l.length)return;l.splice(i,1);if(kitAt>i)kitAt--});if(ran&&kitSteps().length)kitTake(i)}
$('kitStepUp').onclick=()=>kitSwap(-1);$('kitStepDown').onclick=()=>kitSwap(1);$('kitStepDel').onclick=()=>{$('kitStepDel').blur();kitDrop()};$('kitStepCopy').onclick=()=>{if((canopy.steps?.length??0)<64)kitEdit(l=>{if(l[kitPick]){l.splice(kitPick+1,0,{...l[kitPick]});if(kitAt>kitPick)kitAt++;kitPick++}})};
$('kitStepFocus').onclick=()=>{$('kitStepFocus').blur();kitEdit(l=>{const q=l[kitPick];if(q&&(q.focus=!q.focus))q.solo=null})};
$('kitSeqAll').onclick=()=>{if(canopy.steps?.length&&confirm('Take all '+canopy.steps.length+' steps out?'))kitEdit(l=>l.splice(0))};
$('kitSeqPlay').onclick=()=>{$('kitSeqPlay').blur();if(!canopy.steps?.length||holding())return;canopy.set='queue';canopy.auto=true;kitTake(kitPick);kitSeqShow()};
function kitSeqKey(e){
 if(e.code==='KeyB'||e.code==='Space'||e.code==='KeyT'||e.code==='Slash'){shortcut(e);return}if(document.querySelector('dialog[open]')||e.ctrlKey||e.metaKey||e.altKey||['INPUT','SELECT'].includes(e.target?.tagName))return;
 if(e.code==='ArrowLeft'||e.code==='ArrowRight'){e.preventDefault();kitPick=Math.max(0,Math.min((canopy.steps?.length??1)-1,kitPick+(e.code==='ArrowLeft'?-1:1)));kitSeqAs='';kitSeqShow()}else if((e.code==='Delete'||e.code==='Backspace')&&!e.repeat){e.preventDefault();kitDrop()}
}
function kitSeqShow(){
 const l=canopy.steps??[],runs=canopy.auto&&canopy.set==='queue'&&l.length>0,q=l[kitPick],bars=l.reduce((n,s)=>n+s.bars,0),key=JSON.stringify([l,runs,kitAt,kitPick,holding()]);
 if(key!==kitSeqAs){
  kitSeqAs=key;$('kitSeqSay').textContent=!l.length?'EMPTY':l.length+(l.length===1?' STEP · ':' STEPS · ')+bars+' BARS · '+(runs?'RUNS':'WAITS');
  $('kitSteps').replaceChildren(...l.map((s,i)=>{const b=document.createElement('button'),n=stepPad(s),more=[s.bars+' BARS',s.solo===null?'':CANOPY_ZONES[s.solo].toUpperCase(),s.focus?'FOCUS':'',s.cast?'CAST '+s.cast.toUpperCase():''].filter(Boolean).join(' · ');b.style.setProperty('--c',kitFamily(n));b.style.setProperty('--n',s.bars);b.innerHTML='<canvas width="192" height="108" data-n="'+n+'" aria-hidden="true"></canvas><b></b><span class="mono"></span><i class="run"></i>';b.querySelector('b').textContent=kitNames[n];b.querySelector('span').textContent=more;b.title=kitNames[n]+' · '+more;b.classList.toggle('live',runs&&i===kitAt);b.setAttribute('aria-pressed',i===kitPick);b.onclick=()=>{b.blur();kitPick=i;kitSeqAs='';kitSeqShow()};return b}));
  for(const c of document.querySelectorAll('#kitSeq canvas'))kitCopy(c);
  $('kitStepName').textContent=q?kitPick+1+'. '+kitNames[stepPad(q)]:'No step';for(const c of $('kitStepEdit').children)if(c.id!=='kitStepName')c.classList.toggle('gone',!q);$('kitSeqPlay').disabled=!q||holding();
  if(q){for(const [box,v] of [['kitStepBars',q.bars],['kitStepSolo',q.solo],['kitStepCast',q.cast]])for(const b of $(box).children){b.classList.toggle('active',b.dataset.v===String(v));b.setAttribute('aria-pressed',b.dataset.v===String(v))}active('kitStepFocus',q.focus);$('kitStepFocus').setAttribute('aria-pressed',q.focus)}
 }
 const run=runs&&$('kitSteps').children[kitAt]?.querySelector('.run');if(run)run.style.width=(([all,gone])=>Math.min(100,100*gone/all))(kitSpan()).toFixed(1)+'%'
}
