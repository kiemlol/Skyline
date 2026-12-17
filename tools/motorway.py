"""One metre units, Z up. Export coloured parts for Three.js instancing."""
import bpy, json, os
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.context.preferences.filepaths.save_version=0
parts={}
materials={}
white='#ebf2e9'
teal='#057674'
yellow='#ffd853'
blue='#155196'
metal='#798892'
glass='#294353'
def begin(name,offset):
 global group,origin
 group=bpy.data.collections.new(name)
 bpy.context.scene.collection.children.link(group)
 origin=offset
 parts[name]=[]
def box(x,y,z,w,h,d,c):
 if c not in materials:
  m=materials[c]=bpy.data.materials.new(c)
  m.diffuse_color=[(int(c[i:i+2],16)/255)**2.2 for i in [1,3,5]]+[1.]
 bpy.ops.mesh.primitive_cube_add(size=1,location=(origin+x,z,y))
 obj=bpy.context.object
 obj.name=group.name
 for g in list(obj.users_collection):g.objects.unlink(obj)
 group.objects.link(obj)
 obj.dimensions=(w,d,h)
 obj.data.materials.append(materials[c])
 parts[group.name].append([round(v,3) for v in (x,y,z,w,h,d)]+[c])
begin('booth',0)
box(0,.21,0,.55,.42,6.4,'#b9c3c4')
box(0,1.07,0,.52,1.4,2.3,teal)
box(0,2.19,0,.51,.96,2.22,glass)
for s in [-1,1]:
 box(0,2.19,s*1.06,.53,1,.09,white)
 box(0,2.77,s*1.62,.28,5.5,.28,metal)
box(0,2.72,0,.72,.15,2.6,white)
for i in range(5):box(0,.46,-3+i*.21,.52,.19,.17,yellow if i%2 else glass)
begin('toll',10)
box(0,5.38,0,3.96,.22,6.78,white)
box(0,5.72,0,3.96,.55,6.92,teal)
box(0,5.48,-3.49,3.96,.09,.08,yellow)
for i in range(-2,3):box(.78*i,6.06,0,.11,.18,6.87,metal)
box(0,4.92,-2.7,1.46,.72,.2,glass)
for i in range(-2,3):box(i*.16,4.75+abs(i)*.13,-2.82,.182,.18,.056,'#72fa6b')
begin('rest',35)
box(-9,.02,0,12,.29,47,'#515c64')
box(-11,.23,0,7,.28,28,'#bec7be')
box(-11,2,0,6,3.4,17,'#e9d5ae')
box(-11,3.85,0,7.6,.32,18.7,teal)
box(-11,4.09,0,7.5,.2,18.6,yellow)
for i in range(-3,4):
 box(-7.96,1.91,i*2.24,.15,2.1,2.04,glass)
 box(-7.15,1.85,i*2.24,.17,3.7,.17,white)
for i in range(-2,3):box(-11,4.25,i*3,4,.14,2.7,'#264666')
box(-6,2,-17,.16,4,.16,metal)
box(-6,4,-17,1.9,2.2,.2,blue)
for x,y,w,h in [(-.33,0,.2,1.5),(0,.65,.78,.19),(0,0,.78,.19),(.35,.32,.2,.72)]:
 box(-6+x,4+y,-17.12,w,h,.08,white)
begin('exit',62)
for x in [-2,2]:box(x,3,0,.16,6,.18,metal)
box(0,5.3,0,5.8,2.2,.22,white)
box(0,5.3,-.13,5.65,2.06,.06,teal)
box(-2,5.91,-.18,1.55,.54,.065,yellow)
for j in range(6):box(-1.4-j*.18,4.75+j*.18,-.2,.24,.24,.085,white)
box(-2.33,5.32,-.2,.16,.86,.07,white)
box(-2.0,5.68,-.2,.8,.16,.07,white)
for j in range(4):box(1,5.91-j*.36,-.185,2.95-j*.4,.14,.07,white)
with open('motorway.json','w') as out:json.dump(parts,out,separators=(',',':'))
bpy.ops.wm.save_as_mainfile(filepath=os.path.abspath('DaNang-Motorway.blend'))
