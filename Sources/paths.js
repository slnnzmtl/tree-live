function sample(p,loop){
 const q=[],N=p.length,at=i=>p[loop?(i+N)%N:Math.max(0,Math.min(N-1,i))];
 for(let i=0;i<N-(loop?0:1);i++){
 let A=at(i-1),B=at(i),C=at(i+1),D=at(i+2);
 let steps=Math.max(5,Math.ceil(Math.hypot(B[0]-C[0],B[1]-C[1])/3));
 for(let k=0;k<steps;k++){let t=k/steps;q.push(B.map((v,j)=>v+.5*t*(C[j]-A[j]+t*(2*A[j]-5*v+4*C[j]-D[j]+t*(3*(v-C[j])+D[j]-A[j])))))}
 }if(!loop)q.push(p[N-1]);return q
}
function polygon(s,k){
 let p=sample(s.p,s.poly);
 if(s.poly){
 const xs=s.p.map(v=>v[0]),ys=s.p.map(v=>v[1]);
 let mid=(Math.min(...xs)+Math.max(...xs))/2,cy=(Math.min(...ys)+Math.max(...ys))/2;
 return p.map(([x,y])=>[mid+(x-mid)*k,cy+(y-cy)*(s.g===0?1:k)])}
 const sides=[[],[]];
 p.forEach(([x,y,r],i)=>{let a=p[Math.max(0,i-1)],b=p[Math.min(p.length-1,i+1)],u=Math.atan2(b[1]-a[1],b[0]-a[0]);
 for(let s of [0,1]){let f=(s?1:-1)*k*r;sides[s].push([x-Math.sin(u)*f,y+Math.cos(u)*f])}});
 return sides[0].concat(sides[1].reverse());
}
function shapePath(s,k){return 'M'+polygon(s,k).map(([x,y])=>x.toFixed(2)+','+y.toFixed(2)).join('L')+'Z'}
function svg(m,g){
 let layers=m.groups.map((s,i)=>g>=0&&s.g!==g||!m.on[s.g]?'':'<path id="p'+i+'" fill="white" d="'+shapePath(s,m.width[s.g])+'"/>').join('');
 return '<svg xmlns="http://www.w3.org/2000/svg" width="1920" height="1080"><g transform="translate('+(960+m.dx)+' '+(540+m.dy)+') scale('+(m.zoom*.9375)+') translate(-1024 -640)">'+layers+'</g></svg>'
}
