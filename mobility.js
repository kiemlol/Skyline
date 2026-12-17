import {urbanDefaults,accessNetwork,reserveBays,parkingFor,transitPlan,sendBuses} from './access.js'
import {dynamics,safeSpeed,signals} from './driving.js'
import {startChange,steer} from './steering.js'
import {boundaries,intensity,regional} from './regional.js'
import {connect,taxes} from './utilities.js'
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
const inLane=(v,a,lane)=>v.leg.a===a&&(Math.abs(v.lane-lane)<.8||v.targetLane===lane||v.change?.from===lane)
const gapAt=(v,others,a,lane,u,margin)=>!others.some(o=>o!==v&&inLane(o,a,lane)&&Math.abs(o.u-u)<(v.length+o.length)*.5+margin)
const laneFor=(path,i,model)=>{
 const {a}=path[i],next=path[i+1]?.a
 if(!next&&a.link.type!==4)return a.link.lanes-1
 const turn=next?turnAt(a,next):0
 if(turn<0)return 0
 if(turn>0||model<15)return a.link.lanes-1
 // Spread straight movements across the usable lanes, keeping heavy vehicles right.
 return model>=42?Math.max(0,a.link.lanes-1-model%2):model%a.link.lanes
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
   const eligible=this.map.links.filter(l=>l.len>54&&l.type>0&&l.type!==4)
   this.autoStops=eligible.filter(l=>l.id%5===1||l.type>=2).map(l=>({
    edge:l.id,d:l.len*.38,side:1,bus:true,name:'Trạm xe buýt '+(l.id+1),id:'b'+l.a.id+'_'+l.b.id}))

   const perimeter=this.map.links.filter(l=>l.len>30&&l.type!==4&&!l.pts.some(p=>p.wet)).sort((a,b)=>Math.min(a.a.x,a.b.x)-Math.min(b.a.x,b.b.x))
   this.gates=[]
   for(const [l,west] of [[perimeter[0],true],[perimeter.at(-1),false]])if(l){
    this.gates.push({edge:l.id,d:(l.a.x<l.b.x)===west?12:l.len-12,side:1,gate:true,name:west?'Cửa ngõ Tây':'Cửa ngõ Đông',id:west?'west':'east'})
   }
  }
  const period=Math.floor(this.time/10)
  if(!changed&&this.revision===c.district.revision&&period===this.lastPeriod)return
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
  this.population()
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
   if(s.running===false||s.id===home.id||s.component!==home.component)continue
   // Shops with a queue longer than their current stock are less attractive.
   const available=this.stock.get(s.id)-(this.buyers.get(s.id)||0)
   const d=distance(s.point,home.point)
   const preferred=person&&person.id%7===0&&s.zone===5
   const score=d*(preferred?.44:1)+(available>0?0:140-available*18)
   if(score<cost){best=s;cost=score}
  }
  return best
 }
 freight(){
  const jobs=[...this.tracks.values()].filter(v=>v.kind==='freight'&&v.state!=='done')
  const limit=Math.min(48,Math.ceil(this.shops.length/5)+Math.ceil(this.factories.length/20))
  if(jobs.length>=limit||!this.gates.length)return
  const demand=this.shops.filter(b=>this.stock.get(b.id)<=5&&!this.wanted.has(b.id))
  const access=b=>Math.min(...this.gates.map(g=>distance(g.point,b.point)))
  demand.sort((a,b)=>this.stock.get(a.id)-this.stock.get(b.id))
  // Among equally urgent requests, give one slot to the closest border shop.
  if(demand.length){
   const nearGate=demand.reduce((best,b)=>this.stock.get(b.id)===this.stock.get(best.id)&&access(b)<access(best)?b:best)
   demand.splice(demand.indexOf(nearGate),1);demand.unshift(nearGate)
  }
  const free=f=>this.stock.get(f.id)-(this.reserved.get(f.id)||0)
  const busy=new Set(jobs.map(v=>v.plan[0].id))
  const near=(list,a)=>list.filter(b=>b.component===a.component).sort((x,y)=>distance(a.point,x.point)-distance(a.point,y.point))
  const viable=(a,b)=>a.id===b.id||!!this.map.route(a,b)
  const order=(depot,source,clients,type)=>{
   if(!depot||!source||!clients.length||!viable(depot,source)||!viable(source,clients[0]))return
   if(clients[1]&&!viable(clients[0],clients[1]))clients.pop()
   if(!viable(clients.at(-1),depot))return
   const units=4*clients.length
   const plan=[{id:source.id,task:'load'},...clients.map(b=>({id:b.id,task:b.gate?'export':'drop'})),{id:depot.id,task:'return'}]
   const v=this.create(depot,plan,type==='export'?50+this.seq%5:42+this.seq%8,null,'freight',
    {units,merchant:type,order:this.seq+1})
   busy.add(source.id)
   if(!source.gate)this.reserved.set(source.id,(this.reserved.get(source.id)||0)+units)
   for(const b of clients)if(!b.gate)this.wanted.set(b.id,4)
   jobs.push(v);return true
  }
  const budget=Math.min(limit,jobs.length+8)
  const surplus=this.factories.filter(f=>free(f)>=12&&!busy.has(f.id))
  if(surplus.length&&(!demand.length||limit>2)&&jobs.filter(v=>v.merchant==='export').length<Math.ceil(limit*.14)){
   const pair=this.gates.map(g=>[g,near(surplus,g)[0]]).filter(x=>x[1]).sort(([a,b],[c,d])=>distance(a.point,b.point)-distance(c.point,d.point))[0]
   if(pair)order(pair[1],pair[1],[pair[0]],'export')
  }
  if(!demand.length)return
  const offset=this.freightCursor++%demand.length
  for(let j=0;j<Math.min(demand.length,32)&&jobs.length<budget;j++){
   const b=demand[(j+offset)%demand.length]
   if(this.wanted.has(b.id))continue
   const factories=near(this.factories.filter(f=>free(f)>=4&&!busy.has(f.id)),b)
   const gate=near(this.gates,b)[0],f=factories[0]
   const source=!gate||f&&(busy.has(gate.id)||distance(f.point,b.point)<distance(gate.point,b.point)*1.35+40)?f:gate
   if(!source||busy.has(source.id))continue
   const second=near(demand.filter(s=>s!==b&&!this.wanted.has(s.id)),b).find(c=>distance(c.point,b.point)<350)
   const clients=second&&(source.gate||free(source)>=8)?[b,second]:[b]
   const yard=source.gate?source:near(this.factories,source).find(f=>f!==source&&distance(f.point,source.point)<180)||gate||source
   if(!order(yard,source,clients,source.gate?'import':'delivery')&&yard!==source)order(source,source,[b],'delivery')
  }
 }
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
 economy(){
  for(const f of this.factories){
   const staff=this.staff.get(f.id)||0
   if(!staff||f.running===false)continue
   const made=Math.min(80-this.stock.get(f.id),Math.ceil(staff*f.site.level*(f.full?.5:1)))
   taxes(this,2,made*.1)
   this.stock.set(f.id,this.stock.get(f.id)+made);this.totals.produced+=made
  }
 }
 enter(v,index){
  v.index=index;v.leg=v.path[index];v.u=v.leg.start
  v.lane=v.targetLane=laneFor(v.path,index,v.model)
  v.next=v.path[index+1]
  v.turning=v.next?turnAt(v.leg.a,v.next.a):0
  v.pos=place(v.leg.a,v.u,v.lane)
  v.join=null;v.change=null;v.intent=null;v.wait=0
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
   if(!b)continue
   const route=this.map.route({edge:id,d:b.sign>0?0:b.len,direction:b.sign},v.dest,v.width>2.12)
   if(!route||route.some(p=>p.a.to===n&&p.end===p.a.len))continue
   const lane=laneFor(route,0,v.model)
   if(!gapAt(v,queues[b.id],b,lane,0,3))continue
   const t=estimate(route)
   if(t<score&&t<limit){best=route;score=t}
  }
  if(!best)return false
  const last=best.at(-1)
  last.end-=Math.min(Math.max(12,v.length*1.55),(last.end-last.start)*.66)
  v.path=v.path.slice(0,v.index+1).concat(best)
  v.next=best[0];v.turning=turnAt(a,v.next.a);v.turn=v.turning
  v.wait=0;v.diverted=true
  this.record(v,'Đã đổi lộ trình để tránh ùn tắc')
  return true
 }
 measure(){
  for(const l of this.map.links){l.waiting=0;l.blockedExit=false}
  const stats=this.map.links.map(()=>({n:0,speed:0,space:0}))
  for(const v of this.cars){
   const a=stats[v.leg.a.link.id]
   if(v.speed<.55){v.leg.a.link.waiting++;if(v.wait>7&&v.next?.a.link.load>.67)v.leg.a.link.blockedExit=true}
   a.n++;a.space+=v.length+2;a.speed+=v.speed*3.6
  }
  let slow=0
  for(const l of this.map.links){
   const {n,speed,space}=stats[l.id]
   l.count=n;l.mean=n?speed/n:l.kind.speed
   const pressure=space/Math.max(l.len*l.kind.lanes,12)
   l.load=n?clamp(pressure*.92+.62*(1-l.mean/l.kind.speed)*Math.min(n/3,1),0,1):0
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
   traffic.get(n).push({turning:v.turning,a:v.leg.a,clear:v.join&&v.progress>v.length+3,lane:v.next?laneFor(v.path,v.index+1,v.model):-1})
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
   const a=v.next.a,lane=laneFor(v.path,v.index+1,v.model)
   const key=a.id*10+lane
   if(entrants.has(key)||!gapAt(v,queues[a.id],a,lane,0,1.15)){
    v.speed=0;v.brake=true;return
   }
   entrants.set(key,v)
   v.rear=v.leg.a.to;v.clearance=v.length*.45/Math.max(v.speed,3)
   this.enter(v,v.index+1)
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
   const next=v.next?.a,control=next&&n.links.length>=3
   const driver=dynamics(v)
   let limit=l.kind.speed/3.6*v.cruise
   if(v.model>=42)limit*=.81
   if(v.urgent)limit*=1.2
   const behind=line.emergency&&!v.urgent&&line.find(o=>o.urgent&&o.u<v.u&&v.u-o.u<28&&inLane(o,a,v.lane))
   if(behind&&l.lanes===1)limit=Math.max(limit,l.kind.speed/3.6)
   if(next&&left<30&&(v.turning||n.rule==='circle'))limit=Math.min(limit,Math.max(3.2,5.4-driver.radius*.16)+left*.22)
   const ahead=place(a,Math.min(v.u+8,a.len),v.lane)
   if(Math.cos(ahead.yaw-v.pos.yaw)<.95)limit=Math.min(limit,5)
   let gap=Infinity,leader=null
   // Vehicles behind this one have not moved since the sort.
   for(let j=i-1;j>=0;j--){
    const o=line[j]
    if(o.queueStart-v.u-(line.longest+v.length)/2>=gap)break
    if(o.u<=v.u||!inLane(o,a,v.targetLane)&&!inLane(o,a,v.lane))continue
    const room=o.u-v.u-(o.length+v.length)/2
    if(room<gap){leader=o;gap=room}
   }
   // Open a gap for the station driveway. Vehicles already alongside clear it first.
   if(line.yieldAt&&!v.urgent)for(const unit of line.yieldAt){
    const q=unit.waitEntry,room=q.u-v.u-(unit.length+v.length)*.5
    if(room>1.6&&inLane(v,a,q.lane))gap=Math.min(gap,room-.7)
   }
   const desired=laneFor(v.path,v.index,v.model)
   if(l.lanes>1&&v.lane===v.targetLane){
    let choice=v.targetLane
    if(behind&&left>15){
     for(const lane of [choice+1,choice-1])if(lane>=0&&lane<l.lanes&&gapAt(v,line,a,lane,v.u,5)){choice=lane;break}
    }else if(left>39&&leader&&gap<14&&leader.speed<limit*.76){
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
   v.turn=laneDiff?Math.sign(laneDiff):v.intent!=null?Math.sign(v.intent-v.lane):left<25?v.turning:0

   if(leader)limit=Math.min(limit,safeSpeed(gap,v.speed,leader.speed,driver))
   const stop=Math.min((v.leg.end-v.leg.start)*.62,3.8+v.length*.5)
   const red=control&&lightState(n,l.id,this.time)!=='green'&&n.rule==='signal'
   const stopAt=left-stop
   const gated=control&&!v.passed
   if(gated&&stopAt<(v.turning?3:13)&&!leader){
    if(stopAt<.75)v.wait+=dt
    if(!v.diverted&&v.wait>=(v.urgent?20:46)&&this.time>=(v.checkExit??0)&&
       !gapAt(v,queues[next.id],next,laneFor(v.path,v.index+1,v.model),0,3)){
     v.checkExit=this.time+6
     if(this.divert(v,queues))continue
    }
    const base=n.index*queues.length
    if(!red&&!crossing.has(base+l.id)&&!crossing.has(base+next.link.id))candidates.push(v)
   }
   if(gated)limit=Math.min(limit,Math.sqrt(6*Math.max(0,stopAt)))
   if(!next&&left<18)limit=Math.min(limit,Math.sqrt(5*left+17))
   v.brake=limit<v.speed-.32||limit<.5
   v.speed=Math.max(0,v.speed+clamp(limit-v.speed,-driver.brake*dt,driver.accel*dt))
   const ds=Math.max(0,Math.min(left,v.speed*dt,gap-1.05,gated?stopAt:Infinity))
   v.speed=ds/dt;v.u+=ds;v.distance+=ds
   steer(v,ds)
   if(v.passed)occupied.add(n)
   if(v.u>=v.leg.end-.001){
    if(!next){this.arrive(v);continue}
    const nextLane=laneFor(v.path,v.index+1,v.model)
    if(!gapAt(v,queues[next.id],next,nextLane,0,1.6)){v.speed=0;v.brake=true;continue}
    v.join=connector(a,v.lane,next,nextLane,driver.radius)
    v.passed=false;v.progress=0;v.speed=clamp(v.speed,3,v.turning?6:12)
    if(v.join.length<.05)merge.call(this,v)
    else occupied.add(n)
   }
  }
  candidates.sort((a,b)=>Number(!!b.urgent)-Number(!!a.urgent)||b.wait-a.wait||a.id-b.id)
  for(const v of candidates){
   const n=v.leg.a.to,next=v.next.a,lane=laneFor(v.path,v.index+1,v.model)
   // Independent straight movements can share a green phase, never a receiving lane.
   const opposing=n.rule==='signal'&&!v.turning&&traffic.has(n)&&traffic.get(n).every(other=>
     !other.turning&&(other.a===v.leg.a?lane!==other.lane||other.clear:
      Math.cos(v.leg.a.endYaw-other.a.endYaw)<-.985))
   if(occupied.has(n)&&!opposing||entrants.has(next.id*10+lane)||!gapAt(v,queues[next.id],next,lane,0,Math.max(3,v.length*.5+1.5)))continue
   v.passed=true;reserve(v)
  }
  this.cars=this.cars.filter(v=>v.state==='drive'||v.state==='leaving')
 }
}
