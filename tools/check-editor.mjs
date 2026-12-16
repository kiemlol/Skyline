import {editing} from '../editor.js'
import {Field} from '../field.js'
import {readFileSync} from 'node:fs'
import assert from 'node:assert/strict'
const nodes={}
function element(){
 return {hidden:true,style:{},children:[],classList:{toggle(){}},setAttribute(){},querySelector(){return {}},querySelectorAll(){return []}}
}
const get=id=>nodes[id]??=element()
globalThis.document={getElementById:get,addEventListener(){}}
globalThis.window={addEventListener(){}}
globalThis.localStorage={getItem(k){return this[k]},setItem(k,v){this[k]=v}}
get('brushes').children=['up','down','flat','smooth','lake','restore'].map(action=>({...element(),dataset:{action}}))
get('skyMenu').children=[element(),element(),element()]
get('radius').value=160;get('step').value=8
const f=new Field(readFileSync('public/danang.bin').buffer)
const u={brush:{value:{set(){}}},gridSize:{},bed:{},light:{},mist:{}}
const map=editing(f,u,p=>p,()=>{},()=>{})
const p={isPrimary:true,pointerId:1,button:0,x:3.5,z:.3}
let h=f.sample(p.x,p.z)
get('edit').onclick()
assert.ok(!get('editor').hidden)
map.down(p);map.move({...p,x:3.9});map.end(p)
assert.ok(f.sample(p.x,p.z)>h)
get('undo').onclick();assert.equal(f.sample(p.x,p.z),h)
get('redo').onclick();assert.ok(f.sample(p.x,p.z)>h)
get('grid').onclick();get('bed').onclick();get('skyMenu').children[1].onclick()
map.update(.5,p,p)
assert.equal(u.gridSize.value,.016)
assert.equal(u.bed.value,1);assert.equal(u.light.value,-1)
get('save').onclick()
const snapshot=f.serialize()
assert.equal(snapshot,localStorage['danang-land-v2'])
get('closeEdit').onclick()
console.log('Editor events, grid, light and save passed')
