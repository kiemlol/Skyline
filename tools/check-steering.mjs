import assert from 'node:assert/strict'
import {City,validate} from '../city.js'
import {Mobility} from '../mobility.js'
import {startChange,steer} from '../steering.js'
import {place} from '../lanes.js'

// An apartment on a six-lane boulevard, a left turn, then curbside parking.
for(const dt of [.05,.2]){
 const c=new City({sample:()=>.008,load(){},serialize:()=>'{}'})
 c.setRoads([{type:3,path:[{x:0,z:0},{x:220,z:0}]},
  {type:1,path:[{x:220,z:0},{x:220,z:-180}]},
  {type:1,path:[{x:220,z:0},{x:350,z:0}]}])
 c.district.sites=[[35,22],[231,-140]].map(([x,z],i)=>({
  seed:i+1,stage:5,level:1,start:-1,front:{edge:i,side:1,id:i},zone:i?7:1,w:2,d:2,x,z
 }))
 c.rate=0
 let m=new Mobility(c);m.dispatch=()=>{}
 const arc=m.map.links[0].arcs[0]
 const stopped={u:27,speed:0,lane:2,targetLane:2,length:4,leg:{a:arc,end:180},pos:place(arc,27,2)}
 startChange(stopped,1,120)
 assert(!stopped.change)
 const home=m.addresses.get(1),work=m.addresses.get(2)
 let v=m.create(home,[{id:work.id,task:'work'},{id:home.id,task:'home'}],18,m.residents[0],'person',{shiftEnd:c.calendar+.01})
 const observed=new Set(),saved=new Set()
 c.rate=1
 for(let i=0;i<240/dt&&v.state!=='service';i++){
  const {pos:p,state,change}=v
  m.advance(dt,true)
  const q=v.pos,x=q.x-p.x,z=q.z-p.z,d=Math.hypot(x,z)
  if(v.change||change||state==='parking'||state==='leaving'){
   if(d>.001){
    const cosine=(x*Math.sin(q.yaw)+z*Math.cos(q.yaw))/d
    assert(cosine>.955,'Body and travel differ on '+state+' by '+Math.acos(cosine))
   }
   if(change&&v.change){
    observed.add('lane')
    const hold=structuredClone(v.pos),lane=v.lane
    steer(v,0)
    assert.deepEqual(v.pos,hold);assert.equal(v.lane,lane)
    assert(x>0,'Changing lane without moving forward')
   }
   if(state==='leaving'&&Math.abs(q.yaw-Math.PI/2)>.06)observed.add('leave')
   if(state==='parking'&&Math.abs(q.yaw-Math.PI)>.06&&Math.abs(q.yaw+Math.PI)>.06)observed.add('park')
   const key=v.change?'change':v.state
   if(!saved.has(key)&&['leaving','parking','change'].includes(key)){
    c.mobility=JSON.parse(JSON.stringify(m.save()))
    validate({...c.serialize(),district:undefined})
    m=new Mobility(c);m.dispatch=()=>{};v=m.tracks.get(v.id)
    assert.deepEqual(v.pos,q);saved.add(key)
   }
  }
 }
 assert.equal(v.state,'service')
 assert.deepEqual(observed,new Set(['leave','lane','park']))
 assert.equal(saved.size,3)
}
console.log('Steering tangents, standstill, curb entry and exit, mid-manoeuvre save/load passed')
// A car may use the shortcut. A fire engine must take the wide side streets.
const c=new City({sample:()=>.008,load(){},serialize:()=>'{}'})
const segment=(x,z,X,Z,type=1)=>({type,path:[{x,z},{x:X,z:Z}]})
c.setRoads([segment(-100,0,0,0),segment(0,0,100,0,0),segment(100,0,200,0),
 segment(0,0,0,120),segment(0,120,100,120),segment(100,120,100,0)])
const m=new Mobility(c),origin={edge:0,d:20},dest={edge:2,d:50}
assert.deepEqual(m.map.route(origin,dest).map(p=>p.a.link.id),[0,1,2])
assert.deepEqual(m.map.route(origin,dest,true).map(p=>p.a.link.id),[0,3,4,5,2])
console.log('Heavy vehicle detour around an alley passed')
// A responder at a blocked exit may reroute, retaining its current pose.
const path=m.map.route(origin,dest)
const v={path,leg:path[0],next:path[1],index:0,dest,width:1.85,length:4.7,model:19,
 u:path[0].end-6,lane:0,history:[],pos:place(path[0].a,path[0].end-6,0)}
const before={...v.pos}
assert(m.divert(v,m.map.arcs.map(()=>[])))
assert.deepEqual(v.pos,before)
assert.deepEqual(v.path.map(p=>p.a.link.id),[0,3,4,5,2])
console.log('Diversion at a stalled exit preserved the current pose')
