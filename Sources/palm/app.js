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
let saveTimer=0,saving=Promise.resolve();
const plain=()=>JSON.stringify({...proj,photo:null}),unsaved=()=>plain()+(proj.photo?.length??0)!==filed;
function changed(){$('unsaved').hidden=!unsaved();clearTimeout(saveTimer);saveTimer=setTimeout(keepNow,300)}
function keepNow(){clearTimeout(saveTimer);const kept={project:JSON.stringify(proj),filed};return saving=store('readwrite',s=>s.put(kept,'project')).catch(()=>say('This browser does not keep the project: save it to a file.'))}
const markFiled=()=>{filed=plain()+(proj.photo?.length??0)};

// A project comes in: black, stopped, and with the palms taken from the names and shapes of its outlines when it has none yet.
function openProject(o,isFiled=true){
 const p=upgradeProject(o);p.player??=playerFor(p.mask);proj=p;if(isFiled)markFiled();
 play='setup';groveAir=groveNext=null;groveAsked=groveFault='';creatureOpen();editorOpen();groveAsk();showAll()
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
$('saveBtn').onclick=tryTo(async()=>{
 const text=JSON.stringify(upgradeProject(proj)),name=proj.name.replace(/[\\/:*?"<>|]/g,'-')+'.treelive';
 if(window.showSaveFilePicker){
  fileHandle??=await showSaveFilePicker({suggestedName:name,types:[{description:'Tree Live project',accept:{'application/json':['.treelive']}}]});
  const w=await fileHandle.createWritable();await w.write(text);await w.close()
 }else{const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([text],{type:'application/json'}));a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),20000)}
 markFiled();await keepNow();changed();say('Saved “'+proj.name+'”.')
});
async function readPhoto(file){
 const img=new Image,url=URL.createObjectURL(file);
 try{await new Promise((done,fail)=>{img.onload=done;img.onerror=()=>fail(Error('This photo could not be read. Use a JPEG or PNG.'));img.src=url})}finally{URL.revokeObjectURL(url)}
 const c=make(),x=c.getContext('2d'),k=Math.min(W/img.naturalWidth,H/img.naturalHeight),w=img.naturalWidth*k,h=img.naturalHeight*k;
 x.fillStyle='#000';x.fillRect(0,0,W,H);x.imageSmoothingQuality='high';x.drawImage(img,(W-w)/2,(H-h)/2,w,h);return c.toDataURL('image/jpeg',.9).split(',')[1]
}
$('newBtn').onclick=tryTo(()=>{filePick='new';$('photoFile').click()});$('photoBtn').onclick=tryTo(()=>{filePick='photo';$('photoFile').click()});
$('photoFile').onchange=tryTo(async()=>{
 const f=$('photoFile').files[0];$('photoFile').value='';if(!f)return;const b64=await readPhoto(f);
 if(filePick==='photo'){proj.photo=b64;photoShow();changed();return say('The mask is as it was, over the new photo.')}
 if(!mayLeave())return;const p=newProject(f.name.replace(/\.[^.]*$/,'').slice(0,200).trim()||'Palms',b64);p.show.sliders.tempo=120;openProject(p,false);fileHandle=null;changed();setEditing(true);setTool('leaf');say('Draw around the crowns and the trunks.')
});

function setEditing(on){
 if(on&&playing())return say(ARMED);
 editing=on;play=on&&dimOn?'align':'setup';(on?$('peek'):$('stage')).prepend(gpu);editorShow();showAll()
}
$('tabShow').onclick=()=>setEditing(false);$('tabMask').onclick=()=>setEditing(true);
function showAll(){
 $('projName').textContent=proj.name;$('unsaved').hidden=!unsaved();$('tabShow').setAttribute('aria-selected',!editing);$('tabMask').setAttribute('aria-selected',editing);$('tabMask').disabled=playing();
 $('showPane').hidden=editing;$('maskPane').hidden=$('draw').hidden=$('tools').hidden=!editing;playerShow();creatureTell();if(editing)editorTell()
}

// One place for the keys of both windows. While the show runs, B is Blackout, C and A are the creature, and nothing else does anything.
function keyDown(e){
 const typing=/^(INPUT|SELECT|TEXTAREA)$/.test(e.target?.tagName)&&e.target.type!=='range',cmd=e.metaKey||e.ctrlKey;
 // Loading a window again would show the projector white, or end the show.
 if((this===projection||playing())&&(e.code==='F5'||cmd&&e.code==='KeyR'))return e.preventDefault();
 if(e.code==='KeyB'&&!cmd&&!e.repeat&&!(typing&&e.target.type!=='number')){e.preventDefault();return $('black').click()}
 if(typing)return;
 if(cmd&&e.code==='KeyS'){e.preventDefault();return $('saveBtn').click()}
 if(editing)return editorKey(e);
 if(cmd||e.repeat)return;if(e.code==='KeyC')$('creOn').click();if(e.code==='KeyA')$('creAct').click()
}
onkeydown=keyDown;onkeyup=e=>editorKeyUp(e);onblur=()=>editorDrop();
onbeforeunload=e=>{if(playing())e.preventDefault()};

let last=0,startTime=0,told=0,lastFault='',errAt=-1e9;
function frame(now){
 const real=last?Math.max(0,(now-last)*.001):0,dt=Math.min(.25,real);last=now;
 // The beat follows real time across a stall of up to two seconds, so the grid stays on the music; the creature moves by at most a quarter of a second a frame.
 showOutput();const db=Math.min(2,real)*tempo()/60;if(play==='show'){palmBeat+=db;if(!palmHold)palmCue+=db;creatureFrame(dt)}
 if(gl&&!gl.isContextLost()&&(!document.hidden||projecting()))playerFrame();
 if(now-told>250){told=now;playerHealth(now)}
}
// An error in one frame must not end the loop: the next frame is asked for first, and the error is shown at most once every two seconds.
function safeFrame(now){try{frame(now)}catch(e){lastFault=e.message;if(now-errAt>2000){errAt=now;console.error(e);say('Frame error: '+e.message)}}}
// A browser stops requestAnimationFrame while the window is covered; a worker timer goes on.
let rafAt=0;const loop=now=>{rafAt=now;requestAnimationFrame(loop);safeFrame(now)},tick=()=>{const now=performance.now();if(now-rafAt>100&&now-last>13)safeFrame(now)};
try{new Worker(URL.createObjectURL(new Blob(['setInterval(()=>postMessage(0),8)'],{type:'text/javascript'}))).onmessage=tick}catch{setInterval(tick,8)}
gpu.addEventListener('webglcontextlost',e=>{e.preventDefault();lastFault='WebGL · context lost';say(lastFault)});
gpu.addEventListener('webglcontextrestored',()=>{try{setup();lastFault='WebGL came back'}catch(e){lastFault=e.message;say(e.message)}});

async function begin(){
 let kept=null;try{kept=await store('readonly',s=>s.get('project'))}catch{}
 try{if(!kept)throw 0;openProject(JSON.parse(kept.project),false);filed=kept.filed}catch{openProject(JSON.parse(PALMS));if(kept)say('The project kept in this browser is damaged. These are the palms the app came with.')}
 if(keep.get(DARK))$('black').click();
 try{setup()}catch(e){gl=null;lastFault=e.message;say(e.message)}
 $('unsaved').hidden=!unsaved();window.ready=true;requestAnimationFrame(loop)
}
begin()
