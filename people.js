import * as T from 'three'

// Local +Z faces forward. All dimensions are in metres before the per-person scale.
const colors=values=>values.map(v=>new T.Color(v))
const skin=colors([0xd79061,0xc2855a,0xf0b38a,0xe6aa78,0xbf794c,0xe49f70])
const hair=colors([0x2d2522,0x231f24,0x362520,0x18191e,0x51342a,0x65615b,0xb1aca6])
const cloth=colors([0x207978,0xf6b647,0x497eb5,0xd45440,0xffeed4,0x55b99f,0xaedee3,0xf39c7d,
 0x4f5593,0xf7f5ed,0x974563,0x52734c,0xe0b5db,0x30476e,0xf8dba3,0x6eabc3])
const trousers=colors([0x344967,0x302d39,0xb39470,0x446d8b,0x5b6255,0x294059,0x614645,0x3c3c46])
const [white,cream,brown,black,straw,edge,ribbon,screen]=colors([0xf3eee5,0xe3c792,0x885232,0x242529,0xecc77c,0xad6539,0xbe423a,0x89e5ec])
const tau=Math.PI*2
const dutyColors={aid:white,rescue:new T.Color(0xd94520),patrol:new T.Color(0x39724d)}
function hash(id){
 let x=Math.imul(id^(id>>>16),0x7feb352d)
 x=Math.imul(x^(x>>>15),0x846ca68b)
 return (x^(x>>>16))>>>0
}

// Rows describe a tapered cross-section [height, width, depth, front offset].
function profile(rows,n=7){
 const points=[],indices=[]
 for(let j=0;j<rows.length;j++){
  const [y,w,d,z=0]=rows[j]
  for(let i=0;i<n;i++){
   const a=tau*i/n
   points.push(.5*w*Math.sin(a),y,z+.5*d*Math.cos(a))
   const u=j*n+i,v=j*n+(i+1)%n
   if(j)indices.push(u-n,v-n,u, u,v-n,v)
  }
 }
 const t=n*(rows.length-1)
 for(let i=1;i<n-1;i++)indices.push(0,i+1,i,t,t+i,t+i+1)
 const g=new T.BufferGeometry()
 g.setAttribute('position',new T.Float32BufferAttribute(points,3))
 g.setIndex(indices);g.computeVertexNormals()
 return g
}

export function createPeople(group){
 const solid=new T.MeshLambertMaterial({flatShading:true})
 const contact=new T.MeshBasicMaterial({transparent:true,opacity:.25,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-1})
 const batches=[]
 // All characters share a fixed set of meshes, including moving joints.
 function batch(name,geometry,material=solid){
  const b={name,geometry,material,mesh:null,count:0,capacity:0}
  batches.push(b)
  return b
 }
 const shade=batch('Bóng chân',new T.CircleGeometry(.5,10).rotateX(-Math.PI/2),contact)
 const box=batch('Trang phục',new T.BoxGeometry())
 const limb=batch('Tay và chân',profile([[-.5,.78,.8],[.5,1,1]],6))
 const rounded=batch('Khớp',new T.IcosahedronGeometry(.5,0))
 const shirt=batch('Áo',profile([[-.5,1.085,1.113],[-.22,.87,.93],[.26,.98,1,.018],[.43,1,.86],[.5,.53,.63]],8))
 const face=batch('Gương mặt',profile([[-.5,.53,.64,.112],[-.23,.91,.92,.06],[.17,1,1],[.37,.89,.94],[.5,.54,.59]],8))
 const shoe=batch('Giày',profile([[-.5,.95,1],[-.19,1,1],[.36,.92,.76,-.083],[.5,.84,.58,-.17]],6))
 const hat=batch('Nón lá',profile([[-.5,1,1],[-.44,1,1],[.5,.04,.04]],14))

 function grow(b){
  const old=b.mesh,capacity=Math.max(32,b.capacity*2)
  const mesh=new T.InstancedMesh(b.geometry,b.material,capacity)
  mesh.name=b.name
  mesh.frustumCulled=false // the caller has already filtered people by distance
  mesh.setColorAt(0,white)
  mesh.instanceColor.setUsage(T.DynamicDrawUsage)
  mesh.instanceMatrix.setUsage(T.DynamicDrawUsage)
  if(old){
   mesh.instanceMatrix.array.set(old.instanceMatrix.array)
   mesh.instanceColor.array.set(old.instanceColor.array)
   old.removeFromParent();old.dispose()
  }
  group.add(mesh)
  b.capacity=capacity;b.mesh=mesh
 }

 let ox,oy,oz,ca,sa,scale
 // Write directly into the GPU upload buffers, without allocating per-part objects.
 // Pose = translation * heading * local yaw * local pitch * dimensions.
 function piece(b,color,x,y,z,w,h,d,pitch=0,yaw=0){
  if(b.count===b.capacity)grow(b)
  const i=b.count++,k=16*i,m=b.mesh.instanceMatrix.array
  let c=ca,s=sa
  if(yaw){
   const u=Math.cos(yaw),v=Math.sin(yaw)
   c=ca*u-sa*v;s=sa*u+ca*v
  }
  const r=pitch?Math.cos(pitch):1,t=pitch?Math.sin(pitch):0
  m[k]=w*c;m[k+1]=0;m[k+2]=-w*s;m[k+3]=0
  m[k+4]=h*s*t;m[k+5]=h*scale*r;m[k+6]=h*c*t;m[k+7]=0
  m[k+8]=d*s*r;m[k+9]=-d*scale*t;m[k+10]=d*c*r;m[k+11]=0
  m[k+12]=ox+ca*x+sa*z;m[k+13]=oy+y*scale;m[k+14]=oz+ca*z-sa*x;m[k+15]=1
  color.toArray(b.mesh.instanceColor.array,i*3)
 }
 function draw(p,detail){
  const seed=hash(p.id+37),child=p.age<15,elder=p.age>64
  const style=p.duty?5:seed%15
  const aoDai=!child&&(style===2||style===10)
  const uniform=child||style===6
  const pack=uniform||style===8||style===1
  const tote=!pack&&(style===11||style===4||style===12)
  const conical=!child&&(style===3||style===10)
  const cap=!conical&&(style===5||style===0||style===9)
  const longHair=aoDai||style===7||style===13
  const shorts=style===9||style===1
  const suit=style===12
  const top=p.duty?dutyColors[p.duty]:uniform?white:suit?trousers[0]:cloth[seed>>>28]
  const pants=p.duty?trousers[0]:aoDai?white:uniform?trousers[0]:trousers[(seed>>>6)&7]
  const shoes=seed&4?white:black
  const complexion=skin[(seed>>>16)%skin.length],locks=hair[elder?5+(seed&1):(seed>>>12)%5]
  const accent=p.duty?(p.duty==='rescue'?straw:top):cloth[(seed>>>20)&15]
  const breadth=.92+((seed>>>9)&15)*.011
  scale=(.936+((seed>>>3)&31)*.004)*(child?.57+.026*Math.max(0,p.age):elder?.948:1)
  ox=p.x;oy=p.y;oz=p.z;ca=Math.cos(p.yaw)*scale;sa=Math.sin(p.yaw)*scale
  const walk=!p.waiting
  const stride=elder?1.01:1.32
  const time=(p.distance||0)/(stride*scale)+((seed>>>8)&255)/256
  const phase=time-Math.floor(time)
  const sway=walk?Math.sin(tau*phase):0
  const hip=walk?.845+.047*sway*sway:.884
  const dx=walk?.02*sway:.012
  const pitch=elder?.14:walk?.062:.015
  const offset=.46*pitch
  const waist=hip+.074
  const far=detail===0,near=detail===2
  piece(shade,black,0,.012,.006,.55,1,.49)
  if(p.duty)piece(limb,p.duty==='aid'?ribbon:straw,dx,hip+.21,offset*.48,.415*breadth,.073,.29,pitch)
  piece(far?box:shirt,top,dx,hip+.26,offset*.48,.406*breadth,.592,.276,pitch)
  const headY=hip+.687,headZ=offset+.021
  if(far){
   piece(box,complexion,dx,headY,headZ,.197,.249,.222)
   piece(box,conical?straw:cap?accent:locks,dx,headY+.109,headZ,conical?.52:.214,.093,conical?.52:.252)
  }else{
   piece(limb,pants,dx,hip-.031,.002,.323*breadth,.121,.201)
   piece(limb,complexion,dx,hip+.552,offset,.118,.144,.112)
   const hx=child?1.13:1
   piece(face,complexion,dx,headY,headZ,.188*hx,.244*hx,.219*hx)
   piece(face,locks,dx,headY+.082,headZ-.016,.207*hx,.131*hx,.233*hx)
   piece(face,locks,dx,headY+.017,headZ-.071,.181*hx,.204*hx,.127*hx)
   if(longHair){
    piece(face,locks,dx,headY-.064,headZ-.124,.159,.33,.115,-.14)
    if(near)piece(rounded,locks,dx,headY+.069,headZ-.127,.136,.145,.125)
   }
   if(conical){
    piece(hat,straw,dx,headY+.209,headZ,.565,.213,.565,.075)
    piece(limb,edge,dx,headY+.102,headZ-.008,.557,.016,.561,.075)
    if(near)piece(limb,cream,dx,headY+.298,headZ+.006,.099,.015,.1,.075)
   }else if(cap){
    piece(face,accent,dx,headY+.101,headZ,.224*hx,.139*hx,.249*hx)
    piece(limb,accent,dx,headY+.062,headZ+.12,.212,.022,.186,.085)
   }
   if(near){
    for(const side of [-1,1]){
     piece(rounded,complexion,dx+.092*side,headY-.012,headZ,.036,.061,.041)
     piece(box,black,dx+.037*side,headY+.002,headZ+.104*hx,.015,.012,.009)
    }
    piece(rounded,complexion,dx,headY-.019,headZ+.11*hx,.032,.045,.029)
    piece(limb,aoDai?top:white,dx,hip+.543,offset,.152,.038,.154)
    if(uniform||suit)piece(box,ribbon,dx,hip+.415,offset+.14,.045,.216,.028,-.17+pitch)
    else if(!aoDai)piece(box,accent,dx-.091,hip+.376,offset+.127,.066,.061,.031,pitch)
   }
   if(pack){
    piece(shirt,accent,dx,hip+.293,-.191,.313,.408,.222,pitch)
    if(near){
     piece(box,pants,dx,hip+.225,-.296,.228,.127,.041)
     for(const s of [-1,1])piece(box,black,dx+s*.132,hip+.395,offset+.088,.038,.265,.045,pitch)
    }
   }
   if(aoDai&&near)piece(limb,accent,dx,waist+.037,.008,.398,.035,.291)
  }
  let kneeFront=0,kneeBack=0,hemFront=0,hemBack=0
  for(let side=-1;side<=1;side+=2){
   // During stance the foot retreats by exactly the forward distance walked.
   // During swing, smoothly return the foot and solve the knee in the sagittal plane.
   const t=side===1?phase:(phase+.5)%1
   const swing=walk?Math.max(0,(t-.56)/.44):0
   const lift=Math.sin(Math.PI*swing)
   const fz=walk?stride*(.28-t+swing*swing*(3-2*swing)):side*.045
   const fy=.092+.135*lift
   const fx=side*.092+dx
   const reach=Math.hypot(hip-fy,fz)
   const direction=Math.atan2(fz,hip-fy)
   const bend=Math.acos(Math.min(1,reach/.803))
   const leg=direction+bend
   const kz=.5*reach*Math.tan(bend)*Math.cos(direction)+fz*.5
   const ky=.5*reach*Math.tan(bend)*Math.sin(direction)+(hip+fy)*.5
   if(aoDai&&!far){
    kneeFront=Math.max(kneeFront,kz);kneeBack=Math.min(kneeBack,kz)
    hemFront=Math.max(hemFront,.5*(kz+fz));hemBack=Math.min(hemBack,.5*(kz+fz))
   }
   if(far){
    piece(box,pants,fx,hip*.5,fz*.5,.137,reach+.111,.148,-direction)
   }else{
    piece(limb,pants,fx,(hip+ky)*.5,kz*.5,.147,.425,.172,-leg)
    piece(limb,shorts?complexion:pants,fx,(ky+fy)*.5,(kz+fz)*.5,shorts?.103:.128,.439,.142,bend-direction)
    const toe=.24*lift*Math.cos(Math.PI*swing)
    piece(shoe,shoes,fx,fy-.031,fz+.058,.135,.108,.251,toe)
    if(near)piece(box,shoes===black?brown:black,fx,fy-.079,fz+.058,.111,.019,.2,toe)
   }
   const carry=side===1&&tote
   const phone=!walk&&side===-1&&style%3===1
   const swingArm=walk?Math.cos(tau*t)*(carry?.105:.39):phone?-.41:.096*side
   const upper=swingArm+.054,lower=upper-(phone?1.55:carry?.125:.308)
   const sx=dx+side*.218*breadth,sy=hip+.462,sz=offset
   const ey=sy-.291*Math.cos(upper),ez=sz-.291*Math.sin(upper)
   const wy=ey-.254*Math.cos(lower),wz=ez-.254*Math.sin(lower)
   const long=aoDai||suit||style===3||elder
   if(far)piece(box,top,sx,sy-.23,sz-.19*swingArm,.091,.491,.125,swingArm)
   else{
    piece(limb,top,sx,(sy+ey)/2,(sz+ez)/2,.114,.346,.153,upper)
    piece(limb,long?top:complexion,sx,(ey+wy)/2,(ez+wz)/2,.095,.287,.117,lower)
    piece(rounded,complexion,sx,wy-.035*Math.cos(lower),wz-.035*Math.sin(lower),.087,.146,.095,lower)
    if(near)piece(rounded,top,sx,sy,sz,.127,.143,.149)
    if(phone&&near){
     piece(box,black,sx,wy+.082,wz+.022,.081,.151,.02,-.32)
     piece(box,screen,sx,wy+.082,wz+.008,.069,.128,.01,-.32)
    }
    if(carry){
     const bag=style===12?brown:style===4?cream:accent
     piece(box,bag,sx+.044,wy-.259,wz,.148,.238,.297)
     if(near)for(const s of [-1,1])piece(box,brown,sx+.019,wy-.094,wz+.05*s,.023,.178,.021,-s*.46)
    }
   }
  }
  // The two slits of the áo dài follow the leading knee and trail over the calf.
  if(!far&&aoDai)for(const side of [-1,1]){
   const a=side*.105,b=(side>0?kneeFront:kneeBack)+side*.122,c=(side>0?hemFront:hemBack)+side*.118
   piece(box,top,dx,waist-.206,(a+b)/2,.359,Math.hypot(.412,b-a)+.023,.06,-Math.atan2(b-a,.412))
   piece(box,top,dx,waist-.551,(b+c)/2,.357,Math.hypot(.278,c-b)+.021,.061,-Math.atan2(c-b,.278))
  }
 }
 function update(items,detail=2){
  for(const b of batches)b.count=0
  for(const p of items)draw(p,detail)
  for(const {mesh,count} of batches){
   if(!mesh)continue
   mesh.count=count
   mesh.visible=count>0
   if(count)for(const buffer of [mesh.instanceMatrix,mesh.instanceColor]){
    buffer.clearUpdateRanges()
    buffer.addUpdateRange(0,count*buffer.itemSize)
    buffer.needsUpdate=true
   }
  }
 }
 update.dispose=()=>{
  for(const b of batches){
   b.mesh?.removeFromParent();b.mesh?.dispose();b.geometry.dispose()
   b.mesh=null;b.count=b.capacity=0
  }
  solid.dispose();contact.dispose()
 }
 return update
}
