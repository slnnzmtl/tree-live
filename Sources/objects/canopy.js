// The performance panel of the palm kit: zones, focus, cast, hold and the sliders, with their keys. The console around it is kit/palm-kit.js. The show itself is score.js; what is set here is saved with the project, but for a solo, the focus and what is held.
const CANOPY_ZONES=['Left','Centre','Right'],canopyUp=()=>palmsUp()&&!holding();let canopyAs='';
function canopyZone(z){if(canopyUp()){canopySolo(canopyNow,z);canopyShow()}}
function canopyMeet(at){if(canopyUp()){if(canopyNow.focus&&!at)canopyNow.focus=null;else canopyFocus(canopyNow,at);canopyShow()}}
/** The creatures of the crowns and the one that goes over all of them take turns. */
function canopyCast(v){canopy.cast=v;if(kitFile)kitFile.cast=v;if(v!=='off'&&cre.on)creSet({on:false});canopyShow()}
/** The keys of Live. True when it was one of them. */
function canopyKey(e){
 if(e.shiftKey||!canopyUp()||bankEdit||document.body.classList.contains('mixing')||e.target?.isContentEditable||document.querySelector('dialog[open]'))return false;const z=['KeyZ','KeyX','KeyV'].indexOf(e.code);
 if(z>=0)canopyZone(z);else if(e.code==='KeyO')canopyMeet();else if(e.code==='KeyW')canopyCast(canopy.cast==='off'?'all':'off');else return false;
 e.preventDefault();return true
}
function canopyShow(){
 const on=palmsUp(),N=canopyNow,lost=on&&mapData?.grove?boundFaults(mapData,air.table.palms):[],key=JSON.stringify([on,canopy,palmPower,N.fx.target,N.solo,!!N.focus,N.hold,holding(),lost.length]);if(key===canopyAs)return;canopyAs=key;if(!on)return;
 $('kitFault').hidden=!lost.length;$('kitFault').textContent='⚠ '+lost.length;$('kitFault').title=lost.map(f=>f.text).join('\n');
 for(const m of canopyModes){active('cnM-'+m,canopy.mode===m);$('cnM-'+m).setAttribute('aria-pressed',canopy.mode===m)}
 for(const c of canopyCasts){active('cnC-'+c,canopy.cast===c);$('cnC-'+c).setAttribute('aria-pressed',canopy.cast===c)}
 active('cnFocus',!!N.focus);$('cnFocus').setAttribute('aria-pressed',!!N.focus);$('cnFocus').disabled=holding();
 for(const k of ['light','colour','cast']){active('cnH-'+k,N.hold[k]);$('cnH-'+k).setAttribute('aria-pressed',N.hold[k])}
 for(const [k,v,word] of [['cn-sway',canopy.sway,canopy.sway+'%'],['cn-drift',canopy.drift,canopy.drift+'%'],['cn-size',canopy.size,canopy.size+'%'],['cn-dark',canopy.dark,canopy.dark+'%'],['cnRate',canopy.rate,{.5:'½×',1:'1×',1.5:'1½×'}[canopy.rate]],['palmPow',palmPower,Math.round(palmPower)+'%']]){if(document.activeElement!==$(k))$(k).value=v;$(k+'O').textContent=word}
 $('cnRate').disabled=!N.fx.target;fillBars()
}
for(const c of canopyCasts)$('cnC-'+c).onclick=()=>{$('cnC-'+c).blur();canopyCast(c)};
for(const m of canopyModes)$('cnM-'+m).onclick=()=>{$('cnM-'+m).blur();canopy.mode=m;canopyShow()};
$('cnFocus').onclick=()=>{$('cnFocus').blur();canopyMeet()};
for(const k of ['light','colour','cast'])$('cnH-'+k).onclick=()=>{$('cnH-'+k).blur();canopyNow.hold[k]=!canopyNow.hold[k];canopyShow()};
for(const [id,set] of [...['sway','drift','size','dark'].map(k=>['cn-'+k,v=>canopy[k]=v]),['cnRate',v=>canopy.rate=v],['palmPow',v=>palmPower=v]]){const s=$(id);s.oninput=()=>{set(+s.value);canopyShow()};s.onchange=()=>s.blur();s.title=s.closest('.sl').title+'. Double-click to reset';s.ondblclick=()=>{s.value=s.dataset.def;s.oninput()}}
