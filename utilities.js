import {assets,blankAccounts,keyRoad} from './civic-data.js'
import {nearestPoint} from './lanes.js'
import {distance} from './roads.js'
export const clamp=(n,a=0,b=1)=>Math.max(a,Math.min(b,n))
export const sum=(a,f)=>a.reduce((s,i)=>s+f(i),0)
const role=b=>assets[b.kind].group
export const roadKey=keyRoad
// Power and water share the road corridor, but switches belong to separate networks.
function islands(map,cuts,prop){
 const omit=new Set(cuts),groups=[]
 for(const l of map.links)l[prop]=null
 for(const l of map.links){
  if(l[prop])continue
  const grid={nodes:[],plants:[],load:0,cap:0,id:groups.length}
  groups.push(grid)
  l[prop]=grid
  if(omit.has(keyRoad(l))){grid.off=true;continue}
  const stack=[l]
  while(stack.length){
   const cur=stack.pop()
   for(const n of [cur.a,cur.b])for(const i of n.links){
    const next=map.links[i]
    if(next[prop]||omit.has(keyRoad(next)))continue
    next[prop]=grid;stack.push(next)
   }
  }
 }
 return groups
}
export function shore(field,p){
 // Real DEM, water surface at zero. Find a bank within the intake pipe's 450 m reach.
 for(let r=16;r<=450;r+=16)for(let j=0;j<32;j++){
  const x=p.x+r*Math.cos(j*Math.PI/16),z=p.z+r*Math.sin(j*Math.PI/16)
  if(field.sample(x/1000,z/1000)<=0)return {x,z,r}
 }
}
export function connect(m){
 const c=m.city,s=c.services
 m.plants=[]
 if(!s)return
 for(const site of c.district.facilities){
  const {b,front}=site,edge=front.edge,l=m.map.links[edge],a=assets[b.kind]
  if(!l)continue
  const f={id:-b.id,b,kind:b.kind,site,zone:9,name:a.name+' #'+b.id,edge,side:front.side,
   d:clamp(nearestPoint(l,site).d,3,l.len-3),slots:0,meta:a,capacity:0}
  if(b.kind==='pump')f.intake=site.intake??(site.intake=shore(c.field,site)||false)
  m.plants.push(f);m.addresses.set(f.id,f)
 }
}
function feed(g,capacity,key){
 let left=g.off?0:Math.max(0,capacity)
 g.cap=left
 for(const a of g.nodes){
  const need=a[key+'Need']
  a[key]=need<=left
  if(a[key])left-=need
  if(!a.meta)a.site[key]=a[key]
 }
 g.used=g.cap-left
}
export function utilities(m,dt=0){
 const s=m.city.services,day=dt/720,night=m.hour<6||m.hour>18.5
 const e=islands(m.map,s.cuts[0],'electricGrid'),w=islands(m.map,s.cuts[1],'pipeGrid')
 const u=m.utilities={e,w,power:0,watts:0,water:0,lit:0,wet:0,sewage:0,clean:0,count:0,bins:0,
  demand:0,reserve:0,expense:0,workers:0,night,pressure:0,unsafe:0,capacity:0,produced:0}
 const sites=[...m.addresses.values()]
 // Essential facilities first, then homes and commerce before heavy industry.
 sites.sort((a,b)=>(a.meta?-1:a.zone)-(b.meta?-1:b.zone)||a.id-b.id)
 for(const f of m.plants){
  const a=f.meta,b=f.b,l=m.map.links[f.edge]
  f.active=!b.off&&s.budget[a.group]>0
  f.ratio=f.active?s.budget[a.group]/100:0
  f.workers=Math.round(a.staff*f.ratio)
  f.doctors=a.group===3?Math.ceil(f.workers/10):0
  f.fleet=f.ratio?Math.ceil(a.fleet*f.ratio):0
  f.capacity=a.cap*f.ratio
  if(f.kind==='wind')f.capacity*=.6+.33*Math.sin(m.time/83+b.id)
  if(f.kind==='solar')f.capacity*=Math.max(0,Math.sin((m.hour-6)*Math.PI/12))
  if(f.kind==='pump'&&!f.intake)f.capacity=0
  l.electricGrid.plants.push(f);l.pipeGrid.plants.push(f)
  u.expense+=f.workers*.29+a.cost*(b.off?.0004:.0019*f.ratio)
  u.workers+=f.workers
 }
 for(const a of sites){
  const l=m.map.links[a.edge],p=l.electricGrid,q=l.pipeGrid
  const n=m.households.get(a.id)||0,volume=a.site.w*a.site.d*a.floors||0
  a.powerNeed=a.meta?(a.meta.group===0?0:Math.ceil(a.meta.staff*5*a.ratio)):
   Math.ceil(1+n*(night?.92:.52)+volume*(a.zone===6?1.35:a.zone>=4?.49:.08)*(night?.55:1))
  a.waterNeed=a.meta?(a.meta.group<=1?0:Math.ceil(a.meta.staff*.22*a.ratio)):
   Math.ceil(n*.14+volume*(a.zone===6?.15:.019))
  p.load+=a.powerNeed;q.load+=a.waterNeed;p.nodes.push(a);q.nodes.push(a)
 }
 for(const g of e){
  const watts=sum(g.plants,f=>role(f.b)===0&&f.kind!=='substation'?f.capacity:0)
  const transmit=sum(g.plants,f=>f.kind==='substation'?f.capacity:0)
  // Small generators can supply their local feeder without a transmission station.
  feed(g,Math.min(watts,3500+transmit),'power')
  u.watts+=g.load;u.power+=g.cap;u.produced+=watts
 }
 for(const f of m.plants)if(!f.power&&f.meta.group>0&&f.kind!=='tower')f.capacity=0
 for(const g of w){
  const cap=k=>sum(g.plants,f=>f.kind===k?f.capacity:0)
  const towers=g.off?[]:g.plants.filter(f=>f.kind==='tower'&&f.active)
  const pump=cap('pump'),purify=cap('filter'),made=Math.min(pump,purify)
  g.raw=pump;g.clean=purify
  let flow=made
  for(const f of towers){
   const b=f.b
   if(flow<g.load){
    const rate=Math.min(g.load-flow,f.capacity*4,b.store/Math.max(day,1/720))
    b.store=Math.max(0,b.store-rate*day);flow+=rate
   }else if(flow>g.load){
    const rate=Math.min(flow-g.load,Math.max(0,1600-b.store)/Math.max(day,1/720))
    b.store+=rate*day;flow-=rate
   }
   u.reserve+=b.store
  }
  feed(g,flow,'water')
  const waste=g.used*.82,treated=Math.min(waste,cap('sewage'))
  g.spill=waste-treated
  g.quality=100
  for(const f of g.plants)if(f.intake&&f.capacity){
   for(const [x,z,dose] of s.pollution)g.quality-=dose*clamp(1-distance(f.intake,{x,z})/500)*.56
  }
  g.quality=clamp(g.quality,0,100)
  if(day&&g.spill>0&&s.pulse%3===0){
   const src=g.plants.find(f=>f.kind==='sewage')?.site||g.nodes.find(a=>a.waterNeed>0)?.site
   if(src&&s.pollution.length<140)s.pollution.push([src.x,src.z,Math.min(70,g.spill*day*.3)])
  }
  u.demand+=g.load;u.water+=g.cap;u.sewage+=waste;u.clean+=treated
 }
 if(day)s.pollution=s.pollution.filter(p=>{p[1]-=dt*1.4;p[2]*=Math.exp(-dt/96);return p[2]>.01&&p[1]>-31000})
 const alert=new Set(s.events.filter(v=>v.kind==='fire').map(v=>v.site))
 s.damage=(s.damage||[]).filter(([id,until])=>m.addresses.has(id)&&(alert.has(id)||until>m.time))
 const damage=new Map(s.damage.map(([id,,level])=>[id,level]))
 for(const a of sites){
  if(a.meta){
   if(!a.water&&a.meta.group>1)a.capacity=0
   a.available=a.active&&a.capacity>0
   continue
  }
  u.count++;u.lit+=Number(a.power);u.wet+=Number(a.water)
  const quality=m.map.links[a.edge].pipeGrid.quality
  a.dirty=quality<70
  a.polluted=m.plants.some(f=>f.kind==='dump'&&f.b.store>0&&distance(f.point,a.point)<Math.min(190,65+f.b.store))
  u.unsafe+=Number(a.dirty)
  a.burning=alert.has(a.id)
  a.site.ruined=damage.get(a.id)||0
  a.running=a.power&&a.water&&!a.burning&&!a.site.ruined&&!a.firm?.closed
  a.site.inService=a.running
  const amount=Math.min(800,(m.bins.get(a.id)??(m.city.showcase?20+a.id%48:0))+day*(1+(m.households.get(a.id)||0)*.9+a.site.w*a.site.d*(a.zone===6?2.4:.34)))
  m.bins.set(a.id,amount)
  a.full=amount>105
  Object.assign(a.site,{full:a.full,polluted:a.polluted,dirty:a.dirty})
  u.bins+=amount
  if(a.full)u.pressure++
 }
 for(const f of m.plants)if(f.meta.group===2&&f.available&&f.kind!=='dump'){
  const done=Math.min(f.b.store,f.capacity*day)
  f.b.store-=done
  if(f.kind==='recycle')s.totals.recycled+=done
 }
 m.city.district.night=night
 const key=[s.damage.join(),night,u.lit,u.count,s.cuts[0].join(),u.power].join('/')
 if(m.lightKey!==key){m.lightKey=key;m.city.district.lightRevision=(m.city.district.lightRevision||0)+1}
}
export function book(s,field,amount,c){
 s.ledger[field]+=amount
 if(c.managed)c.cash=Math.max(0,c.cash+(field==='income'?amount:-amount))
}
export function taxes(m,i,base){
 const s=m.city.services
 if(s)book(s,'income',base*s.rates[i]/100,m.city)
}
export function loan(c,amount){
 const s=c.services
 if(!c.managed||!Number.isFinite(amount)||amount===0||s.debt+amount>30000||s.debt+amount<0||c.cash+amount<0)return false
 s.debt+=amount;c.cash+=amount
 return true
}
export function accounts(m,dt){
 const c=m.city,s=c.services
 if(s.prevDay!==m.day){
  if(s.prevDay>=0){
   s.history.push({...s.ledger,day:s.prevDay})
   if(s.history.length>365)s.history.shift()
   s.ledger=blankAccounts()
  }
  s.prevDay=m.day
 }
 // Road upkeep is already withdrawn by City.tick.
 s.ledger.expense+=c.upkeep*dt/720
 book(s,'expense',m.utilities.expense*dt/720,c)
 book(s,'interest',s.debt*.0008*dt/720,c)
 if(c.managed&&!c.cash)c.rate=0
}
