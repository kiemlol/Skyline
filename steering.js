import {place,clamp} from './lanes.js'
import {distance} from './roads.js'

const smooth=t=>t*t*(3-2*t)
const angle=(a,b)=>Math.atan2(b.x-a.x,b.z-a.z)

// Steering is a function of distance driven, never of time spent stationary.
// Reserve the next lane before starting and keep the previous one until clear.
export function startChange(v,lane,left){
 const width=v.leg.a.link.step
 const length=Math.max(3*width,Math.min(28,v.speed*1.65),v.length*1.45)
 if(left<length+2||v.speed<.65)return
 v.change={start:v.u,from:v.lane,length}
 v.targetLane=lane
}
export function steer(v,ds){
 const a=v.leg.a
 if(!ds)return
 if(!v.change&&v.lane!==v.targetLane){
  // Resume a lane change from an earlier save.
  v.change={start:v.u-ds,from:v.lane,length:Math.max(.1,Math.min(12,v.leg.end-v.u+ds))}
 }
 const c=v.change
 if(!c){v.pos=place(a,v.u,v.lane);return}
 const laneAt=u=>c.from+(v.targetLane-c.from)*smooth(clamp((u-c.start)/c.length,0,1))
 v.lane=laneAt(v.u)
 v.pos=place(a,v.u,v.lane)
 const before=Math.max(0,v.u-.12),after=Math.min(a.len,v.u+.12)
 v.pos.yaw=angle(place(a,before,laneAt(before)),place(a,after,laneAt(after)))
 if(v.u>=c.start+c.length){v.lane=v.targetLane;v.change=null}
}

// A curb manoeuvre joins two poses with parallel road tangents. The controls
// progress along the road first, then turn the vehicle into the parking bay.
export function manoeuvre(from,to,leaving){
 const span=distance(from,to)
 const project=p=>(to.x-from.x)*Math.sin(p.yaw)+(to.z-from.z)*Math.cos(p.yaw)
 const handle=p=>Math.max(.01,Math.min(span*.42,project(p)*.41))
 const control=(p,d)=>({x:p.x+d*Math.sin(p.yaw),z:p.z+d*Math.cos(p.yaw)})
 const a=control(from,handle(from)),b=control(to,-handle(to))
 return {from,to,a,b,leaving,t:0,duration:Math.max(1.1,span/(leaving?4.8:4.1))}
}
export function transferPose(x){
 const {from:p,to:q,t}=x
 if(t>=1)return q
 if(t<=0)return p
 const {a,b}=x.a&&x.b?x:manoeuvre(p,q,x.leaving)
 const u=x.leaving?t*(.35+.65*t):t*(1.65-.65*t),s=1-u
 const mix=k=>s*s*s*p[k]+3*s*s*u*a[k]+3*s*u*u*b[k]+u*u*u*q[k]
 const tangent=k=>s*s*(a[k]-p[k])+2*s*u*(b[k]-a[k])+u*u*(q[k]-b[k])
 return {x:mix('x'),z:mix('z'),y:p.y+(q.y-p.y)*smooth(u),
  yaw:Math.atan2(tangent('x'),tangent('z')),pitch:(p.pitch||0)*s+(q.pitch||0)*u}
}
