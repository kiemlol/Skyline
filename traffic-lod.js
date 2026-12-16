import * as T from 'three'

// One draw call per layer for the whole city. Every mark has an active trip.
export function distantTraffic(root){
 const box=new T.BoxGeometry(),paint=new T.MeshBasicMaterial()
 const marker=new T.Object3D(),color=new T.Color()
 const colors=[0xf7efe1,0x91cbff,0xe8dbb7,0xf58562,0xd4eee8,0xa5b9d9]
 function batch(name){
  let mesh
  return (rows,draw)=>{
   if(!rows.length){if(mesh)mesh.count=0;return}
   if(!mesh||rows.length>mesh.instanceMatrix.count){
    if(mesh){root.remove(mesh);mesh.dispose()}
    mesh=new T.InstancedMesh(box,paint,2**Math.ceil(Math.log2(rows.length)))
    mesh.name=name;mesh.frustumCulled=false
    mesh.instanceMatrix.setUsage(T.DynamicDrawUsage)
    root.add(mesh)
   }
   mesh.count=rows.length
   rows.forEach((v,i)=>{
    const tint=draw(v)
    marker.updateMatrix()
    mesh.setMatrixAt(i,marker.matrix);mesh.setColorAt(i,color.set(tint))
   })
   mesh.instanceMatrix.needsUpdate=true;mesh.instanceColor.needsUpdate=true
  }
 }
 const body=batch('Xe nhìn từ xa'),roof=batch('Mui xe'),people=batch('Người nhìn từ xa')
 return (cars,walk,dist)=>{
  const pixel=dist*1000/Math.max(400,innerHeight)
  function car(v,top){
   const w=Math.max(v.width,Math.min(10,pixel*2.3)),l=Math.max(v.length,w*1.75)
   marker.position.set(v.x,v.y+w*(top?.59:.28),v.z)
   marker.rotation.set(-v.pos.pitch,v.pos.yaw,0,'YXZ')
   marker.scale.set(w*(top?.79:1),w*(top?.24:.55),l*(top?.69:1))
   if(!top)return 0x203043
   if(v.special)return 0xff675e
   return v.model>=55?0x4bfad0:v.model>=42?0xffc15d:colors[v.id%colors.length]
  }
  body(cars,v=>car(v,false));roof(cars,v=>car(v,true))
  people(walk,v=>{
   const w=Math.max(.56,pixel*1.45)
   marker.position.set(v.x,v.y+.9,v.z);marker.rotation.set(0,v.yaw,0)
   marker.scale.set(w,1.72,w)
   return [0x1d534d,0xb74638,0x17477b,0xe09034][v.id%4]
  })
 }
}
