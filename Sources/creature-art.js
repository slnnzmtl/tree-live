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
 const lights={shade:['#01050aff','#01050aec','#01050a00'],aura:['#4fffe45c','#2acfdc26','#1dc7f800'],ember:['#ff7031e0','#fc132670','#ee091721','#93072a00'],venom:['#faff94ef','#adff3d77','#43ed371a','#24ec4900'],violet:['#ffb5ffdf','#9b24f666','#9b24f626','#9b24f600'],blue:['#ccffffcc','#3586ff80','#3586ff26','#3586ff00']};
 // Long bones, 100 along and 12 to each side, by what they are made of.
 const bones={violetLeg:[amethyst,'#bf62ff'],bronzeLeg:[bronze,'#ff7433'],jadeLeg:[jade,'#9dae78'],ivoryLeg:[ivory,'#dae48b'],ivoryArm:[ivory,'#ddee90'],jadeArm:[jade,'#dcee77'],jadeNeck:[jade,'#bdeb77'],jaw:[ivory,'#efc77b'],scorpionLeg:[bronze,'#e8ad56'],scorpionFoot:[bronze,'#ad7931'],clawArm:[bronze,'#fbbc4c'],clawWrist:[bronze,'#ff9453'],iceArm:[ice,'#beefff'],iceHand:[ice,'#77b2d6'],iceFinger:[ice,'#d0faff'],iceTip:[ice,'#aac3ef']};
 const joints={jadeJoint:jade,acidJoint:acid,bronzeJoint:bronze};
 // The profile of ribbons, from edge to edge.
 const arm=['#9752c4','#100c22','#462874','#b368f6','#d484fb','#4b2879','#170d29','#c88bff'],vein=['#320422','#320422','#a2113b','#ff614d','#ffdfac','#ff614d','#a2113b','#320422','#320422'],root=['#a0193b','#c23040','#ff5e50','#ff8a68','#ff5e50','#c23040','#a0193b'],veil=['#689ee408','#689ee44d','#a9cdf366','#689ee44d','#689ee408'];
 const wave=c=>[c+'00',c+'20',c+'40',c+'70','#fff4c8d0',c+'70',c+'40',c+'20',c+'00'];
 const orange='#ff9747',tongue='#f96430',slash='#bbff33',flash='#faffca',feeler='#9acd79',twig='#e53755',tail='#572419',talonTip='#d5feff',bronzeClaw='#ff8123',boneWave=wave('#ff6628'),bloodWave=wave('#f00630');
 const inks=[arm,vein,root,veil,orange,tongue,slash,flash,feeler,twig,tail,talonTip,bronzeClaw,boneWave,bloodWave];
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
 for(let phase=0;phase<6;phase++)parts['scales'+phase]=g=>{
  const colors=['#021216','#245353','#0e2926','#4b8655','#75a069','#0b3438','#06111c'];if(phase===1)colors.splice(2,3,'#a08f43','#443f1d','#e3c860');const skin=lin(0,-98,0,98,colors);
  g.shape('M-18 -90 L58 -90 L58 90 L-18 90Z',skin);
  for(let j=-4;j<=4;j++)g.at(-36+abs(j)*7,j*21,0,1-.08*abs(j),()=>{
   const mark=(phase+abs(j))%6===0;
   g.shape('M-34 0 L5 -15 L43 -10 L56 0 L43 10 L5 15Z',mark?['#f1ff90','#dbec5a','#aec844','#75914a','#194a40'][abs(j)]:(phase+abs(j))%6>3?'#051b22':skin,'#07161a',1.7);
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

 // From here on: a pose becomes a list. L is a creatureList, c the creature. Everything below is in output pixels.
 const bone=(L,p,q,r,kind)=>{const len=dist(p,q);if(len>.5)L.at(p[0],p[1],angle(sub(q,p)),len/100,()=>L.part(kind),r/12)};
 // Which way a point lies, fading within 175 pixels: what points there does not flip over when the point goes through it.
 const toward=(from,to)=>{const d=sub(to,from);return add([0,0],unit(d),min(1,hypot(d[0],d[1])/175))};
 const joint=(L,p,r,kind)=>L.stamp(kind,p,r);
 // A ring on the wood only, of four ribbons.
 const pulse=(L,p,radius,width,color)=>{const k=.5523*radius;for(let i=0;i<4;i++){const a=i*PI/2,x=polar(a),y=polar(a+PI/2),b=add(p,x,radius),e=add(p,y,radius);L.ribbon([b,add(b,y,k),add(e,x,k),e],color,width,{steps:16,wood:1})}};
 const grip=(c,i,p)=>c.grips[i]||{p,lift:0};
 const spineAngle=(S,i)=>angle(sub(S[max(0,i-1)],S[min(S.length-1,i+1)]));

 function weaver(L,c,p0){
  const s=c.scale,look=c.look,e=c.effort,torso=add(p0,[look[0]*13,look[1]*11+e*18],s);
  const limb=(a,b,r,side,spurs)=>{const l=dist(a,b);if(l>.1)L.at(a[0],a[1],angle(sub(b,a)),l/100,()=>L.part(spurs?'scytheSpurs':'scythe'),side*r/20)};
  c.grips.forEach((g,i)=>{
   const side=i<4?-1:1,j=i%4,hip=add(torso,[side*48,-42+j*33],s),lift=58*g.lift+e*54;
   const knee=add(mix(hip,g.p,.39),[side*(72+31*sin(j*1.15)),[-145,-99,95,164][j]+(j<2?-lift:lift)],s),ankle=add(mix(knee,g.p,.62),[side*(42+g.lift*30),j<2?-46:56],s),claw=add(mix(ankle,g.p,.78),[side*19,-9],s);
   limb(claw,g.p,6*s,-side,false);limb(ankle,claw,13*s,side,false);limb(knee,ankle,20*s,side,true);limb(hip,knee,27*s,side,true);
   L.at(knee[0],knee[1],angle(sub(knee,hip)),s,()=>L.part('weaverKnee'),s*side)
  });
  L.stamp('shade',c.belly,200*s);
  L.at(c.belly[0],c.belly[1],-.00024*c.vel[0],s*(1+.012*sin(c.clock*1.7)),()=>{L.part('weaverBelly');L.stamp('ember',[0,-9],90+28*e);L.part('weaverGlass')});
  L.at(torso[0],torso[1],-.19*look[0],s,()=>{
   L.stamp('shade',[0,24],142);L.part('weaverSkull');
   L.paired(side=>{
    L.part('weaverCheek');L.at(43,78,-.42*e-.043*sin(3*c.clock+side),1,()=>L.part('weaverFang'));L.part('weaverBrow');L.stamp('ember',[32,65],54+21*e);L.part('weaverEyes');L.at(side*look[0]*6,look[1]*3,0,1,()=>L.part('weaverPupil'))
   });L.part('weaverNose')
  })
 }
 function serpent(L,c,p0){
  const s=c.scale,S=c.spine,n=79,e=c.effort,look=c.look,radius=u=>s*(4+63*(1-u*u)*(.59+.41*min(1,u*4)));
  for(let i=n-1;i>=1;i--)L.stamp('serpentCore',S[i],radius(i/(n-1))*.93);
  for(let i=n-1;i>=1;i--){const r=radius(i/(n-1));L.at(S[i][0],S[i][1],spineAngle(S,i),max(38*s,r*.69)/100,()=>L.part('scales'+i%6),r/100)}
  const spread=e+.035*sin(c.clock*2),strike=c.hit;
  L.at(p0[0],p0[1],c.heading,s,()=>{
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
  const s=c.scale,S=c.spine,hit=c.hit,open=c.effort*(1-hit),t=c.clock;
  for(let i=76;i>0;i-=2){
   const u=i/78,size=s*(.46+.54*sin(PI*(.18+.82*u)))*(1-.48*u**4);
   L.at(S[i][0],S[i][1],spineAngle(S,i),size,()=>L.paired(sign=>{
    const w=9*t-i*.53+sign*PI*.5,swing=sin(w)*29,knee=[-18+swing,85+cos(w)*10],ankle=[-43+swing*1.4,122+12*cos(w)];
    bone(L,[0,30],knee,8,'violetLeg');bone(L,knee,ankle,5,'bronzeLeg');L.ribbon([ankle,add(ankle,[-10,10]),add(ankle,[-20,16]),add(ankle,[-32,16])],bronzeClaw,3,{w1:1,steps:6})
   },true))
  }
  for(let i=77;i>0;i-=2)L.at(S[i][0],S[i][1],spineAngle(S,i),s*(1-.64*(i/78)**4),()=>L.part(i%8===1?'segmentLit':'segment'));
  L.at(p0[0],p0[1],c.heading,s,()=>{
   L.paired(side=>{
    L.ribbon([[52,25],[111,35],[139,165],[233,147+19*sin(t*4+side)]],orange,3.2,{w1:1.4});L.at(58,42,.6*open-.12*hit,1,()=>L.part('centipedeFang'));L.part('centipedeCheek')
   },true);L.part('centipedeCrest')
  })
 }
 function mantis(L,c,p0){
  const s=c.scale,b=c.hit,look=c.look,e=c.effort;
  c.grips.forEach((g,i)=>{const side=i<2?-1:1,p=add(p0,[side*32,90],s),k=add(mix(p,g.p,.5),[side*89,i%2===0?-147-62*g.lift:94+48*g.lift],s);bone(L,p,k,17*s,'jadeLeg');bone(L,k,g.p,10*s,'ivoryLeg')});
  L.at(p0[0],p0[1],look[0]*.1,s,()=>{
   L.paired(side=>{
    L.part('mantisWing');const strike=side===1?b:c.hit2,elbow=[214-55*e+135*strike,83-32*e-74*strike],wrist=[320-93*e+100*strike,-165-51*e+221*strike];
    bone(L,[14,-61],elbow,24,'ivoryArm');bone(L,elbow,wrist,33,'jadeArm');joint(L,elbow,17,'jadeJoint');
    L.at(wrist[0],wrist[1],.45*e-1.43*strike,1,()=>{L.part('mantisBlade');joint(L,[0,0],17,'acidJoint')});
    if(b>.03){const cut=[[502,-323],[293,9],[50,195],[-402,293]];L.ribbon(cut,slash,8*b,{alpha:b*.78,steps:44});L.ribbon(cut,flash,2,{alpha:b*.78,steps:44})}
   });
   L.part('mantisBody');const head=[look[0]*41,-195+look[1]*36+e*23];bone(L,[0,-94],head,26,'jadeNeck');for(let j=0;j<4;j++)joint(L,[look[0]*j*8,-110-17*j],13,'jadeJoint');
   L.at(head[0],head[1],look[0]*.33,1,()=>L.paired(side=>{L.ribbon([[32,-35],[82,-66],[73,-175],[197,-220+12*sin(3*c.clock+side)]],feeler,3,{w1:1.4});L.part('mantisFace')}))
  })
 }
 function kraken(L,c,p0){
  const s=c.scale,b=c.hit,look=c.look,t=c.clock,target=c.aim;if(b>.003)L.stamp('shade',p0,s*1250*b);
  for(let i=0;i<8;i++){
   const a=-1.39+i*tau/7,lead=i===7,g=grip(c,i,p0),aim=lead?target:g.p,reach=lead?min(dist(p0,aim),785*s):0,v=toward(p0,aim),d=lead?add(v,polar(a),1-hypot(v[0],v[1])):polar(a),n=normal(d),wobble=sin(1.7*t+i*1.8);
   const tip=lead?add(p0,unit(sub(aim,p0)),reach):mix(aim,add(p0,d,s*835),b),p=add(p0,polar(lead?.35:a,75*s)),q=add(add(p0,d,(194+215*b)*s),n,(190*wobble-70)*s),r=add(add(tip,n,(182+102*wobble)*s),d,(126-200*b)*s);
   const C=[p,q,r,tip],w0=(lead?60:49)*s;L.ribbon(C,arm,2*w0,{w1:2*1.6,steps:44,arm:1,phase:(3*t-i)%tau});
   for(let j=0;j<=44;j+=2){const u=j/44,m=cubic(C,u),k=normal(unit(sub(cubic(C,u+.002),m))),w=w0*(1-u**1.1)*(1+.1*sin(24*u-3*t+i))+1;if(w*.245>.7)L.stamp('cup',add(m,k,.43*w),w*.245)}
   if(lead)L.stamp('aura',tip,55*s)
  }
  L.at(p0[0],p0[1],look[0]*.14,s*(1+.045*sin(2*t)+.18*c.effort),()=>{L.stamp('shade',[0,-24],216);L.part('krakenMantle');L.paired(()=>L.at(81+look[0]*9,44,0,1,()=>L.part('krakenPupil')));L.part('krakenFace')})
 }
 function vortex(L,p,r,spin,t){
  L.at(p[0],p[1],spin,r/100,()=>{L.part('vortexHole');for(let j=0;j<8;j++){const u=(j/8+t*.66)%1;L.at(0,0,spin*.6+u*3,.12+.88*(1-u),()=>{for(let k=0;k<6;k++)L.at(0,0,(k+1)*tau/6,1,()=>L.part('vortex'+k%3,sin(PI*u)))})}})
 }
 function skull(L,c,p0){
  const b=c.hit,open=c.effort*.38+b*.88,look=c.look,jaw=75+open*127;
  L.at(p0[0],p0[1]+4*sin(c.clock*2.1),look[0]*.095,c.scale*(1+b*.14),()=>{
   L.stamp('shade',[0,0],360);L.part('skullHorns');vortex(L,[look[0]*22,109+open*54],54+102*open,c.clock*.92,c.clock);L.paired(()=>bone(L,[132,13],[116,jaw+28],16,'jaw'));L.at(0,jaw,0,1,()=>L.part('skullJaw'));
   L.at(look[0]*39,look[1]*24,0,1-.09*abs(look[0]),()=>{
    L.part('skullDome');L.paired(side=>{L.part('skullSocket');L.stamp('ember',[91,-43],116);L.at(87+side*16*look[0],-43+look[1]*11,-.32,1,()=>L.part('skullEye'));L.part('skullCheek')});L.stamp('ember',[0,-172],87);L.part('skullMark')
   },1)
  })
 }
 function scorpion(L,c,p0){
  const b=c.hit,s=c.scale,hit=c.aim,look=c.look;for(const w of c.waves)if(w.t>.28)pulse(L,w.at,(w.t/1.4-.18)*1480,128*w.power*(1-w.t/1.4),boneWave);
  c.grips.forEach((g,i)=>{const side=i<4?-1:1,p=add(p0,[side*34,42*(i%4)-63],s),knee=add(mix(p,g.p,.46),[side*65,-87-28*g.lift],s);bone(L,p,knee,19*s,'scorpionLeg');bone(L,knee,g.p,12*s,'scorpionFoot');joint(L,knee,13*s,'bronzeJoint')});
  const side=c.side,tip=add(p0,[(206+130*abs(look[0]))*side,-195+105*look[1]-75*c.effort],s),axis=unit(sub(hit,tip)),end=mix(tip,add(hit,axis,-82*s),b),curve=[add(p0,[0,-76],s),add(p0,[-364*side-48,-478],s),add(end,[50*side,-214],s),end];
  L.ribbon(curve,tail,32*s,{steps:44});
  for(let i=0;i<=14;i++){const u=i/14,p=cubic(curve,u);L.at(p[0],p[1],angle(sub(cubic(curve,u+.01),p)),s*(1.15-.48*u),()=>L.part('scorpionTail'))}
  L.at(end[0],end[1],angle(axis),s,()=>{L.stamp('ember',[0,0],108);L.part('scorpionSting')});
  L.at(p0[0],p0[1],look[0]*.16,s,()=>{
   L.part('scorpionBack');
   L.paired(k=>{const wrist=[240+67*c.effort,122+50*b];bone(L,[41,27],[203,-6],37,'clawArm');bone(L,[203,-6],wrist,29,'clawWrist');L.at(wrist[0],wrist[1],.3+k*.1*look[0],1,()=>{L.part('scorpionHand');L.at(-29,44,.33+.47*c.effort-.7*b,1,()=>L.part('scorpionThumb'))});L.part('scorpionEye')})
  })
 }
 function parasite(L,c,p0,routes){
  const s=c.scale,t=c.clock,b=c.hit,look=c.look,beats=max(0,sin(6*t))**6+.51*max(0,sin(6*t-1.8))**14,radius=(600+c.effort*220+b*1320)*(1-c.shrink)*s,aim=toward(p0,c.aim),heart=add(p0,look,62*s),many=routes.reduce((n,r)=>n+r.length,0)>700;
  routes.forEach((route,i)=>{
   const back=dist(heart,route[0])>=dist(heart,route.at(-1)),near=back?route.at(-1):route[0],d=unit(sub(near,heart)),a=angle(d),len=dist(near,heart),reach=radius*(.85+.32*(d[0]*aim[0]+d[1]*aim[1]))+17*sin(3*t+i);
   if(reach<15||len>reach+260||!L.room(200))return;
   const pt=add(heart,d,min(reach,len)),m=add(heart,polar(a+sin(i*52)*.76,min(280,len*.62)*s)),w=(.5+.5*clamp((reach-len+250)/240,0,1))*(i%3===0?19:11)*s;
   L.ribbon([heart,m,add(pt,polar(i*7+t*.22,83*s)),pt],vein,w*1.6,{steps:44});if(len>reach)return;
   const N=route.length,at=k=>route[clamp(back?N-1-k:k,0,N-1)],size=total=>(1+.3*sin(total*.048-t*6))*w*clamp((reach-total)/100,.12,1);let total=len;
   for(let j=1;j<N;j++){
    const p=at(j),prev=at(j-1),was=total;total+=dist(p,prev);if(total>=reach||!L.room(200))break;
    // A smooth way through the points, a ribbon each.
    L.ribbon([prev,add(prev,sub(p,at(j-2)),1/6),add(p,sub(at(j+1),prev),-1/6),p],root,1.5*size(was),{w1:1.5*size(total),steps:6});
    // A mask with very many branches has roots without buds: the list of a frame has an end, and the body comes last.
    if(many)continue;const bud=add(p,polar(i+j*3,32*s));L.line(p,bud,twig,2.2*s);L.line(bud,add(bud,polar(i+j*3+.66,22*s)),twig,2.2*s,.8*s);L.stamp('node',p,.4*size(total));if(j%4===0)L.stamp('ember',p,29*s)
   }
  });
  L.at(heart[0],heart[1],.05*sin(t*2),s*(1+.085*beats+.12*c.effort+.36*c.shrink),()=>{
   L.stamp('ember',[0,0],268);L.paired(side=>{L.part('parasiteLobe');L.at(85,side*13-43,-.45,1,()=>{L.part('parasiteEye');L.at(side*look[0]*8,look[1]*3,0,1,()=>L.part('parasitePupil'))})});L.part('parasiteMouth')
  });
  for(const w of c.waves)pulse(L,w.at,w.t/1.6*1670,200*w.power*(1-w.t/1.6),bloodWave)
 }
 function leviathan(L,c,p0){
  const b=c.hit,e=c.effort,t=c.clock;
  L.at(p0[0],p0[1],0,c.scale*(1-.18*e+b*1.85),()=>{
   const shift=[c.look[0]*56,c.look[1]*56];L.stamp('shade',[0,0],540);L.stamp('violet',[0,0],473);
   for(let i=0;i<32;i++)L.at(0,0,tau*i/32+t*.058,i%4===0?1:.86,()=>L.part('leviathanSpine'),1);
   L.part('leviathanDisc');
   for(let j=4;j>=0;j--){const u=j/5,n=19-j*2;L.at(shift[0]*u,shift[1]*u,(j%2?1:-1)*(t*.28+e*1.4+c.turn),(1-u*.91)*(1+.027*sin(4*t-1.5*j)),()=>{
    L.part('leviathanBed');for(let i=0;i<n;i++)L.at(0,0,(i+1)*tau/n,1,()=>{L.part('leviathanPlate');L.at(230,0,.08+e*.77-b*.32,1,()=>L.part('leviathanTooth'))});L.part('leviathanRim')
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
  const b=c.hit,rise=.56*c.effort+b*.72,s=c.scale,t=c.clock,look=c.look,p=add(p0,[0,-26*rise+14*sin(t*1.9)],s);
  for(const side of [-1,1]){
   const shoulder=add(p,[side*103,-58],s),elbow=add(p,[side*(263+85*rise),132-136*rise],s),hand=mix(grip(c,side===1?1:0,elbow).p,add(p,[side*539,-290],s),clamp(.94*rise,0,1));
   bone(L,shoulder,elbow,24*s,'iceArm');for(const i of [-1,1])bone(L,add(elbow,[9*i,0],s),add(hand,[0,11*i],s),9*s,'iceHand');talon(L,hand,side,rise,s);
   for(let i=0;i<8;i++){const from=add(shoulder,[i*14*side,0],s),tip=add(p,[side*(73+22*i+49*sin(t+i*.61)),286+114*cos(i*1.1+t*.7)],s);L.ribbon([from,add(from,[side*163,83],s),add(tip,[-side*121,-149],s),tip],veil,(12-i)*s,{steps:16})}
  }
  L.at(p[0],p[1],-look[0]*.06,s,()=>{
   L.stamp('blue',[0,-54],260);for(let i=0;i<14;i++)L.at(0,-112+i*30,0,1-i*.036,()=>L.part('wraithSpine'));
   L.paired(()=>{for(let i=0;i<8;i++){const k=1-i*.063;L.at(0,-72+29*i,-.33*rise+.035*sin(t*2+i*.3),k*(1+.31*rise),()=>L.part('wraithRib'),k)}});
   L.stamp('blue',[0,17],98);L.part('wraithHeart');L.at(look[0]*37,-173+look[1]*29,.15*look[0],1,()=>{L.paired(()=>L.at(0,0,-.24*rise,1,()=>L.part('wraithAntler')));L.part('wraithFace')})
  })
 }
 // Every insect keeps its number, so the same ones move between the eye, the skull, the star and the branches. The star has seven points.
 const insects=Array.from({length:720},(_,i)=>{
  const a=tau*i/720,h=i*2.399963,eye=i<270?[478*cos(a*720/270),219*sin(a*720/270)**3]:polar(h,70+(i%19)*7.4);
  const face=i<240?[cos(a*3)*268,sin(a*3)*308-36]:i<470?[(i%2?1:-1)*(114+68*cos(h)),53*sin(h)-55]:i<565?[(i%2?1:-1)*(9+i%51),9+1.5*(i%51)]:[(i%13-6)*23,114+(i%11)*11-abs(i%13-6)*6];
  const ray=tau*(i%7)/7-PI/2,star=i<540?mix(polar(ray,325),polar(ray+3*tau/7,325),(i%89)/89):polar(h,355);return {forms:[eye,face,star],h,scatter:polar(h,340+480*((i*37)%107)/107)}
 });
 function swarm(L,c,p0,routes){
  const b=c.hit,e=c.effort,t=c.clock,k=t*.24,form=floor(k)%4,next=(form+1)%4,fade=smooth(clamp((k%1-.75)*4,0,1)),s=c.scale,iris=form===0?1-fade:next===0?fade:0;
  L.stamp('violet',p0,390*s,390*s,(1-b)*(.23+.77*iris));if(iris>0&&b<.99)L.stamp('swarmHole',p0,74*s*iris*(1-b));
  insects.forEach((dot,i)=>{
   const route=routes.length?routes[i%routes.length]:[p0],along=(.5+.5*sin(dot.h+t*1.8))*(route.length-1),j=floor(along),at=f=>f===3&&routes.length?mix(route[j],route[min(route.length-1,j+1)],along-j):add(p0,dot.forms[f===3?2:f],s);
   let pos=mix(at(form),at(next),fade);const d=sub(c.aim,pos);pos=add(pos,d,.52*Math.exp(-hypot(d[0],d[1])/(192*s))*(1-min(1,e)));pos=add(pos,polar(dot.h+t*(2+i%4),s*(6+i%12)));pos=add(pos,dot.scatter,s*(b+.18*e*(1-b)));
   const size=s*(.66+.44*(1+sin(t*27+i*2.13)));if(i%10===0)L.stamp('aura',pos,32*size);L.at(pos[0],pos[1],dot.h+t*.73,size,()=>L.part('insect'+i%5))
  })
 }
 const rigs={weaver,serpent,centipede,mantis,kraken,skull,scorpion,parasite,leviathan,wraith,swarm};
 return {parts,inks,plated:kind=>kind in rigs,
  /** Puts a creature on the list, in the order it is drawn. routes: the branches, see creatureRoutes. */
  draw(L,kind,c,routes){const at=creatureAt(c),s=c.scale;L.clear();L.stamp('shade',at,350*s,350*s,.85);L.stamp('aura',at,(315+min(1,c.effort)*110)*s);rigs[kind](L,c,at,routes);return L.taken()}}
})();
