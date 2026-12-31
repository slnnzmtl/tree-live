// Palm Live: a show for one projector that lights palms and nothing else. A page of its own, for a browser and HDMI. It opens and saves the projects of Tree Live and shares its mask, its creatures and their drawing.
// proj is the whole project, as project.js checks it; what this page uses of it: mask, photo, player (the palms), show.creatures and the tempo. The rest goes back into the file as it came.
const $=id=>document.getElementById(id),W=1920,H=1080,make=(w=W,h=H)=>Object.assign(document.createElement('canvas'),{width:w,height:h});
const active=(b,on)=>{b.classList.toggle('active',on);b.setAttribute('aria-pressed',!!on)},sw=(id,on)=>$(id).setAttribute('aria-checked',!!on);
const keep={get:k=>{try{return localStorage.getItem(k)}catch{return null}},set:(k,v)=>localStorage.setItem(k,v)};
let proj,editing=false,gl,program,black=false,msgTimer=0,filed='',fileHandle=null,filePick=null;
const gpu=$('gpu'),vf=new Float32Array(FRAME_SIZE);
function say(s){$('msg').textContent=s;clearTimeout(msgTimer);if(s)msgTimer=setTimeout(()=>{$('msg').textContent=''},9000)}
/*include:creature-draw.js*/
/*include:creature-sim.js*/
/*include:creature-mesh.js*/
/*include:creature-art.js*/
/*include:palm/output.js*/
/*include:palm/sound.js*/
/*include:palm/creature.js*/
/*include:palm/editor.js*/

// The project is kept in this browser with every change, photo and all, so a page that was loaded again goes on where it was. Only “Save” writes a file.
function store(mode,run){
 return new Promise((done,fail)=>{
  setTimeout(()=>fail(Error('no answer')),8000);
  const q=indexedDB.open('palmlive',1);q.onupgradeneeded=()=>q.result.createObjectStore('state');q.onerror=()=>fail(q.error);
  q.onsuccess=()=>{const db=q.result;try{const t=db.transaction('state',mode),r=run(t.objectStore('state'));t.oncomplete=()=>{db.close();done(r.result)};t.onerror=t.onabort=()=>{db.close();fail(t.error)}}catch(e){db.close();fail(e)}}
 })
}
let saveTimer=0,saving=Promise.resolve(),unread=false;
const plain=()=>JSON.stringify({...proj,photo:null}),unsaved=()=>plain()+(proj.photo?.length??0)!==filed;
function changed(){$('unsaved').hidden=!unsaved();clearTimeout(saveTimer);saveTimer=setTimeout(keepNow,300)}
function keepNow(){clearTimeout(saveTimer);const kept={project:JSON.stringify(proj),filed};return saving=saving.then(()=>store('readwrite',s=>{
  // What is there and could not be opened is put aside before anything is written over it.
  if(unread){const old=s.get('project');old.onsuccess=()=>{if(!old.result)return;const list=s.get('aside');list.onsuccess=()=>{s.put([...list.result??[],old.result.project],'aside');s.put(kept,'project');$('asideBtn').hidden=false}};return old}
  return s.put(kept,'project')})).then(()=>{unread=false}).catch(()=>say('This browser does not keep the project: save it to a file.'))}
const markFiled=()=>{filed=plain()+(proj.photo?.length??0)};

// “Zone width” of Tree Live makes the outlines wider without moving their points. Here the points are what is seen and edited, so they go where the outline is; both pages draw the same as before.
function maskFlat(p){
 const m=structuredClone(p.mask);
 for(const s of m.groups){const k=m.width[s.g];if(k===1||s.g===1)continue;if(!s.poly){for(const q of s.p)q[2]*=k;continue}const mid=i=>{const v=s.p.map(q=>q[i]);return (Math.min(...v)+Math.max(...v))/2},x=mid(0),y=mid(1);for(const q of s.p){q[0]=x+(q[0]-x)*k;if(s.g===2)q[1]=y+(q[1]-y)*k}}
 m.width=[1,m.width[1],1];try{p.mask=maskShape(m,'The mask')}catch{}
}
// A project comes in: stopped, and with the mask open only its dim light, stopped, and with the palms taken from the names and shapes of its outlines when it has none yet.
function openProject(o,isFiled=true){
 const p=upgradeProject(o);maskFlat(p);p.player??=playerFor(p.mask);proj=p;if(isFiled)markFiled();
 play=editing&&dimOn?'align':'setup';groveAir=groveNext=null;groveAsked=groveFault='';creatureOpen();editorOpen();groveAsk();showAll()
}
async function openText(text,name){
 if(playing())throw Error(ARMED);
 let o;try{o=JSON.parse(text)}catch{throw Error('“'+name+'” is not a Tree Live project.')}
 openProject(o);fileHandle=null;await keepNow();say('Opened “'+proj.name+'”.')
}
const mayLeave=()=>!unsaved()||confirm('“'+proj.name+'” has changes that are in no file. Go on and lose them?');
const menu=on=>{$('fileMenu').hidden=!on;$('fileBtn').setAttribute('aria-expanded',on)};
const tryTo=run=>async(...a)=>{menu(false);if(playing())return say(ARMED);try{await run(...a)}catch(e){if(e.name!=='AbortError')say(e.message)}};
$('fileBtn').onclick=()=>menu($('fileMenu').hidden);addEventListener('pointerdown',e=>{if(!e.target.closest?.('.menu'))menu(false)});
$('openBtn').onclick=tryTo(()=>$('openFile').click());
$('openFile').onchange=tryTo(async()=>{const f=$('openFile').files[0];$('openFile').value='';if(f&&mayLeave())await openText(await f.text(),f.name)});
$('palmsBtn').onclick=tryTo(async()=>{if(mayLeave())await openText(PALMS,'Palms')});
function download(text,name){const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([text],{type:'application/json'}));a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),20000)}
$('saveBtn').onclick=tryTo(async()=>{
 const text=JSON.stringify(upgradeProject(proj)),name=proj.name.replace(/[\\/:*?"<>|]/g,'-')+'.treelive';
 if(window.showSaveFilePicker){
  fileHandle??=await showSaveFilePicker({suggestedName:name,types:[{description:'Tree Live project',accept:{'application/json':['.treelive']}}]});
  try{const w=await fileHandle.createWritable();await w.write(text);await w.close()}catch(e){fileHandle=null;throw Error('Not saved: '+e.message+' Save again to choose a file.')}
 }else download(text,name);
 markFiled();await keepNow();changed();say('Saved “'+proj.name+'”.')
});
$('asideBtn').onclick=tryTo(async()=>{for(const [i,text] of (await store('readonly',s=>s.get('aside'))??[]).entries())download(text,'Put aside '+(i+1)+'.treelive')});
async function readPhoto(file){
 const img=new Image,url=URL.createObjectURL(file);
 try{await new Promise((done,fail)=>{img.onload=done;img.onerror=()=>fail(Error('This photo could not be read. Use a JPEG or PNG.'));img.src=url})}finally{URL.revokeObjectURL(url)}
 const c=make(),x=c.getContext('2d'),k=Math.min(W/img.naturalWidth,H/img.naturalHeight),w=img.naturalWidth*k,h=img.naturalHeight*k;
 x.fillStyle='#000';x.fillRect(0,0,W,H);x.imageSmoothingQuality='high';x.drawImage(img,(W-w)/2,(H-h)/2,w,h);return c.toDataURL('image/jpeg',.9).split(',')[1]
}
$('newBtn').onclick=tryTo(()=>{filePick='new';$('photoFile').click()});$('photoBtn').onclick=tryTo(()=>{filePick='photo';$('photoFile').click()});
$('photoFile').onchange=tryTo(async()=>{
 const f=$('photoFile').files[0];$('photoFile').value='';if(!f)return;const b64=await readPhoto(f);if(playing())throw Error(ARMED);
 if(filePick==='photo'){proj.photo=b64;photoShow();changed();return say('The mask is as it was, over the new photo.')}
 if(!mayLeave())return;const p=newProject(f.name.replace(/\.[^.]*$/,'').slice(0,200).trim()||'Palms',b64);p.show.sliders.tempo=120;openProject(p,false);fileHandle=null;changed();setEditing(true);setTool('leaf');say('Draw around the crowns and the trunks.')
});

function setEditing(on){
 if(on&&playing())return say(ARMED);
 editing=on;play=on&&dimOn?'align':'setup';(on?$('peek'):$('stage')).prepend(gpu);editorShow();showAll()
}
$('tabShow').onclick=()=>{if(editing)setEditing(false)};$('tabMask').onclick=()=>setEditing(true);
function showAll(){
 $('projName').textContent=proj.name;$('unsaved').hidden=!unsaved();$('tabShow').setAttribute('aria-selected',!editing);$('tabMask').setAttribute('aria-selected',editing);$('tabMask').disabled=playing();
 $('showPane').hidden=editing;$('maskPane').hidden=$('draw').hidden=$('tools').hidden=!editing;playerShow();soundTell();creatureTell();if(editing)editorTell()
}

// One place for the keys of both windows. While the show runs, B is Blackout, C and A are the creature, and nothing else does anything.
function keyDown(e){
 const tag=e.target?.tagName,typing=/^(INPUT|SELECT|TEXTAREA)$/.test(tag)&&e.target.type!=='range',cmd=e.metaKey||e.ctrlKey;
 // Loading a window again would show the projector white, or end the show.
 if((this===projection||playing())&&(e.code==='F5'||cmd&&e.code==='KeyR'))return e.preventDefault();
 if(e.code==='KeyB'&&!cmd&&!e.repeat&&!(tag==='INPUT'&&e.target.type==='text')){e.preventDefault();return $('black').click()}
 if(typing)return;
 if(cmd&&e.code==='KeyS'){e.preventDefault();return $('saveBtn').click()}
 // The mask is edited in this window only.
 if(this===projection)return;
 if(editing)return editorKey(e);
 if(cmd||e.repeat)return;if(e.code==='KeyC')$('creOn').click();if(e.code==='KeyA')$('creAct').click()
}
onkeydown=keyDown;onkeyup=e=>editorKeyUp(e);onblur=()=>editorDrop();
onbeforeunload=e=>{if(playing())e.preventDefault()};

let last=0,startTime=0,told=0,lastFault='',errAt=-1e9;
function frame(now){
 const real=last?Math.max(0,(now-last)*.001):0,dt=Math.min(.25,real);last=now;
 // The beat follows real time across a stall of up to two seconds, so the grid stays on the music; the creature moves by at most a quarter of a second a frame.
 showOutput();soundFrame(Math.min(2,real),playing());if(playing())creatureFrame(dt)
 if(gl&&!gl.isContextLost()&&(!document.hidden||projecting()))playerFrame();
 soundLamp();if(now-told>250){told=now;soundTell();playerHealth(now)}
}
// An error in one frame must not end the loop: the next frame is asked for first, and the error is shown at most once every two seconds.
function safeFrame(now){try{frame(now)}catch(e){lastFault=e.message;if(now-errAt>2000){errAt=now;console.error(e);say('Frame error: '+e.message)}}}
// A browser stops requestAnimationFrame while the window is covered; a worker timer goes on.
let rafAt=0;const loop=now=>{rafAt=now;requestAnimationFrame(loop);safeFrame(now)},tick=()=>{const now=performance.now();if(now-rafAt>100&&now-last>13)safeFrame(now)};
gpu.addEventListener('webglcontextlost',e=>{e.preventDefault();lastFault='WebGL · context lost';say(lastFault)});
gpu.addEventListener('webglcontextrestored',()=>{try{setup();lastFault='WebGL came back'}catch(e){lastFault=e.message;say(e.message)}});

async function begin(){
 let kept=null;try{kept=await store('readonly',s=>s.get('project'))}catch{unread=true;say('This browser did not give back the project it keeps. These are the palms the app came with; the project is put aside.')}
 store('readonly',s=>s.get('aside')).then(l=>{if(l?.length)$('asideBtn').hidden=false},()=>{});
 try{if(!kept)throw 0;openProject(JSON.parse(kept.project),false);filed=kept.filed}catch{openProject(JSON.parse(PALMS));if(kept){unread=true;say('The project kept in this browser could not be opened. These are the palms the app came with; the project is put aside.')}}
 try{setup()}catch(e){gl=null;lastFault=e.message;say(e.message)}
 $('unsaved').hidden=!unsaved();if(keep.get(MIC))micSet(true);window.ready=true;requestAnimationFrame(loop);
 try{new Worker(URL.createObjectURL(new Blob(['setInterval(()=>postMessage(0),8)'],{type:'text/javascript'}))).onmessage=tick}catch{setInterval(tick,8)}
}
begin()
