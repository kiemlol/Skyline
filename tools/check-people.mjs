import * as T from 'three'
import assert from 'node:assert/strict'
import {createPeople} from '../people.js'

const group=new T.Group(),draw=createPeople(group)
const walkers=Array.from({length:128},(_,id)=>({id,x:id*2,y:1,z:-5,age:[8,17,31,46,73][id%5],yaw:0,distance:id/2,waiting:id%2===1}))
const matrix=new T.Matrix4(),v=new T.Vector3()
const object=name=>group.children.find(o=>o.name===name)
function check(drawCount){
 let parts=0
 for(const o of group.children){
  assert.equal(o.visible,o.count>0)
  assert(o.isInstancedMesh)
  assert(o.count<=o.instanceMatrix.count)
  for(let i=0;i<o.count;i++){
   o.getMatrixAt(i,matrix)
   assert(matrix.elements.every(Number.isFinite))
   assert(matrix.determinant()>0)
   o.getColorAt(i,new T.Color())
   parts++
  }
 }
 assert.equal(object('Bóng chân').count,drawCount)
 return parts
}
let previous=0
for(const d of [0,1,2]){
 draw(walkers,d)
 const parts=check(walkers.length)
 assert(parts>previous);previous=parts
}
assert.equal(object('Giày').count,walkers.length*2)
assert(object('Nón lá').count>0)
assert(group.children.length<=10)
const first={...walkers[2],x:0,z:0}
const feet=(p)=>{
 draw([p],2)
 return [0,1].map(i=>{
  object('Giày').getMatrixAt(i,matrix)
  return v.setFromMatrixPosition(matrix).clone()
 })
}
const idle=feet({...first,waiting:true})
const still=feet({...first,waiting:true,distance:10})
assert(still[0].equals(idle[0])&&still[1].equals(idle[1]))
const start=feet(first),side=feet({...first,yaw:Math.PI/2})
assert(Math.abs(side[0].x-start[0].z)<1e-6)
assert(Math.abs(side[0].z+start[0].x)<1e-6)
let forward=false,back=false,lift=false
for(let n=0;n<120;n++){
 const [a,b]=feet({...first,distance:n*.02})
 if(a.z-b.z>.4)forward=true
 if(b.z-a.z>.4)back=true
 if(Math.abs(a.y-b.y)>.08)lift=true
 assert(Math.min(a.y,b.y)<1.09)
}
assert(forward&&back&&lift)
draw([],0);assert.equal(check(0),0)
draw.dispose();assert.equal(group.children.length,0)
console.log('Pedestrians: instancing, three detail levels, walking, pause, yaw and disposal passed')
