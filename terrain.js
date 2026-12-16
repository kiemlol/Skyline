import * as T from 'three'
import {Field,size} from './field.js'
const tex=new T.TextureLoader()
export async function terrain(slow){
 const [color,coast,grain,buf]=await Promise.all([
  ...['albedo.jpg','coast.png','grain.png'].map(x=>tex.loadAsync('./'+x)),
  fetch('./danang.bin').then(r=>r.arrayBuffer())
 ])
 grain.wrapS=grain.wrapT=T.RepeatWrapping
 color.anisotropy=slow?1:4
 const field=new Field(buf)
 const dem=new T.DataTexture(field.h,size,size,T.RedIntegerFormat,T.ShortType)
 const surface=new T.DataTexture(field.extra,size,size,T.RGFormat)
 surface.magFilter=surface.minFilter=T.LinearFilter
 const uniforms={}
 for(const [key,value] of Object.entries({colorMap:color,coast,grain,surface,dem,clock:0,mode:0,amp:2,range:20,center:new T.Vector2(),interval:50,light:0,bed:0,gridSize:0,brush:new T.Vector3(0,0,0),mist:1}))
  uniforms[key]={value}
 const material=new T.ShaderMaterial({uniforms,side:T.DoubleSide,
 vertexShader:`
 uniform highp isampler2D dem;
 uniform float amp,range,bed;
 uniform sampler2D formation;
 uniform vec2 origin;
 uniform vec2 center;
 varying vec3 world;
 varying vec2 st;
 float elevation(ivec2 i){return float(texelFetch(dem,clamp(i,ivec2(0),ivec2(2048)),0).r)*.0001;}
 void main(){
   vec2 p=position.xy;
   vec2 xz=center+p*(range*.87+60.*pow(abs(p),vec2(6.)));
   xz=clamp(xz,vec2(-32.768),vec2(32.768));
   vec2 grid=xz/.032+1024.;
   ivec2 i=ivec2(floor(grid));
   vec2 f=fract(grid);
   float h=mix(mix(elevation(i),elevation(i+ivec2(1,0)),f.x),
     mix(elevation(i+ivec2(0,1)),elevation(i+ivec2(1)),f.x),f.y);
   vec2 uvBed=(xz*1000.-origin)/2048.;
   if(all(greaterThan(uvBed,vec2(.0)))&&all(lessThan(uvBed,vec2(1.)))){
     vec3 road=texture2D(formation,uvBed).rgb;
     float level=dot(road.rg,vec2(256.,1.))*255./20000.;
     h=mix(h,level,road.b);
   }
   st=vec2(1.,-1.)*xz/65.536+.5;
   world=vec3(xz.x,h,xz.y);
   gl_Position=projectionMatrix*viewMatrix*vec4(xz.x,max(h,h*bed)*amp,xz.y,1.);
 }`,
 fragmentShader:`
 uniform sampler2D colorMap,coast,grain,surface;
 uniform float clock,mode,amp,range,interval,light,bed,gridSize,mist;
 uniform vec3 brush;
 varying vec3 world;
 varying vec2 st;
 float noiseAt(vec2 q){return texture2D(grain,q).r-.5;}
 vec3 skyColor(float y){
   vec3 horizon=mix(vec3(.73,.85,.9),vec3(1.,.72,.53),abs(light));
   return mix(horizon,vec3(.26,.56,.85),smoothstep(0.,.45,y));
 }
 void main(){
   vec2 p=world.xz;
   vec3 look=cameraPosition-world*vec3(1.,amp,1.);
   float d=length(look);
   float warm=abs(light);
   vec3 sun=normalize(vec3(-.67-light*.5,.97-warm*.68,-.37));
   if(light<0.)sun=normalize(vec3(.88,.32,-.38));
   vec3 normal=normalize(cross(dFdx(world),dFdy(world)));
   if(normal.y<0.)normal=-normal;
   float n=noiseAt(p*.45)+noiseAt(p*2.62)*.52;
   float fine=noiseAt(p*9.8)+.65*noiseAt(p*29.8)+.4*noiseAt(p*93.4);
   float shore=texture2D(coast,st).r;
   vec2 data=texture2D(surface,((p/65.536+.5)*2048.+.5)/2049.).rg;
   float slope=data.r*90.;
   float edited=smoothstep(.0,.45,data.g);
   float h=world.y*1000.;
   float wet=mix(smoothstep(.45,.55,shore),1.-smoothstep(-.35,.35,h),edited);
   vec3 rgb=texture2D(colorMap,st).rgb;
   float rock=smoothstep(27.,48.,slope+fine*14.);
   vec3 base=mix(vec3(.47,.64,.265),vec3(.34,.47,.22),smoothstep(0.,28.,slope));
   float bank=1.-smoothstep(.25,2.4,abs(h));
   base=mix(base,vec3(.83,.715,.49),bank*.8);
   vec3 land=mix(rgb,base,edited);
   land=mix(land,vec3(.46,.44,.39)+vec3(.55*fine+.25*n),rock*.66);
   float canopy=1.-smoothstep(.16,.44,land.r);
   land*=1.+n*.49+fine*(.39+canopy*.42);
   land*=.93+(.25+edited*.48)*(dot(normal,sun)-sun.y)+.075;
   land*=mix(vec3(1.),vec3(1.15,.90,.73),warm);
   float w=noiseAt(p*vec2(.43,2.53)+vec2(clock*.004,clock*.016))+
       noiseAt(p*vec2(.75,4.24)+vec2(.13,-clock*.021))*.72;
   float ripples=noiseAt(p*vec2(6.1,17.)-vec2(.04,.09)*clock);
   w+=ripples*.58;
   vec3 wave=normalize(vec3(w*.24,1.,ripples*.27+fine*.08));
   vec3 refl=reflect(-normalize(look),wave);
   float gleam=exp(-pow(abs(p.x-13.+p.y*.14)/5.5,2.))*smoothstep(1.,6.,p.x);
   float glitter=smoothstep(.12,.42,w)*(.17+gleam*.53)+gleam*.053;
   vec3 aqua=mix(vec3(.10,.59,.57),vec3(.04,.27,.42),smoothstep(0.,19.,-h));
   float fresnel=pow(1.-clamp(dot(normalize(look),wave),0.,1.),3.);
   vec3 water=mix(rgb,aqua,edited);
   water=mix(water,skyColor(refl.y),.05+fresnel*.67);
   water+=vec3(1.,1.-warm*.25,1.-warm*.53)*(w*.16+glitter+pow(max(0.,dot(refl,sun)),90.)*.19)+.033*n;
   float surf=mix(shore,.5-h*.105,edited);
   float foam=sin(surf*37.-clock*2.+n*5.+fine*2.);
   water+=vec3(.68,.87,.93)*(.13+.11*foam)*(1.-smoothstep(.5,.79,surf));
   if(bed>.5){
    float depth=sqrt(clamp(-h/65.,0.,1.));
    water=mix(vec3(.61,.78,.72),vec3(.065,.185,.39),depth)*(1.+n*.19+fine*.2);
    water*=.9+.34*dot(normal,sun);
   }
   if(mode==1.){
     float t=sqrt(clamp(h/1500.,0.,1.));
     land=mix(vec3(.23,.62,.45),vec3(.91,.87,.46),smoothstep(.0,.47,t));
     land=mix(land,vec3(.72,.36,.22),smoothstep(.42,.8,t));
     land=mix(land,vec3(.98,.96,.89),smoothstep(.78,1.,t));
     land*=.75+.6*rgb.g;
   }else if(mode==2.){
     land=mix(vec3(.32,.73,.52),vec3(.98,.82,.33),smoothstep(0.,17.,slope));
     land=mix(land,vec3(.81,.23,.18),smoothstep(17.,45.,slope));
     land*=.78+.49*rgb.g;
   }
   vec3 col=mix(land,water,wet);
   if(mode==3.){
     float u=h/interval;
     float width=max(.001,fwidth(u));
     float lines=1.-smoothstep(.12,1.05,abs(fract(u+.5)-.5)/width);
     col=mix(col,vec3(1.,.96,.75),lines*.82*(1.-smoothstep(.5,1.3,width))*step(interval*.6,abs(h))*max(bed,1.-wet));
   }
   col=(col-.37)*1.07+.37+vec3(.012,.009,.021);
   float haze=mist*(.1*smoothstep(2.,27.,d)+.57*smoothstep(range*1.1,range*2.55+2.,d));
   float edge=smoothstep(28.,32.76,max(abs(p.x),abs(p.y)));
   col=mix(col,skyColor(0.),max(haze,edge));
   if(gridSize>0.){
     vec2 q=p/gridSize;
     vec2 fw=max(fwidth(q),vec2(.0001));
     vec2 g=abs(fract(q+.5)-.5)/fw;
     float line=1.-smoothstep(.2,1.2,min(g.x,g.y));
     col=mix(col,vec3(.85,1.,1.),.52*line*(1.-smoothstep(.18,.45,max(fw.x,fw.y))));
   }
   if(brush.z>0.){
     float delta=length(p-brush.xy)-brush.z;
     float px=max(.0001,fwidth(delta));
     col=mix(col,vec3(.21,1.,.79),.16*(1.-smoothstep(-px,px,delta)));
     col=mix(col,vec3(1.),1.-smoothstep(px,px*2.3,abs(delta)));
   }
   gl_FragColor=vec4(col,1.);
 }`})
 // Project a dense central grid onto the target. Distant rows cover progressively more ground.
 const mesh=new T.Group()
 const count=6,side=2/count,segments=slow?40:88
 for(let j=0;j<count;j++)for(let i=0;i<count;i++){
  const x=-1+i*side,z=-1+j*side
  const part=new T.PlaneGeometry(side,side,segments,segments)
  part.translate(x+side/2,z+side/2,0)
  const tile=new T.Mesh(part,material)
  tile.frustumCulled=false
  tile.userData={x,z}
  mesh.add(tile)
 }
 const frustum=new T.Frustum(),proj=new T.Matrix4(),box=new T.Box3()
 function clip(cam){
  frustum.setFromProjectionMatrix(proj.multiplyMatrices(cam.projectionMatrix,cam.matrixWorldInverse))
  const focus=uniforms.center.value
  const offset=a=>a*(uniforms.range.value*.87+60*Math.pow(a,6))
  for(const tile of mesh.children){
   const {x,z}=tile.userData
   box.min.set(focus.x+offset(x),-.41,focus.y+offset(z))
   box.max.set(focus.x+offset(x+side),8.01,focus.y+offset(z+side))
   tile.visible=frustum.intersectsBox(box)
  }
 }
 let revision=-1
 function update(cam){
  clip(cam)
  if(field.revision!==revision){
   revision=field.revision
   dem.needsUpdate=surface.needsUpdate=true
  }
 }
 return {mesh,field,uniforms,image:color.image,update}
}
