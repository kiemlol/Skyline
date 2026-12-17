// All distances are in metres. Each link contributes one mouth to the junction.
// Cut the street and build the corners using exactly the same end sections.
import {types,lerp,distance} from './roads.js'

function at(pts,d){
 let lo=0,hi=pts.length-1
 while(hi-lo>1){
  const k=(lo+hi)>>1
  if(pts[k].d<=d)lo=k
  else hi=k
 }
 const a=pts[lo],b=pts[hi],t=(d-a.d)/(b.d-a.d)
 const p=lerp(a,b,t)
 for(const key of ['nx','nz','y','raw'])p[key]=a[key]+(b[key]-a[key])*t
 const l=Math.hypot(p.nx,p.nz)||1
 return {...p,d,nx:p.nx/l,nz:p.nz/l,wet:a.wet||b.wet,tunnel:a.tunnel||b.tunnel,elevated:a.elevated||b.elevated}
}

export function junctions({paved,smooth},network){
 const ends=paved.map(()=>[null,null]),joins=[]
 for(const node of network.nodes.values()){
  if(smooth.has(node.id)||node.links.length<2)continue
  const arms=node.links.map(i=>{
   const r=paved[i],kind=r.kind||types[r.type]
   const side=network.edges[i].from===node.id?0:1
   const p=r.pts.at(-side),sign=side?-1:1
   const dx=p.nz*sign,dz=-p.nx*sign
   const w=kind.width/2
   const other=network.nodes.get(network.edges[i][side?'from':'to'])
   const tangent=side?r.pts.findLast(p=>p.half):r.pts.find(p=>p.half)
   const max=other.links.length===1 ? r.len-.25 : tangent
    ? Math.max(.1,(side?r.len-tangent.d:tangent.d)-.05) : r.len*.495
   const arm={multi:node.links.length>2,i,side,dx,dz,sign,angle:Math.atan2(dz,dx),w,kind,cut:0,max}
   ends[i][side]=arm
   return arm
  }).sort((a,b)=>a.angle-b.angle)
  for(const [i,a] of arms.entries()){
   const b=arms[(i+1)%arms.length],c=a.dx*b.dx+a.dz*b.dz,s=a.dx*b.dz-a.dz*b.dx
   const room=Math.min(7,Math.max(2.6,Math.min(a.w,b.w)*.62))
   const k=s>.15?Math.sqrt((1+c)/(1-c)):0
   // Intersection of the two outer kerb lines plus the tangent setback.
   const u=s>.15?(b.w+c*a.w)/s:0,v=s>.15?(a.w+c*b.w)/s:0
   // Give the two tangent points the same setback. Clamping just one
   // side makes the pavement on the long arm fold over a short arm.
   const scale=Math.min(1,u>0?(a.max-.25)/u:1,v>0?(b.max-.25)/v:1)
   const extra=Math.min(room*k,a.max-scale*u,b.max-scale*v)
   a.cut=Math.max(a.cut,2,scale*u+extra)
   b.cut=Math.max(b.cut,2,scale*v+extra)
  }
  for(const a of arms){
   const {len,pts}=paved[a.i]
   a.cut=Math.min(a.max,a.cut)
   a.point=at(pts,a.side?len-a.cut:a.cut)
   a.dx=a.point.nz*a.sign;a.dz=-a.point.nx*a.sign
  }
  // Where two setbacks compete for a short link, taper the inside
  // sidewalk rather than folding it through the pavement on the other arm.
  for(const [i,a] of arms.entries()){
   const b=arms[(i+1)%arms.length],cos=a.dx*b.dx+a.dz*b.dz,sin=a.dx*b.dz-a.dz*b.dx
   if(sin<=.15)continue
   const dx=b.point.x-a.point.x,dz=b.point.z-a.point.z
   const alongA=(dx*b.dz-dz*b.dx)/-sin,alongB=(dx*a.dz-dz*a.dx)/-sin
   const scale=Math.min(1,
    (alongA-.08)*sin/Math.max(.0001,b.w+cos*a.w),
    (alongB-.08)*sin/Math.max(.0001,a.w+cos*b.w))
   if(scale<1){
    a.point[a.sign]=Math.max(a.w-a.kind.walk+.22,a.w*scale)
    b.point[-b.sign]=Math.max(b.w-b.kind.walk+.22,b.w*scale)
   }
  }
  joins.push({node,arms})
 }
 const links=paved.map(({pts,len,type},i)=>{
  const [head,tail]=ends[i]
  const from=head?.cut||0,to=len-(tail?.cut||0)
  const crossings=ends[i].filter(a=>a&&a.multi)
  const straight=pts.filter(p=>p.half)
  const available=straight.length?(head?straight[0].d-from:to-straight.at(-1).d):to-from
  const zebra=type>0&&!types[type].fast&&!types[type].active&&available>4*crossings.length+1
  const before=zebra&&head?.multi?from+3.1:from,after=zebra&&tail?.multi?to-3.1:to
  const list=pts.filter(p=>p.d>before+.001&&p.d<after-.001)
  if(before>from)list.unshift({...at(pts,before),crossing:true})
  if(after<to)list.push({...at(pts,after),crossing:true})
  list.unshift(head?.point||pts[0]);list.push(tail?.point||pts.at(-1))
  // Carry a constricted sidewalk across a short connector. Jumping back
  // to full width on a 20 cm remnant would intersect the other curb.
  for(const sign of [-1,1]){
   if(!head?.point[sign]&&!tail?.point[sign])continue
   const w=types[type].width/2
   const start=head?.point[sign]??w,end=tail?.point[sign]??w
   for(const [j,p] of list.entries()){
    const width=to-from<2&&head&&tail ? Math.min(start,end)
     : Math.min(w,start+(p.d-from)*.14,end+(to-p.d)*.14)
    if(width>=w||p.half||(!j&&!head)||(j===list.length-1&&!tail))continue
    if(p===head?.point||p===tail?.point)p[sign]=width
    else list[j]={...p,[sign]:width}
   }
  }
  return {...paved[i],pts:list,type,head,tail}
 })
 return {links,joins}
}

// Interpolate both kerb lines and the pavement edge independently. This also
// handles the straight outer sidewalk opposite the side street of a T junction.
export function corners(a,b){
 const sin=a.dx*b.dz-a.dz*b.dx,cos=a.dx*b.dx+a.dz*b.dz
 const factor=sin>.15?4/3*Math.tan(Math.acos(Math.max(-1,Math.min(1,-cos)))/4)*sin/(1+cos):.6
 const widths=(a,side)=>[a.w-a.kind.walk-.15,a.w-a.kind.walk+.15,a.point[side]??a.w]
 const right=widths(b,-b.sign)
 const arcs=widths(a,a.sign).map((w,i)=>{
  const v=right[i],p=a.point,q=b.point
  const start={x:p.x-a.dz*w,z:p.z+a.dx*w}
  const end={x:q.x+b.dz*v,z:q.z-b.dx*v}
  const length=distance(start,end)
  const dx=end.x-start.x,dz=end.z-start.z
  const h=sin>.15?Math.max(0,(dz*b.dx-dx*b.dz)/sin)*Math.min(.85,factor):Math.min(length*.49,a.cut*.6)
  const k=sin>.15?Math.max(0,(dz*a.dx-dx*a.dz)/sin)*Math.min(.85,factor):Math.min(length*.49,b.cut*.6)
  const u={x:start.x-a.dx*h,z:start.z-a.dz*h},t={x:end.x-b.dx*k,z:end.z-b.dz*k}
  return f=>{
   const s=1-f
   const pos=lerp(lerp(lerp(start,u,f),lerp(u,t,f),f),lerp(lerp(u,t,f),lerp(t,end,f),f),f)
   return [pos.x,a.point.y*s+b.point.y*f+.19,pos.z]
  }
 })
 return Array.from({length:17},(_,i)=>arcs.map(f=>f(i/16)))
}
