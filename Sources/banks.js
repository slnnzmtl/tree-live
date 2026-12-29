// Banks: named sets of scenes, kept in the project. Choosing one leaves only its pads; the queue, the keys and what plays do not change. While one is edited, a click on a pad puts the scene in or takes it out, and nothing is launched.
let bankAt=-1,bankEdit=false,bankSure=0;
const banksNow=()=>proj.show.banks||[];
function setBanks(l){const {banks,...show}=proj.show;proj={...proj,show:l.length?{...show,banks:l}:show};showBanks()}
function pickBank(i,edit=false){bankAt=banksNow()[i]?i:-1;bankEdit=edit&&bankAt>=0;bankSure=0;showBanks()}
const changeBank=o=>setBanks(banksNow().map((b,i)=>i===bankAt?{...b,...o}:b));
function bankFlip(i){const {scenes:l}=banksNow()[bankAt];changeBank({scenes:l.includes(i)?l.filter(x=>x!==i):[...l,i].sort((a,b)=>a-b)})}
function showBanks(){
 const l=banksNow();if(!l[bankAt]){bankAt=-1;bankEdit=false}
 const b=l[bankAt],only=b&&!bankEdit?b.scenes:null;
 $('bankPick').replaceChildren(...[{name:'All',scenes:names},...l].map((x,i)=>{
  const k=document.createElement('button'),on=i-1===bankAt;k.textContent=x.name+' ';k.title=x.name;const n=document.createElement('small');n.textContent=x.scenes.length;k.append(n);
  k.classList.toggle('active',on);k.setAttribute('aria-pressed',on);k.onclick=()=>pickBank(i-1,bankEdit);return k
 }));
 $('bankPick').querySelector('.active').scrollIntoView({block:'nearest',inline:'nearest'});
 document.body.classList.toggle('banking',bankEdit);
 $('bankNew').disabled=l.length>=BANKS_MAX;$('bankEdit').hidden=!b;$('bankEdit').textContent=bankEdit?'Done':'Edit';active('bankEdit',bankEdit);$('bankEdit').setAttribute('aria-pressed',bankEdit);
 $('bankTools').hidden=!bankEdit;$('bankDel').textContent=bankSure?'Really remove':'Remove';
 if(b&&document.activeElement!==$('bankName'))$('bankName').value=b.name;
 // As few columns as three rows need: the pads of a bank are larger and the console does not move.
 $('bank').classList.toggle('some',!!only);$('bank').style.setProperty('--cols',!only?8:only.length<=12?4:only.length<=18?6:8);
 $('bankNone').hidden=!only||only.length>0;
 buttons.forEach((p,i)=>{const has=!!b?.scenes.includes(i);p.hidden=!!only&&!has;p.classList.toggle('inBank',bankEdit&&has);p.classList.toggle('noBank',bankEdit&&!has);p.setAttribute('aria-pressed',bankEdit?has:i===scene);p.title=names[i]+(bankEdit?has?': take out of '+b.name:': put in '+b.name:'')})
}
$('bankNew').onclick=()=>{
 const l=banksNow();if(l.length>=BANKS_MAX)return;let n=l.length+1;while(l.some(b=>b.name==='Bank '+n))n++;
 bankAt=l.length;bankEdit=true;bankSure=0;setBanks([...l,{name:'Bank '+n,scenes:[]}]);$('bankName').focus();$('bankName').select()
};
$('bankEdit').onclick=()=>{$('bankEdit').blur();pickBank(bankAt,!bankEdit)};
$('bankName').oninput=()=>{const name=$('bankName').value.trim();if(name)changeBank({name})};
$('bankName').onblur=()=>showBanks();
$('bankName').onkeydown=e=>{if(e.key==='Enter'||e.key==='Escape'){e.preventDefault();e.stopPropagation();$('bankName').blur()}};
$('bankDel').onclick=()=>{
 $('bankDel').blur();if(!bankSure){bankSure=1;showBanks();return}
 const i=bankAt;pickBank(-1);setBanks(banksNow().filter((_,j)=>j!==i))
};
