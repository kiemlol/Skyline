// Derive the paved alignment without changing saved nodes, costs or lane connectivity.
import {types,distance,lerp} from './roads.js'

function blend(a,b,t){
 const p=lerp(a,b,t)
 for(const k of ['nx','nz','raw','y','d'])p[k]=a[k]+(b[k]-a[k])*t
 const size=Math.hypot(p.nx,p.nz)||1
 p.nx/=size;p.nz/=size
 p.wet=a.wet||b.wet;p.tunnel=a.tunnel||b.tunnel;p.elevated=a.elevated||b.elevated
 return p
}
function arm(sample,id,head){
 const {pts,len}=sample
 const end=head?pts[0]:pts.at(-1)
 const dir=head?1:-1
 const point=d=>{
  const index=Math.min(pts.length-1.0000001,(head?d:len-d)/len*(pts.length-1))
  return blend(pts[Math.floor(index)],pts[Math.floor(index)+1],index%1)
 }
 return {id,head,len,point,dx:end.nz*dir,dz:-end.nx*dir,kind:sample.kind||types[sample.type]}
}
const half=k=>k.width/2
const clamp=(x,lo,hi)=>Math.min(hi,Math.max(lo,x))

// A circular fillet approximated by a tangent cubic. The two halves share their
// midpoint, cross slope, tangent and cross section even if drawn in reverse.
function fillet(a,b){
 const turn=Math.acos(clamp(-a.dx*b.dx-a.dz*b.dz,-1,1))
 const w=Math.max(half(a.kind),half(b.kind))
 const tangent=Math.tan(turn/2)
 const cut=Math.min(a.len*.497,b.len*.497,Math.max(1.2,w*2.25*tangent,a.kind===b.kind?0:w*1.7))
 if(!Number.isFinite(cut)||cut<.3||cut<1.012*w*tangent)return
 const start=a.point(cut),end=b.point(cut)
 if(start.wet||end.wet)return
 const handle=cut*(turn<.001?2/3:4/3*Math.tan(turn/4)/tangent)
 const toward=(p,head)=>({x:p.x+(head?-1:1)*p.nz*handle,z:p.z-(head?-1:1)*p.nx*handle})
 const p1=toward(start,a.head),p2=toward(end,b.head)
 const steps=2*Math.ceil(Math.max(3,turn*8,cut/2))
 // Circular arc for tight, straight approaches. A single cubic can pinch
 // the inside pavement even when the true radius fits.
 const cross=a.dz*b.dx-a.dx*b.dz
 const radius=cut/tangent
 const arc=turn>1.7&&Math.abs(start.nz*(a.head?1:-1)-a.dx)<1e-6&&Math.abs(end.nz*(b.head?1:-1)-b.dx)<1e-6
  &&Math.abs(distance(start,end)-2*radius*Math.sin(turn/2))<1e-5
 const pts=[]
 for(let i=0;i<=steps;i++){
  const t=i/steps,s=t*t*(3-2*t)
  const c=lerp(lerp(start,p1,t),lerp(p1,p2,t),t)
  const d=lerp(lerp(p1,p2,t),lerp(p2,end,t),t)
  const l=distance(c,d)
  if(l<.001)return
  const p={...lerp(c,d,t),nx:(c.z-d.z)/l,nz:(d.x-c.x)/l,
   y:start.y+(end.y-start.y)*t,raw:start.raw+(end.raw-start.raw)*t,wet:false,elevated:start.elevated||end.elevated,tunnel:start.tunnel||end.tunnel,
   half:half(a.kind)*(1-s)+half(b.kind)*s,walk:a.kind.walk*(1-s)+b.kind.walk*s}
  if(arc){
   const sign=Math.sign(cross),sine=Math.sin(turn*t)*sign,cos=Math.cos(turn*t)
   p.nx=a.dx*sine+a.dz*cos;p.nz=-a.dx*cos+a.dz*sine
   p.x=start.x+sign*radius*(a.dz-p.nx)
   p.z=start.z+sign*radius*(-a.dx-p.nz)
  }
  // Never sweep the inside kerb past the centre of curvature.
  const q=pts.at(-1)
  if(q&&Math.hypot(q.nx-p.nx,q.nz-p.nz)*Math.max(p.half,q.half)>distance(p,q)*.99)return
  pts.push(p)
 }
 function part(side,list,dir){
  const sign=(side.head?1:-1)*dir
  return {cut,points:list.map(p=>({...p,nx:sign*p.nx,nz:sign*p.nz}))}
 }
 return [part(a,pts.slice(0,steps/2+1).reverse(),-1),part(b,pts.slice(steps/2),1)]
}

export function alignRoads(samples,network){
 const cuts=samples.map(()=>[null,null])
 const smooth=new Set()
 for(const node of network.nodes.values()){
  if(node.links.length!==2||node.links[0]===node.links[1])continue
  const arms=node.links.map(id=>arm(samples[id],id,network.edges[id].from===node.id))
  const parts=fillet(...arms)
  if(!parts)continue
  arms.forEach((side,i)=>{cuts[side.id][side.head?0:1]=parts[i]})
  smooth.add(node.id)
 }
 const paved=samples.map((profile,i)=>{
  const [front,back]=cuts[i]
  if(!front&&!back)return profile
  const {len,pts}=profile
  const mid=pts.filter(p=>(!front||p.d>front.cut+.001)&&(!back||p.d<len-back.cut-.001))
  const all=[...(front?.points||[]),...mid,...(back?.points||[]).slice().reverse()]
  let d=0
  const points=all.map((p,j)=>{
   if(j)d+=distance(p,all[j-1])
   return {...p,d}
  })
  return {...profile,pts:points,len:d}
 })
 return {paved,smooth,cuts}
}
