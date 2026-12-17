import {types,project} from './roads.js'
import {junctions} from './junctions.js'

// Walk directed half edges in angular order. Only bounded faces are city
// blocks. On an open road the fill tool stops at the next junction.
function faces(samples,net){
 const groups=new Map(),edges=[]
 for(const [i,r] of samples.entries())for(const side of [1,-1]){
  const p=side===1?r.pts[0]:r.pts.at(-1)
  const start=net.edges[i][side===1?'from':'to']
  const a={i,side,angle:Math.atan2(-side*p.nx,side*p.nz),start,group:edges.length}
  edges.push(a)
  if(!groups.has(start))groups.set(start,[])
  groups.get(start).push(a)
 }
 for(const list of groups.values())list.sort((a,b)=>a.angle-b.angle)
 for(const edge of edges)if(!edge.seen){
  let a=edge,area=0
  const walk=[]
  while(!a.seen){
   a.seen=true;walk.push(a)
   const pts=samples[a.i].pts
   for(let j=1;j<pts.length;j++)area+=a.side*(pts[j-1].x*pts[j].z-pts[j].x*pts[j-1].z)
   const back=edges[(a.i*2)+(a.side>0?1:0)]
   const list=groups.get(back.start)
   a=list[(list.indexOf(back)+list.length-1)%list.length]
  }
  if(area>1)for(const part of walk)part.group=edge.group
 }
 return edges
}

// Separating axes of two rotated lots, with a 16 cm survey tolerance.
export function intersects(a,b){
 const x=a.x-b.x,z=a.z-b.z
 if(x*x+z*z>128)return false
 const span=3.92*(1+Math.abs(a.nx*b.nx+a.nz*b.nz)+Math.abs(a.nx*b.nz-a.nz*b.nx))
 return Math.abs(x*a.nx+z*a.nz)<span&&Math.abs(x*a.nz-z*a.nx)<span&&
  Math.abs(x*b.nx+z*b.nz)<span&&Math.abs(x*b.nz-z*b.nx)<span
}
export function layout(samples,field,alignment,net){
 const buckets=new Map(),lots=[],occupied=new Map(),step=48
 const loc=(x,z)=>Math.floor(x/step)*10000+Math.floor(z/step)
 for(const {type,pts} of alignment?.paved||samples){
  const w=types[type].width/2
  for(let i=1;i<pts.length;i++){
   const a=pts[i-1],b=pts[i],id=loc(a.x,a.z)
   if(a.tunnel&&b.tunnel&&Math.min(a.raw-a.y,b.raw-b.y)>6)continue
   if(!buckets.has(id))buckets.set(id,[])
   buckets.get(id).push({a,b,width:Math.max(a.half??w,b.half??w)})
  }
 }
 function near(x,z,extra=0){
  const k=loc(x,z),r=Math.ceil((24+extra)/step)
  for(let a=-r;a<=r;a++)for(let b=-r;b<=r;b++){
   const list=buckets.get(k+a*10000+b)
   if(!list)continue
   for(const seg of list)if(project({x,z},seg.a,seg.b).d<seg.width+extra)return true
  }
  return false
 }
 if(!net)return {lots,near}
 const blocks=faces(samples,net),shape=junctions(alignment,net)
 const key=(x,z)=>Math.floor(x/12)*10000+Math.floor(z/12)
 function vacant(p){
  const id=key(p.x,p.z)
  for(let a=-1;a<=1;a++)for(let b=-1;b<=1;b++){
   const list=occupied.get(id+a*10000+b)
   if(list?.some(l=>intersects(p,l)))return false
  }
  if(!occupied.has(id))occupied.set(id,[])
  occupied.get(id).push(p)
  return true
 }
 const fronts=[]
 for(const [edge,r] of samples.entries()){
  if(types[r.type].fast||types[r.type].active||types[r.type].bus||r.custom)continue
  const {pts,len}=r,half=types[r.type].width/2
  const count=Math.floor((len-2*half)/8)
  const [a,b]=alignment.cuts[edge],{head,tail}=shape.links[edge]
  for(let col=0;col<count;col++){
   const d=(len-count*8)/2+4+8*col
   if(d<4+(a?.cut??head?.cut??0)||len-d<4+(b?.cut??tail?.cut??0))continue
   const t=d/len*(pts.length-1),i=Math.floor(t),p=pts[i],q=pts[i+1],f=t-i
   if(p.wet||q.wet)continue
   const vx=p.nx+(q.nx-p.nx)*f,vz=p.nz+(q.nz-p.nz)*f,n=Math.hypot(vx,vz)
   if(n<.95)continue
   for(const side of [1,-1]){
    const block=blocks[edge*2+(side<0?1:0)].group
    fronts.push({edge,col,side,block,nx:vx/n*side,nz:vz/n*side,x:p.x+(q.x-p.x)*f,z:p.z+(q.z-p.z)*f,half})
   }
  }
 }
 // Give all streets first claim on their own frontage before infilling.
 for(let row=0;row<6;row++)for(const f of fronts){
  if(f.stop)continue
  const {nx,nz,edge,col,side,block}=f,w=f.half+4.5+row*8
  const x=f.x+nx*w,z=f.z+nz*w
  const p={x,z,nx,nz,edge,col,row,side,block,id:lots.length,zone:0}
  f.stop=true
  if(near(x,z,3.85)||field.sample(x/1000,z/1000)<=0||field.sample(x/1000,z/1000,true)>15)continue
  let ok=true
  for(const u of [-3.9,3.9])for(const v of [-3.9,3.9]){
   const xx=x+u*nx-v*nz,zz=z+u*nz+v*nx
   if(field.sample(xx/1000,zz/1000)<=0||field.sample(xx/1000,zz/1000,true)>15||near(xx,zz,.1))ok=false
  }
  if(!ok||!vacant(p))continue
  lots.push(p);f.stop=false
 }
 return {lots,near}
}
