import {junctions,corners} from './junctions.js'
import * as T from 'three'
import {types,distance,graph} from './roads.js'
import {alignRoads} from './bends.js'
// At close range the terrain samples a 2 m roadbed rather than flattening entire DEM cells.
export function roadbed(u){
 const n=1024,px=2
 const bytes=new Uint8Array(n*n*4)
 const tex=new T.DataTexture(bytes,n,n)
 tex.minFilter=tex.magFilter=T.LinearFilter
 u.formation={value:tex}
 u.origin={value:new T.Vector2()}
 let prev=null
 return (samples,x,z)=>{
  const left=Math.round(x*2)*500-1024,top=Math.round(z*2)*500-1024
  if(prev===samples&&left===u.origin.value.x&&top===u.origin.value.y)return
  u.origin.value.set(left,top)
  if(!samples.length&&prev?.length===0)return
  prev=samples
  bytes.fill(0)
  for(const {pts,type} of samples){
   const width=types[type].width/2
   for(let i=1;i<pts.length;i++){
    const a=pts[i-1],b=pts[i]
    if(a.wet||b.wet||a.elevated||b.elevated||a.tunnel||b.tunnel)continue
    const r=Math.max(a.half??width,b.half??width)+8
    const dx=b.x-a.x,dz=b.z-a.z,dd=dx*dx+dz*dz||1
    const x0=Math.max(0,Math.floor((Math.min(a.x,b.x)-left-r)/px))
    const x1=Math.min(n,Math.ceil((Math.max(a.x,b.x)-left+r)/px))
    const y0=Math.max(0,Math.floor((Math.min(a.z,b.z)-top-r)/px))
    const y1=Math.min(n,Math.ceil((Math.max(a.z,b.z)-top+r)/px))
    for(let j=y0;j<y1;j++)for(let k=x0;k<x1;k++){
     const vx=left+(k+.5)*px-a.x,vz=top+(j+.5)*px-a.z
     const t=Math.max(0,Math.min(1,(vx*dx+vz*dz)/dd))
     const dist=Math.hypot(vx-t*dx,vz-t*dz)
     const weight=Math.min(255,Math.round((r-dist)/6*255))
     const idx=(k+n*j)*4
     const closeness=Math.max(1,255-Math.round(dist*8))
     if(weight<=0||closeness<=bytes[idx+3])continue
     const y=Math.max(0,Math.round((a.y+(b.y-a.y)*t)*20))
     bytes[idx]=y>>8;bytes[idx+1]=y&255;bytes[idx+2]=weight;bytes[idx+3]=closeness
    }
   }
  }
  tex.needsUpdate=true
 }
}
function batch(){
 const co=[],rgb=[],idx=[],pal=new Map()
 function point(p,color){
  let c=pal.get(color)
  if(!c){c=new T.Color(color);pal.set(color,c)}
  co.push(...p);rgb.push(c.r,c.g,c.b)
 }
 function quad(a,b,c,d,col){
  const n=co.length/3
  point(a,col);point(b,col);point(c,col);point(d,col)
  idx.push(n,n+1,n+2,n,n+2,n+3)
 }
 function mesh(alpha=1,bias=0,ghost=false){
  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute(co,3))
  g.setAttribute('color',new T.Float32BufferAttribute(rgb,3))
  g.setIndex(idx)
  const m=new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide,transparent:alpha<1,opacity:alpha,depthWrite:alpha===1,depthTest:!ghost,polygonOffset:true,polygonOffsetFactor:bias,polygonOffsetUnits:bias})
  const obj=new T.Mesh(g,m)
  obj.renderOrder=ghost?6:alpha<1?1:0
  return obj
 }
 function tri(a,b,c,col){
  const n=co.length/3
  point(a,col);point(b,col);point(c,col)
  idx.push(n,n+1,n+2)
 }
 return {quad,tri,mesh}
}
const offset=(p,w,h=0)=>[p.x+w*p.nx,p.y+.19+h,p.z+w*p.nz]
function band(buf,a,b,left,right,h,col){
 buf.quad(offset(a,left,h),offset(a,right,h),offset(b,right,h),offset(b,left,h),col)
}
function circle(buf,x,z,y,r,col){
 const p=t=>[x+r*Math.cos(t),y,z+r*Math.sin(t)]
 for(let i=0;i<24;i+=2)buf.quad([x,y,z],p(i*Math.PI/12),p((i+1)*Math.PI/12),p((i+2)*Math.PI/12),col)
}
function pier(buf,p,w){
 for(const side of [-1,1]){
  const x=p.x+p.nx*w*.52*side,z=p.z+p.nz*w*.52*side
  const at=(a,y)=>[x+1.15*Math.cos(a),y,z+1.15*Math.sin(a)]
  for(let j=0;j<8;j++){
   const a=j*Math.PI/4,b=a+Math.PI/4
   buf.quad(at(a,p.raw-2),at(b,p.raw-2),at(b,p.y),at(a,p.y),j<4?'#7e8d92':'#bcc1bd')
  }
 }
}
const tar='#444e55',kerb='#ebe8db',wall='#898b81'
const rise=(p,h)=>[p[0],p[1]+h,p[2]]
// Bake the Blender cross sections into disjoint strips. Paint is a colour
// change in the road surface, so it cannot fight a second face in flat view.
function strips(kind,zebra,dashes){
 const lane=kind.width/2-kind.walk
 const faces=kind.section.filter(([l,r,h,col,dash])=>
  (!dash||dashes)&&(!zebra||h===0||Math.abs((l+r)/2)>=lane))
 if(zebra){
  const count=Math.floor(2*lane-.3)
  for(let i=0;i<count;i++){
   const x=i-(count-1)*.5
   faces.push([x-.23,x+.23,0,'#f4f4e9'])
  }
 }
 const limits=[...new Set(faces.flatMap(([l,r])=>[l,r]))].sort((a,b)=>a-b)
 const bands=[]
 for(let i=1;i<limits.length;i++){
  const l=limits[i-1],r=limits[i]
  const [,,height,color]=faces.findLast(([x,y])=>l>=x&&r<=y)
  const y=height<.1?0:height
  if(bands.at(-1)?.color===color)bands.at(-1).r=r
  else bands.push({l,r,y,color})
 }
 return bands
}
const oneWayBands=k=>[false,true].map(dashes=>strips({...k,section:k.section.filter(([l,r,h])=>h<=.16||Math.abs(l+r)>.001).map(([l,r,h,col,dash])=>Math.abs(l+r)<.001&&h>0&&h<.1?[l,r,h,'#fffbe8',true]:[l,r,h,col,dash])},false,dashes))
const oneWay=types.map(oneWayBands)
const sections=types.map(k=>[strips(k,false,false),strips(k,false,true),strips(k,true,false)])
function rim(buf,center,curve,paving){
 for(let j=1;j<curve.length;j++){
  const [a,b,c]=curve[j-1],[p,q,r]=curve[j]
  if(center)buf.tri(center,a,p,tar)
  buf.quad(a,p,rise(p,.16),rise(a,.16),wall)
  buf.quad(rise(a,.16),rise(p,.16),rise(q,.16),rise(b,.16),kerb)
  buf.quad(rise(b,.16),rise(q,.16),rise(q,.12),rise(b,.12),wall)
  buf.quad(rise(b,.12),rise(q,.12),rise(r,.12),rise(c,.12),paving)
  buf.quad(rise(c,.12),rise(r,.12),rise(r,-.55),rise(c,-.55),wall)
 }
}
function cap(buf,p,sign,kind){
 const w=kind.width/2,l=w-kind.walk
 const center=offset(p,0)
 const curve=Array.from({length:21},(_,i)=>{
  const t=i*Math.PI/20
  const x=p.nx*Math.cos(t)+sign*p.nz*Math.sin(t),z=p.nz*Math.cos(t)-sign*p.nx*Math.sin(t)
  return [l-.15,l+.15,w].map(r=>[p.x+x*r,center[1],p.z+z*r])
 })
 rim(buf,center,curve,kind.section[1][3])
}
// A sharp turn can leave the logical node outside the actual road. Tessellate
// the closed kerb contour instead of projecting a fan to that node.
function patch(buf,join,ghostColor){
 const {arms}=join
 const outline=[]
 for(const [i,a] of arms.entries()){
  const curve=corners(a,arms[(i+1)%arms.length])
  if(!ghostColor)rim(buf,null,curve,a.kind.section[1][3])
  for(const row of curve)outline.push(ghostColor?rise(row[2],1):row[0])
 }
 const ring=outline.map(([x,,z])=>new T.Vector2(x,z))
 for(const [i,j,k] of T.ShapeUtils.triangulateShape(ring,[]))
  buf.tri(outline[i],outline[j],outline[k],ghostColor||tar)
}
// Index lower decks and ground lanes so that piers never occupy a carriageway.
function supports(links){
 const cells=new Map(),key=(x,z)=>Math.floor(x/40)*4000+Math.floor(z/40)
 for(const [i,l] of links.entries())for(const p of l.pts){
  const k=key(p.x,p.z)
  if(!cells.has(k))cells.set(k,[])
  cells.get(k).push({i,p,w:types[l.type].width/2})
 }
 return (p,id,w)=>{
  const k=key(p.x,p.z)
  for(let x=-2;x<=2;x++)for(let z=-2;z<=2;z++)for(const q of cells.get(k+x*4000+z)||[]){
   if(q.i!==id&&q.p.y<p.y&&q.p.y>p.raw-1&&distance(q.p,p)<q.w+w*.55+4)return false
  }
  return true
 }
}
function tunnelMouth(buf,p,w){
 const rise=5.3
 buf.quad(offset(p,-w),offset(p,w),offset(p,w,rise),offset(p,-w,rise),'#19252b')
 buf.quad(offset(p,-w,rise),offset(p,w,rise),offset(p,w,rise+.68),offset(p,-w,rise+.68),'#9aadae')
 for(const sign of [-1,1]){
  const x=sign*w
  for(let i=0;i<10;i++){
   const h=i*.53
   buf.quad(offset(p,x,h),offset(p,x-sign*.46,h),offset(p,x-sign*.46,h+.53),offset(p,x,h+.53),i%2?'#f0b949':'#53636b')
  }
 }
}
function streets(alignment,network,field,cutaway,fittings){
 const buf=batch()
 const {links,joins}=junctions(alignment,network)
 const safePier=links.some(l=>l.bridge>0)?supports(links):null
 for(const join of joins)patch(buf,join)
 links.forEach(({type,pts,head,tail},id)=>{
  const kind=links[id].kind||types[type],w=kind.width/2
  const fill=links[id].structure==='fill'
  const surfaces=kind===types[type]?sections[type]:[strips(kind,false,false),strips(kind,false,true),strips(kind,true,false)]
  const single=kind===types[type]?oneWay[type]:oneWayBands(kind)
  const edge=network.edges[id]
  if(!head&&!alignment.smooth.has(edge.from))cap(buf,pts[0],-1,kind)
  if(!tail&&!alignment.smooth.has(edge.to))cap(buf,pts.at(-1),1,kind)
  function lateral(p,l){
   if(Math.abs(l)===w&&p[Math.sign(l)])return Math.sign(l)*p[Math.sign(l)]
   if(!p.half||p.half===w&&p.walk===kind.walk)return l
   const lane=w-kind.walk,inner=p.half-p.walk,x=Math.abs(l)
   if(Math.abs(x-lane)<=.151)return Math.sign(l)*(inner+x-lane)
   return Math.sign(l)*(x<lane?x*(inner-.15)/(lane-.15):inner+.15+(x-lane-.15)*(p.walk-.15)/(kind.walk-.15))
  }
  const hasRamp=node=>network.nodes.get(node).links.some(i=>types[network.edges[i].type].role==='ramp')
  const accel=kind.highway&&hasRamp(edge.from),decel=kind.highway&&hasRamp(edge.to)
  let lastPier=-32
  for(let j=1;j<pts.length;j++){
   const a=pts[j-1],b=pts[j],mid=(a.d+b.d)/2
   const zebra=(j===1&&b.crossing)||(j===pts.length-1&&a.crossing)
   const buried=a.tunnel||b.tunnel
   const bridge=!buried&&!fill&&(a.wet||b.wet||a.elevated||b.elevated)
   if(buried){
    if(!!a.tunnel!==!!b.tunnel)tunnelMouth(buf,a.tunnel?a:b,w)
    band(cutaway,a,b,-w,w,.56,'#328da6')
    if(Math.floor(mid/6)%2)band(cutaway,a,b,-.35,.35,.8,'#bffaff')
   }
   const bands=(edge.one&&!zebra?single:surfaces)[zebra?2:Math.floor(mid/4)%2]
   let prev=bands[0].y
   for(const {l,r,y,color} of bands){
    const la=lateral(a,l),lb=lateral(b,l)
    if(y!==prev)buf.quad(offset(a,la,prev),offset(a,la,y),offset(b,lb,y),offset(b,lb,prev),wall)
    buf.quad(offset(a,la,y),offset(a,lateral(a,r),y),offset(b,lateral(b,r),y),offset(b,lb,y),color)
    prev=y
    if(y>.16){
     if(a.crossing||j===1)buf.quad(offset(a,la),offset(a,la,y),offset(a,lateral(a,r),y),offset(a,lateral(a,r)),wall)
     if(b.crossing||j===pts.length-1)buf.quad(offset(b,lb),offset(b,lb,y),offset(b,lateral(b,r),y),offset(b,lateral(b,r)),wall)
    }
   }
   if(kind.fast&&!buried){
    const u=mid-pts[0].d,v=pts.at(-1).d-mid
    for(const sign of [-1,1]){
     if((accel&&u<110)||(decel&&v<110)){
      const k=Math.min(1,Math.max(accel?(110-u)/28:0,decel?(110-v)/28:0))
      band(fittings,a,b,sign*(w-kind.walk+.18),sign*(w-kind.walk+.18+k*(kind.walk-.55)),.155,'#495760')
     }
    }
    if(kind.highway&&!edge.one&&u>2&&v>2&&kind.section.some(([l,r,y])=>l<0&&r>0&&y>.16)){
     for(const x of [-.29,.29])fittings.quad(offset(a,x,.21),offset(a,x,.94),offset(b,x,.94),offset(b,x,.21),'#adb3a9')
     band(fittings,a,b,-.29,.29,.94,'#e5e4d5')
    }
   }
   if(bridge){
    band(buf,a,b,-w,w,-1.16,'#53656a')
    if(a.y-a.raw>=3&&a.d-lastPier>=37&&safePier?.(a,id,w)){pier(buf,a,w);lastPier=a.d}
   }
   for(const sign of [-1,1]){
    const l=w*sign
    if(bridge){
     buf.quad(offset(a,l,-1.2),offset(a,l,.9),offset(b,l,.9),offset(b,l,-1.2),'#8a999d')
     band(buf,a,b,l,l-sign*.32,.92,'#eef0e9')
    }else if(buried){
     buf.quad(offset(a,l),offset(b,l),offset(b,l,5.4),offset(a,l,5.4),'#556368')
     band(buf,a,b,l,l-sign*.18,4.7,'#ffc864')
    }else if(fill&&(a.elevated||b.elevated)){
     const toe=p=>offset(p,l+sign*Math.max(0,p.y-p.raw)*1.25,p.raw-p.y-.48)
     buf.quad(offset(a,l,.12),offset(b,l,.12),toe(b),toe(a),'#859957')
    }else{
     const toe=p=>{const [x,,z]=offset(p,lateral(p,l))
      return [x,Math.min(p.y-.15,field.sample(x/1000,z/1000)*1000-.08),z]}
     buf.quad(offset(a,lateral(a,l),.12),offset(b,lateral(b,l),.12),toe(b),toe(a),wall)
    }
   }
  }
 })
 return buf.mesh(1,-1)
}
function parcels(lots,field){
 const buf=batch()
 for(const {x,z,nx,nz,row} of lots){
  const corner=(a,b)=>{
   const xx=x+3.68*(nx*a-nz*b),zz=z+3.68*(nz*a+nx*b)
   return [xx,field.sample(xx/1000,zz/1000)*1000+.18,zz]
  }
  buf.quad(corner(-1,-1),corner(1,-1),corner(1,1),corner(-1,1),row?'#a7f6e2':'#73f2ca')
 }
 return buf.mesh(.39,-2)
}
export function renderNetwork(samples,network,lots,field,alignment=alignRoads(samples,network)){
 const root=new T.Group()
 const tunnel=batch(),fittings=batch()
 const roads=streets(alignment,network,field,tunnel,fittings),plots=parcels(lots,field)
 const underground=tunnel.mesh(.72,0,true)
 underground.name='Tuyến ngầm';underground.visible=false
 root.add(roads,plots)
 const islands=fittings.mesh()
 islands.name='Dải phân cách và làn phụ'
 if(islands.geometry.attributes.position.count)root.add(islands)
 else dispose(islands)
 if(underground.geometry.attributes.position.count)root.add(underground)
 else dispose(underground)
 return {root,plots,underground}
}
export function preview(plan,field,anchors,dist,mode){
 const color=plan?.error?'#ff6059':mode==='delete'?'#ff9855':'#3ff5b2'
 const buf=batch()
 const radius=Math.max(1.5,dist*6)
 let lines=plan?.previews
 if(lines&&mode!=='delete'&&!plan.error){
  const chosen=new Set(lines)
  const network=graph(plan.next)
  const alignment=alignRoads(plan.samples,network)
  const {paved,cuts,smooth}=alignment
  const shape=junctions(alignment,network)
  lines=shape.links.filter((_,i)=>chosen.has(plan.samples[i]))
  for(const join of shape.joins){
   if(join.arms.some(a=>chosen.has(plan.samples[a.i])))patch(buf,join,color)
  }
  // A new link also reshapes the last few metres of its neighbour.
  for(const id of smooth){
   const {links}=network.nodes.get(id)
   if(!links.some(i=>chosen.has(plan.samples[i])))continue
   for(const i of links)if(!chosen.has(plan.samples[i])){
    const cut=cuts[i][network.edges[i].from===id?0:1]
    lines.push({pts:cut.points,type:paved[i].type})
   }
  }
 }
 if(lines)for(const {pts,type} of lines){
  const w=p=>p.half??types[type].width/2
  for(let i=1;i<pts.length;i++){
   const a=pts[i-1],b=pts[i]
   buf.quad(offset(a,-(a[-1]??w(a)),1),offset(a,a[1]??w(a),1),offset(b,b[1]??w(b),1),offset(b,-(b[-1]??w(b)),1),color)
  }
 }else for(const path of plan?.paths||[]){
  for(let i=1;i<path.length;i++){
   const a=path[i-1],b=path[i],d=distance(a,b)||1
   const at=p=>({...p,nx:(a.z-b.z)/d,nz:(b.x-a.x)/d,y:Math.max(0,field.sample(p.x/1000,p.z/1000)*1000)})
   const w=Math.max(3,dist*2)
   band(buf,at(a),at(b),-w,w,1,color)
  }
 }
 for(const p of anchors){
  const h=Math.max(0,field.sample(p.x/1000,p.z/1000)*1000)+(p.h||0)+1
  circle(buf,p.x,p.z,h,radius*1.32,'#f9ffff')
  circle(buf,p.x,p.z,h+.1,radius,color)
 }
 return buf.mesh(.82,-4,true)
}
export function dispose(item){
 if(!item)return
 item.removeFromParent()
 item.traverse(o=>{o.geometry?.dispose();o.material?.dispose()})
}
