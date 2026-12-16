import types from './streets.json' with {type:'json'}
export {types}
export const distance=(a,b)=>Math.hypot(b.x-a.x,b.z-a.z)
const delta=(a,b)=>({x:b.x-a.x,z:b.z-a.z})
const cross=(a,b)=>a.x*b.z-a.z*b.x
export const lerp=(a,b,t)=>({x:a.x+(b.x-a.x)*t,z:a.z+(b.z-a.z)*t})
const round=p=>({x:Math.round(p.x*1000)/1000,z:Math.round(p.z*1000)/1000})
const key=p=>Math.round(p.x*100)+'/'+Math.round(p.z*100)
const minLength=t=>Math.max(12,types[t].width*1.15)
const length=path=>path.slice(1).reduce((v,p,i)=>v+distance(path[i],p),0)
const limit=(x,a,b)=>Math.max(a,Math.min(b,x))
export function project(p,a,b){
 const v=delta(a,b)
 const t=limit(((p.x-a.x)*v.x+(p.z-a.z)*v.z)/(v.x*v.x+v.z*v.z||1),0,1)
 const q=lerp(a,b,t)
 return {...q,t,d:distance(q,p)}
}
function nearest(roads,p){
 let dist=Infinity,result
 roads.forEach((r,i)=>{
  for(let j=1;j<r.path.length;j++){
   const q=project(p,r.path[j-1],r.path[j])
   if(q.d<dist){dist=q.d;result={...q,index:i,segment:j}}
  }
 })
 return result
}
export function snap(roads,p,radius,anchor,enabled=true){
 if(enabled){
  const q=nearest(roads,p)
  if(q){
   const {path,type}=roads[q.index],w=types[type].width/2
   // Allow a touch on either kerb. The minimum legal stub is longer than
   // the magnet radius at close zoom, so reuse that node instead of splitting.
   if(q.d<=Math.max(radius,w+Math.max(1.8,radius*.35))){
    const ends=[path[0],path.at(-1)]
    const end=distance(p,ends[0])<distance(p,ends[1])?ends[0]:ends[1]
    const min=minLength(type)+.005
    if(distance(q,end)<min||distance(p,end)<=radius)
     return {...end,snap:'Nút giao',joining:true}
    let target=q
    if(anchor){
     const foot=project(anchor,path[q.segment-1],path[q.segment])
     // Square up a nearly perpendicular approach without shifting an intentional diagonal.
     if(foot.t>0&&foot.t<1&&distance(q,foot)<Math.min(foot.d*.115,Math.max(2,radius*.6))
       &&ends.every(e=>distance(e,foot)>=min))target=foot
    }
    return {x:target.x,z:target.z,snap:'Nối đường',joining:true}
   }
  }
  if(anchor){
   const theta=Math.atan2(p.z-anchor.z,p.x-anchor.x)
   const a=Math.round(theta*4/Math.PI)*Math.PI/4
   const d=distance(anchor,p)
   if(Math.abs(theta-a)<.074)return {x:anchor.x+d*Math.cos(a),z:anchor.z+d*Math.sin(a),snap:'Căn góc'}
  }
 }
 return {x:p.x,z:p.z}
}
export function drawPaths(mode,points,type){
 const [a,b,c]=points
 if(!a||!b)return []
 if(distance(a,b)>8000)throw Error('Mỗi cạnh dài tối đa 8 km')
 if(mode==='curve'&&c){
  const n=limit(Math.ceil((distance(a,b)+distance(b,c))/15),12,240)
  const path=Array.from({length:n+1},(_,i)=>lerp(lerp(a,b,i/n),lerp(b,c,i/n),i/n))
  return [path]
 }
 if(mode==='blocks'&&c){
  const w=distance(a,b)||1
  const v={x:-(b.z-a.z)/w,z:(b.x-a.x)/w}
  const h=v.x*(c.x-a.x)+v.z*(c.z-a.z)
  const spacing=Math.max(128,types[type].width*5)
  if(Math.min(w,Math.abs(h))<64)throw Error('Mỗi cạnh ô phố cần ít nhất 64 m')
  const nx=Math.max(1,Math.round(w/spacing)),nz=Math.max(1,Math.round(Math.abs(h)/spacing))
  if(nx*nz>64||nx>16||nz>16)throw Error('Giảm diện tích bàn cờ xuống tối đa 64 ô phố')
  const at=(i,j)=>({x:a.x+(b.x-a.x)*i/nx+v.x*h*j/nz,z:a.z+(b.z-a.z)*i/nx+v.z*h*j/nz})
  const paths=[]
  for(let i=0;i<=nx;i++)paths.push([at(i,0),at(i,nz)])
  for(let j=0;j<=nz;j++)paths.push([at(0,j),at(nx,j)])
  return paths
 }
 return [[a,b]]
}
// Split polylines by distance along each curve. Junctions become shared endpoints.
function splitRoads(existing,paths,type){
 const roads=existing.concat(paths.map(path=>({type,path:path.map(round)})))
 const slices=roads.map(r=>{
  let s=0
  const vertices=r.path.map((p,i)=>{
   if(i)s+=distance(r.path[i-1],p)
   return {p,s}
  })
  return {vertices,cuts:[vertices[0],vertices.at(-1)]}
 })
 for(let i=existing.length;i<roads.length;i++){
  const a=slices[i]
  for(let j=0;j<i;j++){
   const b=slices[j]
   const gap=(types[roads[j].type].width+types[type].width)*.5
   for(let m=1;m<a.vertices.length;m++)for(let n=1;n<b.vertices.length;n++){
    const pa=a.vertices[m-1],pb=b.vertices[n-1],p=pa.p,q=pb.p
    const e=a.vertices[m].p,f=b.vertices[n].p
    const u=delta(p,e),v=delta(q,f),r=delta(p,q),den=cross(u,v)
    const lu=distance(p,e),lv=distance(q,f)
    if(!lu||!lv)continue
    if(Math.abs(den)<.00001*lu*lv){
     if(Math.abs(cross(r,u))/lu<gap-.01){
      const lo=(r.x*u.x+r.z*u.z)/lu,hi=lo+(u.x*v.x+u.z*v.z)/lu
      if(Math.min(lu,Math.max(lo,hi))-Math.max(0,Math.min(lo,hi))>.01)throw Error('Đường chồng lên tuyến hiện có')
     }
     continue
    }
    const t=cross(r,v)/den,k=cross(r,u)/den
    if(t*lu<-.005||k*lv<-.005||(t-1)*lu>.005||(k-1)*lv>.005)continue
    if(Math.abs(den)/(lu*lv)<.23){
     // End-to-end continuation may differ by a few degrees, unlike a crossing.
     const shared=Math.min(t,1-t)*lu<.005&&Math.min(k,1-k)*lv<.005
     if(!shared||(u.x*v.x+u.z*v.z)*(t-.5)*(k-.5)>=0)throw Error('Góc giao quá hẹp')
    }
    const joint=round(lerp(p,e,t))
    a.cuts.push({s:pa.s+lu*t,p:joint})
    b.cuts.push({s:pb.s+lv*k,p:joint})
   }
  }
 }
 const next=[],added=[]
 slices.forEach(({vertices,cuts},i)=>{
  cuts.sort((a,b)=>a.s-b.s)
  let start=cuts[0]
  for(const end of cuts.slice(1)){
   if(end.s-start.s<.01)continue
   if(end.s-start.s<minLength(roads[i].type))throw Error('Hai nút quá gần nhau')
   const path=[start.p,...vertices.filter(p=>p.s>start.s+.01&&p.s<end.s-.01).map(p=>p.p),end.p]
   const r={...roads[i],path}
   if(i>=existing.length)added.push(r)
   next.push(r)
   start=end
  }
 })
 if(!added.length)throw Error('Đoạn đường quá ngắn')
 return {next,added}
}
export function profile(road,field){
 const cfg=types[road.type],path=road.path
 const len=length(path)
 if(!Number.isFinite(len)||len<minLength(road.type)||len>8000)throw Error('Chiều dài tuyến không hợp lệ')
 const n=Math.ceil(len/5),step=len/n
 const pts=[]
 let j=1,s=0,bridge=0,slope=0
 for(let i=0;i<=n;i++){
  const d=step*i
  while(j<path.length-1&&s+distance(path[j-1],path[j])<d){
   s+=distance(path[j-1],path[j]);j++
  }
  const a=path[j-1],b=path[j]
  const p=lerp(a,b,(d-s)/(distance(a,b)||1))
  if(Math.max(Math.abs(p.x),Math.abs(p.z))>26990)throw Error('Ngoài vùng xây dựng')
  const raw=field.sample(p.x/1000,p.z/1000)*1000
  const wet=raw<=0
  if(wet)bridge+=step
  pts.push({...p,d,raw,wet,y:wet?7:raw})
 }
 if(pts[0].wet||pts[n].wet)throw Error('Đặt hai đầu và giao lộ trên đất liền')
 // Bridge ramps meet dry banks at no more than 6 percent.
 const deck=pts.map(p=>p.wet?7:-Infinity)
 for(let i=1;i<=n;i++)deck[i]=Math.max(deck[i],deck[i-1]-.06*step)
 for(let i=n-1;i>=0;i--)deck[i]=Math.max(deck[i],deck[i+1]-.06*step)
 if(deck[0]>pts[0].y+.05||deck[n]>pts[n].y+.05)throw Error('Kéo dài đường dẫn ở hai đầu cầu')
 for(let k=0;k<4;k++){
  const y=pts.map(p=>p.y)
  for(let i=1;i<n;i++)pts[i].y=Math.max(deck[i],(y[i-1]+2*y[i]+y[i+1])/4)
 }
 for(let i=0;i<=n;i++){
  const a=pts[Math.max(0,i-1)],b=pts[Math.min(n,i+1)]
  const span=distance(a,b)||1
  pts[i].nx=-(b.z-a.z)/span;pts[i].nz=(b.x-a.x)/span
  if(i)slope=Math.max(slope,Math.abs(pts[i].y-a.y)*100/step)
 }
 if(slope>cfg.grade+.001)throw Error('Dốc '+slope.toFixed(1)+'% vượt giới hạn '+cfg.grade+'%')
 return {pts,len,bridge,slope,cost:Math.ceil(cfg.cost*(len+bridge*4)),type:road.type}
}
export function graph(roads){
 const nodes=new Map(),edges=[]
 function node(p){
  const id=key(p)
  if(!nodes.has(id))nodes.set(id,{...p,id,links:[],out:[]})
  return nodes.get(id)
 }
 roads.forEach((r,id)=>{
  const a=node(r.path[0]),b=node(r.path.at(-1)),cfg=types[r.type]
  const edge={id,from:a.id,to:b.id,type:r.type,one:r.one||0,length:length(r.path),speed:cfg.speed,lanes:[],utilities:r.type!==4}
  a.links.push(id);b.links.push(id)
  for(let l=0;l<cfg.lanes;l++){
   const [from,to]=(r.one?r.one>0:l<cfg.lanes/2)?[a,b]:[b,a]
   const lane={edge:id,index:l,from:from.id,to:to.id,shared:cfg.lanes===1&&!r.one}
   edge.lanes.push(lane);from.out.push(lane)
   if(lane.shared)to.out.push({...lane,from:b.id,to:a.id})
  }
  edges.push(edge)
 })
 return {nodes,edges}
}
// Refuse only unconnected end caps which run into another arm of the
// same node. Joining at a shared endpoint and through junctions stay valid.
export function checkEnds(roads,changed){
 const net=graph(roads)
 for(const node of net.nodes.values()){
  if(node.links.length<2||!node.links.some(i=>changed.has(roads[i])))continue
  for(const i of node.links){
   const e=net.edges[i],end=net.nodes.get(e.from===node.id?e.to:e.from)
   if(end.links.length!==1)continue
   for(const j of node.links){
    if(i===j||!changed.has(roads[i])&&!changed.has(roads[j]))continue
    const path=roads[j].path
    const gap=(types[roads[i].type].width+types[roads[j].type].width)/2
    for(let k=1;k<path.length;k++){
     const q=project(end,path[k-1],path[k])
     if(q.d<gap-.01&&distance(q,node)>.01)
      throw Error('Hai nhánh quá sát nhau. Kéo dài nhánh hoặc mở rộng góc nối.')
    }
   }
  }
 }
}
export function plan(roads,field,{mode,type,points,radius=15}){
 let next,added=[],removed,paths=[]
 try{
  if(['upgrade','delete'].includes(mode)){
   const q=nearest(roads,points[0])
   if(!q||q.d>radius+types[roads[q.index].type].width*.5)throw Error('Chọn một đoạn đường hiện có')
   removed=roads[q.index]
   paths=[removed.path]
   next=roads.slice()
   if(mode==='delete')next.splice(q.index,1)
   else{
    if(removed.type===type)throw Error('Đường đã có mặt cắt này')
    added=[{...removed,type}]
    next[q.index]=added[0]
   }
  }else{
   paths=drawPaths(mode,points,type)
   if(!paths.length)throw Error('Chọn điểm tiếp theo')
   ;({next,added}=splitRoads(roads,paths,type))
  }
  if(next.length>2000)throw Error('Tối đa 2.000 đoạn đường trong bản này')
  const changed=new Set(added)
  if(added.length)checkEnds(next,changed)
  const samples=next.map(r=>profile(r,field))
  const previews=removed&&mode==='delete'?[profile(removed,field)]:samples.filter((_,i)=>changed.has(next[i]))
  const sum=prop=>previews.reduce((s,p)=>s+p[prop],0)
  let cost=sum('cost')
  if(mode==='delete')cost=0
  if(mode==='upgrade')cost=Math.ceil(Math.max(cost*.2,cost-profile(removed,field).cost*.7))
  return {next,samples,previews,cost,len:sum('len'),bridge:sum('bridge'),slope:Math.max(...previews.map(p=>p.slope)),paths}
 }catch(error){return {error:error.message,paths}}
}
