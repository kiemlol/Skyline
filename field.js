// Height units are decimetres in storage, kilometres in the scene.
export const size=2049
const clamp=(x,a,b)=>Math.max(a,Math.min(x,b))
const mix=(a,b,t)=>a+(b-a)*t
export class Field{
 constructor(buffer){
  this.base=new Int16Array(buffer)
  if(this.base.length!==size*size)throw Error('Thiếu dữ liệu địa hình')
  this.h=this.base.slice()
  this.extra=new Uint8Array(size*size*2)
  this.delta=new Set()
  this.undoStack=[]
  this.redoStack=[]
  this.revision=0
  for(let i=0;i<this.h.length;i++)this.slopeAt(i)
 }
 slopeAt(i){
  const h=this.h
  const dx=h[i+1]-h[i-1],dz=h[i+size]-h[i-size]
  this.extra[2*i]=Math.round(Math.atan(Math.sqrt(dx*dx+dz*dz)/640)*510/Math.PI)
 }
 sample(x,z,slope=false){
  const a=clamp(x/.032+1024,0,2047.999),b=clamp(z/.032+1024,0,2047.999)
  const i=Math.floor(a)+size*Math.floor(b)
  const get=j=>slope?this.extra[2*j]*90/255:this.h[j]/10000
  const row=j=>mix(get(j),get(j+1),a%1)
  return mix(row(i),row(i+size),b%1)
 }
 write(i,value){
  this.h[i]=value
  const changed=value!==this.base[i]
  if(changed)this.delta.add(i)
  else this.delta.delete(i)
  this.extra[2*i+1]=changed?255:0
 }
 refresh(indices){
  for(const i of indices){
   this.slopeAt(i)
   this.slopeAt(i-1);this.slopeAt(i+1)
   this.slopeAt(i-size);this.slopeAt(i+size)
  }
  this.revision++
 }
 begin(x,z){
  this.stroke=new Map()
  this.level=Math.round(this.sample(x,z)*10000)
 }
 stamp(x,z,radius,step,action){
  const a=x/.032+1024,b=z/.032+1024,r=radius/32
  const values=new Map()
  for(let v=Math.max(2,Math.ceil(b-r));v<=Math.min(size-3,b+r);v++){
   for(let u=Math.max(2,Math.ceil(a-r));u<=Math.min(size-3,a+r);u++){
    const t=clamp((1-Math.hypot(a-u,b-v)/r)*1.8,0,1)
    if(t===0)continue
    const w=t*t*(3-2*t),i=u+v*size,h=this.h,prev=h[i]
    let val=prev
    switch(action){
     case 'up':val+=step*10*w;break
     case 'down':val-=step*10*w;break
     case 'flat':val=mix(prev,this.level,w);break
     case 'smooth':val=mix(prev,(h[i-1]+h[i+1]+h[i-size]+h[i+size]+4*prev)/8,w);break
     case 'lake':val=mix(prev,Math.min(prev,-step*10),w);break
     case 'restore':val=mix(prev,this.base[i],w);break
    }
    val=clamp(Math.round(val),-1000,20000)
    if(prev!==val&&this.nearRoad?.((u-1024)*32,(v-1024)*32,48)){this.blocked=true;continue}
    if(prev!==val){
     if(!this.stroke.has(i))this.stroke.set(i,prev)
     values.set(i,val)
    }
   }
  }
  if(!values.size)return
  for(const [i,val] of values)this.write(i,val)
  this.refresh(values.keys())
 }
 end(){
  if(this.stroke?.size){
   this.undoStack.push(this.stroke)
   if(this.undoStack.length>40)this.undoStack.shift()
   this.redoStack.length=0
  }
  this.stroke=null
 }
 undo(redo=false){
  const a=redo?this.redoStack:this.undoStack,b=redo?this.undoStack:this.redoStack
  const step=a.pop()
  if(!step)return
  if(this.nearRoad&&[...step.keys()].some(i=>this.nearRoad((i%size-1024)*32,(Math.floor(i/size)-1024)*32,48))){
   a.push(step);this.blocked=true;return
  }
  for(const [i,value] of step){step.set(i,this.h[i]);this.write(i,value)}
  this.refresh(step.keys())
  b.push(step)
 }
 serialize(){return JSON.stringify({version:2,points:Array.from(this.delta,i=>[i,this.h[i]])})}
 load(str){
  const data=JSON.parse(str)
  if(data.version!==2||!Array.isArray(data.points))throw Error('Sai phiên bản')
  for(const [i,v] of data.points){
   if(!Number.isInteger(i)||i<2*size||i>=size*(size-2)||!Number.isInteger(v)||v< -1000||v>20000)throw Error('Sai giá trị')
  }
  const changed=new Set(this.delta)
  for(const i of changed)this.write(i,this.base[i])
  for(const [i,v] of data.points){this.write(i,v);changed.add(i)}
  this.refresh(changed)
  this.undoStack.length=this.redoStack.length=0
 }
}
