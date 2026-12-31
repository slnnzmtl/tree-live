// Quick Mix as this computer wants it: any slider of Details can be pinned to it, in any order. A slider is moved, never copied, so there is one of each. The master brightness is always the first.
const MIX=['gain','backGain','speed','hue','fade','pulse'],mixBars=new Map(sliderBars.filter(b=>!['master','creMenuSize'].includes(b.s.id)&&!b.s.closest('#kitPanel')).map(b=>[b.s.id,b.s.closest('.sl')]));
// Where a slider goes when it is not pinned: its own place in Details, or, for those that start in Quick Mix, a block at the top of the tab they belong to.
const mixTab={gain:'treePane',speed:'treePane',hue:'treePane',fade:'treePane',backGain:'backPane',pulse:'soundPane'},mixHome={},mixBox=document.querySelector('.quick .look');
for(const pane of new Set(Object.values(mixTab))){const b=document.createElement('div');b.className='blk';b.hidden=true;$(pane).prepend(b);mixHome[pane]=b}
const mixTidy=l=>Array.isArray(l)?[...new Set(l)].filter(id=>mixBars.has(id)):MIX.slice();
let mix=MIX.slice();try{mix=mixTidy(JSON.parse(localStorage.getItem('treelive2.mix')))}catch{}
const mixParts=new Map([...mixBars].map(([id,el])=>{
 const s=$(id),name=el.querySelector('span'),keys=document.createElement('b'),place=mixTab[id]?null:document.createComment(id);keys.className='mixKeys';
 if(place)el.before(place);
 const key=(text,say,go)=>{const b=document.createElement('button');b.textContent=text;b.title=b.ariaLabel=say+' '+s.getAttribute('aria-label');b.onclick=e=>{e.preventDefault();go();
  // The keyboard keeps its place; after a click Return belongs to “Go”.
  if(!e.detail&&b.getClientRects().length&&!b.disabled)b.focus();else b.blur()};keys.append(b);return b};
 const step=d=>()=>{const l=mix.slice(),i=l.indexOf(id),j=i+d;if(i<0||j<0||j>=l.length)return;[l[i],l[j]]=[l[j],l[i]];setMix(l)};
 const up=key('↑','Move up:',step(-1)),down=key('↓','Move down:',step(1)),pin=key('','',()=>setMix(mix.includes(id)?mix.filter(x=>x!==id):[...mix,id]));
 el.append(keys);return [id,{el,place,name,short:name.textContent,full:s.getAttribute('aria-label'),up,down,pin}]
}));
function showMix(){
 for(const [id,p] of mixParts){
  const at=mix.indexOf(id),on=at>=0;
  if(!on){const box=p.place?null:mixHome[mixTab[id]];if(box?p.el.parentNode!==box:p.place.nextSibling!==p.el)box?box.append(p.el):p.place.after(p.el)}
  // Away from its tab a slider says which layer it belongs to.
  p.name.textContent=on?p.full:p.short;p.up.hidden=p.down.hidden=!on;p.up.disabled=at===0;p.down.disabled=at===mix.length-1;
  p.pin.textContent=on?'Unpin':'Pin';p.pin.title=p.pin.ariaLabel=(on?'Take out of Quick Mix: ':'Pin to Quick Mix: ')+p.full
 }
 // Only what is out of place is moved, so that a slider under the hand stays there.
 mix.forEach((id,i)=>{const el=mixParts.get(id).el,before=i?mixParts.get(mix[i-1]).el:$('masterBar').parentNode===mixBox?$('masterBar'):null;if(before?before.nextElementSibling!==el:mixBox.firstElementChild!==el)before?before.after(el):mixBox.prepend(el)});
 for(const b of Object.values(mixHome))b.hidden=!b.childElementCount;
 $('mixReset').disabled=mix.join()===MIX.join()
}
function setMix(l){mix=mixTidy(l);try{localStorage.setItem('treelive2.mix',JSON.stringify(mix))}catch{}showMix()}
function editMix(on){document.body.classList.toggle('mixing',on);$('mixEdit').textContent=on?'Done':'Edit';active('mixEdit',on);$('mixEdit').setAttribute('aria-pressed',on);$('mixReset').hidden=$('mixSay').hidden=!on}
$('mixEdit').onclick=()=>{editMix(!document.body.classList.contains('mixing'));$('mixEdit').blur()};
$('mixReset').onclick=()=>{setMix(MIX);$('mixReset').blur()};
editMix(false);showMix();

// The hand on a bar. A press sets the value under the pointer in the slider's own steps. With Shift the value moves a tenth as far as the pointer, in steps of 0.1. A click on the number opens it for typing.
let slide=null,typing=null;
// A slider of a background shows another value once the background has changed.
const elsewhere=(s,mode)=>backIds.includes(s.id)&&mode!==back.mode;
const tenth=v=>Math.round(v*10)/10;
function slideTo(s,v,fine){
 const lo=+s.min,step=+s.dataset.notch;v=Math.max(lo,Math.min(+s.max,tenth(fine?v:lo+Math.round((v-lo)/step)*step)));
 if(v===+s.value)return;s.value=v;s.dispatchEvent(new Event('input',{bubbles:true}))
}
const slideDone=s=>s.dispatchEvent(new Event('change',{bubbles:true}));
// Only a number that was changed is set: the show may have moved the value while the field was open.
function typeIn(s){
 if(typing)typing.end(true);
 const f=document.createElement('input'),out=$(s.id+'O');f.type='number';f.className='typed';f.step='any';f.value=s.value;f.setAttribute('aria-label',s.getAttribute('aria-label')+', '+s.min+' to '+s.max);
 const end=keep=>{if(typing?.f!==f)return;const away=typing.gone();typing=null;const v=f.value;f.remove();out.style.visibility='';if(keep&&v!==''&&v!==first&&!away){slideTo(s,+v,true);slideDone(s)}};
 const first=f.value,mode=back.mode,gone=()=>elsewhere(s,mode);typing={f,end,gone};out.style.visibility='hidden';out.after(f);
 f.onkeydown=e=>{if(e.key==='Enter'||e.key==='Escape'){e.preventDefault();e.stopPropagation();end(e.key==='Enter')}};
 f.onblur=()=>end(true);f.ondblclick=e=>{e.stopPropagation();end(false);s.ondblclick?.(e)};f.focus();f.select()
}
for(const {s} of sliderBars){
 // notch: the slider's own step. A value between two of them has to stay in it, also when a file brings it.
 s.dataset.notch??=s.step||1;s.step=.1;
 const range=s.max-s.min,under=x=>{const r=s.getBoundingClientRect();return +s.min+(x-r.left-1)/(r.width-2)*range};
 s.onmousedown=e=>{if(!e.button&&!e.ctrlKey)e.preventDefault()};
 s.onpointerdown=e=>{
  if(e.button||e.ctrlKey||slide)return;
  s.focus({preventScroll:true});try{s.setPointerCapture(e.pointerId)}catch{}
  const o=$(s.id+'O').getBoundingClientRect(),number=o.width>0&&e.clientX>=o.left-4;
  slide={s,id:e.pointerId,was:s.value,x:e.clientX,v:+s.value,fine:e.shiftKey,number,under,mode:back.mode};
  if(!number&&!e.shiftKey){slide.v=under(e.clientX);slideTo(s,slide.v)}
 };
 s.addEventListener('keydown',e=>{
  const d={ArrowUp:1,ArrowDown:-1}[e.key];if(!d||e.metaKey||e.ctrlKey||e.altKey)return;
  e.preventDefault();const was=s.value;slideTo(s,+was+d*(e.shiftKey?.1:+s.dataset.notch),e.shiftKey);if(s.value!==was)slideDone(s)
 })
}
// Heard on the window, as with the strobe: a layout can take the bar from under the hand, and its release would be lost. Then the drag ends with the value it had.
addEventListener('pointermove',e=>{
 const d=slide;if(d?.id!==e.pointerId)return;
 const {s}=d,w=s.getBoundingClientRect().width,range=s.max-s.min;if(!w||!e.buttons||elsewhere(s,d.mode))return slideEnd();
 if(d.number){if(Math.abs(e.clientX-d.x)<4)return;d.number=false;if(!e.shiftKey){d.x=e.clientX;d.v=d.under(d.x)}}
 if(d.fine!==e.shiftKey){d.x=e.clientX;d.v=+s.value;d.fine=e.shiftKey}
 slideTo(s,d.v+(e.clientX-d.x)/(w-2)*range*(d.fine?.1:1),d.fine)
},true);
function slideEnd(type){
 const d=slide;if(!d)return;slide=null;
 if(d.s.value!==d.was)slideDone(d.s);else d.s.blur();
 if(d.number&&type==='pointerup')typeIn(d.s)
}
for(const k of ['pointerup','pointercancel','lostpointercapture'])addEventListener(k,e=>{if(slide?.id===e.pointerId)slideEnd(k)},true);
