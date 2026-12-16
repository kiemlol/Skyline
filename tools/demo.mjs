import {readFileSync,writeFileSync} from 'node:fs'
import {City} from '../city.js'
import {Field} from '../field.js'
const field=new Field(readFileSync('public/danang.bin').buffer)
const city=new City(field)
function create(mode,type,...points){
 const q=city.quote({mode,type,points:points.map(([x,z])=>({x,z}))})
 if(!city.build(q))throw Error(mode+' '+q.error)
}
create('straight',3,[6650,-775],[8990,-775])
create('blocks',1,[6000,-1031],[6650,-1031],[6650,-519])
create('blocks',1,[8990,-1031],[9502,-1031],[9502,-519])
create('curve',2,[6650,-1031],[7040,-1290],[6650,-1543])
create('straight',1,[6650,-1543],[6000,-1543])
create('straight',1,[6000,-1543],[6000,-1031])
create('curve',2,[8990,-519],[8590,-220],[8990,53])
create('straight',1,[8990,53],[9502,53])
create('straight',1,[9502,53],[9502,-519])
const save=city.serialize()
save.view={x:7.8,z:-.73,dist:3.6,pitch:35,yaw:.03}
writeFileSync('Song-Han.json',JSON.stringify(save))
console.log(city.roads.length,city.length,city.lots.length)
