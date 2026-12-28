const initial=/*include:geometry.json*/, $=id=>document.getElementById(id), W=1920,H=1080,stage=$('stage'),ctx=stage.getContext('2d'),photo=new Image,colors=['#ff7167','#bdff57','#4cdfff','#c493ff'],labels=['Trunk','Branches','Cutout','Periphery'],copy=x=>JSON.parse(JSON.stringify(x));
let m=copy(initial),historyStack=[],future=[],drag=null,space=false,projection=null,view={x:0,y:0,k:1},busy=false;
const k=()=>m.zoom*.9375,xy=([x,y])=>[(x-1024)*k()+960+m.dx,(y-640)*k()+540+m.dy],inv=([x,y])=>[(x-960-m.dx)/k()+1024,(y-540-m.dy)/k()+640];
// A contour being drawn: its kind and the points so far, in mask coordinates. It joins the mask, and with it the output, when it is finished. Kinds: trunk and branch are clicked point by point; free is traced with the button held, and raw is that line while it lasts. rooting: the next click sets the root.
// brush is the thickness of a branch at its start and its tip. again: the tool stays after a branch. attach.fit: a branch starts thinner than the wood it grows from. All are of this Mac, not of the project.
// at is where the pointer is, in pixels of the picture, and alt whether Option is held, which turns off what branchStart() does; from is what it gave for the first point.
const BRUSH='treelive2.draw',brush={start:16,tip:5},again={free:true,branch:false},attach={fit:true};
try{const o=JSON.parse(localStorage.getItem(BRUSH));for(const n in brush)if(o?.[n]>=1&&o[n]<=70)brush[n]=+o[n];for(const from of [again,attach])for(const n in from)if(typeof o?.[n]==='boolean')from[n]=o[n]}catch{}
const keepBrush=()=>{try{localStorage.setItem(BRUSH,JSON.stringify({...brush,...again,...attach}))}catch{}};
let pen=null,maskShown='',rooting=false,penClosed={at:-1e9,p:[0,0]};
const MAXGROUPS=150,sameClick=p=>performance.now()-penClosed.at<600&&dist(penClosed.p,p)<20;
const make=()=>Object.assign(document.createElement('canvas'),{width:W,height:H}),tmp=make(),mask=make();
// A browser may drop what is painted there; then it is painted again.
mask.addEventListener('contextrestored',()=>{maskShown='';refresh()});
// What an arrow key is moving; its step is made: one for as long as it is held.
let nudging=null;
// A step that changes the circles too keeps them with it.
const circlesWas=new WeakMap;
function maskNow(circles){const was=copy(m);keepPicked(was);if(circles)circlesWas.set(was,circlesOf(orbs));return was}
function remember(was){nudging=null;historyStack.push(was);if(historyStack.length>70)historyStack.shift();future=[]}
function saveState(circles){remember(maskNow(circles))}
function restore(a,b){if(!a.length)return;const now=maskNow();nudging=null;b.push(now);m=a.pop();pickAsWas();const c=circlesWas.get(m);if(c){circlesWas.set(now,circlesOf(orbs));Object.assign(orbs,copy(c));placeOrbs();orbShow()}sync()}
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
 if(proj.photo&&photo.complete&&photo.naturalWidth&&mode!==1)ctx.drawImage(photo,0,0,W,H);
 $('overlay').hidden=mode!==0;
 // The mask is the costly part, and stays as it is while only the drawing over it changes.
 const wanted=mode+JSON.stringify(m);if(mode!==3&&wanted!==maskShown){maskShown=wanted;render(mask,-1,mode!==1,mode===1,mode===2)}
 if(mode!==3){ctx.globalAlpha=mode===0?+$('opacity').value/100:1;ctx.drawImage(mask,0,0);ctx.globalAlpha=1}
 if(lineShown()){
 let s=choose(),p=s.p.map(xy),u=Math.max(1.3,W/(stage.clientWidth||960))/view.k;
 ctx.beginPath();for(let z of sample(s.p,s.poly))ctx.lineTo(...xy(z));if(s.poly)ctx.closePath();
 // Dark under the white, for a branch in the view where wood is white.
 for(const [color,wide] of [['#111',3],['white',1]]){ctx.strokeStyle=color;ctx.lineWidth=u*wide;ctx.stroke()}
 if(pointsShown())p.forEach(([x,y],i)=>{ctx.beginPath();ctx.arc(x,y,(i===pointNo()?6.4:4)*u,0,7);ctx.fillStyle=i===pointNo()?'#ff7a32':'white';ctx.fill();ctx.strokeStyle='#111';ctx.lineWidth=u*1.4;ctx.stroke()})}
 const loose=stepNo===3&&mode!==3?brokenNow().filter(i=>m.on[m.groups[i].g]):[];
 ctx.lineWidth=Math.max(1.3,W/(stage.clientWidth||960))*2/view.k;ctx.strokeStyle='#ffb454';
 for(const i of loose){const s=m.groups[i];ctx.beginPath();for(const z of polygon(s,m.width[s.g]))ctx.lineTo(...xy(z));ctx.closePath();ctx.stroke()}
 $('brokenCard').hidden=!loose.length;$('brokenNo').textContent=loose.length+(loose.length===1?' contour is':' contours are')+' not connected to the root';
 queueField();showCan();
 const under=canEdit()&&!drag&&hover&&!space?hitAt(pos0(hover.at)):null,said=drawMoved(under);
 drawPen();
 ctx.restore();
 $('stepHint').textContent=pen?(pen.kind==='trunk'?'Click around the trunk. Close it on the first point or with Enter; Esc cancels.':pen.kind==='free'?'Hold the button and trace the branch from the thick end to the tip. A green dot starts on wood; Option turns that off. Esc or V ends drawing.':'Click from the thick end to the tip. Enter or a double-click ends the branch; Esc cancels.'):rooting?'Click the wood where the tree grows from; Esc cancels.':stepNo===3&&!m.groups.length?'No wood drawn yet: start with “Draw trunk”.':said||hints[stepNo-1];
 $('fit').textContent=Math.round(view.k*100)+'%';$('undo').disabled=!(pen&&(pen.p.length||pen.raw||pen.kind!=='free'&&!lasting()))&&!historyStack.length&&!drag?.moved;$('redo').disabled=!!pen&&(!!pen.raw||!!pen.p.length||pen.kind!=='free'&&!lasting())||!future.length;
}
const lasting=()=>!!again[pen?.kind];
// So many pixels of the screen, in mask coordinates.
const onScreen=n=>n*W/(stage.clientWidth||960)/view.k/k();
// Where a branch starts that is pressed at p. The dot shows it and the press takes it.
const startAt=(p,free)=>free?{p,press:p,i:-1,cap:Infinity,free}:branchStart(m,p,onScreen(12),brush.start,attach.fit);
// Is a start connected with the root? On wood that hangs loose it is not, and the first wood of all is where the root goes.
// hung: branches that began loose. That counts until the map with them is computed.
const hung=new WeakSet,holds=from=>from.i<0?!m.groups.some(s=>s.g<2&&m.on[s.g]):!brokenNow().includes(from.i)&&(draftText===latest||!hung.has(m.groups[from.i]));
const penAt=()=>pen.at&&inv([(pen.at[0]-view.x)/view.k,(pen.at[1]-view.y)/view.k]);
// The thickness at both ends. A branch that had to start thinner has no tip thicker than that.
function ends(){const start=Math.min(brush.start,attach.fit&&pen.from?.cap||Infinity);return [start,start<brush.start?Math.min(brush.tip,start):brush.tip]}
// The traced line from its start on. When the start went into the wood, the line follows it there: by all of the way at the start and less and less the farther it has got from the press, so that it has no corner. A hand that trembles on the spot gets nowhere. The tip stays where it was traced.
function traced(){
 const {raw,from}=pen,dx=from.p[0]-from.press[0],dy=from.p[1]-from.press[1],far=[0];for(let i=1;i<raw.length;i++)far.push(Math.max(far[i-1],dist(raw[0],raw[i])));
 const way=Math.min(4*Math.hypot(dx,dy),far.at(-1));if(!way)return raw;
 return raw.map(([x,y],i)=>{const f=Math.max(0,1-far[i]/way);return [x+dx*f,y+dy*f]})
}
// Step 3 with nothing being drawn, in a view that shows the mask: only then do the mouse and the keys change contours.
const canEdit=()=>editing&&stepNo===3&&!pen&&!rooting&&$('mode').selectedIndex!==3;
// What the panel offers for the selection.
function showCan(){const s=choose(),can=canEdit();$('radius').disabled=!can||!s||s.poly||pointNo()<0;$('remove').disabled=!can||!s}
const lineShown=()=>canEdit()&&!!choose()&&$('nodes').checked&&m.on[choose().g],pointsShown=()=>lineShown()&&!picked.hushed;
// The contour a drawing makes. A branch gets thinner along its length.
function penShape(p=pen.p){
 const [start,tip]=pen.kind==='trunk'?[]:ends();
 if(pen.kind==='trunk')return {poly:true,g:0,p};
 if(pen.kind==='free')return {poly:false,g:1,p:pen.raw&&fitStroke(traced(),onScreen(1.5),start,tip)};
 const far=[0];for(let i=1;i<p.length;i++)far.push(far[i-1]+dist(p[i-1],p[i]));
 return {poly:false,g:1,p:p.map(([x,y],i)=>{const t=far[i]/(far.at(-1)||1);return [x,y,start*(1-t)+tip*t]})}
}
function drawPen(){
 const u=Math.max(1.3,W/(stage.clientWidth||960))/view.k;
 if(stepNo===3&&m.root){const [x,y]=xy(m.root);ctx.lineWidth=u*2;ctx.strokeStyle='#ff7a32';ctx.beginPath();ctx.arc(x,y,9*u,0,7);ctx.moveTo(x-15*u,y);ctx.lineTo(x+15*u,y);ctx.moveTo(x,y-15*u);ctx.lineTo(x,y+15*u);ctx.stroke()}
 if(!pen)return;
 if(pen.kind!=='trunk'&&pen.at&&!pen.raw&&!pen.p.length&&!space&&m.groups.length<MAXGROUPS)drawStart(startAt(penAt(),pen.alt),u);
 const free=pen.kind==='free',p=free?penShape().p||[]:pen.at?[...pen.p,penAt()]:pen.p,line=q=>{ctx.beginPath();for(const z of q)ctx.lineTo(...xy(z))};
 ctx.lineWidth=u*1.5;ctx.strokeStyle='#fff';
 if(p.length>1){
  if(pen.kind!=='trunk'){const s=free?{poly:false,g:1,p}:penShape(p);line(polygon(s,m.width[1]));ctx.closePath();ctx.globalAlpha=.4;ctx.fillStyle=colors[1];ctx.fill();ctx.globalAlpha=1}
  line(sample(p.map(([x,y])=>[x,y]),false));ctx.stroke()
 }
 pen.p.map(xy).forEach(([x,y],i)=>{ctx.beginPath();ctx.arc(x,y,(i===0&&pen.kind==='trunk'&&pen.p.length>2?8:4)*u,0,7);ctx.fillStyle=i?'white':'#ff7a32';ctx.fill();ctx.strokeStyle='#111';ctx.lineWidth=u*1.4;ctx.stroke()})
}
// The dot of a branch to come: green on wood, with that wood outlined, amber where it will hang loose, white with Option.
function drawStart(from,u){
 const color=from.free?'#fff':holds(from)?'#5dff8f':'#ffb454',[x,y]=xy(from.p);
 if(from.line){ctx.beginPath();for(const z of from.line)ctx.lineTo(...xy(z));ctx.closePath();ctx.lineWidth=u*1.5;ctx.strokeStyle=color;ctx.stroke()}
 ctx.beginPath();ctx.arc(x,y,6*u,0,7);ctx.fillStyle=color;ctx.fill();ctx.lineWidth=u*1.6;ctx.strokeStyle='#111';ctx.stroke()
}
function penStart(kind){penStop();penClosed.at=-1e9;if(m.groups.length>=MAXGROUPS){say('The mask is full: it holds 150 contours.');return}rooting=false;pen={kind,p:[],at:null};showWork();sync()}
// A tool needs a view that shows what it does.
function showWork(){if($('mode').selectedIndex===1||$('mode').selectedIndex===3){$('mode').selectedIndex=0;syncChips()}}
function penAdd(q){if(pen.p.length>=300)return say('This contour has as many points as it can hold. Finish it with Enter.');pen.p.push(q);refresh()}
function penEnd(){
 const least=pen.kind==='trunk'?3:2;
 if(pen.p.length<least){say(pen.kind==='trunk'?'A trunk needs at least three points.':'A branch needs at least two points.');return}
 if(m.groups.length>=MAXGROUPS){say('The mask is full: it holds 150 contours.');return}
 addDrawn(penShape())
}
function addDrawn(s){
 const loose=!!pen.from&&!holds(pen.from);saveState();const base=s.g?'Branch':'Trunk',names=new Set(m.groups.map(s=>s.n));
 let n=1;while(names.has(base+' '+n)||(n===1&&names.has(base)))n++;
 m.groups.push({n:n===1&&base==='Trunk'?base:base+' '+n,...s});m.on[s.g]=true;pickWhole(m.groups.at(-1));if(loose)hung.add(choose());pen=lasting()?{kind:pen.kind,p:[],at:pen.at,alt:pen.alt}:null;sync()
}
// The button was let go. A press that went nowhere is no branch.
function strokeEnd(){
 const raw=pen.raw,least=8*W/(stage.clientWidth||960)/view.k;
 const {p,press}=pen.from,tip=raw.at(-1),back=(tip[0]-press[0])*(tip[0]-p[0])+(tip[1]-press[1])*(tip[1]-p[1])<0&&raw.every(q=>dist(q,press)<dist(p,press));
 // Nor is one that ended before it reached the start in the wood.
 if(back||[raw,traced()].some(l=>!l.some(p=>dist(xy(p),xy(l[0]))>=least))){strokeDrop();return say('Hold the button and trace the branch. To click it point by point, take the Pen (P).')}
 const s=penShape();pen.raw=null;addDrawn(s)
}
// The line goes, the tool stays.
function strokeDrop(){if(!pen?.raw)return false;pen.raw=drag=null;sync();return true}
// What moves together: a point, or a contour with its twigs, or that contour alone. All of it is settled when the move begins. A root that was set on this wood goes along.
function partsOf(s,i,alone){
 if(i>=0)return {all:[s],i,root:null};
 const all=alone||s.g>1?[s]:familyOf(m,s),on=m.root&&s.g<2?woodNear(m,m.root,0):null;
 return {all,i,root:on&&all.includes(m.groups[on.i])?[...m.root]:null}
}
// Moves the parts to so far from where they were (old), in mask coordinates.
function moveParts({all,i,root},old,x,y){
 all.forEach((s,n)=>s.p.forEach((v,j)=>{if(i<0||j===i){v[0]=old[n][j][0]+x;v[1]=old[n][j][1]+y}}));if(root)m.root=[root[0]+x,root[1]+y]
}
// What is being dragged goes back to where it was, and nothing is left of the drag.
function dragDrop(){if(!drag?.old)return false;const {parts,old}=drag;drag=null;moveParts(parts,old,0,0);sync();return true}
// The drag is over. Only one that changed something is a step to undo.
function dragEnd(){const {parts,old,was,moved}=drag;drag=null;if(!moved)picked.hushed=false;if(JSON.stringify(parts.all.map(s=>s.p))!==JSON.stringify(old))remember(was);sync()}
// Leaving the step keeps what can be kept.
function penStop(){dragDrop();if(!pen&&!rooting)return;strokeDrop();rooting=false;if(pen&&pen.p.length>=(pen.kind==='trunk'?3:2))penEnd();pen=null;sync()}
function penCancel(){if(strokeDrop())return;pen=null;rooting=false;sync()}
function refresh(){if(!busy){busy=true;requestAnimationFrame(draw)}}
// The zone its two sliders work on: that of the selection, else the branches.
const zone=()=>choose()?.g??1;
function sync(){
 normalizeSelection();const s=choose(),i=pointNo(),z=zone(),point=s&&!s.poly&&i>=0,byHand=!!pen&&pen.kind!=='trunk',one=pen?.kind==='trunk'||pen?.kind==='branch';
 const list=$('branch');if(list.length!==m.groups.length||m.groups.some((s,i)=>list.options[i].text!==s.n))list.replaceChildren(...m.groups.map((s,i)=>new Option(s.n,i)));m.groups.forEach((s,i)=>list.options[i].disabled=!m.on[s.g]);$('branchNo').textContent=selectionText();$('remove').textContent='Remove '+(s?i>=0&&spare(s)?'point':kindOf(s):'point');$('zoneName').textContent='Whole zone · '+labels[z];$('branch').selectedIndex=m.groups.indexOf(s);
 labels.forEach((_,i)=>$('g'+i).checked=m.on[i]);
 for(let [n,v,unit] of [['width',m.width[z]*100,'%'],['edge',m.edge[z],' px'],['radius',point?s.p[i][2]:0,' px'],['startR',brush.start,' px'],['tipR',brush.tip,' px'],['dx',m.dx,' px'],['dy',m.dy,' px'],['zoom',m.zoom*100,'%'],['opacity',+$('opacity').value,'%']]){
 $(n).value=v;$(n+'O').textContent=n==='radius'&&!point?'—':+v.toFixed(1)+unit}
 $('radiusBox').hidden=!!pen;$('brushBox').hidden=!byHand;$('penDone').hidden=$('penNote').hidden=!one;$('penWord').textContent=one?'Cancel':'Stop drawing';$('again').checked=lasting();$('fitParent').checked=attach.fit;$('drawTools').hidden=!!pen;$('penTools').hidden=!pen;$('branchBox').hidden=!!pen;$('zonesCard').hidden=$('zoneCard').hidden=stepNo!==3||!!pen;$('setRoot').disabled=!!pen||!m.groups.length;$('rootAuto').hidden=!m.root;active('setRoot',rooting);$('width').disabled=$('edge').disabled=!m.groups.length||!!pen;showCan();
 refresh()
}
labels.forEach((s,i)=>{let l=document.createElement('label');l.className='sw';l.style.color=colors[i];l.innerHTML='<input type="checkbox" id="g'+i+'">'+s;$('groups').append(l);$('g'+i).onchange=e=>{saveState();m.on[i]=e.target.checked;sync()};if(i===3)l.style.display='none'});
// How the mask was before a slider was touched. It becomes a step with the first change, so a touch alone is none.
let maskBefore=null;
for(let n of ['width','edge','radius','startR','tipR','dx','dy','zoom','opacity']){
 let a=$(n);const own=['opacity','startR','tipR'].includes(n),keep=()=>{maskBefore=own?null:maskNow()};a.onpointerdown=keep;a.onkeydown=e=>{if(/^(Arrow|Page|Home|End)/.test(e.code)&&!e.repeat)keep()};
 a.oninput=()=>{const s=choose(),v=+a.value;if(n==='radius'&&!canEdit())return sync();if(maskBefore){remember(maskBefore);maskBefore=null}if(n==='width')m.width[zone()]=v/100;else if(n==='edge')m.edge[zone()]=v;else if(n==='radius'){if(canEdit()&&s?.p[pointNo()]&&!s.poly)s.p[pointNo()][2]=v}else if(n==='startR'||n==='tipR'){brush[n==='tipR'?'tip':'start']=v;keepBrush()}else if(!own)m[n]=n==='zoom'?v/100:v;sync()}
}
$('branch').onchange=e=>{pickWhole(m.groups[e.target.value]);sync()};
// The row that is chosen already sends no change.
$('branch').onclick=()=>{if(picked.hushed){picked.hushed=false;sync()}};$('mode').onchange=sync;$('nodes').onchange=()=>{picked.hushed=false;sync()};
function pointer(e){let b=stage.getBoundingClientRect();return [(e.clientX-b.left)*W/b.width,(e.clientY-b.top)*H/b.height]}
const pos0=([x,y])=>[(x-view.x)/view.k,(y-view.y)/view.k],pos=e=>pos0(pointer(e));
function dist(a,b){return Math.hypot(a[0]-b[0],a[1]-b[1])}
// So many pixels of the screen, in the picture.
const onView=n=>n*W/(stage.clientWidth||960)/view.k;
// What was selected before the first press of what may become a double-click, and whether that press could edit: a double-click on a line is meant for that contour, also where the first press selected another. Which press is a first one the system says, with its own time for a double-click.
let beforePress={s:null,edit:false},pressed=beforePress;
stage.onmousedown=e=>{if(e.detail===1)pressed=beforePress};
// The point of the selected contour under a place in the picture, or −1. Points that are not shown cannot be taken. The selected one is larger, and so is its reach.
function pointAt(p){
 if(!pointsShown())return -1;
 let best=1,at=-1;choose().p.forEach((v,i)=>{const d=dist(xy(v),p)/onView(i===pointNo()?8:6);if(d<=best){best=d;at=i}});return at
}
// What a press at a place in the picture takes: a point (i) of the selected contour, a contour (s), or null. The outline under the pointer and the press both ask here.
function hitAt(p){
 const i=pointAt(p);if(i>=0)return {s:choose(),i};
 const s=contourAt(m,inv(p),onScreen(6));return s&&{s,i:-1}
}
// Where the pointer is, in pixels of the picture, and whether Option is held.
let hover=null;
// Outlines what would move, or what moves, and shows by the pointer what a press does. Returns what the line under the picture says.
function drawMoved(under){
 const on=drag?.old?drag.parts:under&&partsOf(under.s,under.i,hover.alt),cursor=!canEdit()?'':drag?.view||space?'grab':drag?.old?'grabbing':!on?'default':on.i>=0?'pointer':'grab';
 if(stage.style.cursor!==cursor)stage.style.cursor=cursor;
 if(!on||on.i>=0)return '';
 const u=Math.max(1.3,W/(stage.clientWidth||960))/view.k;
 // Light blue over a wider dark line: it shows on the photo, on black, on a white mask and over its white outlines.
 on.all.forEach((s,n)=>{ctx.beginPath();for(const z of shapeOf(s,m.width[s.g]).line)ctx.lineTo(...xy(z));ctx.closePath();for(const [color,wide] of [['#111',n?3:5],['#4cc8ff',n?1.4:2.4]]){ctx.strokeStyle=color;ctx.lineWidth=u*wide;ctx.stroke()}});
 if(drag)return '';
 const [s]=on.all,twigs=s.g>1?0:familyOf(m,s).length-1;
 return s.n+(!twigs?' · drag to move it.':on.all.length>1?' · '+twigs+' attached. Drag to move them together; hold ⌥ to move it alone.':' · moves alone; '+twigs+' attached stay'+(twigs===1?'s':'')+'.')
}
// The contour under a point in mask coordinates, or −1.
function hitContour(z,zones=[0,1,2,3]){for(const g of zones)for(const [i,s] of m.groups.entries())if(m.on[g]&&s.g===g&&ctx.isPointInPath(new Path2D(shapePath(s,m.width[g])),...z))return i;return -1}
stage.onpointerdown=e=>{
 stage.focus();stage.setPointerCapture(e.pointerId);let p=pos(e);nudging=null;hover={at:pointer(e),alt:e.altKey};beforePress={s:choose(),edit:canEdit()};
 if(space||e.button===1){drag={a:pointer(e),view:{...view}};return}
 // The second press of a double-click that closed a trunk is not an edit of it.
 if(e.button!==0||sameClick(p)||($('mode').selectedIndex===3&&!pen&&!rooting))return;
 if(pen?.kind==='free'){if(m.groups.length>=MAXGROUPS)return say('The mask is full: it holds 150 contours.');pen.from=startAt(inv(p),e.altKey);pen.raw=[inv(p)];drag={stroke:true};sync();return}
 const limit=14*W/(stage.clientWidth||960)/view.k;
 if(pen){
  if(pen.kind==='trunk'&&pen.p.length>2&&dist(xy(pen.p[0]),p)<limit){penEnd();penClosed={at:performance.now(),p}}
  else if(pen.kind==='branch'&&!pen.p.length){pen.from=startAt(inv(p),e.altKey);penAdd(pen.from.p)}
  // The second press of a double-click is no second point, also when the first one moved into the wood.
  else if(!pen.p.length||dist(xy(pen.p.at(-1)),p)>limit/3&&!(pen.p.length===1&&pen.from&&dist(xy(pen.from.press),p)<=limit/3))penAdd(inv(p));
  return
 }
 if(rooting){if(hitContour(inv(p),[0,1])<0)return say('That is not on the wood. Click the trunk or a branch.');saveState();m.root=inv(p).map(v=>Math.round(v*10)/10);rooting=false;sync();return}
 if(!canEdit())return;
 const hit=hitAt(p);if(!hit){pickNone();sync();return}
 if(hit.i>=0)pickPoint(hit.s,hit.i);else pickWhole(hit.s,hit.s!==choose()||picked.hushed);
 const parts=partsOf(hit.s,hit.i,e.altKey);drag={a:inv(p),from:p,parts,old:copy(parts.all.map(s=>s.p)),was:maskNow()};sync()
};
stage.onpointermove=e=>{
 let p=pos(e);$('loc').textContent='X '+Math.round(p[0])+'   Y '+Math.round(p[1]);if(pen){pen.at=drag&&!drag.stroke?null:pointer(e);pen.alt=e.altKey;refresh()}hover={at:pointer(e),alt:e.altKey};if(!drag){if(canEdit())refresh();return}
 // Every place the mouse has been, also those between two frames.
 if(drag.stroke){if(!pen?.raw){drag=null;return}
  // The button was let go where the page did not hear of it.
  if(!e.buttons){drag=null;return strokeEnd()}
  const all=e.getCoalescedEvents?.()||[];pen.raw.push(...(all.length?all:[e]).map(e=>inv(pos(e))));refresh();return}
 if(drag.view){let a=pointer(e);view.x=drag.view.x+a[0]-drag.a[0];view.y=drag.view.y+a[1]-drag.a[1]}
 else{
  if(!e.buttons)return dragEnd();
  // A hand that only clicks moves a little too.
  if(!drag.moved&&dist(p,drag.from)<onView(3))return;
  const q=inv(p),{a}=drag;if(!drag.moved)pressed={s:null,edit:false};drag.moved=true;moveParts(drag.parts,drag.old,q[0]-a[0],q[1]-a[1])
 }
 refresh()
};
stage.onpointerup=()=>{if(drag?.old)return dragEnd();const stroke=drag?.stroke;drag=null;if(stroke&&pen?.raw)strokeEnd()};stage.onpointercancel=()=>{if(!strokeDrop()&&!dragDrop())drag=null};stage.onpointerleave=()=>{hover=null;if(pen)pen.at=null;refresh()};
stage.ondblclick=e=>{if(pen){if(pen.kind!=='free')penEnd();return}if(sameClick(pos(e))||!canEdit()||!pressed.edit||!$('nodes').checked)return;let q=inv(pos(e)),{s}=pressed,best=Infinity,j=0;if(!s||!m.groups.includes(s)||!m.on[s.g])return;
 const was=nearestOn(q,sample(s.p,s.poly),s.poly).d<=onScreen(6);
 if(!was&&s!==choose()||s.p.some((v,i)=>dist(xy(v),pos(e))<=onView(s===choose()&&i===pointNo()?8:6)))return;
 for(let i=0;i<s.p.length-(s.poly?0:1);i++){let a=s.p[i],b=s.p[(i+1)%s.p.length],dx=b[0]-a[0],dy=b[1]-a[1],t=Math.max(0,Math.min(1,((q[0]-a[0])*dx+(q[1]-a[1])*dy)/(dx*dx+dy*dy||1))),d=dist(q,[a[0]+dx*t,a[1]+dy*t]);if(d<best){best=d;j=i}}
 if(!was&&best>36/view.k)return;saveState();if(!s.poly)q.push((s.p[j][2]+s.p[j+1][2])/2);s.p.splice(j+1,0,q);pickPoint(s,j+1);sync()};
function zoom(f,p=[960,540]){let K=Math.min(9,Math.max(1,view.k*f));view.x=p[0]-(p[0]-view.x)*K/view.k;view.y=p[1]-(p[1]-view.y)*K/view.k;view.k=K;if(K===1)view.x=view.y=0;refresh()}
stage.onwheel=e=>{e.preventDefault();zoom(e.deltaY<0?1.14:1/1.14,pointer(e))};$('fit').onclick=()=>zoom(.01);$('plus').onclick=()=>zoom(1.4);$('minus').onclick=()=>zoom(.71);
$('undo').onclick=()=>{if(strokeDrop()||dragDrop())return;if(pen?.p.length)pen.p.pop();else if(!pen||pen.kind==='free'||lasting())return restore(historyStack,future);else pen=null;sync()};// A button of the header that was clicked must not keep the keys: Enter would press it again, and lift Blackout.
document.querySelector('header').addEventListener('click',e=>{if(e.detail)e.target.closest('button')?.blur()});
for(const id of ['undo','redo','minus','plus','fit'])$(id).addEventListener('click',()=>$(id).blur());$('redo').onclick=()=>{if(!drag?.old)restore(future,historyStack)};
$('remove').onclick=()=>{const s=choose();if(!s||!canEdit()||drag?.old)return;saveState();if(pointNo()>=0&&spare(s))s.p.splice(pointNo(),1);else{m.groups.splice(m.groups.indexOf(s),1);pickNone();say('“'+s.n+'” removed. Undo brings it back.')}sync()};
for(const [id,run] of [['drawTrunk',()=>penStart('trunk')],['drawBranch',()=>penStart('free')],['drawPen',()=>penStart('branch')],['penDone',penEnd],['penDrop',penCancel],['setRoot',()=>{rooting=!rooting;if(rooting)showWork();sync()}],['rootAuto',()=>{saveState();m.root=null;sync()}]])$(id).onclick=()=>{$(id).blur();run()};
/* Cutout: a closed contour inside which the background is not drawn. */$('newCut').onclick=()=>{if(m.groups.length>=MAXGROUPS)return say('The mask is full: it holds 150 contours.');showWork();saveState();let [x,y]=inv([(960-view.x)/view.k,(540-view.y)/view.k]);m.groups.push({n:'Cutout '+(m.groups.filter(s=>s.cut).length+1),poly:true,g:2,cut:true,p:[0,1,2,3,4,5,6,7].map(i=>[Math.round(x+150*Math.cos(i*Math.PI/4)),Math.round(y+110*Math.sin(i*Math.PI/4))])});m.on[2]=true;pickWhole(m.groups.at(-1));sync()};
// Is a button of the mouse down? And was the last press on the picture? Only then Tab belongs to it: whoever came with Tab goes on with Tab.
let mouseDown=false,onPicture=false,away=false;
addEventListener('pointerdown',e=>{mouseDown=true;onPicture=e.target===stage||gpu.parentElement.contains(e.target)&&!e.target.closest('#orbBar')},true);
for(const type of ['pointerup','pointercancel'])addEventListener(type,()=>mouseDown=false,true);
addEventListener('blur',()=>{mouseDown=false;away=true;hover=null;strokeDrop();dragDrop();refresh()});
addEventListener('pointermove',e=>{if(!e.buttons)mouseDown=false},true);
// Coming back from another program gives the picture its focus again, and that is nobody's Tab.
addEventListener('focusin',e=>{if(!mouseDown&&!(away&&e.target===stage))onPicture=false;away=false});
function showPanel(on){
 document.body.classList.toggle('wide',!on);$('panelBtn').setAttribute('aria-expanded',on);$('panelTxt').textContent=on?'Hide panel':'Show panel';refresh()
}
$('panelBtn').onclick=()=>{$('panelBtn').blur();showPanel(document.body.classList.contains('wide'))};
for(const type of ['keydown','keyup'])addEventListener(type,e=>{if(e.key!=='Alt')return;if(pen)pen.alt=type==='keydown';if(hover)hover.alt=type==='keydown';refresh()});
$('fitParent').onchange=()=>{attach.fit=$('fitParent').checked;keepBrush();$('fitParent').blur();refresh()};
$('again').onchange=()=>{if(pen?.kind in again)again[pen.kind]=$('again').checked;keepBrush();$('again').blur();refresh()};
// The tools by letter. A drawing under way ends as when the step is changed: it stays if it has points enough.
const tools={KeyV:'',KeyT:'drawTrunk',KeyD:'drawBranch',KeyP:'drawPen',KeyC:'newCut',KeyR:'setRoot'};
function toolKey(code){
 const was=rooting;penStop();if(!tools[code]||code==='KeyR'&&was)return;
 if(stepNo!==3)setStep(3);$(tools[code]).click()
}
function mapKey(e){if((e.metaKey||e.ctrlKey)&&e.code==='KeyZ'){if(e.target.type==='text')return;e.preventDefault();$(e.shiftKey?'redo':'undo').click();return}
 // Keys in a name, a dialog or an open panel of the header are meant for that.
 const elsewhere=e.target.type==='text'||!!document.querySelector('dialog[open],.projPanel:not([hidden])');
 if((pen||rooting)&&e.code==='Escape'&&!e.repeat&&!elsewhere){penCancel();return}
 if(e.code==='Escape'&&!e.repeat&&!elsewhere){if(!dragDrop()&&canEdit()){pickNone();sync()}return}
 if(pen&&pen.kind!=='free'&&(e.code==='Enter'||e.code==='NumpadEnter')&&!elsewhere&&!e.target.closest?.('#penTools,header')){e.preventDefault();penEnd();return}
 // From a slider or a list too, but never in the middle of a drag, which would go on with another contour.
 if(!elsewhere&&!e.metaKey&&!e.ctrlKey&&!e.altKey&&!e.shiftKey){
  if(e.code in tools||e.code==='KeyF'){e.preventDefault();if(e.repeat||mouseDown)return;if(e.code==='KeyF')$('fit').click();else toolKey(e.code);return}
  // Without points, contours are only moved.
  if(e.code==='KeyM'){e.preventDefault();if(e.repeat||mouseDown)return;const was=pen||rooting||stepNo!==3;penStop();if(stepNo!==3)setStep(3);if(!was||$('nodes').checked)$('nodes').click();return}
  if(e.code==='Tab'&&onPicture){e.preventDefault();if(!e.repeat&&!mouseDown)$('panelBtn').click();return}
 }
 if(e.code==='Space'&&e.target.type==='range'){e.preventDefault();space=true;return}
 if(e.target.tagName==='INPUT'||e.target.tagName==='SELECT')return;
 if(pen&&(e.key==='Delete'||e.key==='Backspace')){if(pen.p.length||pen.kind!=='free'&&!lasting())$('undo').click();return}
 if(e.code==='Space'){e.preventDefault();space=true}if(!canEdit()||drag)return;
 if(e.key.startsWith('Arrow')&&choose()){
  e.preventDefault();if(!e.repeat||nudging?.parts.all[0]!==choose()||nudging.parts.i!==pointNo()){saveState();const parts=partsOf(choose(),pointNo(),e.altKey);nudging={parts,old:copy(parts.all.map(s=>s.p)),x:0,y:0}}const l=(e.shiftKey?10:1)/k(),x=Number(e.key==='ArrowRight')-Number(e.key==='ArrowLeft'),y=Number(e.key==='ArrowDown')-Number(e.key==='ArrowUp');
  nudging.x+=x*l;nudging.y+=y*l;moveParts(nudging.parts,nudging.old,nudging.x,nudging.y);refresh()
 }
 // Held down, the key takes spare points of the contour it began with, and nothing else.
 if(e.key==='Delete'||e.key==='Backspace'){const s=choose();if(!e.repeat)thinning=s;if(!e.repeat||s&&s===thinning&&pointNo()>=0&&spare(s))$('remove').click()}}
let thinning=null;
addEventListener('keyup',e=>{if(e.key.startsWith('Arrow'))nudging=null});
// Enter held on a button would press it again and again.
addEventListener('keydown',e=>{if(e.repeat&&(e.code==='Enter'||e.code==='NumpadEnter')&&e.target.closest?.('button'))e.preventDefault()},true);
function download(blob,name){if(bridge){saveNative(blob,name);return;}let a=document.createElement('a');a.download=name;a.href=URL.createObjectURL(blob);a.click();setTimeout(()=>URL.revokeObjectURL(a.href),30000);say('Exported · '+name)}
$('save').onclick=()=>download(new Blob([JSON.stringify(m)],{type:'application/json'}),'Tree-Map.json');
$('load').onchange=e=>openInput(e.target);
for(let id of ['png','bw','svg'])$(id).onclick=()=>{let g=$('what').selectedIndex-1,n='mask_'+['all','trunk','branches','crown','fringe'][g+1];
 if(id==='svg'){let t=copy(m);if(g>=0)t.on[g]=true;download(new Blob([svg(t,g)],{type:'image/svg+xml'}),n+'.svg');return}
 let out=make();render(out,g,false,id==='bw',false,true);out.toBlob(b=>download(b,n+(id==='bw'?'_bw':'')+'.png'))};
