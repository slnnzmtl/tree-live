// The mask by hand: the outlines over the photo. An outline is a closed curve through its points and gives light a place; a cutout takes it away; a rib only leads the light. Which outline is which palm stands in the table of the project (player.surfaces, player.guides), by the name of the contour.
// view goes from output pixels to the picture on screen. sel: the selected contours; spot: the selected point of the only one; selPalm: a whole palm, whose middle moves along.
let view={k:1,x:0,y:0},sel=[],spot=-1,selPalm='',tool='select',grab=null,stroke=null,undoList=[],redoList=[],space=false,photoImg=null,dimOn=true,dimOne=true,ribsOn=true,painting=false,paths=new WeakMap,nudgeAt=0;
const draw=$('draw'),pen=draw.getContext('2d'),DRAWN={leaf:'Leaves',trunk:'Trunk',hole:'Cutout',rib:'Rib'},COLORS={leaf:'#6dff9e',trunk:'#ffb35c',hole:'#ff6d6d',rib:'#5fd2ff',line:'#8b9a9f',none:'#8b9a9f'};
const groups=()=>proj.mask.groups,table=()=>proj.player,rowOf=s=>table().surfaces.find(r=>r.contour===s.n),guideOf=s=>table().guides.find(r=>r.line===s.n);
const kindOf=s=>s.g===2?'hole':s.g===1&&!s.poly?guideOf(s)?'rib':'line':rowOf(s)?.kind??'none',palmOf=s=>(rowOf(s)??guideOf(s))?.palm??'',palmName=id=>table().palms.find(p=>p.id===id)?.name??'';
const step=()=>proj.mask.zoom*.9375,toOut=([x,y])=>[(x-1024)*step()+960+proj.mask.dx,(y-640)*step()+540+proj.mask.dy],toMask=([x,y])=>[(x-960-proj.mask.dx)/step()+1024,(y-540-proj.mask.dy)/step()+640];
// How many units of the mask one dot of the screen is.
const dot=()=>W/((draw.clientWidth||960)*view.k*step()),gap=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1]),round=p=>p.map(v=>Math.round(v*100)/100);
const at=e=>{const b=draw.getBoundingClientRect(),s=(b.width||960)/W;return toMask([((e.clientX-b.left)/s-view.x)/view.k,((e.clientY-b.top)/s-view.y)/view.k])};
function shape(s){let q=paths.get(s);if(!q){// A trunk drawn as a line with a width is the band it covers.
 const band=!s.poly&&s.g!==1,l=band?polygon(s,1):sample(s.p,s.poly),path=new Path2D;l.forEach((p,i)=>i?path.lineTo(p[0],p[1]):path.moveTo(p[0],p[1]));if(s.poly||band)path.closePath();const x=l.map(p=>p[0]),y=l.map(p=>p[1]);q={path,l,box:[Math.min(...x),Math.min(...y),Math.max(...x),Math.max(...y)]};paths.set(s,q)}return q}
const within=(s,p)=>{const b=shape(s).box;return p[0]>=b[0]&&p[0]<=b[2]&&p[1]>=b[1]&&p[1]<=b[3]&&pen.isPointInPath(...upright(s,p),'evenodd')};
// isPointInPath looks through the transform of the canvas, so the question is put where there is none.
const upright=(s,p)=>{pen.setTransform(1,0,0,1,0,0);return [shape(s).path,p[0],p[1]]};
const toLine=(l,p,closed)=>{let best=Infinity;for(let i=closed?0:1;i<l.length;i++){const a=l.at(i-1),b=l[i],dx=b[0]-a[0],dy=b[1]-a[1],t=Math.max(0,Math.min(1,((p[0]-a[0])*dx+(p[1]-a[1])*dy)/(dx*dx+dy*dy||1e-9)));best=Math.min(best,Math.hypot(p[0]-a[0]-t*dx,p[1]-a[1]-t*dy))}return best};

// Every change is one step of Undo. snap() goes before it and edited() after it.
const stateNow=()=>JSON.stringify({mask:proj.mask,palms:table().palms,surfaces:table().surfaces,guides:table().guides,fit:table().fit});
function stateBack(text){const {mask,...rest}=JSON.parse(text),names=sel.map(s=>s.n);proj.mask=mask;Object.assign(table(),rest);sel=groups().filter(s=>names.includes(s.n));spot=-1;selPalm=''}
function snap(){nudgeAt=0;undoList.push(stateNow());if(undoList.length>80)undoList.shift();redoList=[]}
function edited(){
 for(const s of sel)paths.delete(s);
 // What the file could not hold is taken back at once.
 try{maskShape(proj.mask,'The mask');playerShape(table(),'The table')}catch(e){if(undoList.length)stateBack(undoList.pop());nudgeAt=0;say('Taken back. '+e.message)}
 groveAsk();changed();editorTell()
}
function change(run){snap();run();edited()}
function history(from,to){if(!from.length||stroke||grab)return;nudgeAt=0;to.push(stateNow());stateBack(from.pop());groveAsk();changed();editorTell()}
const undo=()=>history(undoList,redoList),redo=()=>history(redoList,undoList);
// A name also counts as taken when only the table still has it: Tree Live leaves the row of a contour that was deleted there.
const taken=(n,by)=>groups().some(s=>s!==by&&s.n===n)||table().surfaces.some(r=>r.contour===n&&n!==by?.n)||table().guides.some(r=>r.line===n&&n!==by?.n),freeName=n=>{let name=n,i=2;while(taken(name))name=n+' '+i++;return name},freeId=(l,c)=>{let i=l.length+1;while(l.some(r=>r.id===c+i))i++;return c+i};

function photoShow(){photoImg=null;if(!proj.photo)return repaint();const i=new Image;i.onload=()=>{photoImg=i;repaint()};i.src='data:image/jpeg;base64,'+proj.photo}
function editorOpen(){undoList=[];redoList=[];sel=[];spot=-1;selPalm='';stroke=grab=null;view={k:1,x:0,y:0};paths=new WeakMap;photoShow()}
function editorShow(){editorDrop();if(!editing){sel=[];spot=-1;selPalm='';alignPart=-1}repaint()}
// What a hand was doing when the window lost it: a drag goes back.
function editorDrop(){space=false;if(grab?.moved&&grab.what!=='pan'&&grab.what!=='trace'){stateBack(undoList.pop());paths=new WeakMap;groveAsk()}grab=null;if(stroke?.edge)stroke=null;repaint()}

function repaint(){if(!painting){painting=true;requestAnimationFrame(()=>{painting=false;if(editing)paint()})}}
function paint(){
 const r=devicePixelRatio||1,w=Math.round(draw.clientWidth*r),h=Math.round(draw.clientHeight*r),s=w/W*view.k,m=proj.mask,k=step(),u=dot(),c=pen;if(!w)return;
 if(draw.width!==w||draw.height!==h){draw.width=w;draw.height=h}
 c.setTransform(1,0,0,1,0,0);c.globalAlpha=1;c.fillStyle='#07090a';c.fillRect(0,0,w,h);c.setTransform(s,0,0,s,view.x*w/W,view.y*w/W);
 c.fillStyle='#000';c.fillRect(0,0,W,H);if(photoImg){c.globalAlpha=+$('photoLight').value/100;c.drawImage(photoImg,0,0,W,H)}c.globalAlpha=1;c.strokeStyle='#ffffff40';c.lineWidth=u*k;c.strokeRect(0,0,W,H);
 c.transform(k,0,0,k,960+m.dx-1024*k,540+m.dy-640*k);c.lineJoin=c.lineCap='round';
 for(const s of groups()){
  const kind=kindOf(s),mine=sel.includes(s);if((kind==='rib'&&!ribsOn||kind==='line')&&!mine)continue;
  const lit=kind==='hole'||kind==='rib'||rowOf(s)?.on,color=COLORS[kind],{path}=shape(s);
  if(s.poly||s.g!==1){c.fillStyle=color;c.globalAlpha=mine?.26:lit?.1:.03;c.fill(path,'evenodd')}
  c.globalAlpha=mine?1:lit?.85:.45;c.strokeStyle=mine?'#fff':color;c.lineWidth=(mine?2.2:1.3)*u;c.setLineDash(lit?[]:[5*u,5*u]);c.stroke(path)
 }
 c.setLineDash([]);c.globalAlpha=1;
 const one=sel.length===1&&sel[0];if(one&&tool==='select')one.p.forEach((p,i)=>{const z=(i===spot?5:3.4)*u;c.fillStyle=i===spot?'#ffd34d':'#fff';c.strokeStyle='#000';c.lineWidth=u;c.beginPath();c.rect(p[0]-z,p[1]-z,2*z,2*z);c.fill();c.stroke()});
 const p=palmShown();if(p?.hub){const z=9*u,[x,y]=p.hub;c.strokeStyle='#ffd34d';c.lineWidth=2*u;c.beginPath();c.moveTo(x-z,y);c.lineTo(x,y-z);c.lineTo(x+z,y);c.lineTo(x,y+z);c.closePath();c.stroke()}
 if(stroke){c.strokeStyle='#ffd34d';c.lineWidth=2*u;c.beginPath();stroke.p.forEach((p,i)=>i?c.lineTo(...p):c.moveTo(...p));c.stroke();if(!stroke.edge)for(const p of stroke.p.length>60?[stroke.p[0]]:stroke.p){c.fillStyle='#ffd34d';c.beginPath();c.arc(...p,3.5*u,0,7);c.fill()}}
}
// The palm of what is selected, when it is one.
const palmShown=()=>{const ids=new Set(sel.map(palmOf));return ids.size===1?table().palms.find(p=>p.id===[...ids][0]):null};

function pick(p){
 const reach=7*dot(),lines=ribsOn?groups().filter(s=>kindOf(s)==='rib'&&toLine(shape(s).l,p)<reach):[];if(lines.length)return lines.at(-1);
 const size=s=>{const b=shape(s).box;return (b[2]-b[0])*(b[3]-b[1])};return groups().filter(s=>(s.poly||s.g!==1)&&within(s,p)).sort((a,b)=>size(a)-size(b))[0]
}
function select(l,palm=''){nudgeAt=0;sel=l;spot=-1;selPalm=palm;editorTell()}
draw.onpointerdown=e=>{
 if(e.button>1)return;draw.focus({preventScroll:true});try{draw.setPointerCapture(e.pointerId)}catch{}const p=at(e),from=[e.clientX,e.clientY];
 if(space||e.button===1){e.preventDefault();return grab={what:'pan',from,was:{...view}}}
 if(tool==='edge'){if(sel.length!==1||!sel[0].poly){const s=pick(p);return s?.poly?select([s]):say('Click the part first, then trace its new edge.')}stroke={edge:true,p:[p]};return grab={what:'trace',from}}
 if(tool!=='select'){
  if(stroke&&stroke.p.length>2&&tool!=='rib'&&gap(p,stroke.p[0])<10*dot())return drawEnd();
  stroke??={p:[]};stroke.p.push(p);grab={what:'trace',from,start:stroke.p.length};return repaint()
 }
 const one=sel.length===1&&sel[0],hub=palmShown()?.hub;
 if(hub&&gap(hub,p)<10*dot())return grab={what:'hub',from,p,palm:palmShown().id};
 if(one&&!e.shiftKey){
  let best=8*dot(),i=-1;one.p.forEach((q,n)=>{const d=gap(q,p);if(d<best){best=d;i=n}});
  if(i>=0){spot=i;repaint();return grab={what:'point',from,p,i}}
  // Between two points of its edge: another point.
  if(toLine(shape(one).l,p,one.poly)<6*dot())return grab={what:'new',from,p}
 }
 const s=pick(p);
 if(e.shiftKey){if(s)select(sel.includes(s)?sel.filter(x=>x!==s):[...sel,s]);return}
 if(s&&sel.includes(s)&&!sel.every(s=>s.lock))return grab={what:'move',from,p,hit:s};
 // Dragging anything else moves the view; a click without a drag selects.
 grab={what:'pan',from,was:{...view},hit:s??null}
};
draw.onpointermove=e=>{
 if(!grab)return;const p=at(e),far=Math.hypot(e.clientX-grab.from[0],e.clientY-grab.from[1]);
 if(grab.what==='trace'){const between=e.getCoalescedEvents?.()??[];for(const c of between.length?between:[e]){const q=at(c);if(gap(q,stroke.p.at(-1))>2.5*dot())stroke.p.push(q)}return repaint()}
 if(!grab.moved&&far<4)return;
 if(grab.what==='pan'){grab.moved=true;const s=(draw.clientWidth||960)/W;view.x=grab.was.x+(e.clientX-grab.from[0])/s;view.y=grab.was.y+(e.clientY-grab.from[1])/s;viewFit();return repaint()}
 if(!grab.moved){grab.moved=true;snap();if(grab.what==='new')grab.i=putPoint(sel[0],grab.p);grab.was=JSON.stringify(sel.map(s=>s.p));grab.hub=table().palms.find(q=>q.id===selPalm)?.hub}
 const d=[p[0]-grab.p[0],p[1]-grab.p[1]];
 if(grab.what==='hub')table().palms.find(q=>q.id===grab.palm).hub=round(p);
 else if(grab.what==='move')shift(d,JSON.parse(grab.was),grab.hub);
 else{const q=JSON.parse(grab.was)[0][grab.i];sel[0].p[grab.i]=[...round([q[0]+d[0],q[1]+d[1]]),...q.slice(2)];paths.delete(sel[0])}
 repaint()
};
draw.onpointerup=draw.onpointercancel=e=>{
 const g=grab;grab=null;if(!g)return;
 if(g.what==='trace')return traceEnd(g);
 if(!g.moved){if(g.what==='pan'&&'hit' in g||g.what==='move')select(g.hit?[g.hit]:[]);else if(g.what==='new'){snap();spot=putPoint(sel[0],g.p);edited()}else editorTell();return}
 if(g.what!=='pan'){if(g.what==='new')spot=g.i;edited()}
};
function shift(d,was,hub){sel.forEach((s,i)=>{s.p=was[i].map(q=>[...round([q[0]+d[0],q[1]+d[1]]),...q.slice(2)]);paths.delete(s)});const p=table().palms.find(q=>q.id===selPalm);if(p&&hub)p.hub=round([hub[0]+d[0],hub[1]+d[1]])}

// The curve of an outline as [x, y, where between its points].
function ring(s){const n=s.p.length,l=sample(s.p,s.poly),out=[],at=i=>s.p[s.poly?(i+n)%n:Math.max(0,Math.min(n-1,i))];let j=0;
 for(let i=0;i<n-(s.poly?0:1);i++){const steps=Math.max(5,Math.ceil(gap(at(i),at(i+1))/3));for(let k=0;k<steps;k++)out.push([...l[j++].slice(0,2),i+k/steps])}return out}
const nearest=(l,p)=>l.reduce((a,q)=>gap(q,p)<gap(a,p)?q:a);
function putPoint(s,p){const q=nearest(ring(s),p),i=Math.floor(q[2])+1;s.p.splice(i,0,s.poly?round(q.slice(0,2)):[...round(q.slice(0,2)),s.p[i-1][2]]);paths.delete(s);return i}
// Leaves out what a line can do without, to within tol.
function thin(p,tol){
 if(p.length<3)return p;const keepers=new Set([0,p.length-1]),todo=[[0,p.length-1]];
 while(todo.length){const [a,b]=todo.pop();let far=tol,i=-1;for(let j=a+1;j<b;j++){const d=toLine([p[a],p[b]],p[j]);if(d>far){far=d;i=j}}if(i>=0){keepers.add(i);todo.push([a,i],[i,b])}}
 return p.filter((_,i)=>keepers.has(i))
}
/** An outline with one stretch traced anew. The line begins and ends on it; of the two ways round, the one nearer to the line goes. */
function redrawn(s,line){
 const l=ring(s),n=s.p.length,a=nearest(l,line[0]),b=nearest(l,line.at(-1)),way=(from,to)=>{const span=((to[2]-from[2])%n+n)%n;return {curve:l.filter(q=>((q[2]-from[2])%n+n)%n<=span),points:s.p.map((q,i)=>[((i-from[2])%n+n)%n,q]).filter(([u])=>u>0&&u<span).sort((x,y)=>x[0]-y[0]).map(([,q])=>q)}};
 const one=way(a,b),two=way(b,a),off=w=>w.curve.reduce((sum,q)=>sum+toLine(line,q),0)/Math.max(1,w.curve.length);
 return (off(one)<=off(two)?[...line,...two.points]:[...line.slice().reverse(),...one.points]).map(q=>round(q.slice(0,2)))
}
function traceEnd(g){
 const u=dot();
 if(stroke.edge){
  const s=sel[0],line=stroke.p;stroke=null;if(line.length<3)return repaint();
  if([line[0],line.at(-1)].some(p=>toLine(shape(s).l,p,true)>24*u)){say('Begin and end the line on the edge of the selected part.');return repaint()}
  return change(()=>{s.p=redrawn(s,thin(line,1.2*u))})
 }
 // A line drawn with the button held is thinned out; a rib ends with it, an outline when it comes back to where it began.
 const run=stroke.p.slice(g.start-1),free=run.length>6;if(free)stroke.p.splice(g.start-1,run.length,...thin(run,1.2*u));
 if(free&&(tool==='rib'||stroke.p.length>3&&gap(stroke.p.at(-1),stroke.p[0])<22*u))return drawEnd();
 editorTell()
}
draw.ondblclick=()=>{if(stroke&&!stroke.edge){if(gap(stroke.p.at(-1),stroke.p.at(-2)??[1e9,0])<4*dot())stroke.p.pop();drawEnd()}};

// What was drawn becomes a part. It goes to the palm of what was selected, or else to the one it lies on or next to.
function drawEnd(){
 const p=stroke?.p.map(round)??[],what=tool;stroke=null;if(p.length<(what==='rib'?2:3)){repaint();return}
 change(()=>{
  const palm=what==='hole'?null:palmFor(p,what),n=freeName((palm?palm.name+' · ':'')+DRAWN[what].toLowerCase());
  const s=what==='rib'?{n,g:1,poly:false,p:p.map(q=>[...q,4])}:what==='hole'?{n,g:2,poly:true,p,cut:true}:{n,g:0,poly:true,p};groups().push(s);sel=[s];selPalm='';spot=-1;
  if(what==='rib')table().guides.push({id:freeId(table().guides,'g'),line:n,palm:palm.id});
  else if(palm){table().surfaces.push({id:freeId(table().surfaces,'s'),contour:n,kind:what,palm:palm.id,on:true});if(what==='leaf')ribsFor(s,palm)}
 });
 setTool('select')
}
const middle=p=>[p.reduce((a,q)=>a+q[0],0)/p.length,p.reduce((a,q)=>a+q[1],0)/p.length];
const FULL='There are '+PALMS_MAX+' palms already, the most there can be.',used=id=>table().surfaces.some(r=>r.palm===id)||table().guides.some(r=>r.palm===id);
function addPalm(name,role='far'){
 const l=table().palms;
 if(l.length>=PALMS_MAX){const i=l.findIndex(p=>!used(p.id));if(i<0){say(FULL+' The part belongs to “'+l.at(-1).name+'”.');return l.at(-1)}l.splice(i,1)}
 let n=name,i=2;while(l.some(p=>p.name===n))n=name+' '+i++;const p={id:freeId(l,'p'),name:n,hub:null,role};l.push(p);return p
}
function palmFor(p,what){
 const mine=table().palms.find(q=>q.id===palmOf(sel[0]??{}));if(mine)return mine;
 const c=middle(p),l=groups().filter(s=>s.poly&&rowOf(s)&&(what==='rib'||rowOf(s).kind===what)),on=l.find(s=>within(s,c));if(on)return table().palms.find(q=>q.id===palmOf(on));
 if(what!=='trunk'){const by=l.map(s=>[Math.min(...s.p.map(q=>gap(q,c))),s]).sort((a,b)=>a[0]-b[0])[0];if(by&&by[0]*step()<170)return table().palms.find(q=>q.id===palmOf(by[1]))}
 // The first two of a kind get the leading parts of the show.
 const has=r=>table().palms.some(q=>q.role===r),roles=what==='trunk'?['left','right']:['reveal','echo'];return addPalm(what==='trunk'?'Trunk':'Crown',roles.find(r=>!has(r)))
}
/** The light needs a rib within 170 px of every leaf. A crown drawn as one outline gets them from its middle outwards, a frond along its length. */
function ribsFor(s,palm){
 const [l,t,r,b]=shape(s).box,far=130/step(),lines=()=>groups().filter(q=>!q.poly&&guideOf(q)).map(q=>shape(q).l),dots=[];
 for(let y=0;y<24;y++)for(let x=0;x<24;x++){const p=[l+(x+.5)*(r-l)/24,t+(y+.5)*(b-t)/24];if(within(s,p))dots.push(p)}
 const bare=()=>{const k=lines();return dots.filter(p=>!k.some(q=>toLine(q,p)<far))},put=(...p)=>{if(table().guides.length>=100||groups().length>=150)return false;const n=freeName(palm.name+' · rib');groups().push({n,g:1,poly:false,p:p.map(q=>[...round(q),4])});table().guides.push({id:freeId(table().guides,'g'),line:n,palm:palm.id});return true};
 let open=bare();if(open.length<=dots.length*.15)return;
 const wide=(r-l)/(b-t);if(!palm.hub&&wide>.5&&wide<2&&Math.min(r-l,b-t)*step()>200)palm.hub=round(middle(dots));
 if(palm.hub&&within(s,palm.hub)){
  for(let i=0;i<12;i++){const a=(i+.5)/12*2*Math.PI,d=[Math.cos(a),Math.sin(a)],on=n=>[palm.hub[0]+d[0]*n,palm.hub[1]+d[1]*n];let n=0;while(within(s,on(n+8)))n+=8;if(n*step()>90&&!put(on(n*.08),on(n*.55),on(n*.96)))return}
  open=bare()
 }
 for(let i=0;i<8&&open.length>dots.length*.15;i++){
  const from=palm.hub?nearest(open,palm.hub):open[0],near=open.filter(p=>gap(p,from)<420/step()),c=middle(near);let xx=0,xy=0,yy=0;for(const p of near){const x=p[0]-c[0],y=p[1]-c[1];xx+=x*x;xy+=x*y;yy+=y*y}
  const a=.5*Math.atan2(2*xy,xx-yy),d=[Math.cos(a),Math.sin(a)],on=near.map(p=>(p[0]-c[0])*d[0]+(p[1]-c[1])*d[1]),lo=Math.min(...on)-1,hi=Math.max(...on)+1;
  if(!put([c[0]+d[0]*lo,c[1]+d[1]*lo],c,[c[0]+d[0]*hi,c[1]+d[1]*hi]))return;const left=bare();if(left.length>=open.length)return;open=left
 }
}
// Leaves that are to be lit and are far from every rib get theirs.
function ribsForAll(){for(const s of sel){const r=rowOf(s),p=r&&table().palms.find(p=>p.id===r.palm);if(p&&r.on&&r.kind==='leaf')ribsFor(s,p)}}
/** What the parts cover together, as outlines traced dot by dot: the holes in them come back as holes. Slits thinner than the soft edge of a cut are closed. */
function united(l){
 const b=l.map(s=>shape(s).box),x0=Math.min(...b.map(b=>b[0])),y0=Math.min(...b.map(b=>b[1])),x1=Math.max(...b.map(b=>b[2])),y1=Math.max(...b.map(b=>b[3])),k=Math.min(step(),4000/Math.max(x1-x0,y1-y0)),w=Math.ceil((x1-x0)*k)+3,h=Math.ceil((y1-y0)*k)+3;
 const c=make(w,h).getContext('2d',{willReadFrequently:true});c.setTransform(k,0,0,k,1-x0*k,1-y0*k);c.fillStyle=c.strokeStyle='#fff';c.lineWidth=2.5/k;for(const s of l){c.fill(shape(s).path,'evenodd')}
 const d=c.getImageData(0,0,w,h).data,on=(x,y)=>x>=0&&y>=0&&x<w&&y<h&&d[4*(y*w+x)+3]>127,next=new Map,put=(a,b)=>{const q=next.get(a);q?q.push(b):next.set(a,[b])},v=w+1;
 // Each side of a lit dot that has a dark one beside it, clockwise around the lit one.
 for(let y=0;y<h;y++)for(let x=0;x<w;x++)if(on(x,y)){const a=y*v+x;if(!on(x,y-1))put(a,a+1);if(!on(x+1,y))put(a+1,a+1+v);if(!on(x,y+1))put(a+1+v,a+v);if(!on(x-1,y))put(a+v,a)}
 const loops=[];
 while(next.size){
  const [start]=next.keys(),way=[];let q=start,was=0;
  do{const o=next.get(q),turn=o.length>1&&was?o.findIndex(n=>n-q===(was===1?v:was===v?-1:was===-1?-v:1)):0,n=o.splice(Math.max(0,turn),1)[0];if(!o.length)next.delete(q);way.push([q%v,Math.floor(q/v)]);was=n-q;q=n}while(q!==start);
  let area=0;way.forEach((p,i)=>{const r=way[(i+1)%way.length];area+=(p[0]*r[1]-r[0]*p[1])/2});loops.push({way,area})
 }
 // Lines between the middles of the steps, thinned out; long stretches keep points, or the curve would swing out beside them.
 const line=({way})=>{const m=way.map((p,i)=>{const r=way[(i+1)%way.length];return [(p[0]+r[0])/2,(p[1]+r[1])/2]}),far=m.reduce((a,p,i)=>gap(p,m[0])>gap(m[a],m[0])?i:a,0);let p=[];
  for(let tol=1.2;;tol*=1.4){p=[...thin(m.slice(0,far+1),tol).slice(0,-1),...thin([...m.slice(far),m[0]],tol).slice(0,-1)];p=p.flatMap((a,i)=>{const b=p[(i+1)%p.length],n=Math.ceil(gap(a,b)/45);return Array.from({length:n},(_,j)=>[a[0]+(b[0]-a[0])*j/n,a[1]+(b[1]-a[1])*j/n])});if(p.length<700)break}
  return p.map(p=>round([(p[0]-1)/k+x0,(p[1]-1)/k+y0]))};
 const wide=({way,area})=>2*Math.abs(area)/way.length;
 return {outer:loops.filter(q=>q.area>150).sort((a,b)=>b.area-a.area).map(line),holes:loops.filter(q=>q.area<-150&&wide(q)>4).map(line)}
}
// Several parts of one kind become one, or as many as do not touch. They stay with the palm of the first.
const joinable=()=>{const l=sel.filter(rowOf);return l.length>1&&l.every(s=>rowOf(s).kind===rowOf(l[0]).kind&&rowOf(s).on===rowOf(l[0]).on)?l:null};
function join(){
 const l=joinable();if(!l)return;const {outer,holes}=united(l);if(!outer.length)return;
 // A hole becomes a cutout, and a cutout darkens whatever stands in it.
 const others=groups().filter(s=>!l.includes(s)&&s.g===0&&rowOf(s)),inIt=others.find(s=>holes.some(p=>{const hole={p,poly:true},[a,b,c,d]=shape(hole).box;let n=0,all=0;for(let y=0;y<24;y++)for(let x=0;x<24;x++){const q=[a+(x+.5)*(c-a)/24,b+(y+.5)*(d-b)/24];if(within(hole,q)){all++;if(within(s,q))n++}}return n>all*.03}));
 if(inIt)return say('Not joined: “'+inIt.n+'” shows through a hole between them and would go dark.');

 change(()=>{
  const row=rowOf(l[0]),palm=palmName(row.palm),names=l.map(s=>s.n),place=groups().indexOf(l[0]);proj.mask.groups=groups().filter(s=>!l.includes(s));table().surfaces=table().surfaces.filter(r=>!names.includes(r.contour));
  sel=outer.map((p,i)=>{const s={n:freeName(palm+' · '+DRAWN[row.kind].toLowerCase()),g:0,poly:true,p};groups().splice(place+i,0,s);table().surfaces.push({id:freeId(table().surfaces,'s'),contour:s.n,kind:row.kind,palm:row.palm,on:row.on});return s});
  for(const p of holes)groups().push({n:freeName(palm+' · cutout'),g:2,poly:true,p,cut:true});selPalm='';spot=-1
 })
}
function drop(){
 if(!sel.length)return;
 change(()=>{
  if(spot>=0&&sel.length===1&&sel[0].p.length>(sel[0].poly?3:2)){sel[0].p.splice(spot,1);spot=-1;return}
  const names=sel.map(s=>s.n);proj.mask.groups=groups().filter(s=>!sel.includes(s));table().surfaces=table().surfaces.filter(r=>!names.includes(r.contour));table().guides=table().guides.filter(r=>!names.includes(r.line));sel=[];selPalm='';spot=-1
 })
}
// Larger, smaller and turned, around the middle of what is selected, or around the middle of its crown.
function turn(scale,angle){
 if(!sel.length)return;
 change(()=>{const p=table().palms.find(q=>q.id===selPalm),b=sel.map(s=>shape(s).box),c=p?.hub??[(Math.min(...b.map(b=>b[0]))+Math.max(...b.map(b=>b[2])))/2,(Math.min(...b.map(b=>b[1]))+Math.max(...b.map(b=>b[3])))/2],x=Math.cos(angle)*scale,y=Math.sin(angle)*scale;
  for(const s of sel)s.p=s.p.map(q=>[...round([c[0]+(q[0]-c[0])*x-(q[1]-c[1])*y,c[1]+(q[0]-c[0])*y+(q[1]-c[1])*x]),...q.slice(2).map(r=>r*scale)])})
}

function setTool(t){tool=t;stroke=null;if(t==='rib')ribsOn=true;editorTell()}
// A picture larger than the window never leaves it.
function viewFit(){view.k=Math.max(.5,Math.min(12,view.k));const free=(v,n)=>view.k>=1?Math.max(n*(1-view.k)-n*.3,Math.min(n*.3,v)):Math.max(-n*.2,Math.min(n*(1.2-view.k),v));view.x=free(view.x,W);view.y=free(view.y,H)}
function zoom(by,x=W/2,y=H/2){const k=Math.max(.5,Math.min(12,view.k*by)),f=k/view.k;view={k,x:x-(x-view.x)*f,y:y-(y-view.y)*f};viewFit();repaint()}
draw.addEventListener('wheel',e=>{
 e.preventDefault();const b=draw.getBoundingClientRect(),s=(b.width||960)/W;
 if(e.ctrlKey||e.metaKey)zoom(Math.exp(-e.deltaY*(e.deltaMode?.05:.01)),(e.clientX-b.left)/s,(e.clientY-b.top)/s);else{view.x-=e.deltaX/s;view.y-=e.deltaY/s;viewFit();repaint()}
},{passive:false});
new ResizeObserver(repaint).observe(draw);
const TOOL_KEYS={KeyV:'select',KeyE:'edge',KeyL:'leaf',KeyT:'trunk',KeyH:'hole',KeyR:'rib'},ARROWS={ArrowLeft:[-1,0],ArrowRight:[1,0],ArrowUp:[0,-1],ArrowDown:[0,1]};
function editorKey(e){
 const cmd=e.metaKey||e.ctrlKey,done=()=>e.preventDefault();if(e.target?.type==='range'&&ARROWS[e.code])return;
 if(cmd){if(e.code==='KeyZ'){done();e.shiftKey?redo():undo()}else if(e.code==='KeyY'){done();redo()}return}
 if(e.code==='Space'){if(e.target?.tagName!=='BUTTON'){done();space=true}return}
 if(TOOL_KEYS[e.code]&&!e.repeat)return setTool(TOOL_KEYS[e.code]);
 if(e.code==='Escape'){if(stroke){stroke=null;grab=null}else if(tool!=='select')return setTool('select');else if(spot>=0)spot=-1;else return select([]);return editorTell()}
 if(e.code==='Enter'&&stroke&&!stroke.edge){done();return drawEnd()}
 if(e.code==='Backspace'||e.code==='Delete'){done();if(stroke){stroke.p.pop();if(!stroke.p.length)stroke=null;return repaint()}return drop()}
 if(e.code==='Digit0'){view={k:1,x:0,y:0};return repaint()}if(e.code==='Equal')return zoom(1.4);if(e.code==='Minus')return zoom(1/1.4);
 const d=ARROWS[e.code];if(!d||!sel.length||grab)return;done();
 // One dot of the output, ten with Shift. Presses close together are one step of Undo.
 const n=(e.shiftKey?10:1)/step(),now=performance.now();if(now-nudgeAt>900)snap();nudgeAt=now;
 if(spot>=0&&sel.length===1){const q=sel[0].p[spot];sel[0].p[spot]=[...round([q[0]+d[0]*n,q[1]+d[1]*n]),...q.slice(2)]}else shift([d[0]*n,d[1]*n],sel.map(s=>s.p),table().palms.find(q=>q.id===selPalm)?.hub);
 edited()
}
function editorKeyUp(e){if(e.code==='Space')space=false}

for(const b of document.querySelectorAll('[data-tool]'))b.onclick=()=>{b.blur();setTool(b.dataset.tool)};
const press=(id,run)=>$(id).onclick=()=>{$(id).blur();run()};
press('undoBtn',undo);press('redoBtn',redo);press('zoomIn',()=>zoom(1.4));press('zoomOut',()=>zoom(1/1.4));press('zoomFit',()=>{view={k:1,x:0,y:0};repaint()});
press('dimOn',()=>{dimOn=!dimOn;play=dimOn?'align':'setup';editorTell()});press('dimOne',()=>{dimOne=!dimOne;editorTell()});press('ribsOn',()=>{ribsOn=!ribsOn;editorTell()});
press('bigger',()=>turn(1.03,0));press('smaller',()=>turn(1/1.03,0));press('turnL',()=>turn(1,-Math.PI/90));press('turnR',()=>turn(1,Math.PI/90));press('delBtn',()=>{spot=-1;drop()});
press('joinBtn',join);press('partOn',()=>{const l=sel.map(rowOf).filter(Boolean);if(l.length)change(()=>{const on=!l.every(r=>r.on);for(const r of l)r.on=on;ribsForAll()})});
press('allOfPalm',()=>{const p=palmShown();if(p)select(groups().filter(s=>palmOf(s)===p.id),p.id)});
$('nameIn').onchange=()=>{const s=sel[0],n=$('nameIn').value.trim();if(!s||!n||n===s.n)return editorTell();if(taken(n,s)){say('Another part has this name.');return editorTell()}change(()=>{for(const r of table().surfaces)if(r.contour===s.n)r.contour=n;for(const g of table().guides)if(g.line===s.n)g.line=n;s.n=n})};
$('palmIn').onchange=()=>{
 const to=$('palmIn').value;$('palmIn').blur();if(to==='new'&&table().palms.length>=PALMS_MAX&&table().palms.every(p=>used(p.id))){say(FULL);return editorTell()}
 change(()=>{
  const id=to==='new'?addPalm('Palm').id:to;
  for(const s of sel){
   const r=rowOf(s)??guideOf(s);if(!id){table().surfaces=table().surfaces.filter(q=>q.contour!==s.n);table().guides=table().guides.filter(q=>q.line!==s.n);continue}
   if(r)r.palm=id;else if(s.g===0)table().surfaces.push({id:freeId(table().surfaces,'s'),contour:s.n,kind:'leaf',palm:id,on:true});else if(!s.poly)table().guides.push({id:freeId(table().guides,'g'),line:s.n,palm:id})
  }
  ribsForAll()
 })
};
$('kindIn').onchange=()=>{const l=sel.map(rowOf).filter(Boolean),kind=$('kindIn').value;change(()=>{for(const r of l)r.kind=kind;ribsForAll()});$('kindIn').blur()};
$('palmName').onchange=()=>{const p=palmShown(),n=$('palmName').value.trim();if(p&&n)change(()=>{p.name=n});else editorTell()};
$('roleIn').onchange=()=>{const p=palmShown();if(p)change(()=>{p.role=$('roleIn').value});$('roleIn').blur()};
for(const [id,key,by] of [['mx','dx',1],['my','dy',1],['mz','zoom',100]])$(id).onchange=()=>{const v=+$(id).value/by;if($(id).value!==''&&Number.isFinite(v)&&v!==proj.mask[key])change(()=>{proj.mask[key]=v});else editorTell()};
for(const [id,key] of [['fitTrunk','trunk'],['fitLeaf','leaf'],['fitFade','fade']]){$(id).oninput=()=>$(id+'O').textContent=$(id).value+' px';$(id).onchange=()=>{$(id).blur();change(()=>{table().fit[key]=+$(id).value})}}
$('photoLight').oninput=()=>{$('photoO').textContent=$('photoLight').value+'%';repaint()};$('photoLight').onchange=()=>$('photoLight').blur();$('photoLight').oninput();

// What depends on the finished map. It comes a moment after an edit, when something may be being typed already.
function mapTell(){
 $('approvedO').textContent=!projecting()?'No projector window':approvalFault()||'Approved for this projector';$('approve').disabled=!projecting();
 const dark=groveAir?.key===groveKey()?sel.filter(s=>rowOf(s)?.on&&!groveAir.lit[table().surfaces.indexOf(rowOf(s))]):[];
 $('darkHint').hidden=!dark.length;$('darkHint').textContent=dark.length?(sel.length>1?dark.length+' of these get':'It gets')+' no light: too thin for its distance from the edge, behind another part, or far from every rib.':''
}
// Everything beside the picture, from what is.
function editorTell(){
 if(!editing)return;repaint();
 const one=sel.length===1&&sel[0],rows=sel.map(rowOf).filter(Boolean),p=palmShown(),m=proj.mask,same=l=>new Set(l).size===1?l[0]:'';
 for(const b of document.querySelectorAll('[data-tool]'))active(b,b.dataset.tool===tool);draw.style.cursor=tool==='select'?'default':'crosshair';
 $('undoBtn').disabled=!undoList.length;$('redoBtn').disabled=!redoList.length;sw('dimOn',dimOn);sw('dimOne',dimOne);sw('ribsOn',ribsOn);$('dimOne').disabled=!dimOn;
 alignPart=dimOne&&rows.length===1&&one?table().surfaces.indexOf(rows[0])+1:-1;
 mapTell();
 $('partName').textContent=!sel.length?'Nothing selected':one?{leaf:'Leaves',trunk:'Trunk',hole:'Cutout',rib:'Rib',line:'Line for the creatures',none:'Not a palm part'}[kindOf(one)]:p?p.name+' · '+sel.length+' parts':sel.length+' parts';
 $('partOn').hidden=!rows.length;sw('partOn',rows.length&&rows.every(r=>r.on));$('partHint').hidden=!!sel.length;$('partBody').hidden=!sel.length;$('nameIn').parentElement.hidden=!one;if(one)$('nameIn').value=one.n;
 $('palmIn').replaceChildren(...[['','— none, no light —'],...table().palms.map(p=>[p.id,p.name]),['new','New palm']].map(([v,t])=>new Option(t,v)));$('palmIn').value=same(sel.map(palmOf));$('palmIn').parentElement.hidden=sel.some(s=>s.g===2);
 $('kindIn').parentElement.hidden=!rows.length;$('kindIn').value=same(rows.map(r=>r.kind));$('allOfPalm').hidden=!p;$('joinBtn').hidden=!joinable();$('palmBody').hidden=!p;if(p){$('palmName').value=p.name;$('roleIn').value=p.role}
 $('mx').value=Math.round(m.dx*10)/10;$('my').value=Math.round(m.dy*10)/10;$('mz').value=Math.round(m.zoom*1000)/10;for(const [id,key] of [['fitTrunk','trunk'],['fitLeaf','leaf'],['fitFade','fade']]){$(id).value=table().fit[key];$(id+'O').textContent=table().fit[key]+' px'}
 $('stageHint').hidden=tool==='select';$('stageHint').textContent=tool==='edge'?one&&one.poly?'Trace the new edge: begin and end on the outline':'Click the part whose edge you want to redraw':tool==='rib'?'From the crown outwards: click points, or draw it in one go. Enter ends it':'Click points, or draw around it in one go. Enter or a click on the first point closes it';
 const order=table().palms.map(p=>[p.name,groups().filter(s=>palmOf(s)===p.id)]);order.push(['Cutouts',groups().filter(s=>s.g===2)],['No palm, no light',groups().filter(s=>s.g!==2&&s.poly&&!palmOf(s))],['Lines for the creatures',groups().filter(s=>kindOf(s)==='line')]);
 $('parts').replaceChildren(...order.filter(([,l])=>l.length).flatMap(([name,l])=>{const h=document.createElement('h4');h.textContent=name;return [h,...l.map(s=>{const b=document.createElement('button'),k=kindOf(s);b.textContent=s.n.startsWith(name+' · ')?s.n.slice(name.length+3):s.n||'(no name)';b.style.setProperty('--c',COLORS[k]);b.classList.toggle('off',!!rowOf(s)&&!rowOf(s).on);active(b,sel.includes(s));b.onclick=e=>{b.blur();select(e.shiftKey?sel.includes(s)?sel.filter(x=>x!==s):[...sel,s]:[s])};return b})]}));
}
