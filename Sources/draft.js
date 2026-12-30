// Two maps: the one on the output (air) and the one being edited (m and orbs, with draftMap as its computed map).
// outMode is what the output shows while Map is open: program (the applied map, and the show runs on), or the draft as draft (the scene), outline or white. Only “Apply map” changes the applied map.
// Wood, circles and the computed map always change together. rev grows with every request, so an answer that is late never replaces a newer map.
// mapText is a mask without its locks: they are for the editor, and change nothing on the output.
const circlesOf=o=>({count:o.count,size:o.size,manual:copy(o.manual)}),mapText=x=>JSON.stringify(x,(k,v)=>k==='lock'?undefined:v),maskText=x=>mapText(projectMask(x));
let air={mask:projectMask(m),circles:null,list:[],map:null},airBefore=null,draftMap=null,draftText='',outMode='program',wantApply='',leaving=false;
let worker,working=null,jobs={air:null,draft:null},latest='',epoch=0,barShownAs='',barAt=0;
// While the output shows the draft, scenes and backgrounds wait, so that nothing but the edit changes on the tree.
const holding=()=>outMode!=='program';
// Until the first map of the draft is computed, the output keeps its picture.
const onDraft=()=>holding()&&!!draftMap;
const edits=()=>maskText(m)+JSON.stringify(circlesOf(orbs));
const hasDraft=()=>edits()!==mapText(air.mask)+JSON.stringify(air.circles);
// The wood and the circles on the output.
const airMask=()=>onDraft()?m:air.mask;
const airCircles=()=>onDraft()?{count:orbs.count,list:orbList}:{count:air.list.length,list:air.list};

// One request at a time. A newer draft takes the place of one that still waits.
function queueField(){
 const text=mapText(m);if(text===latest)return;latest=text;
 // The project's own map is on its way and is the draft too.
 if([jobs.air,working].some(j=>j?.air&&j.epoch===epoch&&j.text===text)){jobs.draft=null;return}
 jobs.draft={text,epoch};pump()
}
function pump(){
 const j=working?null:jobs.air||jobs.draft;$('mapStatus').textContent=working||j?'Map busy…':'Map ready';if(!j)return;
 jobs[j.air?'air':'draft']=null;working=j;const state=JSON.parse(j.text);
 if(worker)worker.postMessage({m:state,png:!!(bridge&&syphon)});else setTimeout(()=>accept(field(state)),0)
}
function accept(data){
 const j=working;working=null;
 // The answer for a project that is no longer open is dropped.
 if(j&&j.epoch===epoch){
  if(!j.air||latest===j.text){draftMap=data;draftText=j.text;placeOrbs()}
  if(j.air){air.map=data;air.list=placeCircles(air.circles,data);showAir()}
  else if(onDraft())showAir();
  if(wantApply&&drafted())finishApply()
  refresh()
 }
 pump()
}
try{
 const url=URL.createObjectURL(new Blob([[sample,polygon,field,packPNG].map(f=>f.toString()).join('\n')+'\nonmessage=async e=>{const r=field(e.data.m);if(e.data.png)try{r.png=await packPNG(r.buf,1920,1620)}catch{}postMessage(r,[r.buf.buffer])}'],{type:'text/javascript'}));
 worker=new Worker(url);worker.onmessage=e=>accept(e.data);
 // Without a worker the page computes the map itself, what was under way first.
 worker.onerror=()=>{worker.terminate();worker=null;const j=working;working=null;if(j)jobs[j.air?'air':'draft']??=j;pump()}
}catch{worker=null}

// A project comes in: its map goes to the output, and what is edited is its draft, or the same map. The old map stays on the output until the new one is computed.
function loadMaps(p,setup){
 epoch++;wantApply='';leaving=false;outMode=setup&&!black?'draft':'program';airBefore=draftMap=null;draftText='';
 const mask=pageMask(p.mask);
 air={mask:projectMask(mask),circles:circlesOf(p.circles),list:air.list,map:air.map};
 m=pageMask((p.draft||p).mask);orbs={...copy(p.circles),...circlesOf((p.draft||p).circles),six:true};
 latest=mapText(m);jobs={air:{text:mapText(mask),epoch,air:true},draft:p.draft?{text:latest,epoch}:null};
 pump();placeOrbs();orbShow();showDraft()
}
// Puts the map that belongs on the output there.
function showAir(){
 const next=onDraft()?draftMap:air.map;if(next&&playerOn()&&!groveTake(next))return;mapData=next;if(!mapData)return;strikePoints();if(uniforms)upload();else if(syphon)sendMap()
}
// The wood and its computed map are of the same moment, also while a later edit is being computed.
// A mask out of bounds could not be saved, so it stays an edit; the circles go out all the same.
const publish=()=>{
 let mask=projectMask(JSON.parse(draftText)),map=draftMap;try{maskShape(mask,'mask')}catch{({mask,map}=air)}
 air={mask,circles:circlesOf(orbs),list:copy(orbList),map};air.mask=airLocked();showAir()
};
// True when the computed map is the one of the last edit.
const drafted=()=>{queueField();return !!draftMap&&draftText===latest};
function applyMap(){
 penStop();
 try{maskShape(projectMask(m),'mask')}catch{return say('Not applied: the mask went out of bounds. Undo the last step (Cmd+Z).')}
 wantApply=edits();if(drafted())finishApply();else showDraft()
}
// Only what was there when “Apply” was pressed goes out.
function finishApply(){
 const same=wantApply===edits(),leave=leaving;wantApply='';leaving=false;
 if(!same){showDraft();return say('Not applied: the map changed again before it was ready. Press “Apply map” once more.')}
 airBefore=air;publish();if(leave)setEditing(false);showDraft();say(holding()?'The map is applied. “Program” shows it with the show.':'The map is on the output.')
}
// The map that was on the output before the last “Apply” comes back; the edits stay as the draft.
function takeBack(){
 if(!airBefore)return;penStop();[air,airBefore]=[airBefore,air];wantApply='';showAir();showDraft();say((holding()?'The earlier map is the applied one again.':'The earlier map is on the output again.')+' Your edits are still in the draft.')
}
// What reaches the output. Only Program shows the applied map; the other three show the draft as it is edited, and never change the applied map.
function setOut(mode){
 if(mode===outMode||mode!=='program'&&(black||!editing||playerOn()))return;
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
 m=pageMask(airLocked());Object.assign(orbs,copy(air.circles));orbPick=-3;placeOrbs();sync();orbShow();showDraft();say('Back to the applied map. Undo brings your edits back.')
}
const outButtons=[['outProgram','program'],['outDraft','draft'],['outOutline','outline'],['outWhite','white']];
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
