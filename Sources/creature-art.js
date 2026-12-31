// The creatures that are made of plates: their parts, and for each kind the way a pose becomes a list of parts. Pure: the pose comes from creature-sim.js, the list goes to creature-parts.glsl. The Watcher has a shader of its own.
const creatureArt=(()=>{
 const {sin,cos,PI,min,max,abs,hypot,floor}=Math,tau=2*PI,add=(a,b,k=1)=>[a[0]+b[0]*k,a[1]+b[1]*k],sub=(a,b)=>[a[0]-b[0],a[1]-b[1]],mix=(a,b,k)=>[a[0]+(b[0]-a[0])*k,a[1]+(b[1]-a[1])*k];
 const unit=p=>creUnit(p[0],p[1]),polar=(a,r=1)=>[cos(a)*r,sin(a)*r],normal=p=>[-p[1],p[0]],angle=p=>Math.atan2(p[1],p[0]),clamp=creClamp,smooth=creEase,dist=creGap,pow=Math.pow;
 const cubic=([a,b,d,e],u)=>{const h=1-u;return [0,1].map(i=>a[i]*h*h*h+3*b[i]*u*h*h+3*d[i]*u*u*h+e[i]*u*u*u)};
 const lin=(x,y,u,v,colors)=>({along:[x,y,u,v],colors}),round=(x,y,r,colors)=>({round:[x,y,r],colors});
 // Materials, dark edge to dark edge.
 const chitin=['#0b0719','#452148','#180f29','#111323','#384961','#90b1c6','#170e28'],shellEdge='#8593ac';
 const jade=['#030c15','#1d4844','#638e56','#14322d','#0a171d'],gold=['#382318','#bf8f37','#ffeeae','#a5893e','#1c2422'];
 const ivory=['#312033','#9d754f','#fff1b9','#dbc196','#503d39','#171520'],amethyst=['#100c22','#462874','#d484fb','#4b2879','#170d29','#04091a'];
 const ice=['#0c1931','#487ca0','#defcff','#5cacdd','#204461','#070d18'],bronze=['#23111c','#ad4d16','#fff292','#e48822','#633515','#100b14'];
 const crimson=['#27070e','#a81738','#ff9660','#c72041','#4c061d','#170611'],acid=['#1b2715','#779149','#eeffb4','#6fa04a','#19241d'];
 const frost=['#152539','#65a3af','#fafffe','#b4dbf6','#476e94'],ocean=['#0b1436','#354898','#3af6de','#1777a7','#162150','#0b1026'];
 const timber=['#070a0b','#171919','#473126','#95633b','#e4ac65','#ffeea3'],moss=['#050c0c','#0a211e','#184133','#3a764f','#8fba64','#d7f987'];
 const lights={shade:['#01050aff','#01050aec','#01050a00'],aura:['#4fffe45c','#2acfdc26','#1dc7f800'],ember:['#ff7031e0','#fc132670','#ee091721','#93072a00'],honey:['#fff8ceff','#ffab25a0','#ffab2526','#ffab2500'],lichen:['#faffb8f0','#b7ff3266','#b7ff3226','#b7ff3200'],venom:['#faff94ef','#adff3d77','#43ed371a','#24ec4900'],violet:['#ffb5ffdf','#9b24f666','#9b24f626','#9b24f600'],blue:['#ccffffcc','#3586ff80','#3586ff26','#3586ff00']};
 const lizard=['#82e899','#104547','#267465','#438862','#1c4e4a','#082331','#6deaa4'];
 const hide=['#ff9748','#67182a','#2d0d20','#0c0516','#260b1c','#972127','#ffab55'];
 const shell=['#77c9f9','#172446','#101431','#1b4473','#60b7ed','#1e2964','#090815'];
 const rust=['#190c1d','#8f1c26','#ff5925','#ffc766','#c63928','#310c22','#06071a'];
 const cues={watcher:'#47ffdd',weaver:'#ff3553',serpent:'#8cff3b',centipede:'#ff642a',mantis:'#d0ff3e',kraken:'#3cdfff',skull:'#c585ff',scorpion:'#ff8535',parasite:'#ff204d',leviathan:'#ff3cc4',wraith:'#9deaff',swarm:'#55ffd3',santa:'#ffb934',mermaid:'#39fff9',leshiy:'#baff47',gecko:'#4dffa0',fox:'#ff9a4d',crab:'#7f8cff',spirit:'#58f0c8'};
 for(const k in cues)lights[k+'Light']=['#fffddca0',cues[k]+'64',cues[k]+'26','#00000000'];
 // Long bones, 100 along and 12 to each side, by what they are made of.
 const bones={violetLeg:[amethyst,'#bf62ff'],bronzeLeg:[bronze,'#ff7433'],jadeLeg:[jade,'#9dae78'],ivoryLeg:[ivory,'#dae48b'],ivoryArm:[ivory,'#ddee90'],jadeArm:[jade,'#dcee77'],jadeNeck:[jade,'#bdeb77'],jaw:[ivory,'#efc77b'],scorpionLeg:[bronze,'#e8ad56'],scorpionFoot:[bronze,'#ad7931'],clawArm:[bronze,'#fbbc4c'],clawWrist:[bronze,'#ff9453'],iceArm:[ice,'#beefff'],iceHand:[ice,'#77b2d6'],iceFinger:[ice,'#d0faff'],iceTip:[ice,'#aac3ef'],santaArm:[crimson,'#ffa163'],santaStaff:[gold,'#ffb44a'],mermaidArm:[ice,'#90fbe8'],mermaidWrist:[ice,'#9ce6fa'],foxClaw:[hide,'#fdab6b']};
 const joints={jadeJoint:jade,acidJoint:acid,bronzeJoint:bronze,crimsonJoint:crimson,frostJoint:frost,iceJoint:ice};
 // The profile of ribbons, from edge to edge.
 const arm=['#9752c4','#100c22','#462874','#b368f6','#d484fb','#4b2879','#170d29','#c88bff'],vein=['#320422','#320422','#a2113b','#ff614d','#ffdfac','#ff614d','#a2113b','#320422','#320422'],root=['#a0193b','#c23040','#ff5e50','#ff8a68','#ff5e50','#c23040','#a0193b'],veil=['#689ee408','#689ee44d','#a9cdf366','#689ee44d','#689ee408'];
 const wave=c=>[c+'00',c+'20',c+'40',c+'70','#fff4c8d0',c+'70',c+'40',c+'20',c+'00'];
 const orange='#ff9747',tongue='#f96430',slash='#bbff33',flash='#faffca',feeler='#9acd79',twig='#e53755',tail='#572419',talonTip='#d5feff',bronzeClaw='#ff8123',boneWave=wave('#ff6628'),bloodWave=wave('#f00630');
 const inks=[arm,vein,root,veil,orange,tongue,slash,flash,feeler,twig,tail,talonTip,bronzeClaw,boneWave,bloodWave];
 // Colours of the tail of the Mermaid, piece by piece: one gradient lies over the whole of it as it hangs at rest.
 const blend=(colors,u)=>{const x=clamp(u,0,1)*(colors.length-1),i=min(colors.length-2,floor(x)),at=(c,k)=>parseInt(c.slice(1+2*k,3+2*k),16);return '#'+[0,1,2].map(k=>Math.round(at(colors[i],k)+(at(colors[i+1],k)-at(colors[i],k))*(x-i)).toString(16).padStart(2,'0')).join('')};
 const TAIL=41,tailWay=(swim,lift,bend)=>{const out=[];let p=[0,0];for(let j=0;j<=TAIL;j++){const u=j/TAIL,a=1.55-1.5*u-.95*sin(swim-u*5)*u-.64*u+lift*u*.12+(bend?bend(u):0);if(j)p=add(p,polar(a),14.3);out.push({p,a,d:polar(a),r:76*pow(1-u,1.24)+12+u*6})}return out};
 const tailInks=tailWay(0,0).slice(0,TAIL).map(({p,d,r})=>[-1,-.5,0,.5,1].map(k=>{const [x,y]=add(p,normal(d),k*r);return blend(ocean,((x+48)*194+y*342)/(194**2+342**2))}));
 const scaleLight='#dbfeee',scaleDark='#0d3c72',tailEdge='#50eddb',hairs=['#161034','#543c9a','#225f86','#ae84fe'],rocketTrail='#ffd56c',sparks=['#fff6a0','#ff603e','#8afffa'],glows=['#7ffa422e','#8cfa41a8','#fffdbc'],lidLines=['#301205','#fed987'];
 inks.push(...tailInks,scaleLight,scaleDark,tailEdge,...hairs,rocketTrail,...sparks,...glows,...lidLines);
 const wakeLight='#fffee4',rain='#ffd171a0',core='#fffde9',lava=['#4e0734','#ff5019','#fffac6','#ff6821','#510a33'];
 // A streak of light: a wide faint line, a narrower one and a bright middle.
 const streaks=['#00ffd5','#58ffd5','#ffbb3c','#afff1c','#7e96ff','#ffc94a','#ff661f','#ffbf33','#ff4923','#ff305a','#ff6514'];
 const rays=['#14eacc42','#69dbae29'],web=['#ff4569','#ffb295','#f0c5ebbd','#ff4366','#ffb79f'],coilLines=['#a2ff58','#124833','#ff4a55'],swirl=['#128cff','#38ffed','#9c33ff'],souls=['#aa38ff50','#d4b6ff'],rims=['#ff519598','#9e5fff98','#ffdb9f98'],fall=['#ffbaec','#fff7ce','#ff42bd','#fffcfb'],trail='#dcff878a';
 for(const k in cues)inks.push(cues[k],cues[k]+'66',cues[k]+'b0');for(const k of streaks)inks.push(k+'26',k+'ac');for(const k of swirl)inks.push(k,k+'39');
 inks.push(core,lava,...rays,...web,...coilLines,'#d1ffff',...souls,...rims,...fall,trail);inks.push(wakeLight,rain);
 const lick=['#75172b','#fb5632','#ffeca2','#f22d2d','#610f19'],crack=['#e9ffff','#76aeff'];
 const downpour=['#92faedbd','#4cb0bea2'],gust=['#14374300','#287f8340','#8ef3c67a','#1b7c8738','#17495000'];
 inks.push(...crack,...downpour,gust,lick,lizard);
 const swarmInks=['#e6f187','#35ffba','#bb83ff','#6effd8','#ffbe61'];

 const parts={};
 for(const k in lights)parts[k]=g=>g.glow(0,0,1,lights[k]);
 for(const k in bones)parts[k]=g=>{const [m,edge]=bones[k];
  g.shape('M-4 0 L3 -11 L16 -13 Q56 -5 89 -8 L101 0 L92 7 L64 4 L12 11Z',lin(0,-13,0,10,m),edge,1.1);g.shape('M2 -3 L8 -8 L68 -5 L21 -4Z','#ffffff86');g.shape('M6 0 L15 -2 L81 0 L19 4Z','#000818ae')};
 for(const k in joints)parts[k]=g=>g.disc(0,0,1,round(-.26,-.35,1.34,joints[k]),joints[k][2],.07);
 const def=o=>Object.assign(parts,o);

 // The Weaver, a black widow: graphite plates, embers under them, an hourglass on the abdomen.
 const scythe=spurs=>g=>{
  g.shape('M-6 0 L3 -18 L18 -21 Q46 -13 100 -4 L101 3 Q59 2 20 13 L5 16Z',lin(0,-22,0,18,chitin),shellEdge,1);g.shape('M0 0 L11 -9 L45 -5 L85 -2 L41 -1 L9 9Z','#090919');g.shape('M2 0 L13 -6 L52 -4 L15 -2Z','#fd4e41');g.shape('M8 -16 L35 -14 L19 -10Z','#cee5fb');
  if(spurs)for(let j=0;j<3;j++)g.at(15+j*17,-13+j*2,0,1-j*.17,()=>{g.shape('M-4 1 L-16 -30 Q-4 -13 13 3Z','#1c162c','#98a2bc',.9);g.shape('M-16 -30 L0 0 L6 2Z','#ad5368')},1-j*.25)
 };
 def({
  scythe:scythe(false),scytheSpurs:scythe(true),
  weaverKnee(g){g.shape('M-34 -8 L-7 -22 L54 -43 L17 -11 L12 6 L-9 15 L-32 12 L-14 1Z',lin(0,-30,0,20,chitin),shellEdge);g.shape('M-16 -6 L1 -12 L32 -29 L0 -4 L-9 4Z','#ff4628');g.glow(0,-8,24,lights.ember)},
  weaverBelly(g){
   g.shape('M0 -166 Q151 -23 38 86 L0 108 L-38 86 Q-151 -23 0 -166Z','#070715','#57334d',3);
   g.paired(()=>{
    g.shape('M0 -139 L26 -109 L76 -125 L68 -86 L113 -96 L91 -46 L108 -25 L72 42 L14 76 L0 61Z',lin(0,0,105,-25,chitin),shellEdge);
    for(let j=0;j<4;j++)g.at(0,j*37-55,0,[.76,1,.91,.73][j],()=>{g.shape('M9 39 Q49 -2 70 -1 L114 -48 L91 4 L60 14 L13 45Z',lin(15,28,81,-14,chitin),'#8b4765',1.6);g.shape('M34 22 L80 -1 L98 -20 L85 1Z','#ff6146')},1)
   })
  },
  weaverGlass(g){
   g.shape('M0 -129 L12 -85 L44 -69 L10 -7 L31 40 L0 72 L-31 40 L-10 -7 L-44 -69 L-12 -85Z','#080519','#ee3043',3);
   g.shape('M-32 -63 L0 -46 L32 -63 L4 -5 L21 36 L0 59 L-21 36 L-4 -5Z',lin(0,-64,0,59,['#ffb044','#ff1739','#7b021c','#ff4b20']));g.shape('M0 -39 L5 -26 L0 -9 L-5 -26Z M0 18 L7 36 L0 48 L-7 36Z','#fff4af')
  },
  weaverSkull(g){g.shape('M0 -71 L89 -28 L68 69 L0 116 L-68 69 L-89 -28Z','#070612')},
  weaverCheek(g){for(let j=0;j<3;j++)g.at(0,34*j-32,0,1,()=>{g.shape('M4 27 L27 1 L99 -28 L76 1 L95 -3 L69 28 L35 45Z',lin(10,5,71,39,chitin),shellEdge);g.shape('M36 24 L64 9 L83 -3 L60 19Z','#b75262')})},
  weaverFang(g){
   g.shape('M-22 -19 Q21 -26 26 17 Q26 61 -11 106 Q5 45 -18 23Z',lin(-20,25,24,44,['#170914','#852740','#ffcb92','#713650','#120d1d']),'#d08f8d',2);g.shape('M-11 106 Q5 45 -10 20 L12 37Z','#ffe1b5');
   g.shape('M-4 -9 L30 7 L47 45 L25 24 L12 31 L-20 12Z',lin(-11,-5,26,26,chitin),shellEdge)
  },
  weaverBrow(g){g.shape('M0 8 L42 -29 L82 -39 L57 2 L81 -4 L51 37 L4 66Z',lin(2,32,66,-1,chitin),shellEdge);g.shape('M0 10 L15 32 L60 9 L12 48Z','#a9c3da')},
  weaverEyes(g){g.shape('M7 72 L58 47 L40 69 L18 76Z M48 72 L70 52 L64 70Z','#ff351c')},
  weaverPupil(g){g.shape('M16 70 L42 59 L33 69Z','#fff4ac')},
  weaverNose(g){g.shape('M0 -32 L17 12 L0 66 L-17 12Z',lin(-18,0,18,0,chitin),'#ad6881');g.shape('M0 -15 L5 12 L0 41 L-5 12Z','#f9352d')}
 });

 // The Serpent, a viper: rows of keeled scales, and a hood of ribs that opens.
 // Those of its ghosts have facets for outlines: a third of the triangles, so that two acts can overlap.
 for(let phase=0;phase<6;phase++)for(const ghost of [0,1])parts[(ghost?'ghostScales':'scales')+phase]=g=>{
  const colors=['#021216','#245353','#0e2926','#4b8655','#75a069','#0b3438','#06111c'];if(phase===1)colors.splice(2,3,'#a08f43','#443f1d','#e3c860');const skin=lin(0,-98,0,98,colors);
  g.shape('M-18 -90 L58 -90 L58 90 L-18 90Z',skin);
  for(let j=-4;j<=4;j++)g.at(-36+abs(j)*7,j*21,0,1-.08*abs(j),()=>{
   const mark=(phase+abs(j))%6===0,fill=mark?['#f1ff90','#dbec5a','#aec844','#75914a','#194a40'][abs(j)]:(phase+abs(j))%6>3?'#051b22':skin;
   if(ghost){g.shape('M-37 0 L5 -16 L43 -11 L58 0 L43 11 L5 16Z','#07161a');g.shape('M-32 0 L5 -14 L42 -9 L54 0 L42 9 L5 14Z',fill);g.shape('M-32 0 L6 -14 L36 -10.6 L6 -12.4Z',mark?'#ffffbf':'#94c68f');return}
   g.shape('M-34 0 L5 -15 L43 -10 L56 0 L43 10 L5 15Z',fill,'#07161a',1.7);
   g.line([[-32,0],[6,-13],[36,-10]],mark?'#ffffbf':'#94c68f',1.3);g.line([[-18,0],[12,-3],[30,0]],mark?'#5f6417':'#0c2929',2)
  },1)
 };
 def({
  serpentCore(g){g.disc(0,0,1,'#0e342e')},
  serpentHood(g){g.shape('M-24 11 Q-82 155 -222 96 L-168 58 L-252 62 L-157 20Z',lin(-170,12,-153,107,jade),'#8bb47c',2);
   for(let j=0;j<8;j++)g.at(-50-15*j,35-2*j,j*.106-.52,.9,()=>{g.shape('M3 -11 Q-9 63 -164 106 L-126 70 L-145 69 L-69 21Z',lin(-85,29,-49,93,jade),'#95ad67');g.shape('M-164 106 L-112 72 L-33 37 L-88 68Z',lin(-158,103,-32,35,gold));g.shape('M-79 64 L-115 79 L-65 46Z','#c9ff4d')},1-.063*j)},
  serpentSkull(g){g.shape('M-109 0 L-84 -82 L-17 -88 L104 -44 L138 -18 L138 18 L104 44 L-17 88 L-84 82Z','#061017','#b9c07d',2)},
  serpentJaw(g){
   g.shape('M-32 -25 L61 -22 L102 -6 L80 11 L26 17 L-29 12Z','#431223','#ac7546');g.shape('M-65 -20 Q-17 15 82 -17 L91 0 Q46 24 -38 21Z',lin(0,-15,4,22,gold),'#392818');
   for(let j=0;j<4;j++)g.at(j*14-14,9-j*2,0,1,()=>g.shape('M0 -5 L13 0 L3 20Z','#ead9a4'));g.shape('M43 -7 L76 1 Q102 18 118 67 Q86 29 55 26Z',lin(59,0,63,32,gold),'#ead79f')
  },
  serpentCheek(g){
   g.shape('M-87 -1 L-139 101 L-47 92 L58 62 L119 24 L124 0Z',lin(-43,0,-26,98,jade),'#86b56e');
   for(let j=0;j<4;j++)g.at(-71+20*j,41+6*j,0,1,()=>{g.shape('M66 -6 L-43 25 L-120 64 L-56 9 L-80 11 L-32 -10Z',lin(0,-18,12,33,jade),'#839a60');g.shape('M-120 64 L-44 15 L-20 10Z','#c4be70')});
   g.shape('M-28 55 L-42 28 L61 27 L47 50 L0 65Z','#050a0d')
  },
  serpentEye(g){g.shape('M-26 47 Q15 16 55 39 Q25 73 -26 47Z','#d9ff41','#fcffbb',2)},
  serpentPupil(g){g.shape('M-9 0 L0 -16 L9 0 L0 13Z','#040910')},
  serpentBrow(g){
   g.shape('M61 31 Q6 29 -112 99 L-56 35 L-159 48 L-56 7 L8 6Z',lin(-21,0,-10,65,gold),'#d7c880');g.shape('M50 29 L-46 23 L-105 78 L-49 37Z','#0a2425');g.shape('M0 0 L-49 13 L-8 26 L49 30 L89 20 L103 0Z',lin(15,0,11,30,jade),'#9fa453');
   g.shape('M48 36 L78 15 L114 11 L134 26 L105 43 L56 55 L20 67Z',lin(80,17,88,55,jade),'#83ad6c');g.shape('M85 28 L114 25 L101 35 L81 36Z','#01070c','#c8b56b')
  },
  serpentCrest(g){
   g.shape('M-95 0 L-43 -24 L21 0 L-43 24Z',lin(-45,-22,-45,24,jade),'#d1c779');g.shape('M-78 0 L-38 -8 L-7 0 L-38 8Z','#caff48');g.shape('M16 0 L62 -19 L113 -15 L142 0 L113 15 L62 19Z',lin(80,-20,80,20,jade),'#bcb871');g.shape('M26 0 L75 -5 L128 0 L72 2Z','#dbde86')
  }
 });

 // The Centipede.
 const segment=lit=>g=>{
  g.shape('M-37 -64 L13 -51 Q55 0 13 51 L-37 64 L-15 28 L-30 0 L-15 -28Z',lin(0,-63,0,60,amethyst),'#cf8afd',1.8);g.shape('M-17 -36 Q-2 0 -17 36 L9 21 L28 0 L9 -21Z','#090719');g.shape('M-17 0 L2 -11 L18 0 L2 11Z',lit?'#fff9a4':'#ff6122');if(lit)g.glow(0,0,44,lights.ember)
 };
 def({
  segment:segment(false),segmentLit:segment(true),
  centipedeFang(g){g.shape('M-28 -6 Q84 86 143 -31 Q80 33 38 -13 L36 3 L16 -10Z',lin(0,-14,30,54,bronze),'#ffbd5e',2);g.shape('M35 11 L69 7 L53 19 L89 17 L75 32Z','#ffda77')},
  centipedeCheek(g){g.shape('M-93 91 L-53 11 L50 0 L87 26 L32 60 L-20 76 L-3 55Z',lin(0,64,-23,-12,amethyst),'#d393ff');g.glow(40,40,65,lights.ember);g.shape('M0 57 L65 26 L31 52Z','#fff169')},
  centipedeCrest(g){g.shape('M-58 0 L-4 -41 L53 -24 L85 0 L53 24 L-4 41Z',lin(0,-39,0,38,amethyst),'#e288ff');g.shape('M-40 0 L0 -12 L68 0 L0 12Z','#ff711f')}
 });

 // The Mantis.
 def({
  mantisWing(g){g.shape('M0 48 Q102 116 47 201 L0 377Z',lin(0,45,71,68,jade),'#7ab38b');g.shape('M0 49 L97 73 Q108 183 19 321Z',lin(11,100,81,167,acid),'#bbda87');for(let j=0;j<8;j++)g.line([[16,86+j*23],[92-j*8,97+j*19]],'#18342c',2)},
  mantisBlade(g){
   g.shape('M-15 19 Q-74 -85 -222 -165 Q-29 -134 26 -29 L14 48Z',lin(-99,-141,-132,-74,ivory),'#efffb5',2);g.shape('M-220 -165 Q-86 -135 1 -32 L-72 -92Z','#caff34');
   for(let j=0;j<7;j++)g.at(-28-15*j,-24-j*17,0,1,()=>g.shape('M0 -12 L-30 5 L11 3Z','#defb73'))
  },
  mantisBody(g){
   g.shape('M0 164 L-61 66 L-22 -56 L-49 -182 L49 -182 L22 -56 L61 66Z',lin(-48,0,51,0,jade),'#ccfc97',3);g.shape('M0 156 L-9 -68 L0 -164 L9 -68Z','#baff3c');for(let j=0;j<6;j++)g.paired(()=>g.line([[5,87-j*23],[36-j*4,54-j*21]],'#bfff78',2))
  },
  mantisFace(g){
   g.shape('M0 81 L-3 -34 L109 -80 L82 -17 L40 28 L12 60Z',lin(0,-40,65,38,acid),'#c2f2b3');g.shape('M21 3 L91 -62 L76 -21 L39 17Z','#0c160a');g.glow(57,-15,69,lights.venom);g.shape('M30 2 L81 -44 L63 -9Z','#f2ff56');g.shape('M12 30 L43 30 L20 83 L22 54Z','#eee2ae')
  }
 });

 // The Kraken.
 def({
  cup(g){g.disc(0,0,1,'#1a0b37','#66f9ed',.35)},
  krakenMantle(g){
   g.shape('M0 -269 C-211 -125 -134 20 -91 66 Q0 118 91 66 C134 20 211 -125 0 -269Z',lin(-135,0,146,0,amethyst),'#b47bf7',3);
   g.paired(()=>{
    g.shape('M3 -251 Q100 -185 172 -77 L95 -92 L133 -29 L75 -41 L24 34Z',lin(19,-82,110,-126,amethyst),'#8b73d4');for(let j=0;j<6;j++)g.curve([[0,-209+j*26],[45,-149+j*23],[55,-168+j*22],[103,-107+j*17]],'#d09af5',2);
    g.shape('M15 62 L39 1 L142 -12 L125 66 L68 96Z','#130827','#9662dd',3);g.glow(85,41,98,lights.aura);g.shape('M34 26 Q80 60 127 12 Q81 101 34 26Z','#7cfff4')
   })
  },
  krakenPupil(g){g.shape('M-9 -13 L10 -13 L0 19Z','#1e0c30')},
  krakenFace(g){
   g.paired(()=>g.shape('M2 140 L8 68 L51 82 L62 143 L26 110Z',lin(0,65,40,130,amethyst),'#bc8cff'));g.shape('M0 -147 L21 -50 L0 59 L-21 -50Z','#311963','#6fd7fb');g.glow(0,-53,73,lights.aura);g.shape('M0 -117 L7 -56 L0 1 L-7 -56Z','#8fffff')
  }
 });

 // The Skull.
 for(let k=0;k<3;k++)parts['vortex'+k]=g=>g.shape('M0 -99 Q73 -105 90 -32 Q68 -83 0 -80Z',amethyst[k+1]);
 def({
  vortexHole(g){g.disc(0,0,100,'#020107','#4b2879',3)},
  skullHorns(g){g.paired(()=>{
   g.shape('M84 -193 C192 -205 350 -242 298 -399 Q454 -233 267 -129 L143 -57Z',lin(130,-257,291,-110,gold),'#ffdb7c',2);for(let j=0;j<6;j++)g.line([[178+j*27,-170-j*j*2.8],[183+j*27,-124-j*j*2.85]],'#563134',3);
   g.shape('M159 -100 L351 -184 L279 -89 L354 -99 L190 1Z',lin(168,-172,231,-72,ivory),'#c09361')
  })},
  skullJaw(g){g.paired(()=>{
   g.shape('M0 158 L82 133 L143 29 L165 -70 L121 -59 L73 70 L0 94Z',lin(0,0,140,42,ivory),'#b78568',2.5);for(let i=0;i<5;i++)g.at(12+20*i,85-i*i*1.5,.07*i,1,()=>g.shape('M-9 11 L-7 -22 L7 -31 L10 7Z','#eace99','#572d35'));g.shape('M0 114 L96 83 L48 137 L0 149Z','#2b1526')
  })},
  skullDome(g){g.shape('M0 -277 C-229 -278 -233 -103 -168 18 L-106 46 L-89 117 L0 137 L89 117 L106 46 L168 18 C233 -103 229 -278 0 -277Z',lin(-202,-43,186,-114,ivory),'#dfb873',3)},
  skullSocket(g){g.shape('M22 -64 Q73 -128 177 -103 L148 -8 L67 14 L33 -6Z','#100714','#83473d',4);g.shape('M7 -44 L88 -145 L211 -163 L137 -102 L33 -31Z',lin(97,-162,133,-65,gold),'#eed58c')},
  skullEye(g){g.shape('M-48 0 Q0 -22 41 0 Q0 24 -48 0Z','#ff4618');g.shape('M-13 0 L0 -11 L14 0 L0 12Z','#fff5ac')},
  skullCheek(g){
   g.shape('M47 19 L139 -10 L186 -35 L161 43 L98 48 L81 87Z',lin(84,-6,110,56,ivory),'#bb815d');g.shape('M10 -20 L42 44 L5 34Z','#130b12');for(let i=0;i<5;i++)g.at(10+i*19,102-i*i*.92,i*.05,1,()=>g.shape('M-10 -18 L6 -21 L10 19 L-4 29 L-10 26Z',lin(-10,0,9,0,ivory),'#462230'));
   g.shape('M81 82 L120 69 L102 135 L73 173Z',lin(72,106,119,114,ivory),'#62333b');g.shape('M4 -237 L64 -183 L29 -175 L46 -134 L0 -74 L13 -171Z','#632131','#e3ad58',2);g.line([[90,-236],[73,-219],[91,-198],[77,-177],[98,-155]],'#3f2530',4)
  },
  skullMark(g){g.shape('M0 -220 L11 -172 L0 -106 L-11 -172Z','#ffec97')}
 });

 // The Scorpion.
 def({
  scorpionTail(g){g.shape('M-52 -18 L-26 -42 L35 -30 L49 0 L35 30 L-26 42 L-52 18Z',lin(0,-40,0,40,bronze),'#db7c32',2);g.shape('M-42 0 L-8 -29 L22 -11 L9 0 L22 11 L-8 29Z','#150913');g.shape('M-24 0 L0 -8 L12 0 L0 8Z','#ff6c1b')},
  scorpionSting(g){g.shape('M-51 -18 Q-6 -79 84 0 Q17 -34 -4 15 L-42 23Z',lin(0,-46,0,30,bronze),'#ffce64',3);g.shape('M-17 -19 L0 -32 L34 -21 L0 -17Z','#fff6a1')},
  scorpionBack(g){for(let i=0;i<7;i++)g.at(0,-98+i*30,0,.54+i*.087,()=>{
   g.shape('M-114 -54 L-73 -43 L0 -71 L73 -43 L114 -54 L81 6 L0 36 L-81 6Z',lin(-108,0,109,10,bronze),'#d78333',3);g.shape('M-89 -28 L0 7 L89 -28 L0 25Z','#230d18');g.shape('M-41 -6 L0 2 L41 -6 L0 12Z','#fe551b');g.shape('M-82 -39 L0 -56 L82 -39 L0 -13Z','#2d1010');g.shape('M-29 -40 L0 -44 L30 -40 L0 -27Z','#ff9727')
  })},
  scorpionHand(g){
   g.shape('M-35 -37 Q133 -28 93 124 L-18 225 Q52 114 -43 82 L-71 27Z',lin(-57,-15,96,20,bronze),'#f8bf61',3);for(let i=0;i<4;i++)g.line([[-39+i*20,11],[-18+i*22,29],[-16+i*20,69]],'#5d270c',3);g.shape('M34 131 L16 127 L37 93 L21 84 L79 31Z','#410914')
  },
  scorpionThumb(g){g.shape('M-14 -9 Q-101 84 4 190 L-10 133 L9 101 L-15 87 L17 31Z',lin(-57,0,19,0,bronze),'#ffc551',2)},
  scorpionEye(g){g.glow(42,52,48,lights.ember);g.shape('M15 59 L74 35 L58 55 L31 64Z','#ffe675')}
 });

 // The Parasite.
 def({
  parasiteLobe(g){
   g.shape('M0 184 C-4 96 177 42 121 -62 Q87 -137 0 -70Z',lin(-5,10,122,-68,crimson),'#ff715f',3);g.shape('M8 -52 Q35 -167 98 -207 L118 -175 Q45 -139 55 -41Z',lin(31,-134,87,-83,crimson),'#ff7b48');
   for(let j=0;j<5;j++){const y=-56+j*31,c=[[3,y+58],[47,y],[98-j*10,y+48],[128-j*12,y-11]];g.curve(c,'#5b0828',11);g.curve(c,'#ff9776',2.7)}
  },
  parasiteEye(g){g.glow(0,0,49,lights.venom);g.shape('M-32 7 L9 -9 L49 -8 L1 9Z','#deff67')},
  parasitePupil(g){g.disc(0,0,5,'#160212')},
  parasiteMouth(g){g.shape('M0 166 Q-46 77 0 -128 Q55 41 0 166Z','#250219','#ffce88',3);for(let i=0;i<10;i++)g.paired(()=>g.at(9+sin(i*.34)*11,-73+i*20,.5,1,()=>g.shape('M0 -7 L-20 16 L4 4Z','#fee990')))},
  node(g){g.disc(0,0,1,'#fff386')}
 });

 // The Leviathan.
 def({
  leviathanSpine(g){g.shape('M206 -48 Q304 -32 357 18 L419 -17 L373 44 L290 23 L249 65Z',lin(288,-40,332,52,amethyst),'#cc86ff');g.shape('M260 -24 L358 10 L330 18Z','#fb59c1')},
  leviathanDisc(g){g.disc(0,0,278,'#120820','#ff6cbc',5)},
  leviathanBed(g){g.disc(0,0,238,null,'#260c29',55)},
  leviathanPlate(g){g.shape('M220 -47 L248 -43 L278 -20 L255 42 L216 45 L194 25Z',lin(237,-38,279,28,crimson),'#a5478f',2)},
  leviathanTooth(g){g.shape('M-7 -24 L7 -8 Q-3 25 -100 31 Q-48 11 -35 -25Z',lin(-52,-33,-9,30,ivory),'#ffacc3',1.5);g.shape('M-94 29 L-21 -20 L-38 11Z','#fff4d4')},
  leviathanRim(g){g.disc(0,0,249,null,'#ec27a2',3)},
  leviathanThroat(g){g.disc(0,0,45,'#000009','#ffc6fb',3)}
 });

 // The Wraith.
 def({
  wraithPalm(g){g.shape('M-22 -19 L21 -19 L46 39 L-17 45Z',lin(-20,0,39,32,ice),'#95cbed')},
  wraithSpine(g){g.shape('M-25 -9 L0 -19 L25 -9 L7 17 L0 37 L-7 17Z',lin(-15,0,18,0,ice),'#bceefa')},
  wraithRib(g){g.shape('M4 -9 C212 -101 188 54 30 84 Q207 -24 4 11Z',lin(0,21,157,16,ice),'#a9dfff',2.4)},
  wraithHeart(g){g.shape('M0 -54 L15 13 L0 97 L-15 12Z','#c4ffff')},
  wraithAntler(g){g.shape('M47 -4 L130 -53 L127 -158 L151 -91 L229 -155 L255 -260 L254 -185 L335 -247 L260 -128 L278 -92 L230 -112 L152 -37 L62 19Z',lin(69,-9,273,-196,ice),'#93c8ff',2);g.shape('M162 -85 L178 -150 L156 -200 L192 -166 L208 -231 L200 -132Z','#7393b5','#dbffff')},
  wraithFace(g){g.shape('M0 147 Q-175 8 -64 -99 L0 -139 L64 -99 Q175 8 0 147Z',lin(-108,-12,105,-64,ice),'#a6dff6');g.shape('M0 128 Q-119 -23 0 -92 Q119 -23 0 128Z','#010413','#2e3e6a',4);g.glow(0,0,83,lights.blue);g.shape('M0 -69 L9 -3 L0 86 L-9 -3Z','#deffff')}
 });
 // The Swarm.
 swarmInks.forEach((c,i)=>parts['insect'+i]=g=>{g.line([polar(2.41,10),[6,0],polar(-2.41,10)],c,2.1);g.disc(6,0,1.9,'#f8ffe9')});
 def({swarmHole(g){g.disc(0,0,1,'#020412')}});

 // A four-pointed glint, 10 to each side, and a snow crystal, 100 to each side.
 const spark=(g,x,y,r,color,spin=0)=>g.at(x,y,spin,r/10,()=>g.shape('M0 -13 L2 -2 L10 0 L2 2 L0 13 L-2 2 L-10 0 L-2 -2Z',color));
 const crystal=g=>{for(let j=0;j<6;j++)g.at(0,0,j*PI/3,1,()=>g.shape('M0 2 L-5 -53 L-27 -78 L-5 -67 L0 -100 L5 -67 L27 -78 L5 -53Z','#eaffff','#7dc9fd'))};
 sparks.forEach((c,i)=>parts['spark'+i]=g=>spark(g,0,0,10,c));
 def({crystal,flake(g){g.disc(0,0,1,'#bce8ffbf')},rocket(g){spark(g,0,0,10,'#fffcd2')},glint(g){spark(g,0,0,10,'#ffffee')},foamLight(g){g.disc(0,0,1,'#e0fff9')},foamBlue(g){g.disc(0,0,1,'#65e0ff')},drop(g){g.disc(0,0,1,null,'#a6fff8',.14)},pearl(g){spark(g,0,0,10,'#eefffa')},bubble(g){g.disc(0,0,1,null,'#60eedbc9',.27)}});
 // Santa.
 def({
  santaMantle(g){
   g.shape('M0 -52 C224 -62 231 130 353 294 L246 260 L277 325 L0 371Z',lin(36,190,287,93,crimson),'#ffbb54',4);g.shape('M97 16 Q118 219 222 318 L150 327 Q61 258 97 16Z',lin(105,175,180,143,frost),'#fafffe',1.6);
   for(let j=0;j<5;j++)spark(g,193+16*j,118+35*j,10,'#ffe199',j);g.shape('M0 236 L175 212 L190 264 L0 294Z',lin(0,221,16,292,chitin),'#c98931',1.6)
  },
  santaBuckle(g){g.shape('M-59 237 L0 224 L59 237 L52 307 L0 319 L-52 307Z',lin(-54,257,56,297,gold),'#ffeeae',1.6);g.shape('M0 244 L29 269 L0 301 L-29 269Z','#811436')},
  santaCuff(g){for(let i=0;i<4;i++)g.line([[-25,-24+13*i],[18,-15+13*i]],'#771522',6)},
  santaRing(g){g.disc(0,0,59,null,'#ffd585',4)},
  santaFur(g){g.shape('M0 346 Q-35 266 -101 247 L-79 231 Q-192 190 -178 81 L-212 116 L-158 -119 L0 -124Z',lin(-20,108,-167,190,frost),'#fafffe',1.6)},
  santaCap(g){g.shape('M-161 -117 Q-92 -396 127 -312 Q241 -291 252 -75 L151 -143 L23 -112Z',lin(-120,-230,195,-169,crimson),'#ffa762',3);g.shape('M53 -287 Q184 -227 245 -86 L141 -122 L87 -197Z',lin(81,-226,211,-260,crimson),'#80142a',1.6)},
  santaFace(g){g.shape('M-128 -93 Q0 -144 128 -93 L120 41 L0 121 L-118 31Z',lin(-130,0,125,0,['#3c1222','#b54936','#fead74','#823226','#331327']),'#b25941',1.6)},
  santaSocket(g){g.shape('M14 -37 L125 -63 L90 -6 L27 -1Z','#280b20')},
  santaEye(g){g.shape('M28 -24 L97 -38 L70 -12 L41 -11Z','#98ffff')},
  santaBrow(g){g.shape('M12 -24 Q55 -76 155 -60 L115 -35 L126 -45 L45 -20Z',lin(60,-65,69,-20,frost),'#fafffe',1.6)},
  santaLock(g){g.shape('M-39 0 Q69 73 5 155 Q-20 202 2 239 Q-74 191 -49 109 Q-18 51 -39 0Z',lin(-64,75,14,66,frost),'#adcbe6',1.6);g.shape('M-32 32 Q12 96 -34 165 Q-14 97 -32 32Z','#ffffffbc')},
  santaMoustache(g){g.shape('M-5 43 Q50 7 115 44 Q168 70 189 19 Q187 154 24 85 L3 63Z',lin(69,27,54,101,frost),'#fafffe',1.6)},
  santaNose(g){g.shape('M0 -48 L32 18 Q29 54 0 55 Q-31 55 -32 18Z',lin(-20,-10,28,49,['#742338','#ff8851','#ab1836']),'#ba4c30',1.6)},
  santaBrim(g){g.shape('M-184 -136 Q-8 -199 177 -139 L170 -68 Q0 -109 -179 -63Z',lin(0,-175,5,-61,frost),'#fafffe',1.6);for(let i=-3;i<=3;i++)spark(g,i*47,-127+i*i*2.6,i?11:21,'#622637')}
 });
 // The Mermaid.
 def({
  mermaidFluke(g){g.shape('M-16 9 Q83 -9 102 -66 Q149 -146 230 -139 Q188 -115 172 -59 Q159 13 30 14Z',lin(30,21,15,-117,ocean),'#88fffb',3);for(let j=0;j<5;j++)g.curve([[0,0],[131,-6-j*8],[146,-72-j*13],[205,-125]],j%2?'#985dfa':'#a4ffe6',2)},
  mermaidHand(g){g.shape('M-21 -9 Q12 -28 43 -13 L29 15 L-13 13Z',lin(0,-17,12,18,ice),'#defcff',1.6);for(let j=0;j<5;j++)g.line([[16,j*5-11],[39+sin(j*.8)*13,j*8-21],[56+sin(j*.8)*13,j*10-32]],'#b5ecf8',4.2)},
  mermaidBody(g){
   g.shape('M-87 35 Q-42 -52 -91 -116 L-103 -181 L-34 -209 L-22 -258 L22 -258 L34 -209 L103 -181 L91 -116 Q42 -52 87 35Z',lin(-93,-150,91,-137,ocean),'#51ecd4',1.6);
   g.paired(()=>{for(let j=0;j<6;j++)g.at(0,-146+j*31,0,1-.24*sin(j*.61),()=>g.shape('M0 16 L40 -9 L108 -48 L83 -4 L0 34Z',lin(25,-32,61,26,ocean),'#9efdfc',1.6));g.shape('M0 -129 L-2 -182 L109 -213 L91 -162Z',lin(0,-200,53,-138,amethyst),'#f8d68d',1.6)})
  },
  mermaidHead(g){
   g.shape('M0 65 L-50 20 L-58 -39 L0 -81 L58 -39 L50 20Z',lin(-83,-7,72,0,ice),'#cff9ff',1.6);
   g.paired(()=>{g.shape('M45 24 L62 -35 L126 -78 L105 -36 L118 -32Z',lin(65,-71,116,-17,ocean),'#97eee7',1.6);g.shape('M6 1 L48 -13 L36 7 L17 8Z','#201036');g.shape('M12 3 L40 -5 L29 5Z','#73fff8');g.shape('M0 -19 L-8 -136 L31 -71 L78 -123 L70 -65 L108 -83 L44 -24Z',lin(13,-122,48,-30,ocean),'#e2cb94',1.6)});
   g.shape('M-17 30 Q0 23 17 30 Q0 44 -17 30Z','#47133d');g.glow(0,-49,42,lights.violet);spark(g,0,-49,19,'#fff5d4')
  }
 });
 // The Leshiy: roots, moss and a mask of wood. Its bark is a row of colours from side to side, with the grain in it.
 const grain=(pal,seed,fine)=>{
  const C=c=>[1,3,5].map(i=>parseInt(c.slice(i,i+2),16)),row=Array.from({length:CRE_PAINT},()=>C(pal[0])),band=(a,b,color,alpha=1)=>{const c=C(color);row.forEach((was,i)=>{const lo=2*i/CRE_PAINT-1,part=alpha*clamp((min(b,lo+2/CRE_PAINT)-max(a,lo))*CRE_PAINT/2,0,1);row[i]=was.map((v,k)=>v+(c[k]-v)*part)})};
  band(-.97,.86,pal[1]);band(-.94,.39,pal[2]);band(-.88,-.14,pal[3]);band(-.82,-.55,pal[4]);band(-.8,-.74,pal[5]);band(.73,.85,pal[2]);band(.85,.88,pal[4]);
  if(fine)for(let j=0;j<14;j++){const k=-.93+j*.132+.04*sin(seed*19+j);band(k,k+.015+.064*(j%3)/2,j%3===1?'#ffe5a5':'#010c10',j%3===1?.42:.66)}
  return row.map(c=>'#'+c.map(v=>Math.round(v).toString(16).padStart(2,'0')).join(''))
 };
 const wood=(g,knots,pal=timber,seed=1)=>g.bark(knots,grain(pal,seed,knots[0][2]>9),i=>.1*sin(i*.36+seed)+.12*cos(i*.09-seed));
 const crown=side=>g=>{
  const e=side*29;
  // Lateral snags, a split antler and a broken inner tine.
  wood(g,[[109,-41,69],[248,-108,55],[345,-98,38],[464,-158,26],[557,-152,17],[650,-175,11],[755,-249+e,0]]);
  wood(g,[[330,-108,32],[410,-69,22],[499,-85,12],[575,-52+e,5],[664,-80,0]],moss);
  wood(g,[[497,-168,17],[565,-214,12],[586,-279+e,7],[647,-341,0]]);
  wood(g,[[581,-265+e,6],[633,-259+e,4],[702,-315+e,0]]);
  wood(g,[[520,-157,14],[601,-131,9],[696,-142+e,0]]);
  wood(g,[[145,31,74],[191,-110,79],[297,-193,58],[407,-230,43],[461,-310,33],[518,-348+e,19],[547,-412+e,9],[607,-462+e,0]]);
  wood(g,[[381,-215,35],[386,-308,26],[346,-365-e,13],[370,-463-e,0]],moss,5);
  wood(g,[[355,-346-e,14],[298,-402-e,9],[281,-463-e,0]]);
  wood(g,[[447,-297,30],[440,-382,18],[472,-435,11],[459,-504+e,0]]);
  wood(g,[[463,-421,9],[508,-448,5],[530,-482+e,0]]);
  wood(g,[[204,-137,59],[251,-262,42],[224,-346+e,22],[243,-411+e,10],[217,-487+e,0]]);
  wood(g,[[236,-290,19],[271,-327,9],[278,-407,0]],moss);
  wood(g,[[210,-87,23],[296,-165,27],[393,-223,10],[425,-297,0]],moss,7);
  wood(g,[[231,-66,10],[305,-123,22],[387,-128,7],[465,-165,0]],moss);
  // Hanging lichen and fine tips over the lit edge of the bark.
  for(let j=0;j<61;j++){const u=(j*.618)%1,x=292+358*u,y=-107-57*u+17*cos(u*9),l=(.53+.47*sin(j*2.3+side))*(58+123*(.5+.5*cos(u*17)));if(l>34)wood(g,[[x,y,2+j%6],[x-15,y+l*.4,2+j%3],[x-5,y+l*.79,1.5],[x-8,y+l,0]],moss,j)}
  for(let j=0;j<93;j++){const x=356+(j*57%252),y=-157+16*cos(x*.035)+21*sin(j*6.1);wood(g,[[x,y+8,2],[x-4,y,4],[x+8*sin(j),y-8-j%17,0]],moss,j)}
 };
 for(let j=0;j<5;j++)parts['leshiyRoot'+j]=g=>{
  const curl=48*cos(2*j);
  wood(g,[[0,0,45],[curl-12,78,41],[-.5*curl+8,178,27],[22,270,17],[12+curl,340,7],[99+curl,380,0]],j%2?moss:timber,j);
  wood(g,[[-7,23,14],[-curl,108,19],[15,161,12],[37,240,7],[15+curl,293,0]],moss,j);
  wood(g,[[0,43,21],[21+curl,129,17],[-22,224,11],[-4-curl,317,4],[-62,366,0]],j%2?timber:moss,j+2);
  for(let i=0;i<6;i++){const x=41*sin(i*7+j);g.curve([[x,-5],[x+curl,113],[x-curl*3,202],[x+curl*2,332+41*cos(24*i)]],moss[2+i%3],1.5)}
 };
 for(const k of ['cdff30','9147ff','9c43e0','ff6529','98efff'])parts['shard'+k]=g=>{g.shape('M-1 0 L-.17 -.25 L1 0 L.18 .18Z','#'+k);g.shape('M-1 0 L-.17 -.25 L.68 0Z','#fffbe2b0')};
 def({
  spray(g){g.disc(0,0,1,null,'#90fff6ae',.24)},pip(g){g.disc(0,0,1,'#cffb4d')},seed(g){g.disc(0,0,1,'#ffc281')},
  coilJaw(g){g.shape('M-141 7 Q-71 169 16 86 L106 30 L131 0 L-36 -4Z',lin(10,0,-18,106,['#22463b','#e2ff65','#25402c']),'#99ffc1',1.6);g.shape('M-5 54 L71 18 L20 52Z','#ff7622');g.shape('M87 24 Q123 44 136 75 L119 22Z','#fffcd1')},
  gate(g){
   for(let i=0;i<3;i++)g.disc(0,0,414+i*48,null,['#efbb71','#a66fff','#e387fe'][i],4);
   for(let i=0;i<40;i++)g.at(0,0,(i+1)*tau/40,1,()=>{g.shape('M429 0 L454 -19 L445 0 L454 19Z','#ecd085');g.at(523,0,0,30+i%4*14,()=>parts.shard9147ff(g))})
  },
  soul(g){g.shape('M-26 67 L-39 28 C-110 -8 -56 -76 0 -69 C64 -72 96 -4 39 26 L26 64 L16 46 L10 71 L0 46 L-12 68 L-17 45Z',lin(-60,-13,61,5,ivory),'#fff6ce',1.6);g.paired(()=>g.shape('M8 3 L49 -17 Q46 21 14 19Z','#28032a'));g.shape('M-10 32 L0 12 L10 32Z','#1a051e')},
  bloodFlower(g){for(let j=0;j<9;j++)g.at(0,0,(j+1)*tau/9,1,()=>{g.shape('M0 10 Q29 -51 7 -131 Q71 -77 17 11Z',lin(0,-24,56,-70,crimson),'#ff5d67',1.6);g.shape('M14 -17 L24 -81 L29 -36Z','#fff1a5')})},
  mothWing(g){
   g.shape('M0 11 Q192 -304 753 -437 Q719 -113 556 -55 Q733 306 181 403 Q116 391 39 81Z',lin(12,-133,692,74,amethyst),'#afffcd',6);
   for(let j=0;j<13;j++)g.curve([[0,15],[124,-22],[398,-158+31*j],[739-3.9*j*j,-420+j*62]],j%3?'#070d1b':'#99ffca',j%3?10:5)
  }
 });
 for(const k in cues)parts[k+'Sheet']=g=>g.shape('M0 0 L1920 0 L1920 1080 L0 1080Z',cues[k]+'29');
 // The year is drawn from strokes.
 const yearLines={2:[[0,22],[22,0],[102,0],[128,22],[128,76],[0,177],[0,200],[132,200]],0:[[24,0],[104,0],[128,24],[128,177],[104,200],[24,200],[0,177],[0,24],[24,0]],7:[[0,0],[131,0],[42,200]]};
 for(const k in yearLines)parts['year'+k]=g=>{const path='M'+yearLines[k].map(p=>p.join(' ')).join(' L')+(k==='0'?'Z':'');for(const [color,w] of [['#ff992426',42],['#ff9924ac',18],['#fffde9',4.3]])g.shape(path,null,color,w)};
 def({
  breaker(g){
   g.shape('M-240 0 C584 -34 269 -815 766 -979 C1077 -1081 1295 -914 1370 -691 L1370 34Z',lin(0,38,340,-870,['#000519','#2741ba','#25ffe6','#103bb0','#0afff9']),'#bcffff',5);
   g.shape('M437 -470 C372 -874 -8 -843 78 -484 C-170 -832 265 -1182 744 -952 Q523 -866 437 -470Z',lin(55,-640,381,-985,ocean),'#9effff',6);
   for(let i=0;i<27;i++){const x=23*i;g.curve([[x-175,14],[651+x,-147],[250+x,-905],[837+x,-997]],i%3?'#9ffffc78':'#11298e',4+i%4)}
  },
  leaf(g){
   g.shape('M-12 0 Q-89 -183 0 -270 Q74 -202 12 0Z',lin(-71,-162,48,-152,moss),'#afff58',2);g.line([[0,0],[5,-147],[0,-270]],'#f3ff77',3);
   for(const k of [-1,1])for(let h=0;h<6;h++)g.line([[0,-53-h*24],[k*37,-91-h*24]],'#cde84d',2)
  },
  leafEye(g){g.disc(0,0,103,'#03040a','#6ab7b1',2);g.disc(0,0,98,round(-15,-19,117,['#faffdd','#c5f5cf','#549599','#0e1532','#0a0918']))},
  leafIris(g){g.disc(0,0,1,round(0,0,1,['#170a00','#9a3108','#ffbe2c','#c2e445','#155749','#001719']));for(let i=0;i<48;i++)g.at(0,0,i*tau/48,1,()=>g.line([[.3,0],[.9,.02]],i%2?'#fefff660':'#011121ad',.02))},
  leafEyeLight(g){g.disc(0,0,98,round(0,0,98,['#00133100','#00133100','#0818311a','#080617b0']));g.disc(-24,-29,12,'#ffffffdc');g.disc(-8,-42,4,'#ffffff')}
 });
 def({
  leshiyCrownLeft:crown(-1),leshiyCrownRight:crown(1),
  leshiyFace(g){g.paired(side=>{
   g.shape('M-3 -304 Q130 -310 224 -172 L211 63 L141 157 L-3 185Z','#050808');
   wood(g,[[128,94,59],[208,23,61],[214,-102,57],[131,-214,65],[150,-335,23],[101,-465,0]],moss,side);
   wood(g,[[184,65,44],[244,-48,29],[233,-177,13],[323,-276,0]]);
   wood(g,[[191,102,41],[188,-28,32],[278,-154,17],[304,-237,0]],timber,5);
   wood(g,[[195,22,24],[258,-7,17],[318,-84,0]],moss);
   wood(g,[[68,-71,45],[102,-165,51],[73,-236,39],[101,-323,33],[59,-414-side*27,0]],timber,side);
   wood(g,[[48,-58,34],[52,-163,48],[29,-249,39],[55,-331,18],[37,-398,0]],moss);
   wood(g,[[17,-68,24],[39,-137,32],[9,-212,21],[15,-323,14],[0,-426,0]],timber,5);
   wood(g,[[125,-105,38],[171,-175,37],[164,-284,19],[193,-399,0]],timber,8);
   // Cheekbones and hollow temples.
   wood(g,[[111,135,39],[111,67,42],[157,10,32],[198,-40,20],[221,-107,0]]);
   wood(g,[[143,128,27],[157,65,35],[219,4,20],[252,-62,0]],moss);
   wood(g,[[38,45,19],[91,18,12],[148,-3,7],[165,-32,0]]);
   wood(g,[[34,4,15],[72,19,17],[130,-3,8],[158,-39,0]],moss);
   wood(g,[[51,40,8],[69,63,14],[86,115,9],[119,149,0]],timber,8)
  })},
  leshiyBrow(g){
   wood(g,[[3,0,25],[50,-25,43],[121,-53,41],[186,-64,27],[266,-147,0]],timber,4);wood(g,[[9,15,11],[74,-23,16],[140,-44,12],[243,-74,0]],moss);
   wood(g,[[11,-16,21],[65,-72,29],[138,-98,16],[181,-159,0]],moss);wood(g,[[35,-9,8],[131,-47,10],[205,-61,0]])
  },
  leshiyNose(g){
   g.paired(()=>{wood(g,[[6,-99,16],[18,-25,19],[22,11,24],[44,52,22],[26,87,0]],moss);wood(g,[[13,20,18],[37,40,18],[53,64,10],[40,73,0]])});
   wood(g,[[0,-104,14],[-5,-24,26],[1,27,31],[-3,68,40],[4,105,0]],timber,2)
  },
  leshiyMouth(g){g.shape('M-78 125 Q-12 83 72 125 Q15 106 -78 125Z','#010508')},
  // An iris reaches past its opening; dark lids lie over what is outside of it.
  leshiyIris(g){g.disc(0,0,99,round(0,0,99,['#170a00','#9a3108','#ffbe2c','#c2e445','#155749','#001719']));for(let i=0;i<240;i++){const h=sin(71.32*i)*.5+.5;g.at(0,0,i*tau/240,1,()=>g.line([[25+h*22,0],[57,2+4*sin(i*.17)],[81+12*sin(i*72),1]],i%3===0?'#011121ad':i%3===1?'#fefff660':'#f7840b6e',.5+h*1.7))}g.disc(0,0,92,null,'#7de3af',1.4)},
  leshiySocket(g){g.shape('M-61 -6 Q-2 -49 68 -13 Q12 49 -61 -6Z','#eefe8d')},
  leshiyLids(g){g.shape('M-61 -6 Q-2 -49 68 -13 L78 -18 Q-12 -56 -72 -9Z','#184133','#3a764f',1.6);g.shape('M-61 -6 Q12 49 68 -13 L80 -10 Q-3 86 -72 -5Z','#0a211e','#3a764f',1.6)},
  leshiyPupil(g){g.disc(0,0,1,'#020c08')},leshiyGlint(g){g.disc(0,0,1,'#ffffec')},
  leshiySlit(g){g.shape('M-89 0 Q1 -110 89 0 Q-3 110 -89 0Z','#ffeb82')},
  leshiySlitLids(g){g.shape('M-89 0 Q1 -110 89 0 L98 0 Q0 -160 -98 0Z','#473126');g.shape('M-89 0 Q-3 110 89 0 L98 0 Q0 160 -98 0Z','#473126')},
  mote(g){g.disc(0,0,1,'#fff8a6')}
 });

 // The palms. Build the surface relief once, in the local coordinates of each moving part.
 // These tapered strokes follow the light along a ridge instead of outlining the whole figure.
 const ridge=(g,points,colors)=>g.bark(points,colors,i=>.25*sin(i*.39));
 const scute=['#06151c','#217278','#9bfdd7','#367565','#113336','#05101a'];
 const obsidian=['#060614','#393554','#95b5da','#34304c','#100e20','#040514'];
 const cinder=['#240a18','#7e2432','#ff8053','#ffdc92','#b33827','#2c0b18'];
 const indigo=['#060819','#263566','#578adc','#c1fcff','#35559e','#171530','#040614'];
 const reed=['#010b16','#126269','#9cefc5','#316357','#112b30','#041019'];
 // Radial fibres have different lengths and widths. Keep the reflection on a separate, stationary surface.
 const iris=(colors,light,count)=>g=>{
  g.disc(0,0,1,round(0,0,1,colors));
  for(let i=0;i<count;i++)g.at(0,0,tau*i/count,1,()=>{
   const a=.18+.24*noise(i+4),b=.62+.34*noise(i+17);
   g.shape('M'+a+' 0 L.55 -.065 L'+b+' .075 L.58 .015Z',i%3?light+'a6':'#04111ea0')
  })
 };
 const pupil=g=>g.shape('M0 -1 C.33 -.42 .33 .42 0 1 C-.33 .42 -.33 -.42 0 -1Z','#01030b');
 // Gecko. A soft belly with overlapping keeled scales and two rows of light organs.
 const scaleRow=(g,n,step)=>{for(let i=0;i<n;i++)g.at(i*step,0,.12*sin(i*2),.75+noise(i+13)*.4,()=>{
  g.shape('M-12 0 Q0 -10 9 -2 Q7 9 -12 0Z',lin(0,-5,0,5,scute))
 })};
 def({
  geckoBody(g){
   ridge(g,[[-114,0,25],[-70,0,39],[-17,0,48],[24,0,43],[59,0,37],[93,0,27]],lizard);
   g.paired(()=>{
    ridge(g,[[-115,21,0],[-71,36,4],[-12,46,3],[42,37,3],[86,24,0]],scute);
    for(let j=0;j<3;j++)g.at(-88+j*9,9+10*j,-.025,.99,()=>scaleRow(g,10-j,18));
    for(let i=0;i<12;i++){
     const x=i*14-91,y=25+12*sin(PI*i/11),r=1.2+2.5*noise(i);
     g.glow(x,y,4*r,lights.lichen);g.disc(x,y,r,'#cfff77')
    }
   },true);
   ridge(g,[[-108,0,3],[-40,0,10],[68,0,8],[88,0,0]],scute)
  },
  geckoHead(g){
   g.shape('M-28 -19 C-3 -34 18 -59 52 -50 Q71 -48 80 -32 C115 -19 115 19 80 32 Q71 48 52 50 C18 59 -3 34 -28 19Z',round(64,-19,84,['#66bca0','#1c645e','#0a3237','#030e17']));
   g.paired(()=>{
    ridge(g,[[-27,25,0],[8,41,8],[38,49,4],[70,42,3],[98,20,3],[108,0,0]],scute);
    ridge(g,[[-18,7,0],[26,17,8],[55,12,6],[88,18,0]],scute);
    g.glow(47,32,36,lights.shade);g.glow(47,32,30,lights.lichen);
    g.at(12,5,0,.66,()=>scaleRow(g,7,17));
    for(let i=0;i<5;i++)g.disc(72+5*i,30-3*i,2.5-.25*i,'#a1ffb4');
    g.glow(93,9,7,lights.shade);g.disc(94,9,3,'#010908')
   },true)
  },
  geckoEye:iris(['#151115','#ef7021','#ffe865','#97cf43','#17251c','#08121e'],'#ffffc0',27),
  geckoPupil(g){g.at(0,0,.27,13,()=>pupil(g));g.glow(-5,-4,4,lights.honey);g.disc(-5,-4,1.85,'#ffffff')},
  geckoLid(g){g.disc(0,0,16,round(0,-5,18,lizard))},
  geckoLeg(g){
   ridge(g,[[-6,0,5],[12,-2,12],[39,-5,10],[78,-2,6],[103,0,7]],lizard);
   ridge(g,[[6,-5,0],[32,-11,2],[66,-7,1],[90,-4,0]],scute);
   for(let i=0;i<5;i++)g.glow(16+9*i,1-i*.7,1.9,lights.lichen)
  },
  geckoBand(g){
   g.shape('M-2 -21 Q12 0 -2 21 Q4 0 -2 -21Z','#06151ca0');
   g.glow(7,0,4,lights.lichen)
  },
  geckoKnee(g){g.disc(0,0,1,round(-.3,-.38,1.3,['#a7ffc8','#236353','#10363d','#081721']))},
  geckoFoot(g){
   for(let i=-2;i<=2;i++)g.at(0,0,i*.49,1-.12*abs(i),()=>{
    ridge(g,[[-3,0,5],[14,i,3.9],[27,-i,2.5],[37,-2*i,5],[44,-i,0]],scute);
    for(let j=0;j<3;j++)g.line([[33+j*3,-2*i-3],[34+j*3,-2*i+3]],'#ccff9480',1.5)
   });
   g.disc(0,0,9,round(2,-4,15,['#86c795','#185750','#041017']))
  },
  geckoTip(g){g.paired(()=>ridge(g,[[-24,0,6],[-6,4,4],[8,10,2],[18,18,0]],cinder),true)}
 });
 ['#a5ff55','#c8ff87','#77ffb2'].forEach((c,i)=>{parts['geckoMark'+i]=g=>{
  g.glow(0,0,22,lights.lichen);g.paired(()=>g.shape('M-11 0 Q-3 11 12 13 Q4 9 2 0Z',c),true)
 }});
 // Flying Fox. The claw at the wrist supports a fan of long fingers. Each web falls away
 // from the bone into a thin, vascular membrane, torn along the trailing edge.
 const wingFingers=[[465,-60],[343,112],[199,172],[73,147]],wrist=[165,-161];
 const wingEdge='M-4 -41 Q92 -70 159 -168 Q344 -161 465 -60 Q394 -50 375 7 L379 -21 Q350 37 343 112 Q312 67 280 76 L269 99 L270 78 Q229 78 199 172 Q169 94 131 101 L120 123 L123 102 Q91 102 73 147 Q55 88 -7 92';
 const embers=iris(['#0a030d','#1c0611','#ffb745','#e44824','#57111d','#130713'],'#ffb048',31);
 def({
  foxWing(g){
   g.shape(wingEdge+'Z',round(164,-160,329,['#140411','#5d0d26','#c02b2d','#691024','#23081a','#080718']));
   // Light leaks along the stretched tissue between the knuckles.
   for(const [i,tip] of wingFingers.entries()){
    const prev=wingFingers[i-1]||[296,-128],joint=add(mix(wrist,tip,.46),[22,-15]);
    for(let j=1;j<=9;j++){
     const u=j/10,end=mix(wrist,add(mix(prev,tip,u),[0,-sin(u*PI)*(i?87:0)]),.88),p=mix(wrist,end,.22+.2*noise(i*8+j)),q=add(mix(p,end,.47),[11,-7]);
     g.curve([p,q,add(q,[2,18]),end],j%3?'#2404198a':'#ff834078',j%3?2:3)
    }
    ridge(g,[[...wrist,10],[...joint,7],[...mix(joint,tip,.71),4],[...tip,0]],obsidian);
    g.glow(...joint,16,lights.ember);g.disc(...joint,3,'#ffcc7c')
   }
   g.shape(wingEdge,null,'#ff793b',1.8);
   ridge(g,[[-18,-47,17],[87,-87,14],[163,-161,10],[243,-153,6],[365,-119,0]],cinder);
   ridge(g,[[134,-123,4],[162,-156,13],[159,-190,6],[179,-219,0]],obsidian);
   ridge(g,[[136,-127,0],[161,-160,4],[162,-191,2],[179,-219,0]],cinder);
   g.glow(232,-39,79,lights.shade)
  },
  foxEcho(g){g.shape('M38 -59 Q109 -95 161 -170 Q345 -169 465 -60',null,lin(40,-54,465,-60,['#e4241900','#ff7732','#ffb84a00']),3)},
  foxSpot:embers,
  foxCloak(g){
   g.shape('M-14 -62 Q59 -131 75 -41 C99 39 42 143 -12 173 Q-4 61 -32 9Z',lin(-20,0,89,0,['#040310','#1f0b21','#580f27','#240b1e','#060612']));
   for(let i=0;i<4;i++)ridge(g,[[50,-76,9],[65-i*19,3,5],[40-i*17,92,3],[-11,164-i*16,0]],i===0?cinder:obsidian);
   ridge(g,[[51,-59,11],[49,-95,7],[73,-126,0]],cinder)
  },
  foxBody(g){
   ridge(g,[[0,-73,32],[0,-25,62],[0,39,46],[0,120,9]],hide);
   g.paired(()=>{for(let i=0;i<14;i++)g.at(0,-62+i*9,-.13+.29*noise(i),1-i*.045,()=>{
    ridge(g,[[0,-7,3],[21,-5,11],[44,13,9],[62+noise(i)*20,41,0]],i<6?cinder:obsidian)
   })})
  },
  foxHead(g){
   g.paired(()=>{
    g.shape('M14 -31 Q59 -61 76 -111 Q86 -42 43 -7Z',lin(26,-72,79,-51,hide),'#da774c',1.5);
    ridge(g,[[28,-28,7],[56,-55,8],[75,-107,0]],cinder)
   });
   g.shape('M0 -48 Q44 -50 56 -8 L43 16 L50 31 L24 24 L13 51 Q0 62 -13 51 L-24 24 L-50 31 L-43 16 L-56 -8 Q-44 -50 0 -48Z',round(0,-32,95,['#654059','#25111e','#080617','#161023']));
   g.paired(()=>{
    ridge(g,[[2,5,7],[14,-22,9],[35,-29,6],[53,-24,0]],obsidian);
    ridge(g,[[12,40,2],[19,12,7],[42,2,6],[57,-12,0]],cinder);
    ridge(g,[[14,32,4],[17,53,3],[11,63,0]],ivory);
    g.glow(23,-6,22,lights.shade)
   });
   ridge(g,[[0,-27,0],[0,1,8],[0,33,15],[0,44,7]],obsidian);
   g.shape('M-15 32 Q0 28 15 32 L0 46Z','#070411')
  },
  foxEyes(g){g.paired(()=>{g.glow(23,-6,33,lights.ember);g.shape('M12 -4 Q18 -12 34 -11 Q24 2 12 -4Z','#ffec8f');g.disc(22,-6,3,'#ffffff')})},
  foxFoot(g){for(const k of [-1,0,1])ridge(g,[[k*4,2,3],[k*8,-14,2],[k*6,-23,0]],ivory)},
  fruitBat(g){
   g.paired(()=>g.shape('M0 -4 Q9 -6 16 -20 Q33 -19 46 -5 Q33 -7 30 8 Q24 1 18 12 Q15 4 0 8Z',lin(0,-20,0,9,['#ff9c4a','#b52320','#280519','#060611'])));
   g.shape('M-5 -14 L0 -8 L5 -14 L5 2 L0 16 L-5 2Z','#100514')
  }
 });
 // Coconut Crab. Cold knuckled armour, with light leaking from the seams and the hot biting edges.
 const barb=g=>g.shape('M-15 4 Q6 -8 10 -35 Q16 -12 13 9Z',lin(-8,0,13,2,indigo));
 const nodules=(g,x,y,n)=>{for(let i=0;i<n;i++){
  const r=1.4+noise(i*3)*4;
  g.glow(x+noise(i+13)*24,y+i*6,r,roundShell)
 }};
 const roundShell=['#c4fcff','#448bd1','#15316c','#08071900'];
 const armourLeg=foot=>g=>{
  ridge(g,[[-5,0,5],[9,-2,12],[40,-3,foot?6:10],[76,-2,foot?4:7],[101,0,foot?0:6]],foot?rust:shell);
  g.shape('M1 -5 Q34 -12 87 -4 Q38 -5 9 1Z','#030519b0');
  for(let i=0;i<3;i++)g.at(16+i*13,-8,.38,.4-i*.06,()=>barb(g))
 };
 def({
  crabArm:armourLeg(false),crabLeg:armourLeg(false),crabFoot:armourLeg(true),
  crabKnuckle(g){g.disc(0,0,1.13,round(-.33,-.41,1.52,indigo));g.glow(-.33,-.4,.49,roundShell)},
  crabBack(g){
   g.shape('M-133 -8 C-127 -114 -75 -149 0 -143 C75 -149 127 -114 133 -8 Q116 57 0 74 Q-116 57 -133 -8Z',round(-17,-110,168,['#8daefa','#1c497e','#141c45','#060714']));
   g.paired(()=>{
    for(let i=0;i<6;i++){
     const a=i*.32+.19;
     g.at(116*sin(a),-30-103*cos(a),a,.8+noise(i)*.73,()=>barb(g));
     ridge(g,[[24,-115+i*24,0],[62,-110+i*24,9],[90+i*4,-96+i*25,16],[132,-57+i*20,0]],indigo)
    }
    nodules(g,78,-80,16);
    ridge(g,[[4,-138,0],[46,-133,4],[84,-107,4],[119,-49,0]],indigo)
   });
   g.glow(0,-61,88,lights.shade)
  },
  crabWheel(g){
   for(let i=0;i<11;i++)g.at(0,0,tau*i/11,1,()=>{
    g.shape('M.25 0 Q.52 -.52 1 -.32 Q.58 -.33 .4 .17Z',lin(.3,0,.83,-.47,indigo));
    g.shape('M.33 0 Q.44 -.22 .74 -.27 Q.5 -.15 .37 .04Z','#8bdfff')
   })
  },
  crabCore:iris(['#ffecac','#fa4d19','#fb6927','#43112e','#070717'],'#ffe994',21),
  crabFace(g){
   g.shape('M-101 -34 Q0 -4 101 -34 Q83 67 0 69 Q-83 67 -101 -34Z',lin(0,-34,0,66,['#305499','#080e25','#020412','#1a1a37']));
   g.paired(()=>{
    for(let i=0;i<5;i++)ridge(g,[[99-7*i,-41+18*i,0],[46-i*4,-14+12*i,13-i],[15,5+10*i,4],[5,24+6*i,0]],indigo);
    ridge(g,[[19,15,4],[62,-27,3],[115,-91,2],[182,-103,0]],rust);
    for(let i=0;i<4;i++)g.disc(35+i*13,-9-i*4,3-i*.3,'#7ceaff')
   })
  },
  crabMouth(g){
   ridge(g,[[33,18,4],[29,39,13],[14,61,6],[1,66,0]],rust);
   ridge(g,[[16,21,3],[14,37,6],[3,54,0]],indigo)
  },
  crabEye(g){
   ridge(g,[[0,49,13],[0,14,9],[0,-8,15]],indigo);
   g.glow(0,-10,38,lights.ember);g.disc(0,-10,13,round(-3,-15,19,['#ffef9d','#ffa426','#f32b0c','#330920']))
  },
  crabPupil(g){g.at(0,0,.15,10,()=>pupil(g));g.disc(-4,-5,2.4,'#ffffff')},
  crabHand(g){
   g.shape('M-21 15 C-115 -49 -83 -169 12 -192 Q-21 -164 -21 -132 L-7 -122 L-16 -109 L3 -99 L-7 -84 C66 -68 48 32 -21 15Z',round(-45,-88,114,['#628ad3','#1a437d','#0d162f','#030512']));
   for(let i=0;i<4;i++){
    g.at(-63-6*sin(i),-62-24*i,-1.1+.16*i,1-i*.1,()=>barb(g));
    ridge(g,[[-32+i*14,1,0],[-59+13*i,-52,7],[-60+10*i,-108,6],[-30,-159,0]],indigo)
   }
   nodules(g,-51,-112,15);
   ridge(g,[[27,-48,0],[-5,-84,8],[-19,-124,7],[-14,-162,5],[12,-192,0]],cinder);
   ridge(g,[[-37,-9,0],[-8,-24,8],[32,-37,0]],indigo)
  },
  crabThumb(g){
   g.shape('M-14 2 Q74 -64 -5 -157 Q20 -113 -3 -86 L10 -70 L-11 -58 L-7 -42 L-30 -24Z',lin(-15,-52,40,-55,rust));
   ridge(g,[[-24,-22,6],[10,-64,8],[12,-113,4],[-5,-157,0]],cinder)
  }
 });
 // Palm Spirit. Curled, split leaflets grow along a central rib. Leave black gaps
 // between the leaves so that the counter-rotation survives at a distance.
 const frond=(dark)=>g=>{
  const blade=dark?['#060d1a','#0e424e','#329697','#a4f5cd']:['#04151c','#157e74','#7bdf9e','#fbeca3'];
  g.paired(k=>{for(let i=0;i<13;i++){
   const u=i/13,x=6+187*u,y=k*(14*u+43*u*u),len=(19+39*sin(PI*(u+.1)))*(.65+.45*noise(i+21*k));
   g.at(x,y,k*(.08+.42*u),1,()=>{
    const tint=lin(0,0,44,50,blade);
    g.shape('M0 0 L21 18 L38 27 L58 50 L34 34 L16 25Z',tint)
   },len/50)
  }},true);
  ridge(g,[[-6,0,5],[80,13,4],[166,43,2],[223,72,0]],reed)
 };
 def({
  spiritFrond:frond(false),spiritDark:frond(true),
  spiritPetal(g){
   ridge(g,[[63,0,8],[112,-6,26],[158,14,14],[188,47,6],[233,42,0]],reed);
   ridge(g,[[106,-14,0],[148,-11,5],[179,8,3],[200,6,0]],gold)
  },
  spiritEye(g){g.shape('M-78 0 Q0 -72 78 0 Q0 72 -78 0Z',round(-8,-14,85,['#fffdcc','#b5eed0','#467f73','#071622']))},
  spiritIris:iris(['#15141e','#ff9d19','#ffe76b','#49d797','#1c876c','#073540','#020914'],'#fff7a0',59),
  spiritPupil(g){
   g.at(0,0,0,28,()=>pupil(g));
   g.glow(-9,-12,13,lights.honey);g.disc(-9,-12,4.5,'#fffef1');g.disc(-1,-17,1.9,'#ffffff')
  },
  spiritLids(g){
   g.paired(()=>{
    g.shape('M-78 0 Q0 72 78 0 L122 8 Q0 170 -122 8Z',lin(0,27,0,89,['#030915','#164842','#06111c','#103432']));
    for(let i=0;i<4;i++){
     const w=84+i*10,h=36+i*12;
     ridge(g,[[-w-18,0,0],[-w*.68,h*.58,4],[-w*.34,h*.89,5+i],[0,h,4+i],[w*.34,h*.89,5+i],[w*.68,h*.58,4],[w+18,0,0]],i===0?gold:i===2?scute:reed)
    }
    g.shape('M-78 0 Q0 72 78 0',null,'#b8ffcf',2)
   },true)
  }
 });

 // From here on: a pose becomes a list. L is a creatureList, c the creature. Everything below is in output pixels.
 const bone=(L,p,q,r,kind)=>{const len=dist(p,q);if(len>.5)L.at(p[0],p[1],angle(sub(q,p)),len/100,()=>L.part(kind),r/12)};
 // Which way a point lies, fading within 175 pixels: what points there does not flip over when the point goes through it.
 const toward=(from,to)=>{const d=sub(to,from);return add([0,0],unit(d),min(1,hypot(d[0],d[1])/175))};
 const joint=(L,p,r,kind)=>L.stamp(kind,p,r);
 // A ring on the wood only, of four ribbons.
 const pulse=(L,p,radius,width,color)=>ring(L,p,radius,radius,width,color,1);
 // A ring of four ribbons.
 const ring=(L,p,rx,ry,width,color,wood=0)=>{const k=.5523,P=(x,y)=>[p[0]+x*rx,p[1]+y*ry];for(let i=0;i<4;i++){const x=polar(i*PI/2),y=polar((i+1)*PI/2);L.ribbon([P(...x),P(x[0]+y[0]*k,x[1]+y[1]*k),P(y[0]+x[0]*k,y[1]+x[1]*k),P(...y)],color,width,{steps:16,wood})}};
 const rise=(t,a,b)=>smooth(clamp((t-a)/(b-a),0,1)),gate=(t,a,b,d,e)=>rise(t,a,b)*(1-rise(t,d,e)),noise=i=>{const v=sin(i*78.233+7.1)*43210;return v-floor(v)};
 // How much of a wave shows, and how strongly any of them does something between those moments.
 const shows=w=>1-smooth(clamp(w.gone,0,1)),during=(c,...at)=>c.waves.reduce((most,w)=>max(most,gate(w.t/w.span,...at)*shows(w)),0);
 const grip=(c,i,p)=>c.grips[i]||{p,lift:0};
 // What a kick does: how far a part is thrown that feels it so many ms late, down and out, and across; and which limb takes the most. Mids and highs have no part in it: nothing trembles. All 0 at rest and with “Physical response” at 0.
 const jolt=(c,ms)=>creJolt(c,ms/1000),sway=(c,ms)=>creJolt(c,ms/1000,true);
 // The body gives way against its feet, which stay where they are.
 const thrown=(c,kind)=>{const [x,y]=throws[kind];return [sway(c,40)*x*c.scale,jolt(c,40)*y*c.scale]};
 const throws={watcher:[24,30],weaver:[34,44],serpent:[0,0],centipede:[0,0],mantis:[30,26],kraken:[22,34],skull:[16,30],scorpion:[24,-26],parasite:[12,20],leviathan:[10,14],wraith:[24,-34],swarm:[0,0],santa:[26,-46],mermaid:[28,-24],leshiy:[14,26],gecko:[0,0],fox:[0,0],crab:[26,-24],spirit:[24,-34]};
 const spineAngle=(S,i)=>angle(sub(S[max(0,i-1)],S[min(S.length-1,i+1)]));

 function weaver(L,c,p0){
  const s=c.scale,look=c.look,e=c.effort,torso=add(p0,[look[0]*13,look[1]*11+e*18],s);
  const limb=(a,b,r,side,spurs)=>{const l=dist(a,b);if(l>.1)L.at(a[0],a[1],angle(sub(b,a)),l/100,()=>L.part(spurs?'scytheSpurs':'scythe'),side*r/20)};
  c.grips.forEach((g,i)=>{
   const side=i<4?-1:1,j=i%4,hip=add(torso,[side*48,-42+j*33],s),kick=jolt(c,20+14*j)*c.lead[i],lift=58*g.lift+e*54+104*kick;
   const knee=add(mix(hip,g.p,.39),[side*(72+31*sin(j*1.15)+58*kick),[-145,-99,95,164][j]+(j<2?-lift:lift)],s),ankle=add(mix(knee,g.p,.62),[side*(42+g.lift*30),j<2?-46:56],s),claw=add(mix(ankle,g.p,.78),[side*19,-9],s);
   limb(claw,g.p,6*s,-side,false);limb(ankle,claw,13*s,side,false);limb(knee,ankle,20*s,side,true);limb(hip,knee,27*s,side,true);
   L.at(knee[0],knee[1],angle(sub(knee,hip)),s,()=>L.part('weaverKnee'),s*side)
  });
  const belly=add(c.belly,[-52*sway(c,95),72*jolt(c,95)],s);L.stamp('shade',belly,200*s);
  L.at(belly[0],belly[1],-.00024*c.vel[0]+.16*sway(c,110),s*(1+.012*sin(c.clock*1.7)),()=>{L.part('weaverBelly');L.stamp('ember',[0,-9],90+28*e);L.part('weaverGlass')});
  L.at(torso[0],torso[1],-.19*look[0]+.12*sway(c,30),s,()=>{
   L.stamp('shade',[0,24],142);L.part('weaverSkull');
   L.paired(side=>{
    L.part('weaverCheek');L.at(43,78,-.42*e-.043*sin(3*c.clock+side)-.5*jolt(c,0),1,()=>L.part('weaverFang'));L.part('weaverBrow');L.stamp('ember',[32,65],54+21*e);L.part('weaverEyes');L.at(side*look[0]*6,look[1]*3,0,1,()=>L.part('weaverPupil'))
   });L.part('weaverNose')
  })
 }
 // The spine with a kick running down it: every link is thrown aside as much as the head was, so many ms later. The head is thrown back.
 const ripple=(c,wide,late)=>{
  if(!c.response||!c.felt.length)return c.spine;const s=c.scale,back=jolt(c,15)*30*s;
  return c.spine.map((p,i)=>{const a=spineAngle(c.spine,i),k=wide*s*sway(c,15+i*late)*min(1,.35+i/14),b=back*max(0,1-i/9);return [p[0]-sin(a)*k-cos(a)*b,p[1]+cos(a)*k-sin(a)*b]})
 };
 function serpent(L,c,p0){
  const s=c.scale,S=ripple(c,58,4.2),n=79,e=c.effort,look=c.look,radius=u=>s*(4+63*(1-u*u)*(.59+.41*min(1,u*4)))*(1+.42*jolt(c,u*330));p0=S[0];
  for(let i=n-1;i>=1;i--)L.stamp('serpentCore',S[i],radius(i/(n-1))*.93);
  for(let i=n-1;i>=1;i--){const r=radius(i/(n-1));L.at(S[i][0],S[i][1],spineAngle(S,i),max(38*s,r*.69)/100,()=>L.part('scales'+i%6),r/100)}
  const spread=e+.035*sin(c.clock*2)+.62*jolt(c,25),strike=c.hit+.8*jolt(c,0);
  L.at(p0[0],p0[1],c.heading+.2*sway(c,20),s,()=>{
   L.paired(()=>L.at(0,0,0,1,()=>L.part('serpentHood'),.81+.77*spread),true);
   const flick=clamp((sin(c.clock*3.2)-.55)/.45,0,1)*(1-strike);
   if(flick>.01){L.line([113,0],[135+65*flick,6*sin(c.clock*31)],tongue,3.7);for(const k of [-1,1])L.line([135+65*flick,6*sin(c.clock*31)],[135+110*flick,k*16*flick],tongue,3.7,1.5)}
   L.stamp('shade',[0,0],153);L.part('serpentSkull');
   L.paired(()=>{
    L.at(32,42,.26*spread+.31*strike,1,()=>L.part('serpentJaw'));L.part('serpentCheek');L.stamp('venom',[16,45],75+30*e,46);L.part('serpentEye');
    L.at(15+7*(look[0]*cos(c.heading)+look[1]*sin(c.heading)),45,0,1-.6*min(1,e),()=>L.part('serpentPupil'),1);L.part('serpentBrow')
   },true);L.part('serpentCrest')
  })
 }
 function centipede(L,c,p0){
  // The links are pressed together one after the other: each slides towards the head along the way the spine lies.
  const s=c.scale,R=ripple(c,26,3.4),S=c.response?R.map((_,i)=>{const x=clamp(i-4.4*jolt(c,10+i*3.4)*min(1,i/8),0,R.length-1),k=min(R.length-2,floor(x));return mix(R[k],R[k+1],x-k)}):R,hit=c.hit,open=c.effort*(1-hit)+.9*jolt(c,0),t=c.clock;p0=S[0];
  for(let i=76;i>0;i-=2){
   const u=i/78,size=s*(.46+.54*sin(PI*(.18+.82*u)))*(1-.48*u**4);
   L.at(S[i][0],S[i][1],spineAngle(S,i),size,()=>L.paired(sign=>{
    const w=9*t-i*.53+sign*PI*.5,swing=sin(w)*29,out=jolt(c,10+i*3.4)*c.lead[i/2%8]*38,knee=[-18+swing,85+cos(w)*10+out*.6],ankle=[-43+swing*1.4-out*.8,122+12*cos(w)+out];
    bone(L,[0,30],knee,8,'violetLeg');bone(L,knee,ankle,5,'bronzeLeg');L.ribbon([ankle,add(ankle,[-10,10]),add(ankle,[-20,16]),add(ankle,[-32,16])],bronzeClaw,3,{w1:1,steps:6})
   },true))
  }
  for(let i=77;i>0;i-=2)L.at(S[i][0],S[i][1],spineAngle(S,i),s*(1-.64*(i/78)**4),()=>L.part(i%8===1?'segmentLit':'segment'));
  L.at(p0[0],p0[1],c.heading,s,()=>{
   L.paired(side=>{
    L.ribbon([[52,25],[111,35],[139,165+52*jolt(c,30)],[233-40*jolt(c,70),147+19*sin(t*4+side)+96*jolt(c,70)]],orange,3.2,{w1:1.4});L.at(58,42,.6*open-.12*hit,1,()=>L.part('centipedeFang'));L.part('centipedeCheek')
   },true);L.part('centipedeCrest')
  })
 }
 function mantis(L,c,p0){
  const s=c.scale,b=c.hit,look=c.look,e=c.effort;
  c.grips.forEach((g,i)=>{const side=i<2?-1:1,p=add(p0,[side*32,90],s),k=add(mix(p,g.p,.5),[side*(89+30*jolt(c,30)*c.lead[i]),i%2===0?-147-62*g.lift-44*jolt(c,30)*c.lead[i]:94+48*g.lift+34*jolt(c,30)*c.lead[i]],s);bone(L,p,k,17*s,'jadeLeg');bone(L,k,g.p,10*s,'ivoryLeg')});
  L.at(p0[0],p0[1],look[0]*.1+.09*sway(c,30),s,()=>{
   L.paired(side=>{
    L.at(0,0,-.16*jolt(c,70),1,()=>L.part('mantisWing'));const strike=(side===1?b:c.hit2)+(.34+.3*side*(c.led%2?-1:1))*jolt(c,side===1?0:25),elbow=[214-55*e+135*strike,83-32*e-74*strike],wrist=[320-93*e+100*strike,-165-51*e+221*strike];
    bone(L,[14,-61],elbow,24,'ivoryArm');bone(L,elbow,wrist,33,'jadeArm');joint(L,elbow,17,'jadeJoint');
    L.at(wrist[0],wrist[1],.45*e-1.43*strike,1,()=>{L.part('mantisBlade');joint(L,[0,0],17,'acidJoint')});
    if(b>.03){const cut=[[502,-323],[293,9],[50,195],[-402,293]];L.ribbon(cut,slash,8*b,{alpha:b*.78,steps:44});L.ribbon(cut,flash,2,{alpha:b*.78,steps:44})}
   });
   L.part('mantisBody');const head=[look[0]*41-44*sway(c,60),-195+look[1]*36+e*23+30*jolt(c,60)];bone(L,[0,-94],head,26,'jadeNeck');for(let j=0;j<4;j++)joint(L,[look[0]*j*8,-110-17*j],13,'jadeJoint');
   L.at(head[0],head[1],look[0]*.33,1,()=>L.paired(side=>{L.ribbon([[32,-35],[82,-66],[73-20*jolt(c,60),-175],[197-60*jolt(c,100),-220+12*sin(3*c.clock+side)+92*jolt(c,100)]],feeler,3,{w1:1.4});L.part('mantisFace')}))
  })
 }
 const turned=(d,a)=>[d[0]*cos(a)-d[1]*sin(a),d[0]*sin(a)+d[1]*cos(a)];
 function kraken(L,c,p0){
  const s=c.scale,b=c.hit,look=c.look,t=c.clock,target=c.aim,spin=c.went*5.3*b;if(b>.003)L.stamp('shade',p0,s*364*b);
  for(let i=0;i<8;i++){
   const a=-1.39+i*tau/7,lead=i===7,g=grip(c,i,p0),aim=lead?target:g.p,reach=lead?min(dist(p0,aim),785*s):0,v=toward(p0,aim),d=lead?add(v,polar(a),1-hypot(v[0],v[1])):polar(a),n=normal(d),wobble=sin(1.7*t+i*1.8),g1=c.lead[i],in1=jolt(c,65)*g1,out1=jolt(c,130)*g1;
   const tip=lead?add(p0,unit(sub(aim,p0)),reach):mix(aim,add(p0,polar(a+spin),s*835),b),p=add(p0,polar(lead?.35:a,75*s)),q=add(add(p0,turned(d,spin*.46),(194+215*b)*s),n,(190*wobble-70+130*in1)*s),r=add(add(tip,n,(182+102*wobble-190*out1)*s),d,(126-200*b)*s);
   const C=[p,q,r,tip],w0=(lead?60:49)*s;L.ribbon(C,arm,2*w0,{w1:2*1.6,steps:44,arm:1,phase:(3*t-i)%tau});
   for(let j=0;j<=44;j+=2){const u=j/44,m=cubic(C,u),k=normal(unit(sub(cubic(C,u+.002),m))),w=w0*(1-u**1.1)*(1+.1*sin(24*u-3*t+i))*(1+.5*jolt(c,60+u*150)*g1)+1;if(w*.245>.7)L.stamp('cup',add(m,k,.43*w),w*.245)}
   if(lead)L.stamp('aura',tip,55*s)
  }
  L.at(p0[0],p0[1],look[0]*.14+.13*sway(c,40),s*(1+.045*sin(2*t)+.18*c.effort),()=>{L.stamp('shade',[0,-24],216);L.at(0,0,0,1+.16*jolt(c,20),()=>L.part('krakenMantle'),1-.2*jolt(c,20));L.paired(()=>L.at(81+look[0]*9,44,0,1,()=>L.part('krakenPupil')));L.part('krakenFace')})
 }
 function vortex(L,p,r,spin,t){
  L.at(p[0],p[1],spin,r/100,()=>{L.part('vortexHole');for(let j=0;j<8;j++){const u=(j/8+t*.66)%1;L.at(0,0,spin*.6+u*3,.12+.88*(1-u),()=>{for(let k=0;k<6;k++)L.at(0,0,(k+1)*tau/6,1,()=>L.part('vortex'+k%3,sin(PI*u)))})}})
 }
 function skull(L,c,p0){
  const b=c.hit,open=c.effort*.38+b*.88+.62*jolt(c,0),look=c.look,jaw=75+open*127;
  L.at(p0[0],p0[1]+4*sin(c.clock*2.1),look[0]*.095,c.scale*(1+b*.14),()=>{
   L.stamp('shade',[0,0],360);L.at(0,-26*jolt(c,80),.1*sway(c,80),1,()=>L.part('skullHorns'));vortex(L,[look[0]*22,109+open*54],54+102*open,c.clock*.92,c.clock);L.paired(()=>bone(L,[132,13],[116,jaw+28],16,'jaw'));L.at(0,jaw,0,1,()=>L.part('skullJaw'));
   L.at(look[0]*39+20*sway(c,30),look[1]*24-40*jolt(c,30),.07*sway(c,30),1-.09*abs(look[0]),()=>{
    L.part('skullDome');L.paired(side=>{L.part('skullSocket');L.stamp('ember',[91,-43],116);L.at(87+side*16*look[0],-43+look[1]*11,-.32,1,()=>L.part('skullEye'));L.part('skullCheek')});L.stamp('ember',[0,-172],87);L.part('skullMark')
   },1)
  })
 }
 function scorpion(L,c,p0){
  const b=c.hit,s=c.scale,hit=c.aim,look=c.look;for(const w of c.waves){const t=w.t/w.span;if(t>.2)L.fade(shows(w),()=>pulse(L,w.at,(t-.18)*1480,128*w.power*(1-t),boneWave))}
  c.grips.forEach((g,i)=>{const side=i<4?-1:1,p=add(p0,[side*34,42*(i%4)-63],s),knee=add(mix(p,g.p,.46),[side*(65+26*jolt(c,30)*c.lead[i]),-87-28*g.lift-40*jolt(c,30)*c.lead[i]],s);bone(L,p,knee,19*s,'scorpionLeg');bone(L,knee,g.p,12*s,'scorpionFoot');joint(L,knee,13*s,'bronzeJoint')});
  const side=c.side,tip=add(p0,[(206+130*abs(look[0]))*side-84*side*jolt(c,75),-195+105*look[1]-75*c.effort-92*jolt(c,75)],s),axis=unit(sub(hit,tip)),end=mix(tip,add(hit,axis,-82*s),b),curve=[add(p0,[0,-76],s),add(p0,[-364*side-48-120*side*jolt(c,35),-478+70*jolt(c,35)],s),add(end,[50*side,-214],s),end];
  L.ribbon(curve,tail,32*s,{steps:44});
  for(let i=0;i<=14;i++){const u=i/14,p=cubic(curve,u);L.at(p[0],p[1],angle(sub(cubic(curve,u+.01),p)),s*(1.15-.48*u),()=>L.part('scorpionTail'))}
  L.at(end[0],end[1],angle(axis),s,()=>{L.stamp('ember',[0,0],108);L.part('scorpionSting')});
  L.at(p0[0],p0[1],look[0]*.16,s,()=>{
   L.part('scorpionBack');
   L.paired(k=>{const mine=1+.4*k*(c.led%2?-1:1),wrist=[240+67*c.effort+52*jolt(c,20)*mine,122+50*b-46*jolt(c,20)*mine];bone(L,[41,27],[203,-6],37,'clawArm');bone(L,[203,-6],wrist,29,'clawWrist');L.at(wrist[0],wrist[1],.3+k*.1*look[0],1,()=>{L.part('scorpionHand');L.at(-29,44,.33+.47*c.effort-.7*b+.7*jolt(c,0)*mine,1,()=>L.part('scorpionThumb'))});L.part('scorpionEye')})
  })
 }
 function parasite(L,c,p0,routes){
  L.keep(0,0);const s=c.scale,t=c.clock,b=c.hit,look=c.look,beats=max(0,sin(6*t))**6+.51*max(0,sin(6*t-1.8))**14,radius=(600+c.effort*220+b*1320)*(1-c.shrink)*s*(1+.2*jolt(c,110)),aim=toward(p0,c.aim),heart=add(p0,look,62*s),many=routes.reduce((n,r)=>n+r.length,0)>700;
  routes.forEach((route,i)=>{
   const back=dist(heart,route[0])>=dist(heart,route.at(-1)),near=back?route.at(-1):route[0],d=unit(sub(near,heart)),a=angle(d),len=dist(near,heart),reach=radius*(.85+.32*(d[0]*aim[0]+d[1]*aim[1]))+17*sin(3*t+i);
   if(reach<15||len>reach+260||!L.room(200))return;
   const pt=add(heart,d,min(reach,len)),m=add(heart,polar(a+sin(i*52)*.76,min(280,len*.62)*s)),w=(.5+.5*clamp((reach-len+250)/240,0,1))*(i%3===0?19:11)*s;
   L.ribbon([heart,add(m,normal(d),64*s*sway(c,60)*c.lead[i%8]),add(pt,polar(i*7+t*.22,83*s)),pt],vein,w*1.6*(1+.7*jolt(c,50)),{steps:44});if(len>reach)return;
   const N=route.length,at=k=>route[clamp(back?N-1-k:k,0,N-1)],size=total=>(1+.3*sin(total*.048-t*6))*(1+1.1*jolt(c,60+total*.22))*w*clamp((reach-total)/100,.12,1);let total=len;
   for(let j=1;j<N;j++){
    const p=at(j),prev=at(j-1),was=total;total+=dist(p,prev);if(total>=reach||!L.room(200))break;
    // A smooth way through the points, a ribbon each.
    L.ribbon([prev,add(prev,sub(p,at(j-2)),1/6),add(p,sub(at(j+1),prev),-1/6),p],root,1.5*size(was),{w1:1.5*size(total),steps:6});
    // A mask with very many branches has roots without buds: the list of a frame has an end, and the body comes last.
    if(many)continue;const bud=add(p,polar(i+j*3,32*s));L.line(p,bud,twig,2.2*s);L.line(bud,add(bud,polar(i+j*3+.66,22*s)),twig,2.2*s,.8*s);L.stamp('node',p,.4*size(total));if(j%4===0)L.stamp('ember',p,29*s)
   }
  });
  L.at(heart[0],heart[1],.05*sin(t*2)+.1*sway(c,30),s*(1+.085*beats+.12*c.effort+.36*c.shrink),()=>{
   L.stamp('ember',[0,0],268);L.paired(side=>{const own=jolt(c,side<0?0:70);L.at(24*own,-16*own,.1*own,1+.2*own,()=>L.part('parasiteLobe'));L.at(85+24*own,side*13-43-16*own,-.45,1,()=>{L.part('parasiteEye');L.at(side*look[0]*8,look[1]*3,0,1,()=>L.part('parasitePupil'))})});L.at(0,0,0,1,()=>L.part('parasiteMouth'),1+.22*jolt(c,25))
  });
  for(const w of c.waves){const t=w.t/w.span;L.fade(shows(w),()=>pulse(L,w.from,t*1670,200*w.power*(1-t),bloodWave))}
 }
 function leviathan(L,c,p0){
  const b=c.hit,e=c.effort,t=c.clock;
  L.at(p0[0],p0[1],0,c.scale*(1-.18*e+b*1.85)*(1-.974*during(c,.37,.695,.76,.995)),()=>{
   const shift=[c.look[0]*56,c.look[1]*56];L.stamp('shade',[0,0],540);L.stamp('violet',[0,0],473);
   for(let i=0;i<32;i++)L.at(0,0,tau*i/32+t*.058+.05*sway(c,0),(i%4===0?1:.86)+.13*jolt(c,0)*c.lead[i%8],()=>L.part('leviathanSpine'),1);
   L.part('leviathanDisc');
   for(let j=4;j>=0;j--){const u=j/5,n=19-j*2;L.at(shift[0]*u,shift[1]*u,(j%2?1:-1)*(t*.28+e*1.4+c.turn+.2*jolt(c,20+j*28)),(1-u*.91)*(1+.027*sin(4*t-1.5*j)-.13*jolt(c,20+j*28)),()=>{
    L.part('leviathanBed');for(let i=0;i<n;i++)L.at(0,0,(i+1)*tau/n,1,()=>{L.part('leviathanPlate');L.at(230,0,.08+e*.77-b*.32+.75*jolt(c,10+j*28)*c.lead[i%8],1,()=>L.part('leviathanTooth'))});L.part('leviathanRim')
   })}
   L.stamp('violet',shift,112);L.at(shift[0],shift[1],0,1,()=>L.part('leviathanThroat'))
  })
 }
 function talon(L,wrist,side,lift,s){
  L.at(wrist[0],wrist[1],side*.3,s*side,()=>{
   L.part('wraithPalm');
   for(let i=0;i<5;i++){const p=[i*14-18,31],q=add(p,polar(2.26-i*.35-.3*lift,34+sin(PI*i/4)*25)),r=add(q,[-8+(i-2)*5,26+22*lift]);bone(L,p,q,8,'iceFinger');bone(L,q,r,5,'iceTip');L.ribbon([r,add(r,[-3,8]),add(r,[-9,18]),add(r,[-19,24])],talonTip,2.7,{w1:.8,steps:6})}
  },s)
 }
 function wraith(L,c,p0){
  const b=c.hit,rise=.56*c.effort+b*.72,s=c.scale,t=c.clock,look=c.look,p=add(p0,[0,-26*rise+14*sin(t*1.9)],s),ribs=jolt(c,35);
  for(const side of [-1,1]){
   const shoulder=add(p,[side*103,-58],s),elbow=add(p,[side*(263+85*rise+52*jolt(c,70)),132-136*rise-84*jolt(c,70)*(1+.4*side*(c.led%2?-1:1))],s),hand=mix(grip(c,side===1?1:0,elbow).p,add(p,[side*539,-290],s),clamp(.94*rise,0,1));
   bone(L,shoulder,elbow,24*s,'iceArm');for(const i of [-1,1])bone(L,add(elbow,[9*i,0],s),add(hand,[0,11*i],s),9*s,'iceHand');talon(L,hand,side,rise,s);
   for(let i=0;i<8;i++){const from=add(shoulder,[i*14*side,0],s),tip=add(p,[side*(73+22*i+49*sin(t+i*.61))+70*sway(c,150),286+114*cos(i*1.1+t*.7)+110*jolt(c,150)*c.lead[i]],s);L.ribbon([from,add(from,[side*163,83],s),add(tip,[-side*121,-149],s),tip],veil,(12-i)*s,{steps:16})}
  }
  L.at(p[0],p[1],-look[0]*.06+.08*sway(c,40),s,()=>{
   L.stamp('blue',[0,-54],260);for(let i=0;i<14;i++)L.at(30*sway(c,40+i*12)*i/13,-112+i*(30+4*jolt(c,40+i*12)),0,1-i*.036,()=>L.part('wraithSpine'));
   L.paired(()=>{for(let i=0;i<8;i++){const k=1-i*.063;L.at(0,-72+29*i,-.33*rise+.035*sin(t*2+i*.3)-.24*ribs,k*(1+.31*rise+.24*ribs),()=>L.part('wraithRib'),k)}});
   L.stamp('blue',[0,17],98);L.part('wraithHeart');L.at(look[0]*37+22*sway(c,60),-173+look[1]*29-30*jolt(c,60),.15*look[0]+.1*sway(c,60),1,()=>{L.paired(()=>L.at(0,0,-.24*rise-.3*jolt(c,95),1,()=>L.part('wraithAntler')));L.part('wraithFace')})
  })
 }
 // Every insect keeps its number, so the same ones move between the eye, the skull, the star and the branches. The star has seven points.
 const insects=Array.from({length:720},(_,i)=>{
  const a=tau*i/720,h=i*2.399963,eye=i<270?[478*cos(a*720/270),219*sin(a*720/270)**3]:polar(h,70+(i%19)*7.4);
  const face=i<240?[cos(a*3)*268,sin(a*3)*308-36]:i<470?[(i%2?1:-1)*(114+68*cos(h)),53*sin(h)-55]:i<565?[(i%2?1:-1)*(9+i%51),9+1.5*(i%51)]:[(i%13-6)*23,114+(i%11)*11-abs(i%13-6)*6];
  const ray=tau*(i%7)/7-PI/2,star=i<540?mix(polar(ray,325),polar(ray+3*tau/7,325),(i%89)/89):polar(h,355);return {forms:[eye,face,star],h,scatter:polar(h,340+480*((i*37)%107)/107)}
 });
 const mothPoint=(i,s,t)=>{
  const side=i%2?1:-1,a=i*2.39996,upper=i%5<3,r=i%11<3?1:Math.sqrt(noise(i+19)),f=upper?.49:-.74,u=(upper?460:318)*r*cos(a),h=(upper?189:154)*r*sin(a),flap=.57+.43*(.5+.5*cos(t*23));
  return [side*((upper?377:311)+u*cos(f)+h*sin(f))*flap*s,((upper?-141:141)-u*sin(f)+h*cos(f)+66*sin(23*t))*s]
 };
 function swarm(L,c,p0,routes){
  const b=c.hit,e=c.effort,t=c.clock,k=t*.24,form=floor(k)%4,next=(form+1)%4,fade=smooth(clamp((k%1-.75)*4,0,1)),s=c.scale,iris=form===0?1-fade:next===0?fade:0;
  L.stamp('violet',p0,390*s,390*s,(1-b)*(.23+.77*iris));if(iris>0&&b<.99)L.stamp('swarmHole',p0,74*s*iris*(1-b));
  insects.forEach((dot,i)=>{
   const route=routes.length?routes[i%routes.length]:[p0],along=(.5+.5*sin(dot.h+t*1.8))*(route.length-1),j=floor(along),at=f=>f===3&&routes.length?mix(route[j],route[min(route.length-1,j+1)],along-j):add(p0,dot.forms[f===3?2:f],s);
   let pos=mix(at(form),at(next),fade);const d=sub(c.aim,pos);pos=add(pos,d,.52*Math.exp(-hypot(d[0],d[1])/(192*s))*(1-min(1,e)));pos=add(pos,polar(dot.h+t*(2+i%4),s*(6+i%12)));pos=add(pos,dot.scatter,s*(b+.18*e*(1-b)+.17*jolt(c,(i*37)%107)*c.lead[i%8]));
   // During the act they gather into a moth, and then dive to where it looked.
   for(const w of c.waves){
    const u=w.t/w.span,k=shows(w),q=add(w.from,mothPoint(i,.79+.21*w.power,u)),dive=gate(u,.63,.81,.838,.995)*k;pos=mix(mix(pos,q,gate(u,.09,.33,.59,.91)*k),add(w.at,polar(dot.h,64*noise(i))),dive);
    if(i%4===0&&dive>.01)L.line(mix(pos,q,.19*dive),pos,trail,2)
   }
   const size=s*(.66+.44*(1+sin(t*27+i*2.13)));if(i%10===0)L.stamp('aura',pos,32*size);L.at(pos[0],pos[1],dot.h+t*.73,size,()=>L.part('insect'+i%5))
  })
 }
 // These three hang in the air: they bob.
 const bob=(c,p0)=>[p0[0],p0[1]+4*sin(c.clock*2.1)];
 // A smooth way from a to b that leaves and arrives along u and v.
 const arc=(L,a,u,b,v,color,w,o)=>L.ribbon([a,add(a,u,1/3),add(b,v,-1/3),b],color,w,{steps:6,...o});
 // A rocket from the staff to where it looked, then three bursts one after the other.
 const reveal=c=>during(c,.08,.33,.76,.994);
 function fireworks(L,w,from){
  const t=w.t/w.span,point=creInside(w.at,112),up=smooth(clamp(t/.19,0,1));
  if(t<.19){const at=mix(from,point,up);L.line(mix(from,at,.55),at,rocketTrail,4);L.stamp('honey',at,76);L.stamp('rocket',at,2.8);return}
  for(let j=0;j<3;j++){
   const u=(t-.19-j*.115)/(.81-j*.115),o=j?creInside(add(point,j===1?[-1030,310]:[110,375]),112):point,alpha=clamp((1-u)*2.2,0,1);if(u<=0||u>=1||!L.room(130,6000))continue;
   for(let i=0;i<52;i++){
    const d=polar(tau*i/52+j),force=(j?267:370)*(.73+.26*sin(47*i))*w.power,at=v=>add(add(o,d,force*(1-Math.exp(-4*v))),[0,282*v*v]),way=v=>add([d[0]*4*force*Math.exp(-4*v),d[1]*4*force*Math.exp(-4*v)],[0,564*v]),was=max(0,u-.12),p=at(u);
    arc(L,at(was),way(was).map(n=>n*(u-was)),p,way(u).map(n=>n*(u-was)),sparks[j],2.8,{alpha});if(i%3===0)L.stamp(['honey','ember','aura'][j],p,35,35,alpha);L.at(p[0],p[1],i,.5+.3*cos(28*u+i),()=>L.part('spark'+j,alpha))
   }
  }
 }
 function santa(L,c,p0){
  // He makes way for the year: smaller, and lower, but not out of the picture.
  const away=reveal(c),s=c.scale*(1-.39*away),t=c.clock,look=c.look,h=c.effort*.8+c.hit*.35+.5*jolt(c,30),home=bob(c,p0),at=[home[0],home[1]+away*clamp(860-home[1],0,250)],wand=[330+look[0]*104,-208+look[1]*115-91*h];
  // Snow over the whole picture.
  for(let i=0;i<66;i++){const p=[(i*457.1+49*sin(i+t)+1920)%1920,(i*381+(41+i%5*22)*t)%1140-30];if(i%9===0)L.at(p[0],p[1],t*.47+i,(11+i%8)/100,()=>L.part('crystal'));else L.stamp('flake',p,1+i%3)}
  L.at(at[0],at[1],0,s,()=>{
   L.stamp('shade',[0,0],450);L.paired(()=>L.at(0,0,-.14*jolt(c,60),1,()=>L.part('santaMantle')));L.at(0,26*jolt(c,90),0,1,()=>L.part('santaBuckle'));L.at(0,272+26*jolt(c,90),t*.23,.23,()=>L.part('crystal'));
   const grip=[306+look[0]*47,76-78*h];bone(L,[146,90],grip,68,'santaArm');bone(L,wand,add(grip,unit(sub(grip,wand)),367),21,'santaStaff');joint(L,grip,48,'crimsonJoint');L.at(grip[0],grip[1],0,1,()=>L.part('santaCuff'));
   L.stamp('honey',wand,143+62*h);L.at(wand[0],wand[1],0,1,()=>L.part('santaRing'));L.at(wand[0],wand[1],.26*t+c.turn/2,.85+.24*h,()=>L.part('crystal'));
   L.at(look[0]*32+18*sway(c,50),-75+look[1]*16+62*jolt(c,50),.1*look[0]+.2*sway(c,50),1,()=>{
    L.paired(()=>L.part('santaFur'));L.part('santaCap');L.at(248+sin(t*2)*12+42*sway(c,130),-80+sin(t*3)*7+86*jolt(c,130),t*.21,1,()=>{joint(L,[0,0],44,'frostJoint');L.at(0,0,.2,.46,()=>L.part('crystal'))});L.part('santaFace');
    L.paired(side=>{
     L.part('santaSocket');L.stamp('blue',[65,-21],66);L.at(look[0]*side*10,look[1]*6,0,1,()=>L.part('santaEye'));L.part('santaBrow');
     for(let j=0;j<5;j++)L.at(123-j*26,30+j*11,-.19+.15*sin(j+t*1.7)-.42*jolt(c,70+j*14),1,()=>L.part('santaLock'),.64+j*.105);L.at(0,0,-.2*jolt(c,60),1,()=>L.part('santaMoustache'))
    });
    L.part('santaNose');L.part('santaBrim');L.at(0,-127,t*.24,.28,()=>L.part('crystal'))
   })
  });
  L.keep(0,0);for(const w of c.waves)L.fade(shows(w),()=>fireworks(L,w,add(at,wand,s)))
 }
 function mermaid(L,c,p0){
  const s=c.scale,b=c.hit,t=c.clock,e=c.effort,look=c.look,swim=t*2.05,at=bob(c,p0);
  L.at(at[0],at[1]-83*s,sin(swim)*.11-.16*look[0]+.1*sway(c,40),s*(.94-.075*b),()=>{
   for(let i=-8;i<=8;i++){
    const trail=sin(t*1.8+i*.32),way=[[i*6,-278],[i<0?-142:142,-257],[i*26-111*trail-60*sway(c,90),-93-40*jolt(c,90)],[i*41+78*trail-c.vel[0]*.16-110*sway(c,150),75+102*cos(i*2)+e*90-120*jolt(c,150)]];
    L.ribbon(way,hairs[0],38);L.ribbon(way,hairs[i%2?1:2],24);L.ribbon(way,hairs[3],3)
   }
   const tail=tailWay(swim,b,u=>1.15*sway(c,30+u*150)*u),end=tail[TAIL],edge=(j,k)=>add(tail[j].p,normal(tail[j].d),k*tail[j].r);
   L.at(end.p[0],end.p[1],end.a,.94+b*.12,()=>L.paired(()=>L.part('mermaidFluke'),true));
   for(let j=0;j<TAIL;j++){const a=tail[j],d=tail[j+1];L.ribbon([a.p,add(a.p,a.d,4.77),add(d.p,d.d,-4.77),d.p],tailInks[j],2*a.r,{w1:2*d.r,steps:1})}
   for(let j=0;j<TAIL;j++)for(const k of [-1,1])L.line(edge(j,k),edge(j+1,k),tailEdge,3);
   for(let j=1;j<TAIL-1;j++){
    const a=edge(j,-1),d=edge(j,1),v=unit(sub(tail[j+1].p,tail[j].p)),n=j<20?8:5;
    for(let i=0;i<n;i++){const f=mix(a,d,i/n),g=mix(a,d,(i+1)/n),m=add(mix(f,g,.5),v,13-j*.16),color=(i+j)%5===0?scaleLight:scaleDark;L.line(f,m,color,2.8);L.line(m,g,color,2.8)}
   }
   L.paired(side=>{
    const own=jolt(c,55)*(1+.4*side*(c.led%2?-1:1)),wrist=[298+32*look[0]*side+34*own,-121-128*e-42*b+60*sin(swim+side)-96*own],elbow=[152+14*own,-39-91*e+21*sin(swim+side)-44*own];
    bone(L,[73,-170],elbow,27,'mermaidArm');joint(L,elbow,20,'iceJoint');bone(L,elbow,wrist,20,'mermaidWrist');
    L.at(wrist[0],wrist[1],-.68-e*.4,1,()=>{L.part('mermaidHand');L.stamp('aura',[61,-37],67+e*69);L.at(61,-37,t,1.4+1.4*e,()=>L.part('pearl'))})
   });
   L.part('mermaidBody');L.at(look[0]*16+14*sway(c,60),-258+14*look[1]+18*jolt(c,60),.19*look[0]+.16*sway(c,60),1,()=>L.part('mermaidHead'))
  });
  for(let i=0;i<40;i++){const u=(i*.328+t*.25)%1;L.stamp('bubble',add(at,[(344+64*sin(i+swim))*(i%2?1:-1),301-632*u],s),(3+i%7)*sin(u*PI)*s)}
 }
 // A piece of a line of points, from and to counted in points.
 const stretch=(line,from,to)=>{const n=line.length-1,at=x=>{const k=min(n-1,floor(x));return mix(line[k],line[k+1],x-k)},out=[at(from)];for(let k=floor(from)+1;k<to;k++)out.push(line[k]);out.push(at(to));return out};
 // Light runs along every branch from the end nearer to the gaze; the dark follows it.
 function awake(L,w,routes){
  const t=w.t/w.span,p=w.at,alpha=clamp((1-t)*3.1,0,1)*w.power*shows(w),every=Math.ceil(routes.reduce((n,way)=>n+way.length,0)/450);
  // On a mask with very many branches each is drawn with fewer points, so that all of them light up.
  for(const [i,way] of routes.entries()){
   const start=dist(p,way[0])<dist(p,way.at(-1)),line=(start?way:way.slice().reverse()).filter((_,k)=>k%every===0||k===way.length-1),n=line.length-1,late=.19*clamp(dist(p,line[0])/1550,0,1),to=n*clamp((t-late)*1.74,0,1),from=n*clamp((t-.52-late*.5)*2.7,0,1);
   if(to-from<.02||!L.room(4*n+2,140*n+20))continue;
   const points=stretch(line,from,to);
   const pull=k=>{const d=sub(points[min(points.length-1,k+1)],points[max(0,k-1)]);return [d[0]/2,d[1]/2]};
   glows.forEach((color,k)=>{for(let j=1;j<points.length;j++)arc(L,points[j-1],pull(j-1),points[j],pull(j),color,[29,10,3][k],{alpha})});
   L.stamp('lichen',points.at(-1),71,71,alpha);
   for(let k=1;k<n;k+=2)if(k>from&&k<to){const q=add(line[k],[14*sin(i+k+7*t),-46*from/n]);L.stamp('lichen',q,34,34,alpha);L.stamp('mote',q,3,3,alpha)}
  }
 }
 function leshiy(L,c,p0,routes){
  const s=c.scale*.92,t=c.clock,b=c.hit,e=c.effort,look=c.look,[turn,nod]=c.nod,at=bob(c,p0),breath=sin(t*1.52),open=clamp(e*.92+b+.5*jolt(c,40),0,1),drift=clamp(c.vel[0]/1000,-1,1);
  for(const w of c.waves)awake(L,w,routes);
  L.at(at[0],at[1],.018*breath,s,()=>{
   L.stamp('shade',[0,-15],529);
   // The crown, the roots and the mask turn on their own, one after the other.
   L.paired(side=>{
    L.at(0,21+5*breath-24*jolt(c,130),.068*e+.018*sin(t+side)-.022*b+turn*side*.03-.1*jolt(c,130),1+.047*b,()=>L.part(side<0?'leshiyCrownLeft':'leshiyCrownRight'));
    for(let j=4;j>=0;j--)L.at(96+j*26,55-j*16,-.09-j*.157-side*.22*drift+.053*sin(1.7*t+j+side)-.24*b-.2*jolt(c,90+j*16)*c.lead[(j+(side>0?4:0))%8],.76+.24*cos(j*.86),()=>L.part('leshiyRoot'+(j+2+(side===1?2:0))%5))
   });
   L.at(33*turn+16*sway(c,30),-18+nod*24+breath*9+35*e-21*b+34*jolt(c,30),.067*turn+.05*sway(c,30),1+.045*b,()=>{
    L.part('leshiyFace');
    L.paired(side=>{
     for(let j=0;j<5;j++)L.at(13+j*32,123-8*j+41*b+30*jolt(c,70),-.05-.081*j+.067*sin(.91*t+side+j)-side*drift*.14-b*j*.049-(.1+.05*j)*jolt(c,70+j*18),.98-j*.078,()=>L.part('leshiyRoot'+j));
     L.at(22,77,-1.17+.08*sin(t)-.12*b,.51,()=>L.part('leshiyRoot2'));L.at(21,81,-.82+.04*breath,.53,()=>L.part('leshiyRoot1'))
    });
    L.part('leshiyMouth');if(b>.01)L.stamp('lichen',[0,124],87*b,31*b);
    L.paired(side=>{
     const lid=clamp(65*(1-cos(t*1.17+1)),.035,1),x=side*look[0]*25,y=5*look[1];
     L.at(95+x,-18+8*look[1],-.25,1,()=>L.stamp('lichen',[0,0],116+64*open,65+39*open));
     L.at(94,-22,-.31,1,()=>{L.part('leshiySocket');L.stamp('leshiyIris',[x,y],.285);L.stamp('leshiyPupil',[x,y],14-5*open);L.stamp('leshiyGlint',[x-6,y-6],5);L.part('leshiyLids')},lid*(.78+.48*open));
     L.at(9,-49-9*b+7*e-15*jolt(c,0),.04*breath+.04*side*turn-.1*jolt(c,0),1,()=>L.part('leshiyBrow'))
    });
    L.at(14*turn,0,-.056*turn,1,()=>L.part('leshiyNose'));
    // The eye on the forehead stands upright and opens with the charge.
    L.at(0,-183,-PI/2,1,()=>{
     const w=.026+.974*open,x=-look[1]*15,y=look[0]*14;L.stamp('lichen',[0,0],105+59*open,21+138*open);
     L.at(0,0,0,1,()=>{L.part('leshiySlit');L.stamp('leshiyIris',[x,y],61/99);L.stamp('leshiyPupil',[x,y],22);L.stamp('leshiyGlint',[x+11,y-10],7);L.part('leshiySlitLids')},w);
     for(const side of [-1,1]){const a=side*(5+56*w);lidLines.forEach((color,k)=>L.ribbon([[-111,0],[-69,a*1.27],[72,a*1.63],[121,0]],color,k?2.4:9))}
    })
   });
   for(let j=0;j<46;j++){const a=j*2.4+.093*t,u=(t*.16+.817*j)%1,p=[(311+301*u+91*b)*cos(a),-301+378.3*sin(a)-100*u],r=(2+1.2*cos(j+t*2.5))*sin(PI*u);L.stamp('lichen',p,r*10);L.stamp('mote',p,r)}
  })
 }
 // The mouth of the Gecko, and how far its tongue is out: it shoots, stays a moment and comes back.
 const headTurn=c=>clamp(creTurn(angle(sub(c.target,creatureAt(c)))-c.heading),-.85,.85),muzzle=(c,p0)=>{const s=c.scale,a=c.heading+headTurn(c),neck=add(p0,polar(c.heading),86*s);return {neck,a,mouth:add(neck,polar(a),108*s)}};
 const reach=t=>rise(t,.02,.11)*(1-rise(t,.44,.62));
 function gecko(L,c,p0){
  // A kick throws it across, hips and head first, and runs out along the tail.
  const s=c.scale,h=c.heading,lash=ms=>76*s*sway(c,ms);p0=add(p0,normal(polar(h)),lash(40));const t=c.clock,{neck,a,mouth}=muzzle(c,p0),breath=1+.022*sin(t*2.4),n=c.spine.length-1;
  // A travelling flex at rest dies away when the tail is being dragged by the hips.
  const flex=21*s/(1+hypot(...c.vel)/130),S=c.spine.map((p,i)=>add(p,normal(polar(h)),flex*(i/n)**2*sin(2.7*t-6*i/n)+lash(40+i*7)*(1+.5*i/n)));
  const axis=j=>unit(sub(S[max(0,j-1)],S[min(n,j+1)])),wide=j=>(50*pow(1-j/n,.8)+5)*s;
  // The direction of each cross-section follows the bend, even at the tightest turn.
  for(let i=n;i>=1;i--){
   const p=S[i],q=S[i-1],r=dist(p,q)/3;
   const curve=[p,add(p,axis(i),r),add(q,axis(i-1),-r),q];
   L.ribbon(curve,lizard,wide(i),{w1:wide(i-1),steps:6});
   const pulse=pow(.5+.5*cos(t*tau*1.1-i*.54),5);
   L.at(p[0],p[1],angle(axis(i)),s,()=>L.part('geckoBand'),wide(i)/48);
   L.stamp('lichen',p,wide(i)*.53,wide(i)*.53,.12+.77*pulse)
  }
  c.grips.forEach((g,i)=>{
   const front=i<2,side=i%2?1:-1,from=add(add(p0,polar(h),(front?62:-66)*s),polar(h+side*PI/2),36*s),d=sub(g.p,from),knee=add(add(from,d,.5),polar(h+(front?.25:-.25)),(front?34:-34)*s),k=add(knee,polar(h+side*PI/2),12*s);
   bone(L,from,k,19*s,'geckoLeg');bone(L,k,g.p,14*s,'geckoLeg');joint(L,k,13*s,'geckoKnee');L.at(g.p[0],g.p[1],angle(sub(g.p,k)),s*(1+.12*g.lift),()=>L.part('geckoFoot'))
  });
  // A pulse travels from neck to tail.
  L.at(p0[0],p0[1],h,s,()=>{L.part('geckoBody');const run=t*1.1,at=(run%1)*10-1;for(let i=0;i<8;i++)L.at(80-i*23,0,0,1.3-.09*abs(i-2.5),()=>L.part('geckoMark'+i%3,min(1,.2+.8*Math.exp(-((i-at)**2)/1.4)+.5*c.hit)))},s*breath);
  // The tongue goes to where it looked when it was let go.
  for(const w of c.waves){
   const u=w.t/w.span,k=reach(u);if(k<.01)continue;const tip=mix(mouth,w.at,k),d=sub(tip,mouth),n=normal(unit(d)),bend=(1-k)*90*s*sin(u*40);
   L.fade(shows(w),()=>{const C=[mouth,add(add(mouth,d,.33),n,bend),add(add(mouth,d,.67),n,-bend),tip];L.stamp('ember',tip,90*s);L.ribbon(C,lick,20*s,{w1:13*s,steps:16});for(let j=0;j<5;j++){const x=1-((u*5.5+j/5)%1);L.stamp('geckoLight',cubic(C,x),46*s,46*s,k)}L.at(tip[0],tip[1],angle(d),s*1.5,()=>L.part('geckoTip'))})
  }
  L.at(neck[0],neck[1],a,s,()=>{
   L.part('geckoHead');
   // The eyes turn, each its own way; the slit in them narrows as it draws back.
   L.paired(side=>L.at(47,32,0,1+.08*c.effort,()=>{L.at(0,0,t*.48,15,()=>L.part('geckoEye'));const d=toward(add(neck,polar(a),40*s),c.target),x=cos(a)*d[0]+sin(a)*d[1],y=(cos(a)*d[1]-sin(a)*d[0])*side;L.at(2*x,2*y,0,.35+.65*(1-min(1,c.effort)),()=>L.part('geckoPupil'),1);if(c.lid<.97)L.at(0,0,0,1,()=>L.part('geckoLid'),1-c.lid)}),true)
  })
 }
 // The web lags behind the leading edge at the turn of each stroke.
 const wings=(L,open,flap,t,echo)=>L.paired(side=>{
  const sweep=.94*(1-open)-.28*flap*open+.036*sin(t*3+side);
  L.at(26,-26,sweep,.16+.84*open-.11*abs(flap)*open,()=>{
   for(let j=0;j<3;j++){
    const u=(t*.72+j/3)%1;
    L.at(0,0,.14*flap*u,1+.35*u,()=>L.part('foxEcho',echo*.52*sin(PI*u)))
   }
   L.part('foxWing');
   L.at(232,-39,t*.78,29,()=>L.part('foxSpot'))
  },.62+.38*open+.16*cos(t*8.6)*open)
 });
 function fox(L,c,p0){
  const s=c.scale,o=clamp(c.open,0,1),t=c.clock,look=c.look,hang=1-smooth(o),flap=sin(t*8.6),idle=.07*sin(t*1.3)*hang,side=c.side<0?-1:1,swing=.66*sway(c,50),at=[p0[0]-side*150*s*hang*sin(swing),p0[1]+150*s*hang*cos(swing)-26*s*o*jolt(c,40)],turn=(PI*hang+idle+swing)*side+.3*o*clamp(c.vel[0]/620,-1,1);
  // Head up in the air, head down from its hold.
  L.at(at[0],at[1]+14*s*flap*o,turn,s,()=>{
   L.fade(rise(o,.05,.5),()=>wings(L,smooth(o),flap,t,1));
   L.paired(()=>{const foot=[15,148-26*o];bone(L,[14,98],foot,9,'foxClaw');L.at(foot[0],foot[1],PI,1,()=>L.part('foxFoot'))});
   L.part('foxBody');
   // Wrapped in its wings it shows one eye, which turns.
   L.fade(1-rise(o,.12,.6),()=>{const b=1+.03*sin(t*2.1);L.paired(()=>L.at(18+30*c.effort,0,-.35*c.effort,1,()=>L.part('foxCloak'),b));L.at(0,42,-t*.94,28*(1+.25*c.hit),()=>L.part('foxSpot'))});
   // The head turns upright on its own when the body hangs, a little: it looks at you.
   const f=cos(turn),g=sin(turn),x=look[0]*f+look[1]*g,y=look[1]*f-look[0]*g;
   L.at(x*13,-86+9*y-20*jolt(c,90),.2*x+.24*sway(c,110),1+.08*c.hit,()=>{L.part('foxHead');L.part('foxEyes',.12+.88*c.lid)})
  })
 }
 // Which claw strikes: the one on the side of the point. It goes there and back.
 const clawing=(c,k)=>during(c,.02,.11,.24,.5)*(k===(c.attack||c.waves.length?Math.sign(((c.waves.at(-1)||{}).at?.[0]??c.aim[0])-c.center[0])||1:0)?1:0);
 function crab(L,c,p0){
  const s=c.scale,t=c.clock,look=c.look,e=c.effort;
  c.grips.forEach((g,i)=>{const side=i<4?-1:1,p=add(p0,[side*64,26*(i%4)-52],s),knee=add(mix(p,g.p,.5),[side*36+18*side*jolt(c,50+i*8),-96-22*g.lift-26*jolt(c,50+i*8)],s);bone(L,p,knee,25*s,'crabLeg');bone(L,knee,g.p,16*s,'crabFoot');joint(L,knee,13*s,'crabKnuckle')});
  // The wheel on its back turns one way and its middle the other.
  L.at(p0[0],p0[1],.07*look[0],s,()=>{L.part('crabBack');L.at(0,-66,t*.28,50*(1+.16*c.hit),()=>L.part('crabWheel'));L.at(0,-66,-t*1.15,20*(1+.3*c.hit),()=>L.part('crabCore'))},s*(1+.012*sin(t*1.7)));
  for(const k of [-1,1]){
   const hit=clawing(c,k),way=sub(c.aim,p0),far=min(1,430*s/max(1,hypot(...way))),rest=add(p0,[k*222+32*look[0],-128+64*look[1]-54*e+9*sin(t*1.6+k)-52*jolt(c,k<0?80:120)],s),wrist=mix(rest,add(p0,way,far),hit),from=add(p0,[k*74,-34],s),elbow=add(mix(from,wrist,.5),[k*62,34],s*(1-.6*hit));
   bone(L,from,elbow,42*s,'crabArm');bone(L,elbow,wrist,34*s,'crabArm');joint(L,elbow,22*s,'crabKnuckle');
   // Aim from the shoulder so a wrist reaching the target cannot flip the claw.
   const a=angle(sub(c.aim,from))+PI/2,turn=creTurn(a)*(.24+.76*hit)+k*.1,size=s*(1.15+.11*k);
   L.at(wrist[0],wrist[1],turn,size*k,()=>{
    L.at(16,-22,.23+.35*e-.42*hit+.045*sin(2.8*t+k),1,()=>L.part('crabThumb'));
    L.part('crabHand')
   },size)
  }
  L.at(p0[0]+10*look[0]*s,p0[1]+(14+7*look[1])*s,.08*look[0],s,()=>{
   L.paired(k=>L.at(70,-64,.3+.13*look[0]*k,1,()=>{L.part('crabEye');L.at(4*look[0]*k,-10+4*look[1],0,1,()=>L.part('crabPupil'),max(.15,c.lid))}));
   L.part('crabFace');L.paired(k=>L.at(0,0,.05*sin(t*7+k)+.12*e,1,()=>L.part('crabMouth')))
  })
 }
 function spirit(L,c,p0){
  const s=c.scale,t=c.clock,b=c.hit,e=min(1,c.effort),wind=during(c,.05,.3,.7,.98),veil=smooth(c.veil),look=c.look,open=max(.04,c.lid)*rise(veil,.35,.95)*(1+.2*e);
  L.at(p0[0],p0[1]+6*sin(t*1.1)*s,.03*sin(t*.7),s*(.86+.14*veil+.05*b),()=>{
   // Counter-rotate the three crowns. A gust folds the outer fronds before it reaches the eye.
   for(let k=0;k<3;k++){
    const n=[11,13,16][k],turn=t*[.09,-.14,.19][k],far=[124,104,84][k]+72*jolt(c,120-k*35);
    for(let i=0;i<n;i++){
     const a=tau*i/n+turn,lean=.14*sin(t*1.3+i*1.7+k)+.5*sway(c,40+k*35)+wind*(.42*sin(a)+.12*sin(t*13+i));
     const size=[1.38,1,.64][k]*(.78+.29*noise(i+k*31))*(1+.12*e+.05*b*(k+1)+.12*jolt(c,120-k*35));
     L.at(cos(a)*far,sin(a)*far,a+lean,size,()=>L.part(k===1?'spiritDark':'spiritFrond'),size*(1+.19*sin(t*2-a*3)))
    }
   }
   L.stamp('shade',[0,0],190,170,.92);
   for(let i=0;i<16;i++)L.at(0,0,tau*i/16-t*.24,1+.14*b+.08*e,()=>L.part('spiritPetal'));
   // The eye: its iris turns, and looks.
   L.at(0,0,-.08*e,1.18,()=>{L.part('spiritEye');L.at(24*look[0],13*look[1],t*.68,35,()=>L.part('spiritIris'));L.at(24*look[0],13*look[1],0,1-.58*e,()=>L.part('spiritPupil'),1);L.part('spiritLids')},1.42*open)
  })
 }
 // The acts that fill the picture. Each has a half behind the creature and one before it.
 const anchor=(routes,i)=>{const way=routes[i%routes.length];return way[floor((way.length-1)*(.43+.54*noise(i*17)))]};
 const flare=(L,kind,p,r,spin)=>{if(r>.05){L.stamp(kind+'Light',p,r*4);L.at(p[0],p[1],spin,r/10,()=>L.part('glint'))}};
 function cue(L,c,kind,routes){
  const z=c.cue,t=c.clock,color=cues[kind];if(z<.01||!L.room(130,9000))return;
  const p=creInside(c.cueAt,112),h=190-137*z;
  L.fade(z,()=>{
   L.stamp(kind+'Light',p,36+28*z);
   for(let i=0;i<4;i++){const a=i*PI/2+t*.6,tip=add(p,polar(a,h));for(const k of [-.32,.32])L.line(add(p,polar(a+k,h*1.22)),tip,color,3)}
   if(!routes.length)return;
   for(let i=0;i<50;i++){
    const u=(noise(i)+c.pull)%1,from=anchor(routes,i),at=add(mix(from,add(creatureAt(c),polar(i*2.4+t,80*c.scale)),u),polar(i+t*2,88*sin(PI*u))),ends=min(1,8*min(u,1-u));
    L.fade(ends,()=>{L.line(mix(at,from,.045),at,color,2+3*z);if(i%3===0)L.stamp(kind+'Light',at,27)})
   }
   const u=(t*.62)%1;for(const way of routes){const n=way.length-1,points=stretch(way,u*n,min(n,(u+.25)*n));if(!L.room(points.length,6*points.length))break;for(let j=1;j<points.length;j++)L.line(points[j-1],points[j],color+'b0',5)}
  })
 }
 // A strike: a spark where it looked, and one ring that runs over the wood from there.
 function strikes(L,c,kind){
  for(const w of c.rings){
   const u=w.t/CRE_STRIKE.ring,r=90+1010*(1-(1-u)**2),left=1-smooth(u);if(!L.room(20,2000))return;
   L.fade(left,()=>{for(const [color,wide] of [[cues[kind]+'66',110],[cues[kind],40],[wakeLight,11]])pulse(L,w.at,r,wide,color);flare(L,kind,w.at,46*(1-u),c.clock)})
  }
 }
 // Light and three rings run over the wood from where it looked.
 const wakes={scorpion:{late:.17},santa:{late:.23},kraken:{back:true},leviathan:{back:true},wraith:{back:true},parasite:null,mantis:null,leshiy:null};
 function woodWake(L,w,kind,t){
  if(wakes[kind]===null)return;
  const {late=.07,back=false}=wakes[kind]||{},u=clamp((t-late)/(1-late),0,1),p=w.at,far=max(1100,dist(p,CRE_HOME)+990);if(!u||!L.room(40,4000))return;
  L.fade(w.power*gate(u,0,.1,.65,1),()=>{
   L.part(kind+'Sheet',1,1);for(let j=0;j<3;j++){const r=((back?1-u:u)*1.38-.18*j)*far;if(r>0)for(const [color,wide] of [[cues[kind]+'66',127],[cues[kind],44],[wakeLight,12]])pulse(L,p,r,wide,color)}
  })
 }
 // A line through points, whose pieces meet without a gap; a streak of light along it.
 const thread=(L,points,color,w)=>{const n=points.length-1,pull=k=>{const d=sub(points[min(n,k+1)],points[max(0,k-1)]),l=k&&k<n?2:1;return [d[0]/l,d[1]/l]};for(let j=1;j<=n;j++)L.ribbon([points[j-1],add(points[j-1],pull(j-1),1/3),add(points[j],pull(j),-1/3),points[j]],color,w,{steps:1})};
 const streak=(L,points,color,w)=>{if(w>.05){thread(L,points,color+'26',w*4.2);thread(L,points,color+'ac',w*1.8);thread(L,points,core,w*.43)}};
 const shard=(L,p,a,r,color)=>L.at(p[0],p[1],a,r,()=>L.part('shard'+color));
 const bolt=(L,p,q,seed,w,color,n=14)=>{const d=normal(unit(sub(q,p)));streak(L,Array.from({length:n+1},(_,i)=>{const u=i/n;return add(mix(p,q,u),d,sin(PI*u)*(24*sin(12*u+seed)+56*(noise(seed+i)-.5)))}),color,w)};
 // An eye that opens: d is where it looks, 0 to 1 long.
 const stare=(L,p,r,d,open,effort=0)=>L.at(p[0],p[1],0,r/100,()=>{L.part('leafEye');L.at(d[0]*32,d[1]*27,0,1,()=>{L.stamp('leafIris',[0,0],67);L.stamp('leshiyPupil',[0,0],10*(1-.66*min(1,effort)),43)});L.part('leafEyeLight')},r/100*max(.007,open));
 // The piece of a curve between two moments, as a curve of its own.
 const piece=(C,a,b)=>{const way=u=>{const h=1-u;return [0,1].map(i=>3*h*h*(C[1][i]-C[0][i])+6*u*h*(C[2][i]-C[1][i])+3*u*u*(C[3][i]-C[2][i]))},p=cubic(C,a),q=cubic(C,b);return [p,add(p,way(a),(b-a)/3),add(q,way(b),(a-b)/3),q]};
 const yearSparks=[...'2027'].map(k=>{const line=yearLines[k],out=[];for(let i=1;i<line.length;i++){const a=line[i-1],b=line[i],l=dist(a,b);for(let k=0;k<l;k+=12)out.push(mix(a,b,k/l))}return out});
 // Where the two cuts of the Mantis cross, and what one double of the Wraith takes.
 const cross=w=>mix(CRE_HOME,w.at,.43),ghost=[110,19000];
 const acts={
  // Rays from the Watcher, a beam to where it looked, and eyes that open on the branches.
  watcher(L,w,t,front,c,routes){
   const at=creatureAt(c),s=c.scale,k=gate(t,0,.16,.7,.99)*w.power,p=w.at;
   if(!front){if(L.room(32,200))for(let i=0;i<32;i++){const d=polar(i*tau/32+.26*t);L.line(add(at,d,max(150,215*s)),add(at,d,1250),rays[i%2?0:1],i%2?2:11)}return}
   if(k<=.015||!L.room(200,40000))return;
   const from=add(at,unit(sub(p,at)),min(dist(p,at),96*s*(1+.81*k))),lens=mix(from,p,rise(t,.015,.155));streak(L,[from,lens],streaks[0],22*k);flare(L,'watcher',lens,53*k,c.clock);
   if(routes.length)for(let i=0;i<18;i++){
    const q=anchor(routes,i),late=.078+.014*(i%7),u=gate(t,late,late+.16,.69,.98);if(!u)continue;
    L.fade(.88*u*(1-rise(t,.55,.8)),()=>streak(L,[lens,mix(lens,q,rise(t,late,late+.13))],streaks[i%2?1:2],6*w.power));
    const r=(28+44*noise(i))*w.power*u;L.stamp('aura',q,r*2);stare(L,q,r,unit(sub(p,q)),u,c.effort)
   }
  },
  // A web is spun over the whole picture, tears and falls.
  weaver(L,w,t,front,c){
   const at=creatureAt(c),z=gate(t,0,.28,.68,.98),rip=rise(t,.62,.955),hub=mix(at,w.at,.66*rise(t,0,.23));
   if(front){L.fade(.8*z,()=>{for(const g of c.grips)L.line(g.p,hub,web[4],2.7)});flare(L,'weaver',hub,38*z*w.power,c.clock);return}
   if(!L.room(400,14000))return;
   const n=22,strand=(i,j)=>{const a=tau*(i/n-.017)+.061*sin(t*5),r=(.31+.69*w.power)*j*(94+17*cos(5*a))*rise(t,0,.12+j*.017);return add(add(hub,[r*1.5*cos(a),r*sin(a)]),[sin(i*18)*386,480+690*noise(i)],rip)};
   for(let i=0;i<n;i++){
    L.line(strand(i,0),strand(i,11),web[i%2?0:1],3.5);
    for(let j=1;j<=10;j++){
     const torn=i%3?1-rise(rip,.12,.24):1;if(!torn)continue;
     const a=strand(i,j),b=strand(i+1,j),m=mix(mix(a,b,.5),hub,.089+.06*sin(t*10+j*.7));
     L.fade(torn,()=>{L.ribbon([a,mix(a,m,2/3),mix(b,m,2/3),b],web[j%3?2:3],j%3?2.6:6,{steps:6});if((i+j)%4===0)flare(L,'weaver',a,9*z+3,c.clock)})
    }
   }
  },
  // Two ghosts of the Serpent uncoil from its body and wind around the picture.
  serpent(L,w,t,front,c){
   const at=creatureAt(c),p=w.at,b=gate(t,0,.32,.69,1),z=b*w.power,mid=mix(at,p,.42),S=c.spine;
   if(front){
    const n=polar(angle(sub(p,at))+PI/2);
    if(L.room(110,4000))for(let j=0;j<54;j++){const u=(j*.382+t*1.48)%1,a=add(mix(at,p,u),n,(j%2?1:-1)*(33+76*sin(u*PI))*cos(12*u-6*t)),ends=min(1,8*min(u,1-u));L.fade(ends,()=>{L.stamp('lichen',a,(9+27*noise(j))*z);L.stamp('pip',a,5*z)})}
    return
   }
   if(z<.004||S.length<63||!L.room(330,50000))return;
   for(const side of [-1,1]){
    const path=Array.from({length:63},(_,i)=>{const u=i/62,a=PI*.45-u*(4.4+2*t),r=1-.3*u;return mix(S[62-i],add(mid,[side*721*r*cos(a),438*r*sin(a)],.5+.5*w.power),b)}),head=path[62],turn=angle(sub(head,path[61]));
    thread(L,path,coilLines[0],35*z+.2);thread(L,path,coilLines[1],31*z+.2);
    for(let i=0;i<62;i++)L.at(path[i][0],path[i][1],angle(sub(path[i+1],path[i])),(dist(path[i],path[i+1])*1.68+6)*z/100,()=>L.part('ghostScales'+i%6),(11+51*i/62)*z/100);
    L.at(head[0],head[1],turn,z,()=>{L.stamp('lichen',[38,0],168);L.paired(()=>L.part('coilJaw'),true);L.line([121,0],[163,0],coilLines[2],4);L.line([163,0],[195,19],coilLines[2],4)})
   }
  },
  // The picture cracks open along the gaze, with fire in the crack.
  centipede(L,w,t,front,c){
   const k=gate(t,0,.17,.7,1)*w.power;
   if(front){for(let i=0;i<c.spine.length;i+=3){const u=clamp(1-abs(i/78-t*1.7)*5,0,1);if(u)L.stamp('ember',c.spine[i],82*u)}return}
   if(k<.004||!L.room(620,12000))return;
   L.at(w.at[0],w.at[1],angle(w.dir),1,()=>{
    const ridge=Array.from({length:53},(_,i)=>[(i-26)*84,130*(noise(i)-.5)+46*sin(.53*i)]),half=ridge.map((_,i)=>k*(43+117*noise(i+24))),lip=side=>ridge.map(([x,y],i)=>[x,y+side*half[i]]);
    // Each piece leaves and arrives level, so its ends stand upright and the next one joins without a notch.
    for(let i=1;i<53;i++)L.ribbon([ridge[i-1],add(ridge[i-1],[28,0]),add(ridge[i],[-28,0]),ridge[i]],lava,2*half[i-1],{w1:2*half[i],steps:1});
    for(const side of [-1,1])streak(L,lip(side),streaks[10],9*k+.2);
    for(let i=0;i<105;i++){const side=i%2?1:-1,q=[2450*(noise(i)-.5)+95*sin(i+t*4),side*(89+noise(i+18)*633)*k];shard(L,q,i+side*t*5,(12+noise(i*4)*72)*k,i%3?'9c43e0':'ff6529');if(i%3===0)L.stamp('ember',q,k*84)}
   })
  },
  // Two cuts across the picture. The shader moves the pieces apart, see cut below; here are the blades and what flies off.
  mantis(L,w,t,front,c){
   if(!front||!L.room(170,3000))return;
   const b=gate(t,.11,.3,.74,.98)*w.power,q=cross(w);
   for(const side of [-1,1]){
    const start=side<0?.015:.133,u=rise(t,start,start+.16),left=1-rise(t,start+.18,.79),x=-1730+3460*u,wide=(13+55*b)*left;if(!u||!left)continue;
    L.fade(left,()=>L.at(q[0],q[1],side*.56,1,()=>{
     for(let i=-1;i<=1;i++)streak(L,[[-1700,i*38],[x,i*38]],streaks[3],i?3:wide*.46);flare(L,'mantis',[x,0],88*w.power,0);
     for(let i=0;i<66;i++){const px=2690*(noise(i)-.5);if(px<=x)shard(L,[px,(noise(i+5)-.5)*477*b],side*i+t*7,7+noise(i+72)*40,'cdff30')}
    }))
   }
  },
  // A whirlpool around the Kraken.
  kraken(L,w,t,front,c){
   const hub=mix(creatureAt(c),w.at,.55),b=gate(t,0,.21,.6,1)*w.power;
   if(front){if(L.room(120,16000))for(let i=0;i<120;i++){const u=(noise(i)+t*1.22)%1,a=i*2.39+u*4.2;L.fade(min(1,8*min(u,1-u)),()=>L.stamp('spray',add(hub,[1040*cos(a),609*sin(a)],1-u),1+noise(i+12)*12*b))}return}
   if(!L.room(680,26000))return;
   L.stamp('shade',hub,1220);
   for(let j=0;j<21;j++){
    const far=.56+.44*w.power,P=u=>{const a=tau*j/21+u*4.43-5.3*t+.06*sin(18*u+j);return add(hub,[1520*cos(a),830*sin(a)],u*far)},D=u=>{const a=tau*j/21+u*4.43-5.3*t+.06*sin(18*u+j),d=4.43+1.08*cos(18*u+j);return [1520*far*(cos(a)-u*d*sin(a)),830*far*(sin(a)+u*d*cos(a))]},n=14,color=swirl[j%3];
    for(const [ink,wide] of [[color+'39',35*b+3],[color,j%3?2.5:6]])for(let i=0;i<n;i++)arc(L,P(i/n),D(i/n).map(v=>v/n),P((i+1)/n),D((i+1)/n).map(v=>v/n),ink,wide);
    const u=(1-((j*.47+t*2)%1))*.92;arc(L,P(u),D(u).map(v=>v*.073),P(u+.073),D(u+.073).map(v=>v*.073),'#d1ffff',4)
   }
   L.stamp('shade',hub,240)
  },
  // A gate of rings and blades turns behind the Skull, and souls fly out of its mouth.
  skull(L,w,t,front,c){
   const at=creatureAt(c),s=c.scale;
   if(!front){if(L.room(1,16000))L.at(at[0],at[1],-.6*t,gate(t,0,.19,.7,1)*(.88+.19*w.power),()=>L.part('gate'));return}
   const mouth=add(at,[0,148*s]);if(!L.room(80,12000))return;
   for(let i=0;i<18;i++){
    const u=clamp((t-.035*i)/.39,0,1);if(!u||u===1)continue;
    const d=polar(i*2.39996-1.1),path=[mouth,add(mouth,unit(sub(w.at,mouth)),410),add(at,[d[0]*770,d[1]*440-355]),add(at,[d[0]*1340,d[1]*900])],z=sin(PI*u)*(.36+w.power*.64),tail=piece(path,u,max(0,u-.216)),p=tail[0];
    L.fade(z,()=>{L.ribbon(tail,souls[0],38*z);L.ribbon(tail,souls[1],5);L.at(p[0],p[1],.36*d[0],(.39+u*1.17)*w.power,()=>{L.stamp('violet',[0,0],164);L.part('soul')})})
   }
  },
  // Lightning strikes where the sting points, and jumps on to the branches.
  scorpion(L,w,t,front,c,routes){
   const u=gate(t,.1,.178,.66,.98)*w.power,p=w.at,seed=floor(t*11);if(!u)return;
   if(front){
    if(!L.room(180,2000))return;
    const start=[p[0]+195*sin(8*t),-36];bolt(L,start,p,seed,16*u,streaks[4],28);bolt(L,add(start,[113,0]),p,seed+29,6*u,streaks[5],28);L.stamp('ember',p,314*u);flare(L,'scorpion',p,95*u,c.clock);return
   }
   if(!routes.length||!L.room(950,6500))return;
   for(let j=0;j<11;j++){
    const peak=clamp(1.34-abs(t-.29-.022*j)*3,0,1),end=mix(p,anchor(routes,j),rise(t,.145,.23+.023*j));if(!peak)continue;
    bolt(L,p,end,seed+37*j,(3+6*peak)*u,streaks[j%2?6:7]);bolt(L,mix(p,end,.58),add(end,polar(j,187)),j,2*u,streaks[8]);flare(L,'scorpion',end,28*u*peak,0)
   }
  },
  // Flowers with eyes open on the branches; then what they drank flows to the heart.
  parasite(L,w,t,front,c,routes){
   if(!routes.length)return;const at=creatureAt(c),s=c.scale,p=w.at,heart=add(at,c.look,53*s);
   for(let i=0;i<16;i++){
    const q=anchor(routes,i),start=.04+.18*noise(i);
    if(front){
     const u=clamp((t-.4-start)/.33,0,1);if(!u||u>=1||!L.room(6,400))continue;
     const path=[q,add(q,polar(i,280)),add(heart,polar(i+1.5,310)),heart],pos=cubic(path,u),ends=min(1,8*(1-u));L.fade(ends,()=>{streak(L,[cubic(path,max(0,u-.085)),pos],streaks[9],7);L.stamp('ember',pos,88*w.power);L.stamp('seed',pos,19*w.power)});continue
    }
    const b=gate(t,start,start+.18,.42+start,.57+start);if(!b||!L.room(8,6000))continue;
    const turn=i+1.75*t;L.at(q[0],q[1],turn,(.68+.68*noise(i+3))*b*w.power,()=>{L.stamp('ember',[0,0],176);L.part('bloodFlower');stare(L,[0,0],37,polar(angle(sub(p,q))-turn),b,c.effort)})
   }
  },
  // The light falls into the Leviathan, down to a point, and bursts out of it.
  leviathan(L,w,t,front,c){
   const at=creatureAt(c),b=gate(t,0,.27,.61,.96),u=rise(t,.41,.72),r=gate(t,.61,.72,.76,.98);
   if(!front){
    if(!L.room(110,12000))return;L.stamp('shade',at,1650*b);
    L.at(at[0],at[1],-.24+.47*t,1,()=>{for(let i=0;i<27;i++)ring(L,[0,0],433+i*29,87+i*6+150*u,2+i%5,rims[i%3])});return
   }
   if(L.room(180,2500))L.fade(b,()=>{for(let i=0;i<165;i++){const step=(noise(i)+t*1.42)%1,d=polar(i*2.4),end=add(at,d,72+1240*(1-step)**2);L.fade(min(1,8*min(step,1-step)),()=>L.line(end,add(end,d,12+step*95),fall[i%3?0:1],1.6+noise(i+26)*4))}});
   if(!r)return;const far=38+1350*rise(t,.71,.979);
   L.stamp('shade',at,1790*r);L.stamp('violet',at,303*r);ring(L,at,far,far,32*r,fall[2]);ring(L,at,far,far,7*r,fall[3]);L.stamp('honey',at,960*r,18*r)
  },
  // Six doubles of the Wraith rise out of the dark beside it.
  wraith(L,w,t,front,c){
   const at=creatureAt(c);
   if(front){if(L.room(65,1500))for(let i=0;i<65;i++){const u=(noise(i)+t*.94)%1;shard(L,[1920*noise(105+i),1110-u*1220],-PI/2,.4+w.power*sin(u*PI)*(11+53*noise(i+31)),'98efff')}return}
   for(let i=0;i<7;i++)L.at(1920*(i+.5)/7,440+220*sin(i+t*5),.06,174,()=>L.part('blue'),925);
   for(let j=3;j>=1;j--){
    const f=gate(t,.043*j,.28+.05*j,.52+j*.05,.98);if(!f)continue;
    for(const side of [-1,1]){const q=mix(at,[960+side*(175+j*200),610-77*j+110*sin(4*t+j)],f);if(L.room(...ghost))L.fade(.83*w.power,()=>L.at(q[0],q[1],side*(.12*j-.16),(.89-.092*j)*f,()=>L.at(-at[0],-at[1],0,1,()=>wraith(L,c,at))))}
   }
  },
  // The insects become a death's-head moth that flies to where it looked.
  swarm(L,w,t,front,c){
   const b=gate(t,.12,.33,.63,.87),q=mix(w.from,w.at,rise(t,.66,.92));if(!b)return;
   L.at(q[0],q[1],0,(.79+.21*w.power)*b,()=>{
    if(front){if(L.room(80,9500))L.at(0,-40,0,.49,()=>skull(L,c,[0,0]));return}
    if(L.room(12,14000))L.at(0,66*sin(23*t),0,.785+.215*cos(t*23),()=>L.paired(()=>{L.part('mothWing');stare(L,[443,-158],95,c.look,1,c.effort);stare(L,[309,188],57,c.look,1,c.effort)}),1)
   })
  },
  // The year over the tree, and golden rain.
  santa(L,w,t,front){
   if(front){
    if(L.room(120,9000))for(let i=0;i<120;i++){const q=[1910*noise(i+987),1220*((noise(i)+t*.68)%1)-62],r=3+14*noise(i+86);if(i%7===0)L.at(q[0],q[1],t+i,r/50,()=>L.part('crystal'));else L.line(q,add(q,[3,4*r]),rain,2.5)}
    return
   }
   const b=gate(t,.19,.36,.74,.98);if(!b||!L.room(400,16000))return;
   L.at(960,270,0,1.57,()=>L.fade(b,()=>yearSparks.forEach((list,j)=>L.at(j*200-364,-100,0,1,()=>{L.part('year'+'2027'[j]);list.forEach((q,i)=>flare(L,'santa',q,4+6*noise(j*44+i)*b,5*t))}))))
  },
  // Two walls of water that meet in the middle.
  mermaid(L,w,t,front){
   const p=w.at,impact=gate(t,.2,.5,.67,.98);
   if(front){
    if(L.room(140,30000))for(let i=0;i<103;i++){
     const u=clamp((t-.28-.19*noise(i))/.54,0,1);if(!u||u===1)continue;
     const q=[960+(noise(i+19)-.5)*(960+1180*u),939-(900+560*noise(i+57))*sin(PI*u)+465*u];L.stamp('drop',q,3+sin(PI*u)*noise(i)*23);if(i%3===0)L.stamp('aura',q,54)
    }
    return
   }
   const crest=gate(t,0,.32,.54,.97);if(!L.room(330,40000))return;
   L.at(960+126*(p[0]/960-1),1080,0,1,()=>L.paired(side=>L.at(306*(1-crest)-190*impact,40,0,1,()=>{
    L.part('breaker');
    for(let i=0;i<160;i++){const u=noise(i),a=-2.09+u*3.7,r=280+96*noise(i+39)+41*sin(i+8*t);L.stamp(i%2?'foamLight':'foamBlue',[337-r*sin(a),-565-r*cos(a)-125*u],4+noise(i+56)*13)}
   },.12+crest*(.64+.24*w.power)+.055*side)))
  },
  // Fireflies leave the wood and fly to the tip of the tongue; what it caught bursts where it looked.
  gecko(L,w,t,front,c,routes){
   const p=w.at,v=w.power,k=gate(t,.02,.16,.7,.99)*v;
   if(!front){for(let j=0;j<3;j++)ring(L,p,40+1500*max(0,t-.1-.07*j),40+1500*max(0,t-.1-.07*j),14*k*(1-t),cues.gecko+'66');return}
   if(L.room(180,4000))for(let i=0;i<84;i++){
    const from=routes.length?anchor(routes,i):[1920*noise(i),1080*noise(i+90)],late=.04+.3*noise(i+7),u=rise(t,late,late+.24),out=rise(t,.6,.98),q=add(mix(add(from,polar(i+t*9,34*(1-u))),p,u),polar(i*2.4,(26+18*sin(i))*u+out*(260+520*noise(i+31))));
    L.stamp('geckoLight',q,34*k);L.stamp('pip',q,(3+4*noise(i+3))*k)
   }
   for(let i=0;i<12;i++)flare(L,'gecko',add(p,polar(i*tau/12+t*2,120+500*rise(t,.12,.6))),15*sin(PI*clamp((t-.1)/.6,0,1))*v,t*3+i)
  },
  // The wings open over the whole picture, and the flock leaves the crowns.
  fox(L,w,t,front,c,routes){
   const v=w.power,k=gate(t,0,.26,.68,.99)*v;
   if(!front){const p=mix(CRE_HOME,w.at,.3),q=[p[0],p[1]+90];L.stamp('foxLight',p,1100*k,820*k);if(L.room(12,38000))L.at(q[0],q[1],0,2.35,()=>L.fade(.92,()=>wings(L,rise(t,.02,.24)*(1-.5*rise(t,.72,1)),.55*sin(t*17),c.clock,k)));return}
   if(!L.room(70,20000))return;
   for(let i=0;i<58;i++){
    const from=routes.length?anchor(routes,i):[1920*noise(i),1080],late=.05+.3*noise(i+11),u=clamp((t-late)/.62,0,1);if(!u||u===1)continue;
    const way=polar(-PI/2+2.3*(noise(i+5)-.5),(520+760*noise(i+23))*u),q=add(add(from,way),[90*sin(u*7+i),38*sin(u*11+i*2)]),size=(.55+1.15*noise(i+41))*(.5+u)*v;
    L.at(q[0],q[1],.25*sin(u*7+i),size*(.35+.65*abs(cos(t*31+i*1.7))),()=>L.part('fruitBat',sin(PI*u)),size)
   }
  },
  // Cracks of light run from the blow along every frond, from the end nearer to it, with shards that fly off.
  crab(L,w,t,front,c,routes){
   const p=w.at,v=w.power,k=gate(t,.08,.14,.55,.98)*v;
   if(front){if(L.room(80,1500))for(let i=0;i<70;i++){const u=clamp((t-.1)/.8,0,1),q=add(add(p,polar(i*2.4,(180+900*noise(i))*(1-Math.exp(-3*u)))),[0,520*u*u]);shard(L,q,i+t*(5+9*noise(i+3)),(5+26*noise(i+9))*k*(1-.7*u),i%2?'9147ff':'98efff')}return}
   const front1=2300*rise(t,.09,.5),every=Math.ceil(routes.reduce((n,way)=>n+way.length,0)/420);
   for(const [i,way] of routes.entries()){
    const line=(dist(p,way[0])<dist(p,way.at(-1))?way:way.slice().reverse()).filter((_,j)=>j%every===0||j===way.length-1),n=line.length-1,first=dist(p,line[0]);
    const to=n*clamp((front1-first*.8)/max(120,60*n),0,1);if(to<.05||!L.room(3*n+6,18*n+40))continue;
    const points=stretch(line,0,to).map((q,j,all)=>{const d=normal(unit(sub(all[min(all.length-1,j+1)],all[max(0,j-1)])));return add(q,d,(j%2?1:-1)*(4+7*noise(i*31+j)))});
    L.fade(k,()=>{for(let j=1;j<points.length;j++){L.line(points[j-1],points[j],cues.crab+'66',21*v);L.line(points[j-1],points[j],crack[j%3===0?1:0],5.5*v)}if(to<n)L.stamp('crabLight',points.at(-1),60)})
   }
   if(k>.01&&L.room(140,3000))for(let i=0;i<9;i++)bolt(L,p,add(p,polar(i*tau/9+.3,(150+130*noise(i))*rise(t,.08,.2))),i*7,5*k,streaks[i%2?4:5],5);
   flare(L,'crab',p,64*k,.4)
  },
  // Rain slants over the picture and a wind of light sweeps all crowns.
  spirit(L,w,t,front,c){
   const v=w.power,k=gate(t,.02,.2,.72,.99)*v;
   if(!front){for(let i=0;i<5;i++){const u=(t*1.9+i/5)%1,x=-420+2760*u;L.ribbon([[x+260,-60],[x+90+70*sin(i+t*9),330],[x-60-70*sin(i+t*9),720],[x-260,1140]],gust,330*(.6+.5*noise(i)),{steps:16,alpha:k*sin(PI*u),wood:1})}return}
   if(!L.room(210,18000))return;
   for(let i=0;i<180;i++){const u=(noise(i)+t*(2.6+1.8*noise(i+200)))%1,x=2350*noise(i+400)-120-330*u,y=-90+1260*u,l=40+70*noise(i+77);L.fade(k,()=>L.line([x,y],[x-.27*l,y+l],downpour[i%3?0:1],3.4+3*noise(i+5)))}
   for(let i=0;i<14;i++){const u=(noise(i+60)+t*1.2)%1,q=[2300*u-190,1080*noise(i+80)+120*sin(u*6+i)];L.at(q[0],q[1],t*9+i*2,.3+.3*noise(i),()=>L.part('spiritFrond',.8*k*sin(PI*u)))}
  },
  // Leaves grow on the branches, some with an eye that looks where it looked, and sparks rise.
  leshiy(L,w,t,front,c,routes){
   if(!routes.length)return;
   const p=w.at,v=w.power,k=gate(t,.03,.34,.63,.99)*v;
   if(front){if(L.room(132,5000))for(let j=0;j<66;j++){const u=(j*.726+t*1.21)%1;flare(L,'leshiy',add(anchor(routes,j),[70*sin(j+5*t),-410*u]),12*sin(PI*u)*k,t+j)}return}
   for(let i=0;i<17;i++){
    const root=anchor(routes,i),u=gate(t,.06+.012*i,.25+.013*i,.66,.96),turn=i*5.84;if(!u||!L.room(8,8000))continue;
    L.at(root[0],root[1],turn,u*(125+225*noise(i+7))*v/256,()=>{
     for(let j=0;j<3;j++)L.at(0,0,(j-1)*.65+.16*sin(i+c.clock),j===1?1:.69,()=>L.part('leaf'));
     if(i%2===0){const d=polar(angle(sub(p,root))-turn);stare(L,[0,-125],40,d,u)}
    })
   }
  }
 };
 const spectacle=(L,c,kind,routes,front)=>{
  for(const w of c.waves){const t=clamp(w.t/w.span,0,1);L.fade(gate(t,0,.068,.78,1)*(.54+.46*w.power)*shows(w),()=>{if(!front)woodWake(L,w,kind,t);acts[kind](L,w,t,front,c,routes)})}
 };
 // What the figure itself takes, things and corners, with some to spare: the act never takes its place.
 const bodies={watcher:[0,0],weaver:[80,20000],serpent:[200,104000],centipede:[300,49000],mantis:[45,9500],kraken:[220,62000],skull:[80,9500],scorpion:[70,13500],parasite:[1600,100000],leviathan:[220,50000],wraith:[110,19000],swarm:[990,60000],santa:[150,30000],mermaid:[900,32000],leshiy:[180,120000],gecko:[200,35000],fox:[40,37000],crab:[60,25000],spirit:[80,46000]};
 const rigs={weaver,serpent,centipede,mantis,kraken,skull,scorpion,parasite,leviathan,wraith,swarm,santa,mermaid,leshiy,gecko,fox,crab,spirit};
 /** Where the body is drawn: with the lunge and with what a kick does to it. */
 const creatureThrown=(c,kind)=>add(creatureAt(c),thrown(c,kind));
 return {parts,inks,creatureThrown,
  /**
   * What the second pass needs beside the list, as numbers of the frame. The Watcher: how far its eye has grown, whether there is a list, and a kick on its way from the pupil to the tips of its limbs.
   * The Mantis: where its cuts cross, how far they gape and how much of that shows. On the wood alone the picture stays whole.
   */
  extra(kind,c,wood,listed){
   if(kind==='watcher')return {creP8:[c.waves.reduce((most,w)=>max(most,gate(w.t/w.span,0,.16,.7,.99)*w.power*shows(w)),0),jolt(c,0),+listed,jolt(c,25)],...(c.response?{creP5:c.lead.slice(0,4),creP6:[...c.lead.slice(4,7),sway(c,70)],creP7:[jolt(c,45),jolt(c,70),jolt(c,120),jolt(c,180)]}:{})};
   if(kind!=='mantis'||wood)return {};
   // While one act gives way to the next the cut slides over, by how far each of the two gapes.
   let at=[0,0],sum=0,most=0;for(const w of c.waves){const b=gate(w.t/w.span,.11,.3,.74,.98)*w.power*shows(w);at=add(at,cross(w),b);sum+=b;most=max(most,b)}
   return most?{creP1:[at[0]/sum,at[1]/sum,most,smooth(min(1,most*16))]}:{}
  },
  /** Puts a creature on the list, in the order it is drawn. routes: the branches, see creatureRoutes. */
  draw(L,kind,c,routes){const at=creatureThrown(c,kind),s=c.scale;L.clear();L.keep(...bodies[kind]);cue(L,c,kind,routes);strikes(L,c,kind);spectacle(L,c,kind,routes,false);
   // The Watcher has a shader of its own: only what it does to the picture is on its list.
   if(rigs[kind])L.fade(kind==='santa'?1-reveal(c):kind==='spirit'?smooth(c.veil)*.98+.02:1,()=>{L.stamp('shade',at,350*s,350*s,.85);L.stamp('aura',at,(315+min(1,c.effort)*110)*s)});rigs[kind]?.(L,c,at,routes);
   L.keep(0,0);spectacle(L,c,kind,routes,true);
   return L.taken()}}
})();
