// Tree automation: two lanes that work separately, «Смена сцен» (tSeq) and «Движение» (tMod). A program fills both; sound reaction is its own switch.
// name, motion, cycle, depth, change every, fade, impulse every, queue (1-based), description, order
const programs=[
 ['Deep Roots','breath',64,65,128,6,0,[1,9,2,5],'Длинный вдох и медленное затухание. Для начала сета.'],
 ['Serpent','tide',16,85,64,4,16,[4,13,11,3],'Две волны скорости и цвета. Kundalini → Serpent → Tentacles → Infection.'],
 ['Rewind','reverse',16,96,32,2,0,[2,4,8,11],'Движение отступает и снова идёт вперёд.'],
 ['Acid Grid','acid',16,90,32,1,8,[7,22,21,19],'Линия 303 из 16 шагов. Кислотные сцены, каждая смена — на самый далёкий цвет.','contrast'],
 ['Pressure','build',32,88,32,1,32,[3,10,7,12],'Разгон к концу фразы и импульс на первой доле.'],
 ['Black Ritual','drift',64,82,128,8,0,[6,5,9,1,2],'Независимые медленные волны цвета и скорости.'],
 ['Bass Host','pump',4,84,64,3,0,[3,12,4,11],'Насос: дерево проседает на каждую долю и возвращается. Infection → The Hive → Kundalini → Tentacles.'],
 ['Peak Time','ratchet',16,80,16,.5,16,[10,7,8,3,6],'Трещотка: повторы учащаются к смене сцены. Сцены вразброс.','random'],
 ['Afterhours','breath',128,90,256,8,0,[9,1,5,2],'Долгое затухание и возврат по той же очереди.','bounce'],
 ['Acid Bath','acid',16,95,16,1,8,[7,19,21,20,13],'Линия 303 на полной глубине, каждая смена — прыжок на противоположный цвет.','contrast'],
 ['Toxic Bloom','spiral',32,90,64,4,0,[17,19,13,14],'Зелёная гамма раскручивается по спирали, смена идёт соседними тонами.','hue'],
 ['UV Riot','gate',4,100,16,.5,4,[21,22,3,5,16],'Жёсткий гейт на каждую долю, ультрафиолет и пурпур вразброс. Мигает: осторожно с чувствительными зрителями.','random'],
 ['Venom','ratchet',16,88,32,1,16,[13,11,20,4],'Трещотка с возвратом к Serpent после каждой сцены.','anchor'],
 ['Meltdown','drop',8,92,16,.5,8,[10,23,6,15,2],'Удар на первую долю и затухание. Вся горячая гамма по очереди.'],
 ['Heartbeat','heart',4,80,64,2,0,[2,6,10,11],'Двойной удар на каждый такт, красные сцены туда и обратно.','bounce'],
 ['Glitch Garden','glitch',16,85,16,.5,0,[22,24,18,8,21],'Случайные уровни с удержанием, холодные сцены вразброс.','random'],
 ['Third Eye','triplet',16,78,32,2,0,[2,4,16,20],'Триольная волна поперёк прямой бочки, смена через одну.','skip'],
 ['Rubber','bounce',8,86,32,1,8,[14,7,12,19],'Затухающий отскок от импульса, контрастные пары сцен.','contrast']
];
const motionNames=['breath','tide','reverse','step','build','drift','pump','drop','gate','heart','bounce','ratchet','acid','glitch','spiral','triplet'];
// The ten shapes added to the first six. Each gives one level from 0 to 1; x is the place in the cycle, c the number of the cycle («Глитч» draws a new line every cycle).
const frac=v=>v-Math.floor(v),noise=i=>frac(Math.sin(i*127.1+3.7)*43758.5453);
const acidLine=[.15,.9,.15,.5,1,.2,.7,.3,.15,1,.5,.15,.8,.2,1,.6],acidSlide=[0,0,1,0,0,1,0,0,0,0,1,0,0,1,0,0];
const shapes={
 pump:x=>1-Math.exp(-5*frac(x*4)),
 drop:x=>Math.exp(-4.5*x),
 gate:x=>+(frac(x*4)<.5),
 heart:x=>Math.min(1,Math.exp(-(((x-.12)/.045)**2))+.72*Math.exp(-(((x-.3)/.045)**2))),
 bounce:x=>Math.abs(Math.sin(5*Math.PI*x))*(1-.85*x),
 ratchet:x=>1-frac(frac(x*4)*2**Math.min(3,Math.floor(x*4))),
 acid:x=>{const i=Math.floor(x*16)%16,a=acidLine[i];return acidSlide[i]?a+(acidLine[(i+1)%16]-a)*frac(x*16):a},
 glitch:(x,c)=>noise(c*16+Math.floor(x*16)%16),
 spiral:x=>.5+.5*Math.sin(Math.PI*2*(1.5*x+3*x*x))*(.3+.7*x),
 triplet:x=>Math.abs(Math.sin(3*Math.PI*x))**.7
};
// What a level does to the picture: speed at 0 and how much it gains by 1, the same for brightness, then the hue swing in degrees and where it starts.
const shapeMix={pump:[.2,1.5,.45,.65,30,-15],drop:[.25,1.9,.5,.7,80,-20],gate:[.1,1.7,.25,.9,40,-20],heart:[.5,1.5,.6,.6,35,0],bounce:[.3,1.7,.55,.6,60,-20],ratchet:[.3,1.6,.55,.6,50,-25],acid:[.15,1.7,.55,.6,120,-60],glitch:[.1,1.8,.5,.65,140,-70],spiral:[.2,1.6,.7,.45,120,-60],triplet:[.35,1.4,.6,.55,45,-20]};
// «Контраст» and «По кругу цвета» go by the colour of the pad: its hue in degrees, and how far apart two hues are.
const hueOf=hex=>{const [r,g,b]=[0,2,4].map(i=>parseInt(hex.slice(i,i+2),16)),mx=Math.max(r,g,b),d=mx-Math.min(r,g,b);return d?((mx===r?(g-b)/d:mx===g?(b-r)/d+2:(r-g)/d+4)*60+360)%360:0};
const hueGap=(a,b)=>{const d=Math.abs(a-b)%360;return d>180?360-d:d};
const treeHues=palette.map(hueOf),smartOrders=['contrast','hue','anchor','skip'];
// The four orders added to the first four, for a queue q of two or more. st keeps what «Контраст» has not shown yet in this round (left) and what it showed before the current one (was), and the place «Якорь» went to last (at); a peek (commit false) leaves st alone.
function orderPick(order,q,cur,hues,st,commit){
 const i=q.indexOf(cur),n=q.length;
 if(order==='skip')return i<0?q[0]:i+2<n?q[i+2]:q[i%2?0:1];
 if(order==='hue'){const s=q.slice().sort((a,b)=>hues[a]-hues[b]||a-b);return s[(s.indexOf(cur)+1)%n]}
 if(order==='anchor'){
  if(i<0)return q[0];
  if(i>0){if(commit)st.at=i;return q[0]}
  return q[st.at%(n-1)+1]
 }
 let left=st.left.filter(x=>x!==cur&&q.includes(x));if(!left.length)left=q.filter(x=>x!==cur);
 // A new round does not open with the scene that was on just before this one, when there is another to go to.
 const pool=left.length>1?left.filter(x=>x!==st.was):left,pick=pool.reduce((m,x)=>hueGap(hues[x],hues[cur])>hueGap(hues[m],hues[cur])?x:m);
 if(commit){st.left=left.filter(x=>x!==pick);st.was=cur}
 return pick
}
const allScenes=names.map((_,i)=>i);
// What «Без программы» goes back to: the queue and settings chosen by hand. Out of the box, every scene in order.
const manual0=()=>({route:allScenes.slice(),order:'all',auto:'64',motion:'breath',period:'32',punch:'0',depth:70,fade:2});
let tSeq=false,tMod=false,tMemo=[true,true],tDirty=false,tQEdit=false,tMan=manual0(),tSnd=true;
let phase=0,modGain=1,modHue=0,rate=1,route=allScenes.slice(),profile=-1,direction=1,bag=[],ord={left:[],at:0};
try{tSnd=localStorage.getItem('treelive2.tSnd')!=='0'}catch{}
function button(parent,text,click){
 const b=document.createElement('button');b.textContent=text;b.onclick=click;$(parent).append(b);return b
}
// «32 доли», «64 доли», «16 долей».
const dol=n=>n+' '+(n%10===1&&n%100!==11?'доля':n%10>=2&&n%10<=4&&(n%100<12||n%100>14)?'доли':'долей');
const optText=id=>$(id).selectedOptions[0]?.textContent||'';
// The small curve on the «Движение» row: one cycle of the chosen shape, taller with more depth.
function wavePath(mode,depth){
 const P=Math.PI*2,f={breath:t=>Math.sin(P*t),tide:t=>Math.sin(P*t+Math.sin(P*t)),reverse:t=>1-4*Math.abs(t-.5),step:t=>Math.floor(t*4)/1.5-1,build:t=>2*t-1,drift:t=>.6*Math.sin(P*t)+.4*Math.sin(P*2.7*t+1)}[mode]||(shapes[mode]?t=>2*shapes[mode](t,0)-1:()=>0);
 const amp=8*(.3+.7*depth/100);let d='';
 for(let i=0;i<=128;i++)d+=(i?'L':'M')+i/2+' '+(10-f(Math.min(i/128,.999))*amp).toFixed(1);
 return d
}
const presetKeys=[button('programs','Без программы',()=>leaveProgram()),...programs.map((p,i)=>button('programs',p[0],()=>profile===i?leaveProgram():preset(i)))];
function resetRoute(){
 direction=1;bag=[];ord={left:[],at:0};phrase=0;
 $('setStatus').textContent=route.length?route.map(i=>two(i+1)).join(' → '):'Очередь пуста';displayAuto()
}
const usesQueue=()=>$('order').value!=='all';
function displayAuto(){
 const any=tSeq||tMod,span=num('auto');
 sw('arm',any);sw('tSeq',tSeq);sw('tMod',tMod);sw('tSnd',tSnd);
 active('tSeqPill',tSeq);$('tSeqPill').textContent='Смена · '+(tSeq?'каждые '+span:'вручную');$('tSeqPill').setAttribute('aria-pressed',tSeq);
 active('tModPill',tMod);$('tModPill').textContent='Движение · '+(tMod?optText('motion'):'выкл');$('tModPill').setAttribute('aria-pressed',tMod);
 presetKeys.forEach((b,i)=>{b.classList.toggle('active',profile===i-1);b.setAttribute('aria-pressed',profile===i-1)});
 $('tProgState').textContent=!any?'выключено':profile<0?'без программы':programs[profile][0]+(tDirty?' · изменена':'');
 $('explain').textContent=profile<0?'Своя очередь и свои настройки. По умолчанию все сцены подряд.':programs[profile][8];
 $('tSeqSum').textContent=tSeq?'каждые '+dol(span)+' · '+optText('order').toLowerCase()+(usesQueue()?' из '+route.length:''):'вручную: пэды, стрелки, цифры';
 $('tModSum').textContent=tMod?optText('motion')+' · цикл '+num('period')+' · глубина '+num('depth')+'%':'выключено: ползунки на месте';
 $('tWave').setAttribute('d',wavePath($('motion').value,num('depth')));$('tWave').setAttribute('stroke',tMod?'#bdff57':'#a9b5b9');
 $('depthO').textContent=num('depth')+'%';
 $('tQRow').hidden=!usesQueue()&&!tQEdit;$('tQBanner').hidden=!tQEdit;
 active('tQEdit',tQEdit);$('tQEdit').textContent=tQEdit?'Готово':'Править на пэдах';$('tQEdit').setAttribute('aria-pressed',tQEdit);
 // Queue numbers on the pads while the queue is in use or being edited.
 const showQ=tQEdit||(tSeq&&usesQueue());
 buttons.forEach((b,i)=>{const q=b.querySelector('.q'),n=route.indexOf(i);q.hidden=!showQ||n<0;q.textContent=n+1});
 $('bank').classList.toggle('picking',tQEdit);
 shown='';syncChips()
}
function setControl(id,v){$(id).value=String(v);if(id==='fade')$('fadeO').textContent=v+' дол.'}
const grabManual=()=>({route:route.slice(),order:$('order').value,auto:$('auto').value,motion:$('motion').value,period:$('period').value,punch:$('punch').value,depth:num('depth'),fade:num('fade')});
function putSettings(s){for(const k of ['motion','period','depth','auto','fade','punch','order'])setControl(k,s[k]);route=s.route.slice()}
function preset(i){
 const [,mode,period,depth,span,fadeBeats,hit,list,,order='set']=programs[i];
 if(profile<0)tMan=grabManual();
 profile=i;tSeq=tMod=true;tDirty=tQEdit=false;phase=0;
 putSettings({motion:mode,period,depth,auto:span,fade:fadeBeats,punch:hit,order,route:list.map(x=>x-1)});
 resetRoute();if(!white)select(route[0])
}
// Leaving a program does not stop automation: the queue and settings chosen by hand come back, the lanes stay as they are.
function leaveProgram(){
 if(profile<0)return;
 profile=-1;tDirty=tQEdit=false;putSettings(tMan);resetRoute()
}
const touch=()=>{if(profile>=0)tDirty=true};
function setLanes(seq,mod){
 if(seq!==tSeq){tSeq=seq;phrase=0;direction=1;bag=[];ord={left:[],at:0}}
 if(mod!==tMod){tMod=mod;phase=0}
 displayAuto()
}
$('tSeq').onclick=$('tSeqPill').onclick=e=>{setLanes(!tSeq,tMod);e.currentTarget.blur()};
$('tMod').onclick=$('tModPill').onclick=e=>{setLanes(tSeq,!tMod);e.currentTarget.blur()};
// «Авто A»: both lanes off, and back to what was on before.
$('arm').onclick=()=>{
 if(tSeq||tMod){tMemo=[tSeq,tMod];tQEdit=false;setLanes(false,false)}else setLanes(tMemo[0],tMemo[1]);
 $('arm').blur()
};
$('tSnd').onclick=()=>{tSnd=!tSnd;try{localStorage.setItem('treelive2.tSnd',tSnd?'1':'0')}catch{}displayAuto();$('tSnd').blur()};
function editQueue(layer,on){
 tQEdit=layer==='tree'&&on;bQEdit=layer==='back'&&on;
 if(on)layer==='tree'?openLane('tSeq',true):openLane('bSeq',true);
 displayAuto();backShow()
}
$('tQEdit').onclick=()=>{editQueue('tree',!tQEdit);$('tQEdit').blur()};$('tQDone').onclick=()=>editQueue('tree',false);
$('tSetup').onclick=()=>{showPane('treePane',true);openLane('tSeq',true);$('tSetup').blur()};
$('clearSet').onclick=()=>{route=[];touch();resetRoute()};
$('allSet').onclick=()=>{route=allScenes.slice();touch();resetRoute()};
// A pad either picks the scene or, while the queue is being edited, adds it to the queue and takes it out.
function padTree(i){
 if(tQEdit){route=route.includes(i)?route.filter(x=>x!==i):[...route,i];touch();resetRoute();return}
 select(i);swapPane('backPane','treePane')
}
$('depth').oninput=()=>{touch();displayAuto()};
for(const id of ['motion','order','period','auto','punch']){
 $(id).onchange=()=>{if(id!=='punch')touch();if(id==='motion'||id==='period')phase=0;else if(id!=='punch'){direction=1;bag=[];ord={left:[],at:0};phrase=0}displayAuto();$(id).blur()}
}
function nextScene(){
 const order=$('order').value,q=order==='all'?allScenes:route;
 if(!q.length)return scene;
 if(q.length===1)return q[0];
 let i=q.indexOf(scene);
 if(smartOrders.includes(order))return orderPick(order,q,scene,treeHues,ord,true);
 if(order==='random'){
  if(!bag.length){
   bag=q.filter(x=>x!==scene);
   for(let j=bag.length-1;j>0;j--){let k=Math.floor(Math.random()*(j+1));[bag[j],bag[k]]=[bag[k],bag[j]]}
  }
  if(bag.at(-1)===scene)bag.pop();return bag.pop()??q[(i+1)%q.length]
 }
 if(order==='bounce'&&i>=0){
  if(i===0)direction=1;if(i===q.length-1)direction=-1;
  return q[i+direction]
 }
 return q[(i+1)%q.length]
}
function peekNext(){
 const order=$('order').value,q=order==='all'?allScenes:route;
 if(!q.length)return scene;
 if(q.length===1)return q[0];
 const i=q.indexOf(scene);
 if(smartOrders.includes(order))return orderPick(order,q,scene,treeHues,ord,false);
 if(order==='random'){const n=bag.at(-1)===scene?bag.at(-2):bag.at(-1);return n??-1}
 if(order==='bounce'&&i>=0){let d=direction;if(i===0)d=1;if(i===q.length-1)d=-1;return q[i+d]}
 return q[(i+1)%q.length]
}
const beatsWord=n=>{const a=n%10,b=n%100;return a===1&&b!==11?'долю':a>=2&&a<=4&&(b<12||b>14)?'доли':'долей'};
// The scene the tree goes to next on its own, -1 for a random one, -2 when it does not change by itself.
function treeNext(){
 const list=usesQueue()?route:allScenes;
 return tSeq&&list.length>0&&!editing&&!white?peekNext():-2
}
let shown='';
function showNext(){
 const span=num('auto'),nx=treeNext(),auto=nx>-2,left=auto?Math.max(1,Math.ceil(span-phrase%span)):0;
 const tag=black?'BLACKOUT':white?'БЕЛАЯ МАСКА':paused?'ПАУЗА':'ВЫХОД · 1920 × 1080';
 const key=[scene,nx,left,tSeq,route.length,tag].join();if(key===shown)return;shown=key;
 $('nowNum').textContent=two(scene+1);$('nowBar').style.background='#'+palette[scene];
 $('nextWhen').textContent=!tSeq?'Сцену меняешь сам':!auto?(usesQueue()&&!route.length?'Очередь пуста — добавь сцены':'Смена ждёт возврата в эфир'):(nx<0?'далее случайная':'далее '+two(nx+1)+' '+names[nx])+' · через '+left+' '+beatsWord(left);
 $('routeInfo').textContent=auto?'до смены сцены · '+dol(left):tSeq?'':'смена сцен вручную';
 buttons.forEach((b,i)=>{b.classList.toggle('next',auto&&i===nx&&i!==scene);b.querySelector('.num').textContent=two(i+1)+(auto&&i===nx&&i!==scene?' · далее':'')});
 $('outTag').textContent=tag
}
function pattern(mode,x,p){
 let a=x*Math.PI*2,w=Math.sin(a),y=Math.cos(a),k;
 switch(mode){
 case 'breath':return [.74-.42*y,.72-.25*y,22*w];
 case 'tide':return [1+.65*w+.22*Math.sin(2*a),.9+.21*w,72*y];
 case 'reverse':return [.25+1.55*y,.89+.16*Math.abs(y),38*w];
 case 'step':k=[1,.2,.5,.2,.85,.4,.2,.7,1,.3,.6,.1,.8,.1,.5,.7][Math.floor(x*16)%16];return [.15+1.65*k,.58+.55*k,90*k-45];
 case 'build':return [.38+1.85*x*x,.7+.42*x,100*x*x-30];
 case 'drift':return [.63+.26*w+.22*Math.sin(p*2.3),.8+.18*Math.cos(p*3.57),99*Math.sin(p*1.6)+29*y];
 default:if(shapes[mode]){const k=shapes[mode](x,Math.floor(p)),m=shapeMix[mode];return [m[0]+m[1]*k,m[2]+m[3]*k,m[4]*k+m[5]]}return [1,1,0]
 }
}
// How strongly the tree answers sound and the beat: the «Сила» slider, or nothing while the switch is off.
const treeReact=()=>tSnd?num('pulse')/100:0;
let progShown='';
function advance(db,dt,dbc=db){
 const live=!editing&&!white;
 let before=phase;if(live)phase+=db;
 let span=num('auto'),hit=num('punch'),cycle=num('period')||32;
 if(live&&tSeq&&span&&phrase>=span){
  let rem=phrase%span;select(nextScene());phrase=rem
 }
 if(live&&hit&&Math.floor(before/hit)!==Math.floor(phase/hit))drop=1;
 const p=phase/cycle,x=p%1,depth=tMod?num('depth')/100:0,k=treeReact();
 let [r,g,h]=pattern($('motion').value,x,p),s=1-Math.exp(-dt*15);
 // Sound works apart from automation: mids turn the hue here, bass pushes the scene clock below, and the picture's brightness follows the levels in the shader.
 rate+=(1+(r-1)*depth-rate)*s;modGain+=(1+(g-1)*depth-modGain)*s;modHue+=(h*depth+60*levels[1]*k-modHue)*s;
 tm+=dbc*num('speed')/100*rate*(1+1.2*levels[0]*k);drift+=dt*.2*rate*num('speed')/100;
 if(uiNow){const w=(tMod?x*100:0).toFixed(1);if(w!==progShown){progShown=w;$('progress').style.width=w+'%'}}
}
const ranges={tempo:[40,260],depth:[0,100],fade:[0,8],speed:[0,200],gain:[0,175],hue:[-180,180],pulse:[0,180],sense:[10,300]};
const choices={motion:motionNames,order:['all','set','bounce','random',...smartOrders],period:['4','8','16','32','64','128'],auto:['8','16','32','64','128','256'],punch:['0','4','8','16','32','64']};
function validManual(s){
 try{return Array.isArray(s.route)&&s.route.length<=names.length&&new Set(s.route).size===s.route.length&&s.route.every(i=>allScenes.includes(i))&&['motion','order','period','auto','punch'].every(k=>choices[k].includes(String(s[k])))&&[s.depth,s.fade].every(Number.isFinite)&&s.depth>=0&&s.depth<=100&&s.fade>=0&&s.fade<=8}catch{return false}
}
function config(){
 let values={};for(let id of Object.keys({...ranges,...choices}))values[id]=String($(id).value);
 return {version:'TreeLive-2',values,vignette:num('vignette'),route:route.slice(),scene,auto:{seq:tSeq,mod:tMod,profile,dirty:tDirty,manual:tMan,sound:tSnd},back:backConfig(),fx:fxConfig(),orbs:orbConfig(),parts:{...parts}}
}
function applyConfig(o){
 if(o.version!=='TreeLive-2'||!allScenes.includes(o.scene)||!Array.isArray(o.route)||o.route.length>names.length||new Set(o.route).size!==o.route.length||!o.route.every(i=>allScenes.includes(i)))throw Error();
 // Files from before the two lanes: «Смена: нет» and «Одна сцена» become the scene lane switched off, the sound and camera motions become «Дыхание».
 const v={...o.values},old=!o.auto||typeof o.auto!=='object',a=old?{seq:v.auto!=='0'&&!o.locked,mod:true,profile:-1}:o.auto;
 if(v.auto==='0')v.auto='64';if(v.motion==='sound'||v.motion==='light')v.motion='breath';
 for(let [k,[lo,hi]] of Object.entries(ranges)){let x=v[k];if(typeof x!=='string'||!x.trim()||!Number.isFinite(+x)||+x<lo||+x>hi)throw Error()}
 for(let [k,options] of Object.entries(choices))if(!options.includes(v[k]))throw Error();
 for(let k of Object.keys({...ranges,...choices})){setControl(k,v[k]);if(k!=='depth')$(k).oninput?.()}
 if(Number.isFinite(o.vignette)){$('vignette').value=Math.max(0,Math.min(100,o.vignette));$('vignette').oninput();$('vignette').onchange()}
 if(o.back)applyBack(o.back);
 if(o.fx)applyFx(o.fx);
 if(o.orbs)applyOrbs(o.orbs);if(o.parts)applyParts(o.parts);
 tSeq=!!a.seq;tMod=!!a.mod;profile=Number.isInteger(a.profile)&&a.profile>=0&&a.profile<programs.length?a.profile:-1;tDirty=profile>=0&&!!a.dirty;tQEdit=false;
 tMan=validManual(a.manual)?{...a.manual,route:a.manual.route.slice()}:manual0();
 if(typeof a.sound==='boolean'){tSnd=a.sound;try{localStorage.setItem('treelive2.tSnd',tSnd?'1':'0')}catch{}}
 route=o.route.slice();phase=0;resetRoute();if(!white)select(o.scene);displayAuto()
}
$('saveSet').onclick=()=>download(new Blob([JSON.stringify(config())],{type:'application/json'}),'Tree-Automation.json');
$('readSet').onchange=async e=>{try{applyConfig(JSON.parse(await e.target.files[0].text()));$('fileStatus').textContent='Настройки загружены'}catch{$('fileStatus').textContent='Ошибка файла настроек'}e.target.value=''};
resetRoute();
