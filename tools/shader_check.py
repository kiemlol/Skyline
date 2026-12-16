import moderngl as gl
import numpy as np
import re,math
from PIL import Image
ctx=gl.create_standalone_context(backend='egl')
src=open('terrain.js').read()
vs,fs=re.findall(r'Shader:`(.*?)`',src,re.S)
prefix='#version 330\nuniform vec3 cameraPosition;\n'
shader=ctx.program(vertex_shader=prefix+'in vec3 position;uniform mat4 projectionMatrix,viewMatrix;'+vs.replace('varying ','out '),fragment_shader=prefix+'out vec4 result;'+fs.replace('varying ','in ').replace('texture2D','texture').replace('gl_FragColor','result'))
print('Shader compiled')
h=np.fromfile('public/danang.bin','<i2').reshape(2049,2049)
textures=[ctx.texture((2049,2049),1,h.tobytes(),dtype='i2')]
textures[0].filter=gl.NEAREST,gl.NEAREST
for i,img in enumerate(['albedo.jpg','coast.png','grain.png','slope.png']):
 data=np.array(Image.open('public/'+img))
 if i==3:data=np.stack((data,np.zeros_like(data)),axis=2)
 else:data=data[::-1]
 t=ctx.texture((len(data),len(data)),data.shape[2] if data.ndim>2 else 1,data.tobytes())
 t.build_mipmaps()
 t.repeat_x=t.repeat_y=i==2
 textures.append(t)
for i,key in enumerate(('dem','colorMap','coast','grain','surface')):
 textures[i].use(i)
 shader[key].value=i
formation=ctx.texture((1024,1024),4)
formation.use(5)
shader['formation'].value=5
W,H=1100,650
fbo=ctx.simple_framebuffer((W,H));fbo.use()
ctx.enable(gl.DEPTH_TEST)
n=512
x,y=np.meshgrid(np.linspace(-1,1,n+1),np.linspace(1,-1,n+1))
verts=np.stack((x,y,x*0),axis=2).astype('f')
indices=np.arange((n+1)**2).reshape(n+1,n+1)[:-1,:-1].ravel()
faces=np.stack([indices+k for k in (0,n+1,1,n+1,n+2,1)],axis=1).astype('i')
vao=ctx.vertex_array(shader,[(ctx.buffer(verts.tobytes()),'3f','position')],ctx.buffer(faces.tobytes()))
import os
extra=[('town',6.31,-1.30,.84,.18,42,0,0),('bridge',7.5,-.775,.87,.4,58,0,0)] if os.environ.get('DUMP') else []
if os.environ.get('BENDS'):
 extra=[(name,6,-1,dist,.31,41,0,0) for name,dist in zip(['alley','bend1','bend2','mix','tee','shorttee','four','diagonal'],[.055,.075,.105,.095,.09,.064,.088,.105])]
cases=['hairpin','tiny','slant','fork','mixed','narrow','sketch']
if os.environ.get('JOINS'):
 extra=[(name,6,-1,dist,.34,36,0,0) for name,dist in zip(cases,[.092,.067,.097,.085,.085,.09,.092])]
if os.environ.get('CITY'):
 extra=([('city',6.378,-.8,.30,.52,53,0,0),('houses',6.282,-.853,.116,-.28,54,0,0),('port',6.543,-.781,.208,-.43,53,0,0)] if not os.environ.get('FLOW') else [('city',6.378,-.8,.245,.52,52,0,0),('houses',6.352,-.775,.072,.28,43,0,0),('port',6.378,-.775,.055,.5,34,0,0)])
for name,x,z,dist,yaw,pitch,light,bed in extra+[('home',6.35,-1.32,21.6,.09,46,0,0),('sun',6.35,-1.32,21.6,.09,46,1,0),('bed',7.81,.22,4,0,35,0,1)]:
 for k,v in dict(light=light,amp=2.2,bed=bed,center=(x,z),clock=1,interval=20,mode=0,gridSize=0,mist=1,brush=(0,0,0)).items():shader[k].value=v
 shader['range'].value=dist
 if name in ('city','houses','port'):
  formation.write(open('/tmp/citybed.raw','rb').read())
  shader['origin'].value=(5476,-2024)
 elif name in cases or name in ('bridge','town') or name.startswith('bend') or name in ('alley','mix','tee','shorttee','four','diagonal'):
  formation.write(open('/tmp/'+name+'bed.raw','rb').read())
  shader['origin'].value=(round(x*2)*500-1024,round(z*2)*500-1024)
 else:shader['origin'].value=(50000,50000)
 u=np.radians(pitch)
 forward=np.array([np.sin(u)*np.sin(yaw),np.cos(u),np.sin(u)*np.cos(yaw)])
 right=np.array([np.cos(yaw),0,-np.sin(yaw)])
 up=np.cross(forward,right)
 origin=np.array([x,max(-1000 if bed else 0,h[round(z/.032)+1024,round(x/.032)+1024])*.00022,z])
 eye=origin+dist*forward
 shader['cameraPosition'].value=tuple(eye)
 mat=np.eye(4)
 mat[:3,:3]=np.stack([right,up,forward])
 mat[:3,3]=-mat[:3,:3]@eye
 shader['viewMatrix'].write(mat.T.astype('f').tobytes())
 k=1/np.tan(np.radians(21.5))
 proj=np.array([[k*H/W,0,0,0],[0,k,0,0],[0,0,-1.0000133,-.002],[0,0,-1,0]])
 near=.025*dist
 proj[2,2]=-(150+near)/(150-near)
 proj[2,3]=-2*150*near/(150-near)
 shader['projectionMatrix'].write(proj.T.astype('f').tobytes())
 fbo.clear(.72,.85,.9)
 vao.render()
 if name in cases or name in ('bridge','town') or name.startswith('bend') or name in ('alley','mix','tee','shorttee','four','diagonal'):
  ctx.enable(gl.BLEND)
  program=ctx.program(vertex_shader='#version 330\nin vec3 pos;in vec3 col;out vec3 v;uniform mat4 vp;void main(){gl_Position=vp*vec4(pos*vec3(.001,.0022,.001)+vec3(0.,.00008,0.),1.);v=col;}',fragment_shader='#version 330\nin vec3 v;out vec4 result;uniform float op;void main(){result=vec4(pow(v,vec3(.4545)),op);}')
  program['vp'].write((proj@mat).T.astype('f').tobytes())
  for j in range(3 if name=='sketch' else 2):
   if j==2:ctx.disable(gl.DEPTH_TEST)
   program['op'].value=[1,.39,.48][j]
   g=ctx.vertex_array(program,[(ctx.buffer(open('/tmp/'+name+str(j)+'.raw','rb').read()),'3f 3f','pos','col')])
   g.render()
  ctx.disable(gl.BLEND)
  ctx.enable(gl.DEPTH_TEST)
 if name in ('city','houses','port'):
  program=ctx.program(vertex_shader='#version 330\nin vec3 pos;in vec3 col;out vec3 v,w;uniform mat4 vp;uniform vec3 scale;void main(){w=pos*scale;gl_Position=vp*vec4(w+vec3(0.,.00008,0.),1.);v=col;}',fragment_shader='#version 330\nin vec3 v,w;out vec4 result;uniform float op;uniform int lit;void main(){vec3 n=normalize(cross(dFdx(w),dFdy(w)));float b=lit==1?.45+.77*max(0.,dot(n,normalize(vec3(-1,1.4,-.6)))):1.;result=vec4(pow(v*b,vec3(.4545)),op);}')
  program['vp'].write((proj@mat).T.astype('f').tobytes())
  ctx.enable(gl.BLEND)
  for j in range(3):
   program['scale'].value=(.001,.001 if j else .0022,.001)
   program['lit'].value=j
   program['op'].value=.24 if j==2 else 1.
   g=ctx.vertex_array(program,[(ctx.buffer(open('/tmp/city'+str(j)+'.raw','rb').read()),'3f 3f','pos','col')])
   g.render();g.release()
  ctx.disable(gl.BLEND)
 im=Image.frombytes('RGB',(W,H),fbo.read(components=3)).transpose(Image.Transpose.FLIP_TOP_BOTTOM)
 im.save('/tmp/'+name+'.jpg',quality=93)
vs,fs=re.findall(r'Shader:`(.*?)`',open('sky.js').read(),re.S)
ctx.program(vertex_shader=prefix+'in vec3 position;uniform mat4 projectionMatrix,viewMatrix;'+vs.replace('varying ','out '),fragment_shader=prefix+'out vec4 result;'+fs.replace('varying ','in ').replace('texture2D','texture').replace('gl_FragColor','result'))
print('Sky compiled')
vs,fs=re.findall(r'Shader:`(.*?)`',open('ecology.js').read(),re.S)
ctx.program(vertex_shader=prefix+'in vec3 position;in mat4 instanceMatrix;uniform mat4 projectionMatrix,viewMatrix;'+vs.replace('varying ','out '),fragment_shader=prefix+'out vec4 result;'+fs.replace('varying ','in ').replace('gl_FragColor','result'))
print('Shadows compiled')
