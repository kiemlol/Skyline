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
click('zone')
assert.equal($('noLots').hidden,false)
click('goRoad')
tap(-100,0);tap(100,0);click('confirmRoad')
click('exitRoad');click('zone')
assert.equal($('planning').hidden,false)
assert.ok($('noLots').hidden)
tool('one')
tap(0,10.5)
assert.equal(await count(),1)
update(35)
assert.match($('zoneStats').textContent,/1 xong/)
tool('info');tap(0,10.5)
assert.match($('zoneStats').textContent,/Đang sử dụng/)
click('showModels')
assert.ok(!scene.getObjectByName('Đô thị').visible)
click('showModels')
assert.ok(scene.getObjectByName('Đô thị').visible)
tool('brush')
start(-70,11)
assert.equal(controller.move({...input(-20,25),buttons:1}),true)
release(-20,25)
const n=await count()
assert.ok(n>10)
click('zoneBack');assert.equal(await count(),1)
click('zoneNext');assert.equal(await count(),n)
tool('rect')
start(-80,-45)
controller.move({...input(30,-8),buttons:1})
release(30,-8)
assert.ok(await count()>n)
const stable=await count()
start(20,0);controller.down({...input(25,40),isPrimary:false,pointerId:2})
release(70,20)
assert.equal(await count(),stable,'pinch cancels selection')
tool('fill');$('zoneKinds').children[1].click()
tap(50,12)
const lots=(await saved()).district
assert.ok(lots.cells.filter(c=>c[2]===2).length>=110)
click('eraseZone');tap(50,12)
assert.ok((await saved()).district.cells.every(c=>c[2]!==2))
click('exitZone')
const previous=await saved()
$('city').close=()=>{}
click('town')
assert.ok(controller.demo)
assert.ok(scene.getObjectByName('Đô thị').children.length>10)
assert.equal(await controller.save(),false)
click('town')
assert.ok(!controller.demo)
assert.deepEqual((await saved()).district,previous.district)
console.log('Mobile zoning, empty map, all drawing modes, inspection, pinch cancellation, undo and demo isolation passed.')
