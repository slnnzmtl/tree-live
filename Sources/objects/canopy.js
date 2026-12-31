// The bar of the canopy show, in Live, under that of the palm show, and its keys. The show itself is score.js; what is set here is saved with the project, but for a solo, the focus and what is held.
const CANOPY_ZONES=['Left','Centre','Right'],canopyUp=()=>palmsUp()&&!holding();let canopyAs='';
/** By hand: the effect stays until Auto is pressed again. */
function canopyEffect(n){canopy.effect=n;canopy.auto=false;canopyPick(canopyNow,n);canopyShow()}
function canopyAuto(){
 canopy.auto=!canopy.auto;const l=canopySets[canopy.set];if(canopy.auto&&!l.includes(canopyNow.fx.target))canopyPick(canopyNow,l[0]);
 if(!canopy.auto)canopy.effect=canopyNow.fx.target;canopyNow.fx.age=0;canopyShow()
}
function canopyZone(z){if(canopyUp()){canopySolo(canopyNow,z);canopyShow()}}
function canopyMeet(at){if(canopyUp()){if(canopyNow.focus&&!at)canopyNow.focus=null;else canopyFocus(canopyNow,at);canopyShow()}}
/** The creatures of the crowns and the one that goes over all of them take turns. */
function canopyCast(v){canopy.cast=v;if(v!=='off'&&cre.on)creSet({on:false});canopyShow()}
/** The keys of Live. True when it was one of them. */
function canopyKey(e){
 if(e.shiftKey||!canopyUp()||bankEdit||document.body.classList.contains('mixing')||e.target?.isContentEditable||document.querySelector('dialog[open]'))return false;const z=['KeyZ','KeyX','KeyV'].indexOf(e.code);
 if(z>=0)canopyZone(z);else if(e.code==='KeyO')canopyMeet();else if(e.code==='KeyW')canopyCast(canopy.cast==='off'?'all':'off');else return false;
 e.preventDefault();return true
}
function canopyShow(){
 const on=!!air.table&&palmOn,N=canopyNow,key=JSON.stringify([on,canopy,N.fx.target,N.solo,!!N.focus,N.hold,holding(),on&&boundOf(mapData)?.faults.map(f=>f.id)]);if(key===canopyAs)return;canopyAs=key;$('canopyBar').hidden=!on;if(!on)return;
 const lost=boundFaults(mapData,air.table.palms);$('cnFault').hidden=!lost.length;$('cnFault').textContent='⚠ '+lost.length;$('cnFault').title=lost.map(f=>f.text).join('\n');
 $('cnEffect').value=N.fx.target;for(const [id,k] of [['cnSet','set'],['cnBars','bars'],['cnRate','rate'],['cnCast','cast']])$(id).value=canopy[k];
 sw('cnAuto',canopy.auto);$('cnBars').disabled=$('cnSet').disabled=!canopy.auto;$('cnRate').disabled=!N.fx.target;
 for(const m of canopyModes){active('cnM-'+m,canopy.mode===m);$('cnM-'+m).setAttribute('aria-pressed',canopy.mode===m)}
 CANOPY_ZONES.forEach((_,z)=>{active('cnZ-'+z,N.solo===z);$('cnZ-'+z).setAttribute('aria-pressed',N.solo===z);$('cnZ-'+z).disabled=holding()});
 active('cnFocus',!!N.focus);$('cnFocus').setAttribute('aria-pressed',!!N.focus);$('cnFocus').disabled=holding();
 for(const k of ['light','colour','cast'])sw('cnH-'+k,N.hold[k]);
 for(const k of ['sway','drift','size','dark']){if(document.activeElement!==$('cn-'+k))$('cn-'+k).value=canopy[k];$('cn-'+k+'O').textContent=canopy[k]+'%'}
}
$('cnEffect').replaceChildren(...[['','0'],['Along the leaves','1 2 3 4 5 6'],['Over the stage','7 8 9 10 11 12 13 14 15'],['Crowns take roles','16 17 18 19 20 21 22 23']].flatMap(([name,l])=>{const o=l.split(' ').map(n=>new Option(canopyEffects[n],n));if(!name)return o;const g=document.createElement('optgroup');g.label=name;g.append(...o);return [g]}));
$('cnEffect').onchange=e=>{canopyEffect(+e.target.value);e.target.blur()};
$('cnAuto').onclick=()=>{$('cnAuto').blur();canopyAuto()};
$('cnSet').onchange=e=>{canopy.set=e.target.value;const l=canopySets[canopy.set];if(canopy.auto&&!l.includes(canopyNow.fx.target))canopyPick(canopyNow,l[0]);e.target.blur();canopyShow()};
for(const [id,k] of [['cnBars','bars'],['cnRate','rate']])$(id).onchange=e=>{canopy[k]=+e.target.value;e.target.blur();canopyShow()};
$('cnCast').onchange=e=>{e.target.blur();canopyCast(e.target.value)};
for(const m of canopyModes)$('cnM-'+m).onclick=()=>{$('cnM-'+m).blur();canopy.mode=m;canopyShow()};
CANOPY_ZONES.forEach((_,z)=>{$('cnZ-'+z).onclick=()=>{$('cnZ-'+z).blur();canopyZone(z)}});
$('cnFocus').onclick=()=>{$('cnFocus').blur();canopyMeet()};
for(const k of ['light','colour','cast'])$('cnH-'+k).onclick=()=>{$('cnH-'+k).blur();canopyNow.hold[k]=!canopyNow.hold[k];canopyShow()};
for(const k of ['sway','drift','size','dark']){const s=$('cn-'+k);s.oninput=()=>{canopy[k]=+s.value;canopyShow()};s.onchange=()=>s.blur();s.title+='. Double-click to reset';s.ondblclick=()=>{canopy[k]=+s.dataset.def;s.value=canopy[k];canopyShow()}}
