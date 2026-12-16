"""Công trình công cộng Đà Nẵng. Run from the project root:
blender -b -t 2 --python-exit-code 1 --python tools/services.py
Optional PREVIEW=/tmp/danang-services.png for a catalogue render.
ATLAS=public/civic-atlas.webp builds the transparent 19-column atlas via Pillow.
Coordinates in metres. Blender fronts face -Y. Three fronts face +Z.
"""
import bpy, os, json, math, random
from math import pi,sin,cos,atan2,hypot
from mathutils import Vector, Euler, Matrix
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.context.preferences.filepaths.save_version=0
sc=bpy.context.scene
sc.unit_settings.system='METRIC'
sc.render.engine='CYCLES'
sc.view_settings.view_transform='AgX'
sc.view_settings.look='AgX - Medium High Contrast'
mats={}
def material(c):
 if c in mats:return mats[c]
 m=bpy.data.materials.new(c);m.use_nodes=True
 rgb=tuple((int(c[i:i+2],16)/255)**2.2 for i in [1,3,5])+(1,)
 m.diffuse_color=rgb
 p=m.node_tree.nodes['Principled BSDF']
 p.inputs['Base Color'].default_value=rgb
 p.inputs['Roughness'].default_value=.28 if c in [glass,steel,water] else .69
 p.inputs['Metallic'].default_value=.32 if c in [glass,steel] else .04
 mats[c]=m;return m
shapes=[]
def solid(rings):
 n=len(rings[0]);end=n*(len(rings)-1)
 faces=[list(reversed(range(n))),list(range(end,end+n))]
 for i in range(0,end,n):
  for j in range(n):
   a=i+j;b=i+(j+1)%n
   faces.append([a,b,b+n,a+n])
 shapes.append(([[round(v,5) for v in pt] for row in rings for pt in row],faces))
 return len(shapes)-1
def rect(rings):
 return solid([[(i*w*.5,j*d*.5,h) for i,j in [(-1,-1),(1,-1),(1,1),(-1,1)]] for h,w,d in rings])
def radial(n,levels=((-0.5,1),(0.5,1))):
 return solid([[(.5*r*cos(2*pi*i/n),.5*r*sin(2*pi*i/n),z) for i in range(n)] for z,r in levels])
box=rect([(-.5,1,1),(.5,1,1)])
hip=rect([(-.5,1,1),(.5,.65,.01)])
gable=rect([(-.5,1,1),(.5,1,.01)])
mound=rect([(-.5,1,1),(.5,.49,.43)])
blade=rect([(-.5,1,1),(.5,.32,.7)])
pipe=radial(8);tank=radial(18)
flared=radial(18,[(-.5,.34),(.5,1)])
funnel=radial(16,[(-.5,1),(-.1,.7),(.29,.59),(.5,.64)])
tree=radial(7,[(-.5,.23),(-.2,.97),(.05,1),(.34,.71),(.5,.19)])
pole=radial(10,[(-.5,1),(.5,.52)])
cap=radial(16,[(-.5,1),(.5,.035)])
def put(x,y,z,w,d,h,c,shape=box,rot=None):
 assert min(w,d,h)>0
 R=Matrix.Identity(3) if rot is None else Euler(rot).to_matrix() if isinstance(rot,tuple) else rot
 matrix=R @ Matrix.Diagonal(Vector((w,d,h)))
 parts.append([shape,c,*[round(s,5) for s in (x,y,z,*matrix[0],*matrix[1],*matrix[2])]])
def beam(a,b,r,c,shape=pipe):
 v=Vector(b)-Vector(a)
 put(*((Vector(a)+Vector(b))*.5),r,r,v.length,c,shape,v.to_track_quat('Z','Y').to_matrix())
def route(points,r,c):
 for a,b in zip(points,points[1:]):beam(a,b,r,c)
 for p in points[1:-1]:put(*p,r*1.19,r*1.19,r*1.19,steel,pipe)
white='#f7f6ea';porcelain='#dbe4e2';glass='#285471';light='#6798ad';dark='#253748'
steel='#98adb6';ash='#667883';stone='#c6c2b8';cream='#ffdda0';brick='#c95536';red='#e52926'
terra='#a5432a';blue='#1265ac';sky='#42abcf';mint='#159680';teal='#16859a';yellow='#ffba23'
leaf='#589442';green='#86bb48';soil='#8f623f';water='#40b2bf';deep='#175078'
sides=(-1,1)
def plant(x,y,h=4):
 put(x,y,.38,1.9,1.72,.56,porcelain)
 put(x,y,.67,1.75,1.55,.1,leaf)
 put(x,y,h*.4,.24,.24,h*.7,soil,pipe)
 put(x,y,h*.78,2.28,2.19,h*.64,leaf,tree)
 put(x-.4,y-.22,h*.9,1.65,1.48,h*.46,green,tree)
def flag(x,y,h=7.7):
 put(x,y,h*.5,.105,.105,h,steel,pipe)
 put(x,y,h,.19,.19,.23,yellow,pipe)
 put(x+1,y,h-1,2,.075,1.28,red)
 for j in range(5):
  a=j*2*pi/5
  beam((x+1,y-.06,h-.995),(x+1+.36*sin(a),y-.06,h-.995+.36*cos(a)),.104,'#ffdb25',box)
def base(civic):
 put(0,0,-1.06,21.8,21.8,1.88,'#817973')
 put(0,0,-.055,22,22,.31,stone if civic else '#929697')
 # Curbs, stripe marks at the loading gate and separate strips of grass.
 for i in sides:
  put(10.75*i,0,.29,.32,21.8,.4,porcelain)
  put(7.02*i,-10.72,.26,7.45,.34,.33,porcelain)
  put(7*i,-9.31,.16,6.89,2.45,.12,'#88a858')
  for z in [.69,1.22]:
   put(i*7,-10.72,z,7.3,.12,.12,steel)
  for x in [3.42,5.8,8.25,10.6]:
   put(i*x,-10.72,.84,.23,.24,1.53,white)
  plant(i*9.35,-9.08,3.38 if not civic else 4.35)
  if civic:plant(i*6.85,-9.08,3.22)
  put(i*3.35,-10.72,1.7,.31,.34,.24,yellow)
 put(0,10.75,.53,21.28,.32,.86,porcelain)
 for x in range(-2,3):put(x,-9.83,.115,.52,1.43,.03,white if civic else yellow)
 if not civic:
  for i in sides:
   for y in range(-7,10,4):put(10.75*i,y,.97,.13,.13,1.5,ash)
   put(10.75*i,1,1.53,.079,18,.081,steel)
def roof(x,y,z,w,d,style=brick,gabled=False):
 h=d*.24
 put(x,y,z,w+.53,d+.6,.29,white if not gabled else ash)
 put(x,y,z+.19+h*.5,w+.67,d+.77,h,style,gable if gabled else hip)
 put(x,y,z+h+.23,(w+.67)*(1 if gabled else .68),.27,.21,terra if not gabled else steel)
 for i in sides:
  if not gabled:
   for j in sides:beam((x+i*(w+.6)/2,y+j*(d+.7)/2,z+.23),(x+i*(w+.6)*.326,y,z+h+.23),.16,terra)
  else:
   for k in range(1,8):
    X=x+w*(k/8-.5)
    beam((X,y,z+h+.195),(X,y+i*(d+.77)/2,z+.195),.093,steel,box)
def facade(x,y,z,w,d,h,c,trim=porcelain,n=4):
 put(x,y,z+h*.5,w,d,h,c)
 put(x,y,z+h,w+.42,d+.37,.23,trim)
 for sign in sides:
  Y=y+sign*(d*.5+.038)
  for i in range(n):
   X=x+w*((i+.5)/n-.5)
   a=w/n*.73
   put(X,Y,z+h*.53,a,.115,h*.51,glass)
   put(X,Y+sign*.07,z+h*.66,a*.93,.05,h*.19,light)
   put(X,Y+sign*.108,z+h*.53,.085,.06,h*.52,trim)
   put(X,Y+sign*.09,z+h*.25,a+.25,.29,.12,trim)
  X=x+sign*(w*.5+.038)
  for i in range(2):
   Y=y+d*(i-.5)*.51
   put(X,Y,z+h*.51,.132,d*.31,h*.48,glass)
   put(X+sign*.09,Y,z+h*.51,.07,.1,h*.48,trim)
def ac(x,y,z,w=2):
 put(x,y,z+.35,w,w,.7,steel)
 put(x,y,z+.74,w*.83,w*.83,.15,ash,pipe)
 put(x,y,z+.83,w*.68,w*.68,.13,dark,pipe)
 for a in range(4):put(x,y,z+.92,w*.62,.11,.06,steel,box,(0,0,a*pi/4))
def door(x,y,w,h=3,accent=blue):
 put(x,y,h*.5,w,.24,h,glass)
 for i in [-1,0,1]:put(x+i*w*.49,y-.138,h*.5,.11,.11,h,white)
 put(x,y-.16,h-.29,w,.16,.38,light)
 put(x,y-.75,h+.08,w+1.53,2,.26,accent)
 for i in sides:put(x+i*(w*.5+.45),y-1.47,h*.5,.2,.21,h,white)
def garage(x,y,w,h,c):
 put(x,y,h*.5,w,.14,h,dark)
 put(x,y-.09,h*.48,w-.32,.1,h*.96,porcelain)
 for j in range(1,6):put(x,y-.15,h*j/6,w-.32,.075,.06,steel)
 for i in [-1,0,1]:put(x+i*w*.26,y-.17,h*.68,w*.21,.12,.55,glass)
 put(x,y-.27,h+.3,w+.35,.92,.38,c)
def hall(x,y,w,d,h,c=teal):
 put(x,y,h*.5,w,d,h,porcelain)
 for sign in sides:
  for i in range(1,6):put(x+sign*w*.5,y+d*(i/6-.5),h*.5,.1,.12,h,steel)
  put(x+sign*(w*.5+.05),y,h*.76,.14,d*.91,.83,glass)
  put(x+sign*(w*.5+.06),y,.63,.2,d,1,c)
 put(x,y-d*.5,h-.52,w,.14,.62,c)
 garage(x,y-d*.5,min(w*.68,5.8),min(4.4,h-1.3),c)
 roof(x,y,h,w,d,c,True)
def stack(x,y,h,r):
 put(x,y,h*.5,r,r,h,white,tank)
 for i in range(3):
  put(x,y,h-(2*i+1)*.86,r+.09,r+.09,1.66,brick,tank)
 put(x,y,h+.05,r+.26,r+.26,.3,ash,tank)
 put(x,y,h+.25,r*.82,r*.82,.15,dark,tank)
 for i in range(2):
  put(x+(i-.5)*.55,y-r*.51,h*.46,.08,.08,h*.91,steel)
 for i in range(1,int(h)):put(x,y-r*.53,i,.57,.11,.06,steel)
def basin(x,y,r,h,c,bridge=True):
 put(x,y,h*.5,r,r,h,porcelain,tank)
 put(x,y,h-.21,r+.09,r+.09,.18,teal,tank)
 put(x,y,h+.02,r-.48,r-.48,.08,c,tank)
 if bridge:
  put(x,y,h+.22,r+.15,.58,.17,ash)
  for sign in sides:
   for i in [-1,0,1]:
    put(x+i*(r*.5-.08),y+.28*sign,h+.5,.08,.08,.68,yellow)
   put(x,y+.28*sign,h+.86,r,.08,.077,yellow)
  put(x,y,h+.39,.97,.97,.64,teal,pipe)
def panel(x,y,z,w,d):
 a=.36
 def tile(x0,y0,z0,w0,d0,h0,c):
  put(x+x0,y+y0*cos(a)-z0*sin(a),z+y0*sin(a)+z0*cos(a),w0,d0,h0,c,box,(a,0,0))
 tile(0,0,0,w,d,.19,steel)
 tile(0,0,.108,w-.14,d-.15,.07,'#244a83')
 for i in range(1,6):tile((i/6-.5)*w,0,.158,.056,d-.14,.04,'#97b8dc')
 tile(0,0,.164,w-.14,.06,.043,'#97b8dc')
 for i in sides:put(x+i*w*.33,y,z*.5,.16,.23,z,ash)
def transformer(x,y):
 put(x,y,.25,4.59,3.29,.48,stone)
 put(x,y,1.96,3.3,2.65,3.22,ash)
 for sign in sides:
  for i in range(-4,5):put(x+i*.35,y+sign*1.42,1.94,.146,.52,2.6,steel)
 put(x,y,3.6,3.96,3.07,.25,steel)
 for i in [-1,0,1]:
  put(x+i*1.2,y,4.3,.31,.31,1.39,deep,pipe)
  for j in range(4):put(x+i*1.2,y,3.89+.24*j,.55,.55,.09,glass,pipe)
def mast(x,y,h=8,w=2,c=steel):
 for i in sides:
  for j in sides:
   beam((x+i*w*.5,y+j*w*.5,.12),(x+i*w*.2,y+j*w*.2,h),.16,c,box)
   for k in range(4):
    r=(.5-.075*k)*w;R=r-.075*w
    beam((x+i*r,y+j*r,h*k/4),(x-i*R,y+j*R,h*(k+1)/4),.09,c,box)
    beam((x+i*r,y+j*r,h*k/4),(x+i*R,y-j*R,h*(k+1)/4),.09,c,box)
 put(x,y,h,w*.58,w*.58,.19,c)
def power(k):
 if k=='thermal':
  hall(-4.8,-.5,8.6,11.8,7.6,'#427da4')
  for x in [-7,-3]:stack(x,7.85,19 if x==-7 else 16,2.42)
  put(5,4,6.32,8.91,8.91,10.88,'#b9b5aa',funnel)
  put(5,4,11.81,5.95,5.95,.42,porcelain,tank)
  put(5,4,12.04,5.32,5.32,.09,ash,tank)
  for i in range(12):
   a=i*pi/6
   beam((5+4.24*cos(a),4+4.24*sin(a),0),(5+4.25*cos(a+.2),4+4.25*sin(a+.2),1.35),.4,ash)
  transformer(5.5,-4.3)
  for i in range(2):
   route([(-.58,1.6+i,4+i),(2.7,1.6+i,4+i),(2.7,1.6+i,2)],.66,steel)
 elif k=='wind':
  put(0,1,.48,4.94,4.94,.86,white,tank)
  put(0,1,9.57,2.51,2.51,18.3,porcelain,pole)
  for i in range(3):put(0,1,1.24+i*.71,2.6-i*.037,2.6-i*.037,.71,[mint,teal,sky][i],tank)
  put(0,1.36,18.8,2.46,4.32,1.82,white)
  put(0,1.36,18.56,2.54,4.38,.31,teal)
  put(0,2.65,19.76,1.27,1.06,.17,ash)
  put(0,1.62,20,.2,.2,.85,steel,pipe)
  put(0,1.62,20.5,.26,.26,.22,red,pipe)
  facade(6.5,5.6,.1,5,6,3.2,white,teal,2)
  door(6.5,2.47,1.9,2.5,teal)
  for y in [-3.33,1.74,6.8]:panel(-6.24,y,1.58,6.2,4.35)
  for i in sides:
   put(i*2.24,-6,.13,.17,6.22,.04,white)
  global rotor,rotor_start
  rotor_start=len(parts)
  rotor=(0,-1.27,18.86)
  put(*rotor,2.19,1.8,2.15,white,tree)
  put(0,-2.11,18.86,.78,.48,.78,teal,tree)
  for j in range(3):
   a=2*pi*j/3
   R=Euler((0,a,0)).to_matrix()
   def vane(X,Z,w,h,col,shape=box):
    center=Vector(rotor)+R@Vector((X,0,Z))
    put(*center,w,.32,h,col,shape,R)
   vane(0,1.26,.48,1.82,steel)
   vane(.22,5.96,1.2,8.31,white,blade)
   vane(.22,9.63,.485,.89,red)
   vane(.22,8.66,.592,.27,red)
 elif k=='solar':
  for y in [-5.69,-1.04,3.63,8.2]:
   for x in [-6.46,0,6.46]:
    if x==0 and y<0:continue
    panel(x,y,1.63,6.1,4.2)
  transformer(0,-2.72)
  for y in [-.61,2.69,6.95]:
   put(0,y,.32,18,.43,.42,ash)
 elif k=='substation':
  for x in [-5.36,0,5.36]:
   for y in [-1.2,4.84]:transformer(x,y)
   for i in [-1,0,1]:
    X=x+i*1.2
    route([(X,-1.2,5),(X,-1.2,6.5),(X,4.84,6.5),(X,4.84,5)],.102,dark)
  for sign in sides:
   mast(sign*8.85,2)
   mast(sign*8.85,8.46)
  for y in [2,8.46]:
   put(0,y,8.14,19.63,.4,.29,steel)
   for x in [-5.36,0,5.36]:
    put(x,y,8.65,.28,.28,1.13,deep,pipe)
    for i in range(3):put(x,y,8.51+i*.28,.68,.68,.12,ash,pipe)
    if y==2:
     route([(x,2,9.2),(x,5.3,8.47),(x,8.46,9.2)],.076,dark)
     put(x,2,7.89,.1,.1,2.77,dark)
  for i in sides:
   put(i*6.62,-5.36,1.58,4.2,2.81,3.08,light)
   put(i*6.62,-5.36,3.13,4.45,3,.17,white)
   for j in [-1,0,1]:
    put(i*6.62+j*1.23,-6.79,1.6,1.08,.16,2.68,porcelain)
    put(i*6.62+j*1.23,-6.89,2.15,.76,.11,.3,yellow)
def aqua(k):
 if k=='pump':
  hall(-3.98,4.34,10.6,8.33,5.92,blue)
  for i in range(3):
   y=1.78+i*2.52
   route([(1.16,y,2.7),(3.43,y,2.7),(3.43,y,1.4),(7,y,1.4)],1.14,sky)
   put(7,y,1.4,2.69,2.17,2.17,teal,tank)
   put(7,y,2.67,1.69,1.69,.47,ash,pipe)
   for j in range(4):put(7,y,3.06+j*.18,1.19,1.19,.1,blue,pipe)
   put(7,y,3.41,.96,.96,.88,blue,pipe)
  for y in [-2.24,-4.14,-6.04]:
   route([(-9.3,y,.12),(-9.3,y,1.58),(-4.93,y,1.58),(-4.93,y,.08)],1.19,blue)
   put(-7,y,2.33,.19,.19,1.22,steel,pipe)
   put(-7,y,2.97,.92,.92,.14,red,pipe)
  basin(6.2,-3.95,6.29,1.44,water)
 elif k=='tower':
  for i in range(6):
   a=pi*i/3;b=a+pi/3
   x=3.71*cos(a);y=3.71*sin(a)+2
   put(x,y,6,.71,.71,12,porcelain,pipe)
   put(x,y,.61,1.38,1.38,1.14,ash,pipe)
   for z in [1,6]:
    beam((x,y,z),(3.71*cos(b),2+3.71*sin(b),z+5),.23,ash)
    beam((x,y,z+5),(3.71*cos(b),2+3.71*sin(b),z),.23,ash)
  for z in [6,11]:put(0,2,z,8.54,8.54,.4,sky,tank)
  put(0,2,5.5,1.12,1.12,11,blue,pipe)
  put(0,2,12,11.16,11.16,3.21,porcelain,flared)
  put(0,2,15.28,11.26,11.26,3.41,white,tank)
  for z,w in [(13.93,.78),(16.88,.31)]:put(0,2,z,11.4,11.4,w,sky,tank)
  put(0,2,17.81,11.53,11.53,1.68,blue,cap)
  put(0,2,18.65,.97,.97,.42,ash,pipe)
  for i in range(2):put((i-.5)*.61,-3.76,15.39,.097,.1,4.05,steel)
  for i in range(10):put(0,-3.76,13.62+i*.397,.68,.1,.07,steel)
  route([(0,2,3.6),(6.52,2,3.6),(6.52,2,.08)],.79,blue)
  for i in sides:plant(7.87*i,7.3,5.06)
  facade(-6.7,-4.4,.1,5.1,4,3.41,porcelain,blue,2)
 elif k=='filter':
  for i in sides:
   basin(4.81*i,5.28,8.62,2.92,water)
   for x in [3,6.46]:
    put(i*x,-3.45,1.13,3.36,6.82,2.16,porcelain)
    put(i*x,-3.45,2.21,2.84,6.31,.16,sky if x<4 else deep)
    for j in range(5):put(i*x,-5.72+j*1.19,2.36,2.76,.12,.29,white)
    route([(i*x,-.43,2.48),(i*x,-.43,3.38),(i*x,2.5,3.38),(i*x,2.5,2.89)],.32,blue)
 elif k=='sewage':
  basin(-4.95,4.87,9.9,2.5,'#657b59')
  basin(-5.51,-3.99,6.87,1.84,'#71928b')
  for x in [2.71,6.87]:
   put(x,3.76,1.65,4,10.88,3.26,stone)
   put(x,3.76,3.32,3.56,10.28,.13,'#427473')
   for j in range(4):
    put(x,.17+2.57*j,3.62,3.77,.6,.52,ash)
    for i in range(4):put(x-1.3+i*.86,.65+2.57*j,3.39,.58,.83,.16,'#9ac8b9',pipe)
  hall(4.8,-4.88,7.31,4.38,4.76,teal)
  route([(-1.2,4,2.41),(-1.2,4,4.15),(2.67,4,4.15),(2.67,4,3.2)],.69,teal)
def waste(k):
 rng=random.Random(3)
 if k=='burn':
  hall(-3.89,3.49,11,10.93,9,brick)
  for x in [3.69,7.63]:stack(x,7.45,20,2.98)
  for y in [1.5,4.6]:
   route([(1.4,y,5.66),(5.5,y,5.66),(5.5,y,7.62),(5.5,6.89,7.62)],1.51,steel)
  for x in [3.94,7.34]:
   put(x,-3.71,3.13,3.17,3.17,6.16,porcelain,tank)
   put(x,-3.71,6.21,3.27,3.27,.4,ash,tank)
   put(x,-3.71,4.43,3.22,3.22,1.05,yellow,tank)
  put(-4,-5,.11,5,4,.02,ash)
  for sign in sides:put(-4+sign*2.41,-5,.14,.13,4,.032,yellow)
 elif k=='dump':
  put(0,3.76,1.07,19.65,11.68,2.08,ash)
  put(0,3.76,2.4,18.89,11.16,3,soil,mound)
  for x in [-5.38,.85,5.62]:
   put(x,3.77,4.25,6.41,6.32,3.17,'#776150',mound)
  for j in range(83):
   x=rng.uniform(-7.7,7.7);y=rng.uniform(-.71,8)
   z=5.38-max(0,abs(y-3.77)-1.33)*.96
   put(x,y,z,rng.uniform(.73,1.96),rng.uniform(.65,1.66),rng.uniform(.45,1.28),rng.choice([ash,steel,stone,soil,leaf,brick,porcelain]),box,(rng.random(),rng.random(),rng.random()))
  for i in sides:
   put(5*i,-5,1.4,4.54,3.21,2.63,mint)
   for j in range(7):put(5*i+(j-3)*.67,-6.63,1.46,.12,.14,2.43,teal)
   put(5*i,-5,2.82,4.7,3.39,.19,teal)
   put(5*i,-5,2.9,4.08,2.89,.1,dark)
 else:
  hall(-4.71,4,9.76,10.93,6.34,mint)
  for i in range(3):
   x=2.28+i*2.84
   for j in range(3):
    put(x,7.64-j*2.9,1.47,2.48,2.58,2.72,[blue,yellow,mint][i])
    put(x,7.64-j*2.9,2.92,2.64,2.72,.23,ash)
    for s in sides:put(x+.68*s,6.32-j*2.9,1.45,.098,.115,2.58,porcelain)
  for i in range(7):
   x=.23+i*1.31;z=3.61-.386*i
   put(x,-2,z*.5,.19,.29,z,steel)
   put(x,-2,z+.11,1.29,1.28,.39,dark,box,(0,.286,0))
   put(x,-2,z+.52,.84,.81,.64,[brick,sky,stone][i%3],box,(0,.28,.56))
  for y in [-2.66,-1.34]:
   beam((-.12,y,4.17),(8.5,y,1.63),.15,yellow,box)
  for i in range(3):
   put(4+i*1.88,-5.45,1.23,1.69,2.31,2.21,soil)
   for j in sides:put(4+i*1.88+j*.47,-5.45,1.24,.087,2.36,2.26,white)
def badge(x,y,z,size,c):
 put(x,y,z,size,.25,size,white)
 for a in [0,pi/2]:put(x,y-.15-.01*a,z,size*.26,.14,size*.79,c,box,(0,a,0))
def health(k):
 big=k=='hospital'
 N=6 if big else 2
 w=16.48 if big else 13.93
 for i in range(N):
  facade(0,2.39,.15+i*3.24,w,10.77,3.24,white,porcelain,6 if big else 5)
  for j in sides:
   put((w*.5-.75)*j,2.39,1.68+i*3.24,.35,11.57,3.23,teal)
  if i:
   put(0,-3.63,1.79+i*3.24,3.52,1.62,3.24,teal)
   put(0,-4.51,1.71+i*3.24,2.76,.2,2.54,glass)
   for j in range(-2,3):put(j*.63,-4.67,1.71+i*3.24,.075,.15,2.51,light)
 h=.15+N*3.24
 put(0,2.39,h+.12,w+.61,11.38,.37,teal)
 put(0,2.39,h+.35,w+.18,10.91,.21,porcelain)
 for y in [.29,3.06,5.83]:ac(w*.5-1.48,y,h+.46,2.21)
 door(0,-3.27,4.53,2.92,teal)
 put(0,-5.03,3.51,8.84,4.65,.42,teal)
 put(0,-5.03,3.77,8.69,4.53,.16,porcelain)
 for j in sides:
  put(j*4,-6.94,1.77,.36,.36,3.4,white)
  put(j*(w*.5+.23),.63,h-1.92,.27,2.95,2.95,teal)
  for a in [0,pi/2]:put(j*(w*.5+.41+.01*a),.63,h-1.92,.12,.73,2.42,white,box,(a,0,0))
 badge(0,-4.87,h-1.05,3.12,mint)
 if big:
  put(-1.34,2.23,h+.69,9.45,9.45,.51,ash,tank)
  put(-1.34,2.23,h+.99,8.67,8.67,.11,white,tank)
  put(-1.34,2.23,h+1.09,8,8,.12,mint,tank)
  for i in sides:put(-1.34+i*1.49,2.23,h+1.21,.91,4.84,.16,white)
  put(-1.34,2.23,h+1.23,2.27,1,.15,white)
  for i in range(10):put(-1.34+4.47*cos(pi*i/5),2.23+4.47*sin(pi*i/5),h+1.1,.23,.23,.26,red,pipe)
 else:
  plant(-8.94,6.05,5.54);plant(8.94,-1,4.94)
  flag(-5.67,-5.79)
  put(-2.66,4.73,h+1.38,4.46,4.62,2,white)
  put(-2.66,4.73,h+2.41,4.75,4.94,.22,teal)
def safety(k):
 if k=='fire':
  put(0,2.31,3.8,18.93,11.89,7.51,'#bd4333')
  for i in range(-1,2):
   garage(5.98*i,-3.67,5.21,4.66,red)
   put(i*5.98,-3.76,6.22,4.95,.25,1.46,glass)
   for j in sides:
    put(i*5.98+j*1.31,-3.91,6.22,.08,.09,1.46,light)
    put(i*5.98+j*2.55,-5.65,.12,.14,3.43,.04,yellow)
   put(i*5.98,-3.97,5.25,.56,.16,.28,yellow)
  for i in [-3,-1,1,3]:
   put(3*i,-3.89,3.78,.49,.59,7.41,white)
  put(0,2.31,7.63,19.67,12.56,.44,white)
  put(0,2.31,7.87,19.22,12.26,.21,ash)
  for i in range(2):facade(-2.32,4.11,7.97+3.19*i,12.49,7.74,3.19,porcelain,brick)
  for i in range(6):facade(6.45,5.27,.15+i*3.24,5.41,5.79,3.24,brick,white,2)
  for i in sides:
   for j in sides:put(6.45+i*2.48,5.27+j*2.63,20.95,.24,.24,3.06,red)
  put(6.45,5.27,22.48,6.1,6.44,.48,red)
  for i in sides:put(6.45+i*2.02,3.29,22.83,.28,.28,.36,yellow)
  for i in [0,1]:ac(-6.2+i*2.61,5.32,14.38)
 else:
  for j in range(3):facade(0,3.3,.1+j*3.27,16.65,10.72,3.27,porcelain,blue,6)
  for i in sides:
   put(5.71*i,-2.36,5.09,1.14,1.11,9.79,deep)
   put(7.26*i,-5.33,1.64,3.38,3.34,3.1,white)
   put(7.26*i,-5.33,2.02,3.5,3.45,1.12,glass)
   put(7.26*i,-5.33,3.26,3.83,3.85,.38,blue)
  door(0,-2.34,4.53,3.27,blue)
  put(0,-2.53,6.86,3.85,.97,6.33,deep)
  put(0,-3.13,7.59,2.89,2.89,.33,yellow,pipe,(pi/2,0,0))
  put(0,-3.41,7.59,2.36,2.36,.36,red,pipe,(pi/2,0,0))
  for i in range(5):
   a=i*pi*.4
   beam((0,-3.61,7.59),(.87*sin(a),-3.61,7.59+.87*cos(a)),.24,yellow,box)
  flag(-4.62,-5.77)
  for i in range(2):ac(-5.47+2.71*i,5.7,9.99)
  put(5.81,6.31,14.63,.42,.42,9.47,steel,pole)
  for i in range(3):
   put(5.81,6.31,14+i*1.88,2.16,.19,.12,steel)
   for sign in sides:
    put(5.81+sign,6.31,14+i*1.88,.22,.35,1.32,white)
  put(5.81,6.31,19.48,.25,.25,.34,red)
def education(k):
 n={'nursery':1,'primary':2,'high':3,'university':4}[k]
 color=[None,'#ffe694','#ffcf7f','#f6dfb2','#ebdbc3'][n]
 trim=[None,mint,white,white,stone][n]
 y=4.54
 width=16.99 if n==1 else 18.38
 for j in range(n):
  z=.17+3.39*j
  facade(0,y,z,width,8.49,3.39,color,trim,6)
  put(0,-.54,z,width+1.06,1.88,.32,porcelain)
  for i in range(-3,4):
   c=[mint,sky,'#e86856',yellow][(i+3)%4] if n==1 else white
   put(i*width/6,-1.31,z+1.72,.41,.47,3.45,c)
   put(i*width/6,-1.31,z+3.02,.69,.62,.77,c)
  if j:
   put(0,-1.33,z+.84,width,.23,.68,color)
   put(0,-1.33,z+1.23,width,.29,.13,brick)
 h=.17+3.39*n
 roof(0,3.88,h,width+1,10.88,brick if n<4 else terra)
 for sign in sides:
  for j in range(n-1):
   facade(sign*7.11,-3.92,.17+j*3.39,4.97,4.68,3.39,color,trim,2)
  if n>1:roof(sign*7.11,-3.92,h-3.39,5.28,5.13)
 if n==1:
  door(0,.063,2.84,2.8,brick)
  # Bright slide and swing set.
  for s in sides:
   for y0 in [-6.62,-3.55]:beam((4.93+s*2.18,y0,0),(4.93+s*2.18,-5.11,3.31),.15,sky)
  put(4.93,-5.11,3.31,4.73,.21,.19,red)
  for x in [3.78,6.07]:
   for s in sides:put(x+.46*s,-5.11,2.19,.06,.08,2.16,ash)
   put(x,-5.11,1.06,1.13,.58,.17,yellow)
  for i in sides:
   for j in sides:put(-5.11+i,-3.94+j*.89,1.45,.18,.19,2.77,sky)
  put(-5.11,-3.94,2.52,2.33,1.96,.26,mint)
  put(-5.11,-3.94,3.26,2.72,2.44,1.01,yellow,hip)
  put(-5.11,-5.92,1.34,1.55,3.65,.18,red,box,(.731,0,0))
  for i in [-3,-2,-1,0,1,2,3]:put(i*2.24,-1.54,3.74,1.38,.36,.42,[mint,yellow,sky,red][i%4])
 else:
  door(0,.073,3.77,2.96,brick)
  flag(-3.69,-5.47,8.85)
  for i in range(3):put(0,-2.45+.18*i,.24+.14*i,5.89-.42*i,2.48-.28*i,.18,porcelain)
  put(0,-1.48,h-1.36,4.61,1.57,3.04,color)
  if n==4:
   for x in [-2.92,-1.49,1.49,2.92]:
    put(x,-3.2,5.12,.52,.52,9.99,white,pipe)
    put(x,-3.2,9.76,.77,.77,.59,white)
    put(x,-3.2,.8,.76,.76,.86,white)
   put(0,-2.11,10.21,7.7,3.46,.55,porcelain)
   put(0,-2.11,11.16,3.34,7.56,1.42,terra,gable,(0,0,pi/2))
  if n>=3:
   put(0,.06,h+1.67,4.53,4.78,4.61,cream)
   roof(0,.06,h+4.05,4.63,4.93)
  z=h+1.92 if n>=3 else h-1.22
  put(0,-2.42,z,2.54,2.54,.21,terra,tank,(pi/2,0,0))
  put(0,-2.58,z,2.24,2.24,.17,white,tank,(pi/2,0,0))
  for tick in range(12):
   a=tick*pi/6
   put(.93*sin(a),-2.692,z+.93*cos(a),.072,.068,.18,dark,box,(0,a,0))
  beam((0,-2.71,z),(.32,-2.71,z+.64),.13,dark,box)
  beam((0,-2.71,z),(-.68,-2.71,z+.28),.11,dark,box)
records={}
categories=[
 ('Điện',power,{'thermal':'Nhà máy nhiệt điện','wind':'Điện gió','solar':'Điện mặt trời','substation':'Trạm biến áp'}),
 ('Nước',aqua,{'pump':'Trạm bơm','filter':'Nhà máy nước sạch','tower':'Tháp nước','sewage':'Xử lý nước thải'}),
 ('Môi trường',waste,{'dump':'Bãi rác','recycle':'Trung tâm tái chế','burn':'Lò đốt rác'}),
 ('Y tế',health,{'clinic':'Trạm y tế','hospital':'Bệnh viện'}),
 ('An toàn',safety,{'fire':'Trạm cứu hỏa','police':'Đồn cảnh sát'}),
 ('Giáo dục',education,{'nursery':'Trường mầm non','primary':'Trường tiểu học','high':'Trường trung học','university':'Đại học'})
]
def mesh(name,elements,offset):
 vertices=[];polys=[];colors=[]
 for index,c,x,y,z,*matrix in elements:
  R=Matrix([matrix[:3],matrix[3:6],matrix[6:]])
  v,f=shapes[index];start=len(vertices)
  for point in v:
   p=R@Vector(point)+Vector((x,y,z))
   assert max(abs(p.x),abs(p.y))<=11.0002,(name,p)
   vertices.append(p-Vector(offset))
  polys.extend([[start+i for i in face] for face in f]);colors.extend([c]*len(f))
 geom=bpy.data.meshes.new(name)
 geom.from_pydata(vertices,[],polys);geom.update()
 slots={c:i for i,c in enumerate(dict.fromkeys(colors))}
 for c in slots:geom.materials.append(material(c))
 geom.polygons.foreach_set('material_index',[slots[c] for c in colors])
 ob=bpy.data.objects.new(name,geom);collection.objects.link(ob)
 return ob
for section,create,names in categories:
 collection=bpy.data.collections.new(section);sc.collection.children.link(collection)
 for k,label in names.items():
  parts=[];rotor=None
  base(create in [health,safety,education]);create(k)
  data=dict(label=label,parts=parts)
  if rotor:
   data['pivot']=rotor;data['moving']=parts[rotor_start:];del parts[rotor_start:]
  main=mesh(label,parts,(0,0,0));main['Loại']=k
  n=len(records)
  main.location=((n%5-2)*29,(1.5-n//5)*29,0)
  if rotor:
   moving=mesh('rotor',data['moving'],rotor)
   moving.parent=main;moving.location=rotor
  records[k]=data
  print(k,len(parts),'parts')
for screen in bpy.data.screens:
 for area in screen.areas:
  if area.type=='VIEW_3D':
   view=area.spaces.active;view.shading.color_type='MATERIAL';view.region_3d.view_distance=127
   view.region_3d.view_rotation=Vector((-.39,1,-.68)).to_track_quat('-Z','Y')
sc.world=bpy.data.worlds.new('Bầu trời');sc.world.use_nodes=True
sc.world.node_tree.nodes['Background'].inputs[0].default_value=(.64,.78,.98,1)
sc.world.node_tree.nodes['Background'].inputs[1].default_value=.83
bpy.ops.wm.save_as_mainfile(filepath=os.path.abspath('DaNang-Services.blend'),compress=True)
with open('services.json','w') as out:json.dump(dict(models=records,shapes=shapes),out,separators=(',',':'),ensure_ascii=False)
atlas=os.getenv('ATLAS')
if atlas or os.getenv('PREVIEW'):
 # Catalogue arranged in camera coordinates for an unobstructed view.
 camdir=Vector((-.51,1,-.74)).to_track_quat('-Z','Y')
 for ob in sc.objects:
  if ob.parent:continue
  n=list(records).index(ob['Loại'])
  ob.location=camdir@Vector(((n%5-2)*32,(1.5-n//5)*33-6,0))
  ob.rotation_euler=(0,0,0)
 bpy.ops.object.light_add(type='SUN',location=(33,-41,52))
 sun=bpy.context.object;sun.data.energy=3.7;sun.data.angle=.1
 sun.data.color=(1,.91,.79)
 sun.rotation_euler=(-sun.location).to_track_quat('-Z','Y').to_euler()
 bpy.ops.object.camera_add()
 camera=bpy.context.object;camera.data.type='ORTHO';sc.camera=camera
 camera.rotation_euler=camdir.to_euler();camera.location=camdir@Vector((0,0,162))
 camera.data.ortho_scale=164;camera.data.clip_end=500
 sc.view_settings.exposure=.38
 sc.render.resolution_x=1920;sc.render.resolution_y=1616
 sc.render.resolution_percentage=100
 sc.render.image_settings.file_format='PNG'
 sc.cycles.samples=int(os.getenv('SAMPLES',5))
 sc.cycles.use_denoising=False
 if atlas:
  import subprocess,tempfile
  with tempfile.TemporaryDirectory() as tmp:
   sc.render.film_transparent=True
   sc.render.image_settings.color_mode='RGBA'
   sc.render.resolution_x=180*19*2
   sc.render.resolution_y=115*2
   camera.data.ortho_scale=19*50
   camera.data.clip_end=1300
   sc.view_settings.exposure=.1
   # Fit every projected silhouette to a padded cell in the same wide camera.
   for ob in sc.objects:
    if ob.parent or ob.type!='MESH':continue
    n=list(records).index(ob['Loại'])
    q=[camdir.inverted()@(v.co+(p.location if p.parent else Vector())) for p in (ob,*ob.children) for v in p.data.vertices]
    lo=Vector([min(v[i] for v in q) for i in range(3)])
    hi=Vector([max(v[i] for v in q) for i in range(3)])
    size=hi-lo
    scale=min(47/size.x,30.5/size.y)
    ob.scale=(scale,scale,scale)
    ob.location=camdir@(Vector(((n-9)*50,0,0))-(lo+hi)*(.5*scale))
   sc.render.filepath=os.path.join(tmp,'sheet.png')
   bpy.ops.render.render(write_still=True)
   subprocess.run(['python','-c','from PIL import Image; import sys; Image.open(sys.argv[1]).resize((3420,115),Image.Resampling.LANCZOS).save(sys.argv[2],quality=93,method=6)',sc.render.filepath,atlas],check=True)
 else:
  sc.render.filepath=os.environ['PREVIEW']
  bpy.ops.render.render(write_still=True)
