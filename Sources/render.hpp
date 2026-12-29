#pragma once
#include <string>
#include <vector>
#include <stdexcept>
#include "frame.gen.hpp"
struct Engine{
 // creature: the second pass, see creature.glsl. Its own uniforms are a part of the frame's; one it does not have is at -1, which GL ignores.
 GLuint program=0,creature=0,vao=0,input=0,output=0,fbo=0;int W,H;GLint loc[UNIFORM_COUNT],creatureLoc[UNIFORM_COUNT];
 static GLuint build(std::string src){
 GLuint program=glCreateProgram();
 auto add=[&](GLenum type,std::string code){
   auto sh=glCreateShader(type);const char*txt=code.c_str();glShaderSource(sh,1,&txt,nullptr);glCompileShader(sh);GLint ok=0;glGetShaderiv(sh,GL_COMPILE_STATUS,&ok);
   if(!ok){char l[8192]={};glGetShaderInfoLog(sh,8191,NULL,l);throw std::runtime_error(l);}
   glAttachShader(program,sh);glDeleteShader(sh);
 };
 add(GL_VERTEX_SHADER,"#version 410 core\nvoid main(){gl_Position=vec4(gl_VertexID==1?3.:-1.,gl_VertexID==2?3.:-1.,0.,1.);}");
 add(GL_FRAGMENT_SHADER,"#version 410 core\n"+src);
 glLinkProgram(program);GLint ok;glGetProgramiv(program,GL_LINK_STATUS,&ok);if(!ok){char l[8192]={};glGetProgramInfoLog(program,8191,NULL,l);throw std::runtime_error(l);}
 return program;
 }
 void bind(GLuint program,GLint*loc){
 glUseProgram(program);glUniform1i(glGetUniformLocation(program,"atlas"),0);glUniform2f(glGetUniformLocation(program,"resolution"),W,H);
 for(int i=0;i<UNIFORM_COUNT;i++)loc[i]=glGetUniformLocation(program,FRAME_UNIFORMS[i]);
 }
 void start(int w,int h,std::string src,std::string creatureSrc){
 W=w;H=h;program=build(src);creature=build(creatureSrc);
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
 alloc(&input,1920,1620);bind(creature,creatureLoc);
 // A shader is finished at its first draw. That happens here, with nothing to show, and not when the creature first comes in.
 glViewport(0,0,W,H);glDrawArrays(GL_TRIANGLES,0,3);bind(program,loc);
 }
 void update(const void*image){
 glActiveTexture(GL_TEXTURE0);glBindTexture(GL_TEXTURE_2D,input);
 glTexSubImage2D(GL_TEXTURE_2D,0,0,0,1920,1620,GL_RGBA,GL_UNSIGNED_BYTE,image);
 }
 void draw(const float* values){
 glBindFramebuffer(GL_FRAMEBUFFER,fbo);glViewport(0,0,W,H);glDisable(GL_BLEND);glDisable(GL_SCISSOR_TEST);glDisable(GL_DEPTH_TEST);
 glUseProgram(program);glBindVertexArray(vao);glActiveTexture(GL_TEXTURE0);glBindTexture(GL_TEXTURE_2D,input);
 for(int i=0;i<UNIFORM_COUNT;i++)glUniform4fv(loc[i],1,values+4*i);
 glDrawArrays(GL_TRIANGLES,0,3);
 if(values[F_creA_kind]<.5f)return;
 glUseProgram(creature);glEnable(GL_BLEND);glBlendFunc(GL_ONE,GL_ONE_MINUS_SRC_ALPHA);
 for(int i=0;i<UNIFORM_COUNT;i++)glUniform4fv(creatureLoc[i],1,values+4*i);
 glDrawArrays(GL_TRIANGLES,0,3);glDisable(GL_BLEND);
 }
};
