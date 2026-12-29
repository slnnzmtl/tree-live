// Three layouts of Live on the same parts: Standard; Performance, with a larger picture and Impulse beside it; Preview, with little but the picture. They need a window over 1180 px wide: a narrower one is always Standard. The canvas of the output never moves in the page.
const LAYOUTS=['standard','performance','preview'],layoutRoom=matchMedia('(min-width:1181px)');
let layoutKept='standard',detailsOpen=false;
try{const k=localStorage.getItem('treelive2.layout');if(LAYOUTS.includes(k))layoutKept=k}catch{}
const layoutNow=()=>layoutRoom.matches&&!editing&&!sequencing?layoutKept:'standard';
function showLayout(){
 const now=layoutNow(),plain=now==='standard',hits=document.querySelector('.hits'),grounds=$('backLayer'),row=document.querySelector('.stageRow');
 // Only what is somewhere else is moved, so that nothing loses the focus for no reason.
 const put=(el,box,before)=>{if(el.parentNode!==box||el.nextElementSibling!==before)box.insertBefore(el,before)};
 if(plain)put(hits,$('mixer'),document.querySelector('.quick'));else put(hits,row,row.querySelector('.decks'));
 if(now==='performance')put(grounds,$('mixer'),$('details'));else put(grounds,$('treeLayer').parentNode,$('keysCard'));
 if(now==='preview')put($('nextLook'),hits,$('hit'));else put($('nextLook'),document.querySelector('.monitor'),$('darkCard'));
 if(now==='preview')put($('masterBar'),hits,$('nextLook'));else{const mix=document.querySelector('.quick .look');put($('masterBar'),mix,[...mix.children].find(e=>e!==$('masterBar')))}
 if(now!=='performance')detailsOpen=false;
 for(const k of LAYOUTS){document.body.classList.toggle('lay-'+k,k===now);const b=$('lay-'+k);active(b.id,k===now);b.setAttribute('aria-pressed',k===now)}
 document.body.classList.toggle('detOpen',detailsOpen);lookShown='';if(uniforms)showLook()
}
function setLayout(k){if(!layoutRoom.matches)return;layoutKept=k;try{localStorage.setItem('treelive2.layout',k)}catch{}showLayout()}
const nextLayout=()=>setLayout(LAYOUTS[(LAYOUTS.indexOf(layoutKept)+1)%3]);
for(const k of LAYOUTS)$('lay-'+k).onclick=()=>{$('lay-'+k).blur();setLayout(k)};
layoutRoom.addEventListener('change',showLayout);
// In Performance the tabs of Details open over the column.
function openDetails(on){detailsOpen=on&&layoutNow()==='performance';document.body.classList.toggle('detOpen',detailsOpen)}
heads.forEach(b=>b.addEventListener('click',()=>openDetails(true)));
$('detClose').onclick=()=>{$('detClose').blur();openDetails(false)};
addEventListener('keydown',e=>{if(e.code==='Escape'&&detailsOpen&&!document.querySelector('dialog[open]')){document.activeElement?.blur();openDetails(false)}});
showLayout();
