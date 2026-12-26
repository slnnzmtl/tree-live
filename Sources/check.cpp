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
 CGLPixelFormatAttribute att[]={kCGLPFAOpenGLProfile,(CGLPixelFormatAttribute)kCGLOGLPVersion_3_2_Core,kCGLPFAAllowOfflineRenderers,(CGLPixelFormatAttribute)0};
 CGLPixelFormatObj pix;GLint num;CGLContextObj ctx;
 auto check=[](CGLError e){if(e){fprintf(stderr,"%s\n",CGLErrorString(e));exit(2);}};
 check(CGLChoosePixelFormat(att,&pix,&num));if(!pix)return 3;
 check(CGLCreateContext(pix,NULL,&ctx));check(CGLSetCurrentContext(ctx));
 int w=argc>1?atoi(argv[1]):640,h=w*9/16;
 Engine engine;ifstream s("tree.glsl");string src((istreambuf_iterator<char>(s)),{});
 try{engine.start(w,h,src);}catch(exception& e){fprintf(stderr,"%s\n",e.what());return 3;}
 fprintf(stderr,"Linked.\n");vector<unsigned char> img(1920*1620*4);ifstream in("atlas.bin",ios::binary);if(!in.read((char*)img.data(),img.size()))return 6;
 engine.update(img.data());float v[92]={};v[84]=v[85]=1;v[80]=7.3;v[81]=7.3;v[82]=argc>2&&string(argv[2])=="fly"?1:0;bool back=argc>2&&string(argv[2])=="back";string what=argc>2?argv[2]:"";ifstream cfg("zones.txt");for(int i=0;i<8;i++)cfg>>v[i];
 v[8]=1.17;v[10]=.53;v[12]=.35;v[13]=.24;v[14]=.22;v[16]=9.18;v[17]=9.29;v[18]=.74;v[23]=1;
 vector<unsigned char> data(w*h*4);
 if(back){v[25]=.8;v[26]=7.3;v[28]=1;v[29]=.6;v[30]=36;v[32]=.33;v[33]=.93;v[34]=.82;v[35]=.18;v[15]=0;v[36]=argc>3?atof(argv[3])/360.:0;if(argc>4){v[38]=atof(argv[4]);v[39]=.5;}}
 // Strike points for the storm, and the optional modes: entry <mode> <progress>, strobe <layer> <flash> <colour> <floor>.
 float tg[16]={449,469,1323,213,838,443,1550,705,172,188,639,354,278,277,1407,874};for(int i=0;i<16;i++)v[44+i]=tg[i];v[43]=1;
 float orb[16]={1560,150,108,108,330,820,126,126,900,930,81,81,0,0,0,0};for(int i=0;i<16;i++)v[60+i]=orb[i];
 if(what=="sway"){v[0]+=60;v[1]+=40;v[76]=60;v[77]=40;v[4]-=80;v[5]-=30;v[78]=-80;v[79]=-30;}
 if(what=="entry"&&argc>4){v[40]=atof(argv[3]);v[21]=1-atof(argv[4]);v[11]=3;}
 if(what=="strobe"&&argc>6){v[15]=atof(argv[3]);v[41]=atof(argv[4]);v[42]=atof(argv[5]);v[43]=atof(argv[6]);v[24]=2;v[25]=.6;v[28]=1;v[32]=.9;v[33]=.2;v[34]=.6;}
 for(int i=0;i<(back?11:24);i++){
  v[20]=back?0:i;if(back){v[24]=i+1;if(i==10){v[25]=1;v[26]=2.96;}}engine.draw(v);glReadPixels(0,0,w,h,GL_RGBA,GL_UNSIGNED_BYTE,data.data());if(int e=glGetError()){fprintf(stderr,"GLErr %d\n",e);return 2;}
  fwrite(data.data(),1,data.size(),stdout);fprintf(stderr,"%d ",i+1);
 }
}
