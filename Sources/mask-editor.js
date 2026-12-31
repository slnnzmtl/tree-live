const initial=/*include:geometry.json*/, $=id=>document.getElementById(id), W=1920,H=1080,stage=$('stage'),ctx=stage.getContext('2d'),photo=new Image,colors=['#ff7167','#bdff57','#4cdfff','#c493ff'],labels=['Trunk','Branches','Cutout','Periphery'],copy=x=>JSON.parse(JSON.stringify(x));
let m=copy(initial),historyStack=[],future=[],drag=null,space=false,projection=null,view={x:0,y:0,k:1},busy=false;
const k=()=>m.zoom*.9375,xy=([x,y])=>[(x-1024)*k()+960+m.dx,(y-640)*k()+540+m.dy],inv=([x,y])=>[(x-960-m.dx)/k()+1024,(y-540-m.dy)/k()+640];
// A contour being drawn: its kind and the points so far, in mask coordinates. It joins the mask, and with it the output, when it is finished. Kinds: trunk and branch are clicked point by point; free is traced with the button held, and raw is that line while it lasts. rooting: the next click sets the root.
// brush is the thickness of a branch at its start and its tip. again: the tool stays after a branch. attach.fit: a branch starts thinner than the wood it grows from. All are of this Mac, not of the project.
// at is where the pointer is, in pixels of the picture, and alt whether Option is held, which turns off what branchStart() does; from is what it gave for the first point. shift: Shift is held, for steps of 45°.
const BRUSH='treelive2.draw',brush={start:16,tip:5},again={free:true,branch:false},attach={fit:true};
try{const o=JSON.parse(localStorage.getItem(BRUSH));for(const n in brush)if(o?.[n]>=1&&o[n]<=70)brush[n]=+o[n];for(const from of [again,attach])for(const n in from)if(typeof o?.[n]==='boolean')from[n]=o[n]}catch{}
const keepBrush=()=>{try{localStorage.setItem(BRUSH,JSON.stringify({...brush,...again,...attach}))}catch{}};
const brushes=[['Limb',28,12],['Branch',16,5],['Twig',7,2]];
let pen=null,maskShown='',rooting=false,penClosed={at:-1e9,p:[0,0]};
const MAXGROUPS=150,sameClick=p=>performance.now()-penClosed.at<600&&dist(penClosed.p,p)<20;
const make=()=>Object.assign(document.createElement('canvas'),{width:W,height:H}),tmp=make(),mask=make();
// A browser may drop what is painted there; then it is painted again.
mask.addEventListener('contextrestored',()=>{maskShown='';refresh()});
// What an arrow key is moving; its step is made: one for as long as it is held.
let nudging=null;
// A step that changes the circles too keeps them with it.
const circlesWas=new WeakMap;
function maskNow(circles){const was=copy(m);keepPicked(was);palmsWas.set(was,copy(palms));if(circles)circlesWas.set(was,circlesOf(orbs));return was}
function remember(was){nudging=null;historyStack.push(was);if(historyStack.length>70)historyStack.shift();future=[]}
function saveState(circles){remember(maskNow(circles))}
function restore(a,b){if(!a.length)return;const now=maskNow();nudging=null;b.push(now);m=a.pop();palms=copy(palmsWas.get(m)??null);pickAsWas();const c=circlesWas.get(m);if(c){circlesWas.set(now,circlesOf(orbs));Object.assign(orbs,copy(c));placeOrbs();orbShow()}sync()}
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
 const wanted=mode+JSON.stringify(m);if(palms)maskShown='';else if(mode!==3&&wanted!==maskShown){maskShown=wanted;render(mask,-1,mode!==1,mode===1,mode===2)}
 if(palms&&mode!==3)palmPaint(mode);else if(mode!==3){ctx.globalAlpha=mode===0?+$('opacity').value/100:1;ctx.drawImage(mask,0,0);ctx.globalAlpha=1}
 if(lineShown()){
 const u=Math.max(1.3,W/(stage.clientWidth||960))/view.k,boxed=drag?.box&&drag.moved?inBox():null;
 for(const s of picked.all.size?picked.all.keys():[choose()]){
  ctx.beginPath();for(let z of sample(s.p,s.poly))ctx.lineTo(...xy(z));if(s.poly)ctx.closePath();
  // Dark under the white, for a branch in the view where wood is white.
  for(const [color,wide] of [['#111',3],['white',1]]){ctx.strokeStyle=color;ctx.lineWidth=u*wide;ctx.stroke()}
  if(pointsShown())s.p.forEach((v,i)=>{if(!boxed?.get(s)?.has(i))drawPoint(v,isPicked(s,i)&&(!boxed||drag.shift),u)})
 }}
 drawBox();
 const loose=stepNo===3&&mode!==3?brokenNow().filter(i=>m.on[m.groups[i].g]):[];
 ctx.lineWidth=Math.max(1.3,W/(stage.clientWidth||960))*2/view.k;ctx.strokeStyle='#ffb454';
 for(const i of loose){const s=m.groups[i];ctx.beginPath();for(const z of polygon(s,m.width[s.g]))ctx.lineTo(...xy(z));ctx.closePath();ctx.stroke()}
 $('brokenCard').hidden=!loose.length;$('brokenNo').textContent=loose.length+(loose.length===1?' contour is':' contours are')+' not connected to the root';
 queueField();showCan();
 const under=canEdit()&&!drag&&hover&&!space?hitAt(pos0(hover.at)):null,said=drawMoved(under);
 drawPen();palmPaintTool();
 ctx.restore();
 $('stepHint').textContent=palms&&palmHint()&&stepNo===3?palmHint():pen?(pen.kind==='trunk'?'Click around the trunk; drag a point to move it, Shift for 45°. Close it on the first point or with Enter; Esc cancels.':pen.kind==='free'?'Hold the button and trace the branch from the thick end to the tip. A green dot starts on wood; Option turns that off. Esc or V ends drawing.':'Click from the thick end to the tip; drag a point to move it, Shift for 45°. Enter or a double-click ends the branch; Esc cancels.'):rooting?'Click the wood where the tree grows from; Esc cancels.':stepNo===3&&!m.groups.length?palms?'No palms drawn yet: start with “Draw leaf” or “Draw trunk”.':'No wood drawn yet: start with “Draw trunk”.':said||(palms?palmHints:hints)[stepNo-1];
 $('fit').textContent=Math.round(view.k*100)+'%';$('undo').disabled=!(pen&&(pen.p.length||pen.raw||pen.kind!=='free'&&!lasting()))&&!palmTool&&!historyStack.length&&!drag?.moved;$('redo').disabled=!!pen&&(!!pen.raw||!!pen.p.length||pen.kind!=='free'&&!lasting())||!future.length;
}
function drawPoint(v,on,u){const [x,y]=xy(v);ctx.beginPath();ctx.arc(x,y,(on?6.4:4)*u,0,7);ctx.fillStyle=on?'#ff7a32':'white';ctx.fill();ctx.strokeStyle='#111';ctx.lineWidth=u*1.4;ctx.stroke()}
// The points inside the box that is being drawn, by contour. Of what can be seen and is not locked all count, selected or not.
function inBox(){
 const [a,b]=drag.box,[c,d]=drag.to,l=new Map;
 for(const s of seen())if(!s.lock){const on=new Set;s.p.forEach((v,i)=>{const [x,y]=xy(v);if(x>=Math.min(a,c)&&x<=Math.max(a,c)&&y>=Math.min(b,d)&&y<=Math.max(b,d))on.add(i)});if(on.size)l.set(s,on)}
 return l
}
// The box around several selected points, and the place of its handle: over it, or under it where the view ends, and always in the view.
function pickBox(){
 if(!many()||!pointsShown())return null;
 let a=Infinity,b=Infinity,c=-Infinity,d=-Infinity;for(const [s,l] of picked.all)for(const i of l){const [x,y]=xy(s.p[i]);a=Math.min(a,x);b=Math.min(b,y);c=Math.max(c,x);d=Math.max(d,y)}
 const pad=onView(12),out=onView(18),edge=onView(14),[l,t]=pos0([0,0]),[r,e]=pos0([W,H]);a-=pad;b-=pad;c+=pad;d+=pad;
 const y=b-out>=t+edge?b-out:d+out;return {a,b,c,d,at:[Math.max(l+edge,Math.min(r-edge,(a+c)/2)),Math.max(t+edge,Math.min(e-edge,y))]}
}
function drawBox(){
 if(!canEdit())return;const u=Math.max(1.3,W/(stage.clientWidth||960))/view.k,pulled=drag?.box&&drag.moved;
 const dashed=(x,y,w,h)=>{for(const [color,wide] of [['#111',3],['#ff7a32',1.4]]){ctx.strokeStyle=color;ctx.lineWidth=u*wide;ctx.setLineDash(wide>2?[]:[6*u,4*u]);ctx.strokeRect(x,y,w,h)}ctx.setLineDash([])};
 if(pulled){for(const [s,l] of inBox())for(const i of l)drawPoint(s.p[i],true,u);const [a,b]=drag.box,[c,d]=drag.to;dashed(Math.min(a,c),Math.min(b,d),Math.abs(c-a),Math.abs(d-b));return}
 const box=drag?.box?null:pickBox();if(!box)return;
 dashed(box.a,box.b,box.c-box.a,box.d-box.b);const [x,y]=box.at;
 ctx.beginPath();ctx.arc(x,y,10*u,0,7);ctx.fillStyle='#ff7a32';ctx.fill();ctx.strokeStyle='#111';ctx.lineWidth=u*1.6;ctx.stroke();
 // Four arrows.
 ctx.beginPath();for(const [i,j] of [[1,0],[0,1],[-1,0],[0,-1]]){ctx.moveTo(x,y);ctx.lineTo(x+i*6*u,y+j*6*u);ctx.moveTo(x+(i*4-j*2)*u,y+(j*4-i*2)*u);ctx.lineTo(x+i*6*u,y+j*6*u);ctx.lineTo(x+(i*4+j*2)*u,y+(j*4+i*2)*u)}ctx.stroke()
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
// q, or with Shift the place nearest to it that lies in steps of 45° from the point before.
function straight(q,before,on){
 if(!on||!before)return q;const [x,y]=before,a=Math.round(Math.atan2(q[1]-y,q[0]-x)*4/Math.PI)*Math.PI/4,l=(q[0]-x)*Math.cos(a)+(q[1]-y)*Math.sin(a);
 return [x+l*Math.cos(a),y+l*Math.sin(a)]
}
// The placed point under p, in pixels of the picture, or -1; and whether a click there adds a point. Just beside the last one it does, but a drag there moves that one. The first counts where it was pressed too, as it may have moved into the wood.
function penHit(p){
 let best=onView(6),i=-1;const last=pen.p.length-1;
 pen.p.forEach((v,j)=>{const d=Math.min(dist(xy(v),p),!last&&pen.from?dist(xy(pen.from.press),p):Infinity);if(d<=best){best=d;i=j}});
 return {i,add:i<0||i===last&&best>onView(3)}
}
// The thickness at both ends. A branch that had to start thinner has no tip thicker than that.
function ends(from=pen.from){const start=Math.min(brush.start,attach.fit&&from?.cap||Infinity);return [start,start<brush.start?Math.min(brush.tip,start):brush.tip]}
// The traced line from its start on. When the start went into the wood, the line follows it there: by all of the way at the start and less and less the farther it has got from the press, so that it has no corner. A hand that trembles on the spot gets nowhere. The tip stays where it was traced.
function traced(){
 const {raw,from}=pen,dx=from.p[0]-from.press[0],dy=from.p[1]-from.press[1],far=[0];for(let i=1;i<raw.length;i++)far.push(Math.max(far[i-1],dist(raw[0],raw[i])));
 const way=Math.min(4*Math.hypot(dx,dy),far.at(-1));if(!way)return raw;
 return raw.map(([x,y],i)=>{const f=Math.max(0,1-far[i]/way);return [x+dx*f,y+dy*f]})
}
// Step 3 with nothing being drawn, in a view that shows the mask: only then do the mouse and the keys change contours.
const canEdit=()=>editing&&stepNo===3&&!pen&&!palmTool&&!rooting&&$('mode').selectedIndex!==3;
// What the panel offers for the selection.
// The radii the slider works on: of the selected points, or of a whole branch. value is what it shows: that of the point the panel speaks of, or the largest of the branch. Outlines have none.
function radii(){
 const s=choose(),i=pointNo(),whole=!!s&&i<0,list=whole?s.poly?[]:s.p.map(v=>[v,v[2]]):[...picked.all].flatMap(([c,l])=>c.poly?[]:[...l].map(i=>[c.p[i],c.p[i][2]]));
 return {picked,whole,list,value:!list.length?0:whole?Math.max(...list.map(v=>v[1])):s.poly?list.at(-1)[1]:s.p[i][2]}
}
// Several points get thicker by the same amount, a whole branch in proportion, so that it keeps its taper. It counts from where the slider was taken, so one that went to the end and back is as it was.
let radiiFrom=null;
function setRadii(v){
 if(radiiFrom?.picked!==picked)radiiFrom=radii();const {whole,list,value}=radiiFrom;
 for(const [p,was] of list)p[2]=Math.max(1,Math.min(70,Math.round((whole&&value?was*v/value:was+v-value)*100)/100))
}
function showCan(){const s=choose(),can=canEdit();$('radius').disabled=!can||!s||s.lock||!radii().list.length;$('remove').disabled=!can||!s||!!s.lock;$('lock').disabled=!can||!s}
const lineShown=()=>canEdit()&&!!choose()&&$('nodes').checked&&m.on[choose().g],pointsShown=()=>lineShown()&&!picked.hushed&&!choose().lock;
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
 const free=pen.kind==='free',q=penAt(),hit=!free&&q?penHit(xy(q)):{i:drag?.pen===pen?drag.i:-1},p=free?penShape().p||[]:hit.add?[...pen.p,straight(q,pen.p.at(-1),pen.shift)]:pen.p,line=l=>{ctx.beginPath();for(const z of l)ctx.lineTo(...xy(z))};
 ctx.lineWidth=u*1.5;ctx.strokeStyle='#fff';
 if(p.length>1){
  if(pen.kind!=='trunk'){const s=free?{poly:false,g:1,p}:penShape(p);line(polygon(s,m.width[1]));ctx.closePath();ctx.globalAlpha=.4;ctx.fillStyle=colors[1];ctx.fill();ctx.globalAlpha=1}
  line(sample(p.map(([x,y])=>[x,y]),false));ctx.stroke()
 }
 pen.p.map(xy).forEach(([x,y],i)=>{ctx.beginPath();ctx.arc(x,y,(i===0&&pen.kind==='trunk'&&pen.p.length>2?8:i===hit.i?6.4:4)*u,0,7);ctx.fillStyle=i?'white':'#ff7a32';ctx.fill();ctx.strokeStyle='#111';ctx.lineWidth=u*1.4;ctx.stroke()})
}
// The dot of a branch to come: green on wood, with that wood outlined, amber where it will hang loose, white with Option. The ring is as wide as the branch will be there.
function drawStart(from,u){
 const color=from.free?'#fff':holds(from)?'#5dff8f':'#ffb454',[x,y]=xy(from.p);
 if(from.line){ctx.beginPath();for(const z of from.line)ctx.lineTo(...xy(z));ctx.closePath();ctx.lineWidth=u*1.5;ctx.strokeStyle=color;ctx.stroke()}
 const ring=ends(from)[0]*m.width[1]*k();ctx.beginPath();ctx.arc(x,y,ring,0,7);for(const [c,wide] of [['#111',3.4],[color,1.6]]){ctx.strokeStyle=c;ctx.lineWidth=u*wide;ctx.stroke()}
 ctx.beginPath();ctx.arc(x,y,Math.max(1.5*u,Math.min(4*u,ring*.55)),0,7);ctx.fillStyle=color;ctx.fill();ctx.lineWidth=u*1.6;ctx.strokeStyle='#111';ctx.stroke()
}
function penStart(kind){penStop();penClosed.at=-1e9;if(m.groups.length>=MAXGROUPS){say('The mask is full: it holds 150 contours.');return}rooting=false;pen={kind,p:[],at:null};showWork();sync()}
// A tool needs a view that shows what it does.
function showWork(){if($('mode').selectedIndex===1||$('mode').selectedIndex===3){$('mode').selectedIndex=0;syncChips()}}
function penAdd(q){if(pen.p.length>=300)return say('This contour has as many points as it can hold. Finish it with Enter.');pen.p.push(q);refresh();return true}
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
// What moves together: the selected points if this is one of them, else this point, or a contour with its twigs, or that contour alone. All of it is settled when the move begins. A root that was set on this wood goes along.
function partsOf(s,i,alone){
 if(palms){if(i<0&&picked.palm&&palmIdOf(s)===picked.palm)return palmParts(picked.palm);alone=true}
 const on=m.root&&s?woodNear(m,m.root,0):null,only=i>=0?isPicked(s,i)?picked.all:new Map([[s,new Set([i])]]):null;
 const all=only?[...only.keys()]:alone||s.g>1?[s]:familyOf(m,s),under=on&&m.groups[on.i],whole=under&&all.includes(under)&&(!only||only.get(under).size===under.p.length);
 return {all,i,only,root:whole?[...m.root]:null}
}
// Moves the parts to so far from where they were (old), in mask coordinates.
function moveParts({all,only,root,hub},old,x,y){
 if(hub)hub.palm.hub=[hub.was[0]+x,hub.was[1]+y];
 all.forEach((s,n)=>s.p.forEach((v,j)=>{if(!only||only.get(s).has(j)){v[0]=old[n][j][0]+x;v[1]=old[n][j][1]+y}}));if(root)m.root=[root[0]+x,root[1]+y]
}
// A point that is held goes back to where it was; one that was only just placed goes.
function pointDrop(){
 const {i,placed,was,fromWas}=drag,mine=drag.pen===pen;drag=null;if(!mine)return false;
 if(placed)pen.p.splice(i,1);else pen.p[i]=was;pen.from=fromWas;sync();return true
}
function pointMove(e){
 const p=pos(e),{i,a,base}=drag;if(!drag.moved&&dist(p,drag.from)<onView(3))return;drag.moved=true;
 const [x,y]=inv(p),q=[base[0]+x-a[0],base[1]+y-a[1]];
 if(!i&&pen.from){pen.from=startAt(q,e.altKey);pen.p[0]=pen.from.p}else pen.p[i]=straight(q,pen.p[i-1],e.shiftKey)
}
function pointEnd(e){
 const {moved,add,a,shift}=drag,mine=drag.pen===pen;drag=null;if(!mine)return;
 if(!moved&&add)pen.extra=!!penAdd(straight(a,pen.p.at(-1),shift));pen.at=pointer(e);refresh()
}
// What is being dragged goes back to where it was, and nothing is left of the drag. A box is no selection yet, and several points that were selected before the press are again.
function dragDrop(){if(drag?.pen)return pointDrop();if(drag?.box){drag=null;sync();return true}if(!drag?.old)return false;const {parts,old,had}=drag;drag=null;moveParts(parts,old,0,0);if(had)picked=had;sync();return true}
// The drag is over. Only one that changed something is a step to undo.
function dragEnd(){const {parts,old,was,moved,tap}=drag;drag=null;if(!moved){picked.hushed=false;tap?.()}if(JSON.stringify(parts.all.map(s=>s.p))!==JSON.stringify(old)||moved&&parts.hub)remember(was);sync()}
// The box is let go. Without a movement it was a click: on a locked contour it selects that, beside the wood nothing, and with Shift on a contour it adds that or takes it out.
function boxEnd(){
 const {moved,shift,s}=drag,inside=moved?inBox():null;drag=null;
 if(!moved){if(shift){if(s)toggleWhole(s)}else s?pickWhole(s):pickNone();return sync()}
 if(!shift)pickSet(inside,null,-1);
 else if(inside.size){const all=pickedAll();for(const [s,l] of inside)all.set(s,new Set([...all.get(s)||[],...l]));pickSet(all,choose(),pointNo())}
 sync()
}
// Leaving the step keeps what can be kept.
function penStop(){dragDrop();palmStop();if(!pen&&!rooting)return;strokeDrop();rooting=false;if(pen&&pen.p.length>=(pen.kind==='trunk'?3:2))penEnd();pen=null;sync()}
function penCancel(){if(strokeDrop()||dragDrop())return;pen=null;rooting=false;sync()}
function refresh(){if(!busy){busy=true;requestAnimationFrame(draw)}}
// The zone its two sliders work on: that of the selection, else the branches.
const zone=()=>choose()?.g??1;
function sync(){
 normalizeSelection();const s=choose(),i=pointNo(),z=zone(),thick=radii(),byHand=!!pen&&pen.kind!=='trunk',one=pen?.kind==='trunk'||pen?.kind==='branch';
 const list=$('branch');if(list.length!==m.groups.length||m.groups.some((s,i)=>list.options[i].text!==rowOf(s)))list.replaceChildren(...m.groups.map((s,i)=>new Option(rowOf(s),i)));m.groups.forEach((s,i)=>list.options[i].disabled=!m.on[s.g]);$('branchNo').textContent=selectionText();$('remove').textContent='Remove '+(many()?pickedCount()+' points':s?i>=0&&spare(s)?'point':kindOf(s):'point');$('zoneName').textContent='Whole zone · '+labels[z];$('branch').selectedIndex=m.groups.indexOf(s);
 labels.forEach((_,i)=>$('g'+i).checked=m.on[i]);
 for(let [n,v,unit] of [['width',m.width[z]*100,'%'],['edge',m.edge[z],' px'],['radius',thick.value,' px'],['startR',brush.start,' px'],['tipR',brush.tip,' px'],['dx',m.dx,' px'],['dy',m.dy,' px'],['zoom',m.zoom*100,'%'],['opacity',+$('opacity').value,'%']]){
 $(n).value=v;$(n+'O').textContent=n==='radius'&&!thick.list.length?'—':+v.toFixed(1)+unit}
 $('radiusWord').textContent=!thick.list.length||thick.list.length===1?'Radius at the point':thick.whole?'Thickness of the branch':'Radius of '+thick.list.length+' points';$('lockWord').textContent=s&&(picked.all.size?[...picked.all.keys()]:[s]).every(s=>s.lock)?'Unlock':'Lock';
 $('radiusBox').hidden=!!pen;$('brushBox').hidden=!byHand;$('penDone').hidden=$('penNote').hidden=!one;$('penWord').textContent=one?'Cancel':'Stop drawing';$('again').checked=lasting();$('fitParent').checked=attach.fit;brushes.forEach(([,start,tip],i)=>active('brush'+i,brush.start===start&&brush.tip===tip));$('drawTools').hidden=!!pen;$('penTools').hidden=!pen;$('branchBox').hidden=!!pen;$('zonesCard').hidden=$('zoneCard').hidden=stepNo!==3||!!pen;$('setRoot').disabled=!!pen||!m.groups.length;$('rootAuto').hidden=!m.root;active('setRoot',rooting);$('width').disabled=$('edge').disabled=!m.groups.length||!!pen;showCan();palmPanel();
 refresh()
}
brushes.forEach(([name,start,tip],i)=>{const b=document.createElement('button');b.id='brush'+i;b.title='Start '+start+', tip '+tip;b.innerHTML=name+' <kbd>'+(i+1)+'</kbd>';$('brushes').append(b);b.onclick=()=>{b.blur();setBrush(start,tip)}});
labels.forEach((s,i)=>{let l=document.createElement('label');l.className='sw';l.style.color=colors[i];l.innerHTML='<input type="checkbox" id="g'+i+'">'+s;$('groups').append(l);$('g'+i).onchange=e=>{saveState();m.on[i]=e.target.checked;sync()};if(i===3)l.style.display='none'});
// How the mask was before a slider was touched. It becomes a step with the first change, so a touch alone is none.
let maskBefore=null;
for(let n of ['width','edge','radius','startR','tipR','dx','dy','zoom','opacity']){
 let a=$(n);const own=['opacity','startR','tipR'].includes(n),keep=()=>{maskBefore=own?null:maskNow();radiiFrom=null};a.onpointerdown=keep;a.onkeydown=e=>{if(/^(Arrow|Page|Home|End)/.test(e.code)&&!e.repeat)keep()};
 a.oninput=()=>{const s=choose(),v=+a.value;if(n==='radius'&&(!canEdit()||s?.lock))return sync();if(maskBefore){remember(maskBefore);maskBefore=null}if(n==='width')m.width[zone()]=v/100;else if(n==='edge')m.edge[zone()]=v;else if(n==='radius'){setRadii(v)}else if(n==='startR'||n==='tipR'){brush[n==='tipR'?'tip':'start']=v;keepBrush()}else if(!own)m[n]=n==='zoom'?v/100:v;sync()}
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
// The point under a place in the picture, as {s,i}, or null. Points that are not shown cannot be taken: only those of selected contours are. A selected one is larger, and so is its reach.
function pointAt(p){
 if(!pointsShown())return null;let best=1,at=null;
 for(const s of picked.all.size?picked.all.keys():[choose()])s.p.forEach((v,i)=>{const d=dist(xy(v),p)/onView(isPicked(s,i)?8:6);if(d<=best){best=d;at={s,i}}});
 return at
}
// What a press at a place in the picture takes: the handle of the box around the selected points, a point (i) of a selected contour, a contour (s), or null. The outline under the pointer and the press both ask here.
function hitAt(p){
 const box=pickBox();if(box&&dist(box.at,p)<=onView(12))return {s:choose(),i:pointNo(),handle:true};
 const at=pointAt(p);if(at)return at;
 const s=palms?palmAt(p):contourAt(m,inv(p),onScreen(6));return s&&{s,i:-1}
}
// Where the pointer is, in pixels of the picture, and whether Option is held.
let hover=null;
// Outlines what would move, or what moves, and shows by the pointer what a press does. Returns what the line under the picture says.
function drawMoved(under){
 const shut=under?.s.lock,on=drag?.old?drag.parts:under&&!shut&&partsOf(under.s,under.i,hover.alt),cursor=pen?drag?.pen?'grabbing':pen.at&&pen.kind!=='free'&&!space&&penHit(xy(penAt())).i>=0?'pointer':'':!canEdit()?'':drag?.box?'crosshair':drag?.view||space?'grab':drag?.old?'grabbing':!on?'default':on.i>=0&&!under?.handle?'pointer':'grab';
 if(stage.style.cursor!==cursor)stage.style.cursor=cursor;
 const u=Math.max(1.3,W/(stage.clientWidth||960))/view.k,round=(s,color,wide,dark)=>{ctx.beginPath();for(const z of shapeOf(s,m.width[s.g]).line)ctx.lineTo(...xy(z));ctx.closePath();for(const [c,w] of [['#111',dark],[color,wide]]){ctx.strokeStyle=c;ctx.lineWidth=u*w;ctx.stroke()}};
 if(shut){round(under.s,'#9fabaf',2,4.4);return under.s.n+' · locked. Click it and press L to unlock it.'}
 if(!on||on.i>=0)return !drag&&on&&many()&&isPicked(under.s,under.i)?'Drag to move '+pickedCount()+' points. Shift+click adds or takes out.':'';
 // Light blue over a wider dark line, grey for what is locked: it shows on the photo, on black, on a white mask and over its white outlines.
 on.all.forEach((s,n)=>round(s,'#4cc8ff',n?1.4:2.4,n?3:5));
 if(drag)return '';
 const [s]=on.all,twigs=s.g>1||palms?0:familyOf(m,s).length-1;
 return s.n+(!twigs?' · drag to move it.':on.all.length>1?' · '+twigs+' attached. Drag to move them together; hold ⌥ to move it alone.':' · moves alone; '+twigs+' attached stay'+(twigs===1?'s':'')+'.')
}
// The contour under a point in mask coordinates, or −1.
function hitContour(z,zones=[0,1,2,3]){for(const g of zones)for(const [i,s] of m.groups.entries())if(m.on[g]&&s.g===g&&ctx.isPointInPath(new Path2D(shapePath(s,m.width[g])),...z))return i;return -1}
stage.onpointerdown=e=>{
 stage.focus();stage.setPointerCapture(e.pointerId);let p=pos(e);nudging=null;hover={at:pointer(e),alt:e.altKey};beforePress={s:choose(),edit:canEdit()};
 if(beforePress.edit&&many()){const s=palms?palmAt(p):contourAt(m,inv(p),onScreen(6));if(picked.all.has(s))beforePress.s=s}
 if(space||e.button===1){drag={a:pointer(e),view:{...view}};return}
 // The second press of a double-click that closed a trunk is not an edit of it.
 if(e.button!==0||sameClick(p)||($('mode').selectedIndex===3&&!pen&&!rooting))return;
 if(pen?.kind==='free'){if(m.groups.length>=MAXGROUPS)return say('The mask is full: it holds 150 contours.');pen.from=startAt(inv(p),e.altKey);pen.raw=[inv(p)];drag={stroke:true};sync();return}
 const limit=14*W/(stage.clientWidth||960)/view.k;
 if(pen){
  if(pen.kind==='trunk'&&pen.p.length>2&&dist(xy(pen.p[0]),p)<limit){penEnd();penClosed={at:performance.now(),p}}
  else{
   // Held, the point follows the mouse. extra: this press added one beside the last, which a double-click takes back.
   const a=inv(p),{i,add}=penHit(p),from=pen.from,placed=i<0,last=pen.p.length;pen.extra=false;
   if(placed){if(pen.kind==='branch'&&!last)pen.from=startAt(a,e.altKey);if(!penAdd(last||!pen.from?straight(a,pen.p.at(-1),e.shiftKey):pen.from.p))return}
   const n=placed?last:i;drag={pen,i:n,placed,add:!placed&&add,from:p,a,base:placed?a:dist(xy(pen.p[n]),p)>onView(6)?from.press:[...pen.p[n]],was:[...pen.p[n]],fromWas:from,shift:e.shiftKey}
  }
  return
 }
 if(rooting){if(hitContour(inv(p),[0,1])<0)return say('That is not on the wood. Click the trunk or a branch.');saveState();m.root=inv(p).map(v=>Math.round(v*10)/10);rooting=false;sync();return}
 if(palmTool)return palmDown(e,p);
 if(!canEdit())return;
 const hub=palmHubAt(p);if(hub){drag={a:inv(p),from:p,parts:{all:[],i:-1,only:null,root:null,hub:{palm:hub,was:[...hub.hub]}},old:[],was:maskNow()};return refresh()}
 const hit=hitAt(p),points=$('nodes').checked,shift=e.shiftKey&&points;if(!hit&&!points){pickNone();sync();return}
 // Beside the wood a drag pulls a box; with Shift also from a contour, as there may be no place beside it.
 // So does one from a locked contour, which stays where it is.
 const shut=hit?.s.lock;if(shut&&!points){pickWhole(hit.s);sync();return}
 if(!hit||shut||shift&&hit.i<0){drag={box:p,to:p,shift,s:hit?.s};return}
 // A press on one of several selected points may begin a drag of all of them. Only a click means that one: tap.
 let tap=null;const {s,i}=hit,had=many()?picked:null;
 if(hit.handle);else if(i<0&&palms&&picked.palm&&palmIdOf(s)===picked.palm)tap=()=>pickWhole(s);else if(i<0)pickWhole(s,s!==choose()||picked.hushed);
 else if(shift)isPicked(s,i)?tap=()=>togglePoint(s,i):togglePoint(s,i);
 else if(isPicked(s,i)&&many())tap=()=>pickPoint(s,i);else pickPoint(s,i);
 const parts=partsOf(hit.s,hit.i,e.altKey);drag={a:inv(p),from:p,parts,old:copy(parts.all.map(s=>s.p)),was:maskNow(),tap,had};sync()
};
stage.onpointermove=e=>{
 let p=pos(e);$('loc').textContent='X '+Math.round(p[0])+'   Y '+Math.round(p[1]);if(pen){pen.at=drag&&!drag.stroke?null:pointer(e);pen.alt=e.altKey;pen.shift=e.shiftKey;refresh()}hover={at:pointer(e),alt:e.altKey};if(palmTool&&!drag?.view)return palmMove(e,p);if(!drag){if(canEdit())refresh();return}
 // Every place the mouse has been, also those between two frames.
 if(drag.stroke){if(!pen?.raw){drag=null;return}
  // The button was let go where the page did not hear of it.
  if(!e.buttons){drag=null;return strokeEnd()}
  const all=e.getCoalescedEvents?.()||[];pen.raw.push(...(all.length?all:[e]).map(e=>inv(pos(e))));refresh();return}
 if(drag.pen){if(drag.pen!==pen){drag=null;return}if(!e.buttons)return pointEnd(e);pointMove(e);refresh();return}
 if(drag.box){if(!e.buttons)return boxEnd();if(!drag.moved&&dist(p,drag.box)<onView(3))return;if(!drag.moved)pressed={s:null,edit:false};drag.moved=true;drag.to=p;refresh();return}
 if(drag.view){let a=pointer(e);view.x=drag.view.x+a[0]-drag.a[0];view.y=drag.view.y+a[1]-drag.a[1]}
 else{
  if(!e.buttons)return dragEnd();
  // A hand that only clicks moves a little too.
  if(!drag.moved&&dist(p,drag.from)<onView(3))return;
  const q=inv(p),{a}=drag;if(!drag.moved)pressed={s:null,edit:false};drag.moved=true;moveParts(drag.parts,drag.old,q[0]-a[0],q[1]-a[1])
 }
 refresh()
};
stage.onpointerup=e=>{if(drag?.palm)return palmUp();if(drag?.pen)return pointEnd(e);if(drag?.box)return boxEnd();if(drag?.old)return dragEnd();const stroke=drag?.stroke;drag=null;if(stroke&&pen?.raw)strokeEnd()};stage.onpointercancel=()=>{if(!strokeDrop()&&!dragDrop())drag=null};stage.onpointerleave=()=>{hover=null;if(pen)pen.at=null;refresh()};
stage.ondblclick=e=>{if(palmTool){if(palmTool.p.length>2){palmTool.p.pop();palmDone()}return}if(pen){if(pen.kind!=='free'){if(pen.extra)pen.p.pop();pen.extra=false;penEnd()}return}if(e.shiftKey||sameClick(pos(e))||!canEdit()||!pressed.edit||!$('nodes').checked)return;let q=inv(pos(e)),{s}=pressed,best=Infinity,j=0;if(!s||s.lock||!m.groups.includes(s)||!m.on[s.g])return;
 const was=nearestOn(q,sample(s.p,s.poly),s.poly).d<=onScreen(6);
 if(!was&&s!==choose()||s.p.some((v,i)=>dist(xy(v),pos(e))<=onView(s===choose()&&i===pointNo()?8:6)))return;
 for(let i=0;i<s.p.length-(s.poly?0:1);i++){let a=s.p[i],b=s.p[(i+1)%s.p.length],dx=b[0]-a[0],dy=b[1]-a[1],t=Math.max(0,Math.min(1,((q[0]-a[0])*dx+(q[1]-a[1])*dy)/(dx*dx+dy*dy||1))),d=dist(q,[a[0]+dx*t,a[1]+dy*t]);if(d<best){best=d;j=i}}
 if(!was&&best>36/view.k)return;saveState();if(!s.poly)q.push((s.p[j][2]+s.p[j+1][2])/2);s.p.splice(j+1,0,q);pickPoint(s,j+1);sync()};
// Zooms the view around p. The picture fills the canvas at every step; where Space + drag has taken it off, it comes back bit by bit on the way out.
function zoom(f,p=[960,540]){
 const k=view.k;let K=Math.min(9,Math.max(1,k*f));if(K<1+1e-6)K=1;
 const side=(x,size,p)=>{const off=x>0?x:Math.min(0,x-size*(1-k)),left=off*Math.min(1,(K-1)/(k-1||1e-9));return Math.max(size*(1-K)+Math.min(0,left),Math.min(Math.max(0,left),p-(p-x)*K/k))};
 view.x=side(view.x,W,p[0])+0;view.y=side(view.y,H,p[1])+0;view.k=K;
 // A drag of the view goes on from here.
 if(drag?.view){drag.view={...view};drag.a=hover?.at||drag.a}
 refresh()
}
// Moves the view, but not off the picture. Where Space + drag has gone farther, it only comes back.
function pan(dx,dy){
 const keep=(to,least,now)=>Math.max(Math.min(least,now),Math.min(Math.max(0,now),to)),u=W/(stage.clientWidth||960);
 view.x=keep(view.x-dx*u,W*(1-view.k),view.x);view.y=keep(view.y-dy*u,H*(1-view.k),view.y);refresh()
}
// fineScroll is true for a trackpad and false for a wheel with notches. The app sets it whenever the device changes (main.mm), as macOS knows which it is. A page alone cannot tell in WebKit, where both look the same, so in a browser every scroll zooms.
stage.onwheel=e=>{
 e.preventDefault();const fine=window.fineScroll===true;
 // Chrome and Firefox send a pinch as a scroll with Ctrl.
 if(e.ctrlKey||e.metaKey&&fine)return zoom(Math.exp(Math.max(-.25,Math.min(.25,-e.deltaY*(e.deltaMode?.16:.01)))),pointer(e));
 if(!fine){if(e.deltaY)zoom(e.deltaY<0?1.14:1/1.14,pointer(e))}
 else if(!drag?.view)pan(e.deltaX,e.deltaY)
};
// WebKit has events of its own for a pinch. scale is the distance of the fingers against that at the start.
let pinchFrom=1;
stage.addEventListener('gesturestart',e=>{e.preventDefault();pinchFrom=view.k});
stage.addEventListener('gesturechange',e=>{e.preventDefault();zoom(pinchFrom*e.scale/view.k,pointer(e))});
stage.addEventListener('gestureend',e=>e.preventDefault());
$('fit').onclick=()=>zoom(.01);$('plus').onclick=()=>zoom(1.4);$('minus').onclick=()=>zoom(.71);
$('undo').onclick=()=>{if(palmTool){if(palmTool.p.length){palmTool.p.pop();return sync()}palmStop();return}if(strokeDrop()||dragDrop())return;if(pen?.p.length)pen.p.pop();else if(!pen||pen.kind==='free'||lasting())return restore(historyStack,future);else pen=null;sync()};// A button of the header that was clicked must not keep the keys: Enter would press it again, and lift Blackout.
document.querySelector('header').addEventListener('click',e=>{if(e.detail)e.target.closest('button')?.blur()});
for(const id of ['undo','redo','minus','plus','fit'])$(id).addEventListener('click',()=>$(id).blur());$('redo').onclick=()=>{if(!drag?.old&&!drag?.box)restore(future,historyStack)};
// Several points at once, of any contours. One that would keep too few of them goes as a whole.
function removeMany(){
 const s=choose(),n=pickedCount(),gone=[];for(const [c,l] of picked.all)if(c.p.length-l.size>=(c.poly?3:2))c.p=c.p.filter((_,i)=>!l.has(i));else{m.groups.splice(m.groups.indexOf(c),1);gone.push(c)}
 palmGone(gone);
 m.groups.includes(s)?pickWhole(s):pickNone();say(n+' points removed'+(!gone.length?'':gone.length===1?', and “'+gone[0].n+'” with them':', and '+gone.length+' contours with them')+'. Undo brings them back.');sync()
}
$('lock').onclick=()=>{$('lock').blur();if(canEdit()&&!drag)toggleLock()};
$('remove').onclick=()=>{if(picked.palm&&!drag&&canEdit())return palmRemove(picked.palm);const s=choose();if(!s||s.lock||!canEdit()||drag)return;saveState();if(many())return removeMany();if(pointNo()>=0&&spare(s))s.p.splice(pointNo(),1);else{m.groups.splice(m.groups.indexOf(s),1);palmGone([s]);pickNone();say('“'+s.n+'” removed. Undo brings it back.')}sync()};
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
for(const type of ['keydown','keyup'])addEventListener(type,e=>{if(e.key==='Shift'&&pen){pen.shift=type==='keydown';refresh()}if(e.key!=='Alt')return;if(pen)pen.alt=type==='keydown';if(hover)hover.alt=type==='keydown';refresh()});
// Radii go in halves, from 1 to 70 like the sliders.
function setBrush(start,tip){const fit=v=>Math.max(1,Math.min(70,Math.round(v*2)/2));brush.start=fit(start);brush.tip=fit(tip);keepBrush();sync()}
const byStep=way=>setBrush(...[brush.start,brush.tip].map(v=>way>0?Math.max(v+.5,v*1.15):Math.min(v-.5,v/1.15)));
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
 if((e.metaKey||e.ctrlKey)&&!e.shiftKey&&!e.altKey&&e.code==='KeyA'&&!elsewhere&&e.target.type!=='number'){e.preventDefault();if(!e.repeat&&!drag&&canEdit()&&$('nodes').checked&&m.groups.length){pickEvery();sync()}return}
 if(e.code==='Slash'&&e.shiftKey&&!e.metaKey&&!e.ctrlKey&&!e.altKey&&!e.repeat&&!drag&&e.target.type!=='text'){e.preventDefault();$('keysBtn').click();return}
 if(!elsewhere&&palmKey(e))return;
 if((pen||rooting)&&e.code==='Escape'&&!e.repeat&&!elsewhere){penCancel();return}
 if(e.code==='Escape'&&!e.repeat&&!elsewhere){if(!dragDrop()&&canEdit()){pickNone();sync()}return}
 if(pen&&pen.kind!=='free'&&(e.code==='Enter'||e.code==='NumpadEnter')&&!elsewhere&&!e.target.closest?.('#penTools,header')){e.preventDefault();penEnd();return}
 // Shift and Option may be held for what they do to a drawing.
 if(pen&&pen.kind!=='trunk'&&!elsewhere&&!e.metaKey&&!e.ctrlKey&&e.target.type!=='number'){
  const i=['Digit1','Digit2','Digit3'].indexOf(e.code),way=e.code==='BracketLeft'?-1:e.code==='BracketRight'?1:0;
  if(i>=0||way){e.preventDefault();if(way)byStep(way);else setBrush(...brushes[i].slice(1));return}
 }
 // From a slider or a list too, but never in the middle of a drag, which would go on with another contour.
 if(!elsewhere&&!e.metaKey&&!e.ctrlKey&&!e.altKey&&!e.shiftKey){
  if(e.code in tools||e.code==='KeyF'){e.preventDefault();if(e.repeat||mouseDown)return;if(e.code==='KeyF')$('fit').click();else toolKey(e.code);return}
  if(e.code==='KeyL'){e.preventDefault();if(!e.repeat&&!mouseDown&&canEdit())toggleLock();return}
  // Without points, contours are only moved.
  if(e.code==='KeyM'){e.preventDefault();if(e.repeat||mouseDown)return;const was=pen||rooting||stepNo!==3;penStop();if(stepNo!==3)setStep(3);if(!was||$('nodes').checked)$('nodes').click();return}
  if(e.code==='Tab'&&onPicture){e.preventDefault();if(!e.repeat&&!mouseDown)$('panelBtn').click();return}
 }
 if(e.code==='Space'&&e.target.type==='range'){e.preventDefault();space=true;return}
 if(e.target.tagName==='INPUT'||e.target.tagName==='SELECT')return;
 if(pen&&(e.key==='Delete'||e.key==='Backspace')){if(pen.p.length||pen.kind!=='free'&&!lasting())$('undo').click();return}
 if(e.code==='Space'){e.preventDefault();space=true}if(!canEdit()||drag)return;
 if(e.key.startsWith('Arrow')&&choose()?.lock)return e.preventDefault();
 if(e.key.startsWith('Arrow')&&(choose()||picked.palm)){
  e.preventDefault();if(!e.repeat||nudging?.picked!==picked){saveState();const parts=picked.palm?palmParts(picked.palm):partsOf(choose(),pointNo(),e.altKey);nudging={parts,picked,old:copy(parts.all.map(s=>s.p)),x:0,y:0}}const l=(e.shiftKey?10:1)/k(),x=Number(e.key==='ArrowRight')-Number(e.key==='ArrowLeft'),y=Number(e.key==='ArrowDown')-Number(e.key==='ArrowUp');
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
