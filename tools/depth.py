"""Synthetic bed for the Blender model, from signed distance to ESA shores."""
import numpy as np
from PIL import Image
from scipy import ndimage as nd
coast=np.array(Image.open('public/coast.png'))
# Sample the 16 m coast mask at the 32 m mesh vertices
wet=nd.shift(coast.astype('f'),(.5,.5),order=1,mode='nearest')[::2,::2]
wet=np.pad(wet,((0,1),(0,1)),mode='edge')>128
h=np.load('/tmp/height.npy')
d=nd.distance_transform_edt(wet)*32.
rng=np.random.default_rng(67)
noise=nd.zoom(rng.normal(size=(41,41)),2049/41)
depth=np.minimum(78,(1.1+np.sqrt(d)*.43+d*.0045)*(1+.088*noise))
bed=np.where(wet,-depth,np.maximum(h,.6))
np.save('/tmp/bed',bed)
for lat,lon in [(16.063,108.228),(16.112,108.279),(16.004,108.264),(15.996,107.993),(16.059,108.315)]:
 r,c=round((16.065-lat)*110.67/.032)+1024,round((lon-108.155)*107/.032)+1024
 print(lat,lon,bed[r,c],bed[r-10:r+10,c-10:c+10].max())
