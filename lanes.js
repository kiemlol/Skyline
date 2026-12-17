import {truckBan,approachEnd,turnBit,applyTiming} from './traffic-rules.js'
// World metres in X,Z. A positive lateral offset is on the driver's right.
import {junctions} from './junctions.js'
import {types,distance,project} from './roads.js'
export const clamp=(v,l,h)=>Math.max(l,Math.min(h,v))
export function sample(link,d,offset=0){
 const ps=link.pts,s=clamp(d,0,link.len)+ps[0].d
 let lo=0,hi=ps.length-1
 while(hi-lo>1){const k=(lo+hi)>>1;if(ps[k].d<=s)lo=k;else hi=k}
 const a=ps[lo],b=ps[hi],t=(s-a.d)/Math.max(.00001,b.d-a.d)
 const mix=k=>a[k]+(b[k]-a[k])*t
 let nx=mix('nx'),nz=mix('nz')
 const scale=Math.hypot(nx,nz)||1;nx/=scale;nz/=scale
 const width=p=>p.half?p.half-p.walk:link.half
 const w=width(a)+(width(b)-width(a))*t
 if(Math.abs(offset)<=link.half)offset*=w/link.half
 else offset=Math.sign(offset)*(w+Math.abs(offset)-link.half)
 return {x:mix('x')+nx*offset,z:mix('z')+nz*offset,y:mix('y'),nx,nz,yaw:Math.atan2(nz,-nx),pitch:Math.atan2(b.y-a.y,b.d-a.d)}
}
export function nearestPoint(link,p){
 let best=Infinity,d=0
 for(let i=1;i<link.pts.length;i++){
  const a=link.pts[i-1],b=link.pts[i],q=project(p,a,b)
  if(q.d<best){d=a.d-link.pts[0].d+q.t*(b.d-a.d);best=q.d}
 }
 return {d,gap:best}
}
// On divided roads the pedestrian interval must accommodate a full crossing.
// Each walk phase only closes the mouths of the roads it crosses.
export function walkPhase(node,id,t){
 if(node.rule!=='signal')return true
 if(node.priority?.until>t)return false
 const cycle=node.cycle??(node.trunk?48:24),phase=((t+node.delay)%cycle+cycle)%cycle
 const start=node.axes.get(id)?0:node.split??(node.trunk?22:11)
 return phase>=start&&phase<start+3
}
export function lightState(node,id,t){
 if(node.rule!=='signal')return 'free'
 const p=node.priority
 if(p?.until>t){
  if(id!==p.id||t<p.from+1||t>p.until-.65)return 'red'
  return t<p.until-1.9?'green':'amber'
 }
 const axis=node.axes.get(id)
 const cut=node.split??(node.trunk?22:11),cycle=node.cycle??(node.trunk?48:24)
 const phase=((t+node.delay)%cycle+cycle)%cycle
 const u=axis?phase-cut:phase,end=axis?cycle-cut:cut
 const red=node.timing?.red??.65,amber=node.timing?.amber[axis]??1.25
 return u<0||u>=end-red?'red':u<end-red-amber?'green':'amber'
}
export function turnAt(a,b){
 if(a.link===b.link)return -1
 if(a.to?.freeway&&a.link.kind.highway&&b.link.kind.role==='ramp')return 1
 if(a.to?.freeway&&b.link.kind.highway&&a.link.kind.role==='ramp')return 0
 const h=a.endYaw-b.startYaw,d=Math.atan2(Math.sin(h),Math.cos(h))
 return Math.abs(d)<.46?0:Math.sign(d)
}
export function laneOffset(arc,lane){
 const l=arc.link
 if(l.type===0)return (l.one?0:1.045)*arc.sign
 return l.one?arc.sign*(-l.half+(lane+.5)*l.step):arc.sign*(lane+.5)*l.step
}
export function place(arc,u,lane){
 const l=arc.link,outer=l.lanes-1
 let off=laneOffset(arc,lane)
 if(lane>outer&&l.kind.highway){
  const k=clamp(Math.max(arc.accel?(110-u)/28:0,arc.decel?(110-arc.len+u)/28:0),0,1)
  off=laneOffset(arc,outer)+arc.sign*(lane-outer)*(l.step*.5+l.kind.walk*.43)*k
 }
 const p=sample(l,arc.sign>0?u:arc.len-u,off)
 if(arc.sign<0){p.yaw+=Math.PI;p.pitch*=-1}
 return p
}
// Single-source shortest paths. The same heap implementation runs in the worker and
// synchronously for the first query before a worker result is available.
function tree(adj,start){
 const costs=new Float64Array(adj.length).fill(Infinity),prev=new Int32Array(adj.length).fill(-1)
 const heap=[[0,start]]
 costs[start]=0
 while(heap.length){
  const [cost,u]=heap[0],last=heap.pop()
  if(heap.length){
   let i=0
   while(i*2+1<heap.length){
    let c=i*2+1
    if(c+1<heap.length&&heap[c+1][0]<heap[c][0])c++
    if(heap[c][0]>=last[0])break
    heap[i]=heap[c];i=c
   }
   heap[i]=last
  }
  if(cost!==costs[u])continue
  for(const [to,weight,id] of adj[u]){
   const d=cost+weight
   if(d>=costs[to])continue
   prev[to]=id;costs[to]=d
   let i=heap.length
   while(i>0&&heap[(i-1)>>1][0]>d){heap[i]=heap[(i-1)>>1];i=(i-1)>>1}
   heap[i]=[d,to]
  }
 }
 return {prev,costs}
}
export function laneMap(city){
 const {links,joins}=junctions(city.alignment,city.network)
 const nodes=Array.from(city.network.nodes.values(),(n,index)=>({...n,index,axes:new Map(),delay:index*7%24,rule:'yield'}))
 const byId=new Map(nodes.map(n=>[n.id,n])),arcs=[],adj=[],out=nodes.map(()=>[]),incoming=nodes.map(()=>[])
 for(const {node,arms} of joins){
  const j=byId.get(node.id)
  j.arms=arms
  if(arms.length<3)continue
  const major=arms.reduce((a,b)=>a.kind.width>b.kind.width?a:b)
  for(const a of arms)j.axes.set(a.i,Math.abs(a.dx*major.dx+a.dz*major.dz)>.66?0:1)
  j.trunk=major.kind.width>=32&&arms.filter(a=>a.kind.width>=32).length>=2
  // Progress the green wave at around 42 km/h along each arterial.
  if(j.trunk){
   const coordinate=Math.abs(major.dx)>Math.abs(major.dz)?j.x:j.z
   j.delay=(48-Math.round(coordinate/11.7)%48)%48
  }
  j.freeway=arms.some(a=>a.kind.highway)&&arms.some(a=>a.kind.role==='ramp')&&arms.every(a=>a.kind.highway||a.kind.role==='ramp')
  const choice=city.controls?.[j.id]
  j.uturn=choice==='turn'||choice==='circle'
  j.radius=Math.min(5,...arms.map(a=>Math.min(a.cut*.55,a.w-a.kind.walk-.65)))
  j.rings=choice==='circle'&&arms.every(a=>a.kind.lanes>=4&&a.cut>10)&&j.radius>=3?2:1
  j.slip=choice==='slip'
  j.rule=choice==='turn'||j.slip?'signal':(choice==='circle'&&j.radius<2)?'yield':choice||(j.freeway?'merge':arms.length>3||major.w>=10?'signal':'yield')
 }
 for(const [i,l] of links.entries()){
  const e=city.network.edges[i],k=l.kind||types[l.type],one=e.one,half=k.width/2-k.walk
  Object.assign(l,{id:i,kind:k,half,one,len:l.pts.at(-1).d-l.pts[0].d,step:half*2/k.lanes,
   lanes:one?k.lanes:Math.ceil(k.lanes/2),arcs:[],a:byId.get(e.from),b:byId.get(e.to),load:0})
  if(k.active)continue
  for(const sign of [1,-1]){
   if(one&&one!==sign)continue
   const from=sign>0?l.a:l.b,to=sign>0?l.b:l.a
   const a={id:arcs.length,link:l,sign,from,to,len:l.len}
   a.startYaw=place(a,0,0).yaw;a.endYaw=place(a,a.len,0).yaw
   arcs.push(a);l.arcs.push(a)
   out[from.index].push(a);incoming[to.index].push(a)
  }
 }
 // Separate local labour markets when a bridge or connecting road is removed.
 for(const start of nodes){
  if(start.component!==undefined)continue
  start.component=start.index
  const stack=[start]
  while(stack.length){
   const n=stack.pop()
   for(const id of n.links){
    const l=links[id],other=l.a===n?l.b:l.a
    l.component=start.index
    if(other.component!==undefined)continue
    other.component=start.index;stack.push(other)
   }
  }
 }
 // Each state describes the direction in which a vehicle reaches a junction.
 // Only legal movements enter the graph, so the search can go around a block.
 const legal=(a,b)=>a.link===b.link?a.to.uturn:!a.to.freeway||
  ((a.link.kind.highway||b.link.kind.highway)&&Math.cos(a.endYaw-b.startYaw)>.24)
 const allowed=(a,b)=>legal(a,b)&&!b.link.closed&&!(a.noUTurn&&a.link===b.link)&&(!a.masks||!!(a.permitted&turnBit(turnAt(a,b))))
 const penalty=(a,b)=>a.link===b.link?7:turnAt(a,b)?1.7:0
 for(const n of nodes)n.baseDelay=n.delay
 for(const a of arcs){
  a.options=out[a.to.index].filter(b=>legal(a,b))
  a.accel=a.link.kind.highway&&a.len>72&&incoming[a.from.index].some(b=>b.link.kind.role==='ramp'&&legal(b,a))
  a.decel=a.link.kind.highway&&a.len>72&&a.options.some(b=>b.link.kind.role==='ramp')
  a.exits=out[a.to.index].reduce((mask,b)=>!legal(a,b)?mask:mask|turnBit(turnAt(a,b)),0)
 }
 let busAdj,wideAdj,cargoAdj,truckAdj,planRevision=0
 function configure(){
  planRevision++
  for(const l of links){
   const policy=city.roads?.[l.id]?.traffic
   l.speedLimit=policy?.limit?Math.min(l.kind.speed,policy.limit):l.kind.speed
   l.policy=policy||{}
   l.closed=!!policy?.closed
   l.local=truckBan(l.policy,city.calendar*24%24)
   for(const a of l.arcs){
    a.planRevision=planRevision
    a.noUTurn=!!policy?.[a.sign>0?'noUEnd':'noUStart']
    const masks=policy?.[approachEnd(a)]
    a.masks=a.to.links.length>=3&&masks?.length===l.lanes?masks:null
    a.permitted=a.masks?.reduce((mask,n)=>mask|n,0)??7
   }
  }
  for(const n of nodes){
   if(n.rule==='signal')applyTiming(n,city.timings?.[n.id])
   n.priorityRoad=n.links.some(i=>links[i].policy.priority)
  }
  adj.length=0
  for(const a of arcs)adj.push(out[a.to.index].filter(b=>allowed(a,b)).map(b=>[b.id,0,a.id,penalty(a,b)]))
  // Each filtered graph shares the cost records with the base graph.
  const filter=(rows,ok)=>rows.map(list=>list.filter(([id])=>ok(arcs[id].link)))
  busAdj=links.some(l=>l.kind.bus)?filter(adj,l=>l.type!==0):null
  if(busAdj)for(let i=0;i<adj.length;i++)adj[i]=adj[i].filter(([id])=>!arcs[id].link.kind.bus)
  wideAdj=links.some(l=>l.type===0)?filter(adj,l=>l.type!==0):null
  // Freight already on a restricted link can leave when the window starts.
  cargoAdj=links.some(l=>l.local)?filter(adj,l=>!l.local):null
  truckAdj=cargoAdj&&wideAdj?filter(cargoAdj,l=>l.type!==0):cargoAdj
  cache.clear();jobs.clear();refresh()
 }
 const cache=new Map(),jobs=new Set()
 let worker,epoch=0
 const limit=Math.min(384,Math.ceil(650000/Math.max(1,arcs.length)))
 function cacheTree(n,t){
  if(!cache.has(n)&&cache.size>=limit)cache.delete(cache.keys().next().value)
  cache.set(n,t)
 }
 function refresh(){
  for(const l of links)l.seconds=3.6/l.speedLimit*(1+Math.min(1,l.load)*1.5)+(l.collision?90:l.policy.toll?6:0)/Math.max(1,l.len)
  for(const list of (busAdj?adj.concat(busAdj):adj))for(const row of list){
   const b=arcs[row[0]]
   row[1]=b.len*b.link.seconds+(b.to.rule==='signal'?4:b.to.links.length>2?2:.15)+row[3]
  }
  epoch++
  if(worker){
   if(wideAdj||busAdj||cargoAdj)for(const key of cache.keys())if(key<0)cache.delete(key)
   const starts=[...jobs].slice(-Math.min(128,limit))
   jobs.clear()
   worker.postMessage({adj,starts,epoch})
  }else cache.clear()
 }
 configure()
 if(typeof Worker!=='undefined'&&arcs.length){
  try{
   const src='const solve='+tree.toString()+';onmessage=({data:{adj,starts,epoch}})=>{for(const n of starts){const r=solve(adj,n);postMessage({n,r,epoch},[r.costs.buffer,r.prev.buffer])}}'
   const url=URL.createObjectURL(new Blob([src],{type:'text/javascript'}))
   worker=new Worker(url);URL.revokeObjectURL(url)
   worker.onmessage=({data})=>{if(data.epoch===epoch)cacheTree(data.n,data.r)}
   worker.onerror=()=>{worker?.terminate();worker=null;cache.clear()}
   worker.postMessage({adj,starts:arcs.slice(0,Math.min(100,limit)).map(a=>a.id),epoch})
  }catch{worker=null}
 }
 function route(origin,dest,wide=false,bus=false,cargo=false){
  if(!origin||!dest)return null
  const first=links[origin.edge],last=links[dest.edge]
  if(!first||!last||last.closed||first.closed&&!origin.evacuate||first.component!==last.component)return null
  if(cargo&&(last.local||first.local&&!origin.evacuate))return null
  if(wide&&(first.type===0||last.type===0))return null
  if(!bus&&(first.kind.bus||last.kind.bus))return null
  const restricted=bus&&busAdj||cargo&&(wide?truckAdj:cargoAdj)||wide&&wideAdj
  let best=Infinity,choice
  for(const a of first.arcs){
   if(origin.direction&&a.sign!==origin.direction)continue
   const start=a.sign>0?origin.d:a.len-origin.d
   for(const b of last.arcs){
    if(dest.direction&&b.sign!==dest.direction)continue
    const end=b.sign>0?dest.d:b.len-dest.d
    if(a===b&&end>start+.2)return [{a,start,end}]
    if(worker&&!restricted)jobs.add(a.id)
    const key=restricted?-1-a.id-arcs.length*(bus?1:cargo&&cargoAdj?wide?3:2:0):a.id
    if(!cache.has(key))cacheTree(key,tree(restricted||adj,a.id))
    const {costs,prev}=cache.get(key)
    for(const prevArc of incoming[b.from.index]){
     if(!allowed(prevArc,b)&&!(b.from.links.length===1&&(prevArc===a||a.link===b.link)))continue
     const cost=(a.len-start)*first.seconds+costs[prevArc.id]+penalty(prevArc,b)+end*last.seconds
     if(!Number.isFinite(cost)||cost>=best)continue
     best=cost;choice={a,b,start,end,prev,prevArc}
    }
   }
  }
  if(!choice)return null
  const {a,b,start,end,prev,prevArc}=choice
  const path=[{a:b,start:0,end}]
  for(let id=prevArc.id;id!==a.id;id=prev[id]){
   const step=arcs[id];path.push({a:step,start:0,end:step.len})
  }
  path.push({a,start,end:a.len})
  return path.reverse()
 }
 return {nodes,links,arcs,route,refresh,configure,allowed,dispose:()=>worker?.terminate(),get background(){return !!worker}}
}
// Join consecutive lanes at the same mouths as the rendered pavement.
export function connector(a,lane,b,nextLane,radius=5.6){
 const p=place(a,a.len,lane),q=place(b,0,nextLane),n=a.to
 const pts=[p],span=distance(p,q)
 if(n.rule==='circle'){
  const r=n.radius+1.36+(n.rings===2&&lane>0?2.9:0)
  const alpha=Math.atan2(p.z-n.z,p.x-n.x),beta=Math.atan2(q.z-n.z,q.x-n.x)
  const sweep=(alpha-beta+Math.PI*2)%(Math.PI*2)
  const steps=Math.max(4,Math.ceil(sweep*5))
  for(let i=0;i<=steps;i++){
   const ang=alpha-sweep*i/steps
   pts.push({x:n.x+Math.cos(ang)*r,z:n.z+Math.sin(ang)*r,y:p.y+(q.y-p.y)*i/steps})
  }
 }else if(span>.18){
  const h=span*(n.slip&&turnAt(a,b)>0?.32:a.link===b.link?.68:clamp(.36+(radius-3)*.015,.34,.51))
  for(let i=1;i<9;i++){
   const t=i/9,u=1-t,f=t*t*(3-2*t)
   pts.push({x:p.x+(q.x-p.x)*f+3*t*u*h*(u*Math.sin(p.yaw)-t*Math.sin(q.yaw)),
    z:p.z+(q.z-p.z)*f+3*t*u*h*(u*Math.cos(p.yaw)-t*Math.cos(q.yaw)),y:p.y+(q.y-p.y)*f})
  }
 }
 pts.push(q)
 let length=0
 for(let i=1;i<pts.length;i++){length+=distance(pts[i-1],pts[i]);pts[i].s=length}
 pts[0].s=0
 return {pts,length}
}
export function along(pts,u){
 let i=1
 while(i<pts.length-1&&pts[i].s<u)i++
 const a=pts[i-1],b=pts[i],t=clamp((u-a.s)/Math.max(.00001,b.s-a.s),0,1)
 return {x:a.x+(b.x-a.x)*t,z:a.z+(b.z-a.z)*t,y:a.y+(b.y-a.y)*t,yaw:Math.atan2(b.x-a.x,b.z-a.z),pitch:Math.atan2(b.y-a.y,b.s-a.s)}
}
