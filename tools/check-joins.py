# SCAN=1 node tools/check-joins.mjs && python tools/check-joins.py
import shapely as sh,numpy as np,json
fail=[]
for name,kind,data in json.load(open('/tmp/scan.json')):
 t=sh.polygons(np.array(data).reshape(-1,3,2))
 tree=sh.STRtree(t)
 i,j=tree.query(t)
 # Separating axis test, skipping triangles which only share vertices.
 b=i<j
 i,j=i[b],j[b]
 tri=np.asarray(data).reshape(-1,3,2)
 edge=tri-np.roll(tri,1,axis=1)
 normals=edge[:,:,[1,0]]*[1,-1]
 axes=np.concatenate((normals[i],normals[j]),axis=1)
 a=tri[i]@axes.transpose(0,2,1)
 c=tri[j]@axes.transpose(0,2,1)
 b=np.all(np.minimum(a.max(1),c.max(1))-np.maximum(a.min(1),c.min(1))>1e-8,axis=1)
 ar=sh.area(sh.intersection(t[i[b]],t[j[b]])).sum()
 if ar>.005:fail.append((name,kind,round(ar,3)))
print(len(fail),'meshes with overlapping faces')
for tag in sorted(set(n.split('-')[0] for n,k,a in fail)):
 cases=[f for f in fail if f[0].startswith(tag)]
 print(tag,len(cases),sorted(cases,key=lambda f:-f[2])[:3])
open('/tmp/overlap.json','w').write(json.dumps(fail))

assert not fail
