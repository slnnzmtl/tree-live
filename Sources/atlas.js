// Scan convert Catmull-Rom polygons at output resolution, keep the distance field at half resolution.
function field(m){
 const W=1920,H=1080,w=960,h=540,M=w*h,N=W*H,k=m.zoom*.9375,X=x=>(x-1024)*k+960+m.dx,Y=y=>(y-640)*k+540+m.dy;
 const alpha=new Uint8Array(N),buf=new Uint8Array(W*(H+h)*4),zones=[[527,323,151,142],[1184,416,91,87]],crowns=[false,false];
 const marks=[],middles=m.groups.map(()=>[]);
 function blur(a,r){
  if(r<1)return;
  const t=new Uint8Array(N);
  for(let y=0;y<N;y+=W){
   let v=0;for(let i=-r;i<W;i++){if(i+r<W)v+=a[y+i+r];if(i>r)v-=a[y+i-r-1];if(i>=0)t[y+i]=(v+r)/(r*2+1)}
  }
  for(let x=0;x<W;x++){
   let v=0;for(let i=-r;i<H;i++){if(i+r<H)v+=t[(i+r)*W+x];if(i>r)v-=t[(i-r-1)*W+x];if(i>=0)a[i*W+x]=(v+r)/(r*2+1)}
  }
 }
 for(let g=0;g<4;g++){
  alpha.fill(0);
  for(const [n,s] of m.groups.entries()){
   if(s.g!==g)continue;
   let pts=polygon(s,m.width[g]).map(([x,y])=>[X(x),Y(y)]);
   let left=1e5,right=-1e5,top=1e5,end=-1e5;
   const cuts=[];
   for(let i=0;i<pts.length;i++){
    let [x,y]=pts[i],[u,v]=pts[(i+1)%pts.length];
    left=Math.min(left,x);right=Math.max(right,x);top=Math.min(top,y);end=Math.max(end,y);
    if(y===v)continue;
    let j=Math.max(0,Math.ceil(Math.min(y,v)-.5)),stop=Math.min(H,Math.ceil(Math.max(y,v)-.5));
    for(;j<stop;j++){let l=cuts[j]||(cuts[j]=[]);l.push(x+(j+.5-y)*(u-x)/(v-y))}
   }
   // Group 2 is now “Cutout”: contours marked cut hide the background inside them (green channel). Crown contours from older masks, without the mark, are not drawn: they only say where the first two circles go when such a mask is first opened.
   if(g===2&&!s.cut){const n=s.slot??(s.p[0][0]<900?0:1);crowns[n]=true;let a=zones[n];a[0]=(left+right)/2;a[1]=(top+end)/2;a[2]=Math.max(10,(right-left)*.448);a[3]=Math.max(10,(end-top)*.471)}
   if(g===0)marks.push([(left+right)*.5,end,(right-left)*.5]);
   if(!m.on[g]||(g===2&&!s.cut))continue;
   cuts.forEach((l,j)=>{l.sort((a,b)=>a-b);for(let i=0;i+1<l.length;i+=2){let a=Math.max(0,Math.round(l[i])),b=Math.min(W,Math.round(l[i+1]));if(b>a){alpha.fill(255,j*W+a,j*W+b);middles[n].push((a+b>>2)+(j>>1)*w)}}})
  }
  let radius=Math.round(Math.min(20,m.edge[g]));blur(alpha,radius);if(radius>1){blur(alpha,radius);blur(alpha,radius)}
  if(g===3){
   // Fourth mask occupies the free half-resolution quadrant alongside the distance field.
   for(let j=0;j<M;j++){
    let x=j%w,y=j/w|0,q=2*(x+y*W);
    buf[4*(N+w+x+y*W)]=(alpha[q]+alpha[q+1]+alpha[q+W]+alpha[q+W+1]+2)>>2
   }
   continue
  }
  for(let i=0;i<N;i++){let j=i*4+(g===2?1:0);if(alpha[i]>buf[j])buf[j]=alpha[i]}
 }
 const D=new Float32Array(M),R=new Float32Array(M),L=new Float32Array(M);
 // The root is the point the operator chose, else the base of the first trunk.
 let [bx,by]=m.root?[X(m.root[0]),Y(m.root[1])+13]:marks[0]||[1040,830];let best=Infinity,start=0;
 for(let j=0;j<M;j++){
  let x=j%w,y=j/w|0,k=(y*2*W+x*2)*4;
  const solid=buf[k]>100;
  R[j]=solid?1000:0;L[j]=1e5;
  D[j]=solid?1:buf[k+1]>88?1.4:5;
  if(solid){let cost=(x*2-bx)**2+(y*2-by+13)**2;if(cost<best){best=cost;start=j}}
 }
 L[start]=0;
 for(let pass=0;pass<6;pass++){
  let dir=(pass&1)?-1:1;
  for(let j=dir>0?0:M-1;j<M&&j>=0;j+=dir){
   let x=j%w,v=j-dir*w,b=x!==(dir>0?0:w-1),c=x!==(dir>0?w-1:0),e=v>=0&&v<M;
   let d=D[j],u=e?L[v]+d:1e6;
   if(b)u=Math.min(u,L[j-dir]+d);
   if(e&&c)u=Math.min(u,L[v+dir]+1.414*d);
   if(e&&b)u=Math.min(u,L[v-dir]+1.414*d);
   L[j]=Math.min(L[j],u);
   if(pass<2&&R[j]>0)R[j]=Math.min(R[j],(e?R[v]:0)+1,(b?R[j-dir]:0)+1,(b&&e?R[v-dir]:0)+1.414,(c&&e?R[v+dir]:0)+1.414)
  }
 }
 // The wood that hangs together with the root. reach is its longest path, in output pixels: empty space and loose pieces do not count. broken lists the contours no part of which is connected.
 const joined=new Uint8Array(M),queue=R[start]>0?[start]:[];let far=0;if(queue.length)joined[start]=1;
 while(queue.length){
  const j=queue.pop(),x=j%w,y=j/w|0;if(L[j]>far)far=L[j];
  for(let v=Math.max(0,y-1);v<=Math.min(h-1,y+1);v++)for(let c=Math.max(0,x-1);c<=Math.min(w-1,x+1);c++){const i=c+v*w;if(R[i]>0&&!joined[i]){joined[i]=1;queue.push(i)}}
 }
 const broken=[];middles.forEach((l,n)=>{const wood=m.groups[n].g<2?l.filter(j=>R[j]>0):[];if(wood.length&&!wood.some(j=>joined[j]))broken.push(n)});
 // The depth comes from a stair-stepped half-resolution outline with a two-weight metric, so along slanted edges it ripples by about a pixel and every contour drawn from it turns into dots. A binomial 3 x 3 blur inside the wood, three times, takes the ripple out.
 const smooth=(a,times)=>{
  const t=new Float32Array(M);
  for(let n=0;n<times;n++){
   for(let j=0;j<M;j++){const x=j%w;t[j]=R[j]>0?(2*a[j]+(x?a[j-1]:a[j])+(x<w-1?a[j+1]:a[j]))*.25:a[j]}
   for(let j=0;j<M;j++)a[j]=R[j]>0?(2*t[j]+(j>=w?t[j-w]:t[j])+(j<M-w?t[j+w]:t[j]))*.25:t[j]
  }
 };
 smooth(R,3);
 let lat=new Float32Array(M);
 for(let j=0;j<M;j++){
  let x=j%w,y=j/w|0,base=4*(N+x+y*W),dist=Math.min(65535,Math.round(L[j]*32));
  buf[base]=dist>>8;buf[base+1]=dist&255;buf[base+2]=Math.min(255,R[j]*6);
  if(R[j]<.01||x<2||x>=w-2||y<2||y>=h-2)continue;
  let ax=R[j+1]-R[j-1],ay=R[j+w]-R[j-w],g=Math.hypot(ax,ay);
  if(g<.38)continue;
  let side=(L[j+2]-L[j-2])*ay-(L[j+2*w]-L[j-2*w])*ax<0?-1:1;
  ax/=g;ay/=g;
  let rad=R[j];
  for(let i=1;i<=45;i++){
   const b=j+Math.round(i*ax)+w*Math.round(i*ay),d=R[b];if(!d||d<rad-.12)break;rad=Math.max(d,rad)
  }
  lat[j]=side*(1-R[j]/Math.max(1.4,rad));
 }
 smooth(lat,2);
 for(let j=0;j<M;j++){
  let x=j%w,y=j/w|0,k=(y*2*W+x*2)*4;
  let t=lat[j]*.5+((lat[j-1]||0)+(lat[j+1]||0)+(lat[j-w]||0)+(lat[j+w]||0))*.125;
  let v=128+Math.round(t*127);
  buf[k+2]=buf[k+6]=buf[k+W*4+2]=buf[k+W*4+6]=v
 }
 for(let i=3;i<buf.length;i+=4)buf[i]=255;
 return {buf,zones,crowns,reach:far*2,broken}
}
