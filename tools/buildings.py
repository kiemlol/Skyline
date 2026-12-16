"""Build the Da Nang architecture collection and its matching instanced web kit.
Metres, Z up, street along the -Y edge. Detail 0 = silhouette, 1 = architectural
elements, 2 = fittings. Components are shared between the Blender and Web exports.
"""
import bpy,math,os,json,random
from math import sin,cos,pi
from mathutils import Vector
bpy.ops.wm.read_factory_settings(use_empty=True)
scene=bpy.context.scene
scene.unit_settings.system='METRIC'
scene.render.engine='CYCLES'
scene.cycles.samples=20
scene.cycles.use_denoising=False
scene.world=bpy.data.worlds.new('Trời miền Trung')
scene.world.use_nodes=True
scene.world.node_tree.nodes.get('Background').inputs[0].default_value=(.60,.74,.91,1)
scene.world.node_tree.nodes.get('Background').inputs[1].default_value=.68
scene.view_settings.view_transform='AgX'
scene.view_settings.look='AgX - Medium High Contrast'
palette={}
mats=['Vữa','Kính','Ngói','Kim loại','Gỗ','Đá lát','Tôn','Gạch','Pin mặt trời','Cây','Kính cửa','Inox','Đá ốp','Cửa chớp','Biển hiệu']
def material(c,style):
 key=c+str(style)
 if key in palette:return palette[key]
 m=bpy.data.materials.new(mats[style]+' '+c)
 rgb=tuple((int(c[i:i+2],16)/255)**2.2 for i in (1,3,5))+(1,)
 m.diffuse_color=rgb;m.use_nodes=True
 nodes=m.node_tree.nodes;links=m.node_tree.links
 p=nodes.get('Principled BSDF')
 p.inputs['Base Color'].default_value=rgb
 p.inputs['Roughness'].default_value={1:.19,10:.23,3:.36,8:.25,11:.25,4:.49}.get(style,.76)
 p.inputs['Metallic'].default_value={1:.38,10:.26,3:.38,8:.31,11:.67}.get(style,0.)
 if style in (14,10,1):
  p.inputs['Emission Color'].default_value=rgb;p.inputs['Emission Strength'].default_value=.25 if style==14 else .07
 if style in (0,2,4,5,6,7,12):
  tc=nodes.new('ShaderNodeTexCoord');tc.location=(-860,100)
  noise=nodes.new('ShaderNodeTexNoise');noise.location=(-540,180)
  links.new(tc.outputs['Object'],noise.inputs['Vector'])
  noise.inputs['Scale'].default_value=4 if style in (0,5,12) else 13
  mix=nodes.new('ShaderNodeMixRGB');mix.location=(-240,230)
  mix.inputs[1].default_value=tuple(v*.80 for v in rgb);mix.inputs[2].default_value=tuple(v*1.18 for v in rgb)
  links.new(noise.outputs['Fac'],mix.inputs[0]);links.new(mix.outputs[0],p.inputs['Base Color'])
  bump=nodes.new('ShaderNodeBump');bump.location=(-240,-100)
  bump.inputs['Distance'].default_value=.014;bump.inputs['Strength'].default_value=.31
  links.new(noise.outputs['Fac'],bump.inputs['Height']);links.new(bump.outputs[0],p.inputs['Normal'])
 palette[key]=m
 return m
def ring(n):return [(.5*cos(i*2*pi/n),.5*sin(i*2*pi/n)) for i in range(n)]
def extrude(xy):
 n=len(xy)
 return [(x,y,z) for z in [-.5,.5] for x,y in xy],[list(reversed(range(n))),list(range(n,2*n))]+[[j,(j+1)%n,(j+1)%n+n,j+n] for j in range(n)]
def hip(r):return ([(-.5,-.5,-.5),(.5,-.5,-.5),(.5,.5,-.5),(-.5,.5,-.5),(-r,0,.5),(r,0,.5)],[[0,3,2,1],[0,1,5,4],[1,2,5],[2,3,4,5],[3,0,4]])
def crown():
 v=[(a*r,b*r,z) for z,r in [(-.5,.38),(-.21,.89),(.06,1),(.32,.74)] for a,b in ring(7)]+[(.014,0,.5)]
 f=[[j+m,(j+1)%7+m,(j+1)%7+m+7,j+m+7] for m in (0,7,14) for j in range(7)]
 return v,f+[[21+j,21+(j+1)%7,28] for j in range(7)]+[list(reversed(range(7)))]
def gable():
 vs,_=hip(.5)
 return vs,[[0,3,2,1],[0,1,5,4],[1,2,5],[2,3,4,5],[3,0,4]]
shapes=[extrude([(-.5,-.5),(.5,-.5),(.5,.5),(-.5,.5)]),hip(.30),extrude(ring(12)),crown(),gable()]
def rot(v,axis,angle):
 x,y,z=v;ca=cos(angle);sa=sin(angle)
 if axis==0:return (x,y*ca-z*sa,z*ca+y*sa)
 return (x*ca-y*sa,y*ca+x*sa,z)
shapes.append(([(x,-z,y) for x,y,z in shapes[2][0]],shapes[2][1])) # front circular grille
shapes.append(([(x,y,z*.18+y*.82) for x,y,z in shapes[0][0]],shapes[0][1])) # sloping panels
shapes.append(([(x,y,z*.12+(.5-abs(y))*.5) for x,y,z in shapes[0][0]],shapes[0][1]))
font=bpy.data.fonts.load('/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf')
signs={}
def letters(text):
 if text in signs:return signs[text]
 cu=bpy.data.curves.new('Sign','FONT');cu.font=font;cu.body=text;cu.extrude=.012;cu.resolution_u=3
 ob=bpy.data.objects.new('Sign',cu);scene.collection.objects.link(ob)
 bpy.context.view_layer.update()
 me=bpy.data.meshes.new_from_object(ob.evaluated_get(bpy.context.evaluated_depsgraph_get()))
 me.calc_loop_triangles()
 lo=[min(v.co[j] for v in me.vertices) for j in range(3)]
 hi=[max(v.co[j] for v in me.vertices) for j in range(3)]
 pts=[[(v.co[j]-lo[j])/(hi[j]-lo[j])-.5 for j in range(3)] for v in me.vertices]
 shapes.append(([(x,-z,y) for x,y,z in pts],[list(t.vertices) for t in me.loop_triangles]))
 bpy.data.objects.remove(ob,do_unlink=True);bpy.data.meshes.remove(me);bpy.data.curves.remove(cu)
 signs[text]=len(shapes)-1
 return len(shapes)-1
kits=[]
def add(x,y,z,w,d,h,c,shape=0,style=0,lod=0,angle=0):
 assert min(w,d,h)>0,(x,y,z,w,d,h)
 parts.append([shape,*[round(v,4) for v in [x,y,z,w,d,h]],c,style,lod,round(angle,5)])
def save(name,k,i,F,W,D):
 vertices=[];faces=[];cols=[]
 for shape,x,y,z,w,d,h,c,style,detail,angle in parts:
  vs,polys=shapes[shape];base=len(vertices);ca=cos(angle);sa=sin(angle)
  vertices.extend([(x+u*w*ca-v*d*sa,y+v*d*ca+u*w*sa,z+t*h) for u,v,t in vs])
  faces.extend([[base+j for j in f] for f in polys]);cols.extend([(c,style)]*len(polys))
 mesh=bpy.data.meshes.new(name)
 mesh.from_pydata(vertices,[],faces);mesh.update()
 obj=bpy.data.objects.new(name,mesh);collection.objects.link(obj)
 idx={c:j for j,c in enumerate(dict.fromkeys(cols))}
 for key in idx:mesh.materials.append(material(*key))
 mesh.polygons.foreach_set('material_index',[idx[p] for p in cols])
 obj.location=((i%8)*44,offset+(i//8)*48,0)
 obj['Số tầng']=F;obj['Mặt tiền']=W;obj['Chiều sâu']=D
 ymax=round(max(v[2] for v in vertices),3)
 kits.append(dict(name=name,zone=k,floors=F,w=W,d=D,height=ymax,parts=parts.copy()))
white='#f0ebde';iron='#303b40';aluminium='#c5c9c4';bronze='#826045';wood='#98603d';shadow='#263133'
concrete='#b3ada2';stone='#8b8b81';water='#63bfd0'
walls=['#e4d6bf','#e9e5d7','#d5d9d0','#d3c2ac','#eed9ae','#c9d3d5','#e6c8b7','#d2dfda']
tiles=['#ac5037','#58626a','#953c2c','#3c545f','#c06742']
blues=['#2e5664','#405664','#345c68','#476772','#536b78']
trim=['#98553e','#235a54','#a17844','#365265','#894536','#425b63']
def hedge(x,y,z,w,d,h=.46,lod=1):
 add(x,y,z+.12,w,d,.28,concrete,style=12,lod=lod)
 add(x,y,z+.32,w*.95,d*.9,h*.56,'#416443',lod=lod)
 for j in range(max(2,round(w/.52))):
  u=x-w*.44+w*.88*(j+.5)/max(2,round(w/.52))
  add(u,y,z+.33+h*.27,min(.62,w),d,h*rng.uniform(.86,1.34),rng.choice(['#628349','#365e40','#708d4a','#517042']),3,9,2)
def plant(x,y,z,size):
 add(x,y,z+.23*size,.57*size,.57*size,.5*size,'#855541',2,12,1)
 add(x,y,z+size,.12*size,.12*size,1.3*size,bronze,2,4,1)
 for j in range(4):
  add(x+size*cos(j*2)*.21,y+size*sin(j*2)*.21,z+size*(1.62+j*.13),size*.81,size*.82,size*1.12,['#355e3d','#597d48','#668f51','#81a352'][j],3,9,1)
def front(x,y,z,w,h,div=2,lod=1,door=False,frame=iron):
 add(x,y-.027,z,w+.15,.10,h+.15,frame,style=3,lod=lod)
 add(x,y-.091,z,w,.042,h,g,style=10 if door else 1,lod=lod)
 for j in range(1,div):
  add(x-w*.5+w*j/div,y-.136,z,.052,.063,h,frame,style=3,lod=2)
 add(x,y-.115,z+h*.27,w,.08,.06,frame,style=3,lod=2)
 if not door:add(x,y-.11,z-h*.5-.09,w+.28,.26,.105,white,lod=1)
 if door:
  for s in [-1,1]:add(x+s*.09,y-.184,z-.26,.032,.06,.58,aluminium,style=11,lod=2)
def sideWindow(x,y,z,sw,h,side,lod=1):
 add(x,y,z,.13,sw+.12,h+.14,iron,style=3,lod=lod)
 add(x+.077*side,y,z,.043,sw,h,g,style=1,lod=lod)
 add(x+.102*side,y,z,.077,.058,h,aluminium,style=3,lod=2)
 add(x+.07*side,y,z-h*.5-.075,.27,sw+.22,.115,concrete,lod=2)
def rear(x,y,z,w,h):
 add(x,y,z,w+.14,.15,h+.18,iron,style=3,lod=1)
 add(x,y+.089,z,w,.045,h,g,style=1,lod=1)
 add(x,y+.12,z,.065,.08,h,white,lod=2)
 add(x,y+.114,z-h/2-.084,w+.27,.28,.12,concrete,lod=1)
def railing(x,y,z,w,metal=False):
 add(x,y,z+1.01,w,.076,.065,iron,style=3,lod=1)
 if not metal:add(x,y,z+.505,w,.05,.9,'#537c80',style=1,lod=1)
 else:add(x,y,z+.16,w,.1,.15,iron,style=3,lod=1)
 count=max(2,round(w/(.23 if metal else 1.12)))
 for q in range(count+1):
  add(x+w*(q/count-.5),y-.01,z+.51,.041,.065,1.025,iron,style=3,lod=2)
def ac(x,y,z):
 add(x,y,z,.94,.45,.64,'#c7c9c3',style=3,lod=1)
 add(x-.13,y-.242,z,.49,.035,.49,iron,5,3,2)
 add(x-.13,y-.278,z,.155,.04,.155,stone,5,11,2)
 for j in range(5):add(x-.13,y-.279,z+(j-2)*.072,.37,.025,.016,aluminium,lod=2)
 add(x+.29,y-.242,z,.18,.026,.4,'#777e7e',style=13,lod=2)
def roofKit(x,y,z,w,d,tank=True):
 # Waterproofing, parapet caps and rainwater drainage.
 add(x,y,z+.03,w-.12,d-.12,.075,'#999995',style=5,lod=0)
 for sign in [-1,1]:
  add(x+sign*(w/2-.08),y,z+.28,.16,d,.54,c,lod=0)
  add(x,y+sign*(d/2-.08),z+.28,w,.16,.54,c,lod=0)
  add(x+sign*(w/2-.08),y,z+.57,.2,d,.055,white,lod=1)
  add(x,y+sign*(d/2-.08),z+.57,w,.20,.055,white,lod=1)
 if tank:
  xx=x-w*.28;yy=y+.16*d
  for sx in [-1,1]:
   for sy in [-1,1]:add(xx+sx*.36,yy+sy*.36,z+.42,.089,.089,.73,iron,style=3,lod=2)
  add(xx,yy,z+.78,1.29,1.22,.11,iron,style=3,lod=1)
  add(xx,yy,z+1.58,1.19,1.19,1.54,'#abb8bb',2,11,1)
  for h in (1,1.19,1.88,2.06,2.27):add(xx,yy,z+h,1.25,1.25,.048,aluminium,2,11,2)
  add(xx,yy,z+2.42,.6,.6,.17,iron,2,3,2)
  add(xx,yy,z+1.57,1.205,1.205,.29,'#335273',2,3,2)
  add(xx+.69,yy,z+.79,.09,.09,1.55,'#568c9a',2,3,2)
def panel(x,y,z,w,d):
 add(x,y,z+.38,w,d,.56,aluminium,6,3,1)
 add(x,y,z+.406,w*.96,d*.96,.55,'#1c3b57',6,8,1)
 add(x,y+d*.42,z+.3,w*.91,.11,.54,iron,style=3,lod=2)
def board(x,y,z,w,h,bg,title):
 add(x,y,z,w,.24,h,bg,style=0,lod=0)
 add(x,y-.135,z-h*.45,w,.075,.047,'#eac29b',style=3,lod=1)
 add(x,y-.151,z+.025,min(w*.82,len(title)*h*.4),.045,h*.53,'#fff1cc',letters(title),14,2)
def canopy(x,y,z,w,col):
 for j in range(11):
  add(x+w*(j-5)/11,y,z,w/11,1.23,.49,col if j%2==0 else '#f3e6cb',6,0,1)
  add(x+w*(j-5)/11,y-.585,z-.28,w/11,.09,.2,col if j%2==0 else '#f3e6cb',lod=1)
def pavement(W,D):
 add(0,0,-.115,W,D,.23,'#bcb6ac',style=5)
 for sign in [-1,1]:add(sign*(W/2-.065),0,.018,.12,D,.065,stone,lod=1)
 add(0,-D/2+.22,.012,W-.3,.36,.04,'#928f85',style=5,lod=1)
def tiledRoof(x,y,z,w,d,h,tile,gable=False):
 add(x,y,z+.07,w*.99,d*.985,.14,bronze,style=4,lod=1)
 add(x,y,z+.155+h/2,w,d,h,tile,4 if gable else 1,2)
 add(x,y,z+.17+h,w*(1.01 if gable else .61),.16,.18,tile,style=2,lod=1)
 for side in [-1,1]:
  add(x,y+side*d*.497,z+.14,w,.1,.12,'#613527',style=3,lod=1)
  for j in range(1,9):
   f=j/9
   add(x,y+side*(1-f)*d/2,z+.165+h*f,w*(1 if gable else 1-.4*f),.065,.06,tile,style=2,lod=2)
def villa(i,F,W,D):
 w=W*(.71 if i%2 else .78);d=D*(.63 if i%3 else .57);y=1.06;f=y-d/2;h=3.34*F
 add(0,y,.21,w+.49,d+.66,.42,stone,style=12)
 add(0,y,h/2+.39,w,d,h,c)
 for j in range(F):
  z=.4+j*3.34
  front(-w*.175,f,z+1.36,w*.415,2.64,3,0,True,bronze)
  front(w*.292,f,z+1.58,w*.239,1.75,2,0,False,bronze)
  for s in [-1,1]:
   add(s*(w/2-.13),f-.075,z+1.62,.26,.18,3.25,white,lod=1)
   rear(s*w*.235,y+d/2,z+1.68,1.98,1.62)
   for a in [-1,1]:sideWindow(s*w/2,y+a*d*.233,z+1.66,1.62,1.54,s)
  add(0,y,z+3.18,w+.29,d+.26,.19,white,lod=0)
  if j==0:
   for a in range(3):add(-w*.178,f-.9-a*.31,.071*(5-2*a),w*.543,.99,.142,'#c9bda6',style=12,lod=1)
  else:
   add(-w*.175,f-.77,z,w*.55,1.69,.19,white)
   railing(-w*.175,f-1.54,z+.08,w*.53,True)
   hedge(-w*.354,f-1.14,z+.1,1.01,.51)
 for sx in [-.42,.067]:
  add(w*sx,f-1.3,h/2+.16,.27,.33,h+.3,white,lod=1)
  add(w*sx,f-1.3,.5,.39,.41,1,stone,style=12,lod=1)
 tile=tiles[i%5]
 if i in [10,13,14]:
  roofKit(0,y,h+.46,w,d)
  add(-w*.17,f-.79,h+.51,w*.7,2.2,.25,white)
  for a in range(8):add(w*.24+a*.216,f-.23,h/2+.44,.092,.3,h,wood,style=4,lod=1)
  panel(1.61,y,h+.62,2.47,2.61)
 else:
  tiledRoof(0,y,h+.45,w+.95,d+.93,min(3.2,d*.32),tile,i%5==2)
  tiledRoof(-w*.173,f-.43,h+.24,w*.66,3.88,1.25,tile,i%2==1)
  if i%3==0:
   # Skylights inset just above the sloping rear roof surface.
   for sx in [-1,1]:
    xx=sx*w*.215;rise=min(3.2,d*.32)
    for margin,lift,col,style in [(0,.08,iron,3),(.16,.14,g,1)]:
     dy=1.47-margin
     add(xx,y-(d+.93)*.244,h+.605+.512*rise+lift,1.36-margin,dy,dy*2*rise/(d+.93)/.82,col,6,style,1)
  if F>=2:tiledRoof(w*.284,f-.25,3.43,w*.447,1.91,.61,tile)
 # Street garden, path, boundary gate and lanterns.
 gate=-w*.175
 add(gate,(f-D/2)/2,.03,2.48,D/2+f,.058,'#dfd3bc',style=5,lod=1)
 for a,b in [(-W*.482,gate-1.28),(gate+1.28,W*.482)]:
  span=b-a
  add((a+b)/2,-D*.445,.27,span,.23,.54,'#d6cbb5',style=12,lod=1)
  for xx in (a,b):
   add(xx,-D*.445,.87,.34,.38,1.74,white,lod=1)
   add(xx,-D*.445,1.76,.39,.44,.095,iron,style=3,lod=2)
   add(xx,-D*.445,1.91,.18,.18,.21,'#ffdfa0',2,14,2)
  railing((a+b)/2,-D*.445,.45,span,True)
  hedge((a+b)/2,-D*.386,.1,span*.83,.87,.7)
  plant((a+b)/2,-D*.307,.04,1.03 if a<0 else 1.45)
 for l in range(6):add(gate,-D*.443,.24+l*.233,2.41,.13,.18,wood,style=4,lod=2)
 for sign in [-1,1]:
  add(sign*(W*.5-.18),.46,.58,.2,D*.86,1.16,'#b3aa99',style=12,lod=1)
  add(sign*(w*.5-.08),y+d*.5+.19,h*.5,.105,.105,h,aluminium,2,3,1)
def rowhouse(i,F,W,D,k):
 store=k==8
 w=W*.9;d=D*.695;f=-D*.293;y=f+d/2
 h=3.85+(F-1)*3.24
 add(0,y,h*.5,w,d,h,c)
 add(0,f-.18,.12,w*.96,.72,.24,stone,style=5)
 add(0,f-.52,.055,w*.94,.48,.11,concrete,style=5,lod=1)
 front(0,f,1.55,w*.847,2.76,4,0,True)
 for a in [-1,1]:
  add(a*w*.466,f-.25,1.81,.37,.54,3.61,stone if i%2 else bronze,style=12)
  add(a*w*.485,y+d/2+.19,h/2,.091,.091,h,aluminium,2,3,1)
  if i%3:sideWindow(a*w/2,y+2,2.14,1.67,.78,a)
 if store:
  board(0,f-.44,3.28,w*.95,.91,trim[i%6],['CÀ PHÊ','PHỞ','BÁNH MÌ','TRÀ','GỐM','HOA','SÁCH','LỤA'][i])
  if i%2==0:canopy(0,f-1,2.67,w*.92,trim[i%6])
  else:
   add(0,f-1.1,2.68,w*.92,1.81,.16,bronze,style=4,lod=1)
   for x in [-1.95,1.95]:add(x,f-1.71,1.66,.058,.058,1.94,iron,style=3,lod=2)
  for x in [-1.69,1.63]:
   add(x,f-2.06,.41,.12,.12,.8,iron,2,3,2);add(x,f-2.06,.83,.79,.79,.096,wood,2,4,2)
   for a in [-.6,.6]:add(x+a,f-2.06,.24,.33,.33,.46,trim[i%6],2,0,2)
 else:
  add(0,f-.25,3.26,w*.88,.47,.69,wood,style=4,lod=1)
  for j in range(5):add(0,f-.516,3.03+j*.122,w*.85,.06,.032,iron,style=3,lod=2)
  for a in [-1,1]:
   add(a*w*.349,f-2.27,.8,w*.29,.16,1.6,c,lod=1)
   add(a*w*.349,f-2.27,1.65,w*.294,.22,.11,stone,lod=1)
  for j in range(11):add((j-5)*.196,f-2.27,.82,.105,.106,1.64,wood if i%2 else iron,style=4,lod=2)
 for a in [-1,1]:plant(a*w*.38,f-1.18,.14,.86)
 for j in range(1,F):
  z=3.85+(j-1)*3.24
  side=(-1 if (i+j)%2 else 1) if i%3==1 else (-1 if i%2 else 1)
  add(0,y,z-.06,w+.21,d+.24,.16,white)
  front(-side*w*.12,f,z+1.48,w*.526,2.71,3,0,True)
  front(side*w*.297,f,z+1.55,w*.165,1.95,1,1)
  balc=w*(.94 if i%4<2 else .76)
  xx=-side*(w-balc)*.41
  add(xx,f-.72,z,balc,1.63,.22,white)
  add(xx,f-1.47,z-.097,balc,.09,.075,bronze,style=4,lod=1)
  if i%4==0:
   add(xx,f-1.47,z+.49,balc,.18,.84,c,lod=1)
   hedge(xx,f-1.45,z+.84,balc*.86,.48,.58)
  else:
   railing(xx,f-1.48,z+.1,balc,i%3==0)
   hedge(xx+side*balc*.28,f-1.13,z+.09,balc*.33,.52,.72)
   plant(xx-side*balc*.34,f-.83,z+.11,.7)
  for a in [-1,1]:
   add(xx+a*balc*.49,f-.76,z+.61,.092,1.47,1.04,iron if i%3==0 else '#608084',style=1,lod=1)
   for v in [-.22,.22]:sideWindow(a*w/2,y+v*d,z+1.58,1.55,1.52,a)
   rear(w*.214*a,y+d*.5,z+1.61,w*.267,1.59)
  if i%3!=0:
   add(side*w*.45,f-.705,z+1.59,.44,1.46,3.27,c)
   for n in range(5):
    add(side*(w*.458-.177*n),f-1.47,z+1.64,.075,.22,3.14,wood if i%2 else bronze,style=4,lod=1)
  else:
   add(-w*.47,f-.74,z+1.6,.26,1.48,3.23,c)
  ac(.17,y+d/2+.26,z+.71)
 add(0,y-.4,h,w+.28,d+1.2,.31,white)
 if i%5==0:
  tiledRoof(0,y-.3,h+.16,w+.49,d+1.94,1.79,tiles[i%5])
 else:
  roofKit(0,y,h+.18,w,d)
  add(.13*w,y+d*.23,h+1.44,w*.51,d*.35,2.52,c)
  add(.13*w,y+d*.23,h+2.79,w*.56,d*.38,.21,tiles[(i+1)%5],style=6,lod=1)
  front(.13*w,y+.055*d,h+1.41,1.06,2.16,1,1,True)
  if i%2:panel(.06,y-d*.21,h+.36,w*.6,d*.31)
  for sign in [-1,1]:add(sign*w*.44,f-.81,h-.02,.12,1.96,.29,iron,style=3,lod=1)
  for n in range(6):add(0,f-1.62+n*.31,h+.13,w*.93,.119,.16,wood if i%2 else white,style=4,lod=1)
  hedge(-w*.23,f+.45,h+.22,w*.415,.53)
  if i%3==2:
   # Open rooftop trellis and planted deck
   for sx in [-1,1]:
    for b in [.28,3.69]:add(sx*w*.432,f+b,h+1.54,.113,.13,2.67,iron,style=3,lod=1)
   for b in [.28,3.69]:add(0,f+b,h+2.84,w*.905,.17,.15,iron,style=3,lod=1)
   for b in range(12):add((b-5.5)*w*.081,f+1.97,h+2.96,.185,3.84,.172,wood,style=4,lod=1)
   hedge(w*.352,f+1.36,h+.24,w*.194,1.99,.81)
   plant(-w*.289,f+2.4,h+.31,.79)
def market(i,F,W,D):
 w=W*.88;d=D*.67;f=-D*.26;y=f+d/2;h=3.92*F
 add(0,y,h*.5,w,d,h,c)
 for j in range(F):
  z=j*3.92
  front(0,f,z+1.58,w*.935,2.96,8,0,True)
  for a in [-1,1]:
   sideWindow(a*w*.5,y,z+1.71,d*.78,2.41,a,0)
   rear(a*w*.25,y+d/2,z+2.3,3,1.13)
  add(0,y-.4,z+3.84,w+.45,d+1.28,.24,white)
  for n in range(5):add(w*(n-2)*.238,f-.33,z+1.8,.23,.49,3.53,bronze if i%2 else white,style=12,lod=1)
 board(0,f-1.072,3.58,w+.32,1.12,trim[i],['TIỆM CÀ PHÊ','CHỢ NHỎ','SIÊU THỊ','THỰC PHẨM'][i])
 for s in [-1,1]:
  canopy(s*w*.245,f-1.59,2.76,w*.48,trim[i])
  hedge(s*w*.327,f-2.59,.02,w*.29,.82,.69)
  plant(s*w*.438,f-1.79,0,1.03)
 roofKit(0,y,h,w,d,False)
 for n in range(3):ac(-2.58+n*1.16,y+2,h+.46)
 for n in range(3):panel(-3.31+n*3.26,y-1,h+.1,3.04,3.25)
def tower(i,F,W,D,k):
 hotel=k==5;office=k==7
 w=W*(.73+.035*(i%3));d=D*(.68+.04*(i%2))
 y=1.17;f=y-d/2
 pitch=3.64 if office else 3.24
 h=4.88+pitch*(F-1)
 accent=[bronze,iron,white,'#8f6754'][i%4]
 # Public foyer and recessed drop-off
 p=-D*.317
 add(0,.91,2.33,W*.902,1.82-2*p,4.66,stone,style=12)
 front(0,p,2.03,W*.867,3.99,14,0,True)
 add(0,.8,4.68,W*.93,2.43-2*p,.42,c)
 for s in [-1,1]:
  sideWindow(s*W*.451,.88,2.18,-1.8*p,3.31,s,0)
  for u in [.19,.424]:
   add(s*W*u,p-.47,2.32,.59,.92,4.64,accent,style=12)
   add(s*W*u,p-.96,2.43,.078,.063,3.5,'#ffe1ad',style=14,lod=2)
  plant(s*W*.386,p-1.5,0,1.29)
  hedge(s*W*.329,-D*.46,.1,W*.227,1,.83)
 add(0,p-1.44,3.83,W*.421,3.1,.27,accent,style=3)
 add(0,p-1.51,3.64,W*.4,2.9,.132,wood,style=4,lod=1)
 for n in range(6):add((n-2.5)*1.33,p-2.52,3.551,.16,.16,.061,'#ffe5ae',2,14,2)
 board(0,p-2.97,4.07,W*.42,.91,iron,['HẢI VÂN','SƠN TRÀ','SÔNG HÀN','MỸ KHÊ'][i%4] if hotel else ('OFFICE' if office else 'AN CƯ'))
 # Spandrel bands, apartment loggias, office curtain wall and sun breakers
 add(0,y,(4.88+h)/2,w,d,h-4.88,c)
 for j in range(F-1):
  z=4.88+j*pitch
  add(0,y,z+pitch*.54,w+.12,d+.122,pitch*(.83 if office else .68),g,style=1)
  add(0,y,z+pitch-.115,w+.39,d+.35,.23,white if not office else accent)
  add(0,y,z+pitch-.296,w+.15,d+.16,.124,iron,style=3,lod=1)
  if not office:
   for s in [-1,1]:
    # Some hotel rooms have corner balconies, others continuous terraces.
    span=w*(.435 if hotel else (.224 if i%3==1 else .314))
    xx=s*(w*.5-span*.5-.12)
    add(xx,f-.733,z+.03,span,1.64,.208,white)
    add(xx,f-1.491,z+.623,span,.1,1.03,'#5f828a',style=1,lod=1)
    add(xx,f-1.495,z+1.17,span,.114,.058,iron,style=3,lod=1)
    for t in [-1,1]:add(xx+t*(span/2-.053),f-.75,z+.59,.096,1.48,1.01,'#5f828a',style=1,lod=1)
    for a in range(5):add(xx+span*(a-2)*.246,f-1.56,z+.639,.038,.041,1.077,iron,style=3,lod=2)
    if (i+j)%3==1:hedge(xx+s*span*.23,f-1.03,z+.11,span*.36,.46)
    if j%4==0 and not hotel:ac(s*w*.27,y+d*.5+.31,z+.68)
  elif i%2:
   add(0,f-.44,z+pitch-.1,w+.34,1.15,.116,accent,style=3,lod=1)
  for t in range(7):add((t-3)*w/7,f-.096,z+pitch*.57,.048,.091,pitch*.76,iron,style=3,lod=2)
 for s in [-1,1]:
  for n in range(8):
   xx=w*(n/7-.5)
   add(xx,y+s*(d/2+.13),(h+4.88)*.5,.113 if office else .31,.28,h-4.88,accent if office else c,style=3,lod=1)
  for n in range(9):
   yy=y+(n/8-.5)*d
   add(s*(w/2+.114),yy,(h+4.88)*.5,.28,.132 if office else .37,h-4.88,accent if office else c,style=3,lod=1)
  if not office or i%2==0:
   add(s*(w/2+.144),y+(i%3-1)*d*.19,(h+5.5)*.5,.53,d*.266,h-4.2,c,style=12)
   for n in range(5):add(s*(w/2+.457),y+(i%3-1)*d*.19+(n-2)*.43,(h+5.5)*.5,.11,.214,h-4.58,accent,style=3,lod=1)
  if hotel or i%2==1:add(s*(w*.5-.2),f-.82,(h+4.88)*.5,.383,1.65,h-4.88,white)
 if not office and not hotel:
  add(0,f-.35,(h+4.88)/2,w*.147,.69,h-4.4,accent,style=12)
  for a in range(4):add((a-1.5)*.483,f-.77,(h+4.88)/2,.108,.27,h-4.5,white,lod=1)
 add(0,y-.72,h+.095,w+.94,d+2.29,.392,white)
 roofKit(0,y-.72,h+.301,w+.86,d+2.24,False)
 # Lift overrun, screened mechanical plant, skylight and pool deck.
 add(-1,y+d*.218,h+1.929,w*.49,d*.368,3.237,c)
 add(-1,y+d*.218,h+3.62,w*.53,d*.39,.24,white)
 front(-1,y+d*.034,h+1.58,1.81,2.42,2,1,True)
 for n in range(3):
  xx=w*.33;yy=y+1+n*1.82
  add(xx,yy,h+1.19,2.57,1.66,1.58,aluminium,style=13,lod=1)
  for b in [-.612,.612]:
   add(xx+b,yy,h+1.99,1.09,1.09,.09,iron,2,3,1)
   add(xx+b,yy,h+2.053,.24,.24,.092,aluminium,2,11,2)
   for v in range(4):add(xx+b,yy,h+2.055,1.014,.047,.03,stone,style=3,lod=2,angle=v*pi/4)
 if hotel:
  add(0,y-4.48,h+.472,w*.915,7.14,.21,wood,style=4)
  add(-1.56,y-4.48,h+.682,w*.596,5.91,.31,white)
  add(-1.56,y-4.48,h+.84,w*.55,5.39,.07,'#38b9c1',style=1)
  for a in range(4):
   add(w*.337,y-7+a*1.64,h+.78,2.01,.9,.34,white,lod=1)
   add(w*.386,y-7+a*1.64,h+.985,.47,.73,.151,'#b89b75',lod=2)
  hedge(0,f-1,h+.43,w*.88,.78)
  # Small parasols behind the sun loungers
  for j in [0,1]:
   xx=w*.371;yy=y-6.19+3.28*j
   add(xx,yy,h+1.682,.059,.059,2.24,bronze,2,3,2)
   add(xx,yy,h+2.79,2.09,2.09,.111,'#e3b36a',2,0,1)
   add(xx,yy,h+2.917,1.51,1.51,.149,'#f7d99c',2,0,1)
   add(xx,yy,h+3.051,.74,.74,.136,'#ffe3ae',2,0,2)
  board(-1,y+d*.034-.19,h+3.08,w*.49,1.09,accent,'HOTEL')
 else:
  if (office and i%3!=0) or (not office and i%2==1):
   # Roof garden with a shaded terrace, seating, and a deep perimeter planter.
   add(0,y-4.54,h+.425,w*.865,6.91,.16,'#9a7355',style=4)
   for sx in [-1,1]:
    plant(sx*w*.357,y-5.93,h+.518,1.37)
    hedge(sx*w*.362,y-3.41,h+.49,2.51,1.37,1.09)
    for v in [-2.67,-6.18]:add(sx*w*.231,y+v,h+2.148,.204,.204,3.37,accent,style=3,lod=1)
    add(sx*w*.231,y-4.44,h+3.811,.28,4.63,.216,accent,style=3,lod=1)
    add(sx*w*.166,y-4.54,h+.864,.961,3.41,.693,c,style=12,lod=1)
   for n in range(11):add(0,y-6.531+n*.41,h+3.923,w*.534,.214,.21,wood,style=4,lod=1)
   hedge(0,y-8.13,h+.39,w*.764,.87,.88)
  else:
   for n in range(4):panel((n-1.5)*w*.21,y-4.6,h+.415,w*.195,5.03)
  if office and i%2==0:
   # Stepped louvred crown screens the lift plant.
   for sx in [-1,1]:
    xx=sx*w*.431
    add(xx,y+3.38,h+2.43,.198,7.42,4.23,accent,style=3)
   for n in range(8):add(0,y+7.12,h+.82+n*.48,w*.87,.15,.24,accent,style=3,lod=1)
   add(0,y+3.42,h+4.62,w*.89,7.92,.28,white)
  for n in range(3):add(-3+n*1.97,y+d*.218,h+3.964,1.32,3.62,.53,g,style=1,lod=1)
  add(-w*.3,y+4,h+5.34,.102,.102,3.86,iron,2,3,1)
def factory(i,F,W,D):
 w=W*.91;d=D*.617;f=-D*.18;y=f+d*.5;h=5.12+F*1.769
 accent=['#3c6477','#943f34','#35635e','#797e84'][i%4]
 add(0,y,h*.5,w,d,h,c,style=6)
 add(0,y,1.041,w+.08,d+.08,2.08,'#99958b',style=7)
 for s in [-1,1]:
  tiledRoof(0,y+d*.25*s,h,w+.7,d*.52,1.16,accent,True)
  for n in range(6):
   if (i%2 or s<0) and n>0:panel((n-2.5)*3.78,y+d*.25*s-2,h+.662,3.55,2.74)
   if n>0:add((n-2.5)*3.91,y+d*.25*s,h+1.53,1.46,.91,.71,aluminium,style=13,lod=1)
  sideWindow(w*.5*s,y,h-1.366,d*.876,1.57,s,0)
  for n in range(9):add(s*(w*.5+.117),y+(n-4)*d/8,h*.5,.26,.23,h,accent,style=3,lod=1)
  rear(w*.23*s,y+d*.5,h-1.356,w*.409,1.73)
 for n in range(3):
  xx=-3.34+n*5.83
  add(xx,f-.16,2.57,4.84,.36,5.12,accent)
  add(xx,f-.37,2.315,4.27,.093,4.63,'#848d90',style=13)
  for l in range(3):add(xx+(l-1)*1.245,f-.435,2.48,.908,.071,.358,g,style=1,lod=1)
  for t in [-1,1]:
   add(xx+t*2.437,f-1.07,.542,.166,.166,1.084,'#f7b93a',2,3,1)
   for v in [.355,.796]:add(xx+t*2.437,f-1.07,v,.171,.171,.21,iron,2,3,2)
   add(xx+t*2.634,f-4.36,.028,.124,7.59,.043,'#ffdb91',lod=1)
  board(xx,f-.41,4.995,1.038,.67,iron,'0'+str(n+1))
 add(2.53,f-1.16,5.57,17.81,2.62,.216,accent)
 front(2.53,f,h-1.19,17.23,1.47,16,0)
 a=-9.32
 add(a,f-2.6,1.81*F,6.31,5.593,3.62*F,c,style=7)
 for j in range(F):
  front(a,f-5.39,j*3.62+1.57,5.42,2.53 if not j else 1.73,5,0,not j)
  add(a,f-2.58,j*3.62+3.55,6.61,6.16,.24,white)
  for s in [-1,1]:sideWindow(a+s*3.156,f-2.68,j*3.62+1.69,3.55,1.74,s)
 board(a,f-5.58,3.15,6.25,.89,accent,'NHÀ MÁY')
 for n in range(2):
  yy=y-2+n*4.17;xx=-9.73
  add(xx,yy,h+.7,2.98,2.98,1.4,iron,style=3)
  add(xx,yy,h+2.89,2.94,2.94,4.18,'#adb8ba',2,11)
  for t in [1.22,2.34,3.72,4.81]:add(xx,yy,h+t,3.04,3.04,.116,accent,2,3,1)
  add(xx,yy,h+5.08,1.116,1.116,.29,iron,2,3,1)
 hedge(a,-D*.459,0,6.13,.8)
 # Palletised freight beside one bay, kept outside the traffic lanes.
 for row in range(1+i%3):
  for level in range(1+(row+i)%2):
   xx=11.995;yy=f-2.73-row*1.57;zz=level*1.29
   add(xx,yy,zz+.113,1.45,1.22,.203,bronze,style=4,lod=1)
   add(xx,yy,zz+.748,1.34,1.16,1.079,'#ba9365',style=4,lod=1)
   for a in [-1,1]:add(xx+.43*a,yy,zz+.735,.058,1.19,1.093,iron,style=3,lod=2)
   add(xx,yy-.598,zz+.93,.35,.036,.217,white,lod=2)
offset=0
for k,(label,count,levels,W,D) in enumerate([
 ('Nhà vườn',16,[1,1,2,2,3],12,16),('Nhà ống',15,[2,3,4,5],6.6,15),('Chung cư',10,[6,9,12,15],23,24),
 ('Cửa hàng',4,[1,2,3],13,16),('Khách sạn',4,[5,8,12,16],21,24),('Xưởng',8,[1,2,3],28,26),
 ('Văn phòng',8,[5,8,12,17],23,22),('Shophouse',8,[2,3,4,6],8.2,17)],1):
 collection=bpy.data.collections.new(label)
 scene.collection.children.link(collection)
 for i in range(count):
  parts=[];F=levels[i*len(levels)//count]
  rng=random.Random(k*101+i);c=walls[i%len(walls)];g=blues[i%len(blues)]
  pavement(W,D)
  if k==1:villa(i,F,W,D)
  if k in [2,8]:rowhouse(i,F,W,D,k)
  if k==4:market(i,F,W,D)
  if k in [3,5,7]:tower(i,F,W,D,k)
  if k==6:factory(i,F,W,D)
  title=label
  if k==1:title='Nhà cấp 4' if F==1 else 'Biệt thự'
  if k==4 and i>1:title='Siêu thị'
  save(title+' %02d'%(i+1),k,i,F,W,D)
 offset+=48*((count+7)//8)+11
for screen in bpy.data.screens:
 for a in screen.areas:
  if a.type=='VIEW_3D':
   a.spaces.active.shading.color_type='MATERIAL'
   a.spaces.active.region_3d.view_location=(125,offset*.45,0)
   a.spaces.active.region_3d.view_distance=490
bpy.ops.wm.save_as_mainfile(filepath=os.path.abspath('DaNang-Buildings.blend'),compress=True)
with open('buildings.json','w') as f:json.dump(dict(shapes=shapes,kits=kits),f,separators=(',',':'),ensure_ascii=False)
print('Exported',len(kits),'buildings')
