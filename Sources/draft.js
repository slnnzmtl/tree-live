// Two maps: the one on the output (air) and the one being edited (m and orbs, with draftMap as its computed map).
// Setup (follow): the output takes every edit at once, for aligning on the tree. Show: edits stay here until “Apply map to output”, and the show runs on.
// Wood, circles and the computed map always change together. rev grows with every request, so an answer that is late never replaces a newer map.
const circlesOf=o=>({count:o.count,size:o.size,manual:copy(o.manual)}),maskText=x=>JSON.stringify(projectMask(x));
let air={mask:projectMask(m),circles:null,list:[],map:null},airBefore=null,draftMap=null,draftText='',follow=false,testing=false,wantApply='';
let worker,working=null,jobs={air:null,draft:null},latest='',epoch=0,barShownAs='',barAt=0;
// While the output follows the edits, scenes and backgrounds wait, so that nothing but the edit changes on the tree.
const holding=()=>editing&&follow;
const edits=()=>maskText(m)+JSON.stringify(circlesOf(orbs));
const hasDraft=()=>!follow&&edits()!==JSON.stringify(air.mask)+JSON.stringify(air.circles);
// The wood and the circles on the output.
const airMask=()=>(follow||testing)&&draftMap?m:air.mask;
const airCircles=()=>(follow||testing)&&draftMap?{count:orbs.count,list:orbList}:{count:air.list.length,list:air.list};

// One request at a time. A newer draft takes the place of one that still waits.
function queueField(){
 $('branchNo').textContent=m.groups.length?'CONTOUR '+(sel+1)+' OF '+m.groups.length:'NO WOOD DRAWN YET';
 const text=JSON.stringify(m);if(text===latest)return;latest=text;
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
  else if(follow)publish();
  else if(testing)showAir();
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
function loadMaps(p,following){
 epoch++;wantApply='';testing=false;follow=following;airBefore=draftMap=null;draftText='';
 const mask=pageMask(p.mask);
 air={mask:projectMask(mask),circles:circlesOf(p.circles),list:air.list,map:air.map};
 m=pageMask((p.draft||p).mask);orbs={...copy(p.circles),...circlesOf((p.draft||p).circles),six:true};
 latest=JSON.stringify(m);jobs={air:{text:JSON.stringify(mask),epoch,air:true},draft:p.draft?{text:latest,epoch}:null};
 pump();placeOrbs();orbShow();showDraft()
}
// Puts the map that belongs on the output there.
function showAir(){
 mapData=testing?draftMap:air.map;if(!mapData)return;strikePoints();if(uniforms)upload();else if(syphon)sendMap()
}
// The wood and its computed map are of the same moment, also while a later edit is being computed.
// A mask out of bounds could not be saved, so it stays an edit; the circles go out all the same.
const publish=()=>{
 let mask=projectMask(JSON.parse(draftText)),map=draftMap;try{maskShape(mask,'mask')}catch{({mask,map}=air)}
 air={mask,circles:circlesOf(orbs),list:copy(orbList),map};showAir()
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
 const same=wantApply===edits();wantApply='';
 if(!same){showDraft();return say('Not applied: the map changed again before it was ready. Press “Apply map to output” once more.')}
 testing=false;airBefore=air;publish();showDraft();say('The map is on the output.')
}
// The map that was on the output before the last “Apply” comes back; the edits stay as the draft.
function takeBack(){
 if(!airBefore)return;penStop();[air,airBefore]=[airBefore,air];testing=false;wantApply='';showAir();showDraft();say('The earlier map is on the output again. Your edits are still in the draft.')
}
function setFollow(on){
 if(on===follow)return;penStop();testing=false;wantApply='';
 if(on){airBefore=air.map?air:null;follow=true;if(draftMap)publish();queueField()}
 // What the output shows stays there. An edit that is still being computed becomes the draft.
 else{if(draftMap)publish();follow=false}
 showDraft();displayAuto()
}
// Back to the map on the output. Undo brings the edits back, circles included.
function dropDraft(){
 penStop();saveState(true);testing=false;wantApply='';
 m=pageMask(air.mask);Object.assign(orbs,copy(air.circles));orbPick=-3;placeOrbs();sync();orbShow();showDraft();say('Back to the map on the output. Undo brings your edits back.')
}
// The draft is on the output only while the button is held.
function test(on){
 if(on===testing||on&&(follow||black||!draftMap))return;
 testing=on;showAir();showDraft()
}
$('holdTest').onpointerdown=e=>{if(e.button)return;penStop();try{$('holdTest').setPointerCapture(e.pointerId)}catch{}test(true)};
// The mouse leaves no focus on it: Space and Enter hold it only for somebody who came to it with Tab.
$('holdTest').onmousedown=e=>e.preventDefault();
for(const type of ['pointerup','pointercancel','lostpointercapture'])$('holdTest').addEventListener(type,()=>{$('holdTest').blur();test(false)});
for(const type of ['pointerup','blur'])addEventListener(type,()=>test(false));
document.addEventListener('visibilitychange',()=>{if(document.hidden)test(false)});
addEventListener('keydown',e=>{if(e.code==='Escape')test(false)},true);
$('holdTest').onkeydown=e=>{if(e.code!=='Space'&&e.code!=='Enter')return;e.preventDefault();e.stopPropagation();if(!e.repeat)test(true)};
$('holdTest').onkeyup=()=>test(false);$('holdTest').onblur=()=>test(false);
for(const [id,run] of [['applyMap',applyMap],['dropDraft',dropDraft],['takeBack',takeBack],['followOn',()=>setFollow(true)],['followOff',()=>setFollow(false)],['draftGo',()=>setEditing(true)]])$(id).onclick=()=>{$(id).blur();run()};

// The line under the header: in Map always, elsewhere when the output follows the edits or a draft waits.
// Called on every frame too, with its time: then a look ten times a second is enough.
function showDraft(now){
 if(now){if(now-barAt<100)return;barAt=now}
 const draft=hasDraft(),state=testing?'testing':follow?'follow':draft?'draft':'same',key=[state,editing,!!airBefore,!!wantApply,black].join();if(key===barShownAs)return;barShownAs=key;
 $('draftBar').hidden=!editing&&state==='same';$('draftBar').dataset.state=state;
 $('draftText').textContent={testing:'The draft is on the output while you hold.',follow:'Setup: the output follows every edit of the map'+(editing?', and scenes wait.':'.'),draft:wantApply?'Applying the draft…':editing?'Draft: these edits are not on the output yet.':'The map has a draft that is not on the output.',same:'The output has this map. Edits stay here until you apply them.'}[state];
 for(const id of ['applyMap','dropDraft'])$(id).disabled=state==='same'||!!wantApply;
 for(const id of ['applyMap','dropDraft','holdTest'])$(id).hidden=!editing||follow;
 $('holdTest').disabled=state==='same'||black;$('takeBack').hidden=!editing||!airBefore||follow;
 $('modeBox').hidden=!editing;$('followOff').hidden=!editing&&!follow;$('followOff').textContent=editing?'Show':'Stop following';$('draftGo').hidden=editing;
 active('followOn',follow);active('followOff',editing&&!follow);
}
