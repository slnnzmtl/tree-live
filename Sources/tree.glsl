uniform sampler2D atlas;
uniform vec4 zoneA,zoneB,knobs,audio,clockData,show,backA,backB,backC,backD,fx,tgA,tgB,tgC,tgD,zoneC,zoneD,zoneE,zoneF,drift2,fly,parts,clk,creA,creB,creC,creD,creP1,creP2,creP3,creP4,creP5,creP6,creP7,creP8;
uniform vec2 resolution;
out vec4 frag;
const float PI=3.141592654,TAU=6.283185307;
const vec3 cold=vec3(.63,.83,1),red=vec3(1,.036,.007),amber=vec3(1,.48,.072),mint=vec3(.059,1,.52),electric=vec3(.18,.25,1),uv=vec3(.49,.052,1),acid=vec3(.70,1,.013),rose=vec3(1,.015,.22),ice=vec3(.73,1,1),steel=vec3(.65,.69,.76);
float tm,beat,kick,bass,mid,hi,drift,drop,wood,crown,r,a,d,u,dep,n,f,edge;
vec2 P,Q;
float sn(float v){return sin(TAU*v);}
float cs(float v){return cos(TAU*v);}
float sat(float v){return clamp(v,0.,1.);}
float sq(float v){return v*v;}
float peak(float v){float z=.5+.5*cs(v);return sq(sq(z));}
float cyc(float v){return fract(v+.5)-.5;}
float bell(float v){float b=1.+v*v*.4;return 1./(b*b*b);}
float pulse(float v,float k){return bell(cyc(v)/k);}
float tube(float v){return sqrt(max(0.,1.-v*v));}
float sm(float x,float y,float z){float t=sat((z-x)/(y-x));return t*t*(3.-2.*t);}
float hash(vec2 p){vec3 g=fract(p.xyx*vec3(.1031,.1030,.0973));g+=dot(g,g.yzx+33.33);return fract((g.x+g.y)*g.z);}
float noise(vec2 p){vec2 j=floor(p),z=fract(p);z=z*z*(3.-2.*z);return mix(mix(hash(j),hash(j+vec2(1,0)),z.x),mix(hash(j+vec2(0,1)),hash(j+vec2(1)),z.x),z.y);}
float line(vec2 p,vec2 s,vec2 t){vec2 b=t-s;return length(p-s-b*sat(dot(p-s,b)/dot(b,b)));}
vec3 iron(float v){return steel*(.037+.33*tube(v)+.71*bell(11.*(v-.48))+.46*bell(9.*(v+.76)))+amber*.24*bell(6.*(v+.23));}
float cells(vec2 p){vec2 j=floor(p);float b=4.,c=4.;for(int x=-1;x<=1;x++)for(int y=-1;y<=1;y++){vec2 q=j+vec2(float(x),float(y));vec2 v=q+.16+.68*vec2(hash(q),hash(q+17.))-p;float k=dot(v,v);c=min(c,max(k,b));b=min(b,k);}return sqrt(c)-sqrt(b);}
vec3 eye(vec2 z,float phase){
 float wake=sm(.05,.27,.5+.5*cs(phase*.051+.12))*(1.-pulse(phase*.176,.024));
 z.x*=1.05;z.y+=.046*sn(z.x*.52+tm*.049);
 float cut=.59*wake*(1.-sq(z.x))-abs(z.y),rim=bell(cut*21.);
 vec3 lid=amber*rim*(.4+.64*f)+rose*.36*bell(cut*7.);
 z.x-=.27*sn(tm*.09+.035*sn(tm*.37));z.y-=.076*cs(tm*.15);
 float l=length(z),theta=atan(z.y,z.x+.000001);
 float iris=bell((l-.307)*5.9),pupil=length(z*vec2(2.5-.56*bass,.69));
 float fiber=.61+.23*cos(theta*73.+l*5.)+.17*sin(theta*101.-l*13.);
 vec3 globe=mix(amber,vec3(.02,.87,.86),sm(.13,.36,l))*fiber*iris*1.8;
 globe+=amber*bell((l-.435)*32.)+.37*red*sm(.38,.54,l);
 globe*=sm(.175,.21,pupil);globe+=ice*1.4*bell(length(z-vec2(-.155,-.136))*22.);
 return lid+globe*sm(.0,.08,cut);
}
// Periphery mask: no scene lights it, it only shows on the white mask test.
float fringe;
// Which circle a pixel belongs to: 0 and 1 for the two crowns, 2 and up for the extra circles. Scenes use it to desynchronise them.
float sideId;

// Second set of scenes, ids 12–23, and the helpers they share. hash() keeps the preview and the Syphon output identical.
float fbm(vec2 p);
// Path length from the root at each of the six strike points, in output pixels; 0 where there is no tip.
float jag(float x,float s);vec2 strikeAt(int i);float tipLen(int i){return i==0?drift2.x:i==1?drift2.y:i==2?drift2.z:i==3?drift2.w:i==4?parts.z:parts.w;}
float h1(float v){return hash(vec2(v,v*.37+1.7));}
float gb(float v){return exp(-v*v);}
vec3 hsv(float h,float s,float v){vec3 k=clamp(abs(fract(h+vec3(0.,2./3.,1./3.))*6.-3.)-1.,0.,1.);return v*mix(vec3(1.),k,s);}
vec2 vor(vec2 p){vec2 i=floor(p),f=fract(p);float md=9.,id=0.;for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){vec2 g=vec2(float(x),float(y)),c=g+vec2(hash(i+g),hash(i+g+31.7))-f;float d=dot(c,c);if(d<md){md=d;id=hash(i+g+5.3);}}return vec2(sqrt(md),id);}
// Gap between the two nearest cell points: near zero along the borders, which read as cracks.
float crack(vec2 p){vec2 i=floor(p),f=fract(p);float a=9.,b=9.;for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){vec2 g=vec2(float(x),float(y));float d=length(g+vec2(hash(i+g),hash(i+g+31.7))-f);if(d<a){b=a;a=d;}else if(d<b)b=d;}return b-a;}
// d: distance from the trunk base along the wood, 0..1. w: 0 at the bark ed, 1 on the axis. p: output pixels.
vec3 skin2(int sc,float d,float w,vec2 p,float t){
 float s=d*1500.;
 if(sc==0){
  vec2 q=vec2(s/11.,w*3.2);q.x+=.5*mod(floor(q.y),2.);vec2 c=fract(q)-.5;
  float scale=smoothstep(.55,.15,abs(c.x)+abs(c.y)*.9);
  float ph=s*.03-t*1.5,band=smoothstep(-.25,.25,sin(ph)),ring=smoothstep(.82,.97,sin(ph+1.3));
  vec3 body=mix(vec3(.04,.36,.10),vec3(.36,1.,.14),band);body=mix(body,vec3(1.,.85,.15),ring);
  float wave=gb((fract(d*1.6-t*.22)-.5)*9.);
  return body*(.38+.9*scale)*(.45+.55*w)+vec3(.9,1.,.5)*wave*.4*scale;
 }
 if(sc==1){
  vec2 v=vor(p/6.5);float bump=smoothstep(.75,.15,v.x);
  float zone=fbm(p/240.+vec2(t*.04,-t*.03))+.25*sin(d*6.-t*.5);
  float hue=.30+.55*smoothstep(.3,.75,zone)+.06*v.y+.18*sin(t*.11);
  float bar=.72+.28*smoothstep(-.3,.3,sin(s/24.+4.*noise(p/80.)));
  return hsv(hue,.88,1.)*(.22+.9*bump)*(.5+.5*w)*bar;
 }
 if(sc==2){
  vec2 v=vor(p/30.);float ring=gb((v.x-.34)*9.)*step(.3,noise(p/9.+v.y*40.)+.2),core=smoothstep(.26,.1,v.x);
  float fur=.75+.25*noise(vec2(s/3.,w*9.));
  vec3 coat=mix(vec3(.85,.42,.06),vec3(1.,.78,.35),w*w)*fur;coat=mix(coat,vec3(.55,.2,.02),core*.8);
  return mix(coat,vec3(.03,.015,0.),clamp(ring,0.,1.)*.95)*(.75+.35*sin(d*9.-t*1.3));
 }
 if(sc==3){
  float barb=.5+.5*sin(s/5.-w*10.),hue=.42+.13*sin(s/85.-t*.7)+.1*w;
  vec3 c=hsv(hue,.9,1.)*(.25+.75*barb)*(.4+.6*w);
  float e=length(vec2((fract(s/130.-t*.05)-.5)*3.2,1.-w));
  vec3 ey=mix(vec3(.02,.05,.4),vec3(0.,.75,.9),smoothstep(.18,.3,e));ey=mix(ey,vec3(.85,.55,.1),smoothstep(.34,.46,e));
  return mix(ey,c,smoothstep(.5,.62,e));
 }
 if(sc==4){
  float ln=gb((noise(vec2(s/90.,w*5.))-.5)*22.)+.6*gb((noise(vec2(s/40.+7.,w*9.))-.5)*26.);
  float pul=gb((fract(d*3.-t*.3)-.5)*14.)+.6*gb((fract(d*5.+.4-t*.45)-.5)*20.);
  float id=hash(floor(p/5.)),spore=step(.985,id)*(.5+.5*sin(t*3.+id*40.));
  return vec3(.55,1.,.8)*(ln*(.5+1.4*pul)+.25*pul)+vec3(.03,.13,.11)+vec3(1.,.95,.7)*spore;
 }
 if(sc==5){
  vec2 v=vor(p/20.);float facet=.35+.65*v.y,ed=smoothstep(.12,0.,abs(v.x-.42));
  float spark=pow(max(0.,sin(t*2.+v.y*60.)),20.)*smoothstep(.3,.05,v.x),creep=.6+.4*sin(d*7.+t*.5);
  return mix(vec3(.05,.2,.5),vec3(.75,.93,1.),facet*creep)*(.45+.55*w)+vec3(1.)*(spark*.9+ed*.25);
 }
 if(sc==6){
  vec2 q=p/24.+vec2(t*.25,-t*.4),i=floor(q),f=fract(q)-.5;float id=hash(i);
  vec2 off=.3*vec2(sin(t*.9+id*30.),cos(t*.7+id*17.));
  float glow=gb(length(f-off)*5.),blink=pow(max(0.,sin(t*(1.+2.*id)+id*50.)),3.);
  float trail=gb((fract(d*2.-t*.18)-.5)*10.);
  return vec3(.03,.13,.11)*(.45+.55*w)*(1.+1.5*trail)+vec3(.9,1.,.35)*glow*blink*2.2;
 }
 if(sc==8){
  float cell=floor(s/170.),id=h1(cell+3.),gap=smoothstep(0.,.04,.47-abs(fract(s/170.)-.5));
  vec3 tb=id<.5?vec3(1.,.1,.6):vec3(.1,.9,1.);
  float ed=gb((w-.25)*6.),flick=.7+.3*step(.1,h1(floor(t*18.)+cell*7.)),chase=.55+.7*gb((fract(d*2.-t*.5)-.5)*8.);
  return tb*(ed*flick*chase*gap*1.7+.07);
 }
 if(sc==9){
  vec2 g=abs(fract(p/22.)-.5);float ln=gb(min(g.x,g.y)*20.),node=gb(length(g)*9.);
  float run=gb((fract(d*4.-t*.6)-.5)*12.)+.6*gb((fract(d*2.5+.3-t*.35)-.5)*9.);
  return vec3(.55,.2,1.)*ln*(.4+.3*w)+vec3(.75,1.,.2)*run*(ln+.2+node)*1.3+vec3(.04,.02,.1);
 }
 if(sc==10){
  float cr=crack(p/26.+.6*vec2(noise(p/40.),noise(p/40.+9.))),glow=smoothstep(.14,0.,cr),plate=.5+.5*noise(vec2(s/6.,w*8.));
  float heat=.4+.6*gb((fract(d*1.5-t*.2)-.5)*5.)+.15*sin(t*1.7+d*20.);
  return vec3(.2,.11,.06)*plate*(.5+.5*w)+mix(vec3(1.,.25,.02),vec3(1.,.85,.35),glow*glow)*glow*heat*1.6;
 }
 if(sc==11){
  // Lightning on the wood, built like a real flash. A strike picks a branch tip (the storm's strike points) and its channel is the way from that tip down to the root: s is the path length from the root, tipLen the same at the tip, so on the channel the path left to the tip is about the straight distance to it.
  // 0.3 s: a dim stepped leader jumps down the branch with a bright head. Then the return stroke lights the whole channel at once and the other branches as forks, up to three weaker re-strikes follow in the same channel, and it dies. The channel keeps its shape for the whole flash. Between strikes the tree is dark, the pauses are uneven.
  vec3 c=vec3(.03,.04,.13)*(.55+.45*w);float hw=dep/max(.12,1.-abs(u));
  for(int j=0;j<2;j++){
   float fj=float(j),len=j==0?1.7:2.9,ck=tm/len+fj*.43,seed=floor(ck)*7.31+fj*57.,tt=fract(ck)*len-h1(seed+3.)*(len-1.15);
   if(h1(seed+2.)>.85||tt<0.||tt>1.15)continue;
   int ti=int(h1(seed+1.)*5.99);float sT=tipLen(ti);if(sT<50.){ti=0;sT=tipLen(0);}
   float along=sT-s,e=along-length(p-strikeAt(ti)),top=.35*max(along,0.)+60.,own=smoothstep(-70.,-20.,e)*smoothstep(top+60.,top,e);
   if(sT<50.){sT=1500.;along=sT-s;own=1.;}
   float x=1.2*jag(s/85.,seed)+.55*jag(s/29.,seed+3.)+.22*jag(s/10.,seed+7.),q=abs(u-clamp(x,-.75,.75))*hw,I=0.,F=0.,A=0.;
   if(tt<.3){
    float st=floor(tt/.3*14.),reach=(st+h1(st+seed))/14.*sT;
    I=.16*step(along,reach)*(.6+.4*h1(st+seed+9.))+.9*gb((along-reach)/28.);
   }else{
    float ts=tt-.3,at=0.;F=exp(-ts*11.);I=F+.1*exp(-ts*3.);
    for(int i=0;i<3;i++){float fi=float(i);at+=.07+.1*h1(seed+11.+fi);if(h1(seed+20.+fi)<.75&&ts>at)I+=(.8-.17*fi)*exp(-(ts-at)*17.);}
    I*=smoothstep(1.15,1.,tt);A=I;
   }
   float k=(I*own+F*.22*(1.-own))*smoothstep(.3,2.,dep);
   c+=vec3(1.)*gb(q/(1.6+2.2*k))*k*1.8+vec3(.5,.62,1.)*gb(q/(8.+10.*k))*k*.8+vec3(.2,.28,.75)*A*.3;
  }
  return c;
 }
 float bt=pow(.5+.5*sin(d*16.-t*2.2),3.),rim=pow(1.-w,2.5),vein=gb((noise(vec2(s/14.,w*4.))-.5)*14.);
 vec3 c=mix(vec3(1.,.15,.7),vec3(.1,.8,1.),clamp(d*1.1+.2*sin(t*.3),0.,1.));
 return c*(.24+.8*bt*(.4+.6*w)+.9*rim)+vec3(.9,.8,1.)*vein*.3*bt;
}
// z: position inside a crown circle, r its length 0..1, a its angle, side 0 left crown, 1 right crown.
vec3 orb2(int sc,vec2 z,float r,float a,float side,float t){
 if(sc==0){
  float lid=.95*smoothstep(0.,.06,abs(fract(t*.11+side*.37)-.5)-.015);
  float pup=smoothstep(0.,.06,abs(z.x)-(.13+.05*sin(t*.6+side))*sqrt(max(0.,1.-z.y*z.y*1.25)));
  vec3 iris=mix(vec3(1.,.72,.05),vec3(.35,.75,.08),smoothstep(.25,.95,r))*(.6+.4*noise(vec2(a*14.,r*5.)));
  return iris*pup*(1.-.8*smoothstep(.86,1.,r))*step(abs(z.y),lid);
 }
 if(sc==1){
  vec2 pc=.3*vec2(sin(t*.5+side*2.1)+.4*sin(t*1.3+side),cos(t*.37+side*4.)+.3*sin(t*.9));
  float fold=.6+.4*sin(length(z-pc*.55)*30.-1.);vec2 v=vor(z*16.);float bump=smoothstep(.8,.2,v.x);
  vec3 c=hsv(.30+.2*sin(t*.11)+.25*r+.05*v.y,.85,1.)*fold*(.3+.8*bump);
  float pd=length(z-pc);c=mix(vec3(0.),c,smoothstep(.1,.15,pd));
  return c+vec3(1.,.9,.4)*gb((pd-.17)*30.)*.8;
 }
 if(sc==2){
  float open=.10+.22*(.5+.5*sin(t*.45+side*1.7)),pup=smoothstep(1.,1.12,length(z/vec2(open,.62)));
  vec3 iris=mix(vec3(.75,1.,.2),vec3(1.,.6,.05),smoothstep(.2,.9,r))*(.55+.45*noise(vec2(a*20.,r*6.)));
  return iris*pup*(1.-.85*smoothstep(.85,1.,r));
 }
 if(sc==3){
  float e=length(z*vec2(1.,1.15)+vec2(0.,.08)),barb=.55+.45*sin(a*70.+sin(r*9.-t)*1.5);
  vec3 c=mix(vec3(.02,.04,.35),vec3(.05,.35,1.),smoothstep(.2,.3,e));
  c=mix(c,vec3(0.,.85,.8),smoothstep(.36,.46,e));c=mix(c,vec3(.9,.6,.1),smoothstep(.52,.62,e));
  c=mix(c,hsv(.36+.06*sin(t*.6+r*5.),.9,.9)*barb,smoothstep(.7,.8,e));
  return c*(.85+.15*sin(t*1.2-r*8.));
 }
 if(sc==4){
  float gill=gb((fract(a/(2.*PI)*46.+.05*sin(r*12.))-.5)*5.),ring=gb((fract(r*3.-t*.25)-.5)*7.);
  float id=hash(floor(z*46.)),spore=step(.97,id)*(.5+.5*sin(t*3.+id*40.));
  return vec3(.55,1.,.8)*gill*(.3+1.1*ring)*smoothstep(.08,.3,r)+vec3(1.,.95,.7)*spore+vec3(.03,.13,.11);
 }
 if(sc==5){
  float k=PI/3.,a6=abs(mod(a+t*.12*(side>.5?-1.:1.),k)-k*.5);vec2 q=r*vec2(cos(a6),sin(a6));
  float arm=gb(q.y*34.)*step(q.x,.95),twig=0.;
  for(int i=1;i<=3;i++){vec2 e=q-vec2(float(i)*.24,0.);float along=dot(e,vec2(.5,.866)),perp=dot(e,vec2(-.866,.5));twig+=gb(perp*40.)*step(0.,along)*step(along,.3-.06*float(i));}
  vec3 c=vec3(.75,.93,1.)*(arm+twig+gb((r-.16)*30.))+vec3(.03,.1,.25)*(1.-r);
  return c*(.8+.2*sin(t*2.+r*10.));
 }
 if(sc==6){
  vec2 q=z*7.+.4*vec2(sin(t*.3),cos(t*.23)),i=floor(q),f=fract(q)-.5;float id=hash(i);
  vec2 off=.3*vec2(sin(t*.8+id*30.),cos(t*.6+id*17.));
  float glow=gb(length(f-off)*7.),blink=pow(max(0.,sin(t*(1.+2.*id)+id*50.)),5.);
  return vec3(.03,.13,.11)*(1.-r*.8)+vec3(.9,1.,.35)*glow*blink*2.2*(1.-r*r*.6);
 }
 if(sc==8){
  float flick=.7+.3*step(.1,h1(floor(t*18.)+side*5.)),spin=gb((fract(a/(2.*PI)-t*.2)-.5)*5.);
  return vec3(1.,.1,.6)*gb((r-.84)*16.)*flick*1.6+vec3(.1,.9,1.)*gb((r-.56)*18.)*(.4+1.2*spin)+vec3(1.,.9,.2)*gb((r-.28)*20.)*(.6+.4*sin(t*3.))+vec3(.05,.01,.05);
 }
 if(sc==9){
  vec2 g=abs(fract(z*5.)-.5);float ln=gb(min(g.x,g.y)*14.),ping=gb((fract(r*1.5-t*.5)-.5)*8.);
  return vec3(.55,.2,1.)*ln*.5+vec3(.75,1.,.2)*ping*(ln+.15)*1.4+vec3(.04,.02,.1);
 }
 if(sc==10){
  float cr=crack(z*4.5+.3*vec2(noise(z*3.),noise(z*3.+9.))),glow=smoothstep(.14,0.,cr),heat=.45+.55*gb((fract(r*1.2-t*.2)-.5)*4.);
  return vec3(.2,.11,.06)*(.5+.5*noise(z*24.))+mix(vec3(1.,.25,.02),vec3(1.,.85,.35),glow*glow)*glow*heat*1.6+vec3(1.,.5,.1)*gb(r*3.)*.5;
 }
 if(sc==11){
  float tick=floor(t*14.),bolt=gb((fract(a/(2.*PI)*5.+.35*(2.*noise(vec2(r*5.,tick*3.7+side*9.))-1.))-.5)*9.);
  return vec3(.04,.05,.16)*(1.-r*.5)+vec3(.7,.82,1.)*bolt*(1.-r*.75)*(.6+.9*step(.4,h1(tick+side)))+vec3(1.)*gb(r*5.);
 }
 float rr=r*(1.+.08*(.5+.5*sin(t*2.2)));
 float canal=gb((fract(a/(2.*PI)*8.)-.5)*9.),rings=pow(.5+.5*sin(rr*22.-t*2.2),3.),frill=gb((rr-.92+.03*sin(a*18.+t*2.))*16.);
 return mix(vec3(.1,.8,1.),vec3(1.,.15,.7),r)*(.12+.5*rings+.5*canal*(1.-r)+1.1*frill);
}

vec3 shade(int id){
 if(id>=12){
  float t2=tm*.4,side=sideId;
  return skin2(id-12,d*.733,sat(dep/12.),P,t2)*wood+orb2(id-12,Q,r,a*TAU,side,t2)*crown*(1.-wood)*sm(1.08,.9,r);
 }
 float sweep=pulse(tm*.5-d*1.53,.095),crest=bell((u-.6*sn(d+tm*.077))*6.);
 float wire=cyc(u*1.85+1.13*n+.43*f+.12*sn(3.*d-tm*.24));
 float wear=.7+.28*f+.12*noise(P*.62);
 float grow=.5-.5*cs(tm/32.);
 vec3 b=vec3(0),c=vec3(0);
 if(id==0){
  float coldFront=sm(-.23,.06,1.55*grow-d+.22*n);
  b=iron(wire*2.)*wear*vec3(.46,.63,.89)+cold*(edge*.42+bell(wire*17.)*(.24+1.27*sweep))*(.45+.89*coldFront);
  float q=r-.23-.087*sn(3.*a+tm*.17)-.074*bass;
  float v=cyc(11.*a+2.2*r+.64*n-.18*tm+.27*sn(r+tm*.086));
  float fangs=sm(.42,.28,abs(cyc(25.*a+q*2.+tm*.072))-q*6.)*sm(.028,.002,q);
  c=iron(v*2.)*(.31+.71*peak(15.*r-.57*tm+v))*(.57+1.15*sweep)*sm(.0,.074,q);
  c+=red*bell(q*22.)+ice*(fangs+bell(q*103.)*.64);
 }else if(id==1){
  b=red*(.084+.4*edge+bell(wire*16.)*.37)*(.72+.52*mid)+amber*sweep*bell(u*4.);
  c=eye(Q,tm);
  float track=cyc(d*5.07-.264);
  b+=eye(vec2(track*10.4,u*.86),tm+floor(d*5.07+.236))*.76;
 }else if(id==2){
  float z=cells(P/43.+vec2(.49*sn(d*5.-tm*.07),n+.25*sn(tm*.1+r*3.)));
  float path=bell(z*11.),flood=sm(.08,.84,grow+.49*n-.29*d+.22*bass);
  vec3 infection=uv*(.12+.54*path+.41*f)+mint*bell((z-.22-.1*sn(.23*tm+n))*24.)+rose*bell(z*18.)*(.16+1.74*sweep);
  b=infection*(.29+flood+.26*hi)+cold*edge*.35;
  c=b*(.37+peak(r-.05*tm))+.48*mint*bell((r-.36-.22*sn(tm*.07+n))*21.);
 }else if(id==3){
  float phase=tm*.186-4.25*d+.084*sn(d*2.+drift);
  for(int j=0;j<2;j++){
   float turn=phase+float(j)*.5;
   float x=.52*sn(turn),z=cs(turn),q=(u-x)/(.405+.07*bass);
   float scales=pulse((d*62.-tm*2.7)+.34*cs(q*3.),.16);
   vec3 skin=(j==0?mint:amber)*(.21+.41*tube(q)+scales*.42)+ice*(.54*bell((q-.43)*9.)+.37*bell((abs(q)-.88)*19.));
   b+=skin*sm(1.,.87,abs(q))*sm(-.65,.13,z);
  }
  b+=amber*edge*.34+ice*.44*crest*sweep;
  c=mix(mint,amber,.5+.5*cs(a*2.+drift))*pulse(r*4.+.37*sn(a*9.+tm*.084)-tm*.17,.105);
 }else if(id==4){
  float v=abs(u-.12*sn(tm*.25+4.*d));
  b=uv*(bell((v-.69)*11.)+.33*edge)+ice*(.46*edge+pulse(21.*d-.48*v+tm*.5,.067)*v*v);
  vec2 z=Q-.22*vec2(sn(tm*.071),cs(tm*.043));
  float depth=1./max(.036,length(z)),ang=atan(z.y,z.x+.0001)/TAU;
  float face=cyc(6.*ang-.41*tm+.18*depth+.37*sn(drift));
  float slab=2.*depth/cs(face/6.)+tm*(.75)+.33*mid;
  float gleam=bell((abs(face)-.46)*14.);
  c=(mix(electric,uv,.5+.5*sn(ang*3.+tm*.076))*(.16+gleam+.57*pulse(slab,.18))+ice*pulse(slab,.052)*(.43+.74*peak(ang*3.+drift)))*sm(14.,2.,depth);
 }else if(id==5){
  vec2 h=vec2(abs(Q.x),Q.y);
  float seal=min(abs(r-.49),min(abs(r-.739),abs(r-.836)));
  seal=min(seal,line(h,vec2(0,.576),vec2(.488,-.276)));
  seal=min(seal,line(h,vec2(0,-.276),vec2(.488,-.276)));
  seal=min(seal,line(h,vec2(0,-.595),vec2(.27,-.246)));
  seal=min(seal,min(abs(length(h-vec2(0,.04))-.134),max(h.x,abs(h.y)-.54)));
  float glyph=bell((r-.784)*35.)*sm(.29,.19,abs(cyc(a*42.+.44*sn(a*11.+drift)+tm*.076)));
  float sweep2=peak(2.*a+tm*.137);
  c=(red*bell(seal*22.)+amber*(1.23*bell(seal*65.)+glyph)+ice*bell(seal*135.)*sweep2)*wear;
  float arc=abs(cyc(d*17.))*2.;
  b=red*(edge+.27)+amber*bell((abs(u)-.6*arc)*13.)*(.44+1.31*sweep)+cold*.55*bell(u*18.);
 }else if(id==6){
  float note=sm(.02,.94,fract(tm));
  float slide=mix(hash(vec2(floor(tm)-1.,11.)),hash(vec2(floor(tm),11.)),note);
  float q=u-.51*sn(d*7.-tm*.5+slide*.36);
  b=acid*(bell(q*6.)+.53*edge+kick*bell((abs(q)-.31)*15.))+mint*.31*crest;
  float wave=Q.x*2.24-.35*tm+.39*slide;
  float y=Q.y-(.24+.29*slide+.16*bass)*sn(wave)-.08*sn(3.*wave+drift);
  c=acid*(bell(y*13.)+.47*bell((r-.76)*37.))+ice*bell(y*48.)+mint*.46*pulse(y*3.7,.104)*bell(y*4.);
  c+=acid*sm(.31,.24,abs(cyc(32.*a+tm*.25)))*sm(.69,.72,r)*sm(.88+.055*mid,.81,r);
 }else if(id==7){
  float k=cyc(d*11.4),piston=k+.17-.31*(.5+.5*cs(tm*.49-d+.035*bass));
  float q=abs(u)-.706-.057*sn(9.*d-tm*.15);
  b=iron(u/.32)*sm(.56,.19,abs(u))*.74+red*(.33+.65*kick)*bell((abs(u)-.36)*11.);
  b=mix(b,iron(q/.21)*(.45+.72*peak(64.*d-u*.5)),sm(.24,.19,abs(q)));
  b+=amber*bell(piston*33.)+.7*cold*bell((abs(k)-.448)*71.);
  float ang=a+tm*.065+.07*sn(drift);
  float teeth=sm(.31,.25,abs(cyc(ang*27.)));
  float gear=r-.65-.046*teeth;
  c=iron(gear*12.)*sm(.104,.093,abs(gear))*wear;
  c+=amber*bell((r-.54)*62.)+.5*steel*bell((abs(cyc(6.*ang+.32*r))-.05)*15.)*sm(.66,.42,r);
  c+=red*(.37+kick)*bell((r-.34)*15.)+ice*bell((r-.178)*49.);
 }else if(id==8){
  float charge=pulse((beat-d*1.87)/8.,.045)+.45*pulse((beat-d*1.87-1.25)/8.,.024);
  float stroke=u-.81*(n-.5)-.69*(f-.5);
  b=cold*(.088*edge+(.44*edge+1.23*bell(stroke*13.)+.41*bell(stroke*4.))*charge);
  c=ice*charge*pulse(5.*a+r+.81*n+.34*f,.057)*sm(.12,.45,r);
 }else if(id==9){
  b=iron(wire*2.)*.52+red*(bell((abs(wire)-.44)*17.)+.42*edge+.65*crest)*(1.+kick);
  float ang=a+.036*sn(tm*.29)+.23*r;
  float q=r-.268-.145*sn(tm*.083)-.064*bass+.035*cs(9.*ang);
  c=iron(cyc(9.*ang)*2.)*sm(.002,.032,q)*(.38+.23*cs(26.*r)+.52*peak(2.*a+tm*.13));
  c+=red*(bell(q*19.)*1.7+bell((r-.61)*67.))+.93*amber*bell(q*87.);
  c+=red*pulse(32.*a+tm*.49,.28)*bell((r-.756)*45.);
 }else if(id==10){
  vec3 skin=rose*(.27+.33*tube(u)+.49*sweep)+uv*.47*edge;
  float socket=length(vec2((abs(u+.22*sn(3.*d-.23*tm))-.39)*4.8,cyc(d*37.-tm*.48)*2.49));
  b=skin*sm(.38,.77,socket)+ice*bell((socket-.67)*6.)*.85;
  float curl=cyc(7.*a+2.9*r+.35*sn(tm*.084+2.*r)+.18*sn(3.*a+drift));
  float width=.42*sm(.98,.34,r)+.031;
  float suck=length(vec2((abs(curl/width)-.46)*3.2,cyc(r*8.-tm*.34)*2.74));
  c=(skin+ice*bell((suck-.66)*8.)*.77)*sm(width,width*.83,abs(curl))*sm(.13,.18,r)+mint*bell((r-.16)*63.);
 }else{
  float k=cells(P/29.+vec2(.81*sn(.29*tm+n),.53*cs(.22*tm+f)));
  b=amber*(.58*bell(k*14.)+.26*edge)+red*.39*bell(wire*11.)+ice*.72*bell((k-.18)*23.)*sweep;
  c=b*(.17+sm(.063,.18,abs(cyc(r*1.67+.13*tm+.12*n))))+amber*bell((r-.71-.092*sn(5.*a+tm*.167))*48.);
 }
 return b*wood+c*crown*(1.-wood)*sm(1.18,.71,r);
}
// Background layer. Drawn only outside the tree mask, with its own clock, colour and level.
vec3 turnHue(vec3 c,float h){vec3 k=vec3(.577350269);return c*cs(h)+cross(k,c)*sn(h)+k*dot(k,c)*(1.-cs(h));}
float fbm(vec2 p){float v=0.,w=.5;for(int i=0;i<4;i++){v+=w*noise(p);p=p*2.03+17.;w*=.5;}return v;}
// Storm: tgA…tgD hold eight strike points in output pixels, six branch tips and the tops of the two crowns.
vec2 strikeAt(int i){vec4 q=i<2?tgA:i<4?tgB:i<6?tgC:tgD;return (i&1)==0?q.xy:q.zw;}
// Storm background. A bolt is a jagged channel from above the frame to a branch tip or a crown.
// jag: straight segments between random heights, so the channel has corners instead of waves.
float jag(float x,float s){float i=floor(x);return mix(h1(i+s),h1(i+1.+s),x-i)-.5;}
float wig(float v,float s){return jag(v*5.,s)*190.+jag(v*13.,s+3.)*80.+jag(v*31.,s+7.)*30.+jag(v*74.,s+11.)*11.;}
// Sideways shift of a channel at v, 0..1 along it: zero where it leaves its origin, and at the far end when that end is pinned.
float sway(float v,float s,float amp,float pin){return wig(v,s)*amp*smoothstep(0.,.1,v)*mix(1.,smoothstep(1.,.82,v),pin);}
// Distance in pixels from p to the channel a→b. The slope term keeps its width even where it runs steeply sideways.
float channel(vec2 p,vec2 a,vec2 b,float s,float amp,float pin,out float v){
 vec2 ab=b-a;float L=length(ab);vec2 n=ab/L;float raw=dot(p-a,n)/L;v=clamp(raw,0.,1.);
 float o0=sway(v,s,amp,pin),slope=(sway(v+.004,s,amp,pin)-o0)/(.004*L);
 return abs(dot(p-a,vec2(-n.y,n.x))-o0)/sqrt(1.+slope*slope)+(raw<0.||raw>1.?1e3:0.);
}
// Thin white core, a tight glow and a wide violet haze.
vec3 arc(float dd,float k){return (vec3(.92,.94,1.)*exp(-dd*.6)+vec3(.6,.68,1.)*exp(-dd*.13)*.4+vec3(.42,.45,1.)*exp(-dd*.028)*.16)*k;}
// A strike has three parts: a dim leader creeps down and forks (0.1 s), the return stroke lights the whole channel, then it re-strikes twice and dies.
// lit: how much light this pixel of the tree gets, strongest at the strike point.
vec3 bolts(vec2 p,out float lit){
 vec3 c=vec3(0.);lit=0.;float t=backA.z+(int(backA.x+.5)==11?0.:clk.y);
 for(int k=0;k<3;k++){
  float fk=float(k),rate=.42+.13*fk,tt=t*rate+fk*.37,slot=floor(tt),seed=slot*7.3+fk*13.;
  float tau=(fract(tt)-.35*h1(seed+2.))/rate;
  if(tau<0.||tau>.9||h1(seed+5.)<.18)continue;
  vec2 T=strikeAt(int(h1(seed+1.)*7.99)),S=vec2(T.x+(h1(seed+4.)-.5)*760.,-60.),ab=T-S;float L=length(ab),amp=clamp(L/850.,.4,1.);vec2 n=ab/L,m=vec2(-n.y,n.x);
  float head=clamp(tau/.1,0.,1.),tr=tau-.1,r1=.07+.06*h1(seed+6.),r2=.19+.09*h1(seed+8.);
  float flick=.8+.2*step(.35,h1(floor(t*60.)+fk));
  float stroke=step(0.,tr)*(exp(-tr*11.)+.7*step(r1,tr)*exp(-(tr-r1)*17.)+.5*step(r2,tr)*exp(-(tr-r2)*19.))*flick;
  float fork=step(0.,tr)*exp(-tr*13.)*.9*flick+step(tr,0.)*.3;
  float v,dd=channel(p,S,T,seed,amp,1.,v);
  c+=arc(dd,(step(tr,0.)*.24+stroke*1.5)*step(v,head)*(.8+.3*jag(v*9.,seed+20.)));
  // The leader's glowing tip, while it is still on its way down.
  vec2 tip=S+ab*head+m*sway(head,seed,amp,1.);
  c+=vec3(.75,.8,1.)*exp(-length(p-tip)*.07)*step(tr,0.)*.9;
  for(int j=0;j<3;j++){
   float fj=float(j),uj=.18+.2*fj+.12*h1(seed+30.+fj),side=h1(seed+40.+fj)<.5?-1.:1.,ang=side*(.4+.55*h1(seed+50.+fj));
   vec2 A=S+ab*uj+m*sway(uj,seed,amp,1.),dir=vec2(n.x*cos(ang)-n.y*sin(ang),n.x*sin(ang)+n.y*cos(ang));
   float Lb=max(150.,L*(.22+.25*h1(seed+60.+fj))),w,db=channel(p,A,A+dir*Lb,seed+70.+fj*9.,.42*amp,0.,w);
   c+=arc(db*1.25,fork*(1.-w*.8)*step(w,clamp((head-uj)*L/Lb,0.,1.)));
  }
  float near=exp(-length(p-T)/230.),ring=gb((length(p-T)-tr*2200.)/70.)*step(0.,tr)*exp(-tr*7.);
  c+=vec3(.7,.78,1.)*exp(-length(p-T)*.022)*stroke*1.3;
  // Clouds above the strike light up from inside.
  c+=vec3(.2,.24,.5)*stroke*fbm(p/vec2(380.,150.)+seed)*smoothstep(520.,0.,p.y)*exp(-pow((p.x-S.x)/640.,2.))*1.6+vec3(.03,.04,.09)*stroke;
  lit+=stroke*(.28+1.7*near)+ring*.9;
 }
 return c;
}
vec3 stormSky;
// fly: how far each background has flown towards the viewer (x the current one, y the one being left) and whether its “Flight” is on (z, w).
vec3 backdrop(vec2 p,int id){
 // clk: what to add to the clocks for the scene (x) and the background (y) that are being left. The page restarts the clocks from small numbers at a change, so they stay fine after hours; the outgoing picture keeps its own.
 bool cur=id==int(backA.x+.5);float t=backA.z+(cur?0.:clk.y),re=backB.y,bt=clockData.y;float F=cur?fly.x:fly.y,on=cur?fly.z:fly.w;
 if(id==11){
  // The bolts are drawn once in main() because the tree needs their light too. Scale and rotation do not apply: a bolt has to land on the tree.
  vec3 s=stormSky*(1.+re*audio.x)+vec3(.02,.028,.07)*fbm(p/vec2(420.,190.)+vec2(t*.03,0.))*sm(900.,0.,p.y);
  return turnHue(mix(s,s*backC.rgb*1.6,backB.w*.6),backA.w);
 }
 vec2 z0=(p-vec2(960.,540.))/(540.*backB.x);
 // backD.x: the angle in turns, the fixed one plus the spin so far.
 float ro=backD.x;z0=vec2(z0.x*cs(ro)+z0.y*sn(ro),z0.y*cs(ro)-z0.x*sn(ro));
 float lo=2.*re*audio.x,md=2.*re*audio.y,tp=2.*re*audio.z,hit=re*exp(-5.*fract(bt));
#ifdef OPTICAL
 // The optical backgrounds bring colours of their own; “Colour from the tree scene” tints them, as it does the storm.
 if(id>11){
  vec3 s=psyField(z0*vec2(1.,-1.),id-12,t,F,clamp(re*audio.xyz,0.,1.),2./(resolution.y*backB.x));
  return turnHue(mix(s,s*backC.rgb*1.6,backB.w*.6),backA.w)*max(.3,1.+re*(1.4*audio.x-.2)+.5*hit);
 }
#endif
 // Beat-switched cells come on over a few frames instead of in one.
 float b1=fract(bt),b2=fract(bt*2.),soft1=sm(0.,.1,b1)*exp(-4.*b1),soft2=sm(0.,.16,b2)*exp(-4.*b2);
 // Flat patterns fly by endless zoom: two copies an octave apart. The far one opens out of the centre as a soft-edged disc that grows past the frame, then becomes the near one.
 bool plane=id==4||id==5||id==6||id==7||id==9;
 int layers=plane&&on>.5?2:1;float ph=fract(F*.15);
 vec3 A=vec3(0.),B=vec3(0.);float v=0.,w=0.;
 for(int k=0;k<layers;k++){
  float wk=1.,v1=0.,w1=0.;vec2 z=z0;
  if(layers==2){
   float zoom=exp2(-(ph+float(k)))*1.5,gate=sm(.8,-.2,length(p-vec2(960.,540.))/540.-(ph*3.4-.9));wk=k==0?gate:1.-gate;
   // Aurora curtains only spread sideways as they come closer.
   z=id==9?vec2(z0.x*zoom,z0.y):z0*zoom;
  }
  float l=length(z);
  if(id==1){
   // Floor and ceiling grid flying forward, with a bright row running through it.
   A=vec3(.49,.052,1);B=rose;
   float y=abs(z.y)+.02,dz=.6/y,soft=14./(1.+.5*dz),far=sm(.02,.3,y);
   float lx=bell(cyc((z.x+.35*sn(t*.021))*dz*1.5)*soft),ly=bell(cyc(dz*1.2+F*.8)*soft),run=pulse(dz*.12+F*.22,.08);
   v1=(max(lx,ly)*(1.1+1.7*run)+.1)*far*(.7+.7*hit);w1=bell(z.y*12.)*(.6+lo)+max(lx,ly)*run*far*.7;
  }else if(id==2){
   // Square tunnel: frames rush past, a pulse travels down it on the beat.
   A=electric;B=ice;
   vec2 q=z;
   float m=max(abs(q.x),abs(q.y))+.01,dz=.5/m,soft=18./(1.+.45*dz),far=sm(.03,.25,m);
   float s=abs(q.x)>abs(q.y)?q.y/m:q.x/m;
   float frames=bell(cyc(dz*1.1+F*.9)*soft),rails=bell(cyc(s*2.)*18.),run=pulse(dz*.1-bt*.25,.07);
   v1=(max(frames,rails)*(1.+1.8*run)+.06)*far*(.7+.7*hit);w1=frames*run*far+bell(m*14.)*lo;
  }else if(id==3){
   // Wire terrain: the grid is bent by a moving height map, bass lifts the ridges.
   A=vec3(.02,.6,.55);B=amber;
   float yy=z.y+.2,dz=.6/(abs(yy)+.03),hgt=noise(vec2(z.x*dz*.7,dz*.7+F*.5));
   float y=max(.02,abs(yy)+(hgt-.5)*.22*(1.+1.5*lo));dz=.6/y;
   float soft=14./(1.+.5*dz),far=sm(.02,.3,abs(yy));
   float lx=bell(cyc(z.x*dz*1.5)*soft),ly=bell(cyc(dz*1.2+F*.75)*soft);
   v1=(max(lx,ly)*(.5+1.9*hgt)+.05)*far*(.7+.6*hit);w1=bell(yy*10.)*(.5+md)+ly*sq(hgt)*1.4*far;
  }else if(id==4){
   // Honeycomb: a wave lights the cells from the centre, random cells flash on every beat.
   A=amber;B=acid;
   vec2 q=z*7.*(1.+.08*sn(t*.02))+vec2(t*.09,0.)*(1.-on),s=vec2(1.,1.7320508);
   vec2 g1=mod(q,s)-s*.5,g2=mod(q-s*.5,s)-s*.5,g=dot(g1,g1)<dot(g2,g2)?g1:g2,cell=q-g;
   float e=.5-max(abs(g.x),dot(abs(g),s*.5));
   float wave=pulse(length(cell-vec2(t*.09,0.)*(1.-on))*.11-t*.25+hash(cell)*.12,.13);
   float flash=step(.82,hash(cell+floor(bt)*.37))*soft1;
   v1=bell(e*26.)*(.45+1.6*wave)+.4*wave*sm(0.,.3,e);w1=flash*sm(.02,.2,e)*(.5+re)+bell(e*60.)*wave;
  }else if(id==5){
   // Laser lattice: two line families swing against each other, a scanner sweeps across.
   A=rose;B=ice;
   float th=.12+.07*sn(t*.017);
   float l1=bell(cyc(dot(z,vec2(cs(th),sn(th)))*3.-t*.35)*16.),l2=bell(cyc(dot(z,vec2(cs(.5-th),sn(.5-th)))*3.-t*.35)*16.);
   float scan=pulse(z.x*.25-t*.11,.05);
   v1=(max(l1,l2)*(.7+1.6*scan)+.04)*(.7+.7*hit);w1=l1*l2*2.*(1.+tp)+scan*.25;
  }else if(id==6){
   // Step matrix: square cells switch on eighth notes, a diagonal stripe runs through.
   A=mint;B=ice;
   vec2 q=z*8.,cell=floor(q),g=fract(q)-.5;float m=max(abs(g.x),abs(g.y)),step8=floor(bt*2.);
   float box=sm(.46,.38,m),h=hash(cell+step8*.37);
   v1=bell((m-.46)*30.)*.5+box*(step(.72,h)*soft2*1.3*(.4+re)+.55*pulse((cell.x+cell.y)*.06-t*.18,.1));
   w1=box*step(.92,h)*soft2*(1.+tp);
  }else if(id==7){
   // Dot matrix: dot size follows a wave that rolls out from the centre.
   A=electric;B=rose;
   vec2 q=z*14.,c=(floor(q)+.5)/14.,g=fract(q)-.5;
   float wave=.5+.5*sn(length(c)*1.2-t*.3+.15*sn(c.x*.8+t*.07)),size=(.08+.34*wave)*(1.+.4*lo);
   float dot_=sm(size,size*.7,length(g));
   v1=dot_*(.25+1.3*wave)*(.7+.6*hit);w1=dot_*sq(sq(wave))*.8*(1.+tp);
  }else if(id==8){
   // Warp stars: streaks fly out from the centre and stretch as they speed up.
   A=cold;B=amber;
   float an=atan(z.y,z.x+.0001)/TAU;
   for(int j=0;j<2;j++){
    float count=j==0?90.:53.,h=hash(vec2(floor(an*count),float(j)+1.));
    float s=fract(h*7.+F*.12*(.4+h)),rad=s*s*2.6;
    float streak=bell((l-rad)/(.02+.25*s*s))*bell(cyc(an*count)*3.)*s;
    v1+=streak*1.7*(1.+2.*tp+.6*hit);w1+=streak*step(.8,h);
   }
  }else if(id==9){
   // Aurora curtains.
   A=mint;B=vec3(.49,.052,1);
   float x=z.x*1.3+.25*fbm(vec2(z.x*1.5,t*.18)),curtain=fbm(vec2(x*3.+t*.1,z.y*.35-t*.06));
   float env=bell((z.y+.25-.5*(curtain-.5))*1.6),rays=noise(vec2(x*26.,t*.6));
   v1=env*(.35+.65*rays)*sq(curtain)*4.4*(1.+md+.5*hit);w1=env*bell((curtain-.6)*9.)*.5*(1.+tp);
  }else{
   // Rays turning around the centre; with “Flight” light streams outward along them.
   A=amber;B=red;
   float ang=t*.012;vec2 dir=vec2(z.x*cs(ang)-z.y*sn(ang),z.x*sn(ang)+z.y*cs(ang))/max(l,.0001);
   float q=noise(dir*6.+t*.2)*noise(dir*13.-t*.15+9.),flow=mix(1.,.45+1.3*noise(dir*4.+vec2(log(l+.04)*2.2-F*.3)),on);
   v1=(sq(q)*7.+.5*q)*flow*sm(2.6,.1,l)*(.7+1.2*lo+.5*hit);w1=sq(sq(noise(dir*21.+t*.3)))*2.*flow*sm(1.8,0.,l)*(.3+tp);
  }
  v+=v1*wk;w+=w1*wk;
 }
 return turnHue(mix(A,backC.rgb,backB.w)*v+mix(B,ice,backB.w*.5)*w,backA.w)*max(.3,1.+re*(1.4*audio.x-.2)+.5*hit);
}
// When the growth from the root reaches a point: steady at first, and slower over the last third, so the far tips come one after another.
float growKey(float s){return min(s<.7?s*1.315:.9205+(s-.7)*.382,1.035);}
// The impulse: a glow that falls away, and a wave that runs from the root to the farthest tips and is still bright there. The wave is a band of wood of one width, narrower on a small tree.
float impulse(float s){
 float size=(clk.z>0.?clk.z:2193.)/1100.,band=10.*size*clamp(2./size,1.,2.5);
 return drop*(.26+edge*.44)+1.17*sm(0.,.1,drop)*(.45+.55*drop)*bell((s-(1.-drop)/.95)*band);
}
// The outline of the mask, about four pixels wide on the wood and on every circle. Wood so thin and soft that it hardly shows on the white mask has none.
float outline(vec2 uv){
 vec2 px=1./vec2(1920.,1080.),lo=px*.5,hi=1.-lo,k=vec2(1.,2./3.);
 vec4 near=vec4(texture(atlas,clamp(uv+vec2(px.x*2.,0.),lo,hi)*k).r,texture(atlas,clamp(uv-vec2(px.x*2.,0.),lo,hi)*k).r,texture(atlas,clamp(uv+vec2(0.,px.y*2.),lo,hi)*k).r,texture(atlas,clamp(uv-vec2(0.,px.y*2.),lo,hi)*k).r);
 float least=min(min(near.x,near.y),min(near.z,near.w)),most=max(max(near.x,near.y),max(near.z,near.w));
 // The edge runs between the neighbours: some are on the wood, some are not.
 float away=least<.25&&most>=.25?0.:9.;
 for(int i=0;i<6;i++){
  vec4 z=i==0?zoneA:i==1?zoneB:i==2?zoneC:i==3?zoneD:i==4?zoneE:zoneF;if(z.z<1.)continue;
  vec2 q=(uv*vec2(1920.,1080.)-z.xy)/z.zw;float rr=max(length(q),.001);
  away=min(away,abs(rr-1.0775)*rr/max(length(q/z.zw),.0001));
 }
 return 1.-sm(1.4,2.6,away);
}
void main(){
 vec2 uv0=vec2(gl_FragCoord.x/resolution.x,1.-gl_FragCoord.y/resolution.y);
 if(show.z>1.5){frag=vec4(vec3(outline(uv0)*show.w),1);return;}
 vec4 mask=texture(atlas,vec2(uv0.x,uv0.y*2./3.));wood=mask.r;
 // Up to six circles, zoneA…zoneF, unused when z is 0. All are plain ovals placed in the console; the mask holds only the wood. The zone radius is 0.9 of the circle, so every scene fades out the same way.
 vec2 px0=uv0*vec2(1920.,1080.);crown=0.;
 int orbId=0;vec4 orbZone=vec4(-9999.,-9999.,1.,1.);float orbEdge=1e5;
 for(int i=0;i<6;i++){
  vec4 z=i==0?zoneA:i==1?zoneB:i==2?zoneC:i==3?zoneD:i==4?zoneE:zoneF;if(z.z<1.)continue;
  float rr=length((px0-z.xy)/z.zw),m=sm(1.115,1.04,rr);orbEdge=min(orbEdge,(rr-1.115)*min(z.z,z.w));
  if(m>crown){crown=m;orbId=i;orbZone=z;}
 }
 fringe=show.z>.5?texture(atlas,vec2(max(.50027,.5+uv0.x*.5),max(.66698,(2.+uv0.y)/3.))).r:0.;
 float coverage=max(max(wood,crown),fringe);
 // Edge vignette over the whole output: backC.w is the fade width as a share of the frame height. The white test stays full.
 vec2 rim=min(uv0,1.-uv0)*vec2(16./9.,1.);
 float vig=backC.w>.001&&show.z<.5?sm(0.,backC.w,rim.x)*sm(0.,backC.w,rim.y):1.;
 vec3 bg=vec3(0.);
 float lit=max(wood,crown);
 // Storm share: 1 while “Storm” is the background, fading with the background change.
 int bk=int(backA.x+.5),bp=int(backD.z+.5);
 float stormK=bk==11?1.:0.,strike=0.;
 if(backD.w>.001&&bp>0)stormK=mix(stormK,bp==11?1.:0.,backD.w);
 stormSky=vec3(0.);
 if(stormK>.001&&show.z<.5&&show.w>.001)stormSky=bolts(uv0*vec2(1920.,1080.),strike);
 strike*=stormK*sat(backA.y*1.5);
 // Strobe: audio.w is what flashes, as bits (1 wood, 2 background, 4 circles), fx.y the flash, fx.z its colour (0 picture, 1 white, 2 scene colour), fx.w the level between flashes.
 int strobe=show.z<.5?int(audio.w+.5):0;float gate=mix(fx.w,1.,fx.y);vec3 flashC=fx.z>1.5?backC.rgb:vec3(1.);
 if(backA.x>.5&&show.z<.5&&show.w>.001&&(clk.w>.5?wood>.002:wood<.998)){
  // clk.w: the background lights the wood instead of what is around it. Then there is no gap.
  bool inside=clk.w>.5;float ground=inside?wood:1.-wood;
  // The gap keeps a dark margin around the tree: a 12-tap dilation of the trunk and crown masks.
  float near=0.;
  if(backB.z>.5&&!inside)for(int i=0;i<12;i++){
   float turn=float(i)/12.;
   vec2 q=clamp(uv0+backB.z*((i&1)==0?1.:.5)*vec2(cs(turn),sn(turn))/vec2(1920.,1080.),0.,1.);
   vec4 m=texture(atlas,vec2(q.x,q.y*2./3.));near+=m.r/12.;
  }
  if(backB.z>.5&&!inside)near=max(near,backD.y*sat(1.-orbEdge/backB.z));
  // backD.z is the background being left, backD.w its remaining share while a change fades.
  vec2 px=uv0*vec2(1920.,1080.);vec3 scene2=backdrop(px,int(backA.x+.5));
  if(backD.w>.001&&backD.z>.5)scene2=mix(scene2,backdrop(px,int(backD.z+.5)),backD.w);
  // mask.g: the “Cutout” zones of the mask, where the background is not drawn.
  bg=max(scene2,vec3(0.))*ground*(1.-mask.g)*(1.-sm(0.,.4,near))*backA.y;
  // A filled flash of the background stops at the circles, so they flash only when “Circles” is chosen.
  if((strobe&2)!=0){if(fx.z>.5)bg=mix(bg,flashC*ground*(inside?1.:1.-crown)*(1.-mask.g),fx.y);bg*=gate;}
 }
 if(coverage<.002||show.w<.001){frag=vec4(min(bg,vec3(1.))*vig*show.w,1);return;}
 if(show.z>.5){frag=vec4(vec3(coverage*show.w),1);return;}
 P=uv0*vec2(1920,1080);
 vec4 zone=orbZone;sideId=float(orbId);
 Q=(P-zone.xy)/zone.zw;r=length(Q);a=atan(Q.y,Q.x+.00001)/TAU;
 // The tree map is kept at half resolution. Its four nearest cells are read one by one and blended here: the distance along the tree is packed into two bytes, and the sampler's own blending of packed bytes left dotted seams along the branches. The side coordinate is blended the same way instead of in 2 x 2 blocks.
 {
  vec2 hp=P*.5-.5,fr=fract(hp);ivec2 i0=ivec2(floor(hp));
  float dsum=0.,depsum=0.,usum=0.;
  for(int k=0;k<4;k++){
   ivec2 c=clamp(i0+ivec2(k&1,k>>1),ivec2(0),ivec2(959,539));
   float wgt=((k&1)==1?fr.x:1.-fr.x)*((k>>1)==1?fr.y:1.-fr.y);
   vec3 t=texelFetch(atlas,ivec2(c.x,1080+c.y),0).rgb;
   dsum+=wgt*(t.r*256.+t.g);depsum+=wgt*t.b;usum+=wgt*texelFetch(atlas,c*2,0).b;
  }
  dep=depsum*85.;d=dsum*(255./17600.);u=usum*2.-1.;
 }
 n=noise(P/63.);f=noise(P/22.+.32*n);
 edge=bell(dep*.301);
 // The way from the root as a share of the longest connected path: 1 at the farthest tip, whatever the size of the tree. Loose wood and circles beyond it light together with the tips.
 float reach=clk.z>0.?clk.z:2193.,along=min(d*1100./reach,1.);
 tm=clockData.x;beat=clockData.y;drift=clockData.z;drop=clockData.w;
 bass=audio.x;mid=audio.y;hi=audio.z;kick=sat(.81*bass+.76*exp(-5.*fract(beat)));
 vec3 col=shade(int(show.x+.5));
 float cov=max(wood,crown*(1.-wood)*sm(1.18,.71,r));
 if(show.y>.001){
  // Entrance of the new scene over the old one. fx.x: 0 crossfade, 1 fill from the ground up, 2 growth from the root, 3 flash.
  tm=clockData.x+clk.x;vec3 old=shade(int(knobs.w+.5));tm=clockData.x;float pr=1.-show.y;int em=int(fx.x+.5);
  if(em==0)col=mix(col,old,show.y);
  else if(em==3)col=mix(vec3(1.15,1.1,1.)*cov,col,sm(0.,.75,pr))*(1.+2.5*exp(-pr*7.));
  else{
   // key: when a pixel switches on, 0 first, about 1 last. The crowns open from their centre once the trunk is lit.
   float key=em==1?(1.-uv0.y)*.95+.012*sin(P.x/46.+tm*2.):mix(.5+.42*sat(r),growKey(along),wood);
   float x=pr*1.12-key;
   col=mix(old,col,sm(0.,.02,x))+vec3(1.,.97,.85)*gb(x*46.)*(1.-sm(.97,1.,pr))*cov*.7;
  }
 }
 col+=ice*impulse(along)*max(wood,crown);
 vec3 axisC=vec3(.577350269);
 col=col*cs(knobs.y)+cross(axisC,col)*sn(knobs.y)+axisC*dot(axisC,col)*(1.-cs(knobs.y));
 col=max(col,vec3(0.))*(knobs.x*max(.2,1.+knobs.z*(1.1*kick+.76*mid+.6*hi-.25)));
 // A strike lights the tree, brightest near the point it hit.
 col=col*(1.+strike)+vec3(.62,.72,1.)*strike*cov*.2;
 // The strobe takes the wood (1) and the circles (4) separately: each pixel flashes by the share of it that belongs to a chosen part.
 if((strobe&5)!=0){
  float cr=crown*(1.-wood),part=sat((((strobe&1)!=0?wood:0.)+((strobe&4)!=0?cr:0.))/(wood+cr+.0001));
  vec3 fl=col;if(fx.z>.5)fl=mix(fl,flashC*cov,fx.y);col=mix(col,fl*gate,part);
 }
 // parts: the level of the wood (x) and of the circles (y), so either can be switched off while the background stays. The tree keeps its dark outline in the background.
 {float cr=crown*(1.-wood);col*=mix(parts.y,parts.x,wood/(wood+cr+.0001));}
 // The crown circles are soft shapes of their own, so the vignette leaves them alone.
 // Inside a circle the background is hidden only where the picture is bright, so no black disc is left around it. backD.y brings the disc back: 1 hides the background under the whole circle, as before.
 bg*=1.-crown*(1.-wood)*mix(sat(max(col.r,max(col.g,col.b))*2.5),1.,backD.y);
 // show.w is the master level. It comes last, after the light is cut at white, so that everything dims alike and the layers keep their balance.
 frag=vec4(min(col+bg,vec3(1.))*mix(vig,1.,crown)*show.w,1.);
}
