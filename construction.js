import {junctionKits} from './interchange.js'
import {newServices,seedServices} from './civic-data.js'
import {civicPanel} from './civic-panel.js'
import {transport} from './transport.js'
import {District} from './district.js'
import {zoning,seedTown} from './zoning.js'
import {cityModels} from './buildings.js'
import {Vector3} from 'three'
import {types,closestNode,snap,distance,graph} from './roads.js'
import {alignRoads} from './bends.js'
import {layout} from './parcels.js'
import {City,initial,storage} from './city.js'
import scenario from './Song-Han.json' with {type:'json'}
import {roadbed,renderNetwork,preview,dispose} from './road-render.js'
const $=id=>document.getElementById(id)
const fmt=n=>n.toLocaleString('vi-VN',{maximumFractionDigits:2})
const money=n=>n>=1000?fmt(n/1000)+' tỷ ₫':fmt(n)+' tr ₫'
const metres=n=>n>=1000?fmt(n/1000)+' km':Math.round(n)+' m'
const rates=[0,1,2,4]
const modes={
 interchange:['Chọn đầu trục cao tốc','Chọn cuối trục cao tốc'],
 cubic:['Chọn điểm đầu','Chọn tay nắm thứ nhất','Chọn tay nắm thứ hai','Chọn điểm cuối'],
 stroke:['Kéo để vẽ tuyến đường','Thả để xem trước'],
 parallel:['Chọn điểm đầu cặp đường','Chọn điểm cuối'],
 split:['Chọn điểm chia trên đường'],merge:['Chọn nút giữa hai đoạn cùng loại'],
 move:['Chạm hoặc kéo một nút','Chọn vị trí mới'],junction:['Chạm nút giao để áp dụng ngay'],
 straight:['Chọn điểm đầu','Chọn điểm cuối'],curve:['Chọn điểm đầu','Chọn điểm điều khiển','Chọn điểm cuối'],blocks:['Chọn góc đầu tiên','Chọn cạnh đầu tiên','Chọn chiều sâu khu phố'],upgrade:['Chọn mặt cắt mới rồi bấm lên đường'],delete:['Chọn đoạn cần phá dỡ']}
const sections=kind=>{
 const paths=kind.section.map(([l,r,h,color,dash])=>{
  const x=50+(l+r)*42/kind.width,w=(r-l)*84/kind.width
  return '<path d="M'+x+' -2v44" stroke="'+color+'" stroke-width="'+Math.max(1,w)+'" '+(dash?'stroke-dasharray="5 5"':'')+'/>'
 }).join('')
 return '<svg class="crossSection" viewBox="0 0 100 36" aria-hidden="true"><g transform="translate(0 0) skewX(-20) translate(6 0)">'+paths+'</g></svg>'
}
export async function construction({scene,cam,u,field,hit,state,target,refreshMap,terrainEditor}){
 const city=new City(field),db=await storage(),bed=roadbed(u)
 city.enableServices=true;city.services=newServices()
 let works
 const dialog=$('city')
 let slots={active:0,items:[null,null]},canWrite=true
 let warn='',demo=false,previous=null
 try{
  const saved=await db.read()
  if(saved){
   city.load(saved.items[saved.active])
   slots=saved
  }else{
   const old=localStorage.getItem('danang-land-v2')
   if(old)city.load(initial(false,JSON.parse(old)))
  }
 }catch{warn='Không mở được bản lưu cũ. Tự lưu tạm dừng để bảo vệ dữ liệu.';canWrite=false}
 let lastSave=performance.now(),serial=0
 let enabled=false,tool='straight',kind=1,align=true,parcel=true
 let picked=[],pending=null,ghost=null,draft=null,network,viewNet=null
 const models=cityModels(scene,field)
 let flow
 let dirtyView=0,lastPointer=null,needPreview=false,press=null
 // A committed pick is not a hover preview. Touch browsers emit pointerleave on release.
 const pins=Array.from({length:4},(_,i)=>{
  const el=document.createElement('span')
  el.className='road-pin'
  el.hidden=true
  el.textContent=i+1
  el.setAttribute('aria-label','Điểm '+(i+1))
  document.getElementById("view").insertAdjacentElement("afterend",el)
  return el
 })
 const screen=new Vector3()
 function placePins(){
  pins.forEach((el,i)=>{
   const p=picked[i]
   if(!p||!cam||tool==='upgrade'||tool==='delete'){el.hidden=true;return}
   const x=p.x/1000,z=p.z/1000
   const h=Math.max(u.bed.value?-1:0,field.sample(x,z))+(p.h||0)/1000
   screen.set(x,h*u.amp.value,z).project(cam)
   el.hidden=Math.abs(screen.x)>1||Math.abs(screen.y)>1||Math.abs(screen.z)>1
   if(el.hidden)return
   el.classList.toggle('joined',!!p.joining)
   el.style.left=(1+screen.x)*innerWidth/2+'px'
   el.style.top=(1-screen.y)*innerHeight/2+'px'
  })
 }
 const notify=text=>terrainEditor()?.notify(text)
 function snapshot(){
  if(flow&&flow.sim.epoch===city.epoch){flow.sim.sync();city.mobility=flow.sim.save()}
  return {...city.serialize(),view:{...target}}
 }
 function restoreView(data){
  const v=data?.view
  if(v&&['x','z','yaw','dist','pitch'].every(k=>Number.isFinite(v[k]))&&Math.abs(v.x)<=27&&Math.abs(v.z)<=27&&v.dist>=.024&&v.dist<=34&&v.pitch>=0&&v.pitch<=80){
   Object.assign(target,{x:v.x,z:v.z,dist:v.dist,pitch:v.pitch,yaw:v.yaw%(2*Math.PI)})
  }else if(city.roads.length){
   const p=city.roads[0].path[0]
   Object.assign(target,{x:p.x/1000,z:p.z/1000,dist:1.6})
  }else Object.assign(target,{x:6.35,z:-1.32,dist:21.6,pitch:46,yaw:.09})
 }
 async function save(){
  if(demo){lastSave=performance.now();return false}
  if(!canWrite){notify('Hãy xuất tệp JSON để giữ thay đổi hiện tại.');return false}
  lastSave=performance.now()
  slots.items[slots.active]=snapshot()
  const id=++serial
  try{
   await db.write(slots)
   if(id===serial)$('storageHint').textContent='Đã lưu trên trình duyệt này'
   return true
  }catch{
   $('storageHint').textContent='Không thể tự lưu. Hãy tải tệp JSON.'
   notify($('storageHint').textContent)
   return false
  }
 }
 function download(){
  const a=document.createElement('a')
  a.download=city.managed?'da-nang-quan-ly.json':'da-nang-tu-do.json'
  a.href=URL.createObjectURL(new Blob([JSON.stringify(snapshot())],{type:'application/json'}))
  a.click();setTimeout(()=>URL.revokeObjectURL(a.href),2000)
 }
 function sync(){
  $('backRoad').disabled=!city.history.length
  $('forwardRoad').disabled=!city.future.length
  Array.from($('rate').children).forEach((b,i)=>b.classList.toggle('active',city.rate===rates[i]))
  Array.from($('systems').children).forEach((b,i)=>b.classList.toggle('active',i===slots.active))
  $('balance').textContent=demo?'Bản thử':city.managed?money(city.cash):'Tự do'
  $('day').textContent='Ngày '+(1+Math.floor(city.calendar))
 }
 function details(){
  flow?.sim.sync()
  sync()
  $('systems').hidden=demo
  $('openAll').hidden=$('saveAll').hidden=$('clearCity').hidden=demo
  $('demo').textContent=demo?'Trở lại thành phố của tôi':'Thử khu phố sông Hàn'
  $('storageHint').textContent=demo?'Bản thử không tự lưu. Có thể tải tệp JSON để giữ thay đổi.':'Tự lưu trên thiết bị này'
  $('modeNote').textContent=demo?'Bản thử độc lập với hai khu phố nối bằng cầu qua sông Hàn.':city.managed?'Vốn đầu kỳ 50 tỷ ₫. Xây đường và bảo trì làm giảm ngân sách. Điều chỉnh thuế, chi dịch vụ và vay vốn trong Hạ tầng.':'Không giới hạn ngân sách. Chi phí hiển thị để tham khảo. Hai chế độ có bản lưu riêng.'
  const district=city.district
  const rows=[['Tổng chiều dài',metres(city.length)],['Đoạn đường',city.roads.length],['Nút giao',Array.from(city.network.nodes.values()).filter(n=>n.links.length>=3).length],['Ô có thể quy hoạch',fmt(city.lots.length)],['Đã quy hoạch',fmt(district.count*64)+' m²'],['Đang thi công',fmt(district.active)],['Đã hoàn thành',fmt(district.finished)],['Bảo trì ước tính',money(city.upkeep)+'/ngày']]
  rows.unshift(['Công trình dịch vụ',city.services.buildings.length],['Dư nợ',money(city.services.debt)])
  if(flow)rows.unshift(['Dân số',fmt(flow.sim.pop)],['Có việc làm',fmt(flow.sim.employed)],['Hàng đã giao',fmt(flow.sim.totals.delivered)+' kiện'])
  $('totals').innerHTML=rows.map(([a,b])=>'<div><span>'+a+'</span><b>'+b+'</b></div>').join('')
 }
 function switchCity(data){
  try{
   city.load(data)
   slots.active=+data.managed
   canWrite=true
   works?.open(false);if(zone.active)zone.open(false)
   clear();terrainEditor()?.sync();details()
   restoreView(data);save()
  }catch{notify('Dữ liệu thành phố không hợp lệ');$('storageHint').textContent='Tệp không hợp lệ. Thành phố hiện tại vẫn được giữ.'}
 }
 if(slots.items[slots.active])restoreView(slots.items[slots.active])
 $('town').onclick=()=>{
  $('demo').click()
  if(demo)Object.assign(target,{x:6.378,z:-.8,dist:.30,pitch:53,yaw:.52})
 }
 $('demo').onclick=()=>{
  if(zone.active)zone.open(false)
  if(demo){
   city.load(previous);restoreView(previous);demo=false
  }else{
   previous=snapshot();city.load(scenario);seedTown(city);seedServices(city);restoreView(scenario);demo=true
  }
  $('town').querySelector('span').textContent=demo?'Trở về':'Khu mẫu'
  clear();terrainEditor()?.close();terrainEditor()?.sync();setActive(false)
  details();dialog.close()
  notify(demo?'Bản thử · Mở ngân sách để trở về':'Đã trở lại thành phố của bạn')
 }
 $('citySave').onclick=$('funds').onclick=()=>{details();dialog.showModal()}
 Array.from($('systems').children).forEach((b,i)=>b.onclick=async()=>{
  if(i===slots.active)return
  if(!await save())return
  switchCity(slots.items[i]||initial(!!i))
 })
 $('clearCity').onclick=()=>{
  if(confirm('Xóa đường và thay đổi địa hình của chế độ hiện tại để bắt đầu lại?'))switchCity(initial(city.managed))
 }
 $('saveAll').onclick=save
 $('shareAll').onclick=download
 const open=()=>demo?notify('Trở về thành phố của bạn để mở tệp'):$('cityFile').click()
 $('openAll').onclick=open
 $('cityFile').onchange=async e=>{
  const file=e.target.files[0];e.target.value=''
  if(!file)return
  try{
   let data=JSON.parse(await file.text())
   if(data.version===2)data=initial(city.managed,data)
   if(!confirm('Thay bản lưu chế độ '+(data.managed?'Quản lý':'Tự do')+' bằng nội dung tệp này?'))return
   if(!canWrite||await save())switchCity(data)
  }catch{notify('Không đọc được tệp JSON');$('storageHint').textContent='Không đọc được tệp JSON'}
 }
 Array.from($('rate').children).forEach((b,i)=>b.onclick=()=>{
  city.rate=rates[i];sync();save()
 })
 document.addEventListener('visibilitychange',()=>{if(document.hidden)save()})
 window.addEventListener('pagehide',save)
 function quoteText(q,points){
  if(q.error)return q.error
  const a=points[0],b=points.at(-1)
  const angle=b?' · '+Math.round((Math.atan2(a.z-b.z,b.x-a.x)*180/Math.PI+360)%360)+'°':''
  return metres(q.len)+angle+(Number.isFinite(q.curveRadius)?' · R '+metres(q.curveRadius):'')+(q.tunnel?' · Hầm '+metres(q.tunnel):'')+(q.fill?' · Đắp '+metres(q.fill):'')+' · Dốc '+fmt(q.slope)+'%'+(q.bridge?' · Cầu '+metres(q.bridge):'')+' · '+money(q.cost)
 }
 function clearGhost(){
  dispose(ghost);ghost=null;dirtyView++
  if(draft){dispose(draft.root);draft=null}
  $('measure').hidden=true
 }
 let drag=null,style
 const groups=[[0,1,2,3,5],[18,19,20,21,22,23],[6,7,8],[9,10,4,11,12,13],[14,15,16,17]]
 const controls={walk:$('walk'),median:$('median'),lights:$('lights'),trees:$('treesRoad'),parking:$('parking')}
 const grade=$('gradeMode'),height=$('heightRoad'),gap=$('gapRoad')
 function resetOptions(){
  style=undefined
  const k=types[kind],walk=!k.fast&&!k.active
  const defaults={walk,median:k.width>=32&&!k.one,lights:kind!==0,trees:kind>=2&&!k.fast,parking:walk&&!k.bus&&kind!==0}
  for(const [n,b] of Object.entries(controls)){
   b.checked=defaults[n]
   b.disabled=n==='trees'&&k.fast||n==='walk'&&!walk||n==='median'&&(k.one||k.lanes<4)||n==='parking'&&(!walk||k.bus||kind===0)
  }
  gap.min=Math.ceil(k.width+1);gap.value=Math.ceil(k.width+12)
  $('gapLabel').value=gap.value+' m'
 }
 function choose(i){kind=i;resetOptions();activate()}
 $('kit').innerHTML=Object.entries(junctionKits).map(([key,k])=>'<option value="'+key+'">'+k.name+' · '+k.min+' m+</option>').join('')
 $('kit').onchange=$('ramp').onchange=clear
 $('kitOpen').onclick=()=>{
  tool=tool==='interchange'?'straight':'interchange'
  $('roadSet').selectedIndex=3
  $('roadConfig').hidden=true;$('roadOptions').setAttribute('aria-expanded','false')
  choose(types[kind].highway?kind:10)
 }
 $('roadSet').onchange=e=>{if(tool==='interchange')tool='straight';choose(groups[e.target.selectedIndex][0]);$('kinds').scrollLeft=0}
 $('roadOptions').onclick=e=>{
  const box=$('roadConfig')
  box.hidden=!box.hidden;e.currentTarget.setAttribute('aria-expanded',!box.hidden)
 }
 for(const [n,b] of Object.entries(controls))b.onchange=()=>{
  style={...style,[n]:b.checked}
  if(n==='walk'){
   if(!b.checked){controls.parking.checked=false;style.parking=false}
   controls.parking.disabled=!b.checked||types[kind].bus||!kind
  }
  clear()
 }
 $('defaultStreet').onclick=()=>{resetOptions();clear()}
 $('edgeSnap').onchange=$('flipRoad').onchange=clear
 $('xray').onchange=()=>dirtyView++
 gap.oninput=()=>{$('gapLabel').value=gap.value+' m';clear()}
 function elevation(){
  $('elevation').value=(+height.value>0?'+':'')+height.value+' m'
  if(grade.value==='manual'&&picked.length&&!pending){clearGhost();return}
  clear()
 }
 height.oninput=elevation
 grade.onchange=()=>{
  const g=grade.value
  height.min=g==='manual'||g==='tunnel'?-30:1
  height.max=g==='tunnel'?-1:30
  height.value=g==='manual'?0:g==='tunnel'?-10:g==='fill'?3:10
  $('heightRow').hidden=g==='flat'
  clear();elevation()
 }
 resetOptions()
 function clear(){
  drag=null;press=null
  clearGhost()
  picked=[];pending=null;lastPointer=null;needPreview=false
  placePins()
  $('confirmRoad').disabled=true
  $('confirmRoad').textContent=({move:'Dời',split:'Chia',merge:'Gộp'})[tool]??(tool==='delete'?'Phá':tool==='upgrade'?'Đổi':'Xây')
  $('confirmRoad').classList.toggle('danger',tool==='delete')
  $('discard').hidden=true
  $('roadHelp').textContent=tool==='interchange'?'Chọn hai đầu trục chính · Tối thiểu '+junctionKits[$('kit').value].min+' m':modes[tool][0]+(['junction','split','merge','move'].includes(tool)?'':' · '+(tool==='delete'?'Chỉ xóa giữa hai nút':fmt(types[kind].cost)+' tr ₫/m'))
  sync()
 }
 function activate(){
  const kit=tool==='interchange'
  $('kitRow').hidden=!kit
  $('kitOpen').setAttribute('aria-pressed',kit)
  $('roadOptions').hidden=kit
  if((tool==='blocks'||kit)&&grade.value!=='flat'){grade.value='flat';grade.onchange()}
  grade.disabled=tool==='blocks'||kit
  $('parallelRow').hidden=tool!=='parallel'
  $('junctionRow').hidden=tool!=='junction'
  $('kinds').hidden=tool==='junction'
  $('confirmRoad').hidden=tool==='junction'
  Array.from($('kinds').children).forEach((b,i)=>{
   b.classList.toggle('active',i===kind)
   const order=groups[$('roadSet').selectedIndex].indexOf(i)
   b.hidden=order<0||kit&&!types[i].highway;b.style.order=order
   b.disabled=tool==='delete'
  })
  for(const b of $('modes').children)b.classList.toggle('active',tool===b.dataset.tool)
  clear()
 }
 for(const [i,k] of types.entries()){
  const b=document.createElement('button')
  b.title=k.name+' · '+k.speed+' km/h · Dốc tối đa '+k.grade+'% · '+k.cost+' triệu ₫/m'
  b.innerHTML=sections(k)+k.name+'<small>'+k.width+' m · '+k.lanes+' làn</small>'
  b.onclick=()=>choose(i)
  $('kinds').append(b)
 }
 for(const b of $('modes').children)b.onclick=()=>{tool=b.dataset.tool;activate()}
 function setActive(v){
  if(v&&works?.active)works.open(false)
  if(v&&flow?.active)flow.open(false)
  if(v&&zone.active)zone.open(false)
  enabled=v;press=null
  if(v){
   terrainEditor()?.close()
   target.dist=Math.min(1.85,target.dist)
   target.pitch=Math.min(target.pitch,43)
   document.querySelector('#layers button').click()
  }
  document.body.classList.toggle('building',enabled)
  $('roads').hidden=!enabled
  $('build').setAttribute('aria-expanded',enabled)
  activate()
 }
 const zone=zoning({city,hit,target,state,notify,save,undo,
  roads:()=>setActive(true),closeOthers:()=>{works?.open(false);flow?.open(false);setActive(false);terrainEditor()?.close()},
  redraw:()=>dirtyView++})
 flow=transport({city,scene,cam,state,target,hit,notify,save,undo,
  closeOthers(){works?.open(false);if(zone.active)zone.open(false);setActive(false);terrainEditor()?.close()},
  demo(){if(!demo)$('town').click()}})
 works=civicPanel({city,flow,scene,cam,state,target,hit,notify,save,sync,demo:()=>demo,
  closeOthers(){if(flow.active)flow.open(false);if(zone.active)zone.open(false);setActive(false);terrainEditor()?.close()}})
 $('build').onclick=()=>setActive(true)
 $('exitRoad').onclick=()=>setActive(false)
 $('discard').onclick=clear
 $('align').onclick=()=>{align=!align;$('align').setAttribute('aria-pressed',align);notify(align?'Bắt dính nút và căn góc 45°':'Đã tắt bắt dính')}
 $('parcel').onclick=()=>{parcel=!parcel;$('parcel').setAttribute('aria-pressed',parcel);dirtyView++;notify(parcel?'Hiện ô đất 8 × 8 m ở tầm gần':'Đã ẩn ô đất')}
 function undo(redo){
  try{
   if(city.undo(redo)){clear();zone.clear();save();notify(redo?'Đã làm lại':'Đã hoàn tác')}
   else if(redo)notify('Không thể làm lại')
  }catch(err){notify(err.message)}
 }
 $('backRoad').onclick=()=>undo(false);$('forwardRoad').onclick=()=>undo(true)
 function commit(){
  if(!pending)return
  const q=pending
  if(!city.build(q)){notify('Ngân sách không đủ');clear();return}
  clear();save()
  notify((tool==='delete'?'Đã phá dỡ ':tool==='upgrade'?'Đã đổi mặt cắt ':'Đã xây ')+metres(q.len))
 }
 $('confirmRoad').onclick=commit
 window.addEventListener('keydown',e=>{
  if(document.querySelector('dialog[open]'))return
  const k=e.key.toLowerCase()
  if((e.ctrlKey||e.metaKey)&&k==='s'){e.preventDefault();save().then(ok=>{if(ok)notify('Đã lưu thành phố')});return}
  if(k==='escape'&&works.active){works.open(false);return}
  if(k==='escape'&&flow.active){flow.open(false);return}
  if(k==='b'&&!e.ctrlKey&&!e.metaKey)setActive(!enabled)
  if(k==='q'&&!e.ctrlKey&&!e.metaKey){zone.open(!zone.active);return}
  if(zone.active){
   if(k==='escape')zone.open(false)
   if((e.ctrlKey||e.metaKey)&&['z','y'].includes(k)){e.preventDefault();zone.clear();undo(k==='y')}
   return
  }
  if(!enabled)return
  if(k==='escape'){if(picked.length||pending)clear();else setActive(false)}
  if(k==='enter'&&pending){e.preventDefault();commit()}
  if((e.ctrlKey||e.metaKey)&&['z','y'].includes(k)){e.preventDefault();undo(e.shiftKey||k==='y')}
 })
 function pick(e){
  const at=hit(e)
  if(!at)return
  const radius=Math.max(6,Math.min(60,state.dist*(e.pointerType==='touch'?18000:12500)/innerHeight))
  const changing=['upgrade','delete','split','merge','junction','move'].includes(tool)
  const raw={x:at.x*1000,z:at.z*1000,h:grade.value==='manual'?+height.value:0}
  let p=snap(city.roads,raw,radius,picked.at(-1),align&&!changing,field,$('edgeSnap').checked,types[kind].width)
  if(tool==='move'&&!picked.length||tool==='merge'||tool==='junction'){
   const node=closestNode(city.roads,raw,Math.max(14,radius))
   if(!node)return
   p={...node,joining:true,snap:'Nút giao'}
  }
  return {p,radius,changing}
 }
 function draw(e,select=false,stroke=null){
  if(!enabled||pending||!e||tool==='junction'&&!select)return
  const hitRoad=pick(e)
  if(!hitRoad){
   clearGhost()
   if(select)$('roadHelp').textContent='Chạm gần tâm nút hơn'
   return
  }
  const {p,radius,changing}=hitRoad
  if(tool==='junction'){
   if(!select)return
   const sim=flow.sim,rule=$('junctionRule').value
   sim.sync()
   const n=sim.map.nodes.find(n=>n.id===p.id)
   if(!n||n.links.length<3)return notify('Chọn nút có ít nhất ba nhánh')
   if((rule==='circle'||rule==='turn')&&n.radius<2)return notify('Nút này quá hẹp để quay đầu')
   if(city.regulate(null,n.id,rule)){
    sim.sync();save();sync();dirtyView++
    const updated=sim.map.nodes.find(m=>m.id===p.id)
    notify(rule==='circle'?'Vòng xuyến '+updated.rings+' làn':'Đã cập nhật nút giao')
   }
   return
  }
  const points=stroke?[...stroke,p]:[...picked,p]
  const complete=!!stroke||points.length===modes[tool].length
  const auto=!changing&&['deck','tunnel','fill'].includes(grade.value)
  const args={points,type:kind,kit:$('kit').value,ramp:+$('ramp').value,mode:complete?tool:'straight',radius,style,
   spacing:+gap.value*($('flipRoad').checked?-1:1),structure:auto?grade.value:undefined,peak:auto?+height.value:0}
  let q=complete||points.length>=2?city.quote(args):null
  clearGhost()
  if(q||!select){
   ghost=preview(q,field,select?[]:[p],state.dist,tool)
   scene.add(ghost)
  }
  const measure=$('measure')
  measure.classList.toggle('bad',!!q?.error&&complete)
  measure.textContent=(p.snap?p.snap+' · ':'')+(q?quoteText(q,points):'Điểm đầu')
  measure.hidden=(!q&&!p.snap)||(!select&&changing&&!!q?.error&&!q.paths?.length)

  if(!select)return
  if(complete&&q.error){
   if(stroke)clear()
   $('roadHelp').textContent=q.error
   return
  }
  picked.push(p)
  placePins()
  $('discard').hidden=false
  if(complete){
   pending=q
   let impact=''
   if(city.district.count){
    const net=graph(q.next),alignment=alignRoads(q.samples,net)
    const {lots}=layout(q.samples,field,alignment,net)
    const next=new District(lots,city.district.serialize(),city.elapsed,field,true)
    const kept=new Set(next.sites.filter(s=>s.start!=null).map(s=>s.seed))
    const loss=city.district.sites.filter(s=>s.start!=null&&!kept.has(s.seed)).length
    if(loss)impact=' · Ảnh hưởng '+loss+' công trình'
    q.draftDistrict=next;q.draftNet=net;q.draftAlignment=alignment
   }
   // Show the actual replacement mesh under the highlight. An old cul-de-sac
   // may lie well outside the new bend and must not show through the preview.
   if(tool!=='delete'){
    const net=q.draftNet||graph(q.next),alignment=q.draftAlignment||alignRoads(q.samples,net)
    const {lots}=q.draftDistrict||layout(q.samples,field,alignment,net)
    draft=renderNetwork(q.samples,net,lots,field,alignment)
    draft.paved=alignment.paved
    ghost.material.opacity=.48
    scene.add(draft.root)
   }
   $('confirmRoad').disabled=false
   $('roadHelp').textContent=(tool==='interchange'?junctionKits[$('kit').value].name+' · '+money(q.cost):tool==='delete'?'Xác nhận phá đoạn đã chọn':types[kind].name+' · '+metres(q.len)+' · '+money(q.cost))+impact
  }else $('roadHelp').textContent=(p.joining?p.snap+' · ':'')+modes[tool][points.length]
 }
 function down(e){
  if(works.active)return works.down(e)
  if(flow.active)return flow.down(e)
  if(zone.active)return zone.down(e)
  if(!enabled)return
  if(!e.isPrimary||e.button!==0||e.shiftKey){if(drag)clear();press=null;return}
  press=e
  if(!pending&&!picked.length&&(tool==='move'||tool==='stroke')&&pick(e)){
   draw(e,true)
   if(picked.length)drag={start:e,path:[picked[0]],moved:false}
  }
 }
 function move(e){
  if(works.active)return works.move(e)
  if(flow.active)return flow.move(e)
  if(zone.active)return zone.move(e)
  if(!enabled)return
  if(drag){
   if(e.pointerId!==drag.start.pointerId)return
   if(Math.hypot(e.clientX-drag.start.clientX,e.clientY-drag.start.clientY)>5)drag.moved=true
   if(drag.moved&&tool==='move'){lastPointer=e;needPreview=true}
   if(drag.moved&&tool==='stroke'){
    const at=hit(e)
    if(at){
     const p={x:at.x*1000,z:at.z*1000}
     if(distance(drag.path.at(-1),p)>4&&drag.path.length<512){
      drag.path.push(p);clearGhost()
      ghost=preview({paths:[drag.path]},field,[],state.dist,tool)
      scene.add(ghost)
     }
    }
   }
   return true
  }
  if(press&&Math.hypot(e.clientX-press.clientX,e.clientY-press.clientY)>5)press=null
  if(!e.buttons){lastPointer=e;needPreview=true}
 }
 function end(e){
  if(works.active)return works.end(e)
  if(flow.active)return flow.end(e)
  if(zone.active)return zone.end(e)
  if(drag){
   const d=drag
   drag=press=null;needPreview=false
   if(e.type!=='pointerup'||e.pointerId!==d.start.pointerId||tool==='stroke'&&!d.moved){clear();return}
   if(d.moved){
    draw(e,true,tool==='stroke'?d.path:null)
    if(tool==='stroke'&&!pending&&picked.length)clear()
   }
   return
  }
  if(e.type==='pointerup'&&press&&press.pointerId===e.pointerId){
   needPreview=false;draw(e,true)
  }
  press=null
 }
 function leave(){
  lastPointer=null;needPreview=false
  if(pending||!enabled)return
  clearGhost()
  if(picked.length===2){
   ghost=preview({paths:[picked]},field,[],state.dist,tool)
   scene.add(ghost)
  }
 }
 function update(dt){
  const running=!document.hidden&&!document.querySelector('dialog[open]')
  if(running){
   const day=Math.floor(city.calendar),cash=city.cash
   city.tick(dt)
   if(day!==Math.floor(city.calendar)||Math.floor(cash*100)!==Math.floor(city.cash*100)||city.cash===0&&cash)sync()
   if(city.rate&&performance.now()-lastSave>20000)save()
  }
  if(picked.length)placePins()
  if(needPreview&&!pending){draw(lastPointer);needPreview=false}
  if(viewNet!==city.network){
   dispose(network?.root)
   network=renderNetwork(city.samples,city.network,city.lots,field,city.alignment)
   scene.add(network.root)
   viewNet=city.network;dirtyView++
   refreshMap()
  }
  const amp=u.amp.value
  network.root.visible=!draft
  const active=draft||network
  active.underground.visible=$('xray').checked||enabled&&(grade.value==='tunnel'||grade.value==='manual'&&+height.value<0)
  active.root.scale.set(.001,.001*amp,.001)
  active.root.position.y=.00008
  active.plots.visible=(zone.active||enabled&&parcel)&&state.dist<3.5
  if(!draft)zone.update(network.plots)
  if(models(pending?.draftDistrict||city.district,state,amp,u.light?.value||0,zone.hide,$('trees').checked))dirtyView++
  if(flow.update(running?dt:0,amp,!!draft||enabled&&tool!=='junction'||zone.active||terrainEditor()?.active))dirtyView++
  if(ghost)ghost.scale.set(.001,.001*amp,.001)
  bed(draft?.paved??city.alignment.paved,state.x,state.z)
  if(works.update(amp,!!draft||!!terrainEditor()?.active))dirtyView++
  return dirtyView
 }
 function mini(ctx){
  ctx.save();ctx.strokeStyle='#fff3ca';ctx.lineWidth=1.8;ctx.beginPath()
  for(const road of city.roads)road.path.forEach(({x,z},i)=>ctx[i?'lineTo':'moveTo'](210+x*420/65536,210+z*420/65536))
  ctx.stroke();ctx.restore()
 }
 activate()
 if(warn)setTimeout(()=>notify(warn),300)
 return {update,mini,down,move,end,leave,save,download,open,flow,works,closeTool(){works.open(false);if(flow.active)flow.open(false);if(zone.active)zone.open(false);if(enabled)setActive(false)},
  landChanged(){city.refreshLand()},get demo(){return demo},get active(){return enabled||zone.active||flow.active||works.active}}
}
