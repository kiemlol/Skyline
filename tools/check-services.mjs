import assert from 'node:assert/strict'
import {City,initial,validate} from '../city.js'
import {newServices,keyRoad,parcel,buildService,assets} from '../civic-data.js'
import {Mobility} from '../mobility.js'
import {incident,lessons,civicStep,responseStatus} from '../civic.js'
import {utilities,taxes,accounts,loan} from '../utilities.js'
const field={sample:(x,z,s)=>s?0:(z<-.08?-.004:.005),serialize:()=>'{}',load(){}}
const c=new City(field)
c.enableServices=true;c.load(initial(true))
c.rate=0
c.setRoads([0,250,500].map(x=>({type:1,path:[{x,z:0},{x:x+250,z:0}]})))
const s=c.services,d=c.district
function build(kind,x,z=-18){
 let plot
 const near=c.lots.filter(p=>p.row===1).sort((a,b)=>Math.hypot(a.x-x,a.z-z)-Math.hypot(b.x-x,b.z-z))
 for(const p of near){plot=parcel(d,p);if(plot)break}
 assert(plot)
 const before=c.cash,b=buildService(c,kind,plot)
 assert(b,kind)
 assert.equal(c.cash,before-assets[kind].cost)
 assert(!buildService(c,kind,plot))
 return b
}
const thermal=build('thermal',46),sun=build('solar',85),pump=build('pump',125),filter=build('filter',160),sewer=build('sewage',196)
const tower=build('tower',284),station=build('substation',325)
const fire=build('fire',570),clinic=build('clinic',606),police=build('police',640),waste=build('recycle',676),school=build('primary',716)
const ids=c.lots.filter(p=>p.edge===2&&p.side===1&&p.row<=2&&p.col>3&&p.col<15).map(p=>p.id)
assert(c.paint(ids,1))
assert(c.paint(c.lots.filter(p=>p.edge===2&&p.side===1&&p.row<=2&&p.col>16&&p.col<=21).map(p=>p.id),6))
c.rate=1;for(let n=0;n<130;n++)c.tick(1)
c.rate=0
const m=new Mobility(c)
assert(m.homes.length&&m.factories.length)
assert.equal(m.plants.length,12)
const h=m.homes[0],factory=m.factories[0]
assert(h.power&&h.water)
assert(m.utilities.power>3500)
station.off=true;utilities(m);assert.equal(m.utilities.power,3500)
station.off=false
c.calendar=.5;utilities(m)
assert.equal(m.addresses.get(-sun.id).capacity,9500)
c.calendar=.99;utilities(m);assert.equal(m.addresses.get(-sun.id).capacity,0)
m.staff.set(factory.id,1)
const initialStock=m.stock.get(factory.id)
s.cuts[0].push(keyRoad(m.map.links[1]));utilities(m)
assert(!h.power&&h.water)
m.economy();assert.equal(m.stock.get(factory.id),initialStock)
s.cuts[0]=[];s.cuts[1].push(keyRoad(m.map.links[1]));utilities(m)
assert(h.power&&!h.water)
s.cuts[1]=[];utilities(m,3)
assert(h.power&&h.water&&tower.store>0)
m.economy();assert(m.stock.get(factory.id)>initialStock)
pump.off=true;const reserve=tower.store;utilities(m,3)
assert(tower.store<reserve&&h.water)
tower.off=true;utilities(m);assert(!h.water)
pump.off=false;sewer.off=true;utilities(m,3)
assert(s.pollution.length&&m.utilities.clean===0)
const before=s.pollution[0][1];sewer.off=false;utilities(m,3)
assert(s.pollution[0][1]<before&&m.utilities.clean>0)
const old=c.cash
taxes(m,0,100);assert.equal(c.cash,old+8)
assert(loan(c,5000));assert(!loan(c,30000));accounts(m,720);assert(s.ledger.interest>0)
assert(loan(c,-5000));assert.equal(s.debt,0)
console.log('Placement, electricity, substation, factory outage, pipe valve, tower reserve, sewage flow, tax and debt passed')
c.calendar=.3
const patient=m.residents[0]
incident(m,'ambulance',patient.home,patient)
incident(m,'police',m.homes.at(-1))
const blaze=incident(m,'fire',factory)
fire.off=true;utilities(m);m.nextCall=0;civicStep(m)
assert(![...m.tracks.values()].some(v=>v.special==='fire'))
assert.match(responseStatus(m,blaze),/Bật lại/)
assert(factory.burning&&s.events.includes(blaze)&&!factory.running)
fire.off=false;utilities(m)
m.bins.set(h.id,166)
m.nextCall=0;civicStep(m)
const trips=[...m.tracks.values()]
assert.equal(trips.length,4)
const engine=trips.find(v=>v.call===blaze.id)
assert(engine&&engine.urgent&&engine.task==='rescue')
assert.equal(s.totals.fires,0)
const child=m.residents[1]
child.age=7;child.education=1;child.lessons=2;m.desks=new Map();m.shuttles=new Map();m.dispatchCounts=[0,0]
assert(lessons(m,child)&&child.trip)
m.dispatch=()=>{}
c.rate=1
for(let i=0;i<120;i++)m.advance(.1)
c.mobility=m.save()
const saved=JSON.parse(JSON.stringify(c.serialize()))
const damaged=structuredClone(saved)
damaged.services.budget[1]=-1
assert.throws(()=>validate(damaged))
c.load(saved);m.sync()
assert.equal(m.tracks.size,5)
for(const v of saved.mobility.journeys)assert.equal(m.tracks.get(v.id)?.pos.x,v.pos.x)
let worked=0
for(let i=0;i<4000;i++){
 m.advance(.1)
 const v=m.tracks.get(engine.id)
 if(v?.task==='rescue'&&v.state==='service'){
  assert.equal(c.services.totals.fires,0)
  assert(m.addresses.get(blaze.site).burning)
  assert(Math.hypot(v.pos.x-v.dest.point.x,v.pos.z-v.dest.point.z)<8)
  worked++
 }
 if(!m.tracks.size)break
}
assert(worked>20&&!m.addresses.get(blaze.site).burning)
const t=c.services.totals
console.log('After restore',t,[...m.tracks.values()].map(v=>[v.special,v.task,v.state]))
assert(t.garbage>=166&&t.treated===1&&t.fires===1&&t.arrests===1&&t.classes===1&&t.graduates===1)
assert.equal(m.profiles.get(patient.id).health,95)
assert.equal(c.services.events.length,0)
assert(!m.tracks.size)
console.log('Service routes and treatments complete after reloading in transit')
