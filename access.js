import {nearestPoint,sample,clamp} from './lanes.js'
import {distance} from './roads.js'
import {entrance} from './footpaths.js'

export const amenities={
 lot:['Bãi xe',16,140],garage:['Nhà xe',48,570],basement:['Hầm xe',32,420],
 stop:['Trạm buýt',0,18],terminal:['Bến xe',0,220]
}
export function urbanDefaults(){
 return {next:1,sites:[],routes:[],fare:7,interval:45,seats:32,revenue:0,denied:0,transfers:0}
}
export function checkUrban(u,bad){
 if(!u)return
 if(!Number.isSafeInteger(u.next)||u.next<1||!Array.isArray(u.sites)||u.sites.length>512||
 !Array.isArray(u.routes)||u.routes.length>64||![u.fare,u.interval,u.seats,u.revenue,u.denied,u.transfers].every(Number.isFinite)||
 u.interval<10||u.seats<1||u.fare<0)bad()
 const ids=new Set()
 for(const a of u.sites){
  if(!a||!Object.hasOwn(amenities,a.kind)||!Number.isFinite(a.x)||!Number.isFinite(a.z)||!/^s\d+$/.test(a.id)||ids.has(a.id)||![1,-1].includes(a.side))bad()
  ids.add(a.id)
 }
 for(const r of u.routes)if(!r||!Number.isSafeInteger(r.id)||r.id<1||r.id>=u.next||!Number.isFinite(r.next)||!Array.isArray(r.stops)||r.stops.length<2||r.stops.length>8||new Set(r.stops).size!==r.stops.length||r.stops.some(id=>typeof id!=='string'||id.length>80||!/^([s][0-9]+|b[-0-9/]+_[-0-9/]+)$/.test(id)))bad()
}
function register(m,l,a){
 a.component=l.component;a.point=entrance(m.map,a)
 if(a.bus){l.stop??=a;l.platforms.push(a);m.stops.push(a)}
 else{
  if(l.type>=2&&!l.one)a.direction=a.side
  m.parks.push(a);l.bays.push(a)
  const key=cell(a.point)
  if(!m.bays.has(key))m.bays.set(key,[])
  m.bays.get(key).push(a)
 }
}
const cell=(p,i=0,j=0)=>(Math.floor(p.x/130)+i)+'/'+(Math.floor(p.z/130)+j)
export function road(m,p,bus=false){
 let best=24,res
 for(const l of m.map.links){
  if(!l.type||l.kind.fast||l.kind.active||l.custom||l.kind.bus&&!bus||l.len<35)continue
  const q=nearestPoint(l,p)
  if(q.gap>=best)continue
  const d=clamp(q.d,13,l.len-13),o=sample(l,d)
  if(l.pts.some(w=>w.wet&&distance(o,w)<20))continue
  best=q.gap
  res={l,d,o,side:(p.x-o.x)*o.nx+(p.z-o.z)*o.nz<0?-1:1}
 }
 return res
}
export function buildAccess(m,p,kind){
 const spot=road(m,p,!amenities[kind][1]),u=m.urban
 if(!spot)return 'Chọn cạnh đường trên đất liền, dài ít nhất 35 m'
 const {l,d,o,side}=spot
 const [name,cap,cost]=amenities[kind]
 if(u.sites.length>=512)return 'Đã đạt giới hạn công trình'
 if(m.city.managed&&m.city.cash<cost)return 'Không đủ ngân sách'
 if(u.sites.some(a=>distance(o,a)<20)||!cap&&m.stops.some(a=>distance(o,a.point)<18))return 'Quá gần điểm đã xây'
 if(kind==='lot'||kind==='garage'){
  if(footprint(m.city,l,d,side).some(p=>p.zone||p.facility))return 'Hãy chọn khu đất chưa quy hoạch bên đường.'
  const center=sample(l,d,side*(l.kind.width/2+8))
  if(m.city.district.sites.some(s=>distance(center,s)<10+Math.min(s.w,s.d)*4))return 'Cần đất trống bên đường. Chọn vị trí khác hoặc xây hầm xe.'
 }
 if(m.city.managed)m.city.cash-=cost
 u.sites.push({id:'s'+u.next++,kind,x:o.x,z:o.z,side})
 m.city.rev++;m.accessRev++;m.lastPeriod=-Infinity;m.sync()
 return null
}
export function footprint(city,l,d,side){
 const center=sample(l,d,side*(l.kind.width/2+8)),cells=[]
 city.district.around(center.x,center.z,19,p=>{
  const x=p.x-center.x,z=p.z-center.z
  if(Math.abs(x*center.nx+z*center.nz)<12&&Math.abs(x*center.nz-z*center.nx)<14)cells.push(p)
 })
 return cells
}
export function accessNetwork(m){
 for(const p of m.city.lots)if(typeof p.facility==='string')p.facility=null
 m.city.district.parking=false
 m.parks=[];m.bays=new Map()
 m.stops=m.autoStops.slice()
 for(const l of m.map.links){l.stop=undefined;l.platforms=[];l.bays=[]}
 for(const a of m.stops){const l=m.map.links[a.edge];l.stop=a;l.platforms.push(a)}
 for(const site of m.urban.sites){
  const hit=road(m,site,!amenities[site.kind][1])
  if(!hit||distance(hit.o,site)>5)continue
  const {l,d}=hit,[name,cap]=amenities[site.kind]
  if(site.kind==='garage'||site.kind==='lot'){
   for(const p of footprint(m.city,l,d,site.side))p.facility=site.id
   m.city.district.parking=true
   m.city.field.roadRevision=m.city.rev
  }
  register(m,l,{...site,d,name:name+' '+site.id.slice(1),edge:l.id,bus:!cap,capacity:cap})
 }
 for(const l of m.map.links){
  if(!l.type||l.kind.fast||l.kind.active||l.kind.bus||l.custom||l.style?.parking===false||l.policy?.noParking||l.len<42)continue
  const facilities=l.bays.slice()
  const wet=l.pts.filter(p=>p.wet)
  for(let d=17;d<l.len-13;d+=7){
   if(l.platforms.some(a=>Math.abs(d-a.d)<8)||facilities.some(a=>a.capacity>1&&Math.abs(a.d-d)<11))continue
   const q=sample(l,d)
   if(wet.some(p=>distance(p,q)<14))continue
   for(const side of [-1,1]){
    const id='p'+Math.round(q.x*10)+'/'+Math.round(q.z*10)+'/'+side
    register(m,l,{id,edge:l.id,side,d,capacity:1,name:'Đỗ ven đường',kind:'curb'})
   }
  }
 }
}
export function parkingFor(m,home,dest){
 let choices=[]
 for(let i=-1;i<=1;i++)for(let j=-1;j<=1;j++){
  for(const a of m.bays.get(cell(dest.point,i,j))||[]){
   if((m.occupied.get(a.id)||0)>=a.capacity||a.component!==dest.component)continue
   const d=distance(dest.point,a.point)
   if(d<125)choices.push([d+(a.edge===dest.edge&&a.side===dest.side?0:25),a])
  }
 }
 choices.sort((a,b)=>a[0]-b[0])
 for(const [,a] of choices.slice(0,6)){
  if(m.map.route(home,a)&&m.map.route(a,home)&&m.footpath(a,dest,215))return a
 }
}
export function reserveBays(m){
 m.occupied=new Map()
 for(const v of m.tracks.values()){
  if(v.bay&&v.state!=='done')m.occupied.set(v.bay,(m.occupied.get(v.bay)||0)+1)
 }
}
export function addRoute(m,stops){
 if(stops.length<2||stops.length>8||new Set(stops).size!==stops.length)return 'Chọn từ 2 đến 8 trạm khác nhau'
 if(m.urban.routes.length>=64)return 'Đã đạt giới hạn tuyến'
 const key=stops.join(',')
 if(m.urban.routes.some(r=>r.stops.join(',')===key||r.stops.slice().reverse().join(',')===key))return 'Tuyến đã tồn tại'
 const points=stops.map(id=>m.places.get(id))
 if(!points.every(a=>a?.bus))return 'Trạm đã mất kết nối'
 for(let i=1;i<points.length;i++)if(!m.map.route(points[i-1],points[i],true,true)||!m.map.route(points[i],points[i-1],true,true))return 'Cần đường hai chiều đủ rộng giữa các trạm'
 m.urban.routes.push({id:m.urban.next++,stops:stops.slice(),next:m.time})
 m.accessRev++;m.city.rev++
 return null
}
export function sendBuses(m){
 if(m.night)return
 const counts=new Map()
 for(const v of m.tracks.values())if(v.line&&v.kind==='bus'&&v.state!=='done')counts.set(v.line,1+(counts.get(v.line)||0))
 for(const r of m.urban.routes){
  if(m.time<r.next||!r.stops.every(id=>m.places.has(id)))continue
  const a=m.places.get(r.stops[0])
  const max=(a.kind==='terminal'?2:1)*Math.min(5,Math.ceil(125/m.urban.interval))
  if((counts.get(r.id)||0)>=max)continue
  const plan=r.stops.map(id=>({id,task:'bus'}))
  m.create(a,plan,55+r.id%5,null,'bus',{line:r.id,dir:1})
  r.next=m.time+m.urban.interval
 }
}
export function transitPlan(m,home,dest,task,p){
 if(p.cash<m.urban.fare*2)return
 const lines=m.urban.routes.filter(r=>r.stops.every(id=>m.places.get(id)?.bus))
 const near=(b,x)=>b&&b.component===x.component&&distance(b.point,x.point)<160&&m.footpath(x,b,230)
 const pair=(a,b,line)=>[{id:a,task:'board',walk:true},{id:b,task:'ride',walk:true,line}]
 const visit={id:dest.id,task,walk:true},back={id:home.id,task:'home',walk:true}
 const first=home&&m.map.links[home.edge].stop,last=m.map.links[dest.edge].stop
 for(const r of lines){
  const a=r.stops.find(id=>near(m.places.get(id),home))
  if(!a)continue
  const b=r.stops.find(id=>id!==a&&near(m.places.get(id),dest))
  if(b)return [...pair(a,b,r.id),visit,...pair(b,a,r.id),back]
  if(p.cash<m.urban.fare*4)continue
  for(const other of lines){
   if(r===other)continue
   const mid=other.stops.find(id=>a!==id&&r.stops.includes(id))
   if(!mid)continue
   const end=other.stops.find(id=>id!==mid&&near(m.places.get(id),dest))
   if(end)return [...pair(a,mid,r.id),{id:end,task:'ride',walk:true,line:other.id},visit,
    ...pair(end,mid,other.id),{id:a,task:'ride',walk:true,line:r.id},back]
  }
 }
 if(first?.mate&&first.mate===last?.id&&near(first,home)&&near(last,dest))
  return [...pair(first.id,last.id,0),visit,...pair(last.id,first.id,0),back]
}
