import {isCargo} from './traffic-rules.js'
import {loadCargo,deliver,cargoName} from './logistics.js'
import {goods,resetMarket,saveMarket,revenue,sale,workPayment} from './market.js'
import {households,newBook} from './households.js'
import {dynamics} from './driving.js'
import {manoeuvre,transferPose} from './steering.js'
import {civicSpecs} from './civic-fleet.js'
import {serve} from './civic.js'
import {taxes} from './utilities.js'
import {distance,project} from './roads.js'
import {clamp,nearestPoint,sample,place,along,connector} from './lanes.js'
import {entrance,footways} from './footpaths.js'
import {fleetSpecs} from './fleet.js'

export const actions={park:'Tìm chỗ đỗ',pickup:'Lấy xe',leisure:'Đi chơi',visit:'Ghé mua sắm',exit:'Đi liên tỉnh',
 collect:'Đi thu rác',unload:'Đến điểm xử lý',aid:'Đến đón bệnh nhân',admit:'Đến cơ sở y tế',discharge:'Đưa người bệnh về',rescue:'Đi cứu hỏa',patrol:'Đi xử lý tin báo',study:'Đi học',
 work:'Đi làm',shop:'Mua sắm',home:'Về nhà',load:'Đến lấy hàng',drop:'Giao hàng',
 export:'Xuất hàng',return:'Về bãi xe',bus:'Đón trả khách',board:'Ra trạm',ride:'Đi xe buýt'
}
const service={park:'Đỗ xe',pickup:'Lấy xe',leisure:'Giải trí',visit:'Đang mua sắm',exit:'Rời thành phố',collect:'Đang thu rác',unload:'Đang đổ rác',aid:'Sơ cứu',admit:'Đang điều trị',discharge:'Đã về nhà',rescue:'Đang chữa cháy',patrol:'Xử lý tin báo',study:'Đang học',work:'Đang làm việc',shop:'Chọn hàng',home:'Đã về nhà',load:'Đang bốc hàng',drop:'Đang dỡ hàng',
 export:'Dỡ hàng xuất',return:'Đã về bãi',bus:'Đón trả khách',board:'Chờ xe buýt',ride:'Đang trên xe'}
const wait={park:1,pickup:1,leisure:18,visit:12,exit:1.5,collect:3,unload:5,aid:10,admit:30,discharge:3,rescue:21,patrol:18,study:90,load:4,drop:3,export:4,return:3,home:2,shop:5,bus:5,board:0,ride:0,work:30}
export const minute=h=>String(Math.floor(h)%24).padStart(2,'0')+':'+String(Math.floor(h*60)%60).padStart(2,'0')
export function status(v){
 if(v?.restUntil>0)return 'Đang nghỉ tại trạm'
 if(v?.held)return 'Chờ mở đường hợp lệ'
 if(!v)return 'Ở nhà'
 if(v.state==='blocked')return 'Chờ nối lại đường'
 if(v.state==='queue')return 'Chờ đường trống'
 if(v.state==='parking')return v.walk?'Vào cửa':'Đang đỗ xe'
 if(v.state==='leaving')return 'Rời điểm đỗ'
 if(v.state==='waiting')return 'Chờ xe buýt'
 if(v.state==='riding')return 'Đang trên xe buýt'
 if(v.state==='done')return v.result||'Đã hoàn thành'
 if(v.state==='service'&&v.task==='admit'&&(v.waitDoctor||!v.dest.available))return 'Chờ điều trị'
 if(v.state==='service')return service[v.task]
 if(v.state==='walk'&&v.waiting)return 'Chờ sang đường'
 if(v.state==='drive'&&v.wait>.4&&v.speed<.3)return 'Chờ qua giao lộ'
 return actions[v.task]
}
const mix=n=>{n=Math.imul(n^(n>>>16),0x7feb352d);n=Math.imul(n^(n>>>15),0x846ca68b);return (n^(n>>>16))>>>0}
const same=(a,b)=>a?.id===b?.id
const stats=()=>({trips:0,delivered:0,imports:0,exports:0,sold:0,shifts:0,home:0,stockouts:0,produced:0,rides:0,orders:0,regional:0,passengers:0,throughCargo:0})
const savedFields=['restAt','restUntil','groceries','good','legStart','crash','line','dir','bay','parked','diverted','change','special','base','patient','call','called','response','urgent','id','model','kind','plan','stage','state','pos','distance','speed','cruise','lane','targetLane','u','index','passed','wait','turn','brake','cargo','units','remaining','transfer','progress','pace','started','history','result','retry','alongRoad','boarded','crossing','shiftEnd','purchases','order','blockedAt','resume','legDistance','merchant','homeBound','departed','stopTime']
const numeric=n=>Number.isFinite(n)&&n>=0
export class Journeys{
 get hour(){return (this.city.calendar%1)*24}
 get day(){return Math.floor(this.city.calendar)}
 reset(old){
  resetMarket(this,old)
  this.familyBook=structuredClone(old?.families||newBook(this.day))
  this.personId=(home,i)=>mix(home+i*1033)
  this.tracks=new Map();this.profiles=new Map();this.cars=[];this.walkers=[]
  this.time=numeric(old?.time)?old.time:this.city.elapsed*120
  this.stock=new Map(old?.stock||[])
  this.totals=stats()
  for(const k in this.totals)if(numeric(old?.totals?.[k]))this.totals[k]=old.totals[k]
  this.seq=old?.seq||0;this.cursor=old?.cursor||0;this.freightCursor=0
  this.staff=new Map();this.lastPeriod=-1;this.rejected=0
  this.bookings=new Set();this.wanted=new Map();this.reserved=new Map()
  this.records=old?.schema===2?new Map(old.people.map(row=>[row[0],row])):null
 }
 save(){
  const people=this.residents.map(p=>[p.id,p.work?.id??null,p.workDay,p.shopDay,p.cash,p.food,p.shifts,p.lastHome,p.ate,p.health,p.education,p.lessons,p.schoolDay,p.birth,p.age,p.vehicle??0,p.leisureDay??-1])
  if(this.city.services)this.city.services.bins=[...this.bins]
  const journeys=[]
  for(const v of this.tracks.values()){
   if(v.state==='done')continue
   const row={origin:v.origin.id,person:v.person?.id,joining:!!v.join,joinLane:v.join?.lane}
   for(const k of savedFields)if(v[k]!==undefined)row[k]=v[k]
   if(v.state==='drive'||v.state==='leaving')row.road=v.path.map(p=>[p.a.id,p.start,p.end])
   if(!['parking','leaving'].includes(row.state)&&row.resume!=='parking')delete row.transfer
   journeys.push(structuredClone(row))
  }
  return {schema:2,market:saveMarket(this),families:structuredClone(this.familyBook),urban:structuredClone(this.urban),departures:this.departures,homes:[...this.households],time:this.time,seq:this.seq,cursor:this.cursor,stock:[...this.stock],totals:{...this.totals},people,journeys}
 }
 restore(rows){
  for(const row of rows){
   const person=this.profiles.get(row.person)
   const oldPoint=id=>({id,name:'Địa chỉ tạm ngắt',point:row.pos})
   const origin=this.places.get(row.origin)||oldPoint(row.origin),dest=this.places.get(row.plan[row.stage].id)||oldPoint(row.plan[row.stage].id)
   if(row.person!=null&&!person)continue
   const v=this.vehicle(row.id,row.model,person)
   for(const k of savedFields)if(row[k]!==undefined)v[k]=row[k]
   if(v.special){const spec=civicSpecs[v.special];v.width=spec.width;v.length=spec.length}
   Object.assign(v,{origin,dest,task:v.plan[v.stage].task,walk:v.plan[v.stage].walk})
   v.reason=actions[v.task]
   this.tracks.set(v.id,v)
   if(person)person.trip=v
   if(!this.places.has(dest.id)){this.block(v,row.alongRoad||v.state==='drive'||v.state==='walk');continue}
   if(v.state==='drive'||v.state==='leaving'){
    const path=row.road?.map(([id,start,end])=>({a:this.map.arcs[id],start,end}))
    if(!path?.[row.index]||path.some(p=>!p.a||p.end>p.a.len+.05)){
     this.block(v,true);continue
    }
    v.path=path;this.enter(v,row.index)
    for(const k of ['restAt','restUntil','lane','targetLane','u','pos','wait','change'])v[k]=row[k]
    if(row.joining&&v.next){
     const lane=Number.isInteger(row.joinLane)&&row.joinLane>=0&&row.joinLane<=v.next.a.link.lanes?row.joinLane:this.laneFor(path,v.index+1,v.model)
     v.join=connector(v.leg.a,v.lane,v.next.a,lane,dynamics(v).radius)
     v.join.lane=lane
    }
    this.review(v)
    this.cars.push(v)
   }else if(v.state==='walk'){
    const path=this.places.has(origin.id)&&this.footpath(origin,dest,600)
    if(path){Object.assign(v,path);this.walkers.push(v)}else this.block(v,true)
   }
  }
  this.recount()
 }
 refreshPlaces(){
  this.places=new Map(this.addresses)
  for(const a of this.gates.concat(this.stops,this.portals,this.parks))this.places.set(a.id,a)
  for(const a of this.places.values()){
   const l=this.map.links[a.edge]
   a.component=l.component;a.point??=entrance(this.map,a)
  }
  this.footpath=footways(this.map)
  // Each pair is a return service with fixed terminals and a fixed vehicle.
  for(const a of this.autoStops)a.mate=null
  const left=this.autoStops.filter(s=>!this.map.links[s.edge].pts.some(p=>p.wet))
  this.lines=[]
  while(left.length>1){
   const a=left.shift()
   const choices=left.filter(b=>b.component===a.component).sort((x,y)=>distance(a.point,x.point)-distance(a.point,y.point))
   const b=choices.find(b=>distance(a.point,b.point)>140)||choices[0]
   if(b&&this.map.route(a,b)&&this.map.route(b,a)){
    left.splice(left.indexOf(b),1)
    a.mate=b.id;b.mate=a.id
    this.lines.push([a,b])
   }
  }
 }
 population(){
  const here=new Map(),markets=new Map(),people=[]
  this.jobs=0;this.pop=0
  for(const b of this.businesses){
   if(!markets.has(b.component))markets.set(b.component,[])
   markets.get(b.component).push(b);this.jobs+=b.slots
  }
  for(const home of this.homes){
   const s=home.site
   const cap=Math.max(2,Math.round(s.w*s.d*home.floors*(s.zone===1?.73:s.zone===8?.51:1.12)))
   const age=(this.city.elapsed-s.start)*120-14-s.w*s.d*.62-3*s.level
   const fill=clamp(.43+age/96,.34,1)*(markets.has(home.component)?1:.68)
   const count=Math.max(1,Math.ceil(cap*fill),this.households.get(home.id)||0)
   this.households.set(home.id,count)
   this.pop+=count
   for(let i=0;i<count&&people.length<40000;i++){
    const id=mix(home.id+i*1033),old=this.profiles.get(id),row=this.records?.get(id)
    if(this.absent.has(id)){this.pop--;continue}
    const p=old||{id,age:i===0?19+id%42:2+id%81,workDay:row?.[2]??-1,shopDay:row?.[3]??-1,
     cash:row?.[4]??(120+id%260),food:row?.[5]??(id%3),shifts:row?.[6]??0,lastHome:row?.[7]??-1,ate:row?.[8]??this.day}
    if(!old){
     p.health=row?.[9]??(80+id%21);p.education=row?.[10]??(p.age>=22?1+id%4:p.age>=18?3:p.age>=11?2:p.age>=6?1:0)
     p.lessons=row?.[11]??0;p.schoolDay=row?.[12]??-1;p.birth=row?.[13]??this.day;p.age=row?.[14]??p.age
    }
    if(this.day-p.birth>=12){p.age+=Math.floor((this.day-p.birth)/12);p.birth=this.day}
    p.nativeHome=home.id;p.family=this.personId(home.id,Math.floor(i/4)*4)
    p.vehicle??=row?.[15]??(p.age<18||id%8===0?0:id%10<6?1:2)
    p.leisureDay??=row?.[16]??-1
    p.home=home
    p.shift=6.25+(id%166)/60
    p.work=this.addresses.get(p.work?.id??row?.[1])
    if(!p.trip&&p.work&&this.day>this.familyBook.day&&(p.work.running===false&&this.city.services||distance(p.work.point,home.point)>1500&&(id+this.day)%21===0)){
     p.work=null;this.familyBook.changes++
    }
    if(!p.trip&&p.work&&this.day>this.familyBook.day&&(id+this.day)%7===0){
     const options=markets.get(home.component)||[]
     for(let j=0;j<5;j++){
      const offer=options[mix(id+j)%options.length]
      if(!offer?.slots||offer.running===false||offer.firm.wage<p.work.firm.wage+.14)continue
      if(this.city.services&&(offer.zone===7&&p.education<3||offer.zone===5&&p.education<2))continue
      if(distance(offer.point,home.point)>distance(p.work.point,home.point)+350)continue
      p.work=offer;this.familyBook.changes++;break
     }
    }
    if(!p.trip&&(p.age>63||!(p.work?.slots>0)||p.work.component!==home.component))p.work=null
    if(p.work)p.work.slots=Math.max(0,p.work.slots-1)
    people.push(p);here.set(id,p)
   }
  }
  this.records=null
  this.residents=people;this.profiles=here
  households(this)
  const gcd=(a,b)=>b?gcd(b,a%b):a
  this.stride=Math.max(1,Math.floor(people.length*.381966))
  while(people.length&&gcd(this.stride,people.length)!==1)this.stride++
  let workers=0,employed=0
  // Keep existing contracts when the district grows. Only vacancies are filled.
  for(const p of people){
   if(p.age<18||p.age>63){p.income=0;continue}
   workers++
   const jobs=markets.get(p.home.component)
   if(!p.work&&jobs?.length){
    let best,score=Infinity
    const local=this.map.links[p.home.edge].jobs
    const consider=b=>{
     if(!b?.slots||b.firm?.closed||b===p.home||this.city.services&&((b.zone===7&&p.education<3)||(b.zone===5&&p.education<2)))return
     const meters=distance(p.home.point,b.point)
     // Some commuters prioritize a job matching their trade over proximity.
     const preferred=p.id%5===0&&b.zone===[5,6,7][(p.id>>>8)%3]
     const d=meters-(preferred?2600:0)-((b.firm?.wage||1)-1)*440
     if(d<score){best=b;score=d}
    }
    if(p.id%3===0)for(const b of local)consider(b)
    for(let i=0;i<9;i++)consider(jobs[mix(p.id+i)%jobs.length])
    if(!best)for(const b of jobs){consider(b);if(best)break}
    if(best){p.work=best;best.slots--}
   }
   p.income=p.work?6+((p.id>>>11)%90)/10+(p.work.zone===7?7:p.work.zone===5?3:0):0
   p.income*=p.work?.firm?.wage||1
   if(this.city.services)p.income*=.7+.15*p.education
   if(p.work)employed++
  }
  for(const a of this.homes){a.people=0;a.income=0;a.adults=0;a.idle=0}
  for(const a of this.businesses){a.hired=0;a.vacancies=a.slots}
  for(const p of people){
   p.home.people++;p.home.income+=p.income||0
   if(p.age<18||p.age>63)continue
   p.home.adults++
   if(p.work)p.work.hired++
   else p.home.idle++
  }
  const scale=this.pop/Math.max(1,people.length)
  this.employed=Math.min(this.jobs,Math.round(employed*scale));this.unemployed=Math.round(workers*scale)-this.employed
 }
 vehicle(id,model,person){
  const spec=fleetSpecs[model]
  return {id,model,person,length:spec.length,width:spec.width,distance:0,legDistance:0,speed:0,turn:0,brake:false,
   wait:0,history:[],started:this.time,pace:1.17+mix(id)%49/100,age:person?.age,cruise:.76+mix(id)%24/100,
   index:0,path:[],cargo:0,purchases:0}
 }
 record(v,text){
  v.history.push([this.time,text])
  if(v.history.length>8)v.history.shift()
 }
 create(origin,plan,model,person,kind,extra={}){
  if(!plan.length||person?.trip)return
  const v=Object.assign(this.vehicle(++this.seq,model,person),{origin,plan,kind,stage:0},extra)
  if(v.special){const spec=civicSpecs[v.special];v.width=spec.width;v.length=spec.length}
  v.pos=entrance(this.map,origin,true)
  if(person)person.trip=v
  this.tracks.set(v.id,v)
  this.start(v)
  return v
 }
 start(v){
  const action=v.plan[v.stage]
  v.task=action.task;v.dest=this.places.get(action.id);v.reason=actions[v.task]
  v.walk=action.walk;v.path=[];v.index=0;v.join=null;v.wait=0;v.passed=false;v.clearance=0
  v.diverted=false;v.change=null;v.legStart=v.distance;v.legDistance=0;v.speed=0;v.turn=0;v.brake=false;v.crossing=false;v.waiting=false
  v.alongRoad=false;v.state='queue';v.retry=this.time
  if(!v.dest){v.dest={id:action.id,name:'Địa chỉ tạm ngắt',point:v.pos};return this.block(v,false)}
  if(v.task==='ride'){v.state='waiting';this.record(v,'Chờ xe buýt');return}
  if(same(v.origin,v.dest)){this.beginService(v);return}
  if(v.walk)v.pos=entrance(this.map,v.origin)
  this.release(v)
 }
 block(v,road){
  if(v.state==='service'&&v.task==='work')this.staff.set(v.dest.id,Math.max(0,(this.staff.get(v.dest.id)||0)-1))
  if(v.state!=='blocked'){v.blockedAt=this.time;this.record(v,'Chưa có đường đi')}
  v.state='blocked';v.alongRoad=road;v.speed=0;v.brake=true;v.retry=this.time+4
  v.path=[];v.index=0;v.join=null
 }
 release(v){
  const moving=v.alongRoad
  v.retry=this.time+(v.urgent?.24:.68);v.waitEntry=null
  const dest=this.places.get(v.plan[v.stage].id)
  if(!dest||!moving&&!this.places.has(v.origin.id))return this.block(v,moving)
  if(['parking','service','waiting','riding'].includes(v.resume)){
   if(v.resume==='service'&&v.task==='work')this.staff.set(dest.id,(this.staff.get(dest.id)||0)+1)
   v.dest=dest;v.state=v.resume;v.resume=null;return
  }
  v.dest=dest
  if(v.walk){
   if(!this.places.has(v.origin.id))return this.block(v,moving)
   const path=this.footpath(v.origin,dest,600)
   if(!path){
    if(moving||v.origin.bus||dest.bus)return this.block(v,moving)
    v.walk=false;v.plan[v.stage].walk=false
   }else{
    if(this.walkers.length>=this.maxWalkers)return
    Object.assign(v,path)
    v.u=0
    if(moving){
     let best=6
     for(let i=1;i<path.pts.length;i++){
      const a=path.pts[i-1],b=path.pts[i],q=project(v.pos,a,b)
      if(q.d<best){best=q.d;v.u=a.s+q.t*(b.s-a.s)}
     }
     if(best===6)return this.block(v,true)
    }
    v.state='walk';v.pos=along(v.pts,v.u);v.crossing=false
    v.alongRoad=false;this.walkers.push(v);return
   }
  }
  if(this.cars.length>=this.maxCars-(v.urgent?0:Math.min(12,Math.floor(this.maxCars*.05))))return
  let origin=v.origin
  if(moving){
   let best=14
   origin=null
   for(const l of this.map.links){
    const q=nearestPoint(l,v.pos)
    if(q.gap<best){best=q.gap;origin={edge:l.id,d:q.d,direction:Math.sign(Math.cos(sample(l,q.d).yaw-v.pos.yaw))}}
   }
   if(!origin)return this.block(v,true)
  }
  const wide=v.width>2.12
  const bus=v.kind==='bus'||v.special==='school'
  const path=this.map.route(origin,dest,wide,bus,isCargo(v))||(moving&&this.map.route({...origin,direction:0},dest,wide,bus,isCargo(v)))
  if(!path)return this.block(v,moving)
  const first=path[0],last=path.at(-1)
  // Use different road positions for the door and the merge. On short
  // frontage trips leave room for both entry and exit on the same link.
  if(!dest.external)last.end-=Math.min(Math.max(12,v.length*1.55),(last.end-last.start)*(first===last?.38:.66))
  const preferred=this.laneFor(path,0,v.model)
  // Join next to the curb first if there is room to prepare for a later turn.
  const outer=first.a.link.lanes-1
  let lane=preferred
  if(!first.a.masks&&!moving&&!origin.external&&first.end-first.start>35+Math.abs(preferred-outer)*24)lane=outer
  const run=first.end-first.start
  const lead=moving||origin.external?0:Math.min(Math.max(11,v.length*1.45),run*.68)
  const options=v.special&&!moving?[lead,lead*.72,Math.min(lead+7,run*.88),Math.min(lead+14,run*.91)]:[lead]
  let entry,u
  const lanes=v.urgent&&!first.a.masks?[lane,...Array.from({length:first.a.link.lanes},(_,i)=>i).filter(j=>j!==lane)]:[lane]
  search:for(const option of lanes)for(const d of options){
   lane=option
   u=first.start+d
   if(!this.gapAt(v,this.cars,first.a,lane,u,1.6))continue
   const p=place(first.a,u,lane)
   if(this.cars.some(o=>o.leg.a!==first.a&&Math.abs(o.pos.x-p.x)<o.length+v.length&&
     distance(o.pos,p)<(o.leg.a.link===first.a.link?(o.width+v.width)*.5+.15:(o.length+v.length)*.49+.22)))continue
   entry=p;break search
  }
  if(!entry){
   if(v.urgent&&!moving)v.waitEntry={a:first.a,lane:preferred,u:first.start+lead}
   return
  }
  const from={...v.pos}
  v.checkPlan=v.held=false
  v.path=path;this.enter(v,0);v.lane=v.targetLane=lane;v.u=u;v.pos=entry;v.passed=false;v.clearance=0
  v.state='leaving';v.alongRoad=false;v.departed=this.time
  if(!moving&&origin.external){
   v.speed=first.a.link.speedLimit/3.6*Math.min(1,v.cruise*.73);v.state='drive'
   this.cars.push(v);return
  }
  if(!moving)from.yaw=place(first.a,first.start,lane).yaw
  v.transfer=manoeuvre(from,v.pos,true)
  v.turn=Math.sign((entry.z-from.z)*Math.sin(from.yaw)-(entry.x-from.x)*Math.cos(from.yaw))
  v.pos=from;this.cars.push(v)
 }
 transfer(v,dt){
  const x=v.transfer
  x.t=Math.min(1,x.t+dt/x.duration)
  const pos=transferPose(x),ds=distance(v.pos,pos)
  v.distance+=ds;v.speed=ds/dt;v.pos=pos
  if(x.t<1)return
  if(v.state==='parking')this.beginService(v)
  else v.state='drive'
 }
 beginService(v){
  v.state='service';v.speed=0;v.turn=0;v.stopTime=this.time
  if(v.urgent&&v.response==null)v.response=this.time-v.called
  v.remaining=['work','study'].includes(v.task)?Math.max(24,(v.shiftEnd-this.city.calendar)*720):wait[v.task]
  if(v.task==='park')v.parked={...v.pos}
  if(v.task==='work')this.staff.set(v.dest.id,(this.staff.get(v.dest.id)||0)+1)
  if(v.task==='bus')this.busStop(v)
  this.record(v,service[v.task]+' · '+v.dest.name)
 }
 arrive(v){
  this.totals.trips++
  v.speed=0;v.brake=true;v.turn=0;v.wait=0;v.path=[];v.index=0
  if(v.walk||v.dest.external){this.beginService(v);return}
  const to=entrance(this.map,v.dest,true)
  if(v.leg.a.sign<0)to.yaw+=Math.PI
  v.turn=Math.sign((to.z-v.pos.z)*Math.sin(v.pos.yaw)-(to.x-v.pos.x)*Math.cos(v.pos.yaw))
  v.state='parking';v.transfer=manoeuvre(v.pos,to,false)
 }
 busStop(bus){
  let load=0
  for(const w of this.tracks.values()){
   if(w.state!=='riding'||w.boarded!==bus.id)continue
   if(!same(w.dest,bus.dest)){load++;continue}
   this.totals.rides++;w.boarded=null;w.origin=w.dest;w.stage++;this.start(w)
  }
  if(bus.line&&bus.stage===0&&bus.dir===-1)return
  const dir=bus.stage===0?1:bus.stage===bus.plan.length-1?-1:bus.dir||1
  for(const w of this.tracks.values()){
   if(w.state!=='waiting'||!same(w.origin,bus.dest))continue
   const leg=w.plan[w.stage]
   if((leg.line||0)!==(bus.line||0))continue
   const index=bus.plan.findIndex(step=>step.id===w.dest.id)
   if(index<0||(index-bus.stage)*dir<=0)continue
   if(load>=this.urban.seats){this.urban.denied++;continue}
   const fare=Math.min(this.urban.fare,w.person.cash)
   w.person.cash-=fare;this.urban.revenue+=fare
   if(this.city.managed)this.city.cash+=fare/1000
   if(w.plan[w.stage-1]?.task==='ride')this.urban.transfers++
   w.state='riding';w.boarded=bus.id;w.pos=bus.pos;load++
   this.record(w,'Lên xe buýt · '+fare+'.000 ₫')
  }
 }
 finishService(v){
  const t=this.totals,p=v.person,a=v.dest,quantity=this.stock.get(a.id)||0
  if((v.kind==='civic'||v.task==='study')&&!serve(this,v))return
  if(v.task==='exit'){
   t.regional++
   if(v.cargo)t.throughCargo+=v.cargo
   else t.passengers+=v.units
  }else if(v.task==='visit'){
   if(quantity&&a.running!==false){this.stock.set(a.id,quantity-1);t.sold++;sale(this,a,true);this.record(v,'Đã mua hàng')}
   else this.record(v,'Không mua được hàng')
  }else if(v.task==='load'){
   if(!loadCargo(this,v,a)){v.remaining=1;return}
   this.record(v,'Nhận '+v.units+' kiện · '+cargoName(v))
  }else if(v.task==='drop'||v.task==='export'){
   const n=Math.min(v.cargo,4)
   v.legDistance=v.distance-(v.legStart||0)
   v.cargo-=n;deliver(this,v,a,n)
   this.record(v,'Đã giao '+n+' kiện · '+cargoName(v))
  }else if(v.task==='shop'){
   if(quantity&&p.cash>=35&&a.running!==false){
    sale(this,a)
    this.stock.set(a.id,quantity-1);p.cash-=35;v.purchases++;t.sold++
    const kind=a.firm.good
    v.groceries=(v.groceries||0)+Number(kind===1||kind===2)
    this.record(v,'Đã mua '+goods[kind][1].toLowerCase()+' · 35.000 ₫')
   }else{
    if(!quantity)t.stockouts++
    this.record(v,a.running===false?'Cửa hàng mất điện hoặc nước':quantity?'Không đủ tiền':'Hết hàng')
   }
  }else if(v.task==='leisure'){
   if(a.running===false)this.record(v,'Địa điểm đóng cửa')
   else{
    revenue(this,a,Math.min(20,p.cash))
    p.cash=Math.max(0,p.cash-20);p.health=Math.min(100,p.health+1)
    this.record(v,'Đã nghỉ ngơi và ăn uống')
   }
  }else if(v.task==='work'){
   this.staff.set(a.id,Math.max(0,(this.staff.get(a.id)||0)-1))
   const paid=a.running!==false
   if(paid){p.shifts++;t.shifts++}
   const gross=paid?Math.round(p.income*1000/26):0
   workPayment(this,a,gross)
   taxes(this,0,gross/1000)
   const pay=Math.round(gross*(1-(this.city.services?.rates[0]||0)/100))
   p.cash+=pay;this.record(v,'Nhận lương ca '+pay+' nghìn ₫')
  }else if(v.task==='home'){
   p.lastHome=this.day;p.food+=v.groceries??v.purchases;t.home++
  }
  if(v.task==='pickup'){v.pos=v.parked||entrance(this.map,a,true);v.parked=null;v.bay=null}
  if(v.kind==='bus'){
   if(v.line&&v.stage===0&&v.dir===-1){v.state='done';v.remaining=4;v.result='Đã về bến';return}
   if(!v.stage)v.dir=1
   if(v.stage===v.plan.length-1)v.dir=-1
   v.origin=a;v.stage+=v.dir;this.start(v);return
  }
  if(++v.stage===v.plan.length){
   v.state='done';v.result=v.kind==='regional'?'Đã rời thành phố':v.kind==='civic'?'Đã về trạm':v.task==='return'?'Đã về bãi':v.purchases?'Đã mang hàng về nhà':'Đã về nhà'
   v.remaining=12;v.stage--;this.record(v,v.result)
   if(p){p.trip=null;p.last=v}
   if(v.kind==='freight')t.orders++
   return
  }
  v.origin=a;this.start(v)
 }
}
