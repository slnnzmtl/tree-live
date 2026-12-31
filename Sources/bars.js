// The sliders of the right column are bars: the whole bar takes the pointer, with the name and the value inside, filled from zero to the value. Where Motion moves a value, dots mark how far it goes and a white dot where it is now.
const sliderBars=[...document.querySelectorAll('#mixer .sl,.hits .sl,#creMenu .sl,#kitPanel .sl')].map(el=>{
 const s=el.querySelector('input'),fill=document.createElement('i');fill.className='fill';el.prepend(fill);
 // A small tick marks the value a double-click brings back, and a line the zero of a slider with two sides.
 const def=document.createElement('i');def.className='def';fill.after(def);if(s.min<0){const mid=document.createElement('i');mid.className='mid';mid.style.left=-s.min/(s.max-s.min)*100+'%';fill.after(mid)}
 // The control lies over its label, so it says what the label would.
 if(el.title)s.title=el.title+'. '+s.title;
 return {s,fill,def,at:null,was:null}
});
const percent=(s,v)=>Math.max(0,Math.min(100,(v-s.min)/(s.max-s.min)*100));
function fillBars(){
 if(typing?.gone())typing.end(false);
 if(slide&&elsewhere(slide.s,slide.mode))slideEnd();
 for(const b of sliderBars){
  const d=b.s.dataset.def??b.s.defaultValue;if(d!==b.was){b.was=d;b.def.style.left=percent(b.s,+d)+'%'}
  const v=b.s.value;if(v===b.at)continue;b.at=v;
  const p=percent(b.s,+v),z=percent(b.s,0);b.fill.style.left=Math.min(p,z)+'%';b.fill.style.width=Math.abs(p-z)+'%'
 }
}
document.addEventListener('input',fillBars);
// How far a shape swings speed, brightness and hue at full depth: the lowest and the highest of each over many cycles, because “Drift” and “Glitch” are not the same in every one.
const swings={};
function swing(mode){
 if(!swings[mode]){
  const lo=[1e9,1e9,1e9],hi=[-1e9,-1e9,-1e9];
  for(let i=0;i<16384;i++){const p=i/256;pattern(mode,p%1,p).forEach((v,k)=>{if(v<lo[k])lo[k]=v;if(v>hi[k])hi[k]=v})}
  swings[mode]=[lo,hi]
 }
 return swings[mode]
}
const treeMotion=()=>({on:tMod,depth:num('depth')/100,mode:vals.motion,lean:leanTree,now:[rate,modGain,modTurn]});
const backMotionNow=()=>({on:back.auto.mod,depth:back.auto.depth/100,mode:back.auto.motion,lean:leanBack,now:[backPace,backModGain,backModTurn]});
// The six values Motion moves, with their place in what a shape gives. Speed and brightness are multiplied, hue is added to.
const moved=[['speed',0,treeMotion],['gain',1,treeMotion],['hue',2,treeMotion],['backSpeed',0,backMotionNow],['backGain',1,backMotionNow],['backHue',2,backMotionNow]].map(([id,k,of])=>{
 const s=$(id),el=s.closest('.sl'),add=c=>{const e=document.createElement('i');e.className=c;e.hidden=true;s.before(e);return e};
 return {id,k,of,s,bands:[add('band'),add('band')],dot:add('nowDot'),tag:$(id+'Tag'),at:''}
});
const movedBy=(w,x)=>w.k===2?+w.s.value+x:w.s.value*x;
function motionSpan(id){
 const w=moved.find(w=>w.id===id),{depth,mode,lean}=w.of();
 return swing(mode).map(v=>movedBy(w,lean(v,depth)[w.k]))
}
// What Motion alone makes of the value at this moment. Sound is left out: it would shake the dot, and on brightness it only comes in with the picture.
const motionNow=id=>{const w=moved.find(w=>w.id===id);return movedBy(w,w.of().now[w.k])};
// Hue runs round: past the end of the bar it goes on from the other end.
const wrapHue=v=>((v+180)%360+360)%360-180;
function showBands(){
 for(const w of moved){
  const {on}=w.of();w.tag.hidden=!on;
  let parts=[];
  if(on){
   const [lo,hi]=motionSpan(w.id);
   if(w.k!==2)parts=[[lo,hi]];else if(hi-lo>=360)parts=[[-180,180]];
   else{const a=wrapHue(lo),b=a+hi-lo;parts=b>180?[[a,180],[-180,b-360]]:[[a,b]]}
  }
  w.bands.forEach((e,i)=>{e.hidden=!parts[i];if(parts[i]){const [a,b]=parts[i].map(v=>percent(w.s,v));e.style.left=a+'%';e.style.width=(b-a)+'%'}})
 }
}
function showNowDots(){
 for(const w of moved){
  const v=w.of().on?motionNow(w.id):null,at=v===null?'':percent(w.s,w.k===2?wrapHue(v):v).toFixed(1);if(at===w.at)continue;w.at=at;
  w.dot.hidden=!at;if(at)w.dot.style.left='clamp(5px,'+at+'%,calc(100% - 5px))'
 }
}
