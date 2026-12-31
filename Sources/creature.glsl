// The creature over the tree: a second pass over the finished picture, run only while a creature shows, see creatureFrame in creatures.js. It is a shader of its own because the compiler rounds tree.glsl differently as soon as anything is added to it, and the show without a creature has to stay as it is to the last bit.
// The Watcher is drawn here. Every other kind comes as a picture, plates, that creature-parts.glsl has drawn just before; here it gets its light and its place in the show.
// creA…creD say what it is and where it looks, creP1…creP8 hold the body points of the Watcher, in output pixels, and in creP8 how far its eye has grown; it has seven of them, so creP5…creP7 and the rest of creP8 carry a kick through its body. For the Mantis creP1 holds its cut. frag is premultiplied: frag.a is how much of the picture below is covered.
// Colours are laid over one another with bput, premultiplied too.
// below: a copy of the picture so far, made only while the Mantis cuts it.
uniform sampler2D atlas,plates,below;
uniform vec4 show,backC,creA,creB,creC,creD,creP1,creP2,creP3,creP4,creP5,creP6,creP7,creP8;
uniform vec2 resolution;
#ifdef OWNED
// Tree Live: a creature of a crown shows on the surfaces of that crown only. seat gives for each surface whose creature may be on it, see objects/table.js.
#ifdef GL_ES
precision highp usampler2D;
#endif
uniform usampler2D look;
uniform vec4 seat[38];
#endif
out vec4 frag;
const float PI=3.141592654,TAU=6.283185307;
float sat(float v){return clamp(v,0.,1.);}
float sq(float v){return v*v;}
float sm(float x,float y,float z){float t=sat((z-x)/(y-x));return t*t*(3.-2.*t);}
float hash(vec2 p){vec3 g=fract(p.xyx*vec3(.1031,.1030,.0973));g+=dot(g,g.yzx+33.33);return fract((g.x+g.y)*g.z);}
float noise(vec2 p){vec2 j=floor(p),z=fract(p);z=z*z*(3.-2.*z);return mix(mix(hash(j),hash(j+vec2(1,0)),z.x),mix(hash(j+vec2(0,1)),hash(j+vec2(1)),z.x),z.y);}
float line(vec2 p,vec2 s,vec2 t){vec2 b=t-s;return length(p-s-b*sat(dot(p-s,b)/dot(b,b)));}
float bAA,bScale,bPhase;vec3 bTint;
// Turns a colour around the grey axis, as tree.glsl does for “Tree hue”: light and shade stay.
vec3 bturn(vec3 col,float turns){vec3 k=vec3(.57735027);float s=sin(TAU*turns),c=cos(TAU*turns);return col*c+cross(k,col)*s+k*dot(k,col)*(1.-c);}
float bwave(float turns,float shift){return sin(TAU*bPhase*turns+shift);}
void bput(inout vec4 c,vec3 col,float a){a=sat(a);c=vec4(c.rgb*(1.-a)+col*a,c.a+a-c.a*a);}
float bmask(float dist){return 1.-smoothstep(-bAA,bAA,dist);}
vec2 baxis(vec2 v){float l=length(v);return l>.001?v/l:vec2(1.,0.);}
// Wet dark shell: light from the upper left, a hard highlight, and a rim in the colour of the scene.
vec3 bshell(vec3 col,vec3 k,float gloss){
 float key=sat(dot(k,vec3(-.46,-.62,.635))),hi=pow(sat(dot(k,vec3(-.262,-.353,.898))),gloss),rim=sq(1.-sat(k.z));
 return col*(.2+1.05*key)+vec3(.75,.93,1.)*hi*.75+bTint*rim*.55;
}
vec3 bnormal(vec2 v,vec2 dir){float side=clamp(v.y,-.999,.999);return vec3(vec2(-dir.y,dir.x)*side+dir*v.x,sqrt(max(.001,1.-side*side-v.x*v.x)));}
// Overlapping plates along a limb or a spine. along: length in pixels at 100%, side: -1 to 1 across, wide: the half width.
vec3 bplates(float along,float side,vec2 dir,float wide,float size){
 float x=along/size-.55*side*side,id=floor(x),f=x-id,accent=step(4.5,mod(id,6.));
 vec3 base=mix(vec3(.045,.17,.21),vec3(.03,.06,.13),hash(vec2(id,3.7)));
 base=mix(base,vec3(.42,.2,.07),accent*.85);
 base=mix(base,bTint*.42,.38);
 // Fine ribs that run back over each plate, and rows of studs at its sides.
 base*=.8+.32*sin(side*17.+f*5.)*sat(wide/14.);
 vec3 col=bshell(base,bnormal(vec2((f-.45)*.75,side),dir),30.);
 col*=.35+.65*smoothstep(0.,.2,f);
 col+=mix(vec3(.3,.95,.85),vec3(1.,.72,.3),accent)*exp(-sq((f-.9)*13.))*.38*(1.-side*side);
 float stud=length(vec2((f-.52)*size/max(wide,1.),abs(side)-.66));
 col=mix(col,vec3(.95,.93,.75),(1.-smoothstep(.07,.13,stud))*sat((wide-13.)/8.)*.8);
 col+=bTint*creD.y*.55*exp(-sq(side*2.6))*(.5+.5*sin(along*.05-TAU*bPhase*24.));
 return col;
}
// A wet eye. z: -1 to 1 across it. The pupil narrows with the effort.
void beye(inout vec4 c,vec2 z,float radius,vec2 look,float lid){
 float r=length(z),aa=bAA/radius;if(r>1.32)return;
 bput(c,vec3(.008,.012,.024),1.-smoothstep(1.,1.3,r));
 float open=lid*.98*sqrt(max(0.,1.-z.x*z.x))-abs(z.y+.05*(1.-z.x*z.x)*lid);
 // A kick narrows the pupil at once and widens the iris a moment later.
 vec2 q=z-look*vec2(.36,.32);float l=length(q)/(1.+.3*creP8.w),a=atan(q.y,q.x+.00001);
 vec3 white=mix(vec3(.93,1.,.86),vec3(.28,.55,.58),smoothstep(.15,.95,length(z+vec2(.12,.16))));
 float vein=noise(vec2(a*5.,r*7.));white=mix(white,vec3(.75,.16,.13),.35*smoothstep(.62,.8,vein)*smoothstep(.45,.95,r));
 float fibre=.62+.24*sin(a*47.+4.*sin(l*17.))+.2*sin(a*89.-l*21.);
 vec3 ring=mix(vec3(1.,.6,.09),vec3(.26,.86,.42),smoothstep(.2,.52,l));ring=mix(ring,vec3(.01,.12,.14),smoothstep(.5,.63,l));
 ring=ring*fibre*1.35+vec3(1.,.42,.06)*exp(-sq((l-.24)*11.))*.7;
 vec3 col=mix(white,ring,1.-smoothstep(.6,.64,l));
 float wide=max(.24,1.-.6*creC.x+.12*creD.y-.5*creP8.y);vec2 pup=vec2(q.x/(.27*wide),q.y/(.33*mix(1.,wide,.4)));
 col=mix(col,vec3(.004,.004,.012),1.-smoothstep(.88,1.06,length(pup)));
 col*=1.-.72*smoothstep(.62,1.,r);
 // The lid throws a shadow, and the wet surface keeps its light whatever the eye does.
 col*=.35+.65*smoothstep(0.,.32,open);
 col+=vec3(1.)*(1.-smoothstep(.1,.15,length((z+vec2(.27,.33))*vec2(1.,1.25))))+vec3(.8)*(1.-smoothstep(.03,.06,length(z+vec2(.05,.47))));
 vec3 lidc=bshell(mix(vec3(.05,.12,.17),bTint*.35,.3)*(.8+.25*sin(z.y*34.)),vec3(z*.8,sqrt(max(.02,1.-.64*r*r))),18.);
 col=mix(lidc,col,smoothstep(-aa,aa,open));
 col+=vec3(1.,.55,.35)*.35*exp(-sq(open*22.));
 bput(c,col,1.-smoothstep(1.-aa,1.+aa,r));
}
vec2 bpoint(int i){vec4 v=i<2?creP1:i<4?creP2:i<6?creP3:i<8?creP4:i<10?creP5:i<12?creP6:i<14?creP7:creP8;return (i&1)==0?v.xy:v.zw;}
// Its eye, over everything else of it. During the act it grows.
void bstare(inout vec4 c,vec2 p){
 vec2 v=p-creA.zw;float s=bScale,grown=1.+.81*creP8.x;if(length(v)>235.*s*grown)return;
 beye(c,v/(104.*s*grown*(1.+.02*bwave(7.,0.)+.09*creC.x)),104.*s*grown,creB.zw,creC.y);
}
// A kick on its way through a limb: u is 0 at the body and 1 at the hold. creP7 has it as the body, the base, the middle and the tip feel it, creP5 and creP6.xyz how strongly each limb takes it.
float bjolt(int i,float u){return (i<4?creP5[i]:creP6[i-4])*(u<.5?mix(creP7.y,creP7.z,u*2.):mix(creP7.z,creP7.w,u*2.-1.));}
void bwatcher(inout vec4 c,vec2 p){
 vec2 at=creA.zw;float s=bScale,far=length(p-at);
 for(int i=0;i<7;i++){
  vec2 b=bpoint(i),dir=baxis(b-at),a=at+dir*70.*s,ab=b-a;float len=max(length(ab),1.);dir=ab/len;vec2 q=p-a;
  float x=dot(q,dir),y=dot(q,vec2(-dir.y,dir.x)),u=clamp(x/len,0.,1.);
  if(x<-60.*s||x>len+40.*s||abs(y)>(150.+170.*max(abs(creP7.y),max(abs(creP7.z),abs(creP7.w))))*s)continue;
  // A long S between the body and the hold: the ends stay where they are, the middle sways and pulls straight with the effort.
  float amp=(66.+24.*bwave(5.,float(i)*1.7))*s*((i&1)==0?1.:-1.)*(1.-.7*creC.x)*sat(len/(330.*s));
  // Every other limb is thrown the other way, and it swells where the kick is.
  float kick=bjolt(i,u),thrown=((i&1)==0?80.:-80.)*s*sat(len/(330.*s)),steeper=thrown*(bjolt(i,min(1.,u+.05))-bjolt(i,max(0.,u-.05)))*10.;amp+=thrown*(kick+.4*creP6.w);
  float bend=amp*sin(TAU*u)*sin(PI*u),slope=(amp*(TAU*cos(TAU*u)*sin(PI*u)+PI*sin(TAU*u)*cos(PI*u))+steeper*sin(TAU*u)*sin(PI*u))/len;
  float side=(y-bend)/sqrt(1.+slope*slope),r=s*(9.+38.*pow(1.-u,1.5)+2.5*sin(17.*u+float(i)-TAU*bPhase*9.))*(1.+.32*kick),over=x-u*len;
  float dist=length(vec2(over,side))-r;
  bput(c,vec3(.004,.008,.016),.72*(1.-smoothstep(0.,r*.8+2.,dist)));
  vec2 way=baxis(dir+vec2(-dir.y,dir.x)*slope);
  if(dist<bAA)bput(c,bplates(u*len/s,side/r,way,r/s,19.),bmask(dist));
  // The hold: a clenched pad with a pale ring.
  float pad=length(p-b)/(19.*s);if(pad<1.3){bput(c,vec3(.004,.008,.016),.8*(1.-smoothstep(.95,1.3,pad)));bput(c,bshell(mix(vec3(.4,.2,.07),vec3(.95,.85,.6),exp(-sq((pad-.62)*9.))),vec3((p-b)/(21.*s),sqrt(max(.05,1.-pad*pad*.82))),24.),1.-smoothstep(1.-bAA/(19.*s),1.,pad));}
 }
 if(far>(235.+60.*abs(creP7.y))*s)return;
 bput(c,vec3(.004,.008,.016),.85*(1.-smoothstep(130.*s,232.*s,far)));
 // Three rings of plates around the eye. They rise when it draws back.
 vec2 v=p-at;float a=atan(v.y,v.x+.00001)/TAU;
 for(int j=0;j<3;j++){
  float n=j==0?23.:j==1?19.:15.,x=(a+.012*bwave(3.,float(j)*2.)+.021*float(j))*n,f=fract(x)-.5,id=mod(floor(x),n);
  float outer=(182.-float(j)*21.+26.*creC.x+5.*bwave(4.,id*1.9)+7.*creD.y+36.*(j==0?creP7.y:j==1?creP7.x:creP8.w))*s,tip=outer*(1.-.16*pow(abs(f*2.),2.2));
  float dist=far-tip;if(dist>bAA)continue;
  vec3 base=mix(j==1?vec3(.36,.18,.07):vec3(.05,.2,.23),bTint*.4,.35)*(.75+.5*hash(vec2(id,float(j))));
  vec2 dir=v/max(far,1.);
  vec3 col=bshell(base,bnormal(vec2(.35*sin((far-outer)/(23.*s)),f*1.7),dir),26.);
  col*=(1.-smoothstep(.34,.5,abs(f)))*.75+.25;col+=vec3(.35,1.,.88)*.42*exp(-sq((far-tip+5.*s)/(3.2*s)));
  bput(c,col,bmask(dist));
 }
}
// The plates at this pixel, in their own colours with a little of the scene in them; the bass lights them from inside. Sound moves nothing of them: they do not shiver with the mids and highs.
vec4 bplate(){
 vec4 c=texelFetch(plates,ivec2(gl_FragCoord.xy),0);
 vec3 own=c.rgb;own=mix(own,bTint*dot(own,vec3(.3,.59,.11))*1.6,.16);c.rgb=own*(1.+.5*creD.y);return c;
}
// The cut of the Mantis: two lines cross at creP1.xy, and the four pieces of the picture between them move apart by creP1.z. light: how bright what shows in the gaps is; the pieces have their light already.
vec3 bcut(vec2 p,float light){
 vec2 q=creP1.xy;float b=creP1.z,g=length(p-q)/(900.*b+1.);
 float glow=g<.333?mix(.94,.4,g*3.):g<.667?mix(.4,.15,g*3.-1.):.15*sat(3.-g*3.);
 vec3 col=mix(vec3(.024,.075,.012),mix(vec3(.98,1.,.72),vec3(.72,1.,.2),sat(g*3.)),glow);if(creD.w!=0.)col=max(bturn(col,creD.w),vec3(0.));col*=light;
 for(int i=0;i<4;i++){
  bool tall=(i&1)==1;vec2 way=i==0?vec2(1.,0.):i==1?vec2(0.,1.):i==2?vec2(-1.,0.):vec2(0.,-1.),from=p-way*(tall?120.:213.)*b,v=from-q;
  float off=(tall?PI*.5-.56:.56)-abs(atan(dot(v,vec2(-way.y,way.x)),dot(v,way)+1e-4)),edge=length(v)*sin(clamp(off,-PI*.5,PI*.5));
  if(from.x<0.||from.y<0.||from.x>1920.||from.y>1080.)continue;
  col=mix(col,texture(below,vec2(from.x/1920.,1.-from.y/1080.)).rgb,smoothstep(-bAA,bAA,edge));
 }
 return col;
}
void main(){
 vec2 uv0=vec2(gl_FragCoord.x/resolution.x,1.-gl_FragCoord.y/resolution.y);frag=vec4(0.);
 // The white mask and the outline are for aiming the projector: nothing stands on them.
 if(show.z>.5)return;
#ifdef OWNED
 if(creD.z>.5){ivec2 size=textureSize(look,0);int n=int(texelFetch(look,ivec2(uv0*vec2(size)),0).r>>8)-1;if(n<0||n>151||abs(seat[n/4][n%4]-creD.z)>.5)return;}
#endif
 vec4 mask=texture(atlas,vec2(uv0.x,uv0.y*2./3.));float on=creA.y*(creC.z>.5?mask.r*(1.-mask.g):1.);if(on<=0.)return;
 // The edge vignette of tree.glsl.
 vec2 rim=min(uv0,1.-uv0)*vec2(16./9.,1.);float vig=backC.w>.001?sm(0.,backC.w,rim.x)*sm(0.,backC.w,rim.y):1.;
 bScale=max(creB.x,.05);bAA=max(.6,960./resolution.x);bPhase=creC.w;bTint=mix(vec3(.18,.75,.72),backC.rgb,min(1.,dot(backC.rgb,vec3(1.))*2.));
 // What it takes from the scene is turned back first, so that it is right again at the end.
 if(creD.w!=0.)bTint=bturn(bTint,-creD.w);
 vec4 c=vec4(0.),under=vec4(0.);
 // creP8.z says that there are plates over the Watcher. Its eye looks through them.
 if(creA.x<1.5){bwatcher(c,uv0*vec2(1920.,1080.));if(creP8.z>.5){vec4 over=bplate();c=over+c*(1.-over.a);}bstare(c,uv0*vec2(1920.,1080.));}
 else{c=bplate();if(creP1.w>0.)under=vec4(bcut(uv0*vec2(1920.,1080.),creD.x*vig*show.w),1.)*creP1.w*creA.y;}
 if(creD.w!=0.)c.rgb=bturn(c.rgb,creD.w);
#ifdef OWNED
 // In a story that all of them play together they turn to gold; only on a crown, elsewhere show.x is another thing.
 if(creD.z>.5)c.rgb=mix(c.rgb,vec3(1.75,1.08,.26)*dot(c.rgb,vec3(.3,.5,.2)),show.x);
#endif
 if(c.a>0.)frag=vec4(min(max(c.rgb/c.a,vec3(0.))*creD.x*vig,vec3(1.))*show.w,1.)*c.a*on;
 frag+=under*(1.-frag.a);
}
