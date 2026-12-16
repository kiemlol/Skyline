"""Street fleet, shared Blender and Three.js geometry. Units in m, nose points -Y.
Run blender -b --python-exit-code 1 --python tools/fleet.py. Optional PREVIEW=/path/image.png
Detail 0 keeps silhouettes, 1 adds wheels and trim, 2 adds fittings and animated parts.
"""
import bpy, json, os, math
from math import pi, sin, cos, atan2, hypot
from mathutils import Vector
bpy.ops.wm.read_factory_settings(use_empty=True)
sc=bpy.context.scene
sc.unit_settings.system='METRIC'
sc.render.engine='CYCLES'
sc.cycles.use_denoising=False
sc.view_settings.view_transform='AgX'
sc.view_settings.look='AgX - Medium High Contrast'
sc.world=bpy.data.worlds.new('Trời Đà Nẵng')
sc.world.use_nodes=True
sc.world.node_tree.nodes['Background'].inputs[0].default_value=(.64,.78,.98,1)
sc.world.node_tree.nodes['Background'].inputs[1].default_value=.77
mats={}
def material(color):
 if color in mats:return mats[color]
 m=bpy.data.materials.new(color);m.use_nodes=True
 rgb=tuple((int(color[i:i+2],16)/255)**2.2 for i in [1,3,5])+(1,)
 m.diffuse_color=rgb
 p=m.node_tree.nodes['Principled BSDF']
 p.inputs['Base Color'].default_value=rgb
 p.inputs['Metallic'].default_value=.66 if color in [chrome,glass,silver] else .23
 p.inputs['Roughness'].default_value=.74 if color in [tire,dark] else .17 if color==glass else .33
 if color in [lamp,amber,red]:
  p.inputs['Emission Color'].default_value=rgb;p.inputs['Emission Strength'].default_value=.38
 mats[color]=m
 return m
# Each shape uses stacked horizontal rings, with consistent exterior winding.
shapes=[]
def solid(rings):
 n=len(rings[0]);last=n*(len(rings)-1)
 faces=[list(reversed(range(n))),list(range(last,last+n))]
 for offset in range(0,last,n):
  for j in range(n):
   a=j+offset;b=(j+1)%n+offset
   faces.append([a,b,b+n,a+n])
 shapes.append(([tuple(round(u,5) for u in v) for r in rings for v in r],faces))
 return len(shapes)-1
sq=[(-.5,-.5),(.5,-.5),(.5,.5),(-.5,.5)]
octagon=[(-.38,-.5),(.38,-.5),(.5,-.39),(.5,.39),(.38,.5),(-.38,.5),(-.5,.39),(-.5,-.39)]
def block(levels,profile=octagon):
 return solid([[(x*w,y*d+offset,z) for x,y in profile] for z,w,d,offset in levels])
box=block([(-.5,1,1,0),(.5,1,1,0)],sq)
roundbox=block([(-.5,.92,.96,0),(-.32,1,1,0),(.32,1,1,0),(.5,.92,.96,0)])
hull=block([(-.5,.93,.95,0),(-.28,1,1,0),(.21,1,1,0),(.5,.94,.91,.008)])
saloon=block([(-.5,1,1,0),(.34,.82,.64,.031),(.5,.74,.55,.035)])
estate=block([(-.5,1,1,0),(.36,.89,.78,.071),(.5,.82,.74,.076)])
cab=block([(-.5,1,1,0),(.5,.94,.83,.055)])
tank=block([(-.5,.73,.86,0),(.08,1,1,0),(.5,.84,.82,.045)])
def radial(rings,n=12,spin=False):
 def v(a,z,r):
  x=r*.5*cos(a);y=r*.5*sin(a)
  return (z,x,y) if spin else (x,y,z)
 return solid([[v(2*pi*i/n,z,r) for i in range(n)] for z,r in rings])
tyre=radial([(-.5,.85),(-.34,1),(.34,1),(.5,.85)],12,True)
rim=radial([(-.5,1),(.5,1)],10,True)
post=radial([(-.5,1),(.5,1)],8)
head=radial([(-.5,.42),(-.27,.87),(.02,1),(.32,.8),(.5,.28)],10)
drum=radial([(-.5,.78),(-.43,.99),(.43,.99),(.5,.78)],12)
colors=['#f3f4f2','#d84b31','#469ba6','#f0b346','#304f7a','#bfc8ca','#252e3b','#24685d','#963738','#86bcb2','#ff8350','#708192','#b4ad9a','#28587c','#e8ded1']
glass='#203847';dark='#273136';tire='#161b21';silver='#b1b9bb';chrome='#dedfdc';lamp='#fff2bc';red='#d92229';amber='#ff961b';white='#f8f5e8'
# rig codes 1=wheel, 2=stop, 3=left indicator, 4=right, 5=headlight, 6=paint.
models=[]
def add(x,y,z,w,l,h,col,shape=box,detail=0,code=0,angle=0):
 assert min(w,l,h)>0
 parts.append([shape,*[round(a,4) for a in [x,y,z,w,l,h]],col,detail,code,round(angle,5)])
def paint(x,y,z,w,l,h,shape=box,detail=0,angle=0):
 add(x,y,z,w,l,h,body,shape,detail,6,angle)
def bar(x,y,z,Y,Z,r,col,detail=2):
 add(x,(y+Y)*.5,(z+Z)*.5,r,r,hypot(y-Y,z-Z),col,post,detail,angle=-atan2(Y-y,Z-z))
def wheel(x,y,r,width):
 # Wheels and hubs share the axis coded by each part's own y and z.
 add(x,y,r,width,r*2,r*2,tire,tyre,1,1)
 add(x,y,r,width+.023,r*1.32,r*1.32,silver,rim,1,1)
 add(x,y,r,width+.029,r*.98,r*.98,dark,rim,2,1)
 for a in (0,pi/3,pi*2/3):add(x,y,r,width+.035,r*1.09,r*.124,chrome,box,2,1,a)
 add(x,y,r,width+.042,r*.46,r*.46,silver,rim,2,1)
def lights(w,L,h,size=.32):
 for s in [-1,1]:
  for f in [-1,1]:
   # Inset a dark headlamp surround into the chamfered bumper.
   x=w*.302
   add(s*x,f*(L*.5-.046),h,size+.079,.133,.182,dark,roundbox,1)
   add(s*x,f*(L*.5+.031),h,size,.039,.124,lamp if f<0 else red,roundbox,1,5 if f<0 else 2)
   add(s*(x+size*.447),f*(L*.5+.043),h,.076,.051,.123,amber,box,1,3 if s>0 else 4)
def twoWheeler(i):
 global wheelRadius
 style=i//5
 wheelRadius=r=[.263,.299,.287][style]+.006*(i%3)
 W=.746+.019*(i%3);L=[1.85,1.957,2.023][style]+.032*(i%5)
 front=-(L*.5-r);rear=-front
 for y in [front,rear]:wheel(0,y,r,.122 if y<0 else .15)
 add(0,.175,.352,.284,.864,.17,dark,hull)
 paint(0,.408,.602,.446,.927,.335,tank)
 add(0,.319,.798,.391,.866,.145,tire,roundbox)
 if style==0:
  paint(0,-.406,.638,.445,.24,.616,tank,angle=.25)
  paint(0,-.543,.921,.52,.19,.279,roundbox)
 elif style==1:
  paint(0,-.262,.615,.245,.637,.183,roundbox,angle=-.43)
  paint(0,-.558,.837,.245,.178,.394,tank,1,.21)
 else:
  paint(0,-.205,.791,.408,.632,.285,tank)
  paint(0,-.549,.796,.36,.336,.348,tank)
  add(0,-.572,1.03,.34,.081,.304,glass,roundbox,1,0,.39)
 paint(0,front,r*1.91,.188,.45,.117,roundbox,1,.03)
 add(0,-.588,1.035,W,.073,.063,dark,roundbox,1)
 add(0,-.68,.928,.224,.095,.162,lamp,roundbox,1,5)
 add(0,.874,.667,.256,.081,.097,red,roundbox,1,2)
 add(0,.859,.548,.171,.056,.109,white,box,2,0,-.22)
 for s in [-1,1]:
  bar(s*.084,front,r,-.497,1,.046,chrome,1)
  bar(s*.132,rear,r,.206,.588,.055,dark,1)
  add(s*.324,-.582,1.212,.128,.071,.091,dark,head,2)
  bar(s*.314,-.624,1.044,-.582,1.214,.019,silver)
  for y,z in [(-.65,.913),(.875,.677)]:
   add(s*.163,y,z,.067,.06,.053,amber,box,2,3 if s>0 else 4)
 add(-.201,.53,.34,.113,.624,.125,silver,roundbox,1,0,.194)
 if i in (2,6,11,14):
  add(0,.683,1.006,.517,.436,.431,'#f6b12c' if i%2 else '#2e9a72',roundbox)
  add(0,.683,1.136,.523,.44,.04,white,box,1)
 # Helmet, visor, jacket, sleeves, seated legs and shoes.
 jacket=colors[(i*7+2)%15];pants='#344055'
 add(0,.028,1.114,.426,.334,.599,jacket,roundbox,0,0,.185)
 add(0,-.039,1.395,.158,.168,.165,'#b67755',post,1)
 add(0,-.076,1.553,.313,.36,.348,colors[(i+4)%15],head)
 add(0,-.182,1.547,.304,.213,.159,glass,head,1)
 for s in [-1,1]:
  bar(s*.216,-.023,1.301,-.24,1.028,.132,jacket,1)
  bar(s*.216,-.24,1.028,-.542,1.034,.118,jacket,1)
  add(s*.244,-.548,1.032,.116,.14,.1,'#c9835d',head,2)
  bar(s*.18,.138,.857,-.204,.739,.17,pants,1)
  bar(s*.18,-.204,.75,-.108,.402,.145,pants,1)
  add(s*.19,-.153,.389,.118,.251,.109,tire,roundbox,1)
 return W,L,['Xe tay ga','Xe số','Mô tô'][style]
def auto(i,k):
 global wheelRadius
 large=k==2;taxi=k==3;pickup=large and i>=4
 style=i%3
 W=(1.916 if large else 1.737)+.038*style
 L=(5.207 if pickup else 4.584 if large else 3.863 if style==0 else 4.413)+.047*(i%5)
 wheelRadius=r=(.38 if large else .313)+.009*(i%3)
 base=r*.74;belt=(1.145 if large else .943)+.031*(i%2)
 paint(0,0,(belt+base)*.5,W,L,belt-base,hull)
 add(0,0,base+.03,W*.945,L*.953,.166,dark,roundbox,1)
 loft=estate if style==0 or large else saloon
 ext=L*(.451 if pickup else .716 if loft==estate else .632)
 mid=L*(-.075 if pickup else .071 if loft==estate else .051)
 height=(.647 if large else .516)+.019*(i%4)
 add(0,mid,belt+height*.5-.04,W*.905,ext,height,glass,loft)
 roofY=mid+ext*(.074 if loft==estate else .033)
 roofL=ext*(.758 if loft==estate else .573)
 top=belt+height-.052
 paint(0,roofY,top,W*(.773 if loft==estate else .703),roofL,.092,roundbox)
 if not taxi and (i%4==2 or large):
  add(0,roofY-.057,top+.051,W*.526,roofL*.561,.027,glass,roundbox,1)
 if pickup:
  add(0,L*.328,belt-.009,W*.807,L*.297,.043,dark,roundbox)
  paint(0,L*.457,belt+.029,W*.894,.135,.146,roundbox,1)
 elif not large and style==2:
  paint(0,L*.442,belt+.105,W*.837,.188,.064,roundbox,1)
  for s in [-1,1]:add(s*.511,L*.441,belt+.066,.052,.089,.14,glass,box,2)
 for s in [-1,1]:
  for y in [-.313*L,.306*L]:
   wheel(s*(W*.5-.094),y,r,.227 if large else .207)
  if large:
   add(s*W*.311,roofY,top+.1,.044,roofL*.888,.053,silver,roundbox,1)
   for a in [-1,1]:add(s*W*.311,roofY+a*roofL*.395,top+.051,.071,.144,.082,dark,box,2)
  # Window posts taper with the glazed upper cabin.
  for j in ([.05,.293] if loft==estate and not pickup else [.056]):
   add(s*W*(.427 if loft==estate else .417),mid+ext*j,belt+height*.405,.079,.114,height*.905,dark,box,1)
  add(s*W*.465,mid-.294*ext,belt+.071,.143,.161,.06,dark,box,2)
  paint(s*W*.518,mid-.297*ext,belt+.106,.185,.182,.112,roundbox,1)
  for y in ([mid+.033] if pickup else [-.021*L,.207*L]):
   add(s*W*.498,y,belt-.209,.04,.179,.035,chrome,box,2)
  if taxi:
   add(s*W*.501,0,belt-.362,.043,L*.454,.136,'#f1b23a' if i!=1 else '#178c72',box,1)
   for n in range(8):add(s*W*.516,(n-4)*.139,belt-.363,.02,.072,.058,dark,box,2)
  if pickup:paint(s*W*.43,L*.333,belt+.021,.091,L*.286,.137,roundbox,1)
 lights(W,L,belt-.204,.312)
 add(0,-L*.499,belt-.221,W*.427,.069,.243,dark,roundbox,1)
 for n in range(3):add(0,-L*.509,belt-.302+.075*n,W*.376,.025,.019,silver,box,2)
 for s in [-1,1]:
  add(0,s*L*.485,base+.164,W*.806,.174,.125,dark,roundbox,1)
  add(0,s*L*.507,base+.224,.4,.034,.119,amber if taxi else white,box,2)
 if taxi:
  add(0,roofY,top+.134,.532,.269,.178,'#ffd249',roundbox)
  for n in range(4):add(-.122+n*.077,roofY-.137,top+.132,.039,.015,.065,dark,box,2)
 return W,L,'Taxi' if taxi else 'Bán tải' if pickup else 'SUV' if large else ['Hatchback','Sedan','Coupé'][style]
def commercial(i,k):
 global wheelRadius
 container=k==5;bus=k==6
 W=(2.446 if container or bus else 2.016+.096*(i%4))
 L=([8.42,9.115,10.65,11.143,11.822][i] if bus else 13.22+.44*i if container else 5.819+.376*i)
 wheelRadius=r=.477 if container else .432 if bus else .389+.016*(i%3)
 front=-L*.5
 cargo=colors[(i*3+4+(4 if container else 0))%15]
 add(0,0,r+.117,W*.884,L*.948,.461,dark,roundbox)
 axles=[front+(L*.207 if bus else 1.293),L*.5-(L*.237 if bus else 1.115)]
 if container:axles=[front+1.29,front+3.93,L*.5-2.97,L*.5-1.767,L*.5-.611]
 elif i>4 and not bus:axles.insert(1,axles[-1]-1.114)
 for x in [-1,1]:
  for y in axles:
   # Outer wheel arches protect the tyre from being buried in a full-width skirt.
   add(x*(W*.5-.017),y,r+.114,.055,2.43*r,2.08*r,dark,rim,1)
   wheel(x*(W*.5-.103),y,r,.296)
 lights(W,L,.849,.413)
 for s in [-1,1]:
  add(0,s*L*.496,.518,W*.918,.124,.181,silver,roundbox,1)
  add(0,s*L*.505,.586,.441,.053,.134,'#ffd249',box,2)
  add(s*W*.513,front+.285,2.226,.179,.243,.395,dark,roundbox,1)
  add(s*W*.463,front+.347,2.374,.281,.108,.074,dark,box,1)
 if bus:
  H=3.152+.066*(i%3)
  paint(0,0,1.035,W,L,1.298)
  add(0,0,2.178,W*.975,L*.996,1.436,glass)
  for x in [-1,1]:add(x*.426,front-.061,1.593,.682,.035,.034,tire,box,2)
  paint(0,0,H-.211,W,L,.454)
  add(0,0,H+.032,W*.979,L*.924,.149,white,roundbox,1)
  add(0,front-.008,1.46,W*.85,.057,.45,glass,box,1)
  add(0,front-.035,2.678,1.546,.042,.294,dark,box,1)
  for j in range(10):add((j-4.5)*.118,front-.063,2.681,.068,.029,.105+(j%2)*.031,amber,box,2)
  for s in [-1,1]:
   count=round(L/1.195)
   for j in range(count+1):add(s*(W*.492),-L*.49+L*.98*j/count,2.19,.063,.087,1.438,dark,box,1)
   add(s*(W*.502),0,1.351,.022,L*.976,.123,white,box,1)
   add(s*(W*.502),0,1.227,.024,L*.976,.073,'#ffd249',box,1)
   for h in range(4):add(s*W*.505,L*.405,1.04-.067*h,.035,L*.137,.038,dark,box,2)
  for y in (front+1.028,L*.056):
   add(-W*.504,y,1.585,.051,1.056,2.237,dark,box,1)
   for side in [-1,1]:
    add(-W*.52,y+.243*side,1.652,.037,.391,1.984,'#395c69',box,1)
  add(0,L*.118,H+.234,1.78,3.156,.271,silver,roundbox)
  for h in [-.633,.633]:
   add(0,L*.118+h,H+.384,1.071,1.071,.039,dark,post,1)
   add(0,L*.118+h,H+.425,.263,.263,.079,chrome,post,2)
  for h in [-.277,.337]:add(0,L*h,H+.156,.858,.947,.123,glass,roundbox,1)
  return W,L,'Xe buýt'
 cabLen=2.573 if container else 2.029
 mid=front+cabLen*.5
 paint(0,mid,1.065,W,cabLen,1.364)
 add(0,mid,2.106,W*.975,cabLen*.971,1.142,glass,cab)
 paint(0,mid+.111,2.774,W*.974,cabLen*.922,.371,roundbox)
 if container:paint(0,mid+.313,3.173,W*.908,cabLen*.713,.688,estate,1)
 add(0,front-.031,1.179,W*.579,.106,.689,dark,box,1)
 for j in range(5):add(0,front-.09,1.409-j*.111,W*.535,.043,.033,chrome,box,2)
 for s in [-1,1]:
  paint(s*W*.466,mid+.318,2.09,.102,.102,1.118,box,1)
  add(s*W*.498,mid+.188,1.38,.046,.186,.043,dark,box,2)
  add(s*W*.417,front+cabLen+.659,.691,.387,1.116,.578,silver,roundbox,1)
  add(s*W*.426,mid+.732,.493,.253,.669,.094,silver,box,1)
 gap=.251 if not container else .654
 depth=L-cabLen-gap
 center=L*.5-depth*.5
 floor=1.082 if not container else 1.242
 add(0,center,floor-.124,W*.95,depth,.24,dark,box,1)
 add(0,L*.5-.064,.92,W*.95,.121,.32,dark,box,1)
 height=2.418 if container else 1.873+.076*(i%3)
 if not container and i in (1,5):
  add(0,center,floor+height*.477,height*.961,height*.961,depth,chrome,drum,0,0,pi*.5)
  for j in [-.314,0,.314]:
   add(0,center+depth*j,floor+height*.477,height*.981,height*.981,.093,body,drum,1,6,pi*.5)
   add(0,center+depth*j,floor+height*.962,.429,.429,.151,silver,post,1)
  return W,L,'Xe bồn'
 if i in (0,3) and not container:
  height*=.409
  add(0,center,floor+height*.499,W*.969,depth,height,cargo)
  add(0,center,floor+height,W*.858,depth*.929,.047,dark)
  for j in range(3):
   for s in [-1,1]:
    add(s*.409,center+(j-1)*depth*.291,floor+height+.284,.74,depth*.268,.618,'#bc875b',box,1)
    add(s*.409,center+(j-1)*depth*.291,floor+height+.286,.75,.079,.643,white,box,2)
  return W,L,'Xe tải thùng lửng'
 add(0,center,floor+height*.5,W*.969,depth,height,cargo if container else '#e5e3d9')
 for s in [-1,1]:
  for z in [floor+.05,floor+height-.05]:
   add(s*W*.486,center,z,.066,depth,.113,silver,box,1)
  strips=round(depth/(.36 if container else .811))
  for j in range(strips):
   add(s*W*.485,center+((j+.5)/strips-.5)*depth,floor+height*.5,.053,.079,height*.933,cargo if container else silver,box,2)
  add(s*W*.416,L*.5+.021,floor+height*.5,.073,.063,height*.987,chrome,box,1)
  for j in [-.106,.301]:add(s*W*(.215+j*.41),L*.5+.052,floor+height*.5,.041,.049,height*.971,silver,box,2)
 add(0,L*.5+.015,floor+height*.5,.03,.044,height,dark,box,1)
 return W,L,'Đầu kéo container' if container else 'Xe tải thùng kín'
def save(collection,W,L,label,id):
 name=label+' %02d'%(id+1)
 positions=[];faces=[];colors=[];groups={}
 for shape,x,y,z,w,d,h,col,detail,rig,angle in parts:
  start=len(positions)
  vs,fs=shapes[shape]
  for u,v,t in vs:positions.append((x+u*w,y+v*d*cos(angle)-t*h*sin(angle),z+v*d*sin(angle)+t*h*cos(angle)))
  faces.extend([[start+j for j in face] for face in fs])
  colors.extend([col]*len(fs))
  if rig:groups.setdefault(rig,[]).extend(range(start,len(positions)))
 mesh=bpy.data.meshes.new(name)
 mesh.from_pydata(positions,[],faces)
 mesh.update()
 index={c:j for j,c in enumerate(dict.fromkeys(colors))}
 for c in index:mesh.materials.append(material(c))
 mesh.polygons.foreach_set('material_index',[index[c] for c in colors])
 ob=bpy.data.objects.new(name,mesh);collection.objects.link(ob)
 for rig,indices in groups.items():
  ob.vertex_groups.new(name=['','Bánh xe','Phanh','Xi nhan trái','Xi nhan phải','Đèn pha','Sơn xe'][rig]).add(indices,1,'REPLACE')
 ob.location=(6*id,offset,0)
 ob['Mã xe']=len(models);ob['Dài']=L;ob['Rộng']=W
 models.append(dict(name=name,width=round(W,3),length=round(L,3),wheel=round(wheelRadius,3),color=body,parts=parts))
offset=0
for k,(n,name) in enumerate([(15,'Xe máy'),(15,'Ô tô'),(8,'SUV và bán tải'),(4,'Taxi'),(8,'Xe tải'),(5,'Đầu kéo'),(5,'Xe buýt')]):
 collection=bpy.data.collections.new(name)
 sc.collection.children.link(collection)
 for i in range(n):
  parts=[]
  body=colors[(k*3+7*i)%15]
  if k==3:body=['#e9ede9','#f4bc39','#009e83','#4abfc7'][i]
  if k==6:body=['#edaa32','#289f87','#2b79a1','#cc5532','#70ac47'][i]
  W,L,label=twoWheeler(i) if not k else auto(i,k) if k<4 else commercial(i,k)
  save(collection,W,L,label,i)
 offset+=[5,7,7,8,14,17,17][k]
for screen in bpy.data.screens:
 for a in screen.areas:
  if a.type=='VIEW_3D':
   a.spaces.active.shading.color_type='MATERIAL'
   a.spaces.active.region_3d.view_location=(38,22,0)
   a.spaces.active.region_3d.view_distance=91
bpy.ops.wm.save_as_mainfile(filepath=os.path.abspath('DaNang-Fleet.blend'),compress=True)
with open('fleet.json','w') as f:json.dump(dict(models=models,shapes=shapes,colors=colors),f,ensure_ascii=False,separators=(',',':'))
print('Fleet',len(models),'models',len(shapes),'shared shapes')

if os.getenv('PREVIEW'):
 objects=list(sc.objects)
 for ob in objects:ob.hide_render=True
 bpy.ops.mesh.primitive_plane_add(size=650,location=(0,0,-.003))
 ground=bpy.context.object
 ground.data.materials.append(material('#75868a'))
 bpy.ops.object.light_add(type='SUN',location=(33,-41,52))
 sun=bpy.context.object
 sun.data.energy=4.2;sun.data.angle=.153
 sun.data.color=(1,.91,.79)
 sun.rotation_euler=(-sun.location).to_track_quat('-Z','Y').to_euler()
 bpy.ops.object.camera_add()
 camera=bpy.context.object;camera.data.type='ORTHO';sc.camera=camera
 sc.view_settings.exposure=.56
 camera.rotation_euler=Vector((-.68,1,-.71)).to_track_quat('-Z','Y').to_euler()
 rot=camera.rotation_euler.to_matrix()
 from mathutils import Matrix
 points=[]
 def place(i,x,y):
  ob=next(o for o in objects if o['Mã xe']==i)
  ob.hide_render=False
  ob.location=(x,y+ob['Dài']*.5,0)
  points.extend(rot.transposed()@(v.co+ob.location) for v in ob.data.vertices)
 # Freight, public and private vehicles in a single motor pool.
 for n,(id,x) in enumerate([(51,0),(47,3.31),(44,6.41),(55,9.62),(58,12.84)]):place(id,x,0)
 for id,x in [(34,15.94),(31,18.76),(39,21.33),(17,23.93),(21,26.55)]:place(id,x,0)
 for id,x in [(0,4),(2,5.15),(7,6.3),(11,7.45),(14,8.6)]:place(id,x,-3.1)
 for id,x in [(30,10.9),(16,13.66),(40,16.3),(26,18.97)]:place(id,x,-5.95)
 lo=Vector(tuple(min(p[j] for p in points) for j in range(3)))
 hi=Vector(tuple(max(p[j] for p in points) for j in range(3)))
 sc.render.resolution_x=1600;sc.render.resolution_y=1060
 sc.render.resolution_percentage=100
 sc.render.image_settings.file_format='PNG'
 sc.cycles.samples=int(os.getenv('SAMPLES','10'))
 camera.data.ortho_scale=max(hi.x-lo.x,(hi.y-lo.y)*sc.render.resolution_x/sc.render.resolution_y)*1.094
 camera.data.clip_end=500
 camera.location=rot@((lo+hi)*.5+Vector((0,0,160)))
 sc.render.filepath=os.environ['PREVIEW']
 bpy.ops.render.render(write_still=True)
