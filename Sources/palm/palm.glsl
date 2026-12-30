// The show of Palm Live, drawn in the coordinates of the palms and not of the picture: along a trunk from the ground up, along a rib from the crown out, and beside it. What a frame shows is decided in cues.js; here it is only drawn.
// The gate comes after this and has the last word on where light goes.
#ifdef GL_ES
precision highp usampler2D;
#endif
uniform usampler2D look;
uniform sampler2D info;
// For each palm. A: which of its fronts this is, counted; the front of the wind; its reach in pixels; how bright it is. B: how much of the wave of a return it gets; the front of sap and helix, 0 at the start of its way and 1 at the end; its direction; a phase of its own.
uniform vec4 palmA[12],palmB[12];
// How much of each look: sap, helix, canopy, and the glints of rest.
uniform vec4 looks;
// The clock of the movement in beats; the kick, 1 on the beat and falling to 0 before the next; the intensity, 0 to 1; in Tree Live the level of the whole layer.
uniform vec4 clockP;
// What the microphone adds: the detail of the high tones (the kick, when nobody listens); the tension of a build, 0 to 1; the beats since the kick came back; in Tree Live the width of the vignette.
uniform vec4 music;
out vec4 color;
#ifdef SCALED
// Tree Live draws a smaller preview too, and adds this layer to the scenes. A map is read at the place of the pixel in the whole picture.
uniform vec2 resolution;
ivec2 here(ivec2 size){return ivec2(gl_FragCoord.x/resolution.x*float(size.x),(1.-gl_FragCoord.y/resolution.y)*float(size.y));}
vec3 layer(vec3 c){vec2 uv=gl_FragCoord.xy/resolution,rim=min(uv,1.-uv)*vec2(16./9.,1.);float w=music.w;return c*clockP.w*(w>.001?smoothstep(0.,w,rim.x)*smoothstep(0.,w,rim.y):1.);}
#else
ivec2 here(ivec2 size){ivec2 p=ivec2(gl_FragCoord.xy);return ivec2(p.x,size.y-1-p.y);}
vec3 layer(vec3 c){return c;}
#endif
const float TAU=6.2831853;
float hash(float n){return fract(sin(n*127.1)*43758.5453);}
float hash2(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
float noise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hash2(i),hash2(i+vec2(1,0)),f.x),mix(hash2(i+vec2(0,1)),hash2(i+vec2(1,1)),f.x),f.y);}
// A front with a hard leading edge and a soft tail behind it: x is how far behind the front, in the unit of len.
float comet(float x,float len){return x<0.?exp(-x*x*900.):exp(-x/len);}
float bell(float x,float w){return exp(-x*x/(w*w));}

vec3 trunk(float up,float side,vec4 A,vec4 B,float lengthPx,float halfPx){
 float beat=clockP.x,kick=clockP.y,power=clockP.z,s=clamp(side/halfPx,-1.,1.),round_=sqrt(max(0.,1.-s*s)),y=up*lengthPx;
 // Round bark: rings that bend with the trunk, and grain.
 float rings=.5+.5*sin((y+9.*round_)*.42+2.*noise(vec2(y*.02,s*2.))),grain=noise(vec2(s*7.,y*.09)),bark=(.55+.45*rings)*(.6+.4*grain);
 vec3 c=vec3(0);
 // Sap: a thread that winds under the bark; where the front passes it opens into two and closes again.
 if(looks.x>.001){
  float front=B.y,behind=front-up,wave=.34*sin(up*7.-beat*TAU*36./1024.+B.w)+.16*sin(up*17.+beat*TAU*21./1024.),fork=.42*bell(behind-.05,.075);
  float a=bell(s-wave*.7-fork,.085),b=bell(s-wave*.7+fork,.085),thread=max(a,b),under=bell(s-wave*.7,.5);
  float glow=comet(behind,.22),breath=.5+.5*sin(beat*TAU/16.+up*3.+B.w);
  c+=looks.x*(vec3(.02,.42,.24)*(thread*(.30+.22*breath)+under*bark*.24)+glow*(vec3(.10,.95,.52)*(thread*1.2+under*bark*.8)+vec3(.8,1.,.55)*thread*bell(behind,.018)*1.2));
 }
 // Helix: two bands around the trunk that climb against each other. On the near side their angle is the arc sine of the place across.
 if(looks.y>.001){
  float angle=asin(s)/TAU,turns=lengthPx/330.,t=beat*.25*B.z,tight=mix(.34,.17,kick*power);
  float u=fract(up*turns-t+angle),v=fract(up*turns*.92-t*.75-angle+.37);
  // u runs to 1 at the leading edge.
  float A1=exp(-(1.-u)/tight)*smoothstep(0.,.03,1.-u),A2=exp(-(1.-v)/tight)*smoothstep(0.,.03,1.-v),e1=bell(1.-u-.03,.022),e2=bell(1.-v-.03,.022);
  float body=(.35+.65*round_)*(.55+.45*bark),gust=.65+.35*comet(B.y-up,.35);
  c+=looks.y*body*gust*(vec3(.02,.80,.95)*A1+vec3(.26,.12,.95)*A2*.95+vec3(.55,1.,1.)*e1*.75*(.5+.5*kick)+vec3(.55,.45,1.)*e2*.45+vec3(.01,.06,.10)*bark);
 }
 // Canopy: the trunk steps back to amber seams that slow down and hold.
 if(looks.z>.001){
  float seams=0.;for(int i=0;i<3;i++){float k=float(i);seams+=bell(s-(-.55+.55*k)-.10*sin(up*(5.+k)+k*2.+B.w),.05)*smoothstep(.35,.75,noise(vec2(k*9.+B.w,up*6.-floor(beat/8.)-smoothstep(0.,1.,fract(beat/8.)*2.5))));}
  c+=looks.z*(vec3(.95,.42,.05)*seams*.55*(.7+.3*round_)*(1.+1.2*music.y)+vec3(.10,.035,.004)*bark*round_);
 }
 // Rest: hardly there.
 if(looks.w>.001)c+=looks.w*vec3(.01,.16,.12)*bark*round_*(.35+.3*sin(beat*TAU/16.+up*4.+B.w));
 // The kick is back: one wave from the ground up, in gold.
 if(B.x>.001){float b=music.z/1.2-up;c+=B.x*(vec3(1.,.62,.12)*bark*(.4+.6*round_)*comet(b,.45)+vec3(1.,.9,.6)*bell(b,.03)*round_)*1.3;}
 // Out of the picture at the top, not against its edge.
 return c;
}

// A leaf: along and beside its rib in pixels. Leaflets leave the rib at an angle and point to the tip.
vec3 leaf(float along,float side,float lengthPx,float halfPx,float turn,float ribs,float start,float seed,vec4 A,vec4 B){
 float beat=clockP.x,kick=clockP.y,power=clockP.z,off=abs(side),hand=side<0.?0.:1.,s=along*lengthPx,reach=max(1.,A.z);
 // Where on the rib the leaflet starts that this pixel is on, and which one it is.
 float root=s-off*.62,pitch=11.,n=floor(root/pitch),f=fract(root/pitch)-.5,own=hash(n*2.+hand+seed*31.);
 float blade=bell(f,.27)*(1.-.35*smoothstep(0.,halfPx,off)),rib=bell(off,2.2),near=bell(off,9.);
 float r=(start+s)/reach,rr=(start+max(0.,root))/reach;
 vec3 c=vec3(0);
 // Sap: two or three ribs only, a line that runs out after the trunk has filled.
 if(looks.x>.001){
  // Three ribs, spread around the crown; the next pulse takes others.
  float at=mod(floor(turn*(ribs-1.)+.5)+A.x*5.,ribs),pick=max(step(at,.5),max(step(abs(at-floor(ribs/3.)),.5),step(abs(at-floor(ribs*2./3.)),.5))),line=comet(B.y-r,.20);
  c+=looks.x*pick*(vec3(.10,.90,.50)*(rib*line*1.6+near*line*.55)+vec3(.9,1.,.55)*rib*bell(B.y-r,.02)+vec3(.02,.30,.18)*(rib*.18+blade*line*.10*(1.-smoothstep(0.,halfPx*.5,off))));
 }
 // Helix: a wave leaves the crown and lets the leaflets go one after the other; each opens from the rib to its tip.
 if(looks.y>.001){
  // One side of the rib goes first, the other side at the next wave.
  float late=B.y*1.15-rr-own*.05-.07*abs(hand-mod(A.x,2.)),open=clamp(late/.22,0.,1.),edge=open*halfPx*1.15,on=smoothstep(0.,6.,edge-off)*step(0.,late),tip=bell(off-edge+3.,5.)*(1.-open)*smoothstep(0.,.03,late);
  // Ahead of the wave there is still what the one before has left.
  float fall=.16+.84*exp(-max(0.,late)*1.05),left=.16+.84*exp(-(late+2.7)*1.05),line=comet(B.y*1.15-r,.12);
  vec3 a=mix(vec3(.02,.72,.92),vec3(.30,.16,.98),clamp(off/halfPx+.25*sin(seed*9.),0.,1.));
  c+=looks.y*(a*blade*mix(left,fall,on)*1.05+vec3(.6,1.,1.)*tip*blade*.8+vec3(.35,.95,1.)*rib*line*.9+a*blade*.05*kick);
 }
 // Canopy: light swings from rib to tip, frond after frond, and each leaflet is a little behind its root.
 if(looks.z>.001){
  float phase=fract(beat/8.*B.z-turn*1.0+.0),sweep=phase*1.7-.15,q=off/halfPx+.35*(r-.3)+own*.10,band=comet(sweep-q,.24)*step(phase,.98),strength=smoothstep(0.,.12,phase)*(1.-smoothstep(.72,1.,phase));
  float wind=mix(.35+.65*bell(A.y-r*.8,.45),1.,.7*music.y),spark=step(.90-.22*music.y,hash(n+seed*17.+floor(beat*2.)*.37))*smoothstep(halfPx*.45,halfPx*.95,off)*music.x;
  vec3 a=mix(vec3(1.,.40,.03),vec3(.95,.07,.32),clamp(off/halfPx,0.,1.));
  c+=looks.z*(a*blade*band*strength*wind*1.35+vec3(1.,.75,.35)*rib*strength*.35+a*blade*.05+vec3(1.,.62,.14)*blade*spark*wind*power*.8);
 }
 // The wave of the return goes on through the crowns, from the middle out.
 if(B.x>.001){float b=(music.z-.6)/1.6-r;c+=B.x*(vec3(1.,.58,.10)*blade*comet(b,.5)+vec3(1.,.88,.55)*rib*bell(b,.05)*1.5)*1.1;}
 // Rest: single leaflets glint, far apart.
 if(looks.w>.001){
  float k=floor(beat/2.+own*7.),g=step(.965,hash(n*3.+hand+seed*13.+k)),life=sin(3.14159*fract(beat/2.+own*7.));
  c+=looks.w*(vec3(.05,.75,.55)*blade*g*life*.7+vec3(.02,.20,.15)*rib*(.35+.3*sin(beat*TAU/16.+seed*9.)));
 }
 return c;
}
// Tree Live goes on with objects/effects.glsl and objects/kits.glsl, which has its main.
#ifndef SCALED
void main(){
 uvec4 l=texelFetch(look,here(textureSize(look,0)),0);
 int way=int(l.r&255u)-1;if(way<0){color=vec4(0,0,0,1);return;}
 vec4 I=texelFetch(info,ivec2(0,way),0),J=texelFetch(info,ivec2(1,way),0);int palm=clamp(int(I.y),0,11);
 vec4 A=palmA[palm],B=palmB[palm];float along=float(l.g)/65535.*1.5-.25,side=(float(l.b)-32768.)/32.;
 vec3 c=vec3(0);
 if(A.w>.001)c=I.x<.5?trunk(along,side,A,B,I.z,I.w):leaf(along,side,I.z,I.w,J.x,J.y,J.z,hash(float(way)+.5),A,B);
 // Bright places keep their colour: each colour runs into its own top and not into white.
 c*=A.w*mix(.55,1.25,clockP.z);c=1.-exp(-c*2.4);
 color=vec4(layer(c+(hash2(gl_FragCoord.xy)-.5)/255.),1);
}
#endif
