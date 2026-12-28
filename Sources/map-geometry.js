// Where the wood of a mask is, in mask coordinates. Nothing here knows the page or the view.
// The outline and the middle line of a contour are kept until its points or the width of its zone change.
const outlines=new WeakMap;
function shapeOf(s,k){
 const key=k+JSON.stringify([s.p,s.poly,s.g]);let o=outlines.get(s);
 if(o?.key!==key){
  const line=polygon(s,k),xs=line.map(p=>p[0]),ys=line.map(p=>p[1]);
  o={key,line,middle:s.poly?null:sample(s.p,false),box:[Math.min(...xs),Math.min(...ys),Math.max(...xs),Math.max(...ys)]};outlines.set(s,o)
 }
 return o
}
// Is p inside a closed line? Where the line crosses itself, as at a sharp bend of a branch, both parts are inside.
function within(p,line){
 let n=0;for(let i=0;i<line.length;i++){
  const a=line[i],b=line[(i+1)%line.length],up=a[1]<=p[1];if(up===(b[1]<=p[1]))continue;
  const side=(b[0]-a[0])*(p[1]-a[1])-(p[0]-a[0])*(b[1]-a[1]);if(up&&side>0)n++;if(!up&&side<0)n--
 }
 return n!==0
}
// The place on a line that is nearest to p: at, its distance d, and the piece i with the part t of it.
function nearestOn(p,line,closed){
 let best={d:Infinity};for(let i=0;i<line.length-(closed?0:1);i++){
  const a=line[i],b=line[(i+1)%line.length],dx=b[0]-a[0],dy=b[1]-a[1],t=Math.max(0,Math.min(1,((p[0]-a[0])*dx+(p[1]-a[1])*dy)/(dx*dx+dy*dy||1))),at=[a[0]+dx*t,a[1]+dy*t],d=Math.hypot(p[0]-at[0],p[1]-at[1]);
  if(d<best.d&&(dx||dy))best={at,d,i,t}
 }
 return best
}
// Half the thickness of the wood at p, up to WIDEST: more than that limits no branch.
const WIDEST=100;
// The direction into the wood from a place on its outline. At a corner it lies between both sides: straight in from one side may lead out through the other.
function inwards({at,i,t},line){
 const N=line.length,normal=i=>{const a=line[i],b=line[(i+1)%N],l=Math.hypot(b[0]-a[0],b[1]-a[1]);return l?[(a[1]-b[1])/l,(b[0]-a[0])/l]:[0,0]};
 let n=normal(i);if(t===0||t===1){const o=normal((i+(t?1:N-1))%N),x=n[0]+o[0],y=n[1]+o[1],l=Math.hypot(x,y);if(l>.01)n=[x/l,y/l]}
 return within([at[0]+n[0]*.1,at[1]+n[1]*.1],line)?n:[-n[0],-n[1]]
}
function halfAt(p,o,k){
 if(o.middle){const {i,t}=nearestOn(p,o.middle,false);return i===undefined?1:Math.max(.5,k*(o.middle[i][2]+(o.middle[i+1][2]-o.middle[i][2])*t))}
 // A trunk has no middle line: go inwards from the outline until the other side comes nearer.
 const edge=nearestOn(p,o.line,true),n=inwards(edge,o.line);let half=0;
 for(let s=1;s<WIDEST+2.5;s+=2.5){
  const q=[edge.at[0]+n[0]*s,edge.at[1]+n[1]*s];if(!within(q,o.line))break;
  const {d}=nearestOn(q,o.line,true);if(d<half-.5)break;half=Math.max(half,d)
 }
 return Math.min(WIDEST,half)
}
// The visible wood at p, or the nearest within reach of it: its number i, half its thickness there, whether p is inside, and else the nearest place on its outline (edge) with the way in. Of several around p the trunk comes first, then the one p is deepest in.
function woodNear(m,p,reach){
 let found=null;
 m.groups.forEach((s,i)=>{
  if(s.g>1||!m.on[s.g])return;
  const k=m.width[s.g],o=shapeOf(s,k),[l,t,r,b]=o.box;if(p[0]<l-reach||p[0]>r+reach||p[1]<t-reach||p[1]>b+reach)return;
  const inside=within(p,o.line);if(!inside&&found?.inside)return;
  const edge=nearestOn(p,o.line,true);if(!inside&&edge.d>reach)return;
  const first=!found||inside&&!found.inside||(inside?s.g<found.g||s.g===found.g&&edge.d>found.edge.d:edge.d<found.edge.d);
  if(first)found={i,g:s.g,inside,edge,k,o}
 });
 if(!found)return null;
 const {i,inside,edge,k,o}=found;return {i,inside,edge:edge.at,way:inwards(edge,o.line),half:halfAt(inside?p:edge.at,o,k),line:o.line}
}
// Where a branch pressed at p begins. Inside wood it stays there. Within reach of wood it goes into it, by its own half thickness but not past the middle, so that the two overlap. cap is 70% of the half thickness of the wood there; with fit the branch is no thicker. radius is what is set; width is that of the zone of the branches.
function branchStart(m,p,reach,radius,fit){
 const wood=woodNear(m,p,reach),width=m.width[1];if(!wood)return {p,press:p,i:-1,cap:Infinity};
 const cap=Math.max(1,wood.half*.7/width),at={p,press:p,i:wood.i,cap,line:wood.line};if(wood.inside)return at;
 let d=Math.min(wood.half,Math.max(3,(fit?Math.min(radius,cap):radius)*width));
 for(let n=0;n<8;n++,d/=2){const q=[wood.edge[0]+wood.way[0]*d,wood.edge[1]+wood.way[1]*d];if(within(q,wood.line))return {...at,p:q}}
 return {...at,p:wood.edge}
}
// The visible contour a click at p means, or null. Where several overlap it is the thinnest there, so that a twig can be reached on its limb and a branch on the trunk; a cutout comes last. A thin branch can also be hit beside its middle line, within reach.
function contourAt(m,p,reach){
 let best=null,rank=0,near=null,off=reach;
 for(const s of m.groups){
  if(!m.on[s.g])continue;
  const k=m.width[s.g],o=shapeOf(s,k),[l,t,r,b]=o.box;if(p[0]<l-reach||p[0]>r+reach||p[1]<t-reach||p[1]>b+reach)continue;
  if(within(p,o.line)){const v=(s.g>1?1000:0)+halfAt(p,o,k);if(!best||v<rank){best=s;rank=v}}
  else if(o.middle){const {d}=nearestOn(p,o.middle,false);if(d<=off){off=d;near=s}}
 }
 // Beside a thin branch that lies on a cutout, the branch is meant.
 return best&&best.g<2?best:near||best
}
