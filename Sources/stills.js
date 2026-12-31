// A still of each scene and each background on its pad, as it looks on this tree: made again when the map or the circles on the output change, one at a time, into a small picture of its own. The output's picture is drawn before and is not touched.
const STILL_W=192,STILL_H=108,stillPads=[...buttons,...backPads].map(b=>b.querySelector('.still').getContext('2d')),kitStills=kitPads.map(b=>b.querySelector('canvas').getContext('2d'));
// Which small picture is made as number n: in a project of palms first the pads of the kit, then the backgrounds, and no scene of the tree. From 100 on: the pads of the kit.
const stillWhich=n=>!kitOn()?n:n<kitPads.length?100+n:names.length+n-kitPads.length,stillMany=()=>kitOn()?kitPads.length+backPads.length:stillPads.length;
let stillGL=null,stillMap=null,stillKey='',stillNo=0,stillAt=0,stillWait=null;
// A lost context takes everything with it.
function stillReset(){stillGL=stillWait=null;stillMap=null}
// Large enough for the pictures of look.js; a pad uses a corner of it.
function stillSetup(){
 const t=gl.createTexture(),f=gl.createFramebuffer(),b=gl.createBuffer(),was=gl.getParameter(gl.TEXTURE_BINDING_2D);
 gl.bindTexture(gl.TEXTURE_2D,t);gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA8,LOOK_W,LOOK_H,0,gl.RGBA,gl.UNSIGNED_BYTE,null);gl.bindTexture(gl.TEXTURE_2D,was);
 gl.bindFramebuffer(gl.FRAMEBUFFER,f);gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,t,0);gl.bindFramebuffer(gl.FRAMEBUFFER,null);
 gl.bindBuffer(gl.PIXEL_PACK_BUFFER,b);gl.bufferData(gl.PIXEL_PACK_BUFFER,LOOK_W*LOOK_H*4,gl.STREAM_READ);gl.bindBuffer(gl.PIXEL_PACK_BUFFER,null);
 stillGL={f,b}
}
// The scene alone, or the background with its own values around a dim tree: no accents or sound, the same moment every time. The storm has its at a strike.
function stillFrame(n){
 const k=n-names.length,i=k<0?n:0,B=backDefaults[k];
 const o=orbUniform([0,1,2,3,4,5].map(()=>[0,0]),airCircles()),orb=k=>o.slice(k*4,k*4+4),hit=k=>strikes.slice(k*4,k*4+4);
 return packFrame({zoneA:orb(0),zoneB:orb(1),zoneC:orb(2),zoneD:orb(3),zoneE:orb(4),zoneF:orb(5),knobs:{gain:B?.35:1.4,hue:0,react:0,previous:i},audio:{},clockData:{time:21.3,beat:0,drift:.3,drop:0},show:{scene:i,mix:0,white:0,master:1},
  backA:B?{id:k+1,gain:1,time:k===10?2.96:21.3,hue:B[2]/360}:{},backB:{scale:B?B[3]/100:1,gap:B?B[5]:0},backC:{},backD:B?{angle:B[6]/360}:{},fx:{},tgA:hit(0),tgB:hit(1),tgC:hit(2),tgD:hit(3),drift2:tipLen.slice(0,4),fly:[0,0,+(B?.[8]>0),0],parts:{tree:+!(kitOn()||B&&backInside()),circles:+!kitOn(),tip5:tipLen[4],tip6:tipLen[5]},clk:{reach:mapData.reach,inside:+backInside()}})
}
// Called once a frame, after the output has its picture.
function stills(now){
 if(!uniforms||gl.isContextLost()||document.hidden||editing)return;
 const key=JSON.stringify([airCircles().list,backInside(),kitOn(),mapData?.table?.palms]);
 if(mapData!==stillMap||key!==stillKey){stillMap=mapData;stillKey=key;stillNo=0;stillAt=now+300}
 if(stillWait){
  // Read only when the graphics card is done with it, so that no frame waits.
  if(gl.clientWaitSync(stillWait.sync,0,0)===gl.TIMEOUT_EXPIRED){if(now-stillWait.at>2000){gl.deleteSync(stillWait.sync);if(!stillWait.due)stillNo=Math.min(stillNo,stillWait.no);stillWait=null}return}
  const {i,due,w,h,sync,map}=stillWait,raw=new Uint8Array(w*h*4),img=new ImageData(w,h);stillWait=null;gl.deleteSync(sync);
  gl.bindBuffer(gl.PIXEL_PACK_BUFFER,stillGL.b);gl.getBufferSubData(gl.PIXEL_PACK_BUFFER,0,raw);gl.bindBuffer(gl.PIXEL_PACK_BUFFER,null);
  if(map!==mapData)return;
  for(let y=0;y<h;y++)img.data.set(raw.subarray((h-1-y)*w*4,(h-y)*w*4),y*w*4);
  if(due)lookDone(due,img);else if(i>=100){kitStills[i-100].putImageData(img,0,0);kitStillDone(i-100)}else{stillPads[i].putImageData(img,0,0);seqStill(i)}
 }
 // The next look, or what Blackout hides, goes before the pads.
 const due=lookDue(now);
 if(!due&&(stillNo>=stillMany()||now<stillAt))return;
 if(!stillGL)stillSetup();
 const no=due?-1:stillWhich(stillNo),pad=no-100;if(pad>=0&&!boundOf(mapData))return;
 const v=new Float32Array(due?due.v:stillFrame(pad>=0?0:no)),w=due?LOOK_W:STILL_W,h=due?LOOK_H:STILL_H;
 gl.bindFramebuffer(gl.FRAMEBUFFER,stillGL.f);gl.viewport(0,0,w,h);if(due?.palm)drawAll(mapData,kitDark(),'air',false,v,w,h);else if(pad>=0)drawAll(mapData,kitStill(pad),'air',false,v,w,h);else drawShow(v,w,h);
 gl.bindBuffer(gl.PIXEL_PACK_BUFFER,stillGL.b);gl.readPixels(0,0,w,h,gl.RGBA,gl.UNSIGNED_BYTE,0);gl.bindBuffer(gl.PIXEL_PACK_BUFFER,null);
 stillWait={i:no,no:due?-1:stillNo++,due,w,h,at:now,map:mapData,sync:gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE,0)};gl.flush();
 gl.bindFramebuffer(gl.FRAMEBUFFER,null);gl.viewport(0,0,gpu.width,gpu.height)
}
// The layer switches: when a layer is off, its switch says what comes back.
let layersShown='';
function layerWords(){
 const n=airCircles().list.filter(Boolean).length,key=[parts.tree,parts.orbs,back.on,scene,back.mode,n].join();if(key===layersShown)return;layersShown=key;
 for(const [id,on,what] of [['treeOn',parts.tree,names[scene]],['orbsOn',parts.orbs,n+(n===1?' circle':' circles')],['backOn',back.on,backNames[back.mode]]]){$(id).dataset.title??=$(id).title;$(id).title=on?$(id).dataset.title:'Off. Comes back with '+what}
}
