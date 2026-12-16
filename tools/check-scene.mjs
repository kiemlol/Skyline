// Exercise the real camera, event and geometry paths without a browser or graphics driver.
import {JSDOM} from 'jsdom'
import {readFileSync,writeFileSync,unlinkSync} from 'node:fs'
import assert from 'node:assert/strict'
import * as T from 'three'
const dom=new JSDOM(readFileSync('index.html','utf8'),{url:'https://localhost/'})
const $=id=>document.getElementById(id)
let frame,lastScene
const win=dom.window
Object.assign(globalThis,{window:win,document:win.document,localStorage:win.localStorage,
 Node:win.Node,Element:win.Element,HTMLElement:win.HTMLElement,SVGElement:win.SVGElement,
 innerHeight:900,innerWidth:1440,devicePixelRatio:1,onkeydown:null,onkeyup:null,onblur:null,
 requestAnimationFrame:f=>frame=f,fetch:async()=>({arrayBuffer:()=>readFileSync('public/danang.bin').buffer})})
const ctx=new Proxy({},{get:()=>()=>{}})
win.HTMLCanvasElement.prototype.getContext=()=>ctx
win.HTMLCanvasElement.prototype.setPointerCapture=()=>{}
T.TextureLoader.prototype.loadAsync=async()=>new T.Texture()
globalThis.TestRenderer=class {
 getContext(){return {getExtension(){return null}}}
 setPixelRatio(){} setSize(){} setClearColor(){}
 render(scene){
  lastScene=scene
  const tile=scene.children.find(o=>o.children.length===36).children[0]
  assert.ok(tile.material.uniforms.formation.value.isTexture)
 }
}
const main=readFileSync('main.js','utf8').replace(/import '@fontsource.*?'/g,'').replace('new T.WebGLRenderer','new TestRenderer')
writeFileSync('.test-main.mjs',main)
try{
 await import('../.test-main.mjs')
 await new Promise(r=>setTimeout(r,300))
 let time=0
 const run=()=>{time+=120;frame(time)}
 run()
 assert.ok($('loading').hidden)
 $('build').click()
 for(let i=0;i<12;i++)run()
 function point(x,y){
  const evt={clientX:x,clientY:y,pointerId:1,button:0,buttons:0,isPrimary:true,pointerType:'touch',type:'pointerup'}
  $('view').onpointerdown({...evt,type:'pointerdown',buttons:1});$('view').onpointerup(evt)
  $('view').onlostpointercapture({...evt,type:'lostpointercapture'})
  $('view').onpointerleave({...evt,type:'pointerleave'})
  run()
 }
 const markers=()=>[...document.querySelectorAll('.road-pin:not([hidden])')]
 point(550,300)
 assert.equal(markers().length,1,'Point 1 must survive pointerleave after touchend')
 const pos=parseFloat(markers()[0].style.left)
 assert.ok(Math.abs(pos-550)<2)
 $('plus').click();run()
 assert.notEqual(parseFloat(markers()[0].style.left),pos)
 point(970,300)
 assert.equal(markers().length,2)
 assert.equal($('confirmRoad').disabled,false,$('roadHelp').textContent)
 console.log('Road quote', $('measure').textContent)
 $('confirmRoad').click();run()
 assert.equal(markers().length,0)
 assert.equal($('backRoad').disabled,false)
 for(const mode of ['curve','blocks']){
  document.querySelector('[data-tool="'+mode+'"]').click()
  point(440,380);point(860,380)
  assert.equal(markers().length,2)
  $('discard').click();run()
  assert.equal(markers().length,0)
 }
 
 Object.assign(globalThis,{innerWidth:390,innerHeight:844})
 win.dispatchEvent(new win.Event('resize'))
 for(let i=0;i<12;i++)run()
 $('align').click()
 for(const mode of ['straight','curve','blocks']){
  document.querySelector('[data-tool="'+mode+'"]').click()
  point(100,320)
  assert.equal(markers().length,1)
  const pin=markers()[0]
  assert.equal(pin.textContent,'1')
  assert.ok(Math.abs(parseFloat(pin.style.left)-100)<2)
  assert.ok(Math.abs(parseFloat(pin.style.top)-320)<2)
  $('discard').click();run()
  assert.equal(markers().length,0)
 }
 $('flat').click()
 for(let i=0;i<12;i++)run()
 const finger=(pointerId,clientY)=>({pointerId,isPrimary:pointerId===1,pointerType:'touch',buttons:1,button:0,clientX:190,clientY})
 const view=$('view')
 view.onpointerdown(finger(1,300));view.onpointerdown(finger(2,420))
 view.onpointermove(finger(1,240));run()
 view.onpointermove(finger(2,480));run()
 view.onpointerup({...finger(2,480),type:'pointerup'})
 view.onpointerup({...finger(1,240),type:'pointerup'})
 for(let i=0;i<12;i++)run()
 assert.equal($('flat').textContent,'3D','Pinch zoom should remain in plan view')
 assert.equal($('tilt').value,'0')
 assert.equal(markers().length,0)
 console.log('Touch release, zoom, cancel and pins passed at 390 × 844.')
 console.log('Saved road count',JSON.parse(localStorage.getItem('danang3-workspace')).items[0].roads.length)
 assert.equal(JSON.parse(localStorage.getItem('danang3-workspace')).items[0].roads.length,1)
 assert.equal(document.querySelectorAll('[data-lucide]:not(svg)').length,0)
}finally{unlinkSync('.test-main.mjs');dom.window.close()}
