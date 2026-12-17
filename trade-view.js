import * as T from 'three'
import models from './trade.json' with {type:'json'}
import {geometry} from './buildings.js'
import {hubs} from './logistics.js'
import {profit} from './market.js'

export const layers=[
 ['Giá đất','Thấp','Cao'],['Thu nhập','Thấp','Cao'],['Thất nghiệp','Cao','Thấp'],
 ['Lợi nhuận','Lỗ','Lãi'],['Thiếu hàng','Hết hàng','Đủ hàng'],['Vận tải','Ít xe','Nhiều xe'],
 ['Bỏ hoang','Trống','Hoạt động'],['Thiếu người','Thiếu','Đủ']
]
export function layerValue(a,i){
 const f=a.firm
 if(i===0)return a.property.score/100
 if(i===1||i===2){
  if(!a.people)return
  return i===1?a.income/a.people/16:1-a.idle/Math.max(1,a.adults)
 }
 if(!f)return
 if(i===3)return .5+profit(f)/1200
 if(i===4)return a.zone===7?undefined:(a.zone===6?f.raw:a.stock)/8
 if(i===6)return f.closed?0:1
 if(i===7&&a.vacancies)return 1-a.vacancies/Math.max(1,a.slots+a.hired)
 if(i===7&&!f.closed)return 1
}
export function tradeView(root){
 const group=new T.Group(),icons=new T.Group()
 root.add(group,icons)
 const mat=new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide})
 const pad=new T.BoxGeometry()
 const heat=new T.MeshBasicMaterial({transparent:true,depthTest:false,depthWrite:false,opacity:.63})
 let last='',items=[],layerKey='',tiles
 const mesh=k=>{const o=new T.Mesh(geometry(models[k],1),mat);o.name=models[k].name;o.receiveShadow=true;return o}
 const yellow=new T.MeshLambertMaterial({color:0xe8b847})
 const pier=new T.MeshLambertMaterial({color:0x8f9692})
 const color=new T.Color(),dummy=new T.Object3D()
 const shades=[0xf25852,0xffb44c,0xefd365,0x6fd4bb,0x16ad83]
 return function draw(m,amp,layer){
  const key=[m.epoch,m.accessRev,m.city.rev,amp].join('/')
  if(key!==last){
   group.clear();last=key;items=[]
   for(const a of m.docks){
    const p=a.center,base=mesh(a.kind)
    base.position.set(p.x,(p.y+.28)*amp+.15,p.z)
    base.rotation.y=Math.atan2(-p.nx*a.side,-p.nz*a.side)
    group.add(base)
    const h=a.hub,period=hubs[a.kind][2]
    if(!period)continue
    const sea=!!h.berth
    const o=mesh(sea?'boat':a.kind==='rail'?'train':'jet')
    let path=sea?55:a.kind==='air'?28:1.5
    const origin=base.position.clone(),yaw=base.rotation.y
    if(sea){
     const b=h.berth,angle=Math.atan2(b.z-p.z,b.x-p.x)
     origin.set(b.x,0,b.z)
     o.rotation.y=-angle-Math.PI/2
     const bridge=new T.Mesh(pad,pier)
     bridge.scale.set(Math.max(1,b.r-3),.8,4)
     bridge.position.copy(base.position).lerp(origin,.5);bridge.position.y=1.25
     bridge.rotation.y=-angle;group.add(bridge)
     for(let t=5;t<=path;t+=5){
      if([1,-1].some(sign=>m.city.field.sample((b.x+sign*t*Math.cos(o.rotation.y))/1000,(b.z-sign*t*Math.sin(o.rotation.y))/1000)>0)){path=t-5;break}
     }
    }else{
     o.rotation.y=yaw
     origin.add(new T.Vector3(0,.2,a.kind==='rail'?5.35:4).applyAxisAngle(new T.Vector3(0,1,0),yaw))
    }
    group.add(o)
    const load=new T.Mesh(pad,yellow);load.scale.set(3.8,1.7,1.9);load.rotation.y=o.rotation.y;group.add(load)
    items.push({o,period,h,origin,path,load,base,sea})
   }
  }
  for(const {o,period,h,origin,path,load,base,sea} of items){
   const t=((m.time-h.start)/period)%1
   const s=t<.33?-((1-t/.33)**2):t>.67?((t-.67)/.33)**2:0
   o.position.copy(origin);o.translateX(s*path)
   if(h.kind==='air')o.position.y+=Math.abs(s)*17
   load.visible=t>=.33&&t<.67&&h.kind!=='air'
   if(load.visible){
    const k=Math.sin((t-.33)/.34*Math.PI)
    load.position.copy(origin).lerp(base.position,k)
    load.position.y+=(sea?6:3.5)+Math.sin(k*Math.PI)*4
   }
  }
  icons.visible=layer!=null
  if(layer==null)return
  const updateKey=[key,m.revision,layer,Math.floor(m.time)].join('/')
  if(updateKey===layerKey)return
  layerKey=updateKey
  const freight=layer===5
  const count=freight?m.map.links.reduce((n,l)=>n+l.pts.length,0):m.addresses.size
  if(!tiles||tiles.instanceMatrix.count<count){
   if(tiles){tiles.removeFromParent();tiles.dispose()}
   tiles=new T.InstancedMesh(pad,heat,Math.max(32,count*2))
   tiles.frustumCulled=false;tiles.renderOrder=74;icons.add(tiles)
  }
  let n=0
  const mark=(x,y,z,w,d,yaw,v)=>{
   dummy.position.set(x,y*amp+.8,z);dummy.rotation.y=yaw;dummy.scale.set(w,.08,d);dummy.updateMatrix()
   tiles.setMatrixAt(n,dummy.matrix)
   tiles.setColorAt(n++,color.set(shades[Math.min(4,Math.max(0,Math.floor(v*5)))]))
  }
  if(freight){
   const byRoad=new Map()
   for(const v of m.cars)if(v.kind==='freight'){
    const l=v.leg.a.link;byRoad.set(l,1+(byRoad.get(l)||0))
   }
   for(const [l,quantity] of byRoad)for(let j=1;j<l.pts.length;j++){
    const a=l.pts[j-1],b=l.pts[j]
    mark((a.x+b.x)/2,a.y,(a.z+b.z)/2,l.half*1.6,Math.hypot(b.x-a.x,b.z-a.z),Math.atan2(b.x-a.x,b.z-a.z),quantity/5)
   }
  }else for(const a of m.addresses.values()){
   if(a.meta)continue
   const s=a.site
   a.stock=m.stock.get(a.id)||0
   const value=layerValue(a,layer)
   if(Number.isFinite(value))mark(s.x,s.y,s.z,s.w*8-1,s.d*8-1,Math.atan2(s.nx,s.nz),value)
  }
  tiles.count=n;tiles.instanceMatrix.needsUpdate=true
  if(n)tiles.instanceColor.needsUpdate=true
 }
}
