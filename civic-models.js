// The kit uses the original profile vertices, faces and affine transforms from
// tools/services.py. Bake them into a single indexed batch per rigid object.
import * as T from 'three'
import kit from './services.json' with {type:'json'}

const material=new T.MeshLambertMaterial({vertexColors:true,flatShading:true})
const library=new Map()
function batch(parts,[px,py,pz]=[0,0,0]){
 const positions=[],colors=[],indices=[],color=new T.Color()
 for(const [shape,paint,x,y,z,a,b,c,d,e,f,g,h,i] of parts){
  const [verts,faces]=kit.shapes[shape]
  color.set(paint)
  for(const face of faces){
   const offset=positions.length/3
   for(const j of face){
    const [u,v,w]=verts[j]
    // Blender +Z becomes world +Y, and its -Y becomes the street-facing +Z.
    positions.push(x-px+a*u+b*v+c*w,z-pz+g*u+h*v+i*w,py-y-d*u-e*v-f*w)
    colors.push(color.r,color.g,color.b)
   }
   for(let k=1;k+1<face.length;k++)indices.push(offset,offset+k,offset+k+1)
  }
 }
 const geo=new T.BufferGeometry()
 geo.setAttribute('position',new T.Float32BufferAttribute(positions,3))
 geo.setAttribute('color',new T.Float32BufferAttribute(colors,3))
 geo.setIndex(indices)
 geo.computeVertexNormals()
 geo.computeBoundingBox()
 geo.computeBoundingSphere()
 return new T.Mesh(geo,material)
}
// Position, animate or remove each instance independently. Cached geometry and
// material stay shared across the map, selection previews and subsequent builds.
export function civicModel(kind){
 if(!library.has(kind)){
  if(!Object.hasOwn(kit.models,kind))throw new RangeError('Loại công trình không hợp lệ')
  const spec=kit.models[kind],root=new T.Group()
  root.name=spec.label
  root.userData.kind=kind
  const body=batch(spec.parts)
  body.name=kind
  root.add(body)
  if(spec.moving){
   const [x,y,z]=spec.pivot,rotor=batch(spec.moving,spec.pivot)
   rotor.name='rotor'
   rotor.position.set(x,z,-y)
   root.add(rotor)
  }
  library.set(kind,root)
 }
 return library.get(kind).clone()
}
