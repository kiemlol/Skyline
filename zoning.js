import * as T from 'three'
import {zones,stages} from './district.js'
import {modelFor} from './buildings.js'

const $=id=>document.getElementById(id)
const fmt=n=>n.toLocaleString('vi-VN')
const colors=zones.map(k=>new T.Color(k.color))
const neutral=new T.Color('#d0eee9'),selected=new T.Color('#ffffdc')
const tools={one:'Chạm từng ô sát đường',brush:'Kéo cọ qua các ô đất',rect:'Kéo từ góc này đến góc kia',fill:'Chạm vào một khu phố',info:'Chạm vào lô đất để xem chi tiết'}
// Small isometric silhouettes for the zoning palette.
function icon(k){
 let parts='<path fill="currentColor" opacity=".35" d="M1 34 26 22 51 34 26 47Z"/>'
 function tower(x,y,w,h){
  const d=w*.46
  parts+='<g transform="translate('+x+' '+y+')"><path fill="currentColor" d="M0 0 '+w+' '+(-d)+'v-'+h+'l-'+w+' '+(-d)+' -'+w+' '+d+'v'+h+'Z"/><path fill="#092633" opacity=".35" d="M0 0 '+w+' '+(-d)+'v-'+h+'l-'+w+' '+d+'Z"/><path fill="#fff" opacity=".55" d="M0 -'+h+'l'+w+' -'+d+' -'+w+' -'+d+' -'+w+' '+d+'Z"/>'
  for(let j=5;j<h;j+=5)parts+='<path stroke="#173844" stroke-width="1.8" d="M-2 -'+j+'l-'+(w-4)+' -'+(d-2)+'"/>'
  parts+='</g>'
 }
 if(k===1||k===4){
  tower(25,41,17,k===1?12:16)
  if(k===1)parts+='<path fill="#ed9c6f" d="M6 21 19 11 33 11 45 21 25 31Z"/><path fill="#ffdbac" d="M6 21 19 11 25 31Z"/>'
  else parts+='<path fill="#f3b967" d="M8 22 25 30 22 35 5 27Z"/>'
 }else if(k===6){tower(34,32,6,23);tower(18,35,12,10);tower(30,42,12,10)}
 else{tower(31,33,12,[0,0,18,28,0,24,0,28,18][k]);tower(16,38,10,k===3||k===7?20:13);if(k===8)tower(30,43,10,8)}
 return '<svg viewBox="0 0 52 48" aria-hidden="true">'+parts+'</svg>'
}
export function seedTown(city){
 const d=city.district
 // Distinct waterfront, market streets, gardens, business blocks and workshops.
 for(const p of d.lots){
  const x=p.x,z=p.z
  if(x>8500)p.zone=z>-700?6:(x<9150?7:3)
  // A small western supply yard gives the riverside shops a local source.
  else if(x<6102&&z>-627)p.zone=6
  else if(z<-1100)p.zone=1
  else if(Math.abs(z+775)<46)p.zone=x>6440?5:(x>6240?8:4)
  else if(x>6480)p.zone=7
  else if(x>6370)p.zone=z<-775?3:2
  else if(x>6200)p.zone=z<-920?1:(z<-775?2:4)
  else p.zone=1
  if((p.block+5)%19===0)p.zone=0
 }
 city.elapsed=2.7
 city.calendar=2+7.9/24
 city.showcase=true
 d.rebuild(city.elapsed)
 for(const s of d.sites){
  s.level=1+s.seed%3
  s.start=city.elapsed-(s.seed%23===0?8:35+s.seed%60)/120
 }
 d.step(city.elapsed,true)
 city.field.roadRevision=++city.rev
}

export function zoning({city,hit,target,state,notify,save,undo,roads,closeOthers,redraw}){
 let active=false,kind=1,mode='fill',erase=false,show=true,drag=null,inspect=null
 let ids=new Set(),dirty=true,last='',lastPlot=null
 function clear(){
  drag=null;ids.clear();dirty=true;inspect=null;last='';redraw()
 }
 function focus(){
  let nearest,dist=Infinity
  for(const p of city.lots)if(!p.row){
   const d=Math.hypot(p.x/1000-target.x,p.z/1000-target.z)
   if(d<dist){nearest=p;dist=d}
  }
  if(!nearest){notify('Chưa có ô đất phù hợp dọc đường');return}
  target.x=nearest.x/1000;target.z=nearest.z/1000
  target.dist=Math.min(.23,target.dist)
  target.pitch=Math.min(35,target.pitch)
 }
 function palette(){
  for(const b of $('zoneKinds').children)b.setAttribute('aria-pressed',+b.dataset.kind===kind&&!erase)
  for(const b of $('zoneTools').querySelectorAll('[data-ztool]'))b.setAttribute('aria-pressed',b.dataset.ztool===mode)
  $('eraseZone').setAttribute('aria-pressed',erase)
  $('showModels').setAttribute('aria-pressed',show)
  $('brushLine').hidden=mode!=='brush'
  $('need').hidden=erase||mode==='info'
  $('need').style.setProperty('--ink',zones[kind].color)
  $('zoneHint').textContent=(erase?'Xóa · ':'')+tools[mode]
  $('zoneSize').oninput()
 }
 $('zoneSize').oninput=()=>{$('zRadius').textContent=$('zoneSize').value+' m'}
 for(let k=1;k<zones.length;k++){
  const b=document.createElement('button'),z=zones[k]
  b.dataset.kind=k;b.title=z.name;b.setAttribute('aria-label',z.name)
  b.style.setProperty('--ink',z.color)
  b.innerHTML=icon(k)+'<span>'+z.short+'</span>'
  b.onclick=()=>{kind=k;erase=false;if(mode==='info')mode='fill';clear();palette()}
  $('zoneKinds').append(b)
 }
 for(const b of $('zoneTools').querySelectorAll('[data-ztool]'))b.onclick=()=>{
  mode=b.dataset.ztool;if(mode==='info')erase=false
  clear();palette()
 }
 $('eraseZone').onclick=()=>{erase=!erase;if(mode==='info')mode='one';clear();palette()}
 $('showModels').onclick=()=>{show=!show;clear();palette()}
 $('findLots').onclick=focus
 $('zoneBack').onclick=()=>{clear();undo(false)}
 $('zoneNext').onclick=()=>{clear();undo(true)}
 $('exitZone').onclick=()=>open(false)
 $('zone').onclick=()=>open(true)
 $('goRoad').onclick=()=>{open(false);roads()}
 $('goDemo').onclick=()=>{open(false);$('town').click()}
 function open(v){
  if(v){
   closeOthers()
   document.querySelector('#layers button').click()
   if(city.lots.length){
    const near=city.lots.some(p=>Math.hypot(p.x/1000-target.x,p.z/1000-target.z)<.095)
    if(!near)focus()
    target.dist=Math.min(target.dist,.26);target.pitch=Math.min(38,target.pitch)
   }
  }
  active=v;clear();palette()
  document.body.classList.toggle('building',v)
  document.body.classList.toggle('zoning',v)
  $('planning').hidden=!v
  $('zone').setAttribute('aria-expanded',v)
  $('zoneStats').hidden=!v||!city.lots.length
 }
 const point=e=>{const p=hit(e);return {x:p.x*1000,z:p.z*1000}}
 function extend(q){
  const d=city.district
  if(mode==='rect'){
   ids.clear()
   const start=drag.start
   const x=(start.x+q.x)/2,z=(start.z+q.z)/2
   const c=Math.cos(state.yaw||0),s=Math.sin(state.yaw||0)
   const w=Math.abs((start.x-x)*c-(start.z-z)*s)+2,h=Math.abs((start.x-x)*s+(start.z-z)*c)+2
   for(const p of city.lots){
    if(Math.abs((p.x-x)*c-(p.z-z)*s)<=w&&Math.abs((p.x-x)*s+(p.z-z)*c)<=h)ids.add(p.id)
   }
  }else if(mode==='brush'){
   const r=+$('zoneSize').value,a=drag.last
   const n=Math.min(240,Math.ceil(Math.hypot(q.x-a.x,q.z-a.z)/r)+1)
   for(let i=1;i<=n;i++)d.around(a.x+(q.x-a.x)*i/n,a.z+(q.z-a.z)*i/n,r,p=>{ids.add(p.id)})
  }else{
   const cell=d.closest(q.x,q.z,Math.max(5.8,Math.min(12,state.dist*25)))
   if(cell){
    if(mode==='fill'){
     for(const p of city.lots)if(p.block===cell.block)ids.add(p.id)
    }else ids.add(cell.id)
   }
  }
  drag.last=q;dirty=true
 }
 function down(e){
  if(!active)return
  clear()
  if(!e.isPrimary||e.button!==0||e.shiftKey)return
  const start=point(e)
  drag={pointer:e.pointerId,start,last:start,x:e.clientX,y:e.clientY}
  extend(start)
 }
 function move(e){
  if(!active||!drag||e.pointerId!==drag.pointer)return false
  if(mode==='rect'||mode==='brush'){extend(point(e));return true}
  if(Math.hypot(e.clientX-drag.x,e.clientY-drag.y)>5)clear()
  return false
 }
 function end(e){
  if(!drag||drag.pointer!==e.pointerId)return
  if(e.type!=='pointerup'){clear();return}
  if(mode==='rect'||mode==='brush')extend(point(e))
  if(!ids.size){
   notify('Chọn ô đất cạnh đường. Dùng nút định vị để tìm ô gần nhất.')
   clear();return
  }
  const cell=city.lots[ids.values().next().value]
  if(mode==='info'){
   inspect=cell;drag=null;ids.clear()
   for(const p of cell.site?.cells||[cell])ids.add(p.id)
   dirty=true;last='';return
  }
  const count=ids.size
  if(city.paint(ids,erase?0:kind)){
   const missing=!erase&&![...ids].some(i=>city.lots[i].site)
   const min=zones[kind].min
   notify(missing?'Cần lô '+min+' × '+min+' ô cùng màu sát đường':(erase?'Đã xóa':zones[kind].short)+' · '+fmt(count)+' ô')
   save()
  }
  clear()
 }
 function update(plots){
  const d=city.district
  if(active){
   const no=!city.lots.length
   $('noLots').hidden=!no;$('zoneBody').hidden=no;$('zoneStats').hidden=no
   $('goDemo').hidden=$('balance').textContent==='Bản thử'
   $('zoneBack').disabled=!city.history.length;$('zoneNext').disabled=!city.future.length
   if(inspect&&city.lots[inspect.id]!==inspect)clear()
   const s=inspect?.site
   const need=kind===5&&d.pressure?d.pressure[4]:d.demand[zones[kind].group]
   const key=[d.revision,city.rev,kind,mode,ids.size,inspect?.id,city.rate,need].join('/')
   if(key!==last){
    last=key
    const stats=$('zoneStats')
    const busy=d.active,waiting=d.sites.length-d.finished-busy
    $('inspectModel').hidden=!(inspect&&s)
    if(inspect&&s)$('inspectModel').dataset.name=modelFor(s).name
    stats.firstElementChild.textContent=inspect?(s?modelFor(s).name+' · '+modelFor(s).floors+' tầng':inspect.zone?zones[inspect.zone].short:'Đất trống'):fmt(d.count)+' ô đã tô'
    stats.lastElementChild.textContent=inspect?(s?8*s.w+' × '+8*s.d+' m · '+stages[s.stage]+' · Cấp '+s.level:inspect.zone?'Cần thêm ô sát đường':'8 × 8 m'):
     !city.rate?'Đã tạm dừng':drag?fmt(ids.size)+' ô được chọn':!d.count?zones[kind].name:fmt(busy)+' đang xây · '+fmt(d.finished)+' xong'+(waiting?' · '+fmt(waiting)+' chờ':'')
    $('need').querySelector('b').textContent=need+'%'
    $('need').style.setProperty('--demand',need+'%')
    if(!erase&&mode!=='info')$('zoneHint').textContent=tools[mode]+' · '+zones[kind].min+' × '+zones[kind].min+' ô'
   }
  }
  if(plots===lastPlot&&!dirty)return
  dirty=false;lastPlot=plots
  const attribute=plots.geometry.attributes.color
  for(const p of city.lots){
   const c=ids.has(p.id)?(erase?colors[0]:selected):p.zone?colors[p.zone]:neutral
   for(let j=p.id*4;j<p.id*4+4;j++)attribute.setXYZ(j,c.r,c.g,c.b)
  }
  attribute.needsUpdate=true
  plots.material.opacity=active?.55:.35
  plots.material.depthTest=!active
  plots.renderOrder=active?5:1
  redraw()
 }
 return {down,move,end,update,open,clear,get active(){return active},get hide(){return active&&!show}}
}
