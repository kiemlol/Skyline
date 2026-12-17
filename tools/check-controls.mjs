import {JSDOM} from 'jsdom'
import {readFileSync} from 'node:fs'
import assert from 'node:assert/strict'
import {Field} from '../field.js'
import {construction} from '../construction.js'
import {editing} from '../editor.js'
import * as T from 'three'
const dom=new JSDOM(readFileSync('index.html','utf8'),{url:'https://localhost/'})
Object.assign(globalThis,{window:dom.window,document:dom.window.document,localStorage:dom.window.localStorage,innerHeight:850,innerWidth:390})
const get=id=>document.getElementById(id)
const field=new Field(readFileSync('public/danang.bin').buffer)
const scene=new T.Scene(),u={bed:{value:0},amp:{value:2},brush:{value:new T.Vector3()}}
const refreshMap=()=>{},hit=e=>({x:e.clientX/1000,z:e.clientY/1000})
const state={x:6.31,z:-1.3,dist:1.6},target={...state,pitch:42}
let editor
localStorage.setItem('danang-land-v2',JSON.stringify({version:2,points:[[100000,123]]}))
const cam=new T.PerspectiveCamera(43,innerWidth/innerHeight,.001,150)
cam.position.set(6,.115,-1)
cam.up.set(0,0,-1)
cam.lookAt(6,0,-1)
cam.updateMatrixWorld()
const roads=await construction({scene,cam,u,field,hit,state,target,refreshMap,terrainEditor:()=>editor})
editor=editing(field,u,hit,()=>{},refreshMap,roads)
const press=(x,z)=>{
 const e={clientX:x,clientY:z,pointerId:1,button:0,isPrimary:true,type:'pointerup'}
 roads.down(e);roads.end(e)
}
const read=async()=>{
 await roads.save()
 const data=JSON.parse(localStorage.getItem('danang3-workspace'))
 return data.items[data.active]
}
function tool(mode){document.querySelector('[data-tool="'+mode+'"]').click()}
function confirmBuild(){
 assert.equal(get('confirmRoad').disabled,false,get('roadHelp').textContent)
 get('confirmRoad').click();roads.update(0)
}
roads.update(0)
assert.equal(field.h[100000],123)
assert.equal(scene.children.length,1)
get('build').click();assert.ok(roads.active)
press(6000,-1100);press(6600,-1100);confirmBuild()
assert.equal((await read()).roads.length,1)
state.dist=.09
press(6300,-1300);press(6302,-1107)
assert.match(get('measure').textContent,/Nối đường/)
roads.update(0)
const old=scene.children[0]
assert.equal(old.visible,false)
assert.equal((await read()).roads.length,1)
get('discard').click();roads.update(0)
assert.equal(old.visible,true)
assert.equal(scene.children.length,1)
press(6300,-1300);press(6302,-1107);roads.update(0)
const draft=scene.children.at(-1).children[0].geometry.attributes.position.array
confirmBuild()
assert.deepEqual(scene.children[0].children[0].geometry.attributes.position.array,draft)
assert.equal(scene.children.length,1)
const joined=await read()
assert.equal(joined.roads.length,3)
assert.equal(joined.roads.filter(r=>r.path.some(p=>p.x===6300&&p.z===-1100)).length,3)
get('backRoad').click()
press(6300,-1300);press(6300,-900);confirmBuild()
assert.equal((await read()).roads.length,4)
get('backRoad').click();assert.equal((await read()).roads.length,1)
get('forwardRoad').click();assert.equal((await read()).roads.length,4)
tool('upgrade');get('kinds').children[2].click();press(6500,-1100);confirmBuild()
assert.ok((await read()).roads.some(r=>r.type===2))
tool('delete');press(6500,-1100);confirmBuild()
assert.equal((await read()).roads.length,3)
get('edit').click()
assert.ok(!roads.active&&editor.active)
get('closeEdit').click()
await get('systems').children[1].onclick()
assert.ok((await read()).managed)
get('build').click()
tool('blocks');press(6000,-1200);press(6256,-1200);press(6256,-944);confirmBuild()
const s=await read()
assert.equal(s.roads.length,12)
assert.ok(s.cash<50000)
await get('systems').children[0].onclick()
assert.equal((await read()).roads.length,3)
console.log('Controls, modes, city serialization and v2 migration passed.')
get('city').close=()=>{}
get('demo').click();roads.update(0)
assert.equal(await roads.save(),false)
assert.equal(target.x,7.8)
get('demo').click()
assert.equal((await read()).roads.length,3)
console.log('Isolated demo and return passed.')
// Build the reported 39 m connection with touch input, using an isolated
// test slot. Check the highlighted mesh against the saved and reloaded road.
globalThis.confirm=()=>true
get('clearCity').click()
get('build').click();tool('straight');get('kinds').children[1].click()
state.dist=.09
const tap=(x,z)=>{
 const e={pointerId:1,pointerType:'touch',button:0,isPrimary:true,clientX:6000+x,clientY:-1000+z}
 roads.down({...e,type:'pointerdown',buttons:1})
 roads.end({...e,type:'pointerup',buttons:0})
 roads.end({...e,type:'lostpointercapture'})
 roads.leave()
 roads.update(0)
}
for(const [x,z,u,v] of [[-90,-27,11,-27],[-12,-27,-12,19],[11,-27,11,16]]){
 tap(x,z);tap(u,v);confirmBuild()
}
assert.equal((await read()).roads.length,4)
const chooseDiagonal=()=>{
 tap(-12,19);tap(11,-12)
 assert.equal(document.querySelectorAll('.road-pin.joined:not([hidden])').length,2)
 assert.match(get('measure').textContent,/39 m/)
 assert.equal(get('confirmRoad').disabled,false,get('roadHelp').textContent)
}
chooseDiagonal()
assert.equal((await read()).roads.length,4)
get('discard').click();roads.update(0)
assert.equal((await read()).roads.length,4)
chooseDiagonal()
const positions=()=>scene.children.at(-1).children[0].geometry.attributes.position.array
const selected=positions().slice()
confirmBuild()
assert.deepEqual(positions(),selected)
const after=await read()
assert.equal(after.roads.length,6)
get('backRoad').click();roads.update(0)
assert.equal((await read()).roads.length,4)
get('forwardRoad').click();roads.update(0)
assert.deepEqual(positions(),selected)
await get('systems').children[1].onclick();roads.update(0)
await get('systems').children[0].onclick();roads.update(0)
assert.deepEqual((await read()).roads,after.roads)
assert.deepEqual(positions(),selected)
console.log('39 m touch connection, cancel, construct, undo, redo, reload and vertex comparison passed.')
// Edit both by dragging a junction and by tapping, as on a touch display.
get('clearCity').click()
get('build').click()
const dragPath=(...points)=>{
 const event=([x,z],type)=>({pointerId:4,pointerType:'touch',button:0,isPrimary:true,clientX:6000+x,clientY:-1000+z,type,buttons:type==='pointerup'?0:1})
 roads.down(event(points[0],'pointerdown'))
 for(const item of points.slice(1)){
  assert.equal(roads.move(event(item,'pointermove')),true)
  roads.update(0)
 }
 roads.end(event(points.at(-1),'pointerup'))
 roads.leave();roads.update(0)
}
tool('straight');get('kinds').children[3].click()
tap(-180,0);tap(180,0);confirmBuild()
tap(0,-160);tap(0,160);confirmBuild()
const choose=(id,value)=>{get(id).value=value;get(id).onchange?.({target:get(id)})}
tool('junction')
for(const rule of ['circle','slip','signal']){
 choose('junctionRule',rule);tap(0,0)
 assert.equal((await read()).controls['600000/-100000'],rule)
}
tool('move')
dragPath([0,0],[10,10],[20,18]);confirmBuild()
assert.equal((await read()).controls['602000/-98200'],'signal')
tool('split');tap(0,-80);confirmBuild()
tool('merge');tap(9,-80);confirmBuild()
assert.equal((await read()).roads.length,4)
get('clearCity').click();get('build').click()
tool('stroke');get('kinds').children[1].click()
dragPath([-110,0],[-60,12],[10,20],[120,21]);confirmBuild()
tool('parallel');tap(-160,-80);tap(160,-80);confirmBuild()
assert.equal((await read()).roads.length,3)
tool('cubic');tap(-150,90);tap(-100,140);tap(70,90);tap(173,154);confirmBuild()
tool('straight');choose('gradeMode','deck')
tap(0,-315);tap(0,325);confirmBuild()
assert.equal((await read()).roads.length,5)
choose('gradeMode','manual')
tap(250,0);get('heightRoad').value=10;get('heightRoad').oninput()
tap(250,180);confirmBuild()
assert.equal((await read()).roads.at(-1).path.at(-1).h,10)
get('roadSet').selectedIndex=4;get('roadSet').onchange({target:get('roadSet')})
choose('gradeMode','flat')
get('kinds').children[16].click();tap(-300,-120);tap(-300,150);confirmBuild()
assert.equal((await read()).roads.at(-1).type,16)
get('exitRoad').click();roads.update(0)
console.log('Touch node controls, rules, drawing, ramps, specialised roads and drag gestures passed')
