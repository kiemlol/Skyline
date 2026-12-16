// Capture Three's final WebGL2 shader pairs and link them with Mesa via EGL.
import {WebGLProgram} from 'three/src/renderers/webgl/WebGLProgram.js'
import * as T from 'three'
import {execFileSync} from 'node:child_process'
import {facadeMaterial} from '../finishes.js'
import {createFleet} from '../fleet.js'
import {civicFleet} from '../civic-fleet.js'
const civicRoot=new T.Group()
civicFleet(civicRoot)([{kind:'police',id:1,x:0,y:0,z:0,yaw:0,distance:0}],1)
const emergency=civicRoot.children[0].children[0].material
const group=new T.Group()
const fleet=createFleet(group)
fleet([{model:0,id:0,x:0,y:1,z:0,yaw:0}])
const vehicle=group.children[0].children[0].material
for(const [shadow,city,car] of [[false,true],[true,true],[true,false],[true,true,true],[false,true,true],[true,true,2],[false,true,2]]){
 const source={}
 const gl={
  VERTEX_SHADER:'vertex_shader',FRAGMENT_SHADER:'fragment_shader',
  createProgram:()=>({}),createShader:k=>k,shaderSource:(k,s)=>source[k]=s,
  attachShader(){},compileShader(){},linkProgram(){}
 }
 const params={...T.ShaderLib.lambert,defines:{},shaderName:'Lambert',shaderType:'MeshLambertMaterial',
  precision:'highp',doubleSided:true,vertexColors:true,instancing:city,instancingColor:city&&!car,
  shadowMapEnabled:shadow,shadowMapType:T.PCFShadowMap,toneMapping:T.NoToneMapping,outputColorSpace:T.SRGBColorSpace,
  numDirLights:city?1:2,numDirLightShadows:shadow?1:0,numHemiLights:1}
 const surface=car===2?emergency:car?vehicle:facadeMaterial()
 surface.onBeforeCompile(params)
 new WebGLProgram({getContext:()=>gl},'test',new Proxy(params,{get:(o,k)=>o[k]??(k.startsWith('num')?0:undefined)}),{})
 execFileSync('python',['-c','import moderngl,json,sys; gl=moderngl.create_standalone_context(backend="egl"); gl.program(**json.load(sys.stdin))'],{input:JSON.stringify(source),stdio:['pipe','inherit','inherit']})
 console.log(car===2?'Civic vehicle shader':car?'Fleet shader':city?'City shader':'Gallery shader',shadow?'with shadows':'without shadows','compiled')
}
