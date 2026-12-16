// Public vehicles share Blender primitives, metres with +Z forward in Three.js.
import * as T from 'three'
import kit from './civic-fleet.json' with {type:'json'}

export const civicSpecs=Object.fromEntries(Object.entries(kit.models).map(
 ([kind,{name,width,length,wheel}])=>[kind,{name,width,length,wheel}]
))

function geometry(model){
 const positions=[],colors=[],index=[],joints=[],paint=new T.Color()
 for(const [shape,x,y,z,w,d,h,color,angle,rig] of model.parts){
  const [points,faces]=kit.shapes[shape]
  paint.set(color)
  const ca=Math.cos(angle),sa=Math.sin(angle)
  const [py,pz]=rig===1?[y,z]:model.pivot
  for(const face of faces){
   const base=positions.length/3
   for(let n=0;n<face.length;n++){
    const [u,v,t]=points[face[n]]
    positions.push(x+u*w,z+v*d*sa+t*h*ca,-y-v*d*ca+t*h*sa)
    colors.push(paint.r,paint.g,paint.b)
    joints.push(rig,pz,-py)
    if(n>=2)index.push(base,base+n-1,base+n)
   }
  }
 }
 const g=new T.BufferGeometry()
 g.setAttribute('position',new T.Float32BufferAttribute(positions,3))
 g.setAttribute('color',new T.Float32BufferAttribute(colors,3))
 g.setAttribute('joint',new T.Float32BufferAttribute(joints,3))
 g.setIndex(index)
 g.computeVertexNormals()
 return g
}

function surface(){
 const mat=new T.MeshLambertMaterial({vertexColors:true})
 mat.onBeforeCompile=s=>{
  s.vertexShader='attribute vec3 joint; attribute vec4 response; varying vec3 beacon;\n'+s.vertexShader
   .replace('#include <beginnormal_vertex>',`
    #include <beginnormal_vertex>
    float angle=joint.x==1.?response.x:joint.x==5.?response.y:0.;
    float c=cos(angle),sn=sin(angle);
    mat2 axle=mat2(c,sn,-sn,c);
    objectNormal.yz=axle*objectNormal.yz;
   `)
   .replace('#include <begin_vertex>',`
    #include <begin_vertex>
    transformed.yz=joint.yz+axle*(transformed.yz-joint.yz);
    if(joint.x==6.)transformed.z-=response.z;
    beacon=vec3(0.);
    if((joint.x==2. && response.w>0.)||(joint.x==3. && response.w<0.)||(joint.x==4. && response.w>0.)){
     beacon=3.5*color.rgb+vec3(.125);
    }
   `)
  s.fragmentShader='varying vec3 beacon;\n'+s.fragmentShader.replace('#include <opaque_fragment>',`
    outgoingLight+=beacon;
    #include <opaque_fragment>
   `)
 }
 return mat
}

// One draw call per active model. The owner supplies positions relative to root.
export function civicFleet(root){
 const group=new T.Group(),material=surface(),pose=new T.Object3D(),pool=new Map()
 group.name='Xe dịch vụ công'
 root.add(group)
 function discard(mesh){
  mesh.removeFromParent()
  mesh.geometry.dispose()
  mesh.dispose()
 }
 function update(list,time=0){
  for(const b of pool.values())b.items.length=0
  for(const v of list){
   if(!Object.hasOwn(kit.models,v.kind))continue
   if(!pool.has(v.kind))pool.set(v.kind,{items:[]})
   pool.get(v.kind).items.push(v)
  }
  for(const [kind,b] of pool){
   const n=b.items.length,m=kit.models[kind]
   if(!n){b.mesh.visible=false;b.mesh.count=0;continue}
   if(!b.mesh||b.mesh.instanceMatrix.count<n){
    if(b.mesh)discard(b.mesh)
    const cap=Math.max(4,T.MathUtils.ceilPowerOfTwo(n))
    const g=geometry(m)
    g.setAttribute('response',new T.InstancedBufferAttribute(new Float32Array(4*cap),4).setUsage(T.DynamicDrawUsage))
    const mesh=b.mesh=new T.InstancedMesh(g,material,cap)
    mesh.name=m.name
    mesh.instanceMatrix.setUsage(T.DynamicDrawUsage)
    mesh.frustumCulled=false
    group.add(mesh)
   }
   const mesh=b.mesh,attr=mesh.geometry.getAttribute('response')
   mesh.visible=true;mesh.count=n
   for(let i=0;i<n;i++){
    const v=b.items[i]
    pose.position.set(v.x,v.y,v.z)
    pose.rotation.set(-(v.pitch||0),v.yaw||0,0,'YXZ')
    pose.updateMatrix();mesh.setMatrixAt(i,pose.matrix)
    const t=time+(Number(v.id)||0)%11*.07
    const rotation=(v.distance||0)/m.wheel%(2*Math.PI)
    const deployment=v.working?(kind==='garbage'?.5-.5*Math.cos(2.35*t):1):0
    const flashing=v.urgent||v.working
    attr.setXYZW(i,rotation,m.travel*deployment,m.slide*deployment,flashing?(Math.floor(t*4)%2?1:-1):0)
   }
   mesh.instanceMatrix.needsUpdate=attr.needsUpdate=true
  }
 }
 update.dispose=()=>{
  for(const b of pool.values())discard(b.mesh)
  pool.clear();material.dispose();group.removeFromParent()
 }
 return update
}
