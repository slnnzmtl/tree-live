// The palms as surfaces for light, for Palm Live. Two things are made from the applied mask and the table of surfaces, and nothing here draws:
// permit says where light may go at all, one byte a pixel of the output; look says what each lit pixel is: which surface, how far along it (from a quarter before its start to a quarter past its end), how far beside its middle, how far inside.
// The outlines named in the table are the only way into permit. Lines (axes, ribs) steer the light and never add a pixel.
// Runs in the map worker, so it holds everything it needs except sample and polygon.
function grove(m,table,sway){
 const W=1920,H=1080,N=W*H,k=m.zoom*.9375,X=x=>(x-1024)*k+960+m.dx,Y=y=>(y-640)*k+540+m.dy,out=l=>l.map(([x,y])=>[X(x),Y(y)]);
 const permit=new Uint8Array(N),look=new Uint16Array(4*N),info=new Float32Array(256*8),missing=[];
 // A name stands for one contour. Two with the same name, or none, light nothing.
 const named=(n,ok)=>{const l=m.groups.filter(s=>s.n===n);return l.length===1&&ok(l[0])?l[0]:null};
 // Fills a closed outline into mask with value v. A pixel belongs to it when its centre does. Where a drawn outline crosses itself there is a hole, as in the map of the wood; the sides of a thick line may cross at a bend.
 const fill=(pts,mask,v,odd=true)=>{
  let lo=H,hi=-1;for(const p of pts){lo=Math.min(lo,p[1]);hi=Math.max(hi,p[1])}
  lo=Math.max(0,Math.ceil(lo-.5));hi=Math.min(H-1,Math.floor(hi-.5));if(hi<lo)return;
  const rows=Array.from({length:hi-lo+1},()=>[]);
  pts.forEach((a,i)=>{
   const b=pts[(i+1)%pts.length];if(a[1]===b[1])return;
   const up=a[1]<b[1],[p,q]=up?[a,b]:[b,a],s=(q[0]-p[0])/(q[1]-p[1]);
   for(let y=Math.max(lo,Math.ceil(p[1]-.5)),end=Math.min(hi,Math.ceil(q[1]-.5)-1);y<=end;y++)rows[y-lo].push([p[0]+(y+.5-p[1])*s,up?1:-1])
  });
  rows.forEach((l,i)=>{
   l.sort((a,b)=>a[0]-b[0]);let turn=0;
   for(let j=0;j<l.length-1;j++){turn+=l[j][1];if(odd?j&1:!turn)continue;const from=Math.max(0,Math.ceil(l[j][0]-.5)),to=Math.min(W-1,Math.ceil(l[j+1][0]-.5)-1),o=(i+lo)*W;for(let x=from;x<=to;x++)mask[o+x]=v}
  })
 };
 // The distance from each lit pixel to the nearest dark one, outside of the picture included.
 const inward=mask=>{
  let l=W,r=-1,t=H,b=-1;for(let y=0,i=0;y<H;y++)for(let x=0;x<W;x++,i++)if(mask[i]){if(x<l)l=x;if(x>r)r=x;if(y<t)t=y;b=y}
  if(b<0)return null;
  const w=r-l+3,h=b-t+3,far=1e9,g=new Float32Array(w*h);
  for(let y=1;y<h-1;y++)for(let x=1;x<w-1;x++)g[y*w+x]=mask[(y+t-1)*W+x+l-1]?far:0;
  const n=Math.max(w,h),f=new Float64Array(n),v=new Int32Array(n),z=new Float64Array(n+1);
  const line=(o,step,len)=>{
   for(let i=0;i<len;i++)f[i]=g[o+i*step];
   let j=0;v[0]=0;z[0]=-far;z[1]=far;
   for(let q=1;q<len;q++){let s;while((s=(f[q]+q*q-f[v[j]]-v[j]*v[j])/(2*q-2*v[j]))<=z[j])j--;v[++j]=q;z[j]=s;z[j+1]=far}
   j=0;for(let q=0;q<len;q++){while(z[j+1]<q)j++;g[o+q*step]=(q-v[j])*(q-v[j])+f[v[j]]}
  };
  for(let x=0;x<w;x++)line(x,w,h);for(let y=0;y<h;y++)line(y*w,1,w);
  return {l,r,t,b,at:(x,y)=>Math.sqrt(g[(y-t+1)*w+x-l+1])-.5}
 };
 const holes=new Uint8Array(N);for(const s of m.groups)if(s.g===2)fill(out(polygon(s,m.width[2])),holes,1,!!s.poly);
 const rows=table.surfaces.map((r,id)=>{
  const s=named(r.contour,s=>s.g===0);if(!s)missing.push(r.id);
  return {...r,id,palm:table.palms.findIndex(p=>p.id===r.palm),on:r.on&&!!s&&table.surfaces.findIndex(q=>q.contour===r.contour)===id,outline:s&&out(polygon(s,m.width[0])),odd:!!s?.poly}
 });
 const palms=table.palms.map(p=>({x:p.hub?X(p.hub[0]):0,y:p.hub?Y(p.hub[1]):0,r:0,mid:0,hub:!!p.hub})),clear=new Float32Array(N);
 // A soft edge inside the kept part: dark up to the inset, full after the fade. What the inset eats up is gone.
 const allow=(mask,inset)=>{
  const d=inward(mask);if(!d)return;
  for(let y=d.t;y<=d.b;y++)for(let x=d.l;x<=d.r;x++){const i=y*W+x;if(!mask[i])continue;const c=d.at(x,y)-inset;if(c<=0)continue;const u=Math.min(1,c/table.fit.fade),v=Math.round(255*u*u*(3-2*u));if(v>permit[i])permit[i]=v;if(c>clear[i])clear[i]=c}
 };
 const trunks=rows.filter(r=>r.outline&&r.kind==='trunk'),leaves=rows.filter(r=>r.outline&&r.kind==='leaf');
 // A trunk stands in front of the leaves, also one that is switched off: no leaf lights it.
 const front=new Uint8Array(N);for(const r of trunks)if(!r.on)fill(r.outline,front,1,r.odd);
 const crowns=new Uint8Array(N);
 palms.forEach((p,at)=>{
  const all=leaves.filter(r=>r.palm===at),l=all.filter(r=>r.on);if(!all.length)return;
  for(const r of all)for(const q of r.outline)p.r=Math.max(p.r,Math.hypot(q[0]-p.x,q[1]-p.y));
  const xs=all.flatMap(r=>r.outline.map(q=>q[0]));p.mid=(Math.min(...xs)+Math.max(...xs))/2;if(!l.length)return;
  // In wind only what stays leaf in every pose of the swaying crown is kept.
  const keep=new Uint8Array(N);
  (sway?[0,-.5,.5,-1,1]:[0]).forEach((s,n)=>{
   const pose=new Uint8Array(N),a=p.hub?s*sway/Math.max(1,p.r):0,c=Math.cos(a),q=Math.sin(a);
   for(const r of l)fill(r.outline.map(([x,y])=>p.hub?[p.x+(x-p.x)*c-(y-p.y)*q,p.y+(x-p.x)*q+(y-p.y)*c]:[x+s*sway,y]),pose,1,r.odd);
   for(let i=0;i<N;i++)keep[i]=n?keep[i]&pose[i]:pose[i]
  });
  for(let i=0;i<N;i++)crowns[i]|=keep[i]
 });
 // Crowns that touch are one shape for the inset, or a dark seam would run along every cut between two outlines.
 for(let i=0;i<N;i++)if(holes[i]|front[i])crowns[i]=0;
 allow(crowns,table.fit.leaf);
 // What the light follows: a trunk by its own middle, the leaves by the ribs. Each way has a row in info: kind, palm, length, half-width, turn within its crown, ways in the crown, distance from the hub, direction.
 const ways=[],part=new Uint8Array(N),put=(i,way,along,side)=>{look[4*i]=(way+1)|(part[i]<<8);look[4*i+1]=Math.round(Math.max(0,Math.min(1,(along+.25)/1.5))*65535);look[4*i+2]=Math.round(Math.max(-1023,Math.min(1023,side))*32)+32768;look[4*i+3]=Math.min(65535,Math.round(clear[i]*64))};
 for(const r of leaves)if(r.on)fill(r.outline,part,r.id+1,r.odd);
 // The bark is rough and leaves behind it stick out of its outline: the trunk is as wide as the middle value of 240 rows around, and what is outside of that is not trunk.
 const stems=trunks.filter(r=>r.on).map(r=>{
  const own=new Uint8Array(N),mid=[],half=[];fill(r.outline,own,1,r.odd);let top=-1,low=0;
  for(let y=0;y<H;y++){let a=-1,b=0;for(let x=0;x<W;x++)if(own[y*W+x]){if(a<0)a=x;b=x}if(a>=0){if(top<0)top=y;low=y;mid[y]=(a+b+1)/2;half[y]=(b-a+1)/2}else if(top>=0){mid[y]=mid[y-1];half[y]=half[y-1]}}
  if(top<0)return null;
  const middle=l=>{const o=[];for(let y=top;y<=low;y+=8){const q=l.slice(Math.max(top,y-120),Math.min(low,y+120)+1).sort((a,b)=>a-b);o.push(q[q.length>>1])}return o};
  const read=(l,y)=>{const u=(y-top)/8,i=Math.min(l.length-1,Math.floor(u)),j=Math.min(l.length-1,i+1);return l[i]+(l[j]-l[i])*(u-i)},M=middle(mid),R=middle(half),wide=R.slice().sort((a,b)=>a-b)[R.length>>1];
  const at=y=>[read(M,y),read(R,y)];
  for(let y=top;y<=low;y++){const [c,h]=at(y);for(let x=0;x<W;x++)if(Math.abs(x+.5-c)>h*1.08+1||holes[y*W+x])own[y*W+x]=0}
  allow(own,table.fit.trunk);
  ways.push([0,r.palm,Math.max(1,low-top),wide,0,1,0,-Math.PI/2]);return {r,own,top,low,at,wide,way:ways.length-1}
 }).filter(Boolean);
 const ribs=(table.guides??[]).map(r=>{
  const s=named(r.line,s=>s.g===1&&!s.poly);if(!s){missing.push(r.id);return null}
  const palm=table.palms.findIndex(p=>p.id===r.palm),p=palms[palm],l=out(sample(s.p));if(!p)return null;
  if(p.hub&&Math.hypot(l[0][0]-p.x,l[0][1]-p.y)>Math.hypot(l.at(-1)[0]-p.x,l.at(-1)[1]-p.y))l.reverse();
  const n=Math.min(24,l.length-1),g=Array.from({length:n+1},(_,i)=>l[Math.round(i*(l.length-1)/n)]),sum=[0];
  for(let i=1;i<=n;i++)sum.push(sum[i-1]+Math.hypot(g[i][0]-g[i-1][0],g[i][1]-g[i-1][1]));
  const c=g[n>>1];
  return {palm,g,n,sum,len:Math.max(1,sum[n]),turn:p.hub?(Math.atan2(c[1]-p.y,c[0]-p.x)-Math.PI/2+4*Math.PI)%(2*Math.PI):c[0],wide:new Uint32Array(256),seen:0,way:ways.push([1,palm,Math.max(1,sum[n]),20,0,1,p.hub?Math.hypot(g[0][0]-p.x,g[0][1]-p.y):0,Math.atan2(g[n][1]-g[0][1],g[n][0]-g[0][0])])-1}
 }).filter(Boolean);
 // The fronds of a crown in turn, from the one that points down over the left side round to it again.
 palms.forEach((p,at)=>{const l=ribs.filter(r=>r.palm===at).sort((a,b)=>a.turn-b.turn);l.forEach((r,i)=>{ways[r.way][4]=l.length>1?i/(l.length-1):0;ways[r.way][5]=l.length})});
 const to=(r,x,y)=>{
  let best=1e18,at=0,side=0;
  for(let j=0;j<r.n;j++){
   const [ax,ay]=r.g[j],bx=r.g[j+1][0]-ax,by=r.g[j+1][1]-ay,dd=bx*bx+by*by||1e-9,u=Math.max(0,Math.min(1,((x-ax)*bx+(y-ay)*by)/dd)),ex=x-ax-u*bx,ey=y-ay-u*by,e=ex*ex+ey*ey;
   if(e<best){
    // Past either end the rib goes on straight, or the light would run in rings around the end.
    const t=((x-ax)*bx+(y-ay)*by)/dd,free=j===0&&t<0||j===r.n-1&&t>1?t:u;best=e;at=r.sum[j]+free*Math.sqrt(dd);side=(bx*(y-ay)-by*(x-ax))/Math.sqrt(dd);if(free===u)side=side<0?-Math.sqrt(e):Math.sqrt(e)
   }
  }
  return [Math.sqrt(best),at,side]
 };
 // A leaf pixel belongs to the nearest rib, whatever crown its outline was drawn for: the outlines cut a crown into pieces, not into fronds. A leaf far from every rib stays dark.
 // A surface with ribs “own” follows only those of its palm. They are looked for by themselves: among the nearest of all there may be none of its own, and the leaf would go dark.
 const owner=table.surfaces.map(r=>r.ribs==='own'?table.palms.findIndex(p=>p.id===r.palm):-1);
 // lost: the pixels such a surface keeps dark, though a rib of another palm would reach them; dark: how many by surface.
 let lost=[];const dark=new Array(rows.length).fill(0);
 for(let by=0;by<H;by+=16)for(let bx=0;bx<W;bx+=16){
  let any=false;for(let y=by;y<Math.min(H,by+16)&&!any;y++)for(let x=bx;x<bx+16;x++)if(permit[y*W+x]){any=true;break}
  if(!any)continue;
  const d=ribs.map(r=>to(r,bx+8,by+8)[0]),near=o=>{const least=ribs.reduce((a,r,i)=>o<0||r.palm===o?Math.min(a,d[i]):a,1e9)+23;return ribs.filter((r,i)=>(o<0||r.palm===o)&&d[i]<=least)},close=new Map;
  for(let y=by;y<Math.min(H,by+16);y++)for(let x=bx;x<bx+16;x++){
   const i=y*W+x;if(!permit[i]||!part[i])continue;
   const o=owner[part[i]-1];if(!close.has(o))close.set(o,near(o));let mine=null,b=[170,0,0];for(const r of close.get(o)){const q=to(r,x+.5,y+.5);if(q[0]<b[0]){b=q;mine=r}}
   if(mine){put(i,mine.way,b[1]/mine.len,b[2]);mine.wide[Math.min(255,Math.floor(Math.abs(b[2])))]++;mine.seen++}
   else if(o>=0){if(!close.has(-1))close.set(-1,near(-1));if(close.get(-1).some(r=>to(r,x+.5,y+.5)[0]<170))lost.push(i)}
  }
 }
 for(const r of ribs){let h=0;for(let s=0;h<255&&s<r.seen*.9;h++)s+=r.wide[h];ways[r.way][3]=Math.max(12,h)}
 // Trunks last: they stand in front.
 for(const {r,own,top,low,at,wide,way} of [...stems].reverse())for(let y=top;y<=low;y++){const [c,h]=at(y);for(let x=0;x<W;x++){const i=y*W+x;if(own[i]&&permit[i]){part[i]=r.id+1;put(i,way,(low-y)/Math.max(1,low-top),(x+.5-c)/h*wide)}}}
 for(const {r,top,low,at} of stems)if(!ribs.some(q=>q.palm===r.palm)){const p=palms[r.palm];p.mid=at((top+low)>>1)[0];p.r=low-top}
 ways.slice(0,255).forEach((w,i)=>info.set(w,i*8));const lit=new Array(rows.length).fill(0);
 for(let i=0;i<N;i++)if(permit[i]){if(look[4*i])lit[(look[4*i]>>8)-1]++;else permit[i]=0}
 // A trunk in front has light of its own.
 lost=Uint32Array.from(lost.filter(i=>!permit[i]));for(const i of lost)dark[part[i]-1]++;
 return {permit,look,info,palms,lost,dark,roles:table.palms.map(p=>p.role),ids:table.palms.map(p=>p.id),missing,lit,ways:ways.length,total:lit.reduce((a,b)=>a+b,0)}
}
// The table for a mask that has none yet, from the names and shapes of its contours. A leaf that mostly lies far from every rib starts switched off: a person has to look at it first.
function groveTable(mask){
 const box=s=>{const x=s.p.map(p=>p[0]),y=s.p.map(p=>p[1]);return {l:Math.min(...x),r:Math.max(...x),t:Math.min(...y),b:Math.max(...y)}};
 const inside=([x,y],p)=>{let is=false;p.forEach((a,i)=>{const b=p.at(i-1);if((a[1]>y)!==(b[1]>y)&&x<(b[0]-a[0])*(y-a[1])/(b[1]-a[1])+a[0])is=!is});return is};
 const once=mask.groups.filter((s,i,l)=>s.n.trim()&&l.filter(q=>q.n===s.n).length===1),solid=once.filter(s=>s.g===0),lines=once.filter(s=>s.g===1&&!s.poly).map(s=>({n:s.n,p:sample(s.p)}));
 const isTrunk=s=>{const b=box(s);return /trunk/i.test(s.n)&&!/·/.test(s.n)||!/frond|leaf|·/i.test(s.n)&&b.b-b.t>4*(b.r-b.l)&&b.b-b.t>400};
 const palms=[],palmOf=name=>{let p=palms.find(p=>p.name.toLowerCase()===name.toLowerCase());if(!p&&palms.length<PALMS_MAX)palms.push(p={id:'p'+(palms.length+1),name,hub:null,role:'far'});return p??palms.at(-1)};
 const surfaces=[];
 for(const s of solid.filter(s=>!isTrunk(s)))surfaces.push([s,palmOf(s.n.includes(' · ')&&s.n.split(' · ')[0].trim()||'Crown')]);
 for(const s of solid.filter(isTrunk)){const n=s.n.replace(/trunk/i,'').replace(/\s+/g,' ').trim();surfaces.push([s,palmOf(n?n[0].toUpperCase()+n.slice(1):'Trunk')])}
 const area=new Map();
 for(const p of palms){
  const l=surfaces.filter(([s,q])=>q===p&&!isTrunk(s)).map(([s])=>s);if(l.length<4)continue;
  // The crown's middle is the corner that all its leaves come nearest to.
  let best=1e18;for(const q of l.flatMap(s=>s.p)){const d=l.reduce((sum,s)=>sum+Math.min(...s.p.map(a=>Math.hypot(a[0]-q[0],a[1]-q[1]))),0);if(d<best){best=d;p.hub=[Math.round(q[0]*10)/10,Math.round(q[1]*10)/10]}}
  const boxes=l.map(box);area.set(p,(Math.max(...boxes.map(b=>b.r))-Math.min(...boxes.map(b=>b.l)))*(Math.max(...boxes.map(b=>b.b))-Math.min(...boxes.map(b=>b.t))))
 }
 const alone=palms.filter(p=>surfaces.every(([s,q])=>q!==p||isTrunk(s))).map(p=>{const b=box(surfaces.find(([,q])=>q===p)[0]);return [p,b.b-b.t,b.l]}).sort((a,b)=>b[1]-a[1]).slice(0,2).sort((a,b)=>a[2]-b[2]);
 if(alone[0])alone[0][0].role='left';if(alone[1])alone[1][0].role='right';
 [...area].sort((a,b)=>b[1]-a[1]).slice(0,2).forEach(([p],i)=>p.role=i?'echo':'reveal');
 const guides=lines.filter(l=>!/axis|trunk$/i.test(l.n)&&palms.length).slice(0,100).map((l,i)=>{
  const c=l.p[l.p.length>>1],own=palms.find(p=>l.n.toLowerCase().startsWith(p.name.toLowerCase()+' · ')),far=p=>p.hub?Math.hypot(p.hub[0]-c[0],p.hub[1]-c[1]):1e9;
  return {id:'g'+(i+1),line:l.n,palm:(own??palms.reduce((a,b)=>far(b)<far(a)?b:a)).id}
 });
 const ribs=lines.filter(l=>guides.some(g=>g.line===l.n)).map(l=>l.p.filter((_,i)=>i%6===0||i===l.p.length-1)),near=([x,y])=>ribs.some(l=>l.some(q=>Math.hypot(q[0]-x,q[1]-y)<110));
 const list=surfaces.sort((a,b)=>solid.indexOf(a[0])-solid.indexOf(b[0])).map(([s,palm],i)=>{
  const kind=isTrunk(s)?'trunk':'leaf',b=box(s),shape=polygon(s,mask.width[0]);let all=0,by=0;
  // Looked at on a grid of points over the leaf.
  if(kind==='leaf')for(let y=0;y<16;y++)for(let x=0;x<16;x++){const q=[b.l+(x+.5)*(b.r-b.l)/16,b.t+(y+.5)*(b.b-b.t)/16];if(inside(q,shape)){all++;by+=near(q)}}
  return {id:'s'+(i+1),contour:s.n,kind,palm:palm.id,on:kind==='trunk'||all>0&&by>all*.6}
 });
 return {palms,surfaces:list,guides}
}
const playerFor=mask=>({fit:{trunk:4,leaf:10,fade:5},wind:'calm',intensity:70,...groveTable(mask)});
