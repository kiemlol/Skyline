import * as T from 'three'
export function atmosphere(u){
 const sky=new T.Mesh(new T.SphereGeometry(90,32,18),new T.ShaderMaterial({
  depthWrite:false,side:T.BackSide,uniforms:u,
  vertexShader:`
  varying vec3 dir;
  void main(){
   dir=position;
   gl_Position=projectionMatrix*viewMatrix*vec4(position+cameraPosition,1.);
  }`,
  fragmentShader:`
  varying vec3 dir;
  uniform float light,clock;
  uniform sampler2D grain;
  void main(){
   vec3 ray=normalize(dir);
   float warm=abs(light);
   vec3 horizon=mix(vec3(.73,.85,.9),vec3(1.,.72,.53),warm);
   vec3 blue=mix(vec3(.22,.53,.85),vec3(.28,.32,.57),warm);
   vec3 c=mix(horizon,blue,smoothstep(0.,.38,ray.y));
   vec2 p=ray.xz*.086/max(.018,ray.y)+vec2(clock*.0004,0.);
   float f=texture2D(grain,p).r+.28*texture2D(grain,p*2.3).r;
   c=mix(c,vec3(1.,.98-.14*warm,.96-.23*warm),smoothstep(.63,.91,f)*.78*smoothstep(0.,.19,ray.y));
   vec3 sun=normalize(vec3(light<0.?1.:-1.,.12,-.40));
   float glare=max(0.,dot(sun,ray));
   c+=warm*vec3(1.,.76,.43)*(.25*pow(glare,68.)+smoothstep(.99982,.99994,glare));
   gl_FragColor=vec4(c,1.);
  }`
 }))
 sky.frustumCulled=false
 sky.renderOrder=-2
 return sky
}
