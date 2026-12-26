const initial=/*include:geometry.json*/, $=id=>document.getElementById(id), W=1920,H=1080,stage=$('stage'),ctx=stage.getContext('2d'),photo=new Image,colors=['#ff7167','#bdff57','#4cdfff','#c493ff'],labels=['Ствол','Ветви','Без фона','Периферия'],copy=x=>JSON.parse(JSON.stringify(x));
let m=copy(initial),sel=1,vertex=4,historyStack=[],future=[],drag=null,space=false,projection=null,view={x:0,y:0,k:1},busy=false;
const choose=()=>m.groups[sel],k=()=>m.zoom*.9375,xy=([x,y])=>[(x-1024)*k()+960+m.dx,(y-640)*k()+540+m.dy],inv=([x,y])=>[(x-960-m.dx)/k()+1024,(y-540-m.dy)/k()+640];
const make=()=>Object.assign(document.createElement('canvas'),{width:W,height:H}),tmp=make(),mask=make();
function saveState(){historyStack.push(copy(m));if(historyStack.length>70)historyStack.shift();future=[]}
function restore(a,b){if(!a.length)return;b.push(copy(m));m=a.pop();sync()}
function say(s){$('msg').textContent=s}
function render(target,g=-1,colored=false,black=false,lines=false,soft=false){
 let b=target.getContext('2d'),a=tmp.getContext('2d');b.clearRect(0,0,W,H);if(black){b.fillStyle='#000';b.fillRect(0,0,W,H)}
 for(let i of [3,2,1,0]){
 if(g<0?!m.on[i]:i!==g)continue;
 a.clearRect(0,0,W,H);a.save();a.translate(960+m.dx,540+m.dy);a.scale(k(),k());a.translate(-1024,-640);
 a.fillStyle=a.strokeStyle=colored?colors[i]:'#fff';a.lineWidth=2/k();
 for(let s of m.groups)if(s.g===i){let p=new Path2D(shapePath(s,m.width[i]));if(lines)a.stroke(p);else a.fill(p)}
 a.restore();if(soft&&!lines&&m.edge[i]>.01&&!('filter' in b)&&typeof softAlpha==='function')softAlpha(a,m.edge[i],colored?colors[i]:'#ffffff');b.save();if(!lines&&m.edge[i]>.01)b.filter='blur('+m.edge[i]+'px)';b.drawImage(tmp,0,0);b.restore()
 }}
function draw(){
 busy=false;let mode=$('mode').selectedIndex;
 ctx.save();ctx.fillStyle='#050607';ctx.fillRect(0,0,W,H);ctx.translate(view.x,view.y);ctx.scale(view.k,view.k);
 if(photo.naturalWidth&&mode!==1)ctx.drawImage(photo,0,0,W,H);
 if(mode!==3){render(mask,-1,mode!==1,mode===1,mode===2);ctx.globalAlpha=mode===0?+$('opacity').value/100:1;ctx.drawImage(mask,0,0);ctx.globalAlpha=1}
 if($('nodes').checked&&mode!==3&&m.on[choose().g]){
 let s=choose(),p=s.p.map(xy),u=Math.max(1.3,W/(stage.clientWidth||960))/view.k;
 ctx.lineWidth=u;ctx.strokeStyle='white';ctx.beginPath();for(let z of sample(s.p,s.poly))ctx.lineTo(...xy(z));if(s.poly)ctx.closePath();ctx.stroke();
 p.forEach(([x,y],i)=>{ctx.beginPath();ctx.arc(x,y,(i===vertex?6.4:4)*u,0,7);ctx.fillStyle=i===vertex?'#ff7a32':'white';ctx.fill();ctx.strokeStyle='#111';ctx.lineWidth=u*1.4;ctx.stroke()})}
 ctx.restore();
queueField();
 $('fit').textContent=Math.round(view.k*100)+'%';$('undo').disabled=!historyStack.length;$('redo').disabled=!future.length;
}
function refresh(){if(!busy){busy=true;requestAnimationFrame(draw)}}
function sync(){
 sel=Math.max(0,Math.min(m.groups.length-1,sel));let s=choose();vertex=Math.max(0,Math.min(s.p.length-1,vertex));
 $('branch').replaceChildren(...m.groups.map((s,i)=>new Option(s.n,i)));$('branch').selectedIndex=sel;
 labels.forEach((_,i)=>$('g'+i).checked=m.on[i]);
 for(let [n,v,unit] of [['width',m.width[s.g]*100,'%'],['edge',m.edge[s.g],' px'],['radius',s.p[vertex][2]||0,' px'],['dx',m.dx,' px'],['dy',m.dy,' px'],['zoom',m.zoom*100,'%'],['opacity',+$('opacity').value,'%']]){
 $(n).value=v;$(n+'O').textContent=n==='radius'&&s.poly?'—':+v.toFixed(1)+unit}
 $('radius').disabled=s.poly;$('remove').disabled=s.p.length<=(s.poly?3:2)&&m.groups.length===1;
 refresh()
}
labels.forEach((s,i)=>{let l=document.createElement('label');l.className='sw';l.style.color=colors[i];l.innerHTML='<input type="checkbox" id="g'+i+'">'+s;$('groups').append(l);$('g'+i).onchange=e=>{saveState();m.on[i]=e.target.checked;sync()};if(i===3)l.style.display='none'});
for(let n of ['width','edge','radius','dx','dy','zoom','opacity']){
 let a=$(n);a.onpointerdown=()=>{if(n!=='opacity')saveState()};a.onkeydown=()=>{if(n!=='opacity')saveState()};
 a.oninput=()=>{let s=choose(),v=+a.value;if(n==='width')m.width[s.g]=v/100;else if(n==='edge')m.edge[s.g]=v;else if(n==='radius')s.p[vertex][2]=v;else if(n!=='opacity')m[n]=n==='zoom'?v/100:v;sync()}
}
$('branch').onchange=e=>{sel=+e.target.value;vertex=0;sync()};$('mode').onchange=$('nodes').onchange=refresh;
function pointer(e){let b=stage.getBoundingClientRect();return [(e.clientX-b.left)*W/b.width,(e.clientY-b.top)*H/b.height]}
function pos(e){let [x,y]=pointer(e);return [(x-view.x)/view.k,(y-view.y)/view.k]}
function dist(a,b){return Math.hypot(a[0]-b[0],a[1]-b[1])}
function closest(p){
 let best=Infinity,q={};m.groups.forEach((s,i)=>{if(!m.on[s.g])return;s.p.forEach((v,j)=>{let d=dist(xy(v),p)*(sel===i?.77:1);if(d<best){best=d;q={i,j,d}}})});return q
}
stage.onpointerdown=e=>{
 stage.focus();stage.setPointerCapture(e.pointerId);let p=pos(e);
 if(space||e.button===1){drag={a:pointer(e),view:{...view}};return}
 if(e.button!==0||$('mode').selectedIndex===3)return;
 let q=closest(p),limit=14*W/(stage.clientWidth||960)/view.k;
 if(q.d<limit){sel=q.i;vertex=q.j;saveState();drag={a:inv(p),old:copy(choose().p),all:e.shiftKey};sync();return}
 let z=inv(p);for(let g of [0,1,2,3])for(let [i,s] of m.groups.entries())if(m.on[g]&&s.g===g&&ctx.isPointInPath(new Path2D(shapePath(s,m.width[g])),...z)){sel=i;vertex=0;sync();return}
};
stage.onpointermove=e=>{
 let p=pos(e);$('loc').textContent='X '+Math.round(p[0])+'   Y '+Math.round(p[1]);if(!drag)return;
 if(drag.view){let a=pointer(e);view.x=drag.view.x+a[0]-drag.a[0];view.y=drag.view.y+a[1]-drag.a[1]}
 else{let q=inv(p);choose().p.forEach((v,i)=>{if(i===vertex||drag.all){for(let j of [0,1])v[j]=drag.old[i][j]+q[j]-drag.a[j]}})}
 refresh()
};
stage.onpointerup=stage.onpointercancel=()=>drag=null;
stage.ondblclick=e=>{let q=inv(pos(e)),s=choose(),best=Infinity,j=0;
 for(let i=0;i<s.p.length-(s.poly?0:1);i++){let a=s.p[i],b=s.p[(i+1)%s.p.length],dx=b[0]-a[0],dy=b[1]-a[1],t=Math.max(0,Math.min(1,((q[0]-a[0])*dx+(q[1]-a[1])*dy)/(dx*dx+dy*dy||1))),d=dist(q,[a[0]+dx*t,a[1]+dy*t]);if(d<best){best=d;j=i}}
 if(best>36/view.k)return;saveState();if(!s.poly)q.push((s.p[j][2]+s.p[j+1][2])/2);s.p.splice(j+1,0,q);vertex=j+1;sync()};
function zoom(f,p=[960,540]){let K=Math.min(9,Math.max(1,view.k*f));view.x=p[0]-(p[0]-view.x)*K/view.k;view.y=p[1]-(p[1]-view.y)*K/view.k;view.k=K;if(K===1)view.x=view.y=0;refresh()}
stage.onwheel=e=>{e.preventDefault();zoom(e.deltaY<0?1.14:1/1.14,pointer(e))};$('fit').onclick=()=>zoom(.01);$('plus').onclick=()=>zoom(1.4);$('minus').onclick=()=>zoom(.71);
$('undo').onclick=()=>restore(historyStack,future);$('redo').onclick=()=>restore(future,historyStack);
$('reset').onclick=()=>{saveState();m=copy(initial);sel=1;vertex=4;zoom(.01);sync()};
$('remove').onclick=()=>{let s=choose();saveState();if(s.p.length>(s.poly?3:2))s.p.splice(vertex,1);else if(m.groups.length>1&&confirm('Убрать весь этот контур?'))m.groups.splice(sel,1);sync()};
$('newB').onclick=()=>{saveState();let [x,y]=inv([(960-view.x)/view.k,(540-view.y)/view.k]);m.groups.push({n:'Ветвь '+m.groups.length,poly:false,g:1,p:[[x-110,y,18],[x,y-23,12],[x+103,y-12,6]]});m.on[1]=true;sel=m.groups.length-1;vertex=1;sync()};/* «Без фона»: a closed contour inside which the background is not drawn. */$('newCut').onclick=()=>{saveState();let [x,y]=inv([(960-view.x)/view.k,(540-view.y)/view.k]);m.groups.push({n:'Без фона '+(m.groups.filter(s=>s.cut).length+1),poly:true,g:2,cut:true,p:[0,1,2,3,4,5,6,7].map(i=>[Math.round(x+150*Math.cos(i*Math.PI/4)),Math.round(y+110*Math.sin(i*Math.PI/4))])});m.on[2]=true;sel=m.groups.length-1;vertex=0;sync()};
window.onkeydown=e=>{if(!editing||e.code==="KeyB"){shortcut(e);return}if((e.metaKey||e.ctrlKey)&&e.code==='KeyZ'){e.preventDefault();$(e.shiftKey?'redo':'undo').click();return}
 if(e.target.tagName==='INPUT'||e.target.tagName==='SELECT')return;
 if(e.code==='Space'){e.preventDefault();space=true}if(e.key.startsWith('Arrow')){e.preventDefault();if(!e.repeat)saveState();let a=choose().p[vertex],l=e.shiftKey?10:1;a[0]+=(Number(e.key==='ArrowRight')-Number(e.key==='ArrowLeft'))*l/k();a[1]+=(Number(e.key==='ArrowDown')-Number(e.key==='ArrowUp'))*l/k();refresh()}
 if(e.key==='Delete'||e.key==='Backspace')$('remove').click()};
window.onkeyup=e=>{if(e.code==='Space')space=false};window.onblur=()=>{space=false;drag=null};
function download(blob,name){if(bridge){saveNative(blob,name);return;}let a=document.createElement('a');a.download=name;a.href=URL.createObjectURL(blob);a.click();setTimeout(()=>URL.revokeObjectURL(a.href),30000);say('Экспорт · '+name)}
$('save').onclick=()=>download(new Blob([JSON.stringify(m)],{type:'application/json'}),'Tree-Map.json');
$('load').onchange=async e=>{try{let t=JSON.parse(await e.target.files[0].text());
 if(!validMap(t))throw 0;t=upgradeMask(t);if(t.version!==1||!Array.isArray(t.groups)||!t.groups.length||t.groups.length>150||!t.groups.every(s=>[0,1,2,3].includes(s.g)&&s.p.length>=(s.poly?3:2)&&s.p.length<800&&s.p.every(v=>v.length===(s.poly?2:3)&&v.every(x=>Number.isFinite(x)&&Math.abs(x)<9000)))||![t.dx,t.dy,t.zoom,...t.edge,...t.width].every(Number.isFinite)||t.zoom<.1||t.zoom>4||t.on.length!==4)throw 0;
 saveState();m=t;sync();say('Загружено · '+e.target.files[0].name)}catch{say('Не удалось прочесть геометрию JSON')}e.target.value=''};
for(let id of ['png','bw','svg'])$(id).onclick=()=>{let g=$('what').selectedIndex-1,n='mask_'+['all','trunk','branches','crown','fringe'][g+1];
 if(id==='svg'){let t=copy(m);if(g>=0)t.on[g]=true;download(new Blob([svg(t,g)],{type:'image/svg+xml'}),n+'.svg');return}
 let out=make();render(out,g,false,id==='bw',false,true);out.toBlob(b=>download(b,n+(id==='bw'?'_bw':'')+'.png'))};
