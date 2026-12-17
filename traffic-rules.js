// Lane order starts at the median. A bit represents left, through or right.
export const turnBit=turn=>1<<(turn+1)
export const approachEnd=arc=>arc.sign>0?'end':'start'
export const isCargo=v=>v.kind==='freight'||v.kind==='regional'&&v.merchant==='haul'
export function validTraffic(t){
 return t!=null&&typeof t==='object'&&!Array.isArray(t)&&Object.entries(t).every(([k,v])=>{
  if(k==='limit')return Number.isInteger(v)&&v>=10&&v<=120
  if(['local','priority','noParking','closed','noUEnd','noUStart','toll','rest'].includes(k))return typeof v==='boolean'
  if(k==='hours')return Array.isArray(v)&&v.length===2&&v.every(n=>Number.isInteger(n)&&n>=0&&n<=23)
  return ['start','end'].includes(k)&&Array.isArray(v)&&v.length>=1&&v.length<=8&&v.every(n=>Number.isInteger(n)&&n>=1&&n<=7)
 })
}
export function validTiming(t){
 return !!t&&Number.isInteger(t.cycle)&&t.cycle>=16&&t.cycle<=160&&Number.isInteger(t.split)&&
  t.split>=8&&t.split<=t.cycle-8&&Number.isInteger(t.offset)&&t.offset>=0&&t.offset<t.cycle&&
  Number.isInteger(t.red)&&t.red>=1&&t.red<=5&&Array.isArray(t.amber)&&t.amber.length===2&&
  t.amber.every((n,i)=>Number.isInteger(n)&&n>=1&&n<=6&&(i?t.cycle-t.split:t.split)-t.red-n>=6)
}
export function applyTiming(n,t){
 n.delay=t?.offset??n.baseDelay
 n.cycle=t?.cycle??(n.trunk?48:24)
 n.fixed=!!t;n.timing=t
 n.split=t?.split
 n.phase=undefined
}
export function signalClock(n,time){
 const cycle=n.cycle??(n.trunk?48:24),split=n.split??(n.trunk?22:11)
 const phase=((time+n.delay)%cycle+cycle)%cycle
 const axis=phase<split?0:1
 const remaining=(axis?cycle:split)-phase
 return {axis,remaining,phase,cycle,split}
}
export function defaultMasks(arc){
 const lanes=arc.link.lanes,allowed=arc.exits||7
 if(lanes===1)return [allowed]
 return Array.from({length:lanes},(_,j)=>{
  const mask=(j===0?1:0)|2|(j===lanes-1?4:0)
  return (mask&allowed)||allowed
 })
}
export function selectLane(arc,turn,preferred){
 if(!arc.masks||arc.masks[preferred]&turnBit(turn))return preferred
 let best=preferred,gap=Infinity
 for(const [j,mask] of arc.masks.entries())if(mask&turnBit(turn)&&Math.abs(j-preferred)<gap){
  best=j;gap=Math.abs(j-preferred)
 }
 return best
}
// Keep a rolling minute of actual vehicles crossing the stop line.
// A new traffic plan keeps the previous minute available for comparison.
export function recordPass(a,now,wait){
 const rows=a.passes??=[]
 rows.push([now,wait])
 while(rows.length&&rows[0][0]<now-60)rows.shift()
}
export function report(a,now){
 let count=0,delay=0
 for(const [t,w] of a.passes||[])if(t>=now-60){count++;delay+=w}
 return {count,delay:count?Math.round(delay/count):0,waiting:a.waiting||0}
}

export function truckBan(policy,hour){
 if(!policy.local)return false
 const [from,to]=policy.hours||[0,0]
 return from===to||(from<to?hour>=from&&hour<to:hour>=from||hour<to)
}
