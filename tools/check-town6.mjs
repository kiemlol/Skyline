import assert from "node:assert/strict"
import {City} from '../city.js'
import {Field} from '../field.js'
import {seedTown} from '../zoning.js'
import {Mobility} from '../mobility.js'
import fs from 'node:fs'
const city=new City(new Field(fs.readFileSync('public/danang.bin').buffer))
city.load(JSON.parse(fs.readFileSync('Song-Han.json')));seedTown(city)
import {newServices,seedServices} from "../civic-data.js"
city.services=newServices();seedServices(city)
const m=new Mobility(city)
const firstCalls=city.services.events.map(e=>e.id)
assert.equal(firstCalls.length,3)
console.time('simulation')
const duration=Number(process.env.SECONDS_TO_RUN||120)
for(let n=0;n<duration*10;n++){
 city.tick(.1);m.advance(.1)
 if(n===599)assert(!city.services.events.some(e=>firstCalls.includes(e.id)))
 if(n%200===0){
  const local=m.cars.filter(v=>Math.hypot(v.pos.x-6378,v.pos.z+800)<150)
  console.log(n,m.cars.length,m.walkers.length,m.pop,m.jobs,m.slow,m.totals.trips,m.totals.delivered,local.length,m.cars.filter(v=>v.speed>.1).length,Math.round(Math.max(...m.cars.map(v=>v.wait))))
 }
}
console.log(m.totals)
console.timeEnd('simulation')
console.log('services',m.plants.length,m.plants.map(f=>[f.kind,f.available,Math.round(f.capacity)]),city.services.totals)
let {e,w,...stats}=m.utilities
console.log(stats,city.services.events.length)
const openCalls=city.services.events.map(e=>e.id)
const responding=[...m.tracks.values()].filter(v=>openCalls.includes(v.call))
assert.equal(responding.length,new Set(responding.map(v=>v.call)).size)
console.log('Dispatch',openCalls.length,'open',responding.length,'assigned')
city.mobility=m.save()
const data=JSON.parse(JSON.stringify(city.serialize()))
city.load(data);m.sync()
console.log('save restored',m.plants.length,m.tracks.size,data.mobility.journeys.length)
for(const r of responding)assert.equal(m.tracks.get(r.id).call,r.call)
assert.equal(m.plants.length,21)
assert.equal(new Set(m.plants.map(f=>f.kind)).size,19)
for(const kind of ['fire','police'])assert.equal(m.plants.filter(f=>f.kind===kind).length,2)
assert.equal(m.tracks.size,data.mobility.journeys.length)
assert(m.utilities.power>=m.utilities.watts)
if(duration>=330){
 const t=city.services.totals
 assert(t.garbage&&t.treated&&t.fires&&t.arrests&&t.classes)
}
console.log('budget',city.services.ledger)
