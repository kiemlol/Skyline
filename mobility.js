import {truckBan,isCargo,selectLane,turnBit,recordPass,report} from './traffic-rules.js'
import {seedTrade,connectHubs,freight,produce} from './logistics.js'
import {prepareMarket,demand} from './market.js'
import {urbanDefaults,accessNetwork,reserveBays,parkingFor,transitPlan,sendBuses} from './access.js'
import {dynamics,safeSpeed,signals} from './driving.js'
import {startChange,steer} from './steering.js'
import {boundaries,intensity,regional} from './regional.js'
import {connect} from './utilities.js'
import {civicInit,civicSync,civicStep,lessons} from './civic.js'
import {Journeys} from './journeys.js'
import {laneMap,sample,place,turnAt,lightState,walkPhase,clamp,nearestPoint,connector,along} from './lanes.js'
import {distance} from './roads.js'
import {modelFor} from './buildings.js'
import {fleetSpecs} from './fleet.js'

const first=['An','Bình','Chi','Dũng','Giang','Hải','Khoa','Lan','Minh','Nam','Phương','Quỳnh','Sơn','Thư','Uyên','Vũ']
const last=['Nguyễn','Phạm','Võ','Trần','Đặng','Huỳnh','Lê','Hoàng','Trương','Lý']
export const personName=id=>last[(id>>>6)%last.length]+' '+first[id%first.length]
const workZone=z=>[4,5,6,7,8].includes(z)
const residential=z=>z<=3||z===8
const shop=z=>[4,5,8].includes(z)
const inLane=(v,a,lane)=>v.leg.a===a&&!(v.restAt!=null&&Math.abs(v.u-v.restAt)<16)&&(Math.abs(v.lane-lane)<.8||v.targetLane===lane||v.change?.from===lane)
const gapAt=(v,others,a,lane,u,margin)=>!others.some(o=>o!==v&&inLane(o,a,lane)&&Math.abs(o.u-u)<(v.length+o.length)*.5+margin)
const preferredLane=(path,i,model)=>{
 const {a}=path[i],next=path[i+1]?.a
 if(!next&&!a.link.kind.highway)return a.link.lanes-1
 const turn=next?turnAt(a,next):0
 if(a.link.kind.highway&&!a.masks){
  // Take the outside lane before leaving. Keep it along a short weave,
  // or after joining, until a real gap permits a lane change.
  if(a.accel&&path[i-1]?.a.link.kind.role==='ramp')return a.link.lanes
  if(next?.link.kind.role==='ramp'||
   next?.link.kind.highway&&next.len<220&&path[i+2]?.a.link.kind.role==='ramp')return a.link.lanes-1
 }
 const preferred=turn<0?0:turn>0||model<15?a.link.lanes-1:
  model>=42?Math.max(0,a.link.lanes-1-model%2):model%a.link.lanes
 return next?selectLane(a,turn,preferred):preferred
}
// Plan backwards from the destination, so a short approach doesn't require
// crossing multiple lanes just before a turn. The path belongs to one trip.
function laneFor(path,i,model){
 const rev=path[i].a.planRevision
 if(path[i].planRevision!==rev||path[i].model!==model){
  let downstream
  for(let j=path.length-1;j>=i;j--){
   const leg=path[j],a=leg.a,b=path[j+1]?.a
   const preferred=preferredLane(path,j,model)
   let choice=preferred
   if(b&&turnAt(a,b)===0&&preferred<a.link.lanes&&downstream<b.link.lanes&&
      (a.to.links.length===2||b.len<90||a.masks||b.masks)){
    const offset=(downstream+.5)/b.link.lanes
    let best=Infinity
    for(let k=0;k<a.link.lanes;k++){
     if(a.masks&&!(a.masks[k]&2))continue
     const cost=Math.abs((k+.5)/a.link.lanes-offset)*a.link.lanes+
      Math.abs(k-preferred)*.35+(a.laneLoad?.[k]||0)*.08
     if(cost<best){best=cost;choice=k}
    }
   }
   downstream=choice
   leg.planned=choice;leg.model=model;leg.planRevision=rev
  }
 }
 return path[i].planned
}
function receiving(v){
 const a=v.leg.a,b=v.next.a
 if(v.join?.lane!=null)return v.join.lane
 if(a.to.links.length===2&&a.link.lanes===b.link.lanes&&a.link.half===b.link.half&&
    a.link.one===b.link.one&&v.lane<a.link.lanes&&Number.isInteger(v.lane))return v.lane
 return laneFor(v.path,v.index+1,v.model)
}
export class Mobility extends Journeys{
 constructor(city){
  super()
  city.busyService=id=>[...this.tracks.values()].some(o=>o.state!=='done'&&(o.origin.id===id||o.plan.slice(o.stage).some(z=>z.id===id)))
  this.city=city;this.epoch=-1;this.gapAt=gapAt;this.laneFor=laneFor
  this.sync()
 }
 get peak(){return intensity(this.hour)>=.88}
 get night(){return this.hour<5.5||this.hour>=19}
 sync(){
  const c=this.city,fresh=this.epoch!==c.epoch
  if(fresh){
   this.epoch=c.epoch;this.reset(c.mobility)
   this.households=new Map(c.mobility?.schema===2?c.mobility.homes:[])
   this.capacity=new Map()
   this.urban=structuredClone(c.mobility?.urban||urbanDefaults())
   this.accessRev=0;this.accessKey=-1
   this.nextRegional=-Infinity;this.departures=c.mobility?.departures||0;this.nextOrder=0;this.lightKey=null;civicInit(this)
  }
  const changed=this.network!==c.network
  if(changed){
   this.network=c.network
   this.map?.dispose()
   this.map=laneMap(c)
   this.portals=boundaries(this.map)
   this.streetCapacity=this.map.links.reduce((s,l)=>s+l.len*l.kind.lanes,0)
   this.maxCars=Math.min(1560,Math.max(72,Math.floor(this.streetCapacity/41)+150))
   this.maxWalkers=Math.min(1150,Math.max(48,Math.floor(c.length/18)))

   // Stops are set back from intersections. The west and east perimeter
   // access points stand in for the regional freight network.
   const eligible=this.map.links.filter(l=>l.len>54&&l.type>0&&!l.kind.fast&&!l.kind.active&&!l.kind.bus&&!l.custom)
   this.autoStops=eligible.filter(l=>l.id%5===1||l.type>=2).map(l=>({
    edge:l.id,d:l.len*.38,side:1,bus:true,name:'Trạm xe buýt '+(l.id+1),id:'b'+l.a.id+'_'+l.b.id}))

   const perimeter=this.map.links.filter(l=>l.len>30&&!l.kind.fast&&!l.kind.active&&!l.kind.bus&&!l.custom&&!l.pts.some(p=>p.wet)).sort((a,b)=>Math.min(a.a.x,a.b.x)-Math.min(b.a.x,b.b.x))
   this.gates=[]
   for(const [l,west] of [[perimeter[0],true],[perimeter.at(-1),false]])if(l){
    this.gates.push({edge:l.id,d:(l.a.x<l.b.x)===west?12:l.len-12,side:1,gate:true,name:west?'Cửa ngõ Tây':'Cửa ngõ Đông',id:west?'west':'east'})
   }
  }
  const hour=Math.floor(c.calendar*24)%24
  const schedule=!changed&&hour!==this.trafficHour&&this.map.links.some(l=>l.local!==truckBan(l.policy,hour))
  this.trafficHour=hour
  if(!changed&&(schedule||this.planRevision!==c.planRevision)){
   for(const a of this.map.arcs)a.previous=report(a,this.time)
   this.map.configure()
   this.accessKey=-1;this.lastPeriod=-1
   for(const v of this.cars)this.review(v)
  }
  this.planRevision=c.planRevision
  const period=Math.floor(this.time/10)
  if(!changed&&this.revision===c.district.revision&&period===this.lastPeriod&&this.market.day===this.day)return
  this.lastPeriod=period;this.revision=c.district.revision
  this.addresses=new Map();this.businesses=[];this.shops=[];this.factories=[];this.homes=[]
  for(const l of this.map.links){l.addresses=[];l.jobs=[]}
  for(const s of c.district.sites){
   if(s.stage!==5&&!(s.level>1&&s.start!=null))continue
   const l=this.map.links[s.front.edge]
   if(!l||l.len<5)continue
   const model=modelFor(s),id=s.seed
   const margin=Math.min(l.len*.39,11.2)
   const d=clamp(nearestPoint(l,s).d,margin,l.len-margin)
   const a={id,running:s.inService,zone:s.zone,edge:l.id,d,side:s.front.side,name:model.name+' #'+(s.front.id+1),site:s,slots:0,floors:model.floors}
   if(l.type>=2&&!l.one)a.direction=a.side
   this.addresses.set(id,a);l.addresses.push(a)
   if(residential(s.zone))this.homes.push(a)
   if(workZone(s.zone)){
    a.slots=Math.max(1,Math.round(s.w*s.d*model.floors*([0,0,0,0,.62,.51,.35,1.32,.44][s.zone])))
    a.slots=Math.max(a.slots,this.capacity.get(id)||0)
    this.capacity.set(id,a.slots);this.businesses.push(a);l.jobs.push(a)
   }
   if(shop(s.zone)||s.zone===6){
    const factory=s.zone===6
    if(!this.stock.has(id))this.stock.set(id,factory?12:3+id%4)
    if(factory)this.factories.push(a);else this.shops.push(a)
   }
  }
  for(const k of this.stock.keys())if(!this.addresses.has(k))this.stock.delete(k)
  connect(this)
  if(changed||this.accessKey!==this.accessRev){
   accessNetwork(this);this.accessKey=this.accessRev
  }
  this.refreshPlaces()
  if(fresh&&c.showcase&&c.services&&!c.mobility)seedTrade(this)
  connectHubs(this)
  prepareMarket(this)
  this.population()
  demand(this)
  if(fresh&&c.mobility?.schema===2){
   this.restore(c.mobility.journeys)
   for(const v of this.tracks.values())if(v.state==='service'&&v.task==='work')this.staff.set(v.dest.id,(this.staff.get(v.dest.id)||0)+1)
  }else if(!fresh){
   const resume=[]
   for(const v of this.tracks.values()){
    if(v.state==='done')continue
    const dest=this.places.get(v.plan[v.stage].id)
    v.origin=this.places.get(v.origin.id)||v.origin
    if(dest)v.dest=dest
    if(!dest){
     if(v.state!=='blocked')v.resume=v.state
     this.block(v,['drive','walk','leaving'].includes(v.resume)||v.alongRoad)
    }else if((changed||v.resume)&&['drive','walk','leaving','blocked'].includes(v.state)){
     if(v.resume&&['service','parking','waiting','riding'].includes(v.resume)){
      this.release(v)
     }else resume.push(v)
    }
   }
   this.cars=this.cars.filter(v=>v.state==='drive'||v.state==='leaving')
   this.walkers=this.walkers.filter(v=>v.state==='walk')
   if(changed||resume.length){
    if(changed){this.cars=[];this.walkers=[]}
    for(const v of resume){
     v.resume=null;v.alongRoad=v.alongRoad||['drive','walk','leaving'].includes(v.state)
     v.state='blocked';v.retry=this.time
     this.release(v)
    }
   }
  }
  civicSync(this)
  this.recount()
  if(fresh&&c.rate&&(this.addresses.size||this.portals.length)&&c.mobility?.schema!==2){
   // The demo runs real departures before opening the view.
   const warm=c.showcase?22:0
   this.time-=warm
   // Let through traffic enter from both edges before the morning commuter wave.
   if(warm&&this.portals.length>1){
    const approach=420
    this.warming=true;this.time-=approach
    for(let i=0;i<approach*4;i++){
     this.time+=.25;regional(this)
     // Stock the shops before commuters occupy their access lanes.
     if(i===(approach-30)*4){this.recount();this.freight()}
     this.step(.25)
    }
    this.warming=false
   }
   this.dispatch()
   for(let i=0;i<warm*5;i++){
    this.time+=.2;this.step(.2)
    if(i%5===4)this.dispatch()
   }
  }
  this.measure()
 }
 recount(){
  reserveBays(this)
  this.reserved.clear();this.wanted.clear();this.bookings.clear()
  this.buyers=new Map()
  for(const v of this.tracks.values()){
   if(v.state==='done')continue
   if(v.kind==='bus'){if(!v.line)this.bookings.add(v.plan[0].id);continue}
   if(v.kind==='person'){
    const stop=v.plan.slice(v.stage).find(a=>a.task==='shop')
    if(stop)this.buyers.set(stop.id,(this.buyers.get(stop.id)||0)+1)
    continue
   }
   if(v.kind!=='freight')continue
   for(const part of v.plan.slice(v.stage)){
    if(part.task==='load')this.reserved.set(part.id,(this.reserved.get(part.id)||0)+v.units)
    if(part.task==='drop')this.wanted.set(part.id,(this.wanted.get(part.id)||0)+4)
   }
  }
  this.shortage=this.shops.filter(b=>!this.stock.get(b.id)).length
 }
 get target(){
  return Math.min(this.maxCars-30,Math.max(8,Math.round(this.pop*(.013+.029*intensity(this.hour))+this.map.links.length*.8)))
 }
 get footTarget(){return Math.min(this.maxWalkers,Math.max(4,Math.round(this.pop*(.013+.036*intensity(this.hour)))))}
 retail(home,person){
  let best,cost=Infinity
  for(const s of this.shops){
   if(s.running===false||s.firm?.closed||s.id===home.id||s.component!==home.component)continue
   // Shops with a queue longer than their current stock are less attractive.
   const available=this.stock.get(s.id)-(this.buyers.get(s.id)||0)
   const d=distance(s.point,home.point)
   const preferred=person&&person.id%7===0&&s.zone===5
   const food=person?.food===0&&(s.firm.good===1||s.firm.good===2)
   const score=d*(preferred?.44:1)+(available>0?0:140-available*18)-(food&&available>0?56:0)
   if(score<cost){best=s;cost=score}
  }
  return best
 }
 freight(){freight(this)}
 schedule(p){
  if(p.trip||lessons(this,p))return
  if(p.ate!==this.day){p.food=Math.max(0,p.food-1);p.ate=this.day}
  const h=this.hour,home=p.home
  const work=p.work&&p.work.running!==false&&p.workDay!==this.day&&h>=p.shift-.7&&h<Math.min(p.shift+3,11)
  const buy=p.shopDay!==this.day&&this.shops.length&&p.age>=13&&p.food<2&&p.cash>=35
  const afterWork=work&&buy&&p.id%3!==0
  const opening=[6.6,10.9,11.55,15.8,17.5,19][p.id%6]+(p.id%72)/60
  const leisure=!work&&h>=17&&p.age>=16&&p.cash>=55&&p.leisureDay!==this.day&&(p.id+this.day)%6===0
  if(!leisure&&!work&&!(buy&&h>=opening&&h<21))return
  const dest=work?p.work:this.retail(home,p)
  if(!dest||dest.id===home.id)return
  const purpose=work?'work':leisure?'leisure':'shop',stops=[]
  const meters=distance(home.point,dest.point)
  const foot=meters<255&&!!this.footpath(home,dest,325)
  let bay,transit
  if(!foot&&(this.urban.routes.length||this.map.links[home.edge].stop))transit=transitPlan(this,home,dest,purpose,p)
  if(transit)stops.push(...transit)
  else if(foot){
   stops.push({id:dest.id,task:purpose,walk:true})
   if(afterWork){
    const s=this.retail(dest,p)
    if(s&&s!==home&&this.footpath(dest,s,210)&&this.footpath(s,home,240))stops.push({id:s.id,task:'shop',walk:true})
   }
   stops.push({id:home.id,task:'home',walk:true})
  }else{
   if(this.dispatchCounts[0]>=this.target||this.homeDepartures.has(home.id)||this.map.links[home.edge].load>.75)return
   bay=parkingFor(this,home,dest)
   if(bay){
    stops.push({id:bay.id,task:'park'},{id:dest.id,task:purpose,walk:true},{id:bay.id,task:'pickup',walk:true},{id:home.id,task:'home'})
   }else{
    if(this.footpath(home,dest,480))stops.push({id:dest.id,task:purpose,walk:true},{id:home.id,task:'home',walk:true})
    else return
   }
  }
  const onFoot=!!stops[0].walk
  if(this.dispatchCounts[+onFoot]>=(onFoot?this.footTarget:this.target))return
  this.dispatchCounts[+onFoot]++
  if(work)p.workDay=this.day
  if(leisure)p.leisureDay=this.day
  const store=stops.find(s=>s.task==='shop')
  if(store){
   p.shopDay=this.day
   this.buyers.set(store.id,(this.buyers.get(store.id)||0)+1)
  }
  if(bay)this.occupied.set(bay.id,1+(this.occupied.get(bay.id)||0))
  const model=p.vehicle===1?p.id%15:p.vehicle===2?15+(p.id>>>4)%23:38+p.id%4
  return this.create(home,stops,model,p,'person',{bay:bay?.id,shiftEnd:this.day+(p.shift+8)/24})
 }
 dispatch(){
  this.recount()
  civicStep(this)
  regional(this)
  if(!this.places.size)return
  this.desks=new Map();this.shuttles=new Map()
  for(const v of this.tracks.values()){
   if(v.task==='study')this.desks.set(v.base,(this.desks.get(v.base)||0)+1)
   if(v.special==='school'&&v.state!=='done')this.shuttles.set(v.base,(this.shuttles.get(v.base)||0)+1)
  }
  sendBuses(this)
  for(const [a,b] of this.lines){
   if(!this.bookings.has(b.id)&&!this.night&&this.pop)this.create(a,[{id:b.id,task:'bus'},{id:a.id,task:'bus'}],55+a.edge%5,null,'bus')
  }
  if(this.time>=(this.nextOrder??0)){this.nextOrder=this.time+4;this.freight()}
  if(!this.residents.length||this.hour<5.5||this.hour>=21)return
  const counts=this.dispatchCounts=[0,0]
  this.homeDepartures=new Set()
  for(const v of this.tracks.values())if(v.state!=='done'&&v.state!=='service'){
   counts[+!!v.walk]++
   if(v.person&&(v.state==='leaving'||v.state==='queue'))this.homeDepartures.add(v.origin.id)
  }
  if(counts[0]>=this.target&&counts[1]>=this.footTarget)return
  // Visit different buildings in the same dispatch tick, even in large towers.
  const budget=Math.min(this.residents.length,this.tracks.size<600?940:185)
  for(let i=0;i<budget;i++){
   this.cursor=(this.cursor+this.stride)%this.residents.length
   const p=this.residents[this.cursor]
   if(p.trip)continue
   this.schedule(p)
   if(p.trip&&!p.trip.walk)this.homeDepartures.add(p.home.id)
   if(counts[0]>=this.target&&counts[1]>=this.footTarget)break
  }
 }
 economy(){produce(this)}
 enter(v,index){
  v.restAt=v.restUntil=null
  v.index=index;v.leg=v.path[index];v.u=v.leg.start
  v.lane=v.targetLane=laneFor(v.path,index,v.model)
  v.next=v.path[index+1]
  v.turning=v.next?turnAt(v.leg.a,v.next.a):0
  v.pos=place(v.leg.a,v.u,v.lane)
  v.join=null;v.change=null;v.intent=null;v.wait=0
 }
 // New rules do not teleport a car. Finish a committed junction movement,
 // then change only the remaining steps of the itinerary.
 review(v){
  if(!v.next){v.held=v.checkPlan=false;return}
  if(v.join||v.passed){v.checkPlan=true;return}
  v.checkPlan=v.held=false
  const a=v.leg.a,cargo=isCargo(v)
  const invalid=v.path.slice(v.index+1).some(({a:b},j)=>
   !this.map.allowed(v.path[v.index+j].a,b)||cargo&&b.link.local)
  if(!invalid)return
  const path=this.map.route({edge:a.link.id,d:a.sign>0?v.u:a.len-v.u,direction:a.sign,evacuate:true},v.dest,v.width>2.12,v.kind==='bus'||v.special==='school',cargo)
  if(!path||path.length<2){
   v.held=true
   this.record(v,'Chờ mở đường hợp lệ')
   return
  }
  const last=path.at(-1)
  if(!v.dest.external)last.end-=Math.min(Math.max(12,v.length*1.55),(last.end-last.start)*.66)
  v.path=v.path.slice(0,v.index+1).concat(path.slice(1))
  v.next=path[1];v.turning=turnAt(a,v.next.a)
  this.record(v,'Đổi đường theo quy định mới')
 }
 // A responder stopped at the line can choose another legal exit without
 // resetting its current arc, position or the kerb manoeuvre at the destination.
 divert(v,queues){
  const a=v.leg.a,n=a.to
  let best=null,score=Infinity
  const estimate=route=>route.reduce((t,p)=>t+(p.end-p.start)*p.a.link.seconds+3,0)
  const limit=estimate(v.path.slice(v.index+1))+80
  for(const id of n.links){
   if(id===a.link.id||id===v.next.a.link.id)continue
   const link=this.map.links[id],b=link.arcs.find(o=>o.from===n)
   if(!b||link.collision||!this.map.allowed(a,b)||a.masks&&!(a.masks[Math.round(v.lane)]&turnBit(turnAt(a,b)))||
      isCargo(v)&&link.local)continue
   const route=this.map.route({edge:id,d:b.sign>0?0:b.len,direction:b.sign},v.dest,v.width>2.12,v.kind==='bus'||v.special==='school',isCargo(v))
   if(!route||route.some(p=>p.a.to===n&&p.end===p.a.len))continue
   const lane=laneFor(route,0,v.model)
   if(!gapAt(v,queues[b.id],b,lane,0,3))continue
   const t=estimate(route)
   if(t<score&&t<limit){best=route;score=t}
  }
  if(!best)return false
  const last=best.at(-1)
  if(!v.dest.external)last.end-=Math.min(Math.max(12,v.length*1.55),(last.end-last.start)*.66)
  v.path=v.path.slice(0,v.index+1).concat(best)
  v.next=best[0];v.turning=turnAt(a,v.next.a);v.turn=v.turning
  v.wait=0;v.diverted=true
  this.record(v,'Đã đổi lộ trình để tránh ùn tắc')
  return true
 }
 measure(){
  for(const a of this.map.arcs){a.waiting=0;a.maxWait=0;a.laneLoad=Array(a.link.lanes).fill(0)}
  for(const l of this.map.links){l.waiting=0;l.blockedExit=false}
  const stats=this.map.links.map(()=>({n:0,speed:0,space:0}))
  for(const v of this.cars){
   const a=stats[v.leg.a.link.id]
   if(v.speed<.55&&v.next&&!v.join){
    if(v.targetLane<v.leg.a.link.lanes)v.leg.a.laneLoad[v.targetLane]++
    v.leg.a.waiting++;v.leg.a.maxWait=Math.max(v.leg.a.maxWait,v.wait||0)
   }
   if(v.speed<.55){v.leg.a.link.waiting++;if(v.wait>7&&v.next?.a.link.load>.67)v.leg.a.link.blockedExit=true}
   a.n++;a.space+=v.length+2;a.speed+=v.speed*3.6
  }
  let slow=0
  for(const l of this.map.links){
   const {n,speed,space}=stats[l.id]
   l.count=n;l.mean=n?speed/n:l.speedLimit
   const pressure=space/Math.max(l.len*l.kind.lanes,12)
   l.load=n?clamp(pressure*.92+.62*(1-l.mean/l.speedLimit)*Math.min(n/3,1),0,1):0
   if(l.load>.6)slow++
  }
  this.slow=slow;signals(this)
 }
 advance(dt,coarse=false){
  this.sync()
  if(!dt||!this.city.rate)return
  const end=this.time+Math.min(.75,dt*this.city.rate)
  while(this.time<end-1e-6){
   const h=Math.min(coarse?.21:.1,end-this.time),old=this.time
   this.time+=h
   if(Math.floor(old/6)!==Math.floor(this.time/6)){this.economy();this.map.refresh()}
   if(Math.floor(old*2)!==Math.floor(this.time*2)){
    this.measure()
    this.dispatch()
   }
   this.step(h)
  }
 }
 step(dt){
  for(const v of this.tracks.values()){
   if(v.state==='done'){
    v.remaining-=dt
    if(v.remaining<=0)this.tracks.delete(v.id)
   }else if(v.state==='queue'||v.state==='blocked'){
    if(v.retry<=this.time)this.release(v)
   }else if(v.state==='leaving'||v.state==='parking')this.transfer(v,dt)
   else if(v.state==='service'){
    if(v.task==='admit'){
     const clinic=v.dest
     if(!clinic.available)continue
     const before=Array.from(this.tracks.values()).filter(o=>o.task==='admit'&&o.state==='service'&&o.dest.id===clinic.id&&o.stopTime<v.stopTime).length
     if(before>=Math.min(clinic.capacity,clinic.doctors)){v.waitDoctor=true;continue}
     v.waitDoctor=false
    }
    v.remaining-=dt
    if(v.remaining<=0)this.finishService(v)
   }else if(v.state==='riding'){
    const bus=this.tracks.get(v.boarded)
    if(bus)v.pos=bus.pos
   }
  }
  const queues=this.map.arcs.map(()=>[]),occupied=new Set(),crossing=new Set(),traffic=new Map(),busyMouths=new Set()
  // Request a short green window to clear the queue ahead of responders.
  const request=a=>{
   const n=a.to
   if(n.rule!=='signal'||this.time<(n.priority?.until??-Infinity)+5)return
   n.priority={id:a.link.id,from:this.time,until:this.time+12}
  }
  for(const v of this.tracks.values()){
   if(!v.urgent)continue
   if(v.state==='queue'&&v.waitEntry){
    const {a}=v.waitEntry
    request(a)
    const line=queues[a.id]
    if(line)(line.yieldAt??=[]).push(v)
   }else if(v.state==='drive'&&v.next&&v.leg.end-v.u<68&&!v.join)request(v.leg.a)
  }
  const reserve=v=>{
   const n=v.leg.a.to
   occupied.add(n)
   busyMouths.add(n.index*queues.length+v.leg.a.link.id)
   if(v.next)busyMouths.add(n.index*queues.length+v.next.a.link.id)
   if(!traffic.has(n))traffic.set(n,[])
   traffic.get(n).push({vehicle:v,turning:v.turning,a:v.leg.a,clear:v.join&&v.progress>v.length+3,lane:v.next?receiving(v):-1})
  }
  for(const v of this.cars){
   const queue=queues[v.leg.a.id]
   queue.push(v);queue.longest=Math.max(queue.longest||0,v.length)
   if(v.join||v.passed)reserve(v)
   if(v.clearance>0){v.clearance-=dt;occupied.add(v.rear);busyMouths.add(v.rear.index*queues.length+v.leg.a.link.id)}
  }
  for(const w of this.walkers){
   const c=w.crossings.find(c=>w.u<c.end-.0001)
   if(c&&w.u<c.start-.001)w.crossing=false
   w.waiting=false
   if(c&&w.u>=c.start-.001&&w.u<c.end){
    const mouth=c.node.index*queues.length+c.edge
    if(!w.crossing){
     if(!walkPhase(c.node,c.edge,this.time)||busyMouths.has(mouth)){w.waiting=true;continue}
     w.crossing=true
    }
    crossing.add(mouth)
   }
   if(w.u>=w.total){
    this.arrive(w);continue
   }
   const next=Math.min(w.total,w.u+dt*w.pace)
   const u=c&&!w.crossing?Math.min(next,c.start):next
   w.distance+=u-w.u;w.u=u;w.pos=along(w.pts,w.u)
  }
  this.walkers=this.walkers.filter(w=>w.state==='walk')
  // Serve the longest waiting movement first at unsignalised junctions.
  for(const line of queues){
   line.sort((a,b)=>b.u-a.u)
   for(const v of line)v.queueStart=v.u
   line.emergency=line.some(v=>v.urgent)
  }
  const candidates=[]
  const entrants=new Map()
  function merge(v){
   const a=v.next.a,lane=v.join?.lane??receiving(v)
   const key=a.id*10+lane
   if(entrants.has(key)||!gapAt(v,queues[a.id],a,lane,0,1.15)){
    v.speed=0;v.brake=true;return
   }
   entrants.set(key,v)
   v.rear=v.leg.a.to;v.clearance=v.length*.45/Math.max(v.speed,3)
   this.enter(v,v.index+1)
   if(v.lane!==lane){v.lane=v.targetLane=lane;v.pos=place(a,v.u,lane)}
   if(v.checkPlan)this.review(v)
  }
  for(const line of queues)for(let i=0;i<line.length;i++){
   const v=line[i]
   if(v.crash){
    const call=this.city.services?.events.find(e=>e.id===v.crash)
    if(call&&this.time-call.at<60){
     v.leg.a.link.collision=true;v.speed=0;v.brake=true;continue
    }
    v.leg.a.link.collision=false;v.crash=null
   }
   if(v.state==='leaving')continue
   const a=v.leg.a,n=a.to,l=a.link,left=v.leg.end-v.u
   if(v.join){
    const ds=Math.min(v.join.length-v.progress,dt*Math.max(3,v.speed))
    v.progress+=ds;v.distance+=ds
    v.pos=along(v.join.pts,v.progress)
    if(v.progress>=v.join.length-.001){
     merge.call(this,v)
    }
    continue
   }
   if(v.next&&!v.held&&!v.passed&&!v.diverted&&left>48&&left<220&&
      (v.next.a.link.collision||v.next.a.link.load>.91&&v.next.a.link.blockedExit)&&this.time>=(v.checkExit??0)){
    v.checkExit=this.time+8
    this.divert(v,queues)
   }
   const next=v.next?.a,control=next&&n.links.length>=3
   const driver=dynamics(v)
   let limit=l.speedLimit/3.6*v.cruise
   if(!v.urgent&&l.speedLimit<l.kind.speed)limit=Math.min(limit,l.speedLimit/3.6)
   if(v.model>=42)limit*=.81
   if(v.urgent)limit*=1.2
   const behind=line.emergency&&!v.urgent&&line.find(o=>o.urgent&&o.u<v.u&&v.u-o.u<28&&inLane(o,a,v.lane))
   if(behind&&l.lanes===1)limit=Math.max(limit,l.speedLimit/3.6)
   if(next&&l.kind.highway&&next.link.kind.role==='ramp'){
    const target=next.link.speedLimit/3.6
    limit=Math.min(limit,Math.sqrt(target*target+4.8*Math.max(0,left-8)))
   }
   if(next&&!n.freeway&&left<30&&(v.turning||n.rule==='circle'))limit=Math.min(limit,Math.max(3.2,5.4-driver.radius*.16)+left*.22)
   const ahead=place(a,Math.min(v.u+8,a.len),v.lane)
   if(Math.cos(ahead.yaw-v.pos.yaw)<.95)limit=Math.min(limit,5)
   let gap=Infinity,leader=null
   // Vehicles behind this one have not moved since the sort.
   for(let j=i-1;j>=0;j--){
    const o=line[j]
    if(o.queueStart-v.u-(line.longest+v.length)/2>=gap)break
    if(o.u<=v.u||!inLane(o,a,v.targetLane)&&!inLane(o,a,v.lane))continue
    const room=o.u-v.u-(o.length+v.length)/2+(n.rule==='merge'&&o.join?o.progress:0)
    if(room<gap){leader=o;gap=room}
   }
   // Open a gap for the station driveway. Vehicles already alongside clear it first.
   if(line.yieldAt&&!v.urgent)for(const unit of line.yieldAt){
    const q=unit.waitEntry,room=q.u-v.u-(unit.length+v.length)*.5
    if(room>1.6&&inLane(v,a,q.lane))gap=Math.min(gap,room-.7)
   }
   let desired=laneFor(v.path,v.index,v.model)
   const outer=l.lanes-1
   const leaving=a.decel&&next?.link.kind.role==='ramp'&&left<Math.min(110,a.len*.85)&&!a.masks
   if(desired>outer&&v.u>Math.min(24,a.len*.18))desired=outer
   if(leaving)desired=l.lanes
   if(v.model<15&&l.lanes>1&&!a.masks&&!v.turning&&left>45&&!l.kind.fast){
    // Bikes favour the kerb; keep a full vehicle gap when overtaking.
    desired=outer
   }
   if(l.policy.toll&&!v.urgent){
    const toll=l.len*(l.policy.rest?(a.sign>0?.27:.73):.5)
    if(Math.abs(toll-v.u)<45)limit=Math.min(limit,Math.sqrt(20+4*Math.max(0,Math.abs(toll-v.u)-7)))
   }
   const stopPoint=l.len*(l.policy.toll?(a.sign>0?.7:.3):.5)
   if(l.policy.rest&&!v.urgent&&v.leg.end>stopPoint+40&&v.leg.start<stopPoint-40){
    const before=stopPoint-v.u
    if(before>44&&before<90&&v.restAt==null&&v.id%3===0&&
      !line.some(o=>o!==v&&o.restAt!=null&&o.u<stopPoint+44)){
     v.restAt=stopPoint
    }
    if(v.restAt!=null){
     if(before>35)desired=outer
     else if(before>0&&v.lane!==outer&&!v.restUntil)v.restAt=null
     if(v.restAt!=null&&before<=45&&before>=-.01&&v.restUntil!==-1){
      limit=Math.min(limit,Math.sqrt(4*Math.max(0,before)))
      if(before<.04){
       if(!v.restUntil){v.restUntil=this.time+7;this.record(v,'Dừng nghỉ trên cao tốc')}
       if(this.time>=v.restUntil&&gapAt(v,line,a,outer,v.u,12)){limit=3;v.restUntil=-1}
      }
     }
    }
   }else v.restAt=null
   // A reservation follows the front car of a queue. Never let a car
   // behind it lock the same receiving lane while both are stationary.
   if(n.rule==='merge'&&v.passed&&leader&&!leader.join&&!leader.passed&&v.speed<.5)v.passed=false
   if((l.lanes>1||a.accel||leaving)&&v.lane===v.targetLane&&!v.passed){
    let choice=v.targetLane
    if(behind&&left>28&&v.lane<=outer){
     for(const j of [choice+1,choice-1])if(j>=0&&j<l.lanes&&gapAt(v,line,a,j,v.u,8)){choice=j;break}
    }
    else if(v.restAt!=null)choice=outer
    else if(desired>outer||choice>outer)choice=desired
    else if((a.masks||l.kind.highway&&next?.link.kind.role==='ramp'&&left<230)&&next)choice=desired
    else if(left>39&&leader&&gap<14&&leader.speed<limit*.76){
     for(const side of [-1,1]){
      const j=choice+side
      if(j>=0&&j<l.lanes&&gapAt(v,line,a,j,v.u,12)){choice=j;break}
     }
    }else if(left<32+24*Math.abs(choice-desired)||!leader)choice=desired
    choice=v.lane+Math.sign(choice-v.lane)
    if(choice!==v.lane&&gapAt(v,line,a,choice,v.u,6)){
     if(v.intent!==choice){v.intent=choice;v.indicateAt=this.time}
     else if(this.time-v.indicateAt>=.55&&!line.some(o=>o.u<v.u&&inLane(o,a,choice)&&v.u-o.u<(v.length+o.length)*.5+Math.max(6,o.speed*1.3))){
      startChange(v,choice,left)
      if(v.change)v.intent=null
     }
    }else v.intent=null
   }
   const laneDiff=v.targetLane-v.lane
   v.turn=laneDiff?Math.sign(laneDiff):v.intent!=null?Math.sign(v.intent-v.lane):left<(l.kind.highway?110:25)?(n.freeway&&l.kind.role==='ramp'?-1:v.turning):0

   if(leader)limit=Math.min(limit,safeSpeed(gap,v.speed,leader.speed,driver))
   const stop=Math.min((v.leg.end-v.leg.start)*.62,3.8+v.length*.5)
   const red=control&&!(n.slip&&v.turning>0&&v.lane===l.lanes-1)&&lightState(n,l.id,this.time)!=='green'&&n.rule==='signal'
   const stopAt=left-stop
   const gated=(control||v.held)&&!v.passed
   // On a late change of regulations a car may already be at the line.
   // Take a permitted detour from its actual lane, never slide into a gap.
   if(gated&&a.masks&&!v.change&&!v.held&&!(a.masks[v.lane]&turnBit(v.turning))&&stopAt<2){
    if(this.divert(v,queues))continue
    v.held=true
    this.record(v,'Làn hiện tại không còn hướng đi hợp lệ')
   }
   if(gated&&stopAt<(n.rule==='merge'?Math.max(28,v.speed*2.1):v.turning?3:13)&&(!leader||n.rule==='merge'&&leader.join&&gap>14)){
    if(stopAt<.75)v.wait+=dt
    if(!v.held&&!v.diverted&&v.wait>=(next.link.collision?4:v.urgent?20:35)&&this.time>=(v.checkExit??0)&&
       (next.link.collision||!gapAt(v,queues[next.id],next,receiving(v),0,3))){
     v.checkExit=this.time+6
     if(this.divert(v,queues))continue
    }
    const base=n.index*queues.length
    if(!v.held&&!red&&(!a.masks||a.masks[v.targetLane]&turnBit(v.turning))&&!crossing.has(base+l.id)&&!crossing.has(base+next.link.id))candidates.push(v)
   }
   if(gated&&!(n.rule==='merge'&&stopAt>Math.max(24,v.speed*1.7)))limit=Math.min(limit,Math.sqrt(6*Math.max(0,stopAt)))
   if(!next&&!v.dest?.external&&left<18)limit=Math.min(limit,Math.sqrt(5*left+17))
   v.brake=limit<v.speed-.32||limit<.5
   v.speed=Math.max(0,v.speed+clamp(limit-v.speed,-driver.brake*dt,driver.accel*dt))
   const ds=Math.max(0,Math.min(left,v.speed*dt,gap-1.05,v.restAt!=null&&v.restUntil!==-1?Math.max(0,v.restAt-v.u):Infinity,gated?stopAt:Infinity))
   v.speed=ds/dt;v.u+=ds;v.distance+=ds
   if(l.policy.toll&&!v.urgent){
    const toll=l.len*(l.policy.rest?(a.sign>0?.27:.73):.5)
    if(v.u>=toll&&v.u-ds<toll){
     const fee=isCargo(v)?.06:v.model<15?.005:.025
     if(this.city.managed)this.city.cash+=fee
     l.collected=(l.collected||0)+fee
     this.record(v,'Qua trạm phí · '+Math.round(fee*1000)+' nghìn ₫')
    }
   }
   steer(v,ds)
   if(v.restAt!=null){
    const f=v.u-v.restAt
    if(Math.abs(f)<36){
     v.pos=place(a,v.u,v.lane)
     const t=clamp((36-Math.abs(f))/31,0,1),k=t*t*(3-2*t)
     const x=l.kind.walk+3+l.step/2
     v.pos.x+=a.sign*v.pos.nx*x*k;v.pos.z+=a.sign*v.pos.nz*x*k
     v.pos.yaw+=Math.atan(Math.sign(f)*x*6*t*(1-t)/31)
     v.turn=f<0?1:-1
    }else if(f>=36)v.restAt=null
   }
   if(v.passed)occupied.add(n)
   if(v.u>=v.leg.end-.001){
    if(!next){this.arrive(v);continue}
    const nextLane=receiving(v)
    if(!gapAt(v,queues[next.id],next,nextLane,0,1.6)){v.speed=0;v.brake=true;continue}
    v.join=connector(a,v.lane,next,nextLane,driver.radius)
    v.join.lane=nextLane
    v.passed=false;v.progress=0;v.speed=clamp(v.speed,3,n.rule==='merge'?Math.min(l.speedLimit,next.link.speedLimit)/3.6:v.turning?6:12)
    if(v.join.length<.05)merge.call(this,v)
    else occupied.add(n)
   }
  }
  const priority=v=>v.urgent?1000:Math.min(120,v.wait)+(v.leg.a.link.policy.priority?9:0)+(v.leg.a.to.freeway&&v.leg.a.link.kind.highway?7:0)
  candidates.sort((a,b)=>priority(b)-priority(a)||a.id-b.id)
  for(const v of candidates){
   const n=v.leg.a.to,next=v.next.a,lane=receiving(v)
   // Independent straight movements can share a green phase, never a receiving lane.
   if(n.rule==='merge'&&v.leg.a.link.kind.role==='ramp'&&!v.urgent){
    const approaching=n.links.flatMap(i=>this.map.links[i].arcs.filter(a=>a.to===n&&a.link.kind.highway))
    if(approaching.some(a=>queues[a.id].some(o=>o.next?.a===next&&!o.join&&o.speed>1&&
       (o.leg.end-o.u)/o.speed<(v.wait>12?1.4:3.5)&&o.targetLane===lane)))continue
   }
   // The two carriageways of a freeway do not cross. A joining vehicle
   // reserves its receiving lane without blocking unrelated flows.
   const independent=n.rule==='merge'&&traffic.has(n)&&traffic.get(n).every(other=>{
    const car=other.vehicle
    if(other.a===v.leg.a&&!car.join&&car.u<v.u)return true
    if(car.next?.a!==next)return other.a!==v.leg.a||Math.abs(car.targetLane-v.targetLane)>=1||other.clear
    if(lane!==other.lane)return other.a!==v.leg.a||Math.abs(car.targetLane-v.targetLane)>=1||other.clear
    return other.a===v.leg.a&&car.join&&car.progress>(car.length+v.length)*.5+Math.max(v.speed*1.2,8)
   })
   const opposing=n.rule==='signal'&&!v.turning&&traffic.has(n)&&traffic.get(n).every(other=>
     !other.turning&&(other.a===v.leg.a?lane!==other.lane||other.clear:
      Math.cos(v.leg.a.endYaw-other.a.endYaw)<-.985))
   // Do not commit until the whole vehicle can fit beyond the crossing.
   if(queues[next.id].some(o=>o!==v&&inLane(o,next,lane)&&o.speed<1.2&&o.u<o.length*.5+v.length+3))continue
   if(occupied.has(n)&&!opposing&&!independent||entrants.has(next.id*10+lane)||!gapAt(v,queues[next.id],next,lane,0,Math.max(3,v.length*.5+1.5)))continue
   recordPass(v.leg.a,this.time,v.wait||0)
   v.passed=true;reserve(v)
  }
  this.cars=this.cars.filter(v=>v.state==='drive'||v.state==='leaving')
 }
}
