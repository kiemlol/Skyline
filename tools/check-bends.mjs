import {readFileSync,writeFileSync} from 'node:fs'
import assert from 'node:assert/strict'
import {Field} from '../field.js'
import {City} from '../city.js'
import {distance,types,snap} from '../roads.js'
import {roadbed,renderNetwork,preview,dispose} from '../road-render.js'
import {junctions,corners} from '../junctions.js'
const field=new Field(readFileSync('public/danang.bin').buffer)
const city=new City(field)
const road=(type,...points)=>({type,path:points.map(([x,z])=>({x:6000+x,z:-1000+z}))})
function dump(name,ghost){
 if(!process.env.DUMP)return
 const u={}
 roadbed(u)(city.alignment.paved,6,-1)
 writeFileSync('/tmp/'+name+'bed.raw',u.formation.value.image.data)
 const kit=renderNetwork(city.samples,city.network,city.lots,field,city.alignment)
 if(ghost)kit.root.add(ghost)
 for(const [i,obj] of kit.root.children.entries()){
  const g=obj.geometry.toNonIndexed()
  const a=g.attributes.position.array,c=g.attributes.color.array
  const data=new Float32Array(a.length*2)
  for(let j=0;j<a.length;j++){data[6*Math.floor(j/3)+j%3]=a[j];data[6*Math.floor(j/3)+3+j%3]=c[j]}
  writeFileSync('/tmp/'+name+i+'.raw',new Uint8Array(data.buffer))
 }
 dispose(kit.root)
}
for(let type=0;type<types.length;type++)for(const reverseA of [false,true])for(const reverseB of [false,true])for(const side of [-1,1]){
 const p=road(type,[-80,0],[0,0]),q=road(type,[0,0],[0,80*side])
 if(reverseA)p.path.reverse()
 if(reverseB)q.path.reverse()
 city.setRoads([p,q])
 const {smooth,paved}=city.alignment
 assert.equal(smooth.size,1)
 const a=paved[0].pts.at(reverseA?0:-1),b=paved[1].pts.at(reverseB?-1:0)
 assert.ok(distance(a,b)<1e-6)
 assert.equal(a.y,b.y)
 assert.ok(Math.abs(Math.abs(a.nx*b.nx+a.nz*b.nz)-1)<1e-7)
 assert.ok(Math.abs(a.nx)>.69&&Math.abs(a.nz)>.69)
 for(const {pts} of paved)for(const [j,t] of pts.entries()){
  if(!j)continue
  const prev=pts[j-1]
  assert.ok(t.d>prev.d)
  assert.ok(prev.nx*t.nx+prev.nz*t.nz>.98)
  assert.ok((t.x-prev.x)*t.nz-(t.z-prev.z)*t.nx>0)
 }
 if(side===1&&!reverseA&&!reverseB)dump('bend'+type)
}
city.setRoads([road(0,[0,0],[-37,0]),road(0,[0,0],[0,37])])
dump('alley')
city.setRoads([road(0,[-37,0],[0,0])])
const extension=city.quote({mode:'straight',type:0,points:road(0,[0,0],[0,37]).path})
assert.ok(!extension.error,extension.error)
const mesh=preview(extension,field,[],.055,'straight')
mesh.geometry.computeBoundingBox()
assert.ok(mesh.geometry.boundingBox.min.x<5994,'Preview should include the adjoining half of the bend')
dispose(mesh)
assert.ok(city.build(extension))
assert.equal(city.alignment.smooth.size,1)
assert.ok(city.undo(false))
assert.equal(city.alignment.smooth.size,0)
assert.ok(city.undo(true))
assert.equal(city.alignment.smooth.size,1)
city.setRoads([road(1,[0,0],[-80,0]),road(2,[0,0],[0,80])])
dump('mix')
city.setRoads([road(1,[0,0],[-80,0]),road(1,[0,0],[0,80]),road(1,[0,0],[80,0])])
assert.equal(city.alignment.smooth.size,0)
dump('tee')
city.setRoads([road(1,[-80,0],[18,0])])
const start=road(1,[0,80]).path[0]
const contact=snap(city.roads,{x:6002,z:-993},6,start)
assert.ok(contact.joining)
assert.equal(contact.z,-1000)
assert.equal(contact.x,6000)
const tee=city.quote({mode:'straight',type:1,points:[start,contact]})
assert.ok(city.build(tee),tee.error)
assert.equal(city.roads.length,3)
let shape=junctions(city.alignment,city.network)
assert.equal(shape.joins.length,1)
assert.equal(shape.joins[0].arms.length,3)
for(const [i,a] of shape.joins[0].arms.entries()){
 const b=shape.joins[0].arms[(i+1)%3]
 assert.equal(shape.links[a.i].pts.at(-a.side),a.point)
 const curve=corners(a,b)
 assert.ok(curve.flat(2).every(Number.isFinite))
 const [x,y,z]=curve[0][2]
 assert.ok(Math.abs(Math.hypot(x-a.point.x,z-a.point.z)-a.w)<.00001)
 assert.equal(y,a.point.y+.19)
}
dump('shorttee')
const join=snap(city.roads,{x:6007,z:-1002},6,null)
assert.equal(join.x,6000)
assert.equal(join.z,-1000)
assert.ok(city.build(city.quote({mode:'straight',type:1,points:[join,{x:6000,z:-1080}]})))
assert.equal(junctions(city.alignment,city.network).joins[0].arms.length,4)
dump('four')
city.load(city.serialize())
assert.equal(junctions(city.alignment,city.network).joins[0].arms.length,4)
city.setRoads([road(1,[-80,0],[80,0])])
const cap=snap(city.roads,{x:6072,z:-999},6,null)
assert.equal(cap.x,6080)
assert.equal(cap.z,-1000)
assert.ok(city.build(city.quote({mode:'straight',type:1,points:[cap,{x:6150,z:-996}]})))
assert.equal(city.alignment.smooth.size,1)
assert.equal(snap(city.roads,{x:6001,z:-996},6,null,false).z,-996)
city.setRoads([road(1,[-80,0],[0,0]),road(1,[0,0],[80,0]),road(2,[0,0],[40,75])])
dump('diagonal')
const grid=city.quote({mode:'blocks',type:0,points:road(0,[0,0],[256,0],[256,256]).path})
assert.ok(city.build({...grid,error:'bad'})===false)
const test=new City(field)
assert.ok(test.build(test.quote({mode:'blocks',type:0,points:road(0,[0,0],[256,0],[256,256]).path})))
assert.equal(test.alignment.smooth.size,4)
assert.equal(test.network.nodes.size,9)
const data=test.serialize()
test.load(data)
assert.equal(test.alignment.smooth.size,4)
console.log('Two-arm bends, orientations, grid, junction and reload passed.')
const joinCases={
 hairpin:[[1,[-90,-27],[-12,-27]],[1,[-12,-27],[11,-27]],[1,[11,-27],[11,-12]],[1,[-12,-27],[-12,19]],[1,[11,-12],[11,16]]],
 slant:[[1,[-80,0],[0,0]],[1,[0,0],[80,0]],[1,[0,0],[65,21]]],
 tiny:[[1,[-25,0],[0,0]],[1,[0,0],[-19,12]]],
 fork:[[1,[0,0],[0,75]],[1,[0,0],[-19,-60]],[1,[0,0],[19,-60]]],
 narrow:[[1,[-50,0],[0,0]],[1,[0,0],[16,0]],[1,[16,0],[70,0]],[1,[0,0],[0,60]],[1,[16,0],[16,60]]],
 mixed:[[1,[-60,0],[0,0]],[2,[0,0],[70,0]],[0,[0,0],[15,40]]]
}
for(const [key,list] of Object.entries(joinCases)){
 city.setRoads(list.map(p=>road(...p)))
 if(key==='hairpin'){
  const args={mode:'straight',type:1,points:road(1,[-12,19],[11,-12]).path}
  const q=city.quote(args)
  assert.equal(Math.round(q.len),39)
  assert.ok(!q.error,q.error)
  assert.ok(city.build(q))
  dump('sketch',preview(q,field,[],.09,'straight'))
  const saved=city.serialize()
  assert.ok(city.undo())
  const reverse=city.quote({...args,points:args.points.slice().reverse()})
  assert.equal(reverse.cost,q.cost)
  assert.ok(city.build(reverse))
  assert.equal(city.roads.length,6)
  city.load(saved)
  assert.equal(city.roads.length,6)
  assert.equal(city.network.nodes.size,6)
 }
 dump(key)
}
