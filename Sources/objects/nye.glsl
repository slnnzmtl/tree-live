// The New Year of the palms, see nye.js: numbers, fuses and fireworks. A program of its own, drawn over every other layer and before the gate, which has the last word on where light goes.
// Everything runs along the surfaces of the map: nothing is drawn between them, and no picture is behind it.
#ifdef GL_ES
precision highp usampler2D;
#endif
uniform usampler2D look;
uniform sampler2D info;
uniform vec2 resolution;
uniform vec4 light[38];     // for each surface the number of the object whose light it takes, from 1
uniform vec4 fxHub[12];     // for each object its middle in pixels and its size
uniform vec4 nyeMain[3];    // how much of the show it covers, its light, its clock, the vignette; the red of the leaves, the light of the numbers, how dense the tails are, half a bar in pixels; the crown and the trunk that lead back into the show, how far, how bright
uniform vec4 nyeCell[4];    // the box of each digit
uniform vec4 nyeBar[20];    // five bars for each digit
uniform vec4 nyeShell[24];  // two for each object: age in seconds, power, core and kind, seed and side
uniform vec4 nyeFuse[12];   // for each palm: how far it has burnt, its light, 1 when it is a leaf, the glow of the bark
uniform vec4 nyeStill;      // the seconds before the countdown: how much, how far the drops have run, their glints
out vec4 color;
const float TAU=6.2831853;
float bell(float x,float w){return exp(-x*x/(w*w));}
// In whole numbers, as in effects.glsl: the page and the output must show the same sparks.
float dice(int a,int b,int c){uint h=uint(a)*1597334677u^uint(b)*3812015801u^uint(c)*2798796415u;h^=h>>15;h*=2246822519u;h^=h>>13;h*=3266489917u;h^=h>>16;return float(h>>8)/16777216.;}
/** How far a place is outside of the numbers, in pixels. The same as nyeAway() in nye.js. */
float ink(vec2 p){
 float d=1e4;
 for(int c=0;c<4;c++){
  vec4 b=nyeCell[c];if(b.z<=b.x)continue;vec2 out2=max(b.xy-p,p-b.zw);float cell=max(out2.x,out2.y);if(cell>200.)continue;
  for(int i=5*c;i<5*c+5;i++){
   vec4 s=nyeBar[i];vec2 e=s.zw-s.xy;float len=length(e);if(len<.01)continue;e/=len;
   vec2 q=p-.5*(s.xy+s.zw);d=min(d,max(max(abs(dot(q,e))-.5*len-nyeMain[1].w,abs(q.y*e.x-q.x*e.y)-nyeMain[1].w),cell));
  }
 }
 return d;
}
const vec3 GOLD=vec3(1.,.56,.10),PALE=vec3(1.,.86,.50),PINK=vec3(1.,.03,.36),SEA=vec3(.03,.86,.70);
/** One shell on a leaf. far: from the middle of the crown, 1 at its size. The tips slow down on the way out; the trail behind them breaks into dots, which fall. */
vec3 shell(vec4 q,int way,float along,float side,float far,float turnX,vec2 at,float dense,float hub){
 float a=q.x,seed=floor(q.w/4.),flank=q.w-4.*seed-1.;if(q.y<=0.)return vec3(0);bool willow=q.z>3.5;int core=int(mod(q.z,4.)+.5),sd=int(seed);
 float mine=abs(flank)<.5?1.:smoothstep(-.05,.12,turnX*flank);if(mine<=0.)return vec3(0);
 // A leaf is a bundle of strands beside each other, of which many stay dark; each has a speed of its own.
 float pitch=willow?10.:8.;int strand=int(floor(side/pitch+64.));float r=dice(way,strand,sd),r2=dice(strand,way,sd+91),line=bell(fract(side/pitch)-.5,.25)*step(.62-.34*dense,r2);
 float reach=(willow?1.22:1.40)*(.58+.42*r),k=willow?.95:2.3,front=reach*(1.-exp(-k*a)),behind=front-far;
 float life=willow?2.9:1.7,fade=exp(-a/life)*(1.-smoothstep(willow?5.2:3.8,willow?6.9:5.3,a)),tail=(willow?.62:.26)+.20*min(a,2.);
 float trail=behind<0.?bell(behind,.018):exp(-behind/tail),head=bell(behind-.012,willow?.034:.030)*exp(-a*.4);
 // Whole at first, then dots along the strand that drift outward ever slower, and fewer of them.
 float torn=smoothstep(willow?1.1:.35,willow?3.:1.6,a),cellAt=along/13.-(willow?1.6:2.2)*log(1.+a)+r*7.;int spot=int(floor(cellAt));
 float dots=bell(fract(cellAt)-.5,.27)*step(1.-(.38+.34*dense)*(1.-.62*smoothstep(1.4,5.,a)),dice(spot+way*57,strand,sd+7));
 float strandLight=line*trail*mix(1.,3.2*dots,torn);
 // Gold runs down from the far ends, in lines that hang straight, whatever way the leaf goes.
 float col=at.x/9.;int cx=int(floor(col));float dr=dice(cx,way,sd+31),dy=at.y/15.-a*(1.1+1.5*dr)+dr*9.;
 float drip=bell(fract(col)-.5,.22)*bell(fract(dy)-.5,.30)*step(.66-.3*dense,dice(int(floor(dy)),cx,sd+3))*step(.4,dr)*smoothstep(.42,.75,far)*(behind<0.?0.:exp(-behind/.6))*smoothstep(.25,.9,a);
 vec3 fire=mix(GOLD,PALE,clamp(head*1.4+.2*r2*(1.-torn),0.,1.));
 // The core keeps to the inside. Whole leaves carry the other colour, or the core would go grey where the two meet.
 bool odd=core!=0&&dice(way,sd,17)>.70;vec3 dye=core==0?mix(PINK,GOLD,.55):odd==(core==1)?SEA:PINK;float inner=willow?0.:core==0?.5*bell(far,.40):max(bell(far,.52),odd?.95*bell(far-.6,.22):0.);
 fire=mix(fire,dye*1.25,clamp(inner*1.6,0.,1.));
 float flash=hub*bell(far,.10+.10*min(a,1.))*exp(-3.*a)*(.35+.65*line);
 return mine*q.y*(fade*(fire*(strandLight*2.4+head*line*4.)+GOLD*drip*2.4+dye*inner*(.05+.30*line)*exp(-a*.6))+PALE*flash*2.4);
}
/** Time stands still: long drops of white gold on leaves that hardly show. They slow down, and only glint. */
vec3 still(bool stem,int way,float along,float side,float x,float comb,float spine,float bark){
 vec3 c=stem?vec3(.30,.03,.62)*bark*.55:mix(vec3(.16,.02,.42),vec3(.42,.12,.02),step(.62,dice(way,11,2)))*(.05+.22*comb*comb+.55*spine);
 float pitch=stem?13.:17.,lane=floor(side/pitch+64.),r=dice(way,int(lane),71),q=along/(stem?150.:118.)-nyeStill.y*(.55+.5*r)+r*17.,cell=floor(q),f=fract(q),on=step(.52,dice(int(cell)+way*31,int(lane),72));
 float slim=bell(fract(side/pitch)-.5,.10+.10*smoothstep(.45,.92,f)),body=smoothstep(.30,.86,f)*(1.-smoothstep(.93,.97,f)),head=bell(f-.915,.035);
 return c+on*slim*(vec3(1.,.66,.26)*body*.9+vec3(1.,.93,.78)*head*(1.3+1.8*nyeStill.z*(.4+.6*dice(int(cell),int(lane),way))))*(stem?.8:1.15)*(1.-.7*smoothstep(.8,1.2,abs(x)));
}
void main(){
 ivec2 size=textureSize(look,0),p=ivec2(gl_FragCoord.x/resolution.x*float(size.x),(1.-gl_FragCoord.y/resolution.y)*float(size.y));
 vec2 at=vec2(gl_FragCoord.x/resolution.x*float(size.x),(1.-gl_FragCoord.y/resolution.y)*float(size.y));
 uvec4 l=texelFetch(look,p,0);color=vec4(0,0,0,nyeMain[0].x);
 int way=int(l.r&255u)-1,n=int(l.r>>8)-1,o=n<0||n>151?-1:int(light[n/4][n%4]+.5)-1;if(way<0||o<0||o>11)return;
 vec4 I=texelFetch(info,ivec2(0,way),0),J=texelFetch(info,ivec2(1,way),0),hub=fxHub[o];int palm=clamp(int(I.y),0,11);bool stem=I.x<.5;
 float u=float(l.g)/65535.*1.5-.25,side=(float(l.b)-32768.)/32.,along=u*I.z,x=side/max(12.,I.w),t=nyeMain[0].z,dense=nyeMain[1].z;
 // The leaflets: fine lines that leave the rib at a slant.
 float comb=.5+.5*cos(TAU*(along-.62*abs(side))/9.),wide=.5+.5*cos(TAU*(along-.62*abs(side))/41.+float(way)*2.4),spine=bell(side,2.6),bark=(.45+.55*sqrt(max(0.,1.-x*x)))*(.55+.45*cos(TAU*(along+7.*x*x)/12.));
 float far=(J.z+max(0.,along))/max(120.,hub.z);
 vec3 c=vec3(0);
 float d=nyeMain[1].w>0.?ink(at):1e4,on=1.-smoothstep(-1.2,.6,d),near=nyeMain[1].w>0.?smoothstep(.1,.9,d/nyeMain[1].w):1.;
 if(stem){
  vec4 f=nyeFuse[palm];float s=dice(int(floor(along/5.)),int(floor(side/5.)),int(floor(t*7.)));
  c=vec3(1.,.40,.08)*bark*f.w*(.55+.9*step(.72,s));
  if(f.x>=0.){float b=f.x-u;float burnt=b<0.?0.:exp(-b*2.6);c+=f.y*(vec3(1.,.42,.07)*bark*(1.25*burnt+.30*step(0.,b))*(.7+.9*step(.62,s))+PALE*2.2*bell(b*I.z,26.)*(.55+.45*s)+GOLD*step(.86,s)*bell((b-.03)*I.z,70.)*1.6);}
 }else{
  // Red leaves, brighter at their ribs, that only breathe.
  float glow=(.16+.50*comb*(.45+.55*wide)+.55*spine)*(.72+.28*sin(TAU*(t/7.-u*.55+dice(way,3,5))))*(1.-.35*smoothstep(.55,1.2,abs(x)));
  c=mix(vec3(.62,.015,.045),vec3(.80,.07,.02),wide*.55)*glow*nyeMain[1].x;
  vec4 f=nyeFuse[palm];
  if(f.z>.5&&J.x<.001){float b=u-(1.-f.x);c+=f.y*(GOLD*bell(side,5.)*(b<0.?0.:.35+.8*exp(-b*3.))+PALE*2.*bell(b*I.z,24.)*bell(side,14.));}
  // A leaf that hangs in from outside has no middle to flash.
  float core=J.z>0.?1.:.15,turnX=(at.x-hub.x)/max(60.,hub.z);
  vec3 sparks=shell(nyeShell[2*o],way,along,side,far,turnX,at,dense,core)+shell(nyeShell[2*o+1],way,along,side,far,turnX,at,dense,core);
  // A red leaf goes out where sparks are, and no spark crosses a number or fills the holes of one.
  c=c*near+sparks*(nyeMain[1].w>0.?smoothstep(.3,2.3,d/nyeMain[1].w):1.);
 }
 // The first vein of the show that comes back: gold up one trunk and out along its crown, on the way to green.
 vec4 v=nyeMain[2];
 if(v.w>0.&&(stem?palm==int(v.y+.5)&&v.y>=0.:o==int(v.x+.5))){
  float place=stem?u*.8:(v.y>=0.?.8:0.)+u,b=v.z-place;vec3 vein=mix(GOLD,vec3(.10,.95,.52),smoothstep(.7,2.4,v.z));
  c+=vein*v.w*(b<0.?bell(b,.02):exp(-b*2.2))*(stem?bell(x-.34*sin(u*7.+t*.4),.22):bell(side,5.+2.*comb)*(1.-smoothstep(.95,1.15,u)))*1.1;
 }
 if(nyeStill.x>0.)c=mix(c,still(stem,way,along,side,x,comb,spine,bark),nyeStill.x);
 // The leaf stays to be seen in the numbers, but its bars are whole: their gaps are never dark.
 float grain=.62+.38*comb,warm=.5+.5*wide;
 c=mix(c*(1.-on),mix(vec3(1.,.50,.10),vec3(1.,.84,.44),smoothstep(.55,1.,grain)*(.45+.55*warm))*grain*1.7*nyeMain[1].y,on*step(.001,nyeMain[1].y));
 c=1.-exp(-c*1.5);
 vec2 uv=gl_FragCoord.xy/resolution,rim=min(uv,1.-uv)*vec2(16./9.,1.);float w=nyeMain[0].w;
 color=vec4(c*nyeMain[0].y*(w>.001?smoothstep(0.,w,rim.x)*smoothstep(0.,w,rim.y):1.),nyeMain[0].x);
}
