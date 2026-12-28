// From a line traced by hand to the points of a branch. Nothing here knows the page: points go in and come out in one unit, whatever it is.
// The curve through the points is that of sample(), which also draws every saved mask, so the points are chosen to suit it and not the other way round.
const STROKEMAX=300;
const between=(a,b,t)=>[a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t],gapTo=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1]);
// How far p is from the line a–b.
function offLine(p,a,b){
 const dx=b[0]-a[0],dy=b[1]-a[1],t=Math.max(0,Math.min(1,((p[0]-a[0])*dx+(p[1]-a[1])*dy)/(dx*dx+dy*dy||1)));
 return Math.hypot(p[0]-a[0]-dx*t,p[1]-a[1]-dy*t)
}
// How far p is from a line of many points.
function offPath(p,q){let d=q.length<2?gapTo(p,q[0]):Infinity;for(let i=1;i<q.length;i++)d=Math.min(d,offLine(p,q[i-1],q[i]));return d}
// The same line with points at equal distances. Both ends stay.
function evenly(raw,step){
 const q=[raw[0]];let left=step;
 for(let i=1;i<raw.length;i++){
  let a=raw[i-1],d=gapTo(a,raw[i]);
  while(d>=left){a=between(a,raw[i],left/d);q.push(a);d=gapTo(a,raw[i]);left=step}
  left-=d
 }
 const end=raw.at(-1);if(q.length>1&&gapTo(q.at(-1),end)<step/2)q.pop();q.push(end);return q
}
// Takes out the shake of the hand: every point becomes the middle of its neighbours. Near an end and near a sharp bend fewer of them count, so those stay where they were drawn.
function steady(q){
 const reach=5,look=8,n=q.length,turn=q.map((p,i)=>{
  if(i<look||i>=n-look)return 0;
  const a=q[i-look],b=q[i+look],d=Math.abs(Math.atan2(b[1]-p[1],b[0]-p[0])-Math.atan2(p[1]-a[1],p[0]-a[0]));return Math.min(d,2*Math.PI-d)
 });
 const sharp=turn.map((t,i)=>t>.9&&turn.slice(i-look,i+look+1).every(v=>v<=t));
 return q.map((p,i)=>{
  let w=Math.min(reach,i,n-1-i);for(let k=0;k<w;k++)if(sharp[i-k]||sharp[i+k])w=k;
  let x=0,y=0;for(let k=-w;k<=w;k++){x+=q[i+k][0];y+=q[i+k][1]}
  return [x/(2*w+1),y/(2*w+1)]
 })
}
// Ramer–Douglas–Peucker: the places in q that are needed for a line that stays within tol.
function needed(q,tol){
 const keep=new Set([0,q.length-1]),todo=[[0,q.length-1]];
 while(todo.length){
  const [a,b]=todo.pop();let far=tol,at=-1;
  for(let i=a+1;i<b;i++){const d=offLine(q[i],q[a],q[b]);if(d>far){far=d;at=i}}
  if(at>0){keep.add(at);todo.push([a,at],[at,b])}
 }
 return [...keep].sort((a,b)=>a-b)
}
// The drawn curve from the second to the third of four points.
function middle(a,b,c,d){
 const all=sample([a,b,c,d],false),from=sample([a,b],false).length-1;
 return all.slice(from,all.length-sample([c,d],false).length+1)
}
// The points [x, y, radius] of a branch along a traced line, thick at its start. tol is how far the drawn curve may be from the steadied line. Less than two different points give null.
function fitStroke(raw,tol,start,tip){
 raw=raw.filter((p,i)=>!i||gapTo(p,raw[i-1])>0);if(raw.length<2)return null;
 const q=steady(evenly(raw,tol)),far=[0];for(let i=1;i<q.length;i++)far.push(far[i-1]+gapTo(q[i-1],q[i]));
 // A curve needs fewer points than a line with corners, so it begins with few.
 let at=needed(q,tol*4);
 // Between two points the curve can leave the line: then the place where it is farthest off becomes a point too. When a neighbour is much longer, its pull is the reason, and that one is halved.
 for(let more=true;more&&at.length<STROKEMAX;){
  const add=new Set,long=i=>i<0||i+1>=at.length?0:at[i+1]-at[i];
  for(let i=0;i+1<at.length;i++){
   const [a,b]=[at[i],at[i+1]],curve=middle(q[at[Math.max(0,i-1)]],q[a],q[b],q[at[Math.min(at.length-1,i+2)]]),line=q.slice(a,b+1);
   let worst=0,where=a+b>>1;for(let j=a+1;j<b;j++){const d=offPath(q[j],curve);if(d>worst){worst=d;where=j}}
   if(worst<=tol&&curve.every(p=>offPath(p,line)<=tol))continue;
   const n=long(i-1)>long(i+1)?i-1:i+1;
   if(long(n)>2*(b-a))add.add(at[n]+at[n+1]>>1);else if(b-a>1)add.add(where)
  }
  more=add.size>0;at=[...at,...[...add].slice(0,STROKEMAX-at.length)].sort((a,b)=>a-b)
 }
 if(at.length>STROKEMAX)at=[...at.slice(0,STROKEMAX-1),at.at(-1)];
 return at.map(i=>[...q[i],Math.max(1,start+(tip-start)*far[i]/far.at(-1))].map(v=>Math.round(v*100)/100))
}
