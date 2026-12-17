// A free end of a motorway is a regional boundary. Its node key survives splits.
export function boundaries(map){
 const gates=[]
 for(const l of map.links){
  if(!l.kind.highway||l.len<36)continue
  for(const n of [l.a,l.b]){
   if(n.links.length!==1)continue
   gates.push({id:'g'+n.id,edge:l.id,d:n===l.a?9:l.len-9,side:n===l.a?1:-1,
    x:n.x,z:n.z,external:true,component:l.component})
  }
 }
 gates.sort((a,b)=>a.x-b.x||a.z-b.z)
 gates.forEach((a,i)=>a.name='Cửa ngõ '+(i===0?'Tây':i===gates.length-1?'Đông':String(i+1)))
 return gates
}
export const trafficPeriod=h=>h<5.5||h>=21?'Đêm':h<9?'Cao điểm sáng':h>=11&&h<13.5?'Giờ trưa':h>=16&&h<19?'Cao điểm chiều':h>=19?'Buổi tối':'Ban ngày'
export const intensity=h=>h<5.5||h>=21?.24:h<9?1:h>=11&&h<13.5?.88:h>=16&&h<19?1.04:h>=19?.54:.68
export function regional(m){
 if(!m.portals.length||m.time<m.nextRegional)return
 const volume=intensity(m.hour)
 m.nextRegional=m.time+Math.max(3.6,4.6/volume)
 const active=new Map()
 for(const v of m.tracks.values())if(v.kind==='regional'&&v.state!=='done'){
  const id=v.plan.at(-1).id
  active.set(id,(active.get(id)||0)+1)
 }
 const serial=++m.departures
 for(const [i,from] of m.portals.entries()){
  if(i>=12||m.cars.length>=m.maxCars||active.get(from.id)>100)continue
  const gates=m.portals.filter(a=>a!==from&&a.component===from.component)
  const dest=gates[(serial+i)%gates.length]
  const k=(serial+3*i)%10
  // Visitors stop in town and leave through the same or the far boundary.
  if(!dest||k===5){
   if(m.warming||m.night||!m.shops.length)continue
   const shop=m.shops[(serial*71+i)%m.shops.length],exit=dest||from
   if(shop.running===false||!m.map.route(from,shop)||!m.map.route(shop,exit))continue
   m.create(from,[{id:shop.id,task:'visit'},{id:exit.id,task:'exit'}],15+serial%23,null,'regional',{merchant:'visitor',units:1+serial%4})
   continue
  }
  const coach=k===1||k===7,truck=k===2||k===4||k===8
  if(!m.map.route(from,dest,false,false,truck))continue
  const model=coach?55+serial%5:truck?42+serial%13:15+serial%24
  const units=coach?16+serial%21:truck?8+serial%13:1+serial%4
  m.create(from,[{id:dest.id,task:'exit'}],model,null,'regional',
   {merchant:coach?'coach':truck?'haul':'transit',units,cargo:truck?units:0})
 }
}
export const regionalName=v=>({coach:'Xe khách liên tỉnh',haul:'Hàng quá cảnh',transit:'Xe liên tỉnh',visitor:'Khách mua sắm'})[v.merchant]
