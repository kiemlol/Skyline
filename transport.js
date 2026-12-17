import {regulationPanel} from './regulation-panel.js'
import {marketPanel} from './market-panel.js'
import {tradeView} from './trade-view.js'
import {cargoName} from './logistics.js'
import {lifePanel} from './life-panel.js'
import {congestion} from './driving.js'
import {distantTraffic} from './traffic-lod.js'
import {trafficPeriod,regionalName} from './regional.js'
import {civicFleet} from './civic-fleet.js'
import {serviceNames} from './civic.js'
import {status,minute} from './journeys.js'
import * as T from 'three'
import {Mobility,personName} from './mobility.js'
import {sample,nearestPoint} from './lanes.js'
import {streetLife,colors,classes,band} from './street-life.js'
import {fleetSpecs,createFleet} from './fleet.js'
import {createPeople} from './people.js'
const $=id=>document.getElementById(id)
const fmt=n=>n.toLocaleString('vi-VN')
const clock=h=>[Math.floor(h),Math.floor(h*60)%60].map(x=>String(x).padStart(2,'0')).join(':')
const distance=(p,q)=>Math.hypot(p.x-q.x,p.z-q.z)
const rules={turn:'Điểm quay đầu',signal:'Đèn tín hiệu',slip:'Rẽ phải liên tục',yield:'Nhường đường',circle:'Vòng xuyến',one:'Một chiều'}
export function transport({city,scene,cam,state,target,hit,notify,save,undo,closeOthers,demo}){
 const sim=new Mobility(city)
 const root=new T.Group();root.name='Nhịp sống';root.scale.setScalar(.001)
 const street=streetLife(root),fleet=createFleet(root),people=createPeople(root)
 const civicVehicles=civicFleet(root),distant=distantTraffic(root)
 const panel=$('flowPanel'),next=$('flowNext'),info=$('flowSummary'),hint=$('flowHint')
 let active=false,mode='cars',reg='signal',selected,chosen,resident,follow=false,tap,uiKey='',lastDraw='',focusIndex=0,lastEpoch=sim.epoch
 const center=()=>({x:state.x*1000,z:state.z*1000})
 const speed=v=>Math.round(v.speed*3.6)
 const candidates=()=>[...sim.tracks.values()].filter(v=>v.state!=='done'&&
  (mode==='cargo'?v.kind==='freight':mode==='people'?v.person:!v.walk))
 function pickTrip(){
  const pool=candidates().sort((a,b)=>distance(a.pos,center())-distance(b.pos,center()))
  const fresh=pool.filter(v=>v!==selected)
  if(mode==='people'){
   const desired=['shop','work','study','home','ride'][focusIndex++%5]
   return fresh.find(v=>v.task===desired&&v.state==='walk')||fresh.find(v=>v.task===desired)||fresh[0]||pool[0]
  }
  if(mode==='cargo')return fresh.find(v=>v.merchant==='delivery'&&v.state==='drive')||fresh.find(v=>v.state==='drive')||fresh[0]||pool[0]
  return fresh.find(v=>v.speed>1)||fresh[0]||pool[0]
 }
 let previewStage=null
 const clear=()=>{previewStage=null;selected=chosen=resident=null;follow=false;tap=null;uiKey='';lastDraw=''}
 function fly(p,d=.091){
  if(!p)return
  Object.assign(target,{x:p.x*.001,z:p.z*.001,dist:d,pitch:44})
 }
 function focus(){
  const arr=candidates().sort((a,b)=>distance(a.pos,center())-distance(b.pos,center()))
  const v=arr.find(o=>o.speed>1)||arr[0]
  if(v)fly(v.pos,.123)
  else if(sim.map.links.length){
   const l=sim.map.links[0];fly(sample(l,l.len*.5),.18)
  }else notify('Xây đường và quy hoạch hoặc mở Khu mẫu')
 }
 const drawTrade=tradeView(root)
 const market=marketPanel(sim,{fly,save,notify,track(v){setMode('cargo');inspect(v);follow=true}})
 const life=lifePanel(sim,{fly,notify,save,personName,track(v){setMode(v.person?'people':'cars');inspect(v);follow=true}})
 const desk=regulationPanel(sim,{fly,notify,save,undo,back:()=>setMode('rules'),dirty(){lastDraw='';uiKey=''}})
 $('deskOpen').onclick=()=>{clear();desk.open()}
 function setMode(name){
  desk.close()
  life.reset(name)
  market.reset(name==='market')
  $('flowTabs').hidden=$('lifeTabs').hidden=name==='market'
  $('flowHeading').firstElementChild.lastChild.textContent=name==='market'?' Kinh tế':' Nhịp sống'
  $('economy').setAttribute('aria-expanded',name==='market')
  $('mobility').setAttribute('aria-expanded',name!=='market')
  clear();mode=name
  for(const b of panel.querySelectorAll('[data-flow]'))b.setAttribute('aria-pressed',b.dataset.flow===name)
  $('flowActions').hidden=name!=='rules'
  $('flowLegend').hidden=name!=='map'
  for(const b of panel.querySelectorAll('[data-reg]'))b.setAttribute('aria-pressed',b.dataset.reg===reg)
  updateUI()
 }
 function open(v){
  desk.close()
  if(v){
   closeOthers()
   document.querySelector('#layers button').click()
   sim.sync()
   if(state.dist>1&&sim.map.links.length)focus()
  }
  clear();life.reset();market.reset(false);$('economy').setAttribute('aria-expanded',false);active=v;panel.hidden=!v;$('tripPin').hidden=true
  document.body.classList.toggle('flowing',v)
  $('mobility').setAttribute('aria-expanded',v)
  if(v)setMode('cars')
 }
 $('flowLegend').innerHTML=colors.map((c,i)=>'<span style="--color:'+c+'">'+classes[i]+'</span>').join('')
 $('economy').onclick=()=>{open(true);setMode('market')}
 $('flowExit').onclick=()=>open(false)
 $('mobility').onclick=()=>open(!active)
 $('flowFocus').onclick=()=>{follow=false;focus()}
 for(const b of panel.querySelectorAll('[data-flow]'))b.onclick=()=>setMode(b.dataset.flow)
 for(const b of panel.querySelectorAll('[data-reg]'))b.onclick=()=>{reg=b.dataset.reg;setMode('rules')}
 $('regUndo').onclick=()=>{undo(false);clear();sim.sync();updateUI()}
 function inspect(v){
  previewStage=null;selected=v;resident=v?.person;follow=false;uiKey='';lastDraw=''
  if(!v)return
  fly(v.pos,.052);updateUI()
 }
 $('tripStages').onclick=e=>{
  const item=e.target.closest('[data-stage]')
  if(!item||!selected)return
  const i=Number(item.dataset.stage),stop=sim.places.get(selected.plan[i].id)
  if(!stop)return notify('Địa chỉ đang bị ngắt kết nối')
  follow=false
  previewStage=previewStage===i?null:i
  fly(previewStage===null?selected.pos:stop.point,.066)
  uiKey='';updateUI()
 }
 $('nextTrip').onclick=()=>inspect(pickTrip())
 $('tripBack').onclick=()=>{clear();updateUI()}
 $('findBlocked').onclick=()=>inspect(candidates().find(v=>v.state==='blocked'))
 next.onclick=()=>{
  if(!sim.map.links.length){demo();open(true);return}
  if(mode==='rules'){open(false);$('build').click();return}
  if(selected){
   if(follow||selected.state==='done')clear()
   else {previewStage=null;follow=true;fly(selected.pos,.045)}
  }else if(mode==='people'){
   if(!sim.residents.length){open(false);$('zone').click();return}
   const trip=pickTrip()
   if(trip){inspect(trip);return}
   resident=sim.residents[(focusIndex++*173)%sim.residents.length]
   fly(resident.home.site,.104)
  }else if(mode==='map'){
   chosen=sim.map.links.slice().sort((a,b)=>b.load-a.load)[0]
   fly(sample(chosen,chosen.len*.5),.202)
  }else{
   const trip=pickTrip()
   if(!trip){open(false);$('zone').click();return}
   inspect(trip)
  }
  uiKey='';updateUI()
 }
 // Use individual wet intervals so a long approach or an island is not counted.
 let cachedMap,spans,highway
 function shortcuts(){
  if(cachedMap!==sim.map){
   cachedMap=sim.map;spans=new Map();highway=null
   for(const l of sim.map.links){
    if(l.kind.highway&&(!highway||highway.len<l.len))highway=l
    let section
    for(const p of l.pts){
     if(!p.wet){section=null;continue}
     const d=p.d-l.pts[0].d
     if(!section){
      if(!spans.has(l))spans.set(l,[])
      section={l,start:d,end:d}
      spans.get(l).push(section)
     }
     section.end=d
    }
   }
  }
  const span=[...spans.values()].flat().sort((a,b)=>(b.end-b.start)-(a.end-a.start))[0]
  const bridge=[],motorway=[],regional=[]
  for(const v of sim.cars){
   const a=v.leg.a,d=a.sign===1?v.u:a.len-v.u
   if(spans.get(a.link)?.some(s=>d>=s.start&&d<=s.end))bridge.push(v)
   if(a.link.kind.highway)motorway.push(v)
   if(v.kind==='regional')regional.push(v)
  }
  function button(id,label,rows,fallback){
   const b=$(id)
   b.hidden=!fallback&&!rows.length
   if(b.hidden)return
   b.innerHTML=label+' <b>'+fmt(rows.length)+'</b>'
   b.onclick=()=>{
    const v=rows.find(o=>o.speed>1&&o.state==='drive')||rows[0]
    setMode('cars')
    if(v&&sim.cars.includes(v)){
     inspect(v);follow=true;fly(v.pos,.135);updateUI()
    }else if(fallback)fly(fallback,.32)
   }
  }
  button('showBridge','Trên cầu',bridge,span&&sample(span.l,(span.start+span.end)/2))
  button('showMotorway','Cao tốc',motorway,highway&&sample(highway,highway.len/2))
  button('showRegional','Liên tỉnh',regional)
  return span||highway||regional.length
 }
 function updateUI(){
  if(!active)return
  const m=sim,t=m.totals,n=m.cars.length
  if(selected?.state==='done')follow=false
  const k=[Math.floor(m.time*3),m.revision,mode,reg,n,chosen?.id,selected?.id,active,follow,city.rate,city.rev].join('/')
  if(k===uiKey)return
  uiKey=k
  $('cityHour').textContent=clock(m.hour)
  if(desk.active)return desk.update()
  $('rush').textContent=!city.rate?'Tạm dừng':trafficPeriod(m.hour)
  $('regUndo').disabled=!city.history.length
  const numbers=(...list)=>list.map(([name,x])=>'<div><b>'+fmt(x)+'</b><small>'+name+'</small></div>').join('')
  const article=(title,subtitle)=>'<article><strong>'+title+'</strong><small>'+subtitle+'</small></article>'
  const blocked=active&&['people','cars','cargo'].includes(mode)?candidates().filter(v=>v.state==='blocked').length:0
  $('trafficShortcuts').hidden=!!(selected||chosen||!['cars','map'].includes(mode)||!shortcuts())
  $('itinerary').hidden=!selected
  $('tripChoices').hidden=!selected&&!blocked
  $('findBlocked').hidden=!blocked
  $('findBlocked').textContent='Chờ đường · '+blocked
  $('tripBack').hidden=$('nextTrip').hidden=!selected
  const extra=['parking','homes','transit'].includes(mode)&&!!m.map.links.length
  info.hidden=$('flowFoot').hidden=extra||mode==='market'
  $('lifePanel').hidden=!extra
  if(mode==='market')return market.render()
  if(extra)return life.render()
  let body,help,action
  if(!m.map.links.length){
   body=article('Chưa có đường','Xây đường, sau đó quy hoạch khu ở và nơi làm việc.')
   help='Khám phá giao thông hai bờ sông Hàn.';action='Khu mẫu'
  }else if(selected){
   const v=selected
   const p=v.person,finished=v.state==='done',waiting=v.state==='service'
   const who=v.kind==='regional'?regionalName(v):v.kind==='civic'?serviceNames[v.special]:mode==='people'&&p?personName(p.id)+' · '+p.age+' tuổi':fleetSpecs[v.model].name
   const speedText=waiting||finished||v.state==='queue'||v.state==='blocked'?status(v):v.walk?(v.state==='riding'?'Trên xe buýt':'Đi bộ'):speed(v)+' km/h'
   const where=waiting||finished?'Tại '+v.dest.name:v.origin.name+' → '+v.dest.name
   const bus=v.kind==='bus'?' · '+[...m.tracks.values()].filter(w=>w.boarded===v.id).length+'/'+m.urban.seats+' khách':''
   body=article(who+bus+' · '+speedText,where)
   const labels={park:'Đỗ xe',pickup:'Lấy xe',leisure:'Giải trí',visit:'Ghé cửa hàng',exit:'Rời thành phố',study:'Đi học',collect:'Thu rác',unload:'Đổ rác',aid:'Đón',admit:'Điều trị',discharge:'Trả về',rescue:'Dập lửa',patrol:'Xử lý',load:'Lấy hàng',work:'Đi làm',shop:'Mua đồ',home:'Về nhà',return:'Về bãi',bus:'Trạm',board:'Ra trạm',ride:'Đi buýt',export:'Xuất hàng',drop:'Giao hàng'}
   const preview=previewStage!==null&&m.places.get(v.plan[previewStage].id)
   const stops=$('tripStages')
   const key=[v.id,v.stage,finished,previewStage].join('/')
   if(stops.dataset.key!==key){
    stops.dataset.key=key
    stops.innerHTML=v.plan.map((step,i)=>{
    const name=step.task==='drop'?'Giao '+i:step.task==='bus'?'Trạm '+(i+1):labels[step.task]
    return '<button data-stage="'+i+'" aria-pressed="'+(previewStage===i)+'" class="'+(finished||i<v.stage?'passed':i===v.stage?'current':'')+'">'+(finished||i<v.stage?'✓ ':'')+name+'</button>'
    }).join('')
    Array.from(stops.children).forEach((el,i)=>el.title=m.places.get(v.plan[i].id)?.name||'Mất kết nối')
   }
   const detail=v.kind==='regional'?v.units+(v.merchant==='haul'?' kiện hàng':' người'):
    v.special==='garbage'?Math.round(v.cargo)+' / 800 kg':
    v.kind==='civic'?(v.response!=null?'Tiếp cận sau '+Math.round(v.response)+' giây':v.state==='queue'?'Chờ lối ra':v.state==='blocked'?'Chờ đường':v.task==='return'?'Về trạm':'Đang đến hiện trường')+(v.patient!=null?' · '+personName(v.patient):''):
    v.kind==='freight'?'Đơn #'+v.order+' · '+v.cargo+'/'+v.units+' kiện trên xe · '+cargoName(v):
    p?personName(p.id)+' · '+fmt(p.cash*1000)+' ₫ · '+Math.round(p.health)+'% sức khỏe · Bậc '+p.education:
    'Xe buýt · '+[...m.tracks.values()].filter(w=>w.state==='riding'&&w.boarded===v.id).length+' khách'
   const log=$('tripLog')
   const last=v.history.at(-1)
   log.textContent=detail+' · '+Math.round(v.distance)+' m'
   if(v.kind==='freight'&&m.stock.has(v.dest.id))log.textContent+=' · Kho '+m.stock.get(v.dest.id)
   const row=document.createElement('small')
   row.textContent=preview?'Điểm '+(previewStage+1)+' · '+preview.name:last?.[1]||'Chạm vào từng chặng để xem địa điểm'
   log.append(row)
   help=status(v)+(waiting&&v.task==='work'?' · Tan ca '+minute(v.shiftEnd%1*24):
    waiting?' · '+Math.ceil(v.remaining)+' giây':v.state==='blocked'?' · Giữ nguyên chuyến':'')
   action=finished?'Tổng quan':follow?'Bỏ theo dõi':mode==='people'?'Theo người':'Theo xe'
  }else if(mode==='map'){
   if(chosen)body=article(chosen.kind.name+' · '+classes[band(chosen)],'Đoạn '+(chosen.id+1)+' · '+chosen.count+' xe · '+(chosen.count?Math.round(chosen.mean)+' km/h':'Chưa có xe'))
   else body=numbers(['Đoạn đường',m.map.links.length],['Đang ùn tắc',m.slow||0],['Xe đang chạy',m.cars.filter(v=>v.speed>.2).length])
   help=chosen?congestion(chosen):'Chạm vào một đoạn đường để xem tốc độ trung bình.';action='Đông nhất'
  }else if(mode==='people'){
   if(resident){
    const p=resident
    const activity=status(p.trip)
    body=article(personName(p.id)+' · '+p.age+' tuổi · '+activity,p.home.name+' → '+(p.work?.name||(p.age<18?'Chưa đến tuổi lao động':p.age>63?'Nghỉ hưu':'Tìm việc')))
    help='Ví '+fmt(p.cash*1000)+' ₫ · Sức khỏe '+Math.round(p.health)+'% · Học vấn bậc '+p.education
   }else{
    body=numbers(['Dân số',m.pop],['Có việc làm',m.employed],['Tìm việc',m.unemployed])
    help=fmt(t.shifts)+' ca làm xong · '+t.home+' lượt về nhà · '+m.walkers.length+' đi bộ'
   }
   action=m.pop?'Xem cư dân':'Quy hoạch'
  }else if(mode==='cargo'){
   body=numbers(['Đã giao',t.delivered],['Nhập',t.imports],['Xuất',t.exports],['Đã bán',t.sold])
   help=m.shops.length?t.orders+' đơn xong · '+m.shortage+' cửa hàng hết hàng · Đơn vị kiện':'Quy hoạch đất công nghiệp và thương mại.'
   action=candidates().length?'Xe hàng':'Quy hoạch'
  }else if(mode==='rules'){
   const nodes=m.map.nodes.filter(n=>n.links.length>=3)
   body=numbers(['Đèn',nodes.filter(n=>n.rule==='signal').length],['Vòng xuyến',nodes.filter(n=>n.rule==='circle').length],['Một chiều',m.map.links.filter(l=>l.one).length])
   help=reg==='one'?'Chạm đoạn đường để đổi lần lượt chiều đi, chiều về và hai chiều.':'Chạm ngã ba hoặc ngã tư để đặt '+rules[reg].toLowerCase()+'.'
   action='Xây đường'
  }else{
   body=numbers(['Dân số',m.pop],['Trên đường',n],['Đang chạy',m.cars.filter(v=>v.speed>.2).length],['Đi bộ',m.walkers.length])
   help=n?'Chạm vào xe hoặc chọn một nhóm để theo dõi.':'Xây khu dân cư và nơi làm việc, rồi cho thời gian chạy.'
   action=n?'Chọn xe':'Quy hoạch'
  }
  info.innerHTML=body;hint.textContent=help;next.textContent=action
 }
 function nearest(p){
  let l,best=Infinity
  for(const link of sim.map.links){
   const {gap}=nearestPoint(link,p)
   if(gap<best){l=link;best=gap}
  }
  return l&&best<l.kind.width*.5+Math.max(4,state.dist*18)?l:null
 }
 function handle(e){
  if(!active||!sim.map.links.length)return
  const h=hit(e);if(!h)return
  const p={x:h.x*1000,z:h.z*1000}
  if(desk.active)return desk.handle(p)
  if(market.handle(p)||life.handle(p))return
  if(mode==='rules'){
   if(reg==='one'){
    const l=nearest(p)
    if(!l)return notify('Chạm gần tim đường hơn')
    const dir=l.one===1?-1:l.one===-1?0:1
    city.regulate(l.id,null,dir)
    notify(dir?'Một chiều · Theo mũi tên':'Đường hai chiều')
   }else{
    const n=sim.map.nodes.filter(n=>n.links.length>=3).sort((a,b)=>distance(a,p)-distance(b,p))[0]
    if(!n||distance(n,p)>Math.max(13,state.dist*32))return notify('Chạm vào giữa nút giao')
    if((reg==='circle'||reg==='turn')&&n.radius<2)return notify('Nút giao quá hẹp để quay đầu')
    const control=city.controls[n.id]===reg?'auto':reg
    city.regulate(null,n.id,control)
    notify(control==='auto'?'Đã khôi phục chế độ tự động':rules[reg])
   }
   sim.sync();clear();save()
  }else if(mode==='map')chosen=nearest(p)
  else if(mode==='people'&&!sim.tracks.size){
   let gap=Infinity
   for(const person of sim.residents){
    const d=distance(person.home.site,p)
    if(d<gap){gap=d;resident=person}
   }
  }else{
   let best=e.pointerType==='touch'?29:17,v
   const vec=new T.Vector3()
   for(const o of candidates()){
    const q=o.pos
    if(cam){
     vec.set(q.x/1000,(worldY(q)+.96)/1000,q.z/1000).project(cam)
     if(vec.z>1||vec.z<0)continue
     const gap=Math.hypot((vec.x+1)*innerWidth/2-e.clientX,(1-vec.y)*innerHeight/2-e.clientY)
     if(gap<best){best=gap;v=o}
    }else if(distance(p,q)<best){best=distance(p,q);v=o}
   }
   if(v)inspect(v)
   else if(mode==='people'){
    clear()
    let gap=Infinity
    for(const person of sim.residents){
     const d=distance(person.home.site,p)
     if(d<gap){gap=d;resident=person}
    }
    if(resident?.trip)inspect(resident.trip)
   }else clear()
  }
  uiKey='';updateUI()
 }
 let scale=1,pending=0
 function worldY(p){return (p.y+.19)*scale+.12}
 function update(dt,amp,hidden){
  scale=amp
  // Batch distant simulation frames without skipping trips or accumulating paused time.
  if(!dt||!city.rate||city.epoch!==sim.epoch)pending=0
  if(city.rate)pending+=dt*city.rate
  const coarse=state.dist>1.5
  if(pending>=(coarse?.085:.03)||!dt||!city.rate||city.epoch!==sim.epoch||city.network!==sim.network){
   sim.advance(city.rate?pending/city.rate:0,coarse);pending=0
  }
  if(sim.epoch!==lastEpoch){lastEpoch=sim.epoch;clear();life.reset(active?mode:null)}
  if(active)updateUI()
  if(follow&&selected){
   const pad=target.dist*(innerHeight<900?.115:.06)
   target.x=selected.pos.x*.001+Math.sin(target.yaw||0)*pad
   target.z=selected.pos.z*.001+Math.cos(target.yaw||0)*pad
  }
  $('tripPin').hidden=true
  const preview=selected&&previewStage!==null&&sim.places.get(selected.plan[previewStage].id)
  if(active&&selected&&cam&&!hidden){
   const p=preview?preview.point:selected.pos,pin=$('tripPin')
   const q=new T.Vector3(p.x*.001,(worldY(p)+(selected.walk?2:3))*.001,p.z*.001).project(cam)
   if(Math.abs(q.x)<1&&Math.abs(q.y)<1&&q.z<1){
    pin.hidden=false
    pin.style.left=(q.x+1)*50+'%'
    pin.style.top=(1-q.y)*50+'%'
    pin.textContent=preview?preview.name:status(selected)
   }
  }
  const pins=$('accessPins')
  let num=0
  if(active&&cam&&!hidden&&state.dist<1.5&&['transit','parking'].includes(mode)){
   const list=mode==='transit'?sim.stops:sim.parks.filter(a=>a.capacity>1)
   for(const a of list){
    const p=a.point
    const q=new T.Vector3(p.x*.001,(worldY(p)+1.7)*.001,p.z*.001).project(cam)
    if(q.z<0||q.z>1||Math.abs(q.x)>1||Math.abs(q.y)>1)continue
    const pin=pins.children[num++]||pins.appendChild(document.createElement('span'))
    const order=sim.routeDraft.indexOf(a.id)
    pin.style.left=(q.x+1)*50+'%';pin.style.top=(1-q.y)*50+'%'
    pin.className=order>=0?'draft':''
    const text=order>=0?String(order+1):a.bus?'B':'P '+(a.capacity-(sim.occupied.get(a.id)||0))
    if(pin.textContent!==text)pin.textContent=text
   }
  }
  while(pins.childElementCount>num)pins.lastChild.remove()
  const heat=active&&mode==='map',q=+$('quality').value
  const show=sim.map.links.length&&!hidden&&(state.dist<12)
  if(!show){
   const was=!!root.parent
   if(was)root.removeFromParent()
   lastDraw='';return was
  }
  if(!root.parent)scene.add(root)
  const frame=Math.floor(sim.time*[12,20,30][q])
  const k=[frame,city.rev,state.dist.toFixed(4),Math.round(state.x*100),Math.round(state.z*100),amp,heat,selected?.id,q,market.layer,sim.routeDraft?.join()].join('/')
  if(k===lastDraw)return false
  lastDraw=k
  const detail=Math.min(q,state.dist<.16?2:state.dist<.43?1:0)
  drawTrade(sim,amp,market.layer)
  street(sim,state,amp,heat,selected,detail)
  const cars=[],walk=[],publicCars=[],focus=center()
  const far=state.dist>[.44,.67,.94][q],simpleWalk=state.dist>[.20,.34,.48][q]
  const dots=[],range=Math.max(120,state.dist*1000*Math.max(1.35,innerWidth/innerHeight))
  if(far||heat)for(const v of sim.cars){
   const p=v.pos
   if(distance(p,focus)<=range)dots.push({id:v.id,model:v.model,special:v.special,pos:p,width:v.width,length:v.length,x:p.x,y:worldY(p)+(heat?.95:0),z:p.z})
  }
  if(!heat){
   const used=new Set(),slots=new Map()
   if(!far)for(const v of sim.tracks.values()){
    if(v.parked&&v.walk&&distance(v.parked,focus)<range){
     const a=sim.places.get(v.bay)
     if(a?.kind==='curb')cars.push({...v.parked,id:v.id,model:v.model,y:worldY(v.parked),distance:0})
     if(a?.kind==='lot'){
      const index=slots.get(a.id)||0,l=sim.map.links[a.edge]
      slots.set(a.id,index+1)
      const p=sample(l,a.d+(index%8-3.5)*2.4,a.side*(l.kind.width/2+(index<8?3:13)))
      cars.push({...p,id:v.id,model:v.model,y:worldY(p)+.35,yaw:p.yaw+a.side*Math.PI/2,distance:0})
     }
    }
    if(v.walk||v.state==='done')continue
    if(!v.special&&!['drive','leaving','parking'].includes(v.state)&&v!==selected){
     const id=Math.round(v.pos.x/3)+'/'+Math.round(v.pos.z/3)
     if(used.has(id))continue
     used.add(id)
    }
    const p=v.pos
    if(distance(p,focus)>range)continue
    if(v.special){
     publicCars.push({id:v.id,kind:v.special,x:p.x,y:worldY(p),z:p.z,yaw:p.yaw,pitch:p.pitch*amp,distance:v.distance,working:v.state==='service'&&!['return','study','admit'].includes(v.task),urgent:v.urgent})
     continue
    }
    cars.push({id:v.id,model:v.model,x:p.x,y:worldY(p),z:p.z,yaw:p.yaw,pitch:Math.atan(Math.tan(p.pitch)*amp),distance:v.distance,turn:v.turn,brake:v.brake,night:sim.night})
   }
   if(state.dist<[.9,1.35,1.85][q])for(const w of sim.tracks.values()){
    if(!w.walk||!['walk','waiting','blocked'].includes(w.state))continue
    const p=w.pos
    if(distance(p,focus)>range)continue
    const id=w.person?.id??w.id
    const side=w.state==='walk'?(.12+(id%11)*.023)*Math.min(1,w.u/2,(w.total-w.u)/2):0
    walk.push({id,age:w.age,x:p.x-Math.cos(p.yaw)*side,y:worldY(p)+.016,z:p.z+Math.sin(p.yaw)*side,
     yaw:p.yaw,distance:w.distance,waiting:w.waiting||w.state!=='walk'})
   }
  }
  distant(dots,simpleWalk?walk:[],state.dist)
  civicVehicles(publicCars,sim.time);fleet(cars,detail);people(simpleWalk?[]:walk,detail)
  return true
 }
 return {sim,update,open,track(v){open(true);if(v.person)setMode('people');inspect(v);follow=true;updateUI()},get active(){return active},
  down(e){tap=e.isPrimary!==false&&e.button===0?e:null},
  move(e){if(tap&&Math.hypot(e.clientX-tap.clientX,e.clientY-tap.clientY)>6){tap=null;follow=false}},
  end(e){if(tap?.pointerId===e.pointerId&&e.type==='pointerup')handle(e);tap=null}}
}
