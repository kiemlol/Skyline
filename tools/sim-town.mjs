import {City} from '../city.js'
import {Field} from '../field.js'
import {seedTown} from '../zoning.js'
import {Mobility} from '../mobility.js'
import fs from 'node:fs'
const city=new City(new Field(fs.readFileSync('public/danang.bin').buffer))
city.load(JSON.parse(fs.readFileSync('Song-Han.json')));seedTown(city)
const m=new Mobility(city)
console.time('simulation')
const duration=Number(process.env.SECONDS_TO_RUN||120)
for(let n=0;n<duration*10;n++){
 city.tick(.1);m.advance(.1)
 if(n%200===0){
  const local=m.cars.filter(v=>Math.hypot(v.pos.x-6378,v.pos.z+800)<150)
  console.log(n,m.cars.length,m.walkers.length,m.pop,m.jobs,m.slow,m.totals.trips,m.totals.delivered,local.length,m.cars.filter(v=>v.speed>.1).length,Math.round(Math.max(...m.cars.map(v=>v.wait))))
 }
}
console.log(m.totals)
console.timeEnd('simulation')
