// The outlines and ribs of palms as shapes: what a line drawn by hand becomes, and where a leaf needs a rib. Pure, for the editors of Tree Live and Palm Live. l is a curve as a list of points, step the output pixels in one unit of the mask.
const palmKit=(()=>{
 const gap=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1]),round=p=>p.map(v=>Math.round(v*100)/100),middle=p=>[p.reduce((a,q)=>a+q[0],0)/p.length,p.reduce((a,q)=>a+q[1],0)/p.length];
 const nearest=(l,p)=>l.reduce((a,q)=>gap(q,p)<gap(a,p)?q:a),box=l=>{let a=Infinity,b=Infinity,c=-Infinity,d=-Infinity;for(const [x,y] of l){a=Math.min(a,x);b=Math.min(b,y);c=Math.max(c,x);d=Math.max(d,y)}return [a,b,c,d]};
 const toLine=(l,p,closed)=>{let best=Infinity;for(let i=closed?0:1;i<l.length;i++){const a=l.at(i-1),b=l[i],dx=b[0]-a[0],dy=b[1]-a[1],t=Math.max(0,Math.min(1,((p[0]-a[0])*dx+(p[1]-a[1])*dy)/(dx*dx+dy*dy||1e-9)));best=Math.min(best,Math.hypot(p[0]-a[0]-t*dx,p[1]-a[1]-t*dy))}return best};
 // Where an outline crosses itself there is a hole, as in the map of the light.
 const inside=(l,p)=>{let is=false;for(let i=0,j=l.length-1;i<l.length;j=i++){const a=l[i],b=l[j];if((a[1]>p[1])!==(b[1]>p[1])&&p[0]<(b[0]-a[0])*(p[1]-a[1])/(b[1]-a[1])+a[0])is=!is}return is};
 const dotsOf=(l,n=24)=>{const [a,b,c,d]=box(l),out=[];for(let y=0;y<n;y++)for(let x=0;x<n;x++){const p=[a+(x+.5)*(c-a)/n,b+(y+.5)*(d-b)/n];if(inside(l,p))out.push(p)}return out};
 const area=l=>{let s=0;l.forEach((p,i)=>{const q=l[(i+1)%l.length];s+=p[0]*q[1]-q[0]*p[1]});return Math.abs(s)/2};
 /** The curve of an outline as [x, y, where between its points]. */
 function ring(s){const n=s.p.length,l=sample(s.p,s.poly),out=[],at=i=>s.p[s.poly?(i+n)%n:Math.max(0,Math.min(n-1,i))];let j=0;
  for(let i=0;i<n-(s.poly?0:1);i++){const steps=Math.max(5,Math.ceil(gap(at(i),at(i+1))/3));for(let k=0;k<steps;k++)out.push([...l[j++].slice(0,2),i+k/steps])}return out}
 /** Leaves out what a line can do without, to within tol. */
 function thin(p,tol){
  if(p.length<3)return p;const keepers=new Set([0,p.length-1]),todo=[[0,p.length-1]];
  while(todo.length){const [a,b]=todo.pop();let far=tol,i=-1;for(let j=a+1;j<b;j++){const d=toLine([p[a],p[b]],p[j]);if(d>far){far=d;i=j}}if(i>=0){keepers.add(i);todo.push([a,i],[i,b])}}
  return p.filter((_,i)=>keepers.has(i))
 }
 // The two ways round an outline between the ends of a line: from its start to its end, and on from there to its start.
 function ways(s,line){
  const l=ring(s),n=s.p.length,a=nearest(l,line[0]),b=nearest(l,line.at(-1)),way=(from,to)=>{const span=((to[2]-from[2])%n+n)%n;return {curve:l.filter(q=>((q[2]-from[2])%n+n)%n<=span),points:s.p.map((q,i)=>[((i-from[2])%n+n)%n,q]).filter(([u])=>u>0&&u<span).sort((x,y)=>x[0]-y[0]).map(([,q])=>q)}};
  return [way(a,b),way(b,a)]
 }
 const flat=l=>l.map(q=>round(q.slice(0,2)));
 /** An outline with one stretch traced anew. The line begins and ends on it; of the two ways round, the one nearer to the line goes. */
 function redrawn(s,line){const [one,two]=ways(s,line),off=w=>w.curve.reduce((sum,q)=>sum+toLine(line,q),0)/Math.max(1,w.curve.length);return flat(off(one)<=off(two)?[...line,...two.points]:[...line.slice().reverse(),...one.points])}
 /** Both parts of an outline that a line cuts from edge to edge. */
 function halves(s,line){const [one,two]=ways(s,line);return [flat([...line,...two.points]),flat([...line.slice().reverse(),...one.points])]}
 /**
  * The ribs a leaf still needs, as lines of three points: the light needs one within 170 px. lines: the ribs there are. A crown drawn as one outline gets them from its middle outwards, a frond along its length.
  * hub comes back too, as a crown may get its middle here. room: how many ribs may be added.
  */
 function ribsFor(l,{lines,hub,step,room}){
  const [a,b,c,d]=box(l),far=130/step,dots=dotsOf(l),all=lines.slice(),ribs=[],bare=()=>dots.filter(p=>!all.some(q=>toLine(q,p)<far)),put=(...p)=>{if(ribs.length>=room)return false;ribs.push(p.map(round));all.push(sample(p));return true};
  let open=bare();if(open.length<=dots.length*.15)return {hub,ribs};
  const wide=(c-a)/(d-b);if(!hub&&wide>.5&&wide<2&&Math.min(c-a,d-b)*step>200)hub=round(middle(dots));
  if(hub&&inside(l,hub)){
   for(let i=0;i<12;i++){const a=(i+.5)/12*2*Math.PI,d=[Math.cos(a),Math.sin(a)],on=n=>[hub[0]+d[0]*n,hub[1]+d[1]*n];let n=0;while(inside(l,on(n+8)))n+=8;if(n*step>90&&!put(on(n*.08),on(n*.55),on(n*.96)))return {hub,ribs}}
   open=bare()
  }
  for(let i=0;i<8&&open.length>dots.length*.15;i++){
   const from=hub?nearest(open,hub):open[0],near=open.filter(p=>gap(p,from)<420/step),c=middle(near);let xx=0,xy=0,yy=0;for(const p of near){const x=p[0]-c[0],y=p[1]-c[1];xx+=x*x;xy+=x*y;yy+=y*y}
   const a=.5*Math.atan2(2*xy,xx-yy),d=[Math.cos(a),Math.sin(a)],on=near.map(p=>(p[0]-c[0])*d[0]+(p[1]-c[1])*d[1]),lo=Math.min(...on)-1,hi=Math.max(...on)+1;
   if(!put([c[0]+d[0]*lo,c[1]+d[1]*lo],c,[c[0]+d[0]*hi,c[1]+d[1]*hi]))break;const left=bare();if(left.length>=open.length)break;open=left
  }
  return {hub,ribs}
 }
 /** What several outlines cover together, traced dot by dot: outer ones, and the holes in them. Slits thinner than the soft edge of a cut are closed. */
 function united(list,step){
  const b=list.map(box),x0=Math.min(...b.map(b=>b[0])),y0=Math.min(...b.map(b=>b[1])),x1=Math.max(...b.map(b=>b[2])),y1=Math.max(...b.map(b=>b[3])),k=Math.min(step,4000/Math.max(x1-x0,y1-y0)),w=Math.ceil((x1-x0)*k)+3,h=Math.ceil((y1-y0)*k)+3;
  const c=Object.assign(document.createElement('canvas'),{width:w,height:h}).getContext('2d',{willReadFrequently:true});c.setTransform(k,0,0,k,1-x0*k,1-y0*k);c.fillStyle='#fff';for(const l of list){c.beginPath();l.forEach((p,i)=>i?c.lineTo(p[0],p[1]):c.moveTo(p[0],p[1]));c.closePath();c.fill('evenodd')}
  const d=c.getImageData(0,0,w,h).data,on=(x,y)=>x>=0&&y>=0&&x<w&&y<h&&d[4*(y*w+x)+3]>127,next=new Map,put=(a,b)=>{const q=next.get(a);q?q.push(b):next.set(a,[b])},v=w+1;
  // Each side of a lit dot that has a dark one beside it, clockwise around the lit one.
  for(let y=0;y<h;y++)for(let x=0;x<w;x++)if(on(x,y)){const a=y*v+x;if(!on(x,y-1))put(a,a+1);if(!on(x+1,y))put(a+1,a+1+v);if(!on(x,y+1))put(a+1+v,a+v);if(!on(x-1,y))put(a+v,a)}
  const loops=[];
  while(next.size){
   const [start]=next.keys(),way=[];let q=start,was=0;
   do{const o=next.get(q),turn=o.length>1&&was?o.findIndex(n=>n-q===(was===1?v:was===v?-1:was===-1?-v:1)):0,n=o.splice(Math.max(0,turn),1)[0];if(!o.length)next.delete(q);way.push([q%v,Math.floor(q/v)]);was=n-q;q=n}while(q!==start);
   let size=0;way.forEach((p,i)=>{const r=way[(i+1)%way.length];size+=(p[0]*r[1]-r[0]*p[1])/2});loops.push({way,size})
  }
  // Lines between the middles of the steps, thinned out; long stretches keep points, or the curve would swing out beside them.
  const line=({way})=>{const m=way.map((p,i)=>{const r=way[(i+1)%way.length];return [(p[0]+r[0])/2,(p[1]+r[1])/2]}),far=m.reduce((a,p,i)=>gap(p,m[0])>gap(m[a],m[0])?i:a,0);let p=[];
   for(let tol=1.2;;tol*=1.4){p=[...thin(m.slice(0,far+1),tol).slice(0,-1),...thin([...m.slice(far),m[0]],tol).slice(0,-1)];p=p.flatMap((a,i)=>{const b=p[(i+1)%p.length],n=Math.ceil(gap(a,b)/45);return Array.from({length:n},(_,j)=>[a[0]+(b[0]-a[0])*j/n,a[1]+(b[1]-a[1])*j/n])});if(p.length<700)break}
   return p.map(p=>round([(p[0]-1)/k+x0,(p[1]-1)/k+y0]))};
  const wide=({way,size})=>2*Math.abs(size)/way.length;
  return {outer:loops.filter(q=>q.size>150).sort((a,b)=>b.size-a.size).map(line),holes:loops.filter(q=>q.size<-150&&wide(q)>4).map(line)}
 }
 /** Does an outline show through a hole? A cutout there would darken it. */
 const showsIn=(hole,l)=>{const dots=dotsOf(hole);return dots.filter(p=>inside(l,p)).length>dots.length*.03};
 return {gap,round,middle,nearest,box,toLine,inside,dotsOf,area,ring,thin,redrawn,halves,ribsFor,united,showsIn}
})();
