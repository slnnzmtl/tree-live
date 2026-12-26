// Scene entrances, the strobe and the storm's strike points.
const FXKEY='treelive2.fx',entryModes=['fade','fill','grow','flash'];
const entryNotes={fade:'The new scene fades in over the old one.',fill:'The scene fills the tree from the ground to the tips.',grow:'Light runs from the base of the trunk to the branch tips.',flash:'The tree flashes white and cools down to the colours of the scene.'};
const fxChoices={entry:entryModes,rate:['0.5','1','2','4','8','bass'],color:['white','tint','scene'],layer:['t','o','b','to','tb','ob','tob']};
// What the strobe hits: t the tree's wood, o the circles (both crowns and the extra ones), b the background. Older saves had tree (with circles), back, all.
const fxUpgrade=o=>{try{o.layer={tree:'to',back:'b',all:'tob'}[o.layer]||o.layer}catch{}return o};
let fxs={entry:'fade',strobe:false,rate:'2',duty:25,dark:100,color:'white',layer:'to'};
let strobeHold=false,strobeLeft=0,strobeWait=0,strikes=new Array(16).fill(0),tipLen=[0,0,0,0,0,0];
const validFx=o=>{try{fxUpgrade(o);return Object.keys(fxChoices).every(k=>fxChoices[k].includes(o[k]))&&[o.duty,o.dark].every(Number.isFinite)&&o.duty>=5&&o.duty<=90&&o.dark>=0&&o.dark<=100}catch{return false}};
// The strobe never comes back switched on from a saved state.
function fxConfig(){return {...fxs,strobe:false}}
function fxStore(){try{localStorage.setItem(FXKEY,JSON.stringify(fxConfig()))}catch{}}
function applyFx(o){if(!validFx(o))return false;fxs={...fxs,...Object.fromEntries(Object.keys(fxConfig()).map(k=>[k,o[k]])),strobe:false};fxStore();fxShow();return true}
function fxShow(){
 $('fxEntry').value=fxs.entry;$('strobeRate').value=fxs.rate;$('strobeColor').value=fxs.color;for(const b of $('strobeTargets').children){const on=fxs.layer.includes(b.dataset.t);b.classList.toggle('active',on);b.setAttribute('aria-pressed',on)}
 $('strobeDuty').value=fxs.duty;$('strobeDutyO').textContent=fxs.duty+'%';$('strobeDark').value=fxs.dark;$('strobeDarkO').textContent=fxs.dark+'%';
 $('fxEntry').previousElementSibling.title=$('entryNote').textContent=entryNotes[fxs.entry]+(fxs.entry==='fade'?'':' Set its length with the slider below.');
 $('strobe').classList.toggle('active',fxs.strobe);$('strobe').setAttribute('aria-pressed',fxs.strobe);sw('strobeArm',fxs.strobe);
 syncChips()
}
for(const [id,key] of [['fxEntry','entry'],['strobeRate','rate'],['strobeColor','color']])$(id).onchange=()=>{fxs[key]=$(id).value;fxStore();fxShow()};
for(const [id,key] of [['strobeDuty','duty'],['strobeDark','dark']]){
 const s=$(id);s.oninput=()=>{fxs[key]=+s.value;fxShow()};s.onchange=()=>{fxStore();s.blur()};
 s.title='Double-click to reset';s.ondblclick=()=>{s.value=s.defaultValue;s.oninput();s.onchange()}
}
// Each target is switched on its own; the last one stays on.
for(const b of $('strobeTargets').children)b.onclick=()=>{const t=b.dataset.t,l=[...'tob'].filter(c=>c===t?!fxs.layer.includes(c):fxs.layer.includes(c)).join('');if(l){fxs.layer=l;fxStore();fxShow()}b.blur()};
for(const id of ['strobe','strobeArm'])$(id).onclick=()=>{fxs.strobe=!fxs.strobe;fxShow();$(id).blur()};
addEventListener('keyup',e=>{if(e.code==='KeyF')strobeHold=false});addEventListener('blur',()=>{strobeHold=false});
try{const o=JSON.parse(localStorage.getItem(FXKEY));if(o&&validFx(o))fxs={...fxs,...o,strobe:false}}catch{}
fxShow();
// Layer, flash, colour and the level between flashes, for this frame.
function strobeLive(dt){
 strobeLeft=Math.max(0,strobeLeft-dt);strobeWait=Math.max(0,strobeWait-dt);
 if(!(fxs.strobe||strobeHold)||white)return [0,0,0,1];
 let flash;
 if(fxs.rate==='bass'){
  // A bass hit that stands out fires one flash; its length follows the same slider, 30 to 250 ms.
  if(!strobeWait&&levels[0]>.4&&levels[0]-bassSlow>.15){strobeLeft=.03+.22*fxs.duty/100;strobeWait=strobeLeft+.08}
  flash=strobeLeft>0?1:0
 }else flash=(beat*+fxs.rate)%1<fxs.duty/100?1:0;
 return [(fxs.layer.includes('t')?1:0)+(fxs.layer.includes('b')?2:0)+(fxs.layer.includes('o')?4:0),flash,{scene:0,white:1,tint:2}[fxs.color],1-fxs.dark/100]
}
// Where the storm's bolts land: branch tips with sky above them, highest first and at least 200 px apart, then the tops of the first two circles.
function strikePoints(){
 try{
  const k=m.zoom*.9375,at=p=>[(p[0]-1024)*k+960+m.dx,(p[1]-640)*k+540+m.dy],tips=[];
  const ends=m.groups.filter(s=>!s.poly&&s.g<2&&m.on[s.g]!==false).map(s=>{const a=s.p[0],b=s.p[s.p.length-1];return at(a[2]<b[2]?a:b)});
  for(const p of ends.filter(p=>p[1]>170&&p[1]<1000&&p[0]>80&&p[0]<1840).sort((a,b)=>a[1]-b[1]))if(tips.length<6&&tips.every(q=>Math.abs(q[0]-p[0])>200))tips.push(p);
  const crowns=orbList.slice(0,orbs.count).filter(Boolean).slice(0,2).map(o=>[o[0],o[1]-o[3]*.6]);while(crowns.length<2)crowns.push([640+640*crowns.length,160]);
  while(tips.length<6)tips.push(tips.length<2?crowns[tips.length]:tips[tips.length-2]);
  strikes=[...tips,...crowns].flat();
  // Lightning scene: how far along the wood each tip is from the root, read from the map around the tip (half-resolution field, 1/32 px steps).
  const b=mapData&&mapData.buf;
  tipLen=tips.map(([X,Y])=>{let best=0;if(b)for(let dy=-10;dy<=10;dy++)for(let dx=-10;dx<=10;dx++){const x=Math.round(X/2)+dx,y=Math.round(Y/2)+dy;if(x<0||y<0||x>=960||y>=540)continue;const k=4*(2073600+x+y*1920);if(b[k+2]>0)best=Math.max(best,b[k]*256+b[k+1])}return best/16})
 }catch{}
}
// The wood and the circles can each be switched off, leaving the background (or the other one) on its own. Both fade over about a quarter of a second.
const PARTS='treelive2.parts';
let parts={tree:true,orbs:true},treeLevel=1,orbLevel=1;
const validParts=o=>{try{return typeof o.tree==='boolean'&&typeof o.orbs==='boolean'}catch{return false}};
function partsShow(){sw('treeOn',parts.tree);sw('orbsOn',parts.orbs);document.body.classList.toggle('treeOff',!parts.tree)}
function applyParts(o){if(!validParts(o))return false;parts={tree:o.tree,orbs:o.orbs};try{localStorage.setItem(PARTS,JSON.stringify(parts))}catch{}partsShow();return true}
for(const [id,k] of [['treeOn','tree'],['orbsOn','orbs']])$(id).onclick=()=>{applyParts({...parts,[k]:!parts[k]});$(id).blur()};
try{const o=JSON.parse(localStorage.getItem(PARTS));if(validParts(o))parts={tree:o.tree,orbs:o.orbs}}catch{}
treeLevel=+parts.tree;orbLevel=+parts.orbs;partsShow();
