// The last pass of Palm Live, and the only one that writes to the output: the picture, times the light allowed at this very pixel. Where nothing is allowed the pixel is black, whatever the picture holds.
#ifdef GL_ES
precision highp usampler2D;
#endif
#ifdef IN_PLACE
// Tree Live: the picture is there already and is multiplied by what this gives (blending of zero and the source colour), after every layer. A preview may be smaller than the map.
// aim: 1 shows the mask itself in a dim grey instead, not blended; its level; 1 for only some parts; 1 for the light of the crowns, which is drawn before the creatures and is no gate. Then a bit for each surface, 24 to a number.
uniform sampler2D permit;
uniform usampler2D look;
uniform vec4 aim[3];
// See objects/kits.glsl.
uniform vec4 light[38],life[12];
uniform vec2 resolution;
out vec4 color;
void main(){
 ivec2 size=textureSize(permit,0),q=ivec2(gl_FragCoord.x/resolution.x*float(size.x),(1.-gl_FragCoord.y/resolution.y)*float(size.y));
 float allowed=texelFetch(permit,q,0).r;
 if(aim[0].w>.5){int n=int(texelFetch(look,q,0).r>>8)-1,o=n<0||n>151?-1:int(light[n/4][n%4]+.5)-1;color=vec4(vec3(o<0||o>11?0.:clamp(life[o].w,0.,1.)),1);return;}
 if(aim[0].x<.5){color=vec4(vec3(allowed),1);return;}
 int n=int(texelFetch(look,q,0).r>>8)-1;bool mine=aim[0].z<.5;
 if(!mine&&n>=0&&n<192)mine=((uint(aim[1+n/96][(n/24)%4]+.5)>>uint(n%24))&1u)==1u;
 color=vec4(vec3(mine?.24*allowed*aim[0].y:0.),1);
}
#else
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
#endif
