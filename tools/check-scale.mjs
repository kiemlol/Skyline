import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {City} from '../city.js'
import {Mobility} from '../mobility.js'
import {Field} from '../field.js'
import {seedTown} from '../zoning.js'

const c=new City(new Field(readFileSync('public/danang.bin').buffer))
c.load(JSON.parse(readFileSync('Song-Han.json')));seedTown(c)
c.rate=0
const m=new Mobility(c)
const floors=m.homes.map(h=>[h.id,m.households.get(h.id)])
for(const target of [20000,50000,100000]){
 // Distribute additional households over the existing buildings, keeping the road network fixed.
 const extra=target-floors.reduce((s,[,n])=>s+n,0)
 assert(extra>=0)
 floors.forEach(([id,n],i)=>m.households.set(id,n+Math.floor(extra/floors.length)+Number(i<extra%floors.length)))
 m.lastPeriod=-Infinity
 const start=performance.now()
 m.sync()
 assert.equal(m.pop,target)
 assert.equal(m.residents.length,Math.min(40000,target))
 assert.equal(m.profiles.size,m.residents.length)
 const ready=performance.now()
 c.rate=1
 for(let i=0;i<50;i++)m.advance(.1)
 c.rate=0
 assert(m.cars.length&&m.cars.length<=m.maxCars)
 assert(m.cars.every(v=>Number.isFinite(v.pos.x+v.pos.z+v.speed)))
 console.log({pop:m.pop,named:m.residents.length,cars:m.cars.length,walkers:m.walkers.length,
  syncMs:Math.round(ready-start),fiveSecondsMs:Math.round(performance.now()-ready)})
}
