// Drawing a creature with WebGL, for both pages: Tree-Live.html and Palm-Live.html. The page brings gl, gpu, program and vf, the numbers of its frame.
// drawTo: the picture that is being made, null for the canvas itself.
let creatureProgram=null,creatureUniforms=null,plates=null,drawTo=null;
// The shapes of the plated kinds, made when the first of the two renderers asks for them; creThings is what this frame does with them, empty while none shows, and for the Watcher outside of its act.
let creMesh=null,creList=null,creThings=new Float32Array(0);
const creatureMesh=()=>creMesh??=creatureParts(creatureArt.parts,creatureArt.inks);
/** The numbers of a creature for one frame, by the names of its uniforms: all 0 while nothing of it shows. c is its pose, and turn gives how far its colours are turned. The list of its plates goes into creThings. */
function creaturePose(c,{kind,level,gain,wood,routes,sound,turn=()=>0}){
 const none=[0,0,0,0],out={creA:none,creB:none,creC:none,creD:none};for(let i=1;i<9;i++)out['creP'+i]=none;creThings=creThings.subarray(0,0);
 if(level<=0||!c.body||!creatureSeated(c,kind))return out;
 const at=creatureArt.creatureThrown(c,kind),pts=creaturePoints(c,kind);
 out.creA=[creatureKinds.indexOf(kind)+1,level,...at];out.creB=[c.scale,c.heading,...c.look];out.creC=[c.effort,c.lid,+wood,c.phase];out.creD=[gain,...sound,turn()];
 for(let i=0;i<8;i++)out['creP'+(i+1)]=[...pts[i*2],...pts[i*2+1]];
 creThings=creatureArt.draw(creList??=creatureList(creatureMesh()),kind,c,routes);return Object.assign(out,creatureArt.extra(kind,c,wood,creThings.length>0))
}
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
 gl.bindFramebuffer(gl.READ_FRAMEBUFFER,P.softTo);gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER,P.to);gl.blitFramebuffer(0,0,w,h,0,0,w,h,gl.COLOR_BUFFER_BIT,gl.NEAREST);gl.bindFramebuffer(gl.FRAMEBUFFER,drawTo)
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
function creatureSetup(){
 // Only Tree Live has crowns with creatures of their own.
 const owned=typeof kitFragment!=='undefined';creatureProgram=buildProgram((owned?'#define OWNED\n':'')+creatureFragment);
 gl.useProgram(creatureProgram);if(owned)gl.uniform1i(gl.getUniformLocation(creatureProgram,'look'),6);creatureUniforms=FRAME_NAMES.map(n=>gl.getUniformLocation(creatureProgram,n));gl.uniform2f(gl.getUniformLocation(creatureProgram,'resolution'),gpu.width,gpu.height);gl.uniform1i(gl.getUniformLocation(creatureProgram,'atlas'),0);
gl.uniform1i(gl.getUniformLocation(creatureProgram,'plates'),3);gl.uniform1i(gl.getUniformLocation(creatureProgram,'below'),4);platesSetup();
 gl.activeTexture(gl.TEXTURE4);gl.bindTexture(gl.TEXTURE_2D,gl.createTexture());gl.texImage2D(gl.TEXTURE_2D,0,gl.RGB,1,1,0,gl.RGB,gl.UNSIGNED_BYTE,null);for(const [k,v] of [[gl.TEXTURE_MIN_FILTER,gl.LINEAR],[gl.TEXTURE_MAG_FILTER,gl.LINEAR],[gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE],[gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE]])gl.texParameteri(gl.TEXTURE_2D,k,v);gl.activeTexture(gl.TEXTURE0);
}
