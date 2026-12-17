import {amenities,buildAccess,addRoute} from './access.js'
import {vehicleNames} from './households.js'
import {distance} from './roads.js'
import {status} from './journeys.js'

const fmt=n=>Math.round(n).toLocaleString('vi-VN')
const btn=(id,title,on=false)=>'<button data-op="'+id+'" aria-pressed="'+on+'">'+title+'</button>'
const row=(...buttons)=>'<div class="lifeRow">'+buttons.join('')+'</div>'
const rates={fare:['Vé (nghìn ₫)',[0,3,5,7,10,15,20]],interval:['Giãn cách (s)',[15,30,45,60,90,120]],seats:['Sức chứa',[16,24,32,48,64,80]]}
export function lifePanel(m,{fly,notify,save,track,personName}){
 const root=document.getElementById('lifePanel')
 let mode,tool,family,parking,previous=''
 const reset=name=>{
  mode=name;tool='';family=parking=null;m.routeDraft=[];previous=''
  root.hidden=!['parking','homes','transit'].includes(name)
 }
 const buildButtons=keys=>row(...keys.map(key=>btn(key,amenities[key][0],tool===key)))
 const routes=()=>m.urban.routes.map(r=>{
  const points=r.stops.map(id=>m.places.get(id))
  return row(btn('go'+r.id,'Tuyến '+r.id+' · '+points.length+' trạm'),points.every(Boolean)?btn('bus'+r.id,'Theo xe'):'Đứt tuyến')
 }).join('')
 function render(){
  if(root.hidden)return
  const u=m.urban,b=m.familyBook,all=[...m.tracks.values()].filter(v=>v.state!=='done')
  let html=''
  if(mode==='parking'){
   const cap=m.parks.reduce((n,a)=>n+a.capacity,0),used=[...m.occupied.values()].reduce((s,v)=>s+v,0)
   const a=m.places.get(parking)
   html='<b>'+fmt(cap-used)+' chỗ trống</b> · '+fmt(used)+' chỗ đã đặt hoặc đang đỗ'
   html+=buildButtons(['lot','garage','basement'])
   if(a)html+='<strong>'+a.name+' · '+(m.occupied.get(a.id)||0)+'/'+a.capacity+'</strong>'
   html+=row(btn('find','Xem bãi'),btn('follow','Theo người đỗ xe'))
  }else if(mode==='transit'){
   html='<b>'+all.filter(v=>v.state==='waiting').length+' chờ · '+all.filter(v=>v.state==='riding').length+' trên xe</b> · '+fmt(u.revenue*1000)+' ₫'
   html+=buildButtons(['stop','terminal'])+row(btn('line','Vẽ tuyến',tool==='line'),btn('confirm','Lưu tuyến'),btn('clear','Bỏ chọn'))
   if(tool==='line')html+=m.routeDraft.map(id=>m.places.get(id)?.name||'Mất trạm').join(' → ')||'Chạm lần lượt 2–8 trạm. Xe chạy cả hai chiều.'
   html+=row(...Object.entries(rates).map(([id,[label]])=>btn(id,label+' · '+u[id])))
   html+='<small>Chạm để đổi mức cho toàn mạng · '+u.transfers+' lượt đổi tuyến · '+u.denied+' lượt chờ vì đầy xe</small>'+routes()
  }else{
   const f=m.families.get(family)||m.families.values().next().value
   if(!f)html='Chưa có hộ dân. Hãy quy hoạch khu ở.'
   else{
    family=f.id
    html='<b>'+f.home.name+'</b> · '+(f.married?'Đã kết hôn':'Hộ '+f.members.length+' người')
    html+='<div>Tiền quỹ '+fmt(f.members.reduce((s,p)=>s+p.cash,0)*1000)+' ₫ · Chi '+fmt(f.cost*1000)+' ₫/ngày (thuê '+fmt(f.rent*1000)+' ₫)</div>'
    for(const p of f.members)html+=row(btn('p'+p.id,personName(p.id)+' · '+p.age+' tuổi · '+vehicleNames[p.vehicle]+' · '+(p.trip?status(p.trip):p.work?.name||(p.age<6?'Ở nhà':p.age<18?'Đi học':p.age>63?'Nghỉ hưu':'Tìm việc'))))
    html+=row(btn('home','Tới nhà'),btn('next','Hộ tiếp theo'))
    html+='<small>Toàn thành phố · '+b.weddings+' kết hôn · '+b.children.length+' sinh mới · '+b.relocations+' chuyển nhà · '+b.changes+' đổi việc</small>'
   }
  }
  if(amenities[tool]){
   const [name,cap,cost]=amenities[tool]
   html+='<div class="lifeHelp">Chạm cạnh đường để đặt '+name.toLowerCase()+(cap?' · '+cap+' chỗ':'')+' · '+cost+' tr ₫</div>'
  }
  if(html!==previous){root.innerHTML=html;previous=html}
 }
 function handle(p){
  if(root.hidden)return false
  if(amenities[tool]){
   const err=buildAccess(m,p,tool)
   if(err)notify(err)
   else{notify('Đã xây '+amenities[tool][0]);tool='';save()}
  }else{
   const points=mode==='homes'?m.homes:mode==='parking'?m.parks:m.stops
   let best=mode==='homes'?55:29,a
   for(const q of points){const d=distance(q.point,p);if(d<best){a=q;best=d}}
   if(!a)notify(mode==='homes'?'Chạm gần nhà dân hơn':mode==='transit'?'Chạm gần trạm hơn':'Chạm gần chỗ đỗ hơn')
   else if(mode==='homes'){
    const f=[...m.families.values()].find(f=>f.home===a)
    if(f)family=f.id
   }else if(mode==='parking')parking=a.id
   else{
    tool='line'
    const i=m.routeDraft.indexOf(a.id)
    if(i>=0)m.routeDraft.splice(i,1)
    else if(m.routeDraft.length<8)m.routeDraft.push(a.id)
    else notify('Mỗi tuyến tối đa 8 trạm')
   }
  }
  render();return true
 }
 root.onclick=e=>{
  const op=e.target.closest('button')?.dataset.op
  if(!op)return
  const u=m.urban
  if(op in amenities||op==='line')tool=tool===op?'':op
  else if(op in rates){
   const levels=rates[op][1]
   u[op]=levels[(levels.indexOf(u[op])+1)%levels.length];save()
  }else if(op==='clear'){m.routeDraft=[];tool=''}
  else if(op==='confirm'){
   const err=addRoute(m,m.routeDraft)
   if(err)notify(err)
   else{notify('Đã mở tuyến buýt');m.routeDraft=[];tool='';save()}
  }else if(op==='home'||op==='next'){
   const ids=[...m.families.keys()]
   if(op==='next')family=ids[(ids.indexOf(family)+1)%ids.length]
   fly(m.families.get(family)?.home.point)
  }else if(op==='find'){
   const lots=m.parks.filter(a=>a.kind!=='curb')
   const a=lots[(lots.findIndex(a=>a.id===parking)+1)%lots.length]
   if(a){parking=a.id;fly(a.point);tool=''}else notify('Chưa xây bãi xe')
  }else if(op.startsWith('go')){
   m.routeDraft=u.routes.find(r=>r.id===+op.slice(2)).stops.slice();tool='line'
   fly(m.places.get(m.routeDraft[0])?.point,.22)
  }else{
   const v=op.startsWith('p')?m.profiles.get(+op.slice(1))?.trip:[...m.tracks.values()].find(v=>v.state!=='done'&&(op==='follow'?v.bay&&(!parking||parking===v.bay):v.kind==='bus'&&v.line===+op.slice(3)))
   if(v)return track(v)
   notify(op.startsWith('p')?'Đang ở nhà':'Chưa có chuyến đang hoạt động')
  }
  render()
 }
 return {reset,handle,render}
}
