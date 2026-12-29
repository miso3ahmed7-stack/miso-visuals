# sharpens the eight pictures of the cutting room and writes them to public/hero in two sizes
import sys,os
from PIL import Image,ImageFilter
import numpy as np
S='out/';O='../public/hero/'
for o,ws in(('tall',(1080,1440)),('wide',(1920,2560))):
    for v in('raw','fin'):
        for l in('bg','fg'):
            f=f'{S}room_{o}_{v}_{l}.png'
            if not os.path.exists(f):print('missing',f);continue
            im=Image.open(f).convert('RGBA' if l=='fg' else 'RGB')
            for i,w in enumerate(ws):
                h=round(im.height*w/im.width);r=im if im.width==w else im.resize((w,h),Image.LANCZOS)
                a=np.asarray(r).astype(np.float32);rgb=a[...,:3]/255
                rgb=np.clip((rgb-.012)/.988,0,1)
                b=np.asarray(Image.fromarray((rgb*255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(1.1))).astype(np.float32)/255
                rgb=np.clip(rgb+(rgb-b)*.45,0,1);q=(rgb*255+.5).astype(np.uint8)
                r=Image.fromarray(np.dstack([q,a[...,3].astype(np.uint8)]) if l=='fg' else q)
                n=f'{O}{o}-{v}-{l}{"-2x" if i else ""}.webp';r.save(n,quality=80 if i==0 else 74,method=6,alpha_quality=90);print(os.path.basename(n),os.path.getsize(n)//1024)
