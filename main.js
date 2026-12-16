import {gallery} from './architecture.js'
import {construction} from './construction.js'
import {atmosphere} from './sky.js'
import {forest} from './ecology.js'
import {editing} from './editor.js'
import * as T from 'three'
import {terrain} from './terrain.js'
import {createIcons,Landmark,Zap,Droplets,Recycle,HeartPulse,Shield,GraduationCap,Route,Wallet,Pause,Magnet,LandPlot,MoveHorizontal,ArrowUpFromLine,Trash2,Shovel,Sun,Sunrise,Sunset,Grid2x2,Undo2,Redo2,Save,X,CircleArrowUp,CircleArrowDown,Waves,Eraser,Equal,Spline,Download,Upload,Mountain,MountainSnow,Layers,ChartNoAxesCombined,FingerprintPattern,ChevronDown,ChevronLeft,ChevronRight,MapPin,Settings,CircleHelp,Maximize,Plus,Minus,Scan,Crosshair,CarFront,Truck,Users,Activity,TrafficCone,Building2,Paintbrush,Square,SquareDashed,Eye,Info} from 'lucide'
import '@fontsource/be-vietnam-pro/400.css'
import '@fontsource/be-vietnam-pro/500.css'
import '@fontsource/be-vietnam-pro/600.css'
import '@fontsource/be-vietnam-pro/700.css'
createIcons({icons:{Landmark,Zap,Droplets,Recycle,HeartPulse,Shield,GraduationCap,Route,Wallet,Pause,Magnet,LandPlot,MoveHorizontal,ArrowUpFromLine,Trash2,Shovel,Sun,Sunrise,Sunset,Grid2x2,Undo2,Redo2,Save,X,CircleArrowUp,CircleArrowDown,Waves,Eraser,Equal,Spline,Download,Upload,Mountain,MountainSnow,Layers,ChartNoAxesCombined,Fingerprint:FingerprintPattern,ChevronDown,ChevronLeft,ChevronRight,MapPin,Settings,CircleHelp,Maximize,Plus,Minus,Scan,Crosshair,CarFront,Truck,Users,Activity,TrafficCone,Building2,Paintbrush,Square,SquareDashed,Eye,Info}})
const $=name=>document.getElementById(name)
const V=T.Vector3, clamp=T.MathUtils.clamp,rad=Math.PI/180
const canvas=$('view')
const home=()=>({x:6.35,z:-1.32,yaw:.09,pitch:46,dist:innerWidth<700?25:21.6})
let target=home(),state={...target},mode=0
const locations=[
 ['Toàn cảnh Đà Nẵng',16.065,108.2,20],
 ['Bán đảo Sơn Trà',16.112,108.279,9,'peak'],
 ['Vịnh Đà Nẵng',16.125,108.187,16,'water'],
 ['Sông Hàn',16.063,108.228,6,'water'],
 ['Đèo Hải Vân',16.2,108.132,10,'peak'],
 ['Ngũ Hành Sơn',16.004,108.264,3,'peak'],
 ['Bà Nà',15.996,107.993,9,'peak'],
 ['Sông Cu Đê',16.126,108.102,6,'water'],
 ['Bãi biển Mỹ Khê',16.057,108.248,1.15],
 ['Rừng Sơn Trà',16.112,108.279,.36],
 ['Biển Đông',16.059,108.315,18,'water']
]
const geo=(lat,lon)=>({x:(lon-108.155)*107,z:(16.065-lat)*110.67})
const pins=[]
function reset(){Object.assign(target,home())}
locations.forEach(([name,lat,lon,dist,type],i)=>{
 const {x,z}=geo(lat,lon)
 const b=document.createElement('button')
 b.textContent=name
 b.onclick=()=>{if(i)Object.assign(target,{x,z,dist,pitch:45,yaw:0});else reset();menu(false)}
 $('places').append(b)
 if(type){
  const tag=document.createElement('span')
  tag.className=type
  tag.textContent=name
  $('labels').append(tag)
  pins.push({tag,x,z,i})
 }
})
function menu(open){$('places').hidden=!open;$('location').setAttribute('aria-expanded',open)}
$('location').onclick=()=>menu($('places').hidden)
document.addEventListener('pointerdown',e=>{if(!e.target.closest('#location,#places'))menu(false)})
$('options').onclick=()=>$('settings').showModal()
$('help').onclick=()=>$('guide').showModal()
document.querySelectorAll('dialog').forEach(d=>{
 d.querySelector('.done').onclick=()=>d.close()
 d.onclick=e=>{if(e.target===d&& !d.matches(':hover'))d.close()}
})
$('full').onclick=async()=>{
 if(document.fullscreenElement)await document.exitFullscreen()
 else if(document.fullscreenEnabled)await document.documentElement.requestFullscreen()
}
if(!document.fullscreenEnabled)$('full').hidden=true
function labels(show){$('labels').hidden=!show;$('names').setAttribute('aria-pressed',show)}
labels(true)
$('names').onclick=()=>labels($('labels').hidden)
$('inset').onchange=()=>$('overview').hidden=!$('inset').checked
$('north').onclick=()=>target.yaw=0
$('reset').onclick=reset
$('tilt').oninput=e=>target.pitch=+e.target.value
$('flat').onclick=()=>target.pitch=target.pitch?0:45
const layers=[...document.querySelectorAll('#layers button')]
layers.forEach((b,i)=>b.onclick=()=>{
 mode=i
 layers.forEach((el,j)=>el.classList.toggle('on',i===j))
 $('legend').hidden=i===0
 const [bar,text]=$('legend').children
 bar.hidden=i===3
 bar.style.background=i===1?'linear-gradient(90deg,#3b9e73,#e8de75,#b85c38,#faf5e3)':'linear-gradient(90deg,#52ba85,#fad154,#cf3b2e)'
 text.innerHTML=(i===1?['0 m','350 m','950 m','1.500 m']:['0°','15°','30°','45°+']).map(v=>'<bdi>'+v+'</bdi>').join('')
})
let editor,roads
function zoom(f,point){
 const before=target.dist
 target.dist=clamp(before*f,roads?.flow?.active?.024:.055,34)
 if(point&&target.dist<before){
  const ratio=1-target.dist/before
  target.x+=(point.x-state.x)*ratio
  target.z+=(point.z-state.z)*ratio
 }
}
$('plus').onclick=()=>zoom(.72)
$('minus').onclick=()=>zoom(1/.72)
function move(dx,dy){
 const c=Math.cos(target.yaw),s=Math.sin(target.yaw)
 const k=target.dist*.79/innerHeight
 dy/=Math.cos(target.pitch*rad)
 target.x-=(dx*c+dy*s)*k
 target.z-=(dy*c-dx*s)*k
}
function rotate(dx,dy){
 target.yaw=(target.yaw-dx*.0055)%(2*Math.PI)
 target.pitch=clamp(target.pitch+dy*.21,0,80)
}
const fingers=new Map(),keys=new Set()
let cursor=null,hit,pairY
canvas.oncontextmenu=e=>e.preventDefault()
canvas.onwheel=e=>{e.preventDefault();zoom(Math.exp(clamp(e.deltaY*(e.deltaMode?.04:.0016),-.5,.5)),hit?.(e))}
canvas.onpointerdown=e=>{
 canvas.setPointerCapture(e.pointerId);cursor=e
 roads?.down(e);editor?.down(e);fingers.set(e.pointerId,e)
 if(fingers.size===2)pairY=new Map([...fingers].map(([id,p])=>[id,p.clientY]))
}
canvas.onlostpointercapture=canvas.onpointercancel=canvas.onpointerup=e=>{roads?.end(e);editor?.end(e);fingers.delete(e.pointerId);if(e.pointerType!=='mouse')cursor=null}
canvas.onpointerleave=()=>{cursor=null;roads?.leave()}
canvas.onpointermove=e=>{
 cursor=e
 if(roads?.move(e))return
 if(editor?.move(e))return
 const old=fingers.get(e.pointerId)
 if(!old)return
 fingers.set(e.pointerId,e)
 const dx=e.clientX-old.clientX,dy=e.clientY-old.clientY
 if(fingers.size===2){
  const other=[...fingers.values()].find(o=>o!==e)
  const delta=p=>new T.Vector2(p.clientX-other.clientX,p.clientY-other.clientY)
  const a=delta(old),b=delta(e)
  zoom((a.length()+1)/(b.length()+1))
  // A pinch sends two separate pointer moves. Only shared vertical
  // motion is a tilt, and a zoom in plan view must stay in plan view.
  const y1=e.clientY-pairY.get(e.pointerId),y2=other.clientY-pairY.get(other.pointerId)
  let tilt=0
  if(y1*y2>0&&target.pitch>0){
   tilt=Math.sign(y1)*Math.min(Math.abs(y1),Math.abs(y2))
   pairY.set(e.pointerId,e.clientY);pairY.set(other.pointerId,other.clientY)
  }else if(y1*y2<0){
   pairY.set(e.pointerId,e.clientY);pairY.set(other.pointerId,other.clientY)
  }
  rotate(Math.atan2(a.cross(b),a.dot(b))/.0055,tilt*1.3)
 }else if(e.buttons>1||e.shiftKey)rotate(dx,dy)
 else move(dx,dy)
}
onkeydown=e=>{
 if(e.key==='Escape')menu(false)
 if(document.querySelector('dialog[open]'))return
 const k=e.key.toLowerCase()
 keys.add(k)
 if(k==='r'&&!e.ctrlKey&&!e.metaKey)reset()
 if(k==='+'||k==='=')zoom(.8)
 if(k==='-')zoom(1.25)
}
onkeyup=e=>keys.delete(e.key.toLowerCase())
onblur=()=>{keys.clear();fingers.clear()}
const mini=$('mini'),ctx=mini.getContext('2d')
mini.onclick=e=>{
 const rect=mini.getBoundingClientRect()
 target.x=(e.clientX-rect.left)/rect.width*65.536-32.768
 target.z=(e.clientY-rect.top)/rect.height*65.536-32.768
 target.dist=Math.min(12,target.dist)
}
async function start(){
 const renderer=new T.WebGLRenderer({canvas,antialias:true,alpha:false})
 renderer.setClearColor(0xb0cfde)
 const gl=renderer.getContext()
 const info=gl.getExtension('WEBGL_debug_renderer_info')
 const slow=info&&/swiftshader|llvmpipe/i.test(gl.getParameter(info.UNMASKED_RENDERER_WEBGL))
 const scene=new T.Scene(),cam=new T.PerspectiveCamera(43,1,.001,150)
 const {mesh,uniforms:u,field,image,update}=await terrain(slow)
 const vegetation=forest(scene,field,slow,u)
 const height=(x,z)=>Math.max(u.bed.value?-1:0,field.sample(x,z))
 scene.add(mesh,atmosphere(u))
 const thumb=document.createElement('canvas')
 thumb.width=420;thumb.height=420
 thumb.getContext('2d').drawImage(image,0,0,420,420)
 function resize(){
  cam.aspect=innerWidth/innerHeight
  cam.updateProjectionMatrix()
  const quality=+$('quality').value
  renderer.setPixelRatio(Math.min(slow?1:[.86,1.18,1.65][quality],devicePixelRatio))
  renderer.setSize(innerWidth,innerHeight)
 }
 try{const q=localStorage.getItem('danang-quality')
  if(['0','1','2'].includes(q))$('quality').value=q
 }catch{}
 $('quality').onchange=()=>{
  try{localStorage.setItem('danang-quality',$('quality').value)}catch{}
  resize();frame.lastRender=null
 }
 resize()
 window.addEventListener('resize',resize)
 function point(x,z){return new V(x,height(x,z)*u.amp.value,z)}
 function trace(x,y,exact=false){
  const dir=new V(x,y,.5).unproject(cam).sub(cam.position).normalize()
  const at=t=>cam.position.clone().addScaledVector(dir,t)
  const end=dir.y>=0?80:Math.min(80,(cam.position.y+.1*u.amp.value*u.bed.value)/-dir.y)
  if(!exact)return at(end)
  let lo=0,hi=end
  const steps=180
  for(let j=1;j<=steps;j++){
   const t=end*(j/steps)**2,p=at(t)
   if(p.y<=height(p.x,p.z)*u.amp.value){hi=t;break}
   lo=t
  }
  for(let j=0;j<11;j++){
   const m=(lo+hi)/2,p=at(m)
   if(p.y>height(p.x,p.z)*u.amp.value)lo=m
   else hi=m
  }
  return at(hi)
 }
 hit=e=>trace(e.clientX/innerWidth*2-1,1-e.clientY/innerHeight*2,true)
 const miniBase=document.createElement('canvas')
 miniBase.width=miniBase.height=420
 miniBase.getContext('2d').drawImage(thumb,0,0)
 function refreshMap(){
  const c=thumb.getContext('2d')
  c.drawImage(miniBase,0,0)
  for(const i of field.delta){
   c.fillStyle=field.h[i]<0?'#148ea9':'#7ea950'
   c.fillRect((i%2049)*420/2048,Math.floor(i/2049)*420/2048,1,1)
  }
 }
 roads=await construction({scene,cam,u,field,hit,state,target,refreshMap,terrainEditor:()=>editor})
 editor=editing(field,u,hit,d=>{target.dist=Math.min(target.dist,d)},refreshMap,roads)
 function hud(){
  const {yaw,pitch,dist,x,z}=state
  $('north').firstElementChild.style.transform='rotate('+yaw+'rad)'
  $('flat').textContent=target.pitch?'2D':'3D'
  $('ratio').value=(+$('relief').value).toFixed(1)+'×'
  $('tilt').value=target.pitch
  $('angle').value=Math.round(target.pitch)+'°'
  const loc=cursor?trace(cursor.clientX/innerWidth*2-1,1-cursor.clientY/innerHeight*2,true):{x,z}
  const outside=Math.max(Math.abs(loc.z),Math.abs(loc.x))>32.768
  $('coords').textContent=outside?'Ngoài bản đồ':(16.065-loc.z/110.67).toFixed(4)+'° N  '+(108.155+loc.x/107).toFixed(4)+'° E'
  $('meters').textContent=outside?'—':Math.round(height(loc.x,loc.z)*1000)+' m'
  const k=dist*.788/innerHeight
  const km=[.002,.005,.01,.02,.05,.1,.2,.5,1,2,5,10].filter(n=>n/k<145).pop()||.002
  $('scale').textContent=km>=1?km+' km':km*1000+' m'
  $('scale').style.width=km/k+'px'
  if(mode===3)$('legend').lastElementChild.textContent='Khoảng cao đều '+u.interval.value+' m'
  const used=[]
  for(const {tag,x,z,i} of pins){
   const pos=point(x,z).project(cam),left=(pos.x+1)*innerWidth/2,top=(1-pos.y)*innerHeight/2
   tag.hidden=roads.active||dist<1.5||pos.z>1||pos.z<0||left<65||left>innerWidth-70||top<95||top>innerHeight-92||(i===7&&dist>14)||used.some(([a,b])=>Math.abs(left-a)<146&&Math.abs(top-b)<36)
   if(!tag.hidden){
    used.push([left,top])
    tag.style.left=left+'px';tag.style.top=top+'px'
   }
  }
  ctx.drawImage(thumb,0,0)
  roads.mini(ctx)
  ctx.fillStyle='#001e344d'
  ctx.strokeStyle='white';ctx.lineWidth=3
  ctx.beginPath()
  for(const [sx,sy] of [[-1,1],[1,1],[1,-1],[-1,-1]]){
   const p=trace(sx,sy)
   ctx.lineTo(210+p.x*420/65.536,210+p.z*420/65.536)
  }
  ctx.closePath();ctx.stroke();ctx.rect(0,0,420,420);ctx.fill('evenodd')
 }
 const drawCatalog=gallery(renderer)
 let last=0
 function frame(time){
  requestAnimationFrame(frame)
  if(drawCatalog()){last=time;frame.lastRender=null;return}
  if(time-last<16)return
  const idle=!fingers.size&&!keys.size&&Object.keys(target).every(k=>Math.abs(target[k]-state[k])<.00001)
  if(idle&&time-last<(slow?95:32))return
  const dt=Math.min(.15,(time-last)/1000)
  last=time
  const held=(a,b)=>Number(keys.has(a)||keys.has(b))
  move((held('a','arrowleft')-held('d','arrowright'))*innerHeight*dt*.6,(held('w','arrowup')-held('s','arrowdown'))*innerHeight*dt*.6)
  for(const key of ['x','z'])target[key]=clamp(target[key],-27,27)
  for(const key in target){
   let delta=target[key]-state[key]
   if(key==='yaw')delta=Math.atan2(Math.sin(delta),Math.cos(delta))
   state[key]=Math.abs(delta)<.00001?target[key]:state[key]+delta*(1-Math.exp(-dt*13))
  }
  const {x,z,dist,pitch,yaw}=state
  u.center.value.set(x,z);u.range.value=dist
  u.amp.value=+$('relief').value*Math.min(1,pitch/5)
  u.mode.value=mode
  u.interval.value=dist>12?50:dist>5?20:10
  if($('waves').checked)u.clock.value+=dt
  const editState=editor.update(dist,cursor,state)
  const focus=point(x,z)
  cam.position.setFromSphericalCoords(dist,Math.max(.00001,pitch*rad),yaw).add(focus)
  cam.position.y=Math.max(cam.position.y,point(cam.position.x,cam.position.z).y+Math.min(.12,dist*.09))
  cam.lookAt(focus)
  cam.near=Math.max(.0003,dist*.025)
  cam.updateProjectionMatrix()
  cam.updateMatrixWorld()
  const roadRev=roads.update(dt)
  const brush=u.brush.value
  const stamp=[roadRev,field.revision,u.mist.value,u.light.value,brush.x*brush.z,brush.y*brush.z,brush.z,u.bed.value,u.gridSize.value,+$('trees').checked,+editState.painting,x,z,yaw,pitch,dist,mode,u.amp.value,u.clock.value,innerWidth,innerHeight].map(n=>n.toFixed(5)).join(',')
  if(stamp!==frame.lastRender){
   update(cam)
   renderer.setClearColor(u.light.value?0xffb887:0xbad9e6)
   vegetation(cam,dist,u.amp.value,u.light.value,$('trees').checked&&mode===0&&dist<[.48,1.45,2.8][+$("quality").value]&&pitch>5&&!editState.painting&&!editState.showBed,focus,renderer)
   renderer.render(scene,cam)
   frame.lastRender=stamp
  }
  hud()
  $('loading').hidden=true
 }
 requestAnimationFrame(frame)
}
start().catch(err=>{console.error(err);$('loading').textContent='Không tải được địa hình. Hãy kiểm tra WebGL 2 và tải lại trang.'})
