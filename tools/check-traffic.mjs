import {readFileSync} from 'node:fs'
import assert from 'node:assert/strict'
import {City,initial,validate} from '../city.js'
import {laneMap,lightState,place,connector,turnAt} from '../lanes.js'
import {Mobility} from '../mobility.js'
import {Field} from '../field.js'
import {seedTown} from '../zoning.js'
import {createFleet,fleetSpecs} from '../fleet.js'
import * as T from 'three'
const flat={sample:()=>.006,load(){},serialize:()=>'{}'}
const c=new City(flat)
const p=(x,z)=>({x,z})
const street=(a,b,type=1)=>({type,path:[p(...a),p(...b)]})
const sample=[street([0,0],[100,0]),street([100,0],[200,0]),street([100,0],[100,100]),street([100,0],[100,-100])]
c.setRoads(sample)
let map=laneMap(c)
const n=map.links[0].b
assert.equal(n.rule,'signal')
for(let i=0;i<240;i++){
 const t=i/10
 assert(!(lightState(n,0,t)==='green'&&lightState(n,2,t)==='green'))
}
const a=map.links[0].arcs[0],b=map.links[2].arcs[0]
assert(place(a,20,0).z>0)
assert(place(map.links[0].arcs[1],20,0).z<0)
assert.equal(turnAt(a,b),1)
assert.equal(turnAt(a,map.links[3].arcs[0]),-1)
assert(map.route({edge:0,d:7},{edge:2,d:50}).length===2)
const incoming={edge:0,d:34,direction:1},opposite={edge:0,d:12,direction:-1}
assert.equal(map.route(incoming,opposite),null)
assert(c.regulate(null,n.id,'turn'))
assert.equal(laneMap(c).route(incoming,opposite).length,2)
assert(c.undo())
assert(c.regulate(null,n.id,'circle'));map=laneMap(c)
const ring=connector(map.links[0].arcs[0],0,map.links[3].arcs[0],0)
assert(ring.pts.every(q=>Math.hypot(q.x-100,q.z)>map.links[0].b.radius))
assert(c.regulate(0,null,1));map=laneMap(c)
assert(!map.route({edge:2,d:16},{edge:0,d:15}))
assert(map.route({edge:0,d:15},{edge:2,d:16}))
assert(c.undo());assert(c.undo())
assert.equal(laneMap(c).links[0].b.rule,'signal')
assert(c.undo(true));assert(c.undo(true))
const json=JSON.parse(JSON.stringify(c.serialize()))
const copy=new City(flat);copy.load(json)
assert.equal(copy.roads[0].one,1)
assert.equal(copy.controls[n.id],'circle')
const split=copy.quote({mode:'straight',type:1,points:[p(48,-58),p(48,61)]})
assert(copy.build(split))
assert.equal(copy.roads.filter(r=>r.one===1).length,2)
assert.throws(()=>validate({...json,controls:{wrong:'bad'}}))
assert.throws(()=>validate({...json,mobility:{stock:[[1,'bad']]}}))
const m=new Mobility(c)
assert(!m.pop&&!m.cars.length)
c.load(initial())
m.sync()
assert.equal(m.map.links.length,0)
const group=new T.Group(),fleet=createFleet(group)
assert.equal(fleetSpecs.length,60)
for(let lod=0;lod<3;lod++){
 fleet(fleetSpecs.map((_,model)=>({id:model,model,x:model*18,y:0,z:0,yaw:.4,turn:-1,brake:true,night:true,distance:23})),lod)
 let count=0
 group.traverseVisible(o=>{
  if(!o.isInstancedMesh)return
  count+=o.count
  for(const key of ['color','normal','motion','position','rig'])assert(o.geometry.attributes[key].array.every(Number.isFinite))
 })
 assert.equal(count,60)
}
fleet.dispose()
console.log('Directions, rerouting, right-hand lanes, lights, roundabout, saves, undo/redo, split and 60 vehicle meshes passed')
const city=new City(new Field(readFileSync('public/danang.bin').buffer))
city.load(JSON.parse(readFileSync('Song-Han.json')));seedTown(city)
const sim=new Mobility(city)
assert(sim.pop>1000&&sim.cars.length>100&&sim.walkers.length>100&&sim.jobs>0)
const total=sim.time
city.rate=0;sim.advance(.1);assert.equal(sim.time,total);city.rate=1
let red=0,waiting=0,joining=0,changes=0
for(let i=0;i<600;i++){
 city.tick(.1);sim.advance(.1)
 const byLane=new Map()
 for(const v of sim.cars){
  assert(Number.isFinite(v.pos.x+v.pos.y+v.pos.z+v.pos.yaw))
  if(v.join){joining++;continue}
  if(v.lane!==v.targetLane)changes++
  const a=v.leg.a
  if(v.wait&&v.speed<.1&&lightState(a.to,a.link.id,sim.time)==='red')red++
  const k=a.id*10+Math.round(v.lane)
  if(!byLane.has(k))byLane.set(k,[])
  byLane.get(k).push(v)
 }
 for(const list of byLane.values()){
  list.sort((a,b)=>a.u-b.u)
  for(let j=1;j<list.length;j++){
   const v=list[j-1],o=list[j]
   if(Math.abs(v.lane-o.lane)<.45)assert(o.u-v.u>(o.length+v.length)*.5-.15,'Longitudinal overlap, '+v.id+' and '+o.id)
  }
 }
 waiting+=sim.walkers.filter(w=>w.waiting).length
}
assert(red&&waiting&&joining&&changes)
assert(sim.totals.delivered&&sim.totals.imports&&sim.totals.exports&&sim.totals.sold&&sim.totals.trips)
city.mobility=sim.save()
const current=JSON.parse(JSON.stringify(city.serialize()))
city.load(current);sim.sync()
assert.deepEqual(sim.totals,current.mobility.totals)
assert.equal(sim.tracks.size,current.mobility.journeys.length)
for(const row of current.mobility.journeys){
 const v=sim.tracks.get(row.id)
 assert(v)
 assert.equal(v.state,row.state)
 assert.equal(v.cargo,row.cargo)
 assert.equal(v.person?.id,row.person)
 assert.equal(v.pos.x,row.pos.x)
}
const removed=city.roads[0]
const q=city.quote({mode:'delete',type:1,points:[removed.path[0]]})
assert(city.build(q));sim.sync()
assert(sim.cars.every(v=>v.path.every(p=>sim.map.arcs[p.a.id]===p.a)))
console.log('Sông Hàn 60 s, queue spacing, red lights, pedestrians, transfers and live road removal passed',sim.totals)
