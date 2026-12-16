import bpy, numpy as np, os
from mathutils import Vector
p=os.getcwd()
bpy.ops.wm.read_factory_settings(use_empty=True)
s=bpy.context.scene
s.unit_settings.system='METRIC'
s.unit_settings.scale_length=1000
s.unit_settings.length_unit='KILOMETERS'
n=2049
h=np.load('/tmp/bed.npy')
bpy.ops.mesh.primitive_grid_add(x_subdivisions=n-1,y_subdivisions=n-1,size=65.536)
obj=bpy.context.object
obj.name="Đà Nẵng • 32 m"
m=obj.data
assert len(m.vertices)==n*n
coords=np.empty((n*n,3),dtype='f')
m.vertices.foreach_get('co',coords.ravel())
coords[:,2]=h[::-1].ravel()/1000
m.vertices.foreach_set('co',coords.ravel())
m.update()
m.vertices.foreach_get('co',coords.ravel())
# Regular grid topology and UVs are implicit in the web format.
np.rint(coords[:,2].reshape(n,n)[::-1]*10000).astype('<i2').tofile(p+'/public/danang.bin')
mat=bpy.data.materials.new('Đồi núi và mặt nước')
mat.use_nodes=True
nt=mat.node_tree
tex=nt.nodes.new('ShaderNodeTexImage')
tex.image=bpy.data.images.load(p+'/public/albedo.jpg')
tex.image.pack()
tex.location=(-580,270)
em=nt.nodes.new('ShaderNodeEmission')
em.location=(-210,400)
nt.links.new(tex.outputs[0],em.inputs[0])
nt.links.new(em.outputs[0],nt.nodes.get('Material Output').inputs[0])
m.materials.append(mat)
s.view_settings.view_transform='Standard'
bpy.ops.object.camera_add(location=(5,-14,14))
camera=bpy.context.object
s.camera=camera
camera.rotation_euler=(Vector((5,0,0))-camera.location).to_track_quat('-Z','Y').to_euler()
camera.data.lens=26
for area in bpy.context.screen.areas:
 if area.type=='VIEW_3D':
  v=area.spaces.active
  v.region_3d.view_perspective='CAMERA'
  v.shading.type='SOLID'
  v.shading.light='FLAT'
  v.shading.color_type='TEXTURE'
  v.overlay.show_overlays=False
  v.clip_start=.005
bpy.ops.wm.save_as_mainfile(filepath=p+'/DaNang-2.blend',compress=True)
