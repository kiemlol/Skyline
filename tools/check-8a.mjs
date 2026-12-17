import assert from 'node:assert/strict'
import {City} from '../city.js'
import {types,plan,snap} from '../roads.js'
import {laneMap,connector} from '../lanes.js'
import {renderNetwork,dispose} from '../road-render.js'
import {Mobility} from '../mobility.js'
const field={sample:()=>.005,load(){},serialize:()=>'{}'}
const p=(x,z,h=0)=>({x,z,h})
function build(city,points,options={}){
 const q=city.quote({type:1,mode:'straight',points,...options})
 assert.ok(city.build(q),q.error)
 return q
}
function mesh(city){
 const kit=renderNetwork(city.samples,city.network,city.lots,city.field,city.alignment)
 for(const m of kit.root.children)assert(m.geometry.attributes.position.array.every(Number.isFinite))
 const result=kit.underground.geometry.attributes.position.count
 dispose(kit.root)
 return result
}
const saved=c=>{
 const data=JSON.parse(JSON.stringify(c.serialize()))
 const copy=new City(c.field)
 copy.load(data)
 assert.deepEqual(copy.serialize().roads,data.roads)
 assert.deepEqual(copy.controls,data.controls)
 return copy
}
const city=new City(field)
for(const [type,k] of types.entries()){
 const z=type*100
 build(city,[p(-100,z),p(100,z)],{type,style:{walk:false,median:true,lights:false,trees:false}})
}
mesh(saved(city))
const map=laneMap(city)
for(const [type,k] of types.entries())assert.equal(map.links[type].arcs.length,k.active?0:k.one?1:2)
const sim=new Mobility(city)
sim.sync()
const routeCity=new City(field)
for(let i=0;i<3;i++)build(routeCity,[p(i*100,0),p(i*100+100,0)],{type:i===1?14:1})
const transit=laneMap(routeCity)
assert.equal(transit.route({edge:0,d:30},{edge:2,d:60}),null)
assert.equal(transit.route({edge:0,d:30},{edge:2,d:60},false,true).length,3)
const c=new City(field),cross=[p(0,-220),p(0,220)]
build(c,[p(-200,0),p(200,0)])
for(const peak of [4,5,-5])assert.match(c.quote({mode:'straight',type:1,points:cross,peak}).error,/6 m/)
assert.match(c.quote({mode:'straight',type:1,points:cross,peak:9,structure:'fill'}).error,/đắp/)
assert(build(c,cross,{peak:10,structure:'deck'}).bridge>200)
assert(build(c,cross,{peak:-10,structure:'tunnel',points:[p(0,-400),p(0,400)]}).tunnel>300)
assert.equal(c.network.nodes.size,6)
assert.equal(laneMap(c).route({edge:0,d:40},{edge:1,d:10}),null)
assert(mesh(saved(c))>0)
assert(c.undo());assert(c.undo(true))
assert.match(plan([],field,{mode:'straight',type:1,points:[p(0,0),p(20,0)],peak:10}).error,/dốc dẫn/)
const ramp=new City(field)
build(ramp,[p(0,0),p(120,0,10)])
const anchor=snap(ramp.roads,p(121,2,10),6,null,true,field)
assert.equal(anchor.h,10);assert(anchor.joining)
build(ramp,[anchor,p(260,0,10)])
build(ramp,[p(260,0,10),p(390,0)])
build(ramp,[p(120,0),p(260,0)])
assert.equal(ramp.network.nodes.size,6)
build(ramp,[p(0,100),p(350,100)],{structure:'fill',peak:4})
mesh(saved(ramp))
const wet=new City({...field,sample:x=>Math.abs(x)<.06?-.003:.005})
assert(build(wet,[p(-320,0),p(320,0)],{peak:-16,structure:'tunnel'}).tunnel>200)
assert(mesh(wet)>0)
const mountain=new City({...field,sample:x=>.005+.06*Math.max(0,1-Math.abs(x)*5)})
assert(build(mountain,[p(-320,0),p(320,0)],{peak:-8,structure:'tunnel'}).tunnel>200)
mesh(mountain)
const edit=new City(field)
build(edit,[p(-200,0),p(200,0)],{mode:'parallel',spacing:-65})
assert.equal(edit.roads.length,2)
build(edit,[p(0,0)],{mode:'split'})
assert.equal(edit.roads.length,3)
build(edit,[p(0,0)],{mode:'merge'})
assert.equal(edit.roads.length,2)
build(edit,[p(-200,0),p(-160,30)],{mode:'move'})
build(edit,[p(-200,100),p(-80,160),p(60,90),p(150,155)],{mode:'cubic'})
build(edit,[p(-200,300),p(-90,324),p(80,310),p(150,335)],{mode:'stroke'})
mesh(saved(edit))
for(const count of [3,4,5,6]){
 const hub=new City(field)
 for(let i=0;i<count;i++){
  const t=i*Math.PI*2/count
  build(hub,[p(0,0),p(200*Math.cos(t),200*Math.sin(t))],{type:3})
 }
 for(const rule of ['yield','circle','slip','signal']){
  assert(hub.regulate(null,'0/0',rule))
  const m=laneMap(hub),node=m.nodes.find(n=>n.id==='0/0')
  assert.equal(node.rule,rule==='slip'?'signal':rule)
  if(rule==='circle')assert.equal(node.rings,2)
  const a=m.arcs.find(a=>a.to===node)
  for(const b of m.arcs.filter(b=>b.from===node&&a.link!==b.link))assert(connector(a,1,b,1).length>1)
  mesh(hub)
 }
 build(hub,[p(0,0),p(8,10)],{mode:'move'})
 assert.equal(saved(hub).controls['800/1000'],'signal')
 hub.undo();assert.equal(hub.controls['0/0'],'signal')
}
console.log('24 profiles, bus routing, elevated crossings, ramps, fills, tunnels, drawing, editing and 3–6 arm junctions passed')
// An automatic bridge over the river has a 7 m deck, not the -3 m river bed.
const river=new City({...field,sample:(x,z)=>Math.hypot(x,z)<.06?-.003:.005})
build(river,[p(-320,0),p(320,0)])
const span={mode:'straight',type:1,points:[p(0,-320),p(0,320)],structure:'deck'}
assert.match(river.quote({...span,peak:5}).error,/6 m/)
build(river,span.points,{...span,peak:12})
assert.equal(river.network.nodes.size,4)
mesh(saved(river))
console.log('Clearance above automatic river bridges passed')
