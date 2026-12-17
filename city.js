import {validTraffic,validTiming} from './traffic-rules.js'
import {streetOptions} from './road-design.js'
import {checkMarket} from './market.js'
import {checkUrban} from './access.js'
import {newServices,validateServices,reserve,refresh} from './civic-data.js'
import {District,validateDistrict} from './district.js'
import {types,graph,profile,distance,plan} from './roads.js'
import {alignRoads} from './bends.js'
import {layout} from './parcels.js'
const money=50000
export function initial(managed=false,land={version:2,points:[]}){
 return {version:3,managed,cash:money,calendar:6.75/24,elapsed:0,rate:1,roads:[],land}
}
function validateJourneys(m,bad){
 checkUrban(m.urban,bad)
 checkMarket(m.market,bad)
 const int=Number.isSafeInteger,finite=Number.isFinite
 const table=(a,max)=>Array.isArray(a)&&a.length<=max
 if(m.families){
  const f=m.families
  if(![f.day,f.sales,f.weddings,f.changes,f.relocations].every(int)||!table(f.moves,40000)||!table(f.married,40000)||!table(f.children,40000)||
   f.moves.some(r=>!table(r,2)||r.length!==2||!r.every(int))||!f.married.every(int)||
   f.children.some(r=>!table(r,2)||!int(r[0])||!int(r[1]?.family)||!int(r[1]?.day)))bad()
 }
 const address=id=>int(id)||typeof id==='string'&&/^(west|east|l[0-9]+|s[0-9]+|p[-0-9/]+|g[-0-9/]+|b[-0-9/]+_[-0-9/]+)$/.test(id)
 const point=p=>p&&[p.x,p.y,p.z,p.yaw].every(finite)
 if(m.departures!=null&&(!int(m.departures)||m.departures<0))bad()
 if(!finite(m.time)||!int(m.seq)||m.seq<0||!int(m.cursor)||m.cursor<0||
  !table(m.people,40000)||!table(m.journeys,52000)||!table(m.homes,530000))bad()
 for(const r of m.homes)if(!table(r,2)||r.length!==2||!int(r[0])||!int(r[1])||r[1]<0||r[1]>5000)bad()
 for(const r of m.people)if(!table(r,17)||![9,15,17].includes(r.length)||!int(r[0])||r[1]!=null&&!int(r[1])||!r.slice(2).every(finite))bad()
 const tasks={regional:['visit','exit'],civic:['collect','unload','aid','admit','discharge','rescue','patrol','return'],person:['park','pickup','leisure','study','board','ride','work','shop','home'],freight:['load','drop','export','return'],bus:['bus']}
 const states=['drive','walk','leaving','parking','queue','blocked','service','waiting','riding']
 const seen=new Set()
 for(const v of m.journeys){
  if(!v||!int(v.id)||v.id<1||v.id>m.seq||seen.has(v.id)||!int(v.model)||v.model<0||v.model>59||
   !Object.hasOwn(tasks,v.kind)||!states.includes(v.state)||!address(v.origin)||!point(v.pos)||
   !table(v.plan,12)||!int(v.stage)||v.stage<0||v.stage>=v.plan.length||
   v.plan.some(a=>!a||!address(a.id)||!tasks[v.kind].includes(a.task))||
   !table(v.history,8)||v.history.some(a=>!table(a,2)||!finite(a[0])||typeof a[1]!=='string')||
   ![v.distance,v.speed,v.cruise,v.pace,v.cargo,v.purchases].every(finite))bad()
  if(v.groceries!=null&&(!int(v.groceries)||v.groceries<0||v.groceries>v.purchases))bad()
  if(v.good!=null&&(!int(v.good)||v.good<0||v.good>=6)||v.legStart!=null&&!finite(v.legStart))bad()
  if(v.crash!=null&&!int(v.crash)||v.bay!=null&&!address(v.bay)||v.parked&&!point(v.parked)||
     v.line!=null&&!int(v.line)||v.dir!=null&&![1,-1].includes(v.dir))bad()
  if(v.restAt!=null&&!finite(v.restAt)||v.restUntil!=null&&!finite(v.restUntil))bad()
  if(v.special!=null&&!['garbage','fire','ambulance','school','police'].includes(v.special))bad()
  if(v.kind==='civic'&&!v.special)bad()
  if(v.kind==='regional'&&(!int(v.units)||!['coach','haul','visitor','transit'].includes(v.merchant)))bad()
  seen.add(v.id)
  if(v.kind==='person'&&!int(v.person)||v.kind==='bus'&&(v.plan.length<2||v.plan.length>8)||
     v.kind==='freight'&&(!int(v.units)||!int(v.order)||v.cargo>v.units))bad()
  if(v.change&&(![v.change.length,v.change.start,v.change.from].every(finite)||v.change.length<=0))bad()
  if(v.state==='service'&&!finite(v.remaining)||v.state==='walk'&&!finite(v.u))bad()
  if(['leaving','parking'].includes(v.state)){
   const x=v.transfer
   if(x&&(x.a||x.b)&&![x.a?.x,x.a?.z,x.b?.x,x.b?.z].every(finite))bad()
   if(!x||!point(x.from)||!point(x.to)||!finite(x.duration)||x.duration<=0||!finite(x.t))bad()
  }
  if(['drive','leaving'].includes(v.state)){
   if(!table(v.road,4100)||!int(v.index)||!v.road[v.index]||![v.lane,v.targetLane,v.u].every(finite)||
    v.road.some(r=>!table(r,3)||r.length!==3||!int(r[0])||!r.every(finite)))bad()
  }
 }
}
export function validate(data){
 const bad=()=>{throw Error('Bản lưu không hợp lệ')}
 validateServices(data?.services,bad)
 if(data?.version!==3||typeof data.managed!=='boolean'||!Number.isFinite(data.cash)||data.cash<0||
  !Number.isFinite(data.elapsed)||data.elapsed<0||![0,1,2,4].includes(data.rate)||!Array.isArray(data.roads)||data.roads.length>2000)bad()
 if(data.calendar!=null&&(!Number.isFinite(data.calendar)||data.calendar<0))bad()
 validateDistrict(data.district)
 if(data.timings!=null&&(typeof data.timings!=='object'||Array.isArray(data.timings)||Object.keys(data.timings).length>4100||
  Object.entries(data.timings).some(([id,t])=>! /^-?\d+\/-?\d+(\/-?\d+)?$/.test(id)||!validTiming(t))))bad()
 if(data.controls&&(typeof data.controls!=='object'||Object.keys(data.controls).length>4100||
   Object.entries(data.controls).some(([id,v])=>! /^-?\d+\/-?\d+(\/-?\d+)?$/.test(id)||!['circle','yield','signal','slip','turn'].includes(v))))bad()
 if(data.mobility&&(!Array.isArray(data.mobility.stock)||data.mobility.stock.length>530000||
  data.mobility.stock.some(a=>!Array.isArray(a)||a.length!==2||!a.every(Number.isFinite))))bad()
 if(data.mobility?.schema===2){
  validateJourneys(data.mobility,bad)
  if(!data.services&&data.mobility.journeys.some(v=>v.special||v.plan.some(a=>a.task==='study')))bad()
 }
 let budget=0
 for(const r of data.roads){
  if((r.one!==undefined&&![0,1,-1].includes(r.one))||!Number.isInteger(r.type)||!types[r.type]||!Array.isArray(r.path)||r.path.length<2||r.path.length>256)bad()
  if(r.traffic!=null&&!validTraffic(r.traffic))bad()
  if(r.structure&&!['deck','fill','tunnel'].includes(r.structure))bad()
  if(r.style&&(typeof r.style!=='object'||Object.entries(r.style).some(([k,v])=>!streetOptions.includes(k)||typeof v!=='boolean')))bad()
  for(const [i,p] of r.path.entries()){
   if(p.h!=null&&(!Number.isFinite(p.h)||Math.abs(p.h)>4000))bad()
   if(!Number.isFinite(p.x)||!Number.isFinite(p.z)||Math.max(Math.abs(p.x),Math.abs(p.z))>26990)bad()
   if(i)budget+=distance(r.path[i-1],p)
  }
 }
 if(budget>350000)bad()
}
export class City{
 constructor(field){
  this.field=field
  this.rev=0
  this.load(initial(false,JSON.parse(field.serialize())))
 }
 load(data){
  validate(data)
  const before=this.field.serialize()
  try{
   this.field.load(JSON.stringify(data.land))
   const samples=data.roads.map(r=>profile(r,this.field))
   this.managed=data.managed;this.cash=data.cash;this.elapsed=data.elapsed;this.rate=data.rate
   this.history=[];this.future=[]
   this.showcase=false
   this.calendar=data.calendar??data.elapsed
   this.controls={...data.controls}
   this.timings={...data.timings}
   this.planRevision=0
   this.mobility=data.mobility||null
   this.services=data.services?structuredClone(data.services):this.enableServices?newServices():null
   this.epoch=(this.epoch||0)+1
   this.setRoads(data.roads,samples,data.district??null)
  }catch(err){this.field.load(before);throw err}
 }
 setRoads(roads,samples=roads.map(r=>profile(r,this.field)),planning=this.district?.serialize()){
  this.roads=roads;this.samples=samples
  this.length=samples.reduce((s,p)=>s+p.len,0)
  this.upkeep=samples.reduce((s,p)=>s+p.cost*.00015,0)
  this.network=graph(roads)
  this.alignment=alignRoads(samples,this.network)
  const {lots,near}=layout(samples,this.field,this.alignment,this.network)
  this.lots=lots
  this.district=new District(lots,planning,this.elapsed,this.field,!this.rate)
  reserve(this)
  if(this.district.facilities.length)this.district.rebuild(this.elapsed,undefined,!this.rate)
  this.field.nearRoad=roads.length?(x,z,extra=0)=>near(x,z,extra)||this.district.nearby(x,z,extra):null
  this.field.roadRevision=++this.rev
 }
 refreshLand(){
  this.setRoads(this.roads)
  this.future.length=0
 }
 quote(args){
  const result=plan(this.roads,this.field,args)
  if(!result.error&&result.samples.reduce((s,p)=>s+p.len,0)>350000)result.error='Đã đạt giới hạn 350 km đường'
  if(this.managed&&result.cost>this.cash)result.error='Ngân sách không đủ'
  if(!result.error&&args.mode==='upgrade'){
   const road=result.next[this.roads.findIndex((r,i)=>r!==result.next[i])]
   if(road&&!result.samples[result.next.indexOf(road)].custom){
    const others=result.next.filter(r=>r!==road&&!r.structure)
    const otherLayout=layout(others.map(r=>profile(r,this.field)),this.field)
    const sample=result.samples[result.next.indexOf(road)]
    const margin=types[road.type].width/2
    for(const p of sample.pts){
     if(Math.min(p.d,sample.len-p.d)>margin+20&&otherLayout.near(p.x,p.z,margin-.1)){
      result.error='Không đủ khoảng trống để mở rộng';break
     }
    }
   }
  }
  if(!result.error&&this.district.facilities?.length){
   const net=graph(result.next)
   const {lots}=layout(result.samples,this.field,alignRoads(result.samples,net),net)
   const d=new District(lots,null,this.elapsed,this.field,true)
   reserve({district:d,services:this.services})
   if(d.facilities.length<this.district.facilities.length)result.error='Cần di dời công trình dịch vụ trước'
  }
  return result
 }
 build(q){
  if(!q?.next||q.error||(this.managed&&this.cash<q.cost))return false
  const paid=this.managed?q.cost:0
  const beforeControl=this.controls,afterControl={...beforeControl}
  if(q.moved&&beforeControl[q.moved.from]){
   if(q.moved.to)afterControl[q.moved.to]=beforeControl[q.moved.from]
   delete afterControl[q.moved.from]
  }
  const live=graph(q.next).nodes
  for(const id in afterControl)if(!live.has(id))delete afterControl[id]
  const beforeTime=this.timings,afterTime={...beforeTime}
  if(q.moved&&beforeTime[q.moved.from]){
   if(q.moved.to)afterTime[q.moved.to]=beforeTime[q.moved.from]
   delete afterTime[q.moved.from]
  }
  for(const id in afterTime)if(!live.has(id)||live.get(id).links.length<3)delete afterTime[id]
  this.timings=afterTime
  this.controls=afterControl
  this.history.push({before:this.roads,after:q.next,beforeTime,afterTime,beforeControl,afterControl,paid,capital:q.cost,old:this.district.serialize()})
  if(this.history.length>40)this.history.shift()
  this.future.length=0
  this.cash-=paid
  if(this.services)this.services.ledger.capital+=q.cost
  this.setRoads(q.next,q.samples)
  return true
 }
 paint(ids,zone){
  const old=this.district.serialize()
  if(!this.district.paint(ids,zone,this.elapsed,!this.rate))return false
  this.history.push({paint:true,old,paid:0})
  if(this.history.length>40)this.history.shift()
  this.future.length=0
  this.field.roadRevision=++this.rev
  return true
 }
 // Editing policy does not invalidate the geometry or restart journeys.
 trafficPlan(edge,traffic,node,timing){
  const old=this.roads[edge]
  if(!old||!validTraffic(traffic))return false
  const roads=this.roads.slice(),timings={...this.timings}
  const r=roads[edge]={...old}
  if(Object.keys(traffic).length)r.traffic=structuredClone(traffic)
  else delete r.traffic
  if(timing!==undefined){
   if(!this.network.nodes.get(node)?.links.includes(edge))return false
   if(timing===null)delete timings[node]
   else if(validTiming(timing))timings[node]={...timing}
   else return false
  }
  if(JSON.stringify([r.traffic,timings])===JSON.stringify([old.traffic,this.timings]))return false
  this.history.push({policy:true,before:this.roads,after:roads,beforeTime:this.timings,afterTime:timings,paid:0})
  if(this.history.length>40)this.history.shift()
  this.future.length=0
  this.roads=roads;this.timings=timings;this.planRevision++;this.rev++
  return true
 }
 regulate(edge,node,rule){
  if(node){
   if(!this.network.nodes.has(node)||!['circle','yield','signal','slip','turn','auto'].includes(rule))return false
   const next={...this.controls}
   if(rule==='auto')delete next[node];else next[node]=rule
   this.history.push({control:true,before:this.controls,after:next,paid:0})
   this.controls=next
  }else{
   if(!this.roads[edge])return false
   const next=this.roads.slice()
   next[edge]={...next[edge],one:rule||Number(types[next[edge].type].one)}
   this.history.push({direction:true,before:this.roads,after:next,paid:0})
   this.roads=next
  }
  this.future.length=0
  if(this.history.length>40)this.history.shift()
  this.network=graph(this.roads);this.rev++
  return true
 }
 undo(redo=false){
  const a=redo?this.future:this.history,b=redo?this.history:this.future
  const item=a.at(-1)
  if(!item||(redo&&item.paid>this.cash))return false
  if(item.service){
   const s=this.services,id=item.service.id,add=redo!==!!item.demolition
   if(!add&&this.busyService?.(-id))return false
   if(add)s.buildings.push(item.service)
   else s.buildings=s.buildings.filter(f=>f.id!==id)
   this.cash+=item.paid*(redo?-1:1)
   s.ledger.capital+=(item.capital||0)*(redo?1:-1)
   refresh(this);b.push(a.pop());return true
  }
  if(item.beforeTime)this.timings=redo?item.afterTime:item.beforeTime
  if(item.policy){
   this.roads=redo?item.after:item.before
   this.planRevision++;this.rev++;b.push(a.pop());return true
  }
  if(item.control||item.direction){
   this[item.control?'controls':'roads']=redo?item.after:item.before
   this.network=graph(this.roads);this.rev++;b.push(a.pop());return true
  }
  item[redo?'old':'next']=this.district.serialize()
  const state=redo?item.next:item.old
  if(item.beforeControl)this.controls=redo?item.afterControl:item.beforeControl
  if(item.paint){
   this.district.restore(state,this.elapsed,!this.rate)
   this.field.roadRevision=++this.rev
  }else this.setRoads(redo?item.after:item.before,undefined,state)
  this.cash+=item.paid*(redo?-1:1)
  if(this.services&&item.capital)this.services.ledger.capital+=item.capital*(redo?1:-1)
  b.push(a.pop());return true
 }
 tick(dt){
  if(!this.rate)return
  const elapsed=dt*this.rate/120
  this.elapsed+=elapsed
  this.calendar+=dt*this.rate/720
  this.district.step(this.elapsed)
  if(this.managed){
   this.cash=Math.max(0,this.cash-elapsed*this.upkeep/6)
   if(this.cash===0)this.rate=0
  }
 }
 serialize(){
  return {version:3,services:this.services,calendar:this.calendar,timings:this.timings,controls:this.controls,mobility:this.mobility,managed:this.managed,cash:this.cash,elapsed:this.elapsed,rate:this.rate,roads:this.roads,district:this.district.serialize(),land:JSON.parse(this.field.serialize())}
 }
}
const fallbackKey='danang3-workspace'
export async function storage(){
 let db
 try{
  db=await new Promise((resolve,reject)=>{
   const req=indexedDB.open('danang-city-v3',1)
   req.onupgradeneeded=()=>req.result.createObjectStore('saves')
   req.onerror=req.onblocked=()=>reject(Error('IndexedDB'))
   req.onsuccess=()=>resolve(req.result)
  })
 }catch{}
 function transaction(write,data){
  if(!db){
   if(write)localStorage.setItem(fallbackKey,JSON.stringify(data))
   else return JSON.parse(localStorage.getItem(fallbackKey)||'null')
   return
  }
  return new Promise((resolve,reject)=>{
   const t=db.transaction('saves',write?'readwrite':'readonly')
   const store=t.objectStore('saves')
   const req=write?store.put(data,'slots'):store.get('slots')
   t.oncomplete=()=>resolve(req.result)
   t.onabort=t.onerror=()=>reject(t.error)
  })
 }
 return {read:async()=>transaction(false),write:async data=>transaction(true,data)}
}
