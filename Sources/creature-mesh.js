// Shapes for the creatures that are made of plates. A part is drawn once with a pen, in the words of an SVG path, and becomes triangles; a frame then only says which part goes where.
// Pure, like creature-sim.js: nothing here knows the page or the graphics card. What comes out is described at creatureParts.
const creTimes=(m,n)=>[m[0]*n[0]+m[2]*n[1],m[1]*n[0]+m[3]*n[1],m[0]*n[2]+m[2]*n[3],m[1]*n[2]+m[3]*n[3],m[0]*n[4]+m[2]*n[5]+m[4],m[1]*n[4]+m[3]*n[5]+m[5]];
const crePut=(m,x,y)=>[m[0]*x+m[2]*y+m[4],m[1]*x+m[3]*y+m[5]];
/** Where the next thing goes: at() moves, turns and scales for what it runs, paired() runs it for both sides, -1 and 1. */
function crePlace0(){
 const o={m:[1,0,0,1,0,0],
  at(x,y,a,sx,run,sy=sx){const was=o.m,c=Math.cos(a),s=Math.sin(a);o.m=creTimes(was,[c*sx,s*sx,-s*sy,c*sy,x,y]);run();o.m=was},
  paired(run,acrossY=false){for(const k of [-1,1])o.at(0,0,0,acrossY?1:k,()=>run(k),acrossY?k:1)}
 };return o
}
/** The outlines of a path: M, L, Q, C and Z, absolute. Curves become short straight pieces. */
function creOutlines(path){
 const t=path.match(/[MLQCZ]|-?\d*\.?\d+/g),out=[];let at=0,op='',p=null,line=null;const n=()=>+t[at++],pt=()=>[n(),n()];
 while(at<t.length){
  if(/[MLQCZ]/.test(t[at]))op=t[at++];
  if(op==='M'){line={points:[p=pt()],closed:false};out.push(line);op='L'}
  else if(op==='L')line.points.push(p=pt());
  else if(op==='Z'){line.closed=true;op=''}
  else if(op==='Q'||op==='C'){
   const a=p,b=pt(),c=op==='C'?pt():null,e=pt(),long=creGap(a,b)+(c?creGap(b,c)+creGap(c,e):creGap(b,e)),steps=Math.max(4,Math.min(long>900?44:14,Math.ceil(long/14)));
   for(let i=1;i<=steps;i++){const u=i/steps,v=1-u;line.points.push([0,1].map(k=>c?a[k]*v*v*v+3*b[k]*u*v*v+3*c[k]*u*u*v+e[k]*u*u*u:a[k]*v*v+2*b[k]*u*v+e[k]*u*u))}p=e
  }else throw Error('creature path: '+path)
 }
 for(const l of out){const q=l.points;l.points=q.filter((v,i)=>!i||creGap(v,q[i-1])>1e-3);if(l.closed&&creGap(l.points[0],l.points.at(-1))<1e-3)l.points.pop()}
 return out
}
/** Triangles of a closed outline without holes, as indices: corners are cut off one after the other. */
function creTriangles(p){
 const cross=(a,b,c)=>(b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0]),n=p.length;let area=0;for(let i=0;i<n;i++){const a=p[i],b=p[(i+1)%n];area+=a[0]*b[1]-b[0]*a[1]}
 const left=[...p.keys()],out=[];if(area<0)left.reverse();
 while(left.length>3){
  let cut=-1,flat=-1,most=-Infinity;
  for(let i=0;i<left.length;i++){
   const [a,b,c]=[left[(i+left.length-1)%left.length],left[i],left[(i+1)%left.length]],k=cross(p[a],p[b],p[c]);if(Math.abs(k)<1e-6){flat=i;break}if(k<0)continue;
   if(left.some(j=>j!==a&&j!==b&&j!==c&&cross(p[a],p[b],p[j])>=0&&cross(p[b],p[c],p[j])>=0&&cross(p[c],p[a],p[j])>=0))continue;
   // The roundest corner first keeps slivers away.
   const v=k/(creGap(p[a],p[b])**2+creGap(p[b],p[c])**2+creGap(p[c],p[a])**2);if(v>most){most=v;cut=i}
  }
  if(flat>=0){left.splice(flat,1);continue}
  if(cut<0)throw Error('creature outline crosses itself: '+JSON.stringify(p));
  out.push(left[(cut+left.length-1)%left.length],left[cut],left[(cut+1)%left.length]);left.splice(cut,1)
 }
 if(left.length===3)out.push(...left);return out
}
/** Colours of a gradient or a plain colour, each a row of the paint table. The same colours are the same row. */
function crePaints(){
 const rows=[],known=new Map,parse=h=>[1,3,5,7].map((i,k)=>i<h.length?parseInt(h.slice(i,i+2),16)/255:1);
 return {rows,row(colors){const list=[].concat(colors),key=list.join();if(!known.has(key)){known.set(key,rows.length);rows.push(list.map(parse))}return known.get(key)}}
}
const CRE_PAINT=64;
// A vertex: x, y, how far along the paint (u, and v for a round one), the row of the paint, 1 for a round one.
function crePen(paints,emit){
 const o=crePlace0(),flat=fill=>typeof fill==='string'?{row:paints.row(fill),at:()=>[0,0,0]}:fill.round?
  {row:paints.row(fill.colors),at:([x,y])=>[(x-fill.round[0])/fill.round[2],(y-fill.round[1])/fill.round[2],1]}:
  {row:paints.row(fill.colors),at:([x,y])=>{const [a,b,c,d]=fill.along,l=(c-a)**2+(d-b)**2;return [((x-a)*(c-a)+(y-b)*(d-b))/l,0,0]}};
 const put=(paint,...points)=>{for(const p of points){const [u,v,round]=paint.at(p);emit(...crePut(o.m,...p),u,v,paint.row,round)}};
 const stroke=(points,closed,color,w)=>{
  const paint=flat(color),h=w/2,n=points.length,last=closed?n:n-1;
  for(let i=0;i<last;i++){
   const a=points[i],b=points[(i+1)%n],[x,y]=creUnit(b[0]-a[0],b[1]-a[1]),nx=-y*h,ny=x*h;put(paint,[a[0]+nx,a[1]+ny],[a[0]-nx,a[1]-ny],[b[0]+nx,b[1]+ny],[b[0]+nx,b[1]+ny],[a[0]-nx,a[1]-ny],[b[0]-nx,b[1]-ny]);
   if(!closed&&i===last-1)continue;
   // The corner at b: a point, or cut flat where it would run far out.
   const c=points[(i+2)%n],[p,q]=creUnit(c[0]-b[0],c[1]-b[1]),side=x*q-y*p>0?-1:1,s=[b[0]+nx*side,b[1]+ny*side],e=[b[0]-q*h*side,b[1]+p*h*side],mid=creUnit(s[0]+e[0]-2*b[0],s[1]+e[1]-2*b[1]),cos=(mid[0]*nx+mid[1]*ny)*side/h;
   put(paint,b,s,e);if(cos>.2){const far=h/cos;put(paint,s,[b[0]+mid[0]*far,b[1]+mid[1]*far],e)}
  }
 };
 return Object.assign(o,{
  shape(path,fill,edge,w=1.5){for(const l of creOutlines(path)){if(fill){const paint=flat(fill);for(const i of creTriangles(l.points))put(paint,l.points[i])}if(edge)stroke(l.points,l.closed,edge,w)}},
  line:(points,color,w)=>stroke(points,false,color,w),
  curve([a,b,c,d],color,w){const f=v=>v.map(n=>n.toFixed(3)).join(' ');o.shape(`M${f(a)} C${f(b)} ${f(c)} ${f(d)}`,null,color,w)},
  disc(x,y,r,fill,edge,w=1){const n=r>120?72:r>30?40:20,points=Array.from({length:n},(_,i)=>[x+r*Math.cos(i*CRE_TAU/n),y+r*Math.sin(i*CRE_TAU/n)]);if(fill){const paint=flat(fill);for(let i=1;i<n-1;i++)put(paint,points[0],points[i],points[i+1])}if(edge)stroke(points,true,edge,w)},
  /**
   * A twisted piece of wood. knots: [x, y, half the width there], a smooth way goes through them; colors: from one side to the other, so the grain runs along it.
   * twist: how far the grain is turned at each step, 0 where it lies flat. Thin pieces are made of fewer triangles.
   */
  bark(knots,colors,twist){
   const paint={row:paints.row(colors),at:p=>[p[2],0,0]},wide=Math.max(...knots.map(k=>k[2])),steps=wide>20?6:wide>8?4:2,across=wide>20?[-1,-.5,0,.5,1]:wide>8?[-1,0,1]:[-1,1],n=knots.length-1,axis=[];
   for(let j=0;j<=n*steps;j++){const i=Math.min(n-1,Math.floor(j/steps)),u=j/steps-i,a=knots[Math.max(0,i-1)],b=knots[i],d=knots[i+1],e=knots[Math.min(i+2,n)];axis.push(b.map((v,k)=>v+.5*u*(d[k]-a[k]+u*(2*a[k]-5*v+4*d[k]-e[k]+u*(3*(v-d[k])+e[k]-a[k])))))}
   const rows=axis.map(([x,y,r],i)=>{const a=axis[Math.max(0,i-1)],b=axis[Math.min(axis.length-1,i+1)],[dx,dy]=creUnit(b[0]-a[0],b[1]-a[1]),turn=twist(i*6/steps);return across.map(k=>{const w=(k+(1-k*k)*turn)*Math.max(0,r);return [x-dy*w,y+dx*w,k*.5+.5]})});
   for(let i=1;i<rows.length;i++)for(let k=1;k<across.length;k++){const a=rows[i-1][k-1],b=rows[i-1][k],c=rows[i][k-1],d=rows[i][k];put(paint,a,b,c,c,b,d)}
  },
  /** A soft round light or shadow of radius r (and ry). */
  glow(x,y,r,colors,ry=r){const paint={row:paints.row(colors),at:([a,b])=>[a,b,1]};o.at(x,y,0,r,()=>put(paint,[-1,-1],[1,-1],[-1,1],[-1,1],[1,-1],[1,1]),ry)}
 })
}
// Ribbons: a strip that the shader lays along a curve. x goes along it, y is -1 or 1 across. The number is how many pieces it has.
const creStrips=[1,6,16,44];
/**
 * Every part as one block of numbers, for both renderers.
 *   parts  name -> a function that draws it with a pen
 *   inks   colours that only ribbons use, each a colour or a list from edge to edge
 * Returns {index: name -> number of the part, paint(colors) -> its row, table: [start, count] by part, data: Float32Array}
 * data: parts, vertices, rows of paint, 0; then start and count of each part; then 8 numbers a vertex (x, y, u, v, row, round, 0, 0); then CRE_PAINT colours a row, filled up with zeros to whole vec4.
 */
function creatureParts(parts,inks){
 const paints=crePaints(),v=[],table=[],index={},add=(name,run)=>{const from=v.length/8;run();index[name]=table.length;table.push([from,v.length/8-from])};
 for(const n of creStrips)add('strip'+n,()=>{for(let i=0;i<n;i++)for(const [x,y] of [[0,-1],[0,1],[1,-1],[1,-1],[0,1],[1,1]])v.push((i+x)/n,y,0,0,0,0,0,0)});
 for(const name in parts)add(name,()=>parts[name](crePen(paints,(...n)=>v.push(...n,0,0))));
 for(const c of inks)paints.row(c);const fixed=paints.rows.length;
 const head=[table.length,v.length/8,fixed,0,...table.flat()];while(head.length%4)head.push(0);
 const colours=paints.rows.flatMap(row=>Array.from({length:CRE_PAINT},(_,i)=>{const x=i/(CRE_PAINT-1)*(row.length-1),k=Math.min(row.length-1,Math.floor(x)),a=row[k],b=row[Math.min(row.length-1,k+1)];return a.map((n,j)=>n+(b[j]-n)*(x-k))}).flat());
 return {index,table,data:new Float32Array([...head,...v,...colours]),paint(c){const r=paints.row(c);if(r>=fixed)throw Error('creature ink '+c);return r}}
}
// A thing in a frame: 16 numbers. A part: its number, alpha, -1, 1 for the wood only; its six numbers of place; the rest 0. A ribbon: its strip, alpha, its paint, wood only; four points; half the width at both ends, 1 for a tentacle, its phase.
const CRE_ITEM=16,CRE_ITEMS=4096,CRE_CORNERS=1<<18;
/** Collects the things of a frame, in the order they are drawn. */
function creatureList(mesh){
 const o=crePlace0(),data=new Float32Array(CRE_ITEM*CRE_ITEMS);let n=0,corners=0,kept=[0,0],dim=1;
 const item=(...v)=>{const k=corners+mesh.table[v[0]][1];if(n<CRE_ITEMS&&k<=CRE_CORNERS){v[1]*=dim;data.set(v,CRE_ITEM*n++);corners=k}},wide=()=>Math.sqrt(Math.abs(o.m[0]*o.m[3]-o.m[1]*o.m[2]));
 return Object.assign(o,{
  clear(){n=corners=0;kept=[0,0];dim=1;o.m=[1,0,0,1,0,0]},
  /** Keeps places for things, and for their corners, that are drawn later: room() leaves them free. */
  keep(things,points){kept=[things,points]},
  /** Whether that many more things, with that many corners, fit. */
  room:(many,points=0)=>n+many+kept[0]<=CRE_ITEMS&&corners+points+kept[1]<=CRE_CORNERS,
  /** Everything it runs is that much fainter. */
  fade(alpha,run){if(alpha<=.003)return;const was=dim;dim*=Math.min(1,alpha);run();dim=was},
  taken:()=>data.subarray(0,n*CRE_ITEM),
  part(name,alpha=1,wood=0){const i=mesh.index[name];if(i===undefined)throw Error('creature part '+name);if(alpha>.003)item(i,alpha,-1,wood,...o.m)},
  stamp(name,p,r,ry=r,alpha=1){o.at(p[0],p[1],0,r,()=>o.part(name,alpha),ry)},
  ribbon([a,b,c,d],color,w0,{w1=w0,steps=16,alpha=1,wood=0,arm=0,phase=0}={}){const k=wide();if(alpha>.003)item(mesh.index['strip'+steps],alpha,mesh.paint(color),wood,...crePut(o.m,...a),...crePut(o.m,...b),...crePut(o.m,...c),...crePut(o.m,...d),w0*k/2,w1*k/2,arm,phase)},
  line(a,b,color,w0,w1=w0){const at=u=>[a[0]+(b[0]-a[0])*u,a[1]+(b[1]-a[1])*u];o.ribbon([a,at(1/3),at(2/3),b],color,w0,{w1,steps:1})}
 })
}
/** What the graphics card runs through: for each corner of each thing its number, with the number of the thing above bit 20. */
function creatureCorners(table,list,out){
 let n=0;for(let i=0;i<list.length/CRE_ITEM;i++){const [from,count]=table[list[i*CRE_ITEM]];if(n+count>out.length)break;for(let k=0;k<count;k++)out[n++]=((i<<20)|(from+k))>>>0}
 return n
}
