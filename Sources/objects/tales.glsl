// The ten stories, see tales.js for what happens when. As the looks in effects.glsl they are told where on a surface they are and what the object does, and never what kind of object that is. Whatever has no part in a story is black.
float seg(vec2 p,vec2 a,vec2 b){vec2 d=b-a,q=p-a;return length(q-d*clamp(dot(q,d)/max(dot(d,d),.0001),0.,1.));}
/** A sign of a script nobody knows: a bent stroke over three heights and two loose ones, in a box of −.6 to .6 by −1 to 1. */
float sign_(vec2 p,int set,int n){
 float d=9.;vec2 last=vec2(floor(dice(set,n,1)*3.)*.5-.5,-.95);
 for(int j=1;j<4;j++){float col=floor(dice(set,n,j+3)*3.)*.5-.5;vec2 next=vec2(abs(col-last.x)<.1&&j==2?-last.x+.25:col,-.95+.6333*float(j));d=min(d,seg(p,last,next));last=next;}
 for(int j=0;j<2;j++){float y=-.6+1.1*float(j)+.2*dice(set,n,j+9),s=dice(set,n,j+13)<.5?-1.:1.;d=min(d,dice(set,n,j+17)<.5?seg(p,vec2(s*.62,y-.18),vec2(s*.62,y+.24)):seg(p,vec2(s*.30,y),vec2(s*.72,y)));}
 return d;
}
vec3 taleHunt(Surf S){
 float fine=comb(S),r=length(S.rel);vec3 c=vec3(0);
 if(S.more.x<0.){
  // One lamp in the dark: a hot core, and the leaflets around it catch some of its light.
  float d=length(S.at-S.act.zw),a=-S.more.x;c+=vec3(1.,.98,.92)*a*(2.6*bell(d,20.)+.9*bell(d,46.)*(.4+.6*fine)+.30*bell(d,120.)*fine*fine);
  float code=S.more.y,w=floor(code)-1.;if(w>=0.&&abs(S.id-w)<.5&&!S.stem){float f=fract(code),way=f<.5?1.:-1.,at=(f<.5?f:f-.5)*2.,behind=(at-S.u)*way;c+=vec3(.55,.80,1.)*min(a,1.)*comet2(behind,.16)*bell(S.side,6.)*.9;}
 }else if(S.more.x>.0005){
  // Caught: the eye shuts and lets go of a ring.
  float t=S.more.x,f=.10+.62*t,ring=bell(r-f,.045+.03*t),wake=comet2(f-r,.30);c+=(vec3(1.,.05,.50)*(ring*1.5+wake*.5*fine)+vec3(1.,.75,.95)*bell(r-f,.018)*1.1)*(.45+.55*fine)*(1.-smoothstep(1.7,2.9,t));
 }
 if(S.more.w<.5&&!S.stem)c+=slit(S,S.more.z,vec3(1.,.78,.22))*smoothstep(0.,.013,S.more.z);
 return c;
}
vec3 taleMind(Surf S){
 float v=S.act.z,one=S.more.x,fine=comb(S),r=S.stem?1.2+S.u:length(S.rel),reach=.25+1.35*v,rib=S.stem?0.:bell(S.side,3.2),x=abs(S.side)/max(12.,S.wide);
 // Alone each breathes in violet, at its own pace; together all of them in gold.
 vec3 dye=one<.5?mix(vec3(.42,.07,1.),vec3(1.,.05,.22),2.*one):mix(vec3(1.,.05,.22),vec3(1.,.50,.06),2.*one-1.),c=dye*(rib*1.3+fine*fine*bell(x-.25,.4)*.62)*(.22+v)*(1.-smoothstep(reach-.30,reach+.12,r));
 c+=mix(dye,vec3(1.,.86,.55),.6)*bell(r-reach,.05)*(.3+.7*fine)*v*one*1.2;
 if(S.stem)c=dye*.16*v*fine;
 if(S.more.w<.5&&!S.stem)c+=slit(S,S.more.z,vec3(1.,.60,.10));
 return c;
}
vec3 taleSign(Surf S){
 float b=S.act.y,fine=comb(S);int set=int(S.act.z+.5),part=int(S.act.w+.5);vec3 gold=vec3(1.,.74,.05),red=vec3(1.,.20,.02),c=vec3(0);if(b<0.)return c;
 float go=smoothstep(10.5,15.4,b);
 if(part<2){
  int n=int(floor(b/2.));float up=b-2.*float(n);
  if(S.stem){
   if(b<8.){float w=max(10.,S.wide*.92),f=smoothstep(0.,1.9,up)*1.1-.05,y=(f-S.u)*S.len;vec2 p=vec2(S.side/w,y/(w*3.4));float d=sign_(p,set,n),head=1.-smoothstep(1.6,2.,up);
    c+=(n%2==0?gold:red)*((1.-smoothstep(.15,.27,d))*1.8*step(abs(p.y),1.3)+comet2(-y/S.len,.30)*.55*fine)*head;}
   return c;
  }
  // Eight sectors, two opposite ones for each sign, and the second is the mirror of the first.
  float r=length(S.rel),a=atan(S.rel.x,-S.rel.y)/TAU*8.,s=floor(a+.5),l=(a-s)*TAU/8.;int k=int(mod(s,8.)),i=k%4;float land=b-2.*float(i+1),out_=.60+go*1.1;
  // Without a trunk the sign comes in from the ends of the leaves.
  if(S.more.x<.5&&b<8.&&(k==0||k==4)){float f=mix(1.55,.66,smoothstep(0.,1.9,up));vec2 p=vec2(r*sin(l),f-r*cos(l))/.27;if(k==4)p.x=-p.x;c+=gold*(1.-smoothstep(.13,.22,sign_(p,set,n)))*.5*(1.-smoothstep(1.6,2.,up))*(.4+.6*fine);}
  if(land>=0.){
   vec2 p=vec2(r*sin(l),out_-r*cos(l))/vec2(.26,.31);if(k>3)p.x=-p.x;float d=sign_(p,set,i),hot=exp(-2.6*land)+1.1*exp(-2.2*max(0.,b-8.))*step(8.,b);
   vec3 dye=i%2==0?gold:red;
   // With every sign that lands, two points of a star are drawn around the middle, from its hollows to its ends: eight when the seal is closed.
   float X=r*cos(l),H=abs(r*sin(abs(l))+.34*X-.13),drawn=step(X,mix(.17,.40,smoothstep(0.,1.4,land)));c+=(dye*(bell(H,.013)*1.5+bell(H,.05)*.30*fine)+vec3(1.,.93,.7)*bell(H,.006)*(.45+hot))*drawn*(1.-smoothstep(.45,.95,go));
   c+=(dye*(1.-smoothstep(.085,.15,d))*(.6+.4*fine)*1.5+dye*bell(d,.30)*.20*fine+vec3(1.,.93,.7)*(1.-smoothstep(.04,.10,d))*hot*.9)*(1.-smoothstep(.45,.95,go));
  }
  // The seal is closed: a line around it, once.
  if(b>=8.)c+=gold*bell(r-.30-.05*(b-8.),.02)*exp(-1.3*(b-8.))*1.4;
 }
 // It goes out along the leaves: only their ribs and ends carry it on, over the rest of the stage too.
 if(b>=10.4&&!S.stem){float r=length(S.rel),f=-.1+1.75*go,d=f-r;c+=(gold*bell(d,.05)*(.3+.7*fine)+red*comet2(d,.35)*(bell(S.side,3.)+.35*fine*fine))*1.1*(1.-smoothstep(.75,1.,go))*smoothstep(0.,.06,go);}
 return c;
}
vec3 taleNerve(Surf S){
 vec3 c=vec3(0),V=vec3(.52,.10,1.),W=vec3(.93,.84,1.);if(S.stem)return c;float along=S.u*S.len,fine=comb(S),pack=S.more.w,f1=floor(pack)/64.,f2=fract(pack);
 for(int k=0;k<2;k++){
  float rib=(k==0?S.act.y:S.act.w)-1.,t=k==0?S.act.z:S.more.x,node=k==0?f1:f2;if(rib<0.||abs(S.id-rib)>.5||t<0.||t>3.6)continue;
  float a=1.-smoothstep(1.9,3.4,t),front=t<.8?node*smoothstep(0.,.8,t):t<1.05?node:node+(1.05-node)*smoothstep(1.05,1.75,t),tw=floor(ear[0].z*2.);
  // It never runs straight: a bend every few pixels, and another one with every half beat.
  float cell=along/26.,j0=dice(int(floor(cell)),int(tw),k)-.5,j1=dice(int(floor(cell))+1,int(tw),k)-.5,jag=mix(j0,j1,fract(cell))*min(20.,S.wide*.5)*smoothstep(0.,.1,S.u),x=S.side-jag,lit=step(S.u,front);
  c+=lit*a*(V*(bell(x,9.)*1.0+bell(x,26.)*.28*fine)+W*bell(x,2.8)*(.7+.9*exp(-2.*t)));
  c+=W*bell(S.u-front,.03)*bell(x,10.)*1.9*a*step(t,1.9);
  float knot=smoothstep(.65,.85,t)*a;c+=(V*bell(length(vec2((S.u-node)*S.len,S.side)),34.)*.9+W*bell(length(vec2((S.u-node)*S.len,S.side)),12.)*1.4)*knot*(t<1.05?1.:.5);
  // Twigs: where the light has passed, it jumps out along a leaflet, three times on its way, and each is gone before the rib is.
  for(int j=0;j<3;j++){float uj=.16+.24*float(j)+.14*dice(int(rib),j,k+11),sd=dice(int(rib),j,k+17)<.5?-1.:1.,s=x*sd,far=(front-uj)*S.len*1.6;if(far<=0.||s<=0.)continue;
   float d=abs(along-uj*S.len-.62*s-5.*(dice(int(s/14.),int(tw),j)-.5)),tip=bell(s-min(far,S.wide),7.);c+=(V*bell(d,6.5)+W*(bell(d,2.)*.8+tip*bell(d,5.)*1.2))*step(s,far)*a*(1.-smoothstep(1.2,2.6,t))*(1.-smoothstep(.7,1.,s/max(12.,S.wide)));}
  // The fork: two ways out along the leaflets.
  float q=along-node*S.len,run_=(t-1.05)*S.len*.55;if(q>0.&&t>1.05){float br=abs(abs(S.side)-.55*q-4.*(j0+.5));c+=(V*bell(br,7.)+W*bell(br,2.2)*.7)*step(q,run_)*a*(1.-smoothstep(.75,1.,abs(S.side)/max(12.,S.wide)));}
 }
 float e=S.more.y-1.,t=S.more.z;if(e>=0.&&abs(S.id-e)<.5&&t>0.&&t<2.2){float a=1.-smoothstep(1.1,2.,t),f=1.-.95*smoothstep(.15,1.2,t);c+=V*.8*(bell(S.side,8.)*step(f,S.u)*a+bell(length(vec2((S.u-1.)*S.len,S.side)),46.)*(1.-smoothstep(.2,1.3,t))*(.5+.5*fine)*1.5)+W*bell(S.u-f,.03)*bell(S.side,8.)*a;}
 return c;
}
vec3 taleSea(Surf S){
 if(S.stem)return vec3(0);float t=S.act.y,near=S.act.z,fine=comb(S),isle=bell(cycleDist(S.turn-S.act.w),.17);if(isle<.02)return vec3(0);vec3 c=vec3(0);
 // Plankton on the shadow side of a leaf: every dot has its cell, drifts through it, and glows when it likes. Bass draws them to one line.
 float along=S.u*S.len,shade=smoothstep(-.12,.14,S.side/max(12.,S.wide));
 for(int j=0;j<3;j++){
  float J=float(j),size=26.+12.*J,q=(along-t*(2.2+1.1*J))/size,lane=S.side/size;vec2 cell=vec2(floor(q),floor(lane));int a=int(cell.x)+97*j,b=int(cell.y)+31*int(S.id+.5);
  if(dice(a,b,3)>.72)continue;vec2 at=vec2(.25+.5*dice(a,b,5),.25+.5*dice(a,b,7))+.14*vec2(sin(t*.7+6.*dice(a,b,9)),cos(t*.55+6.*dice(a,b,11)));at.y=mix(at.y,.5,near*.8);
  float d=length((vec2(fract(q),fract(lane))-at)*size),glow=pow(.5+.5*sin(t*.8+6.283*dice(a,b,13)),2.),white=step(.75,dice(a,b,15));
  c+=(mix(vec3(.02,.85,.72),vec3(.55,1.,.92),white)*bell(d,3.2+2.6*dice(a,b,17))*1.7+vec3(.01,.38,.42)*bell(d,13.)*.55)*(.18+.82*glow);
 }
 c+=vec3(.0,.16,.20)*fine*fine*(.25+.35*near*bell(S.side-S.wide*.38,S.wide*.25));
 return c*isle*shade*smoothstep(.02,.14,S.u)*1.25;
}
vec3 taleArms(Surf S){
 if(S.stem)return vec3(0);float u=S.act.y,fine=comb(S),many=max(1.,S.many),nth=floor(S.turn*(many-1.)+.5),k=mod(nth-S.act.z+4.*many,many);if(k>2.5)return vec3(0);
 float v=u-.5*k,a=smoothstep(0.,.25,v)*(1.-smoothstep(2.2,2.9,v));if(a<=0.)return vec3(0);
 float bend=S.wide*.60*S.act.w*sin((S.u*1.6-v*.9)*3.14159)*sin(clamp(S.u,0.,1.)*3.14159),x=S.side-bend,w=max(7.,S.wide*.26)*mix(1.15,.45,S.u),reach=step(S.u,smoothstep(0.,.9,v)*1.1);
 vec3 c=(vec3(.01,.52,.34)*bell(x,w)*(.45+.55*fine)+vec3(.30,1.,.72)*bell(x-w*.35,w*.22)*.7+vec3(0.,.20,.16)*bell(x,w*2.2)*fine)*reach;
 // Ovals of light squeeze through: the arm is thicker where one is.
 float head=smoothstep(0.,1.9,v)*1.2;for(int j=0;j<4;j++){float at=head-.14*float(j),y=(S.u-at)*S.len;if(at<.02)continue;float o=length(vec2(y/(w*1.9),x/(w*1.12)));c+=(vec3(.80,1.,.90)*(1.-smoothstep(.55,.95,o))*1.5+vec3(.10,1.,.60)*bell(o-1.,.16)*.8)*(1.-.2*float(j));}
 return c*a;
}
vec3 taleSilver(Surf S){
 if(S.stem)return vec3(0);float b=S.act.y,many=max(1.,S.many),nth=floor(S.turn*(many-1.)+.5),fine=comb(S),w=max(12.,S.wide),ends=smoothstep(.02,.16,S.u)*smoothstep(1.02,.82,S.u);vec3 c=vec3(0);
 float off=w*.36*S.act.z*sin(S.u*5.2-b*.55+nth)*(.55+.45*sin(b*.39+nth))*ends;
 if(mod(nth+S.act.w,3.)<.5){
  // A strand that swells and thins as it flows: bright along its upper side, dark where the horizon would be, and grey below. Two lights run down it, one slower than the other.
  float thick=w*(.40+.13*sin(S.u*8.-b*.9+nth)+.08*sin(S.u*15.-b*1.7))*ends,n=(S.side-off)/max(1.,thick),in_=smoothstep(1.,.78,abs(n));
  float metal=.16+.95*bell(n+.46,.20)+.42*bell(n-.50,.26)-.14*bell(n-.02,.16),run_=0.;
  for(int j=0;j<2;j++){float J=float(j),at=fract((b*(j==0?.105:.068)+J*.5+nth*.21)/1.3)*1.3-.15,d=S.u-at;run_+=exp(-pow(abs(d)/(d<0.?.24:.07),2.));}
  c+=(vec3(.42,.55,.70)*max(0.,metal)*(.30+1.25*run_)+vec3(1.)*bell(n+.46,.13)*run_*1.2)*in_*(.72+.28*fine);
  // And a glint that crosses it from the root to the end, once in a bar, each strand in its turn.
  float g=fract(b*.25+nth*.37)*1.5-.25,gd=S.u-g,glint=exp(-pow(gd/(gd<0.?.17:.04),2.));c+=(vec3(.70,.85,1.)*bell(n+.15,.60)*1.1+vec3(1.)*bell(n+.46,.17)*1.7)*glint*in_;
 }
 // The drop: it stretches towards the tip, tears off, and is gone.
 float t=S.more.x;if(t>0.&&t<5.&&S.more.y>.5&&abs(S.id-S.more.y+1.)<.5){
  float R=clamp(w*.62,10.,60.),f=mix(.06,.80,smoothstep(0.,2.8,t))+.55*smoothstep(3.,4.2,t),torn=smoothstep(2.7,3.3,t),y=(S.u-f)*S.len,x=S.side,l=R*mix(1.9,1.2,torn);
  float r=length(vec2(x/R,y/l)),neck=S.u<f?(1.-torn)*exp(y/(S.len*.6)):0.,ball=smoothstep(1.,.86,r),edge=bell(r-.80,.13);
  c=c*(1.-ball)+vec3(.45,.58,.74)*(ball*(.20+.55*bell(x/R+.4,.30))+edge*.9)+vec3(1.)*bell(length(vec2(x/R+.34,y/l-.22)),.26)*1.6+(vec3(.5,.62,.78)*bell(x,R*.20)+vec3(1.)*bell(x+R*.07,R*.07))*neck*.9*step(.86,r);
 }
 return c*1.3;
}
vec3 taleShift(Surf S){
 float t=S.act.y,fine=comb(S);if(S.stem||t<0.)return vec3(0);
 float part=smoothstep(.2,2.,t)*(1.-smoothstep(2.72,3.,t)),end=mix(.30,1.12,smoothstep(0.,2.6,t)),one=smoothstep(2.9,3.,t),w=max(12.,S.wide),shape=sqrt(max(0.,sin(3.14159*clamp(S.u*.92+.05,0.,1.)))),l=max(2.6,w*.055);
 // Three outlines of the leaf, one for each colour, that part sideways; on the accent they are one again, and white.
 vec3 c=vec3(0);float at=w*shape*.52;for(int k=0;k<3;k++){float d=abs(S.side-(float(k)-1.)*part*w*.40)-at;c[k]=bell(d,l*1.25)+.20*bell(d,l*4.)*fine;}
 c=mat3(1.,.03,.02, .05,1.,.12, .02,.10,1.)*c;float flash=one*exp(-2.4*max(0.,t-3.));
 return c*step(S.u,end)*(1.15-.45*one+.9*flash)*(1.-smoothstep(3.7,4.9,t))*smoothstep(0.,.3,t)+vec3(.9,.95,1.)*bell(S.u-end,.02)*fine*.7*(1.-one);
}
vec3 taleRain(Surf S){
 if(S.stem)return vec3(0);float m=S.act.y,many=S.act.z,back=S.act.w,w=max(12.,S.wide),x=abs(S.side),lane_=(S.u*S.len-.62*x)/15.,lane=floor(lane_);
 float h=S.roll<.5?S.roll*.32:.16+(S.roll-.5)*.98;vec3 dye=clamp(abs(fract(h+vec3(0.,.6666667,.3333333))*6.-3.)-1.,0.,1.);dye=pow(dye,vec3(1.6))+.01;
 int id=int(lane)+int(S.id+.5)*61+(S.side>0.?7:0);float len=w*1.5,q=x/len-m*.30+dice(id,3,1),drop=floor(q),f=fract(q);if(dice(id,int(drop),5)>many)return dye*.02*comb(S);
 // A drop with a tail behind it, on a leaflet, from the rib to the edge.
 float tail=exp(-(1.-f)*5.5)*smoothstep(0.,.05,1.-f),head=bell(1.-f-.05,.05),in_=bell(fract(lane_)-.5,.27);
 return (mix(dye,vec3(1.),.5*back)*tail*1.1+(dye+.35)*head*1.2)*in_*smoothstep(1.35,.85,x/w)*smoothstep(.03,.12,S.u)*1.35;
}
vec3 taleGods(Surf S){
 float v=S.act.z,fine=comb(S),r=S.stem?1.:length(S.rel),rib=S.stem?0.:bell(S.side,2.4);vec3 sea=vec3(.03,.42,.38);
 // Arcs like the folds of a closed lid, and ribs that rise and sink with the breath.
 float q=length(S.rel*vec2(.82,1.35)),fold=bell(cycleDist(q*5.+.12*v),.13)*smoothstep(.16,.26,q)*(1.-smoothstep(.62,.95,q));
 vec3 c=sea*(rib*(.10+.42*v)+fine*fine*.10*v)*(1.-smoothstep(.5+.8*v,.9+.8*v,r))+vec3(.10,.62,.56)*fold*fine*(.12+.42*v);if(S.stem)c=sea*.05*fine*v;
 if(S.more.w<.5&&!S.stem)c+=slit(S,S.more.z,vec3(.35,.85,1.))*(.4+.6*smoothstep(.01,.05,S.more.z));
 return c;
}
vec3 tale(int id,Surf S){
 vec3 c=S.act.x<=.001?vec3(0):id==24?taleNerve(S):id==25?taleSea(S):id==26?taleArms(S):id==27?taleSilver(S):id==28?taleShift(S):id==29?taleRain(S):id==30?taleHunt(S):id==31?taleMind(S):id==32?taleGods(S):taleSign(S);
 // All together, for as long as somebody asks for it, by a focus or an impulse: every rib has light.
 c=c*S.act.x+vec3(1.,.72,.30)*ear[1].w*(bell(S.side,3.6)*.9+.30*pow(comb(S),2.))*(S.stem?.25:1.);
 return c*fxSound.w*(.62+.38*fxSound.z);
}
