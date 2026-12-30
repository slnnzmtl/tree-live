// Four layouts of Live on the same parts: Setup, called “standard” here and in what is saved, with everything at hand; Performance, with larger pads, the next look beside the picture and one line for each layer; Preview, with the picture over one strip of controls; Simple, with the creature, its auto show and the backgrounds and nothing else. They need a window over 1000 px wide: a narrower one is always Setup. The canvas of the output never moves in the page.
const LAYOUTS=['standard','performance','preview','simple'],layoutRoom=matchMedia('(min-width:1001px)');
let layoutKept='standard';
try{const k=localStorage.getItem('treelive2.layout');if(LAYOUTS.includes(k))layoutKept=k}catch{}
const palmPage=()=>document.body.classList.contains('palm');
const layoutNow=()=>layoutRoom.matches&&!palmPage()&&!editing&&!sequencing?layoutKept:'standard';
function showLayout(){
 const now=layoutNow(),simple=now==='simple',plain=now==='standard'||simple,hits=document.querySelector('.hits'),row=document.querySelector('.stageRow'),decks=row.querySelector('.decks'),mix=document.querySelector('.quick .look');
 // Only what is somewhere else is moved, so that nothing loses the focus for no reason.
 const put=(el,box,before)=>{if(el.parentNode!==box||el.nextElementSibling!==before)box.insertBefore(el,before)};
 if(plain)put(hits,$('mixer'),document.querySelector('.quick'));else put(hits,row,null);
 if(plain)put($('nextLook'),document.querySelector('.monitor'),$('darkCard'));else put($('nextLook'),row,decks);
 put($('creAutoBox'),simple?row:$('creBody'),null);
 if(palmPage())put($('masterBar'),$('palmLive'),$('palmLive').firstElementChild===$('masterBar')?$('masterBar').nextElementSibling:$('palmLive').firstElementChild);else if(now==='preview')put($('masterBar'),hits,$('hit'));else if(simple)put($('masterBar'),$('creAutoBox'),$('creAutoBox').firstElementChild===$('masterBar')?$('masterBar').nextElementSibling:$('creAutoBox').firstElementChild);else put($('masterBar'),mix,[...mix.children].find(e=>e!==$('masterBar'))??null);
 // Messages have a place of their own under the picture. Map has its line, and a narrow window, where the picture can be out of sight, its corner.
 if(layoutRoom.matches&&!editing&&!sequencing)put($('msg'),$('monBar'),null);else put($('msg'),document.querySelector('article'),null);
 for(const k of LAYOUTS){document.body.classList.toggle('lay-'+k,k===now);const b=$('lay-'+k);active(b.id,k===now);b.setAttribute('aria-pressed',k===now)}
 // Without the pads nothing would say that the number keys fill a bank.
 if(bankEdit&&(now==='preview'||simple||editing||sequencing))pickBank(bankAt);
 lookShown='';if(uniforms)showLook()
}
function setLayout(k){if(!layoutRoom.matches)return;slideEnd();creDrop();creMenu(false);layoutKept=k;try{localStorage.setItem('treelive2.layout',k)}catch{}showLayout()}
const nextLayout=()=>setLayout(LAYOUTS[(LAYOUTS.indexOf(layoutKept)+1)%LAYOUTS.length]);
for(const k of LAYOUTS)$('lay-'+k).onclick=()=>{$('lay-'+k).blur();if(k===layoutKept&&$('monBar').classList.contains('lean'))nextLayout();else setLayout(k)};
layoutRoom.addEventListener('change',()=>{creDrop();creMenu(false);showLayout()});
showLayout();
