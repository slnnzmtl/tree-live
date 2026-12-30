// The last pass of the palm player, and the only one that writes to the output: the picture, times the light allowed at this very pixel. Where nothing is allowed the pixel is black, whatever the picture holds.
precision highp usampler2D;
uniform sampler2D show,permit;
uniform usampler2D look;
uniform float level;
// 0: the picture. Otherwise, for aligning, one part of the mask in a dim grey by its number, or all of them for -1.
uniform int part;
out vec4 color;
void main(){
 ivec2 p=ivec2(gl_FragCoord.xy),q=ivec2(p.x,textureSize(permit,0).y-1-p.y);
 float allowed=texelFetch(permit,q,0).r;
 vec3 c=vec3(0);
 if(allowed>0.){
  if(part==0)c=clamp(texelFetch(show,p,0).rgb,0.,1.);
  else if(part<0||int(texelFetch(look,q,0).r>>8)==part)c=vec3(.24);
 }
 color=vec4(c*allowed*level,1);
}
