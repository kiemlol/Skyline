// Planar mapping in unscaled architectural metres, shared by the map and catalog.
// A single Lambert draw per instanced model keeps the number of materials bounded.
import * as T from 'three'
const varyings=`
 varying vec3 facadePoint;
 varying vec3 facadeNormal;
 varying float surfaceCode;
 varying float windowLight;
`
const patterns=`
float samplePane(vec2 p){
 vec3 q=fract(vec3(p.xyx)*vec3(.1031,.1030,.0973));
 q+=dot(q,q.yzx+33.33);
 return fract((q.x+q.y)*q.z);
}
float seam(float d,float width,float footprint){
 float aa=max(.0001,footprint);
 return (1.-smoothstep(width-aa,width+aa,abs(fract(d+.5)-.5)))*(1.-smoothstep(.22,.72,aa));
}
`
const paint=`
 vec3 p=facadePoint;
 vec3 a=abs(facadeNormal);
 vec2 faceUV=a.x>a.z?p.zy:p.xy;
 if(a.y>.83)faceUV=p.xz;
 vec2 da=max(fwidth(faceUV),vec2(.0001));
 vec3 dp=fwidth(p);
 float finish=floor(surfaceCode+.5);
 float reflectivity=0.;
 float grain=samplePane(floor(faceUV*28.))*2.-1.;
 float fade=1.-smoothstep(.024,.13,max(da.x,da.y));
 if(finish==1. || finish==10.) {
  // Slightly varied glazing and roller blinds behind the exterior glass.
  vec2 grid=faceUV/vec2(1.36,3.3);
  float pane=samplePane(floor(grid+vec2(0.,-.09)));
  float curtain=smoothstep(.58,.65,pane)*smoothstep(1.32-pane*.76,1.36-pane*.76,fract(grid.y-.09));
  vec3 glazing=diffuseColor.rgb*(.68+pane*.61);
  glazing=mix(glazing,vec3(.34,.38,.367),.48*curtain);
  if(finish==10.)glazing*=.82+.13*sin(faceUV.x*3.);
  diffuseColor.rgb=glazing*(1.-.44*seam(grid.x,.012,da.x/1.36));
  reflectivity=.32;
 }else if(finish==2.){
  float ridge=(a.x>a.z?p.z:p.x)*5.7;
  float v=cos(6.283185*ridge)*(1.-smoothstep(.03,.14,a.x>a.z?dp.z:dp.x));
  diffuseColor.rgb*=(1.+v*.17-.32*seam(p.y*6.,.064,dp.y*6.));
 }else if(finish==3. || finish==11.){
  reflectivity=finish==11.?.48:.11;
 }else if(finish==4.){
  float strip=samplePane(vec2(floor(faceUV.y*8.),1.));
  diffuseColor.rgb*=.95+.13*strip+.089*fade*sin(faceUV.y*160.+sin(faceUV.x*2.))-.25*seam(faceUV.y*8.,.038,da.y*8.);
 }else if(finish==5. || finish==7. || finish==12.){
  vec2 scale=finish==7.?vec2(3.4,7.):(finish==12.?vec2(.94,2.):vec2(1.65));
  vec2 uv=faceUV*scale;
  if(finish==7.)uv.x+=mod(floor(uv.y),2.)*.5;
  float joint=max(seam(uv.x,.015,da.x*scale.x),seam(uv.y,.015,da.y*scale.y));
  diffuseColor.rgb*=(.949+.099*samplePane(floor(uv))+.072*grain*fade)*(1.-.32*joint);
 }else if(finish==6. || finish==13.){
  float roll=finish==6.?faceUV.x:faceUV.y;
  float dw=finish==6.?da.x:da.y;
  diffuseColor.rgb*=1.-.29*seam(roll*6.,.125,6.*dw)+.08*seam(roll*6.+.25,.1,6.*dw);
  reflectivity=.08;
 }else if(finish==8.){
  float lines=max(seam(p.x*3.,.022,dp.x*3.),seam(p.z*4.,.027,dp.z*4.));
  diffuseColor.rgb+=vec3(.21,.25,.3)*lines;
  reflectivity=.28;
 }else if(finish==0.)diffuseColor.rgb*=1.+grain*.052*fade;
 diffuseColor.rgb*=mix(.79,1.,smoothstep(0.,1.8,p.y));
`
export function facadeMaterial(){
 const material=new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide})
 material.onBeforeCompile=shader=>{
  shader.vertexShader='attribute float surface;\n'+varyings+shader.vertexShader.replace('#include <begin_vertex>',`
   #include <begin_vertex>
   facadePoint=position; facadeNormal=normal; surfaceCode=surface;
   windowLight=0.;
   #ifdef USE_INSTANCING_COLOR
    if(instanceColor.r>instanceColor.b+.08)windowLight=1.;
   #endif
  `)
  shader.fragmentShader=varyings+patterns+shader.fragmentShader
   .replace('#include <color_fragment>','#include <color_fragment>\n'+paint)
   .replace('#include <opaque_fragment>',`
    if(reflectivity>0.){
     vec3 eye=normalize(vViewPosition);
     vec3 ray=inverseTransformDirection(reflect(-eye,normal),viewMatrix);
     float grazing=pow(1.-clamp(dot(eye,normal),0.,1.),3.);
     vec3 sky=mix(vec3(.058,.093,.079),vec3(.57,.72,.82),smoothstep(-.13,.44,ray.y));
     outgoingLight=mix(outgoingLight,sky,reflectivity*(.31+.69*grazing));
    }
    #ifdef USE_INSTANCING_COLOR
    if((finish==1.||finish==10.) && windowLight>.5 && samplePane(floor(faceUV/vec2(1.36,3.3)))>.38)
     outgoingLight+=vec3(.86,.54,.19);
    #endif
    if(finish==14.)outgoingLight+=.39*diffuseColor.rgb;
    #include <opaque_fragment>
   `)
 }
 return material
}
