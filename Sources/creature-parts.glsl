// The plates of a creature, drawn with smoothed edges into a picture of their own; creature.glsl lays that over the show. Both halves are here: VERTEX is set for the first.
// mesh and list are tables of numbers, see creatureParts and creatureList in creature-mesh.js.
uniform sampler2D mesh,list,atlas;
uniform ivec2 sizes;
const int ROW=64;
#ifdef VERTEX
in uint corner;
out vec2 place,shade;
flat out vec4 look;
vec4 at(int i){return texelFetch(mesh,ivec2(i%1024,i/1024),0);}
void main(){
 int v=sizes.x+int(corner&0xfffffu)*2,n=int(corner>>20u)*4;ivec2 q=ivec2(n%1024,n/1024);
 vec4 a=at(v),b=at(v+1),I=texelFetch(list,q,0),J=texelFetch(list,q+ivec2(1,0),0),K=texelFetch(list,q+ivec2(2,0),0),L=texelFetch(list,q+ivec2(3,0),0);
 vec2 p;
 if(I.z<0.){p=J.xy*a.x+J.zw*a.y+K.xy;shade=a.zw;look=vec4(b.x,b.y,I.y,I.w);}
 else{
  float u=a.x,h=1.-u;p=J.xy*h*h*h+3.*J.zw*u*h*h+3.*K.xy*u*u*h+K.zw*u*u*u;
  vec2 d=(J.zw-J.xy)*h*h+2.*(K.xy-J.zw)*u*h+(K.zw-K.xy)*u*u;float l=length(d);d=l>.0001?d/l:vec2(1.,0.);
  float w=L.z>.5?L.x*(1.-pow(u,1.1))*(1.+.1*sin(24.*u-L.w))+L.y:mix(L.x,L.y,u);
  p+=vec2(-d.y,d.x)*a.y*w;shade=vec2(a.y*.5+.5,0.);look=vec4(I.z,0.,I.y,I.w);
 }
 place=p/vec2(1920.,1080.);gl_Position=vec4(place.x*2.-1.,1.-place.y*2.,0.,1.);
}
#else
in vec2 place,shade;
flat in vec4 look;
out vec4 frag;
vec4 ink(int i){return texelFetch(mesh,ivec2(i%1024,i/1024),0);}
void main(){
 float t=clamp(look.y>.5?length(shade):shade.x,0.,1.)*float(ROW-1);int row=sizes.y+int(look.x+.5)*ROW;
 // Where a thing is narrower than its row of colours, a pixel takes the mean of those it covers: thin bark would sparkle otherwise.
 float wide=min(fwidth(t),24.);vec4 c=vec4(0.);
 for(int k=0;k<4;k++){float at=clamp(t+wide*(float(k)*.25-.375),0.,float(ROW-1));int i=int(at);c+=.25*mix(ink(row+i),ink(row+min(i+1,ROW-1)),fract(at));}
 c.a*=look.z;
 if(look.w>.5){vec4 m=texture(atlas,vec2(place.x,place.y*2./3.));c.a*=m.r*(1.-m.g);}
 frag=vec4(c.rgb*c.a,c.a);
}
#endif
