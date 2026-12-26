const bridge=window.webkit?.messageHandlers?.tree||null,gpu=$('gpu'),warn=$('warn');
let editing=false,gl,program,uniforms,texture,mapData,worker,working=false,latest='',queued='',sending=false,syphon=false,screenCtx;
const names=['Black Parasite','The Watcher','Infection','Kundalini','The Abyss','Ritual','Acid 303','Biomechanical','Void','Furnace','Tentacles','The Hive','Serpent','Chameleon','Jaguar','Peacock','Mycelium','Frost','Fireflies','Medusa','Neon','Grid','Bark','Lightning'];
const palette='9fc5ed ff411e b079ff 51ffc1 987aff ff7932 d0ff1f c0cbd8 74a99f f33a2d ff268e f79e22 6fe02a 35d6c4 f59a23 2f8dff 8cffcc bfeaff d8ff4d ff5ccf ff2fa0 b56cff ff7a1a 9ec5ff'.split(' ');
let scene=0,previous=0,fade=0,duration=0,paused=false,black=false,white=false,drop=0,beat=0,tm=0,drift=0,phrase=0,taps=[],tmBase=0,tmOldOff=0;
const num=id=>+$(id).value,active=(id,on)=>$(id).classList.toggle('active',on),two=n=>String(n).padStart(2,'0'),sw=(id,on)=>$(id).setAttribute('aria-checked',!!on);
const LEGACY='treelive2.mask',KEY='treelive2.mask.grid0468';
function upgradeMask(t){
 if(t.on.length===3){t.on.push(false);t.edge.push(14);t.width.push(1)}
 return t
}
function cachedMap(key){
 try{let t=JSON.parse(localStorage.getItem(key));return t&&validMap(t)?upgradeMask(t):null}catch{return null}
}
$('prior').hidden=!cachedMap(LEGACY);
$('prior').onclick=()=>{let t=cachedMap(LEGACY);if(t){saveState();m=t;sel=0;vertex=0;sync()}};
const VIGNETTE='treelive2.vignette';
try{let v=localStorage.getItem(VIGNETTE);if(v!==null&&+v>=0&&+v<=100)$('vignette').value=+v}catch{}
$('vignette').oninput=()=>$('vignetteO').textContent=$('vignette').value+'%';
$('vignette').onchange=()=>{try{localStorage.setItem(VIGNETTE,$('vignette').value)}catch{}$('vignette').blur()};
$('vignette').oninput();
let restored=false,saveTimer=0;
function validMap(t){
 try{return t.version===1&&Array.isArray(t.groups)&&t.groups.length>0&&t.groups.length<=150&&t.groups.every(s=>[0,1,2,3].includes(s.g)&&s.g<t.on.length&&(s.slot==null||[0,1].includes(s.slot))&&s.p.length>=(s.poly?3:2)&&s.p.length<800&&s.p.every(v=>v.length===(s.poly?2:3)&&v.every(x=>Number.isFinite(x)&&Math.abs(x)<9000)))&&[t.dx,t.dy,t.zoom,...t.edge,...t.width].every(Number.isFinite)&&t.zoom>=.1&&t.zoom<=4&&[3,4].includes(t.on.length)&&t.edge.length===t.on.length&&t.width.length===t.on.length}catch{return false}
}
let rawMap=null;try{rawMap=localStorage.getItem(KEY)}catch{}
const savedMap=cachedMap(KEY);if(savedMap){m=savedMap;restored=true}
// A saved mask that does not read is not thrown away: a copy stays under its own key, and the panel says so.
const maskLost=!savedMap&&!!rawMap;if(maskLost)try{localStorage.setItem(KEY+'.rejected',rawMap)}catch{}
// One-time: the right crown circle goes down until it touches the bottom edge of the output. A mask saved before this build gets the same move.
const NUDGE='treelive2.nudge.crownB2';
try{
 if(savedMap&&!localStorage.getItem(NUDGE)){
  const k=m.zoom*.9375;
  for(const s of m.groups)if(s.g===2&&(s.slot??(s.p[0][0]<900?0:1))===1){
   const low=Math.max(...s.p.map(p=>p[1])),d=(1080-((low-640)*k+540+m.dy))/k;
   for(const p of s.p)p[1]+=d
  }
  localStorage.setItem(KEY,JSON.stringify(m))
 }
 localStorage.setItem(NUDGE,'1')
}catch{}
function store(s){
 clearTimeout(saveTimer);
 // Only a mask that will read back is saved, so a bad edit cannot replace the last good one.
 let ok=false;try{ok=validMap(JSON.parse(s))}catch{}
 if(!ok){$('saveStatus').textContent='This edit is not saved: the mask went out of bounds. Undo the last step (Cmd+Z).';return}
 try{localStorage.setItem(KEY,s);$('saveStatus').textContent='Saved on this Mac · '+new Date().toLocaleTimeString('en-GB',{hour:'2-digit',minute:'2-digit'})+'. Use a JSON file to move it to another Mac.'}
 catch{$('saveStatus').textContent='Autosave is not available. Save a JSON file before you close.'}
}
$('saveStatus').textContent=maskLost?'The autosaved mask could not be read, so the original is open. A copy of yours is kept on this Mac.':restored?'Mask restored from autosave. Use a JSON file to move it to another Mac.':'Edits are saved automatically on this Mac. Use a JSON file to move them to another Mac.';
function fail(s){warn.hidden=false;warn.textContent=s;$('nativeStatus').textContent=s}
function setup(){
 if(bridge){gpu.width=960;gpu.height=540}
 gl=gpu.getContext('webgl2',{alpha:false,depth:false,antialias:false});
 if(!gl)throw Error('WebGL 2 is needed. Check hardware acceleration.');
 program=gl.createProgram();
 for(let [type,src] of [[gl.VERTEX_SHADER,'void main(){gl_Position=vec4(gl_VertexID==1?3.:-1.,gl_VertexID==2?3.:-1.,0.,1.);}'],[gl.FRAGMENT_SHADER,fragment]]){
  let s=gl.createShader(type);gl.shaderSource(s,'#version 300 es\nprecision highp float;precision highp int;precision highp sampler2D;\n'+src);gl.compileShader(s);
  if(!gl.getShaderParameter(s,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(s));
  gl.attachShader(program,s);gl.deleteShader(s)
 }
 gl.linkProgram(program);if(!gl.getProgramParameter(program,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(program));
 gl.useProgram(program);gl.viewport(0,0,gpu.width,gpu.height);
 const loc=n=>gl.getUniformLocation(program,n);
 uniforms=FRAME_NAMES.map(loc);
 gl.uniform2f(loc('resolution'),gpu.width,gpu.height);gl.uniform1i(loc('atlas'),0);
 texture=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,texture);
 for(let p of [gl.TEXTURE_MIN_FILTER,gl.TEXTURE_MAG_FILTER])gl.texParameteri(gl.TEXTURE_2D,p,gl.LINEAR);
 for(let p of [gl.TEXTURE_WRAP_S,gl.TEXTURE_WRAP_T])gl.texParameteri(gl.TEXTURE_2D,p,gl.CLAMP_TO_EDGE);
 gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL,false);
 if(mapData)upload()
}
function upload(){
 gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,1920,1620,0,gl.RGBA,gl.UNSIGNED_BYTE,mapData.buf);
 warn.hidden=true;if(syphon)sendMap()
}
// Packs RGBA bytes as a PNG (RGB, the alpha is always full) and returns it in base64. It runs inside the map worker, where WebKit can read neither a canvas blob nor any other blob for a page opened from a file, so the PNG is put together by hand around the browser's own deflate.
async function packPNG(buf,W,H){
 const raw=new Uint8Array((W*3+1)*H);
 for(let y=0,o=0,i=0;y<H;y++){raw[o++]=0;for(let x=0;x<W;x++,i+=4){raw[o++]=buf[i];raw[o++]=buf[i+1];raw[o++]=buf[i+2]}}
 const cs=new CompressionStream('deflate'),wr=cs.writable.getWriter();wr.write(raw);wr.close();
 const parts=[],rd=cs.readable.getReader();let len=0;
 for(;;){const {done,value}=await rd.read();if(done)break;parts.push(value);len+=value.length}
 const table=new Uint32Array(256);for(let n=0;n<256;n++){let c=n;for(let k=0;k<8;k++)c=c&1?0xedb88320^(c>>>1):c>>>1;table[n]=c}
 const out=new Uint8Array(8+25+13+12+len+12);let p=8;out.set([137,80,78,71,13,10,26,10]);
 const u32=v=>{out[p++]=v>>>24;out[p++]=v>>>16&255;out[p++]=v>>>8&255;out[p++]=v&255};
 const chunk=(type,list)=>{let n=0;for(const d of list)n+=d.length;u32(n);const s=p;for(let i=0;i<4;i++)out[p++]=type.charCodeAt(i);for(const d of list){out.set(d,p);p+=d.length}let c=-1;for(let i=s;i<p;i++)c=table[(c^out[i])&255]^(c>>>8);u32(~c>>>0)};
 chunk('IHDR',[new Uint8Array([W>>>24,W>>>16&255,W>>>8&255,W&255,H>>>24,H>>>16&255,H>>>8&255,H&255,8,2,0,0,0])]);
 chunk('sRGB',[new Uint8Array([0])]);chunk('IDAT',parts);chunk('IEND',[]);
 let s='';for(let i=0;i<out.length;i+=32768)s+=String.fromCharCode.apply(null,out.subarray(i,i+32768));
 return btoa(s)
}
// The app gets the map as a PNG. While Syphon is on, the worker that computes the map also packs it (mapData.png), so the panel's own thread, which drives every output frame, does not stall on each mask edit. Without that copy (Syphon just switched on, or no worker) it is packed here, once.
function sendMap(){
 if(!mapData)return;
 if(mapData.png){bridge.postMessage({kind:'atlas',data:mapData.png});return}
 const c=make();c.height=1620;
 c.getContext('2d').putImageData(new ImageData(new Uint8ClampedArray(mapData.buf.buffer),1920,1620),0,0);
 bridge.postMessage({kind:'atlas',data:c.toDataURL().split(',')[1]})
}
function queueField(){
 $('branchNo').textContent='CONTOUR '+(sel+1)+' OF '+m.groups.length;
 let s=JSON.stringify(m);if(s===latest)return;
 if(latest){clearTimeout(saveTimer);saveTimer=setTimeout(()=>store(s),500)}
 latest=queued=s;$('mapStatus').textContent='Updating map…';pump()
}
function pump(){
 if(working||!queued)return;
 let state=JSON.parse(queued);queued='';working=true;
 if(worker)worker.postMessage({m:state,png:!!(bridge&&syphon)});else setTimeout(()=>accept(field(state)),0)
}
function accept(data){
 working=false;mapData=data;orbAdopt(data);placeOrbs();strikePoints();if(uniforms)upload();else if(syphon)sendMap();
 if(queued)pump();else $('mapStatus').textContent='Map ready'
}
try{
 const url=URL.createObjectURL(new Blob([[sample,polygon,field,packPNG].map(f=>f.toString()).join('\n')+'\nonmessage=async e=>{const r=field(e.data.m);if(e.data.png)try{r.png=await packPNG(r.buf,1920,1620)}catch{}postMessage(r,[r.buf.buffer])}'],{type:'text/javascript'}));
 worker=new Worker(url);worker.onmessage=e=>accept(e.data);worker.onerror=()=>{worker.terminate();worker=null;working=false;queued=latest;pump()}
}catch{worker=null}
// WebKit's canvas has no blur filter, so the exported PNG gets its soft edge here: three box blurs of the coverage, which is a Gaussian of the same width to within a pixel.
function softAlpha(c,sigma,hex){
 const w=c.canvas.width,h=c.canvas.height,img=c.getImageData(0,0,w,h),d=img.data,n=w*h,r=Math.max(1,Math.round(sigma)),k=1/(2*r+1);
 const a=new Float32Array(n),t=new Float32Array(n);for(let i=0;i<n;i++)a[i]=d[i*4+3];
 for(let pass=0;pass<3;pass++){
  for(let y=0;y<h;y++){const o=y*w;let s=0;for(let x=-r;x<w;x++){if(x+r<w)s+=a[o+x+r];if(x-r-1>=0)s-=a[o+x-r-1];if(x>=0)t[o+x]=s*k}}
  for(let x=0;x<w;x++){let s=0;for(let y=-r;y<h;y++){if(y+r<h)s+=t[(y+r)*w+x];if(y-r-1>=0)s-=t[(y-r-1)*w+x];if(y>=0)a[y*w+x]=s*k}}
 }
 const R=parseInt(hex.slice(1,3),16),G=parseInt(hex.slice(3,5),16),B=parseInt(hex.slice(5,7),16);
 for(let i=0;i<n;i++){d[i*4]=R;d[i*4+1]=G;d[i*4+2]=B;d[i*4+3]=Math.round(a[i])}
 c.putImageData(img,0,0)
}
function saveNative(blob,name){
 let r=new FileReader();r.onload=()=>bridge.postMessage({kind:'save',name,data:r.result.split(',')[1]});r.readAsDataURL(blob)
}
if(bridge){
 $('screen').hidden=true;$('syphon').hidden=false;
 $('syphon').onclick=()=>{$('syphon').disabled=true;bridge.postMessage({kind:syphon?'stop':'start'})};
 window.syphonState=(on,msg)=>{syphon=on;sending=false;$('syphon').disabled=false;active('syphon',on);$('nativeStatus').textContent=msg;if(on)sendMap()};
 // The app's answer to a frame brings the audio levels along while the output runs, so they need no message of their own.
 window.frameAck=(lo,mid,hi,amp)=>{sending=false;if(lo!==undefined)window.nativeLevels(lo,mid,hi,amp)};
}else $('screen').onclick=()=>{
 projection=window.open('','tripLive','width=960,height=540');if(!projection){say('Allow pop-up windows to use the projector output');return}
 let d=projection.document;d.title='TRIP · LIVE';d.body.style='background:black;margin:0;overflow:hidden;cursor:none';
 let C=d.createElement('canvas');C.width=W;C.height=H;C.style='width:100vw;height:100vh;object-fit:contain';d.body.replaceChildren(C);
 screenCtx=C.getContext('2d',{alpha:false});C.ondblclick=()=>d.fullscreenElement?d.exitFullscreen():d.documentElement.requestFullscreen();
 projection.onkeyup=e=>{if(e.code==='KeyF')strobeHold=false};projection.onkeydown=e=>{if(!editing)shortcut(e);else if(!e.repeat&&e.code==='KeyB')$('black').click()};say('Double-click the projector window for full screen.')
};
let stepNo=2;
function setEditing(on){
 editing=on;orbEdit=on&&stepNo===4;document.body.classList.toggle('orbstep',orbEdit);orbShow();$('editBox').hidden=$('mappingTools').hidden=!on;$('mixer').hidden=on;
 document.body.classList.toggle('editing',on);active('edit',on);active('tabLive',!on);
 if(!on&&white)$('test').click();
 refresh()
}
$('edit').onclick=()=>setEditing(true);$('tabLive').onclick=$('doneMask').onclick=()=>setEditing(false);
const hints=['Move the whole mask with the sliders on the right until the trunk in the photo and in the projection match.','Click to select a contour, drag to move a point.','This is how the mask looks on the output.','The output picture: drag circles to move them, scroll to resize.'];
function setStep(n){
 stepNo=n;orbEdit=editing&&n===4;document.body.classList.toggle('orbstep',orbEdit);orbShow();
 for(const el of document.querySelectorAll('[data-step]'))el.hidden=+el.dataset.step!==n;
 [1,2,3,4].forEach(i=>{active('step'+i,i===n);$('step'+i).setAttribute('aria-pressed',i===n)});
 $('stepHint').textContent=hints[n-1];
 if(n===3)$('mode').selectedIndex=1;else if($('mode').selectedIndex===1)$('mode').selectedIndex=0;
 syncChips();refresh()
}
[1,2,3,4].forEach(i=>$('step'+i).onclick=()=>setStep(i));
$('orbGo').onclick=()=>{setEditing(true);setStep(4)};
for(const [id,d] of [['branchPrev',-1],['branchNext',1]])$(id).onclick=()=>{sel=(sel+d+m.groups.length)%m.groups.length;vertex=0;sync()};
$('centerMask').onclick=()=>{saveState();m.dx=m.dy=0;m.zoom=1;sync()};
const chipSets=[...document.querySelectorAll('.chips[data-for]')].map(box=>{
 const list=$(box.dataset.for);
 return {list,keys:[...list.options].map((o,i)=>{
  const b=document.createElement('button');b.textContent=o.textContent;
  b.onclick=()=>{list.selectedIndex=i;list.onchange?.({target:list});b.blur();syncChips()};
  box.append(b);return b
 })}
});
function syncChips(){for(const {list,keys} of chipSets)keys.forEach((b,i)=>{b.classList.toggle('active',i===list.selectedIndex);b.setAttribute('aria-pressed',i===list.selectedIndex)})}
const buttons=names.map((s,i)=>{
 let b=document.createElement('button');b.title=s;b.style.setProperty('--c','#'+palette[i]);b.innerHTML='<i class="bar" style="background:#'+palette[i]+'"></i><span class="txt"><b>'+s+'</b><span class="meta"><span class="num">'+two(i+1)+'</span>'+(i<12?'<kbd>'+'1234567890−='[i]+'</kbd>':'')+'</span></span><i class="q" hidden></i>';
 b.onclick=()=>{padTree(i);b.blur()};$('bank').append(b);return b
});
function select(i){
 i=(i+names.length)%names.length;
 if(i!==scene){
  // The shader gets the scene clock as a 32-bit number, which turns coarse after hours. At a scene change the incoming scene starts on a clock brought back under 4000, and the outgoing one keeps its own (tmOldOff) until it has faded.
  if(fade>0&&i===previous&&tmOldOff){tmBase-=tmOldOff;tmOldOff=-tmOldOff}
  else{tmOldOff=0;if(tm-tmBase>=4000){const nb=tmBase+Math.floor((tm-tmBase)/4000)*4000;tmOldOff=nb-tmBase;tmBase=nb}}
  previous=scene;scene=i;fade=duration=num('fade')
 }
 backFollowScene(scene);
 buttons.forEach((b,j)=>{b.classList.toggle('active',j===scene);b.setAttribute('aria-pressed',j===scene)});$('current').textContent=names[scene];phrase=0;
 if(white)$('test').click()
}
$('prev').onclick=()=>select(scene-1);$('next').onclick=()=>select(scene+1);
$('pause').onclick=()=>{paused=!paused;active('pause',paused);$('pause').textContent=paused?'Resume · Space':'Pause · Space'};
$('hit').onclick=()=>drop=1;
$('black').onclick=()=>{black=!black;active('black',black);$('black').textContent=black?'Restore · B':'Blackout · B'};
$('test').onclick=()=>{white=!white;active('test',white)};
$('resetBeat').onclick=()=>beat=phase=phrase=0;
for(const [id,d] of [['bpmDown',-1],['bpmUp',1]])$(id).onclick=()=>{$('tempo').value=Math.max(40,Math.min(260,Math.round(((num('tempo')||150)+d)*10)/10))};
$('tempo').onchange=()=>{$('tempo').value=Math.max(40,Math.min(260,num('tempo')||150));$('tempo').blur()};
$('tap').onclick=()=>{
 let t=performance.now();if(t-taps.at(-1)>1600)taps=[];taps.push(t);taps=taps.slice(-9);
 let gaps=taps.slice(1).map((x,i)=>x-taps[i]).sort((x,y)=>x-y);
 if(gaps.length)$('tempo').value=Math.min(260,Math.max(40,Math.round(600000/gaps[gaps.length>>1])/10));
 beat=Math.round(beat);phase=phrase=0
};
for(let id of ['speed','gain','hue','pulse','sense','fade']){
 let s=$(id);s.oninput=()=>$(id+'O').textContent=id==='fade'?dol(s.value):s.value+(id==='hue'?'°':'%');s.oninput();s.onchange=()=>s.blur()
}
// Right column: every section opens and closes on its own. A dot on a header shows that something in it is running; the line next to it says what.
const heads=[...document.querySelectorAll('.accHead')];
const paneOpen=id=>!$(id).hidden;
// on: true opens, false closes, undefined flips.
function showPane(id,on){
 const b=heads.find(h=>h.dataset.pane===id);if(!b)return;
 if(on===undefined)on=!paneOpen(id);
 $(id).hidden=!on;b.setAttribute('aria-expanded',on);b.querySelector('.mark').textContent=on?'−':'+';
 try{localStorage.setItem('treelive2.panes',JSON.stringify(heads.map(h=>h.dataset.pane).filter(paneOpen)))}catch{}
}
// A pad of one layer brings up that layer's section in place of the other layer's, when only the other one is open.
function swapPane(from,to){if(paneOpen(from)&&!paneOpen(to)){showPane(from,false);showPane(to,true)}}
heads.forEach(b=>b.onclick=()=>{showPane(b.dataset.pane);b.blur()});
let firstPanes=['treePane'];try{const p=JSON.parse(localStorage.getItem('treelive2.panes'));if(Array.isArray(p))firstPanes=p}catch{}
for(const id of firstPanes)showPane(id,true);
// Inside “Auto” each lane opens and closes on its own too.
const lanes=['tSeq','tMod','bSeq','bMod'];
function openLane(id,on){
 if(on===undefined)on=$(id+'Body').hidden;
 $(id+'Body').hidden=!on;$(id+'Open').setAttribute('aria-expanded',on)
}
for(const k of lanes)$(k+'Open').onclick=()=>{openLane(k);$(k+'Open').blur()};
$('keysBtn').onclick=()=>{$('keysCard').open?$('keysCard').close():$('keysCard').showModal();$('keysBtn').blur()};$('keysClose').onclick=()=>$('keysCard').close();
for(const id of ['speed','gain','hue','pulse','depth','fade','vignette','sense']){
 const s=$(id);s.title='Double-click to reset';
 s.ondblclick=()=>{s.value=s.dataset.def??s.defaultValue;s.oninput?.({target:s});s.onchange?.({target:s})}
}
const tint=i=>[0,2,4].map(k=>parseInt(palette[i].slice(k,k+2),16)/255);
function shortcut(e){
 if(e.ctrlKey||e.metaKey||e.altKey)return;
 // Blackout works from everywhere, a focused field or list included; the letter never gets into it.
 if(e.code==='KeyB'){e.preventDefault();if(!e.repeat)$('black').click();return}
 if(e.repeat||e.target?.type==='number'||e.target?.tagName==='SELECT')return;
 if(e.shiftKey){
  // Shift is the background's layer: digits pick a background, A arms its automation.
  const digit=/^Digit(\d)$/.exec(e.code);
  if(digit){e.preventDefault();const i=(+digit[1]+9)%10;if(bQEdit)padBack(i);else{back.on=true;backSelect(i)}return}
  if(e.code==='KeyA'){e.preventDefault();$('backArm').click();return}
  if(e.code==='Slash'){e.preventDefault();$('keysBtn').click();return}
 }
 if(e.code==='BracketLeft'||e.code==='BracketRight'){e.preventDefault();backSelect(back.mode+(e.code==='BracketLeft'?-1:1));return}
 let id={Space:'pause',ArrowLeft:'prev',ArrowRight:'next',KeyA:'arm',KeyD:'hit',KeyT:'tap',KeyG:'backOn',KeyQ:'treeOn',KeyS:'strobe'}[e.code];
 if(e.code==='KeyF'){e.preventDefault();strobeHold=true;return}
 if(id){e.preventDefault();$(id).click();return}
 let i='1234567890-='.indexOf(e.key);
 // While a queue is edited, a digit does what its pad does: puts it in the queue or takes it out.
 if(i>=0)tQEdit?padTree(i):select(i)
}
const ticks=Array.from({length:16},()=>{let dot=document.createElement('i');$('ticks').append(dot);return dot});
const phraseBars=Array.from({length:16},()=>{let i=document.createElement('i');$('phraseBars').append(i);return i});
const bars=['Bass','Mid','High'].map(n=>{let l=document.createElement('label'),d=document.createElement('div'),i=document.createElement('i');d.append(i);l.append(n,d);$('meters').append(l);return i});
const chipBars=[...$('soundChip').querySelectorAll('.lv i')],barShown=[-1,-1,-1];
let stream,ac,analyser,spectrum,wave,demo=false,levels=[0,0,0],source,sink,quiet=0,audioTick=0,ref=-30;
// In the Mac app the input is captured natively: WebKit capture either returns silence (raw) or makes macOS duck other audio (voice processing).
let native=null,nativeLabel='',bassSlow=0,hitWait=0,bassHit=false;
try{bassHit=localStorage.getItem('treelive2.bassHit')==='1'}catch{}
function showBassHit(){sw('bassHit',bassHit)}
$('bassHit').onclick=()=>{bassHit=!bassHit;try{localStorage.setItem('treelive2.bassHit',bassHit?'1':'0')}catch{}showBassHit();$('bassHit').blur()};showBassHit();
function stopAudio(){
 if(bridge&&native){native=null;bridge.postMessage({kind:'audio',on:false})}
 stream?.getTracks().forEach(t=>t.stop());stream=analyser=source=sink=null;if(ac)ac.onstatechange=null;ac?.close();ac=null;demo=false;quiet=audioTick=0;ref=-30;
 $('audioStatus').textContent='Input is off. The beat follows the BPM.';soundShow()
}
// The input switch in “Sound”, its copy in the time strip, and “Demo”.
function soundShow(){
 const on=!!(stream||native);sw('listen',on);sw('soundChip',on);active('demo',demo);$('demo').setAttribute('aria-pressed',demo);
 $('soundState').textContent=on?'input':demo?'demo':'off';$('soundChip').classList.toggle('fed',on||demo)
}
$('demo').onclick=()=>{let on=!demo;stopAudio();demo=on;soundShow();if(on)$('audioStatus').textContent='Simulated levels, no sound.';$('demo').blur()};
const wake=()=>{if(ac&&ac.state!=='running')ac.resume().catch(()=>{})};
addEventListener('pointerdown',wake);
if(bridge){
 window.audioState=(on,text,list,id)=>{
  $('listen').disabled=$('demo').disabled=false;
  if(!on){native=null;soundShow();$('audioStatus').textContent=text;return}
  native={b:[-100,-100,-100],amp:0,at:performance.now()};nativeLabel=text;quiet=audioTick=0;ref=-30;
  soundShow();$('audioStatus').textContent='Analysing the input. Nothing is recorded or played back.';
  $('device').replaceChildren(new Option('System input',''),...list.map(([uid,name])=>new Option(name,uid)));$('device').value=id
 };
 window.nativeLevels=(lo,mid,hi,amp)=>{if(native){native.b=[lo,mid,hi];native.amp=amp;native.at=performance.now()}}
}
async function listen(){
 stopAudio();$('listen').disabled=$('demo').disabled=true;$('audioStatus').textContent='Waiting for access to the audio input…';
 if(bridge){bridge.postMessage({kind:'audio',on:true,device:$('device').value});return}
 try{
 if(!navigator.mediaDevices?.getUserMedia)throw Error();
 let id=$('device').value;
 stream=await navigator.mediaDevices.getUserMedia({video:false,audio:{echoCancellation:false,autoGainControl:false,noiseSuppression:false,...(id?{deviceId:{exact:id}}:{})}});
 // The context is created after capture starts, and the graph is kept pulled through a silent output.
 ac=new AudioContext();wake();ac.onstatechange=wake;
 source=ac.createMediaStreamSource(stream);analyser=ac.createAnalyser();analyser.fftSize=2048;analyser.smoothingTimeConstant=.54;
 source.connect(analyser);sink=ac.createGain();sink.gain.value=0;analyser.connect(sink);sink.connect(ac.destination);
 spectrum=new Float32Array(analyser.frequencyBinCount);wave=new Float32Array(analyser.fftSize);
 soundShow();$('audioStatus').textContent='Analysing the input. Nothing is recorded or played back.';
 let ds=(await navigator.mediaDevices.enumerateDevices()).filter(d=>d.kind==='audioinput');
 $('device').replaceChildren(new Option('System input',''),...ds.map((d,i)=>new Option(d.label||'Input '+(i+1),d.deviceId)));$('device').value=id
 }catch{stopAudio();$('audioStatus').textContent='The input is not available. Check microphone access, or open the HTML version in Chrome.'}
 finally{$('listen').disabled=$('demo').disabled=false}
}
$('listen').onclick=()=>{stream||native?stopAudio():listen();$('listen').blur()};$('soundChip').onclick=()=>{$('listen').click();$('soundChip').blur()};
for(const b of document.querySelectorAll('[data-act]'))b.onclick=()=>{if(b.dataset.act==='demo'){if(!demo)$('demo').click()}else if(!(stream||native))listen();b.blur()};
$('device').onchange=()=>{if(stream||native)listen();$('device').blur()};
window.onpagehide=()=>{if(latest)store(latest);stopAudio();if(projection&&!projection.closed)projection.close()};
function fft(dt){
 let a=[0,0,0],db=null,amp=0,issue='',label='';
 if(analyser){
 analyser.getFloatFrequencyData(spectrum);analyser.getFloatTimeDomainData(wave);
 for(let i=0;i<wave.length;i++){let v=Math.abs(wave[i]);if(v>amp)amp=v}
 db=[[35,160],[160,2200],[2200,12000]].map(([lo,hi])=>{
 let max=-100;for(let i=Math.ceil(lo*2048/ac.sampleRate);i<Math.min(hi*2048/ac.sampleRate,spectrum.length);i++)max=Math.max(max,spectrum[i]);
 return max
 });
 const t=stream.getAudioTracks()[0];label=t?.label||'Input';
 issue=ac.state!=='running'?'The system stopped the audio engine ('+ac.state+'). Click in the window or turn the input on again.':!t||t.readyState!=='live'?'The input was disconnected. Turn it on again.':t.muted?'The system gives no sound from this input. Check microphone access in System Settings.':''
 }else if(native){
 db=native.b;amp=native.amp;label=nativeLabel;
 // The app sends levels many times a second. When they stop coming (input unplugged, capture interrupted), the last ones must not stay on the picture.
 if(performance.now()-native.at>1500){db=[-100,-100,-100];amp=0;issue='The input stopped sending sound. Check the device or turn the input on again.'}
 }
 if(db){
 const peak=Math.max(...db);
 // Auto range: the top follows the recent peak (falls 3 dB a second, kept between -62 and -15 dB), the scale spans 35 dB below it.
 ref=Math.min(-15,Math.max(-62,ref-dt*3,peak));a=db.map(v=>Math.max(0,(v-ref+35)/35)**1.5);
 // "quiet" counts seconds of exact digital silence, not a low level.
 quiet=amp>1e-6||issue?0:quiet+dt;audioTick+=dt;
 if(audioTick>.5){
 audioTick=0;wake();
 $('audioStatus').textContent=issue||(quiet>2?'Tree Live gets only silence from this input. Check its microphone access in System Settings, or choose another input.':quiet>.4?'No signal yet, checking the input…':label+' · level '+(amp>0?Math.round(20*Math.log10(amp)):-120)+' dB'+(peak<-85?' · very quiet, raise the input level in macOS':''))
 }
 }else if(demo)a=[Math.exp(-6*(beat%1)),.55*Math.exp(-4*((beat+.5)%1)),.62*Math.exp(-6*(2*beat%1))];
 levels=a.map((v,i)=>Math.min(1,Math.max(levels[i]*Math.exp(-dt*9),v*num('sense')/100)));
 // The meters are redrawn on every other frame, and only when their value changed.
 if(uiNow)bars.forEach((b,i)=>{const w=Math.round(levels[i]*100);if(w!==barShown[i]){barShown[i]=w;b.style.width=w+'%';chipBars[i].style.height=Math.round(3+levels[i]*11)+'px'}});
 // A bass hit that stands out from the running average fires the impulse wave, at most once a bar.
 bassSlow+=(levels[0]-bassSlow)*(1-Math.exp(-dt*3));hitWait=Math.max(0,hitWait-dt);
 if(bassHit&&(analyser||native||demo)&&!hitWait&&levels[0]>.55&&levels[0]-bassSlow>.3){drop=1;hitWait=240/Math.max(40,Math.min(260,num('tempo')||150))}
}
/*include:auto.js*/

/*include:back.js*/

/*include:fx.js*/

/*include:orbs.js*/

// The line on each section header, the “auto” marks on sliders a motion lane is driving, and the list of who listens to sound.
const kinds=n=>n+(n===1?' circle':' circles');
const listenRows=[['Tree','treePane'],['Background','backPane'],['Impulse on bass','fxPane'],['Strobe on bass','fxPane']].map(([name,pane])=>{
 const b=document.createElement('button'),n=document.createElement('span'),st=document.createElement('span');n.textContent=name;b.append(n,st);
 b.onclick=()=>{showPane(pane,true);b.blur()};$('listeners').append(b);return st
});
function band(id,on,depth){
 const s=$(id),pos=(s.value-s.min)/(s.max-s.min)*100,half=depth*.2,a=Math.max(0,pos-half),b=Math.min(100,pos+half);
 $(id+'Tag').hidden=!on;$(id+'Band').hidden=!on;$(id+'Band').style.left=a+'%';$(id+'Band').style.width=(b-a)+'%'
}
let sumKey='';
function summaries(){
 const src=!!(stream||native),ok=src||demo,tAny=tSeq||tMod,a=back.auto,bAny=a.seq||a.mod,byBass=fxs.rate==='bass',hit=num('punch'),flash=fxs.strobe||strobeHold,re=back.sets[back.mode][4];
 const key=[src,demo,tSeq,tMod,profile,tSnd,num('gain'),num('speed'),num('hue'),num('depth'),num('pulse'),back.on,back.mode,back.snd,a.seq,a.mod,a.profile,a.depth,re,...back.sets[back.mode].slice(0,3),flash,byBass,hit,bassHit,orbs.count,num('vignette')].join();
 document.body.classList.toggle('qedit',tQEdit||bQEdit);
 if(key===sumKey)return;sumKey=key;
 const set=(pane,live,text)=>{const h=heads.find(b=>b.dataset.pane===pane);h.classList.toggle('lit',!!live);h.querySelector('.sum').textContent=text};
 set('treePane',tAny,'brightness '+num('gain')+'% · auto '+(!tAny?'off':profile<0?'no program':programs[profile][0]));
 set('backPane',bAny&&back.on,!back.on?'layer off':backNames[back.mode]+' · auto '+(!bAny?'off':a.profile<0?'no program':backPrograms[a.profile][0]));
 set('fxPane',flash,flash?'strobe on':hit?'impulse every '+hit:bassHit?'impulse on bass':'impulse and strobe');
 set('soundPane',ok,src?'input listening':demo?'demo':'input off');
 set('outPane',false,kinds(orbs.count)+' · vignette '+num('vignette')+'%');
 $('tNoSound').hidden=!tSnd||ok;$('bNoSound').hidden=!back.snd||ok;
 // The sound switch in the time strip turns amber when something waits for bass and no input is on.
 $('soundChip').classList.toggle('warn',!ok&&(bassHit||byBass));
 [[tSnd,'strength '+num('pulse')+'%'],[back.snd,'strength '+re+'%'],[bassHit,'on'],[byBass,'on']].forEach(([on,text],i)=>{listenRows[i].textContent=on?text:'off';listenRows[i].className=!on?'':ok?'on':'wait'});
 for(const id of ['gain','speed','hue'])band(id,tMod,num('depth'));
 for(const id of ['backGain','backSpeed','backHue'])band(id,a.mod,a.depth)
}
let last=0,frames=0,startTime=0,msgTimer=0,frameTotal=0,sentAt=0,errAt=-1e9,uiNow=true,uiTick=0,uiShown='';
const vf=new Float32Array(FRAME_SIZE);
// One frame in the order of frame.json. Each uniform is given by its four field names, or as a list of four.
function packFrame(uniforms){
 const v=new Array(FRAME_SIZE).fill(0);
 FRAME_NAMES.forEach((name,i)=>{
  const x=uniforms[name];
  if(Array.isArray(x))for(let k=0;k<4;k++)v[i*4+k]=x[k];else for(const field in x)v[FRAME[name+'.'+field]]=x[field]
 });
 return v
}
function frame(now){
 const real=last?Math.max(0,(now-last)*.001):0,dt=Math.min(.25,real);last=now;uiNow=(uiTick++&1)===0;
 if(!paused){
 // The beat follows real time across a stall of up to two seconds, so the grid stays on the music; the pictures move by at most a quarter of a second a frame (dbc), so they do not jump.
 const bpm=Math.max(40,Math.min(260,num('tempo')||150)),db=Math.min(2,real)*bpm/60,dbc=dt*bpm/60;beat+=db;if(!white&&!editing)phrase+=db;drop=Math.max(0,drop-dbc*.45);fade=Math.max(0,fade-db);
 fft(dt);advance(db,dt,dbc);backAdvance(db,dt)
 }
 treeLevel+=(+parts.tree-treeLevel)*Math.min(1,dt*4);if(Math.abs(parts.tree-treeLevel)<.004)treeLevel=+parts.tree;orbLevel+=(+parts.orbs-orbLevel)*Math.min(1,dt*4);if(Math.abs(parts.orbs-orbLevel)<.004)orbLevel=+parts.orbs;
 backLevel+=((back.on?1:0)-backLevel)*Math.min(1,dt*4);if(Math.abs(back.on-backLevel)<.004)backLevel=+back.on;
 const span=num('auto')||64,at=Math.floor(phrase)%span;
 const tickAt=Math.floor(beat)%16,uiKey=tickAt+'/'+at+'/'+span;
 if(uiKey!==uiShown){
  uiShown=uiKey;ticks.forEach((t,i)=>t.classList.toggle('on',i===tickAt));$('beatNo').textContent='PHRASE '+two(1+at)+' / '+span;
  phraseBars.forEach((b,i)=>b.classList.toggle('on',i<=Math.floor(at*16/span)))
 }
 showNext();backShowNext();if(uiNow)summaries();
 // The Syphon output is drawn by the app and needs only the numbers below: it keeps running when the preview's WebGL is lost or never started.
 if(mapData){
 let t=duration?fade/duration:0;
 const mix=t*t*(3-2*t),B=backLive(),ST=strobeLive(dt),from=tint(previous),to=tint(scene);
 const SW=orbSway(),OU=orbUniform(SW),rgb=to.map((c,i)=>c+(from[i]-c)*mix),orb=i=>OU.slice(i*4,i*4+4),hit=i=>strikes.slice(i*4,i*4+4);
 const v=packFrame({
  zoneA:orb(0),zoneB:orb(1),zoneC:orb(2),zoneD:orb(3),zoneE:orb(4),zoneF:orb(5),
  knobs:{gain:num('gain')/100*modGain,hue:(num('hue')+modHue)/360,react:treeReact(),previous},
  audio:{bass:levels[0],mid:levels[1],high:levels[2],strobe:ST[0]},
  clockData:{time:tm-tmBase,beat:beat%4096,drift:drift%1,drop},
  show:{scene,mix,white:+white,master:black?0:1},
  backA:{id:backLevel>0?back.mode+1:0,gain:B.gain*backLevel,time:backTime-backBase,hue:B.hue},
  backB:{scale:B.scale,react:B.react,gap:B.gap,follow:+back.follow},
  backC:{r:rgb[0],g:rgb[1],b:rgb[2],vignette:num('vignette')/100*.45},
  backD:{angle:B.angle,shade:orbs.shade/100,previous:B.prev,mix:B.w},
  fx:{entry:entryModes.indexOf(fxs.entry),flash:ST[1],color:ST[2],floor:ST[3]},
  tgA:hit(0),tgB:hit(1),tgC:hit(2),tgD:hit(3),
  drift2:tipLen.slice(0,4),
  fly:backFlight(),
  parts:{tree:treeLevel,circles:orbLevel,tip5:tipLen[4],tip6:tipLen[5]},
  clk:{scene:tmOldOff,back:backOldOff,spare1:0,spare2:0}
 });
 // The preview is skipped while the panel is hidden. In the Mac app it is drawn on every other frame: the picture that matters is the Syphon output, rendered separately at full rate.
 if(uniforms&&!gl.isContextLost()&&(!document.hidden||(projection&&!projection.closed))&&!(bridge&&frameTotal&1)){
  vf.set(v);uniforms.forEach((u,i)=>gl.uniform4fv(u,vf,i*4,4));gl.drawArrays(gl.TRIANGLES,0,3);
  if(editing)$('livePreview').getContext('2d').drawImage(gpu,0,0,480,270);
  if(projection&&!projection.closed)screenCtx.drawImage(gpu,0,0)
 }
 frameTotal++;if(orbEdit)orbRings();
 // A frame that got no answer in a quarter of a second is given up, so one lost answer cannot stop the output.
 if(syphon&&(!sending||now-sentAt>250)){sending=true;sentAt=now;bridge.postMessage({kind:'frame',v})}
 frames++;if(now-startTime>1000){$('fps').textContent=Math.round(frames*1000/(now-startTime))+' FPS';startTime=now;frames=0}
 }
 }
// macOS stops requestAnimationFrame while the window is minimised or fully covered by another one. The Mac app then calls nativeTick 60 times a second; a worker timer is the fallback, and the only driver in a browser.
let rafAt=0;
// An error in one frame must not end the loop: the next frame is asked for first, and the error is shown at most once every two seconds.
function safeFrame(now){
 try{frame(now)}catch(e){if(now-errAt>2000){errAt=now;console.error(e);$('nativeStatus').textContent='Frame error: '+e.message}}
}
function loop(now){rafAt=now;requestAnimationFrame(loop);safeFrame(now)}
const tick=()=>{const now=performance.now();if(now-rafAt>100&&now-last>(bridge?40:13))safeFrame(now)};
window.nativeTick=()=>{const now=performance.now();if(now-rafAt>100&&now-last>8)safeFrame(now)};
try{new Worker(URL.createObjectURL(new Blob(['setInterval(()=>postMessage(0),8)'],{type:'text/javascript'}))).onmessage=tick}catch{setInterval(tick,8)}
gpu.addEventListener('webglcontextlost',e=>{e.preventDefault();fail('WebGL · context lost')});
gpu.addEventListener('webglcontextrestored',()=>{try{setup();$('nativeStatus').textContent=syphon?'Syphon · Tree Live · 1920 × 1080':''}catch(e){fail(e.message)}});
setStep(2);setEditing(false);select(0);try{setup()}catch(e){fail(e.message)}requestAnimationFrame(loop);
// Outside the mask editor, messages show as a short toast instead of taking a line of the layout.
new MutationObserver(()=>{clearTimeout(msgTimer);if(!editing&&$('msg').textContent)msgTimer=setTimeout(()=>{if(!editing)$('msg').textContent=''},6000)}).observe($('msg'),{childList:true,characterData:true,subtree:true});
window.exportState=say;
if(maskLost)say('The autosaved mask could not be read, so the original mask is open.');
