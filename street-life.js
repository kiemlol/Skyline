import motorway from './motorway.json' with {type:'json'}
import {turnBit} from './traffic-rules.js'
import * as T from 'three'
import {sample,place,lightState,turnAt,connector} from './lanes.js'
export const colors=['#36dc89','#f4d357','#ff9637','#f14547','#a555e4']
export const classes=['Thông thoáng','Đông xe','Chậm','Ùn tắc','Tắc nghiêm trọng']
export const band=l=>Math.min(4,Math.floor(l.load*5))
const iron='#37434b',cream='#fff6da',leaf='#4a7a42',silver='#b3bbc0',gold='#fbb750',glass='#487d8b'
const cube=new T.BoxGeometry(1,1,1),tube=new T.CylinderGeometry(.5,.5,1,10),bush=new T.IcosahedronGeometry(.57,0)
const standard=new T.MeshLambertMaterial(),bright=new T.MeshBasicMaterial()
function batch(root,geo,material){
 const obj=new T.Object3D(),color=new T.Color()
 let mesh,n=0
 function add(x,y,z,w,h,d,c,yaw=0,pitch=0,roll=0){
  if(!mesh||n>=mesh.instanceMatrix.count){
   const old=mesh
   mesh=new T.InstancedMesh(geo,material,old?n*2:64)
   mesh.frustumCulled=false;root.add(mesh)
   if(old){
    mesh.instanceMatrix.array.set(old.instanceMatrix.array)
    mesh.setColorAt(0,color);mesh.instanceColor.array.set(old.instanceColor.array)
    old.removeFromParent();old.dispose()
   }
  }
  obj.position.set(x,y,z);obj.rotation.set(pitch,yaw,roll,'YXZ');obj.scale.set(w,h,d)
  obj.updateMatrix();mesh.setMatrixAt(n,obj.matrix);mesh.setColorAt(n++,color.set(c))
 }
 add.flush=()=>{
  if(!mesh)return
  mesh.count=n;mesh.visible=n>0;n=0;mesh.instanceMatrix.needsUpdate=mesh.instanceColor.needsUpdate=true
 }
 return add
}
const circle=(fn,p,r,h,c)=>fn(p.x,p.y+h/2,p.z,r*2,h,r*2,c)
const pi=Math.PI
const local=(p,yaw,x,z)=>[p.x+x*Math.cos(yaw)+z*Math.sin(yaw),p.z-x*Math.sin(yaw)+z*Math.cos(yaw)]
export function streetLife(root){
 const decor=new T.Group(),overlay=new T.Group()
 root.add(decor,overlay)
 const box=batch(decor,cube,standard),post=batch(decor,tube,standard),tree=batch(decor,bush,standard)
 const lamp=batch(decor,cube,bright),lit=batch(decor,tube,bright)
 const flow=batch(overlay,cube,new T.MeshBasicMaterial({transparent:true,opacity:.77,depthWrite:false}))
 const route=batch(overlay,cube,new T.MeshBasicMaterial({color:0xffffff,depthTest:false,depthWrite:false,transparent:true,opacity:.83}))
 const all=[box,post,tree,lamp,lit]
 let last='',signals=[],prevMap,visible=[]
 const street=(p,yaw,x,y,z,w,h,d,c,rot=0,fn=box)=>{
  const [u,v]=local(p,yaw,x,z);fn(u,p.y+y,v,w,h,d,c,yaw+rot)
 }
 function prefab(p,yaw,name,sx=1){
  for(const [x,y,z,w,h,d,color] of motorway[name])street(p,yaw,x*sx,y,z,w*sx,h,d,color)
 }
 function equipment(l,amp){
  const {policy,half,len,kind}=l
  const at=(a,d,x=0)=>{
   const p=sample(l,a.sign>0?d:len-d,x*a.sign)
   if(a.sign<0)p.yaw+=pi
   p.y=(p.y+.21)*amp+.1
   return p
  }
  // The outside guardrail is interrupted at the two rest-area driveways.
  if(kind.fast)for(const sign of [-1,1]){
   const edge=sign*(kind.width/2-.2)
   const spacing=len/Math.ceil(len/6)
   const center=len*(policy.toll?.7:.5)
   for(let d=spacing;d<=len+.01;d+=spacing){
    if(policy.rest&&Math.abs(d-spacing*.5-center)<40)continue
    const p=sample(l,d-spacing,edge),q=sample(l,d,edge)
    const dx=q.x-p.x,dz=q.z-p.z,dy=(q.y-p.y)*amp
    const y=(p.y+q.y)*amp/2+.34*amp+.67
    box((p.x+q.x)/2,y,(p.z+q.z)/2,.13,.35,Math.hypot(dx,dz,dy)+.07,'#a9b7b9',Math.atan2(dx,dz),-Math.atan2(dy,Math.hypot(dx,dz)))
    post(p.x,(p.y+.34)*amp+.43,p.z,.12,.86,.12,iron)
   }
  }
  for(const a of l.arcs){
   if(policy.closed){
    const p=at(a,Math.min(len*.25,7),l.one?0:half*.5)
    const w=half*(l.one?1.9:.94)
    for(let i=0;i<12;i++)street(p,p.yaw,(i-5.5)*w/12,.95,0,w/12,.41,.18,i%2?cream:'#ee503b')
    for(const s of [-1,1])street(p,p.yaw,s*w*.36,.58,0,.16,1.12,.16,iron)
   }
   if(!kind.highway)continue
   const edge=kind.width/2
   if(a.decel){
    const sign=at(a,Math.max(12,len-85),edge+2.7)
    prefab(sign,sign.yaw,'exit')
   }
   if(a.accel||a.decel){
    for(let j=0;j<len;j+=6){
     if(!(a.accel&&j<106||a.decel&&j>len-106))continue
     const p=at(a,j,half)
     street(p,p.yaw,0,.2,0,.19,.07,3.2,cream)
    }
   }
   if(policy.toll){
    const d=len*(policy.rest?(a.sign>0?.27:.73):.5)
    for(let j=0;j<l.lanes;j++){
     const p=at(a,d,l.one?-half+(j+.5)*l.step:(j+.5)*l.step)
     prefab(p,p.yaw,'toll',l.step/3.96)
     const booth=at(a,d,(l.one?-half:0)+(j+1)*l.step)
     prefab(booth,booth.yaw,'booth')
    }
   }
   if(policy.rest){
    const center=len*(policy.toll?(a.sign>0?.7:.3):.5)
    const p=at(a,center,edge)
    prefab(p,p.yaw,'rest')
    for(let j=-36;j<36;j+=3){
     const k=clamp01((36-Math.abs(j+1.5))/20)
     const r=at(a,center+j+1.5,edge-1+2.6*k)
     street(r,r.yaw,0,.145*amp,0,2.4+4*k,.084,3.2,'#505c64')
    }
   }
  }
 }
 const clamp01=x=>Math.min(1,Math.max(0,x))
 function arrow(p,yaw,direction,fac=1){
  street(p,yaw,0,.046,-.48*fac,.2*fac,.024,2.65*fac,cream)
  if(direction)street(p,yaw,-direction*.48*fac,.05,.68*fac,1.12*fac,.024,.2*fac,cream)
  for(const sign of [-1,1]){
   const a=direction?-direction*pi/2:0
   const x=direction?-direction*.79:sign*.35,z=direction?.68+sign*.34:1.04
   street(p,yaw,x*fac,.05,z*fac,.21*fac,.027,.98*fac,cream,a-sign*.81)
  }
 }
 function lightPole(p,side){
  const yaw=p.yaw
  post(p.x,p.y+2.95,p.z,.16,5.9,.16,iron)
  post(p.x,p.y+.44,p.z,.31,.88,.31,silver)
  street(p,yaw,side*.8,5.87,0,1.76,.11,.13,iron)
  street(p,yaw,side*1.66,5.82,0,.86,.19,.41,iron)
  street(p,yaw,side*1.69,5.71,0,.72,.055,.32,cream,0,lamp)
 }
 function stop(p){
  const yaw=p.yaw
  for(const s of [-1,1]){
   street(p,yaw,-.55,1.26,s*2.17,.11,2.52,.105,iron)
   street(p,yaw,0,.25,s*1.42,.48,.5,.15,silver)
  }
  street(p,yaw,-.57,1.52,0,.075,1.73,4.21,glass)
  street(p,yaw,-.07,.53,0,.54,.11,3.28,'#c88c52')
  street(p,yaw,.04,2.57,0,1.88,.16,5.15,'#1a6568')
  street(p,yaw,.94,2.48,0,.08,.21,5.14,'#ffcd53')
  street(p,yaw,.73,1.23,2.49,.1,2.47,.1,silver)
  street(p,yaw,.73,2.15,2.49,.78,.71,.095,'#1762ac')
  street(p,yaw,.73,2.15,2.42,.56,.39,.07,cream)
  for(let i=-2;i<3;i++)street(p,yaw,.73+i*.101,2.19,2.367,.073,.163,.05,iron)
 }
 function signal(l,a,n,p){
  const yaw=p.yaw
  post(p.x,p.y+1.78,p.z,.127,3.56,.127,silver)
  for(let j=0;j<4;j++)post(p.x,p.y+.27+j*.42,p.z,.159,.21,.159,j%2?cream:'#c7483e')
  if(n.rule==='signal'){
   street(p,yaw,0,3.19,0,.53,1.44,.39,'#18212a')
   for(let j=0;j<3;j++)street(p,yaw,0,3.94-j*.45,-.16,.51,.054,.32,iron)
   signals.push({p,yaw,n,id:l.id})
   // Repeater over the stop line, facing incoming traffic.
   const reach=l.half*.58+.45
   post(p.x,p.y+4.11,p.z,.113,2.28,.113,silver)
   street(p,yaw,reach/2,5.2,0,reach+.2,.115,.12,iron)
   street(p,yaw,reach,4.864,0,1.58,.552,.35,iron)
   street(p,yaw,reach,5.162,-.13,1.69,.083,.52,iron)
   if(n.uturn){
    street(p,yaw,0,1.946,-.108,.914,.84,.123,'#1859b1')
    for(const s of [-1,1])street(p,yaw,.198*s,1.92,-.19,.095,.448,.038,cream)
    street(p,yaw,0,2.111,-.19,.396,.088,.038,cream)
    street(p,yaw,.273,1.78,-.19,.22,.092,.036,cream,.0)
   }
  }else{
   // Vietnamese triangular yield sign, yellow with a red rim.
   for(let j=0;j<12;j++){
    const width=.12+.082*j
    street(p,yaw,0,2.41+.073*j,0,width,.08,.09,'#ce3830')
    if(j>=2&&j<10)street(p,yaw,0,2.41+.073*j,-.055,width-.219,.077,.03,'#ffdc55')
   }
  }
 }
 function lights(time){
  for(const {p,yaw,n,id} of signals){
   const state=lightState(n,id,time)
   const [x,z]=local(p,yaw,0,-.229)
   const reach=n.arms.find(a=>a.i===id).kind
   for(let i=0;i<3;i++){
    const [u,v]=local(p,yaw,(reach.width/2-reach.walk)*.58+.45+(i-1)*.51,-.206)
    lit(u,p.y+4.86,v,.382,.086,.382,state===['red','amber','green'][i]?['#ff332d','#ffb536','#39ffa1'][i]:'#343b40',yaw,pi/2)
   }
   for(let i=0;i<3;i++)lit(x,p.y+3.65-i*.45,z,.343,.093,.343,
    state===['red','amber','green'][i]?['#ff332d','#ffb536','#39ffa1'][i]:'#343b40',yaw,pi/2)
  }
  lit.flush()
 }
 function line(fn,p,q,y,width,color,amp){
  const dx=q.x-p.x,dz=q.z-p.z,dy=(q.y-p.y)*amp
  fn((p.x+q.x)/2,(p.y+q.y)*amp/2+y,(p.z+q.z)/2,width,.046,Math.hypot(dx,dz,dy)+.13,color,
   Math.atan2(dx,dz),-Math.atan2(dy,Math.hypot(dx,dz)))
 }
 function paths(v,amp){
  if(v?.state==='walk'){
   let prev=v.pos
   for(const q of v.pts)if(q.s>v.u){
    line(route,prev,q,.76,.42,'#ffc965',amp);prev=q
   }
  }
  if(v)for(let i=v.index;i<v.path.length;i++){
   const step=v.path[i],a=step.a,start=i===v.index?v.u:step.start
   const stop=step.end
   const lane=i===v.index?v.lane:Math.floor((a.link.lanes-1)/2)
   let prev=place(a,start,lane)
   for(let u=start;u<stop;u+=5){
    const q=place(a,Math.min(stop,u+5),lane)
    line(route,prev,q,1,1.35,'#40eaff',amp);prev=q
   }
   if(v.path[i+1]){
    const b=v.path[i+1].a,join=connector(a,lane,b,Math.floor((b.link.lanes-1)/2))
    for(const q of join.pts){
     if(i===v.index&&v.join&&q.s<=v.progress){prev=v.pos;continue}
     line(route,prev,q,1,1.35,'#40eaff',amp);prev=q
    }
   }
  }
  if(v?.dest?.point&&v.state!=='done'){
   const p=v.dest.point
   for(let i=0;i<20;i++){
    const at=j=>({x:p.x+1.75*Math.cos(j*pi/10),z:p.z+1.75*Math.sin(j*pi/10),y:p.y})
    line(route,at(i),at(i+1),.78,.34,'#ffe49a',amp)
   }
  }
  route.flush()
  for(const obj of overlay.children)if(!obj.material.depthTest)obj.renderOrder=80
 }
 let heatKey='',draftKey='',draftMap
 return function update(m,state,amp,heat,selected,detail){
  const {x,z,dist}=state,X=x*1000,Z=z*1000
  const radius=Math.max(135,dist*1500)
  const inRange=p=>Math.abs(p.x-X)<radius&&Math.abs(p.z-Z)<radius
  const key=[Math.round(X/34),Math.round(Z/34),Math.ceil(dist*20),amp,detail,m.planRevision,m.accessRev,m.revision,m.night].join(':')
  if(prevMap!==m.map||last!==key){
   prevMap=m.map;last=key;visible=[];signals=[];heatKey=''
   const surface=(l,d,off,walk=true)=>{
    const p=sample(l,d,off);p.y=(p.y+(walk?.31:.19))*amp+.092;return p
   }
   for(const l of m.map.links){
    if(!l.pts.some(inRange))continue
    visible.push(l)
    if(dist>.54)continue
    if(l.custom&&l.tunnel>0)continue
    equipment(l,amp)
    for(const a of l.arcs){
     const n=a.to
     if(n.rule==='merge'&&l.kind.highway)continue
     if(n.links.length>=3&&l.type!==0){
      const p=surface(l,a.sign>0?l.len-3.55:3.55,a.sign*(l.half+.49))
      if(a.sign<0)p.yaw+=pi
      signal(l,a,n,p)
      if(l.len>11){
       const q=sample(l,a.sign>0?l.len-3.55:3.55,l.one?0:a.sign*l.half*.5)
       q.y=(q.y+.19)*amp+.13
       street(q,q.yaw,0,0,0,l.half*(l.one?1.9:.91),.023,.25,cream)
      }
      if(l.len>20)for(let j=0;j<l.lanes;j++){
       const q=place(a,l.len-9,j)
       q.y=(q.y+.19)*amp+.09
       const turns=n.links.flatMap(i=>m.map.links[i].arcs.filter(b=>b.from===n&&b.link!==l).map(b=>turnAt(a,b)))
       let direction=l.lanes>1&&j===0?-1:l.lanes>1&&j===l.lanes-1?1:0
       if(!turns.includes(direction))direction=turns.includes(0)?0:turns[0]||0
       if(a.masks){
        for(const dir of [-1,0,1])if(a.masks[j]&turnBit(dir))arrow(q,q.yaw,dir,.85)
       }else arrow(q,q.yaw,direction,.88)
      }
     }
    }
    if(l.one&&l.arcs.length&&l.len>8){
     const q=place(l.arcs[0],l.len*.55,0)
     q.y=(q.y+.19)*amp+.091;arrow(q,q.yaw,0)
     const p=surface(l,l.one===1?l.len-2:2,-l.one*(l.half+.36))
     const yaw=p.yaw+(l.one===1?0:pi)
     post(p.x,p.y+1.28,p.z,.09,2.56,.09,silver)
     post(p.x,p.y+2.42,p.z,.82,.12,.82,'#e4342b',yaw,pi/2)
     street(p,yaw,0,2.42,.07,.6,.145,.02,cream)
    }
    if(l.type===0&&!l.style?.trees&&!l.style?.lights)continue
    for(let d=17;d<l.len-9;d+=32){
     const s=d%64<32?1:-1,p=surface(l,d,s*(l.half+.45))
     if(!inRange(p)||l.stop&&Math.abs(d-l.stop.d)<4)continue
     if(l.style?.lights!==false)lightPole(p,s)
     if(l.kind.fast||l.custom||l.pts.some(p=>p.wet))continue
     if((l.style?.trees??l.type>=2)&&detail>0){
      const q=surface(l,d,-s*(l.half+1.4))
      post(q.x,q.y+1.22,q.z,.29,2.46,.29,'#80563d')
      tree(q.x,q.y+3.05,q.z,2.6,3.26,2.63,leaf)
     }
    }
    for(const a of l.platforms||[]){
     const p=surface(l,a.d,a.side*(l.half+l.kind.walk*.63))
     if(a.side<0)p.yaw+=pi
     stop(p)
     if(a.kind==='terminal'){
      street(p,p.yaw,-.22,3,0,3.2,.3,14,'#126160')
      for(const i of [-1,1]){
       street(p,p.yaw,-.57,1.5,i*6,.2,3,.2,silver)
       street(p,p.yaw,-.15,.5,i*4.7,.62,.24,3,'#cf9362')
       street(p,p.yaw,0,2.78,i*4,1,.11,3,cream,0,lamp)
      }
     }
    }
    for(const a of l.bays||[]){
     if(a.kind==='curb'){
      if(dist<.16&&detail>0&&inRange(a.point)){
       const p=surface(l,a.d,a.side*(l.half+.25))
       for(const i of [-1,1])street(p,p.yaw,0,.03,i*3,1.55,.025,.1,cream)
      }
      continue
     }
     const p=surface(l,a.d,a.side*(l.kind.width/2+8)),yaw=p.yaw+(a.side<0?pi:0)
     const marker=surface(l,a.d,a.side*(l.half+.5))
     street(marker,yaw,0,1.5,0,.12,3,.12,silver)
     street(marker,yaw,0,2.65,0,.15,1.1,1.1,'#145ea0')
     for(const z of [-.25,.25])street(marker,yaw,.1,2.8,z,.04,z>0?.36:.73,.1,cream)
     for(const y of [2.7,3])street(marker,yaw,.1,y,0,.04,.09,.54,cream)
     if(a.kind==='basement'){
      street(marker,yaw,-1,1.4,3,.6,2.8,4.6,iron)
      street(marker,yaw,-.55,2.82,3,1.6,.22,5,silver)
      for(const i of [1,5])street(marker,yaw,-.5,1.36,i,.5,2.7,.35,gold)
      continue
     }
     const levels=a.kind==='garage'?3:1
     for(let i=0;i<levels;i++){
      const h=i*3.15
      street(p,yaw,0,h,0,16,.36,20,'#555f65')
      for(const side of [-1,1])for(let j=-4;j<=4;j++){
       street(p,yaw,side*5,h+.2,j*2.4,5,.025,.1,cream)
       if(levels>1&&i<2&&j%2===0)street(p,yaw,side*7.6,h+1.6,j*2.4,.45,3.2,.42,silver)
      }
      if(levels>1)for(const side of [-1,1])street(p,yaw,0,h+.5,side*9.8,16,.79,.25,'#8c9a9e')
     }
    }
    if(detail>0)for(const a of l.addresses){
     if(![4,5,6,8].includes(a.zone)||!inRange(a.point))continue
     const p=surface(l,a.d,a.side*(l.kind.width/2+.88)),yaw=p.yaw+(a.side<0?pi:0)
     if(a.zone===6){
      for(let i=0;i<3;i++)street(p,yaw,0,.4,i*1.1,.88,.81,1,i?'#b68b62':'#987044')
     }else{
      for(let i=-3;i<=3;i++)street(p,yaw,0,2.96,i*.58,1.6,.22,.58,i%2?cream:'#ba533a')
      if(m.night&&a.running)street(p,yaw,0,2.76,0,.21,.13,3.8,'#ffcd72',0,lamp)
     }
    }
   }
   if(dist<.55)for(const n of m.map.nodes){
    if(!inRange(n)||!n.arms)continue
    if(n.slip){
     for(const a of n.arms){
      const l=m.map.links[a.i]
      if(l.lanes<2)continue
      const arc=l.arcs.find(q=>q.to===n)
      if(!arc)continue
      const b=n.links.flatMap(i=>m.map.links[i].arcs).find(q=>q.from===n&&q.link!==l&&turnAt(arc,q)===1)
      if(!b)continue
      const lane=l.lanes-1,last=b.link.lanes-1
      const path=connector(arc,lane,b,last).pts
      for(let i=1;i<path.length;i+=2)line(box,path[i-1],path[i],.19*amp+.16,.18,cream,amp)
      const mid=path[Math.floor(path.length/2)],d=Math.hypot(mid.x-n.x,mid.z-n.z)||1
      if(d>5){
       const p={x:mid.x+(n.x-mid.x)*2.64/d,y:(mid.y+.19)*amp+.1,z:mid.z+(n.z-mid.z)*2.64/d}
       circle(post,p,.79,.19,cream);circle(post,p,.59,.23,gold)
      }
     }
    }
    if(n.rule!=='circle')continue
    const p={...n,y:(n.arms.reduce((s,a)=>s+a.point.y,0)/n.arms.length+.19)*amp+.091}
    if(n.rings===2){
     const r=n.radius+2.82
     for(let i=0;i<24;i+=2){
      const t=i*pi/12
      box(p.x+r*Math.cos(t),p.y+.057,p.z+r*Math.sin(t),.14,.036,r*.245,cream,-t)
     }
    }
    circle(post,p,n.radius,.27,cream)
    circle(post,p,n.radius-.22,.32,leaf)
    tree(p.x,p.y+.67,p.z,n.radius*1.34,.93,n.radius*1.34,'#719d40')
    post(p.x,p.y+1.84,p.z,.32,3.42,.32,'#8c633c')
    tree(p.x,p.y+3.48,p.z,3.18,3.5,3.18,leaf)
   }
   for(const b of all)b.flush()
  }
  lights(m.time)
  const mark=heat?String(Math.floor(m.time*2)):'off'
  if(mark!==heatKey){
   heatKey=mark
   if(heat)for(const l of visible){
    for(let i=1;i<l.pts.length;i++){
     const p=l.pts[i-1],q=l.pts[i]
     line(flow,p,q,.46*amp+.28,Math.max(l.half*1.42,dist*5),colors[band(l)],amp)
    }
   }
   flow.flush()
  }
  const draft=m.routeDraft?.join(',')||''
  const keyRoute=draft+'|'+amp
  if(m.focusArc){
   const a=m.focusArc
   for(let lane=0;lane<a.link.lanes;lane++){
    const lit=m.focusLane==null||m.focusLane===lane
    const color=lit?'#47f4ce':'#538793'
    let prev=place(a,0,lane)
    const step=Math.max(5,a.len/150)
    for(let j=step;j<a.len+step;j+=step){
     const p=place(a,Math.min(j,a.len),lane)
     line(route,prev,p,.55*amp+.16,lit?1.22:.4,color,amp);prev=p
    }
    if(!lit)continue
    for(const b of a.options){
     if(!m.map.allowed(a,b)||a.masks&&!(a.masks[lane]&turnBit(turnAt(a,b))))continue
     const path=connector(a,lane,b,Math.min(lane,b.link.lanes-1)).pts
     for(let j=1;j<path.length;j++)line(route,path[j-1],path[j],.55*amp+.23,.44,gold,amp)
    }
    for(const s of [-1,1]){
     const p=place(a,a.len*.72,lane)
     const [x,z]=local(p,p.yaw,s*1.25,-3)
     line(route,p,{x,z,y:p.y},.55*amp+.32,.68,cream,amp)
    }
   }
   route.flush()
   for(const obj of overlay.children)if(!obj.material.depthTest)obj.renderOrder=80
  }else if(draft){
   if(keyRoute!==draftKey||draftMap!==m.map){
    draftKey=keyRoute;draftMap=m.map
    for(let i=1;i<m.routeDraft.length;i++){
     const path=m.map.route(m.places.get(m.routeDraft[i-1]),m.places.get(m.routeDraft[i]),true,true)
     if(!path)continue
     let prev
     for(const {a,start,end} of path){
      for(let d=start;d<end+6;d+=6){
       const q=place(a,Math.min(d,end),a.link.lanes-1)
       if(prev)line(route,prev,q,1,1.85,'#ffce58',amp)
       prev=q
      }
     }
    }
    route.flush()
    for(const obj of overlay.children)if(!obj.material.depthTest)obj.renderOrder=80
   }
  }else{draftKey='';paths(selected,amp)}
 }
}
