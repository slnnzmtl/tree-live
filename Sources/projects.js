// The open project, its autosave on this Mac, and its file.
// Everything that can be saved is read from the page once a second, so nothing else has to remember to save. Only a project that reads back replaces the last good autosave.
const SAVED='treelive.project.',UNREAD='treelive.unread.',CURRENT='treelive.current';
// proj is the project as it was opened, with its photo in base64. photoAt says where the photo is kept: 'sample' comes with the page, 'kept' is in the browser's database, 'file' is only in the project's file, null is none.
let proj=newProject(),photoAt=null,photoReady=Promise.resolve();
// autosaved is the text saved last, filed what the project's file holds (null: something is not in a file), fault why the last save failed.
// blocked says why leaving the project now would lose something, photoStored settles when the photo is in the database, photoFailed is set when it could not go there. untouched is a new project before its first edit.
let autosaved='',filed=null,fault='',blocked='',savedAt=0,handle=null,unfiled=false,photoStored=Promise.resolve(),photoFailed=false,untouched='';
const sampleProject=()=>importLegacyMask(initial,newProject('Tripfoundation'));
const keep={get:k=>{try{return localStorage.getItem(k)}catch{return null}},set:(k,v)=>localStorage.setItem(k,v)};

// Photos are too large for localStorage. One table, by project id.
function photoTable(mode,run){
 return new Promise((done,fail)=>{
  // A database that never answers must not hold up the show.
  setTimeout(()=>fail(Error('no answer')),8000);
  const q=indexedDB.open('treelive',1);
  q.onupgradeneeded=()=>q.result.createObjectStore('photos');q.onerror=()=>fail(q.error);
  q.onsuccess=()=>{const db=q.result;try{const t=db.transaction('photos',mode),r=run(t.objectStore('photos'));t.oncomplete=()=>{db.close();done(r.result)};t.onerror=t.onabort=()=>{db.close();fail(t.error)}}catch(e){db.close();fail(e)}}
 })
}
const loadPhoto=id=>photoTable('readonly',s=>s.get(id)).catch(()=>null);
const keepPhoto=(id,b64)=>photoTable('readwrite',s=>s.put(b64,id));
function setPhoto(b64){proj.photo=b64;if(b64)photo.src='data:image/jpeg;base64,'+b64;else photo.removeAttribute('src');$('photoWord').textContent=b64?'Replace the photo…':'Choose a photo…';refresh()}

// The page as a project, without the photo. Throws when a value cannot be saved.
function snapshot(){
 const mask=maskShape(projectMask(m),'mask'),powered=t=>t&&{...playerShape(t,'The table of the palms'),intensity:palmPower},draft=hasDraft()?{mask,circles:circlesOf(orbs),...(palms||air.table?{player:powered(palms)}:{})}:null,o=config();if(draft)Object.assign(o.orbs,copy(air.circles));
 const p=importLegacySettings(o,{...proj,photo:null,mask:draft?airLocked():mask,draft});
 if(air.table)p.player=powered(air.table);else delete p.player;if(air.table)putGrove(p.show,{on:true,look:(kitFile??{look:palmLook}).look});else delete p.show.grove;putCanopy(p.show,{...canopy,...(kitFile&&{effect:kitFile.effect,cast:kitFile.cast})});
 p.show.tree.bassImpulse=bassHit;putCreatures(p.show,creSaved());p.version=versionOf(p);return p
}
// What counts as an edit. The scene and the background on screen do not: the automation changes them all the time.
const print=p=>JSON.stringify({...p,photo:null,show:{...p.show,...(p.show.creatures?.auto?.cast?{creatures:{...p.show.creatures,kind:''}}:{}),scene:0,background:{...p.show.background,mode:0}}});
const unsaved=e=>'Part of the project cannot be saved: '+e.message.replace(/^This settings file is damaged: |\.$/g,'')+'.';
function autosave(){
 let p,dirty=true;fault=blocked='';
 try{maskShape(projectMask(m),'mask')}catch{fault=blocked='This edit is not saved: the mask went out of bounds. Undo the last step (Cmd+Z).';unfiled=true;return showSaved()}
 try{p=snapshot()}catch(e){fault=blocked=unsaved(e);showSaved();unfiled=true;return}
 dirty=print(p)!==filed;
 const text=JSON.stringify({photo:photoAt,dirty,fresh:print(p)===untouched,project:p});
 if(text!==autosaved||keep.get(CURRENT)!==p.id)try{
  const now=Date.now();keep.set(SAVED+p.id,JSON.stringify({time:now,...JSON.parse(text)}));keep.set(CURRENT,p.id);autosaved=text;savedAt=now
 }catch{fault='Autosave is not available. Save the project to a file before you close it, or make room: remove a project under Open.'}
 if(photoFailed&&dirty&&!fault)fault='There is no room to keep the photo on this Mac. Save the project to a file before you close it.';
 // What is in the file can be opened again.
 if(dirty&&print(p)!==untouched)blocked=fault;
 unfiled=dirty&&print(p)!==untouched;showSaved(dirty)
}
// Before another project takes the place of this one: everything is kept here or in its file, or this throws.
async function leave(){
 document.activeElement?.blur();penStop();await photoStored;penStop();autosave();
 if(blocked)throw Error('“'+proj.name+'” stays open. '+blocked)
}
let stateShown='';
function showSaved(dirty=true){
 const time=new Date(savedAt).toLocaleTimeString('en-GB',{hour:'2-digit',minute:'2-digit'}),key=[fault,dirty,unfiled,time,proj.id,proj.name].join();if(key===stateShown)return;stateShown=key;
 $('projState').textContent=fault?'Not saved':dirty?'Autosaved':'Saved';$('projState').classList.toggle('bad',!!fault);
 $('projState').title=fault||(dirty?'Kept on this Mac at '+time+'. The latest changes are not in a file yet.':'Everything is in the project file.');
 $('saveStatus').textContent=fault||'Edits are kept on this Mac, last at '+time+'. Save the project to a file to move it to another Mac.';
 if(document.activeElement!==$('projName'))$('projName').value=proj.name;$('projName').title=proj.name+' · click to rename';
 document.title=proj.name+' · Tree Live';
 bridge?.postMessage({kind:'project',id:proj.id,name:proj.name,dirty:unfiled||!!fault})
}

// Puts a checked project on the page, and so on the output. dirty: it holds something its file does not. fresh: it is new and nothing was edited yet. setup: the output starts on the draft, as there is no map to protect yet.
function showProject(p,at,dirty,fresh=false,setup=false){
 pen=null;rooting=false;
 drag=null;orbDrag=orbPick=-3;photoFailed=false;photoStored=Promise.resolve();untouched='';
 proj={...p,photo:null};photoAt=at;handle=null;
 historyStack=[];future=[];pickNone();zoom(.01);
 applyConfig({...projectSettings(p),orbs:null,creatures:null});applyCreatures(p.show.creatures);palmOpen(p.show.grove,p.show.canopy);loadMaps(p,setup);palmClear();bassHit=p.show.tree.bassImpulse;showBassHit();
 $('reset').textContent=at==='sample'?'Reset mask':'Clear mask';$('prior').hidden=at!=='sample'||!priorMask();
 setPhoto(at==='sample'?samplePhoto:p.photo);sync();pickBank(-1);
 if(at&&!proj.photo)photoReady=loadPhoto(p.id).then(b64=>{
  if(proj.id!==p.id)return;
  if(b64)setPhoto(b64);else say('The photo of this project was not found on this Mac. Open the project’s file to bring it back.')
 });else photoReady=Promise.resolve();
 if(fresh)untouched=print(snapshot());filed=dirty?null:print(snapshot());autosaved='';autosave()
}
// Keeps the photo of the open project in the database. Until that is done, or when it fails, the photo is only in memory and in the file.
function storePhoto(){
 const {id,photo:b64}=proj;
 return photoStored=Promise.resolve().then(()=>keepPhoto(id,b64)).then(()=>{if(proj.id===id&&proj.photo===b64){photoAt='kept';photoFailed=false;autosave()}},()=>{if(proj.id===id){photoFailed=true;autosave();if(fault)say(fault)}})
}
// An autosave that reads, or null. One of an older version comes as a project of this version, or it could not be saved again.
function savedProject(id){
 try{const r=JSON.parse(keep.get(SAVED+id));return r?.project?.id===id?{...r,project:upgradeProject(r.project)}:null}catch{return null}
}
function savedProjects(){
 const list=[];try{for(let i=0;i<localStorage.length;i++){const k=localStorage.key(i);if(k.startsWith(SAVED)){const r=savedProject(k.slice(SAVED.length));if(r)list.push(r)}}}catch{}
 return list.sort((a,b)=>b.time-a.time)
}
const OLD_KEYS=['mask.grid0468','back','fx','orbs','parts','vignette','tSnd','bassHit'].map(k=>'treelive2.'+k);
// At the start: the project that was open, or what 2.0 saved, or the sample.
function openFirst(){
 const id=keep.get(CURRENT),r=id&&savedProject(id);
 if(r)showProject(r.project,r.photo,r.dirty,r.fresh);
 else if(id){showProject(sampleProject(),'sample',true);say('The last project could not be read, so the sample is open. The unreadable save is left as it was.')}
 else{
  const {project,lost}=importSaved(keep.get,sampleProject());showProject(project,'sample',true);
  if(OLD_KEYS.every(k=>keep.get(k)===null))untouched=print(snapshot());
  if(lost)say('The mask saved by the earlier version could not be read, so the original is open. That save is left as it was.')
 }
 setInterval(autosave,1000);
 // Edits by hand are kept at once: the Mac app may quit right after one, without a word to the page.
 for(const type of ['click','change','pointerup','keyup'])addEventListener(type,()=>setTimeout(autosave),true)
}

// A photo of any size as a JPEG that fills the output, with black bars where the shape differs. Read as a data URL: WebKit gives a page opened from a file no blobs.
async function readPhoto(file){
 const url=await new Promise((done,fail)=>{const r=new FileReader();r.onload=()=>done(r.result);r.onerror=fail;r.readAsDataURL(file)});
 const img=new Image;await new Promise((done,fail)=>{img.onload=done;img.onerror=()=>fail(Error('This photo could not be read. Use a JPEG or PNG.'));img.src=url});
 const c=make(),x=c.getContext('2d'),k=Math.min(W/img.naturalWidth,H/img.naturalHeight),w=img.naturalWidth*k,h=img.naturalHeight*k;
 x.fillStyle='#000';x.fillRect(0,0,W,H);x.imageSmoothingQuality='high';x.drawImage(img,(W-w)/2,(H-h)/2,w,h);
 return c.toDataURL('image/jpeg',.9).split(',')[1]
}
async function createProject(kind,file){
 const name=$('newName').value.trim()||(kind==='sample'?'Tripfoundation':file?file.name.replace(/\.[^.]*$/,'').slice(0,200).trim():'')||'Untitled';
 const picture=file?await readPhoto(file):null;
 await leave();
 const p=kind==='sample'?{...sampleProject(),name}:newProject(name,picture);
 // Palms are said out loud here; nothing else ever makes a project one. Its show starts with the palms alone.
 if(kind==='palms'){p.player=playerFor(p.mask);p.show.parts={tree:false,circles:false};p.show.grove={on:true,look:'auto'}}
 showProject(p,kind==='sample'?'sample':picture?'file':null,true,false,kind!=='sample');if(picture)storePhoto();else untouched=print(snapshot());
 closePanels();if(kind!=='sample'){setEditing(true);setStep(kind==='palms'&&!picture?1:3)}
 say('New project “'+name+'”')
}

// One door for every kind of file: a project, or a mask or settings file of 2.0, which goes into the open project.
async function openText(text,file){
 let o;try{o=JSON.parse(text)}catch{throw Error('“'+file+'” is not a Tree Live file.')}
 if(o?.format==='treelive'){await openFile(upgradeProject(o));return 'project'}
 if(o?.version==='TreeLive-2'){creNews();applyConfig(o);const news=creNews();say('Settings loaded into “'+proj.name+'”'+(news&&'.'+news));return}
 if(o?.version===1&&Array.isArray(o.groups)){
  const p=importLegacyMask(o,{...proj,circles:orbConfig()});penStop();saveState(true);m=pageMask(p.mask);pickNone();Object.assign(orbs,circlesOf(p.circles));placeOrbs();orbShow();sync();
  say('Mask loaded into “'+proj.name+'” as a draft. Apply it in Map. Undo in Map brings the earlier one back.');return
 }
 throw Error('“'+file+'” is not a Tree Live file.')
}
async function openFile(p){
 await leave();
 // The same project may have newer edits here that never went into a file. They stay, as a project of their own.
 const old=savedProject(p.id),raw=keep.get(SAVED+p.id);let kept='';
 if(old?.dirty&&print(old.project)!==print(p)){
  const id=projectId();kept=old.project.name.slice(0,190)+' · earlier';
  try{
   // The photo of the open project may still be on its way into the database.
   const own=old.photo&&old.photo!=='sample',b64=own&&(proj.id===p.id&&proj.photo||await loadPhoto(p.id));if(b64)await keepPhoto(id,b64);
   keep.set(SAVED+id,JSON.stringify({...old,photo:own?'kept':old.photo,project:{...old.project,id,name:kept}}))
  }catch{throw Error('Not opened: this project has edits on this Mac that are not in a file, and there is no room to keep both. Save it first.')}
 }
 // A save that is damaged or from a newer version is not lost either: it is kept as it is, with its photo, under a key of its own.
 if(raw&&!old)try{
  const id=p.id+'.'+Date.now(),b64=await loadPhoto(p.id);if(b64)await keepPhoto(id,b64);keep.set(UNREAD+id,raw)
 }catch{throw Error('Not opened: this Mac has a save of this project that cannot be read, and there is no room to keep both.')}
 const sample=p.photo===samplePhoto;
 showProject(p,sample?'sample':p.photo?'file':null,false);if(p.photo&&!sample)storePhoto();
 closePanels();say('Opened “'+p.name+'”.'+creNews()+draftNews+(kept?' Your edits that were not in a file are kept as “'+kept+'”.':raw&&!old?' A save of it that this version cannot read is kept on this Mac.':''))
}
async function openInput(input){
 const f=input.files[0];if(!f)return;
 try{await openText(await f.text(),f.name)}catch(e){say(e.message)}
 input.value=''
}

// Into the file it came from where the browser can write in place, else through a save dialog or a download.
async function saveProject(as){
 document.activeElement?.blur();autosave();if(fault&&fault===blocked&&fault.startsWith('This edit')){say(fault);return}
 const was=proj.id;await photoReady;if(proj.id!==was)return;
 let p;try{p=snapshot()}catch(e){say('Not saved. '+unsaved(e));return}
 // Without its photo the file does not hold everything, and must not take the place of one that does.
 const lost=!!photoAt&&!proj.photo,name=p.name.replace(/[\\/:*?"<>|]/g,'-')+(lost?' (no photo)':'')+'.treelive',mark=print(p);let to=null;
 if(!bridge&&window.showSaveFilePicker)try{to=!as&&!lost&&handle||await showSaveFilePicker({suggestedName:name,types:[{description:'Tree Live project',accept:{'application/json':['.treelive']}}]})}catch(e){if(e.name==='AbortError')return}
 if(proj.id!==p.id)return;
 // The first file that an older version refuses says so.
 const raised=p.version>proj.version?'Saved. Tree Live before the canopy show cannot open this file. “Compatible copy” in the project menu makes one that it can.':'';
 const b64=proj.photo,done=()=>{if(proj.id===p.id)proj.version=p.version;if(proj.id===p.id&&proj.photo===b64&&(b64||!photoAt)){filed=mark;autosave()}},word=photoAt&&!b64?'Saved without its photo, which was not found on this Mac. Keep the earlier file: it may hold the photo.':'';
 const blob=new Blob([JSON.stringify({...p,photo:b64})],{type:'application/json'});
 // The app writes into the file this project came from, and asks for a place when there is none.
 if(bridge){saves.set(++saveNo,{done,word:word||raised});saveNative(blob,name,{id:p.id,as:!!as||lost,own:!lost,save:saveNo});return true}
 if(to)try{const w=await to.createWritable();await w.write(blob);await w.close();if(proj.id===p.id&&!word)handle=to;say(word||raised||'Saved · '+to.name)}catch{say('The file could not be written');return}
 else{download(blob,name);if(word||raised)say(word||raised)}
 done()
}
/** A file for an older Tree Live beside the project, which stays as it is and keeps its own file. */
async function saveCompatible(){
 document.activeElement?.blur();const was=proj.id;await photoReady;if(proj.id!==was)return;
 let c;try{c=compatibleCopy(snapshot())}catch(e){say('Not saved. '+unsaved(e));return}
 const name=c.project.name.replace(/[\\/:*?"<>|]/g,'-')+' (compatible).treelive',word='Compatible copy: '+(c.left.length?'it goes without '+c.left.join(' and ')+'.':'nothing had to be left out.')+(photoAt&&!proj.photo?' Its photo was not found.':'');
 const blob=new Blob([JSON.stringify({...c.project,photo:proj.photo})],{type:'application/json'});
 if(bridge){saves.set(++saveNo,{done:()=>{},word});saveNative(blob,name,{id:c.project.id,as:true,own:false,save:saveNo});return}
 download(blob,name);say(word)
}
// The Mac app's answer to a save. No text: the user cancelled. The number tells which save it was, since the project may have changed meanwhile.
const saves=new Map();let saveNo=0;
function exported(text,ok,name,n){
 const mine=saves.get(n);saves.delete(n);if(ok&&mine)mine.done();
 if(text)say(ok&&mine&&mine.word||text)
}

// The mask alone: back to the sample's own, or no wood at all.
$('reset').onclick=()=>{saveState();m=photoAt==='sample'?pageMask(sampleProject().mask):{...m,groups:[],root:null};if(palms)palms={...palms,palms:[],surfaces:[],guides:[]};pickNone();zoom(.01);sync()};
const priorMask=()=>{try{const t=JSON.parse(keep.get('treelive2.mask'));return validMap(t)?t:null}catch{return null}};
$('prior').onclick=()=>{const t=priorMask();if(t){const p=importLegacyMask(t,proj);saveState();m=pageMask(p.mask);pickNone();sync()}};

// The project menu of the header, and the two panels it opens. The panels are not modal, so Blackout can always be clicked.
const panels=[['projBtn','projMenu'],['projNew','newPanel'],['projOpen','openPanel']];
// A hidden field must not keep the keys: the next B is Blackout.
function closePanels(){for(const [b,p] of panels){if($(p).contains(document.activeElement))document.activeElement.blur();$(p).hidden=true;$(b).setAttribute('aria-expanded',false)}}
for(const [b,p] of panels)$(b).onclick=()=>{
 const on=$(p).hidden;closePanels();$(p).hidden=!on;$(b).setAttribute('aria-expanded',on);$(b).blur();if(!on)return;
 for(const n of document.querySelectorAll('.liveNote'))n.hidden=!(syphon||projecting());
 if(p==='newPanel'){$('newName').value='';$('newName').focus()}else if(p==='openPanel')listProjects()
};
addEventListener('pointerdown',e=>{if(!e.target.closest?.('.projPanel,#projBtn'))closePanels()});
addEventListener('keydown',e=>{if(e.code==='Escape')closePanels()});
function listProjects(){
 autosave();
 $('projList').replaceChildren(...savedProjects().map(r=>{
  const {id,name}=r.project,here=id===proj.id,row=document.createElement('div'),b=document.createElement('button'),t=document.createElement('b'),s=document.createElement('small');
  t.textContent=name;s.textContent=here?'open now':new Date(r.time).toLocaleString('en-GB',{day:'numeric',month:'short',hour:'2-digit',minute:'2-digit'})+(r.dirty?' · not in a file':'');
  b.append(t,s);b.disabled=here;b.onclick=async()=>{closePanels();try{await leave();const now=savedProject(id);if(now)showProject(now.project,now.photo,now.dirty,now.fresh)}catch(e){say(e.message)}};row.append(b);
  if(!here){
   const x=document.createElement('button'),off=()=>{x.textContent='Remove';x.classList.remove('alarm');x.setAttribute('aria-label','Remove '+name+' from this Mac')};off();
   // The second click does it. A question of the browser would stop the page, and the output with it.
   x.onpointerleave=off;x.title=r.dirty?'Its latest changes are not in a file and will be lost.':'Its file stays where you saved it.';
   x.onclick=e=>{
    if(!x.classList.contains('alarm')){x.textContent='Really remove?';x.classList.add('alarm');x.setAttribute('aria-label','Really remove '+name+'? '+x.title);return}
    if(e.detail>1)return; // a double-click is one click
    localStorage.removeItem(SAVED+id);photoTable('readwrite',t=>t.delete(id)).catch(()=>{});listProjects()
   };
   row.append(x)
  }
  return row
 }))
}
for(const [id,kind] of [['newBlank','blank'],['newSample','sample'],['newPalms','palms']])$(id).onclick=()=>createProject(kind).catch(e=>{closePanels();say(e.message)});
$('newPhoto').onchange=async e=>{const f=e.target.files[0];if(f)try{await createProject('photo',f)}catch(x){closePanels();say(x.message)}e.target.value=''};
// Another photo for the open project. The mask stays where it is. The photo is not in the project's file yet.
$('photoFile').onchange=async e=>{
 const f=e.target.files[0],id=proj.id;e.target.value='';if(!f)return;
 try{const b64=await readPhoto(f);if(proj.id!==id)return;setPhoto(b64);photoAt='file';filed=null;untouched='';$('reset').textContent='Clear mask';$('prior').hidden=true;autosave();storePhoto()}catch(x){say(x.message)}
};
$('openFile').onchange=e=>openInput(e.target);
$('projSave').onclick=()=>{$('projSave').blur();saveProject(false)};$('projSaveAs').onclick=()=>{closePanels();saveProject(true)};
$('projCompat').onclick=()=>{closePanels();saveCompatible()};
$('projSaveAs').hidden=!bridge&&!window.showSaveFilePicker;
$('projName').onchange=()=>{proj.name=$('projName').value.trim()||proj.name;$('projName').value=proj.name;autosave()};
$('projName').onkeydown=$('newName').onkeydown=e=>{if(e.key==='Enter'){e.preventDefault();e.target.blur()}};
