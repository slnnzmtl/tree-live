// The optical backgrounds, 12 to 17: Petal Vault, Nautilus, Spore Tide, Solar Fold, Quill, Twin Eclipse. This file goes before tree.glsl in a second build of it, with OPTICAL defined, that draws only while one of them is on the output or fading: the compiler rounds tree.glsl differently as soon as anything is added to it, and the other backgrounds have to stay as they are to the last bit.
// p is in half-heights from the centre, y upwards. t is the background's clock, flight how far it has flown, bands the bass, mids and highs from 0 to 1, px the size of an output pixel in the units of p.
const float psyTau=6.28318530718;
mat2 psyRot(float x){float c=cos(x),s=sin(x);return mat2(c,s,-s,c);}
float psySat(float a){return clamp(a,0.,1.);}
float psyMax(float a,float b,float k){float h=max(k-abs(a-b),0.);return max(a,b)+.25*h*h/k;}
float psyMin(float a,float b,float k){return -psyMax(-a,-b,k);}
float psyAngle(vec2 p){return atan(p.y,p.x+0.000001);}
float psyLine(float x,float radius,float aa){return 1.-smoothstep(radius-aa,radius+aa,abs(x));}
float psySaw(float v){return abs(fract(v)-.5)*2.;}
vec3 psyInk(float v,float shine){
 vec3 c=mix(vec3(.012,.003,.045),vec3(.22,.012,.68),smoothstep(.04,.23,v));
 c=mix(c,vec3(.95,.02,.40),smoothstep(.25,.44,v));
 c=mix(c,vec3(1.,.29,.115),smoothstep(.52,.68,v));
 return mix(c,vec3(1.,.93,.72),smoothstep(.76,.94,v)*shine);
}
// Hexagonal tile centre in a staggered lattice
vec2 psyHex(vec2 p){
 vec2 s=vec2(1.,1.73205081);
 vec2 a=mod(p,s)-s*.5,b=mod(p+s*.5,s)-s*.5;
 return dot(a,a)<dot(b,b)?a:b;
}
// A print with six pointed petals, ivory keylines and an inner star.
vec3 psyPrint(vec2 uv,float t,float footprint,float detail){
 vec2 q=psyHex(uv);float r=length(q),a=psyAngle(q);
 float v=cos(a*6.+1.2*sin(t*.48+r*6.));
 float l=r*(1.+.32*v+.065*cos(12.*a+t*.37));
 float aa=clamp(footprint*.72,.004,.09);
 float z=.5+.5*cos(l*21.-t*.67+.6*sin(t*.5));
 vec3 c=psyInk(z,.82);
 c*=.2+.8*smoothstep(.07,.12,l);
 c=mix(c,vec3(.018,.002,.06),psyLine(l-.385,.033,aa));
 c+=vec3(.33,.74,1.)*psyLine(l-.437,.012,aa)*detail;
 c+=vec3(1.,.65,.27)*psyLine(l-.138,.012,aa);
 c+=vec3(.8,.025,.39)*psyLine(r,.041,aa);
 c=mix(c,vec3(.042,.004,.072),smoothstep(.425,.5,r));
 c+=vec3(.91,.10,.34)*psyLine(r-.469,.013,aa);
 return mix(c,vec3(.42,.095,.34),smoothstep(.032,.175,footprint));
}
// A continuous room carved out of three intersecting galleries.
float psyRoom(vec3 x){
 vec3 p=abs(mod(x+2.4,4.8)-2.4);
 float k=.58;
 float a=psyMax(p.x,p.y,k),b=psyMax(p.z,p.y,k),c=psyMax(p.x,p.z,k);
 return 1.18-psyMin(a,psyMin(b,c,.6),.6);
}
vec3 psyGallery(vec2 p,float t,float f,vec3 bands,float px){
 vec3 ro=vec3(.29*sin(.49*t),.21*cos(t*.57),f*1.05);
 vec3 rd=normalize(vec3(p,1.14-.045*bands.x));
 rd.xy=psyRot(.16*sin(.34*t))*rd.xy;
 rd.xz=psyRot(.34*sin(.41*t+.65))*rd.xz;
 rd.yz=psyRot(.13*cos(.53*t))*rd.yz;
 float d=0.;
 for(int i=0;i<54;i++){
  float s=psyRoom(ro+d*rd);
  if(s<.0015+.0006*d||d>24.)break;
  d+=s;
 }
 vec3 pos=ro+rd*d;
 vec2 e=vec2(.004,0.);
 vec3 n=normalize(vec3(psyRoom(pos+e.xyy)-psyRoom(pos-e.xyy),psyRoom(pos+e.yxy)-psyRoom(pos-e.yxy),psyRoom(pos+e.yyx)-psyRoom(pos-e.yyx))+vec3(.000001));
 vec3 w=n*n;w*=w;w/=max(dot(w,vec3(1.)),.001);
 float fo=px*1.84*d/max(.25,abs(dot(rd,n)));
 vec3 q=pos*1.24;
 // The print from three sides, by how much the wall faces each. A side too faint to see is left out: most of the wall faces one.
 vec3 col=vec3(0.);
 if(w.x>.001)col+=psyPrint(q.zy,t,fo,1.)*w.x;
 if(w.y>.001)col+=psyPrint(q.xz,t,fo,1.)*w.y;
 if(w.z>.001)col+=psyPrint(q.xy,t,fo,1.)*w.z;
 float pool=pow(.5+.5*cos(pos.z*1.309-t*.48),5.);
 float fres=pow(1.-psySat(abs(dot(n,rd))),3.);
 col*=.48+.32*abs(dot(n,rd))+.34*pool+.15*bands.z;
 col+=vec3(.31,.034,.29)*fres+vec3(.24,.038,.05)*pool;
 float fog=smoothstep(3.,21.,d);
 return mix(col,vec3(.87,.20,.64),fog*.8)+vec3(1.,.78,.63)*smoothstep(13.,24.,d);
}
// A widening bell with a double helix of scalloped scales and gold edges.
vec3 psyNautilus(vec2 p,float t,float f,vec3 bands,float px){
 float r=max(.001,length(p)),a=psyAngle(p),lr=log(r);
 float u=a*10./psyTau+lr*1.17+.24*sin(3.*a+lr*2.+t*.5)+t*.12;
 float v=lr*3.2-f*1.16+.29*sin(5.*a+lr*3.-t*.67)+.09*bands.x;
 float h=fract(u)-.5;
 float y=v+1.72*h*h;
 float b=fract(y),ridge=sin(b*3.141593);
 float aa=clamp(px*4./r,.003,.17);
 float eye=length(vec2(h*1.95,(b-.5)*2.45));
 float flute=cos(psyAngle(vec2(h,b-.5))*12.+t*.74);
 float jewel=eye*(1.+.08*flute);
 vec3 c=mix(vec3(.025,.004,.09),vec3(.245,.031,.60),ridge*ridge);
 c=mix(c,vec3(.04,.83,.78),psyLine(jewel-.62,.12,aa*2.));
 c=mix(c,vec3(.005,.012,.05),1.-smoothstep(.38-aa,.38+aa,jewel));
 c+=vec3(.5,.88,.75)*psyLine(jewel-.235,.034,aa);
 c+=vec3(.92,.18,.42)*psyLine(jewel,.10,aa);
 c+=vec3(.88,.39,.055)*psyLine(b-.154,.035,aa);
 c+=vec3(.43,.14,.73)*psyLine(b-.87,.052,aa);
 c+=vec3(1.,.85,.34)*psyLine(psySaw(y+.5),.045,aa*1.6);
 c*=.48+.52*smoothstep(.0,.26,ridge);
 c*=.8+.24*cos(5.*a+lr*3.-t*.67)+.17*bands.z;
 return mix(vec3(.01,.003,.042),c,smoothstep(.023,.24,r)) + vec3(.05,.25,.27)*exp(-10.*r);
}
// Two moving shoals of lacquered seed pods. Each ray meets the nearer canopy.
vec3 psyShoal(vec2 p,float t,float f,vec3 bands,float px){
 vec3 rd=normalize(vec3(p,1.03));
 rd.xy=psyRot(.048*sin(t*.37))*rd.xy;
 float side=sign(rd.y);
 rd.y=abs(rd.y);
 vec3 ro=vec3(.36*sin(.51*t),.08*side*sin(t*.66),f*.94+side*.39);
 float d=0.,height=.75+.13*cos(t*.86)+.075*bands.x;
 vec3 q=vec3(0.);
 float cell=0.;
 // Traverse cells in depth order. Intersect each stretched sphere analytically.
 vec2 indexCell=floor((ro.xz+1.05)/2.1);
 vec2 travel=sign(rd.xz);
 vec2 stride=2.1/max(abs(rd.xz),vec2(.00001));
 vec2 nextEdge=(.5+travel*(indexCell-ro.xz/2.1))*stride;
 vec3 dir=rd*vec3(1.,1./height,1.);
 float A=dot(dir,dir);
 bool found=false;
 for(int i=0;i<16;i++){
  cell=sin(indexCell.x*2.6+indexCell.y*1.93+t*.62);
  vec3 oc=(ro-vec3(indexCell.x*2.1,1.54+.15*cell,indexCell.y*2.1))*vec3(1.,1./height,1.);
  float b=dot(oc,dir),det=b*b-A*(dot(oc,oc)-.9801);
  if(det>=0.&&b<0.){
   d=(-b-sqrt(det))/A;
   q=oc+dir*d;found=true;break;
  }
  if(min(nextEdge.x,nextEdge.y)>18.)break;
  if(nextEdge.x<nextEdge.y){indexCell.x+=travel.x;nextEdge.x+=stride.x;}
  else{indexCell.y+=travel.y;nextEdge.y+=stride.y;}
 }
 if(!found||d>18.)return vec3(.009,.001,.026);
 vec3 n=normalize(q*vec3(1.,1./height,1.));
 vec2 uv=psyRot(.40*cell+side*t*.19)*q.xz/(1.20-q.y);
 float facing=psySat(dot(-rd,n));
 float aa=clamp(px*d*4./(.3+facing),.008,.26);
 vec2 tile=psyHex(uv*6.);
 float a=psyAngle(tile);
 float s=length(tile)*(.90+.14*cos(6.*a+.49*t));
 float band=.5+.5*cos(27.*s+t*1.23+q.z*2.);
 vec3 col=mix(vec3(.11,.009,.42),vec3(1.,.072,.52),band);
 col+=vec3(.07,.55,1.)*psyLine(s-.26,.034,aa);
 col+=vec3(1.,.65,.23)*psyLine(s-.098,.023,aa);
 col*=.62+.38*cos(uv.y*21.+3.*cell+t);
 col=mix(col,vec3(.48,.07,.53),smoothstep(.024,.17,aa));
 float spec=pow(max(0.,dot(reflect(rd,n),normalize(vec3(-.4,-.75,-.6)))),38.);
 col=col*(.42+.57*facing)+vec3(.52,.21,.95)*pow(1.-facing,3.)+vec3(1.,.82,1.)*spec;
 return col*(1.-smoothstep(4.,18.,d))*(.9+.16*bands.z);
}
// A low flight over velvet folds. Use a height field, leaving a ribbon of negative space.
vec3 psyDunes(vec2 p,float t,float f,vec3 bands,float px){
 p=psyRot(.18*sin(t*.31))*p;
 vec3 rd=normalize(vec3(p,1.1)); float side=sign(rd.y);rd.y=abs(rd.y);
 vec3 ro=vec3(.55*sin(t*.37),0.,f*1.24+side*.52);
 float d=.4;
 vec3 q=ro;
 float sw=0.;
 for(int i=0;i<35;i++){
  q=ro+rd*d;
  sw=.43*sin(1.51*q.x+.82*q.z+side*t*.44)+.25*sin(q.z*1.35-1.6*q.x+t*.54)+.11*cos(2.*q.x-.5*t);
  float diff=1.18+sw-q.y-.08*bands.x;
  if(diff<.002+.001*d||d>18.)break;
  d+=.54*diff;
 }
 vec2 uv=q.xz*1.17;
 uv.x+=.43*sin(uv.y*.82+side*.4*t);
 vec2 tile=psyHex(uv);
 float a=psyAngle(tile);
 float r=length(tile)*(1.+.17*psySaw(a*12./psyTau+.5*t)*2.);
 float aa=min(.16,px*d*2.15);
 float k=.5+.5*sin(r*21.+.9*sin(t*.75+side*2.)+.9*sw);
 vec3 c=mix(vec3(.013,.001,.032),mix(vec3(.24,.013,.67),vec3(1.,.065,.27),.5+.5*sin(1.65*q.x+q.z-t*.7)),smoothstep(.2,.54,k));
 c+=vec3(.98,.59,.12)*psyLine(r-.253-.03*sin(t+sw),.052,aa);
 c+=vec3(.98,.17,.26)*psyLine(r-.15,.026,aa);
 c+=vec3(.66,.39,.10)*psyLine(r-.49,.018,aa);
 c*=1.-smoothstep(.465,.50,length(tile));
 c=mix(c,vec3(.55,.09,.25),smoothstep(.029,.139,aa));
 c*=.82-.53*sw+.18*bands.z;
 float light=pow(max(0.,dot(rd,normalize(vec3(.68*sin(.32*t),.19,1.)))),28.);
 return (c+light*vec3(1.15,.46,.26))*(1.-smoothstep(8.,17.,d)) + vec3(.42,.035,.088)*light;
}
// Counter-moving saw rings. Edge phase moves continuously rather than inverting frames.
vec3 psyQuill(vec2 p,float t,float f,vec3 bands,float px){
 float r=max(length(p),.0001),a=psyAngle(p);
 float z=log(r)*1.62-.39*f;
 float ph=sin(z*3.14159+t*.56);
 float angle=a+.104*sin(4.*a+.5*t)+.07*ph;
 float thorn=.17*sin(32.*angle+.91*t)+.067*sin(56.*angle-.6*t)+.038*cos(80.*angle+1.2*t);
 float v=z+thorn*(.71+.29*ph+.1*bands.y)+.09*sin(a*8.-t*.52)+.034*bands.x;
 float aa=clamp(px*4.3/r,.003,.22);
 float white=psyLine(fract(v)-.5,.172+.056*cos(4.*a+.6*t),aa);
 return vec3(.014+.972*white)*smoothstep(.014,.109,r);
}
// Paired logarithmic lenses, linked by a moving saddle.
vec3 psyEclipse(vec2 p,float t,float f,vec3 bands,float px){
 p=psyRot(.17*sin(t*.45))*p;
 float offset=.73+.105*cos(.6*t)+.028*bands.x;
 vec2 l=p-vec2(offset,0.),r=p+vec2(offset,0.);
 float dl=max(length(l),.0001),dr=max(length(r),.0001);
 float u=log(dl/dr),v=psyAngle(l)-psyAngle(r);
 float q=u*3.7+.54*sin(7.*v+.71*t+.57*sin(5.*u+t*.36))+.23*sin(13.*v-.72*t)+.54*f;
 float a=px*(1./dl+1./dr)*4.;
 float m=psyLine(fract(q)-.5,.205+.068*cos(5.*v+t*.44),clamp(a,.004,.23));
 float ink=psyLine(fract(q+.49)-.5,.041,clamp(a,.005,.15));
 vec3 col=vec3(.92,.94,.87)*m+vec3(.88,.99,.016)*ink;
 return (col+vec3(.013,.01,.016))*smoothstep(.03,.16,min(dl,dr));
}
vec3 psyField(vec2 p,int mode,float t,float flight,vec3 bands,float px){
 p*=1.-.023*bands.x;
 t+=bands.y*.085;
 if(mode==0)return psyGallery(p,t,flight,bands,px);
 if(mode==1)return psyNautilus(p,t,flight,bands,px);
 if(mode==2)return psyShoal(p,t,flight,bands,px);
 if(mode==3)return psyDunes(p,t,flight,bands,px);
 if(mode==4)return psyQuill(p,t,flight,bands,px);
 return psyEclipse(p,t,flight,bands,px);
}
