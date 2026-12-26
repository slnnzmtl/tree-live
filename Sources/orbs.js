// Circles around the tree, up to six. They show the scene's round picture: eyes, rings, snowflakes. All are plain ovals; the first two used to be “crowns” drawn in the mask.
// manual[i] is [x, y, half-width, half-height] in output pixels once a circle was moved or reshaped; null means it is placed automatically. six marks the six-circle layout; files from before it have four.
let orbs={count:5,size:100,move:40,shade:0,manual:new Array(ORBMAX).fill(null),six:true},orbList=[],orbEdit=false,orbDrag=-3,orbGrab=[0,0],orbPick=-3;
function orbConfig(){return JSON.parse(JSON.stringify(orbs))}
function applyOrbs(o){
 if(!validOrbs(o))return false;o=orbUpgrade(JSON.parse(JSON.stringify(o)));
 // A settings file from before the six circles keeps the two first circles that are on the output now.
 const shown=follow&&draftMap?orbList:air.list;
 if(!o.six&&orbs.six)o=orbSix(o,[0,1].map(i=>shown[i]?shown[i].slice():null));
 // Circles from a file go to the output, and into the draft unless it has moved its own.
 const own=!follow&&JSON.stringify(circlesOf(orbs))!==JSON.stringify(air.circles)?circlesOf(orbs):null;
 orbs=own?{...o,...own}:o;placeOrbs();air.circles=circlesOf(o);if(air.map){air.list=placeCircles(o,air.map);strikePoints()}orbShow();return true
}
// Automatic circles go to the largest empty places: far from the trunk, branches, frame edges and each other.
function placeOrbs(){orbList=draftMap?placeCircles(orbs,draftMap):[]}
function placeCircles(orbs,map){
 const orbList=[],S=16,gw=120,gh=68,buf=map.buf,dist=new Float32Array(gw*gh);
 for(let gy=0;gy<gh;gy++)for(let gx=0;gx<gw;gx++){
  let hit=false;
  for(const [ox,oy] of [[4,4],[12,4],[4,12],[12,12]]){const x=Math.min(1919,gx*S+ox),y=Math.min(1079,gy*S+oy),k=4*(x+y*1920);if(buf[k]>50){hit=true;break}}
  dist[gx+gy*gw]=hit?0:1e4
 }
 for(const dir of [1,-1])for(let n=0;n<gw*gh;n++){
  const j=dir>0?n:gw*gh-1-n,x=j%gw,y=j/gw|0,px=x-dir,py=y-dir;let v=dist[j];
  if(px>=0&&px<gw)v=Math.min(v,dist[j-dir]+S);
  if(py>=0&&py<gh){v=Math.min(v,dist[j-dir*gw]+S);if(px>=0&&px<gw)v=Math.min(v,dist[j-dir*gw-dir]+S*1.414);const qx=x+dir;if(qx>=0&&qx<gw)v=Math.min(v,dist[j-dir*gw+dir]+S*1.414)}
  dist[j]=v
 }
 const at=j=>[(j%gw+.5)*S,((j/gw|0)+.5)*S];
 for(let j=0;j<gw*gh;j++){const [x,y]=at(j);dist[j]=Math.min(dist[j],Math.min(x,y,1920-x,1080-y)-30)}
 const cut=o=>{for(let j=0;j<gw*gh;j++){const [x,y]=at(j);dist[j]=Math.min(dist[j],Math.hypot(x-o[0],y-o[1])-Math.max(o[2],o[3])-30)}};
 for(let i=0;i<orbs.count;i++)if(orbs.manual[i])cut(orbs.manual[i]);
 for(let i=0;i<orbs.count;i++){
  if(orbs.manual[i]){orbList[i]=orbs.manual[i].slice();continue}
  let best=0;for(let j=1;j<gw*gh;j++)if(dist[j]>dist[best])best=j;
  // A place smaller than 70 px across the radius is not worth a circle.
  if(dist[best]<70){orbList[i]=null;continue}
  const [x,y]=at(best),r=Math.max(30,Math.round(Math.min(dist[best]-14,130)*orbs.size/100));orbList[i]=[x,y,r,r];cut(orbList[i])
 }
 return orbList
}
// Circles are placed on step 4 of the mask tab, where orbEdit is on and the picture of the draft replaces the mask canvas.
// Every circle floats around its place on its own slow path; the scene clock sets the pace, so speed and bass push it. Shifts in pixels, one per circle. Still while circles are being placed and on the white mask.
function orbSway(){
 const a=white||holding()?0:orbs.move/100*60,p=tm*.045;
 return [0,1,2,3,4,5].map(i=>[a*Math.sin(p*(1+.23*i)+i*2.4),a*.7*Math.sin(p*(1.31-.17*i)+i*4.1+1)])
}
// Six zones of four values for the shader: the first two fill zoneA and zoneB, the rest zoneC…zoneF.
function orbUniform(sw,{count,list}){const v=[];for(let i=0;i<6;i++){const o=i<count?list[i]:null;v.push(...(o?[o[0]+sw[i][0],o[1]+sw[i][1],o[2]*.9,o[3]*.9]:[0,0,0,0]))}return v}
function orbShow(){
 $('orbCountO').textContent=$('orbCountO2').textContent=orbs.count?orbs.count+' of '+ORBMAX:'no circles';$('orbAdd').disabled=orbs.count>=ORBMAX||!orbs.six;$('orbDel').disabled=!orbs.count;$('orbSize').value=orbs.size;$('orbSizeO').textContent=orbs.size+'%';$('orbShade').value=orbs.shade;$('orbShadeO').textContent=orbs.shade?orbs.shade+'%':'none';$('orbMove').value=orbs.move;$('orbMoveO').textContent=orbs.move?orbs.move+'%':'still';
 gpu.style.cursor=orbEdit?'move':'';$('orbRings').hidden=!orbEdit;if(orbEdit)orbRings();else orbPick=-3;orbBar();
 syncChips()
}
// Outlines over the output picture while circles are being moved.
function orbRings(){
 const box=$('orbRings'),b=gpu.getBoundingClientRect(),m=gpu.parentElement.getBoundingClientRect(),k=Math.min(b.width/1920,b.height/1080),ox=b.left-m.left+(b.width-1920*k)/2,oy=b.top-m.top+(b.height-1080*k)/2;
 while(box.children.length<6)box.append(document.createElement('i'));
 [...box.children].forEach((el,i)=>{
  const o=i<orbs.count&&orbList[i]?orbList[i]:null;
  el.hidden=!o;if(o){el.style.cssText='left:'+(ox+(o[0]-o[2])*k)+'px;top:'+(oy+(o[1]-o[3])*k)+'px;width:'+2*o[2]*k+'px;height:'+2*o[3]*k+'px';el.textContent=i+1;el.classList.toggle('own',!!orbs.manual[i]);el.classList.toggle('pick',i===orbPick)}
 })
}
const orbPoint=e=>{const b=gpu.getBoundingClientRect(),k=Math.min(b.width/1920,b.height/1080);return [(e.clientX-b.left-(b.width-1920*k)/2)/k,(e.clientY-b.top-(b.height-1080*k)/2)/k]};
const orbAt=(x,y)=>{let best=-3,bd=1e9;orbList.forEach((o,i)=>{if(!o||i>=orbs.count)return;const d=Math.hypot((x-o[0])/o[2],(y-o[1])/o[3]);if(d<1.1&&d<bd){bd=d;best=i}});return best};
const orbKeep=i=>{orbs.manual[i]=orbList[i].slice()};
// The bar over the output: width and height of the circle that was clicked last.
function orbBar(){
 const o=orbEdit&&orbPick>=0&&orbPick<orbs.count?orbList[orbPick]:null;$('orbBar').hidden=!o;if(!o)return;
 $('orbBarName').textContent='Circle '+(orbPick+1);
 for(const [id,v] of [['orbW',o[2]],['orbH',o[3]]]){$(id).value=Math.round(v);$(id+'O').textContent=Math.round(v*2)+' px'}
}
for(const [id,axis] of [['orbW',0],['orbH',1]]){
 const el=$(id);
 el.oninput=()=>{$(id+'O').textContent=el.value*2+' px';if(orbPick>=0&&orbList[orbPick]){orbList[orbPick][2+axis]=+el.value;orbKeep(orbPick)}};
 el.onchange=()=>{el.blur()}
}
$('orbRound').onclick=()=>{
 const o=orbPick>=0?orbList[orbPick]:null;if(!o)return;
 o[2]=o[3]=Math.round((o[2]+o[3])/2);orbKeep(orbPick);orbBar();$('orbRound').blur()
};
gpu.addEventListener('pointerdown',e=>{
 if(!orbEdit)return;const [x,y]=orbPoint(e),i=orbAt(x,y);if(i<0)return;
 orbPick=i;orbBar();orbDrag=i;orbGrab=[x-orbList[i][0],y-orbList[i][1]];try{gpu.setPointerCapture(e.pointerId)}catch{}e.preventDefault()
});
gpu.addEventListener('pointermove',e=>{
 if(orbDrag<0)return;const [x,y]=orbPoint(e),o=orbList[orbDrag];
 o[0]=Math.round(Math.max(0,Math.min(1920,x-orbGrab[0])));o[1]=Math.round(Math.max(0,Math.min(1080,y-orbGrab[1])));orbKeep(orbDrag)
});
for(const type of ['pointerup','pointercancel'])gpu.addEventListener(type,()=>{if(orbDrag<0)return;orbDrag=-3;});
gpu.addEventListener('wheel',e=>{
 if(!orbEdit)return;const [x,y]=orbPoint(e),i=orbAt(x,y);if(i<0)return;e.preventDefault();
 const f=Math.exp(-e.deltaY*.002),o=orbList[i],g=Math.max(40/Math.min(o[2],o[3]),Math.min(500/Math.max(o[2],o[3]),f));o[2]=Math.round(o[2]*g);o[3]=Math.round(o[3]*g);orbKeep(i);orbBar()
},{passive:false});
// Circles are added one at a time, up to six; a new one goes to the largest free place.
$('orbAdd').onclick=()=>{
 if(orbs.count>=ORBMAX||!orbs.six)return;
 orbs.manual[orbs.count]=null;orbs.count++;placeOrbs();
 if(!orbList[orbs.count-1]){orbs.count--;placeOrbs();say('There is no free space for another circle. Make “Auto size” smaller or move the circles.')}
 else if(orbEdit)orbPick=orbs.count-1;
 orbShow();$('orbAdd').blur()
};
// Takes out the circle that was clicked last, or the last one. The circles after it keep their places.
function orbRemove(){
 if(!orbs.count)return;
 const i=orbPick>=0&&orbPick<orbs.count?orbPick:orbs.count-1;
 for(let j=i+1;j<orbs.count;j++)if(!orbs.manual[j]&&orbList[j])orbs.manual[j]=orbList[j].slice();
 orbs.manual.splice(i,1);orbs.manual.push(null);orbs.count--;orbPick=-3;orbDrag=-3;
 placeOrbs();orbShow()
}
$('orbDel').onclick=()=>{orbRemove();$('orbDel').blur()};$('orbBarDel').onclick=orbRemove;
$('orbSize').oninput=()=>{orbs.size=+$('orbSize').value;placeOrbs();orbShow()};$('orbSize').onchange=()=>{$('orbSize').blur()};
$('orbSize').title='Double-click to reset';$('orbSize').ondblclick=()=>{$('orbSize').value=100;$('orbSize').oninput();$('orbSize').onchange()};
$('orbMove').oninput=()=>{orbs.move=+$('orbMove').value;orbShow()};$('orbMove').onchange=()=>{$('orbMove').blur()};
$('orbMove').title='Double-click to reset';$('orbMove').ondblclick=()=>{$('orbMove').value=40;$('orbMove').oninput();$('orbMove').onchange()};
$('orbShade').oninput=()=>{orbs.shade=+$('orbShade').value;orbShow()};$('orbShade').onchange=()=>{$('orbShade').blur()};
$('orbShade').title='Double-click to reset';$('orbShade').ondblclick=()=>{$('orbShade').value=0;$('orbShade').oninput();$('orbShade').onchange()};
$('orbAuto').onclick=()=>{orbs.manual=orbs.manual.map(()=>null);placeOrbs();orbShow();$('orbAuto').blur()};
placeOrbs();orbShow();
