// The effects of the canopy show: colour and pattern, and nothing else. An effect is told where on a surface it is, in a Surf, and never what kind of object that is; a kit (kits.glsl) fills the Surf in.
// It comes after palm.glsl, which has the helpers, the clock and the music, and before kits.glsl.
struct Surf{
 bool stem;       // a trunk, or anything else that light climbs; otherwise a blade that light leaves from its root
 float u,side;    // along it, 0 at its root and 1 at its end; beside its middle, in pixels
 float len,wide;  // its length and half its width, in pixels
 float turn;      // its place among its neighbours around the middle of the object, 0 to 1
 float start;     // from that middle to its root, in pixels
 float seed;      // a number of its own, 0 to 1
 float reach,phase,level,wave; // of the object: its size in pixels, a phase in radians, how bright it is, how much of the wave of a return it gets
 vec2 at,rel;     // the place on the picture in pixels, y down; the same from the middle of the effect, in units of its size
 float id,many;   // which of the parts of the map it is; how many there are around the middle
 vec4 act,more;   // what the object does in a look that is played by voices, see voice.js
 float roll,gain; // where that middle is across the picture, 0 to 1; how bright an effect over the whole stage is here
};
// A random number from three whole ones, 0 to 1. In whole numbers, because every driver rounds the hash() of palm.glsl in its own way: the page and the output would not show the same.
float dice(int a,int b,int c){uint h=uint(a)*1597334677u^uint(b)*3812015801u^uint(c)*2798796415u;h^=h>>15;h*=2246822519u;h^=h>>13;h*=3266489917u;h^=h>>16;return float(h>>8)/16777216.;}
uniform vec4 fxMix;   // the effect that goes, the one that comes, how far it has come, the clock of the movement in beats
uniform vec4 fxSound; // the kick with a soft end, the high tones, the energy, how far the show has come up
float cycleDist(float p){return abs(fract(p+.5)-.5);}
// Spectral wheel with a saturated core; avoid pastel white after tone mapping.
vec3 spectrum(float h){
 vec3 v=vec3(.51+.49*cos(TAU*h),.51+.49*cos(TAU*(h-.3333333)),.51+.49*cos(TAU*(h+.3333333)));
 return v*v*1.45;
}
float stroke(float x,float width){return 1./(1.+x*x/(width*width));}
float folds(float a,float n){return abs(fract(a*n+.5)-.5)*2.;}
// 7 to 15, over the whole stage. The grooves of a leaf stay on the leaf, also when a wave crosses the stage.
vec3 rave(int id,Surf S){
 float px=S.at.x,py=S.at.y,X=S.rel.x,Y=S.rel.y,t=fxMix.w,bass=fxSound.x,high=fxSound.y,rise=music.y,rib=bell(S.side,3.),alongPx=S.u*S.len,sidePx=S.side,stem=S.stem?1.:0.,stemUp=S.u,roll=S.roll;
 float time=TAU*t/32.;
 float x=px/1080.,y=py/1080.;
 float r=max(.001,sqrt(X*X+Y*Y));
 float a=atan(Y,X+.00001)/TAU;
 float drive=.8+.28*bass+.22*rise;
 float f=alongPx-.58*abs(sidePx);
 float leaf=.5+.5*cos(TAU*(f/14.));
 float material=.72+.28*leaf;
 vec3 c=vec3(0.,0.,0.);
 if(id==7){
  // Spectrum surf. Crests roll across the full span with a second slower undertow.
  float u=y*3.65-.72*x+.67*sin(x*6.5-time*2.)+.24*sin(13.*x+time)+.24*sin(10.*y-5.*x+time)-t/8.;
  float v=fract(u),gate=smoothstep(.015,.15,v)*(1.-smoothstep(.69,.88,v));
  float fringe=stroke(v-.13,.019)+stroke(v-.69,.012);
  c=spectrum(v*.96+time/TAU+x*.19)*gate*(.93+.33*cos(TAU*7.*v))+
    vec3(.96,.88,.75)*fringe*(.42+.45*high)+spectrum(.48+x*.3-t/32.)*.16*bell(v-.88,.11);
 }else if(id==8){
  // Sonic bloom. Expanding pressure rings ripple through the fronds.
  float scallop=sin(TAU*6.*a+time)*.052+sin(TAU*12.*a-time)*.019;
  float u=r*(3.5+scallop*5.)+scallop-t/4.+roll;
  float w=cycleDist(u),v=cycleDist(u-.37);
  float crest=stroke(w,.042+.023*bass),echo=stroke(v,.018+.014*high);
  c=vec3(1.,.26,.014)*(crest*1.5+.21*bell(w,.18))+vec3(.15,1.,.94)*(echo+.15*bell(v,.15))+
    vec3(.59,.03,.82)*bell(cycleDist(u+.23),.11)*.7+vec3(1.,.85,.26)*bell(w,.019);
 }else if(id==9){
  // Counterpoint. Interlocking stacked oscilloscopes; thin edges ride the high end.
  float p=x*8.-time*2.,l=y*4.2+.46*sin(p+sin(y*6.+time))+.24*cos(2.*p+time*5.)+t/16.;
  float m=y*3.4-.74*sin(x*5.+time*2.+.46*cos(y*9.-time))-.2*x-t/16.;
  float dist=cycleDist(l),dist2=cycleDist(m);
  float rail=stroke(dist,.035)+stroke(dist-.102,.018)+.48*stroke(dist-.184,.013);
  float rail2=stroke(dist2,.056)+stroke(dist2-.139,.018);
  c=vec3(.63,1.,.014)*(rail+.32*bell(dist,.17))+vec3(1.,.014,.38)*(rail2+.28*bell(dist2,.18))+
    vec3(.72,.72,1.)*(high+.36)*bell(dist,.07)*bell(dist2,.085)*2.;
 }else if(id==10){
  // Eight-fold lotus. Two counter-rotating sets of petals and golden outlines.
  float spin=a+t/128.+.06*sin(2.*time-r*5.);
  float petal=folds(spin,8.),back=folds(a-t/128.+.08*sin(r*4.+time),8.);
  float wave=r*2.22-t/16.+.13*sin(time);
  float u=cycleDist(wave-.42*petal*petal),v=cycleDist(wave+.5-.37*back*back);
  float gold=stroke(u-.19,.026),lace=stroke(v-.15,.022);
  vec3 jade=vec3(.012,.85,.48),rose=vec3(1.,.014,.26);
  c=jade*bell(v,.17)*(.44+.54*back)+rose*bell(u,.15)*(.35+.74*petal)+
    vec3(1.,.58,.065)*(gold+.5*lace)+vec3(.47,.96,1.)*stroke(u,.022)*.48+
    vec3(1.,.61,.14)*bell(r,.085);
 }else if(id==11){
  // Shards. Fold into ten mirrored sectors, then repeat a triangular crystal lattice.
  float psi=folds(a-t/128.+.042*sin(2.*time+r*3.),10.)*TAU/20.;
  float X1=cos(psi)*r*3.45+.7*sin(time),Y1=sin(psi)*r*3.45+.46*cos(time*2.);
  float i=X1+.57735*Y1-t/16.,j=1.1547*Y1+.22*sin(time);
  float e=min(cycleDist(i),min(cycleDist(j),cycleDist(i-j)));
  float facet=.5+.5*cos(TAU*(i+j)+1.51*sin(j*TAU));
  vec3 gem=spectrum(.56+.22*cos(1.8*r+time)+.15*facet+.08*sin(time*2.));
  c=gem*(.07+.93*facet*facet)*(.45+smoothstep(.0,.13,e))+
   vec3(.78,1.,.99)*stroke(e,.016+.009*high)*.81+vec3(.035,.57,1.)*stroke(e-.093,.018)*.57;
 }else if(id==12){
  // Recursive zoom. Mirror a moving log-polar tunnel around each crown.
  float z=log2(r+.067)*1.42-t/8.;
  float a1=folds(a+.051*sin(z*TAU*.5+time)+t/64.,6.);
  float dist=abs(max(abs(fract(z+.5)-.5)*2.,a1)-.68);
  float corners=cycleDist(z*.5+.5);
  vec3 ink=spectrum(.203125*z+.32*a1+t/32.);
  c=ink*(.14+1.31*stroke(dist,.112)+.4*stroke(dist-.23,.031))+
    vec3(.83,.92,1.)*stroke(dist,.025)*(.36+.37*high)+spectrum(.82-t/32.)*bell(corners,.26)*stroke(a1,.087);
 }else if(id==13){
  // Spiral op art. Thick black and ivory tiles pour down a twisted funnel.
  float z=log2(.14+r)*1.58-t/8.;
  float u=TAU*(a*7.+z*.453125+.18*sin(time+r*4.)+t/32.);
  float s=sin(u)*cos(TAU*z+.48*sin(2.*u+time));
  float tile=smoothstep(-.08,.08,s);
  c=mix(vec3(.026,.001,.043),vec3(.94,.89,.64),tile)*(.58+.42*cos(z*3.141593+time)*cos(z*3.141593+time))+
   vec3(1.,.005,.052)*stroke(s+.16,.091)+vec3(.62,1.,.01)*stroke(s-.21,.057);
 }else if(id==14){
  // Liquid light. Multiple scales of flowing dye with an iridescent oil meniscus.
  float u=x*7.+1.35*sin(y*7.+time),v=y*8.+1.27*cos(x*6.-time);
  float h=sin(u+1.65*cos(v+time))+cos(v-time+.92*sin(u+time*2.));
  h+=.54*sin(2.12*u+1.27*v+h*2.+time)+.29*sin(2.71*v-1.84*u-1.31*h+time*2.);
  float dye=h*.62-t/16.;
  c=spectrum(dye*.34375+.6+t/32.)*(.18+.89*smoothstep(.09,.44,cycleDist(dye)))+
   vec3(1.,.58,.19)*stroke(cycleDist(dye+.17),.034)+vec3(.18,.96,1.)*stroke(cycleDist(dye-.22),.021+.018*high);
 }else{
  // Third eye. A moving iris under an almond lid with expanding radial filaments.
  float spin=TAU*a;
  float halo=r*3.45+.18*sin(14.*spin+time+.78*sin(r*5.+time*2.))-t/8.;
  float spokes=.5+.5*cos(28.*spin+sin(21.*r-time*2.)+time*2.);
  c=vec3(.89,.025,.21)*stroke(cycleDist(halo),.072)*(.5+spokes)+
    vec3(1.,.38,.008)*stroke(cycleDist(halo-.27),.037)+vec3(.54,.018,.72)*spokes*.33;
  float wink=bell(cycleDist(t/32.-.57-.19*roll),.018);
  float lid=abs(Y+.055*sin(time)*X)+(.94-.71*wink)*X*X-.235+.241*wink;
  float irisR=sqrt((X-.056*sin(time))*(X-.056*sin(time))+Y*Y);
  float irisA=atan(Y,X-.056*sin(time)+.00001);
  float lines=.5+.5*cos(31.*irisA+sin(17.*irisA-time)*2.+irisR*35.);
  float iris=.18+.016*sin(time*2.)-.014*bass;
  vec3 pupil=mix(vec3(.02,.72,.52)*(.4+lines)+vec3(1.,.61,.02)*stroke(irisR-iris+.043,.023),
    vec3(.35,.91,.82)*(.42+.29*cos(X*21.)),smoothstep(iris-.01,iris+.012,irisR));
  pupil*=smoothstep(.069,.079,irisR);
  pupil+=vec3(.96,1.,.94)*bell(irisR-.081,.009)+vec3(1.,1.,.92)*bell(X+.063-.056*sin(time),.027)*bell(Y+.063,.027);
  c=mix(pupil,c,smoothstep(-.009,.03,lid))+vec3(1.,.73,.17)*stroke(lid,.013);
 }
 if(stem>.5){
  float run=cycleDist(stemUp*2.-t/4.+roll);
  vec3 line=id==8||id==10||id==15?vec3(1.,.45,.029):spectrum(stemUp*.63-t/16.+roll);
  c=mix(c,c*.51+line*(.32+1.12*stroke(run,.093)+.33*stroke(run-.21,.027))*(.58+.42*rib),smoothstep(.32,.60,r));
 }else{
  c=c*material+(.055+.14*high)*rib*(c+vec3(.4,.51,.5));
 }
 return c*drive*S.gain;
}

// 1 to 6, along each part.
vec3 roots(int mode,Surf S){
 bool stem=S.stem;float side=S.side,u=S.u,seed=S.seed;
 float t=fxMix.w, k=fxSound.x, hi=fxSound.y, build=music.y;
 float x=clamp(side/max(1.,S.wide),-1.45,1.45),h=abs(x),d=u*S.len;
 float arc=asin(clamp(x,-1.,1.))/TAU;
 float dome=sqrt(max(0.,1.-x*x));
 float rad=stem?u:(S.start+d)/max(1.,S.reach),turn=stem?0.:S.turn;
 float q=stem?d+5.*dome:d-abs(side)*.56;
 float grain=stem?.62+.38*dome:.25+.75*bell(cycleDist(q/13.),.29);
 float vein=bell(side,stem?3.:2.3);
 float phase=S.phase/TAU;
 float travel=stem?u-1.:rad;
 float sweep=.5+.5*cos(TAU*(t/16.-travel*.64-turn*.5-phase));
 float rim=1.-smoothstep(.78,1.36,h);
 float gain=fxSound.z*(.62+.38*S.level)*(.92+.10*k+.18*build);
 vec3 c=vec3(0.);
 if(mode==1){
  // Acid scales. Nested chevrons climb the bark and unzip on the leaf blades.
  float a=q/(stem?52.:49.)-t/4.+phase+turn*.46;
  float z=stem?x*1.25:side/42.;
  float f=cycleDist(a+.77*cycleDist(z+.15*sin(TAU*(t/16.+u))));
  float edge=bell(f,.058+.024*k),wash=bell(f,.19),etch=bell(f-.22,.037);
  float pulse=.25+.75*sweep;
  c=vec3(.12,.015,.34)*(.16+grain*etch)+vec3(.10,.52,.012)*wash*grain*pulse+
    vec3(.68,1.,.045)*edge*(.32+.68*grain)*pulse+vec3(.75,1.,.4)*vein*.32;
 }else if(mode==2){
  // Tidal interference. Two fluid currents refract in opposite directions.
  vec2 p=vec2(q*.022,stem?x*1.2:side*.036);
  float a=t*TAU/32.+S.phase+turn*2.;
  float b=sin(p.x*1.4-a*2.+sin(p.y*2.+a))+.65*sin(p.y*2.1+a*3.+sin(p.x-a));
  float v=cos(p.x*.7+p.y+a*2.+.7*b)+.48*sin(p.x*1.8-p.y*1.4-a*2.);
  float lace=bell(b+.34*v,.14)+.7*bell(v-.46*b,.12);
  c=(vec3(.012,.035,.32)*(.62+.38*b*b)+vec3(.005,.48,.48)*bell(b,.7)+
    vec3(.28,1.,.92)*lace*(.32+.68*sweep))*(.32+.68*grain)+vec3(.14,.56,1.)*vein*.36;
 }else if(mode==3){
  // Cinders follow separate lanes with different speeds, tails and lifetimes.
  c=vec3(.43,.027,.007)*(.1+.25*sweep)*grain+vec3(.72,.06,.006)*vein*(.2+.34*sweep);
  for(int j=0;j<3;j++){
   float l=float(j),v=t*(3.+l)/32.;
   float lane=stem?x*1.45:side/21.;
   float z=lane+.48*sin(q*.029+TAU*t/16.+seed*5.+l*2.3)+l*.38;
   float id=floor(z),r=dice(int(id),int(seed*4096.+.5),int(l+.5));
   float y=fract(q/(104.+76.*r)-v+r*9.);
   float tail=exp(-fract(1.-y)*13.)*smoothstep(0.,.022,1.-y);
   float spark=bell(cycleDist(y),.025+.018*hi)*bell(fract(z)-.5,.16);
   c+=vec3(1.,.19,.018)*tail*bell(fract(z)-.5,.28)+vec3(1.,.72,.22)*spark*(1.+hi*1.8);
  }
 }else if(mode==4){
  // Twin snakes. Front/back shading changes which strand crosses above.
  float a=TAU*(d/(stem?156.:184.)-t/8.+phase+turn*.3);
  float w=stem?.64:.58;
  float strand=w*sin(a),width=stem?.27:.16;
  float scales=.52+.48*bell(cycleDist(q/11.+h*.58),.28);
  vec3 coral=vec3(1.,.024,.15),violet=vec3(.46,.048,1.);
  float f=bell(x-strand,width),g=bell(x+strand,width),over=.5+.5*cos(a);
  c=vec3(.06,.006,.092)*grain+(coral*f*(.18+.82*over)+violet*g*(1.-.82*over))*scales*1.48+
   vec3(1.,.42,.55)*(.75+.25*k)*(bell(x-strand+.045,width*.21)*over+bell(x+strand-.045,width*.21)*(1.-over));
  c+=(coral*bell(x-strand,.45)+violet*bell(x+strand,.45))*.095;
 }else if(mode==5){
  // Prism. A travelling shutter catches individual ribs around each crown.
  float orbit=turn*2.+phase-t/16.;
  float fan=stem?arc*2.+u*4.-t/4.:orbit+rad*.56+h*.14;
  float cut=cycleDist(fan),inner=bell(cut,.063);
  float teeth=bell(cycleDist(q/28.-t/8.+turn),.21);
  vec3 ink=.51+.49*cos(TAU*(vec3(.00,.66,.34)+phase+turn*.84+travel*.36-t/32.));
  ink*=ink;
  c=ink*((.13+1.4*bell(cut,.21))*grain+.54*teeth*inner)+(.12+1.18*inner)*(vein+teeth*.17)*(ink+.44);
 }else{
  // Eclipse. Nested peacock eyes contract gently along the midribs.
  float ang=TAU*(t/16.+turn+phase);
  float y=fract(q/(stem?104.:122.)+.5-t/16.+.19*sin(ang))-.5;
  float a=stem?x:side/min(58.,max(22.,S.wide));
  float dist=length(vec2(a,2.32*y)),iris=.58+.067*sin(ang*2.)-.045*k;
  float spokes=.5+.5*sin(22.*a+16.*sin(y*6.+a*3.)-ang*3.);
  float pupil=smoothstep(.22,.32,dist);
  c=(vec3(.012,.39,.29)*(.19+.75*spokes)*bell(dist-.43,.23)+vec3(.98,.49,.045)*bell(dist-iris,.053)+
     vec3(.9,.15,.013)*bell(dist-iris-.13,.036)+vec3(.01,.09,.23)*grain)*pupil;
  c+=vec3(.84,1.,.68)*bell(a+.105,.074)*bell(y-.06,.047);
 }
 float wave=(music.z-1.18)*.72-travel;
 c+=vec3(1.,.65,.19)*S.wave*(grain+vein)*bell(wave,.16);
 return max(c,vec3(0.))*gain*fxSound.w*(stem?1.:.46+.54*rim);
}
// 16 on: the looks that are played by voices, see voice.js. An object that has no part in it is black.
uniform vec4 voice[48]; // two for each object and block: act and more
uniform vec4 ear[2];    // how far a kick squeezes, how thick the bass makes things, the beats, how sparse; how many accents, tension, how far all colours have gathered in copper
float comet2(float x,float len){return x<0.?0.:exp(-x/len);}
/** The leaflets of a blade, fine lines that leave the rib at a slant. */
float comb(Surf S){return S.stem?.55+.45*cos(TAU*(S.u*S.len+7.*S.side*S.side/max(60.,S.wide*S.wide))/12.):.5+.5*cos(TAU*(S.u*S.len-.62*abs(S.side))/9.);}
/** A tip that comes to rest: once past its place and back, and still. */
float settle(float t){return t<=0.?0.:exp(-2.6*t)*sin(TAU*t*.7);}
/** Which half of the leaves plays: 0 all of them. */
float fanOf(Surf S,int half_){return half_==0||S.stem?1.:half_==1?step(S.turn,.5):step(.5001,S.turn);}
/** The two accents of a bar, as glints on the outer third of two groups of leaves. back: in the other order. */
vec3 accents(Surf S,vec3 dye,bool back){
 float s=0.;for(int j=0;j<2;j++){float age=j==0?S.more.x:S.more.z,power=j==0?S.more.y:S.more.w,at=back==(j==0)?.72:.24;s+=power*bell(S.turn-at,.13)*exp(-3.2*max(0.,age));}
 return dye*s*smoothstep(.62,.8,S.u)*bell(fract((S.u*S.len-.62*abs(S.side))/22.)-.5,.2)*(S.stem?0.:2.6);
}
/** A chain of thick drops along a surface. y: how far behind the first one, in pixels; r: half its width; part: 0 a rope, 1 drops apart. */
float chain(float y,float side,float r,float gap,float part){
 float m=0.;for(int k=0;k<5;k++){float K=float(k),R=r*(1.-.13*K),dy=(y-gap*K*(1.+.08*K))/(R*mix(2.1,1.25,part)),dx=side/R;m+=exp(-1.35*(dx*dx+dy*dy));}
 return m;
}
vec3 slime(float m,float shine){
 float body=smoothstep(.34,.52,m),rim=body*(1.-smoothstep(.52,.95,m));
 return vec3(.45,1.,.008)*body*(.62+.5*smoothstep(.5,1.4,m))+vec3(.03,.42,.02)*rim*.4+vec3(.95,1.,.42)*smoothstep(.9,1.5,m)*shine;
}
vec3 siphon(Surf S,int first){
 float a=S.act.y,q=1.-.25*ear[0].x,thick=ear[0].y,t=ear[0].z,x=S.side,fine=comb(S);vec3 c=vec3(0);
 if(S.stem){
  // The first beat: a thick drop goes up. What it leaves behind runs together and drains.
  float R=clamp(S.wide*.86,9.,44.)*q*thick,f=mix(-.12,1.14,smoothstep(0.,1.12,a))+.55*max(0.,a-.95),y=(f-S.u)*S.len,wob=.16*S.wide*sin(S.u*17.-t*.8);
  c+=slime(chain(y,x-wob,R,R*2.5/q,.55),.5+.4*fine);
  float film=y<0.?0.:exp(-y/(S.len*.55))*exp(-.5*max(0.,a-1.));c+=vec3(.05,.34,.015)*film*fine*(.35+.65*bell(x-wob,S.wide*.5));
 }else{
  bool source=S.act.z>=0.&&abs(S.act.z-S.id)<.5;float R=clamp(S.wide*.52,9.,46.)*q*thick;
  if(source&&a<1.3){float f=mix(1.12,-.08,smoothstep(0.,1.1,a));c+=slime(chain((S.u-f)*S.len,x,R,R*2.4,.4),.6);}
  // The second: three ribs beside each other take it, the third stretches it to the tips, and in the fourth single drops are left.
  float many=max(1.,S.many),nth=floor(S.turn*(many-1.)+.5),k=mod(nth-float(first)+4.*many,many);
  if(k<2.5||many<3.5){
   float b=a-1.-.10*k,f=mix(-.06,1.16,smoothstep(0.,2.5,b)),part=smoothstep(1.4,2.6,b),lag=S.wide*.22*S.u*S.u*settle(b-.7-.3*S.u);
   float slim=mix(1.,.62,smoothstep(1.,3.,b))*(1.-.25*k*.3);if(b>0.)c+=slime(chain((f-S.u)*S.len,x-lag,R*slim*mix(1.25,.8,S.u),R*mix(1.9,3.4,part),part),.6)*(1.-smoothstep(2.6,3.4,b));
  }
  // The other leaves only show that they are there.
  float on=smoothstep(.8,1.5,a)*(1.-smoothstep(2.8,3.9,a));c+=(vec3(.13,.62,.015)*fine*fine*smoothstep(.02,.45,abs(x)/S.wide)+vec3(.24,.62,.02)*bell(x,2.4))*.62*on*(.35+.65*bell(S.u-.45,.6));
 }
 return c;
}
vec3 wind(Surf S){
 float a=S.act.y,t=ear[0].z;vec2 way=vec2(cos(S.act.z),sin(S.act.z));float fine=comb(S),tip=S.stem?0.:S.u*S.u;
 // The tips are a quarter to nearly half a beat late.
 a-=(.25+.20*S.seed)*tip;float s=dot(S.rel,way)+.10*sin(4.*dot(S.rel,vec2(-way.y,way.x))+t*.3);vec3 c=vec3(0);
 for(int k=0;k<3;k++){
  float K=float(k),b=a-(k==0?0.:k==1?.18:.38),f=-1.45+2.9*b/2.9,d=f-s,edge=bell(d,.055),body=comet2(d,.24+.10*K);
  float gone=smoothstep(-.1,.2,b)*(1.-smoothstep(2.6,3.7,b));
  vec3 dye=k==0?vec3(.03,.86,1.):k==1?vec3(.03,.16,1.):vec3(.44,.03,1.);
  c+=dye*gone*(k==0?1.:k==1?.78:.62)*(edge*(.35+.65*fine)+body*(.12+.75*fine*fine)*(S.stem?.35:1.));
 }
 float ribs=S.stem?0.:bell(S.side,2.4);c+=vec3(.35,.9,1.)*ribs*bell(-1.45+a-s,.16)*.6;
 // A dim blue rib stays for a beat.
 return c*1.25+vec3(.015,.05,.42)*(ribs+.15*fine)*.5*smoothstep(0.,.5,a)*(1.-smoothstep(3.3,4.2,a));
}
/** A slit across the middle of an object, for one that no creature sits on. */
vec3 slit(Surf S,float open,vec3 dye){
 vec2 p=S.rel*vec2(1.,1.12);float w=.44,k=max(0.,1.-p.x*p.x/(w*w)),h=(.004+.24*open)*k,lid=abs(p.y)-h,in_=smoothstep(0.,.22,k);
 float iris=length(p*vec2(1.,1.)),lines=.5+.5*cos(40.*atan(p.y,p.x+.0001)+9.*iris);
 return in_*(dye*bell(lid,.006+.012*k)*1.6+dye*step(lid,0.)*(.35+.65*lines)*smoothstep(.012,.026,abs(p.x)-.030*max(0.,1.-p.y*p.y/max(h*h,.0001)))*bell(iris,.30)*1.3);
}
vec3 minds(Surf S){
 float drain=smoothstep(0.,2.,S.act.y),tens=S.act.z,amber=S.act.w,t=ear[0].z,fine=comb(S),r=S.stem?.2:length(S.rel),x=abs(S.side)/max(12.,S.wide);
 // The colour runs back to the middle within two beats; the more tension, the fewer leaves are left.
 float hold=1.-smoothstep(mix(1.7,.95,drain)-.35*tens,mix(1.9,1.25,drain)-.35*tens,r),left=S.stem?1.:smoothstep(0.,.16,1.02-.78*tens-S.seed);
 float rib=S.stem?.3*bell(S.side,S.wide*.4):bell(S.side,2.6),edge=S.stem?0.:bell(x-.72-.08*sin(S.u*8.),.15);
 vec3 eye=vec3(0),c=vec3(.17,.018,.52)*(.10+.42*fine*fine*(.3+.7*edge)+.9*rib)*(.8+.2*sin(TAU*(t/16.-S.u*.5+S.seed)));
 if(!S.stem){
  float lit=step(S.seed,.32+.38*amber),barb=smoothstep(.55,.95,.5+.5*cos(TAU*((S.u*S.len-.9*abs(S.side))/30.-t/16.)))*bell(x,.5)*smoothstep(1.3,.35,r)*smoothstep(.04,.2,S.u);
  c+=lit*(.28+.72*amber)*(vec3(1.,.36,.015)*barb*(.55+.45*fine)+vec3(1.,.55,.10)*rib*.55*smoothstep(1.1,.3,r));
  if(S.more.y<.5)eye=slit(S,S.more.x,vec3(1.,.50,.03));else c+=vec3(1.,.42,.02)*bell(r,.42)*fine*.35*amber;
  c+=vec3(1.,.62,.12)*S.more.z*bell(r-.35,.12)*fine;
 }
 return c*hold*left*(1.-.8*smoothstep(0.,.4,max(eye.r,eye.g)))+eye;
}
vec3 temple(Surf S){
 float a=S.act.y,t=ear[0].z,way=S.act.z,gone=S.act.w,fine=comb(S);if(a<0.)return vec3(0);
 float r=S.stem?.1+S.u:length(S.rel),open=1.75*(1.-exp(-2.4*a))/(1.-exp(-2.4)),x=S.side/max(12.,S.wide);vec3 c=vec3(0);
 if(S.stem){float band=smoothstep(.5,.56,fract((S.u*S.len-1.4*abs(S.side))/46.-way*t/4.));c=(vec3(.95,.05,.45)*band+vec3(1.,.42,.03)*bell(S.side,3.))*step(1.-S.u,open)*.55*(.5+.5*fine);}
 else{
  float turn=atan(S.rel.y,S.rel.x+.00001)/TAU*8.+way*a/8.,w=abs(fract(turn)-.5)*2.,hand=fract(turn)<.5?1.:0.;
  // Eight blades with a crease, black between them. The outer half splits like light in glass: along the leaves, not across the sky.
  float blade=1.-smoothstep(.60,.70,w+.10*sin(r*9.)),out_=smoothstep(.50,.62,r),facet=fract(r*2.6-(w)*.55-a/8.),cut=bell(cycleDist(facet),.035);
  vec3 amber=vec3(1.,.40,.02),glass=x<-.26?vec3(.01,.72,1.):x>.26?vec3(1.,.26,.01):vec3(1.,.015,.52);
  vec3 dye=mix(mix(amber,vec3(1.,.07,.02),.6*hand),glass*(hand>.5?1.:.72),out_);
  c=blade*(dye*(.20+.80*facet)*(.55+.45*fine)*(.62+.38*hand)+(dye+.2)*cut*.6+vec3(1.,.8,.5)*bell(w,.05)*(1.-out_)*.8);
  c*=1.-smoothstep(open-.12,open,r);c+=vec3(1.,.82,.45)*bell(r-open,.05)*blade*step(r,1.35)*(1.-smoothstep(1.,1.5,a));
  c+=slit(S,S.more.y*(1.-smoothstep(.1,.7,a)),vec3(1.,.5,.03))*(1.-smoothstep(.3,.9,a));
 }
 // In the end one vein is left, and it moves on.
 float many=max(1.,S.many),nth=floor(S.turn*(many-1.)+.5),mine=S.stem?0.:step(abs(nth-mod(S.more.x,many)),.5),run=fract(a/4.);
 vec3 vein=mine*(vec3(1.,.42,.05)*bell(S.side,4.)*(.25+comet2(run*1.3-S.u,.3))+vec3(1.,.8,.4)*bell(S.side,3.)*bell(run*1.3-S.u,.04));
 return c*(1.-gone)*1.25+vein*smoothstep(.2,.9,gone);
}
vec3 hole(Surf S){
 float age=S.act.y,spin=S.act.z,back=S.more.x,fine=comb(S);vec2 q=S.rel;float r=length(q),ang=atan(q.y,q.x+.00001)/TAU;vec3 c=vec3(0);
 if(back>=0.){
  // The arcs open again: three fronts, half a beat apart, from the middle to the ends of the leaves.
  float place=S.stem?1.-S.u:.2+r;
  for(int k=0;k<3;k++){if(S.more.y>.5&&k<2)continue;float b=back-.5*float(k)*step(S.more.y,.5);if(b<0.)continue;float d=1.75*b/1.15-place;c+=(vec3(1.,.02,.02)*comet2(d,.20)*(.35+.65*fine)+vec3(.85,.90,1.)*bell(d,.05)*(.4+.6*fine)*1.3)*(1.-smoothstep(1.4,2.6,b));}
  if(!S.stem)c+=vec3(1.,.05,.12)*bell(S.side,2.6)*exp(-1.1*back)*.7;
  return c*1.2*(1.-smoothstep(3.,4.4,back));
 }
 float far=1.7-1.05*smoothstep(0.,6.,age),press=smoothstep(6.,8.,age);
 if(S.stem){float up=fract(S.u*1.6-age*.35);return vec3(.28,.05,1.)*(comet2(up,.25)*.5+.10)*fine*(1.-press)*S.act.w;}
 if(S.act.w<.5)return vec3(.13,.03,.55)*(bell(S.side,2.4)+.35*fine*fine)*(1.-smoothstep(far-.7,far-.2,r));
 // Three arms run in from the tips. Inside is nothing at all.
 float arm=ang*3.+.62*log2(r+.06)*1.4+spin*3.,b=.5+.5*cos(TAU*arm),hair=.5+.5*cos(TAU*(arm*7.+r*2.));
 float rim=.40-.05*press,in_=smoothstep(rim-.10,rim,r),ring=bell(r-rim-.02,mix(.10,.030,press));
 c=(vec3(.30,.04,1.)*(b*b*(.35+.65*hair))+vec3(.78,.66,1.)*b*b*b*b*hair*.55*(.5+.5*fine))*(1.-smoothstep(far-.35,far,r))*(1.-press)*1.25;
 c+=vec3(.52,.24,1.)*ring*(.55+.45*cos(TAU*(ang*3.+spin*3.)))*(.6+.6*press)*1.5;
 return c*in_*(.92+.08*fine);
}
vec3 ribbons(Surf S){
 float turn=S.act.y,way=S.act.z,fine=comb(S),kick=max(ear[0].x,.35*fxSound.x);vec3 rose=vec3(1.,.012,.50),sea=vec3(.01,.80,.92),c=vec3(0);
 if(S.stem){
  float y=S.u*S.len,p=TAU*(y/190.-turn/2.);
  // A trunk that is too thin for two ribbons carries their colours one after the other.
  if(S.wide<11.){float s=sin(p);return (s>0.?rose:sea)*smoothstep(.12,.5,abs(s))*(.5+.5*fine)*1.2;}
  float w=S.wide*.62,a=w*sin(p),front=cos(p),l=max(3.2,S.wide*.17);
  float A=bell(S.side-a,l),B=bell(S.side+a,l);
  // At a crossing one goes over the other, and a kick grows a rung beside it.
  float step_=fract(y/31.6667)-.5,rung=bell(step_,.09)*step(abs(S.side),abs(a))*smoothstep(.25,.7,abs(sin(p)))*(.16+.95*kick);
  c=rose*A*(front>0.?1.35:.55*(1.-.85*B))+sea*B*(front>0.?.55*(1.-.85*A):1.35)+mix(rose,sea,.5+.5*S.side/S.wide*sign(-a+.001))*rung*.9;
  return c+(rose*bell(S.side-a,l*2.6)+sea*bell(S.side+a,l*2.6))*.10;
 }
 float many=max(1.,S.many),nth=floor(S.turn*(many-1.)+.5);bool odd=mod(nth,2.)>.5;vec3 dye=odd?sea:rose;
 // In the crown they part: every leaf has the colour of one of them.
 float run=fract(turn/4.-.5*S.u+(odd?.5:0.)),tail=way>0.?1.-run:run,glow=.22+comet2(tail,.30)*smoothstep(0.,.07,tail),x=abs(S.side)/max(12.,S.wide);
 c=dye*(fine*fine*(.30+.70*bell(x-.45,.42))*glow+bell(S.side,3.)*(.5+.6*kick)*1.1);
 return c*(.55+.45*smoothstep(1.15,.5,S.u))+dye*fine*.05;
}
vec3 ridges(Surf S){
 float p=S.act.y,k=S.act.z,met=S.act.w,fine=comb(S);if(S.more.w>.5&&!S.stem){k=floor(min(.999,S.turn)*3.);p=k<.5?S.more.x:k<1.5?S.more.y:S.more.z;}
 vec3 dye=k<.5?vec3(.56,1.,.012):k<1.5?vec3(.01,.86,.80):vec3(1.,.26,.008);
 if(S.stem)return mix(vec3(.30,.01,.55),dye,.10)*(.10+.5*bell(cycleDist(S.u-p),.12))*fine*.8;
 // A ridge rolls over the crown: broad crests with black between them, once around in its own number of beats.
 float x=S.side/max(12.,S.wide),r=S.rel.y*.9+.10*S.rel.x*S.rel.x*3.,crest=cycleDist(r*1.55+p),shape=smoothstep(.20,.12,crest)*smoothstep(.03,.12,S.u);
 vec3 c=dye*shape*(.40+.60*fine)*(1.05+.35*bell(crest-.13,.03))+(dye+.3)*bell(crest-.15,.016)*.35;
 // Where all three meet, every leaf points the same way for half a beat.
 float out_=bell(cycleDist(S.u-.5*(1.-met)),.13);c=mix(c,dye*(.35+.65*fine)*(.16+1.3*out_),met);
 return c*1.15+vec3(.05,.02,.22)*(bell(S.side,2.2)*.7+.12*fine);
}
vec3 owner(Surf S){
 float green=S.act.y,t=S.act.z,fine=comb(S),x=abs(S.side)/max(12.,S.wide),rib=S.stem?0.:bell(S.side,2.6);vec3 lime=vec3(.50,1.,.01);
 vec3 c=vec3(.30,.02,.52)*(fine*fine*(.16+.34*bell(x-.6,.3))+.75*rib);
 if(S.stem)return vec3(.42,.02,.45)*fine*(.2+.35*bell(S.side,S.wide*.6));
 // The colour is taken at the tip that faces the last owner, and goes in to the middle; then it runs out again, towards the next.
 float a=atan(S.rel.y,S.rel.x+.00001),d=a-S.act.w;d=abs(d-TAU*floor(d/TAU+.5));
 float took=smoothstep(1.25-1.5*t,1.45-1.5*t,length(S.rel))*(1.-smoothstep(1.6,3.,t)),mine=t<0.?0.:max(took,smoothstep(.4,1.2,t))*green;
 float side_=smoothstep(1.35,.55,d)*S.more.x,chev=smoothstep(.15,.42,.5+.5*cos(TAU*((S.u*S.len+.95*abs(S.side))/38.-ear[0].z*1.)) -.25*x)*bell(x,.62);
 c=mix(c,vec3(.10,.26,.01)*fine+lime*rib*.6,mine*.75);
 c+=lime*mine*chev*(.22+.95*side_)*(.55+.45*fine);
 if(S.more.y>.01&&length(S.rel)<.6)c+=lime*mine*bell(length(S.rel)-.3,.10)*fine*.4;
 return c;
}
vec3 voices(int id,Surf S){
 float power=S.act.x;if(power<=.001)return vec3(0);vec3 c;
 if(id==16||id==17){
  int code=int(S.act.w+.5),kind=code%2,half_=(code/2)%4;bool gust=kind==1;
  c=(gust?wind(S):siphon(S,code/8))*fanOf(S,half_)+accents(S,gust?vec3(.35,.9,1.):vec3(.8,1.,.2),gust);
 }else if(id==18)c=minds(S);else if(id==19)c=temple(S);else if(id==20)c=hole(S);else if(id==21)c=ribbons(S);else if(id==22)c=ridges(S);else c=owner(S);
 // The high tones only comb the last third, on two groups of leaves in a beat.
 if(!S.stem&&fxSound.y>.12){float beat=floor(ear[0].z),pick=dice(int(beat),3,7),g=max(bell(S.turn-pick,.07),bell(S.turn-fract(pick+.47),.07));c*=1.+.55*fxSound.y*g*smoothstep(.62,.8,S.u)*bell(fract((S.u*S.len-.62*abs(S.side))/18.)-.5,.22)*2.;}
 return c*power*fxSound.w*(.62+.38*fxSound.z);
}
// One effect here. old: what 0, Original, gives, which palm.glsl draws.
vec3 effect(int id,vec3 old,Surf S){
 if(id==0)return old;
 if(id<7)return roots(id,S);if(id>15)return voices(id,S);
 vec3 c=rave(id,S)+vec3(.95,.57,.16)*S.wave*bell(music.z*.54-(S.stem?S.u:length(S.rel)+.68),.15);
 return c*fxSound.w*fxSound.z*(.87+.24*S.level);
}
