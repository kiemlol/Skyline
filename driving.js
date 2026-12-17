// SI units. Short wheelbases accelerate faster and can take a tighter turn.
const bike={accel:3.6,brake:6.8,headway:.76,radius:2.4},car={accel:2.85,brake:6.3,headway:1.04,radius:5.6}
const heavy={accel:1.68,brake:4.5,headway:1.43,radius:10},coach={accel:1.45,brake:4.2,headway:1.58,radius:12}
export const dynamics=v=>v.model<15?bike:v.model<42?car:v.model<55?heavy:coach
export function safeSpeed(gap,speed,front,profile){
 const room=Math.max(0,gap-1.36)
 const reaction=profile.headway*profile.brake
 const stop=Math.sqrt(reaction*reaction+2*profile.brake*room+front*front)-reaction
 return Math.min(stop,room*.92+front*.61)
}
// Change only at a phase boundary, leaving a guaranteed crossing interval.
export function signals(m){
 for(const n of m.map.nodes)if(n.rule==='signal'&&!n.fixed){
  const cycle=n.trunk?48:24,phase=Math.floor((m.time+n.delay)/cycle)
  if(n.phase===phase)continue
  n.phase=phase
  const q=[0,0]
  for(const id of n.links){
   const link=m.map.links[id],a=link.arcs?.find(a=>a.to===n)
   q[n.axes.get(id)||0]+=a?.waiting??(link.arcs?0:link.waiting||0)
  }
  n.split=Math.round((n.trunk?22:11)+Math.max(-1,Math.min(1,(q[0]-q[1])/(q[0]+q[1]+3)))*(n.trunk?6:4))
 }
}
export function congestion(link){
 if(link.collision)return 'Tai nạn đang chắn làn'
 if(link.waiting>1&&link.blockedExit)return 'Lối ra giao lộ đang đầy'
 if(link.waiting>1)return 'Hàng xe chờ qua nút giao'
 if(link.load>.6)return 'Nhu cầu vượt sức chứa'
 return link.count?'Lưu thông ổn định':'Chưa có xe trên đoạn này'
}
