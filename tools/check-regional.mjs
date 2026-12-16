import assert from 'node:assert/strict'
import {City} from '../city.js'
import {laneMap} from '../lanes.js'
import {Mobility} from '../mobility.js'
import {intensity,trafficPeriod} from '../regional.js'

const flat={sample:()=>.006,load(){},serialize:()=>'{}'}
const road=(x,z,X,Z,type=1)=>({type,path:[{x,z},{x:X,z:Z}]})
const city=new City(flat)
city.setRoads([road(-100,0,0,0),road(0,0,100,0),road(100,0,100,100),road(100,100,0,100),road(0,100,0,0)])
const map=laneMap(city)
const path=map.route({edge:0,d:50,direction:1},{edge:0,d:22,direction:-1})
assert.equal(path.length,6)
assert(path.slice(1).every((p,i)=>path[i].a.link!==p.a.link))
assert.equal(path.at(-1).a.sign,-1)
assert(intensity(8)>intensity(12)&&intensity(17)>intensity(2))
assert.equal(new Set([2,8,12,17,20].map(trafficPeriod)).size,5)

function run(hour){
 const c=new City(flat)
 c.calendar=hour/24;c.rate=1
 c.setRoads([road(0,0,360,0,4),road(0,300,360,300,4)])
 const m=new Mobility(c),kinds=new Set()
 for(let i=0;i<650;i++){
  c.tick(.1);m.advance(.1)
  for(const v of m.cars){
   assert.equal(v.kind,'regional')
   assert.equal(v.origin.edge,v.dest.edge)
   assert.notEqual(v.origin.id,v.dest.id)
   kinds.add(v.merchant)
  }
 }
 assert(m.totals.passengers>0&&m.totals.throughCargo>0)
 assert.deepEqual(kinds,new Set(['transit','haul','coach']))
 return m.totals.regional
}
assert(run(8)>run(2))
console.log('Legal detour, independent gateways, passenger and freight exits, day/night demand passed')

// Exercise the same Blob source the browser receives, including transferred buffers.
const {resolveObjectURL}=await import('node:buffer')
const {Worker}=await import('node:worker_threads')
let ready
const reported=new Promise(resolve=>{ready=resolve})
globalThis.Worker=class {
 constructor(url){
  const blob=resolveObjectURL(url)
  this.spawn=blob.text().then(code=>{
   const init="const {parentPort}=require('node:worker_threads');const postMessage=(v,t)=>parentPort.postMessage(v,t);"
   const w=new Worker(init+code+";parentPort.on('message',data=>onmessage({data}))",{eval:true})
   w.on('message',data=>{this.onmessage({data});if(data.epoch===2)ready(data)})
   return w
  })
 }
 postMessage(data){const copy=structuredClone(data);this.spawn.then(w=>w.postMessage(copy))}
 terminate(){this.spawn.then(w=>w.terminate())}
}
const background=laneMap(city)
assert(background.background)
const detour=()=>background.route({edge:0,d:50,direction:1},{edge:0,d:22,direction:-1})
assert.equal(detour().length,6)
background.refresh()
let timer
try{
 const result=await Promise.race([reported,new Promise((_,reject)=>{timer=setTimeout(()=>reject(Error('worker timeout')),10000)})])
 assert(result.r.costs instanceof Float64Array)
 assert.deepEqual(detour().map(l=>l.a.id),path.map(l=>l.a.id))
}finally{
 clearTimeout(timer);background.dispose();delete globalThis.Worker
}
console.log('Background routing worker returned the legal detour after refresh')
