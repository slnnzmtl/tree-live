// A still of each scene on its pad, as it looks on this tree: made again when the map or the circles on the output change, one scene at a time, into a small picture of its own. The output's picture is drawn before and is not touched.
const STILL_W=192,STILL_H=108,stillPads=buttons.map(b=>b.querySelector('.still').getContext('2d'));
let stillGL=null,stillMap=null,stillKey='',stillNo=0,stillAt=0,stillWait=null;
// A lost context takes everything with it.
function stillReset(){stillGL=stillWait=null;stillMap=null}
function stillSetup(){
 const t=gl.createTexture(),f=gl.createFramebuffer(),b=gl.createBuffer(),was=gl.getParameter(gl.TEXTURE_BINDING_2D);
 gl.bindTexture(gl.TEXTURE_2D,t);gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA8,STILL_W,STILL_H,0,gl.RGBA,gl.UNSIGNED_BYTE,null);gl.bindTexture(gl.TEXTURE_2D,was);
 gl.bindFramebuffer(gl.FRAMEBUFFER,f);gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,t,0);gl.bindFramebuffer(gl.FRAMEBUFFER,null);
 gl.bindBuffer(gl.PIXEL_PACK_BUFFER,b);gl.bufferData(gl.PIXEL_PACK_BUFFER,STILL_W*STILL_H*4,gl.STREAM_READ);gl.bindBuffer(gl.PIXEL_PACK_BUFFER,null);
 stillGL={f,b}
}
// The scene alone: no background, accents or sound, the same moment every time.
function stillFrame(i){
 const o=orbUniform([0,1,2,3,4,5].map(()=>[0,0]),airCircles()),orb=k=>o.slice(k*4,k*4+4),hit=k=>strikes.slice(k*4,k*4+4);
 return packFrame({zoneA:orb(0),zoneB:orb(1),zoneC:orb(2),zoneD:orb(3),zoneE:orb(4),zoneF:orb(5),knobs:{gain:1.4,hue:0,react:0,previous:i},audio:{},clockData:{time:21.3,beat:0,drift:.3,drop:0},show:{scene:i,mix:0,white:0,master:1},
  backA:{},backB:{scale:1},backC:{},backD:{},fx:{},tgA:hit(0),tgB:hit(1),tgC:hit(2),tgD:hit(3),drift2:tipLen.slice(0,4),fly:[0,0,0,0],parts:{tree:1,circles:1,tip5:tipLen[4],tip6:tipLen[5]},clk:{reach:mapData.reach}})
}
// Called once a frame, after the output has its picture.
function stills(now){
 if(!uniforms||gl.isContextLost()||document.hidden||testing||editing||sequencing)return;
 const key=JSON.stringify(airCircles().list);
 if(mapData!==stillMap||key!==stillKey){stillMap=mapData;stillKey=key;stillNo=0;stillAt=now+300}
 if(stillWait){
  // Read only when the graphics card is done with it, so that no frame waits.
  if(gl.clientWaitSync(stillWait.sync,0,0)===gl.TIMEOUT_EXPIRED){if(now-stillWait.at>2000){gl.deleteSync(stillWait.sync);stillNo=Math.min(stillNo,stillWait.i);stillWait=null}return}
  const {i,sync,map}=stillWait,raw=new Uint8Array(STILL_W*STILL_H*4),img=new ImageData(STILL_W,STILL_H);stillWait=null;gl.deleteSync(sync);
  gl.bindBuffer(gl.PIXEL_PACK_BUFFER,stillGL.b);gl.getBufferSubData(gl.PIXEL_PACK_BUFFER,0,raw);gl.bindBuffer(gl.PIXEL_PACK_BUFFER,null);
  if(map!==mapData)return;
  for(let y=0;y<STILL_H;y++)img.data.set(raw.subarray((STILL_H-1-y)*STILL_W*4,(STILL_H-y)*STILL_W*4),y*STILL_W*4);
  stillPads[i].putImageData(img,0,0)
 }
 if(stillNo>=names.length||now<stillAt)return;
 if(!stillGL)stillSetup();
 const v=new Float32Array(stillFrame(stillNo));
 gl.bindFramebuffer(gl.FRAMEBUFFER,stillGL.f);gl.viewport(0,0,STILL_W,STILL_H);gl.uniform2f(sizeAt,STILL_W,STILL_H);
 uniforms.forEach((u,i)=>gl.uniform4fv(u,v,i*4,4));gl.drawArrays(gl.TRIANGLES,0,3);
 gl.bindBuffer(gl.PIXEL_PACK_BUFFER,stillGL.b);gl.readPixels(0,0,STILL_W,STILL_H,gl.RGBA,gl.UNSIGNED_BYTE,0);gl.bindBuffer(gl.PIXEL_PACK_BUFFER,null);
 stillWait={i:stillNo++,at:now,map:mapData,sync:gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE,0)};gl.flush();
 gl.bindFramebuffer(gl.FRAMEBUFFER,null);gl.viewport(0,0,gpu.width,gpu.height);gl.uniform2f(sizeAt,gpu.width,gpu.height)
}
// The three layer switches: when a layer is off, its switch says what comes back.
let layersShown='';
function layerWords(){
 const key=[parts.tree,parts.orbs,back.on,scene,back.mode,airCircles().list.filter(Boolean).length].join();if(key===layersShown)return;layersShown=key;
 const n=airCircles().list.filter(Boolean).length;
 for(const [id,on,back_] of [['treeOnTxt',parts.tree,names[scene]],['orbsOnTxt',parts.orbs,n],['backOnTxt',back.on,backNames[back.mode]]]){$(id).textContent=on?'On':'Off → '+back_;$(id).title=on?'':'Off → '+back_}
}
// Everything but the Quick Mix, closed at first where there is little room.
function showDetails(on){$('details').hidden=!on;$('detailsBtn').setAttribute('aria-expanded',on);$('detailsBtn').querySelector('.mark').textContent=on?'−':'+'}
$('detailsBtn').onclick=()=>{const on=$('details').hidden;showDetails(on);try{localStorage.setItem('treelive2.details',on?'1':'0')}catch{}$('detailsBtn').blur()};
{let kept=null;try{kept=localStorage.getItem('treelive2.details')}catch{}showDetails(kept?kept==='1':innerWidth>1300&&innerHeight>820)}
