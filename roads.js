import {interchange} from './interchange.js'
import {types,sectionFor,normalizeStyle,smoothStroke,parallel,minCurve,engineered,gradePath,level,ground} from './road-design.js'
export {types}
export const distance=(a,b)=>Math.hypot(b.x-a.x,b.z-a.z)
const delta=(a,b)=>({x:b.x-a.x,z:b.z-a.z})
const cross=(a,b)=>a.x*b.z-a.z*b.x
export const lerp=(a,b,t)=>({x:a.x+(b.x-a.x)*t,z:a.z+(b.z-a.z)*t})
const round=p=>({...p.h?{h:Math.round(p.h*1000)/1000}:{},x:Math.round(p.x*1000)/1000,z:Math.round(p.z*1000)/1000})
export const key=p=>Math.round(p.x*100)+'/'+Math.round(p.z*100)+(p.h?'/'+Math.round(p.h*1000):'')
const minLength=t=>Math.max(12,types[t].width*1.15)
const length=path=>path.slice(1).reduce((v,p,i)=>v+distance(path[i],p),0)
const limit=(x,a,b)=>Math.max(a,Math.min(b,x))
export function project(p,a,b){
 const v=delta(a,b)
 const t=limit(((p.x-a.x)*v.x+(p.z-a.z)*v.z)/(v.x*v.x+v.z*v.z||1),0,1)
 const q=lerp(a,b,t)
 return {...q,t,d:distance(q,p)}
}
function nearest(roads,p,field){
 let dist=Infinity,result
 roads.forEach((r,i)=>{
  for(let j=1;j<r.path.length;j++){
   const q=project(p,r.path[j-1],r.path[j])
   const a=r.path[j-1],b=r.path[j]
   const h=engineered(r)&&field?level(field,a)*(1-q.t)+level(field,b)*q.t-ground(field,q):(a.h||0)*(1-q.t)+(b.h||0)*q.t
   const score=q.d+Math.abs((p.h||0)-h)*2
   if(score<dist){dist=score;result={...q,index:i,segment:j,h}}
  }
 })
 return result
}
export function snap(roads,p,radius,anchor,enabled=true,field,edge=false,newWidth=0){
 if(enabled){
  const q=nearest(roads,p,field)
  if(q&&Math.abs(q.h-(p.h||0))<.45){
   const {path,type}=roads[q.index],w=types[type].width/2
   if(edge&&q.d<=w+newWidth+radius){
    const a=path[q.segment-1],b=path[q.segment],len=distance(a,b)
    const side=Math.sign((b.x-a.x)*(p.z-q.z)-(b.z-a.z)*(p.x-q.x))||1
    const shift=side*(w+newWidth/2+1)/len
    return {x:q.x+(a.z-b.z)*shift,z:q.z+(b.x-a.x)*shift,snap:'Căn mép',h:p.h}
   }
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
    return {x:target.x,z:target.z,...q.h?{h:q.h}:{},snap:'Nối đường',joining:true}
   }
  }
  if(anchor){
   const theta=Math.atan2(p.z-anchor.z,p.x-anchor.x)
   let a=Math.round(theta*4/Math.PI)*Math.PI/4
   if(anchor.joining){
    const line=nearest(roads,anchor,field)
    if(line){
     const path=roads[line.index].path,j=line.segment
     const base=Math.atan2(path[j].z-path[j-1].z,path[j].x-path[j-1].x)
     const relative=base+Math.round((theta-base)*4/Math.PI)*Math.PI/4
     if(Math.abs(theta-relative)<Math.abs(theta-a))a=relative
    }
   }
   const d=distance(anchor,p)
   if(Math.abs(theta-a)<.074)return {x:anchor.x+d*Math.cos(a),z:anchor.z+d*Math.sin(a),h:p.h,snap:'Căn góc'}
  }
 }
 return {x:p.x,z:p.z,...p.h?{h:p.h}:{}}
}
export function drawPaths(mode,points,type){
 const [a,b,c]=points
 if(!a||!b)return []
 if(distance(a,b)>8000)throw Error('Mỗi cạnh dài tối đa 8 km')
 if(mode==='stroke')return [smoothStroke(points,types[type].width)]
 if(mode==='cubic'&&points[3]){
  const d=points[3],n=limit(Math.ceil(length(points)/6),24,240)
  return [Array.from({length:n+1},(_,i)=>{
   const t=i/n,r=lerp(a,b,t),s=lerp(b,c,t),u=lerp(c,d,t)
   return lerp(lerp(r,s,t),lerp(s,u,t),t)
  })]
 }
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
function segment(road,path){
 const r={...road,path}
 if(road.traffic){
  r.traffic={...road.traffic}
  if(key(path[0])!==key(road.path[0])){delete r.traffic.start;delete r.traffic.noUStart;delete r.traffic.rest;delete r.traffic.toll}
  if(key(path.at(-1))!==key(road.path.at(-1))){delete r.traffic.end;delete r.traffic.noUEnd}
 }
 return r
}
function splitRoads(existing,incoming,field){
 const roads=existing.concat(incoming)
 const elevated=roads.map(engineered)
 // Old saves store automatic bridges as ungraded polylines. For a new
 // overpass, use the existing deck and approaches, including above water.
 const decks=new Map()
 function altitude(i,p,q,t,pos){
  if(elevated[i])return level(field,p)*(1-t)+level(field,q)*t
  if(!decks.has(i))decks.set(i,profile(roads[i],field))
  const sample=decks.get(i)
  if(!sample.bridge)return ground(field,pos)
  const s=slices[i].vertices.find(v=>v.p===p).s+distance(p,q)*t
  const u=limit(s/sample.len*(sample.pts.length-1),0,sample.pts.length-1)
  const j=Math.min(sample.pts.length-2,Math.floor(u))
  return sample.pts[j].y*(1-u+j)+sample.pts[j+1].y*(u-j)
 }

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
   const gap=(types[roads[j].type].width+types[roads[i].type].width)*.5
   for(let m=1;m<a.vertices.length;m++)for(let n=1;n<b.vertices.length;n++){
    const pa=a.vertices[m-1],pb=b.vertices[n-1],p=pa.p,q=pb.p
    const e=a.vertices[m].p,f=b.vertices[n].p
    const u=delta(p,e),v=delta(q,f),r=delta(p,q),den=cross(u,v)
    const lu=distance(p,e),lv=distance(q,f)
    if(!lu||!lv)continue
    if(Math.abs(den)<.00001*lu*lv){
     if(Math.abs(cross(r,u))/lu<gap-.01){
      const lo=(r.x*u.x+r.z*u.z)/lu,hi=lo+(u.x*v.x+u.z*v.z)/lu
      const start=Math.max(0,Math.min(lo,hi)),end=Math.min(lu,Math.max(lo,hi))
      if(end-start>.01){
       if(!elevated[i]&&!elevated[j])throw Error('Đường chồng lên tuyến hiện có')
       const diff=d=>altitude(i,p,e,d/lu,lerp(p,e,d/lu))-altitude(j,q,f,(d-lo)/(hi-lo),lerp(q,f,(d-lo)/(hi-lo)))
       const count=Math.ceil((end-start)/5),initial=diff(start)
       for(let h=0;h<=count;h++){
        const delta=diff(start+(end-start)*h/count)
        if(initial*delta<0||Math.abs(delta)<5.999)throw Error('Hai tầng đường cần cách nhau ít nhất 6 m')
       }
      }
     }
     continue
    }
    const t=cross(r,v)/den,k=cross(r,u)/den
    if(t*lu<-.005||k*lv<-.005||(t-1)*lu>.005||(k-1)*lv>.005)continue
    const joint=round(lerp(p,e,t))
    if(elevated[i]||elevated[j]){
     const y=altitude(i,p,e,t,joint),other=altitude(j,q,f,k,joint)
     const clearance=Math.abs(y-other)
     if(clearance>=6-.001){
      const run=gap*.5*lu*lv/Math.abs(den)
      const grade=(index,a,b,len)=>elevated[index]?Math.abs(level(field,a)-level(field,b))/len:0
      if(clearance-run*(grade(i,p,e,lu)+grade(j,q,f,lv))<5.99)throw Error('Thiếu tĩnh không tại mép đường')
      if(roads[i].structure==='fill'||roads[j].structure==='fill')throw Error('Đường đắp không thể vượt tuyến khác. Chọn cầu.')
      continue
     }
     if((!elevated[i]||!elevated[j])&&ground(field,joint)<=0)throw Error('Giữ khoảng cách 6 m với mặt cầu tự động')
     if(clearance>.03)throw Error('Hai tầng đường cần cách nhau ít nhất 6 m')
     const h=(!elevated[i]||!elevated[j])?0:Math.round((other-ground(field,joint))*1000)/1000
     if(h)joint.h=h
    }
    if(Math.abs(den)/(lu*lv)<.23){
     // End-to-end continuation may differ by a few degrees, unlike a crossing.
     const shared=Math.min(t,1-t)*lu<.005&&Math.min(k,1-k)*lv<.005
     if(!shared||(u.x*v.x+u.z*v.z)*(t-.5)*(k-.5)>=0)throw Error('Góc giao quá hẹp')
    }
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
   const r=segment(roads[i],path)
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
 const custom=engineered(road)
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
  if(custom){
   const t=(d-s)/(distance(a,b)||1)
   const y=level(field,a)*(1-t)+level(field,b)*t
   const tunnel=y<raw-1||wet&&y<0
   if(wet&&(tunnel?y>raw-4:y<6))throw Error('Tuyến qua nước cần cầu cao 6 m hoặc hầm dưới đáy 4 m')
   if(tunnel&&road.structure==='fill')throw Error('Đường đắp đi xuyên địa hình. Chọn hầm hoặc nâng đường.')
   const elevated=!tunnel&&(wet||y-raw>1)
   if(elevated&&road.structure!=='fill')bridge+=step
   pts.push({...p,d,raw,wet,y,elevated,tunnel})
   continue
  }
  if(wet)bridge+=step
  pts.push({...p,d,raw,wet,y:wet?7:raw})
 }
 if(!custom){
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
 }
 for(let i=0;i<=n;i++){
  const a=pts[Math.max(0,i-1)],b=pts[Math.min(n,i+1)]
  const span=distance(a,b)||1
  pts[i].nx=-(b.z-a.z)/span;pts[i].nz=(b.x-a.x)/span
  if(i)slope=Math.max(slope,Math.abs(pts[i].y-a.y)*100/step)
 }
 if(slope>cfg.grade+.001)throw Error('Dốc '+slope.toFixed(1)+'% vượt giới hạn '+cfg.grade+'%')
 const tunnel=pts.slice(1).filter(p=>p.tunnel).length*step
 const fill=road.structure==='fill'?pts.slice(1).filter(p=>p.elevated).length*step:0
 return {pts,len,bridge:Math.min(len,bridge),tunnel,fill,slope,cost:Math.ceil(cfg.cost*(len+bridge*4+tunnel*6+fill)),type:road.type,kind:sectionFor(road),structure:road.structure,custom,style:road.style}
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
  const one=r.one??(cfg.one?1:0)
  const edge={id,from:a.id,to:b.id,type:r.type,style:r.style,one,length:length(r.path),speed:cfg.speed,lanes:[],utilities:!cfg.fast}
  a.links.push(id);b.links.push(id)
  for(let l=0;l<cfg.lanes;l++){
   const [from,to]=(one?one>0:l<cfg.lanes/2)?[a,b]:[b,a]
   const lane={edge:id,index:l,from:from.id,to:to.id,shared:cfg.lanes===1&&!one}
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
export function closestNode(roads,p,radius){
 let nearest,gap=Infinity
 for(const n of graph(roads).nodes.values()){
  const d=distance(p,n)+Math.abs((p.h||0)-(n.h||0))*2
  if(d<=radius&&d<gap){gap=d;nearest=n}
 }
 return nearest
}
function validatePath(path,type){
 if(path.length>256)throw Error('Chia tuyến thành các đoạn ngắn hơn')
 const r=minCurve(path)
 if(r<types[type].width*.56)throw Error('Cua quá gắt · Tăng bán kính lên '+Math.ceil(types[type].width*.56)+' m')
 for(let i=1;i<path.length;i++){
  const a=path[i-1],b=path[i],u=delta(a,b)
  if(distance(a,b)<.001)throw Error('Hai điểm trùng nhau')
  for(let j=i+2;j<path.length;j++){
   const c=path[j-1],d=path[j],v=delta(c,d),den=cross(u,v)
   if(!den)continue
   const t=cross(delta(a,c),v)/den,k=cross(delta(a,c),u)/den
   if(t>=0&&t<=1&&k>=0&&k<=1)throw Error('Đường tự cắt. Chia thành hai lượt xây.')
  }
 }
}
export function plan(roads,field,{mode,type,points,radius=15,style,spacing,structure,peak=0,kit,ramp}){
 const kind=types[type]
 let moved

 let next,added=[],removed,paths=[]
 try{
  if(mode==='interchange'){
   const incoming=interchange(field,points,type,kit,ramp)
   paths=incoming.map(road=>road.path)
   for(const r of incoming)validatePath(r.path,r.type)
   ;({next,added}=splitRoads(roads,incoming,field))
  }else if(mode==='move'||mode==='merge'){
   const n=closestNode(roads,points[0],Math.max(14,radius))
   if(!n)throw Error('Chọn một nút đường')
   const rest=roads.filter((_,i)=>!n.links.includes(i))
   if(mode==='merge'){
    if(n.links.length!==2)throw Error('Chỉ gộp nút có đúng hai nhánh')
    const [a,b]=n.links.map(i=>roads[i])
    if(a.type!==b.type||a.structure!==b.structure||JSON.stringify(a.style)!==JSON.stringify(b.style))throw Error('Hai đoạn cần cùng mặt cắt và kết cấu')
    const first=key(a.path[0])===n.id?-1:1,last=key(b.path[0])===n.id?1:-1
    const dir=r=>r.one??(types[r.type].one?1:0)
    if(first*dir(a)!==last*dir(b))throw Error('Hai đoạn khác chiều lưu thông')
    const left=first>0?a.path:a.path.slice().reverse(),right=last>0?b.path:b.path.slice().reverse()
    const path=[...left,...right.slice(1)]
    if(key(path[0])===key(path.at(-1)))throw Error('Giữ lại ít nhất hai nút trên vòng khép kín')
    validatePath(path,a.type)
    if(minCurve(path)<types[a.type].width||Math.abs(Math.atan2(cross(delta(left.at(-2),n),delta(n,right[1])),(n.x-left.at(-2).x)*(right[1].x-n.x)+(n.z-left.at(-2).z)*(right[1].z-n.z)))>.32)throw Error('Giữ nút để bo góc cua này')
    added=[{...a,path,...dir(a)?{one:dir(a)*first}:{}}]
    if(a.traffic||b.traffic){
     if(['limit','local','hours','closed','noParking','priority','toll','rest'].some(k=>JSON.stringify(a.traffic?.[k])!==JSON.stringify(b.traffic?.[k])))throw Error('Đặt cùng quy định giao thông trước khi gộp')
     const traffic=added[0].traffic={...a.traffic}
     delete traffic.start;delete traffic.end;delete traffic.noUEnd;delete traffic.noUStart
     if(a.traffic?.[first>0?'noUStart':'noUEnd'])traffic.noUStart=true
     if(b.traffic?.[last>0?'noUEnd':'noUStart'])traffic.noUEnd=true
     const start=a.traffic?.[first>0?'start':'end'],end=b.traffic?.[last>0?'end':'start']
     if(start)traffic.start=start
     if(end)traffic.end=end
    }
    next=rest.concat(added);paths=[path];moved={from:n.id}
   }else{
    const to=round({...points[1],h:n.h})
    if(distance(n,to)<1)throw Error('Dời nút ít nhất 1 m')
    const incoming=n.links.map(i=>{
     const r=roads[i],head=key(r.path[0])===n.id
     const path=r.path.map((p,j)=>{
      const t=head?1-j/(r.path.length-1):j/(r.path.length-1)
      return round({...p,x:p.x+(to.x-n.x)*t,z:p.z+(to.z-n.z)*t})
     })
     validatePath(path,r.type)
     return {...r,path}
    })
    paths=incoming.map(r=>r.path)
    ;({next,added}=splitRoads(rest,incoming,field))
    moved={from:n.id,to:key(to)}
   }
  }else if(['upgrade','delete','split'].includes(mode)){
   const q=nearest(roads,points[0],field)
   if(!q||q.d>radius+types[roads[q.index].type].width*.5)throw Error('Chọn một đoạn đường hiện có')
   removed=roads[q.index]
   paths=[removed.path]
   next=roads.slice()
   if(mode==='delete')next.splice(q.index,1)
   else if(mode==='split'){
    const mid=round(q),p=removed.path,j=q.segment
    const left=p.slice(0,j),right=p.slice(j)
    if(distance(p[0],mid)<minLength(removed.type)||distance(p.at(-1),mid)<minLength(removed.type))throw Error('Điểm chia quá gần đầu đường')
    if(distance(left.at(-1),mid)>.01)left.push(mid)
    if(distance(right[0],mid)>.01)right.unshift(mid)
    added=[segment(removed,left),segment(removed,right)];paths=[left,right]
    next.splice(q.index,1,...added)
   }else{
    const options=normalizeStyle(type,style??removed.style)
    if(removed.type===type&&JSON.stringify(options)===JSON.stringify(removed.style))throw Error('Đường đã có mặt cắt này')
    const update={...removed,type,style:options}
    if(type!==removed.type){
     delete update.one
     if(update.traffic){
      update.traffic={...update.traffic}
      delete update.traffic.start;delete update.traffic.end
      if(!types[type].highway){delete update.traffic.rest;delete update.traffic.toll}
      if(types[type].active||types[type].bus)delete update.traffic
     }
    }
    added=[update];next[q.index]=update
   }
  }else{
   if(mode==='blocks'&&(peak||points.some(p=>p.h)))throw Error('Bàn cờ cần đặt trên mặt đất')
   paths=drawPaths(mode,points,type)
   if(!paths.length)throw Error('Chọn điểm tiếp theo')
   if(mode==='parallel'){
    const gap=spacing??kind.width+12
    if(Math.abs(gap)<kind.width+1)throw Error('Khoảng cách giữa hai tim đường quá nhỏ')
    paths.push(parallel(paths[0],gap))
   }
   const incoming=paths.map(path=>{
    validatePath(path,type)
    const graded=gradePath(path,points[0],points.at(-1),peak,field,kind).map(round)
    const opts=normalizeStyle(type,style)
    return {type,path:graded,...opts?{style:opts}:{},...graded.some(p=>p.h)?{structure:structure||'deck'}:{}}
   })
   ;({next,added}=splitRoads(roads,incoming,field))
  }
  if(next.length>2000)throw Error('Tối đa 2.000 đoạn đường trong bản này')
  const changed=new Set(added)
  if(added.length)checkEnds(next,changed)
  const samples=next.map(r=>profile(r,field))
  const previews=removed&&mode==='delete'?[profile(removed,field)]:samples.filter((_,i)=>changed.has(next[i]))
  const sum=prop=>previews.reduce((s,p)=>s+p[prop],0)
  let cost=sum('cost')
  if(mode==='delete')cost=0
  if(mode==='merge'||mode==='split')cost=0
  if(mode==='move')cost=Math.ceil(cost*.2)
  if(mode==='upgrade')cost=Math.ceil(Math.max(cost*.2,cost-profile(removed,field).cost*.7))
  return {next,samples,previews,cost,moved,curveRadius:Math.min(...paths.map(minCurve)),tunnel:sum('tunnel'),fill:sum('fill'),len:sum('len'),bridge:sum('bridge'),slope:Math.max(...previews.map(p=>p.slope)),paths}
 }catch(error){return {error:error.message,paths}}
}
