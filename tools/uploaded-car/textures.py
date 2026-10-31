from PIL import Image,ImageOps
from pathlib import Path
import numpy as np
src=Path('/tmp/user-dirty-car/textures');dst=Path('/tmp/user-dirty-car/optimized-textures');dst.mkdir(exist_ok=True)
for prefix,base,normal,spec,size in [('body','large_car_d.tga.png','large_car_ddna.tga.png','large_car_s.tga.png',1024),('wheel','large_car_wheel_d.tga.png','large_car_wheel_ddna.tga.png','large_car_wheel_s.tga.png',512)]:
 im=Image.open(src/base).convert('RGB');im.save(dst/(prefix+'-base.jpg'),quality=91,optimize=True)
 n=Image.open(src/normal).convert('RGBA');n.thumbnail((size,size),Image.Resampling.LANCZOS);r,g,b,a=n.split();Image.merge('RGB',(r,ImageOps.invert(g),b)).save(dst/(prefix+'-normal.png'),optimize=True)
 a=a.resize((512,512),Image.Resampling.LANCZOS);rough=np.asarray(a,dtype=np.float32)/255;rough=np.clip(.95-rough*.6,.3,.95)
 sp=Image.open(src/spec).convert('L').resize((512,512));metal=np.asarray(sp,dtype=np.float32)/255*.28
 orm=np.stack([np.ones_like(rough),rough,metal],axis=-1);Image.fromarray(np.uint8(orm*255)).save(dst/(prefix+'-orm.png'),optimize=True)
glass=Image.open(src/'large_car_glass_d.tga.png');glass.thumbnail((512,512),Image.Resampling.LANCZOS);glass.save(dst/'glass-dirt.png',optimize=True)
print([(p.name,p.stat().st_size) for p in dst.iterdir()])
