import {goods,profit,rate,report,sectors,sector,needs,demand} from './market.js'
import {buildHub,cargoName,hubs} from './logistics.js'
import {layers} from './trade-view.js'
import {distance} from './roads.js'
import {loan} from './utilities.js'
const fmt=n=>Math.round(n).toLocaleString('vi-VN')
const money=n=>Math.abs(n)>=1000?(n/1000).toLocaleString('vi-VN',{maximumFractionDigits:2})+' tr':fmt(n)+' k'
const button=(op,label,on=false)=>'<button data-market="'+op+'" aria-pressed="'+on+'">'+label+'</button>'
const row=(...cells)=>'<div class="econRow">'+cells.join('')+'</div>'
const block=(label,value)=>'<div><small>'+label+'</small><b>'+value+'</b></div>'
const grid=(...items)=>'<div class="econGrid">'+items.join('')+'</div>'
const pages=['Tổng quan','Công ty','Việc làm','Đất đai','Vận tải','Chính sách','Báo cáo','Bản đồ']
const metrics={gdp:'GDP ước tính',income:'Lương/người',unemployment:'Thất nghiệp',balance:'Cán cân',imports:'Nhập khẩu',exports:'Xuất khẩu'}
const durations=[1,30,365]
const labels=['Ngày','Tháng','Năm']
const bar=(name,n,c)=>'<div class="econBar"><span>'+name+'</span><i><i style="width:'+n+'%;background:'+c+'"></i></i><b>'+n+'%</b></div>'
export function historySeries(records,key,unit){
 const buckets=new Map()
 for(const d of records){
  const period=Math.floor(d.day/durations[unit])
  const b=buckets.get(period)||{period,total:0,count:0}
  b.total+=d[key];b.count++;buckets.set(period,b)
 }
 return [...buckets.values()].slice(-24).map(b=>({period:b.period,value:b.total/(['income','unemployment'].includes(key)?b.count:1)}))
}
function chart(records,key,unit){
 const series=historySeries(records,key,unit)
 const lo=Math.min(0,...series.map(s=>s.value)),hi=Math.max(0,...series.map(s=>s.value))
 const y=n=>81-(n-lo)*68/Math.max(1,hi-lo)
 const zero=y(0),step=324/series.length
 const bars=series.map(({period,value},i)=>{
  const name=labels[unit]+' '+(period+1)+' · '+(key==='unemployment'?fmt(value)+'%':money(value)+' ₫')
  return '<rect x="'+(5+step*i+step*.12)+'" y="'+Math.min(zero,y(value))+'" width="'+step*.76+'" height="'+Math.max(1,Math.abs(zero-y(value)))+'" fill="'+(value<0?'#ff8975':'#51e1bf')+'" rx="2"><title>'+name+'</title></rect>'
 }).join('')
 return '<svg class="econChart" role="img" aria-label="'+metrics[key]+'" viewBox="0 0 334 92"><path stroke="#ffffff2c" d="M4 13H330M4 47H330M4 81H330"/>'+bars+'</svg>'+
 '<div class="econLegend">'+labels[unit]+' '+(series[0].period+1)+' – '+(series.at(-1).period+1)+' · Kỳ hiện tại <b>'+(key==='unemployment'?fmt(series.at(-1).value)+'%':money(series.at(-1).value)+' ₫')+'</b></div>'
}
export function marketPanel(m,{fly,notify,save,track}){
 const root=document.getElementById('marketPanel'),nav=document.getElementById('marketTabs'),content=document.getElementById('marketContent')
 let tab=0,selected,tool='',metric='gdp',unit=0,industry=0,product=0,layer=0,prior='',epoch
 const list=()=>tab===1?m.businesses:tab===4?m.docks:tab===2?m.homes:[...m.addresses.values()].filter(a=>!a.meta)
 const pick=()=>m.addresses.get(selected)||m.docks.find(a=>a.id===selected)
 const jobs=()=>[...m.tracks.values()].filter(v=>v.kind==='freight'&&v.state!=='done')
 function reset(on){
  root.hidden=!on;tool='';prior=''
  if(m.epoch!==epoch){selected=null;epoch=m.epoch;tab=0}
  if(on)render()
 }
 function choose(i){
  tab=i;tool='';selected=null;prior='';render()
 }
 function render(){
  if(root.hidden)return
  if(epoch!==m.epoch)return reset(true)
  if(!nav.children.length)nav.innerHTML=pages.map((name,i)=>button('tab'+i,name)).join('')
  for(const [i,b] of [...nav.children].entries())b.setAttribute('aria-pressed',i===tab)
  const e=m.market,r=report(m),c=m.city,s=c.services,d=c.district
  const a=pick()||list()[0],f=a?.firm
  if(a)selected=a.id
  let html=''
  const walk=row(button('focus','Định vị'),button('next','Tiếp theo'))
  const freight=jobs()
  if(tab===0){
   html=grid(block('Dân số',fmt(m.pop)),block('Thất nghiệp',r.unemployment+'%'),block('GDP hôm nay',money(r.gdp)))
   html+='<h4>Nhu cầu quy hoạch</h4>'+needs.map((name,i)=>bar(name,i===4?d.pressure[i]:d.demand[i],['#69d68d','#6bcaff','#f6c462','#bf98fa','#ff9263'][i])).join('')
   html+='<p>'+fmt(m.businesses.length)+' doanh nghiệp · '+m.businesses.filter(a=>a.firm.closed).length+' mặt bằng trống · '+e.today.visits+' lượt khách ngoại tỉnh</p>'
  }else if(tab===1){
   if(!f)html='<p>Hãy quy hoạch khu thương mại, nhà máy hoặc văn phòng.</p>'
   else{
    const [raw,product]=goods[f.good]
    html='<h4>'+a.name+' · '+(f.closed?'Bỏ hoang':a.running===false?'Ngừng hoạt động':f.raw===0&&a.zone===6?'Thiếu nguyên liệu':'Đang hoạt động')+'</h4>'
    html+=grid(block('Vốn',money(f.cash)),block('Doanh thu',money(f.sales)),block('Lãi/lỗ hôm nay',money(profit(f))),block('Tiền lương',money(f.wages)),block('Mua hàng',money(f.purchases)),block('Vận chuyển',money(f.haul)),block('Thuê/ngày',money(a.property.rent*a.site.w*a.site.d*.4)),block('Điện nước/ngày',money(a.site.w*a.site.d*(a.zone===6?7:2)*(a.site.inService===false?.2:1))),block('Thuế',money(f.tax)))
    html+='<p>'+sectors[sector(a)]+' · '+a.hired+'/'+(a.hired+a.slots)+' nhân viên · '+(m.staff.get(a.id)||0)+' đang làm · Lương ×'+f.wage.toFixed(2)+' · Thuế '+rate(m,a)+'%</p>'
    if(a.zone!==7)html+='<p>'+(a.zone===6?raw+' × '+f.raw+' → ':'')+product+' × '+(m.stock.get(a.id)||0)+' · Đã bán '+f.sold+'</p>'
    html+='<p>Lãi/lỗ hôm qua '+money(f.last)+' · '+f.loss+' ngày lỗ liên tiếp</p>'
    html+=row(button('focus','Định vị'),button('next','Tiếp theo'),button('plant','Nhà máy'),button('related','Đơn hàng'))
   }
  }else if(tab===2){
   html=grid(block('Đang có việc',fmt(m.employed)),block('Tìm việc',fmt(m.unemployed)),block('Chỗ còn trống',fmt(Math.max(0,m.jobs-m.employed))))
   html+='<p>'+fmt(e.left)+' lượt rời thành phố vì thất nghiệp · '+fmt(m.familyBook.changes)+' lần đổi việc</p>'
   if(a){
    html+='<h4>'+a.name+'</h4><p>'+a.people+' người · '+a.idle+' tìm việc · Thu nhập bình quân '+money(a.income/Math.max(1,a.people)*1000)+' ₫/tháng</p>'+walk
   }
  }else if(tab===3){
   if(a){
    const q=a.property
    html='<h4>'+a.name+'</h4>'+grid(block('Đất · tr ₫/m²',q.land.toFixed(1)),block('Thuê/ngày',money(f?q.rent*a.site.w*a.site.d*.4:q.rent)),block('Giá trị',q.score+'/100'))
    html+='<p>Gần nước +'+q.water+' · Trường +'+10*Number(q.school)+' · Y tế +'+10*Number(q.clinic)+' · Công viên +'+14*Number(q.park)+'</p>'
    html+='<p>Ồn và ùn tắc −'+fmt(q.noise*.62)+' · Ô nhiễm −'+q.pollution+'</p>'+walk
   }else html='<p>Chưa có công trình để định giá.</p>'
   html+=button('hubpark','Xây công viên',tool==='park')
  }else if(tab===4){
   html=grid(block('Xe nhận đơn',freight.length),block('Nhập · kiện',m.totals.imports),block('Xuất · kiện',m.totals.exports))
   html+='<div class="econTools">'+Object.entries(hubs).slice(0,5).map(([k,[name]])=>button('hub'+k,name,k===tool)).join('')+button('order','Theo đơn hàng')+'</div>'
   if(a){
    html+='<h4>'+a.name+'</h4><p>'+a.hub.volume+' kiện đã xử lý · '+a.hub.stock.reduce((s,n)=>s+n,0)+' trong kho'+(a.gate?' · '+a.hub.calls+' lượt cập bến':'')+'</p>'
    html+=row(button('focus','Định vị'),button('next','Cơ sở khác'),button('related','Theo xe'))
   }
   if(e.hubs.length>m.docks.length)html+='<p class="econAlert">'+(e.hubs.length-m.docks.length)+' cơ sở mất đường kết nối</p>'
   if(!tool)html+='<p>Đặt cơ sở bên đường. Cảng cần mép nước trong 180 m. Các tuyến bên ngoài được mô phỏng theo lịch.</p>'
  }else if(tab===5&&s){
   const base=s.rates[industry===1?2:1]
   html+=grid(block('Ngân sách',money(c.cash*1000)),block('Nợ',money(s.debt*1000)),block('Bảo trì/ngày',money((c.upkeep+m.docks.reduce((n,a)=>n+hubs[a.kind][1]*.002,0))*1000)))
   html+=row(...sectors.map((n,i)=>button('sector'+i,n,i===industry)))
   if(industry===1){
    const delta=e.industryTax[product]
    html+=row(button('product',goods[product][1]+' · '+(delta>0?'+':'')+delta+' điểm %'),button('duty-','− ngành'),button('duty+','+ ngành'))
   }
   html+=row(button('personal-','−'),'<b>Thuế cá nhân '+s.rates[0]+'%</b>',button('personal+','+'))
   html+=row(button('tax-','−'),'<b>Thuế nhóm '+Math.max(0,Math.min(45,base+e.rates[industry]-(e.incentive?3:0)))+'%</b>',button('tax+','+'))
   html+=row(button('aid-','−'),'<b>Hỗ trợ '+e.aid[industry]+' k/hãng/ngày</b>',button('aid+','+'))
   html+=row(button('stim','Ưu đãi đầu tư −3 điểm %',e.incentive),button('borrow','Vay 5 tỷ'),button('repay','Trả nợ'))
   html+='<p>Thuế cộng vào mức cơ bản của Hạ tầng · Lãi nợ 0,08%/ngày</p>'
  }else if(tab===6){
   html=grid(block('Nhập',money(r.imports)),block('Xuất',money(r.exports)),block('Cán cân',money(r.balance)))
   html+='<div class="econTools">'+Object.entries(metrics).map(([k,name])=>button('graph'+k,name,metric===k)).join('')+'</div>'
   html+=chart([...e.history,r],metric,unit)+row(...labels.map((n,i)=>button('unit'+i,n,unit===i)))
  }else if(tab===7){
   html+='<div class="econTools">'+layers.map(([n],i)=>button('layer'+i,n,i===layer)).join('')+'</div>'
   html+='<div class="econLegend">'+layers[layer][1]+'<i></i>'+layers[layer][2]+'</div>'
   html+='<p>Chạm công trình để xem chi tiết. '+(layer===5?'Chỉ tô đường đang có xe chở hàng.':'Ô không có dữ liệu giữ nguyên màu.')+'</p>'
   if(layer===5)html+=button('order','Theo đơn hàng')
  }else html='<p>Bật dịch vụ thành phố để xem ngân sách.</p>'
  if(tool)html+='<p class="econAlert">'+hubs[tool][0]+' · '+fmt(hubs[tool][1])+' tr ₫ · Chạm đất trống sát đường</p>'
  if([1,2,3].includes(tab))html+='<small>Chạm công trình trên bản đồ · k = nghìn ₫ · tr = triệu ₫</small>'
  if(html!==prior){content.innerHTML=html;prior=html}
 }
 function handle(p){
  if(root.hidden)return false
  if(tool){
   const err=buildHub(m,p,tool)
   if(err)notify(err)
   else{selected=m.docks.at(-1)?.id;tab=4;notify('Đã xây '+hubs[tool][0]);tool='';save()}
  }else{
   let best,dist=48
   for(const a of [...m.docks,...m.addresses.values()]){
    if(a.meta)continue
    const delta=distance(p,a.center||a.site)
    if(delta<dist){dist=delta;best=a}
   }
   if(!best)notify('Chạm gần công trình hơn')
   else{selected=best.id;tab=best.hub?4:tab===3?3:best.firm?1:tab===2?2:3}
  }
  render();return true
 }
 root.onclick=event=>{
  const op=event.target.closest('button')?.dataset.market
  if(!op)return
  const e=m.market
  if(op.startsWith('tab'))return choose(+op.slice(3))
  if(op.startsWith('hub'))tool=tool===op.slice(3)?'':op.slice(3)
  else if(op.startsWith('layer')){layer=+op.slice(5)}
  else if(op.startsWith('sector'))industry=+op.slice(6)
  else if(op.startsWith('unit'))unit=+op.slice(4)
  else if(op.startsWith('graph'))metric=op.slice(5)
  else if(['order','related'].includes(op)){
   const v=jobs().filter(v=>op==='order'||v.plan.some(p=>p.id===selected)).sort((a,b)=>Number(b.state==='drive')-Number(a.state==='drive'))[0]
   if(v){notify('Đơn #'+v.order+' · '+cargoName(v));return track(v)}
   notify('Chưa có đơn đang vận chuyển')
  }else if(['next','focus','plant'].includes(op)){
   const items=list()
   const a=op==='plant'?m.factories[0]:op==='focus'?pick():items[(items.findIndex(a=>a.id===selected)+1)%items.length]
   if(a){selected=a.id;fly(a.center||a.site,.085)}
   else notify('Chưa có công trình phù hợp')
  }else{
   if(op.startsWith('personal'))m.city.services.rates[0]=Math.min(30,Math.max(0,m.city.services.rates[0]+(op.endsWith('+')?1:-1)))
   else if(op==='product')product=(product+1)%6
   else if(op==='duty-'||op==='duty+')e.industryTax[product]=Math.max(-15,Math.min(15,e.industryTax[product]+(op.endsWith('+')?1:-1)))
   else if(op==='stim'){e.incentive=!e.incentive;demand(m)}
   else if(op==='repay'||op==='borrow'){
    if(!loan(m.city,op==='borrow'?5000:-Math.min(5000,m.city.services.debt,m.city.cash)))notify('Kiểm tra chế độ quản lý, số dư và hạn mức vay')
   }else{
    const key=op.startsWith('tax')?'rates':'aid'
    e[key][industry]=Math.min(30,Math.max(0,e[key][industry]+(op.endsWith('+')?1:-1)*(key==='rates'?1:5)))
   }
   save()
  }
  render()
 }
 return {root,reset,render,handle,get layer(){return root.hidden||tab!==7?null:layer}}
}
