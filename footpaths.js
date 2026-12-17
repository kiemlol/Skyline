// Each approach has two independent kerbs. Side changes are possible only at
// marked crossings. Curves use the same kerb geometry as the street renderer.
import {corners} from './junctions.js'
import {distance} from './roads.js'
import {sample} from './lanes.js'
export function entrance(map,a,vehicle=false){
 const l=map.links[a.edge]
 const p=sample(l,a.d,a.side*(a.bus?l.half+l.kind.walk*.43:vehicle?l.half+.28:l.kind.width/2+1.55))
 p.y+=a.bus?.125:.19
 return p
}
const curb=(l,d,s)=>{
 const p=sample(l,d,s*(l.half+l.kind.walk*.51));p.y+=.124;return p
}
const key=(l,end,side)=>l.id*4+end*2+Number(side>0)
export function footways(map){
 const links=map.links,graph=Array.from({length:links.length*4},()=>[]),ends=[]
 function join(a,b,pts,node){
  let cost=0
  for(let i=1;i<pts.length;i++)cost+=distance(pts[i-1],pts[i])
  if(node)cost+=8
  graph[a].push({to:b,cost,pts,node})
  graph[b].push({to:a,cost,pts:pts.slice().reverse(),node})
 }
 function side(l,a,b,s){
  const n=Math.max(1,Math.ceil(Math.abs(b-a)/4)),pts=[]
  for(let j=0;j<=n;j++)pts.push(curb(l,a+(b-a)*j/n,s))
  return pts
 }
 for(const l of links){
  if(l.kind.fast||l.style?.walk===false)continue
  const ds=ends[l.id]=[l.pts[1].crossing?1.53:0,l.len-(l.pts.at(-2).crossing?1.53:0)]
  for(const s of [-1,1])join(key(l,0,s),key(l,1,s),side(l,ds[0],ds[1],s))
  for(const e of [0,1]){
   const d=ds[e]
   if(!d||d===l.len)continue
   join(key(l,e,-1),key(l,e,1),[curb(l,d,-1),sample(l,d,.18-l.half),sample(l,d,l.half-.18),curb(l,d,1)],e?l.b:l.a)
  }
 }
 for(const n of map.nodes){
  if(n.arms){
   for(const [i,a] of n.arms.entries()){
    const b=n.arms[(i+1)%n.arms.length],l=links[a.i],r=links[b.i]
    if(l.kind.fast||l.style?.walk===false||r.kind.fast||r.style?.walk===false)continue
    const pts=corners(a,b).filter((_,j)=>j%2===0).map(([,[x,y,z],[X,,Z]])=>({x:(x+X)/2,z:(z+Z)/2,y:y-.066}))
    pts.unshift(curb(l,ends[l.id][a.side],a.sign))
    pts.push(curb(r,ends[r.id][b.side],-b.sign))
    join(key(l,a.side,a.sign),key(r,b.side,-b.sign),pts)
   }
  }else if(n.links.length===2){
   const [a,b]=n.links.map(i=>links[i])
   if(a.kind.fast||a.style?.walk===false||b.kind.fast||b.style?.walk===false)continue
   const i=Number(a.b===n),j=Number(b.b===n)
   for(const s of [-1,1]){
    const t=i===j?-s:s
    join(key(a,i,s),key(b,j,t),[curb(a,ends[a.id][i],s),curb(b,ends[b.id][j],t)])
   }
  }
 }
 return function path(o,d,max=400){
  const a=links[o.edge],b=links[d.edge]
  if(!a||!b||a.kind.fast||a.style?.walk===false||b.kind.fast||b.style?.walk===false||a.component!==b.component)return
  const pts=[],crossings=[]
  function add(p){
   const last=pts.at(-1),gap=last?distance(p,last):0
   if(last&&gap<.001)return
   pts.push({...p,s:(last?.s||0)+gap})
  }
  add(entrance(map,o))
  if(a===b&&o.side===d.side)side(a,o.d,d.d,o.side).forEach(add)
  else{
   const seen=new Map(),q=[]
   for(const e of [0,1]){
    const id=key(a,e,o.side),v={id,cost:Math.abs(o.d-ends[a.id][e])}
    seen.set(id,v);q.push(v)
   }
   let cost=max,end
   while(q.length){
    q.sort((x,y)=>y.cost-x.cost)
    const v=q.pop()
    if(v.cost>=cost)break
    if(v!==seen.get(v.id))continue
    for(const e of [0,1])if(v.id===key(b,e,d.side)){
     const sum=v.cost+Math.abs(d.d-ends[b.id][e])
     if(sum<=cost){cost=sum;end=v}
    }
    for(const edge of graph[v.id]){
     const next=v.cost+edge.cost
     if(next>=cost||next>=(seen.get(edge.to)?.cost??Infinity))continue
     const item={cost:next,id:edge.to,prev:v,edge}
     seen.set(item.id,item);q.push(item)
    }
   }
   if(!end)return
   const arcs=[]
   let v=end
   while(v.prev){arcs.unshift(v.edge);v=v.prev}
   side(a,o.d,ends[a.id][(v.id>>1)%2],o.side).forEach(add)
   for(const arc of arcs){
    const start=pts.at(-1).s
    arc.pts.forEach(add)
    if(arc.node)crossings.push({node:arc.node,edge:arc.to>>2,start,end:pts.at(-1).s})
   }
   side(b,ends[b.id][(end.id>>1)%2],d.d,d.side).forEach(add)
  }
  add(entrance(map,d))
  const total=pts.at(-1).s
  if(pts.length>1&&total<=max)return {pts,crossings,total}
 }
}
