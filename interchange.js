import {ground,gradePath,types} from './road-design.js'

export const junctionKits={
 diamond:{name:'Kim cương',min:680},
 trumpet:{name:'Kèn trumpet',min:990},
 partial:{name:'Bán hoa thị',min:1080},
 stack:{name:'Bốn tầng',min:2230},
 turbine:{name:'Tuabin',min:2230},
 directional:{name:'Chữ T nhiều tầng',min:2230},
 clover:{name:'Hoa thị',min:990}
}
const dist=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z)
const round=n=>Math.round(n*1000)/1000
function curve(control,steps){
 return Array.from({length:steps+1},(_,i)=>{
  const t=i/steps
  let points=control
  while(points.length>1)points=points.slice(1).map(([x,z],j)=>[points[j][0]*(1-t)+x*t,points[j][1]*(1-t)+z*t])
  return points[0]
 })
}
// A pair of picks defines the mainline. Build explicit mouths, so removing
// any ramp leaves the remaining through lanes usable and independently editable.
export function interchange(field,[a,b],type,kit='diamond',ramp=12){
 const spec=junctionKits[kit],length=dist(a,b)
 if(!spec||!types[type]?.highway||![12,13].includes(ramp))throw Error('Chọn mặt cắt cao tốc và nhánh nối')
 if(length<spec.min||length>3400)throw Error('Kéo trục chính dài từ '+spec.min+' đến 3.400 m')
 const dx=(b.x-a.x)/length,dz=(b.z-a.z)/length
 const h=length/2,outer=h*.78,inner=outer*.22
 const partial=kit==='partial',stack=['stack','turbine','directional'].includes(kit)
 const diamond=kit==='diamond'||partial,tee=kit==='trumpet'||kit==='directional',roads=[]
 const mouth=stack?outer*.8:inner
 const at=(x,z)=>({x:round((a.x+b.x)*.5+x*dx-z*dz),z:round((a.z+b.z)*.5+x*dz+z*dx)})
 const level=ground(field,at(0,0))+11
 const axis=(x,z)=>{
  const p=at(x,z)
  if(!x&&Math.abs(z)<=inner+.001)p.h=round(level-ground(field,p))
  return p
 }
 function add(kind,path){
  const graded=gradePath(path,path[0],path.at(-1),0,field,types[kind])
  roads.push({type:kind,path:graded,...graded.some(p=>p.h)?{structure:'deck'}:{}})
 }
 function chain(list,kind){
  for(let i=1;i<list.length;i++)add(kind,[list[i-1],list[i]])
 }
 const cross=partial?outer:diamond?Math.max(198,outer*.54):outer
 const section=stack?mouth*.44:diamond&&!partial?42:inner
 const cut=(z)=>Math.abs(z)===section?{...at(0,z),h:round(level-ground(field,at(0,z)))}:at(0,z)
 chain((kit==='diamond'?[-h,-outer,outer,h]:[-h,-outer,-mouth,mouth,outer,h]).map(x=>at(x,0)),type)
 const terminal=diamond?cross+85:h
 chain((stack?(tee?[mouth,cross,terminal]:[-terminal,-cross,-mouth,-section,section,mouth,cross,terminal]):tee?[-section,section,cross,terminal]:[-terminal,-cross,-section,section,cross,terminal]).map(cut),diamond?2:type)
 if(diamond){
  for(const s of [-1,1]){
   const exit=curve([[-outer,0],[-outer*.63,cross*.26],[-outer*.35,cross],[0,cross]],32)
   for(const dir of [1,-1]){
    const pts=exit.map(([x,z])=>at(s*x*dir,s*z))
    add(ramp,dir===1?pts:pts.reverse())
   }
  }
 }
 if(!diamond||partial){
  const rotate=(x,z,j)=>[[x,z],[-z,x],[-x,-z],[z,-x]][j]
  const branch=(points,d,j)=>{
   const path=points.map(([x,z],i)=>{
    const [u,v]=rotate(x*d,z*d,j)
    return i===0||i===points.length-1?axis(u,v):at(u,v)
   })
   add(ramp,path)
  }
  // Right exits run outside the left-turn loops. Each is a separate
  // directed carriageway; the central axes cross at independent heights.
  const right=curve([[-1,0],[-.55,.23],[-.23,.55],[0,1]],42)
  const loop=curve([[1,0],[1.84,.46],[2.16,2.16],[.46,1.84],[0,1]],48)
  if(!partial)for(const j of tee?[0,3]:[0,1,2,3])branch(right,outer,j)
  if(!stack){
   for(const j of tee?[2,3]:partial?[0,2]:[0,1,2,3])branch(loop,inner,j)
  }else{
   // Opposite left turns share a deck height. Adjacent turns are separated
   // both from one another and from the two mainlines underneath.
   const left=curve(kit==='turbine'?
    [[-1,0],[-.68,.21],[-.14,.34],[.12,-.45],[.16,-.75],[0,-1]]:
    [[-1,0],[-.52,.29],[.29,-.52],[0,-1]],96)
   for(const j of tee?[2,3]:[0,1,2,3]){
    const path=left.map(([x,z])=>at(...rotate(x*mouth,z*mouth,j)))
    const deck=level+(j%2?18:9)
    const lengths=[0]
    for(let k=1;k<path.length;k++)lengths.push(lengths.at(-1)+dist(path[k-1],path[k]))
    const y0=ground(field,path[0]),y1=ground(field,path.at(-1))
    const slope=types[ramp].grade*.0098
    for(const [i,p] of path.entries()){
     const y=Math.min(deck,y0+lengths[i]*slope,y1+(lengths.at(-1)-lengths[i])*slope)
     if(i&&i<path.length-1)p.h=round(y-ground(field,p))
    }
    roads.push({type:ramp,path,structure:'deck'})
   }
  }
 }
 if(roads.some(r=>r.path.some(p=>ground(field,p)<=0)))throw Error('Chọn đất liền cho toàn bộ nút cao tốc')
 return roads
}
