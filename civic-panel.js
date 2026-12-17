import {civicView} from './civic-view.js'
import {parcel,buildService,refresh,kinds,assets,sectors,keyRoad} from './civic-data.js'
import {activeTrips,caseNames,responseStatus} from './civic.js'
import {loan,shore,utilities,sum} from './utilities.js'
import {distance} from './roads.js'
import {nearestPoint} from './lanes.js'
import {minute} from './journeys.js'
const $=id=>document.getElementById(id)
const fmt=(n,d=0)=>Number(n||0).toLocaleString('vi-VN',{maximumFractionDigits:d})
const money=x=>Math.abs(x)>=1000?fmt(x/1000,2)+' tỷ':fmt(x,2)+' tr'
const thumb=k=>'<i style="--i:'+kinds.indexOf(k)+';background-image:url(civic-atlas.webp)"></i>'
const descriptions={
 thermal:'Phát điện liên tục cả ngày lẫn đêm.',wind:'Công suất thay đổi theo gió.',solar:'Chỉ phát điện khi có nắng.',
 substation:'Tăng giới hạn truyền tải từ 3,5 MW cho lưới được nối.',
 pump:'Cần mặt nước trong phạm vi 450 m và điện.',filter:'Dùng nước thô từ trạm bơm cùng mạng.',
 tower:'Tích trữ nước sạch dư để cấp khi thiếu.',sewage:'Giảm xả nước bẩn về hạ lưu.',
 dump:'Chôn lấp hữu hạn. Cần bãi mới khi đầy.',burn:'Đốt rác thu gom để giải phóng sức chứa.',recycle:'Phân loại và tái chế rác đã thu gom.',
 clinic:'Cấp cứu, điều trị và đưa người bệnh về.',hospital:'Tiếp nhận nhiều bệnh nhân cùng lúc.',
 fire:'Xe đến dập lửa. Cháy chậm xử lý có thể lan.',police:'Điều xe tuần tra khi nhận tin báo.',
 nursery:'Trẻ 3–5 tuổi.',primary:'Học sinh 6–10 tuổi.',high:'Học sinh 11–17 tuổi.',university:'Sinh viên 18–21 tuổi đã học trung học.'
}
function metrics(...items){return items.map(([label,x,bad])=>'<div><b class="'+(bad?'warn':'')+'">'+x+'</b><small>'+label+'</small></div>').join('')}
const tripGroup=v=>({garbage:2,ambulance:3,police:4,fire:4,school:5}[v.special])
export function civicPanel({city:c,flow,scene,cam,state,target,hit,notify,save,sync,closeOthers,demo}){
 const m=flow.sim,view=civicView(scene,m,state,cam,selectCall)
 const v={active:false,group:0,kind:null,layer:false,plot:null,focus:null}
 const panel=$('civic'),buttons=$('serviceControls'),catalog=$('serviceCatalog'),info=$('serviceInfo'),tabs=$('serviceTabs'),go=$('serviceGo'),hint=$('serviceHint')
 let tap,redraw='',badge='',message='',pending=false,road=null,period=1,finance=0,epoch=c.epoch,tripIndex=0,sliderKey=''
 let selectedCall=null
 const reset=()=>{selectedCall=null;v.kind=v.plot=v.focus=null;road=null;message='';pending=false;sliderKey='';redraw=''}
 const commit=()=>{c.rev++;m.sync();utilities(m);sync();save();redraw='';render()}
 function fly(p,d=.126){
  const pad=d*(innerHeight<920?.16:.09)
  Object.assign(target,{x:p.x*.001+Math.sin(target.yaw||0)*pad,z:p.z*.001+Math.cos(target.yaw||0)*pad,pitch:45,dist:d})
 }
 function open(on){
  if(on){closeOthers();m.sync()}
  v.active=on;panel.hidden=!on
  $('services').setAttribute('aria-expanded',on)
  document.body.classList.toggle('servicing',on)
  reset()
  if(on)render()
 }
 const showGroup=g=>{reset();v.group=g;v.layer=false;render()}
 const select=f=>{reset();v.focus=f.id;v.group=f.meta.group;fly(f.site);render()}
 const plants=()=>m.plants.filter(f=>f.meta.group===v.group)
 function selectCall(e){
  if(!v.active)open(true)
  showGroup(e.kind==='ambulance'?3:4)
  selectedCall=e.id
  const d=m.addresses.get(e.site)
  if(d)fly(d.point,.068)
  render()
 }
 function focus(){
  const list=plants()
  if(!list.length){
   if(!c.lots.length)return notify('Hãy xây đường trước.')
   const p=c.lots.find(p=>p.row===1&&parcel(c.district,p))
   if(p)fly(p,.18)
   else notify('Cần đất trống 3 × 3 ô dọc đường.')
   return
  }
  select(list[(list.findIndex(f=>f.id===v.focus)+1)%list.length])
 }
 $('services').onclick=()=>open(!v.active)
 $('closeService').onclick=()=>open(false)
 $('serviceFocus').onclick=focus
 $('serviceLayer').onclick=()=>{v.layer=!v.layer;reset();render()}
 Array.from(tabs.children).forEach((b,i)=>b.onclick=()=>showGroup(i))
 function control(title,fn,on=false){
  const el=document.createElement('button');el.textContent=title
  if(on)el.setAttribute('aria-pressed','true')
  el.onclick=fn;buttons.append(el)
 }
 function action(title,fn,disabled=false){go.textContent=title;go.onclick=fn;go.disabled=disabled}
 function budgets(s,u){
  const list=period===1?[s.ledger]:[s.ledger,...s.history.slice(1-period)]
  const total=k=>sum(list,a=>a[k])
  const plus=total('income'),minus=total('expense')+total('interest')+total('capital')
  $('serviceMetrics').innerHTML=metrics(['Thuế',money(plus)],['Tổng chi',money(minus)],['Chênh lệch',money(plus-minus),plus<minus],['Dư nợ',money(s.debt)])
  const key=finance+'/'+period+(finance===2?'/'+Math.floor(m.time/3):'')
  if(key!==sliderKey){
   sliderKey=key
   const labels=finance===0?['Dân cư','Thương mại','Công nghiệp']:sectors.slice(0,6)
   const values=finance===0?s.rates:s.budget
   info.innerHTML='<div class="books">'+(finance===2?
    'Vay tối đa 30 tỷ ₫ · Lãi 0,08% mỗi ngày<br>Tiền sẵn có '+money(c.cash)+' ₫ · Lãi hôm nay '+money(s.ledger.interest)+' ₫':
    labels.map((l,i)=>'<label><span>'+l+'</span><input type="range" min="0" max="'+(finance?150:30)+'" step="'+(finance?5:1)+'" value="'+values[i]+'"><output>'+values[i]+'%</output></label>').join(''))+'</div>'
   Array.from(info.querySelectorAll('input')).forEach((input,i)=>{
    input.oninput=()=>{values[i]=Number(input.value);input.nextElementSibling.textContent=input.value+'%'}
    input.onchange=commit
   })
  }
  ;['Thuế','Ngân sách','Vay vốn'].forEach((label,i)=>control(label,()=>{finance=i;render()},finance===i))
  control(period===1?'Ngày':period===30?'30 ngày':'365 ngày',()=>{period=period===1?30:period===30?365:1;render()})
  if(finance===2&&c.managed){
   control('Trả nợ',()=>{if(loan(c,-Math.min(s.debt,5000,c.cash))){sliderKey='';commit()}else notify('Không có khoản trả phù hợp.')})
   action('Vay 5 tỷ',()=>{if(loan(c,5000)){sliderKey='';commit()}else notify('Đã đạt hạn mức vay.')})
  }else action('Bản lưu',()=>$('funds').click())
  hint.textContent=(c.managed?'Quản lý':'Dự toán · Chỉ vay ở chế độ Quản lý')+' · '+money(u.expense+c.upkeep)+' ₫/ngày · '+u.workers+' nhân viên'
 }
 function render(){
  if(!v.active||!m.utilities)return
  const s=c.services,g=v.group,u=m.utilities,t=s.totals
  const f=m.addresses.get(v.focus),a=assets[v.kind],list=plants()
  const trips=activeTrips(m).filter(o=>tripGroup(o)===g&&(!f||o.base===f.id))
  if(g===5&&!trips.length)for(const o of m.tracks.values())if(o.state!=='done'&&o.plan[0].task==='study'&&(!f||o.base===f.id))trips.push(o)
  const calls=s.events.filter(e=>g===3?e.kind==='ambulance':e.kind!=='ambulance')
  $('serviceTime').textContent=minute(m.hour)
  $('serviceLayer').hidden=$('serviceFocus').hidden=g===6
  $('serviceLayer').setAttribute('aria-pressed',v.layer)
  Array.from(tabs.children).forEach((b,i)=>b.setAttribute('aria-pressed',g===i))
  buttons.replaceChildren()
  catalog.hidden=g===6||!!f||!!road
  if(g===6){budgets(s,u);return}
  sliderKey=''
  if(catalog.dataset.group!==String(g)){
   catalog.dataset.group=g
   catalog.innerHTML=kinds.filter(k=>assets[k].group===g).map(k=>'<button data-kind="'+k+'">'+thumb(k)+assets[k].name+'<small>'+money(assets[k].cost)+' ₫</small></button>').join('')
   for(const el of catalog.children)el.onclick=()=>{
    const k=el.dataset.kind,was=v.kind
    reset();v.kind=was===k?null:k
    if(v.kind){v.layer=false;if(state.dist>1.3&&c.lots.length)fly(c.lots[0],.19)}
    render()
   }
  }
  for(const el of catalog.children)el.setAttribute('aria-pressed',el.dataset.kind===v.kind)
  const unserved=calls.filter(e=>!trips.some(o=>o.call===e.id)).length
  const count=k=>list.filter(f=>f.kind===k).length
  const met=$('serviceMetrics')
  if(!g)met.innerHTML=metrics(['Cấp tối đa',fmt(u.power/1000,1)+' MW'],['Phụ tải',fmt(u.watts/1000,1)+' MW',u.lit<u.count],['Mất điện',fmt(u.count-u.lit),u.lit<u.count],['Trạm biến áp',count('substation')])
  if(g===1)met.innerHTML=metrics(['Cấp m³/ngày',fmt(u.water)],['Nhu cầu',fmt(u.demand)],['Thiếu nước',fmt(u.count-u.wet),u.wet<u.count],['Xả thải m³',fmt(u.sewage-u.clean),u.sewage>u.clean])
  if(g===2)met.innerHTML=metrics(['Chờ thu',fmt(u.bins/1000,1)+' t'],['Đầy thùng',u.pressure,!!u.pressure],['Đã thu',fmt(t.garbage/1000,1)+' t'],['Tái chế',fmt(t.recycled,1)+' t'])
  if(g===3)met.innerHTML=metrics(['Giường',fmt(sum(list,f=>Math.floor(f.capacity)))],['Điều trị',trips.filter(v=>v.task==='admit'&&v.state==='service').length],['Ca cấp cứu',calls.length,!!calls.length],['Đã chữa',t.treated])
  if(g===4)met.innerHTML=metrics(['Cháy',calls.filter(e=>e.kind==='fire').length,calls.some(e=>e.kind==='fire')],['Dập tắt',t.fires],['Cháy lan',t.spread],['Xử lý tin báo',t.arrests])
  if(g===5)met.innerHTML=metrics(['Chỗ học',fmt(sum(list,f=>Math.floor(f.capacity)))],['Đang học',fmt([...m.tracks.values()].filter(o=>o.task==='study'&&o.state==='service').length)],['Buổi học',fmt(t.classes)],['Tốt nghiệp',fmt(t.graduates)])
  info.innerHTML=''
  if(!c.roads.length){
   hint.textContent='Xây đường trước để có mặt bằng và mạng cấp điện, nước.'
   control('Khu mẫu',()=>{$('town').click();m.sync();reset();render()})
   action('Xây đường',()=>$('build').click());return
  }
  if(road){
   const k=keyRoad(road),cuts=s.cuts[g],i=cuts.indexOf(k),grid=g?road.pipeGrid:road.electricGrid
   info.textContent='Đoạn '+(road.id+1)+' · '+fmt(road.len)+' m · '+(i>=0?'Đã ngắt':fmt(grid.load)+' / '+fmt(grid.cap)+(g?' m³/ngày':' kW'))
   hint.textContent='Điều khiển riêng tuyến '+(g?'cấp và thoát nước.':'điện.')
   control('Trở lại',()=>{reset();render()})
   action(i<0?'Ngắt tuyến':'Nối lại',()=>{if(i<0)cuts.push(k);else cuts.splice(i,1);commit()})
   return
  }
  if(a){
   const enough=!c.managed||c.cash>=a.cost
   info.textContent=fmt(a.cap)+' '+a.unit+' · '+descriptions[a.kind]
   hint.textContent=!enough?'Không đủ ngân sách.':message||'Chạm vùng xanh sát đường · Cần 3 × 3 ô đất trống.'
   control('Hủy',()=>{reset();render()})
   action('Xây',()=>{
    if(!v.plot||!enough)return
    const b=buildService(c,v.kind,v.plot)
    if(!b)return notify('Vị trí không còn phù hợp.')
    reset();v.focus=-b.id;commit()
   },!v.plot||!enough)
   return
  }
  if(f){
   const b=f.b,meta=f.meta
   const details=f.kind==='tower'?fmt(b.store)+' m³ dự trữ':g===2?fmt(b.store,2)+' t trong kho':fmt(f.capacity,1)+' '+meta.unit
   const reason=b.off?'Tạm dừng':!f.power?'Mất điện':!f.water?'Thiếu nước':f.kind==='pump'&&!f.intake?'Xa nguồn nước':!f.available?'Không phát công suất':'Hoạt động'
   info.innerHTML=thumb(f.kind)+'<div><b>'+f.name+'</b> · '+reason+'<br>'+details+' · '+f.workers+' nhân viên'+(f.doctors?' · '+f.doctors+' bác sĩ':'')+(f.fleet?' · '+f.fleet+' xe':'')+'<br>'+descriptions[f.kind]+'</div>'
   control('Danh mục',()=>{reset();render()})
   control(b.off?'Bật lại':'Tắt',()=>{b.off=!b.off;pending=false;commit()})
   control(pending?'Xác nhận dỡ':'Tháo dỡ',()=>{
    if(!pending){pending=true;render();return}
    const busy=c.busyService(f.id)
    if(busy)return notify('Công trình còn chuyến đang chạy. Hãy tắt và đợi xe về.')
    c.history.push({service:b,demolition:true,paid:0})
    if(c.history.length>40)c.history.shift()
    c.future.length=0
    s.buildings=s.buildings.filter(x=>x!==b);refresh(c);reset();commit()
   })
  }else{
   if(list.length)control('Công trình · '+list.length,focus)
   control(v.layer?'Ẩn lớp':g===0?'Lưới điện':g===1?'Ống ngầm':'Độ phủ',()=>$('serviceLayer').click(),v.layer)
   if((g===3||g===4)&&calls.length){
    const index=Math.max(0,calls.findIndex(e=>e.id===selectedCall))
    const e=calls[index],d=m.addresses.get(e.site),unit=trips.find(t=>t.call===e.id)
    selectedCall=e.id
    const title=document.createElement('b'),detail=document.createElement('div')
    title.textContent=(e.crash?'Tai nạn':caseNames[e.kind])+' · '+(d?.name||'Địa chỉ cũ')+' · '+Math.max(0,Math.round(m.time-e.at))+' s'
    detail.append(title,document.createElement('br'),(unit?'Xe #'+unit.id+' · ':'')+responseStatus(m,e,unit))
    info.append(detail)
    control('Hiện trường',()=>selectCall(e))
    if(calls.length>1)control('Tin '+(index+1)+'/'+calls.length+' ›',()=>selectCall(calls[(index+1)%calls.length]))
    hint.textContent=unit?m.addresses.get(unit.base)?.name+' · '+descriptions[unit.special]:responseStatus(m,e)
    if(unit)action('Theo xe',()=>flow.track(unit))
    else {
     const kind=e.kind==='ambulance'?'clinic':e.kind
     const station=list.find(f=>e.kind==='ambulance'||f.kind===kind)
     if(station)action('Xem trạm',()=>select(station))
     else action('Xây trạm',()=>catalog.querySelector('[data-kind="'+kind+'"]').click())
    }
    return
   }
  }
  if(trips.length)action(g===5?'Theo học sinh':'Theo xe',()=>flow.track(trips[tripIndex++%trips.length]))
  else action(f?'Kế tiếp':'Định vị',focus)
  hint.textContent=pending?'Dỡ công trình sẽ mất toàn bộ hàng dự trữ.':v.layer?g<2?(g?'Xanh cấp nước · Tím thoát nước. ':'Vàng có điện · Đỏ mất điện. ')+'Chạm đường để ngắt hoặc nối.':'Xanh gần trạm · Vàng xa · Đỏ thiếu dịch vụ.':
   !f&&[3,4].includes(g)&&unserved?(unserved+' tin đang chờ xe · Kiểm tra kết nối hoặc bổ sung trạm.'):
   !f&&g===2&&u.pressure?(fmt(u.pressure)+' địa chỉ đầy rác · Tăng ngân sách hoặc thêm trạm.'):
   f?'Chi vận hành '+money(f.workers*.29+f.meta.cost*(f.b.off?.0004:.0019*f.ratio))+' ₫/ngày':
   [u.produced>u.power+1?'Cần trạm biến áp để truyền thêm điện.':'Chọn nhà máy hoặc chạm công trình để quản lý.',
    'Dự trữ '+fmt(u.reserve)+' m³ · '+u.unsafe+' nơi có nước ô nhiễm.',
    'Xe thu gom theo lượng rác tích lũy tại từng địa chỉ.',
    'Xe đón bệnh nhân, điều trị tại trạm rồi đưa về.',
    'Xe ưu tiên được nhường đường khi làm nhiệm vụ.',
    'Trẻ đi học theo tuổi. Hoàn tất 3 buổi để tốt nghiệp bậc học.'][g]
 }
 function handle(e){
  if(v.group===6)return
  const h=hit(e);if(!h)return
  const p={x:h.x*1000,z:h.z*1000}
  if(v.kind){
   let best=22,plot
   c.district.around(p.x,p.z,best,q=>{
    if(q.row!==1)return
    const d=distance(p,q)
    if(d>=best)return
    const r=parcel(c.district,q)
    if(r){plot=r;best=d}
   })
   if(plot&&v.kind==='pump'&&!shore(c.field,plot)){
    message='Cách nguồn nước quá 450 m. Chọn vị trí sát sông.';plot=null
   }else message=plot?'Đã chọn 576 m² · '+money(assets[v.kind].cost)+' ₫':'Cần 3 × 3 ô trống cạnh đường, ít dốc.'
   v.plot=plot;render();return
  }
  const f=m.plants.find(a=>distance(a.site,p)<14)
  if(f){select(f);return}
  if(v.layer&&v.group<=1){
   let dist=15
   road=null
   for(const l of m.map.links){
    const q=nearestPoint(l,p)
    if(q.gap<dist){dist=q.gap;road=l}
   }
   if(road){render();return}
  }
  const site=c.district.closest(p.x,p.z,7)?.site
  const a=site&&m.addresses.get(site.seed)
  const eSite=a&&c.services.events.find(q=>q.site===a.id)
  if(eSite)return selectCall(eSite)
  if(a)notify(a.name+' · '+(a.power?'Có điện':'Mất điện')+' · '+(a.water?(a.dirty?'Nước bẩn':'Có nước'):'Thiếu nước')+' · '+fmt(m.bins.get(a.id))+' kg rác')
 }
 return {open,get active(){return v.active},state:v,
  down(e){tap=e.isPrimary!==false&&e.button===0?e:null},
  move(e){if(tap&&Math.hypot(e.clientX-tap.clientX,e.clientY-tap.clientY)>6)tap=null},
  end(e){if(tap?.pointerId===e.pointerId&&e.type==='pointerup')handle(e);tap=null},
  update(amp,hidden){
   if(c.epoch!==epoch){epoch=c.epoch;reset()}
   const k=[Math.floor(m.time),c.rev,m.revision,c.rate].join('/')
   if(badge!==k&&m.utilities){
    badge=k
    const u=m.utilities
    const n=c.services.events.length+(u.lit<u.count?1:0)+(u.wet<u.count?1:0)+(u.pressure?1:0)
    $('serviceBadge').hidden=!n
    $('serviceBadge').textContent=n>99?'99+':String(n)
    $('services').title=n?'Hạ tầng · '+n+' cảnh báo':'Hạ tầng và dịch vụ công'
   }
   if(v.active&&k!==redraw){redraw=k;render()}
   return view(v,amp,hidden)
  }}
}
