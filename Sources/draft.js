// Two maps: the one on the output (air) and the one being edited (m and orbs, with draftMap as its computed map).
// outMode is what the output shows while Map is open: program (the applied map, and the show runs on), or the draft as draft (the scene), outline or white. Only “Apply map” changes the applied map.
// Wood, circles and the computed map always change together. rev grows with every request, so an answer that is late never replaces a newer map.
// mapText is a mask without its locks: they are for the editor, and change nothing on the output.
const circlesOf=o=>({count:o.count,size:o.size,manual:copy(o.manual)}),mapText=x=>JSON.stringify(x,(k,v)=>k==='lock'?undefined:v),maskText=x=>mapText(projectMask(x));
// palms is the table of the palms being edited, null for a tree; the applied one is air.table. The intensity in it is not used, see palmPower.
let palms=null;const tableText=t=>JSON.stringify(t&&{...t,intensity:0});
// venueDark: a project came in where palms are, or were. Nothing of the map before may be seen again, so the output is black until its own is there. venue counts them, for the Mac app.
// mapFailed: the request that could not be answered. It is made again when somebody presses “Apply map”, and not before. draftNews: what the user has to know about the draft of a project that was opened.
let venueDark=false,venue=0,mapFault='',mapFailed='',draftNews='';
let air={mask:projectMask(m),circles:null,list:[],map:null,table:null},airBefore=null,draftMap=null,draftText='',outMode='program',wantApply='',leaving=false;
let worker,working=null,jobs={air:null,draft:null},latest='',epoch=0,barShownAs='',barAt=0;
// While the output shows the draft, scenes and backgrounds wait, so that nothing but the edit changes on the tree.
const holding=()=>outMode!=='program';
// Is what is edited, or what is on the output, a project of palms?
const palmGrove=()=>!!(onDraft()?draftMap:air.map)?.grove;
// Until the first map of the draft is computed, the output keeps its picture.
const onDraft=()=>holding()&&!!draftMap;
const edits=()=>maskText(m)+JSON.stringify(circlesOf(orbs))+tableText(palms);
const hasDraft=()=>edits()!==mapText(air.mask)+JSON.stringify(air.circles)+tableText(air.table);
// The wood and the circles on the output.
const airMask=()=>onDraft()?m:air.mask;
// What is shown belongs to the map that is out, also while another one is on its way, and when that was refused. A map that was applied carries its mask and its circles along in shown; draftOut says that the map that is out is one of the draft.
let circlesShown=[],draftOut=false;
const draftSeen=()=>onDraft()&&draftOut;
const airCircles=()=>{if(draftSeen()){circlesShown=orbList.slice();return {count:orbs.count,list:orbList}}return {count:circlesShown.length,list:circlesShown}};

// One request at a time. A newer draft takes the place of one that still waits.
function queueField(){
 const text=jobText(m,palms);if(text===latest)return;latest=text;
 // The project's own map is on its way and is the draft too.
 if([jobs.air,working].some(j=>j?.air&&j.epoch===epoch&&j.text===text)){jobs.draft=null;return}
 jobs.draft={text,epoch};pump()
}
function pump(){
 const j=working?null:jobs.air||jobs.draft;$('mapStatus').textContent=working||j?'Map busy…':mapFault?'Map fault':'Map ready';$('mapStatus').title=mapFault;if(!j)return;
 jobs[j.air?'air':'draft']=null;working=j;const ask=JSON.parse(j.text);
 if(worker)worker.postMessage({...ask,png:!!(bridge&&syphon)});else setTimeout(()=>{let r;try{r=mapsOf(ask)}catch(e){r={error:e.message}}accept(r)},0)
}
function accept(data){
 const j=working;working=null;
 // The answer for a project that is no longer open is dropped.
 if(j&&j.epoch===epoch&&data.error)refuse(j,data.error);
 else if(j&&j.epoch===epoch){
  mapFault=mapFailed='';data.venue=venue;
  if(!j.air||latest===j.text){draftMap=data;draftText=j.text;placeOrbs()}
  if(j.air){air.map=data;air.list=placeCircles(air.circles,data);showAir()}
  else if(onDraft())showAir();
  if(wantApply&&drafted())finishApply();
  palmTell();
  refresh()
 }
 pump()
}
// A map that could not be made. What is on the output stays, and an edit is not applied; without any map of this project the output stays black.
function refuse(j,why){
 mapFault='The map could not be made: '+why;mapFailed=j.text;if(wantApply){wantApply='';leaving=false;showDraft();say('Not applied. '+mapFault+' The output keeps its map.')}else say(mapFault+(venueDark?' The output stays black.':''))
}
try{
 const url=URL.createObjectURL(new Blob([[sample,polygon,field,grove,mapsOf,packPNG,packBytes,packGrove].map(f=>f.toString()).join('\n')+'\nonmessage=async e=>{let r;try{r=mapsOf(e.data)}catch(x){return postMessage({error:x.message})}const g=r.grove;if(e.data.png)try{const zip=g&&await packGrove(g);r.png=await packPNG(r.buf,1920,1620);if(g)r.zip=zip}catch{}postMessage(r,[r.buf.buffer,...g?[g.permit.buffer,g.look.buffer,g.info.buffer]:[]])}'],{type:'text/javascript'}));
 worker=new Worker(url);worker.onmessage=e=>accept(e.data);
 // Without a worker the page computes the map itself, what was under way first.
 worker.onerror=()=>{worker.terminate();worker=null;const j=working;working=null;if(j)jobs[j.air?'air':'draft']??=j;pump()}
}catch{worker=null}

// A project comes in: its map goes to the output, and what is edited is its draft, or the same map. The old map stays on the output until the new one is computed.
function loadMaps(p,setup){
 epoch++;wantApply='';leaving=false;outMode=setup&&!black?'draft':'program';airBefore=draftMap=mapNext=null;draftText='';
 const mask=pageMask(p.mask),table=p.player?copy(p.player):null,own=p.draft&&p.draft.player!==undefined,old=p.draft&&!own&&table?draftTable(p.mask,table,p.draft.mask):null;
 const dark=!!(table||own&&p.draft.player||air.table||air.map?.grove||mapData?.grove);mapFault='';if(dark){venue++;venueDark=true}
 air={mask:projectMask(mask),circles:circlesOf(p.circles),list:air.list,map:dark?null:air.map,table};palms=copy(old?old.table:own?p.draft.player:table);palmPower=table?.intensity??p.draft?.player?.intensity??70;
 m=pageMask((p.draft||p).mask);orbs={...copy(p.circles),...circlesOf((p.draft||p).circles),six:true};
 latest=jobText(m,palms);jobs={air:{text:jobText(mask,table),epoch,air:true},draft:p.draft?{text:latest,epoch}:null};
 pump();placeOrbs();orbShow();showDraft();palmTell();
 draftNews=!old?.doubt.length?'':(' The draft is from an older version that knows no palms. '+(old.doubt.length===1?'“'+old.doubt[0]+'” was changed in it and is':old.doubt.length+' parts were changed in it and are')+' off in the draft: look at them in Map and turn them on. The map on the output is as it was.');if(draftNews)say(draftNews.trim())
}
// Puts the map that belongs on the output there. While Syphon is on, the page waits until the app has unpacked it, a moment later: page and output change with the same frame, and no frame is made of two maps.
// mapNext: the map that waits. Later ones take its place; the app's answers are in output.js.
let mapNext=null;
/** The applied mask and circles go with the applied map, and are seen at once when it is the one that is out. */
function airKeep(){if(!air.map)return;air.map.shown={mask:air.mask,list:air.list};if(mapData===air.map&&!draftOut)circlesShown=air.list}
function showAir(){
 const next=onDraft()?draftMap:air.map;if(!next)return;
 if(!onDraft())airKeep();
 if(next===mapNext)return;
 // A map that was out before gets a new number: the app has let go of the old one.
 if(syphon&&mapData&&next!==mapData){mapNext=next;next.no=0;sendMap(next)}else putAir(next)
}
function putAir(next){mapNext=null;draftOut=onDraft();if(!draftOut&&next.shown)circlesShown=next.shown.list;const same=mapData===next&&!venueDark;mapData=next;venueDark=false;strikePoints();if(uniforms&&!same)upload();if(syphon)sendMap(next)}
// The wood and its computed map are of the same moment, also while a later edit is being computed.
// A mask out of bounds could not be saved, so it stays an edit; the circles go out all the same.
const publish=()=>{
 let mask=projectMask(JSON.parse(draftText).m),map=draftMap,table=copy(palms);try{maskShape(mask,'mask');if(table)playerShape(table,'The table of the palms')}catch{({mask,map,table}=air)}
 air={mask,circles:circlesOf(orbs),list:copy(orbList),map,table};air.mask=airLocked();showAir()
};
// True when the computed map is the one of the last edit.
const drafted=()=>{queueField();return !!draftMap&&draftText===latest};
function applyMap(){
 penStop();
 try{maskShape(projectMask(m),'mask')}catch{return say('Not applied: the mask went out of bounds. Undo the last step (Cmd+Z).')}
 try{if(palms)playerShape(palms,'The table of the palms')}catch(e){return say('Not applied: '+e.message+' Undo the last step (Cmd+Z).')}
 if(mapFailed&&mapFailed===latest)latest=mapFailed='';wantApply=edits();if(drafted())finishApply();else showDraft()
}
// Only what was there when “Apply” was pressed goes out.
function finishApply(){
 const same=wantApply===edits(),leave=leaving;wantApply='';leaving=false;
 if(!same){showDraft();return say('Not applied: the map changed again before it was ready. Press “Apply map” once more.')}
 airBefore=air;publish();palmTell();if(leave)setEditing(false);showDraft();say(holding()?'The map is applied. “Program” shows it with the show.':'The map is on the output.')
}
// The map that was on the output before the last “Apply” comes back; the edits stay as the draft.
function takeBack(){
 if(!airBefore)return;penStop();[air,airBefore]=[airBefore,air];wantApply='';showAir();palmTell();showDraft();say((holding()?'The earlier map is the applied one again.':'The earlier map is on the output again.')+' Your edits are still in the draft.')
}
// What reaches the output. Only Program shows the applied map; the other three show the draft as it is edited, and never change the applied map.
function setOut(mode){
 if(mode===outMode||mode!=='program'&&(black||!editing))return;
 outMode=mode;showAir();showDraft();queueField()
}
// The applied mask with the locks of now, for each contour that is the same in both.
function airLocked(){
 const now=new Map(projectMask(m).groups.map(s=>[mapText(s),!!s.lock]));
 return {...air.mask,groups:air.mask.groups.map(({lock,...s})=>(now.get(mapText(s))??lock)?{...s,lock:true}:s)}
}
// Back to the applied map. Undo brings the edits back, circles included.
function dropDraft(){
 penStop();saveState(true);wantApply='';
 m=pageMask(airLocked());palms=copy(air.table);Object.assign(orbs,copy(air.circles));orbPick=-3;placeOrbs();sync();orbShow();showDraft();say('Back to the applied map. Undo brings your edits back.')
}
const outButtons=[['outProgram','program'],['outDraft','draft'],['outOutline','outline'],['outWhite','white'],['outAlign','align']];
for(const [id,run] of [['applyMap',applyMap],['dropDraft',dropDraft],['takeBack',takeBack],['draftGo',()=>setEditing(true)],...outButtons.map(([id,mode])=>[id,()=>setOut(mode)])])$(id).onclick=()=>{$(id).blur();run()};

// The last step: what is still a draft is applied, and Live opens once it is on the output, so that the tree does not fall back to the earlier map in between.
$('doneMask').onclick=()=>{
 $('doneMask').blur();penStop();
 if(!hasDraft())return setEditing(false);
 leaving=true;applyMap();if(!wantApply)leaving=false
};

// The line under the header: in Map always, elsewhere when a draft waits.
// Called on every frame too, with its time: then a look ten times a second is enough.
function showDraft(now){
 if(now){if(now-barAt<100)return;barAt=now}
 const draft=hasDraft(),key=[outMode,draft,editing,!!draftMap,!!airBefore,!!wantApply,black].join();if(key===barShownAs)return;barShownAs=key;
 $('draftBar').hidden=!editing&&!draft;$('draftBar').dataset.state=holding()?'follow':draft?'draft':'same';
 $('draftText').textContent=!editing?'The map has a draft that is not on the output.':wantApply?'Applying…':holding()&&!draftMap?'Computing…':draft?'Not applied yet':'Applied';
 $('draftText').title=wantApply?'':holding()&&!draftMap?'The draft is being computed. Until then the output keeps its picture.':draft?'These edits are in the draft. “Apply map” makes it the map of the show.':'Edits stay in a draft until you apply them.';
 for(const id of ['applyMap','dropDraft']){$(id).disabled=!draft||!!wantApply;$(id).hidden=!editing}
 $('takeBack').hidden=!editing||!airBefore;$('modeBox').hidden=!editing;$('draftGo').hidden=editing;
 $('doneMask').textContent=draft?'Apply map and go to Live':'Done, back to Live';$('doneMask').disabled=!!wantApply;
 for(const [id,mode] of outButtons){active(id,mode===outMode);$(id).disabled=black&&mode!=='program';$(id).title=$(id).disabled?'Restore the output first':''}
}
