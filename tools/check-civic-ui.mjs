import {JSDOM} from 'jsdom'
import {readFileSync} from 'node:fs'
import assert from 'node:assert/strict'
import * as T from 'three'
import {construction} from '../construction.js'
import {Field} from '../field.js'
const win=new JSDOM(readFileSync('index.html','utf8'),{url:'https://localhost',pretendToBeVisual:true}).window
Object.assign(globalThis,{window:win,document:win.document,localStorage:win.localStorage,innerWidth:390,innerHeight:844})
const $=id=>document.getElementById(id)
const field=new Field(readFileSync('public/danang.bin').buffer)
const scene=new T.Scene(),u={amp:{value:2.2},light:{value:0},bed:{value:0}}
const state={x:6,z:-1,dist:.12,pitch:38,yaw:0},target={...state}
const hit=e=>({x:6+e.clientX/1000,z:-1+e.clientY/1000})
const controller=await construction({scene,u,field,state,target,hit,refreshMap(){},terrainEditor:()=>null})
const update=(t=0)=>controller.update(t)
const click=id=>{$(id).click();update()}
const tool=id=>{document.querySelector('[data-ztool="'+id+'"]').click();update()}
const input=(x,z)=>({pointerId:1,button:0,isPrimary:true,pointerType:'touch',clientX:x,clientY:z})
const start=(x,z)=>controller.down({...input(x,z),buttons:1,type:'pointerdown'})
const release=(x,z)=>{
 controller.end({...input(x,z),type:'pointerup'})
 controller.end({...input(x,z),type:'lostpointercapture'})
 controller.leave();update()
}
const tap=(x,z)=>{start(x,z);release(x,z)}
const saved=async()=>{
 await controller.save()
 const data=JSON.parse(localStorage.getItem('danang3-workspace'))
 return data.items[data.active]
}
const count=async()=>(await saved()).district.cells.length
update()
const group=i=>{$('serviceTabs').children[i].click();update()}
const ctl=name=>{
 const b=[...$('serviceControls').children].find(o=>o.textContent===name)
 assert(b,name);b.click();update()
}
const m=controller.flow.sim
click('services')
assert.equal($('serviceGo').textContent,'Xây đường')
click('serviceGo')
tap(-100,0);tap(100,0);click('confirmRoad');click('exitRoad');click('services')
const choose=k=>{document.querySelector('#serviceCatalog [data-kind="'+k+'"]').click();update()}
choose('wind')
start(-14,19);controller.down({...input(1,1),isPrimary:false,pointerId:2});release(-14,19)
assert(!controller.works.state.plot)
tap(-14,19)
assert(!($('serviceGo').disabled),$('serviceHint').textContent)
click('serviceGo')
assert.equal(m.plants.length,1)
assert.equal(m.plants[0].kind,'wind')
const rotor=scene.getObjectByName('rotor')
assert(rotor)
const angle=rotor.rotation.z
update(.1)
assert.notEqual(angle,rotor.rotation.z)
ctl('Tắt');assert.equal(m.utilities.power,0)
ctl('Bật lại');assert(m.utilities.power>0)
ctl('Danh mục')
click('serviceLayer');tap(62,0)
assert.equal($('serviceGo').textContent,'Ngắt tuyến')
click('serviceGo')
assert.equal(m.utilities.power,0)
click('serviceGo')
assert(m.utilities.power>0)
for(let i=1;i<6;i++){
 group(i)
 assert($('serviceCatalog').children.length>=2)
 click('serviceLayer')
}
group(6)
const rate=document.querySelector('#serviceInfo input')
rate.value=15;rate.oninput();rate.onchange()
assert.equal((await saved()).services.rates[0],15)
ctl('Ngân sách');assert.equal(document.querySelectorAll('#serviceInfo input').length,6)
ctl('Vay vốn');assert.match($('serviceHint').textContent,/Quản lý/)
click('closeService')
$('city').close=()=>{}
click('town');click('services')
assert.equal(m.plants.length,21)
assert.equal(new Set(m.plants.map(f=>f.kind)).size,19)
for(const kind of ['fire','police'])assert.equal(m.plants.filter(f=>f.kind===kind).length,2)
assert(m.plants.find(o=>o.kind==='pump').intake)
group(4)
assert.match($('serviceInfo').textContent,/Cháy.*Đang dập lửa/)
assert(scene.getObjectByName('Vòi phun nước').count>0)
assert(scene.getObjectByName('Lửa').count>0)
const gear=scene.getObjectByName('Thiết bị cứu hộ')
assert(gear.count>0&&gear.instanceMatrix.array.every(Number.isFinite))
ctl('Hiện trường')
click('serviceGo')
assert(controller.flow.active)
assert.match($('flowSummary').textContent,/Xe cứu hỏa/)
click('flowExit');click('services')
const water=scene.getObjectByName('Vòi phun nước')
assert(water.instanceMatrix.array.every(Number.isFinite))
for(let i=0;i<230&&water.count;i++){m.advance(.1);update()}
assert.equal(water.count,0)
assert.equal(scene.getObjectByName('Lửa').count,0)
assert(m.cleared.some(e=>e.label==='Đã dập tắt'))
group(3)
assert.match($('serviceInfo').textContent,/Cần cấp cứu/)
group(2)
assert.equal($('serviceGo').textContent,'Theo xe')
click('serviceGo')
assert(controller.flow.active)
assert.match($('tripLog').textContent,/kg/)
click('flowExit');click('town')
assert.equal(m.plants.length,1)
assert.equal(m.plants[0].kind,'wind')
click('services');group(0);click('serviceFocus')
ctl('Tháo dỡ');ctl('Xác nhận dỡ')
assert.equal(m.plants.length,0)
console.log('390 x 844 service menu, placement, pinch, toggles, all 7 tabs, dispatch tracking, city switch and demolition passed')
assert(m.city.undo())
update()
assert.equal(m.plants.length,1)
assert(m.city.undo(true))
update()
assert.equal(m.plants.length,0)
