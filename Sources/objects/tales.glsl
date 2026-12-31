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
  float d=length(S.at-S.act.zw),a=-S.more.x;c+=vec3(1.,.98,.94)*a*(3.4*bell(d,27.)+1.1*bell(d,58.)*(.4+.6*fine))+vec3(.35,.80,1.)*a*.34*bell(d,150.)*fine*fine;
  float code=S.more.y,w=floor(code)-1.;if(w>=0.&&abs(S.id-w)<.5&&!S.stem){float f=fract(code),way=f<.5?1.:-1.,at=(f<.5?f:f-.5)*2.,behind=(at-S.u)*way;float thin=mix(4.,24.,exp(-max(behind,0.)*3.6));c+=(vec3(.02,.72,1.)*bell(S.side,thin)*(.6+.4*fine)*1.7+vec3(.75,.97,1.)*bell(S.side,thin*.3)*.9)*min(a,1.)*comet2(behind,.34);}
 }else if(S.more.x>.0005){
  // Caught: the eye shuts and lets go of a ring.
  float t=S.more.x,f=.10+.62*t,ring=bell(r-f,.045+.03*t),wake=comet2(f-r,.30);c+=(vec3(1.,.05,.50)*(ring*1.5+wake*.5*fine)+vec3(1.,.75,.95)*bell(r-f,.018)*1.1)*(.45+.55*fine)*(1.-smoothstep(1.7,2.9,t));
 }
 c+=vec3(.30,.015,.12)*fine*fine*.16*smoothstep(0.,1.5,S.act.y)*(1.-smoothstep(13.5,15.2,S.act.y));
 // The echo of the catch goes out over the neighbours, and gets thinner.
 float e=S.act.y-13.3;if(e>0.&&e<2.5){float far=length(S.at-S.act.zw)-160.-330.*e;c+=vec3(1.,.10,.52)*(bell(far,34.-6.*e)*(.35+.65*fine)+.20*comet2(-far,90.)*fine*fine)*1.15*smoothstep(0.,.3,e)*(1.-smoothstep(1.2,2.4,e));}
 if(S.more.w<.5&&!S.stem)c+=slit(S,S.more.z,vec3(1.,.78,.22))*smoothstep(0.,.013,S.more.z);
 return c;
}
vec3 taleMind(Surf S){
 float v=S.act.z,one=S.more.x,fine=comb(S),r=S.stem?1.2+S.u:length(S.rel),reach=.25+1.35*v,rib=S.stem?0.:bell(S.side,3.2),x=abs(S.side)/max(12.,S.wide);
 // Alone each breathes in violet, at its own pace; together all of them in gold.
 vec3 dye=one<.5?mix(vec3(.42,.07,1.),vec3(1.,.05,.22),2.*one):mix(vec3(1.,.05,.22),vec3(1.,.50,.06),2.*one-1.),c=dye*(rib*1.3+fine*fine*bell(x-.25,.4)*.62)*(.22+v)*(1.-smoothstep(reach-.30,reach+.12,r));
 c+=mix(dye,vec3(1.,.86,.55),.6)*bell(r-reach,.05)*(.3+.7*fine)*v*one*1.2;
 c+=vec3(1.,.04,.14)*(bell(r-reach*.62,.07)*1.1+.12*fine)*(.35+.65*fine)*one*v;
 if(S.stem)c=dye*(.16+.20*one)*v*fine;
 if(S.more.w<.5&&!S.stem)c+=slit(S,S.more.z,vec3(1.,.60,.10));
 return c;
}
/** A seal for a crown: a star of eight rays around rings. Two opposite rays come up on each second beat; it is closed on the eighth. Between the rings, the star and its outline it stays dark. b: beats; much: how bright; big: how far the rays reach. */
vec3 star(Surf S,float b,float much,float big){
 if(b<1.9)return vec3(0);float r=length(S.rel)/big,a=atan(S.rel.x,-S.rel.y)/TAU*8.,s=floor(a+.5),l=(a-s)*2.,fine=comb(S);int i=int(mod(s,8.))%4;float land=b-2.*float(i+1),shut=max(0.,b-8.),closed=smoothstep(0.,.3,b-8.);vec3 hot=vec3(1.,.52,.10),amber=vec3(1.,.27,.015),wine=vec3(.62,.012,.03),c=vec3(0);
 if(land>0.&&r<1.6){
  // The edge of a ray, in the frame of its own sector: a line from its point to the valley beside it.
  float tip=mix(.62,1.,smoothstep(0.,.6,land)),on=smoothstep(0.,.18,land),flash=exp(-2.2*land)+.8*exp(-1.6*shut)*closed;
  vec2 p=r*vec2(abs(sin(l*TAU/16.)),cos(l*TAU/16.)),A=vec2(0.,tip),B=.53*vec2(.38268,.92388),d=B-A;float side=(d.x*(p.y-A.y)-d.y*(p.x-A.x))/length(d),in_=smoothstep(.0,.02,-side)*step(.40,r);
  float line=bell(side,.021),halo=bell(side,.060);
  c+=on*((hot*line*1.5+amber*halo*.42)*step(.40,r)+wine*in_*(.03+.14*fine*fine)+amber*in_*bell(side+.080,.013)*.38);
  // Two lights in each ray, one behind the other.
  c+=on*(vec3(1.,.80,.50)*(bell(length(p-vec2(0.,.60)),.040)*1.8+bell(length(p-vec2(0.,.755)),.024)*1.3)+amber*bell(length(p-vec2(0.,.60)),.085)*.6)*(1.+.6*flash);
  c+=on*flash*amber*in_*fine*.45;
 }
 // The rings in its heart, and dots around it once it is closed.
 float up=smoothstep(1.9,2.3,b);c+=up*(hot*bell(r-.340,.014)*1.1+wine*(1.-smoothstep(.27,.29,r))*smoothstep(.10,.13,r)*(.30+.30*fine)+amber*bell(r-.205,.012)*.7+vec3(.80,.95,.62)*bell(r-.080,.017)*.8+vec3(1.,.9,.7)*bell(r,.026)*1.3);
 c+=closed*wine*.9*bell(r-1.10,.014)*smoothstep(.1,.5,cos(a/8.*TAU*36.+.6*b));
 return c*much;
}
vec3 taleSign(Surf S){
 float b=S.act.y,fine=comb(S);int set=int(S.act.z+.5),part=int(S.act.w+.5);vec3 gold=vec3(1.,.43,.012),red=vec3(1.,.15,.01),c=vec3(0);if(b<0.)return c;
 float go=smoothstep(10.5,15.4,b);
 if(part<1){
  int n=int(floor(b/2.));float up=b-2.*float(n);
  if(S.stem){
   if(b<8.){float w=max(10.,S.wide*.92),f=smoothstep(0.,1.9,up)*1.1-.05,y=(f-S.u)*S.len;vec2 p=vec2(S.side/w,y/(w*3.4));float d=sign_(p,set,n),head=1.-smoothstep(1.6,2.,up);
    c+=(n%2==0?gold:red)*((1.-smoothstep(.15,.27,d))*1.8*step(abs(p.y),1.3)+comet2(-y/S.len,.30)*.55*fine)*head;}
   return c;
  }
  // Without a trunk the sign comes in from the ends of the leaves.
  float r=length(S.rel),a=atan(S.rel.x,-S.rel.y);
  if(S.more.x<.5&&b<8.){float s=floor(a/TAU*2.+.5),l=a-s*TAU*.5,f=mix(1.55,.80,smoothstep(0.,1.9,up));vec2 p=vec2(r*sin(l),f-r*cos(l))/.27;c+=gold*(1.-smoothstep(.13,.22,sign_(p,set,n)))*.5*(1.-smoothstep(1.6,2.,up))*(.4+.6*fine);}
  c+=star(S,b,1.15,.73)*(1.-smoothstep(.45,.95,go));
 }else if(b>=.8){
  // The neighbours hear it: the one that answers builds the same seal, smaller and a moment later; the others have theirs when it is closed. Each new pair of rays sends a thin ring over them.
  float up=mod(b,2.)-.35,r=S.stem?9.:length(S.rel),f=.15+.95*max(up,0.),on=smoothstep(0.,.15,up)*(1.-smoothstep(.9,1.6,up))*(1.-smoothstep(10.,10.6,b));
  c+=(mix(red,gold,.35)*bell(r-f,.05)*(.35+.65*fine)*.8+red*comet2(f-r,.22)*fine*fine*.25)*on;
  if(S.stem)c+=red*bell(S.side,S.wide*.55)*fine*(.08+.45*bell(cycleDist(S.u*.6-b*.25),.12))*smoothstep(1.,3.,b)*(1.-smoothstep(9.8,11.,b));
  else if(part==1||b>=8.)c+=star(S,b,1.,.68)*(1.-smoothstep(.45,.95,go));
 }
 // It goes out along the leaves: only their ribs and ends carry it on, over the rest of the stage too.
 if(b>=10.4&&!S.stem){float r=length(S.rel),f=-.1+1.75*go,d=f-r;c+=(gold*bell(d,.06)*(.3+.7*fine)+red*comet2(d,.35)*(bell(S.side,5.)+.40*fine*fine))*1.2*(1.-smoothstep(.75,1.,go))*smoothstep(0.,.06,go);}
 return c;
}
vec3 taleNerve(Surf S){
 vec3 c=vec3(0),V=vec3(.50,.08,1.),W=vec3(.93,.84,1.);float along=S.u*S.len,fine=comb(S),pack=S.more.w,f1=floor(pack)/64.,f2=fract(pack),many=max(1.,S.many),nth=floor(S.turn*(many-1.)+.5),tw=floor(ear[0].z*2.);
 // It never runs straight: a bend every few pixels, and another one with every half beat.
 float cell=along/30.,j0=dice(int(floor(cell)),int(tw),int(S.id))-.5,j1=dice(int(floor(cell))+1,int(tw),int(S.id))-.5,x=S.side-mix(j0,j1,fract(cell))*min(30.,S.wide*.6)*smoothstep(0.,.1,S.u),in_=1.-smoothstep(.75,1.,abs(S.side)/max(12.,S.wide));
 // What the discharge leaves in the whole grove: a thin branch on every rib and trunk, a glow in the hearts of the crowns, and sparks at the ends of some leaves.
 float t0=S.act.z,web=smoothstep(1.25,1.8,t0)*(1.-smoothstep(2.6,3.8,t0))+smoothstep(5.25,5.8,t0)*(1.-smoothstep(6.5,7.7,t0));
 if(web>.002){
  // It keeps one shape for as long as it glows: only the discharge itself flickers.
  int shot=t0>4.?91:90;float q=t0>4.?t0-5.25:t0-1.25,run_=smoothstep(0.,.9,q)*1.15,r=S.stem?9.:length(S.rel),v=S.stem?1.-S.u:S.u,wild=S.side-(mix(dice(int(floor(cell)),shot,int(S.id)),dice(int(floor(cell))+1,shot,int(S.id)),fract(cell))-.5)*min(30.,S.wide*(S.stem?.45:.6))*smoothstep(0.,.1,S.u);
  c+=web*step(v,run_)*((V*bell(wild,5.)*.50+W*bell(wild,1.7)*.17)*(.40+.60*S.seed)+V*.20*fine*fine*in_*(.25+smoothstep(.55,1.,S.u)*step(.45,S.seed)*2.2)*(S.stem?0.:1.));
  c+=web*V*(bell(r,.34)*.75*(.4+.6*fine)+bell(r-run_*1.2,.07)*.35*fine);
 }
 if(S.stem)return c;
 for(int k=0;k<2;k++){
  float rib=(k==0?S.act.y:S.act.w)-1.,t=k==0?S.act.z:S.act.z-.5,node=k==0?f1:f2;if(rib<0.||t<0.||t>4.2)continue;
  if(abs(S.id-rib)>.5){
   // The charge jumps from the knot to the ribs beside it, one after the other, and runs both ways along them: a crown of branches.
   float at=floor((k==0?floor(S.more.x)/63.:fract(S.more.x)/.98)*(many-1.)+.5),d=abs(nth-at);d=min(d,many-d);if(d<.5||d>2.5)continue;
   float q=t-.72-.26*d,a=smoothstep(0.,.08,q)*(1.-smoothstep(1.,2.2,q))*(d<1.5?.95:.60);if(a<=0.)continue;
   float out_=node+(1.05-node)*smoothstep(0.,.75,q),back=node*(1.-smoothstep(0.,.5,q)),lit=step(S.u,out_)*step(back,S.u);
   c+=lit*a*(V*(bell(x,11.)+.55*bell(S.side,S.wide*.55)*fine*fine)+W*bell(x,3.)*.75)+a*(W*bell(S.u-out_,.03)+V*bell(S.u-node,.05)*fine)*bell(x,16.)*step(q,.9);
   continue;
  }
  float a=1.-smoothstep(2.1,3.55,t),front=t<.8?node*smoothstep(0.,.8,t):t<1.05?node:node+(1.05-node)*smoothstep(1.05,1.75,t);
  c+=step(S.u,front)*a*(V*(bell(x,14.)*1.15+.60*bell(S.side,S.wide*.6)*fine*fine)+W*bell(x,4.4)*(.8+.9*exp(-2.*t)));
  c+=W*bell(S.u-front,.035)*bell(x,15.)*1.9*a*step(t,1.9);
  float knot=smoothstep(.65,.85,t)*a,far=length(vec2((S.u-node)*S.len,S.side));c+=(V*bell(far,52.)*1.1+W*bell(far,17.)*1.5)*knot*(t<1.05?1.:.5);
  // The fork: two ways out along the leaflets.
  float q=along-node*S.len,run_=(t-1.05)*S.len*.55;if(q>0.&&t>1.05){float br=abs(abs(S.side)-.55*q-5.*(j0+.5));c+=(V*bell(br,10.)+W*bell(br,3.2)*.8)*step(q,run_)*a*in_;}
 }
 float e=S.more.y-1.,t=S.more.z;if(e>=0.&&abs(S.id-e)<.5&&t>0.&&t<2.2){float a=1.-smoothstep(1.1,2.,t),f=1.-.95*smoothstep(.15,1.2,t);c+=V*(bell(S.side,12.)*step(f,S.u)*a+bell(length(vec2((S.u-1.)*S.len,S.side)),60.)*(1.-smoothstep(.2,1.3,t))*(.5+.5*fine)*1.5)+W*bell(S.u-f,.03)*bell(S.side,12.)*a;}
 return c;
}
vec3 taleSea(Surf S){
 // Some leaves of one crown are bright; everywhere else is a dim green sea with a few pearls.
 float t=S.act.y,near=S.act.z,fine=comb(S),isle=(S.stem?0.:bell(cycleDist(S.turn-S.act.w),.42))*S.more.x,calm=S.more.y;if(isle+calm<.01)return vec3(0);vec3 c=vec3(0);
 // Plankton: pearls in a cyan glow, that drift along the leaf in clusters with dark water between them. Bass draws them to one line.
 float along=S.u*S.len,x=S.side/max(12.,S.wide),shade=S.stem?1.:smoothstep(-.75,.05,x)*(1.-smoothstep(.85,1.1,x)),place=(along-t*4.5)/190.+S.id*.37,swarm=smoothstep(-.55,.45,sin(6.283*place)+.45*sin(t*.35+S.id));
 for(int j=0;j<2;j++){
  float J=float(j),size=42.+30.*J,q=(along-t*(3.2+1.6*J))/size,lane=S.side/size+(S.stem?.5:.5*J);vec2 cell=vec2(floor(q),floor(lane)),f=vec2(fract(q),fract(lane));int a=int(cell.x)+97*j,b=int(cell.y)+31*int(S.id+.5);
  if(dice(a,b,3)>.80)continue;vec2 at=vec2(.36+.28*dice(a,b,5),.36+.28*dice(a,b,7))+.10*vec2(sin(t*.7+6.*dice(a,b,9)),cos(t*.55+6.*dice(a,b,11)));at.y=mix(at.y,.5,near*.8);
  // A dot ends inside its cell, so that none is cut.
  vec2 rim=smoothstep(vec2(0.),vec2(.14),min(f,1.-f));float d=length((f-at)*size),R=size*(.19+.11*dice(a,b,17)),glow=pow(.5+.5*sin(t*.8+6.283*dice(a,b,13)),2.);
  c+=(vec3(.01,.78,.92)*bell(d,R)*1.35+vec3(.0,.30,.46)*bell(d,R*1.9)*.5*fine+vec3(1.,.95,.88)*bell(d,R*.42)*2.1)*(.30+.70*glow)*rim.x*rim.y;
 }
 vec3 pearls=c*(S.stem?1.:smoothstep(.02,.14,S.u));
 // The water: dark green that swells along the leaf, and cyan ripples where a leaf ends.
 float swell=.5+.5*sin(6.283*(along/330.-t*.035+S.seed)),body=S.stem?bell(S.side,S.wide*.7):bell(x-.12,.62);
 vec3 water=vec3(.0,.105,.036)*body*(.25+.75*swell)+vec3(.0,.13,.24)*fine*fine*smoothstep(.45,.95,S.u)*step(.40,S.seed)*(.4+.6*(1.-swell));
 return (pearls+vec3(.0,.20,.30)*fine*fine*(.35+.5*near))*swarm*shade*isle*1.7+(water*.85+pearls*(.20+.80*swarm)*.33)*calm*(1.-.6*isle);
}
vec3 taleArms(Surf S){
 float u=S.act.y,fine=comb(S),many=max(1.,S.many),nth=floor(S.turn*(many-1.)+.5),k=mod(nth-S.act.z+4.*many,many),gap=many>8.5?2.:1.,calm=S.more.y;vec3 dim=vec3(0);
 // The arms that sleep: a thin green thread on every other rib and a pulse that climbs the trunks.
 if(calm>.002){
  float s0=clamp(S.u,0.,1.),y=S.side-S.wide*.42*sin((1.1*s0+1.5*s0*s0-S.more.z*.16+S.seed)*3.14159)*smoothstep(0.,.25,s0),pulse=bell(cycleDist(S.u*.6-S.more.z*.125*(S.stem?-1.:1.)+S.seed),.14);
  dim=S.stem?vec3(.0,.62,.26)*bell(S.side,S.wide*.55)*(.10+.60*pulse)*(.5+.5*fine):vec3(.0,.60,.26)*(bell(y,4.5)*(.22+.55*pulse)+bell(y,S.wide*.35)*fine*fine*(.05+.18*pulse));
  dim*=calm;
 }
 if(S.stem||S.more.x<.01||k>2.5*gap||mod(k,gap)>.5)return dim;k/=gap;
 float v=u-.35*k,a=smoothstep(0.,.25,v)*(1.-smoothstep(2.4,3.1,v));if(a<=0.)return dim;
 // It leaves the middle thick, winds from one edge of its leaf to the other, and curls more and more towards a thin end.
 float s=clamp(S.u,0.,1.),bend=S.wide*.55*S.act.w*sin((1.1*s+1.5*s*s-v*.75)*3.14159+k)*smoothstep(0.,.25,s),w=max(11.,S.wide*.40)*mix(1.15,.34,s*s),x=(S.side-bend)/w,end=smoothstep(0.,1.,v)*1.12,reach=smoothstep(end,end-.05,S.u);
 float body=1.-smoothstep(.78,1.,abs(x)),round_=sqrt(max(0.,1.-x*x));
 vec3 c=(vec3(.00,.50,.17)*body*(.30+.70*round_)*(.6+.4*fine)+vec3(.10,1.,.42)*bell(x-.52,.20)*.9*body+vec3(.0,.55,.26)*bell(abs(x)-1.,.16)*.9)*reach;
 // Suckers in a row on its inner side.
 float q=S.u*S.len/(w*.95+3.),f=(fract(q)-.5)*2.,o=length(vec2(f,(x+.42)*2.6));c+=vec3(.55,1.,.62)*bell(o-.55,.20)*body*reach*.55;
 // Pulses of light squeeze through.
 float head=smoothstep(0.,1.9,v)*1.3;for(int j=0;j<3;j++){float d=S.u-head+.24*float(j);c+=(vec3(.10,1.,.50)*body*(.4+.6*round_)+vec3(.85,1.,.88)*bell(x,.45)*.8)*bell(d,.055)*(1.-.25*float(j))*reach*1.2;}
 // Its leaf glows a little beside it.
 c+=vec3(.0,.30,.13)*fine*fine*bell(x,2.2)*reach*.7;
 a*=S.more.x;return c*a*1.15+dim*(1.-a);
}
vec3 taleSilver(Surf S){
 if(S.stem)return (vec3(.12,.26,.75)*bell(S.side,S.wide*.6)*.45+vec3(.65,.85,1.)*bell(S.side,3.)*.8)*(.25+.75*bell(cycleDist(S.u*.55+S.act.y*.09+S.seed),.20))*S.more.w;
 float b=S.act.y,many=max(1.,S.many),nth=floor(S.turn*(many-1.)+.5),fine=comb(S),w=max(12.,S.wide),ends=smoothstep(.02,.16,S.u)*smoothstep(1.02,.82,S.u);vec3 c=vec3(0);
 float off=w*.30*S.act.z*sin(S.u*5.2-b*.55+nth)*(.55+.45*sin(b*.39+nth))*ends;
 float full=mod(nth+S.act.w,3.)<.5?S.more.z:0.;
 // Between the ribbons, and on the crowns that wait: blue water on the leaf, and thin lines that swing with it.
 if(full<.999){
  float n=(S.side-off*1.25)/w,swell=.35+.65*bell(cycleDist(S.u*.5-b*.075+S.seed),.24),line=bell(S.side-off*1.25,2.6)+.75*bell(S.side-off*1.6-w*.36*ends,2.)+.45*bell(S.side-off*.8+w*.42*ends,1.8);
  c+=(vec3(.07,.17,.60)*bell(n+.1,.42)*(.55+.45*fine)*swell+vec3(.50,.78,1.)*line*(.26+.80*swell))*smoothstep(1.02,.86,abs(S.side)/w)*ends*(1.-full)*S.more.w*.46;
 }
 if(full>.001){
  // A strand that swells and thins as it flows: bright along its upper side, dark where the horizon would be, and grey below. Two lights run down it, one slower than the other.
  float thick=w*(.60+.17*sin(S.u*8.-b*.9+nth)+.08*sin(S.u*15.-b*1.7))*ends,n=(S.side-off)/max(1.,thick),in_=smoothstep(1.,.78,abs(n));
  float metal=.16+.95*bell(n+.46,.20)+.42*bell(n-.50,.26)-.14*bell(n-.02,.16),run_=0.;
  for(int j=0;j<2;j++){float J=float(j),at=fract((b*(j==0?.15:.10)+J*.5+nth*.21)/1.3)*1.3-.15,d=S.u-at+.05*n;run_+=exp(-pow(abs(d)/(d<0.?.22:.06),2.));}
  c+=(vec3(.26,.47,.86)*max(0.,metal)*(.42+1.15*run_)+vec3(.80,.92,1.)*(bell(n+.46,.15)*(.30+1.5*run_)+.55*run_*bell(n,.75)))*in_*(.72+.28*fine)*full;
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
 float t=S.act.y,fine=comb(S);if(t<0.)return vec3(0);
 float part=smoothstep(.2,1.7,t)*(1.-smoothstep(2.72,3.,t)),end=mix(.30,1.12,smoothstep(0.,1.9,t)),one=smoothstep(2.9,3.,t),w=max(S.stem?8.:12.,S.wide),shape=S.stem?1.:sqrt(max(0.,sin(3.14159*clamp(S.u*.92+.05,0.,1.)))),v=S.stem?1.-S.u:S.u;
 // A leaf in three colours that part sideways, each a band as wide as a third of it; on the accent they are one again, a white rib between two white outlines.
 vec3 c=vec3(0);float at=w*shape*.52,l=max(2.6,w*.055),band=w*shape*mix(.13,.31,part);
 for(int k=0;k<3;k++){float d=S.side-(float(k)-1.)*part*w*.50*shape;c[k]=bell(d,band)*(.30+.70*fine)*(1.-.72*one)*.95+(S.stem?0.:bell(abs(d)-at,l*1.25)*mix(.25,.95,one));}
 c=mat3(1.,.03,.02, .05,1.,.12, .02,.10,1.)*c;float flash=one*exp(-2.4*max(0.,t-3.));
 return c*step(v,end)*(1.10-.25*one+.9*flash)*(1.-smoothstep(3.7,4.9,t))*smoothstep(0.,.3,t)+vec3(.9,.95,1.)*bell(v-end,.02)*fine*.7*(1.-one);
}
vec3 taleRain(Surf S){
 float m=S.act.y,many=S.act.z,back=S.act.w,w=max(12.,S.wide),x=abs(S.side),lane_=(S.u*S.len-.62*x)/15.,lane=floor(lane_);
 float h=S.roll<.5?S.roll*.32:.16+(S.roll-.5)*.98;vec3 dye=clamp(abs(fract(h+vec3(0.,.6666667,.3333333))*6.-3.)-1.,0.,1.);dye=pow(dye,vec3(1.6))+.01;
 // Down a trunk few of them run, one after the other.
 if(S.stem){float q=(1.-S.u)*S.len/150.-m*.30+S.seed,f=fract(q);return (dye*exp(-(1.-f)*6.)+(dye+.35)*bell(1.-f-.05,.05))*bell(S.side,S.wide*.55)*smoothstep(many+.30,many-.12,dice(int(S.id),int(floor(q)),5))*.9;}
 int id=int(lane)+int(S.id+.5)*61+(S.side>0.?7:0);float len=w*1.5,q=x/len-m*.30+dice(id,3,1),drop=floor(q),f=fract(q);float there=smoothstep(many+.30,many-.12,dice(id,int(drop),5));if(there<=0.)return dye*.02*comb(S);
 // A drop with a tail behind it, on a leaflet, from the rib to the edge.
 float tail=exp(-(1.-f)*5.5)*smoothstep(0.,.05,1.-f),head=bell(1.-f-.05,.05),in_=bell(fract(lane_)-.5,.27);
 return (mix(dye,vec3(1.),.5*back)*tail*1.1+(dye+.35)*head*1.2)*in_*smoothstep(1.35,.85,x/w)*smoothstep(.03,.12,S.u)*1.35*there;
}
vec3 taleGods(Surf S){
 float v=S.act.z,fine=comb(S),r=S.stem?1.:length(S.rel),rib=S.stem?0.:bell(S.side,2.4);vec3 sea=vec3(.03,.42,.38);
 // Arcs like the folds of a closed lid, and ribs that rise and sink with the breath.
 float q=length(S.rel*vec2(.82,1.35)),fold=bell(cycleDist(q*5.+.12*v),.13)*smoothstep(.16,.26,q)*(1.-smoothstep(.62,.95,q));
 vec3 c=(sea*1.25+vec3(.0,.02,.30)*(1.-v))*(rib*(.14+.46*v)+fine*fine*.10*v)*(1.-smoothstep(.5+.8*v,.9+.8*v,r))+vec3(.10,.62,.56)*fold*(.15+.85*fine)*(.18+.48*v);if(S.stem)c=(sea+vec3(0.,0.,.2))*.16*bell(S.side,S.wide*.5)*v;
 if(!S.stem)c+=slit(S,S.more.z,vec3(.35,.85,1.))*(.4+.6*smoothstep(.01,.05,S.more.z));
 return c;
}
vec3 tale(int id,Surf S){
 vec3 c=S.act.x<=.001?vec3(0):id==24?taleNerve(S):id==25?taleSea(S):id==26?taleArms(S):id==27?taleSilver(S):id==28?taleShift(S):id==29?taleRain(S):id==30?taleHunt(S):id==31?taleMind(S):id==32?taleGods(S):taleSign(S);
 // All together, for as long as somebody asks for it, by a focus or an impulse: every rib has light.
 c=c*S.act.x+vec3(1.,.72,.30)*ear[1].w*(bell(S.side,3.6)*.9+.30*pow(comb(S),2.))*(S.stem?.25:1.);
 return c*fxSound.w*(.62+.38*fxSound.z);
}
