// Lot sizes use 8 m cells. The road-facing row is always row zero.
export const zones=[
 {name:'Xóa quy hoạch',short:'Xóa',color:'#ff7868'},
 {name:'Dân cư thấp tầng',short:'Nhà vườn',color:'#84e476',min:1,max:3,group:0},
 {name:'Dân cư trung tầng',short:'Nhà phố',color:'#25c777',min:1,max:2,group:0},
 {name:'Dân cư cao tầng',short:'Chung cư',color:'#059468',min:2,max:4,group:0},
 {name:'Thương mại thấp tầng',short:'Cửa hàng',color:'#54c9ff',min:1,max:3,group:1},
 {name:'Thương mại cao tầng',short:'Khách sạn',color:'#3978ef',min:2,max:4,group:1},
 {name:'Công nghiệp',short:'Nhà máy',color:'#f9ca4d',min:2,max:5,group:2},
 {name:'Văn phòng',short:'Văn phòng',color:'#b088f7',min:2,max:4,group:3},
 {name:'Hỗn hợp ở và kinh doanh',short:'Hỗn hợp',color:'#ef9065',min:1,max:3,group:1}
]
export const stages=['Chờ xây','San nền','Làm móng','Dựng khung','Hoàn thiện','Đang sử dụng']
const clamp=(x,l,h)=>Math.max(l,Math.min(h,x))
const key=(x,z)=>Math.floor(x/16)*10000+Math.floor(z/16)
const slot=(edge,side,col,row)=>((edge*2+(side>0?1:0))*1024+col)*6+row
const seedAt=(x,z)=>(Math.imul(Math.round(x*8),73856093)^Math.imul(Math.round(z*8),19349663))>>>0
const xy=p=>[Math.round(p.x*100),Math.round(p.z*100)]
export function validateDistrict(data){
 if(data===undefined)return
 const bad=()=>{throw Error('Dữ liệu quy hoạch không hợp lệ')}
 if(!data||!Array.isArray(data.cells)||!Array.isArray(data.buildings)||data.cells.length>530000||data.buildings.length>data.cells.length)bad()
 for(const rows of [data.cells,data.buildings])for(const r of rows){
  if(!Array.isArray(r)||r.length!==(rows===data.cells?3:8)||!r.every(Number.isFinite))bad()
  if(!Number.isInteger(r[2])||r[2]<1||r[2]>8||Math.max(Math.abs(r[0]),Math.abs(r[1]))>2800000)bad()
  if(r.length===8&&(!Number.isInteger(r[6])||r[6]<1||r[6]>3||r[5]<0||!Number.isInteger(r[7])||r[7]<0||r[7]>4294967295))bad()
 }
}
export class District{
 constructor(lots,old,now,field,paused=false){
  this.lots=lots;this.map=new Map();this.grid=new Map();this.field=field
  for(const p of lots){
   const k=key(p.x,p.z)
   if(!this.map.has(k))this.map.set(k,[])
   this.map.get(k).push(p)
   this.grid.set(slot(p.edge,p.side,p.col,p.row),p)
  }
  this.revision=0
  this.restore(old,now,paused)
 }
 around(x,z,r,fn){
  const center=key(x,z),n=Math.ceil(r/16)
  for(let a=-n;a<=n;a++)for(let b=-n;b<=n;b++){
   const list=this.map.get(center+a*10000+b)
   if(list)for(const p of list)if((p.x-x)**2+(p.z-z)**2<=r*r&&fn(p))return true
  }
  return false
 }
 closest(x,z,r=5.8){
  let best,dist=r*r
  this.around(x,z,r,p=>{
   const d=(p.x-x)**2+(p.z-z)**2
   if(d<=dist){best=p;dist=d}
  })
  return best
 }
 nearby(x,z,padding){
  if(!this.count&&!this.parking&&!this.facilities?.length)return false
  return this.around(x,z,padding+5.7,p=>!!p.zone||!!p.facility)
 }
 serialize(){
  return {cells:this.lots.filter(p=>p.zone).map(p=>[...xy(p),p.zone]),
   buildings:this.sites.filter(s=>s.start!=null).map(s=>[...xy(s.front),s.zone,s.w,s.d,s.start,s.level,s.seed])}
 }
 restore(old,now,paused=false){
  for(const p of this.lots)p.zone=0
  if(old)for(const [x,z,k] of old.cells){
   const p=this.closest(x/100,z/100,5.85)
   if(p&&!p.facility)p.zone=k
  }
  this.rebuild(now,old?.buildings,paused)
 }
 paint(ids,zone,now,paused=false){
  if(!zones[zone])return false
  let changed=false
  for(const id of ids){
   const p=this.lots[id]
   if(p&&!p.facility&&p.zone!==zone){p.zone=zone;changed=true}
  }
  if(changed)this.rebuild(now,undefined,paused)
  return changed
 }
 rebuild(now,saved,paused=false){
  const previous=new Map()
  if(saved){
   for(const [x,z,zone,w,d,start,level,seed] of saved){
    const p=this.closest(x/100,z/100)
    if(p?.row===0)previous.set(p.id,{zone,w,d,start,level,seed})
   }
  }else for(const s of this.sites||[])previous.set(s.front.id,s)
  this.sites=[];this.count=0;this.assigned=0
  for(const p of this.lots){p.site=null;if(p.zone)this.count++}
  for(const p of this.lots){
   if(p.row||p.site||!p.zone)continue
   const spec=zones[p.zone],seed=seedAt(p.x,p.z),old=previous.get(p.id)
   const max=spec.min+(seed%(spec.max-spec.min+1))
   let group=[],w=0,d=0,score=0,depth=6
   for(let i=0;i<max;i++){
    for(let j=0;j<depth;j++){
     const q=this.grid.get(slot(p.edge,p.side,p.col+i,j))
     // Every merged cell must fit the same local street axes. On curves
     // keep lots narrow instead of placing a rectangular slab across a bend.
     if(!q||q.site||q.zone!==p.zone||p.nx*q.nx+p.nz*q.nz<.999||
        Math.hypot(q.x-p.x-i*8*p.nz*p.side-j*8*p.nx,q.z-p.z+i*8*p.nx*p.side-j*8*p.nz)>.32){
      depth=j;break
     }
    }
    if(depth<spec.min)break
    const n=(i+1)*depth
    if(i+1>=spec.min&&n>score){score=n;w=i+1;d=depth}
   }
   if(!w)continue
   let x=0,z=0,high=-Infinity,low=Infinity
   for(let i=0;i<w;i++)for(let j=0;j<d;j++){
    const q=this.grid.get(slot(p.edge,p.side,p.col+i,j))
    group.push(q);x+=q.x;z+=q.z
    const h=this.field.sample(q.x/1000,q.z/1000)*1000
    high=Math.max(high,h);low=Math.min(low,h)
   }
   if(high-low>4.5)continue
   const kept=old?.zone===p.zone&&old.w===w&&old.d===d
   const s={front:p,cells:group,x:x/score,z:z/score,nx:p.nx,nz:p.nz,y:high,zone:p.zone,w,d,
    start:kept?old.start:null,level:kept?old.level:1,seed:kept?old.seed:seed,stage:0}
   for(const q of group)q.site=s
   this.sites.push(s);this.assigned+=score
  }
  this.sites.sort((a,b)=>a.seed-b.seed)
  this.step(now,true,paused)
 }
 step(now,force=false,paused=false){
  const clock=Math.floor(now*120)
  if(!force&&(!this.sites.length||this.clock===clock))return
  this.clock=clock
  const volume=[0,0,0,0]
  for(const s of this.sites)if(s.start!=null)volume[zones[s.zone].group]+=s.w*s.d*s.level
  const [homes,shops,industry,offices]=volume
  const ratio=(base,need,have)=>clamp(Math.round(base+32*Math.log2((need+50)/(have+50))),16,99)
  this.demand=[ratio(86,industry+shops+offices,homes),ratio(68,homes*.4,shops),
   ratio(72,homes*.5+shops*.2,industry),ratio(57,homes*.35+shops*.3,offices)]
  if(this.pressure){
   this.demand=this.demand.map((n,i)=>Math.round(n*.48+this.pressure[i]*.52))
   this.demand.push(this.pressure[4])
  }
  const need=s=>s.zone===5&&this.pressure?this.demand[4]:this.demand[zones[s.zone].group]
  let changed=force,finished=0,active=0
  const free=Math.max(1,Math.ceil(this.sites.length**.47))
  const pending=[]
  for(const s of this.sites){
   const demand=need(s)
   if(s.start==null){pending.push(s);continue}
   let age=(now-s.start)*120
   if(!paused&&!s.vacant&&s.growing!==false&&(s.value??50)>22&&s.inService!==false&&age>130+s.seed%49&&s.level<3&&demand>=38){
    s.level++;s.start=now;age=0;changed=true
   }
   const progress=age/(14+s.w*s.d*.62+3*s.level)
   const stage=progress<.13?1:progress<.29?2:progress<.69?3:progress<1?4:5
   if(s.stage!==stage){s.stage=stage;changed=true}
   if(stage===5)finished++
   else active++
  }
  // Start a limited number of projects per wave, weighted by relative demand.
  if(!paused&&active<free&&pending.length){
   const rank=s=>need(s)+(s.seed%29)
   pending.sort((a,b)=>rank(b)-rank(a))
   for(const s of pending){
    if(active>=free)break
    const demand=need(s)
    if(!force&&clock%Math.ceil(100/demand))continue
    s.start=now;s.stage=1;active++;changed=true
   }
  }
  this.active=active;this.finished=finished
  if(changed)this.revision++
 }
}
