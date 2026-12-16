"""Render the road mesh in top-down view, probe the same kerbs and lines at each zoom.
Run DUMP=1 node tools/check-bends.mjs before this EGL test.
"""
import moderngl as gl
import numpy as np
from PIL import Image
import sys
ctx=gl.create_standalone_context(backend='egl')
w,h=780,1400
fbo=ctx.simple_framebuffer((w,h))
fbo.use()
ctx.enable(gl.DEPTH_TEST)
ctx.depth_func='<='
program=ctx.program(vertex_shader="""#version 330
in vec3 pos;in vec3 col;out vec3 v;uniform mat4 vp;uniform float amp;
void main(){gl_Position=vp*vec4(pos*vec3(.001,amp,.001)+vec3(0.,.00008,0.),1.);v=col;}""",fragment_shader="""#version 330
in vec3 v;out vec4 color;void main(){color=vec4(pow(v,vec3(.4545)),1.);}""")
name=sys.argv[1] if len(sys.argv)>1 else "tee"
mesh=ctx.vertex_array(program,[(ctx.buffer(open('/tmp/'+name+'0.raw','rb').read()),'3f 3f','pos','col')])
# Marking centres, sidewalks, kerbs, asphalt, and straight sidewalk opposite the junction
checks=[(0,[255,193,79]),(1.6,[68,78,85]),(3.5,[235,232,219]),(4.7,[184,184,174])]
k=1/np.tan(np.radians(21.5))
for pitch in [0,.007]:
 program['amp'].value=0 if name=='tee' and pitch==0 else .000001
 wrong=total=0
 for j,dist in enumerate(np.linspace(.055,.172,36)):
  near=.025*dist if name=='tee' else .008*dist
  proj=np.array([[k*h/w,0,0,0],[0,k,0,0],[0,0,-(150+near)/(150-near),-300*near/(150-near)],[0,0,-1,0]])
  view=np.array([[1,0,0,-6],[0,pitch,-1,-.992],[0,1,pitch,-dist+pitch],[0,0,0,1]])
  program['vp'].write((proj@view).T.astype('f').tobytes())
  fbo.clear(.5,.7,.4)
  mesh.render()
  im=np.frombuffer(fbo.read(components=3),np.uint8).reshape(h,w,3)[::-1]
  px=h*k/(2000*(dist-.00008))
  if j==6 and not pitch:Image.fromarray(im).save('/tmp/'+name+'-zoom.png')
  for x,color in checks:
   for sign in [-1,1]:
    strip=im[int(h/2+7*px):int(h/2+13*px),int(w/2+sign*x*px)].astype(float)
    wrong+=np.any(abs(strip-color)>9,axis=1).sum()
    total+=len(strip)
 print(name,'tilt',pitch,'incorrect pixels:',wrong,'/',total)
 if name=='tee':assert wrong/total<.001
