import assert from 'node:assert/strict'
import {readFileSync,writeFileSync} from 'node:fs'
import {Field} from '../field.js'
import {City,initial} from '../city.js'
import {plan,snap,types,graph} from '../roads.js'
import {renderNetwork,roadbed,dispose} from '../road-render.js'
const flat={sample:(x,z,slope)=>slope?0:.005,load(){},serialize:()=>JSON.stringify({version:2,points:[]})}
const make=(roads,mode,type,...points)=>plan(roads,flat,{mode,type,points:points.map(([x,z])=>({x,z}))})
const straight=(roads,a,b)=>make(roads,'straight',1,a,b)
const a=straight([],[-200,0],[200,0])
assert.equal(a.cost,2000)
const cross=straight(a.next,[0,-200],[0,200])
assert.equal(cross.next.length,4)
const g=graph(cross.next)
assert.equal(g.nodes.get('0/0').links.length,4)
assert.equal(g.nodes.get('0/0').out.length,4)
assert.equal(graph(straight(a.next,[0,-200],[0,0]).next).nodes.get('0/0').links.length,3)
assert.ok(straight(a.next,[0,0],[300,0]).error)
assert.ok(straight(a.next,[190,0],[190,300]).error)
assert.ok(straight([],[-1,0],[1,0]).error)
assert.equal(snap(a.next,{x:20,z:2},10,null,true).z,0)
assert.equal(snap(a.next,{x:201,z:2},10,null,true).x,200)
assert.ok(Math.abs(snap([],{x:101,z:100},10,{x:0,z:0}).x-100.5)<.01)
const c=make([],'curve',2,[-220,0],[0,300],[220,0])
assert.ok(c.len>440)
assert.equal(straight(c.next,[0,-200],[0,300]).next.length,4)
const block=make([],'blocks',2,[0,0],[256,0],[256,256])
assert.equal(block.next.length,12)
assert.equal(graph(block.next).nodes.size,9)
const upgraded=make(a.next,'upgrade',3,[50,1])
assert.ok(upgraded.cost>0);assert.equal(upgraded.next[0].type,3)
assert.equal(make(cross.next,'delete',1,[80,0]).next.length,3)
assert.equal(types.length,24)
for(const k of types)assert.equal(k.section[0][1]-k.section[0][0],k.width)
assert.match(plan([],{sample:x=>.15+x*.35},{mode:'straight',type:1,points:[{x:0,z:0},{x:100,z:0}]}).error,/Dốc/)
const city=new City(flat)
city.load(initial(true))
assert.ok(city.build(block))
assert.equal(city.cash,50000-block.cost)
assert.ok(city.lots.length>100)
city.tick(120)
assert.equal(city.elapsed,1)
assert.ok(city.cash<50000-block.cost)
city.rate=0
city.tick(120)
assert.equal(city.elapsed,1)
const save=city.serialize()
city.undo();assert.equal(city.roads.length,0)
city.undo(true);assert.equal(city.roads.length,12)
city.load(save)
city.cash=1
assert.match(city.quote({mode:'straight',type:2,points:[{x:800,z:200},{x:800,z:0}]}).error,/Ngân sách/)
assert.throws(()=>city.load({...save,roads:[{type:18,path:[]}]}))
assert.equal(city.roads.length,12)
const field=new Field(readFileSync('public/danang.bin').buffer)
const danang=new City(field)
const across=z=>({mode:'straight',type:2,points:[{x:6500,z},{x:8950,z}]})
const north=danang.quote(across(-775)),south=danang.quote(across(550))
assert.ok(north.bridge>300&&north.bridge<400)
assert.ok(south.bridge>500&&south.cost>north.cost)
assert.ok(danang.build(north))
assert.equal(danang.lots.filter(p=>p.x>7650&&p.x<7830).length,0)
const layer={}
const drawBed=roadbed(layer)
drawBed(danang.alignment.paved,7.5,-.775)
assert.ok(layer.formation.value.image.data.some(v=>v>0))
const report=(type,x,z)=>{
 const kit=renderNetwork(danang.samples,danang.network,danang.lots,field)
 for(const obj of kit.root.children){
  const geo=obj.geometry
  geo.computeBoundingBox()
  assert.ok(Number.isFinite(geo.boundingBox.min.y))
 }
 console.log(type,danang.roads.length,danang.lots.length)
 if(process.env.DUMP){
  drawBed(danang.alignment.paved,x,z)
  writeFileSync('/tmp/'+type+'bed.raw',layer.formation.value.image.data)
  for(const [i,obj] of kit.root.children.entries()){
   const geom=obj.geometry
   const tris=geom.toNonIndexed()
   const pos=tris.attributes.position.array,col=tris.attributes.color.array
   const data=new Float32Array(pos.length*2)
   for(let j=0;j<pos.length;j++){data[6*Math.floor(j/3)+j%3]=pos[j];data[6*Math.floor(j/3)+3+j%3]=col[j]}
   writeFileSync('/tmp/'+type+i+'.raw',new Uint8Array(data.buffer))
  }
 }
 dispose(kit.root)
}
report('bridge',7.5,-.775)
danang.load(initial(false))
const test=danang.quote({mode:'blocks',type:1,points:[{x:6020,z:-1550},{x:6600,z:-1550},{x:6600,z:-1050}]})
assert.ok(danang.build(test),test.error)
report('town',6.31,-1.3)
console.log('Road tests passed')
