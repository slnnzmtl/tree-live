// The kit of a palm: what the parts of a palm are, how they move, and the Surf the effects are given. The only place that knows palms; look and info come from palm/grove.js. It comes after effects.glsl and tales.glsl.
uniform vec4 fxHub[12];  // for each object the middle of its effect in pixels, the size, and how bright effects over the whole stage are on it
uniform vec4 life[12];   // for each object the phase of its movement, the size of the creature that sits on it, its answer to a drop, its light
uniform vec4 motion;     // how far leaves move, how much colour runs over them, the beat of the movement, the beat of the colour
uniform vec4 light[38];  // for each surface the number of the object whose light it takes, from 1; 0 is none, and black
uniform vec4 own[12];     // for each object its own middle in pixels and its size, for the looks that are played by voices
int lightOf(int n){return n<0||n>151?-1:int(light[n/4][n%4]+.5)-1;}
// A leaf moves in its own coordinates. Neither the map of what may be lit nor the way a pixel belongs to is moved.
vec2 leafShift=vec2(0.);
void flexLeaf(inout float u,inout float side,vec4 I,vec4 J,float seed,vec4 L){
 float b=motion.z, tip=clamp(u,0.,1.), ph=TAU*(b/8.-L.x-.33*tip-.14*J.x);
 float gust=.67+.27*sin(TAU*(b/32.-L.x))+.19*fxSound.x+.32*L.z;
 float curl=sin(ph+.94*sin(TAU*b/16.+seed*6.))+.38*sin(2.*ph+seed*9.-tip*2.);
 float tremor=sin(TAU*(b/2.-tip*1.75+seed)+side*.052);
 float bend=motion.x*tip*tip*min(I.w*.68,38.)*gust*(curl+.108*tremor);
 float pull=motion.x*tip*(5.2*sin(ph+.3)+2.1*tremor+abs(side)*.105*cos(ph));
 vec2 dir=vec2(cos(J.w),sin(J.w));
 leafShift=pull*dir+bend*vec2(-dir.y,dir.x);
 u-=pull/max(24.,I.z);side-=bend;
}
// The light of a leaf that moves: its blades, its spine, and the colour that runs along it.
vec3 leafLight(vec3 base,vec4 I,vec4 J,float u,float side,float seed,vec4 L){
 bool stem=I.x<.5;
 float b=motion.z,tip=clamp(u,0.,1.);
 float d=abs(side),w=max(12.,I.w),x=d/w;
 float travel=stem?.34*u:.34+.66*u;
 float front=cycleDist(travel*.76-b/4.+L.x*.56+.06*J.x);
 float chase=bell(front,.119);
 float tint=motion.w/32.+L.x+.27*travel+.14*seed+.076*sin(TAU*(b/8.-u+seed));
 vec3 dye=.5+.5*cos(TAU*(tint+vec3(0.,.667,.333)));dye*=dye;
 // A story keeps its dark, nothing else runs over the leaves, and its colours, which the drift only tints.
 float own_=1.-mix(step(23.5,fxMix.x),step(23.5,fxMix.y),fxMix.z),strength=fxSound.w*fxSound.z*own_;
 float crest=bell(cycleDist(travel*.79-b/8.+.18*J.x),.15);
 float turn=TAU*(b/8.-u*.5+seed);
 float fold=u*I.z-d*(.46+.22*sin(turn))+.9*sin(side*.12+turn);
 float blade=bell(cycleDist(fold/(14.+seed*9.)),.236);
 float spine=bell(d,3.4+chase*2.);
 float edge=1.-smoothstep(.50+.12*sin(turn),1.19,x);
 float shading=stem?.78+.22*cos(side/w*2.5):(.28+.72*blade)*(.36+.64*edge);
 vec3 tinted=mix(base,dye*max(max(base.r,base.g),base.b)*1.23,.56*motion.y*mix(.2,1.,own_));
 vec3 lit=tinted*mix(1.,.28+1.06*shading,clamp(motion.x,0.,1.));
 float glitter=stem?.78+.22*cos(4.*side/w):.23*spine+.85*blade*edge;
 lit+=strength*(dye*(.09+.74*chase+.43*crest+.75*L.z)*glitter*motion.y+
   (.6*dye+.4)*spine*(.045+.52*chase+.16*fxSound.y)*motion.x);
 // Leave room around the iris, not over the entire tree.
 if(!stem&&L.y>.001)lit*=mix(.36,1.,smoothstep(34.,210.,(J.z+u*I.z)/L.y));
 return lit;
}
/** An effect on an object: the ones that are played by voices get what it does, and its own middle. */
vec3 play(int id,int at,int o,vec3 old,Surf S){
 if(id>15){S.act=voice[at];S.more=voice[at+1];S.rel=(S.at-own[o].xy)/max(own[o].z,1.);}
 return id>23?tale(id,S):effect(id,old,S);
}
void main(){
 ivec2 size=textureSize(look,0),p=here(size);uvec4 l=texelFetch(look,p,0);color=vec4(0,0,0,1);
 int way=int(l.r&255u)-1,o=lightOf(int(l.r>>8)-1);if(way<0||o<0||o>11||life[o].w<=0.)return;
 vec4 I=texelFetch(info,ivec2(0,way),0),J=texelFetch(info,ivec2(1,way),0),L=life[o],hub=fxHub[o];int palm=clamp(int(I.y),0,11);
 // What moves comes from the palm of the rib, what lights from the object the surface belongs to.
 vec4 A=palmA[palm],B=palmB[palm];float u=float(l.g)/65535.*1.5-.25,side=(float(l.b)-32768.)/32.,seed=hash(float(way)+.5);
 // The leaves move by a number that every driver works out alike: hash() is rounded in its own way by each, and the page would not show what the output does.
 float seed2=fract(float(way)*.61803399+.31);
 // The room around an eye is measured from the crown the rib is of.
 if(palm!=o)L.y=0.;
 if(I.x==1.)flexLeaf(u,side,I,J,seed2,L);
 Surf S;S.stem=I.x<.5;S.u=u;S.side=side;S.len=I.z;S.wide=I.w;S.turn=J.x;S.start=J.z;S.seed=seed2;S.reach=A.z;S.phase=B.w;S.level=A.w;S.wave=B.x;
 S.at=vec2(gl_FragCoord.x/resolution.x*float(size.x),(1.-gl_FragCoord.y/resolution.y)*float(size.y))-leafShift;S.rel=(S.at-hub.xy)/max(hub.z,1.);S.roll=hub.x/float(size.x);S.gain=hub.w;S.id=float(way);S.many=J.y;
 int from=int(fxMix.x+.5),to=int(fxMix.y+.5);vec3 old=vec3(0);
 if((from==0||to==0)&&A.w>.001)old=(S.stem?trunk(u,side,A,B,I.z,I.w):leaf(u,side,I.z,I.w,J.x,J.y,J.z,seed,A,B))*A.w;
 vec3 c=play(from,2*o,o,old,S);if(from!=to)c=mix(c,play(to,2*o+24,o,old,S),fxMix.z);
 c=leafLight(c,I,J,u,side,seed2,L);
 // The last minute of the year: the colours gather in copper, and keep what is light and what is dark.
 if(ear[1].z>0.){float g=dot(c,vec3(.42,.40,.34));c=mix(c,vec3(1.35,.44,.09)*g+vec3(.45,.28,.12)*g*g,ear[1].z);}
 // Bright places keep their colour: each colour runs into its own top and not into white.
 c=1.-exp(-c*mix(.55,1.25,clockP.z)*2.4);
 color=vec4(layer(c+(hash2(gl_FragCoord.xy)-.5)/255.),1);
}
