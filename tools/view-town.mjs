import {Mobility} from '../mobility.js'
import {streetLife} from '../street-life.js'
import {createFleet} from '../fleet.js'
import {createPeople} from '../people.js'
import {readFileSync,writeFileSync,openSync,writeSync,closeSync} from 'node:fs'
import * as T from 'three'
import {City} from '../city.js'
import {Field} from '../field.js'
import {cityModels} from '../buildings.js'
import {seedTown} from '../zoning.js'
import {renderNetwork,roadbed} from '../road-render.js'
const field=new Field(readFileSync('public/danang.bin').buffer),city=new City(field)
city.load(JSON.parse(readFileSync('Song-Han.json')))
seedTown(city)
const {district:d}=city
console.log('Sites',d.sites.length,'active',d.active,'occupied',d.finished)
const scene=new T.Scene(),state={x:6.378,z:-.8,dist:.3}
const update=cityModels(scene,field)
update(d,state,2.2,0)
const root=scene.children[0]
const traffic=[]
if(process.env.FLOW){
 const m=new Mobility(city)
 const group=new T.Group(),street=streetLife(group),vehicles=createFleet(group),people=createPeople(group)
 const layout={...state,dist:.17}
 const parked=street(m,layout,2.2,false,null,2)
 const spread=v=>({...v,...v.pos,y:(v.pos.y+.19)*2.2+.12})
 const near=v=>Math.hypot(v.pos.x-state.x*1000,v.pos.z-state.z*1000)<262
 vehicles(m.cars.filter(near).map(spread).concat(parked),2)
 people(m.walkers.filter(near).map(spread),2)
 group.traverseVisible(o=>{if(o.isInstancedMesh)traffic.push(o)})
 console.log('Traffic batches',traffic.length)
}
const u={};roadbed(u)(city.alignment.paved,state.x,state.z)
const kit=renderNetwork(city.samples,city.network,city.lots,field,city.alignment)
writeFileSync('/tmp/citybed.raw',u.formation.value.image.data)
const files=[0,1,2].map(i=>openSync('/tmp/city'+i+'.raw','w'))
const mat=new T.Matrix4(),v=new T.Vector3(),c=new T.Color()
for(const o of [kit.root.children[0],...root.children,...traffic]){
 const {geometry:g}=o
 const attribute=g.attributes.position,colors=g.attributes.color
 const data=new Float32Array((g.index?.count??attribute.count)*6)
 const kind=o.isInstancedMesh?1:colors?0:2
 for(let i=0;i<(o.isInstancedMesh?o.count:1);i++){
  if(o.isInstancedMesh){
   o.getMatrixAt(i,mat);if(o.instanceColor)o.getColorAt(i,c);else c.set(0xffffff)
   const pos=mat.elements
   if(Math.abs(pos[12]-6378)>490||Math.abs(pos[14]+800)>470)continue
  }
  for(let n=0;n<(g.index?.count??attribute.count);n++){
   const a=g.index?.array[n]??n
   v.fromBufferAttribute(attribute,a).applyMatrix4(mat)
   data[n*6]=v.x;data[n*6+1]=v.y;data[n*6+2]=v.z
   for(let j=0;j<3;j++){
    const livery=g.attributes.rig?.getX(a)===6?g.attributes.livery:null
    data[n*6+3+j]=livery?livery.getComponent(i,j):colors?colors.getComponent(a,j)*(j===0?c.r:j===1?c.g:c.b):o.isInstancedMesh?(j===0?c.r:j===1?c.g:c.b):.012
   }
  }
  writeSync(files[kind],new Uint8Array(data.buffer))
 }
}
files.forEach(fd=>closeSync(fd))
