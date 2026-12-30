const bridge=window.webkit?.messageHandlers?.tree||null,gpu=$('gpu'),warn=$('warn');
let editing=false,gl,program,uniforms,sizeAt,optical,texture,mapData,draftTexture,draftShown=null,sending=false,syphon=false,screenCtx;
const palette='9fc5ed ff411e b079ff 51ffc1 987aff ff7932 d0ff1f c0cbd8 74a99f f33a2d ff268e f79e22 6fe02a 35d6c4 f59a23 2f8dff 8cffcc bfeaff d8ff4d ff5ccf ff2fa0 b56cff ff7a1a 9ec5ff'.split(' ');
let scene=0,previous=0,fade=0,duration=0,paused=false,black=false,drop=0,beat=0,tm=0,drift=0,phrase=0,taps=[],tmBase=0,tmOldOff=0;
/*include:state.js*/
const active=(id,on)=>$(id).classList.toggle('active',on),two=n=>String(n).padStart(2,'0'),sw=(id,on)=>$(id).setAttribute('aria-checked',!!on);
$('vignette').oninput=()=>$('vignetteO').textContent=$('vignette').value+'%';
$('vignette').onchange=()=>$('vignette').blur();
$('vignette').oninput();
function fail(s){warn.hidden=false;warn.classList.add('fault');warn.textContent=s;$('nativeStatus').textContent=s}
let creatureProgram=null,creatureUniforms=null,plates=null;
function buildProgram(source,vertex='void main(){gl_Position=vec4(gl_VertexID==1?3.:-1.,gl_VertexID==2?3.:-1.,0.,1.);}'){
 const program=gl.createProgram();
 for(let [type,src] of [[gl.VERTEX_SHADER,vertex],[gl.FRAGMENT_SHADER,source]]){
  let s=gl.createShader(type);gl.shaderSource(s,'#version 300 es\nprecision highp float;precision highp int;precision highp sampler2D;\n'+src);gl.compileShader(s);
  if(!gl.getShaderParameter(s,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(s));
  gl.attachShader(program,s);gl.deleteShader(s)
 }
 gl.linkProgram(program);if(!gl.getProgramParameter(program,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(program));return program
}
// The plates of a creature, as render.hpp draws them for the Mac app: the shapes once, then one draw of everything on the list into a picture with soft edges.
function platesSetup(){
 const program=buildProgram(partFragment,'#define VERTEX\n'+partFragment),at=n=>gl.getUniformLocation(program,n),numbers=unit=>{const t=gl.createTexture();gl.activeTexture(gl.TEXTURE0+unit);gl.bindTexture(gl.TEXTURE_2D,t);for(const p of [gl.TEXTURE_MIN_FILTER,gl.TEXTURE_MAG_FILTER])gl.texParameteri(gl.TEXTURE_2D,p,gl.NEAREST);return t};
 const {data}=creatureMesh(),head=Math.ceil((4+2*data[0])/4),lines=Math.ceil(data.length/4096),full=new Float32Array(lines*4096);full.set(data);
 numbers(1);gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA32F,1024,lines,0,gl.RGBA,gl.FLOAT,full);
 numbers(2);gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA32F,1024,CRE_ITEM*CRE_ITEMS/4096,0,gl.RGBA,gl.FLOAT,null);
 plates={program,picture:numbers(3),page:new Float32Array(CRE_ITEM*CRE_ITEMS),run:new Uint32Array(CRE_CORNERS),soft:gl.createRenderbuffer(),softTo:gl.createFramebuffer(),to:gl.createFramebuffer(),vao:gl.createVertexArray(),corners:gl.createBuffer(),w:0,h:0};
 gl.useProgram(program);gl.uniform1i(at('atlas'),0);gl.uniform1i(at('mesh'),1);gl.uniform1i(at('list'),2);gl.uniform2i(at('sizes'),head,head+data[1]*2);
 gl.bindVertexArray(plates.vao);gl.bindBuffer(gl.ARRAY_BUFFER,plates.corners);const corner=gl.getAttribLocation(program,'corner');gl.enableVertexAttribArray(corner);gl.vertexAttribIPointer(corner,1,gl.UNSIGNED_INT,0,0);gl.bindVertexArray(null);gl.activeTexture(gl.TEXTURE0)
}
function drawPlates(list){
 const P=plates,w=gpu.width,h=gpu.height,count=creatureCorners(creatureMesh().table,list,P.run),lines=Math.ceil(list.length/4096);
 if(P.w!==w||P.h!==h){
  P.w=w;P.h=h;gl.activeTexture(gl.TEXTURE3);gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA8,w,h,0,gl.RGBA,gl.UNSIGNED_BYTE,null);gl.activeTexture(gl.TEXTURE0);
  gl.bindFramebuffer(gl.FRAMEBUFFER,P.to);gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,P.picture,0);
  gl.bindRenderbuffer(gl.RENDERBUFFER,P.soft);gl.renderbufferStorageMultisample(gl.RENDERBUFFER,4,gl.RGBA8,w,h);gl.bindFramebuffer(gl.FRAMEBUFFER,P.softTo);gl.framebufferRenderbuffer(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.RENDERBUFFER,P.soft)
 }
 P.page.set(list);gl.activeTexture(gl.TEXTURE2);gl.texSubImage2D(gl.TEXTURE_2D,0,0,0,1024,lines,gl.RGBA,gl.FLOAT,P.page,0);gl.activeTexture(gl.TEXTURE0);
 gl.bindFramebuffer(gl.FRAMEBUFFER,P.softTo);gl.clearColor(0,0,0,0);gl.clear(gl.COLOR_BUFFER_BIT);
 gl.useProgram(P.program);gl.bindVertexArray(P.vao);gl.bindBuffer(gl.ARRAY_BUFFER,P.corners);gl.bufferData(gl.ARRAY_BUFFER,P.run,gl.STREAM_DRAW,0,count);
 gl.enable(gl.BLEND);gl.blendFunc(gl.ONE,gl.ONE_MINUS_SRC_ALPHA);gl.drawArrays(gl.TRIANGLES,0,count);gl.disable(gl.BLEND);gl.bindVertexArray(null);
 gl.bindFramebuffer(gl.READ_FRAMEBUFFER,P.softTo);gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER,P.to);gl.blitFramebuffer(0,0,w,h,0,0,w,h,gl.COLOR_BUFFER_BIT,gl.NEAREST);gl.bindFramebuffer(gl.FRAMEBUFFER,null)
}
// The second pass, over the picture tree.glsl has just made. list: the plates; the Watcher has some only during its act.
function drawCreature(list=creThings){
 if(vf[FRAME['creA.kind']]<.5)return;
 const plated=vf[FRAME['creA.kind']]>1.5;
 // The Mantis cuts the picture itself: a copy of it goes to unit 4.
 if(plated&&vf[FRAME['creP1.y2']]>0){gl.activeTexture(gl.TEXTURE4);gl.copyTexImage2D(gl.TEXTURE_2D,0,gl.RGB,0,0,gpu.width,gpu.height,0);gl.activeTexture(gl.TEXTURE0)}
 if(plated||vf[FRAME['creP8.x2']]>.5){if(!list.length)return;drawPlates(list)}
 gl.useProgram(creatureProgram);gl.enable(gl.BLEND);gl.blendFunc(gl.ONE,gl.ONE_MINUS_SRC_ALPHA);
 creatureUniforms.forEach((u,i)=>u&&gl.uniform4fv(u,vf,i*4,4));gl.drawArrays(gl.TRIANGLES,0,3);
 gl.disable(gl.BLEND);gl.useProgram(program)
}
// tree.glsl once more with optical.glsl before it, for the backgrounds from 12 on. render.hpp has the same two.
function opticalSetup(){
 const program=buildProgram('#define OPTICAL\n'+opticalFragment+fragment),at=n=>gl.getUniformLocation(program,n);
 gl.useProgram(program);gl.uniform1i(at('atlas'),0);return {program,uniforms:FRAME_NAMES.map(at),sizeAt:at('resolution')}
}
// The first pass: one frame, into whatever is bound. Afterwards the program and its size are those of the output again.
function drawShow(v,w=gpu.width,h=gpu.height){
 const more=v[FRAME['backA.id']]>11.5||(v[FRAME['backD.mix']]>.001&&v[FRAME['backD.previous']]>11.5),P=more?optical:{program,uniforms,sizeAt};
 gl.useProgram(P.program);gl.uniform2f(P.sizeAt,w,h);P.uniforms.forEach((u,i)=>gl.uniform4fv(u,v,i*4,4));gl.drawArrays(gl.TRIANGLES,0,3);gl.useProgram(program);gl.uniform2f(sizeAt,gpu.width,gpu.height)
}
function setup(){
 if(bridge){gpu.width=960;gpu.height=540}
 gl=gpu.getContext('webgl2',{alpha:false,depth:false,antialias:false});
 if(!gl)throw Error('WebGL 2 is needed. Check hardware acceleration.');
 program=buildProgram(fragment);optical=opticalSetup();creatureProgram=buildProgram(creatureFragment);
 gl.useProgram(creatureProgram);creatureUniforms=FRAME_NAMES.map(n=>gl.getUniformLocation(creatureProgram,n));gl.uniform2f(gl.getUniformLocation(creatureProgram,'resolution'),gpu.width,gpu.height);gl.uniform1i(gl.getUniformLocation(creatureProgram,'atlas'),0);
gl.uniform1i(gl.getUniformLocation(creatureProgram,'plates'),3);gl.uniform1i(gl.getUniformLocation(creatureProgram,'below'),4);platesSetup();
 gl.activeTexture(gl.TEXTURE4);gl.bindTexture(gl.TEXTURE_2D,gl.createTexture());gl.texImage2D(gl.TEXTURE_2D,0,gl.RGB,1,1,0,gl.RGB,gl.UNSIGNED_BYTE,null);for(const [k,v] of [[gl.TEXTURE_MIN_FILTER,gl.LINEAR],[gl.TEXTURE_MAG_FILTER,gl.LINEAR],[gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE],[gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE]])gl.texParameteri(gl.TEXTURE_2D,k,v);gl.activeTexture(gl.TEXTURE0);
 gl.useProgram(program);gl.viewport(0,0,gpu.width,gpu.height);
 const loc=n=>gl.getUniformLocation(program,n);
 uniforms=FRAME_NAMES.map(loc);
 sizeAt=loc('resolution');stillReset();gl.uniform1i(loc('atlas'),0);
 [draftTexture,texture]=[0,1].map(()=>{
  const t=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,t);
  for(let p of [gl.TEXTURE_MIN_FILTER,gl.TEXTURE_MAG_FILTER])gl.texParameteri(gl.TEXTURE_2D,p,gl.LINEAR);
  for(let p of [gl.TEXTURE_WRAP_S,gl.TEXTURE_WRAP_T])gl.texParameteri(gl.TEXTURE_2D,p,gl.CLAMP_TO_EDGE);
  return t
 });draftShown=null;
 gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL,false);
 if(mapData)upload();
 // A shader is finished at its first draw. That happens here, with nothing to show, and not when an optical background or the creature first comes in.
 vf.fill(0);vf[FRAME['backA.id']]=12;drawShow(vf);vf.fill(0);vf[FRAME['creA.kind']]=1;drawCreature();vf[FRAME['creA.kind']]=2;drawCreature(new Float32Array(CRE_ITEM));vf.fill(0)
}
const fillTexture=map=>gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,1920,1620,0,gl.RGBA,gl.UNSIGNED_BYTE,map.buf);
function upload(){
 fillTexture(mapData);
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
 mapData.png=c.toDataURL().split(',')[1];bridge.postMessage({kind:'atlas',data:mapData.png})
}
/*include:draft.js*/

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
function saveNative(blob,name,more){
 let r=new FileReader();r.onload=()=>bridge.postMessage({...more,kind:'save',name,data:r.result.split(',')[1]});r.readAsDataURL(blob)
}
if(bridge){$('screen').hidden=true;$('syphon').hidden=false}
let stepNo=3;
function setEditing(on){
 if(!on)penStop();
 editing=on;orbEdit=on&&stepNo===4;document.body.classList.toggle('orbstep',orbEdit);orbShow();$('editBox').hidden=$('mappingTools').hidden=!on;sequencing=false;
 document.body.classList.toggle('editing',on);showSpace();
 if(!on){leaving=false;setOut('program')}showDraft();refresh()
}
$('edit').onclick=()=>setEditing(true);$('tabLive').onclick=()=>setEditing(false);
const hints=['A photo taken from the place of the projector shows where the branches are. It never reaches the output.','Move the whole mask with the sliders on the right until the trunk in the photo and in the projection match.','Drag a branch to move it, click it for its points. Shift+click or drag beside the wood to select several. Esc selects nothing.','The draft with its circles: drag to move them, scroll to resize.','This is how the mask will light the tree.'];
function setStep(n){
 if(n!==3)penStop();
 stepNo=n;orbEdit=editing&&n===4;document.body.classList.toggle('orbstep',orbEdit);orbShow();
 for(const el of document.querySelectorAll('[data-step]'))el.hidden=+el.dataset.step!==n;
 [1,2,3,4,5].forEach(i=>{active('step'+i,i===n);$('step'+i).setAttribute('aria-pressed',i===n)});
 if(n===5)$('mode').selectedIndex=1;else if($('mode').selectedIndex===1)$('mode').selectedIndex=0;
 syncChips();refresh()
}
[1,2,3,4,5].forEach(i=>$('step'+i).onclick=()=>setStep(i));
$('orbGo').onclick=()=>{setEditing(true);setStep(4)};
for(const [id,d] of [['branchPrev',-1],['branchNext',1]])$(id).onclick=()=>{const l=seen(),i=l.indexOf(choose());if(!l.length)return;pickWhole(l[i<0?(d>0?0:l.length-1):(i+d+l.length)%l.length]);sync()};
// Contours that hang in the air: the map finds no wood between them and the root.
const brokenNow=()=>(draftMap?.broken||[]).filter(i=>m.groups[i]);
for(const [id,d] of [['brokenPrev',-1],['brokenNext',1]])$(id).onclick=()=>{
 const l=brokenNow();if(!l.length)return;
 const now=m.groups.indexOf(choose());pickWhole(m.groups[d>0?l.find(i=>i>now)??l[0]:l.findLast(i=>i<now)??l.at(-1)]);sync()
};
$('centerMask').onclick=()=>{saveState();m.dx=m.dy=0;m.zoom=1;sync()};
const chipSets=[...document.querySelectorAll('.chips[data-for]')].map(box=>{
 const list=$(box.dataset.for);
 return {list,keys:[...list.options].map((o,i)=>{
  const b=document.createElement('button');b.textContent=o.textContent;
  b.onclick=()=>{list.selectedIndex=i;take(list.id);list.onchange?.({target:list});b.blur();syncChips()};
  box.append(b);return b
 })}
});
function syncChips(){for(const {list,keys} of chipSets)keys.forEach((b,i)=>{b.classList.toggle('active',i===list.selectedIndex);b.setAttribute('aria-pressed',i===list.selectedIndex)})}
// A pad: a still of what it brings, its key, its place in the queue, and whether it plays now or comes next.
function padInside(name,color,key){return '<canvas class="still" width="192" height="108" aria-hidden="true"></canvas><i class="bar" style="background:#'+color+'"></i><span class="marks"><em class="cue" hidden></em><i class="q" hidden></i>'+(key?'<kbd>'+key+'</kbd>':'')+'</span><b>'+name+'</b>'}
const buttons=names.map((s,i)=>{
 let b=document.createElement('button');b.title=s;b.style.setProperty('--c','#'+palette[i]);b.innerHTML=padInside(s,palette[i],'1234567890−='[i]);
 b.onclick=e=>{if(bankEdit)bankFlip(i);else if(e.altKey)setCue('tree',i);else padTree(i);b.blur()};$('bank').append(b);return b
});
// id: which item of the queue it is, when the queue itself goes on to it.
function select(i,id){
 i=(i+names.length)%names.length;item=id??(i===scene&&sceneOf(item)===i?item:itemFor(route,item,i));
 if(i!==scene){
  // The shader gets the scene clock as a 32-bit number, which turns coarse after hours. At a scene change the incoming scene starts on a clock brought back under 4000, and the outgoing one keeps its own (tmOldOff) until it has faded.
  if(fade>0&&i===previous&&tmOldOff){tmBase-=tmOldOff;tmOldOff=-tmOldOff}
  else{tmOldOff=0;if(tm-tmBase>=4000){const nb=tmBase+Math.floor((tm-tmBase)/4000)*4000;tmOldOff=nb-tmBase;tmBase=nb}}
  creNow('scene');previous=scene;scene=i;fade=duration=num('fade')
 }
 if(cue.tree===scene)cue.tree=-1;
 seqSum();backFollowScene();
 buttons.forEach((b,j)=>{b.classList.toggle('active',j===scene);if(!bankEdit)b.setAttribute('aria-pressed',j===scene)});$('current').textContent=names[scene];phrase=0
}
$('prev').onclick=()=>cueTree(scene-1);$('next').onclick=()=>cueTree(scene+1);
$('pause').onclick=()=>{paused=!paused;creDrop();active('pause',paused);$('pause').firstChild.data=paused?'Resume ':'Pause '};
let hitLit=0;
$('hit').onclick=()=>{drop=1;$('hit').classList.add('fired');clearTimeout(hitLit);hitLit=setTimeout(()=>$('hit').classList.remove('fired'),350)};
$('resetBeat').onclick=()=>beat=phase=phrase=0;
for(const [id,d] of [['bpmDown',-1],['bpmUp',1]])$(id).onclick=()=>{setControl('tempo',Math.max(40,Math.min(260,Math.round((num('tempo')+d)*10)/10)))};
// A field left empty or out of range goes back to the tempo that plays.
$('tempo').onchange=()=>{setControl('tempo',vals.tempo);$('tempo').blur()};
$('tap').onclick=()=>{
 let t=performance.now();if(t-taps.at(-1)>1600)taps=[];taps.push(t);taps=taps.slice(-9);
 let gaps=taps.slice(1).map((x,i)=>x-taps[i]).sort((x,y)=>x-y);
 if(gaps.length)setControl('tempo',Math.min(260,Math.max(40,Math.round(600000/gaps[gaps.length>>1])/10)));
 beat=Math.round(beat);phase=phrase=0
};
for(let id of ['speed','gain','hue','pulse','sense','fade']){
 let s=$(id);s.oninput=()=>$(id+'O').textContent=id==='fade'?dol(s.value):s.value+(id==='hue'?'°':'%');s.oninput();s.onchange=()=>s.blur()
}
// Details: one tab at a time, always in the same place. A dot on a tab shows that something in it is running; its title says what.
const heads=[...document.querySelectorAll('.dtabs [data-pane]')];
const paneOpen=id=>!$(id).hidden;
function showPane(id){
 for(const b of heads){const on=b.dataset.pane===id;b.setAttribute('aria-selected',on);$(b.dataset.pane).hidden=!on}
 try{localStorage.setItem('treelive2.panes',JSON.stringify([id]))}catch{}
}
// A pad of one layer brings up that layer's tab in place of the other layer's.
function swapPane(from,to){if(paneOpen(from))showPane(to)}
heads.forEach(b=>b.onclick=()=>{showPane(b.dataset.pane);b.blur()});
// Before the tabs this was a list of the open sections: the first of them comes back.
let firstPane;try{firstPane=[].concat(JSON.parse(localStorage.getItem('treelive2.panes'))).find(id=>heads.some(b=>b.dataset.pane===id))}catch{}
showPane(firstPane||'treePane');
// Blurred first: a closing dialog gives the focus back to what had it.
$('keysBtn').onclick=()=>{$('keysBtn').blur();$('keysCard').open?$('keysCard').close():$('keysCard').showModal()};$('keysClose').onclick=()=>$('keysCard').close();
for(const id of ['speed','gain','hue','pulse','depth','fade','vignette','sense']){
 const s=$(id);s.title='Double-click to reset';
 s.ondblclick=()=>{s.value=s.dataset.def??s.defaultValue;take(id);s.oninput?.({target:s});s.onchange?.({target:s})}
}
const tint=i=>[0,2,4].map(k=>parseInt(palette[i].slice(k,k+2),16)/255);
function shortcut(e){
 if(e.ctrlKey||e.metaKey||e.altKey||e.target?.type==='text')return;
 // Blackout works from everywhere, a focused number or list included; the letter never gets into it. Only a field for a name takes it as text.
 if(e.code==='KeyB'){e.preventDefault();if(!e.repeat)$('black').click();return}
 if(e.repeat||e.target?.type==='number'||e.target?.tagName==='SELECT')return;
 if(e.code==='Enter'||e.code==='NumpadEnter'){
  // On a button that was reached with Tab, Return presses that button.
  if(!e.target?.closest?.('button')&&!document.querySelector('dialog[open]')){e.preventDefault();if(e.shiftKey)goBack();else goTree()}
  return
 }
 if(traceKey(e)||creKey(e))return;
 if(e.shiftKey){
  // Shift is the background's layer: digits pick a background, A arms its automation.
  const digit=/^Digit(\d)$/.exec(e.code);
  if(digit){e.preventDefault();const i=(+digit[1]+9)%10;cueBack(i);return}
  if(e.code==='KeyA'){e.preventDefault();$('backArm').click();return}
  if(e.code==='Slash'){e.preventDefault();$('keysBtn').click();return}
 }
 if(e.code==='BracketLeft'||e.code==='BracketRight'){e.preventDefault();stepBack(e.code==='BracketLeft'?-1:1);return}
 let id={Space:'pause',ArrowLeft:'prev',ArrowRight:'next',KeyA:'arm',KeyD:'hit',KeyT:'tap',KeyG:'backOn',KeyQ:'treeOn',KeyS:'strobe',KeyN:'lookFold'}[e.code];
 if(e.code==='KeyF'){e.preventDefault();strobeHold=!black;return}
 if(id){e.preventDefault();$(id).click();return}
 if(e.code==='KeyL'){e.preventDefault();nextLayout();return}
 let i='1234567890-='.indexOf(e.key);
 if(i>=0)bankEdit?bankFlip(i):cueTree(i)
}
const phraseBars=Array.from({length:16},()=>{let i=document.createElement('i');$('phraseBars').append(i);return i});
const bars=['Bass','Mid','High'].map(n=>{let l=document.createElement('label'),d=document.createElement('div'),i=document.createElement('i');d.append(i);l.append(n,d);$('meters').append(l);return i});
const chipBars=[...$('soundChip').querySelectorAll('.lv i')],barShown=[-1,-1,-1];
let stream,ac,analyser,spectrum,wave,demo=false,levels=[0,0,0],source,sink,quiet=0,audioTick=0,ref=-30;
// In the Mac app the input is captured natively: WebKit capture either returns silence (raw) or makes macOS duck other audio (voice processing).
let native=null,nativeLabel='',bassSlow=0,hitWait=0,bassHit=false;
function showBassHit(){sw('bassHit',bassHit)}
$('bassHit').onclick=()=>{bassHit=!bassHit;showBassHit();$('bassHit').blur()};showBassHit();
function stopAudio(){
 traceStop();
 if(bridge&&native){native=null;bridge.postMessage({kind:'audio',on:false})}
 stream?.getTracks().forEach(t=>t.stop());stream=analyser=sharp=source=sink=null;if(ac)ac.onstatechange=null;ac?.close();ac=null;demo=false;quiet=audioTick=0;ref=-30;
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
 window.nativeLevels=(lo,mid,hi,amp)=>{if(native){native.b=[lo,mid,hi];native.amp=amp;native.at=performance.now();hear([lo,mid,hi],amp,native.at/1000,'app')}}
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
 source.connect(analyser);
 // The same without smoothing, for the music engine: a kick is over before a smoothed level has followed it.
 sharp=ac.createAnalyser();sharp.fftSize=2048;sharp.smoothingTimeConstant=0;source.connect(sharp);sharpBins=new Float32Array(sharp.frequencyBinCount);sharpWave=new Float32Array(sharp.fftSize);
 sink=ac.createGain();sink.gain.value=0;analyser.connect(sink);sharp.connect(sink);sink.connect(ac.destination);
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
window.onpagehide=()=>{autosave();stopAudio();if(projection&&!projection.closed)projection.close()};
// The loudest line of each band, in dB.
const bandLevels=(lines,rate)=>[[35,160],[160,2200],[2200,12000]].map(([lo,hi])=>{let max=-100;for(let i=Math.ceil(lo*2048/rate);i<Math.min(hi*2048/rate,lines.length);i++)max=Math.max(max,lines[i]);return max});
function fft(dt){
 let a=[0,0,0],db=null,amp=0,issue='',label='';
 if(analyser){
 analyser.getFloatFrequencyData(spectrum);analyser.getFloatTimeDomainData(wave);
 for(let i=0;i<wave.length;i++){let v=Math.abs(wave[i]);if(v>amp)amp=v}
 db=bandLevels(spectrum,ac.sampleRate);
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
 if((analyser||native||demo)&&!hitWait&&levels[0]>.55&&levels[0]-bassSlow>.3){if(bassHit)drop=1;creNow('bass');hearOld=true;hitWait=240/num('tempo')}
}
/*include:music.js*/
/*include:sound.js*/

/*include:cue.js*/
/*include:auto.js*/

/*include:back.js*/

/*include:sequence.js*/
/*include:programs.js*/

/*include:fx.js*/

/*include:orbs.js*/

/*include:output.js*/

/*include:creature-sim.js*/
/*include:creature-mesh.js*/
/*include:creature-art.js*/
/*include:creatures.js*/
/*include:stage.js*/

/*include:stills.js*/
/*include:look.js*/
/*include:banks.js*/
/*include:layouts.js*/

/*include:projects.js*/
/*include:documents.js*/

/*include:bars.js*/
/*include:quickmix.js*/

// The title and the dot of each tab, the “auto” marks on sliders a motion lane is driving, and the list of who listens to sound.
function kinds(n){return n+(n===1?' circle':' circles')}
const listenRows=[['Tree','treePane'],['Background','backPane'],['Impulse on bass','fxPane'],['Strobe on bass','fxPane'],['Creature','fxPane']].map(([name,pane])=>{
 const b=document.createElement('button'),n=document.createElement('span'),st=document.createElement('span');n.textContent=name;b.append(n,st);
 b.onclick=()=>{showPane(pane);b.blur()};$('listeners').append(b);return st
});
let sumKey='';
function summaries(){
 const src=!!(stream||native),ok=src||demo,tAny=tSeq||tMod,a=back.auto,bAny=a.seq||a.mod,byBass=fxs.rate==='bass',hit=num('punch'),flash=fxs.strobe||strobeHold,re=back.sets[back.mode][4],creBass=cre.on&&cre.mode==='auto'&&cre.acts==='bass';
 const key=[src,demo,tSeq,tMod,profile,tSnd,num('gain'),num('speed'),num('hue'),num('depth'),vals.motion,a.motion,num('pulse'),back.on,back.mode,back.snd,a.seq,a.mod,a.profile,a.depth,re,...back.sets[back.mode].slice(0,3),flash,strobeHold,byBass,hit,bassHit,orbs.count,num('vignette'),creBass,cre.on,cre.sound].join();
 if(key===sumKey)return;sumKey=key;
 const set=(pane,live,text)=>{const h=heads.find(b=>b.dataset.pane===pane);h.classList.toggle('lit',!!live);h.title=text[0].toUpperCase()+text.slice(1)};
 set('treePane',tAny,'brightness '+num('gain')+'% · auto '+(!tAny?'off':profile<0?'no program':programs[profile][0]));
 set('backPane',bAny&&back.on,!back.on?'layer off':backNames[back.mode]+' · auto '+(!bAny?'off':a.profile<0?'no program':backPrograms[a.profile][0]));
 set('fxPane',flash,flash?'strobe on':hit?'impulse every '+hit:bassHit?'impulse on bass':'impulse and strobe');
 set('soundPane',ok,src?'input listening':demo?'demo':'input off');
 set('outPane',false,kinds(orbs.count)+' · vignette '+num('vignette')+'%');
 active('strobeF',strobeHold);
 $('tNoSound').hidden=!tSnd||ok;$('bNoSound').hidden=!back.snd||ok;
 // The sound switch in the time strip gets a dashed line when something waits for bass and no input is on.
 $('soundChip').classList.toggle('warn',!ok&&(bassHit||byBass||creBass));
 [[tSnd,'strength '+num('pulse')+'%'],[back.snd,'strength '+re+'%'],[bassHit,'on'],[byBass,'on'],[cre.on&&cre.sound||creBass,creBass?'acts':'on']].forEach(([on,text],i)=>{listenRows[i].textContent=on?text:'off';listenRows[i].className=!on?'':ok?'on':'wait'});
 showBands()
}
let last=0,frames=0,startTime=0,msgTimer=0,frameTotal=0,sentAt=0,errAt=-1e9,frameFault=false,uiNow=true,uiTick=0,uiShown='';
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
 const bpm=num('tempo'),db=Math.min(2,real)*bpm/60,dbc=dt*bpm/60;beat+=db;if(!holding())phrase+=db;drop=Math.max(0,drop-dbc*.45);fade=Math.max(0,fade-db);
 fft(dt);advance(db,dt,dbc);backAdvance(db,dt)
 }
 // The music goes on while the show is paused.
 soundFrame(real,now);
 treeLevel+=(+parts.tree-treeLevel)*Math.min(1,dt*4);if(Math.abs(parts.tree-treeLevel)<.004)treeLevel=+parts.tree;orbLevel+=(+parts.orbs-orbLevel)*Math.min(1,dt*4);if(Math.abs(parts.orbs-orbLevel)<.004)orbLevel=+parts.orbs;
 backLevel+=((back.on?1:0)-backLevel)*Math.min(1,dt*4);if(Math.abs(back.on-backLevel)<.004)backLevel=+back.on;
 creatureFrame(dt,!paused);if(!paused)stageFrame(dt);
 const span=treeSpan(),at=Math.floor(phrase)%span;
 const uiKey=at+'/'+span;
 if(uiKey!==uiShown){
  uiShown=uiKey;$('beatNo').textContent='BEAT '+(1+at)+' / '+span;
  // Each mark is a sixteenth of the phrase and fills up beat by beat.
  phraseBars.forEach((b,i)=>b.style.setProperty('--f',Math.max(0,Math.min(1,(1+at)*16/span-i))*100+'%'))
 }
 showNext();backShowNext();showOutput();showDraft(now);seqShow();if(uiNow){summaries();fillBars();showNowDots();layerWords();showFills();showLook()}
 // The Syphon output is drawn by the app and needs only the numbers below: it keeps running when the preview's WebGL is lost or never started.
 if(mapData){
 let t=duration?fade/duration:0;
 const mix=t*t*(3-2*t),B=backLive(),ST=strobeLive(dt),from=tint(previous),to=tint(scene);
 const SW=orbSway(),OU=orbUniform(SW,airCircles()),rgb=to.map((c,i)=>c+(from[i]-c)*mix),orb=i=>OU.slice(i*4,i*4+4),hit=i=>strikes.slice(i*4,i*4+4);
 const white=onDraft()?+(outMode==='white')+2*(outMode==='outline'):0;
 const v=packFrame({
  zoneA:orb(0),zoneB:orb(1),zoneC:orb(2),zoneD:orb(3),zoneE:orb(4),zoneF:orb(5),
  knobs:{gain:num('gain')/100*modGain*stageNow.tree.gain,hue:(num('hue')+modHue)/360,react:treeReact(),previous},
  audio:{bass:levels[0],mid:levels[1],high:levels[2],strobe:ST[0]},
  clockData:{time:tm-tmBase,beat:beat%4096,drift:drift%1,drop},
  show:{scene,mix,white,master:outLevel(white)},
  backA:{id:backLevel>0?back.mode+1:0,gain:B.gain*backLevel,time:backTime-backBase,hue:B.hue},
  backB:{scale:B.scale,react:B.react,gap:B.gap,follow:+back.follow},
  backC:{r:rgb[0],g:rgb[1],b:rgb[2],vignette:num('vignette')/100*.45},
  backD:{angle:B.angle,shade:orbs.shade/100,previous:B.prev,mix:B.w},
  fx:{entry:fxChoices.entry.indexOf(fxs.entry),flash:ST[1],color:ST[2],floor:ST[3]},
  tgA:hit(0),tgB:hit(1),tgC:hit(2),tgD:hit(3),
  drift2:tipLen.slice(0,4),
  fly:backFlight(),
  parts:{tree:treeLevel,circles:orbLevel,tip5:tipLen[4],tip6:tipLen[5]},
  clk:{scene:tmOldOff,back:backOldOff,reach:mapData.reach,spare2:0},
  ...creatureNumbers(onDraft())
 });
 // The preview is skipped while the panel is hidden. In the Mac app it is drawn on every other frame: the picture that matters is the Syphon output, rendered separately at full rate.
 if(uniforms&&!gl.isContextLost()&&(!document.hidden||(projection&&!projection.closed))&&!(bridge&&frameTotal&1)){
  vf.set(v);drawShow(vf);drawCreature();
  if(editing)$('livePreview').getContext('2d').drawImage(gpu,0,0,480,270);
  if(projection&&!projection.closed)screenCtx.drawImage(gpu,0,0);
  // Circles are placed over the draft. The output has its picture already; this one is only for the console.
  if(orbEdit&&!onDraft()&&draftMap){
   gl.bindTexture(gl.TEXTURE_2D,draftTexture);if(draftShown!==draftMap){draftShown=draftMap;fillTexture(draftMap)}
   const own=orbUniform(SW.map(()=>[0,0]),{count:orbs.count,list:orbList});FRAME_NAMES.forEach((n,i)=>{const z='ABCDEF'.indexOf(n.at(-1));if(/^zone[A-F]$/.test(n))vf.set(own.slice(z*4,z*4+4),i*4)});vf[FRAME['clk.reach']]=draftMap.reach;vf[FRAME['show.master']]=1;
   drawShow(vf);gl.bindTexture(gl.TEXTURE_2D,texture)
  }
 }
 frameTotal++;if(orbEdit)orbRings();
 sendFrame(v,now);stills(now);
 frames++;if(now-startTime>1000){$('fps').textContent=Math.round(frames*1000/(now-startTime))+' FPS';startTime=now;frames=0}
 }
 }
// macOS stops requestAnimationFrame while the window is minimised or fully covered by another one. The Mac app then calls nativeTick 60 times a second; a worker timer is the fallback, and the only driver in a browser.
let rafAt=0;
// An error in one frame must not end the loop: the next frame is asked for first, and the error is shown at most once every two seconds.
function safeFrame(now){
 try{frame(now);if(frameFault&&now-errAt>5000){frameFault=false;$('nativeStatus').textContent=$('nativeStatus').title=''}}catch(e){frameFault=true;if(now-errAt>2000){errAt=now;console.error(e);$('nativeStatus').textContent=$('nativeStatus').title='Frame error: '+e.message;say('Frame error: '+e.message)}}
}
function loop(now){rafAt=now;requestAnimationFrame(loop);safeFrame(now)}
const tick=()=>{const now=performance.now();if(now-rafAt>100&&now-last>(bridge?40:13))safeFrame(now)};
window.nativeTick=()=>{const now=performance.now();if(now-rafAt>100&&now-last>8)safeFrame(now)};
try{new Worker(URL.createObjectURL(new Blob(['setInterval(()=>postMessage(0),8)'],{type:'text/javascript'}))).onmessage=tick}catch{setInterval(tick,8)}
gpu.addEventListener('webglcontextlost',e=>{e.preventDefault();fail('WebGL · context lost')});
gpu.addEventListener('webglcontextrestored',()=>{try{setup();warn.hidden=true;$('nativeStatus').textContent=''}catch(e){fail(e.message)}});
// The header is as tall as its rows need; what sticks below it starts there.
new ResizeObserver(()=>document.documentElement.style.setProperty('--top',$('top').offsetHeight+'px')).observe($('top'));
setStep(3);setEditing(false);select(0);try{setup()}catch(e){fail(e.message)}requestAnimationFrame(loop);
// Outside the mask editor, messages show as a short toast instead of taking a line of the layout.
new MutationObserver(()=>{clearTimeout(msgTimer);if(!editing&&$('msg').textContent)msgTimer=setTimeout(()=>{if(!editing)$('msg').textContent=''},6000)}).observe($('msg'),{childList:true,characterData:true,subtree:true});
window.exportState=exported;
openFirst();if(keep.get(DARK)){$('black').click();say(($('msg').textContent+' Blackout is still on from before. Press B to bring the picture back.').trim())}
bridge?.postMessage({kind:'ready'});
