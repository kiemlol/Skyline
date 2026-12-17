// Costs in million VND, daily service payroll and upkeep, full staffing.
export const sectors=['Điện','Nước','Rác','Y tế','An toàn','Giáo dục','Ngân sách']
export const assets={}
function add(group,kind,name,cost,cap,unit,staff,fleet=0){
 assets[kind]={kind,name,group,cost,cap,unit,staff,fleet}
}
add(0,'thermal','Nhiệt điện',4600,105000,'kW',48)
add(0,'wind','Điện gió',1250,18000,'kW',6)
add(0,'solar','Điện mặt trời',750,9500,'kW',5)
add(0,'substation','Trạm biến áp',380,140000,'kW',4)
add(1,'pump','Trạm bơm sông',680,24000,'m³/ngày',8)
add(1,'filter','Lọc nước',960,22000,'m³/ngày',14)
add(1,'tower','Tháp nước',420,1600,'m³',3)
add(1,'sewage','Xử lý nước thải',1250,22000,'m³/ngày',16)
add(2,'dump','Bãi chôn lấp',580,180,'tấn',12,4)
add(2,'recycle','Tái chế',1300,32,'tấn/ngày',24,6)
add(2,'burn','Lò đốt rác',1900,52,'tấn/ngày',21,6)
add(3,'clinic','Phòng khám',630,12,'giường',10,2)
add(3,'hospital','Bệnh viện',3400,95,'giường',64,6)
add(4,'fire','Trạm cứu hỏa',940,4,'xe',22,4)
add(4,'police','Công an',810,5,'xe',18,5)
add(5,'nursery','Mầm non',440,160,'chỗ',12,2)
add(5,'primary','Tiểu học',950,480,'chỗ',23,3)
add(5,'high','Trung học',1290,720,'chỗ',31,4)
add(5,'university','Đại học',3000,1600,'chỗ',65,4)
export const kinds=Object.keys(assets)
export const school=age=>age<3?null:age<6?'nursery':age<11?'primary':age<18?'high':age<22?'university':null
export const blankAccounts=()=>({income:0,expense:0,interest:0,capital:0,paid:0})
export function newServices(){
 return {version:1,next:1,buildings:[],cuts:[[],[]],rates:[8,10,10],budget:[100,100,100,100,100,100],
  debt:0,ledger:blankAccounts(),damage:[],history:[],events:[],pollution:[],bins:[],pulse:0,prevDay:-1,
  totals:{garbage:0,treated:0,fires:0,arrests:0,classes:0,graduates:0,recycled:0,spread:0}}
}
export function validateServices(s,bad){
 if(s==null)return
 const n=Number.isFinite,arr=(x,l)=>Array.isArray(x)&&x.length<=l
 const nums=(x,l,min,max)=>arr(x,l)&&x.length===l&&x.every(i=>n(i)&&i>=min&&i<=max)
 if(s.version!==1||!Number.isSafeInteger(s.next)||s.next<1||!arr(s.buildings,512)||!arr(s.events,1000)||
 !nums(s.rates,3,0,30)||!nums(s.budget,6,0,150)||!n(s.debt)||s.debt<0||!n(s.pulse)||!n(s.prevDay)||
 !arr(s.cuts,2)||s.cuts.length!==2||s.cuts.some(a=>!arr(a,5000)||a.some(k=>typeof k!=='string'))||
 !arr(s.bins,530000)||s.bins.some(r=>!nums(r,2,0,4294967296))||!arr(s.pollution,150)||s.pollution.some(r=>!nums(r,3,-32000,32000))||
 !arr(s.history,365)||!s.ledger||!s.totals||!Object.keys(newServices().totals).every(k=>n(s.totals[k])))bad()
 for(const a of [s.ledger,...s.history])if(!a||!Object.keys(blankAccounts()).every(k=>n(a[k])))bad()
 const ids=new Set()
 for(const b of s.buildings){
  if(!b||!kinds.includes(b.kind)||!Number.isSafeInteger(b.id)||b.id>=s.next||ids.has(b.id)||![b.x,b.z,b.store].every(n))bad()
  ids.add(b.id)
 }
 if(s.damage!=null&&(!arr(s.damage,5000)||s.damage.some(a=>!arr(a,3)||a.length!==3||!a.every(n))))bad()
 for(const e of s.events)if(!e||e.crash!=null&&!n(e.crash)||!['fire','police','ambulance'].includes(e.kind)||![e.id,e.at,e.site].every(n)||e.person!=null&&!n(e.person))bad()
}
export const keyRoad=l=>[l.a.id,l.b.id].sort().join(':')
export function parcel(d,p,allowZone=false){
 if(!p)return
 const cells=[]
 let high=-Infinity,low=Infinity
 for(let i=-1;i<=1;i++)for(let j=0;j<3;j++){
  const q=d.grid.get(((p.edge*2+Number(p.side>0))*1024+p.col+i)*6+j)
  if(!q||q.facility||(!allowZone&&q.zone)||q.edge!==p.edge||q.side!==p.side||q.nx*p.nx+q.nz*p.nz<.999)return
  const y=d.field.sample(q.x/1000,q.z/1000)*1000
  high=Math.max(high,y);low=Math.min(low,y)
  cells.push(q)
 }
 if(high-low>2.8)return
 return {cells,front:cells[3],x:cells[4].x,z:cells[4].z,y:high,nx:p.nx,nz:p.nz}
}
export function reserve(city){
 const d=city.district
 d.facilities=[]
 if(!city.services)return
 for(const p of d.lots)p.facility=null
 for(const b of city.services.buildings){
  let best,dist=8
  d.around(b.x,b.z,20,p=>{
   if(p.row!==1)return
   const r=Math.hypot(p.x-b.x,p.z-b.z)
   if(r<dist){const plot=parcel(d,p,true);if(plot){best=plot;dist=r}}
  })
  if(!best)continue
  for(const q of best.cells){q.facility=b.id;q.zone=0}
  d.facilities.push({...best,b})
 }
}
export function buildService(c,kind,plot,free=false){
 const a=assets[kind],s=c.services
 if(!a||!plot||!s||s.buildings.length>=512||(!free&&c.managed&&c.cash<a.cost))return
 if(!free&&plot.cells.some(p=>p.facility||p.zone||c.lots[p.id]!==p))return
 const b={kind,id:s.next++,x:plot.x,z:plot.z,off:false,store:0}
 s.buildings.push(b)
 if(!free){
  c.history.push({service:b,paid:c.managed?a.cost:0,capital:a.cost})
  if(c.history.length>40)c.history.shift()
  c.future.length=0
  if(c.managed)c.cash-=a.cost
  s.ledger.capital+=a.cost
 }
 for(const p of plot.cells){p.facility=b.id;p.zone=0}
 c.district.facilities.push({...plot,b})
 if(!free)refresh(c)
 return b
}
export function refresh(c){
 reserve(c)
 c.district.rebuild(c.elapsed,undefined,!c.rate)
 c.field.roadRevision=++c.rev
}
export function seedServices(c){
 const candidates=c.lots.filter(p=>p.row===1)
 const spots=[[8750,-490],[9250,-540],[8600,-660],[6260,-755],[7500,-746],[6490,-580],[6350,-790],[7900,-805],[9070,-420],[6190,-660],[8900,-450],[6130,-1065],[9200,-865],[6090,-535],[6480,-760],[6110,-925],[6360,-890],[8740,-900],[6450,-1040]]
 // Provide a real fire and police station on each bank in the demo.
 spots.push([9360,32],[9260,-748])
 for(const [i,kind] of [...kinds,'fire','police'].entries()){
  const [x,z]=spots[i]
  const pts=candidates.slice().sort((a,b)=>(a.x-x)**2+(a.z-z)**2-(b.x-x)**2-(b.z-z)**2)
  for(const p of pts){
   const plot=parcel(c.district,p,true)
   if(!plot)continue
   const b=buildService(c,kind,plot,true)
   if(b&&kind==='tower')b.store=1100
   break
  }
 }
 refresh(c)
}
