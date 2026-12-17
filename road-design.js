import catalogue from './streets.json' with {type:'json'}

export const types=catalogue.map(k=>({...k,fast:['express','ramp','ring'].includes(k.role),
 active:['foot','cycle'].includes(k.role),bus:k.role==='bus',highway:k.role==='express'}))
export const streetOptions=['walk','median','lights','trees','parking']
const cache=new Map()
export function sectionFor(r){
 const k=types[r.type],opt=r.style
 if(!opt||opt.walk!==false&&opt.median==null)return k
 const key=r.type+':'+streetOptions.map(n=>opt[n]??'-').join()
 if(cache.has(key))return cache.get(key)
 const w=k.width/2
 const walk=opt.walk===false&&!k.active&&!k.fast?.45:k.walk
 const inner=w-walk
 const section=[k.section[0]]
 for(const s of [-1,1]){
  const center=(w+inner)*s*.5
  section.push([center-walk/2,center+walk/2,.12,opt.walk===false?'#70787c':k.section[1][3]])
  section.push([inner*s-.15,inner*s+.15,.16,'#ebe8db'])
  if(k.lanes>1)section.push([(inner-.36)*s-.075,(inner-.36)*s+.075,.035,'#fffbe8'])
 }
 for(let j=1;j<k.lanes;j++){
  const x=inner*(2*j/k.lanes-1),middle=j*2===k.lanes&&!k.one
  section.push([x-.105,x+.105,.04,middle?'#ffc14f':'#fffbe8',!middle])
 }
 if(!k.one&&k.lanes>=4&&(opt.median??k.width>=32))section.push([-.82,.82,.21,k.fast?'#aaaeb0':'#92aa5c'])
 const spec={...k,walk,section}
 cache.set(key,spec)
 return spec
}
export function normalizeStyle(type,style){
 const k=types[type],o={}
 for(const n of streetOptions)if(typeof style?.[n]==='boolean')o[n]=style[n]
 if(k.fast||k.active)delete o.walk
 if(k.fast)delete o.trees
 if(k.fast||k.active||k.bus||o.walk===false)o.parking=false
 if(k.one||k.lanes<4)delete o.median
 return Object.keys(o).length?o:undefined
}
const dist=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z)
const lerp=(a,b,t)=>({x:a.x+(b.x-a.x)*t,z:a.z+(b.z-a.z)*t})
export function smoothStroke(points,width){
 // Simplify sub-metre jitter before rounding corners. Preserve the picked endpoints.
 const list=[points[0]],gap=Math.max(5,width*.56)
 for(const p of points.slice(1,-1))if(dist(p,list.at(-1))>=gap)list.push(p)
 if(list.length>1&&dist(points.at(-1),list.at(-1))<gap*.5)list.pop()
 list.push(points.at(-1))
 const path=[list[0]]
 for(let i=1;i<list.length-1;i++){
  const a=lerp(list[i-1],list[i],.5),b=lerp(list[i],list[i+1],.5)
  for(let j=0;j<4;j++){
   const t=j/4
   path.push(lerp(lerp(a,list[i],t),lerp(list[i],b,t),t))
  }
 }
 path.push(list.at(-1))
 if(path.length>256)return Array.from({length:256},(_,i)=>path[Math.round((path.length-1)*i/255)])
 return path
}
export function parallel(path,gap){
 return path.map((p,i)=>{
  const a=path[Math.max(0,i-1)],b=path[Math.min(path.length-1,i+1)]
  const n=gap/(dist(a,b)||1)
  return {x:p.x-(b.z-a.z)*n,z:p.z+(b.x-a.x)*n}
 })
}
export function minCurve(path){
 let radius=Infinity
 for(let i=1;i<path.length-1;i++){
  const a=path[i-1],p=path[i],b=path[i+1]
  const den=2*Math.abs((p.x-a.x)*(b.z-a.z)-(p.z-a.z)*(b.x-a.x))
  if(den>1e-6)radius=Math.min(radius,dist(a,p)*dist(p,b)*dist(a,b)/den)
  else if(dist(a,b)<Math.max(dist(a,p),dist(p,b)))return 0
 }
 return radius
}
export const ground=(field,p)=>field.sample(p.x/1000,p.z/1000)*1000
export const level=(field,p)=>ground(field,p)+(p.h||0)
export function engineered(r){return !!r.structure||r.path.some(p=>p.h)}
// Store ramp breakpoints so a later split still evaluates the same vertical alignment.
export function gradePath(path,start,end,peak,field,kind){
 const h0=start?.h||0,h1=end?.h||0
 if(!h0&&!h1&&!peak)return path
 const len=path.slice(1).reduce((v,p,i)=>v+dist(path[i],p),0)
 const y0=ground(field,path[0])+h0,y1=ground(field,path.at(-1))+h1
 const slope=Math.min(.1,kind.grade*.0098)
 const ramp=peak?Math.max(Math.abs(peak-h0),Math.abs(peak-h1))/slope:0
 if(peak&&ramp*2+kind.width>len)throw Error('Cần ít nhất '+Math.ceil(ramp*2+kind.width)+' m cho hai dốc dẫn')
 const marks=peak?[ramp,len-ramp]:[]
 let d=0
 const out=[]
 const add=(p,u)=>{
  const t=u/len
  const k=peak?Math.min(1,u/ramp,(len-u)/ramp):0
  const h=y0+(y1-y0)*t-ground(field,p)+k*(peak-h0-(h1-h0)*t)
  out.push({...p,h:Math.round(h*1000)/1000})
 }
 add(path[0],0)
 for(let i=1;i<path.length;i++){
  const l=dist(path[i-1],path[i])
  while(marks.length&&marks[0]<=d+l){
   const u=marks.shift()
   if(u>d+.01&&u<d+l-.01)add(lerp(path[i-1],path[i],(u-d)/l),u)
  }
  d+=l;add(path[i],d)
 }
 if(out.length>256)throw Error('Chia đường thành các đoạn ngắn hơn')
 return out
}
