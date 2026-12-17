import {readFileSync} from 'node:fs'
import assert from 'node:assert/strict'
import {City,validate} from '../city.js'
import {Mobility} from '../mobility.js'
import {junctionKits} from '../interchange.js'
import {Field} from '../field.js'
import {laneMap,lightState,turnAt,connector,walkPhase,place} from '../lanes.js'
import {renderNetwork,dispose} from '../road-render.js'
import {truckBan,report} from '../traffic-rules.js'
import {streetLife} from '../street-life.js'
import {Group} from 'three'
const real=new Field(readFileSync('public/danang.bin').buffer)
const flat={sample:()=>.005,load(){},serialize:()=>'{}'}
const p=(x,z)=>({x,z})
const road=(x,z,u,v,type=3)=>({type,path:[p(x,z),p(u,v)]})
let turns=0,kits=0
for(const [kit,{min}] of Object.entries(junctionKits)){
 for(const [field,type,ramp] of [[flat,4,12],[flat,11,13],[real,10,12]]){
  const c=new City(field)
  const x=field===real?kit==='directional'?4550:min>2000?6000:6030:0
  const z=field===real?kit==='directional'?650:min>2000?2500:-1000:0
  const w=min/2+40
  const q=c.quote({type,mode:'interchange',kit,ramp,points:[p(x-w,z),p(x+w,z+(type===11?321:0))]})
  assert(c.build(q),kit+' '+q.error)
  const m=laneMap(c),ends=m.nodes.filter(n=>n.links.length===1)
  assert.equal(ends.length,['trumpet','directional'].includes(kit)?3:4,kit)
  assert(m.nodes.some(n=>n.rule==='merge'))
  for(const n of m.nodes)if(n.freeway)assert.equal(n.rule,'merge')
  for(const i of ends)for(const j of ends)if(i!==j){
   const origin={edge:i.links[0],d:32,direction:m.links[i.links[0]].a===i?1:-1}
   const dest={edge:j.links[0],d:32,direction:m.links[j.links[0]].a===j?-1:1}
   const path=m.route(origin,dest)
   assert(path,kit+' '+i.id+' to '+j.id)
   for(let k=1;k<path.length;k++){
    const a=path[k-1].a,b=path[k].a
    assert(m.allowed(a,b))
    assert(Number.isFinite(connector(a,0,b,0).length))
    if(a.to.freeway)assert(Math.cos(a.endYaw-b.startYaw)>.24)
   }
   turns++
  }
  const view=renderNetwork(c.samples,c.network,c.lots,field,c.alignment)
  for(const m of view.root.children)assert(m.geometry.attributes.position.array.every(Number.isFinite))
  dispose(view.root)
  const count=c.roads.length
  assert(c.undo());assert.equal(c.roads.length,0);assert(c.undo(true));assert.equal(c.roads.length,count)
  c.load(c.serialize())
  kits++
 }
}
console.log(kits,'junction builds and',turns,'directed routes on flat, rotated and real terrain passed')
const c=new City(flat)
c.setRoads([road(0,0,200,0),road(200,0,400,0),road(400,0,600,0),road(200,0,200,200),road(200,200,400,200),road(400,200,400,0),road(200,0,200,-200)])
c.calendar=8/24
const orig={edge:0,d:36,direction:1},dest={edge:2,d:75,direction:1}
const m=new Mobility(c),map=m.map
const ids=(truck=false)=>map.route(orig,dest,false,false,truck)?.map(p=>p.a.link.id)
const direct=[0,1,2],detour=[0,3,4,5,2]
assert.deepEqual(ids(),direct)
const node=map.links[0].b
const [A,B]=node.axes.get(0)?[3,0]:[0,3]
const timing={cycle:48,split:19,offset:0,red:2,amber:[3,4]}
const policy=(i,options,t)=>{assert(c.trafficPlan(i,options,node.id,t));m.sync()}
policy(0,{end:[1,4,4],limit:40},timing)
assert.deepEqual(ids(),detour)
assert.equal(m.laneFor(map.route(orig,dest),0,16),2)
assert.equal(lightState(node,A,13),'green');assert.equal(lightState(node,A,14),'amber')
assert.equal(lightState(node,A,17),'red');assert.equal(lightState(node,B,19),'green')
assert(walkPhase(node,A,20))
for(let i=0;i<96;i+=.1)assert(!(lightState(node,A,i)==='green'&&lightState(node,B,i)==='green'))
assert.equal(map.links[0].speedLimit,40)
assert(!c.trafficPlan(0,{end:[0]},node.id,timing))
assert(!c.trafficPlan(0,{},node.id,{...timing,split:1}))
const old=c.serialize()
assert(c.undo());m.sync();assert.deepEqual(ids(),direct)
assert(c.undo(true));m.sync();assert.deepEqual(ids(),detour)
const copy=new City(flat);copy.load(JSON.parse(JSON.stringify(old)))
assert.deepEqual(copy.timings,c.timings)
assert.deepEqual(copy.roads,c.roads)
const split=copy.quote({mode:'split',type:3,points:[p(90,0)]})
assert(copy.build(split),split.error);assert(!copy.roads[0].traffic.end);assert(copy.roads[1].traffic.end)
policy(0,{},null)
policy(1,{local:true,hours:[7,10],noParking:true})
assert.deepEqual(ids(true),detour);assert.deepEqual(ids(),direct)
assert(!m.parks.some(b=>b.edge===1))
c.calendar=11/24;m.sync();assert.deepEqual(ids(true),direct)
assert(truckBan({local:true,hours:[22,6]},1))
assert(!truckBan({local:true,hours:[22,6]},6))
const path=map.route(orig,dest)
const v={id:123,state:'drive',speed:8,wait:0,path,leg:path[0],next:path[1],index:0,dest,width:1.85,length:4.7,model:19,u:45,lane:1,history:[],pos:place(path[0].a,45,1)}
const pose={...v.pos}
m.cars.push(v)
policy(1,{closed:true});assert.deepEqual(ids(),detour)
assert.deepEqual(v.path.map(p=>p.a.link.id),detour);assert.deepEqual(v.pos,pose)
policy(3,{closed:true});assert.equal(ids(),undefined);assert(v.held)
policy(3,{});assert(!v.held)
m.cars.pop()
c.regulate(null,node.id,'turn');m.sync()
const [i,j]=m.map.links[0].arcs
assert(m.map.allowed(i,j))
policy(0,{noUEnd:true});assert(!m.map.allowed(i,j))
console.log('Lane rules, protected timing intervals, timed freight detours, parking, live rerouting, closure and U-turns passed')
const motorway=new City(flat)
motorway.setRoads([road(0,0,820,0,9)])
motorway.rate=0
const sim=new Mobility(motorway)
assert(motorway.trafficPlan(0,{rest:true,toll:true}))
sim.sync()
const root=new Group()
streetLife(root)(sim,{x:.4,z:0,dist:.35},1,false,null,2)
root.traverse(o=>{if(o.isInstancedMesh)assert(o.instanceMatrix.array.every(Number.isFinite))})
sim.seq=2
const car=sim.create(sim.portals[0],[{id:sim.portals[1].id,task:'exit'}],43,null,'regional',{merchant:'haul',units:9})
let waited=0,paid=false,paused
for(let i=0;i<1600&&car.state!=='done';i++){
 const pos={...car.pos}
 sim.time+=.1;sim.step(.1)
 if(car.state==='drive')assert(Math.hypot(car.pos.x-pos.x,car.pos.z-pos.z)<4)
 if(car.restUntil>0&&car.speed===0){
  waited++
  if(paused)assert.deepEqual(car.pos,paused)
  paused={...car.pos}
 }
 if(sim.map.links[0].collected)paid=true
}
assert.equal(car.state,'done');assert(paid);assert(waited>=65)
assert.equal(sim.map.links[0].collected,.06)
console.log('Toll, rest, guard against lateral drift while stopped, and return to motorway passed',waited)
for(const [kit,{min}] of Object.entries(junctionKits)){
 const c=new City({sample:()=>.005,load(){},serialize:()=>'{}'})
 c.rate=0
 c.build(c.quote({mode:'interchange',kit,type:4,points:[{x:0,z:0},{x:min,z:0}]}))
 const m=new Mobility(c),ends=m.map.nodes.filter(n=>n.links.length===1)
 const gates=ends.map((n,j)=>{
  const l=m.map.links[n.links[0]]
  const g={edge:l.id,id:'x'+j,d:l.a===n?10:l.len-10,external:true,side:l.a===n?1:-1}
  m.places.set(g.id,g)
  return g
 })
 let done=0,dx=0,dyaw=0,side=0
 for(const o of gates)for(const d of gates)if(o!==d){
  const v=m.create(o,[{id:d.id,task:'exit'}],done%2?43:19,null,'regional',{merchant:'transit',units:5})
  for(let j=0;j<5000&&v.state!=='done';j++){
   const p={...v.pos}
   m.time+=.1;m.step(.1)
   const shift=Math.hypot(v.pos.x-p.x,v.pos.z-p.z)
   const lat=Math.abs((v.pos.x-p.x)*Math.cos(p.yaw)-(v.pos.z-p.z)*Math.sin(p.yaw))
   if(v.state==='drive')dx=Math.max(dx,shift)
   if(v.state==='drive')side=Math.max(side,lat)
   if(v.state==='drive')dyaw=Math.max(dyaw,Math.acos(Math.cos(p.yaw-v.pos.yaw)))
  }
  assert.equal(v.state,'done',kit+' '+o.id+' to '+d.id)
  done++
 }
 assert(dx<3.5&&dyaw<.5&&side<.26,kit+' step '+dx+' yaw '+dyaw+' lateral '+side)
 console.log(kit,done,'completed, max lateral displacement per 100 ms',side.toFixed(2))
}

// Mixed traffic, including simultaneous entries from each regional gate.
for(const [kit,{min}] of Object.entries(junctionKits)){
 const c=new City({sample:()=>.005,load(){},serialize:()=>'{}'})
 c.rate=0
 c.build(c.quote({mode:'interchange',kit,type:4,points:[{x:0,z:0},{x:min,z:0}]}))
 const m=new Mobility(c)
 c.rate=1
 let frozen=0,lat=0,fast=0,away=0
 for(let i=0;i<1500;i++){
  const old=m.cars.map(v=>[v,v.pos,v.state])
  c.tick(.1);m.advance(.1)
  for(const [v,p,state] of old){
   if(state==='drive'&&v.state==='drive'){
    const d=Math.hypot(v.pos.x-p.x,v.pos.z-p.z)
    if(d>4)fast++
    const side=Math.abs((v.pos.x-p.x)*Math.cos(p.yaw)-(v.pos.z-p.z)*Math.sin(p.yaw))
    if(side>.55)away++
    lat=Math.max(side,lat)
   }
  }
  frozen=Math.max(frozen,m.cars.filter(v=>v.wait>60).length)
 }
 assert(m.totals.regional>0,kit+' no completed trips')
 assert.equal(frozen+fast+away,0,kit+' queue lock or discontinuous vehicle movement')
 console.log(kit,'complete',m.totals.regional,'on road',m.cars.length,'waiting',frozen,'jumps',fast,away,'lat',lat)
}

// A crash appears after departure. Both the next dispatch and a driver
// already on the approach should take the safe detour.
{
 const city=new City(flat)
 city.setRoads([road(0,0,250,0,2),road(250,0,450,0,2),road(450,0,650,0,2),
  road(250,0,250,120,2),road(250,120,450,120,2),road(450,120,450,0,2)])
 city.rate=0
 const m=new Mobility(city)
 const origin={edge:0,id:'g0/0',d:16,external:true,side:1,direction:1}
 const dest={edge:2,id:'g65000/0',d:140,side:1,external:true,direction:1}
 m.places.set(origin.id,origin);m.places.set(dest.id,dest)
 const v=m.create(origin,[{id:dest.id,task:'exit'}],18,null,'regional',{merchant:'transit',units:3})
 const route=()=>v.path.map(p=>p.a.link.id)
 assert.deepEqual(route(),direct)
 m.map.links[1].collision=true;m.map.refresh()
 assert.deepEqual(m.map.route(origin,dest).map(p=>p.a.link.id),detour)
 let indicator=false
 for(let i=0;i<1800&&v.state!=='done';i++){
  m.time+=.1;m.step(.1)
  if(v.turn)indicator=true
  if(i===2)assert.deepEqual(route(),detour)
 }
 assert(indicator)
 assert.equal(v.state,'done')
 console.log('Incident rerouting and indicators, trip completed')
}
