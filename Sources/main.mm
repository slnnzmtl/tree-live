#import <objc/runtime.h>
#define GL_SILENCE_DEPRECATION
#import <Cocoa/Cocoa.h>
#import <WebKit/WebKit.h>
#import <OpenGL/OpenGL.h>
#import <OpenGL/gl3.h>
#import <AVFoundation/AVFoundation.h>
#import <Accelerate/Accelerate.h>
#include <vector>
#include <cmath>
#include "render.hpp"
#include "maps.hpp"
#include <dlfcn.h>
#include <zlib.h>
#include <fstream>
#include <atomic>
#include <memory>
#include <os/lock.h>
@interface LiveServer : NSObject
-(id)initWithName:(NSString*)name context:(CGLContextObj)c options:(NSDictionary*)options;
-(void)publishFrameTexture:(GLuint)t textureTarget:(GLenum)target imageRegion:(NSRect)r textureDimensions:(NSSize)size flipped:(BOOL)flip;
-(void)stop;
@end
// Syphon.framework: the app's own copy first (Contents/Frameworks), then rekordbox 7's, then the system and user framework folders.
static Class sourceClass(){
 static void*handle=[]{
  void*h=nullptr;
  for(NSString*p in @[[NSBundle.mainBundle.privateFrameworksPath?:@"" stringByAppendingPathComponent:@"Syphon.framework/Syphon"],@"/Applications/rekordbox 7/rekordbox.app/Contents/Frameworks/Syphon.framework/Syphon",@"/Library/Frameworks/Syphon.framework/Syphon",[NSHomeDirectory() stringByAppendingPathComponent:@"Library/Frameworks/Syphon.framework/Syphon"]])
   if((h=dlopen(p.fileSystemRepresentation,RTLD_LOCAL|RTLD_NOW)))break;
  return h;}();
 if(!handle)return Nil;
 Class c=NSClassFromString(@"SyphonOpenGLServer");
 if(![c instancesRespondToSelector:@selector(initWithName:context:options:)]||![c instancesRespondToSelector:@selector(publishFrameTexture:textureTarget:imageRegion:textureDimensions:flipped:)]||![c instancesRespondToSelector:@selector(stop)])return Nil;
 return c;
}
// The page uses Esc to close and to cancel, and hears it first. After that the web view hands it to the window as cancelOperation:, and in full screen NSWindow answers this command by leaving full screen, in the middle of a show, before its own cancelOperation: is even called.
@interface TreeWindow : NSWindow
@end
@implementation TreeWindow
-(void)doCommandBySelector:(SEL)s{if(s!=@selector(cancelOperation:))[super doCommandBySelector:s];}
-(void)cancelOperation:(id)s{}
@end
@interface TreeApp : NSObject<NSApplicationDelegate,NSWindowDelegate,WKScriptMessageHandler,WKUIDelegate,WKNavigationDelegate,AVCaptureAudioDataOutputSampleBufferDelegate>{
@public
 AVCaptureSession *capture;
 dispatch_queue_t audioQueue;
 FFTSetup fftSetup;
 std::vector<float> ring,fftIn,window_,re,im,scratch;
 size_t ringPos;
 double lastSend;
 float ampHold;
 @public int cbCount,rejectCount;float chMax[16];char fmt[200];
 NSWindow *window;
 WKWebView *view;
 NSDictionary *testFiles; // the self-test keeps the list here, not in the user's settings
 dispatch_queue_t renderQueue,decodeQueue;
 CGLContextObj context;
 Engine engine;
 LiveServer *server;
 struct Unpacked{std::shared_ptr<std::vector<unsigned char>> atlas,permit,look,info;bool palms;int venue;};Maps<Unpacked> maps;BOOL hasMap;int venue; // the project the map belongs to, as the page counts them where palms are
 id activity;
 BOOL outputWanted,audioWanted,restoring,asking,quitAfterSave,pageReady;
 int scrollKind;
 NSString*projectId;NSURL*waiting;double keptAt;
 os_unfair_lock levelLock;float pend[4];BOOL pendFresh;std::atomic<double> lastAck;NSString*audioUid;
 dispatch_source_t tickTimer;
 @public int rendered;
}
@end
@implementation TreeApp
-(void)send:(NSString*)fn args:(NSArray*)args{
 NSData*d=[NSJSONSerialization dataWithJSONObject:args options:0 error:nil];
 NSString*json=[[NSString alloc]initWithData:d encoding:NSUTF8StringEncoding];
 NSString*js=[NSString stringWithFormat:@"window.%@(...%@)",fn,json];
 dispatch_async(dispatch_get_main_queue(),^{[self->view evaluateJavaScript:js completionHandler:nil];});
}
-(void)state:(BOOL)on text:(NSString*)text{[self send:@"syphonState" args:@[@(on),text]];}
// Audio input: plain capture (no voice processing, so macOS does not duck other audio). Only band levels reach the page; nothing is recorded.
-(void)prepareAudio{
 audioQueue=dispatch_queue_create("live.tree.audio",DISPATCH_QUEUE_SERIAL);fftSetup=vDSP_create_fftsetup(11,kFFTRadix2);
 ring.assign(2048,0);fftIn.assign(2048,0);re.assign(1024,0);im.assign(1024,0);window_.resize(2048);
 for(int i=0;i<2048;i++)window_[i]=.5f-.5f*cosf(2*(float)M_PI*i/2048);
 [NSNotificationCenter.defaultCenter addObserver:self selector:@selector(audioLost:) name:AVCaptureSessionRuntimeErrorNotification object:nil];
 [NSNotificationCenter.defaultCenter addObserver:self selector:@selector(audioLost:) name:AVCaptureDeviceWasDisconnectedNotification object:nil];
}
// The input was unplugged or its capture stopped with an error: the page is told, so the last levels do not stay on the picture.
-(void)audioLost:(NSNotification*)n{
 dispatch_async(dispatch_get_main_queue(),^{
 AVCaptureSession*s=self->capture;if(!s)return;
 if([n.name isEqualToString:AVCaptureSessionRuntimeErrorNotification]){if(n.object!=s)return;}
 else{BOOL mine=NO;for(AVCaptureInput*i in s.inputs)if([i isKindOfClass:AVCaptureDeviceInput.class]&&((AVCaptureDeviceInput*)i).device==n.object)mine=YES;if(!mine)return;}
 [self stopAudio];self->audioWanted=NO;[self audioFail:@"The audio input was disconnected. Turn it on again or choose another."];});
}
-(void)audioFail:(NSString*)text{[self send:@"audioState" args:@[@NO,text]];}
-(void)stopAudio{AVCaptureSession*s=capture;capture=nil;if(s)dispatch_async(audioQueue,^{[s stopRunning];});}
-(void)startAudio:(NSString*)uid{
 [self stopAudio];
 AVAuthorizationStatus st=[AVCaptureDevice authorizationStatusForMediaType:AVMediaTypeAudio];
 if(st==AVAuthorizationStatusNotDetermined){
 [AVCaptureDevice requestAccessForMediaType:AVMediaTypeAudio completionHandler:^(BOOL ok){dispatch_async(dispatch_get_main_queue(),^{
 if(ok)[self startAudio:uid];else [self audioFail:@"No microphone access. Allow Tree Live in System Settings → Privacy & Security → Microphone."];});}];
 return;}
 if(st!=AVAuthorizationStatusAuthorized){[self audioFail:@"No microphone access. Allow Tree Live in System Settings → Privacy & Security → Microphone."];return;}
 AVCaptureDevice*dev=uid.length?[AVCaptureDevice deviceWithUniqueID:uid]:[AVCaptureDevice defaultDeviceWithMediaType:AVMediaTypeAudio];
 if(!dev){[self audioFail:@"Audio input not found."];return;}
 NSError*err=nil;AVCaptureDeviceInput*input=[AVCaptureDeviceInput deviceInputWithDevice:dev error:&err];
 AVCaptureSession*s=[AVCaptureSession new];AVCaptureAudioDataOutput*out=[AVCaptureAudioDataOutput new];
 out.audioSettings=@{AVFormatIDKey:@(kAudioFormatLinearPCM),AVLinearPCMBitDepthKey:@32,AVLinearPCMIsFloatKey:@YES,AVLinearPCMIsNonInterleaved:@NO,AVLinearPCMIsBigEndianKey:@NO};
 if(!input||![s canAddInput:input]||![s canAddOutput:out]){[self audioFail:[NSString stringWithFormat:@"The input could not be opened: %@",err.localizedDescription?:dev.localizedName]];return;}
 [s addInput:input];[s addOutput:out];[out setSampleBufferDelegate:self queue:audioQueue];
 capture=s;dispatch_async(audioQueue,^{self->ringPos=0;self->ampHold=0;std::fill(self->ring.begin(),self->ring.end(),0.f);[s startRunning];});
 NSMutableArray*list=[NSMutableArray new];
#pragma clang diagnostic push
#pragma clang diagnostic ignored "-Wdeprecated-declarations"
 for(AVCaptureDevice*d in [AVCaptureDevice devicesWithMediaType:AVMediaTypeAudio])[list addObject:@[d.uniqueID,d.localizedName]];
#pragma clang diagnostic pop
 [self send:@"audioState" args:@[@YES,dev.localizedName,list,uid]];
}
-(void)captureOutput:(AVCaptureOutput*)o didOutputSampleBuffer:(CMSampleBufferRef)sb fromConnection:(AVCaptureConnection*)c{
 const int N=2048;
 CMFormatDescriptionRef fd=CMSampleBufferGetFormatDescription(sb);
 const AudioStreamBasicDescription*d=fd?CMAudioFormatDescriptionGetStreamBasicDescription(fd):NULL;
 cbCount++;if(d)snprintf(fmt,sizeof fmt,"id=%.4s flags=0x%x bits=%u ch=%u sr=%.0f frames=%ld",(const char*)&d->mFormatID,(unsigned)d->mFormatFlags,(unsigned)d->mBitsPerChannel,(unsigned)d->mChannelsPerFrame,d->mSampleRate,(long)CMSampleBufferGetNumSamples(sb));
 if(!d||d->mFormatID!=kAudioFormatLinearPCM||!(d->mFormatFlags&kAudioFormatFlagIsFloat)||d->mBitsPerChannel!=32||d->mChannelsPerFrame<1||d->mSampleRate<8000){rejectCount++;return;}
 // The output is asked for packed float32, so the block buffer holds frames × channels floats.
 if(d->mFormatFlags&kAudioFormatFlagIsNonInterleaved){rejectCount++;return;}
 CMBlockBufferRef data=CMSampleBufferGetDataBuffer(sb);UInt32 ch=d->mChannelsPerFrame;
 size_t frames=(size_t)CMSampleBufferGetNumSamples(sb),bytes=data?CMBlockBufferGetDataLength(data):0;
 frames=MIN(frames,bytes/(sizeof(float)*ch));
 if(!frames){rejectCount++;return;}
 scratch.resize(frames*ch);
 if(CMBlockBufferCopyDataBytes(data,0,frames*ch*sizeof(float),scratch.data())!=kCMBlockBufferNoErr){rejectCount++;return;}
 for(size_t i=0;i<frames;i++){
 const float*p=scratch.data()+i*ch;float v=0;
 for(UInt32 k=0;k<ch;k++){v+=p[k];if(k<16)chMax[k]=fmaxf(chMax[k],fabsf(p[k]));}
 v/=ch;if(!std::isfinite(v))v=0;
 ring[ringPos]=v;ringPos=(ringPos+1)%N;ampHold=fmaxf(ampHold,fabsf(v));
 }
 double now=CACurrentMediaTime();if(now-lastSend<.012)return;lastSend=now;
 for(int i=0;i<N;i++)fftIn[i]=ring[(ringPos+i)%N]*window_[i];
 DSPSplitComplex z={re.data(),im.data()};
 vDSP_ctoz((const DSPComplex*)fftIn.data(),2,&z,1,N/2);vDSP_fft_zrip(fftSetup,&z,1,11,FFT_FORWARD);
 // vDSP returns twice the DFT; dividing by 2N matches the Web Audio analyser scale.
 double sr=d->mSampleRate;float out[3];const double edges[4]={35,160,2200,12000};
 for(int k=0;k<3;k++){
 float m=0;int lo=(int)ceil(edges[k]*N/sr),hi=(int)fmin(edges[k+1]*N/sr,N/2-1);
 for(int i=MAX(1,lo);i<=hi;i++)m=fmaxf(m,re[i]*re[i]+im[i]*im[i]);
 float db=m>0?10*log10f(m)-20*log10f(2.f*N):-100;out[k]=std::isfinite(db)?fmaxf(-100,db):-100;
 }
 float amp=fminf(ampHold,8);ampHold=0;
 // While output frames are flowing, the levels ride on the answer to the next frame instead of a message of their own.
 BOOL ride=now-lastAck.load()<.1;
 os_unfair_lock_lock(&levelLock);
 if(ride){pend[0]=out[0];pend[1]=out[1];pend[2]=out[2];pend[3]=pendFresh?fmaxf(pend[3],amp):amp;}
 pendFresh=ride;
 os_unfair_lock_unlock(&levelLock);
 if(!ride)[self send:@"nativeLevels" args:@[@(out[0]),@(out[1]),@(out[2]),@(amp)]];
}
-(void)shutdown{
 if(context)CGLSetCurrentContext(context);
 [server stop];server=nil;hasMap=NO;venue=0;maps.clear();
 if(context){CGLSetCurrentContext(NULL);CGLReleaseContext(context);context=NULL;}
 engine=Engine();
}
-(void)startOutput{
 Class cls=sourceClass();
 if(!cls){[self state:NO text:@"Syphon.framework was not found (in the app, in rekordbox 7 or in /Library/Frameworks). To project directly, open the HTML version."];return;}
 [self shutdown];
 CGLPixelFormatAttribute att[]={kCGLPFAOpenGLProfile,(CGLPixelFormatAttribute)kCGLOGLPVersion_3_2_Core,kCGLPFAAccelerated,(CGLPixelFormatAttribute)0};
 CGLPixelFormatObj pix=nullptr;GLint num=0;
 CGLChoosePixelFormat(att,&pix,&num);
 if(pix){CGLCreateContext(pix,NULL,&context);CGLReleasePixelFormat(pix);}
 if(!context||CGLSetCurrentContext(context)!=kCGLNoError){[self shutdown];[self state:NO text:@"No hardware OpenGL context."];return;}
 auto shader=[](NSString*name){std::ifstream file([NSBundle.mainBundle pathForResource:name ofType:@"glsl"].fileSystemRepresentation);return std::string((std::istreambuf_iterator<char>(file)),{});};
 try{engine.start(1920,1080,shader(@"tree"),shader(@"optical"),shader(@"creature"),shader(@"creature-parts"),shader(@"palm")+shader(@"effects")+shader(@"tales")+shader(@"kits"),shader(@"gate"),shader(@"nye"));}catch(const std::exception&e){
 [self shutdown];[self state:NO text:[NSString stringWithUTF8String:e.what()]];return;}
 glBindFramebuffer(GL_FRAMEBUFFER,0);
 // A test build has a name of its own (package.sh), so that Arena never takes it for the show.
 server=[(LiveServer*)[cls alloc] initWithName:[NSBundle.mainBundle objectForInfoDictionaryKey:@"CFBundleName"]?:@"Tree Live" context:context options:nil];
 if(!server){[self shutdown];[self state:NO text:@"Syphon did not start."];return;}
 [self state:YES text:@"Syphon · Tree Live · 1920 × 1080"];
}
// The map arrives as a PNG. It is unpacked on its own queue, so the render queue gives up only the few milliseconds of the texture upload and the output keeps its rate while the mask is being edited.
// Palms bring three more maps, deflated. All of them go on the output at once, or none.
static bool inflated(id text,std::vector<unsigned char>&to,size_t size){
 NSData*d=[text isKindOfClass:NSString.class]?[[NSData alloc]initWithBase64EncodedString:text options:0]:nil;if(!d)return false;
 to.resize(size);uLongf got=size;return uncompress(to.data(),&got,(const Bytef*)d.bytes,d.length)==Z_OK&&got==size;
}
-(void)readMap:(NSDictionary*)m{
 id data=m[@"data"];int no=[m[@"no"] intValue],from=[m[@"venue"] intValue];
 dispatch_async(decodeQueue,^{@autoreleasepool{
 NSString*fault=nil;auto bytes=std::make_shared<std::vector<unsigned char>>(),permit=std::make_shared<std::vector<unsigned char>>(),look=std::make_shared<std::vector<unsigned char>>(),info=std::make_shared<std::vector<unsigned char>>();
 BOOL palms=m[@"permit"]||m[@"look"]||m[@"info"];
 if(palms&&!(inflated(m[@"permit"],*permit,1920*1080)&&inflated(m[@"look"],*look,1920*1080*8)&&inflated(m[@"info"],*info,256*8*4)))fault=@"The map of the palms could not be loaded.";
 NSData*d=[data isKindOfClass:NSString.class]?[[NSData alloc]initWithBase64EncodedString:data options:0]:nil;
 NSBitmapImageRep*img=d?[NSBitmapImageRep imageRepWithData:d]:nil;
 if(fault){}
 else if(!img||img.pixelsWide!=1920||img.pixelsHigh!=1620)fault=@"The map could not be loaded.";
 else{
  bytes->resize(1920*1620*4);
  CGColorSpaceRef cs=CGColorSpaceCreateDeviceRGB();
  CGContextRef b=CGBitmapContextCreate(bytes->data(),1920,1620,8,1920*4,cs,kCGImageAlphaPremultipliedLast|(uint32_t)kCGBitmapByteOrder32Big);
  CGColorSpaceRelease(cs);
  if(!b)fault=@"Mask buffer error.";else{CGContextDrawImage(b,CGRectMake(0,0,1920,1620),img.CGImage);CGContextRelease(b);}
 }
 dispatch_async(self->renderQueue,^{
  if(!self->server)return;
  // The last good map stays on the output. Only when there is none yet is there nothing to show.
  if(fault){if(self->hasMap)[self send:@"mapRefused" args:@[@(no)]];else{[self shutdown];[self state:NO text:fault];}return;}
  self->maps.add(no,{bytes,permit,look,info,(bool)palms,from});self->hasMap=YES;
  if(no)[self send:@"mapReady" args:@[@(no)]];
 });
 }});
}
-(void)render:(NSDictionary*)msg{
 @autoreleasepool{
 NSString*kind=msg[@"kind"];
 @try{
 if([kind isEqual:@"start"]){[self startOutput];}
 else if([kind isEqual:@"stop"]){[self shutdown];[self state:NO text:@"Syphon is off"];}
 else if(server){
 CGLSetCurrentContext(context);
 auto numbers=[&](NSString*name)->NSData*{return [msg[name] isKindOfClass:NSString.class]?[[NSData alloc]initWithBase64EncodedString:msg[name] options:0]:nil;};
 if([kind isEqual:@"shapes"]){NSData*d=numbers(@"data");if(!engine.shapes((const float*)d.bytes,d.length/sizeof(float)))NSLog(@"The shapes of the creatures could not be read.");}
 if([kind isEqual:@"frame"]&&hasMap&&[msg[@"v"] count]==FRAME_SIZE){
 // The map goes over with the first frame that was made for it. A frame of a map that is not here is not drawn, unless it is black: that never waits.
 bool here=maps.take([msg[@"map"] intValue],[&](const Unpacked&m){engine.update(m.atlas->data());if(m.palms)engine.palms(m.permit->data(),m.look->data(),m.info->data());else engine.palms();venue=m.venue;});
 if(here||[msg[@"v"][F_show_master] floatValue]<=0){
 float v[FRAME_SIZE];for(int i=0;i<FRAME_SIZE;i++)v[i]=[msg[@"v"][i] floatValue];
 // The map of this project is not here yet, or was refused: nothing of the one before may be seen.
 if([msg[@"venue"] intValue]!=venue)v[F_show_master]=0;
 NSData*list=numbers(@"plates"),*palms=v[F_show_master]>0?numbers(@"palms"):nil,*cast=palms?numbers(@"cast"):nil;engine.draw(v,(const float*)list.bytes,list.length/sizeof(float),(const float*)palms.bytes,palms.length/sizeof(float),(const float*)cast.bytes,cast.length/sizeof(float));rendered++;glBindFramebuffer(GL_FRAMEBUFFER,0);
 [server publishFrameTexture:engine.output textureTarget:GL_TEXTURE_2D imageRegion:NSMakeRect(0,0,1920,1080) textureDimensions:NSMakeSize(1920,1080) flipped:NO];glFlush();
 }}
 }
 }@catch(NSException*e){[self shutdown];[self state:NO text:e.reason?:@"Syphon error"];}
 CGLSetCurrentContext(NULL);
 if([kind isEqual:@"frame"]){
  float l[4];lastAck.store(CACurrentMediaTime());
  os_unfair_lock_lock(&levelLock);BOOL fresh=pendFresh;memcpy(l,pend,sizeof l);pendFresh=NO;os_unfair_lock_unlock(&levelLock);
  [self send:@"frameAck" args:fresh?@[@(l[0]),@(l[1]),@(l[2]),@(l[3])]:@[]];
 }
 }
}
-(void)userContentController:(WKUserContentController*)u didReceiveScriptMessage:(WKScriptMessage*)msg{
 if(!msg.frameInfo.mainFrame||![msg.body isKindOfClass:NSDictionary.class])return;
 NSDictionary*m=msg.body;
 if([m[@"kind"] isEqual:@"audio"]){
 audioWanted=[m[@"on"] boolValue];audioUid=[m[@"device"] isKindOfClass:NSString.class]?m[@"device"]:@"";
 if(audioWanted)[self startAudio:audioUid];else [self stopAudio];
 return;}
 if([m[@"kind"] isEqual:@"save"]){
 NSData*d=[m[@"data"] isKindOfClass:NSString.class]?[[NSData alloc]initWithBase64EncodedString:m[@"data"] options:0]:nil;
 NSURL*own=[self fileOf:m[@"id"]];
 if(own&&![m[@"as"] boolValue]&&[self unchanged:m[@"id"]]){[self write:d to:own message:m];return;}
 if(window.attachedSheet){[self saved:@"Not saved: finish the open dialog first." ok:NO message:m];return;}
 NSSavePanel*p=[NSSavePanel savePanel];p.nameFieldStringValue=own&&[m[@"own"] boolValue]?own.lastPathComponent:[m[@"name"] lastPathComponent];if(own)p.directoryURL=own.URLByDeletingLastPathComponent;
 [p beginSheetModalForWindow:window completionHandler:^(NSModalResponse r){
 if(r==NSModalResponseOK)[self write:d to:p.URL message:m];else [self saved:@"" ok:NO message:m];
 }];return;}
 if([m[@"kind"] isEqual:@"project"]){
 projectId=[m[@"id"] isKindOfClass:NSString.class]?m[@"id"]:nil;window.title=[NSString stringWithFormat:@"%@  /  Tree Live",m[@"name"]];window.documentEdited=[m[@"dirty"] boolValue];window.representedURL=[self fileOf:projectId];return;}
 if([m[@"kind"] isEqual:@"opened"]){
 NSDictionary*doc=m[@"doc"];if([doc isKindOfClass:NSDictionary.class]&&[m[@"id"] isKindOfClass:NSString.class])[self remember:doc for:m[@"id"]];
 return;}
 if([m[@"kind"] isEqual:@"ready"]){pageReady=YES;scrollKind=-1;[self openWaiting];return;}
 if([m[@"kind"] isEqual:@"open"]){[self openFile:nil];return;}
 if([m[@"kind"] isEqual:@"staying"]){if(quitAfterSave)[self quit:NO];return;}
 if([m[@"kind"] isEqual:@"atlas"]){[self readMap:m];return;}
 if([m[@"kind"] isEqual:@"start"])outputWanted=YES;else if([m[@"kind"] isEqual:@"stop"])outputWanted=NO;
 dispatch_async(renderQueue,^{[self render:m];});
}
// Which file each project belongs to: {project id: {path, stamp}}. The stamp is the file's time when the app last read or wrote it.
-(NSDictionary*)files{NSDictionary*d=testFiles?:[NSUserDefaults.standardUserDefaults dictionaryForKey:@"projectFiles"];return d?:@{};}
static NSNumber*stampOf(NSString*path){NSDate*t=[NSFileManager.defaultManager attributesOfItemAtPath:path error:nil].fileModificationDate;return t?@(t.timeIntervalSince1970):nil;}
-(NSURL*)fileOf:(id)pid{
 NSDictionary*f=[pid isKindOfClass:NSString.class]?self.files[pid]:nil;NSString*path=[f isKindOfClass:NSDictionary.class]?f[@"path"]:nil;
 return [path isKindOfClass:NSString.class]?[NSURL fileURLWithPath:path]:nil;
}
// A file that is gone, or that something else has written since, is not overwritten without asking.
-(BOOL)unchanged:(NSString*)pid{
 NSNumber*was=self.files[pid][@"stamp"],*now=stampOf([self fileOf:pid].path);
 return now&&[was isKindOfClass:NSNumber.class]&&fabs(now.doubleValue-was.doubleValue)<.001;
}
-(void)remember:(NSDictionary*)doc for:(NSString*)pid{
 NSMutableDictionary*d=[self.files mutableCopy];
 // One file holds one project: another project that was kept there no longer is.
 for(NSString*k in d.allKeys)if([d[k] isKindOfClass:NSDictionary.class]&&[d[k][@"path"] isEqual:doc[@"path"]])[d removeObjectForKey:k];
 d[pid]=doc;if(testFiles)testFiles=d;else [NSUserDefaults.standardUserDefaults setObject:d forKey:@"projectFiles"];
 if([pid isEqual:projectId])window.representedURL=[self fileOf:pid];
 if([doc[@"path"] hasSuffix:@".treelive"])[NSDocumentController.sharedDocumentController noteNewRecentDocumentURL:[NSURL fileURLWithPath:doc[@"path"]]];
}
-(void)write:(NSData*)d to:(NSURL*)url message:(NSDictionary*)m{
 NSError*err=nil;BOOL ok=d.length&&[d writeToURL:url options:NSDataWritingAtomic error:&err];
 NSNumber*stamp=ok?stampOf(url.path):nil;
 if(stamp&&[m[@"own"] boolValue]&&[m[@"id"] isKindOfClass:NSString.class])[self remember:@{@"path":url.path,@"stamp":stamp} for:m[@"id"]];
 [self saved:ok?[@"Saved · " stringByAppendingString:url.lastPathComponent]:[NSString stringWithFormat:@"The file could not be written. %@",err.localizedDescription?:@""] ok:ok message:m];
}
// The page is told how the save went. After "Save" in the question before quitting, the app then quits, or stays when nothing was saved.
-(void)saved:(NSString*)text ok:(BOOL)ok message:(NSDictionary*)m{
 [self send:@"exportState" args:@[text,@(ok),m[@"name"]?:@"",m[@"save"]?:@0]];
 // The page now notes that everything is in the file.
 keptAt=CACurrentMediaTime();if(quitAfterSave)[self quit:ok];
}
-(void)openDocument:(NSURL*)url{
 // Another project must not take the place of the one a question on screen is about.
 if(!pageReady||asking||window.attachedSheet){waiting=url;return;}
 if(window.miniaturized)[window deminiaturize:nil];[window makeKeyAndOrderFront:nil];
 NSNumber*stamp=stampOf(url.path),*size=nil;[url getResourceValue:&size forKey:NSURLFileSizeKey error:nil];
 NSData*d=size.longLongValue<64<<20?[NSData dataWithContentsOfURL:url]:nil;NSString*text=d?[[NSString alloc]initWithData:d encoding:NSUTF8StringEncoding]:nil;
 [self send:@"openDocument" args:@[text?:NSNull.null,url.lastPathComponent,@{@"path":url.path,@"stamp":stamp?:@0}]];
}
-(void)openWaiting{NSURL*u=waiting;if(!u||!pageReady||asking||window.attachedSheet)return;waiting=nil;[self openDocument:u];}
-(void)windowDidEndSheet:(NSNotification*)n{dispatch_async(dispatch_get_main_queue(),^{[self openWaiting];});}
-(void)application:(NSApplication*)a openURLs:(NSArray<NSURL*>*)urls{if(urls.firstObject.isFileURL)[self openDocument:urls.firstObject];}
// The File menu.
-(BOOL)validateMenuItem:(NSMenuItem*)i{return i.action==@selector(newFile:)||i.action==@selector(openFile:)||i.action==@selector(saveFile:)||i.action==@selector(saveFileAs:)?pageReady&&!window.attachedSheet:YES;}
-(void)command:(NSString*)what{if(window.miniaturized)[window deminiaturize:nil];[self send:@"menuCommand" args:@[what]];}
-(void)newFile:(id)s{[self command:@"new"];}
-(void)saveFile:(id)s{[self command:@"save"];}
-(void)saveFileAs:(id)s{[self command:@"saveAs"];}
// Held down, the keys come again and again; only the first counts, or the output would flicker.
-(void)blackout:(id)s{NSEvent*e=NSApp.currentEvent;if(e.type==NSEventTypeKeyDown&&e.isARepeat)return;[view evaluateJavaScript:@"document.getElementById('black').click()" completionHandler:nil];}
-(void)openFile:(id)s{
 if(window.attachedSheet)return;if(window.miniaturized)[window deminiaturize:nil];
 NSOpenPanel*op=[NSOpenPanel openPanel];op.allowsMultipleSelection=NO;op.canChooseDirectories=NO;
#pragma clang diagnostic push
#pragma clang diagnostic ignored "-Wdeprecated-declarations"
 op.allowedFileTypes=@[@"treelive",@"json"];
#pragma clang diagnostic pop
 [op beginSheetModalForWindow:window completionHandler:^(NSModalResponse r){if(r==NSModalResponseOK){self->waiting=op.URL;[self openWaiting];}}];
}
-(void)loadPage{
 pageReady=NO;
 NSURL*file=[NSBundle.mainBundle URLForResource:@"Tree-Live" withExtension:@"html"];
 [view loadFileURL:file allowingReadAccessToURL:file.URLByDeletingLastPathComponent];
}
// WebKit's page process died (crash or memory pressure). The page is loaded again; Syphon and the audio input come back on if they were on. The Syphon server stays up meanwhile, so Arena keeps the source and its last frame.
-(void)webViewWebContentProcessDidTerminate:(WKWebView*)web{
 NSLog(@"Tree Live: page process ended, reloading");restoring=YES;[self stopAudio];[self quit:NO];[self loadPage];
}
-(void)webView:(WKWebView*)web didFinishNavigation:(WKNavigation*)nav{
 if(!restoring)return;restoring=NO;NSLog(@"Tree Live: page reloaded, output %d audio %d",outputWanted,audioWanted);
 if(outputWanted)[view evaluateJavaScript:@"document.getElementById('syphon').click()" completionHandler:nil];
 if(audioWanted)[self startAudio:audioUid?:@""];
}
-(void)webView:(WKWebView*)web runOpenPanelWithParameters:(WKOpenPanelParameters*)p initiatedByFrame:(WKFrameInfo*)f completionHandler:(void(^)(NSArray<NSURL*>*))cb{
 NSOpenPanel*op=[NSOpenPanel openPanel];op.allowsMultipleSelection=NO;op.canChooseDirectories=NO;
 [op beginSheetModalForWindow:window completionHandler:^(NSModalResponse r){cb(r==NSModalResponseOK?op.URLs:nil);}];
}
-(void)webView:(WKWebView*)web requestMediaCapturePermissionForOrigin:(WKSecurityOrigin*)origin initiatedByFrame:(WKFrameInfo*)frame type:(WKMediaCaptureType)type decisionHandler:(void(^)(WKPermissionDecision))cb{
 cb(frame.mainFrame&&type==WKMediaCaptureTypeMicrophone?WKPermissionDecisionPrompt:WKPermissionDecisionDeny);
}
-(void)webView:(WKWebView*)web decidePolicyForNavigationAction:(WKNavigationAction*)action decisionHandler:(void(^)(WKNavigationActionPolicy))cb{
 NSURL*u=action.request.URL;
 cb(u.isFileURL&&[u.path isEqual:[NSBundle.mainBundle pathForResource:@"Tree-Live" ofType:@"html"]]?WKNavigationActionPolicyAllow:WKNavigationActionPolicyCancel);
}
-(void)applicationDidFinishLaunching:(NSNotification*)n{
 [self prepareAudio];
 // A live output must not be slowed by App Nap or stopped by display sleep while the panel is in the background.
 activity=[NSProcessInfo.processInfo beginActivityWithOptions:NSActivityUserInitiated|NSActivityLatencyCritical|NSActivityIdleDisplaySleepDisabled reason:@"Tree Live output"];
 decodeQueue=dispatch_queue_create("live.tree.map",dispatch_queue_attr_make_with_qos_class(DISPATCH_QUEUE_SERIAL,QOS_CLASS_USER_INITIATED,0));
 renderQueue=dispatch_queue_create("live.tree.gl",dispatch_queue_attr_make_with_qos_class(DISPATCH_QUEUE_SERIAL,QOS_CLASS_USER_INTERACTIVE,0));
 NSMenu*menu=[NSMenu new];NSMenu*app=[NSMenu new];[menu addItemWithTitle:@"Tree Live" action:nil keyEquivalent:@""].submenu=app;
 [app addItemWithTitle:@"Quit Tree Live" action:@selector(terminate:) keyEquivalent:@"q"];
 NSMenu*file=[[NSMenu alloc]initWithTitle:@"File"];[menu addItemWithTitle:@"File" action:nil keyEquivalent:@""].submenu=file;
 [file addItemWithTitle:@"New…" action:@selector(newFile:) keyEquivalent:@"n"];[file addItemWithTitle:@"Open…" action:@selector(openFile:) keyEquivalent:@"o"];[file addItem:NSMenuItem.separatorItem];
 [file addItemWithTitle:@"Save" action:@selector(saveFile:) keyEquivalent:@"s"];[file addItemWithTitle:@"Save As…" action:@selector(saveFileAs:) keyEquivalent:@"S"];
 for(NSMenuItem*i in file.itemArray)i.target=self;
 // A dialog of the app covers the page and takes the letters. The menu and its keys still work then.
 NSMenu*output=[[NSMenu alloc]initWithTitle:@"Output"];[menu addItemWithTitle:@"Output" action:nil keyEquivalent:@""].submenu=output;
 [output addItemWithTitle:@"Blackout On or Off" action:@selector(blackout:) keyEquivalent:@"b"].target=self;
 NSMenu*edit=[[NSMenu alloc]initWithTitle:@"Edit"];[menu addItemWithTitle:@"Edit" action:nil keyEquivalent:@""].submenu=edit;
 [edit addItemWithTitle:@"Copy" action:@selector(copy:) keyEquivalent:@"c"];[edit addItemWithTitle:@"Paste" action:@selector(paste:) keyEquivalent:@"v"];[edit addItemWithTitle:@"Select All" action:@selector(selectAll:) keyEquivalent:@"a"];NSApp.mainMenu=menu;
 // The panel always opens on the laptop's own screen. With a projector attached, the screen that has focus can be the projector,
 // and the window would land there, under the fullscreen output.
 NSScreen*home=NSScreen.screens.firstObject;
 for(NSScreen*s in NSScreen.screens){NSNumber*num=s.deviceDescription[@"NSScreenNumber"];if(num&&CGDisplayIsBuiltin(num.unsignedIntValue)){home=s;break;}}
 NSRect r=home.visibleFrame;
 window=[[TreeWindow alloc]initWithContentRect:NSMakeRect(0,0,MIN(1360,r.size.width-24),MIN(855,r.size.height-50)) styleMask:NSWindowStyleMaskTitled|NSWindowStyleMaskClosable|NSWindowStyleMaskResizable|NSWindowStyleMaskMiniaturizable backing:NSBackingStoreBuffered defer:NO];
 window.releasedWhenClosed=NO;window.delegate=self;window.title=@"TRIPFOUNDATION  /  Tree Live";window.minSize=NSMakeSize(760,550);
 WKWebViewConfiguration*cfg=[WKWebViewConfiguration new];
 if(@available(macOS 14.0,*)){cfg.preferences.inactiveSchedulingPolicy=WKInactiveSchedulingPolicyNone;}
 [cfg.userContentController addScriptMessageHandler:self name:@"tree"];
 view=[[WKWebView alloc]initWithFrame:window.contentView.bounds configuration:cfg];view.UIDelegate=self;view.navigationDelegate=self;
 // A trackpad scrolls in fine steps, a wheel in notches. The page cannot tell them apart, so the app tells it of every change. A page that is busy may take a scroll or two for the other kind.
 scrollKind=-1;[NSEvent addLocalMonitorForEventsMatchingMask:NSEventMaskScrollWheel handler:^NSEvent*(NSEvent*e){int fine=e.hasPreciseScrollingDeltas;if(e.window==self->window&&fine!=self->scrollKind){self->scrollKind=fine;[self->view evaluateJavaScript:fine?@"window.fineScroll=true":@"window.fineScroll=false" completionHandler:nil];}return e;}];
 window.contentView=view;
 [window setFrameOrigin:NSMakePoint(round(NSMidX(r)-window.frame.size.width/2),round(NSMidY(r)-window.frame.size.height/2))];
 [window makeKeyAndOrderFront:nil];[NSApp activateIgnoringOtherApps:YES];
 [self loadPage];
 // A hidden or covered window gets no animation frames from WebKit, so the app drives them itself and the output keeps its rate.
 tickTimer=dispatch_source_create(DISPATCH_SOURCE_TYPE_TIMER,0,0,dispatch_get_main_queue());
 dispatch_source_set_timer(tickTimer,DISPATCH_TIME_NOW,NSEC_PER_SEC/60,NSEC_PER_MSEC/2);
 dispatch_source_set_event_handler(tickTimer,^{if(!(self->window.occlusionState&NSWindowOcclusionStateVisible))[self->view evaluateJavaScript:@"window.nativeTick&&nativeTick()" completionHandler:nil];});
 dispatch_resume(tickTimer);
 // Self-test: TREELIVE_MINITEST=1 starts Syphon, minimises the window and prints how many frames a second still reach the output.
 if(getenv("TREELIVE_MINITEST")){
  __block int js0=0,js1=0,n0=0,n1=0;
  void(^read)(int*,int*,void(^)(void))=^(int*js,int*nat,void(^then)(void)){[self->view evaluateJavaScript:@"frameTotal" completionHandler:^(id r,NSError*e){*js=[r intValue];*nat=self->rendered;then();}];};
  dispatch_after(dispatch_time(DISPATCH_TIME_NOW,4*NSEC_PER_SEC),dispatch_get_main_queue(),^{[self->view evaluateJavaScript:@"document.getElementById('syphon').click()" completionHandler:nil];});
  dispatch_after(dispatch_time(DISPATCH_TIME_NOW,8*NSEC_PER_SEC),dispatch_get_main_queue(),^{read(&js0,&n0,^{if(strcmp(getenv("TREELIVE_MINITEST"),"out")==0)[self->window orderOut:nil];else [self->window miniaturize:nil];});});
  dispatch_after(dispatch_time(DISPATCH_TIME_NOW,11*NSEC_PER_SEC),dispatch_get_main_queue(),^{read(&js0,&n0,^{});});
  dispatch_after(dispatch_time(DISPATCH_TIME_NOW,15*NSEC_PER_SEC),dispatch_get_main_queue(),^{read(&js1,&n1,^{
   [self->view evaluateJavaScript:@"document.hidden" completionHandler:^(id r,NSError*e){
    printf("minimised=%d visible=%d occluded=%d hidden=%d panel_fps=%.1f output_fps=%.1f\n",(int)self->window.miniaturized,(int)self->window.visible,(int)!(self->window.occlusionState&NSWindowOcclusionStateVisible),[r intValue],(js1-js0)/4.,(n1-n0)/4.);fflush(stdout);exit(0);}];});});
 }
}
-(BOOL)applicationShouldTerminateAfterLastWindowClosed:(NSApplication*)app{return YES;}
// Closing the window or Cmd+Q asks first while Syphon is on, since one slip of the hand must not black out the projection, and when something is not in the project's file.
-(BOOL)windowShouldClose:(NSWindow*)w{[NSApp terminate:nil];return NO;}
// WebKit writes what the page keeps to the disk half a second later. Until then the app stays, or the next start would miss the latest changes.
-(void)quit:(BOOL)yes{
 if(!asking)return;
 double left=yes?keptAt+1-CACurrentMediaTime():0;
 if(left>0){dispatch_after(dispatch_time(DISPATCH_TIME_NOW,(int64_t)(left*NSEC_PER_SEC)),dispatch_get_main_queue(),^{[self quit:YES];});return;}
 asking=quitAfterSave=NO;[NSApp replyToApplicationShouldTerminate:yes];if(!yes)[self openWaiting];
}
-(NSApplicationTerminateReply)applicationShouldTerminate:(NSApplication*)a{
 if(getenv("TREELIVE_MINITEST"))return NSTerminateNow;
 if(asking)return NSTerminateCancel;
 if(window.attachedSheet){[window makeKeyAndOrderFront:nil];NSBeep();return NSTerminateCancel;}
 asking=YES;__block BOOL answered=NO;
 void(^ask)(NSDictionary*)=^(NSDictionary*s){if(answered)return;answered=YES;[self askToQuit:s];};
 // A page that does not answer must not keep the app from quitting.
 dispatch_after(dispatch_time(DISPATCH_TIME_NOW,2*NSEC_PER_SEC),dispatch_get_main_queue(),^{ask(nil);});
 [view evaluateJavaScript:@"quitState()" completionHandler:^(id r,NSError*e){if(r)self->keptAt=CACurrentMediaTime();ask([r isKindOfClass:NSDictionary.class]?r:nil);}];
 return NSTerminateLater;
}
-(void)askToQuit:(NSDictionary*)s{
 BOOL dirty=[s[@"dirty"] boolValue];if(!dirty&&!outputWanted){[self quit:YES];return;}
 if(window.miniaturized)[window deminiaturize:nil];
 NSAlert*al=[NSAlert new];NSString*stop=@"The output to the projector will stop.";
 if(!dirty){al.messageText=@"Syphon is on. Quit Tree Live?";al.informativeText=stop;[al addButtonWithTitle:@"Quit"];[al addButtonWithTitle:@"Cancel"];}
 else{
 NSString*fault=s[@"fault"];
 al.messageText=[NSString stringWithFormat:@"Save “%@” to its file before you quit?",s[@"name"]];
 al.informativeText=[[fault.length?[@"If you quit without saving, the latest changes are lost. " stringByAppendingString:fault]:@"The latest changes are kept on this Mac and come back at the next start, but they are not in the project’s file." stringByAppendingString:outputWanted?@"\n\nSyphon is on. ":@""] stringByAppendingString:outputWanted?stop:@""];
 [al addButtonWithTitle:@"Save and Quit"];[al addButtonWithTitle:@"Cancel"];[al addButtonWithTitle:@"Quit Without Saving"];
 }
 [al beginSheetModalForWindow:window completionHandler:^(NSModalResponse r){
 if(r==NSAlertSecondButtonReturn)[self quit:NO];
 else if(!dirty||r==NSAlertThirdButtonReturn)[self quit:YES];
 // The question has to be gone before the save panel can take its place.
 else dispatch_async(dispatch_get_main_queue(),^{self->quitAfterSave=YES;[self->view evaluateJavaScript:@"saveForQuit();0" completionHandler:^(id x,NSError*e){if(e)[self quit:NO];}];});
 }];
}
-(void)applicationWillTerminate:(NSNotification*)n{[self stopAudio];dispatch_sync(renderQueue,^{[self shutdown];});}
@end
int main(int argc,char**argv){
 @autoreleasepool{
 if(argc>1&&strcmp(argv[1],"--check")==0){Class c=sourceClass();if(!c){fprintf(stderr,"Syphon unavailable: %s\n",dlerror()?:"Unknown class");return 1;}printf("OK: %s\n",class_getName(c));return 0;}
 // Self-test of the rules for project files, in an empty folder and without a window or the user's settings. One line for each step.
 if(argc>2&&strcmp(argv[1],"--filetest")==0){
 TreeApp*t=[TreeApp new];t->testFiles=@{};
 NSURL*dir=[NSURL fileURLWithPath:[NSString stringWithUTF8String:argv[2]]],*one=[dir URLByAppendingPathComponent:@"one.txt"],*two=[dir URLByAppendingPathComponent:@"two.txt"];
 NSData*(^bytes)(NSString*)=^(NSString*s){return [s dataUsingEncoding:NSUTF8StringEncoding];};
 void(^show)(const char*)=^(const char*step){NSString*(^own)(NSString*)=^(NSString*p){NSURL*u=[t fileOf:p];return [NSString stringWithFormat:@"%@:%@",u?u.lastPathComponent:@"none",[t unchanged:p]?@"in place":@"ask"];};
  printf("%s | A %s | B %s\n",step,own(@"A").UTF8String,own(@"B").UTF8String);};
 NSDictionary*(^of)(NSString*,BOOL)=^(NSString*p,BOOL own){return @{@"id":p,@"own":@(own),@"name":@"x"};};
 show("new");
 [t write:bytes(@"a1") to:one message:of(@"A",YES)];show("A saved");
 [t write:bytes(@"copy") to:two message:of(@"A",NO)];show("A exported");
 [bytes(@"other") writeToURL:one atomically:YES];[NSFileManager.defaultManager setAttributes:@{NSFileModificationDate:[NSDate dateWithTimeIntervalSinceNow:60]} ofItemAtPath:one.path error:nil];show("changed by another program");
 [t write:bytes(@"a2") to:one message:of(@"A",YES)];show("A saved again");
 [t write:bytes(@"b1") to:one message:of(@"B",YES)];show("B saved over it");
 [t write:bytes(@"b2") to:[dir URLByAppendingPathComponent:@"missing/b.txt"] message:of(@"B",YES)];show("B could not be written");
 [t write:nil to:one message:of(@"B",YES)];show("B sent nothing");
 printf("%s\n",[NSString stringWithContentsOfURL:one encoding:NSUTF8StringEncoding error:nil].UTF8String);
 [NSFileManager.defaultManager removeItemAtURL:one error:nil];show("deleted");
 return 0;}
 if(argc>2&&strcmp(argv[1],"--audiotest")==0){
 [NSApplication sharedApplication];TreeApp*t=[TreeApp new];[t prepareAudio];
 NSString*path=[NSString stringWithUTF8String:argv[2]];NSString*uid=argc>3?[NSString stringWithUTF8String:argv[3]]:@"";
 NSMutableString*log=[NSMutableString stringWithFormat:@"auth=%ld default=%@\n",(long)[AVCaptureDevice authorizationStatusForMediaType:AVMediaTypeAudio],[AVCaptureDevice defaultDeviceWithMediaType:AVMediaTypeAudio].localizedName];
 for(AVCaptureDevice*d in [AVCaptureDevice devicesWithMediaType:AVMediaTypeAudio])[log appendFormat:@"dev %@ | %@\n",d.localizedName,d.uniqueID];
 [t startAudio:uid];
 dispatch_after(dispatch_time(DISPATCH_TIME_NOW,(int64_t)(4*NSEC_PER_SEC)),dispatch_get_main_queue(),^{
 [log appendFormat:@"auth_after=%ld callbacks=%d rejected=%d format=%s\nchannel_max=",(long)[AVCaptureDevice authorizationStatusForMediaType:AVMediaTypeAudio],t->cbCount,t->rejectCount,t->fmt];
 for(int i=0;i<4;i++)[log appendFormat:@"%g ",t->chMax[i]];
 [log writeToFile:path atomically:YES encoding:NSUTF8StringEncoding error:nil];exit(0);});
 [NSApp run];return 0;}
 [NSApplication sharedApplication];__attribute__((objc_precise_lifetime)) TreeApp *delegate=[TreeApp new];NSApp.delegate=delegate;[NSApp setActivationPolicy:NSApplicationActivationPolicyRegular];[NSApp run];(void)delegate;
 }return 0;
}
