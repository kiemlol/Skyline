"""Render the original meshes in Cycles for close inspection."""
import bpy,math,os
from mathutils import Vector
sc=bpy.context.scene
sc.cycles.samples=int(os.getenv('SAMPLES','6'))
sc.cycles.use_denoising=False
sc.render.resolution_percentage=100
sc.render.resolution_x=int(os.getenv('SIZE','1180'))
sc.render.resolution_y=int(sc.render.resolution_x*.78)
sc.render.image_settings.file_format='PNG'
models=list(sc.objects)
for ob in models:ob.hide_render=True
bpy.ops.mesh.primitive_plane_add(size=600,location=(0,0,-.24))
ground=bpy.context.object
mat=bpy.data.materials.new('Sân')
mat.diffuse_color=(.40,.454,.434,1);ground.data.materials.append(mat)
bpy.ops.object.light_add(type='SUN',location=(30,-42,45))
light=bpy.context.object
light.data.energy=3.9;light.data.angle=.14
light.data.color=(1,.896,.76)
light.rotation_euler=(-light.location).to_track_quat('-Z','Y').to_euler()
bpy.ops.object.camera_add()
cam=bpy.context.object;sc.camera=cam
cam.data.type='ORTHO'
sc.view_settings.exposure=.54
groups=[('street',['Nhà ống 12','Shophouse 03','Shophouse 04','Nhà ống 13'],.43,.44),('hotel',['Khách sạn 02'],.66,.61),('villa',['Biệt thự 14'],.51,.53),('works',['Xưởng 04'],.53,.57),('office',['Văn phòng 05'],.69,.55),('apartment',['Chung cư 05'],.64,.49),('shop',['Shophouse 01'],.53,.33),('mart',['Cửa hàng 01'],.48,.46)]
for slug,names,a,h in groups:
 if os.getenv('ONLY') and slug not in os.getenv('ONLY').split(','):continue
 x=0;points=[]
 cam.rotation_euler=Vector((-a,1,-h)).to_track_quat('-Z','Y').to_euler()
 rot=cam.rotation_euler.to_matrix()
 for name in names:
  ob=sc.objects[name];ob.hide_render=False;w=ob['Mặt tiền']
  ob.location=(x+w*.5,ob['Chiều sâu']*.5,0);x+=w+.1
  points.extend(rot.transposed()@(v.co+ob.location) for v in ob.data.vertices)
 lo=Vector(tuple(min(p[j] for p in points) for j in range(3)))
 hi=Vector(tuple(max(p[j] for p in points) for j in range(3)))
 cam.location=rot@((lo+hi)*.5+Vector((0,0,160)))
 cam.data.clip_end=500;cam.data.ortho_scale=max(hi.x-lo.x,(hi.y-lo.y)*sc.render.resolution_x/sc.render.resolution_y)*1.14
 sc.render.filepath=os.path.join(os.getenv('OUT','/tmp'),slug+'.png')
 bpy.ops.render.render(write_still=True)
 for name in names:sc.objects[name].hide_render=True
