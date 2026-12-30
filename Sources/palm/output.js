// From the mask to the projector: the map of the light, the gate every frame goes through, the show on the palms, and the projector window with its guard.
// play is what the output does: setup is black, align shows the mask in a dim grey while it is edited, show runs. It is in no file and starts at setup, so a page that was loaded again is black until a person starts it.
let play='setup',alignPart=-1,palmBeat=0,palmHold=false,rigGL=null,rigFault=null,groveAir=null,groveNext=null,groveAsked='',groveFault='',groveWorker=null,projection=null,screenCtx=null,lost='',stray=null,strays=0,airShown='';
const playing=()=>play==='show',ARMED='The show is running. Press Stop first.',tempo=()=>proj.show.sliders.tempo,projecting=()=>!!projection&&!projection.closed;
// All that the light depends on, as text. The wind is not part of what was approved: it may change during a show and only ever takes light away. Neither are names and roles of palms.
const groveText=()=>{const {palms,surfaces,guides,fit}=proj.player;return JSON.stringify([proj.mask,palms.map(p=>[p.id,p.hub]),surfaces,guides,fit])},groveKey=()=>groveText()+proj.player.wind;
const shortHash=s=>{let a=0x811c9dc5,b=5381;for(let i=0;i<s.length;i++){const c=s.charCodeAt(i);a=Math.imul(a^c,0x01000193);b=Math.imul(b,33)+c|0}return (a>>>0).toString(36)+(b>>>0).toString(36)};

// Both maps of one mask, made together: where light may go, and the wood the creature walks on, which is only what may be lit.
function groveMaps(ask){
 const g=grove(ask.m,ask.table,ask.sway),map=field({...ask.m,on:[true,true,true]});for(let i=0;i<g.permit.length;i++){map.buf[4*i]=g.permit[i];map.buf[4*i+1]=0}
 return {...g,map}
}
// The latest mask goes on the output when its maps are there. Until then, and when they cannot be made, the ones before stay.
function groveAsk(){
 const key=groveKey(),hash=shortHash(groveText());if(groveAsked===key||!groveAsked&&groveAir?.key===key)return;
 groveAsked=key;const ask={m:clone(proj.mask),table:clone(proj.player),sway:windSway[proj.player.wind]};
 const done=({grove:g,error})=>{
  if(groveAsked!==key)return;
  groveAsked='';if(error){groveFault='The map for the light could not be made: '+error;return}
  // A mask with nothing in it is a map too: everything is black.
  groveFault='';groveNext={...g,key,hash,mask:ask.m};if(rigGL)rigLoad(groveNext);groveAir=groveNext;creatureMap();if(editing)mapTell()
 };
 const here=()=>setTimeout(()=>{let r;try{r={grove:groveMaps(ask)}}catch(e){r={error:e.message}}done(r)},0);
 try{
  groveWorker?.terminate();
  groveWorker=new Worker(URL.createObjectURL(new Blob([[sample,polygon,field,grove,groveMaps].map(f=>f.toString()).join('\n')+'\nonmessage=e=>{let g;try{g=groveMaps(e.data)}catch(x){return postMessage({error:x.message})}postMessage({grove:g},[g.permit.buffer,g.look.buffer,g.map.buf.buffer])}'],{type:'text/javascript'})));
  groveWorker.onmessage=e=>done(e.data);groveWorker.onerror=()=>{groveWorker?.terminate();groveWorker=null;here()};groveWorker.postMessage(ask)
 }catch{groveWorker=null;here()}
}

function setup(){
 rigGL=rigFault=null;gl=gpu.getContext('webgl2',{alpha:false,depth:false,antialias:false});
 if(!gl)throw Error('WebGL 2 is needed. Check hardware acceleration.');
 gl.viewport(0,0,gpu.width,gpu.height);gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL,false);creatureSetup();rigSetup()
}
// A graphics card that could not do it is not asked again before the picture is set up anew: every try would leave its pieces behind.
function rigSetup(){
 if(rigFault)throw rigFault;
 try{rigMake()}catch(e){rigFault=e;throw e}
}
function rigMake(){
 program=buildProgram(gateFragment);const at=n=>gl.getUniformLocation(program,n),tex=()=>{const t=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,t);for(const [k,v] of [[gl.TEXTURE_MIN_FILTER,gl.NEAREST],[gl.TEXTURE_MAG_FILTER,gl.NEAREST],[gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE],[gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE]])gl.texParameteri(gl.TEXTURE_2D,k,v);return t};
 gl.activeTexture(gl.TEXTURE5);const picture=tex(),to=gl.createFramebuffer();
 gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA8,W,H,0,gl.RGBA,gl.UNSIGNED_BYTE,null);
 gl.bindFramebuffer(gl.FRAMEBUFFER,to);gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,picture,0);
 const whole=gl.checkFramebufferStatus(gl.FRAMEBUFFER)===gl.FRAMEBUFFER_COMPLETE;gl.bindFramebuffer(gl.FRAMEBUFFER,null);gl.activeTexture(gl.TEXTURE0);
 if(!whole)throw Error('The picture has no room on this graphics card.');
 gl.useProgram(program);['show','permit','look'].forEach((n,i)=>gl.uniform1i(at(n),5+i));
 rigGL={tex,to,palm:palmSetup(),program,level:at('level'),part:at('part'),maps:null};if(groveAir)rigLoad(groveAir)
}
// New textures first, then the old ones go: there is no moment with half of a map.
function rigLoad(g){
 const old=rigGL.maps,maps=[[0,gl.RGBA,1920,1620,gl.RGBA,gl.UNSIGNED_BYTE,g.map.buf],[6,gl.R8,1920,1080,gl.RED,gl.UNSIGNED_BYTE,g.permit],[7,gl.RGBA16UI,1920,1080,gl.RGBA_INTEGER,gl.UNSIGNED_SHORT,g.look],[8,gl.RGBA32F,2,256,gl.RGBA,gl.FLOAT,g.info]].map(([unit,kind,w,h,format,type,data])=>{
  gl.activeTexture(gl.TEXTURE0+unit);const t=rigGL.tex();gl.texImage2D(gl.TEXTURE_2D,0,kind,w,h,0,format,type,data);
  // The creature reads its map smoothly.
  if(!unit)for(const k of [gl.TEXTURE_MIN_FILTER,gl.TEXTURE_MAG_FILTER])gl.texParameteri(gl.TEXTURE_2D,k,gl.LINEAR);return t});
 gl.activeTexture(gl.TEXTURE0);rigGL.maps=maps;old?.forEach(t=>gl.deleteTexture(t))
}

// Why there is no light, in words; empty when the output may be seen. The first reason counts.
function darkReason(){
 if(black)return 'Blackout';
 if(rigFault)return rigFault.message;
 if(!groveAir)return groveFault||'Preparing the map';
 if(gpu.width!==W||gpu.height!==H)return 'The picture is not '+W+' × '+H;
 if(play==='setup')return 'Not started';
 if(play==='show'&&projecting()){const why=screenFault()||approvalFault();if(why)return why}
 return ''
}
// The display the projector window is on. Another one, or another size of it, has another key.
const dots=(w,n)=>Math.round(n*w.devicePixelRatio);
function screenKey(w=projection){const s=w.screen;return [dots(w,s.width),dots(w,s.height),w.devicePixelRatio,s.left??s.availLeft??0,s.top??s.availTop??0].join()}
function screenFault(){
 try{
  const w=projection,s=w.screen,other=Math.abs(dots(w,s.width)-W)>1||Math.abs(dots(w,s.height)-H)>1;
  // Still on the screen of this page: the window is in the wrong place, not the display at the wrong size. With one display there is no other place.
  if(other&&screen.isExtended!==false&&screenKey()===screenKey(window))return 'The projector window is on this screen. Move it to the projector';
  if(other)return 'The projector display is '+dots(w,s.width)+' × '+dots(w,s.height)+'. Set it to '+W+' × '+H;
  // Full screen by the green button keeps the browser's bar over the page: the window covers the display, the page does not.
  const covers=Math.abs(w.outerWidth-s.width)<=1&&Math.abs(w.outerHeight-s.height)<=1;
  if(covers&&s.height-w.innerHeight>1&&Math.abs(w.innerWidth-s.width)<=1)return "The browser's bar is in the way. Double-click the projector picture";
  if(Math.abs(w.innerWidth-s.width)>1||Math.abs(w.innerHeight-s.height)>1)return 'The projector window is not full screen'
 }catch{return 'The projector window does not answer'}
 return ''
}
// The map of the latest edit is on its way, or could not be made: the one on the output is older.
const groveLate=()=>groveAir?.key!==groveKey()?groveFault||'The map is not ready yet':groveAir.total?'':'No part of the mask is lit';
const RIG='palmlive.rig.';
function approval(){try{return JSON.parse(keep.get(RIG+proj.id))}catch{return null}}
function approvalFault(){
 // Of the map on the output, which is not always the one of the latest edit.
 const a=approval();if(!a)return 'This alignment is not approved yet';
 if(a.screen!==screenKey())return 'The display changed. Align again';
 return a.map===groveAir?.hash?'':'The map changed. Align again'
}

// The gate is the last thing that is drawn, always, and the only one that reaches the canvas.
function playerFrame(){
 if(!rigGL)rigSetup();
 const G=rigGL,why=darkReason(),light=why?0:play==='align'?1:master/100;
 if(light&&play==='show'){gl.bindFramebuffer(gl.FRAMEBUFFER,drawTo=G.to);try{showDraw(G)}finally{gl.bindFramebuffer(gl.FRAMEBUFFER,drawTo=null)}}
 gl.useProgram(G.program);gl.uniform1f(G.level,G.maps?light:0);gl.uniform1i(G.part,play==='align'?alignPart:0);gl.drawArrays(gl.TRIANGLES,0,3);
 // A window that was loaded again may not be looked into; showOutput takes it back.
 if(projecting()&&!lost){screenCtx.drawImage(gpu,0,0);try{projection.fresh?.()}catch{}}
}
function palmSetup(){
 const program=buildProgram(palmFragment),at=n=>gl.getUniformLocation(program,n);
 gl.useProgram(program);gl.uniform1i(at('look'),7);gl.uniform1i(at('info'),8);
 return {program,...Object.fromEntries(['palmA','palmB','looks','clockP','music'].map(n=>[n,at(n)])),a:new Float32Array(48),b:new Float32Array(48)}
}
// The palms at this beat, in their own coordinates, and the creature over them.
function showDraw(G){
 const P=G.palm,palms=groveAir.palms.map((p,i)=>({...p,role:proj.player.palms.find(q=>q.id===groveAir.ids[i])?.role??groveAir.roles[i]})),s=directed(director,palmBeat,palms),{kick,detail,build,release}=musicNow(),c=creatureLevel();
 // Behind a creature the palms step back, or it would drown in them.
 palms.forEach((p,i)=>{const q=s.palms[i];P.a.set([q.phrase%4096,q.wind,p.r,q.level*(1-.55*c)],i*4);P.b.set([micOn?releaseOf(mood,p.role,mood.firm):0,q.front,q.way,q.phase],i*4)});
 gl.useProgram(P.program);gl.uniform4fv(P.palmA,P.a);gl.uniform4fv(P.palmB,P.b);gl.uniform4fv(P.looks,s.looks);gl.uniform4f(P.clockP,palmBeat%4096,kick,proj.player.intensity/100,0);gl.uniform4f(P.music,detail,build,release,0);gl.drawArrays(gl.TRIANGLES,0,3);
 creatureDraw(s.looks,kick,micOn?detail:0)
}

// Runs inside the projector window, on its own clock: the canvas is shown dot for dot in the middle and never stretched, and goes black when no new frame has come for a second. Both windows share one thread, so a page that hangs stops this clock too: then the fade of the canvas, which the browser runs elsewhere, ends the light a moment later. shown counts the frames this window has really put up.
function projectorWatch(){
 const C=document.querySelector('canvas');let at=-1e9,news=0;window.shown=0;window.dark=null;
 const fade=C.animate([{opacity:1,easing:'steps(1,end)'},{opacity:0}],{duration:1500,fill:'forwards'});let kept=0;
 window.fresh=()=>{at=performance.now();news++;if(at-kept>200){kept=at;fade.currentTime=0;fade.play()}};
 const look=()=>{
  const r=devicePixelRatio,w=C.width,h=C.height,late=performance.now()-at>1000,place='position:absolute;width:'+w/r+'px;height:'+h/r+'px;left:'+Math.round((innerWidth*r-w)/2)/r+'px;top:'+Math.round((innerHeight*r-h)/2)/r+'px;image-rendering:pixelated;visibility:'+(late?'hidden':'visible');
  window.dark=late;if(C.dataset.place!==place)C.style=C.dataset.place=place
 };
 const turn=()=>{if(news){news=0;window.shown++}look();window.turning=requestAnimationFrame(turn)};
 const timer=setInterval(look,200);document.oncontextmenu=e=>e.preventDefault();document.ondblclick=e=>{if(e.target!==C)document.fullscreenElement?document.exitFullscreen():document.documentElement.requestFullscreen()};window.unwatch=()=>{document.ondblclick=document.oncontextmenu=null;fade.cancel();clearInterval(timer);cancelAnimationFrame(window.turning);delete window.fresh;C.removeAttribute('data-place');C.style='width:100vw;height:100vh;object-fit:contain'};
 look();turn()
}
// An empty projector window gets its canvas, its keys and its guard.
function dressWindow(){
 try{projection.unwatch?.()}catch{}const d=projection.document;d.title='PALM · LIVE';d.body.style='background:black;margin:0;overflow:hidden;cursor:none';
 const C=d.createElement('canvas');C.width=W;C.height=H;C.style='width:100vw;height:100vh;object-fit:contain';d.body.replaceChildren(C);
 screenCtx=C.getContext('2d',{alpha:false});C.ondblclick=()=>d.fullscreenElement?d.exitFullscreen():d.documentElement.requestFullscreen();
 projection.onkeydown=keyDown;const s=d.createElement('script');s.textContent='('+projectorWatch+')()';d.body.append(s)
}
$('screen').onclick=()=>{
 if(stray){stray.close();stray=null;strays++}
 projection=window.open('','palmLive'+(strays||''),'width=960,height=540');if(!projection)return say('Allow pop-up windows to use the projector output.');
 lost='';dressWindow();say('Move the new window to the projector and double-click it for full screen.')
};
function loseOutput(why){lost=why;projection=null;say(why+' Press Reconnect.')}
function showOutput(){
 // A projector window that was closed, or that its reload has emptied, shows nothing.
 if(projection&&!lost){let gone=true;try{gone=projection.closed||!screenCtx.canvas.isConnected||projection.document!==screenCtx.canvas.ownerDocument}catch{}
  // A window that was loaded again is empty and white. It is made black at once: by this page, or, when the browser no longer lets this page into it, by sending it to a black one. Reconnect then opens another.
  if(gone&&!projection.closed)try{dressWindow();gone=false}catch{stray=projection;try{stray.location.replace(URL.createObjectURL(new Blob(['<body style="background:black;cursor:none">'],{type:'text/html'})))}catch{}return loseOutput('The projector window was loaded again.')}
  if(gone)loseOutput('The projector window was closed.')}
 const why=darkReason(),to=lost?'Disconnected':projecting()?'Projector':'No projector',what=play==='align'&&!why?'dim mask':why?'black · '+why:(micOn?MOODS[mood.state]+' · ':'')+cueName(cueNow())+(master<100?' · '+master+'%':''),key=[to,what].join(' · ');if(key===airShown)return;airShown=key;
 $('air').textContent=key;$('air').className='air '+(lost||play!=='setup'&&why&&!black?'bad':!why&&projecting()?'on':'');
 $('screen').textContent=lost?'Reconnect':'Projector ↗';active($('screen'),projecting()&&!lost)
}

// Blackout is the emergency stop. It is kept until it is lifted: a page that crashed and was loaded again must not light up what was dark.
const DARK='palmlive.blackout',MASTER='palmlive.master',masterOf=v=>/^\d+$/.test(v??'')&&+v<=100?+v:100;
let master=masterOf(keep.get(MASTER));
$('black').onclick=()=>{$('black').blur();black=!black;try{black?keep.set(DARK,'1'):localStorage.removeItem(DARK)}catch{}active($('black'),black);$('black').textContent=black?'Restore · B':'Blackout · B'};
if(keep.get(DARK))$('black').click();

function setPlay(to){
 if(to==='show'){
  if(editing)setEditing(false);const why=groveLate()||projecting()&&(screenFault()||approvalFault());if(why)return say('Not started. '+why.replace(/\.?$/,'.'));
  soundStart();palmHold=false
 }
 play=to;creatureDrop();showAll()
}
function approve(){
 if(play!=='align')return say('Not approved. Turn on the dim light and look at the palms first.');
 const why=!projecting()?'The projector window is not open':screenFault()||groveLate()||darkReason();if(why)return say('Not approved. '+why+'.');
 try{keep.set(RIG+proj.id,JSON.stringify({screen:screenKey(),map:groveAir.hash}))}catch{return say('Not approved: this browser has no room to keep it.')}say('Approved: this mask on this projector.');editorTell()
}
$('approve').onclick=approve;$('startBtn').onclick=()=>{$('startBtn').blur();setPlay(playing()?'setup':'show')};
$('master').oninput=()=>{master=+$('master').value;playerShow()};$('master').onchange=()=>{try{keep.set(MASTER,master)}catch{}$('master').blur()};
$('intensity').oninput=()=>{proj.player.intensity=+$('intensity').value;playerShow();changed()};$('intensity').onchange=()=>$('intensity').blur();
$('hold').onclick=()=>{palmHold=!palmHold;$('hold').blur();playerShow()};
for(const b of document.querySelectorAll('[data-wind]'))b.onclick=()=>{b.blur();proj.player.wind=b.dataset.wind;groveAsk();playerShow();changed()};
let taps=[];const setTempo=v=>{proj.show.sliders.tempo=Math.max(ranges.tempo[0],Math.min(ranges.tempo[1],Math.round(v)))||120;if(!micAlive()||ear.sure<.5)ear.P=0;playerShow();changed()};
$('tempo').onchange=()=>{setTempo(+$('tempo').value);$('tempo').blur()};[$('tempo').min,$('tempo').max]=ranges.tempo;
// The beat put right by hand moves the look by less than a phrase.
$('tap').onclick=()=>{const now=performance.now();if(now-taps.at(-1)>2000)taps=[];taps.push(now);taps=taps.slice(-8);palmBeat=Math.round(palmBeat);if(taps.length>3)setTempo(60000*(taps.length-1)/(taps.at(-1)-taps[0]))};
$('beatOne').onclick=()=>{palmBeat=Math.round(palmBeat/8)*8};

function playerShow(){
 const p=proj.player;$('startBtn').textContent=playing()?'Stop':'Start';$('startBtn').classList.toggle('stop',playing());$('fileBtn').disabled=playing();
 sw('hold',palmHold);$('hold').disabled=!playing();$('master').value=master;$('masterO').textContent=master+'%';$('intensity').value=p.intensity;$('intensityO').textContent=p.intensity+'%';$('tempo').value=tempo();
 for(const b of document.querySelectorAll('[data-wind]'))active(b,b.dataset.wind===p.wind);healthText='';playerHealth()
}
// What is, four times a second; frames of the projector are counted in the projector window itself.
let fpsText='',fpsAt=0,fpsShown=0,healthText='';
function playerHealth(now=performance.now()){
 if(editing)return;
 if(now-fpsAt>1000){let n=null;try{n=projecting()?projection.shown:null}catch{}fpsText=n==null?'no projector window':Math.max(0,Math.round((n-fpsShown)*1000/(now-fpsAt)))+' FPS on the projector';fpsShown=n??0;fpsAt=now}
 const why=darkReason(),a=groveAir;let to='Not open';
 if(lost)to='Disconnected';else if(projecting())try{to=dots(projection,projection.screen.width)+' × '+dots(projection,projection.screen.height)+(screenFault()?' · '+screenFault():'')+(projection.dark?' · black, no new frames':'')}catch{to='Does not answer'}
 const list=[['Projector',to],['Mask',groveFault||(a?(a.total/(W*H)*100).toFixed(0)+'% of the picture may be lit'+(groveAsked?' · computing the new one':''):'Computing…')],['Alignment',!projecting()?'No projector to check':approvalFault()||'Approved'],['Now',why?'Black · '+why:cueName(cueNow())+(palmHold?' · held':'')],['Music',soundWords()],['Frames',fpsText],['Last fault',lastFault||'None']];
 const text=JSON.stringify(list);if(text===healthText)return;healthText=text;
 $('health').replaceChildren(...list.flatMap(([k,v])=>{const t=document.createElement('dt'),d=document.createElement('dd');t.textContent=k;d.textContent=v;return [t,d]}));
 $('health').classList.toggle('bad',play!=='setup'&&!!why)
}
