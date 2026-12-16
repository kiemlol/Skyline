import * as T from 'three'
import {models,architectureMesh} from './buildings.js'
import {zones} from './district.js'
const $=id=>document.getElementById(id)
const clamp=T.MathUtils.clamp
export function gallery(renderer){
 const panel=$('architect'),touch=$('orbit'),filter=$('family')
 const scene=new T.Scene(),cam=new T.OrthographicCamera(-1,1,1,-1,.1,600)
 const sky=new T.HemisphereLight(0xf2f9ff,0xa9b0b1,1.91)
 const sun=new T.DirectionalLight(0xffe8ca,2.42)
 const fill=new T.DirectionalLight(0xe6f4ff,.76)
 fill.position.set(-.6,1,-2)
 sun.position.set(68,98,59)
 sun.castShadow=true
 const shadow=sun.shadow
 shadow.mapSize.setScalar(innerWidth<720?1024:2048)
 shadow.bias=-.00012
 shadow.radius=2.5
 const ground=new T.Mesh(new T.PlaneGeometry(700,700),new T.MeshLambertMaterial({color:0xc1d1ce}))
 ground.rotation.x=-Math.PI/2;ground.position.y=-.232
 ground.receiveShadow=true
 scene.add(sky,fill,sun,sun.target,ground)
 scene.background=new T.Color(0xd7e4df)
 let item,mesh,yaw,elevation,zoom,panX,panY,dirty,previous,shadows
 const fingers=new Map()
 const names=['','Nhà vườn & biệt thự','Nhà ống','Chung cư','Cửa hàng','Khách sạn','Nhà xưởng','Văn phòng','Nhà phố thương mại']
 for(let n=1;n<zones.length;n++){
  const opt=document.createElement('option')
  opt.value=n;opt.textContent=names[n];filter.append(opt)
 }
 const reset=()=>{
  yaw=.49;elevation=item.zone===5?.53:.395
  panX=panY=0;zoom=1;dirty=true
 }
 function pick(m){
  if(mesh)scene.remove(mesh)
  item=m;mesh=architectureMesh(item);scene.add(mesh)
  $('modelName').textContent=item.name
  $('spec').textContent=item.floors+' tầng · '+item.w.toLocaleString('vi-VN')+' × '+item.d+' m'
  $('sequence').textContent=(models.indexOf(m)+1)+' / '+models.length
  filter.value=item.zone
  const r=Math.max(m.w,m.d,m.height)*.94
  sun.target.position.y=m.height*.4
  sun.position.y=98+sun.target.position.y
  Object.assign(shadow.camera,{left:-r,right:r,top:r,bottom:-r,near:28,far:235})
  shadow.camera.updateProjectionMatrix()
  shadow.normalBias=r*.0016
  reset()
 }
 function open(model){
  previous=document.activeElement
  document.body.classList.add('viewing');panel.hidden=false
  shadows=renderer.shadowMap?.enabled
  if(renderer.shadowMap)renderer.shadowMap.enabled=true
  pick(model||item||models.find(m=>m.name==='Shophouse 03'))
  $('exitGallery').focus()
 }
 function close(){
  fingers.clear();panel.hidden=true;document.body.classList.remove('viewing')
  if(renderer.shadowMap)renderer.shadowMap.enabled=shadows
  previous?.focus()
 }
 function step(n){pick(models[(models.indexOf(item)+n+models.length)%models.length])}
 function magnify(r){zoom=clamp(zoom*r,.61,4.7);dirty=true}
 $('gallery').onclick=()=>open()
 $('inspectModel').onclick=()=>open(models.find(m=>m.name===$('inspectModel').dataset.name))
 $('exitGallery').onclick=close
 $('previousModel').onclick=()=>step(-1)
 $('nextModel').onclick=()=>step(1)
 filter.onchange=()=>pick(models.find(m=>m.zone===+filter.value))
 $('fitModel').onclick=reset
 $('closer').onclick=()=>magnify(1.21)
 $('farther').onclick=()=>magnify(1/1.21)
 touch.onwheel=e=>{e.preventDefault();magnify(Math.exp(clamp(-e.deltaY*.0016,-.5,.5)))}
 touch.oncontextmenu=e=>e.preventDefault()
 touch.ondblclick=reset
 touch.onpointerdown=e=>{touch.setPointerCapture(e.pointerId);fingers.set(e.pointerId,e)}
 touch.onpointerup=touch.onpointercancel=touch.onlostpointercapture=e=>fingers.delete(e.pointerId)
 touch.onpointermove=e=>{
  const old=fingers.get(e.pointerId)
  if(!old)return
  const dx=e.clientX-old.clientX,dy=e.clientY-old.clientY
  fingers.set(e.pointerId,e)
  const other=Array.from(fingers.values()).find(p=>p.pointerId!==e.pointerId)
  if(other||e.shiftKey||e.buttons===2){
   if(other){
    const span=p=>Math.max(5,Math.hypot(p.clientX-other.clientX,p.clientY-other.clientY))
    magnify(span(e)/span(old))
   }
   panX=clamp(panX+dx/(other?2:1),-innerWidth,innerWidth)
   panY=clamp(panY+dy/(other?2:1),-innerHeight,innerHeight)
  }else{
   yaw-=dx*.009;elevation=clamp(elevation+dy*.006,.075,1.54)
  }
  dirty=true
 }
 window.addEventListener('keydown',e=>{
  if(panel.hidden)return
  e.stopImmediatePropagation()
  if(e.key==='Escape')close()
  if(e.target===filter)return
  if(e.key==='ArrowLeft')step(-1)
  if(e.key==='ArrowRight')step(1)
  if(e.key==='+'||e.key==='=')magnify(1.21)
  if(e.key==='-')magnify(1/1.21)
  if(e.key.toLowerCase()==='r')reset()
 },true)
 window.addEventListener('resize',()=>{dirty=true})
 return function draw(){
  if(panel.hidden)return false
  if(dirty){
   const w=innerWidth,h=innerHeight
   const top=$('catalogTop').getBoundingClientRect().bottom+8
   const bottom=$('catalogBottom').getBoundingClientRect().top-7
   const focus=new T.Vector3(0,item.height*.5,0)
   cam.position.setFromSphericalCoords(185,Math.PI/2-elevation,yaw).add(focus)
   cam.lookAt(focus)
   const breadth=Math.abs(Math.cos(yaw))*item.w+Math.abs(Math.sin(yaw))*item.d
   const height=item.height*Math.cos(elevation)+Math.sin(elevation)*(Math.abs(Math.sin(yaw))*item.w+Math.abs(Math.cos(yaw))*item.d)
   const unit=Math.max(breadth/w,height/Math.max(96,bottom-top))*1.11/zoom
   const dx=-panX,dy=(bottom+top-h)*.5+panY
   Object.assign(cam,{left:(dx-w*.5)*unit,right:(dx+w*.5)*unit,top:(dy+h*.5)*unit,bottom:(dy-h*.5)*unit})
   cam.updateProjectionMatrix()
   renderer.render(scene,cam)
   dirty=false
  }
  return true
 }
}
