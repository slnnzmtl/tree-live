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
// One effect here. old: what 0, Original, gives, which palm.glsl draws.
vec3 effect(int id,vec3 old,Surf S){
 if(id==0)return old;
 if(id<7)return roots(id,S);
 vec3 c=rave(id,S)+vec3(.95,.57,.16)*S.wave*bell(music.z*.54-(S.stem?S.u:length(S.rel)+.68),.15);
 return c*fxSound.w*fxSound.z*(.87+.24*S.level);
}
