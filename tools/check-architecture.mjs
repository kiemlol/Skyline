import {models,geometry,cityModels} from '../buildings.js'
import {gallery} from '../architecture.js'
import {readFileSync} from 'node:fs'
import {JSDOM} from 'jsdom'
import assert from 'node:assert/strict'
import * as T from 'three'
const count=[0,0,0]
for(const m of models){
 let previous=0
 for(const d of [0,1,2]){
  const g=geometry(m,d),{min,max}=g.boundingBox
  assert(g.index.count>previous,m.name)
  assert([...g.attributes.position.array].every(Number.isFinite))
  assert([...g.attributes.normal.array].every(Number.isFinite))
  assert(Math.max(-min.x,max.x)<m.w*.5+.01 && Math.max(-min.z,max.z)<m.d*.5+.01,m.name)
  if(d===2){
   assert(Math.abs(max.y-m.height)<.002,m.name)
   assert.equal(g.attributes.surface.count,g.attributes.position.count)
   assert(g.attributes.surface.array.includes(1),m.name)
  }
  previous=g.index.count
  count[d]+=previous/3
 }
}
console.log('Triangles per library at each level',count)
const site={zone:2,seed:3,level:1,stage:5,x:0,z:0,y:1,w:2,d:3,nx:0,nz:-1}
const map=new T.Scene(),render=cityModels(map,{sample:()=>0}),district={sites:[site]}
render(district,{x:0,z:0,dist:.07},1,0)
const a=map.getObjectByName('Đô thị').children.filter(o=>o.castShadow)
assert.equal(a.length,2)
assert(a[0].geometry.attributes.surface)
render(district,{x:0,z:0,dist:.31},1,0)
assert(map.getObjectByName('Đô thị').children.every(o=>!o.castShadow))
const {window}=new JSDOM(readFileSync('index.html','utf8'))
Object.assign(globalThis,{window,document:window.document,innerWidth:390,innerHeight:844})
const $=id=>window.document.getElementById(id)
$('catalogBottom').getBoundingClientRect=()=>({top:680})
$('catalogTop').getBoundingClientRect=()=>({bottom:65})
const touch=$('orbit')
touch.setPointerCapture=()=>{}
let mesh,camera
const renderer={shadowMap:{enabled:false},render(s,c){
 mesh=s.children.find(o=>o.castShadow&&o.isMesh)
 assert(mesh);camera=c
 c.updateMatrixWorld()
}}
const draw=gallery(renderer)
const seen=new Set()
assert(!draw())
$('gallery').click()
for(let i=0;i<73;i++){
 assert(draw())
 seen.add(mesh.name)
 assert.equal(mesh.name,$('modelName').textContent)
 const {min,max}=mesh.geometry.boundingBox
 for(const x of [min.x,max.x])for(const y of [min.y,max.y])for(const z of [min.z,max.z]){
  const q=new T.Vector3(x,y,z).project(camera)
  assert(Math.abs(q.x)<1 && Math.abs(q.z)<1,mesh.name)
  const top=(1-q.y)*innerHeight*.5
  assert(top>65&&top<680,mesh.name)
 }
 $('nextModel').click()
}
assert.equal(seen.size,73)
$('family').value=5;$('family').onchange();draw()
assert(mesh.name.startsWith('Khách sạn'))
const initial=camera.position.clone()
const pointer=(pointerId,clientX,clientY)=>({pointerId,clientX,clientY})
touch.onpointerdown(pointer(1,110,310))
touch.onpointermove(pointer(1,161,355));draw()
assert(initial.distanceTo(camera.position)>2)
const before=camera.right-camera.left
touch.onpointerdown(pointer(2,161,455))
touch.onpointermove(pointer(2,161,555));draw()
assert(Math.abs(camera.right-camera.left-before/2)<.001)
$('exitGallery').click()
assert(!draw()&&!renderer.shadowMap.enabled)
$('inspectModel').dataset.name='Nhà ống 01';$('inspectModel').click();draw()
assert.equal(mesh.name,'Nhà ống 01')
window.dispatchEvent(new window.KeyboardEvent('keydown',{key:'Escape'}))
assert(!draw())
console.log('73 catalog views, lot fit, model picking, LOD, camera framing, rotate, pinch and return passed')
