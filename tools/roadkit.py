"""Author five 48 m street modules in Blender and export their strips for Three.js."""
import bpy,os,json
bpy.ops.wm.read_factory_settings(use_empty=True)
scene=bpy.context.scene
scene.unit_settings.system='METRIC'
kinds=[]
materials={}
def strip(name,x0,x1,z,color,dashed=False):
 mat=materials.get(color)
 if not mat:
  mat=bpy.data.materials.new(name)
  mat.diffuse_color=[(int(color[i:i+2],16)/255)**2.2 for i in [1,3,5]]+[1.]
  materials[color]=mat
 for y in (range(0,48,8) if dashed else [0]):
  length=4 if dashed else 48
  bpy.ops.mesh.primitive_cube_add(size=1,location=(offset+(x0+x1)/2,y+length/2,(z-.3)/2))
  obj=bpy.context.object
  obj.name=street+' • '+name
  obj.dimensions=(x1-x0,length,z+.3)
  obj.data.materials.append(mat)
  if not y:
   bpy.context.view_layer.update()
   # Export lateral limits and heights of the Blender module, in metres.
   section.append([round(obj.location.x-offset-obj.dimensions.x/2,3),round(obj.location.x-offset+obj.dimensions.x/2,3),z,color,dashed])
offset=0
for street,width,lanes,walk,speed,cost,grade in [('Hẻm',6,1,.7,20,2,16),('Dân cư',12,2,2.5,40,5,14),('Nội đô',20,4,3,50,10,12),('Đại lộ',32,6,4.5,60,18,10),('Cao tốc',36,6,5,100,26,7)]:
 section=[]
 half=width/2
 road=half-walk
 strip('Mặt đường',-half,half,0,'#444e55')
 for sign in (-1,1):
  cx=sign*(road+walk/2)
  strip('Lề',cx-walk/2,cx+walk/2,.12,'#b8b8ae' if speed<100 else '#697379')
  cx=sign*road
  strip('Bó vỉa',cx-.15,cx+.15,.16,'#ebe8db')
  if lanes>=2:
   cx=sign*(road-.36)
   strip('Mép làn',cx-.075,cx+.075,.035,'#fffbe8')
 if lanes>=2:
  strip('Tim đường',-.12,.12,.04,'#ffc14f')
  for i in range(1,lanes):
   if i*2==lanes:continue
   x=road*(2*i/lanes-1)
   strip('Phân làn',x-.11,x+.11,.045,'#f4f5ed',True)
 if width>=32:
  strip('Dải phân cách',-.95,.95,.21,'#92aa5c' if speed<100 else '#aeb6b9')
 kinds.append(dict(name=street,width=width,lanes=lanes,speed=speed,cost=cost,grade=grade,walk=walk,section=section))
 offset+=width+15
for a in bpy.context.screen.areas:
 if a.type=='VIEW_3D':
  v=a.spaces.active
  v.shading.color_type='MATERIAL'
  v.overlay.show_overlays=False
  v.region_3d.view_distance=135
  v.region_3d.view_location=(60,24,0)
bpy.ops.object.select_all(action='DESELECT')
with open('streets.json','w') as f:json.dump(kinds,f,ensure_ascii=False)
bpy.ops.wm.save_as_mainfile(filepath=os.path.abspath('DaNang-Roads.blend'))
