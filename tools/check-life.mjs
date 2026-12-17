import assert from 'node:assert/strict'
import {City,validate} from '../city.js'
import {Mobility} from '../mobility.js'
import {addRoute,buildAccess,parkingFor,transitPlan,sendBuses} from '../access.js'
import {newServices} from '../civic-data.js'
import {civicStep,incident,serve} from '../civic.js'
import {utilities} from '../utilities.js'
import {signals} from '../driving.js'

const c=new City({sample:()=>.008,load(){},serialize:()=>'{}'})
c.rate=0
c.setRoads([0,250,500].map(x=>({type:1,path:[{x,z:0},{x:x+250,z:0}]})))
c.district.sites=[[34,0],[690,2]].map(([x,edge],i)=>({
 seed:i+1,stage:5,level:1,start:-1,front:{edge,side:1,id:i,x,z:12},zone:i?7:1,w:3,d:3,x,z:12,y:8
}))
const m=new Mobility(c)
for(const [kind,x] of [['lot',150],['garage',202],['basement',520],['terminal',43],['stop',320],['stop',689]]){
 assert.equal(buildAccess(m,{x,z:6},kind),null,kind)
}
assert(buildAccess(m,{x:43,z:6},'stop'))
const ids=m.stops.filter(a=>a.kind).map(a=>a.id)
assert.equal(ids.length,3)
assert(addRoute(m,[ids[0],ids[0]]))
assert.equal(addRoute(m,ids.slice(0,2)),null)
assert.equal(addRoute(m,ids.slice(1)),null)
const home=m.homes[0],work=m.businesses[0],p=m.residents[0]
const plan=transitPlan(m,home,work,'work',p)
assert.deepEqual(plan.map(s=>s.task),['board','ride','ride','work','board','ride','ride','home'])
const bay=parkingFor(m,home,work)
assert(bay)
m.occupied.set(bay.id,bay.capacity)
assert.notEqual(parkingFor(m,home,work)?.id,bay.id)
const drive=m.create(home,[{task:'park',id:bay.id},{task:'work',id:work.id,walk:true},{task:'pickup',id:bay.id,walk:true},{task:'home',id:home.id}],16,m.residents[2],'person',{bay:bay.id,shiftEnd:c.calendar})
m.dispatch=()=>{}
c.rate=1
const seen=new Set()
for(let i=0;i<3000&&drive.state!=='done';i++){
 m.advance(.1)
 if(drive.state==='walk')assert(drive.parked)
 seen.add(drive.task)
}
assert.equal(drive.state,'done')
assert.deepEqual([...seen],['park','work','pickup','home'])
assert(!drive.parked&&!drive.bay)
const a=m.places.get(ids[0])
m.urban.seats=1
const wait=[p,m.residents[1]].map(p=>m.create(a,plan.slice(1),0,p,'person',{shiftEnd:c.calendar}))
sendBuses(m)
assert.equal(wait[0].state,'riding')
assert.equal(wait[1].state,'waiting')
assert.equal(m.urban.revenue,7)
assert.equal(m.urban.denied,1)
const two=[...m.tracks.values()].filter(v=>v.kind==='bus')
const arrive=(bus,i)=>{bus.stage=i;bus.dest=m.places.get(bus.plan[i].id);m.busStop(bus)}
arrive(two[0],1);assert.equal(wait[0].state,'waiting')
arrive(two[1],0);assert.equal(wait[0].boarded,two[1].id)
assert.equal(m.urban.transfers,1)
c.mobility=m.save()
validate({...c.serialize(),district:undefined})
c.rate=0
const clone=new Mobility(c)
assert.deepEqual(clone.urban,m.urban)
assert.equal(clone.tracks.get(wait[0].id).boarded,two[1].id)
assert.equal(clone.families.size,m.families.size)
const cash=p.cash
c.calendar+=1;m.lastPeriod=-Infinity;m.sync()
assert(p.cash<cash)
const left=p.cash;m.lastPeriod=-Infinity;m.sync();assert.equal(left,p.cash)
const n={rule:'signal',delay:0,axes:new Map([[0,0],[1,1]]),links:[0,1]}
const signal={time:0,map:{nodes:[n],links:[{waiting:10},{waiting:0}]}}
signals(signal);assert(n.split>11)
signal.map.links.reverse();signals(signal);assert(n.split>11)
signal.time=24;signals(signal);assert(n.split<11)
c.services=newServices()
const fire=incident(m,'fire',m.businesses[0])
m.time+=190;m.nextCivic=m.time;civicStep(m);utilities(m)
const site=m.businesses[0]
assert.equal(site.site.ruined,2)
serve(m,{dest:site,task:'rescue',call:fire.id,history:[]})
assert(!site.running)
m.time+=190;utilities(m)
assert.equal(site.site.ruined,0)
const car=clone.create(clone.homes[0],[{id:work.id,task:'work'}],17,null,'person',{shiftEnd:c.calendar})
clone.dispatch=()=>{};c.rate=1
for(let i=0;i<100&&car.state!=='drive';i++)clone.advance(.1)
assert.equal(car.state,'drive')
const crash=incident(clone,'police',clone.homes[0])
crash.crash=car.id;car.crash=crash.id
const distance=car.distance
clone.advance(.2);assert.equal(car.distance,distance);assert(car.leg.a.link.collision)
serve(clone,{dest:clone.homes[0],task:'patrol',call:crash.id,history:[]})
clone.advance(.2);assert(car.distance>distance);assert(!car.leg.a.link.collision)
console.log('Parking, retrieval, transit transfer, capacity, fare, household, restore, signal and fire recovery passed')
