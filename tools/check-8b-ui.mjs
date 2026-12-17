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
update();click('build');click('kitOpen')
assert.equal($('kit').options.length,7)
const tapAt=(x,z)=>tap({x,z})
tapAt(5650,-1000);tapAt(6410,-1000)
assert(!$('confirmRoad').disabled,$('roadHelp').textContent)
click('confirmRoad');click('exitRoad')
assert.equal(sim.map.links.length,12)
click('mobility');select('rules');click('deskOpen')
assert(!$('controlDesk').hidden)
const tab=i=>{document.querySelector('[data-desk="'+i+'"]').click();update()}
const focus=a=>{
 const q=a.link.pts.at(a.sign>0?-3:2)
 tap(q);assert.equal(sim.focusArc.id,a.id)
}
const arm=sim.map.arcs.find(a=>a.to.rule==='signal'&&a.link.type===2)
focus(arm)
assert($('laneMatrix'))
const entry=document.querySelector('#laneMatrix [data-row]:not([disabled])[aria-pressed=false]')
assert(entry)
entry.click();click('deskApply')
assert(arm.masks)
tab(1)
$('green0').value=28;$('amber1').value=4;$('phaseOffset').value=7
click('deskApply')
assert.equal(arm.to.timing.offset,7)
assert.equal(arm.to.timing.amber[1],4)
tab(2)
$('limitKmh').value=20;$('local').click();$('noParking').click();$('priority').click();click('deskApply')
assert.equal(arm.link.speedLimit,20)
assert(arm.link.policy.priority&&arm.link.policy.noParking)
$('closed').click();click('deskApply');assert(arm.link.closed)
click('deskUndo');assert(!arm.link.closed)
tab(3);assert($('lastPlan').textContent.includes('km/h'))
const main=sim.map.arcs.find(a=>a.link.kind.highway&&a.len>270)
focus(main);tab(2)
$('rest').click();$('toll').click();click('deskApply')
assert(main.link.policy.toll&&main.link.policy.rest)
click('deskBack');assert($('controlDesk').hidden)
assert.equal(sim.focusArc,null)
await c.save()
console.log('390 × 844 simulated touches for kit, approach, lanes, phase, rules, closure, undo, monitoring and motorway services passed')
