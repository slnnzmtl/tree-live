#pragma once
#include <string>
#include <vector>
#include <stdexcept>
#include <cmath>
#include "frame.gen.hpp"
struct Engine{
 // creature: the second pass, see creature.glsl. Its own uniforms are a part of the frame's; one it does not have is at -1, which GL ignores.
 // optical: tree.glsl once more with optical.glsl before it, for the backgrounds from 12 on.
 GLuint program=0,optical=0,creature=0,vao=0,input=0,output=0,fbo=0;int W,H;GLint loc[UNIFORM_COUNT],opticalLoc[UNIFORM_COUNT],creatureLoc[UNIFORM_COUNT];
 // The plates of a creature, see creature-parts.glsl: parts holds its shapes, things what one frame does with them, smooth is the picture with soft edges and plates the finished one. below: the show without its creature, for the one that cuts it apart.
 static const int ITEM=16,ITEMS=4096,CORNERS=1<<18;
 GLuint partProgram=0,partVao=0,corners=0,parts=0,things=0,smooth=0,smoothFbo=0,plates=0,platesFbo=0,below=0;GLint partSizes=-1;std::vector<GLint> table;std::vector<GLuint> run;std::vector<float> page;
 // The palms, see palm/palm.glsl and palm/gate.glsl. gated belongs to the map: with it no picture is handed on that has not gone through the gate. light: where light may go, which palm each pixel is on, and the ways along them.
 static const int PALM_NUMBERS=1072,PALM_LEVEL=103,PALM_AIM=108,PALM_DIM=132,PALM_LIFE=184,PALM_LIGHT=232,PALM_SEAT=384,PALM_NYE=536,CAST_HEAD=4;
 GLuint palm=0,gate=0,nye=0,light[3]={0,0,0};bool gated=false;GLint palmLoc[14]={},nyeLoc[9]={},aimLoc=-1,seatLoc=-1,dimLoc[2]={};
 // The uniforms of the palms: a name, where its numbers begin, how many vec4. palm-draw.js has the same.
 struct Part{const char*name;int from,many;};static constexpr Part PARTS[14]={{"palmA",0,12},{"palmB",48,12},{"looks",96,1},{"clockP",100,1},{"music",104,1},{"fxMix",120,1},{"fxSound",124,1},{"motion",128,1},{"fxHub",136,12},{"life",184,12},{"light",232,38},{"voice",788,48},{"ear",980,2},{"own",988,12}};
 // Those of the New Year, see objects/nye.glsl.
 static constexpr Part NYE_PARTS[9]={{"light",232,38},{"fxHub",136,12},{"nyeMain",536,3},{"nyeCell",548,4},{"nyeBar",564,20},{"nyeShell",644,24},{"nyeFuse",740,12},{"nyeStill",1036,1},{"nyeLate",1040,8}};
 static GLuint build(std::string src,std::string vertex="void main(){gl_Position=vec4(gl_VertexID==1?3.:-1.,gl_VertexID==2?3.:-1.,0.,1.);}"){
 GLuint program=glCreateProgram();
 auto add=[&](GLenum type,std::string code){
   auto sh=glCreateShader(type);const char*txt=code.c_str();glShaderSource(sh,1,&txt,nullptr);glCompileShader(sh);GLint ok=0;glGetShaderiv(sh,GL_COMPILE_STATUS,&ok);
   if(!ok){char l[8192]={};glGetShaderInfoLog(sh,8191,NULL,l);throw std::runtime_error(l);}
   glAttachShader(program,sh);glDeleteShader(sh);
 };
 add(GL_VERTEX_SHADER,"#version 410 core\n"+vertex);
 add(GL_FRAGMENT_SHADER,"#version 410 core\n"+src);
 glLinkProgram(program);GLint ok;glGetProgramiv(program,GL_LINK_STATUS,&ok);if(!ok){char l[8192]={};glGetProgramInfoLog(program,8191,NULL,l);throw std::runtime_error(l);}
 return program;
 }
 void bind(GLuint program,GLint*loc){
 glUseProgram(program);glUniform1i(glGetUniformLocation(program,"atlas"),0);glUniform2f(glGetUniformLocation(program,"resolution"),W,H);
 for(int i=0;i<UNIFORM_COUNT;i++)loc[i]=glGetUniformLocation(program,FRAME_UNIFORMS[i]);
 }
 void start(int w,int h,std::string src,std::string opticalSrc,std::string creatureSrc,std::string partSrc,std::string palmSrc,std::string gateSrc,std::string nyeSrc){
 W=w;H=h;program=build(src);optical=build("#define OPTICAL\n"+opticalSrc+src);creature=build("#define OWNED\n"+creatureSrc);partProgram=build(partSrc,"#define VERTEX\n"+partSrc);
 palm=build("#define SCALED\n"+palmSrc);gate=build("#define IN_PLACE\n"+gateSrc);nye=build(nyeSrc);
 glUseProgram(nye);glUniform1i(glGetUniformLocation(nye,"look"),6);glUniform1i(glGetUniformLocation(nye,"info"),7);glUniform2f(glGetUniformLocation(nye,"resolution"),w,h);
 for(int i=0;i<9;i++)nyeLoc[i]=glGetUniformLocation(nye,NYE_PARTS[i].name);
 glUseProgram(palm);glUniform1i(glGetUniformLocation(palm,"look"),6);glUniform1i(glGetUniformLocation(palm,"info"),7);glUniform2f(glGetUniformLocation(palm,"resolution"),w,h);
 for(int i=0;i<14;i++)palmLoc[i]=glGetUniformLocation(palm,PARTS[i].name);
 glUseProgram(gate);glUniform1i(glGetUniformLocation(gate,"permit"),5);glUniform1i(glGetUniformLocation(gate,"look"),6);glUniform2f(glGetUniformLocation(gate,"resolution"),w,h);aimLoc=glGetUniformLocation(gate,"aim");dimLoc[0]=glGetUniformLocation(gate,"light");dimLoc[1]=glGetUniformLocation(gate,"life");
 glGenVertexArrays(1,&vao);glBindVertexArray(vao);
 glGenFramebuffers(1,&fbo);glBindFramebuffer(GL_FRAMEBUFFER,fbo);
 auto alloc=[](GLuint*name,int w,int h){
  glGenTextures(1,name);glBindTexture(GL_TEXTURE_2D,*name);glTexImage2D(GL_TEXTURE_2D,0,GL_RGBA8,w,h,0,GL_RGBA,GL_UNSIGNED_BYTE,nullptr);
  for(auto n:{GL_TEXTURE_MIN_FILTER,GL_TEXTURE_MAG_FILTER})glTexParameteri(GL_TEXTURE_2D,n,GL_LINEAR);
  for(auto n:{GL_TEXTURE_WRAP_S,GL_TEXTURE_WRAP_T})glTexParameteri(GL_TEXTURE_2D,n,GL_CLAMP_TO_EDGE);
 };
 glActiveTexture(GL_TEXTURE0);alloc(&output,w,h);
 glFramebufferTexture2D(GL_FRAMEBUFFER,GL_COLOR_ATTACHMENT0,GL_TEXTURE_2D,output,0);
 if(glCheckFramebufferStatus(GL_FRAMEBUFFER)!=GL_FRAMEBUFFER_COMPLETE)throw std::runtime_error("Output buffer");
 alloc(&input,1920,1620);
 glGenFramebuffers(1,&platesFbo);glBindFramebuffer(GL_FRAMEBUFFER,platesFbo);alloc(&plates,w,h);glFramebufferTexture2D(GL_FRAMEBUFFER,GL_COLOR_ATTACHMENT0,GL_TEXTURE_2D,plates,0);
 alloc(&below,w,h);
 glGenFramebuffers(1,&smoothFbo);glBindFramebuffer(GL_FRAMEBUFFER,smoothFbo);glGenRenderbuffers(1,&smooth);glBindRenderbuffer(GL_RENDERBUFFER,smooth);glRenderbufferStorageMultisample(GL_RENDERBUFFER,4,GL_RGBA8,w,h);
 glFramebufferRenderbuffer(GL_FRAMEBUFFER,GL_COLOR_ATTACHMENT0,GL_RENDERBUFFER,smooth);if(glCheckFramebufferStatus(GL_FRAMEBUFFER)!=GL_FRAMEBUFFER_COMPLETE)throw std::runtime_error("Creature buffer");
 auto numbers=[](GLuint*name){glGenTextures(1,name);glBindTexture(GL_TEXTURE_2D,*name);for(auto n:{GL_TEXTURE_MIN_FILTER,GL_TEXTURE_MAG_FILTER})glTexParameteri(GL_TEXTURE_2D,n,GL_NEAREST);};
 numbers(&parts);numbers(&things);glTexImage2D(GL_TEXTURE_2D,0,GL_RGBA32F,1024,ITEMS*ITEM/4096,0,GL_RGBA,GL_FLOAT,nullptr);glBindTexture(GL_TEXTURE_2D,input);
 glUseProgram(partProgram);glUniform1i(glGetUniformLocation(partProgram,"atlas"),0);glUniform1i(glGetUniformLocation(partProgram,"mesh"),1);glUniform1i(glGetUniformLocation(partProgram,"list"),2);partSizes=glGetUniformLocation(partProgram,"sizes");
 glGenVertexArrays(1,&partVao);glBindVertexArray(partVao);glGenBuffers(1,&corners);glBindBuffer(GL_ARRAY_BUFFER,corners);glBufferData(GL_ARRAY_BUFFER,CORNERS*sizeof(GLuint),nullptr,GL_STREAM_DRAW);
 GLint at=glGetAttribLocation(partProgram,"corner");glEnableVertexAttribArray(at);glVertexAttribIPointer(at,1,GL_UNSIGNED_INT,0,nullptr);
 glBindVertexArray(vao);glBindFramebuffer(GL_FRAMEBUFFER,fbo);bind(creature,creatureLoc);glUniform1i(glGetUniformLocation(creature,"plates"),3);glUniform1i(glGetUniformLocation(creature,"below"),4);glUniform1i(glGetUniformLocation(creature,"look"),6);seatLoc=glGetUniformLocation(creature,"seat");glActiveTexture(GL_TEXTURE4);glBindTexture(GL_TEXTURE_2D,below);glActiveTexture(GL_TEXTURE3);glBindTexture(GL_TEXTURE_2D,plates);glActiveTexture(GL_TEXTURE0);
 // A shader is finished at its first draw. That happens here, with nothing to show, and not when an optical background or the creature first comes in.
 glViewport(0,0,W,H);glDrawArrays(GL_TRIANGLES,0,3);bind(optical,opticalLoc);glDrawArrays(GL_TRIANGLES,0,3);bind(program,loc);
 }
 void update(const void*image){
 glActiveTexture(GL_TEXTURE0);glBindTexture(GL_TEXTURE_2D,input);
 glTexSubImage2D(GL_TEXTURE_2D,0,0,0,1920,1620,GL_RGBA,GL_UNSIGNED_BYTE,image);
 }
 // The map of the light that comes with an atlas, both at once: permit 1920 x 1080 bytes, look four numbers a pixel, info 256 x 2 x 4. Without one the map is of a tree.
 void palms(const void*permit=nullptr,const void*look=nullptr,const void*info=nullptr){
 gated=permit&&look&&info;glDeleteTextures(3,light);light[0]=light[1]=light[2]=0;if(!gated)return;
 struct{GLint kind;GLsizei w,h;GLenum format,type;const void*data;}maps[3]={{GL_R8,1920,1080,GL_RED,GL_UNSIGNED_BYTE,permit},{GL_RGBA16UI,1920,1080,GL_RGBA_INTEGER,GL_UNSIGNED_SHORT,look},{GL_RGBA32F,2,256,GL_RGBA,GL_FLOAT,info}};
 glGenTextures(3,light);glPixelStorei(GL_UNPACK_ALIGNMENT,1);
 for(int i=0;i<3;i++){
  glActiveTexture(GL_TEXTURE5+i);glBindTexture(GL_TEXTURE_2D,light[i]);auto&m=maps[i];glTexImage2D(GL_TEXTURE_2D,0,m.kind,m.w,m.h,0,m.format,m.type,m.data);
  for(auto n:{GL_TEXTURE_MIN_FILTER,GL_TEXTURE_MAG_FILTER})glTexParameteri(GL_TEXTURE_2D,n,GL_NEAREST);for(auto n:{GL_TEXTURE_WRAP_S,GL_TEXTURE_WRAP_T})glTexParameteri(GL_TEXTURE_2D,n,GL_CLAMP_TO_EDGE);
 }
 glPixelStorei(GL_UNPACK_ALIGNMENT,4);glActiveTexture(GL_TEXTURE0);
 }
 // The shapes of the creatures, once: the block creatureParts in creature-mesh.js makes. False when it is not one.
 bool shapes(const float*block,size_t count){
 if(count<4||count%4)return false;for(size_t i=0;i<count;i++)if(!std::isfinite(block[i])||(i<4&&(block[i]<0||block[i]>1<<20)))return false;size_t n=block[0],v=block[1],rows=block[2],head=(4+2*n+3)/4*4;
 if(!n||n>4096||v>=1<<20||rows>4096||count!=head+v*8+rows*64*4)return false;
 std::vector<GLint> next;for(size_t i=0;i<2*n;i++)if(block[4+i]<0||block[4+i]>1<<20)return false;else next.push_back((GLint)block[4+i]);
 for(size_t i=0;i<n;i++)if(next[2*i]<0||next[2*i+1]<0||(size_t)next[2*i]+next[2*i+1]>v)return false;
 size_t lines=(count/4+1023)/1024;std::vector<float> full(block,block+count);full.resize(lines*4096);
 glActiveTexture(GL_TEXTURE1);glBindTexture(GL_TEXTURE_2D,parts);glTexImage2D(GL_TEXTURE_2D,0,GL_RGBA32F,1024,(GLsizei)lines,0,GL_RGBA,GL_FLOAT,full.data());glActiveTexture(GL_TEXTURE0);
 glUseProgram(partProgram);glUniform2i(partSizes,(GLint)head/4,(GLint)(head/4+v*2));table=next;return true;
 }
 // One picture of plates: every corner of every thing on the list, in its order.
 bool plate(const float*list,size_t count){
 size_t n=count/ITEM;if(table.empty()||!n||count%ITEM||n>ITEMS)return false;run.clear();
 for(size_t i=0;i<n;i++){float k=list[i*ITEM];if(!(k>=0&&k<table.size()/2))return false;GLint from=table[2*(int)k],many=table[2*(int)k+1];if(run.size()+many>CORNERS)break;for(GLint j=0;j<many;j++)run.push_back((GLuint)i<<20|(GLuint)(from+j));}
 size_t lines=(count+4095)/4096;page.assign(list,list+count);page.resize(lines*4096);
 glActiveTexture(GL_TEXTURE2);glBindTexture(GL_TEXTURE_2D,things);glTexSubImage2D(GL_TEXTURE_2D,0,0,0,1024,(GLsizei)lines,GL_RGBA,GL_FLOAT,page.data());
 glActiveTexture(GL_TEXTURE1);glBindTexture(GL_TEXTURE_2D,parts);glActiveTexture(GL_TEXTURE0);
 glBindFramebuffer(GL_FRAMEBUFFER,smoothFbo);glClearColor(0,0,0,0);glClear(GL_COLOR_BUFFER_BIT);
 glUseProgram(partProgram);glBindVertexArray(partVao);glBindBuffer(GL_ARRAY_BUFFER,corners);glBufferData(GL_ARRAY_BUFFER,CORNERS*sizeof(GLuint),nullptr,GL_STREAM_DRAW);glBufferSubData(GL_ARRAY_BUFFER,0,run.size()*sizeof(GLuint),run.data());
 glEnable(GL_BLEND);glBlendFunc(GL_ONE,GL_ONE_MINUS_SRC_ALPHA);glDrawArrays(GL_TRIANGLES,0,(GLsizei)run.size());glDisable(GL_BLEND);
 glBindFramebuffer(GL_READ_FRAMEBUFFER,smoothFbo);glBindFramebuffer(GL_DRAW_FRAMEBUFFER,platesFbo);glBlitFramebuffer(0,0,W,H,0,0,W,H,GL_COLOR_BUFFER_BIT,GL_NEAREST);
 glActiveTexture(GL_TEXTURE3);glBindTexture(GL_TEXTURE_2D,plates);glActiveTexture(GL_TEXTURE0);glBindFramebuffer(GL_FRAMEBUFFER,fbo);glBindVertexArray(vao);return true;
 }
 // Syphon copies the picture in a context of its own, which sees only what this one has handed on. Without the flush it takes the picture before, or one without its creature.
 void draw(const float* values,const float*list=nullptr,size_t count=0,const float*numbers=nullptr,size_t many=0,const float*cast=nullptr,size_t length=0){
 if(many!=PALM_NUMBERS)numbers=nullptr;else for(size_t i=0;i<many;i++)if(!std::isfinite(numbers[i])){numbers=nullptr;break;}
 paint(values,list,count,gated?numbers:nullptr);if(gated&&numbers&&numbers[PALM_LEVEL]>0)crowns(cast,length,numbers);if(gated&&numbers&&numbers[PALM_NYE+1]>0&&numbers[PALM_AIM]<.5f)year(numbers);if(gated)pass(numbers);glFlush();
 }
 // The New Year covers what is there: its own light, and that much less of the show.
 void year(const float*numbers){
 glUseProgram(nye);for(int i=0;i<9;i++)glUniform4fv(nyeLoc[i],NYE_PARTS[i].many,numbers+NYE_PARTS[i].from);
 glEnable(GL_BLEND);glBlendFunc(GL_ONE,GL_ONE_MINUS_SRC_ALPHA);glDrawArrays(GL_TRIANGLES,0,3);glDisable(GL_BLEND);
 }
 // The gate, after every layer: what is there times what is allowed at this pixel, or the mask itself in a dim grey, for aiming.
 void pass(const float*numbers){
 static const float none[12]={};const float*aim=numbers?numbers+PALM_AIM:none;glUseProgram(gate);glUniform4fv(aimLoc,3,aim);
 if(aim[0]<.5f){glEnable(GL_BLEND);glBlendFunc(GL_ZERO,GL_SRC_COLOR);}glDrawArrays(GL_TRIANGLES,0,3);glDisable(GL_BLEND);
 }
 // The light of each crown, on everything below the creatures.
 void dim(const float*numbers){
 static const float on[12]={0,0,0,1};glUseProgram(gate);glUniform4fv(aimLoc,3,on);glUniform4fv(dimLoc[0],38,numbers+PALM_LIGHT);glUniform4fv(dimLoc[1],12,numbers+PALM_LIFE);
 glEnable(GL_BLEND);glBlendFunc(GL_ZERO,GL_SRC_COLOR);glDrawArrays(GL_TRIANGLES,0,3);glDisable(GL_BLEND);
 }
 void paint(const float* values,const float*list,size_t count,const float*numbers){
 glBindFramebuffer(GL_FRAMEBUFFER,fbo);glViewport(0,0,W,H);glDisable(GL_BLEND);glDisable(GL_SCISSOR_TEST);glDisable(GL_DEPTH_TEST);
 bool more=values[F_backA_id]>11.5f||(values[F_backD_mix]>.001f&&values[F_backD_previous]>11.5f);const GLint*at=more?opticalLoc:loc;
 glUseProgram(more?optical:program);glBindVertexArray(vao);glActiveTexture(GL_TEXTURE0);glBindTexture(GL_TEXTURE_2D,input);
 for(int i=0;i<UNIFORM_COUNT;i++)glUniform4fv(at[i],1,values+4*i);
 glDrawArrays(GL_TRIANGLES,0,3);
 if(numbers&&numbers[PALM_LEVEL]>0){
  glUseProgram(palm);for(int i=0;i<14;i++)glUniform4fv(palmLoc[i],PARTS[i].many,numbers+PARTS[i].from);
  glEnable(GL_BLEND);glBlendFunc(GL_ONE,GL_ONE);glDrawArrays(GL_TRIANGLES,0,3);glDisable(GL_BLEND);
 }
 if(numbers&&numbers[PALM_DIM]>.5f)dim(numbers);
 being(values,list,count);
 }
 // The creatures of the crowns, see castPack in objects/cast.js: how many, then for each x, y, radius, the length of its list, its frame and the list. Each is drawn in a box of its own. A list that does not add up draws none.
 void crowns(const float*d,size_t length,const float*numbers){
 if(!d||length<1)return;for(size_t i=0;i<length;i++)if(!std::isfinite(d[i]))return;if(!(d[0]>=0&&d[0]<=12))return;
 const size_t head=CAST_HEAD+FRAME_SIZE;std::vector<size_t> at;size_t p=1;
 for(int i=0;i<(int)d[0];i++){if(p+head>length||!(d[p+3]>=0&&d[p+3]<=ITEM*ITEMS)||!(d[p+2]>=0&&d[p+2]<=4096)||!(std::abs(d[p])<=4096&&std::abs(d[p+1])<=4096))return;at.push_back(p);p+=head+(size_t)d[p+3];}
 if(p!=length)return;
 glUseProgram(creature);glUniform4fv(seatLoc,38,numbers+PALM_SEAT);const float k=W/1920.f;glEnable(GL_SCISSOR_TEST);
 for(size_t i:at){const float x=d[i],y=d[i+1],r=d[i+2];glScissor((GLint)std::floor((x-r)*k),(GLint)std::floor(H-(y+r)*k),(GLsizei)std::ceil(2*r*k)+2,(GLsizei)std::ceil(2*r*k)+2);being(d+i+CAST_HEAD,d+i+head,(size_t)d[i+3]);}
 glDisable(GL_SCISSOR_TEST);glBindFramebuffer(GL_FRAMEBUFFER,fbo);
 }
 // One creature over what is there.
 void being(const float*values,const float*list,size_t count){
 if(values[F_creA_kind]<.5f)return;
 bool plated=values[F_creA_kind]>1.5f;if((plated||values[F_creP8_x2]>.5f)&&!plate(list,count))return;
 if(plated&&values[F_creP1_y2]>0){glActiveTexture(GL_TEXTURE4);glBindTexture(GL_TEXTURE_2D,below);glCopyTexSubImage2D(GL_TEXTURE_2D,0,0,0,0,0,W,H);glActiveTexture(GL_TEXTURE0);}
 glUseProgram(creature);glEnable(GL_BLEND);glBlendFunc(GL_ONE,GL_ONE_MINUS_SRC_ALPHA);
 for(int i=0;i<UNIFORM_COUNT;i++)glUniform4fv(creatureLoc[i],1,values+4*i);
 glDrawArrays(GL_TRIANGLES,0,3);glDisable(GL_BLEND);
 }
};
