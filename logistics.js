import {distance} from './roads.js'
import {road,footprint} from './access.js'
import {sample} from './lanes.js'
import {entrance} from './footpaths.js'
import {shore,book} from './utilities.js'
import {goods,expense,revenue} from './market.js'

// Price in millions, interval in simulated seconds, inbound capacity per call.
export const hubs={
 tien:['Cảng Tiên Sa',3800,76,24],lien:['Cảng Liên Chiểu',4600,90,36],
 air:['Sân bay Đà Nẵng',7200,50,12],rail:['Ga hàng hóa',2300,65,18],
 depot:['Kho trung chuyển',640,0,0],park:['Công viên',160,0,0]
}
export function buildHub(m,p,kind,seed=false){
 const hit=road(m,p),e=m.market,c=m.city
 if(!hit||hit.l.len<50)return 'Chọn đường trên đất liền dài ít nhất 50 m'
 const {l,o,side,d}=hit
 const [,cost]=hubs[kind]
 if(e.hubs.length>=128)return 'Tối đa 128 cơ sở'
 if(c.managed&&c.cash<cost)return 'Không đủ ngân sách'
 if(!['park','depot','rail'].includes(kind)&&e.hubs.some(h=>h.kind===kind))return 'Công trình này đã có trong thành phố'
 if([...e.hubs,...m.urban.sites].some(h=>distance(h,o)<32))return 'Quá gần công trình giao thông khác'
 const center=sample(l,d,side*(l.kind.width/2+8))
 if(footprint(c,l,d,side).some(q=>q.zone||q.facility)||c.field.sample(center.x/1000,center.z/1000)<=0)return 'Chọn phía có đất trống, chưa quy hoạch'
 let berth
 if(kind==='tien'||kind==='lien'){
  berth=shore(c.field,center)
  if(!berth||berth.r>180)return 'Cần đường cách mép nước tối đa 180 m'
 }
 if(!seed){
  if(c.services)book(c.services,'capital',cost,c)
  else if(c.managed)c.cash-=cost
 }
 e.hubs.push({id:'l'+e.next++,kind,x:o.x,z:o.z,side,stock:Array(6).fill(0),out:0,calls:0,volume:0,start:m.time,berth})
 if(!seed){m.accessRev++;c.rev++;m.lastPeriod=-Infinity;m.sync()}
 return null
}
export function seedTrade(m){
 for(const [kind,x,z] of [['depot',6425,-641],['park',6475,-641],['rail',6028,-513],['air',9153,-1025]]){
  buildHub(m,{x,z},kind,true)
 }
}
export function connectHubs(m){
 m.docks=[]
 for(const hub of m.market.hubs){
  const hit=road(m,hub)
  if(!hit||distance(hit.o,hub)>6)continue
  const {l,d}=hit,side=hub.side
  const a={hub,id:hub.id,kind:hub.kind,name:hubs[hub.kind][0]+' #'+hub.id.slice(1),edge:l.id,side,d,component:l.component}
  a.point=entrance(m.map,a);a.center=sample(l,d,side*(l.kind.width/2+8))
  a.gate=!!hubs[a.kind][2]
  for(const p of footprint(m.city,l,d,side))p.facility=a.id
  m.city.district.parking=true
  if(a.kind!=='park')m.places.set(a.id,a)
  m.docks.push(a)
 }
}
export function tradeTick(m){
 for(const a of m.docks){
  const h=a.hub,[,cost,period,n]=hubs[h.kind]
  const maintenance=cost*.002/120
  if(m.city.services)book(m.city.services,'expense',maintenance,m.city)
  m.market.today.maintenance+=maintenance*1000
  if(!period||m.time-h.start<period*.5)continue
  // The cargo transfer occurs once at berth. The vessel then leaves the terminal.
  const calls=Math.floor((m.time-h.start)/period+.5)
  if(h.calls>=calls)continue
  h.calls=calls
  for(let i=0;i<6;i++)h.stock[i]=Math.min(n,h.stock[i]+n/3)
  h.volume+=h.out;h.out=0
 }
}
export function produce(m){
 tradeTick(m)
 for(const a of m.factories){
  const workers=m.staff.get(a.id)||0,f=a.firm
  if(!workers||a.running===false||f.closed||!f.raw)continue
  const n=Math.min(f.raw,80-m.stock.get(a.id),Math.ceil(workers*a.site.level*(a.full?.5:1)))
  if(n<=0)continue
  f.raw-=n;f.made+=n;m.stock.set(a.id,m.stock.get(a.id)+n);m.totals.produced+=n
 }
}
// All legs, including the empty return, must be reachable before reserving freight.
export function order(m,source,client,kind,good,second){
 const units=second?8:4
 const dest=kind==='export'?'export':'drop'
 const route=[source,client,...(second?[second]:[]),source]
 if(route.slice(1).some((a,i)=>!m.map.route(route[i],a,true,false,true)))return
 const plan=route.map((a,i)=>({id:a.id,task:i===0?'load':i===route.length-1?'return':dest}))
 const v=m.create(source,plan,source.hub||client.hub||kind==='export'?50+m.seq%5:42+m.seq%8,null,'freight',
  {units,merchant:kind,good,order:m.seq+1})
 m.reserved.set(source.id,(m.reserved.get(source.id)||0)+units)
 for(const a of route.slice(1,-1))m.wanted.set(a.id,4)
 return v
}
export function freight(m){
 const jobs=[...m.tracks.values()].filter(v=>v.kind==='freight'&&v.state!=='done')
 const limit=Math.min(54,Math.ceil(m.shops.length/5)+Math.ceil(m.factories.length/15)+m.docks.length*2)
 if(jobs.length>=limit)return
 const open=a=>!a.firm.closed&&a.running!==false
 const idle=a=>!m.wanted.has(a.id)
 const free=a=>m.stock.get(a.id)-(m.reserved.get(a.id)||0)
 const busy=new Set(jobs.map(v=>v.plan[0].id))
 const near=(list,a)=>list.filter(b=>a.component===b.component).sort((x,y)=>distance(a.point,x.point)-distance(a.point,y.point))
 const depots=m.docks.filter(a=>a.kind==='depot')
 const ports=m.docks.filter(a=>a.gate)
 const gate=(a,g,exp=false)=>near(ports.filter(b=>!busy.has(b.id)&&(exp||b.hub.stock[g]>=4)),a)[0]||
   near(m.gates.filter(b=>!busy.has(b.id)),a)[0]
 const stock=m.factories.filter(f=>open(f)&&free(f)>=4&&!busy.has(f.id))
 let budget=Math.min(limit-jobs.length,8)
 function send(a,b,kind,g,second){
  if(!a||!b||!budget||busy.has(a.id))return
  if(!order(m,a,b,kind,g,second)&&!(second&&order(m,a,b,kind,g)))return
  budget--;busy.add(a.id);return true
 }
 const shops=m.shops.filter(b=>open(b)&&m.stock.get(b.id)<=5&&idle(b)).sort((a,b)=>m.stock.get(a.id)-m.stock.get(b.id))
 if((limit>2||!shops.length)&&jobs.filter(v=>v.merchant==='export').length<Math.ceil(limit*.14)){
  const pair=[...ports,...m.gates].map(g=>[g,near(stock.filter(f=>free(f)>=12),g)[0]]).filter(x=>x[1])
  pair.sort(([a,b],[c,d])=>Number(!!c.hub)-Number(!!a.hub)||distance(a.point,b.point)-distance(c.point,d.point))
  if(pair.length){const [dest,f]=pair[0];send(f,dest,'export',f.firm.good)}
 }
 const cursor=m.freightCursor++
 // Alternate access to the border for inputs and finished imports.
 const raw=m.factories.filter(f=>open(f)&&idle(f)&&f.firm.raw<=6).sort((a,b)=>a.firm.raw-b.firm.raw)
 if(raw.length&&(!shops.length||cursor%2)){
  const a=raw[0];send(gate(a,a.firm.good),a,'raw',a.firm.good)
 }
 for(const hub of depots){
  if(!budget||!idle(hub))continue
  const f=near(stock.filter(b=>!busy.has(b.id)&&hub.hub.stock[b.firm.good]<8),hub)[0]
  if(f)send(f,hub,'storage',f.firm.good)
 }
 // Serve a border catchment before scheduling longer, cross-town runs.
 for(const g of [...ports,...m.gates]){
  if(!budget||busy.has(g.id))continue
  const b=near(shops.filter(b=>idle(b)&&(!g.hub||g.hub.stock[b.firm.good]>=4)),g)[0]
  if(!b)continue
  const local=near(stock.filter(a=>a.firm.good===b.firm.good&&!busy.has(a.id)),b)[0]
  if(!local||distance(g.point,b.point)<distance(local.point,b.point))send(g,b,'import',b.firm.good)
 }
 const lanes=goods.map((_,g)=>stock.filter(f=>f.firm.good===g))
 for(let j=0;j<Math.min(32,shops.length)&&budget;j++){
  const b=shops[(j+cursor)%shops.length],g=b.firm.good
  if(!idle(b))continue
  const warehouse=near(depots.filter(h=>!busy.has(h.id)&&h.hub.stock[g]>=4),b)[0]
  const producer=near(lanes[g].filter(a=>!busy.has(a.id)),b)[0]
  const border=gate(b,g)
  const source=warehouse||(!producer||border&&distance(border.point,b.point)<distance(producer.point,b.point)*.84?border:producer)
  if(!source)continue
  const second=!source.hub&&(source.gate||free(source)>=8)?shops.find(s=>s!==b&&idle(s)&&s.firm.good===g&&distance(b.point,s.point)<350):null
  send(source,b,source.gate?'import':'delivery',g,second)
 }
 if(!shops.length&&raw.length&&budget){
  const f=raw.find(idle)
  if(f)send(gate(f,f.firm.good),f,'raw',f.firm.good)
 }
}
export const cargoName=v=>goods[v.good]?.[v.merchant==='raw'?0:1]||'Hàng hóa'
export function loadCargo(m,v,a){
 if(a.hub){
  if(a.hub.stock[v.good]<v.units)return false
  a.hub.stock[v.good]-=v.units;a.hub.volume+=v.units
 }else if(!a.gate){
  const stock=m.stock.get(a.id)||0
  if(stock<v.units)return false
  m.stock.set(a.id,stock-v.units)
 }
 v.cargo=v.units
 return true
}
export function deliver(m,v,a,n){
 const src=m.places.get(v.plan[0].id),d=m.market.today
 const cost=(v.merchant==='raw'?6:v.merchant==='import'?21:17)*n
 const haul=Math.max(1,Math.ceil(v.legDistance*.002))*n
 if(v.task==='export'){
  m.totals.exports+=n;d.exports+=cost
  if(a.hub)a.hub.out+=n
 }else{
  m.totals.delivered+=n
  if(v.merchant==='raw')a.firm.raw+=n
  else if(a.hub){a.hub.stock[v.good]+=n;a.hub.volume+=n}
  else m.stock.set(a.id,(m.stock.get(a.id)||0)+n)
  if(src?.gate){m.totals.imports+=n;d.imports+=cost}
  expense(a,'purchases',cost)
 }
 if(src?.firm){revenue(m,src,cost,n*11);src.firm.sold+=n}
 expense(a.firm?a:src,'haul',haul)
}
