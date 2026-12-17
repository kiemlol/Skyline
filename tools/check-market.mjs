import assert from 'node:assert/strict'
import {City,validate} from '../city.js'
import {Mobility} from '../mobility.js'
import {newServices} from '../civic-data.js'
import {buildHub,order,produce,tradeTick} from '../logistics.js'
import {revenue,rate,profit,checkMarket,appraise,demand} from '../market.js'
import {historySeries} from '../market-panel.js'
import {tradeView} from '../trade-view.js'
import * as T from 'three'

const c=new City({sample:(_,z)=>Math.abs(z)>.085?-.006:.008,load(){},serialize:()=>'{}'})
c.rate=0
c.setRoads([0,220,440,660].map(x=>({type:1,path:[{x,z:0},{x:x+220,z:0}]})))
c.district.sites=[[34,1],[126,6],[502,4],[539,7]].map(([x,zone],i)=>({
 seed:2+i*6,stage:5,level:1,start:-1,front:{edge:Math.floor(x/220),side:1,id:i,x,z:12},zone,w:3,d:3,x,z:12,y:8
}))
const m=new Mobility(c)
for(const [i,kind] of ['tien','depot','lien','rail','air','park'].entries()){
 const x=[79,290,380,597,721,809][i]
 assert.equal(buildHub(m,{x,z:10},kind),null,kind)
 assert(buildHub(m,{x,z:10},kind))
}
assert.equal(m.docks.length,6)
const [sea,warehouse]=m.docks
const f=m.factories[0],shop=m.shops[0],g=f.firm.good
assert.equal(g,shop.firm.good)
const scene=new T.Group(),draw=tradeView(scene)
m.time=39;tradeTick(m)
assert(sea.hub.stock[g]>=4&&sea.hub.calls===1)
for(let i=0;i<8;i++)draw(m,1.5,i)
scene.updateMatrixWorld()
scene.traverse(o=>assert(o.matrixWorld.elements.every(Number.isFinite)))
assert(scene.getObjectByName('Tàu container'))
m.staff.set(f.id,2);f.firm.raw=0;m.stock.set(f.id,0)
produce(m);assert.equal(m.stock.get(f.id),0)
m.dispatch=()=>{};m.economy=()=>{};c.rate=1
const finish=v=>{
 assert(v)
 for(let i=0;i<7000&&v.state!=='done';i++)m.advance(.1)
 assert.equal(v.state,'done',v.task)
 assert.equal(v.cargo,0)
}
const raw=order(m,sea,f,'raw',g)
assert.equal(f.firm.raw,0)
finish(raw);assert.equal(f.firm.raw,4)
produce(m);produce(m);assert.equal(f.firm.raw,0);assert.equal(m.stock.get(f.id),4)
finish(order(m,f,warehouse,'storage',g))
assert.equal(warehouse.hub.stock[g],4);assert.equal(m.stock.get(f.id),0)
const start=m.stock.get(shop.id)
finish(order(m,warehouse,shop,'delivery',g))
assert.equal(warehouse.hub.stock[g],0);assert.equal(m.stock.get(shop.id),start+4)
assert(f.firm.sales>0&&f.firm.purchases>0&&shop.firm.purchases>0&&shop.firm.haul>0)
m.stock.set(f.id,4)
finish(order(m,f,sea,'export',g))
assert.equal(sea.hub.out,4)
m.time+=100;tradeTick(m);assert.equal(sea.hub.out,0)
assert(m.market.today.imports>0&&m.market.today.exports>0)
assert(m.residents.some(p=>p.work))
assert(f.property.park===false&&appraise(m,shop).park)
demand(m);assert(c.district.pressure.every(n=>n>=4&&n<=99))
c.mobility=m.save()
validate({...c.serialize(),district:undefined})
c.rate=0
const restored=new Mobility(c)
assert.deepEqual(restored.market.hubs,m.market.hubs)
assert.deepEqual(restored.factories[0].firm,f.firm)
const broken=structuredClone(c.mobility.market)
broken.hubs[1].stock[2]=-1
assert.throws(()=>checkMarket(broken,()=>{throw Error('corrupt')}))
c.services=newServices();c.managed=true
const old=c.cash
m.market.rates[1]=3
revenue(m,f,1000)
assert.equal(c.cash,old+rate(m,f)/100)
assert(profit(f.firm)>0)
m.market.incentive=true
assert.equal(rate(m,f),c.services.rates[2])
m.market.aid[0]=10
const doomed=shop.firm;doomed.cash=-1e4
c.calendar+=1;m.sync()
assert.equal(m.shops[0].slots,0);assert(doomed.closed)
assert.equal(m.market.failures,1);assert.equal(m.market.history[0].aid,10)
assert(m.market.history[0].gdp>0)
assert(m.residents.every(p=>p.work?.id!==shop.id))
const sample=[{day:0,gdp:3},{day:4,gdp:5},{day:30,gdp:4},{day:370,gdp:1}]
assert.equal(historySeries(sample,'gdp',1)[0].value,8)
assert.equal(historySeries(sample,'gdp',2)[0].value,12)
console.log('Six hubs, industrial inputs, unloading, two-step distribution, trade balance, land, wages, tax, bankruptcy, save and charts passed')
