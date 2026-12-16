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
// Use only the wet span, not its 2.3 km approach road.
const bridge=m.map.links[0],wet=bridge.pts.filter(p=>p.wet).map(p=>p.x)
const lo=Math.min(...wet),hi=Math.max(...wet)
assert(hi>lo)
const highways=m.map.links.filter(l=>l.type===4)
assert.equal(highways.length,2)
const cars=new Set(),seen=m.map.links.map(()=>new Set()),directions=new Set()
const across=m.residents.filter(p=>p.work&&(
 p.home.point.x<lo&&p.work.point.x>hi||p.work.point.x<lo&&p.home.point.x>hi))
assert(across.length>500)
for(const p of across)assert(m.map.route(p.home,p.work)&&m.map.route(p.work,p.home))
console.log('Cross-river commuters with a return route',across.length)
let occupied=0
console.time('simulation')
for(let i=0;i<=2400;i++){
 if(i){city.tick(.1);m.advance(.1)}
 let count=0
 for(const v of m.cars){
  const {link,sign}=v.leg.a
  seen[link.id].add(v.id)
  if(link===bridge&&v.pos.x>=lo&&v.pos.x<=hi){
   count++;cars.add(v.id);directions.add(sign)
  }
 }
 if(count)occupied++
 if(i%600===0)console.log(i/10,{cars:m.cars.length,moving:m.cars.filter(v=>v.speed>.2).length,
  walking:m.walkers.length,overWater:count,highway:m.cars.filter(v=>v.leg.a.link.type===4).length})
 if(!i)assert(m.cars.length>350&&m.walkers.length>300&&count>0)
}
console.timeEnd('simulation')
console.log({distinctOverWater:cars.size,occupied,samples:2401,highways:highways.map(l=>seen[l.id].size),
 used:seen.filter(s=>s.size).length,roads:seen.length,exits:m.totals.regional})
assert(cars.size>16&&occupied>1600&&directions.size===2)
assert(highways.every(l=>seen[l.id].size>=10))
assert(seen.filter(s=>s.size).length>=seen.length*.95)
assert(m.totals.regional&&m.totals.delivered)
