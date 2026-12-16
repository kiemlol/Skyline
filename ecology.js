import * as T from 'three'
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'

function paint(geo,hex){
 const g=geo.index?geo.toNonIndexed():geo
 g.deleteAttribute('uv')
 const c=new T.Color(hex),rgb=[]
 for(let i=0;i<g.attributes.position.count;i++)rgb.push(c.r,c.g,c.b)
 g.setAttribute('color',new T.Float32BufferAttribute(rgb,3))
 return g
}
function oak(lod){
 const parts=[
  paint(new T.CylinderGeometry(.22,.43,7,5).translate(0,3,0),0x60402b),
  paint(new T.IcosahedronGeometry(1,lod===0?1:0).scale(4.4,4.8,4.2).translate(0,8.8,0),0x387335)]
 if(lod===0)for(let i=0;i<4;i++){
  const a=i*1.61
  parts.push(paint(new T.IcosahedronGeometry(1,0).scale(2.7,3,2.7)
   .translate(2.6*Math.sin(a),6+i*.85,2.6*Math.cos(a)),[0x2c6533,0x387d42,0x548837,0x538644][i]))
 }
 return mergeGeometries(parts)
}
function tuft(){
 const a=[]
 for(let i=0;i<6;i++){
  const g=paint(new T.ConeGeometry(.11,.65+i*.06,3).translate(0,.29,0).rotateZ(.27+i*.12).rotateY(2.4*i),0x86a24d)
  a.push(g)
 }
 return mergeGeometries(a)
}
const hash=(x,z)=>{
 let t=Math.imul(x,374761393)+Math.imul(z,668265263)|0
 t=Math.imul(t^(t>>>13),1274126177)
 return ((t^(t>>>16))>>>0)/4294967296
}
const patch=.192
export function forest(scene,field,slow,uniforms){
 const shadeMaterial=new T.ShaderMaterial({
  uniforms,transparent:true,depthWrite:false,side:T.DoubleSide,
  vertexShader:`
  uniform highp isampler2D dem;
  uniform float amp,light;
  varying vec2 v;
  float elev(ivec2 i){return float(texelFetch(dem,clamp(i,ivec2(0),ivec2(2048)),0).r)*.0001;}
  void main(){
   v=position.xy*2.;
   vec2 root=instanceMatrix[3].xz;
   float sz=instanceMatrix[1].y;
   vec2 dir=normalize(vec2(light<0.?-1.:1.,.52));
   vec2 side=vec2(-dir.y,dir.x);
   vec2 p=root+sz*(dir*((7.+abs(light)*5.)*(v.x+.63))+side*5.8*v.y);
   vec2 grid=p/.032+1024.;
   ivec2 i=ivec2(floor(grid));
   vec2 f=fract(grid);
   float h=mix(mix(elev(i),elev(i+ivec2(1,0)),f.x),mix(elev(i+ivec2(0,1)),elev(i+ivec2(1)),f.x),f.y);
   gl_Position=projectionMatrix*viewMatrix*vec4(p.x,h*amp+.00025,p.y,1.);
  }`,
  fragmentShader:`
  varying vec2 v;
  void main(){
   float a=.4*(1.-smoothstep(.35,1.,length(v)));
   gl_FragColor=vec4(.02,.08,.085,a);
  }`
 })
 const shadePlane=new T.PlaneGeometry(1,1,3,2)
 const chunks=new Map()
 const geo=[oak(0),oak(1),paint(new T.DodecahedronGeometry(1).scale(1.84,1.27,1.4),0x898676),tuft()]
 const mat=new T.MeshStandardMaterial({vertexColors:true,roughness:1,flatShading:true})
 const sun=new T.DirectionalLight(0xfff6dd,2.1)
 // Shadow distances use the kilometre units of the city scene.
 const shade=sun.shadow
 shade.mapSize.setScalar(1024)
 shade.normalBias=.00011
 shade.bias=-.000008
 Object.assign(shade.camera,{near:.5,far:2.4,left:-.125,right:.125,top:.125,bottom:-.125})
 shade.camera.updateProjectionMatrix()
 scene.add(sun,new T.HemisphereLight(0xe3f4ff,0x83856e,1.54))
 const tmp=new T.Object3D(),tint=new T.Color()
 function scatter(ix,iz,lod,amp){
  const root=new T.Group(),items=[[],[],[],[]]
  const count=lod===2?10:18
  for(let j=0;j<count;j++)for(let i=0;i<count;i++){
   const a=ix*count+i,b=iz*count+j
   const x=(ix+(i+hash(a,b))/count)*patch,z=(iz+(j+hash(b,a+5))/count)*patch
   const h=field.sample(x,z),s=field.sample(x,z,true)
   if(h<.0026||field.nearRoad?.(x*1000,z*1000,3))continue
   const density=.25+.18*Math.sin(15*x+5*z)+.15*Math.cos(25*z-2*x)+Math.min(.67,h*12)
   const k=hash(a+33,b-45)
   if((s>31||k<.019)&&lod===0)items[2].push([x,h,z,.6+k*1.2,k])
   else if(s<42&&k<density)items[lod===0?0:1].push([x,h,z,(.7+.74*hash(b-11,a))*(lod===2?1.26:1),k])
  }
  if(lod===0&&!slow)for(let i=0;i<1100;i++){
   const x=(ix+hash(i,iz+832*ix))*patch,z=(iz+hash(ix+34+i,iz))*patch
   const h=field.sample(x,z)
   if(h>.002&&!field.nearRoad?.(x*1000,z*1000,1)&&field.sample(x,z,true)<34)items[3].push([x,h,z,1.4,hash(i,45)])
  }
  items.forEach((list,type)=>{
   if(!list.length)return
   const inst=new T.InstancedMesh(geo[type],mat,list.length)
   list.forEach(([x,h,z,sz,k],i)=>{
    tmp.position.set(x,h*amp-(type===3?.0001:.0006),z)
    tmp.rotation.y=k*18
    tmp.scale.setScalar(.001*sz)
    tmp.updateMatrix()
    inst.setMatrixAt(i,tmp.matrix)
    inst.setColorAt(i,tint.setRGB(.67+.57*k,.74+.32*k,.6+.35*k))
   })
   inst.computeBoundingSphere()
   root.add(inst)
   if(type<2&&lod<2&&!slow){
    const shade=new T.InstancedMesh(shadePlane,shadeMaterial,list.length)
    shade.instanceMatrix.array.set(inst.instanceMatrix.array)
    shade.computeBoundingSphere()
    shade.boundingSphere.radius+=.04
    root.add(shade)
   }
  })
  scene.add(root)
  return root
 }
 const frustum=new T.Frustum(),proj=new T.Matrix4()
 const box=new T.Box3()
 let previous=''
 function remove(id){
  const group=chunks.get(id)
  for(const item of group.children)item.dispose()
  scene.remove(group);chunks.delete(id)
 }
 return function update(cam,dist,amp,light,enabled,focus,renderer){
  const key=amp+'_'+field.revision+'_'+field.roadRevision
  if(key!==previous||!enabled)for(const id of chunks.keys())remove(id)
  previous=key
  if(focus){sun.target.position.copy(focus);sun.target.updateMatrixWorld()}
  sun.position.set(light<0?1:-1,light===0?1.4:.45,-.6).add(sun.target.position)
  const district=dist<.225&&scene.getObjectByName('Đô thị')
  sun.castShadow=!!(district?.visible&&district.children.some(m=>m.castShadow))
  if(renderer?.shadowMap)renderer.shadowMap.enabled=sun.castShadow
  sun.color.setHex(light===0?0xfff8e2:0xffb17b)
  if(!enabled)return
  frustum.setFromProjectionMatrix(proj.multiplyMatrices(cam.projectionMatrix,cam.matrixWorldInverse))
  const keep=new Set(),eye=cam.position
  const radius=slow?4:8
  const ax=Math.floor(eye.x/patch),az=Math.floor(eye.z/patch)
  for(let j=az-radius;j<=az+radius;j++)for(let i=ax-radius;i<=ax+radius;i++){
   const x=(i+.5)*patch,z=(j+.5)*patch,y=field.sample(x,z)*amp
   const r=Math.hypot(x-eye.x,z-eye.z,y-eye.y)
   if(r>radius*patch)continue
   const height=.035+amp*.24
   box.min.set(x-.11,y-height,z-.11);box.max.set(x+.11,y+height,z+.11)
   if(!frustum.intersectsBox(box))continue
   const level=r<.29?0:r<.77?1:2
   const id=i+'_'+j+'_'+level
   keep.add(id)
   if(!chunks.has(id))chunks.set(id,scatter(i,j,level,amp))
  }
  for(const id of chunks.keys())if(!keep.has(id))remove(id)
 }
}
