// Exercise the same geometry as the game. Optionally dump projected triangles
// for an independent area/overlap test in check-joins.py.
import {graph,profile,plan,types,checkEnds} from '../roads.js'
import {preview,renderNetwork,dispose} from '../road-render.js'
import {alignRoads} from '../bends.js'
import assert from 'node:assert/strict'
import {writeFileSync} from 'node:fs'
const flat={sample:()=>.005}
const road=(type,x,z,u=0,v=0)=>({type,path:[{x:u,z:v},{x,z}]})
const branch=(t,len,angle)=>road(t,len*Math.cos(angle*Math.PI/180),len*Math.sin(angle*Math.PI/180))
let count=0,errors=0,conflicts=0
const dump=[]
function measure(name,roads){
 try{checkEnds(roads,new Set(roads))}
 catch(err){
  assert.match(err.message,/quá sát/)
  assert.ok(name.startsWith('stub-'),name)
  const q=plan([roads[0]],flat,{type:roads[1].type,points:roads[1].path,mode:'straight'})
  assert.match(q.error,/quá sát/)
  conflicts++
  return
 }
 const samples=roads.map(r=>profile(r,flat)),net=graph(roads)
 const alignment=alignRoads(samples,net)
 const kit=renderNetwork(samples,net,[],flat,alignment)
 const ghost=preview({samples,next:roads,previews:samples},flat,[],.075,'straight')
 const areas=[]
 for(const obj of [kit.root.children[0],ghost]){
  const {attributes:{position},index}=obj.geometry
  let sum=0
  const triangles=[]
  for(let i=0;i<index.count;i+=3){
   const a=index.array[i],b=index.array[i+1],c=index.array[i+2]
   const x=position.getX(a),z=position.getZ(a),p=position.getX(b),q=position.getZ(b),u=position.getX(c),v=position.getZ(c)
   const area=Math.abs((p-x)*(v-z)-(q-z)*(u-x))/2
   assert.ok(Number.isFinite(area))
   if(area>1e-7&&process.env.SCAN)triangles.push([x,z,p,q,u,v])
   sum+=area
  }
  areas.push(sum)
  if(process.env.SCAN)dump.push([name,obj===ghost?'preview':'built',triangles])
 }
 const caps=[...net.nodes.values()].filter(n=>n.links.length===1).reduce((s,n)=>s+10*Math.sin(Math.PI/20)*(types[samples[n.links[0]].type].width/2)**2,0)
 if(Math.abs(areas[0]-areas[1]-caps)>.04){
  if(errors++<5)console.log('Footprint mismatch',name,areas[0]-areas[1]-caps)
 }
 dispose(kit.root);dispose(ghost);count++
}
for(const t of [0,1,2,3,4]){
 const w=types[t].width,l=Math.max(w*1.2,14)
 for(const a of [15,25,34,37,45,60,75,90,105,125,143,165,178]){
  const x=branch(t,w*6,0),y=branch(t,w*6,a)
  measure('bend-'+t+'-'+a,[x,y])
  measure('stub-'+t+'-'+a,[branch(t,l,0),branch(t,l,a)])
  if(a<165)measure('tee-'+t+'-'+a,[x,branch(t,w*6,180),y])
  if(a<165)measure('cross-'+t+'-'+a,[x,branch(t,w*6,180),y,branch(t,w*6,a+180)])
 }
}
for(const a of [20,35,45,65,90,120,150]){
 for(const t of [0,1,2,3,4]){
  measure('mixed-'+t+'-'+a,[branch(1,80,0),branch(t,80,a),branch(1,80,180)])
 }
}
for(const width of [21,23,24,26,30,36]){
 for(const length of [20,27,31,35,40]){
  const x=width,y=-length
  const list=[road(1,-80,y-16,0,y-16),road(1,x,y-16,0,y-16),road(1,x,y,x,y-16),road(1,0,0,0,y-16),road(1,x,y+30,x,y),road(1,x,y)]
  measure('loop-'+width+'-'+length,list)
 }
}
for(const t of [0,1,2,3,4]){
 for(const side of [1,-1]){
  const curve=plan([],flat,{mode:'curve',type:t,points:[{x:-200,z:0},{x:0,z:90},{x:200,z:0}]})
  assert.ok(curve.next,curve.error)
  const center=curve.next[0].path[Math.floor(curve.next[0].path.length/2)]
  for(const reverse of [true,false]){
   const points=[center,{x:center.x+side*25,z:center.z+side*160}]
   if(reverse)points.reverse()
   const q=plan(curve.next,flat,{mode:'straight',type:t,points})
   assert.equal(q.next?.length,3,q.error)
   measure('curved-'+[t,side,reverse].join('-'),q.next)
  }
  const arcs=plan([road(t,180,0,-180,0)],flat,{mode:'curve',type:t,points:[{x:0,z:0},{x:0,z:90*side},{x:130,z:150*side}]})
  assert.equal(arcs.next?.length,3,arcs.error)
  measure('spline-'+t+'-'+side,arcs.next)
 }
 const blocks=plan([],flat,{mode:'blocks',type:t,points:[{x:0,z:0},{x:360,z:0},{x:360,z:360}]})
 assert.ok(blocks.next,blocks.error)
 measure('grid-'+t,blocks.next)
}
if(process.env.SCAN)writeFileSync('/tmp/scan.json',JSON.stringify(dump))
console.log(conflicts,'conflicts,',count,'layouts,',errors,'footprint mismatches')
assert.equal(conflicts,22)
assert.equal(count,318)
assert.equal(errors,0)
