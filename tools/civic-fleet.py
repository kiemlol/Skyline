"""Blender fleet for public services, local X across, -Y forward, Z up, units m.
Run from the project root with blender -b --python-exit-code 1 --python tools/civic-fleet.py.
Uses the common stock of procedural primitives from the civilian fleet.
"""
import bpy,json,math,os
from math import sin,cos,pi
from mathutils import Vector
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.context.preferences.filepaths.save_version=0
sc=bpy.context.scene
sc.unit_settings.system='METRIC'
sc.world=bpy.data.worlds.new('Bầu trời ven biển')
sc.world.use_nodes=True
sky=sc.world.node_tree.nodes['Background']
sky.inputs[0].default_value=(.6,.76,1,1)
sky.inputs[1].default_value=.8
sc.render.engine='CYCLES'
sc.view_settings.view_transform='AgX'
sc.view_settings.look='AgX - Medium High Contrast'
sc.view_settings.exposure=.6
with open('fleet.json') as f:shapes=json.load(f)['shapes']
box,curve,hull,sedan,wagon,cab,tank,tire,disk,post,head,drum=range(12)
models={}
white='#fafaf3';metal='#c4d2d5';steel='#6a7d88';grey='#283843';tyre='#192128'
glass='#24445a';shine='#417487';red='#dc2e31';blue='#1676e6';darkblue='#123f75'
yellow='#ffb627';gold='#ffde54';lemon='#f2ff77';amber='#ff751e';lamp='#fffec9'
green='#10865d';light='#78c642';skyblue='#1a9bbe';teal='#08787f'
sides=(-1,1)
def add(x,y,z,w,d,h,c,shape=box,angle=0,rig=0):
 assert min(w,d,h)>0
 parts.append([shape,*[round(v,4) for v in (x,y,z,w,d,h)],c,round(angle,5),rig])
def begin(kind,name,w,l,r,axles):
 global parts,X,F,B,R,model
 parts=[];X=w/2;F=-l/2;B=l/2;R=r
 model=models[kind]=dict(name=name,width=w,length=l,wheel=r,parts=parts,pivot=[0,0],travel=0,slide=0)
 add(0,0,r+.08,w*.89,l*.923,.36,grey,curve)
 for s in sides:
  for y in axles:
   x=s*(X-r*.22)
   add(x,y,r+.07,r*.45,r*2.35,r*2.19,grey,disk)
   add(x,y,r,r*.63,r*2,r*2,tyre,tire,0,1)
   add(x,y,r,r*.68,r*1.34,r*1.34,metal,disk,0,1)
   add(x,y,r,r*.72,r*1.06,r*1.06,steel,disk,0,1)
   for a in [0,pi/3,-pi/3]:add(x,y,r,r*.77,r*1.03,r*.14,white,box,a,1)
   add(x,y,r,r*.81,r*.51,r*.51,grey,disk,0,1)
   add(x,y,r,r*.85,r*.3,r*.3,metal,disk,0,1)
 for j in sides:
  y=B*j
  add(0,y-j*.04,r+.03,w*.985,.16,.21,grey,curve)
  add(0,y+j*.066,r+.08,.43,.033,.13,white)
  add(0,y+j*.086,r+.08,.33,.012,.032,grey)
  for s in sides:
   add(s*X*.72,y-j*.028,r+.3,.46,.118,.218,grey,curve)
   add(s*X*.72,y+j*.037,r+.3,.369,.035,.148,lamp if j<0 else red,curve)
   add(s*X*.854,y+j*.054,r+.3,.1,.032,.144,amber)
def mirrors(y,z):
 for s in sides:
  add(s*X,y,z+.078,.39,.07,.063,grey)
  add(s*(X+.168),y,z,.135,.176,.32,grey,curve)
  add(s*(X+.168),y+.093,z,.116,.03,.26,metal)
def emergency(y,z,color=blue):
 add(0,y,z+.054,1.47,.268,.094,grey,curve)
 add(0,y,z+.15,1.381,.24,.13,white,curve)
 for s in sides:
  c=red if s<0 else color
  add(.452*s,y,z+.171,.562,.295,.151,c,curve,0,2 if s<0 else 3)
  add(.452*s,y,z+.255,.369,.08,.014,white)
def vents(y,z,n,w,c=steel):
 for i in range(n):add(0,y,z+.079*i,w,.045,.026,c)
def lorry(color,length):
 mid=F+length/2
 add(0,mid,1.02,X*2,length,1.29,color,curve)
 add(0,mid,2.045,X*1.973,length*.981,1.156,glass,cab)
 add(0,mid+.109,2.655,X*1.99,length*.905,.234,color,curve)
 add(0,F+.171,2.584,X*1.785,.238,.105,grey,curve)
 add(0,F-.036,1.064,1.27,.092,.576,tyre,curve)
 vents(F-.091,.88,6,1.11,metal)
 add(0,F-.026,1.464,1.94,.062,.125,white)
 add(0,F+.172,2.064,.042,.046,1.041,grey,box,-.22)
 for s in sides:
  add(s*.469,F+.077,1.671,.64,.114,.034,grey)
  add(s*(X-.053),mid+.45,2.039,.083,.116,1.065,color)
  add(s*X,mid+.309,1.331,.053,.183,.062,grey)
  add(s*X,mid+.725,.616,.215,.597,.089,metal)
  add(s*X,mid,1.137,.044,length*.851,.105,white)
 mirrors(F+.349,2.136)
def hatch(x,y,z):
 add(x,y,z,.754,1.089,.099,steel,curve)
 add(x,y,z+.05,.696,1.046,.099,white,curve)
 for n in range(6):add(x,y-.33+n*.133,z+.107,.547,.058,.032,grey)

# Waste compactor with split hydraulic pivots and rear lifting carriage.
begin('garbage','Xe ép rác',2.34,7.7,.455,[-2.56,1.485,2.584])
lorry(white,2.09)
add(0,F+1.065,2.789,1.054,.316,.087,grey)
for s in sides:add(.386*s,F+1.065,2.921,.213,.213,.198,amber,post,0,4)
add(0,.409,.881,2.177,4.194,.282,grey)
add(0,.409,1.954,2.323,4.174,2.283,green,curve)
add(0,.49,3.005,2.05,3.682,.244,light,curve)
for s in sides:
 add(X*s,.406,1.456,.036,3.658,.365,light)
 add(X*s,.406,1.222,.04,3.659,.055,lemon)
 for n in range(6):
  add(s*(X+.019),-1.214+n*.639,2.285,.078,.065,1.191,light,box,.22)
 for n in range(5):add(s*.705,-1.14+n*.75,3.137,.865,.068,.028,green)
 add(X*s,2.809,2.029,.144,.231,1.914,grey,curve,.31)
 add(X*s,2.919,2.311,.153,.238,.845,yellow,curve,.31)
 add(X*s,2.674,1.579,.101,.163,.633,metal,box,.31)
 add(s*1.02,2.272,2.999,.164,.164,.235,amber,post,0,4)
 add(s*1.02,3.214,1.258,.153,.281,.414,red,curve)
add(0,2.686,2.134,2.221,.985,2.008,green,curve,.293)
add(0,3.16,1.676,1.928,.342,1.338,grey,box,.293)
add(0,3.481,.766,2.11,.662,.308,green,curve)
model.update(pivot=[3.311,1.409],travel=1.26)
for s in sides:add(.801*s,3.458,1.096,.128,.159,.809,yellow,box,.34,5)
add(0,3.596,.812,1.76,.278,.153,yellow,box,0,5)
for i in range(8):add(-.741+i*.211,3.749,.812,.111,.031,.128,grey,box,0,5)

# Ambulance with a stepped roof, twin rear doors and six-point medical emblems.
begin('ambulance','Xe cứu thương',2.05,5.6,.342,[-1.823,1.799])
add(0,0,.773,2.04,5.61,1.038,white,curve)
add(0,.391,1.662,1.972,4.787,1.519,glass,cab)
add(0,1.032,1.83,2.022,3.468,1.496,white)
add(0,.572,2.434,2.038,4.506,.365,white,curve)
add(0,F+.41,1.224,1.839,.824,.276,white,curve,.184)
add(0,F-.014,.823,1.012,.081,.342,grey,curve)
vents(F-.06,.741,3,.916,metal)
mirrors(-1.762,1.514)
emergency(-1.201,2.598)
hatch(0,1.437,2.621)
for s in sides:
 add(s*1.019,.301,1.112,.032,4.335,.208,red)
 add(s*1.014,.301,.944,.032,4.335,.05,teal)
 add(s*.971,-.765,1.728,.072,.084,1.163,grey)
 add(s*1.026,.011,1.812,.065,1.032,.728,glass,curve)
 add(s*1.023,.624,1.876,.039,.038,1.288,steel)
 add(s*1.023,.842,1.435,.047,.172,.047,grey)
 for a in (0,pi/3,-pi/3):add(s*1.021,1.696,1.892,.048,.228,1.039,skyblue,box,a)
 add(s*1.055,1.696,1.892,.041,.057,.719,white)
 add(s*.471,2.776,1.877,.806,.044,.689,glass,curve)
 add(s*.853,2.771,2.394,.224,.067,.153,red,curve,0,2)
 add(s*.91,2.779,1.185,.143,.078,.529,red,curve)
add(0,.131,2.623,.295,1.1,.036,skyblue)
add(0,.131,2.625,1.105,.295,.036,skyblue)
add(0,B-.018,1.619,.023,.033,1.662,grey)
add(0,B-.007,1.234,1.64,.038,.146,red)

# Ladder truck, roll-up tool cupboards, hose reels and telescoping ladder.
begin('fire','Xe chữa cháy',2.4,8.0,.467,[-2.556,2.242])
lorry(red,2.865)
emergency(-3.181,2.754,red)
add(0,1.436,1.674,2.351,5.013,1.991,red)
add(0,1.436,2.674,2.208,4.889,.111,steel)
add(0,1.436,2.819,1.663,4.651,.231,grey)
for s in sides:
 add(s*1.148,-1.839,2.094,.107,.077,1.018,red)
 add(s*1.183,1.425,1.002,.048,4.947,.127,lemon)
 add(s*1.183,1.425,2.484,.048,4.947,.078,white)
 for y in [-.234,1.335,2.989]:
  add(s*1.186,y,1.786,.066,1.438,1.177,grey)
  add(s*1.224,y,1.786,.038,1.312,1.039,metal)
  for n in range(6):add(s*1.246,y,1.391+n*.153,.022,1.31,.038,steel)
  add(s*1.261,y,1.321,.058,.311,.068,tyre)
 for n in range(3):add(s*1.053,1.437,2.812+.102*n,.111,4.485,.101,white if n==1 else red,curve)
 add(s*1.044,3.789,2.789,.206,.206,.208,red,post,0,2)
 add(s*.594,3.965,1.786,.851,.073,1.318,grey)
 for r,c,y in [(.705,steel,4.032),(.582,red,4.071),(.266,white,4.103)]:
  add(s*.594,y,1.812,r,r,.053,c,drum,pi/2)
add(0,2.591,3.011,1.361,1.361,.304,red,post)
model.update(pivot=[2.591,3.276],travel=-.542)
for s in sides:
 for x,z in [(.425,3.253),(.313,3.409)]:
  add(s*x,-.166,z,.079,6.378,.134,metal,box,0,5)
for i in range(21):add(0,-3.238+i*.303,3.359,.839,.049,.051,white,box,0,5)
add(0,-3.29,3.41,.956,.206,.197,yellow,curve,0,5)

# White and blue traffic patrol saloon.
begin('police','Xe tuần tra',1.84,4.7,.32,[-1.462,1.417])
add(0,0,.683,1.841,4.71,.839,white,hull)
add(0,.191,1.336,1.667,3.084,.603,glass,sedan)
add(0,.303,1.628,1.312,1.774,.09,white,curve)
add(0,-1.843,1.099,1.132,.718,.035,darkblue,curve)
add(0,F-.01,.775,.786,.088,.315,grey,curve)
vents(F-.061,.677,3,.668,metal)
emergency(.065,1.676)
for s in sides:
 add(s*.782,.276,1.328,.111,.084,.536,grey)
 add(s*.919,.017,.815,.035,3.937,.206,darkblue)
 add(s*.919,.017,.692,.032,3.938,.042,gold)
 add(s*.946,-.309,.813,.038,.34,.34,gold,disk)
 add(s*.97,-.309,.813,.028,.22,.22,darkblue,disk)
 for i in range(6):add(s*.944,.224+.142*i,.829,.024,.073,.091,white)
 add(s*.929,-.859,1.083,.229,.183,.112,darkblue,curve)
 add(s*.512,B-.213,1.052,.09,.101,.166,steel)
 add(s*.289,F-.08,.733,.177,.039,.071,blue if s>0 else red,box,0,3 if s>0 else 2)
add(0,B-.217,1.146,1.451,.197,.059,darkblue,curve)

# Gold school shuttle, amber loading lights, powered sliding door.
begin('school','Xe đưa đón học sinh',2.28,7.4,.415,[-2.23,2.132])
add(0,0,.999,2.282,7.373,1.276,yellow)
add(0,0,2.092,2.231,7.319,1.186,glass)
add(0,0,2.752,2.277,7.388,.323,yellow,curve)
add(0,.143,2.929,2.128,6.561,.164,white,curve)
add(0,0,1.474,2.293,7.393,.102,grey)
add(0,0,1.23,2.298,7.392,.077,grey)
add(0,.287,3.086,1.486,2.184,.192,metal,curve)
for i in [-.222,.811]:
 add(0,i,3.195,.821,.821,.053,grey,post)
 add(0,i,3.231,.251,.251,.037,metal,post)
hatch(0,-2.02,3.011)
mirrors(-3.369,2.099)
for s in sides:
 for n in range(8):add(s*1.121,-3.537+n*1.011,2.106,.086,.093,1.137,grey)
 add(s*1.114,0,2.368,.035,7.323,.061,steel)
 for j in sides:
  add(s*.851,j*3.688,2.703,.194,.051,.162,amber,curve,0,4)
  add(s*.651,j*3.688,2.703,.161,.056,.162,red,curve,0,2)
 add(s*.389,F+.009,1.687,.622,.087,.049,tyre)
add(0,F-.016,2.491,1.282,.049,.323,grey,curve)
for i in range(9):add(0.114*(i-4),F-.049,2.491,.067,.024,.123+(i%3)*.031,gold)
add(0,F-.011,.939,1.115,.069,.34,grey,curve)
vents(F-.055,.827,4,.998)
add(-1.152,-2.101,1.483,.04,1.117,2.125,grey)
model.update(slide=.927)
add(-1.187,-2.101,1.491,.056,1.091,2.088,yellow,box,0,6)
add(-1.226,-2.101,1.674,.053,.937,1.465,glass,box,0,6)
add(-1.257,-2.101,1.674,.022,.058,1.468,grey,box,0,6)
add(-1.261,-2.101,1.264,.022,.937,.068,gold,box,0,6)

# Preserve individual axle pivots and hydraulic joints for animation in Blender.
materials={}
def paint(hex):
 if hex not in materials:
  rgb=tuple((int(hex[i:i+2],16)/255)**2.2 for i in [1,3,5])+(1,)
  m=bpy.data.materials.new(hex)
  m.diffuse_color=rgb;m.use_nodes=True
  node=m.node_tree.nodes['Principled BSDF']
  node.inputs['Base Color'].default_value=rgb
  node.inputs['Roughness'].default_value=.17 if hex==glass else .38
  node.inputs['Metallic'].default_value=.56 if hex in [metal,steel] else .14
  materials[hex]=m
 return materials[hex]
for i,(kind,model) in enumerate(models.items()):
 collection=bpy.data.collections.new(model['name']);sc.collection.children.link(collection)
 root=bpy.data.objects.new(model['name'],None);collection.objects.link(root)
 root.location=((i-2)*3.55,model['length']/2,0);root.empty_display_size=.24
 groups={}
 for key,x,y,z,w,d,h,c,a,rig in model['parts']:
  py,pz=(y,z) if rig==1 else model['pivot'] if rig==5 else (0,0)
  points,faces,cols=groups.setdefault((rig,py,pz),([],[],[]))
  vs,fs=shapes[key];start=len(points)
  for u,v,t in vs:points.append((x+u*w,y+v*d*cos(a)-t*h*sin(a)-py,z+v*d*sin(a)+t*h*cos(a)-pz))
  faces.extend([[start+j for j in face] for face in fs])
  cols.extend([c]*len(fs))
 for (rig,y,z),(points,faces,cols) in groups.items():
  name=['Thân xe','Trục bánh','Đèn đỏ','Đèn xanh','Đèn báo','Thủy lực','Cửa lùa'][rig]
  mesh=bpy.data.meshes.new(name);mesh.from_pydata(points,[],faces);mesh.update()
  index={c:i for i,c in enumerate(dict.fromkeys(cols))}
  for c in index:mesh.materials.append(paint(c))
  mesh.polygons.foreach_set('material_index',[index[c] for c in cols])
  ob=bpy.data.objects.new(name,mesh);collection.objects.link(ob)
  ob.parent=root;ob.location=(0,y,z)
  if rig in [1,5,6]:
   for frame,f in [(1,0),(36,1),(74,0)]:
    if rig==6:
     ob.location.y=f*model['slide'];ob.keyframe_insert(data_path='location',index=1,frame=frame)
    else:
     ob.rotation_euler.x=f*(2*pi if rig==1 else model['travel'])
     ob.keyframe_insert(data_path='rotation_euler',index=0,frame=frame)
sc.frame_end=74;sc.frame_set(1)
for screen in bpy.data.screens:
 for a in screen.areas:
  if a.type=='VIEW_3D':
   a.spaces.active.shading.color_type='MATERIAL'
   a.spaces.active.region_3d.view_location=(0,3,1)
   a.spaces.active.region_3d.view_distance=17
bpy.ops.wm.save_as_mainfile(filepath=os.path.abspath('DaNang-Civic-Fleet.blend'),compress=True)
with open('civic-fleet.json','w') as f:json.dump(dict(models=models,shapes=shapes),f,separators=(',',':'),ensure_ascii=False)
if os.getenv('PREVIEW'):
 bpy.ops.mesh.primitive_plane_add(size=150,location=(0,0,-.016));bpy.context.object.data.materials.append(paint('#76939b'))
 bpy.ops.object.light_add(type='SUN',location=(-17,-31,43))
 sun=bpy.context.object;sun.data.energy=4;sun.data.angle=.17
 sun.rotation_euler=(-sun.location).to_track_quat('-Z','Y').to_euler()
 bpy.ops.object.camera_add(location=(-12,-28,20))
 cam=bpy.context.object;sc.camera=cam;cam.data.type='ORTHO';cam.data.ortho_scale=20.8
 cam.rotation_euler=(Vector((0,3.1,1))-cam.location).to_track_quat('-Z','Y').to_euler()
 sc.render.resolution_percentage=55;sc.cycles.samples=4;sc.cycles.use_denoising=False
 sc.render.filepath=os.environ['PREVIEW']
 bpy.ops.render.render(write_still=True)
