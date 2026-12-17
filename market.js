import {book,clamp,utilities} from './utilities.js'
import {distance} from './roads.js'

// Firms and households account in thousands of VND. The public ledger is in millions.
export const goods=[
 ['Gỗ','Nội thất'],['Nông sản','Thực phẩm'],['Hải sản','Thủy sản'],
 ['Khoáng sản','Vật liệu'],['Vải','Quần áo'],['Linh kiện','Điện tử']
]
export const sectors=['Thương mại','Sản xuất','Văn phòng','Du lịch']
export const needs=['Dân cư','Thương mại','Công nghiệp','Văn phòng','Du lịch']
export const sector=a=>a.zone===6?1:a.zone===7?2:a.zone===5?3:0
const ledger=()=>({sales:0,purchases:0,wages:0,rent:0,utilities:0,haul:0,tax:0,aid:0,made:0,sold:0})
const daily=()=>({output:0,wages:0,imports:0,exports:0,tax:0,aid:0,maintenance:0,visits:0})
export const profit=f=>f.sales+f.aid-f.purchases-f.wages-f.rent-f.utilities-f.haul-f.tax
export function defaultMarket(day){
 return {day,next:1,industryTax:Array(6).fill(0),hubs:[],rates:[0,0,0,0],aid:[0,0,0,0],incentive:false,
  today:daily(),history:[],failures:0,opened:0,departures:[],jobless:[],left:0}
}
export function resetMarket(m,old){
 m.market=structuredClone(old?.market||defaultMarket(m.day))
 m.companies=new Map(m.market.companies||[])
 delete m.market.companies
 m.jobless=new Map(m.market.jobless)
 m.absent=new Map(m.market.departures)
 m.docks=[]
}
export function saveMarket(m){
 return structuredClone({...m.market,companies:[...m.companies],jobless:[...m.jobless],departures:[...m.absent]})
}
export function checkMarket(e,bad){
 if(e==null)return
 const num=Number.isFinite,int=Number.isSafeInteger
 const arr=(a,n)=>Array.isArray(a)&&a.length<=n
 const rows=(a,n)=>arr(a,n)&&a.every(r=>arr(r,2)&&r.length===2&&int(r[0]))
 const fields=(a,b)=>a&&Object.keys(b).every(k=>num(a[k]))
 if(!arr(e.industryTax,6)||e.industryTax.length!==6||!e.industryTax.every(n=>int(n)&&Math.abs(n)<=15))bad()
 if(!int(e.day)||!int(e.next)||e.next<1||typeof e.incentive!=='boolean'||![e.opened,e.failures,e.left].every(int)||
 !fields(e.today,daily())||!arr(e.history,730)||e.history.some(r=>!fields(r,{...daily(),day:0,gdp:0,income:0,unemployment:0,balance:0}))||
 ![e.rates,e.aid].every(a=>arr(a,4)&&a.length===4&&a.every(n=>int(n)&&n>=0&&n<=30))||
 !rows(e.companies,530000)||![e.jobless,e.departures].every(a=>rows(a,530000)&&a.every(r=>int(r[1])))||!arr(e.hubs,128))bad()
 for(const [,f] of e.companies)if(!fields(f,{...ledger(),zone:0,raw:0,good:0,cash:0,loss:0,closed:0,wage:0,quota:0,last:0})||
 !int(f.good)||!goods[f.good]||f.raw<0||f.quota<0||f.quota>1)bad()
 const ids=new Set()
 for(const h of e.hubs){
  if(!h||h.berth&&![h.berth.x,h.berth.z,h.berth.r].every(num)||!/^l\d+$/.test(h.id)||ids.has(h.id)||!['tien','lien','air','rail','depot','park'].includes(h.kind)||
   ![h.x,h.z,h.side,h.out,h.calls,h.volume,h.start].every(num)||![1,-1].includes(h.side)||
   !arr(h.stock,6)||h.stock.length!==6||!h.stock.every(n=>int(n)&&n>=0))bad()
  ids.add(h.id)
 }
}
function firm(a){
 return {...ledger(),zone:a.zone,good:((a.id^(a.id>>>13))>>>0)%goods.length,raw:a.zone===6?12:0,cash:12500+a.slots*1350,
  closed:0,wage:.92+(a.id%17)/100,loss:0,quota:1,last:0}
}
export function rate(m,a){
 const k=sector(a),s=m.city.services
 return clamp((s?.rates[k===1?2:1]||0)+m.market.rates[k]+(k===1?m.market.industryTax[a.firm.good]:0)-(m.market.incentive?3:0),0,45)
}
export function expense(a,key,n){
 if(!a?.firm)return
 a.firm.cash-=n;a.firm[key]+=n
}
export function revenue(m,a,n,added=n){
 const f=a?.firm
 if(!f)return
 const tax=n*rate(m,a)/100
 f.sales+=n;f.cash+=n-tax;f.tax+=tax
 m.market.today.output+=added;m.market.today.tax+=tax
 if(m.city.services)book(m.city.services,'income',tax/1000,m.city)
}
export function workPayment(m,a,gross){
 if(!gross||!a.firm)return
 expense(a,'wages',gross)
 m.market.today.wages+=gross
 // Offices sell services outside the city. Retail and factories earn on delivery or sale.
 if(a.zone===7)revenue(m,a,gross*(1.02+.43*(m.city.district.pressure?.[3]??55)/100))
}
export function sale(m,a,visit=false){
 if(!a.firm)return
 a.firm.sold++
 revenue(m,a,35,35-17)
 if(visit){
  m.market.today.visits++
  if(a.zone===5)revenue(m,a,240)
 }
}
export function report(m){
 const e=m.market,d=e.today
 return {...d,day:e.day,gdp:Math.round(d.output),income:Math.round(d.wages/Math.max(1,m.pop)),
  unemployment:Math.round(100*m.unemployed/Math.max(1,m.employed+m.unemployed))||0,balance:d.exports-d.imports}
}
const waterScore=(m,a)=>{
 const s=a.site
 if(s.waterScore!=null)return s.waterScore
 for(const r of [65,160,330])for(let i=0;i<12;i++){
  const t=i*Math.PI/6
  if(m.city.field.sample((s.x+Math.cos(t)*r)/1000,(s.z+Math.sin(t)*r)/1000)<=0)return s.waterScore=36-r/12
 }
 return s.waterScore=0
}
export function appraise(m,a){
 const s=a.site,l=m.map.links[a.edge]
 const near=list=>list.some(f=>distance(a.point,f.point)<350)
 const water=waterScore(m,a)
 const school=near(m.plants.filter(f=>f.meta.group===5&&f.available))
 const clinic=near(m.plants.filter(f=>f.meta.group===3&&f.available))
 const park=near(m.docks.filter(f=>f.kind==='park'))
 const noise=Math.round(7*l.type+18*l.load+(l.addresses.some(b=>b.zone===6)?14:0))
 const pollution=Number(!!(a.dirty||a.polluted||s.polluted))*19+Number(!!a.full)*7
 const score=clamp(Math.round(52+water+10*school+10*clinic+14*park-noise*.62-pollution-(s.inService===false?9:0)),5,100)
 const land=4+score*.64
 a.property={score,land,water:Math.round(water),school,clinic,park,noise,pollution,rent:Math.round((9+6*s.level+(a.zone===3?11:0))*(.51+score/90))}
 s.value=score
 return a.property
}
export function prepareMarket(m){
 const e=m.market,seen=new Set()
 for(const a of m.businesses){
  let f=m.companies.get(a.id)
  if(!f||f.zone!==a.zone){f=firm(a);m.companies.set(a.id,f)}
  a.firm=f;seen.add(a.id)
  a.normalSlots=a.slots
  a.slots=f.closed?0:Math.max(1,Math.round(a.slots*f.quota))
  a.site.vacant=!!f.closed
  a.site.growing=!f.closed&&f.loss<2
  if(f.closed)a.running=false
 }
 for(const id of m.companies.keys())if(!seen.has(id))m.companies.delete(id)
 // The facility objects have just been rebuilt. Price only services currently in operation.
 if(m.city.services)utilities(m)
 for(const a of m.addresses.values())if(!a.meta){
  a.dirty=a.site.dirty;a.polluted=a.site.polluted;a.full=a.site.full
  appraise(m,a)
 }
 if(m.day>e.day){
  closeDay(m)
  for(const a of m.businesses){
   a.slots=a.firm.closed?0:Math.max(1,Math.round(a.normalSlots*a.firm.quota))
   a.site.vacant=!!a.firm.closed
   if(a.firm.closed)a.running=false
  }
 }
}
export function closeDay(m){
 const e=m.market,c=m.city
 for(const a of m.businesses){
  const f=a.firm,k=sector(a),n=a.site.w*a.site.d
  const demand=c.district.pressure?.[[1,2,3,4][k]]??55
  if(f.closed){
   if(m.day>=f.closed&&demand+(e.incentive?20:0)>=38&&!a.site.ruined){
    const fresh=firm({...a,slots:a.normalSlots})
    fresh.raw=0;Object.assign(f,fresh);e.opened++
    if(m.stock.has(a.id))m.stock.set(a.id,0)
   }
   continue
  }
  expense(a,'rent',Math.round(a.property.rent*n*.4))
  expense(a,'utilities',Math.ceil(n*(a.zone===6?7:2)*(a.site.inService===false?.2:1)))
  const grant=Math.min(e.aid[k],c.managed?Math.floor(c.cash*1000):Infinity)
  if(grant&&c.services){
   book(c.services,'expense',grant/1000,c);f.cash+=grant;f.aid+=grant;e.today.aid+=grant
  }
  f.last=profit(f)
  f.loss=f.last<0?f.loss+1:0
  f.quota=clamp(f.quota+(f.loss>=2?-.22:f.last>=0?.16:0),.2,1)
  f.wage=clamp(f.wage+(f.loss>=2?-.04:f.last>0?.06:0),.78,1.55)
  if(f.cash<=0||f.loss>=6&&f.sales===0){
   f.closed=m.day+3;e.failures++
  }
  a.site.growing=!f.closed&&f.loss<2&&a.property.score>28
  if(f.loss>=3&&a.site.level>1){a.site.level--;m.capacity.delete(a.id);c.district.revision++}
  Object.assign(f,ledger())
 }
 for(const p of m.residents||[]){
  if(p.work||p.age<18||p.age>63){m.jobless.delete(p.id);continue}
  const days=1+(m.jobless.get(p.id)||0)
  m.jobless.set(p.id,days)
  if(days>=5&&p.cash<100&&!p.patient&&!p.trip){
   m.absent.set(p.id,m.day+8);m.jobless.delete(p.id);e.left++
  }
 }
 for(const [id,until] of m.absent)if(until<=m.day)m.absent.delete(id)
 e.history.push(report(m));if(e.history.length>730)e.history.shift()
 e.today=daily();e.day=m.day
 c.district.lightRevision=(c.district.lightRevision||0)+1
}
export function demand(m){
 const d=m.city.district,e=m.market
 const vacancy=1-m.employed/Math.max(1,m.jobs),idle=m.unemployed/Math.max(1,m.employed+m.unemployed)
 const empty=m.shops.filter(a=>!m.stock.get(a.id)).length/Math.max(1,m.shops.length)
 const purchasing=m.residents.reduce((s,p)=>s+Math.min(1,p.cash/105),0)/Math.max(1,m.residents.length)
 const skilled=m.residents.filter(p=>p.education>=3).length/Math.max(1,m.residents.length)
 const appeal=m.homes.reduce((s,a)=>s+a.property.score,0)/Math.max(1,m.homes.length)
 const rent=m.homes.reduce((s,a)=>s+a.property.rent,0)/Math.max(1,m.homes.length)
 const visitors=e.today.visits+(e.history.at(-1)?.visits||0)
 const resort=m.shops.filter(a=>a.zone===5).length
 const crowd=m.pop/Math.max(1,m.shops.length)
 const raw=[44+vacancy*42-idle*39+appeal*.29-rent*.3,20+Math.min(45,crowd*.64)+purchasing*32-empty*16,
  34+empty*37+idle*30+Math.min(15,e.today.imports/64),25+skilled*54+idle*18,
  20+appeal*.64+Math.min(32,visitors*6/(resort+1))-Math.min(30,resort*.65)]
 d.pressure=raw.map((n,i)=>Math.round(clamp(n+(i&&e.incentive?9:0),4,99)))
}
