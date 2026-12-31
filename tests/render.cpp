// The native renderer without the app: frame vectors in, pictures out.
//   render <atlas.bin> <width> <parts.bin>   stdin: frames of FRAME_SIZE float32, each with the length of its creature list and the list, and the same for its palms and for the creatures of their crowns. grove.bin beside it: the map of the light
//                                stdout: one RGBA picture per frame, bottom row first
//                                stderr: "GPU <renderer> | <version>"
#define GL_SILENCE_DEPRECATION
#include <OpenGL/OpenGL.h>
#include <OpenGL/gl3.h>
#include <cstdio>
#include <cstdlib>
#include <fstream>
#include <string>
#include <vector>
#include "render.hpp"
using namespace std;
int main(int argc,char**argv){
 if(argc!=4)return 64;
 CGLPixelFormatAttribute att[]={kCGLPFAOpenGLProfile,(CGLPixelFormatAttribute)kCGLOGLPVersion_3_2_Core,kCGLPFAAllowOfflineRenderers,(CGLPixelFormatAttribute)0};
 CGLPixelFormatObj pix;GLint num;CGLContextObj ctx;
 auto check=[](CGLError e){if(e){fprintf(stderr,"%s\n",CGLErrorString(e));exit(2);}};
 check(CGLChoosePixelFormat(att,&pix,&num));if(!pix)return 3;
 check(CGLCreateContext(pix,NULL,&ctx));check(CGLSetCurrentContext(ctx));
 int w=atoi(argv[2]),h=w*9/16;
 Engine engine;ifstream s("tree.glsl"),o("optical.glsl"),c("creature.glsl"),d("creature-parts.glsl"),l("palm.glsl"),g("gate.glsl"),y("nye.glsl");string src((istreambuf_iterator<char>(s)),{}),optical((istreambuf_iterator<char>(o)),{}),creature((istreambuf_iterator<char>(c)),{}),parts((istreambuf_iterator<char>(d)),{}),palm((istreambuf_iterator<char>(l)),{}),gate((istreambuf_iterator<char>(g)),{}),nye((istreambuf_iterator<char>(y)),{});
 try{engine.start(w,h,src,optical,creature,parts,palm,gate,nye);}catch(exception&e){fprintf(stderr,"%s\n",e.what());return 3;}
 fprintf(stderr,"GPU %s | %s\n",glGetString(GL_RENDERER),glGetString(GL_VERSION));
 vector<unsigned char> img(1920*1620*4),out(w*h*4);ifstream in(argv[1],ios::binary);
 if(!in.read((char*)img.data(),img.size())){fprintf(stderr,"Short atlas\n");return 6;}
 engine.update(img.data());
 // The map of the light, when there is one: permit, look and info one after the other.
 {ifstream f("grove.bin",ios::binary);string b((istreambuf_iterator<char>(f)),{});if(b.size()==1920*1080*9+8192)engine.palms(b.data(),b.data()+1920*1080,b.data()+1920*1080*9);else if(b.size()){fprintf(stderr,"Bad map of the light\n");return 9;}}
 {ifstream f(argv[3],ios::binary);string b((istreambuf_iterator<char>(f)),{});if(!engine.shapes((const float*)b.data(),b.size()/4)){fprintf(stderr,"Bad parts\n");return 8;}}
 float v[FRAME_SIZE],size;size_t got;vector<float> list,palms,cast;
 while((got=fread(v,sizeof(float),FRAME_SIZE,stdin))==FRAME_SIZE){
  if(fread(&size,4,1,stdin)!=1||(list.resize(size),fread(list.data(),4,list.size(),stdin))!=list.size()){fprintf(stderr,"A list is cut short\n");return 7;}
  if(fread(&size,4,1,stdin)!=1||(palms.resize(size),fread(palms.data(),4,palms.size(),stdin))!=palms.size())return 7;
  if(fread(&size,4,1,stdin)!=1||(cast.resize(size),fread(cast.data(),4,cast.size(),stdin))!=cast.size())return 7;
  engine.draw(v,list.data(),list.size(),palms.data(),palms.size(),cast.data(),cast.size());glReadPixels(0,0,w,h,GL_RGBA,GL_UNSIGNED_BYTE,out.data());
  if(int e=glGetError()){fprintf(stderr,"GLErr %d\n",e);return 2;}
  fwrite(out.data(),1,out.size(),stdout);
 }
 if(got){fprintf(stderr,"The last frame is cut short\n");return 7;}
}
