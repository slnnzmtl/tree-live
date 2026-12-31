// What a saved show refers to: scenes, backgrounds and programs by their place in a list, orders and motions by name, and the range of every control.
// Saved projects count on these. A new scene, background or program goes to the end of its list, and nothing is taken out or moved.
const names=['Black Parasite','The Watcher','Infection','Kundalini','The Abyss','Ritual','Acid 303','Biomechanical','Void','Furnace','Tentacles','The Hive','Serpent','Chameleon','Jaguar','Peacock','Mycelium','Frost','Fireflies','Medusa','Neon','Grid','Bark','Lightning'];
const allScenes=names.map((_,i)=>i);
const motionNames=['breath','tide','reverse','step','build','drift','pump','drop','gate','heart','bounce','ratchet','acid','glitch','spiral','triplet'];
// “Contrast”, “Colour wheel”, “Anchor” and “Every other” pick by more than the place in the queue.
const smartOrders=['contrast','hue','anchor','skip'],orderNames=['all','set','bounce','random',...smartOrders];
// The tree's programs.
// name, motion, cycle, depth, change every, fade, impulse every, queue (1-based), description, order
const programs=[
 ['Deep Roots','breath',64,65,128,6,0,[1,9,2,5],'A long breath in and a slow fade. For the start of a set.'],
 ['Serpent','tide',16,85,64,4,16,[4,13,11,3],'Two waves of speed and colour. Kundalini → Serpent → Tentacles → Infection.'],
 ['Rewind','reverse',16,96,32,2,0,[2,4,8,11],'The motion falls back and moves forward again.'],
 ['Acid Grid','acid',16,90,32,1,8,[7,22,21,19],'A 16-step 303 line. Acid scenes, each change to the farthest colour.','contrast'],
 ['Pressure','build',32,88,32,1,32,[3,10,7,12],'Builds to the end of the phrase, with an impulse on the first beat.'],
 ['Black Ritual','drift',64,82,128,8,0,[6,5,9,1,2],'Slow, independent waves of colour and speed.'],
 ['Bass Host','pump',4,84,64,3,0,[3,12,4,11],'Pump: the tree ducks on every beat and comes back. Infection → The Hive → Kundalini → Tentacles.'],
 ['Peak Time','ratchet',16,80,16,.5,16,[10,7,8,3,6],'Ratchet: repeats speed up towards the scene change. Scenes shuffled.','random'],
 ['Afterhours','breath',128,90,256,8,0,[9,1,5,2],'A long fade, then back through the same queue.','bounce'],
 ['Acid Bath','acid',16,95,16,1,8,[7,19,21,20,13],'A 303 line at full depth, each change a jump to the opposite colour.','contrast'],
 ['Toxic Bloom','spiral',32,90,64,4,0,[17,19,13,14],'Greens unwind in a spiral, changing through neighbouring hues.','hue'],
 ['UV Riot','gate',4,100,16,.5,4,[21,22,3,5,16],'A hard gate on every beat, ultraviolet and magenta shuffled. It flashes: take care with sensitive audiences.','random'],
 ['Venom','ratchet',16,88,32,1,16,[13,11,20,4],'A ratchet that returns to Serpent after every scene.','anchor'],
 ['Meltdown','drop',8,92,16,.5,8,[10,23,6,15,2],'A hit on the first beat, then a fade. All the hot colours in turn.'],
 ['Heartbeat','heart',4,80,64,2,0,[2,6,10,11],'A double beat every bar, red scenes back and forth.','bounce'],
 ['Glitch Garden','glitch',16,85,16,.5,0,[22,24,18,8,21],'Random held levels, cold scenes shuffled.','random'],
 ['Third Eye','triplet',16,78,32,2,0,[2,4,16,20],'A triplet wave across a straight kick, changing to every other scene.','skip'],
 ['Rubber','bounce',8,86,32,1,8,[14,7,12,19],'A fading bounce from the impulse, scenes in contrasting pairs.','contrast']
];
// What “No program” goes back to: the queue and settings chosen by hand. Out of the box, every scene in order.
const manual0=()=>({route:allScenes.slice(),order:'all',auto:'64',motion:'breath',period:'32',punch:'0',depth:70,fade:2});
const ranges={tempo:[40,260],depth:[0,100],fade:[0,8],speed:[0,200],gain:[0,175],hue:[-180,180],pulse:[0,180],sense:[10,300]};
const choices={motion:motionNames,order:orderNames,period:['4','8','16','32','64','128'],auto:['8','16','32','64','128','256'],punch:['0','4','8','16','32','64']};
// Backgrounds. The nine sliders of each, in the order they are saved.
const backNames=['Grid','Tunnel','Terrain','Hive','Lasers','Matrix','Dots','Warp','Aurora','Rays','Storm','Petal Vault','Nautilus','Spore Tide','Solar Fold','Quill','Twin Eclipse'];
// How many there were before the optical ones. In a show from then, “All” goes on meaning these.
const BACKS_FIRST=11;
const backIds=['backGain','backSpeed','backHue','backScale','backReact','backGap','backRot','backSpin','backFly'];
const backRanges=[[0,150],[0,300],[-180,180],[40,250],[0,200],[0,120],[-180,180],[-100,100],[0,200]];
// Creatures, by name in what is saved, and the range of each of their sliders.
const creatureKinds=['watcher','weaver','serpent','centipede','mantis','kraken','skull','scorpion','parasite','leviathan','wraith','swarm','santa','mermaid','leshiy','gecko','fox','crab','spirit'],creatureModes=['manual','auto'],creatureSurfaces=['stage','wood'],creatureRanges={size:[50,165],speed:[25,200],gain:[0,175],hue:[-180,180],response:[0,150]},creatureColors=['own','match','contrast'],creatureMoods=['calm','prowl','hunt'],creatureActs=['never','8','16','32','64','scene','bass'];
// The hue each of them has by itself, in degrees: the one its body shows most. “Match” and “Contrast” turn it from here.
const creatureHues={watcher:185,weaver:0,serpent:110,centipede:265,mantis:85,kraken:262,skull:38,scorpion:32,parasite:357,leviathan:337,wraith:206,swarm:191,santa:355,mermaid:200,leshiy:100,gecko:130,fox:28,crab:18,spirit:150};
// What Palm Live knows of a creature on Auto, a block of its own in the file: its act every so many beats and on a bass hit, and another kind every so many beats. kinds: who takes part, everyone while it is empty.
const creatureShow0=()=>({acts:0,bass:false,cast:0,order:'set',kinds:[]}),creatureEvery=[0,16,32,64],creatureCasts=[0,32,64,128],creatureOrders=['set','random'];
// Tree Live has one setting for the act, `acts`, and Palm Live has two in that block. Either is read from the other where the file has only one, and a change goes into both.
const actsOfShow=a=>a.acts?String(a.acts):a.bass?'bass':'never',showOfActs=v=>({acts:v==='8'?16:creatureEvery.includes(+v)?+v:0,bass:v==='bass'});
const creatureShowing=c=>c.auto??{...creatureShow0(),...showOfActs(c.acts)};
/** Changes the block of a creature in place, and its `acts` where the act changed. A block that says nothing is left out. */
function creatureShowTo(c,o){
 const was=creatureShowing(c),a={...was,...o};if(a.acts!==was.acts||a.bass!==was.bass)c.acts=actsOfShow(a);
 if(JSON.stringify(a)===JSON.stringify(creatureShow0()))delete c.auto;else c.auto=a
}
const creatures0=()=>({on:false,kind:'watcher',mode:'manual',surface:'stage',size:100,speed:100,gain:100,sound:true,color:'own',hue:0,onBeat:false,hitsTree:false,mood:'calm',acts:'never',response:100});
const backAll=backNames.map((_,i)=>i);
// The last value is “Flight”: the three perspective grids and the warp fly at their old pace at 100, the flat patterns get a gentle approach.
const backDefaults=[[40,100,0,100,70,36,0,0,100],[45,100,0,100,80,36,0,0,100],[45,100,0,100,80,36,0,0,100],[45,100,0,100,80,30,0,0,60],[45,100,0,100,70,30,0,0,50],[45,100,0,100,90,30,0,0,50],[50,100,0,100,70,30,0,0,60],[60,100,0,100,70,24,0,0,100],[40,100,0,100,60,36,0,0,50],[35,100,0,100,70,40,0,0,70],[100,100,0,100,60,0,0,0,0],
 [38,72,0,100,50,32,0,0,90],[38,72,0,100,50,32,0,0,90],[38,72,0,100,50,32,0,0,90],[38,72,0,100,50,32,0,0,90],[24,48,0,100,35,36,0,0,65],[24,48,0,100,35,36,0,0,65]];
// Which background goes with which tree scene in “With the tree”, and how far that background's colour is turned for the pair, in degrees.
// Picked against the scene's colour: the background sits about half the colour circle away from the tree, and no background serves more than three scenes.
const backPairs0=[4,2,8,0,3,1,7,5,9,8,5,6,4,3,0,9,1,3,6,8,2,9,7,10];
const backShifts0=[0,0,-60,60,30,-40,90,-80,-60,30,0,30,-50,-60,-40,30,90,0,40,0,-40,60,-30,100];
// The table before pairs carried a colour shift, picked to match the scene's colour. A save that still has it untouched moves to the new one.
const backPairsOld=[1,7,3,8,1,9,0,5,6,9,4,3,3,8,9,6,6,7,6,8,4,0,9,10];
// The backgrounds' programs.
// name, motion, cycle, depth, change mode, change every, fade, queue (1-based), order, description
const backPrograms=[
 ['Grid Run','step',8,70,'queue',32,2,[1,2,5,6],'set','A stepped rhythm. Grid → Tunnel → Lasers → Matrix every 32 beats.'],
 ['Deep Space','breath',64,60,'queue',128,8,[8,9,7],'bounce','Slow breathing. Warp → Aurora → Dots and back, with a long transition.'],
 ['Hive Pulse','heart',4,80,'queue',64,2,[4,6,7],'set','Heart: a double beat every bar. Hive → Matrix → Dots.'],
 ['Tide','tide',32,65,'queue',64,4,[3,1,10],'set','Two waves of brightness and colour. Terrain → Grid → Rays.'],
 ['Riot','build',16,85,'queue',16,1,[1,2,3,4,5,6,7,8,9,10],'random','Builds to the end of the cycle, with all the backgrounds shuffled fast.'],
 ['Shadow','drift',64,55,'scene',32,4,[],'set','The background follows the tree scene by the pair table, with its colour shift, and drifts slowly.'],
 ['Laser Rain','ratchet',16,90,'queue',16,1,[5,6,10],'set','Ratchet: flashes speed up towards the change. Lasers → Matrix → Rays.'],
 ['Acid Wash','acid',16,95,'queue',32,1,[3,9,5,1],'contrast','A 303 line on the background brightness, each next background in the opposite colour.'],
 ['Warp Drive','spiral',32,85,'queue',64,4,[8,2,7],'bounce','The flight speeds up towards the end of the cycle. Warp → Tunnel → Dots and back.'],
 ['Storm Front','drop',8,100,'queue',32,0,[11,5,10],'random','A flash on the first beat, then darkness. Storm, Lasers and Rays shuffled, no transition.'],
 ['Strobe Hex','gate',8,90,'queue',16,0,[4,1,6],'set','One beat lit, one beat dark, no transition. It flashes: take care with sensitive audiences.'],
 ['Antidote','pump',4,80,'scene',32,2,[],'set','The background follows the tree scene by the pair table and ducks on every beat.']
];
// What “No program” goes back to. Out of the box, every background in order.
const backMan0=()=>({route:backAll.slice(),order:'all',link:'queue',span:32,motion:'breath',period:32,fade:2,depth:60});
const backAuto0=()=>({seq:false,mod:false,memo:[true,true],link:'queue',span:32,order:'all',motion:'breath',period:32,depth:60,fade:2,route:backAll.slice(),pairs:backPairs0.slice(),shifts:backShifts0.slice(),profile:-1,dirty:false,man:backMan0()});
const backChoices={link:['scene','queue'],order:orderNames,span:['16','32','64','128','256'],motion:motionNames,period:choices.period,fade:['0','1','2','4','8']};
// Accents and circles.
const fxChoices={entry:['fade','fill','grow','flash'],rate:['0.5','1','2','4','8','bass'],color:['white','tint','scene'],layer:['t','o','b','to','tb','ob','tob']};
// What the strobe hits: t the tree's wood, o the circles (both crowns and the extra ones), b the background. Older saves had tree (with circles), back, all.
const fxUpgrade=o=>{try{o.layer={tree:'to',back:'b',all:'tob'}[o.layer]||o.layer}catch{}return o};
const ORBMAX=6;
// Palm Live: how far the tips of a crown swing in each wind, in pixels of the output, and what a palm does in the show.
const PALMS_MAX=12,windSway={calm:0,breeze:8,wind:18},palmRoles=['left','right','reveal','echo','far'];
// The canopy show: what may sit on a crown, how the light is handed on, and the effects of objects/effects.glsl by number. New effects only at the end.
const canopyRigs=['none','watcher','spirit'],canopyModes=['chase','tide','steady'],canopyCasts=['all','trio','off'],canopySets={queue:[],story:[16,17,18,19,20,21,22,23],rave:[7,10,8,14,11,9,15,13,12],roots:[2,6,4,1,5,3],both:[7,2,10,6,8,3,14,4,11,9,15,1,13,5,12],tales:[24,25,26,27,28,29,30,31,33]},canopyBars=[32,64,128],canopyRates=[.5,1,1.5];
const canopyEffects=['Original','Acid Scales','Deep Tide','Cinders','Twin Snakes','Prism Fan','Eclipse','Spectrum','Shockwave','Voltage','Lotus','Crystal','Vortex','Op Spiral','Oil Slick','Third Eye',
 // Played by voices, see objects/voice.js.
 'Acid Siphon','Ghost Wind','Five Minds','Folding Temple','Black Hole','DNA Revolution','Polyrhythm','Possession',
 // The stories, see objects/tales.js.
 'Neural Network','Bioluminescence','Electric Tentacles','Liquid Mercury','Dimensional Shift','Chromatic Rain','The Hunt','Collective Consciousness','Sleeping Gods','Alien Language'];
/** As a project without the block has it: the four looks of before, nothing moves or dims by itself, and no creature sits on a crown. */
const canopyShow0=()=>({effect:0,auto:false,set:'rave',bars:64,rate:1,mode:'steady',cast:'off',sway:0,drift:0,size:100,dark:70});
// The characters a palm can have: how late it answers, where in its effect it begins, how large its creature is and how often it blinks, in percent of the usual.
const canopyCharacters={curious:{delay:.25,phase:.2,scale:95,blink:140},dominant:{delay:0,phase:0,scale:120,blink:60},conductor:{delay:0,phase:.5,scale:105,blink:100},shy:{delay:.65,phase:.35,scale:80,blink:180},predator:{delay:.4,phase:.7,scale:110,blink:35}};
