import {assets,school} from './civic-data.js'
import {utilities,accounts,clamp,book} from './utilities.js'
import {distance} from './roads.js'
export const serviceNames={fire:'Xe cứu hỏa',police:'Xe tuần tra',ambulance:'Xe cứu thương',garbage:'Xe thu gom',school:'Xe đưa đón'}
export const caseNames={fire:'Cháy',police:'Mất an ninh',ambulance:'Cần cấp cứu'}
export const activeTrips=m=>[...m.tracks.values()].filter(v=>v.special&&v.state!=='done')
const action=(a,task)=>({id:a.id,task})
function ranking(m,base,list){
 return list.filter(a=>a.component===base.component).sort((a,b)=>distance(a.point,base.point)-distance(b.point,base.point))
}
export function incident(m,kind,a,patient=null){
 const s=m.city.services
 if(!a||a.meta||s.events.length>=150||s.events.some(e=>e.site===a.id&&e.kind===kind))return
 if(kind==='ambulance'){
  patient??=m.residents.find(p=>p.home.id===a.id&&!p.trip&&!p.patient)
  if(!patient)return
  patient.health=Math.min(36,patient.health);patient.patient=true
 }
 const e={id:s.next++,kind,site:a.id,at:m.time,person:patient?.id}
 s.events.push(e)
 if(kind==='fire'){a.burning=true;a.running=false;a.site.inService=false}
 return e
}
export function civicInit(m){
 const s=m.city.services
 m.callReasons=new Map();m.cleared=[]
 m.bins=new Map(s?.bins||[])
 m.nextCivic=m.time+3;m.lastCivic=m.time;m.nextCall=0
}
export function civicSync(m){
 const s=m.city.services
 if(!s)return
 for(const k of m.bins.keys())if(!m.addresses.has(k))m.bins.delete(k)
 utilities(m)
 for(const e of s.events)if(e.person!=null){
  const p=m.profiles.get(e.person)
  if(p)p.patient=true
 }
 for(const v of activeTrips(m))if(v.patient!=null&&v.task==='discharge'){
  const p=m.profiles.get(v.patient)
  if(p)p.patient=true
 }
 if(m.city.showcase&&!s.seeded){
  s.seeded=true
  // Compare actual approach distances, including any median detour.
  const nearest=(kind,list)=>{
   const f=m.plants.find(a=>a.kind===kind)
   if(!f)return
   const candidates=ranking(m,f,list.filter(a=>distance(f.point,a.point)>23)).slice(0,24)
   const cost=a=>m.map.route(f,a)?.reduce((d,l)=>d+l.end-l.start,0)??Infinity
   return candidates.filter(a=>Number.isFinite(cost(a))&&m.map.route(a,f)).sort((a,b)=>cost(a)-cost(b))[0]
  }
  // The opening scene runs 22 seconds of local traffic before it becomes visible.
  const first=s.events.length
  incident(m,'fire',nearest('fire',m.factories))
  incident(m,'police',nearest('police',m.businesses))
  incident(m,'ambulance',nearest('clinic',m.homes))
  for(const e of s.events.slice(first))e.at-=22
 }
}
export function lessons(m,p){
 if(!m.city.services)return
 if(p.patient)return true
 const k=school(p.age)
 if(!k||p.age>=18&&p.education<3)return false
 if(p.schoolDay===m.day||m.hour<6.55||m.hour>10.5)return p.age<18
 const schools=m.plants.filter(a=>a.kind===k&&a.available&&(m.desks.get(a.id)||0)<Math.floor(a.capacity))
 // A slightly longer walk can avoid an almost-full campus.
 const cost=a=>distance(p.home.point,a.point)+90*(m.desks.get(a.id)||0)/a.capacity
 for(const a of schools.filter(a=>a.component===p.home.component).sort((a,b)=>cost(a)-cost(b))){
  const foot=distance(p.home.point,a.point)<225&&m.footpath(p.home,a,315)
  if(!foot){
   if((m.shuttles.get(a.id)||0)>=a.fleet||!m.map.route(p.home,a)||!m.map.route(a,p.home))continue
  }
  if(m.dispatchCounts[+!!foot]>=(foot?m.footTarget:m.target))continue
  m.desks.set(a.id,(m.desks.get(a.id)||0)+1)
  m.dispatchCounts[+!!foot]++
  if(!foot)m.shuttles.set(a.id,(m.shuttles.get(a.id)||0)+1)
  p.schoolDay=m.day
  m.create(p.home,[{id:a.id,task:'study',walk:!!foot},{id:p.home.id,task:'home',walk:!!foot}],foot?1:55,p,'person',
   {shiftEnd:m.day+(k==='nursery'?16:14)/24,special:foot?undefined:'school',base:a.id})
  return true
 }
 return p.age<18
}
const serviceLabel={fire:'trạm cứu hỏa',police:'trạm công an',ambulance:'cơ sở y tế'}
const handles=(f,k)=>k==='ambulance'?f.meta.group===3:f.kind===k
function dispatchOptions(m,e,trips){
 const site=m.addresses.get(e.site),list=m.plants.filter(f=>handles(f,e.kind))
 if(!site)return {reason:'Địa chỉ bị ngắt kết nối'}
 if(!list.length)return {reason:'Cần xây '+serviceLabel[e.kind]}
 const online=list.filter(f=>f.available&&f.fleet)
 if(!online.length){
  const f=list.find(f=>!f.b.off)
  return {reason:!f?'Bật lại '+serviceLabel[e.kind]:!f.power?'Trạm thiếu điện':!f.water?'Trạm thiếu nước':'Kiểm tra ngân sách dịch vụ'}
 }
 const routes=[]
 let busy=false
 for(const f of online){
  if(f.component!==site.component)continue
  const wide=e.kind==='fire'
  const out=m.map.route(f,site,wide),back=m.map.route(site,f,wide)
  if(!out||!back)continue
  const used=trips.filter(v=>v.base===f.id).length
  if(used>=f.fleet||e.kind==='ambulance'&&used>=f.capacity){busy=true;continue}
  const cost=out.reduce((sum,l)=>sum+(l.end-l.start)*l.a.link.seconds+Number(l.a.to.rule==='signal')*4,0)
  routes.push({f,cost})
 }
 routes.sort((a,b)=>a.cost-b.cost)
 return {routes,reason:busy?'Hết xe trống · Cần thêm '+serviceLabel[e.kind]:'Kiểm tra đường hai chiều và bề rộng đường'}
}
export function responseStatus(m,e,v){
 if(!v)return m.callReasons.get(e.id)||'Đang tìm xe'
 if(v.state==='blocked')return 'Mất đường · Chờ nối lại'
 if(v.state==='queue')return 'Chờ lối ra'
 if(v.state==='leaving')return 'Đang xuất phát'
 if(v.state==='parking')return 'Đang tấp vào lề'
 if(v.state==='service'){
  const work={rescue:'Đang dập lửa',patrol:'Đang xử lý',aid:'Đang sơ cứu',admit:v.waitDoctor?'Chờ bác sĩ':'Đang điều trị',discharge:'Đưa về nhà'}
  return (work[v.task]||'Tại hiện trường')+(v.waitDoctor?'':' · '+Math.ceil(v.remaining)+' s')
 }
 if(v.task==='admit')return 'Đưa đến bệnh viện'
 if(v.task==='discharge')return 'Đưa về nhà'
 return (v.wait>5?'Chờ giao lộ':'Xe cách')+' · '+Math.round(distance(v.pos,v.dest.point))+' m'
}
function calls(m,s,trips){
 m.callReasons.clear()
 for(const e of s.events){
  const old=trips.find(v=>v.call===e.id)
  // Reassign only a vehicle that has not yet left its station.
  if(old&&(old.stage||old.distance||!['queue','blocked'].includes(old.state)||m.time-old.started<9))continue
  const site=m.addresses.get(e.site)
  const {routes,reason}=dispatchOptions(m,e,trips)
  const option=routes?.find(({f,cost})=>!old||f.id!==old.base&&(old.state==='blocked'||cost<Math.min(48,m.time-old.started)))
  if(!option){m.callReasons.set(e.id,reason);continue}
  if(old){m.tracks.delete(old.id);old.state='done';trips.splice(trips.indexOf(old),1)}
  const {f}=option
  const plan=e.kind==='ambulance'?[action(site,'aid'),action(f,'admit'),action(site,'discharge'),action(f,'return')]:
   [action(site,e.kind==='fire'?'rescue':'patrol'),action(f,'return')]
  const v=m.create(f,plan,e.kind==='police'?19:e.kind==='fire'?45:42,null,'civic',
   {special:e.kind,base:f.id,call:e.id,patient:e.person,urgent:true,called:e.at})
  trips.push(v)
 }
}
function garbage(m,trips){
 const reserved=new Set()
 for(const v of trips)if(v.special==='garbage')for(const p of v.plan)if(p.task==='collect')reserved.add(p.id)
 const sites=[...m.addresses.values()].filter(a=>!a.meta&&!reserved.has(a.id)&&m.bins.get(a.id)>=24)
 if(!sites.length)return
 for(const f of m.plants){
  if(!f.available||f.meta.group!==2||f.b.store>=(f.kind==='dump'?180:60)-1||trips.filter(v=>v.base===f.id).length>=f.fleet)continue
  const plan=[]
  let last=f
  const options=sites.filter(a=>a.component===f.component&&!reserved.has(a.id))
  while(plan.length<5){
   const score=a=>distance(a.point,last.point)-Math.min(m.bins.get(a.id),200)*2
   options.sort((a,b)=>score(a)-score(b))
   const a=options.find(b=>m.map.route(last,b)?.every(p=>p.a.link.type!==0)&&m.map.route(b,f)?.every(p=>p.a.link.type!==0))
   if(!a)break
   options.splice(options.indexOf(a),1);reserved.add(a.id);last=a
   plan.push(action(a,'collect'))
  }
  if(!plan.length)continue
  plan.push(action(f,'unload'))
  trips.push(m.create(f,plan,44,null,'civic',{special:'garbage',base:f.id,units:800}))
 }
}
function risks(m,s,dt){
 // A local, repeatable sequence keeps save and reload results stable.
 const choose=(list,seed)=>list[(Math.imul(s.pulse+seed,2654435761)>>>0)%list.length]
 const houses=m.homes
 for(const p of m.residents){
  const h=p.home
  // Chronic exposure accumulates over days. Active fires are an acute risk.
  const exposure=Number(!h.water)*2+Number(!h.power)+Number(h.full)*2+Number(h.dirty)*3+Number(h.polluted)*1.5
  const risk=exposure*.022+(h.burning?.72:0)
  p.health=clamp(p.health+(risk?-risk:.02)*dt,1,100)
  if(!p.trip&&!p.patient&&p.health<42&&s.events.length<48)incident(m,'ambulance',h,p)
 }
 if(s.pulse%12===0){
  const person=choose(m.residents,14)
  if(person&&!person.trip&&!person.patient&&person.age>54)incident(m,'ambulance',person.home,person)
 }
 if(s.pulse%36===0){
  const a=choose(m.factories,3)||choose(houses,4)
  if(a&&(a.zone===6||a.full||!a.power))incident(m,'fire',a)
  const b=choose(m.shops,8)||choose(houses,7)
  if(b)incident(m,'police',b)
 }
 // One immobilised car remains in the lane queue until police arrive or it is towed.
 if(s.pulse%60===0&&!s.events.some(e=>e.crash)){
  for(const v of m.cars){
   if(v.kind!=='person'||v.state!=='drive'||v.join||v.passed||v.speed<3||v.leg.a.link.count<4)continue
   const a=v.leg.a.link.addresses.find(a=>distance(a.point,v.pos)<22)
   if(!a)continue
   const e=incident(m,'police',a)
   if(e){e.crash=v.id;v.crash=e.id;v.leg.a.link.collision=true;break}
  }
 }
 for(const e of [...s.events]){
  if(e.kind==='fire'&&m.time-e.at>100){
   const level=m.time-e.at>180?2:1
   const old=s.damage.find(d=>d[0]===e.site)
   if(!old||old[2]<level){
    book(s,'expense',level*25,m.city)
    if(old)old[2]=level
    else s.damage.push([e.site,m.time+90,level])
   }
  }
  if(e.kind!=='fire'||e.spread||m.time-e.at<54||s.events.length>50)continue
  if([...m.tracks.values()].some(v=>v.call===e.id&&v.state==='service'&&v.task==='rescue'))continue
  const src=m.addresses.get(e.site)
  if(!src)continue
  const next=ranking(m,src,[...m.addresses.values()].filter(a=>!a.meta&&!a.burning&&distance(a.point,src.point)<33))[0]
  const fire=next&&incident(m,'fire',next)
  if(fire){
   fire.depth=(e.depth||0)+1
   if(fire.depth>=2)fire.spread=true
   e.spread=true;s.totals.spread++
  }
 }
}
export function civicStep(m){
 const s=m.city.services
 if(!s)return
 if(m.time>=m.nextCivic){
  const dt=Math.min(6,m.time-m.lastCivic)
  m.lastCivic=m.time;m.nextCivic=m.time+3;s.pulse++
  utilities(m,dt);accounts(m,dt);risks(m,s,dt)
 }
 if(m.cleared.length)m.cleared=m.cleared.filter(e=>e.until>m.time)
 if(m.time>=m.nextCall){
  m.nextCall=m.time+3
  const trips=activeTrips(m)
  calls(m,s,trips);garbage(m,trips)
 }
}
export function serve(m,v){
 const s=m.city.services,a=v.dest,t=s.totals
 const event=s.events.find(e=>e.id===v.call)
 const patient=m.profiles.get(v.patient)
 const resolve=()=>{
  if(!event)return
  s.events=s.events.filter(e=>e!==event)
  const label=event.crash?'Đã xử lý tai nạn':{fire:'Đã dập tắt',police:'Đã xử lý tin báo',ambulance:'Đã điều trị'}[event.kind]
  m.cleared.push({id:event.id,site:event.site,label,until:m.time+8})
 }
 if(v.task==='study'){
  const p=v.person
  if(a.available){
   p.lessons++;t.classes++
   if(p.lessons>=3){
    const level=['nursery','primary','high','university'].indexOf(a.kind)+1
    if(p.education<level){p.education=level;t.graduates++}
    p.lessons=0
   }
   m.record(v,'Đã học xong buổi')
  }else m.record(v,'Trường tạm đóng')
 }else if(v.task==='collect'){
  const kg=Math.min(800-v.cargo,m.bins.get(a.id)||0)
  v.cargo+=kg;m.bins.set(a.id,(m.bins.get(a.id)||0)-kg)
  if(v.cargo>=799.99)v.plan.splice(v.stage+1,v.plan.length-v.stage-2)
  m.record(v,'Thu '+Math.round(kg)+' kg')
 }else if(v.task==='unload'){
  if(!a.available||a.b.store+v.cargo/1000>(a.kind==='dump'?180:60)){
   const alternative=ranking(m,a,m.plants.filter(f=>f!==a&&f.available&&f.meta.group===2&&f.b.store+v.cargo/1000<(f.kind==='dump'?180:60))).find(f=>m.map.route(a,f))
   if(alternative){
    v.origin=a;v.plan[v.stage]=action(alternative,'unload');v.base=alternative.id;m.start(v)
   }else v.remaining=2
   return false
  }
  a.b.store+=v.cargo/1000;t.garbage+=v.cargo;v.cargo=0
 }else if(v.task==='rescue'){
  resolve();t.fires++;a.burning=false;v.urgent=false
  const damage=s.damage?.find(d=>d[0]===a.id)
  if(damage)damage[1]=m.time+90*damage[2]
  a.site.inService=a.running=a.power&&a.water&&!damage
  m.record(v,'Đã dập tắt đám cháy')
 }else if(v.task==='patrol'){
  resolve();v.urgent=false
  if(!event?.crash)t.arrests++
  m.record(v,event?.crash?'Đã giải tỏa hiện trường':'Đã xử lý tin báo')
 }else if(v.task==='aid'){
  m.record(v,'Đã đón bệnh nhân')
 }else if(v.task==='admit'){
  if(!a.available){v.remaining=2;return false}
  if(patient)patient.health=95
  resolve();t.treated++;v.urgent=false;m.record(v,'Đã điều trị')
 }else if(v.task==='discharge'){
  if(patient)patient.patient=false
  resolve()
 }
 return true
}
