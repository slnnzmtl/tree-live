// What a receiver gets from the native renderer through the real Syphon, as Resolume does.
//   syphon <atlas.bin> <parts.bin>   stdin: as for render.cpp
//                                    stdout: for each frame how many pixels differ from the first one, and from what was drawn
// Nothing is read back before a frame is published: that makes the graphics driver finish its work, and once hid that the creature never arrived.
#define GL_SILENCE_DEPRECATION
#import <Foundation/Foundation.h>
#include <OpenGL/OpenGL.h>
#include <OpenGL/gl3.h>
#include <dlfcn.h>
#include <cstdio>
#include <cstdlib>
#include <fstream>
#include <iterator>
#include "render.hpp"
using namespace std;
@protocol Server
-(instancetype)initWithName:(NSString*)n context:(CGLContextObj)c options:(NSDictionary*)o;
-(void)publishFrameTexture:(GLuint)t textureTarget:(GLenum)g imageRegion:(NSRect)r textureDimensions:(NSSize)s flipped:(BOOL)f;
-(NSDictionary*)serverDescription;
-(BOOL)hasClients;
-(void)stop;
@end
@protocol Client
-(instancetype)initWithServerDescription:(NSDictionary*)d context:(CGLContextObj)c options:(NSDictionary*)o newFrameHandler:(void(^)(id))h;
-(id)newFrameImage;
@end
static const int W=1920,H=1080;
static string bytes(const char*p){ifstream f(p,ios::binary);return string((istreambuf_iterator<char>(f)),{});}
static void wait(double s){[NSRunLoop.currentRunLoop runUntilDate:[NSDate dateWithTimeIntervalSinceNow:s]];}
int main(int argc,char**argv){@autoreleasepool{
 if(argc!=3)return 64;
 for(NSString*p in @[@"/Applications/rekordbox 7/rekordbox.app/Contents/Frameworks/Syphon.framework/Syphon",@"/Library/Frameworks/Syphon.framework/Syphon",[NSHomeDirectory() stringByAppendingPathComponent:@"Library/Frameworks/Syphon.framework/Syphon"]])if(dlopen(p.fileSystemRepresentation,RTLD_LOCAL|RTLD_NOW))break;
 Class serverClass=NSClassFromString(@"SyphonOpenGLServer"),clientClass=NSClassFromString(@"SyphonOpenGLClient");if(!serverClass||!clientClass){fprintf(stderr,"Syphon.framework was not found\n");return 3;}
 CGLPixelFormatAttribute att[]={kCGLPFAOpenGLProfile,(CGLPixelFormatAttribute)kCGLOGLPVersion_3_2_Core,kCGLPFAAccelerated,(CGLPixelFormatAttribute)0};
 CGLPixelFormatObj pix=nullptr;GLint num;CGLContextObj ours=nullptr,theirs=nullptr;CGLChoosePixelFormat(att,&pix,&num);if(!pix||CGLCreateContext(pix,NULL,&ours)||CGLCreateContext(pix,NULL,&theirs))return 2;
 CGLSetCurrentContext(ours);Engine engine;engine.start(W,H,bytes("tree.glsl"),bytes("optical.glsl"),bytes("creature.glsl"),bytes("creature-parts.glsl"),bytes("palm.glsl"),bytes("gate.glsl"),bytes("nye.glsl"));glBindFramebuffer(GL_FRAMEBUFFER,0);
 id<Server> server=[(id<Server>)[serverClass alloc] initWithName:@"Tree Live test" context:ours options:nil];
 id<Client> client=[(id<Client>)[clientClass alloc] initWithServerDescription:[server serverDescription] context:theirs options:nil newFrameHandler:^(id c){}];
 for(int i=0;i<100&&![server hasClients];i++)wait(.05);
 if(![server hasClients]){fprintf(stderr,"No receiver\n");return 4;}
 CGLSetCurrentContext(ours);string shapes=bytes(argv[2]),map=bytes(argv[1]);if(!engine.shapes((const float*)shapes.data(),shapes.size()/4)||map.size()!=1920*1620*4)return 6;
 engine.update(map.data());string light;{string b=bytes("grove.bin");if(b.size()==1920*1080*9+8192)light=b.substr(0,1920*1080);if(b.size()==1920*1080*9+8192)engine.palms(b.data(),b.data()+1920*1080,b.data()+1920*1080*9);}
 vector<unsigned char> first,got(W*H*4),drawn(W*H*4);float v[FRAME_SIZE],size;vector<float> list,palms,cast;GLuint fbo=0;
 auto apart=[](const vector<unsigned char>&a,const vector<unsigned char>&b){size_t n=0;for(size_t i=0;i<a.size();i+=4)n+=abs(a[i]-b[i])>3||abs(a[i+1]-b[i+1])>3||abs(a[i+2]-b[i+2])>3;return n;};
 while(fread(v,4,FRAME_SIZE,stdin)==FRAME_SIZE){
  if(fread(&size,4,1,stdin)!=1||(list.resize(size),fread(list.data(),4,list.size(),stdin))!=list.size())return 7;
  if(fread(&size,4,1,stdin)!=1||(palms.resize(size),fread(palms.data(),4,palms.size(),stdin))!=palms.size())return 7;
  if(fread(&size,4,1,stdin)!=1||(cast.resize(size),fread(cast.data(),4,cast.size(),stdin))!=cast.size())return 7;
  // As main.mm does it. Each frame once, so that one that arrives a frame late is seen; only the first a few times, while the two find each other.
  for(int i=0;i<(first.empty()?8:1);i++)@autoreleasepool{
   CGLSetCurrentContext(ours);engine.draw(v,list.data(),list.size(),palms.data(),palms.size(),cast.data(),cast.size());glBindFramebuffer(GL_FRAMEBUFFER,0);
   [server publishFrameTexture:engine.output textureTarget:GL_TEXTURE_2D imageRegion:NSMakeRect(0,0,W,H) textureDimensions:NSMakeSize(W,H) flipped:NO];glFlush();CGLSetCurrentContext(NULL);wait(.05);
  }
  CGLSetCurrentContext(theirs);id image=[client newFrameImage];if(!image){fprintf(stderr,"No picture\n");return 5;}
  if(!fbo)glGenFramebuffers(1,&fbo);glBindFramebuffer(GL_FRAMEBUFFER,fbo);glFramebufferTexture2D(GL_FRAMEBUFFER,GL_COLOR_ATTACHMENT0,GL_TEXTURE_RECTANGLE,[[image valueForKey:@"textureName"] unsignedIntValue],0);
  glReadPixels(0,0,W,H,GL_RGBA,GL_UNSIGNED_BYTE,got.data());if(int e=glGetError()){fprintf(stderr,"GLErr %d\n",e);return 2;}image=nil;
  CGLSetCurrentContext(ours);glBindFramebuffer(GL_FRAMEBUFFER,engine.fbo);glReadPixels(0,0,W,H,GL_RGBA,GL_UNSIGNED_BYTE,drawn.data());
  if(first.empty())first=got;
  // How many pixels are not opaque: through them a layer under this one in Resolume would show. And how many are lit where the map of the light allows none.
  size_t open=0,leak=0;for(int y=0;y<H;y++)for(int x=0;x<W;x++){size_t n=4*((size_t)y*W+x);open+=got[n+3]!=255;leak+=light.size()&&!light[(size_t)(H-1-y)*W+x]&&(got[n]||got[n+1]||got[n+2]);}
  printf("%zu %zu %zu %zu\n",apart(got,first),apart(got,drawn),open,leak);
 }
 [server stop];
}}
