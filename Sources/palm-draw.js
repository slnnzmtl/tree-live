// The palms on the picture of the page, as render.hpp draws them for the Mac app: the palm show over the scenes, and, after every other layer, the gate that leaves light only where the map allows it.
// The gate belongs to the map and not to a switch: a map with palms is never drawn without it, and when it cannot be drawn the picture is black.
let rig=null,rigFault='';
// The uniforms of the palms: a name, where its numbers begin, how many vec4. render.hpp has the same.
const RIG_PARTS=[['palmA',0,12],['palmB',48,12],['looks',96,1],['clockP',100,1],['music',104,1],['fxMix',120,1],['fxSound',124,1],['motion',128,1],['fxHub',136,12],['life',184,12],['light',232,38],['voice',788,48],['ear',980,2],['own',988,12]];
// The New Year, a program of its own, see objects/nye.glsl. render.hpp has the same.
const NYE_PARTS=[['light',232,38],['fxHub',136,12],['nyeMain',536,3],['nyeCell',548,4],['nyeBar',564,20],['nyeShell',644,24],['nyeFuse',740,12],['nyeStill',1036,1],['nyeLate',1040,8]];
const rigReset=()=>{rig=null;rigFault=''};
function rigSetup(){
 const palm=buildProgram('#define SCALED\n'+palmFragment+effectFragment+taleFragment+kitFragment),gate=buildProgram('#define IN_PLACE\n'+gateFragment),nye=buildProgram(nyeFragment),of=(p,l)=>Object.fromEntries(l.map(n=>[n,gl.getUniformLocation(p,n)]));
 gl.useProgram(palm);gl.uniform1i(gl.getUniformLocation(palm,'look'),6);gl.uniform1i(gl.getUniformLocation(palm,'info'),7);
 gl.useProgram(nye);gl.uniform1i(gl.getUniformLocation(nye,'look'),6);gl.uniform1i(gl.getUniformLocation(nye,'info'),7);
 gl.useProgram(gate);gl.uniform1i(gl.getUniformLocation(gate,'permit'),5);gl.uniform1i(gl.getUniformLocation(gate,'look'),6);
 return {palm,gate,nye,E:of(nye,[...NYE_PARTS.map(([n])=>n),'resolution']),P:of(palm,[...RIG_PARTS.map(([n])=>n),'resolution']),G:of(gate,['aim','resolution','light','life']),air:null,draft:null}
}
/** The maps of the light of one map, as the textures of a slot: air for the output, draft for the picture of a draft. New ones first, then the old ones go. */
function rigLoad(map,slot='air'){
 const g=map?.grove;if(!g){rigDrop(slot);return}
 try{
  rig??=rigSetup();const old=rig[slot];
  rig[slot]=[[5,gl.R8,1920,1080,gl.RED,gl.UNSIGNED_BYTE,g.permit],[6,gl.RGBA16UI,1920,1080,gl.RGBA_INTEGER,gl.UNSIGNED_SHORT,g.look],[7,gl.RGBA32F,2,256,gl.RGBA,gl.FLOAT,g.info]].map(([unit,kind,w,h,format,type,data])=>{
   const t=gl.createTexture();gl.activeTexture(gl.TEXTURE0+unit);gl.bindTexture(gl.TEXTURE_2D,t);gl.texImage2D(gl.TEXTURE_2D,0,kind,w,h,0,format,type,data);
   for(const [k,v] of [[gl.TEXTURE_MIN_FILTER,gl.NEAREST],[gl.TEXTURE_MAG_FILTER,gl.NEAREST],[gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE],[gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE]])gl.texParameteri(gl.TEXTURE_2D,k,v);return t});
  gl.activeTexture(gl.TEXTURE0);old?.forEach(t=>gl.deleteTexture(t));rigFault=''
 }catch(e){rigDrop(slot);rigFault='The palms cannot be drawn: '+e.message}
 gl.activeTexture(gl.TEXTURE0);gl.useProgram(program)
}
function rigDrop(slot){if(!rig?.[slot])return;rig[slot].forEach(t=>gl.deleteTexture(t));rig[slot]=null}
const rigBind=slot=>{rig[slot].forEach((t,i)=>{gl.activeTexture(gl.TEXTURE5+i);gl.bindTexture(gl.TEXTURE_2D,t)});gl.activeTexture(gl.TEXTURE0)};
/** The whole picture of a map: scenes, palms, creature, gate. numbers: what palmNumbers gives for this map. v, w, h: another frame and size, for a small picture. */
function drawAll(map,numbers,slot='air',creature=true,v=vf,w=gpu.width,h=gpu.height){
 if(!map.grove){drawShow(v,w,h);if(creature)drawCreature();return}
 if(!rig?.[slot]){gl.clearColor(0,0,0,1);gl.clear(gl.COLOR_BUFFER_BIT);return}
 drawShow(v,w,h);rigBind(slot);const {P,G}=rig,aim=numbers[PALM_AIM]>.5;
 if(numbers[PALM_LEVEL]>0){
  gl.useProgram(rig.palm);for(const [n,from,many] of RIG_PARTS)gl.uniform4fv(P[n],numbers.subarray(from,from+4*many));gl.uniform2f(P.resolution,w,h);
  gl.enable(gl.BLEND);gl.blendFunc(gl.ONE,gl.ONE);gl.drawArrays(gl.TRIANGLES,0,3);gl.disable(gl.BLEND)
 }
 // The light of each crown, on everything below the creatures.
 if(numbers[PALM_DIM]>.5){
  gl.useProgram(rig.gate);gl.uniform4fv(G.aim,[0,0,0,1,0,0,0,0,0,0,0,0]);gl.uniform4fv(G.light,numbers.subarray(PALM_LIGHT,PALM_LIGHT+152));gl.uniform4fv(G.life,numbers.subarray(PALM_LIFE,PALM_LIFE+48));gl.uniform2f(G.resolution,w,h);
  gl.enable(gl.BLEND);gl.blendFunc(gl.ZERO,gl.SRC_COLOR);gl.drawArrays(gl.TRIANGLES,0,3);gl.disable(gl.BLEND)
 }
 if(creature){gl.useProgram(program);drawCreature();drawCast(castNow,numbers,w,h)}
 // The New Year covers all of it, or as much as it wants. Like everything it goes through the gate.
 if(numbers[PALM_NYE+1]>0&&!aim){
  const {E}=rig;gl.useProgram(rig.nye);for(const [n,from,many] of NYE_PARTS)gl.uniform4fv(E[n],numbers.subarray(from,from+4*many));gl.uniform2f(E.resolution,w,h);
  gl.enable(gl.BLEND);gl.blendFunc(gl.ONE,gl.ONE_MINUS_SRC_ALPHA);gl.drawArrays(gl.TRIANGLES,0,3);gl.disable(gl.BLEND)
 }
 gl.useProgram(rig.gate);gl.uniform4fv(G.aim,numbers.subarray(PALM_AIM,PALM_AIM+12));gl.uniform2f(G.resolution,w,h);
 if(!aim){gl.enable(gl.BLEND);gl.blendFunc(gl.ZERO,gl.SRC_COLOR)}gl.drawArrays(gl.TRIANGLES,0,3);gl.disable(gl.BLEND);gl.useProgram(program)
}
/** The creatures of the crowns, as castPack gives them, each in a box of its own: everything it needs is drawn and cleared only there. */
function drawCast(d,numbers,w,h){
 if(!d||numbers[PALM_LEVEL]<=0)return;const own=vf.slice(),k=w/1920;gl.useProgram(creatureProgram);gl.uniform4fv(gl.getUniformLocation(creatureProgram,'seat'),numbers.subarray(PALM_SEAT,PALM_SEAT+152));gl.enable(gl.SCISSOR_TEST);
 try{for(let i=0,at=1;i<d[0];i++){
  const [x,y,r,n]=d.subarray(at,at+CAST_HEAD);gl.scissor(Math.floor((x-r)*k),Math.floor(h-(y+r)*k),Math.ceil(2*r*k)+2,Math.ceil(2*r*k)+2);
  vf.set(d.subarray(at+CAST_HEAD,at+CAST_HEAD+FRAME_SIZE));at+=CAST_HEAD+FRAME_SIZE;drawCreature(d.subarray(at,at+n));at+=n
 }}finally{gl.disable(gl.SCISSOR_TEST);vf.set(own);gl.useProgram(program)}
}
/** Numbers as deflated bytes in base64, for the Mac app. */
async function packBytes(a){
 const cs=new CompressionStream('deflate'),w=cs.writable.getWriter();w.write(new Uint8Array(a.buffer,a.byteOffset,a.byteLength));w.close();
 const b=new Uint8Array(await new Response(cs.readable).arrayBuffer());let s='';for(let i=0;i<b.length;i+=32768)s+=String.fromCharCode.apply(null,b.subarray(i,i+32768));return btoa(s)
}
async function packGrove(g){return {permit:await packBytes(g.permit),look:await packBytes(g.look),info:await packBytes(g.info)}}
