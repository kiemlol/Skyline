import * as T from 'three'
import kit from './buildings.json' with {type:'json'}
import {facadeMaterial} from './finishes.js'
export const models=kit.kits
const closeMaterial=facadeMaterial()
const groups=Array.from({length:9},(_,i)=>kit.kits.filter(k=>k.zone===i))
const material=new T.MeshLambertMaterial({vertexColors:true,flatShading:true,side:T.DoubleSide})
const shadowMat=new T.MeshBasicMaterial({color:'#0d2332',transparent:true,opacity:.24,side:T.DoubleSide,depthWrite:false})
const cache=new Map()
const stepKits=[]
function box(x,y,z,w,d,h,c){return [0,x,y,z,w,d,h,c]}
for(let stage=1;stage<=4;stage++){
 const parts=[box(0,0,.03,1,1,.06,stage===1?'#cb9960':'#baafa0')]
 if(stage>=2){
  for(const x of [-.4,0,.4])parts.push(box(x,0,.12,.07,.94,.15,'#757879'))
  for(const y of [-.42,0,.42])parts.push(box(0,y,.13,.93,.055,.17,'#e2dfce'))
 }
 if(stage>=3){
  const n=stage===3?3:5
  for(let i=0;i<=n;i++)parts.push(box(0,0,.25+i/n,.91,.9,.046,'#ddd9cb'))
  for(const x of [-.415,0,.415])for(const y of [-.4,0,.4])parts.push(box(x,y,.79,.036,.034,1.16,'#9b9283'))
  if(stage===4){
   parts.push(box(0,0,.75,.81,.79,.99,'#d49c75'))
   for(let i=0;i<5;i++)parts.push(box(0,0,.75+i*.19,.87,.85,.12,'#507a85'))
  }
  parts.push(box(-.35,-.29,1.04,.035,.035,1.95,'#ffae2d'),box(0,-.29,1.95,.95,.042,.045,'#ffbc36'),
   box(.41,-.29,1.75,.008,.008,.4,'#364856'),box(.41,-.29,1.54,.07,.05,.04,'#df7040'))
 }
 stepKits[stage]={parts,w:1,d:1,name:'Xây '+stage}
}
const garden={name:'Cây sân sau',parts:[
 box(0,0,1.6,.32,.35,3.5,'#6d4c32'),
 [3,0,0,4,3.65,3.66,4.56,'#47813c'],
 [3,-.7,.5,3.4,2.36,2.73,3.78,'#63994a'],
 [3,.65,-.3,4.8,2.31,2.32,3.5,'#76a94c']]}
const base={parts:[box(0,0,-.5,1,1,1,'#999484')],name:'Nền'}
const lod={parts:[box(0,0,.5,.86,.81,1,'#dad9ca'),box(0,0,1,.92,.87,.04,'#b5bebc')],name:'Xa'}
export function modelFor(s){
 const pool=groups[s.zone]
 const lo=Math.floor((s.level-1)*pool.length/3),hi=Math.floor(s.level*pool.length/3)
 return pool[lo+(s.seed%Math.max(1,hi-lo))]
}
// Indexed flat faces from the Blender kit. Local +Z is the street-facing wall.
export function geometry(model,detail=2){
 const id=model.name+'/'+detail
 if(cache.has(id))return cache.get(id)
 const positions=[],colors=[],index=[],surfaces=[]
 for(const [shape,x,y,z,w,d,h,paint,style=0,lod=0,angle=0] of model.parts){
  if(lod>detail)continue
  const ca=Math.cos(angle),sa=Math.sin(angle)
  const [vs,faces]=kit.shapes[shape],c=new T.Color(paint)
  for(const face of faces){
   const start=positions.length/3
   for(const n of face){
    const v=vs[n]
    positions.push(x+v[0]*w*ca-v[1]*d*sa,z+v[2]*h,-y-v[1]*d*ca-v[0]*w*sa)
    if(detail===2)surfaces.push(style)
    colors.push(c.r,c.g,c.b)
   }
   for(let i=1;i<face.length-1;i++)index.push(start,start+i,start+i+1)
  }
 }
 const g=new T.BufferGeometry()
 g.setAttribute('position',new T.Float32BufferAttribute(positions,3))
 g.setAttribute('color',new T.Float32BufferAttribute(colors,3))
 g.setIndex(index);g.computeVertexNormals()
 if(detail===2)g.setAttribute('surface',new T.Uint8BufferAttribute(surfaces,1))
 g.computeBoundingBox()
 cache.set(id,g)
 return g
}
export function architectureMesh(model){
 const mesh=new T.Mesh(geometry(model),closeMaterial)
 mesh.name=model.name
 mesh.castShadow=mesh.receiveShadow=true
 return mesh
}
export function cityModels(scene,field){
 let root,stamp='',previous
 const tmp=new T.Object3D()
 function reset(){
  if(!root)return
  root.removeFromParent()
  for(const mesh of root.children){
   if(mesh.isInstancedMesh)mesh.dispose()
   else mesh.geometry.dispose()
  }
  root=null
 }
 return function update(district,state,amp,light,hidden=false,trees=true){
  const {x,z,dist}=state
  if(!district.sites.length){reset();stamp="";return false}
  if(hidden){
   if(root)root.visible=false
   return false
  }
  if(root)root.visible=true
  const level=dist<.85?0:dist<2.2?1:2
  const scale=dist<.225?2:dist<.61?1:dist<1.8?0:-1
  const precision=scale===2?32:scale===1?16:8
  const key=[district.revision,district.lightRevision,Math.round(x*precision),Math.round(z*precision),level,scale,amp.toFixed(3),light,trees].join('/')
  if(stamp===key&&previous===district)return false
  previous=district;stamp=key;reset()
  root=new T.Group();root.name='Đô thị';root.scale.setScalar(.001)
  const instances=new Map(),shade=[],indices=[]
  function add(model,pos,rotation,sx,sy,sz,tint,detail=1){
   const id=model.name+':'+detail
   if(!instances.has(id))instances.set(id,{model,detail,items:[]})
   instances.get(id).items.push([pos,rotation,sx,sy,sz,tint])
  }
  const vertical=Math.min(1,Math.max(.018,amp))
  for(const s of district.sites){
   if(!s.stage)continue
   const m=modelFor(s),r=Math.hypot(s.x-x*1000,s.z-z*1000)
   if((level===0&&r>2100)||(level===1&&r>5000))continue
   const detail=Math.min(scale,r<115?2:r<310?1:r<940?0:-1)
   const simple=detail<0
   const w=s.w*8-1.8,d=Math.min(s.d*8-1.8,m.d*1.24)
   const cx=s.x-s.nx*(s.d*8-d-1.8)*.5,cz=s.z-s.nz*(s.d*8-d-1.8)*.5
   const y=s.y*amp+.55,angle=Math.atan2(-s.nx,-s.nz)
   const place=[cx,y,cz],height=m.height
   const tint=(s.vacant?.45:1)*(.89+(s.seed%20)*.01)*(district.night?(s.power===false?.22:.84):1)
   add(base,place,angle,w,Math.max(.55,5.4*amp),d,1)
   if(s.ruined)add(stepKits[s.ruined===2?1:3],place,angle,w,(s.ruined===2?1.7:height*.38)*vertical,d,.65)
   else if(s.stage<5){
    const h=s.stage<3?1.9:height*(s.stage===3?.38:.72)
    add(stepKits[s.stage],place,angle,w,h*vertical,d,1)
   }else if(simple)add(lod,place,angle,w,height*vertical,d,tint)
   else {
    // Use adjoining street modules on wide plots instead of stretching doors.
    const count=[1,2,4,8].includes(s.zone)?Math.max(1,Math.round(w/m.w)):1
    for(let n=0;n<count;n++){
     const local=(n-(count-1)*.5)*w/count
     const house=n?modelFor({...s,seed:s.seed+n}):m
     add(house,[cx+local*Math.cos(angle),y,cz-local*Math.sin(angle)],angle,w/count/house.w,vertical,d/house.d,tint,detail)
    }
   }
   if(!s.ruined&&!simple&&trees&&amp>.1&&s.stage===5){
    const length=s.d*8-d-1.8
    for(let back=3;back<length-1.7;back+=6)for(let off=-w*.5+2;off<w*.5-1;off+=6){
     const px=cx+s.nx*(d*.5+back)+s.nz*off,pz=cz+s.nz*(d*.5+back)-s.nx*off
     const size=.84+Math.abs(Math.sin(px*41+pz*21))*.38
     add(garden,[px,field.sample(px/1000,pz/1000)*1000*amp-.12,pz],angle+px,size,size,size,.72+.32*size)
    }
   }
   if(!s.ruined&&level===0&&amp>.1&&s.stage>=3&&r<1000){
    // Project the roof outline onto the terrain in the sun direction.
    const reach=height*(s.stage<5?.27:.58)*(light?1.6:1)
    const dx=(light<0?1:-1)*reach,dz=reach*.6,points=[]
    for(const a of [-1,1])for(const b of [-1,1])for(const j of [0,1]){
     const u=cx+.43*(a*w*s.nz+b*d*s.nx)+j*dx,v=cz+.43*(-a*w*s.nx+b*d*s.nz)+j*dz
     points.push([u,v])
    }
    points.sort((a,b)=>a[0]-b[0]||a[1]-b[1])
    function chain(ps){
     const out=[]
     for(const c of ps){
      while(out.length>1){
       const a=out.at(-2),b=out.at(-1)
       if((b[0]-a[0])*(c[1]-a[1])>(b[1]-a[1])*(c[0]-a[0]))break
       out.pop()
      }
      out.push(c)
     }
     out.pop()
     return out
    }
    const ring=[...chain(points),...chain(points.reverse())],offset=shade.length/3
    for(const [u,v] of ring)shade.push(u,field.sample(u/1000,v/1000)*1000*amp+.26,v)
    for(let i=1;i<ring.length-1;i++)indices.push(offset,offset+i,offset+i+1)
   }
  }
  if(indices.length){
   const g=new T.BufferGeometry()
   g.setAttribute('position',new T.Float32BufferAttribute(shade,3));g.setIndex(indices)
   root.add(new T.Mesh(g,shadowMat))
  }
  for(const {model,detail,items} of instances.values()){
   const mesh=new T.InstancedMesh(geometry(model,detail),detail===2?closeMaterial:material,items.length)
   mesh.castShadow=mesh.receiveShadow=detail===2
   mesh.name=model.name
   items.forEach(([pos,angle,w,h,d,tint],i)=>{
    tmp.rotation.y=angle;tmp.position.set(...pos);tmp.scale.set(w,h,d)
    tmp.updateMatrix();mesh.setMatrixAt(i,tmp.matrix)
    mesh.setColorAt(i,new T.Color(tint,tint,district.night&&tint>.6&&tint<.94?tint*.82:tint))
   })
   mesh.computeBoundingSphere();root.add(mesh)
  }
  scene.add(root)
  return true
 }
}
