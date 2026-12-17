import {City,validate} from '../city.js'
import {Mobility} from '../mobility.js'
import assert from 'node:assert/strict'
const c=new City({sample:()=>.006,load(){},serialize:()=>'{}'})
c.setRoads([0,100,200].map(x=>({type:1,path:[{x,z:0},{x:x+100,z:0}]})))
c.district.sites=[[1,18],[7,45],[4,122],[6,72],[4,266],[6,26]].map(([zone,x],i)=>({
 seed:i+1,stage:5,level:1,start:-1,front:{edge:Math.floor(x/100),side:1,id:i},zone,w:2,d:2,x,z:14
}))
c.rate=0
let m=new Mobility(c)
m.dispatch=()=>{}
c.rate=1
function until(fn,v){
 for(let i=0;i<5000;i++){
  if(fn())return
  assert(m.tracks.has(v.id))
  c.calendar+=.1/720;m.advance(.1)
 }
 assert.fail([v.state,v.task,v.stage,v.pos.x,v.pos.z].join(' '))
}
const restore=v=>{
 c.mobility=JSON.parse(JSON.stringify(m.save()))
 validate({...c.serialize(),district:undefined})
 m=new Mobility(c);m.dispatch=()=>{}
 const restored=m.tracks.get(v.id)
 assert(restored)
 assert.deepEqual(restored.pos,v.pos)
 assert.equal(restored.stage,v.stage)
 return restored
}
const p=m.residents[0]
p.work=m.addresses.get(2);c.district.revision++;m.sync()
m.addresses.get(3).firm.good=1 // The shopper buys food for the household.
const pay=Math.round(p.income*1000/26)
const cash=p.cash,food=p.food,stock=m.stock.get(3)
let w=m.create(p.home,[{id:2,task:'work',walk:true},{id:3,task:'shop',walk:true},{id:1,task:'home',walk:true}],2,p,'person',{shiftEnd:c.calendar+20/720})
until(()=>w.state==='service',w)
assert.equal(m.staff.get(2),1)
assert.equal(p.cash,cash)
until(()=>w.task==='shop'&&w.distance>40,w)
assert.equal(p.cash,cash+pay)
assert.equal(m.staff.get(2),0)
assert.equal(m.stock.get(3),stock)
w=restore(w)
until(()=>w.task==='home',w)
assert.equal(m.stock.get(3),stock-1)
assert.equal(w.person.cash,cash+pay-35)
assert.equal(w.person.food,food)
until(()=>w.state==='done',w)
assert.equal(w.person.food,food+1)
assert.equal(w.person.trip,null)
assert.equal(m.totals.home,1)
assert.equal(m.totals.shifts,1)
assert.equal(m.totals.sold,1)
console.log('Worker crossed links, finished a shift, earned pay, bought stock, brought it home')
const prior=[4,3,5].map(id=>m.stock.get(id))
let v=m.create(m.addresses.get(6),[{id:4,task:'load'},{id:3,task:'drop'},{id:5,task:'drop'},{id:6,task:'return'}],42,null,'freight',{units:8,merchant:'delivery',order:1})
until(()=>v.state==='service',v)
assert.equal(m.stock.get(4),prior[0])
assert.equal(v.cargo,0)
until(()=>v.stage===1&&v.state==='drive',v)
assert.equal(v.cargo,8)
assert.equal(m.stock.get(4),prior[0]-8)
v=restore(v)
assert.equal(v.cargo,8)
assert(c.regulate(1,null,-1));m.sync()
assert.equal(v.state,'blocked')
const x=v.pos.x
for(let i=0;i<65;i++)m.advance(.1)
assert.equal(v.pos.x,x)
assert.equal(v.cargo,8)
assert.equal(m.stock.get(3),prior[1])
v=restore(v)
c.undo();m.sync()
until(()=>v.state==='service',v)
assert.equal(m.stock.get(3),prior[1])
until(()=>v.stage===2,v)
assert.equal(v.cargo,4)
assert.equal(m.stock.get(3),prior[1]+4)
assert.equal(m.stock.get(5),prior[2])
until(()=>v.state==='service',v)
v=restore(v)
until(()=>v.stage===3,v)
assert.equal(v.cargo,0)
assert.equal(m.stock.get(5),prior[2]+4)
assert.equal(m.stock.get(4),prior[0]-8)
until(()=>v.state==='done',v)
assert.equal(m.totals.orders,1)
assert.equal(m.totals.delivered,8)
assert.equal(v.dest.id,6)
console.log('Freight load, save/load, road closure, detour retry, two deliveries and depot return passed')
const damaged=structuredClone(c.mobility)
damaged.journeys[0].stage=999
assert.throws(()=>validate({...c.serialize(),district:undefined,mobility:damaged}),/Bản lưu/)
