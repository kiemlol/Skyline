const $=id=>document.getElementById(id)
const key='danang-land-v2'
const instructions={
 up:'Kéo để nâng đất. Giữ phím cách khi kéo để di chuyển.',
 down:'Hạ đất dưới 0 m để tạo vùng nước.',
 flat:'Kéo từ điểm có độ cao bạn muốn giữ.',
 smooth:'Quét nhiều lần để làm dịu các sườn dốc.',
 lake:'Chạm để đào hồ, kéo thành đường để đào kênh.',
 restore:'Quét để trả đất và nước về địa hình ban đầu.'
}
export function editing(field,u,hit,zoomTo,refreshMap,cityIO){
 let active=false,action='up',showGrid=false,showBed=false,light=0
 let pointer=null,last=null,toast,timer,dirty=false
 const canvas=$('view')
 function notify(msg){
  $('notice').textContent=msg;$('notice').hidden=false
  clearTimeout(toast);toast=setTimeout(()=>$('notice').hidden=true,2400)
 }
 function sync(){
  $('undo').disabled=!field.undoStack.length
  $('redo').disabled=!field.redoStack.length
  $('saved').textContent=dirty?'Đang lưu…':'Tự lưu trên thiết bị này'
  refreshMap()
 }
 function save(){
  clearTimeout(timer)
  if(cityIO){
   dirty=false
   if(cityIO.demo){$('saved').textContent='Bản thử · Chỉ lưu bằng tệp JSON';return}
   cityIO.save().then(ok=>$('saved').textContent=ok?'Đã lưu thành phố':'Không thể lưu. Hãy tải tệp JSON.')
   return
  }
  try{
   localStorage.setItem(key,field.serialize())
   dirty=false
   $('saved').textContent='Đã lưu trên thiết bị này'
  }catch{
   $('saved').textContent='Không thể lưu cục bộ. Hãy tải tệp JSON.'
  }
 }
 function changed(){
  cityIO?.landChanged()
  dirty=true
  sync();clearTimeout(timer);timer=setTimeout(save,450)
 }
 if(!cityIO)try{const data=localStorage.getItem(key);if(data)field.load(data)}catch{notify('Không thể mở bản lưu trên thiết bị.')}
 sync()
 window.onpagehide=()=>{finish();if(dirty)save()}
 $('save').onclick=()=>{save();if(!dirty&&!cityIO)notify('Đã lưu địa hình')}
 $('export').onclick=()=>{
  if(cityIO)return cityIO.download()
  const el=document.createElement('a')
  el.download='dia-hinh-da-nang.json'
  el.href=URL.createObjectURL(new Blob([field.serialize()],{type:'application/json'}))
  el.click();setTimeout(()=>URL.revokeObjectURL(el.href),2000)
 }
 $('import').onclick=()=>cityIO?cityIO.open():$('file').click()
 $('file').onchange=async e=>{
  const f=e.target.files[0];e.target.value=''
  if(!f||!confirm('Thay bản đồ đang chỉnh bằng dữ liệu từ tệp này?'))return
  try{field.load(await f.text());changed();notify('Đã mở địa hình')}catch{notify('Không thể đọc tệp địa hình')}
 }
 function undo(redo){finish();field.undo(redo);changed()}
 $('undo').onclick=()=>undo(false);$('redo').onclick=()=>undo(true)
 const tools=[...$('brushes').children]
 function select(b){
  action=b.dataset.action
  tools.forEach(el=>el.classList.toggle('selected',el===b))
  $('instruction').textContent=instructions[action]
  $('amount').hidden=!['lake','up','down'].includes(action)
  $('stepLabel').textContent=action==='lake'?'Độ sâu':'Mỗi lượt'
 }
 tools.forEach(b=>b.onclick=()=>select(b))
 select(tools[0])
 $('radius').oninput=()=>$('radVal').value=$('radius').value+' m'
 $('step').oninput=()=>$('stepVal').value=$('step').value+' m'
 function toggle(v){
  finish()
  if(v)cityIO?.closeTool()
  active=v
  $('editor').hidden=!active
  $('edit').setAttribute('aria-expanded',active)
  canvas.classList.toggle('paint',active)
  if(active)zoomTo(3.8)
 }
 $('edit').onclick=()=>toggle(!active)
 $('closeEdit').onclick=()=>toggle(false)
 $('grid').onclick=()=>{
  showGrid=!showGrid
  $('grid').setAttribute('aria-pressed',showGrid)
 }
 $('bed').onclick=()=>{
  showBed=!showBed
  $('bed').setAttribute('aria-pressed',showBed)
  notify(showBed?'Đang xem độ sâu mô phỏng':'Đã hiện mặt nước')
 }
 const icons=$('sunlight').querySelectorAll('svg')
 function day(i){
  light=[0,-1,1][i]
  icons.forEach((el,k)=>{if(k<3)el.style.display=k===i?'':'none'})
  $('sunlight').querySelector('span').textContent=$('skyMenu').children[i].textContent
  $('skyMenu').hidden=true
 }
 day(0)
 $('sunlight').onclick=()=>$('skyMenu').hidden=!$('skyMenu').hidden
 Array.from($('skyMenu').children).forEach((el,i)=>el.onclick=()=>day(i))
 document.addEventListener('pointerdown',e=>{if(!e.target.closest('#skyMenu,#sunlight'))$('skyMenu').hidden=true})
 let pan=false
 window.addEventListener('keydown',e=>{
  if(document.querySelector('dialog[open]'))return
  if(e.code==='Space'&&active){e.preventDefault();pan=true}
  if(e.key==='Escape'){toggle(false);$('skyMenu').hidden=true}
  if(active&&(e.ctrlKey||e.metaKey)&&['z','y'].includes(e.key.toLowerCase())){
   e.preventDefault();undo(e.shiftKey||e.key.toLowerCase()==='y')
  }
 })
 window.addEventListener('keyup',e=>{if(e.code==='Space')pan=false})
 window.addEventListener('blur',()=>{finish();pan=false})
 function finish(){
  if(pointer===null)return
  pointer=null;last=null;field.end();changed()
 }
 function draw(p){
  const r=+$('radius').value,step=+$('step').value
  const len=last?Math.hypot(p.x-last.x,p.z-last.z):0
  if(last&&len<r*.00023)return
  const count=Math.min(80,Math.max(1,Math.ceil(len/(r*.00036))))
  for(let i=1;i<=count;i++){
   const t=i/count
   field.stamp(last?last.x+(p.x-last.x)*t:p.x,last?last.z+(p.z-last.z)*t:p.z,r,step,action)
  }
  last=p
  if(field.blocked){notify('Giữ nguyên nền đường. Phá dỡ đường trước khi sửa đất tại đây.');field.blocked=false}
 }
 function down(e){
  if(pointer!==null){finish();return false}
  if(!active||pan||e.button!==0||e.shiftKey||!e.isPrimary)return false
  const p=hit(e)
  if(Math.max(Math.abs(p.x),Math.abs(p.z))>32.68)return false
  pointer=e.pointerId;field.begin(p.x,p.z);draw(p)
  return true
 }
 function move(e){
  if(e.pointerId!==pointer)return false
  draw(hit(e));return true
 }
 function end(e){if(e.pointerId===pointer)finish()}
 function update(dist,cursor,center){
  const cell=dist<.6?16:dist<1.6?32:dist<4?64:dist<10?128:dist<24?256:512
  u.gridSize.value=showGrid?cell/1000:0
  u.bed.value=+showBed
  u.mist.value=+$('mist').checked
  u.light.value=light
  const loc=cursor?hit(cursor):center
  u.brush.value.set(loc.x,loc.z,active&&cursor?+$('radius').value/1000:0)
  $('readout').hidden=!(active||showGrid||showBed)
  if(!$('readout').hidden){
   const alt=field.sample(loc.x,loc.z)*1000
   const slope=field.sample(loc.x,loc.z,true)
   const area=alt<0?'Nước':slope>15?'Đất dốc':'Đất'
   $('readout').textContent=(showGrid?'Ô '+cell+' m   ·   ':'')+area+'   ·   '+alt.toFixed(1)+' m   ·   '+slope.toFixed(1)+'°'
  }
  return {painting:pointer!==null,active,showBed}
 }
 return {down,move,end,update,notify,close(){toggle(false)},get active(){return active},sync}
}
