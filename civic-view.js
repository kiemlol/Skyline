import {createPeople} from './people.js'
import * as T from 'three'
import {civicModel} from './civic-models.js'
import {sample} from './lanes.js'
import {distance} from './roads.js'
import {caseNames,responseStatus} from './civic.js'
const cube=new T.BoxGeometry(),ball=new T.IcosahedronGeometry(1,1)
const basic=new T.MeshBasicMaterial({transparent:true,opacity:.66,depthTest:false,depthWrite:false})
const solid=new T.MeshLambertMaterial(),flame=new T.MeshBasicMaterial()
const ghost=new T.MeshBasicMaterial({color:0x61ffdc,transparent:true,opacity:.63,depthWrite:false})
const colors=['#ff7463','#fcb44a','#25e5ae']
const tmp=new T.Object3D(),color=new T.Color()
function batch(root,geo,material,name=''){
 let mesh,n=0
 function box(x,y,z,w,h,d,yaw,paint,pitch=0){
  if(!mesh||n>=mesh.instanceMatrix.count){
   const old=mesh
   mesh=new T.InstancedMesh(geo,material,Math.max(64,n*2))
   mesh.frustumCulled=false;mesh.name=name
   if(material===basic)mesh.renderOrder=71
   root.add(mesh)
   if(old){
    mesh.instanceMatrix.array.set(old.instanceMatrix.array)
    mesh.setColorAt(0,color);mesh.instanceColor.array.set(old.instanceColor.array)
    old.removeFromParent();old.dispose()
   }
  }
  tmp.position.set(x,y,z);tmp.rotation.set(pitch,yaw,0,'YXZ');tmp.scale.set(w,h,d);tmp.updateMatrix()
  mesh.setMatrixAt(n,tmp.matrix);mesh.setColorAt(n++,color.set(paint))
 }
 box.flush=()=>{
  if(!mesh)return
  mesh.count=n;mesh.visible=n>0;n=0
  mesh.instanceMatrix.needsUpdate=mesh.instanceColor.needsUpdate=true
 }
 return box
}
function line(fn,a,b,r,c){
 const x=b.x-a.x,y=b.y-a.y,z=b.z-a.z
 fn(a.x+x/2,a.y+y/2,a.z+z/2,r,r,Math.hypot(x,y,z),Math.atan2(x,z),c,-Math.atan2(y,Math.hypot(x,z)))
}
export function civicView(scene,m,state,cam,selectCall){
 const root=new T.Group(),buildings=new T.Group()
 root.name='Hạ tầng thành phố';root.scale.setScalar(.001);root.add(buildings)
 const responders=createPeople(root),gear=batch(root,cube,solid,'Thiết bị cứu hộ')
 const overlay=batch(root,cube,basic),poles=batch(root,cube,solid),fire=batch(root,ball,flame,'Lửa')
 const spray=batch(root,cube,flame,'Vòi phun nước'),drops=batch(root,ball,flame,'Bọt nước')
 const smoke=batch(root,ball,new T.MeshBasicMaterial({transparent:true,opacity:.32,depthWrite:false}),'Khói')
 let cached='',map,preview,markers=[],warnings=[],rotors=[],fires=[]
 const tags=document.getElementById('civicTags')
 function terrain(plot,kind,amp,preview=false){
  const o=civicModel(kind)
  if(preview)o.traverse(a=>{if(a.isMesh)a.material=ghost})
  o.position.set(plot.x,plot.y*amp+.46,plot.z)
  o.rotation.y=Math.atan2(-plot.nx,-plot.nz)
  o.scale.y=Math.max(.025,Math.min(1,amp))
  buildings.add(o);return o
 }
 function rebuild(v,amp){
  const {group:g,layer,plot,kind,focus}=v
  buildings.clear();warnings=[];rotors=[];fires=[];preview=null
  const near=(p,r=1800)=>Math.hypot(state.x*1000-p.x,state.z*1000-p.z)<r
  const active=v.active&&g<6
  for(const f of m.plants){
   const s=f.site
   if(!near(s,Math.max(2500,state.dist*1600)))continue
   const obj=terrain(s,f.kind,amp)
   if(f.kind==='wind'&&f.active)rotors.push(obj.getObjectByName('rotor'))
   if(!f.available&&f.kind!=='solar'||active&&g===f.meta.group)warnings.push({p:s,label:f.name+(f.available?'':' · Tắt'),good:f.available,raised:16})
   if(focus===f.id)overlay(s.x,s.y*amp+.25,s.z,25,.32,25,obj.rotation.y,'#feda64')
   if(f.intake&&active&&g===1)line(overlay,{x:s.x,y:s.y*amp,z:s.z},{...f.intake,y:0},2,'#55deff')
  }
  if(plot&&kind&&active){
   preview=terrain(plot,kind,amp,true)
   overlay(plot.x,plot.y*amp+.3,plot.z,24,.25,24,preview.rotation.y,'#79f9df')
  }
  if(kind&&active&&state.dist<1.3)for(const p of m.city.lots){
   if(p.row>2||p.zone||p.facility||!near(p,state.dist*1200+90))continue
   overlay(p.x,m.city.field.sample(p.x/1000,p.z/1000)*1000*amp+.1,p.z,7.35,.12,7.35,Math.atan2(p.nx,p.nz),'#47c6b1')
  }
  for(const l of m.map.links){
   if(!l.electricGrid||!near(sample(l,l.len/2),l.len/2+Math.max(1200,state.dist*1300)))continue
   if(state.dist<1.4&&!l.kind.fast&&!l.custom&&!l.kind.active&&l.electricGrid.plants.length&&!l.electricGrid.off){
    let prev
    for(let i=6;i<l.len-1;i+=32){
     const p=sample(l,i,l.half+.48)
     if(!near(p,Math.max(350,state.dist*1200)))continue
     const y=p.y*amp
     poles(p.x,y+4.4,p.z,.22,8.8,.22,0,'#878a88')
     poles(p.x,y+8.2,p.z,2.45,.17,.17,p.yaw,'#435862')
     const pair=[-1,1].map(k=>({x:p.x+p.nx*k,y:y+8.45,z:p.z+p.nz*k}))
     if(prev&&distance(prev[0],pair[0])<40)for(let j=0;j<2;j++){
      const a=prev[j],b=pair[j],mid={x:(a.x+b.x)/2,z:(a.z+b.z)/2,y:(a.y+b.y)/2-.65}
      line(poles,a,mid,.048,'#3a434b');line(poles,mid,b,.048,'#3a434b')
     }
     prev=pair
    }
   }
   if(!active||!layer||g>1)continue
   const grid=g?l.pipeGrid:l.electricGrid
   const c=grid.off||!grid.cap?colors[0]:grid.used+.01<grid.load?colors[1]:g?'#49d2ff':'#ffdb58'
   for(let j=0;j<(g?2:1);j++){
    const roadAt=d=>{const p=sample(l,d,g?(j?1.25:-1.25):0);p.y=p.y*amp-1;return p}
    let prev=roadAt(0)
    for(let d=0;d<l.len;d+=16){
     const p=roadAt(Math.min(l.len,d+16))
     line(overlay,prev,p,g?1.45:2.4,j?(grid.spill>0?'#f6834d':'#937bed'):c)
     prev=p
    }
   }
  }
  if(active&&layer){
   const centers=m.plants.filter(f=>f.available&&f.meta.group===g)
   for(const a of m.addresses.values()){
    if(a.meta||!near(a.site,Math.max(900,state.dist*1300)))continue
    const s=a.site
    const score=g===0?(a.power?2:0):g===1?(a.water?a.dirty?1:2:0):g===2?(a.full?0:m.bins.get(a.id)>50?1:2):
     centers.reduce((k,f)=>f.component===a.component?Math.max(k,distance(f.point,a.point)<300?2:1):k,0)
    overlay(s.x,s.y*amp+.26,s.z,s.w*8-1,.22,s.d*8-1,Math.atan2(s.nx,s.nz),colors[score])
    if(!score&&warnings.length<30)warnings.push({p:s,label:['Mất điện','Thiếu nước','Đầy rác','Xa y tế','Thiếu trạm','Thiếu trường'][g]})
   }
   if(g===1)for(const [x,z,d] of m.city.services.pollution)overlay(x,0,z,9+d,.35,8+d*.5,.25,'#bb783b')
  }
  for(const e of m.cleared){
   const a=m.addresses.get(e.site)
   if(a&&near(a.site))warnings.unshift({p:a.site,label:e.label,raised:8,good:true})
  }
  for(const e of m.city.services.events){
   const a=m.addresses.get(e.site)
   if(!a||!near(a.site))continue
   if(e.kind==='fire')fires.push({site:a.site,e})
   warnings.unshift({p:a.site,e,label:e.crash?'Tai nạn':caseNames[e.kind],raised:8})
  }
  overlay.flush();poles.flush()
 }
 return function render(v,amp,hidden){
  const s=m.city.services
  tags.hidden=hidden||state.dist>1.85
  if(hidden||!s||!m.map.links.length||!m.plants.length&&!v.active&&!s.events.length){
   const old=root.parent;root.removeFromParent();cached='';tags.hidden=true;return !!old
  }
  if(!root.parent)scene.add(root)
  const key=[m.epoch,m.revision,s.pulse,m.city.rev,amp.toFixed(2),Math.round(state.x*12),Math.round(state.z*12),state.dist.toFixed(1),v.active,v.group,v.layer,v.plot?.front.id,v.kind,v.focus,m.cleared.length,s.events.map(e=>e.id).join()].join('/')
  const changed=key!==cached||map!==m.map
  if(changed){cached=key;map=m.map;rebuild(v,amp)}
  for(const rotor of rotors)if(rotor)rotor.rotation.z=m.time*1.23
  const units=new Map()
  if(s.events.length)for(const car of m.tracks.values())if(car.call!=null&&car.state!=='done')units.set(car.call,car)
  const crew=[],nozzles=new Map()
  if(state.dist<.7)for(const car of units.values()){
   if(car.state!=='service'||!['rescue','aid','patrol'].includes(car.task))continue
   const q=car.pos,b=car.dest.site.front
   const dx=b.x-q.x,dz=b.z-q.z,yaw=Math.atan2(dx,dz)
   const t=Math.max(0,Math.min(1,(m.time-car.stopTime)/2.6,car.remaining/2.6))
   const walk=.17+t*(car.task==='rescue'?.44:.75)
   const x=q.x+dx*walk,z=q.z+dz*walk,y=(q.y+.19)*amp+.15
   for(const sign of [-1,1]){
    const side=sign*(car.task==='aid'?.63:1.1)
    crew.push({id:car.id*2+sign,age:32,duty:car.task,x:x+side*Math.cos(yaw),z:z-side*Math.sin(yaw),y,
     yaw:yaw+(car.remaining<2.6?Math.PI:0),waiting:t>=1,distance:walk*Math.hypot(dx,dz)})
   }
   if(car.task==='rescue'){
    const end={x:crew.at(-1).x,y:y+1.04,z:crew.at(-1).z}
    nozzles.set(car.call,end)
    line(gear,{x:q.x,y:y+.6,z:q.z},end,.105,'#eab54f')
   }else if(car.task==='aid'&&car.remaining<=5){
    gear(x,y+.74,z,.76,.12,1.96,yaw,'#f7b148')
    gear(x,y+.94,z,.52,.32,1.49,yaw,'#b4dbea')
    gear(x+.81*Math.sin(yaw),y+.95,z+.81*Math.cos(yaw),.26,.26,.27,yaw,'#cc9471')
   }else if(car.task==='patrol'){
    for(const sign of [-1,1])for(let i=0;i<3;i++)gear(q.x+sign*3*Math.sin(q.yaw),y+.12+i*.19,q.z+sign*3*Math.cos(q.yaw),.45-i*.12,.19,.45-i*.12,0,i===1?'#fefdf2':'#ff7135')
   }
  }
  responders(crew,2);gear.flush()
  for(const {site:p,e} of fires){
   const engine=units.get(e.id),working=engine?.state==='service'&&engine.task==='rescue'
   const strength=working?Math.max(.05,Math.min(1,engine.remaining/(engine.remaining+m.time-engine.stopTime))):1
   const x=p.front.x,z=p.front.z,y=p.y*amp
   for(let i=0;i<7;i++){
    const h=(2.4+Math.sin(m.time*5+i)*.9)*strength
    fire(x+Math.cos(i)*1.9,y+h+i*.62*strength,z+Math.sin(i)*1.9,1.6*strength,h,1.5*strength,i,i%2?'#ffb321':'#f8451f')
   }
   for(let i=0;i<6;i++){
    const t=(m.time*.34+i/6)%1,r=(1.5+2*t)*strength
    smoke(x+t*3,y+4*strength+t*9,z+Math.sin(i)*1.4,r,r,r,i,'#565557')
   }
   if(!working)continue
   // A continuous arc from the parked engine to the burning facade.
   const q=engine.pos,origin=nozzles.get(e.id)||{x:q.x,y:(q.y+.19)*amp+2.52,z:q.z}
   let prev=origin
   for(let i=1;i<=16;i++){
    const t=i/16
    const point={x:origin.x+(x-origin.x+Math.sin(m.time*2))*t,z:origin.z+(z-origin.z+Math.cos(m.time*2))*t,
     y:origin.y+(y+1+3*strength-origin.y)*t+8*t*(1-t)}
    line(spray,prev,point,.14,i%3?'#96e4ff':'#d9f7ff')
    prev=point
   }
   for(let i=0;i<14;i++){
    const t=(m.time*1.9+i/14)%1
    drops(prev.x+Math.sin(i*4)*1.7*t,prev.y+t-2*t*t,prev.z+Math.cos(i*4)*1.7*t,.13,.13,.13,0,'#c9f3ff')
   }
  }
  fire.flush();spray.flush();drops.flush();smoke.flush()
  if(!tags.hidden&&cam){
   let count=0
   const visible=[]
   for(const {p,label,raised,good,e} of warnings){
    if(count>=8)break
    const q=new T.Vector3(p.x*.001,(p.y*amp+(raised||5))*.001,p.z*.001).project(cam)
    if(q.z>1||q.z<0||Math.abs(q.x)>.88||q.y>.65||q.y<(v.active?-.18:-.72))continue
    const x=(q.x+1)*innerWidth/2,y=(1-q.y)*innerHeight/2
    if(visible.some(a=>Math.abs(x-a.x)<(e?180:125)&&Math.abs(y-a.y)<(e?55:36)))continue
    visible.push({x,y})
    if(!markers[count]){markers[count]=document.createElement('button');tags.append(markers[count])}
    const tag=markers[count++]
    tag.className=e?'incident':good?'ok':'';tag.hidden=false;tag.style.transform='translate('+x+'px,'+y+'px) translate(-50%,-100%)'
    const text=e?label+'\n'+responseStatus(m,e,units.get(e.id)):label
    tag.tabIndex=e?0:-1
    tag.onclick=e?()=>selectCall(e):null
    if(tag.textContent!==text)tag.textContent=text
   }
   for(let i=count;i<markers.length;i++)markers[i].hidden=true
  }
  return changed||!!(m.city.rate&&state.dist<1.5&&(rotors.length||fires.length||crew.length))
 }
}
