"""Run blender -b -t 2 --python-exit-code 1 --python tools/trade.py in the repository."""
import bpy, json, math
from math import sin,cos,pi
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.context.preferences.filepaths.save_version=0
scene=bpy.context.scene
scene.unit_settings.system='METRIC'
shapes=json.load(open('buildings.json'))['shapes']
kits={}
colors={}
grey='#879499'; steel='#344859'; cream='#f7ebcd'; teal='#10767e'; red='#c64e35'; gold='#ffb939'; glass='#29617c'
paint=[red,teal,'#e6ac50','#365a8c','#79a68a']
def start(id,name):
 global parts
 parts=[]
 kits[id]=dict(name=name,parts=parts)
def box(x,y,z,w,d,h,c,shape=0,lod=0,rot=0):
 parts.append([shape,x,y,z,w,d,h,c,0,lod,rot])
def container(x,y,z,i):
 box(x,y,z+1,4.8,2.12,2,paint[i%5])
 for j in range(-5,6):
  box(x+j*.42,y-1.07,z+1,.075,.04,1.83,steel,0,1)
 for j in (-1,1):
  box(x+j*2.42,y,z+1,.07,2.1,.14,cream,0,1)
def yard():
 box(0,0,-.41,20,16,1,grey)
 for x in range(-9,10,3):box(x,-5,.11,.11,5,.035,cream,0,1)
def shed(c):
 box(0,3,2.5,18,9,5,c)
 box(0,3,5.7,18.8,9.6,1.7,steel,1)
 for x in (-6,0,6):
  box(x,-1.6,1.9,4,.32,3.8,steel)
  box(x,-2.2,3.98,4.5,1.6,.24,gold)
  for z in range(8):box(x,-1.81,.35+.4*z,3.7,.16,.34,grey,0,1)
  for j in (-1,1):box(x+j*2,-2,.54,.18,.18,1,gold,2,1)
for i,id in enumerate(['tien','lien']):
 start(id,['Cảng Tiên Sa','Cảng Liên Chiểu'][i]);yard()
 c=[gold,red][i]
 for x in (-6,6):
  for y in (-1,5):
   box(x,y,6,.85,1,12,c)
   box(x,y,.45,2,1.5,.72,steel)
  box(x,3,12,1.35,14,1.1,c)
  for k in range(4):box(x,3,12.7+k*.27,.15,13,.12,cream,0,1)
 box(0,6,11.7,15,1,1,c)
 box(-3,6,10.6,2,1.6,1.5,glass)
 for x in (-1,1):box(x,6,8,.06,.06,6,steel)
 for j in range(3):
  for k in range(2):container((j-1)*5.4,-5+k*2.3,.14,i+j+k)
start('depot','Kho trung chuyển');yard();shed(teal)
container(5,-5,.14,0)
start('rail','Ga hàng hóa');yard();shed('#a45d42')
for y in (-6,-4.7):box(0,y,.23,20,.13,.17,steel)
for x in range(-9,10):box(x,-5.35,.13,.29,2,.13,'#675244',0,1)
start('air','Nhà ga hàng không');yard()
box(0,4,2.24,19,7,4.4,glass)
for x in range(-9,10,2):box(x,.42,2.3,.2,.29,4.5,cream)
box(0,3,4.6,20,9,.38,cream)
for x in range(-8,9,4):box(x,-.72,4.98,2.6,2,.23,teal,0,1)
box(6,5,7,2,2,8,cream,2)
box(6,5,11,4,4,2,glass,2)
box(6,5,12.2,4.4,4.4,.4,cream,2)
box(6,5,13.7,.14,.14,3,red,2)
start('park','Công viên ven đường')
box(0,0,-.31,20,16,.81,'#77ab54')
for w,d in [(20,2),(2,16)]:box(0,0,.14,w,d,.12,cream)
for w,h,c in [(6,.28,cream),(5.4,.36,'#62b9c8'),(1,1.5,grey)]:box(0,0,h/2+.17,w,w,h,c,2)
for x in (-8,-4,4,8):
 for y in (-5,5):
  box(x,y,1.3,.45,.45,2.6,'#6f523d',2)
  box(x,y,3,3.7,3.7,4,('#387349' if abs(x)>5 else '#60983e'),3)
start('boat','Tàu container')
box(0,0,.13,25,6.4,1.9,red)
box(0,0,1.28,24,6.2,1.15,steel)
box(-9,0,3,4,5.4,3.1,cream);box(-9,0,4.2,4.2,5.6,.64,glass)
box(-9,0,4.78,4.6,5.9,.45,cream);box(-10,0,6,.22,.22,3,steel)
for j in range(3):
 for i in range(2):
  for k in range(2):container(-3+j*5.2,i*2.3-1.15,1.9+2.1*k,i+j+k)
start('train','Tàu hàng')
box(0,0,.62,17,2.4,.62,steel)
box(6,0,2,4.3,2.25,2.6,red);box(7,0,2.64,2.5,2.34,.79,glass)
for i in range(2):container(-5.6+i*5.2,0,1,i+2)
start('jet','Máy bay chở hàng')
box(0,0,1,11,1.28,1.45,cream,3)
for sign in (-1,1):
 box(-.35,sign*2.45,1,1.54,5,.24,teal,0,0,sign*.35)
 box(0,sign*2.1,.7,2,.89,.82,steel,3)
box(-4,0,1.92,1.6,.26,1.95,teal)
box(3.83,0,1.3,1,.94,.41,glass,3)
for i,(key,model) in enumerate(kits.items()):
 vs=[];fs=[];cs=[]
 for shape,x,y,z,w,d,h,c,_,_,rot in model['parts']:
  v,f=shapes[shape];at=len(vs)
  for a,b,t in v:vs.append((x+w*a*cos(rot)-d*b*sin(rot),y+w*a*sin(rot)+d*b*cos(rot),z+h*t))
  fs.extend([[at+n for n in face] for face in f])
  cs.extend([c]*len(f))
  if c not in colors:
   mat=bpy.data.materials.new(c);mat.diffuse_color=tuple((int(c[j:j+2],16)/255)**2.2 for j in [1,3,5])+(1,)
   colors[c]=mat
 mesh=bpy.data.meshes.new(key);mesh.from_pydata(vs,[],fs);mesh.update()
 for mat in colors.values():mesh.materials.append(mat)
 for face,c in zip(mesh.polygons,cs):face.material_index=list(colors).index(c)
 obj=bpy.data.objects.new(model['name'],mesh);scene.collection.objects.link(obj)
 obj.location=(32*(i%3-1),24*(1-i//3),0)
json.dump(kits,open('trade.json','w'),ensure_ascii=False,separators=(',',':'))
bpy.ops.wm.save_as_mainfile(filepath=bpy.path.abspath('//DaNang-Logistics.blend'),compress=True)
