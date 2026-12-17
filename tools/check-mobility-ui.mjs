import {JSDOM} from 'jsdom'
import {readFileSync} from 'node:fs'
import assert from 'node:assert/strict'
import * as T from 'three'
import {construction} from '../construction.js'
import {Field} from '../field.js'
const win=new JSDOM(readFileSync('index.html','utf8'),{url:'https://localhost',pretendToBeVisual:true}).window
Object.assign(globalThis,{window:win,document:win.document,localStorage:win.localStorage,innerWidth:390,innerHeight:844})
const $=id=>document.getElementById(id)
const scene=new T.Scene(),u={amp:{value:2.2},light:{value:0},bed:{value:0}}
const state={x:6.378,z:-.8,dist:.103,pitch:40,yaw:.3},target={...state}
const hit=e=>({x:e.clientX/1000,z:e.clientY/1000})
const c=await construction({scene,u,field:new Field(readFileSync('public/danang.bin').buffer),state,target,hit,refreshMap(){},terrainEditor:()=>null})
const sim=c.flow.sim
const update=()=>c.update(.04)
const click=id=>{$(id).click();update()}
const select=mode=>{document.querySelector('[data-flow='+mode+']').click();update()}
const tap=p=>{
 const e={pointerId:1,clientX:p.x,clientY:p.z,pointerType:'touch',type:'pointerup',button:0,isPrimary:true}
 c.down(e);c.end(e);update()
}
$('city').close=()=>{}
update()
click('mobility')
assert.equal($('flowNext').textContent,'Khu mẫu')
click('flowNext')
assert(c.demo&&c.flow.active&&sim.cars.length)
assert(scene.getObjectByName('Phương tiện'))
assert(!$('flowPanel').hidden)
assert(!$('trafficShortcuts').hidden)
for(const id of ['showBridge','showMotorway','showRegional']){
 assert(Number($(id).querySelector('b').textContent)>0)
 click(id)
 assert.equal($('flowNext').textContent,'Bỏ theo dõi')
 if(id==='showRegional')assert.match($('tripStages').textContent,/Rời thành phố/)
 click('tripBack')
}
state.dist=3.6;update()
const marks=scene.getObjectByName('Xe nhìn từ xa')
assert.equal(marks.count,sim.cars.length)
assert(marks.instanceMatrix.array.every(Number.isFinite))
state.dist=.84;update()
assert(scene.getObjectByName('Người nhìn từ xa').count>0)
state.dist=.103;update()
assert.equal(marks.count,0)
tap(sim.cars[0].pos)
assert.match($('flowSummary').textContent,/km\/h/)
click('flowNext')
assert.equal($('flowNext').textContent,'Bỏ theo dõi')
click('flowNext')
select('map')
assert(!$('flowLegend').hidden)
click('flowNext');assert.match($('flowSummary').textContent,/Đoạn/)
select('people');click('flowNext')
assert.match($('flowSummary').textContent,/tuổi/)
select('cargo');assert.match($('flowSummary').textContent,/Đã giao/)
click('flowNext')
assert.match($('flowSummary').textContent,/km\/h/)
assert($('tripStages').children.length>=3)
assert.match($('tripLog').textContent,/kiện trên xe/)
$('tripStages').children[1].click()
assert.match($('tripLog').textContent,/Điểm 2/)
click('flowNext')
assert.equal($('flowNext').textContent,'Bỏ theo dõi')
click('nextTrip')
click('tripBack')
assert($('itinerary').hidden)
const life=op=>{document.querySelector('[data-op="'+op+'"]').click();update()}
select('homes')
assert.match($('lifePanel').textContent,/Tiền quỹ/)
life('next');life('home')
select('parking')
assert.match($('lifePanel').textContent,/chỗ trống/)
life('basement')
tap(sim.homes[0].point)
assert(sim.parks.some(a=>a.kind==='basement'))
life('find')
select('transit')
life('fare');assert.equal(sim.urban.fare,10)
life('line')
const [from,to]=sim.lines.find(([a,b])=>sim.map.route(a,b,true)&&sim.map.route(b,a,true))
tap(from.point);tap(to.point)
assert.deepEqual(sim.routeDraft,[from.id,to.id])
life('confirm')
assert.equal(sim.urban.routes.length,1)
select('rules')
const rule=k=>document.querySelector('[data-reg='+k+']').click()
const node=sim.map.nodes.find(n=>n.links.length>2&&n.radius>=2&&n.x<7000)
rule('circle');tap(node)
assert.equal(sim.map.nodes[node.index].rule,'circle')
click('regUndo')
assert.equal(sim.map.nodes[node.index].rule,node.rule)
rule('one')
const road=sim.map.links[2]
const pt=road.pts[Math.floor(road.pts.length/2)]
tap(pt);assert.equal(sim.map.links[2].one,1)
tap(pt);assert.equal(sim.map.links[2].one,-1)
tap(pt);assert.equal(sim.map.links[2].one,0)
for(const val of [0,1,2]){
 $('quality').value=val;update()
 scene.getObjectByName('Nhịp sống').traverseVisible(obj=>{
  if(obj.isInstancedMesh)assert(obj.instanceMatrix.array.every(Number.isFinite))
 })
}
click('flowExit');click('town')
assert(!c.demo&&!c.flow.active&&!sim.pop)
assert(!scene.getObjectByName('Nhịp sống'))
console.log('Mobile mobility panel, demo, 8 tabs, selection, tracking, traffic management, quality, return passed')
