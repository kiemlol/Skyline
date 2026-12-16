// Matched to the Blender export in tools/fleet.py. Metres, +Z forward, +Y up.
import * as T from 'three'
import assets from './fleet.json' with {type:'json'}

export const fleetSpecs=assets.models.map(({name,length,width})=>({name,length,width}))
const colors=assets.colors.map(c=>new T.Color(c))
const paint=assets.models.map(m=>new T.Color(m.color))
const flags=`
 attribute vec4 motion;
 attribute vec3 rig;
 attribute vec3 livery;
 varying vec3 glow;
`
function vehicleMaterial(){
 const m=new T.MeshLambertMaterial({vertexColors:true})
 m.onBeforeCompile=shader=>{
  shader.vertexShader=flags+shader.vertexShader
   .replace('#include <beginnormal_vertex>',`
    #include <beginnormal_vertex>
    float c=cos(motion.x), s=sin(motion.x);
    mat2 spin=mat2(c,s,-s,c);
    if(rig.x==1.) objectNormal.yz=spin*objectNormal.yz;
   `)
   .replace('#include <begin_vertex>',`
    #include <begin_vertex>
    if(rig.x==1.) transformed.yz=rig.yz+spin*(transformed.yz-rig.yz);
    if(rig.x==6.) vColor.xyz=livery;
    glow=vec3(0.);
    if(rig.x==2.) glow=vec3(2.,.043,.012)*motion.y;
    if(rig.x==3. && motion.z<0. || rig.x==4. && motion.z>0.) glow=vec3(2.35,.77,.02);
    if(rig.x==5.) glow=vec3(1.45,1.39,1.07)*motion.w;
   `)
  shader.fragmentShader='varying vec3 glow;\n'+shader.fragmentShader.replace('#include <opaque_fragment>',`
   outgoingLight+=glow;
   #include <opaque_fragment>
  `)
 }
 return m
}
// Cache each primitive's indexed corner order. Write flat shaded faces directly
// into their final buffers to avoid rebuilding large temporary arrays on mobile.
const primitives=assets.shapes.map(([points,faces])=>({
 points,faces,corners:faces.reduce((sum,f)=>sum+f.length,0),
 triangles:faces.reduce((sum,f)=>sum+f.length-2,0)
}))
const pigments=new Map()
function shape(model,detail){
 let corners=0,triangles=0
 for(const p of model.parts)if(p[8]<=detail){
  corners+=primitives[p[0]].corners
  triangles+=primitives[p[0]].triangles
 }
 const positions=new Float32Array(corners*3)
 const colors=new Uint8Array(corners*3)
 const normal=new Int8Array(corners*3)
 const rig=new Float32Array(corners*3)
 const index=new Uint16Array(triangles*3)
 let pos=0,ix=0
 for(const [key,x,y,z,w,d,h,col,lod,mode,angle] of model.parts){
  if(lod>detail)continue
  const {points,faces}=primitives[key]
  const ca=Math.cos(angle),sa=Math.sin(angle)
  let c=pigments.get(col)
  if(!c){c=new T.Color(col).multiplyScalar(255);pigments.set(col,c)}
  for(const face of faces){
   const start=pos,offset=start/3
   for(let i=0;i<face.length;i++){
    const v=points[face[i]],a=v[1]*d,b=v[2]*h
    positions[pos]=x+w*v[0]
    positions[pos+1]=z+a*sa+b*ca
    positions[pos+2]=-y-a*ca+b*sa
    colors[pos]=Math.round(c.r);colors[pos+1]=Math.round(c.g);colors[pos+2]=Math.round(c.b)
    rig[pos]=mode;rig[pos+1]=z;rig[pos+2]=-y
    if(i>1){index[ix++]=offset;index[ix++]=offset+i-1;index[ix++]=offset+i}
    pos+=3
   }
   const ax=positions[start+3]-positions[start],ay=positions[start+4]-positions[start+1],az=positions[start+5]-positions[start+2]
   const bx=positions[start+6]-positions[start],by=positions[start+7]-positions[start+1],bz=positions[start+8]-positions[start+2]
   const nx=ay*bz-az*by,ny=az*bx-ax*bz,nz=ax*by-ay*bx
   const k=127/(Math.sqrt(nx*nx+ny*ny+nz*nz)||1)
   for(let t=start;t<pos;t+=3){
    normal[t]=Math.round(nx*k);normal[t+1]=Math.round(ny*k);normal[t+2]=Math.round(nz*k)
   }
  }
 }
 const g=new T.BufferGeometry()
 g.setAttribute('position',new T.BufferAttribute(positions,3))
 g.setAttribute('normal',new T.BufferAttribute(normal,3,true))
 g.setAttribute('color',new T.BufferAttribute(colors,3,true))
 g.setAttribute('rig',new T.BufferAttribute(rig,3))
 g.setIndex(new T.BufferAttribute(index,1))
 return g
}
function attribute(capacity,size){
 return new T.InstancedBufferAttribute(new Float32Array(capacity*size),size).setUsage(T.DynamicDrawUsage)
}
function lowModel(id){
 // One silhouette per major type preserves body colours at a distance.
 return id<15?0:id<30?16:id<34?30:id<38?34:id<42?38:id<50?44:id<55?50:55
}
export function createFleet(group){
 const root=new T.Group()
 root.name='Phương tiện'
 group.add(root)
 const mat=vehicleMaterial(),batches=new Map(),obj=new T.Object3D()
 function resize(batch,required){
  const old=batch.mesh
  const cap=Math.max(4,2**Math.ceil(Math.log2(required)))
  const g=shape(assets.models[batch.model],batch.detail)
  g.setAttribute('motion',attribute(cap,4))
  g.setAttribute('livery',attribute(cap,3))
  const mesh=batch.mesh=new T.InstancedMesh(g,mat,cap)
  mesh.name=fleetSpecs[batch.model].name
  mesh.instanceMatrix.setUsage(T.DynamicDrawUsage)
  mesh.frustumCulled=false // Input is already filtered to the current viewport.
  root.add(mesh)
  if(old)discard(old)
 }
 function discard(mesh){
  mesh.removeFromParent()
  mesh.geometry.dispose()
  mesh.dispose()
 }
 function update(items,detail=2){
  const pulse=(performance.now()%810)<415
  for(const b of batches.values())b.items.length=0
  for(const v of items){
   const model=detail===0?lowModel(v.model):v.model
   const key=detail*60+model
   let b=batches.get(key)
   if(!b)batches.set(key,b={model,detail,items:[]})
   b.items.push(v)
  }
  for(const b of batches.values()){
   const count=b.items.length
   if(!count){b.mesh.visible=false;continue}
   if(!b.mesh||b.mesh.instanceMatrix.count<count)resize(b,count)
   const mesh=b.mesh
   mesh.visible=true;mesh.count=count
   const {motion,livery}=mesh.geometry.attributes
   const proto=assets.models[b.model]
   for(let i=0;i<count;i++){
    const v=b.items[i],m=assets.models[v.model]
    obj.position.set(v.x,v.y,v.z)
    obj.rotation.set(-(v.pitch||0),v.yaw,0,'YXZ')
    obj.scale.set(m.width/proto.width,1,m.length/proto.length)
    obj.updateMatrix()
    mesh.setMatrixAt(i,obj.matrix)
    const angle=(v.distance||0)/m.wheel%(2*Math.PI)
    motion.setXYZW(i,angle,+!!v.brake,pulse?v.turn||0:0,+!!v.night)
    const tint=v.model<38&&v.id%3?colors[(Math.imul(v.id,7)+v.model>>>0)%colors.length]:paint[v.model]
    livery.setXYZ(i,tint.r,tint.g,tint.b)
   }
   mesh.instanceMatrix.needsUpdate=motion.needsUpdate=livery.needsUpdate=true
  }
 }
 update.dispose=()=>{
  for(const b of batches.values())discard(b.mesh)
  batches.clear();mat.dispose();root.removeFromParent()
 }
 return update
}
