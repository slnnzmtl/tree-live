// The palm player: a show for one projector that lights palms and nothing else. A project carries it as “player”; while it is on, every frame goes through gate.glsl, and the console makes room for one short page.
// play is what the output does: setup is black, align shows one dim part at a time, show runs. It is in no file and starts at setup, so a page that was loaded again is black until a person starts it.
let play='setup',alignPart=-1,palmSource='palm',palmBeat=0,palmHold=false,palmCue=0,rigGL=null,groveAir=null,groveNext=null,groveAsked='',groveFault='',rigFault=null,groveWorker=null,drawTo=null;
const playerOn=()=>!bridge&&!!proj.player?.on,playing=()=>playerOn()&&play==='show';
// All that the light depends on, as text. The wind is not part of what was approved: it may change during a show and only ever takes light away.
const groveText=()=>{const {palms,surfaces,guides,fit}=proj.player;return mapText(air.mask)+JSON.stringify([palms,surfaces,guides,fit])},groveKey=()=>groveText()+proj.player.wind;
const shortHash=s=>{let a=0x811c9dc5,b=5381;for(let i=0;i<s.length;i++){const c=s.charCodeAt(i);a=Math.imul(a^c,0x01000193);b=Math.imul(b,33)+c|0}return (a>>>0).toString(36)+(b>>>0).toString(36)};

// The mask of the light and the map it was made from go on the output together. Until both are there, and when one cannot be made, the ones before stay.
const groveReady=map=>!!groveNext&&groveNext.map===map&&groveNext.key===groveKey();
function groveAsk(map){
 const key=groveKey(),hash=shortHash(groveText());if(groveAsked===key&&groveNext?.waits===map)return;
 groveAsked=key;groveNext={waits:map};const ask={m:JSON.parse(mapText(air.mask)),table:JSON.parse(JSON.stringify(proj.player)),sway:windSway[proj.player.wind]};
 const done=({grove:g,error})=>{
  if(groveAsked!==key)return;
  groveAsked='';if(error||!g?.total){groveNext=null;groveFault='The map for the light could not be made'+(error?': '+error:': no part of the mask is on.');return}
  groveFault='';groveNext={...g,map,key,hash};if(playerOn()&&air.map===map)showAir()
 };
 const here=()=>setTimeout(()=>{let r;try{r={grove:grove(ask.m,ask.table,ask.sway)}}catch(e){r={error:e.message}}done(r)},0);
 try{
  groveWorker?.terminate();
  groveWorker=new Worker(URL.createObjectURL(new Blob([[sample,polygon,grove].map(f=>f.toString()).join('\n')+'\nonmessage=e=>{let g;try{g=grove(e.data.m,e.data.table,e.data.sway)}catch(x){return postMessage({error:x.message})}postMessage({grove:g},[g.permit.buffer,g.look.buffer])}'],{type:'text/javascript'})));
  groveWorker.onmessage=e=>done(e.data);groveWorker.onerror=()=>{groveWorker?.terminate();groveWorker=null;here()};groveWorker.postMessage(ask)
 }catch{groveWorker=null;here()}
}
// Called by showAir with the map it is about to show. False: not yet.
function groveTake(map){
 if(!groveReady(map)){groveAsk(map);return false}
 if(groveAir!==groveNext){if(rigGL)rigLoad(groveNext);groveAir=groveNext}
 return true
}

// A graphics card that could not do it is not asked again before the picture is set up anew: every try would leave its pieces behind.
function rigSetup(){
 if(rigFault)throw rigFault;
 try{rigMake()}catch(e){rigFault=e;throw e}
}
function rigMake(){
 const program=buildProgram(gateFragment),at=n=>gl.getUniformLocation(program,n),tex=()=>{const t=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,t);for(const [k,v] of [[gl.TEXTURE_MIN_FILTER,gl.NEAREST],[gl.TEXTURE_MAG_FILTER,gl.NEAREST],[gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE],[gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE]])gl.texParameteri(gl.TEXTURE_2D,k,v);return t};
 gl.activeTexture(gl.TEXTURE5);const picture=tex(),to=gl.createFramebuffer();
 gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA8,W,H,0,gl.RGBA,gl.UNSIGNED_BYTE,null);
 gl.bindFramebuffer(gl.FRAMEBUFFER,to);gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,picture,0);
 const whole=gl.checkFramebufferStatus(gl.FRAMEBUFFER)===gl.FRAMEBUFFER_COMPLETE;gl.bindFramebuffer(gl.FRAMEBUFFER,null);gl.activeTexture(gl.TEXTURE0);
 if(!whole)throw Error('The picture for the palm player has no room on this graphics card.');
 gl.useProgram(program);['show','permit','look'].forEach((n,i)=>gl.uniform1i(at(n),5+i));
 rigGL={tex,to,palm:palmSetup(),program,level:at('level'),part:at('part'),maps:null};if(groveAir)rigLoad(groveAir)
}
// New textures first, then the old ones go: there is no moment with half of a map.
function rigLoad(g){
 const old=rigGL.maps,maps=[[6,gl.R8,1920,1080,gl.RED,gl.UNSIGNED_BYTE,g.permit],[7,gl.RGBA16UI,1920,1080,gl.RGBA_INTEGER,gl.UNSIGNED_SHORT,g.look],[8,gl.RGBA32F,2,256,gl.RGBA,gl.FLOAT,g.info]].map(([unit,kind,w,h,format,type,data])=>{gl.activeTexture(gl.TEXTURE0+unit);const t=rigGL.tex();gl.texImage2D(gl.TEXTURE_2D,0,kind,w,h,0,format,type,data);return t});
 gl.activeTexture(gl.TEXTURE0);rigGL.maps=maps;old?.forEach(t=>gl.deleteTexture(t))
}

// Why there is no light, in words for the console; empty when the show may be seen. The first reason counts.
function darkReason(){
 if(black)return 'Blackout';
 if(!groveAir)return groveFault||'Preparing the map';
 if(gpu.width!==W||gpu.height!==H)return 'The picture is not '+W+' × '+H;
 if(play==='setup')return 'Not started';
 if(play==='show'&&projecting()){const why=screenFault()||approvalFault();if(why)return why}
 return ''
}
// The display the projector window is on. Another one, or another size of it, has another key.
const dots=(w,n)=>Math.round(n*w.devicePixelRatio);
function screenKey(){const w=projection,s=w.screen;return [dots(w,s.width),dots(w,s.height),w.devicePixelRatio,s.left??s.availLeft??0,s.top??s.availTop??0].join()}
function screenFault(){
 try{
  const w=projection,s=w.screen;if(Math.abs(dots(w,s.width)-W)>1||Math.abs(dots(w,s.height)-H)>1)return 'The projector display is '+dots(w,s.width)+' × '+dots(w,s.height)+'. Set it to '+W+' × '+H;
  if(Math.abs(w.innerWidth-s.width)>1||Math.abs(w.innerHeight-s.height)>1)return 'The projector window is not full screen'
 }catch{return 'The projector window does not answer'}
 return ''
}
// The map of the latest edit is on its way, or could not be made: the one on the output is older.
const groveLate=()=>groveAir?.key===groveKey()?'':groveFault||'The map is not ready yet';
const RIG='treelive.rig.';
function approval(){try{return JSON.parse(keep.get(RIG+proj.id))}catch{return null}}
function approvalFault(){
 // Of the map on the output, which is not always the one of the latest edit.
 const a=approval();if(!a)return 'This alignment is not approved yet';
 if(a.screen!==screenKey())return 'The display changed. Align again';
 return a.map===groveAir?.hash?'':'The map changed. Align again'
}

function playerFrame(v,db){
 if(!rigGL)rigSetup();
 const G=rigGL,why=darkReason(),light=why?0:play==='align'?1:master/100;
 if(play==='show'&&!paused){palmBeat+=db;if(!palmHold)palmCue+=db}
 if(light&&play==='show'){
  gl.bindFramebuffer(gl.FRAMEBUFFER,drawTo=G.to);
  try{palmSource==='palm'?palmDraw(G):showDraw(v)}finally{gl.bindFramebuffer(gl.FRAMEBUFFER,drawTo=null)}
 }
 gl.useProgram(G.program);gl.uniform1f(G.level,G.maps?light:0);gl.uniform1i(G.part,play==='align'?alignPart:0);gl.drawArrays(gl.TRIANGLES,0,3);gl.useProgram(program);
 // A window that was loaded again may not be looked into; showOutput takes it back.
 if(projecting()&&!lost){screenCtx.drawImage(gpu,0,0);try{projection.fresh?.()}catch{}}
}
function palmSetup(){
 const program=buildProgram(palmFragment),at=n=>gl.getUniformLocation(program,n);
 gl.useProgram(program);gl.uniform1i(at('look'),7);gl.uniform1i(at('info'),8);
 return {program,...Object.fromEntries(['palmA','palmB','looks','clockP'].map(n=>[n,at(n)])),a:new Float32Array(48),b:new Float32Array(48)}
}
// The palms at this beat, in their own coordinates.
function palmDraw(G){
 const P=G.palm,palms=groveAir.palms.map((p,i)=>({...p,role:groveAir.roles[i]})),s=palmState(palmCue,palmBeat,palms),kick=Math.exp(-5*(palmBeat%1));
 palms.forEach((p,i)=>{const q=s.palms[i];P.a.set([q.phrase%4096,q.wind,p.r,q.level],i*4);P.b.set([0,q.front,q.way,q.phase],i*4)});
 gl.useProgram(P.program);gl.uniform4fv(P.palmA,P.a);gl.uniform4fv(P.palmB,P.b);gl.uniform4fv(P.looks,s.looks);gl.uniform4f(P.clockP,palmBeat%4096,kick,proj.player.intensity/100,0);gl.drawArrays(gl.TRIANGLES,0,3)
}
// Tree Live's own picture, creature and all, as the picture for the gate. The strobe is left out.
function showDraw(v){vf.set(v);vf[FRAME['show.master']]=1;vf[FRAME['audio.strobe']]=vf[FRAME['fx.flash']]=0;drawShow(vf);drawCreature()}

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
function guardWindow(){
 if(!projecting()||lost)return;
 try{if(!playerOn())projection.unwatch?.();else if(!projection.fresh){const d=projection.document,s=d.createElement('script');s.textContent='('+projectorWatch+')()';d.body.append(s)}}catch(e){console.error(e)}
}

// Turning it on makes the table of palms from the applied mask, once. The output is black from this moment until Start.
function setPlayer(on){
 if(on&&bridge)return say('The palm player runs in the HTML version, over HDMI.');
 if(on&&!proj.player)proj.player=playerFor(air.mask);if(!proj.player)return;
 if(playing())return say(ARMED);
 // Without the gate the console's own picture would be on the palms and beside them at once.
 if(!on&&projecting()&&!black){$('black').click();say('The palm player is closed. Blackout is on, as the output is Tree Live’s own picture now.')}
 proj.player.on=!!on;play='setup';alignPart=-1;closePanels();if(on){setEditing(false);outMode='program'}
 groveFault='';if(!on)groveNext=groveAir=null;guardWindow();showAir();playerShow();autosave()
}
// Another project came in. It starts black, and when it has no palm player the projector gets no picture until Blackout is lifted by hand.
function playerOpened(was){
 play='setup';alignPart=-1;groveNext=groveAir=null;groveFault='';if(was&&!playerOn()&&projecting()&&!black)$('black').click();
 guardWindow();playerShow()
}
const ARMED='The show is running. Press Stop first.';
function setPlay(to){
 if(!playerOn())return;
 if(to==='show'){
  const why=groveLate()||projecting()&&(screenFault()||approvalFault());if(why)return say('Not started. '+why.replace(/\.?$/,'.'));
  palmBeat=palmCue=0;palmHold=false;if(paused)$('pause').click()
 }
 if(editing||sequencing)setEditing(false);play=to;if(to==='align')alignPart=-1;playerShow()
}
function approve(){
 if(play!=='align')return;const why=!projecting()?'The projector window is not open':screenFault()||groveLate()||darkReason();if(why)return say('Not approved. '+why+'.');
 try{keep.set(RIG+proj.id,JSON.stringify({screen:screenKey(),map:groveAir.hash}))}catch{return say('Not approved: this browser has no room to keep it.')}say('The alignment is approved for this projector.');playerShow()
}
// An edit of the table. The map for it is made at once, and the approval no longer fits it.
function groveEdit(change){if(playing())return;change(proj.player);showAir();playerShow()}

const partRow=()=>proj.player?.surfaces[alignPart-1];
function stepPart(d){const n=proj.player.surfaces.length;alignPart=alignPart<0?(d>0?1:n):(alignPart-1+d+n)%n+1;playerShow()}
$('projPalms').hidden=!!bridge;$('projPalms').onclick=()=>setPlayer(!playerOn());
$('palmStart').onclick=()=>{$('palmStart').blur();setPlay(play==='show'?'setup':'show')};
$('palmAlign').onclick=()=>{$('palmAlign').blur();setPlay(play==='align'?'setup':'align')};
$('palmPrev').onclick=()=>stepPart(-1);$('palmNext').onclick=()=>stepPart(1);$('palmAll').onclick=()=>{alignPart=-1;playerShow()};
$('palmPart').onclick=()=>groveEdit(p=>{const r=p.surfaces[alignPart-1];if(r)r.on=!r.on});
$('palmApprove').onclick=approve;$('palmMap').onclick=()=>{if(!playing())setEditing(true)};$('palmClose').onclick=()=>setPlayer(false);
// The beat put right by hand moves the look by less than a phrase.
$('tap').addEventListener('click',()=>{palmBeat=Math.round(palmBeat)});$('resetBeat').addEventListener('click',()=>{palmBeat=Math.round(palmBeat/8)*8});
$('palmHold').onclick=()=>{palmHold=!palmHold;$('palmHold').blur();playerShow()};
$('palmIntensity').oninput=()=>{proj.player.intensity=+$('palmIntensity').value;playerShow()};$('palmIntensity').onchange=()=>$('palmIntensity').blur();
for(const b of document.querySelectorAll('[data-wind]'))b.onclick=()=>{b.blur();proj.player.wind=b.dataset.wind;showAir();playerShow()};
for(const b of document.querySelectorAll('[data-palmsource]'))b.onclick=()=>{b.blur();palmSource=b.dataset.palmsource;playerShow()};
for(const [id,k] of [['palmTrunk','trunk'],['palmLeaf','leaf'],['palmFade','fade']]){$(id).oninput=()=>$(id+'O').textContent=$(id).value+' px';$(id).onchange=()=>{$(id).blur();groveEdit(p=>p.fit[k]=+$(id).value)}}

// The page of the player. It says what is, four times a second; frames of the projector are counted in the projector window itself.
let palmFps='',palmFpsAt=0,palmShown=0,palmText='',palmShownAs=false;
function playerShow(){
 const on=playerOn(),p=proj.player;document.body.classList.toggle('palm',on&&!editing);if(palmShownAs!==palmPage()){palmShownAs=palmPage();showLayout()}document.body.classList.toggle('palmLive',playing());
 $('projPalms').firstChild.textContent=on?'Close the palm player':'Palm player…';if(!on)return;
 $('palmStart').textContent=play==='show'?'Stop':'Start';active('palmStart',play!=='show');active('palmAlign',play==='align');$('palmSetup').hidden=play==='show';$('alignBox').hidden=play!=='align';
 sw('palmHold',palmHold);$('palmHold').disabled=play!=='show';$('palmIntensity').value=p.intensity;$('palmIntensityO').textContent=p.intensity+'%';
 for(const b of document.querySelectorAll('[data-wind]')){active2(b,b.dataset.wind===p.wind)}for(const b of document.querySelectorAll('[data-palmsource]'))active2(b,b.dataset.palmsource===palmSource);
 for(const [id,k] of [['palmTrunk','trunk'],['palmLeaf','leaf'],['palmFade','fade']]){$(id).value=p.fit[k];$(id+'O').textContent=p.fit[k]+' px'}
 const r=partRow();$('palmPartName').textContent=alignPart<0?'All parts':r?alignPart+' of '+p.surfaces.length+' · '+r.contour:'';$('palmPart').hidden=!r;if(r)sw('palmPart',r.on);
 palmText='';playerHealth()
}
const active2=(b,on)=>{b.classList.toggle('active',on);b.setAttribute('aria-pressed',on)};
function playerHealth(now=performance.now()){
 if(!playerOn()||editing)return;
 if(now-palmFpsAt>1000){let n=null;try{n=projecting()?projection.shown:null}catch{}palmFps=n==null?'no projector window':Math.max(0,Math.round((n-palmShown)*1000/(now-palmFpsAt)))+' FPS on the projector';palmShown=n??0;palmFpsAt=now}
 const why=darkReason(),a=groveAir;let to='Not open';
 if(lost)to='Disconnected';else if(projecting())try{to=dots(projection,projection.screen.width)+' × '+dots(projection,projection.screen.height)+(screenFault()?' · '+screenFault():'')+(projection.dark?' · black, no new frames':'')}catch{to='Does not answer'}
 const list=[['Output',to],['Map',groveFault||(a?(a.total/(W*H)*100).toFixed(0)+'% of the picture may be lit'+(a.missing.length?' · '+a.missing.length+' not found in the mask':'')+(groveAsked?' · computing the new one':''):'Computing…')],['Alignment',!projecting()?'No projector to check':approvalFault()||'Approved'],['Now',why?'Black · '+why:play==='align'?'Aligning':palmSource==='palm'?cueName(palmCue)+(palmHold?' · held':''):'Tree Live’s show'],['Frames',palmFps],['Last fault',lastFault||'None']];
 const text=JSON.stringify(list);if(text===palmText)return;palmText=text;
 $('palmHealth').replaceChildren(...list.flatMap(([k,v])=>{const t=document.createElement('dt'),d=document.createElement('dd');t.textContent=k;d.textContent=v;return [t,d]}));
 $('palmHealth').classList.toggle('bad',play!=='setup'&&!!why)
}
