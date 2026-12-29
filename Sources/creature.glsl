// The creature over the tree: a second pass over the finished picture, run only while a creature shows, see creatureFrame in creatures.js. It is a shader of its own because the compiler rounds tree.glsl differently as soon as anything is added to it, and the show without a creature has to stay as it is to the last bit.
// creA…creD say what it is and where it looks, creP1…creP8 hold sixteen body points, in output pixels. frag is premultiplied: frag.a is how much of the picture below is covered.
// Colours are laid over one another with bput, premultiplied too.
uniform sampler2D atlas;
uniform vec4 show,backC,creA,creB,creC,creD,creP1,creP2,creP3,creP4,creP5,creP6,creP7,creP8;
uniform vec2 resolution;
out vec4 frag;
const float PI=3.141592654,TAU=6.283185307;
float sat(float v){return clamp(v,0.,1.);}
float sq(float v){return v*v;}
float sm(float x,float y,float z){float t=sat((z-x)/(y-x));return t*t*(3.-2.*t);}
float hash(vec2 p){vec3 g=fract(p.xyx*vec3(.1031,.1030,.0973));g+=dot(g,g.yzx+33.33);return fract((g.x+g.y)*g.z);}
float noise(vec2 p){vec2 j=floor(p),z=fract(p);z=z*z*(3.-2.*z);return mix(mix(hash(j),hash(j+vec2(1,0)),z.x),mix(hash(j+vec2(0,1)),hash(j+vec2(1)),z.x),z.y);}
float line(vec2 p,vec2 s,vec2 t){vec2 b=t-s;return length(p-s-b*sat(dot(p-s,b)/dot(b,b)));}
float bAA,bScale,bPhase;vec3 bTint;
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
// A wet eye. z: -1 to 1 across it. The pupil narrows with the effort; slit makes it a reptile's.
void beye(inout vec4 c,vec2 z,float radius,vec2 look,float lid,float slit){
 float r=length(z),aa=bAA/radius;if(r>1.32)return;
 bput(c,vec3(.008,.012,.024),1.-smoothstep(1.,1.3,r));
 float open=lid*.98*sqrt(max(0.,1.-z.x*z.x))-abs(z.y+.05*(1.-z.x*z.x)*lid);
 vec2 q=z-look*vec2(.36,.32);float l=length(q),a=atan(q.y,q.x+.00001);
 vec3 white=mix(vec3(.93,1.,.86),vec3(.28,.55,.58),smoothstep(.15,.95,length(z+vec2(.12,.16))));
 float vein=noise(vec2(a*5.,r*7.));white=mix(white,vec3(.75,.16,.13),.35*smoothstep(.62,.8,vein)*smoothstep(.45,.95,r));
 float fibre=.62+.24*sin(a*47.+4.*sin(l*17.))+.2*sin(a*89.-l*21.);
 vec3 ring=mix(vec3(1.,.6,.09),vec3(.26,.86,.42),smoothstep(.2,.52,l));ring=mix(ring,vec3(.01,.12,.14),smoothstep(.5,.63,l));
 ring=ring*fibre*1.35+vec3(1.,.42,.06)*exp(-sq((l-.24)*11.))*.7;
 vec3 col=mix(white,ring,1.-smoothstep(.6,.64,l));
 float wide=1.-.6*creC.x+.12*creD.y;vec2 pup=slit>.5?vec2(q.x/(.1*wide),q.y/.47):vec2(q.x/(.27*wide),q.y/(.33*mix(1.,wide,.4)));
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
// A straight, tapered piece of a leg.
void blimb(inout vec4 c,vec2 p,vec2 a,vec2 b,float ra,float rb,float size){
 vec2 v=b-a;float len=max(length(v),1.);vec2 dir=v/len;vec2 q=p-a;float x=dot(q,dir),t=clamp(x/len,0.,1.),y=dot(q,vec2(-dir.y,dir.x)),r=mix(ra,rb,t),over=x-t*len;
 float dist=length(vec2(over,y))-r;if(dist>r+bAA)return;
 bput(c,vec3(.004,.008,.016),.7*(1.-smoothstep(0.,r*.7+1.,dist)));
 bput(c,bplates(x/bScale,y/r,dir,r/bScale,size),bmask(dist));
}
vec2 bpoint(int i){vec4 v=i<2?creP1:i<4?creP2:i<6?creP3:i<8?creP4:i<10?creP5:i<12?creP6:i<14?creP7:creP8;return (i&1)==0?v.xy:v.zw;}
void bwatcher(inout vec4 c,vec2 p){
 vec2 at=creA.zw;float s=bScale,far=length(p-at);
 for(int i=0;i<7;i++){
  vec2 b=bpoint(i),dir=baxis(b-at),a=at+dir*70.*s,ab=b-a;float len=max(length(ab),1.);dir=ab/len;vec2 q=p-a;
  float x=dot(q,dir),y=dot(q,vec2(-dir.y,dir.x)),u=clamp(x/len,0.,1.);
  if(x<-60.*s||x>len+40.*s||abs(y)>150.*s)continue;
  // A long S between the body and the hold: the ends stay where they are, the middle sways and pulls straight with the effort.
  float amp=(66.+24.*bwave(5.,float(i)*1.7)+16.*creD.z*bwave(37.,float(i)*2.3))*s*((i&1)==0?1.:-1.)*(1.-.7*creC.x)*sat(len/(330.*s));
  float bend=amp*sin(TAU*u)*sin(PI*u),slope=amp*(TAU*cos(TAU*u)*sin(PI*u)+PI*sin(TAU*u)*cos(PI*u))/len;
  float side=(y-bend)/sqrt(1.+slope*slope),r=s*(9.+38.*pow(1.-u,1.5)+2.5*sin(17.*u+float(i)-TAU*bPhase*9.)),over=x-u*len;
  float dist=length(vec2(over,side))-r;
  bput(c,vec3(.004,.008,.016),.72*(1.-smoothstep(0.,r*.8+2.,dist)));
  vec2 way=baxis(dir+vec2(-dir.y,dir.x)*slope);
  if(dist<bAA)bput(c,bplates(u*len/s,side/r,way,r/s,19.),bmask(dist));
  // The hold: a clenched pad with a pale ring.
  float pad=length(p-b)/(19.*s);if(pad<1.3){bput(c,vec3(.004,.008,.016),.8*(1.-smoothstep(.95,1.3,pad)));bput(c,bshell(mix(vec3(.4,.2,.07),vec3(.95,.85,.6),exp(-sq((pad-.62)*9.))),vec3((p-b)/(21.*s),sqrt(max(.05,1.-pad*pad*.82))),24.),1.-smoothstep(1.-bAA/(19.*s),1.,pad));}
 }
 if(far>235.*s)return;
 bput(c,vec3(.004,.008,.016),.85*(1.-smoothstep(130.*s,232.*s,far)));
 // Three rings of plates around the eye. They rise when it draws back.
 vec2 v=p-at;float a=atan(v.y,v.x+.00001)/TAU;
 for(int j=0;j<3;j++){
  float n=j==0?23.:j==1?19.:15.,x=(a+.012*bwave(3.,float(j)*2.)+.021*float(j))*n,f=fract(x)-.5,id=mod(floor(x),n);
  float outer=(182.-float(j)*21.+26.*creC.x+5.*bwave(4.,id*1.9)+7.*creD.y)*s,tip=outer*(1.-.16*pow(abs(f*2.),2.2));
  float dist=far-tip;if(dist>bAA)continue;
  vec3 base=mix(j==1?vec3(.36,.18,.07):vec3(.05,.2,.23),bTint*.4,.35)*(.75+.5*hash(vec2(id,float(j))));
  vec2 dir=v/max(far,1.);
  vec3 col=bshell(base,bnormal(vec2(.35*sin((far-outer)/(23.*s)),f*1.7),dir),26.);
  col*=(1.-smoothstep(.34,.5,abs(f)))*.75+.25;col+=vec3(.35,1.,.88)*.42*exp(-sq((far-tip+5.*s)/(3.2*s)));
  bput(c,col,bmask(dist));
 }
 beye(c,v/(104.*s*(1.+.02*bwave(7.,0.)+.09*creC.x)),104.*s,creB.zw,creC.y,0.);
}
void bweaver(inout vec4 c,vec2 p){
 vec2 at=creA.zw,belly=bpoint(8);float s=bScale;
 for(int i=0;i<8;i++){
  float k=i<4?-1.:1.;vec2 foot=bpoint(i),dir=baxis(foot-at),hip=at+dir*vec2(62.,48.)*s;
  // Knees are above the feet: that is what makes it a spider and not a star.
  vec2 knee=mix(hip,foot,.42)+vec2(k*42.,-120.-50.*creC.x)*s,ankle=mix(knee,foot,.69)+vec2(k*38.,-34.)*s;
  if(min(min(hip.y,knee.y),min(ankle.y,foot.y))>p.y+40.*s||max(hip.y,foot.y)<p.y-40.*s)continue;
  blimb(c,p,ankle,foot,13.*s,4.*s,13.);blimb(c,p,knee,ankle,19.*s,11.*s,17.);blimb(c,p,hip,knee,27.*s,17.*s,19.);
  float joint=length(p-knee)/(21.*s);if(joint<1.){bput(c,bshell(mix(vec3(.45,.22,.07),bTint*.5,.2),vec3((p-knee)/(23.*s),sqrt(max(.05,1.-joint*joint*.83))),24.),1.-smoothstep(1.-bAA/(21.*s),1.,joint));c.rgb+=vec3(1.,.9,.6)*exp(-sq(joint*4.))*.8*c.a;}
 }
 // The abdomen hangs behind and breathes.
 vec2 q=(p-belly)/(vec2(104.,136.)*s*(1.+.02*bwave(6.,0.)+.05*creD.y));float r=length(q),ab=bAA/(104.*s);
 bput(c,vec3(.004,.008,.016),.8*(1.-smoothstep(1.,1.35,r)));
 if(r<1.+ab){
  float x=(q.y+.42*q.x*q.x)*4.2,f=fract(x),id=floor(x);
  vec3 base=mix(mix(vec3(.07,.2,.3),vec3(.24,.08,.25),.5+.5*sin(id*2.1)),bTint*.45,.35)*(.75+.45*sin(q.x*46.+f*3.)*(1.-abs(q.x))+.2*hash(vec2(id,floor(q.x*17.))));
  base=mix(base,vec3(1.,.68,.22),exp(-sq((abs(q.x)-.3-.12*sin(id*1.7))*9.))*.85*step(abs(q.y),.75));
  vec3 col=bshell(base,vec3(q*.96,sqrt(max(.02,1.-.92*r*r))),22.)*(.45+.55*smoothstep(0.,.22,f));
  col+=(vec3(.3,1.,.85)*.6+bTint*creD.y*.8)*exp(-sq((f-.9)*11.))*(1.-r*r);
  bput(c,col,1.-smoothstep(1.-ab,1.+ab,r));
 }
 // Thorax, head and jaws.
 q=(p-at)/(vec2(98.,92.)*s);r=length(q);bput(c,vec3(.004,.008,.016),.7*(1.-smoothstep(1.,1.25,r)));
 if(r<1.05){float a=atan(q.y,q.x+.00001);float ray=abs(fract(a/TAU*14.)-.5);bput(c,bshell(mix(mix(vec3(.08,.3,.34),bTint*.45,.35),vec3(1.,.62,.22),exp(-sq((r-.68)*13.))*.8)*(.5+1.1*ray),vec3(q*.94,sqrt(max(.02,1.-.88*r*r))),26.)+vec3(.3,1.,.85)*.4*exp(-sq((r-.93)*20.)),1.-smoothstep(1.-bAA/(92.*s),1.,r));}
 vec2 head=at+(creB.zw*36.+vec2(0.,-54.))*s;
 for(int i=0;i<2;i++){
  float k=float(i)*2.-1.;vec2 jaw=head+vec2(k*40.,-40.)*s,mid=jaw+vec2(k*(17.+20.*creC.x),-34.)*s,tip=jaw+vec2(k*(-11.+36.*creC.x),-68.)*s;
  blimb(c,p,mid,tip,13.*s,3.*s,9.);blimb(c,p,jaw,mid,24.*s,14.*s,12.);
 }
 q=(p-head)/(vec2(112.,74.)*s);r=length(q);bput(c,vec3(.004,.008,.016),.7*(1.-smoothstep(1.,1.2,r)));
 if(r<1.05)bput(c,bshell(mix(mix(vec3(.08,.28,.34),bTint*.45,.3),vec3(1.,.66,.24),exp(-sq((abs(q.y+.34*q.x*q.x)-.55)*13.))*.8)*(.7+.45*cos(abs(q.x)*31.-q.y*7.)),vec3(q*.94,sqrt(max(.02,1.-.88*r*r))),30.),1.-smoothstep(1.-bAA/(74.*s),1.,r));
 for(int i=0;i<6;i++){
  float k=(i&1)==0?-1.:1.,n=float(i/2),e=n<.5?31.:n<1.5?16.:9.;
  beye(c,(p-head-vec2(k*(34.+31.*n),n*n*8.-8.)*s)/(e*s),e*s,creB.zw,creC.y,0.);
 }
}
void bserpent(inout vec4 c,vec2 p){
 float s=bScale,best=9.,along=0.,side=0.,wide=1.;vec2 dir=vec2(1.,0.);int held=-9;
 // One smooth curve through the middles between the points. From the tail to the head, so that a coil nearer to the head lies on top.
 vec2 C=bpoint(15),B,A;
 for(int i=14;i>=0;i--){
  B=bpoint(i);A=i==0?creA.zw:.5*(B+bpoint(i-1));vec2 from=A,to=i==14?C:.5*(B+bpoint(i+1));
  vec2 lo=min(min(from,to),B)-90.*s,hi=max(max(from,to),B)+90.*s;if(p.x<lo.x||p.y<lo.y||p.x>hi.x||p.y>hi.y)continue;
  vec2 ab=to-from;float t=clamp(dot(p-from,ab)/max(dot(ab,ab),1.),0.,1.);vec2 d1=2.*(B-from),d2=from-2.*B+to,e,g;
  for(int n=0;n<3;n++){e=from+t*(d1+t*d2)-p;g=d1+2.*t*d2;t=clamp(t-dot(e,g)/max(dot(g,g)+2.*dot(e,d2),1.),0.,1.);}
  e=p-(from+t*(d1+t*d2));g=baxis(d1+2.*t*d2);
  float u=i==0?t*1.5/16.:i==14?(14.5+1.5*t)/16.:(float(i)+.5+t)/16.;
  float r=s*(5.+59.*(1.-pow(u,2.2))*(.62+.38*min(1.,u*5.))),d=length(e)/r;
  if(d<best||(d<1.&&held-i>1)){best=d;along=u*1296.;side=dot(e,vec2(-g.y,g.x))/r;wide=r;dir=g;held=i;}
 }
 bput(c,vec3(.004,.008,.016),.75*(1.-smoothstep(1.,1.5,best)));
 if(best<1.+bAA/wide){
  // Scales in offset rows, fixed to the body, with saddles down the back.
  float w=asin(clamp(side,-.999,.999)),rows=w*4.2,row=floor(rows+.5),x=along/15.+.5*mod(row,2.),f=fract(x),g=rows-row,id=floor(x);
  float edge=f-.32*g*g*4.;float diamond=abs(fract(along/108.)-.5)*2.+abs(w)*.8;
  vec3 base=mix(vec3(.04,.2,.2),vec3(.02,.045,.09),1.-smoothstep(.62,.7,diamond));base=mix(base,vec3(.95,.6,.17),exp(-sq((diamond-.78)*11.))*.75);
  base=mix(base,bTint*.45,.32)*(.75+.5*hash(vec2(id,row)));base=mix(base,vec3(.5,.62,.48),smoothstep(1.15,1.45,abs(w))*.5);
  vec3 col=bshell(base,bnormal(vec2((f-.5)*.45,side),-dir),28.);
  col*=.45+.55*smoothstep(0.,.26,min(edge+.15,1.));col+=vec3(.35,1.,.86)*.2*exp(-sq((f-.86)*8.))*(1.-side*side);
  col+=bTint*creD.y*.7*exp(-sq(side*2.4))*(.5+.5*sin(along*.03+TAU*bPhase*20.));
  bput(c,col,bmask((best-1.)*wide));
 }
 vec2 h=vec2(cos(creB.y),sin(creB.y)),v=(p-creA.zw)/s;v=vec2(dot(v,h),dot(v,vec2(-h.y,h.x)));vec2 q=vec2(v.x,abs(v.y));if(length(v)>270.)return;
 // The tongue, then the hood, the head and its two eyes.
 float out1=smoothstep(.55,1.,bwave(9.,0.))+creC.x,tx=clamp(v.x,60.,96.+62.*min(out1,1.)),reach=96.+62.*min(out1,1.);
 float tongue=length(vec2(v.x-tx,v.y-5.*sin(tx*.09+TAU*bPhase*90.)*out1))-3.;tongue=min(tongue,line(q,vec2(reach,3.),vec2(reach+30.*min(out1,1.)+1.,16.))-2.2);bput(c,vec3(1.,.16,.3),(1.-smoothstep(-bAA/s,bAA/s,tongue))*step(.01,out1));
 float flare=46.+58.*creC.x,hood=length(vec2((v.x+78.)/104.,v.y/(62.+flare*.75)))-1.;
 bput(c,vec3(.004,.008,.016),.75*(1.-smoothstep(0.,.28,hood)));
 if(hood<.03){float rib=abs(fract(atan(q.y,q.x+190.)*11.)-.5);vec3 col=bshell(mix(mix(vec3(.07,.32,.33),vec3(.75,.36,.1),smoothstep(.25,.95,q.y/(62.+flare*.75))),bTint*.4,.3)*(.6+.8*rib),vec3(vec2(-h.y,h.x)*v.y/135.,sqrt(max(.05,1.-sq(q.y/135.)))),24.);col+=vec3(.35,1.,.86)*.5*exp(-sq((hood+.03)*34.));col+=vec3(1.,.7,.25)*.55*exp(-sq((length(vec2(v.x+88.,q.y-52.-flare*.3))-15.)/4.));bput(c,col,1.-smoothstep(-.02,.0,hood));}
 float taper=mix(74.,40.,smoothstep(-40.,112.,v.x)),skull=length(vec2((v.x-14.)/112.,v.y/taper))-1.;
 bput(c,vec3(.004,.008,.016),.7*(1.-smoothstep(0.,.22,skull)));
 if(skull<.03){
  vec2 k=vec2((v.x-14.)/112.,v.y/taper);float rows=v.y/13.,row=floor(rows+.5),f=fract(v.x/17.+.5*mod(row,2.));
  vec3 base=mix(vec3(.05,.21,.2),vec3(.95,.6,.18),exp(-sq((q.y-26.+.16*v.x)/6.))*.7);base=mix(base,bTint*.42,.3)*(.72+.45*smoothstep(0.,.35,f));
  vec3 n0=vec3(h*k.x+vec2(-h.y,h.x)*k.y,0.)*.95;n0.z=sqrt(max(.03,1.-dot(n0.xy,n0.xy)));
  vec3 col=bshell(base,n0,32.);col*=1.-.85*exp(-sq(length(vec2(v.x-104.,q.y-15.))/5.5));bput(c,col,1.-smoothstep(-.02,.0,skull));
 }
 // The gaze is in the picture; the head turns under it.
 vec2 e=vec2(28.,46.);for(int i=0;i<2;i++){float k=float(i)*2.-1.;vec2 z=(v-vec2(e.x,k*e.y))/27.;beye(c,h*z.x+vec2(-h.y,h.x)*z.y,27.*s,creB.zw,creC.y,1.);}
}
void main(){
 vec2 uv0=vec2(gl_FragCoord.x/resolution.x,1.-gl_FragCoord.y/resolution.y);frag=vec4(0.);
 // The white mask and the outline are for aiming the projector: nothing stands on them.
 if(show.z>.5)return;
 vec4 mask=texture(atlas,vec2(uv0.x,uv0.y*2./3.));float on=creA.y*(creC.z>.5?mask.r*(1.-mask.g):1.);if(on<=0.)return;
 // The edge vignette of tree.glsl.
 vec2 rim=min(uv0,1.-uv0)*vec2(16./9.,1.);float vig=backC.w>.001?sm(0.,backC.w,rim.x)*sm(0.,backC.w,rim.y):1.;
 bScale=max(creB.x,.05);bAA=max(.6,960./resolution.x);bPhase=creC.w;bTint=mix(vec3(.18,.75,.72),backC.rgb,min(1.,dot(backC.rgb,vec3(1.))*2.));
 vec4 c=vec4(0.);vec2 p=uv0*vec2(1920.,1080.);int kind=int(creA.x+.5);
 if(kind==1)bwatcher(c,p);else if(kind==2)bweaver(c,p);else bserpent(c,p);
 if(c.a<=0.)return;
 frag=vec4(min(max(c.rgb/c.a,vec3(0.))*creD.x*vig,vec3(1.))*show.w,1.)*c.a*on;
}
