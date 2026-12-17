import {approachEnd,defaultMasks,report,signalClock} from './traffic-rules.js'
import {lightState,nearestPoint,place} from './lanes.js'
const $=id=>document.getElementById(id)
const button=(id,text)=>'<button id="'+id+'">'+text+'</button>'
const check=(id,text,on)=>'<label><input id="'+id+'" type="checkbox" '+(on?'checked':'')+'>'+text+'</label>'
const number=(id,n,min,max)=>'<input type="number" inputmode="numeric" id="'+id+'" min="'+min+'" max="'+max+'" value="'+n+'">'
const hours=n=>Array.from({length:24},(_,i)=>'<option value="'+i+'" '+(i===n?'selected':'')+'>'+String(i).padStart(2,'0')+'h</option>').join('')
const directions=['Bắc','Đông Bắc','Đông','Đông Nam','Nam','Tây Nam','Tây','Tây Bắc']
const heading=a=>directions[(Math.round(Math.atan2(a.to.x-a.from.x,a.from.z-a.to.z)*4/Math.PI)+8)%8]
export function regulationPanel(m,{fly,save,notify,undo,back,dirty}){
 const city=m.city,desk=$('controlDesk')
 let a,tab=0,masks,policy,timing,active=false
 const setLane=i=>{m.focusLane=i;dirty()}
 function close(){
  active=false;desk.hidden=true
  $('flowPanel').classList.remove('directing')
  m.focusArc=null;setLane(null)
 }
 function select(arc,move=false){
  if(!arc)return
  a=arc
  m.focusArc=a
  const l=a.link,n=a.to
  policy=structuredClone(city.roads[l.id].traffic||{})
  masks=policy[approachEnd(a)]?.length===l.lanes?[...policy[approachEnd(a)]]:defaultMasks(a)
  timing=undefined
  setLane(null)
  if(move)fly(place(a,Math.max(0,a.len-Math.min(35,a.len*.5)),0),.183)
  render()
 }
 function top(){
  const pool=m.map.arcs.filter(b=>b.to.links.length>=3)
  return (pool.length?pool:[...m.map.arcs]).sort((b,c)=>score(c)-score(b))[0]
 }
 const score=b=>(b.link.collision?1000:0)+(b.waiting||0)*10+b.link.load+(b.maxWait||0)*.1
 function open(){
  active=true;desk.hidden=false
  $('flowPanel').classList.add('directing')
  $('flowPanel').scrollTop=0
  tab=0
  const b=top()
  if(b)select(b,true)
  else{
   a=null;desk.innerHTML='<p>Chưa có tuyến xe cơ giới.</p>'+button('deskBack','Quay lại')
   $('deskBack').onclick=back
  }
 }
 function handle(p){
  let best=Infinity,pick
  for(const l of m.map.links){
   if(!l.arcs.length)continue
   const q=nearestPoint(l,p)
   if(q.gap>Math.max(18,l.kind.width*.7))continue
   for(const b of l.arcs){
    const cost=q.gap+.05*(b.sign>0?l.len-q.d:q.d)
    if(cost<best){best=cost;pick=b}
   }
  }
  if(!pick)return notify('Chạm gần đầu đoạn đi vào nút giao')
  select(pick)
 }
 function render(){
  const l=a.link,n=a.to,key=approachEnd(a)
  const laneTab=n.links.length>=3&&a.exits
  const title=l.kind.name+' #'+(l.id+1)+' · '+heading(a)
  const alt=l.arcs.find(b=>b!==a)
  const sources=n.links.flatMap(i=>m.map.links[i].arcs.filter(b=>b.to===n))
  desk.innerHTML='<header>'+button('deskBack','‹ Điều tiết')+'<b>'+title+'</b>'+button('deskFlip','Đảo hướng')+'</header>'+
   '<nav>'+['Phân làn','Pha đèn','Đoạn đường','Theo dõi'].map((name,i)=>'<button data-desk="'+i+'" aria-pressed="'+(i===tab)+'">'+name+'</button>').join('')+'</nav>'+
   '<div id="deskStats"></div><div id="deskBody"></div><div id="deskFoot">'+button('deskUndo','Hoàn tác')+button('deskNext','Nhánh khác')+button('deskReset','Mặc định')+button('deskApply','Áp dụng')+'</div>'
  $('deskBack').onclick=back
  $('deskFlip').disabled=!alt
  $('deskFlip').onclick=()=>select(alt,true)
  $('deskNext').disabled=sources.length<2
  $('deskNext').onclick=()=>select(sources[(sources.indexOf(a)+1)%sources.length],true)
  for(const b of desk.querySelectorAll('[data-desk]'))b.onclick=()=>{tab=+b.dataset.desk;select(a)}
  const body=$('deskBody')
  $('deskUndo').disabled=!city.history.at(-1)?.policy
  $('deskUndo').onclick=()=>{undo(false);m.sync();select(a)}
  $('deskReset').hidden=$('deskApply').hidden=tab===3||tab===0&&!laneTab||tab===1&&n.rule!=='signal'
  function apply(){
   if(policy.rest&&(l.custom||l.pts.some(p=>p.wet)))return notify('Chọn đoạn cao tốc trên đất liền để đặt trạm nghỉ')
   if(!city.trafficPlan(l.id,policy,n.id,timing))return notify('Chưa có thay đổi')
   m.sync();save();select(a)
   const waiting=m.cars.filter(v=>v.held).length
   notify(waiting?waiting+' xe đang chờ đường hợp lệ':'Đã áp dụng quy định')
  }
  const uKey=a.sign>0?'noUEnd':'noUStart'
  $('deskReset').onclick=()=>{
   if(tab===0){delete policy[key];delete policy[uKey]}
   if(tab===1)timing=null
   if(tab===2)for(const k of ['limit','priority','closed','noParking','local','hours','toll','rest'])delete policy[k]
   apply()
  }
  if(!tab){
   if(!laneTab)body.innerHTML='<p>Chạm đầu đường đi vào giao lộ hoặc đảo hướng để chọn nút có ít nhất ba nhánh.</p>'
   else{
    body.innerHTML='<p>Chạm đoạn vào nút. Làn 1 ở bên trái theo chiều xe chạy.</p><div id="laneMatrix">'+masks.map((mask,i)=>
     '<div><button data-lane="'+i+'">Làn '+(i+1)+'</button>'+['↰ Trái','↑ Thẳng','↱ Phải'].map((label,j)=>
      '<button data-row="'+i+'" data-bit="'+(1<<j)+'" aria-pressed="'+!!(mask&(1<<j))+'" '+(a.exits&(1<<j)?'':'disabled')+'>'+label+'</button>').join('')+'</div>').join('')+'</div>'+
     (n.uturn?check('banU','Cấm quay đầu',policy[uKey]):'<small>Quay đầu đang bị cấm tại nút này.</small>')
    for(const b of body.querySelectorAll('[data-row]'))b.onclick=()=>{
     const i=+b.dataset.row
     setLane(i)
     masks[i]^=+b.dataset.bit
     b.setAttribute('aria-pressed',!!(masks[i]&+b.dataset.bit))
    }
    for(const b of body.querySelectorAll('[data-lane]'))b.onclick=()=>setLane(+b.dataset.lane)
    $('deskApply').onclick=()=>{
     if(masks.some(mask=>!(mask&a.exits)))return notify('Mỗi làn cần ít nhất một hướng hợp lệ')
     policy[key]=masks.map(mask=>mask&a.exits)
     if(n.uturn)policy[uKey]=$('banU').checked
     apply()
    }
   }
  }else if(tab===1){
   if(n.rule!=='signal')body.innerHTML='<p>Nút này chưa có đèn. Quay lại Điều tiết, chọn Đèn rồi chạm giữa nút.</p>'
   else{
    const t=n.timing||{cycle:n.cycle,split:n.split??(n.trunk?22:11),red:1,amber:[2,2],offset:n.delay}
    body.innerHTML='<p>Hướng đã chọn thuộc pha '+(n.axes.get(l.id)?'B':'A')+' · '+(n.fixed?'Cố định':'Tự thích nghi')+' · Giây</p>'+
     '<div id="phaseGrid"><b>Pha</b><b>Xanh</b><b>Vàng</b><b>Đỏ</b>'+
     [0,1].map(i=>'<b>'+(i?'B':'A')+'</b>'+number('green'+i,(i?t.cycle-t.split:t.split)-t.amber[i]-t.red,6,65)+number('amber'+i,t.amber[i],1,6)+'<output id="red'+i+'"></output>').join('')+'</div>'+
     '<div class="roadLine">Cùng đỏ '+number('clearTime',t.red,1,5)+' Độ lệch '+number('phaseOffset',t.offset,0,159)+'<b id="cycleTime"></b></div><div id="phaseBar"></div><small>Đỏ mỗi hướng gồm pha đối diện và khoảng an toàn. Mặc định bật lại chế độ tự thích nghi.</small>'
    function read(){
     const green=[+$('green0').value,+$('green1').value],amber=[+$('amber0').value,+$('amber1').value],red=+$('clearTime').value,offset=+$('phaseOffset').value
     const split=green[0]+amber[0]+red,cycle=split+green[1]+amber[1]+red
     for(const i of [0,1])$('red'+i).value=cycle-green[i]-amber[i]+' s'
     $('cycleTime').textContent=cycle+' s'
     $('phaseBar').innerHTML=[...green.flatMap((g,i)=>[g,amber[i],red])].map(w=>'<i style="flex:'+Math.max(0,w)+'"></i>').join('')
     return {cycle,split,red,amber,offset}
    }
    body.oninput=read;read()
    $('deskApply').onclick=()=>{
     if([...body.querySelectorAll('input')].some(b=>!b.value||!b.checkValidity()))return notify('Xanh 6–65 s · Vàng 1–6 s · Cùng đỏ 1–5 s')
     timing=read()
     if(timing.offset>=timing.cycle)return notify('Độ lệch phải nhỏ hơn chu kỳ')
     apply()
    }
   }
  }else if(tab===2){
   const [from,to]=policy.hours||[7,9],max=l.kind.speed
   body.innerHTML='<div class="roadLine">Giới hạn '+number('limitKmh',policy.limit??max,10,max)+' km/h · Tối đa '+max+'</div>'+
    '<div id="edgeRules">'+check('priority','Đường ưu tiên',policy.priority)+check('closed','Tạm đóng đường',policy.closed)+
    (!l.kind.fast?check('noParking','Cấm đỗ ven đường',policy.noParking):'')+
    (l.kind.highway?check('toll','Trạm thu phí',policy.toll)+check('rest','Trạm dừng nghỉ',policy.rest):'')+'</div>'+
    '<div class="roadLine">'+check('local','Cấm tải',policy.local)+'<select id="banFrom" aria-label="Bắt đầu">'+hours(from)+'</select> đến <select id="banTo" aria-label="Kết thúc">'+hours(to)+'</select></div>'+
    '<small>Hai giờ trùng nhau áp dụng cả ngày. Áp dụng cho cả hai chiều.</small>'
   $('deskApply').onclick=()=>{
    if(!$('limitKmh').value||!$('limitKmh').checkValidity())return notify('Chọn từ 10 đến '+max+' km/h')
    if(+$('limitKmh').value===max)delete policy.limit
    else policy.limit=+$('limitKmh').value
    for(const k of ['priority','closed','noParking','local','toll','rest']){
     if($(k)?.checked)policy[k]=true
     else delete policy[k]
    }
    if(policy.rest&&l.len<170||policy.toll&&l.len<75||policy.toll&&policy.rest&&l.len<260)return notify('Cần 75 m cho trạm phí, 170 m cho trạm nghỉ hoặc 260 m cho cả hai')
    if(policy.local)policy.hours=[+$('banFrom').value,+$('banTo').value]
    else delete policy.hours
    apply()
   }
  }else{
   body.innerHTML='<div id="lastPlan"></div>'+button('worstQueue','Tới hàng chờ dài nhất')+button('crashSpot','Tới tai nạn')+'<p>Chọn Đoạn đường để tạm đóng hoặc mở lại tuyến. Xe sẽ tìm lối khác nếu có.</p>'
   $('worstQueue').onclick=()=>select(top(),true)
   $('crashSpot').onclick=()=>{
    const b=m.map.arcs.find(b=>b.link.collision)
    if(!b)return notify('Hiện không có tai nạn')
    select(b,true)
   }
  }
  update()
 }
 function update(){
  if(!active||!a)return
  const l=a.link,n=a.to,s=report(a,m.time)
  const light=lightState(n,l.id,m.time),g=signalClock(n,m.time)
  const text=l.closed?'Đã đóng':l.collision?'Tai nạn':light==='free'?l.kind.highway?'Cao tốc':'Không đèn':n.priority?.until>m.time?'Ưu tiên cứu hộ':({red:'Đỏ',green:'Xanh',amber:'Vàng'})[light]+' · Pha '+(g.axis?'B':'A')+' · '+Math.ceil(g.remaining)+' s'
  $('deskStats').innerHTML='<b class="'+light+'">'+text+'</b><span>'+s.waiting+' xe chờ</span><span>'+s.count+' lượt / 60 s</span>'
  if(tab===3){
   const last=a.previous
   $('lastPlan').textContent='Tốc độ đoạn '+Math.round(l.mean??l.speedLimit)+' km/h · Chờ tại vạch '+s.delay+' s/xe'+(l.policy.toll?' · Phí thu '+Math.round((l.collected||0)*1000)+' nghìn ₫':'')+(last?' · Trước chỉnh '+last.count+' lượt, '+last.delay+' s/xe':'')
  }
 }
 return {open,close,handle,update,get active(){return active}}
}
