from PIL import Image
import numpy as np
h=np.fromfile('public/danang.bin','<i2').reshape(2049,2049).astype('f')*.1
y,x=np.gradient(h,32)
degrees=np.rad2deg(np.arctan(np.hypot(x,y)))
Image.fromarray(np.uint8(np.round(degrees*255/90))).save('public/slope.png')
