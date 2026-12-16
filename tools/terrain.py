"""Generate map assets. Inputs cached under /tmp. See README for sources."""
from pathlib import Path
from urllib.request import urlretrieve
import numpy as np, rasterio as rio
from rasterio.warp import reproject
import scipy.ndimage as nd
from PIL import Image
N=4096
C=(108.155,16.065)
SX,SY=107000,110670
def data(f,url):
 p=Path('/tmp/'+f+'.tif')
 if not p.exists(): urlretrieve(url,p)
 return rio.open(p)
def read(src,out):
 size=len(out)
 reproject(rio.band(src,1),out,dst_transform=rio.transform.from_origin(C[0]-32768/SX,C[1]+32768/SY,65536/size/SX,65536/size/SY),dst_crs='EPSG:4326',init_dest_nodata=False,resampling=rio.enums.Resampling.bilinear if size==2048 else rio.enums.Resampling.nearest)
h=np.zeros((2048,2048),np.float32)
a=np.zeros((N,N),np.uint8)
for e in (107,108):
 for n in (15,16):
  f=f'Copernicus_DSM_COG_10_N{n}_00_E{e}_00_DEM'
  read(data(str(n)+str(e),f'https://copernicus-dem-30m.s3.amazonaws.com/{f}/{f}.tif'),h)
for e in (105,108):
 read(data('w'+str(e),f'https://esa-worldcover.s3.eu-central-1.amazonaws.com/v200/2021/map/ESA_WorldCover_10m_2021_v200_N15E{e}_Map.tif'),a)
print(h.min(),h.max(),np.unique(a))
Image.fromarray(a==80).crop((1850,1400,2950,2600)).save('/tmp/m.png')
np.savez('/tmp/geo',a=a,h=h)
from PIL import ImageDraw
def sat(t):return np.clip(t,0,1)
def ga(x,s):return nd.gaussian_filter(x,s)
def big(x):return nd.zoom(x,N/len(x),order=1)
def mix(a,b,t):return a+(b-a)*t
# Remove piers, breakwaters and angular port reclamations near the river mouth.
im=Image.fromarray(a==80)
draw=ImageDraw.Draw(im)
for pts in [[(500,410),(585,411),(574,463),(544,486),(495,455)],[(569,250),(613,286),(603,300),(556,266)],[(640,322),(725,331),(758,355),(775,381),(731,401),(724,385),(690,406),(649,425)]]:
 draw.polygon([(1850+x,1400+y) for x,y in pts],1)
w=nd.binary_closing(np.array(im),iterations=2,border_value=1)
w=ga(w.astype('f'),1)>.46
def clean(m,n):
 labels,num=nd.label(m)
 return m & (np.bincount(labels.ravel())[labels]>n)
w=~clean(~clean(w,35),30)
# Filter surface artifacts in the lowland, retaining steep outcrops.
base=ga(nd.grey_opening(h,size=7),2.5)
h=mix(np.maximum(2,base),np.maximum(0,ga(h,.55)),sat((ga(h,2)-12)/25))
h*=1-nd.zoom(w.astype('f'),.5,order=1)
h[w[::2,::2]]=0
h=np.maximum(0,h)
np.save('/tmp/height',np.pad(nd.shift(h,(.5,.5),order=1,mode='nearest'),((0,1),(0,1)),mode='edge'))
rng=np.random.default_rng(754)
def noise(size):return big(rng.standard_normal((size,size),dtype='f'))
broad=noise(64)*.57+noise(128)*.38+noise(256)*.27+noise(512)*.17+noise(1024)*.11
detail=noise(2048)*.52+noise(N)*.63
macro=noise(22)*.65+noise(39)*.45
y,x=np.gradient(h/32)
slope=np.hypot(x,y)
# Northwest illumination and ambient occlusion
shade=(.57+.72*x+.66*y)/np.sqrt(1+x*x+y*y)
shade=(shade-.57)*.87+(h-ga(h,5))*.003+(h-ga(h,17))*.0009
shade=big(shade)
slope=big(slope)
z=big(h)
trees=sat(.29+macro*.3+broad*.46+detail*.13+sat(z/55)*.72+slope)
rock=sat((slope-.52)*2+broad*.19+detail*.12)
light=shade+.042*broad+.027*macro+detail*(.049+.055*trees)
dist=nd.distance_transform_edt(w).astype('f')-nd.distance_transform_edt(~w).astype('f')
dist=ga(dist,.72)
Image.fromarray(np.uint8(np.clip(128+dist*24,0,255))).save('public/coast.png')
beach=sat(1.45+dist*.35+broad*.19-slope*6)
deep=sat(1-np.exp(-np.maximum(dist,0)/75*(1+broad*.14+macro*.14)))
# Broad water exposure distinguishes surf and inland banks.
exposure=big(ga(nd.zoom(w.astype('f'),.125,order=1),6))
sea=sat((exposure-.18)*3.5)
foam=np.exp(-np.abs(dist-1.15)*1.2)*sea
beach*=.22+.78*sea
# Occlusion from terrain along the sunlight direction
shadow=np.zeros_like(h)
for i in range(1,65):
 shadow[i:,i:]=np.maximum(shadow[i:,i:],h[:-i,:-i]-h[i:,i:]-i*17)
occlusion=big(ga(sat(shadow/65),1.3))
light-=occlusion*.23

rgb=[]
for i,(grass,forest,stone,sand,shallow,ocean) in enumerate(zip([151,181,93],[34,94,57],[148,143,117],[249,231,178],[49,183,175],[14,79,128])):
 land=mix(mix(grass,forest,trees),stone,rock)
 land=land*(1+light)+[27,22,6][i]*light+np.minimum(0,shade)*[-15,-22,-44][i]
 land=mix(land,sand+detail*7,beach)
 water=mix(shallow,ocean,deep)+foam*56+(broad*4+macro*6+detail*1.75)*(1-deep*.55)
 water-=((1-sea)*[16,55,32][i])
 rgb.append(np.uint8(np.clip(mix(land,water,sat(dist+.5)),0,255)))
out=Image.fromarray(np.stack(rgb,axis=2))
out.save('public/albedo.jpg',quality=94,subsampling=0)
out.resize((1024,1024)).save('/tmp/map.jpg',quality=94)
# Periodic detail for close range
def tile(s):
 b=rng.standard_normal((s,s),dtype='f')
 return nd.zoom(b,1024/s,order=1,grid_mode=True,mode='grid-wrap')
Image.fromarray(np.uint8(np.clip(128+tile(16)*23+tile(32)*18+tile(64)*16+tile(128)*15+tile(256)*10+tile(512)*9+tile(1024)*9,0,255))).save('public/grain.png')
